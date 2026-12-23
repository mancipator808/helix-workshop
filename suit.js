// The Suit maker: fabric is tested in a glass chamber, the loom weaves an undersuit onto a body form, four arms fit the plates and paint them, then the suit goes on you.
// It is all a preview. Test numbers are placeholders, and the Quest only tracks your head and hands, so the form is sized from your head height.
import { cl, add, sub, mul, len, norm, dot, qinv, qrot, qmul, qaxis } from './math.js?v=46';
export const STAGES = [['fabric', 'Fabric test'], ['loom', 'Loom'], ['fit', 'Plate fitting'], ['paint', 'Paint booth'], ['wear', 'Suit swap']];
// three swatches and what the chamber "measures": stretch %, heat °C, rain shed %, thousands of rubs. Placeholders until a real swatch is tested
export const SWATCH = [{ id: 'graphite', name: 'Graphite knit', sub: 'NYLON / ELASTANE', col: [.15, .17, .2], hex: '#2c333c', r: [38, 180, 92, 20] },
  { id: 'ripstop', name: 'Ripstop', sub: 'NYLON 70D', col: [.25, .28, .15], hex: '#4c5332', r: [12, 160, 97, 28] },
  { id: 'mesh', name: 'Mesh panel', sub: 'POLY MESH', col: [.2, .24, .29], hex: '#3a4552', r: [24, 120, 30, 8] }];
export const TESTS = [['Stretch', '%', 40], ['Heat', '°C', 200], ['Rain', '%', 100], ['Abrasion', 'k', 30]];
export const WEAVES = ['Twill', 'Plain', 'Ripstop grid'];
export const FINISH = [['Silk copper', '#c4774a', 'SILK'], ['Matte charcoal', '#383c42', 'MATTE'], ['Ice blue', '#9fd6ea', 'SATIN'], ['Bone white', '#e2ddd2', 'SATIN'], ['Olive', '#6b7646', 'MATTE'], ['Signal orange', '#ff9838', 'GLOSS'], ['Gunmetal', '#7b838c', 'SATIN'], ['Deep teal', '#22717a', 'SILK']];
// colourways: plates, trim and fabric finishes (-1 keeps the yarn's own colour). Graphite Mk1 is ours; the other four names are placeholders
export const SUITS = [['Graphite Mk1', 'CHARCOAL · EMBER TRIM', [6, 5, -1]], ['Strider Mk2', 'BONE PLATE · ICE TRIM', [3, 2, 1]], ['Ridgeback', 'OLIVE · SCOUT', [4, 1, 1]], ['Tidewater', 'TEAL · SLIM', [7, 2, -1]], ['Lantern', 'WHITE · GLOW', [3, 2, 6]]];
// the nine plates: id, name, where it sits on the form (unit height, feet at 0, facing you) and which printed piece can stand in for it
export const PLATES = [['helmet', 'Helmet', [0, .935, .01], 'mask'], ['chest', 'Chest plate', [0, .73, .08], 'chest'], ['lsh', 'Left shoulder', [.125, .815, 0]], ['rsh', 'Right shoulder', [-.125, .815, 0]], ['lfa', 'Left forearm', null, 'gauntlet'], ['rfa', 'Right forearm', null, 'gauntlet'], ['core', 'Core and belt', [0, .575, .075]], ['lsn', 'Left shin', [.056, .17, .035]], ['rsn', 'Right shin', [-.056, .17, .035]]];
export const PIECE_NAME = { mask: 'Mask', chest: 'Chest plate', gauntlet: 'Gauntlet' };
const STEPS = [[0], [1], [2, 3], [4, 5], [6], [7, 8]], TT = 4.2, LOOM = 30, STEP = 1.5, SPRAY = 4.5;
export const FH = .4; // the form's height in the room, in meters
export const PW = 760, PH = 980, PHM = .24, PWM = PHM * PW / PH; // panel texture size in pixels, and its height and width in meters
export const ARM = { sh: .118, shy: .8, up: .165, fore: .15 }; // shoulder joint and arm bones, unit height
export const restArm = s => { const sh = [s * ARM.sh, ARM.shy, 0], el = add(sh, mul(norm([s * .36, -.93, .03]), ARM.up)); return { sh, el, wr: add(el, mul(norm([s * .2, -.96, .16]), ARM.fore)) }; };
// two-bone reach: elbows bend down, out and back, like yours
function ik(s, target) { const sh = [s * ARM.sh, ARM.shy, 0], a = ARM.up, b = ARM.fore, d = sub(target, sh), L = cl(len(d), a - b + .01, a + b - .003), dir = norm(d), c = (a * a + L * L - b * b) / (2 * a * L), g = Math.acos(cl(c, -1, 1)), pv = [s * .6, -1, -.55], pole = norm(sub(pv, mul(dir, dot(pv, dir))));
  return { sh, el: add(sh, add(mul(dir, a * Math.cos(g)), mul(pole, a * Math.sin(g)))), wr: add(sh, mul(dir, L)) }; }
const bump = u => cl(u / .3) ** 2 * (3 - 2 * cl(u / .3)) * (1 - cl((u - .75) / .2));
const fresh = () => ({ stage: 'fabric', sw: -1, tested: {}, yarn: null, weave: 0, loom: 0, woven: false, plates: PLATES.map(() => 0), fin: SUITS[0][2].slice(), name: SUITS[0][0], worn: false, undo: [], def: [SUITS[0][0], SUITS[0][2].slice()] });
export class Suit {
  constructor(world, emit) { this.W = world; this.emit = emit; this.t = 0; this.queue = null; this.tray = []; this.H = 0; this.arms = [0, 1, 2, 3].map(i => ({ a: Math.PI / 4 + i * Math.PI / 2, tip: null, ap: [0, -1, 0] })); this.pose = [restArm(1), restArm(-1)]; this.show = { cham: 0, form: 0 }; this.ring = { y: .52, r: .16 }; this.test = { i: -1, t: 0 }; this.fitT = 0; this.wearT = 0; this.paused = false; this.stageT = 9;
    let s = {}; try { s = JSON.parse(localStorage.suit || '{}'); } catch {} this.st = { ...fresh(), ...s }; if (this.st.sw >= 0) this.test = { i: this.st.tested[this.st.sw] ? 4 : 0, t: 0 }; }
  keep() { try { localStorage.suit = JSON.stringify(this.st); } catch {} }
  feed(queue) { this.queue = queue; }
  get stage() { return this.st.stage; }
  get on() { return this.st.plates.filter(Boolean).length; }
  get allOn() { return this.on == PLATES.length; }
  get hubSub() { const S = this.st; return S.worn ? 'Wearing ' + S.name : !S.yarn ? 'Fabric test next' : !S.woven ? 'Loom ' + Math.round(S.loom * 100) + '%' : !this.allOn ? 'Plates ' + this.on + ' of 9' : 'Ready to suit up'; }
  open(id) { return id == 'fabric' || id == 'loom' && !!this.st.yarn || id == 'fit' && this.st.woven || (id == 'paint' || id == 'wear') && this.st.woven && this.allOn; }
  // where things sit: the form stands over the dock, facing you
  get base() { const d = this.W.dock; return { p: add(d.p, qrot(d.q, [0, .07, -.05])), q: d.q }; }
  rat(v) { const b = this.base; return add(b.p, qrot(b.q, v)); }
  at(u) { return this.rat(mul(u, FH)); }
  slotAt(k) { const P = PLATES[k]; if (P[2]) return this.at(P[2]); const a = this.pose[P[0] == 'lfa' ? 0 : 1]; return this.at(add(mul(a.el, .45), mul(a.wr, .55))); }
  // the swatch in the test chamber: where its corners are, how far it is stretched and tilted
  swatch() { const r = SWATCH[Math.max(0, this.st.sw)].r, i = this.test.i, u = cl(this.test.t / TT), k = i == 0 ? bump(u) : 0, tilt = i == 2 ? bump(u) * .5236 : 0; return { c: this.rat([0, .15, 0]), sx: 1 + r[0] / 100 * k, sy: 1 - .07 * k, tilt, hw: .06, hh: .06, u, i }; }
  corners() { const s = this.swatch(), q = this.base.q, w = s.hw * s.sx, h = s.hh * s.sy, cy = Math.cos(s.tilt), sz = Math.sin(s.tilt); return [[w, h], [-w, h], [-w, -h], [w, -h]].map(([x, y]) => add(s.c, qrot(q, [x, y * cy, -y * sz]))); }
  get trayOn() { return this.stage == 'fit' || this.stage == 'paint' || this.stage == 'wear'; }
  get items() { return this.trayOn ? this.tray : []; }
  sync() { const Q = this.queue?.suit || [], keep = this.tray; this.tray = Q.filter(n => PIECE_NAME[n.piece]).map((n, i) => { const o = keep.find(b => b.src == n) || { name: n.name, kind: 'part', piece: n.piece, src: n, q: this.base.q, s: 1, v: [0, 0, 0], w: [0, 0, 0], by: [], hot: 0, rest: true, min: 1, max: 1 }; o.i = i; if (!o.p) o.p = this.traySpot(i); return o; }); }
  traySpot(i) { return this.rat([.2 + .075 * i, .1, .12 - .02 * i]); }
  size(b) { const x = this.W.fab.bounds(b.piece); return x.s * .5; }
  gap(b, p) { const x = this.W.fab.bounds(b.piece), s = this.size(b), l = qrot(qinv(b.q), sub(p, b.p)); let d = 0; for (let k = 0; k < 3; k++) { const o = Math.abs(l[k]) - x.ext[k] * s / 2; if (o > 0) d += o * o; } return Math.sqrt(d); }
  pick(h, see) { for (const b of this.items) { if (this.carry && this.carry.b == b) continue; const d = this.gap(b, h.p); if (d < .05) see(b, d - .03); } }
  aim(f) { for (const b of this.items) f(b, b.p, .05); }
  grabbed(b) { this.emit('grab', b); }
  drop(b) { this.rest(b); return true; }
  rest(b) { b.rest = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; }
  tidy() { for (const b of this.tray) { for (const h of [...b.by]) this.W.drop(h, true); this.rest(b); } this.reach = null; }
  // the two panels either side, and the buttons on them, laid out in panel pixels. draw.js paints the same layout
  panel(side) { return { p: this.rat([side ? .375 : -.375, .25, .04]), q: qmul(this.base.q, qaxis([0, 1, 0], side ? -.4 : .4)) }; }
  layout() { const st = this.stage, L = [], B = (id, side, r) => L.push({ id, side, r }), chips = (pre, y) => [0, 1, 2].forEach(i => B(pre + i, 0, [[40, 265, 490][i], y, [250, 475, 720][i], y + 70]));
    if (st == 'fabric') { SWATCH.forEach((s, i) => B('su:sw' + i, 0, [34, 104 + i * 150, 726, 234 + i * 150])); if (this.st.sw >= 0 && this.test.i >= 4) B('su:send', 1, [40, 800, 720, 880]); }
    if (st == 'loom') { chips('su:wv', 470); B('su:lpause', 1, [40, 720, 300, 790]); B('su:lsend', 1, [320, 720, 720, 790]); }
    if (st == 'fit' || st == 'wear') SUITS.forEach((s, i) => B('su:cw' + i, 0, [34, 104 + i * 140, 726, 224 + i * 140]));
    if (st == 'fit') { B('su:refit', 1, [40, 860, 330, 930]); B('su:next', 1, [350, 860, 720, 930]); }
    if (st == 'paint') { FINISH.forEach((f, i) => { const x = 120 + (i % 4) * 173, y = 200 + (i >> 2) * 190; B('su:pf' + i, 0, [x - 72, y - 72, x + 72, y + 72]); }); chips('su:pa', 620); B('su:pundo', 1, [40, 720, 300, 790]); B('su:keep', 1, [320, 720, 720, 790]); }
    if (st == 'wear') { B('su:wundo', 1, [40, 860, 330, 930]); B('su:save', 1, [350, 860, 720, 930]); }
    return L; }
  panelBtns() { const P = this.pool = this.pool || {}; return this.layout().map(o => Object.assign(P[o.id] = P[o.id] || { id: o.id, hot: 0, press: 0, wait: 0, panel: 'suit' }, o)); }
  spot(b) { const P = this.panel(b.side), r = b.r, u = ((r[0] + r[2]) / 2 / PW - .5) * PWM, v = (.5 - (r[1] + r[3]) / 2 / PH) * PHM; return { p: add(P.p, qrot(P.q, [u, v, .003])), q: P.q, hw: (r[2] - r[0]) / 2 / PW * PWM, hh: (r[3] - r[1]) / 2 / PH * PHM }; }
  // what the buttons do
  go(id) { if (!this.open(id)) { this.emit('locked', id); return 'locked'; } if (this.stage == id && id == 'wear' && !this.st.worn && this.allOn) { this.off = false; this.wearT = 0; return 'ok'; } if (this.stage == id) return 'same'; const S = this.st; S.stage = id; this.stageT = 0; if (id == 'fit') this.fitT = 0; if (id == 'wear') { this.wearT = 0; this.off = false; S.worn = false; } this.keep(); this.emit('stage', id); return 'ok'; }
  spray(to, name) { const S = this.st; if (this.job) S.fin = this.job.to.slice(); this.job = { from: S.fin.slice(), to: to.slice(), t: 0 }; S.undo = [...S.undo, S.fin.slice()].slice(-8); if (name) S.name = name; this.keep(); }
  act(id) { const S = this.st, n = +id.slice(-1); this.poke = { id, t: 0 };
    if (['sfabric', 'sloom', 'sfit', 'spaint', 'swear'].includes(id)) { const r = this.go(id.slice(1)); if (id == 'swear' && r == 'same' && !S.worn) { this.wearT = 0; return 'again'; } return r; }
    if (id == 'snew') { this.st = { ...fresh(), def: S.def, fin: S.def[1].slice(), name: S.def[0] }; this.test = { i: -1, t: 0 }; this.job = null; this.carry = this.reach = this.refit = null; this.paused = false; this.stageT = 0; this.keep(); this.emit('new'); return 'ok'; }
    if (!id.startsWith('su:')) return; const k = id.slice(3, -1);
    if (k == 'sw') { if (S.sw == n && this.test.i < 4) return 'same'; S.sw = n; this.test = { i: 0, t: 0 }; this.keep(); this.emit('swatch', n); return 'ok'; }
    if (id == 'su:send') { if (S.sw < 0 || !S.tested[S.sw]) return 'none'; S.yarn = SWATCH[S.sw].id; S.woven = S.worn = false; S.loom = 0; this.paused = false; this.keep(); this.emit('yarn', S.sw); this.go('loom'); return 'ok'; }
    if (k == 'wv') { S.weave = n; this.keep(); this.emit('weave', n); return 'ok'; }
    if (id == 'su:lpause') { if (S.woven) return 'none'; this.paused = !this.paused; this.emit(this.paused ? 'paused' : 'resumed'); return 'ok'; }
    if (id == 'su:lsend') { if (!S.woven) return 'none'; this.go('fit'); return 'ok'; }
    if (k == 'cw') { if (!this.allOn) return 'none'; this.spray(SUITS[n][2], SUITS[n][0]); this.emit('colourway', n); return 'ok'; }
    if (id == 'su:refit') { this.refit = S.plates.map((x, i) => x || this.refit?.[i] || 0); S.plates = PLATES.map(() => 0); S.worn = false; this.fitT = 0; this.keep(); this.emit('refit'); return 'ok'; }
    if (id == 'su:next') return this.go('paint');
    if (k == 'pa') { this.target = n; this.emit('target', n); return 'ok'; }
    if (k == 'pf') { const to = (this.job ? this.job.to : S.fin).slice(); to[this.target || 0] = n; this.spray(to); this.emit('spray', { target: this.target || 0, fin: n }); return 'ok'; }
    if (id == 'su:pundo') { if (!S.undo.length) return 'none'; const was = S.undo[S.undo.length - 1]; this.job = null; this.job = { from: S.fin.slice(), to: was, t: 0 }; S.undo = S.undo.slice(0, -1); this.keep(); this.emit('unpaint'); return 'ok'; }
    if (id == 'su:keep') { this.emit('kept'); this.go('wear'); return 'ok'; }
    if (id == 'su:wundo') { if (S.worn) { S.worn = false; this.off = true; this.keep(); this.emit('off'); } else { this.off = false; this.wearT = 0; } return 'ok'; }
    if (id == 'su:save') { S.def = [S.name, (this.job ? this.job.to : S.fin).slice()]; this.keep(); this.emit('saved', S.name); return 'ok'; } }
  armFor(k) { const x = PLATES[k][2]?.[0] ?? (PLATES[k][0] == 'lfa' ? 1 : -1); return k == 0 ? 3 : k == 1 ? 0 : k == 6 ? 1 : x > 0 ? 0 : 1; }
  slotFor(piece) { const L = PLATES.map((P, k) => k).filter(k => PLATES[k][3] == piece); return L.find(k => this.st.plates[k] != piece) ?? -1; }
  step(dt, head) { this.t += dt; this.stageT += dt; if (this.t == dt) this.emit('enter', this.stage); const S = this.st, W = this.W, e = k => 1 - Math.exp(-dt * k), st = this.stage; if (this.poke) this.poke.t += dt; this.sync();
    if (head) { const h = cl(head[1] + .11, 1.45, 2.05); this.H = this.H ? Math.max(this.H - dt * .002, h) : h; }
    // what the room shows: the glass chamber for fabric, the body form for everything else
    this.show.cham += ((st == 'fabric' ? 1 : 0) - this.show.cham) * e(5); this.show.form += ((st == 'fabric' ? 0 : 1) - this.show.form) * e(4); for (const n in this.show) if (Math.abs(this.show[n] - Math.round(this.show[n])) < .004) this.show[n] = Math.round(this.show[n]); // settle at exactly 0 or 1, or the parts keep a forming sparkle
    const ry = st == 'fabric' ? .31 : .53, rr = st == 'fabric' ? .13 : .16; this.ring.y += (ry - this.ring.y) * e(4); this.ring.r += (rr - this.ring.r) * e(4);
    // fabric tests run one after another
    if (st == 'fabric' && S.sw >= 0 && this.test.i >= 0 && this.test.i < 4) { if (this.test.t == 0) this.emit('test', { sw: S.sw, i: this.test.i }); this.test.t += dt; if (this.test.t > TT) { this.test.i++; this.test.t = 0; if (this.test.i == 4) { S.tested[S.sw] = true; this.keep(); this.emit('tested', S.sw); } } }
    // the loom: warp first, then the weft wraps down the body
    if (st == 'loom' && S.yarn && !S.woven && !this.paused && this.stageT > 1.2) { const was = S.loom; S.loom = Math.min(1, S.loom + dt / LOOM); if (was == 0) this.emit('warp'); if (was < .15 && S.loom >= .15) this.emit('weft'); if (S.loom >= 1) { S.woven = true; this.keep(); this.emit('woven'); } else if (Math.floor(was * 20) != Math.floor(S.loom * 20)) this.keep(); }
    // plate fitting, a step at a time; handing over a printed part comes first
    this.fitting = null; if (st == 'fit' && !this.allOn && !this.reach && !this.carry && this.stageT > .8) { const s = STEPS.find(L => L.some(k => !S.plates[k])); this.fitT += dt; const u = this.fitT / STEP; this.fitting = { slots: s.filter(k => !S.plates[k]), u: cl(u) }; if (u == dt / STEP) this.emit('fitting', s); if (u >= 1) { for (const k of this.fitting.slots) S.plates[k] = this.refit?.[k] || 'stock'; this.fitT = 0; this.keep(); this.emit('placed', s); if (this.allOn) { this.refit = null; this.emit('fitted'); } } }
    // paint: the arms spray top to bottom
    if (this.job) { this.job.t += dt / SPRAY; if (this.job.t >= 1) { S.fin = this.job.to; this.job = null; this.keep(); this.emit('sprayed'); } }
    // suit swap: the form takes your pose once the suit is on
    if (st == 'wear' && this.allOn && !S.worn && !this.off) { this.wearT += dt; if (this.wearT > 2.4) { S.worn = true; this.keep(); this.emit('worn', S.name); } }
    const mirror = st == 'wear' && S.worn && head, hs = W.hands.filter(h => h.ok && h.p).map(h => { const r = qrot(qinv(W.dock.q), sub(h.p, head || h.p)); return add([0, .93, 0], mul([r[0], r[1], -r[2]], 1 / (this.H || 1.75))); }).sort((a, b) => b[0] - a[0]);
    for (const [j, s] of [[0, 1], [1, -1]]) { const T = mirror && hs.length ? (hs.length == 2 ? hs[j] : hs[0][0] * s > 0 ? hs[0] : null) : null, want = T ? ik(s, T) : restArm(s), P = this.pose[j], k = e(T ? 14 : 4); for (const n of ['el', 'wr']) P[n] = add(P[n], mul(sub(want[n], P[n]), k)); }
    // handing a printed part to an arm: hold it out near the form and the nearest arm comes to take it
    const held = this.trayOn && !this.carry && this.items.find(b => b.by.length), c = this.rat([0, 0, 0]);
    if (held) { const d = sub(held.p, c), r = Math.hypot(d[0], d[2]), y = d[1], k = this.slotFor(held.piece), off = len(sub(held.p, this.traySpot(held.i))) > .06, ok = r < .24 && off && y > .05 && y < this.ring.y + .06 && k >= 0; if (ok) { if (!this.reach || this.reach.b != held) { const arm = this.arms.map((a, i) => [i, len(sub(a.tip || c, held.p))]).sort((a, b) => a[1] - b[1])[0][0]; this.reach = { b: held, arm, t: 0 }; this.emit('reach', held); } } else if (this.reach) this.reach = null; if (!ok && k < 0 && r < .24 && off && !this.full) { this.full = 1; this.emit('full', held); } } else { this.reach = null; this.full = 0; }
    if (this.reach) { const R = this.reach, a = this.arms[R.arm]; if (a.tip && len(sub(a.tip, R.b.p)) < .03) R.t += dt; if (R.t > .3) { const b = R.b, k = this.slotFor(b.piece); for (const h of [...b.by]) W.drop(h, true); const Q = this.queue.suit, i = Q.indexOf(b.src); if (i >= 0) Q.splice(i, 1); S.plates[k] = 0; this.carry = { b, piece: b.piece, k, arm: R.arm, t: 0, p0: b.p, q0: b.q, s0: this.size(b) }; this.reach = null; this.full = 0; this.sync(); this.keep(); this.emit('took', { name: b.name, slot: PLATES[k][1], k }); } }
    if (this.carry) { const C = this.carry; C.t += dt / 1.4; if (C.t >= 1) { S.plates[C.k] = C.piece; this.carry = null; this.keep(); this.emit('placed', [C.k]); if (this.allOn && st == 'fit') this.emit('fitted'); } }
    for (const b of this.tray) if (!b.by.length && (!this.carry || this.carry.b != b)) { const s = this.traySpot(b.i); b.p = add(b.p, mul(sub(add(s, [0, .004 * Math.sin(this.t * 1.3 + b.i), 0]), b.p), e(6))); b.q = this.base.q; }
    this.aimArms(dt); }
  // where each arm's tip wants to be right now
  aimArms(dt) { const S = this.st, st = this.stage, t = this.t, e = 1 - Math.exp(-dt * 7), R = this.ring, Bq = this.base.q, inward = a => qrot(Bq, norm([-Math.cos(a), -.25, -Math.sin(a)]));
    const C = this.corners(), fitArm = k => this.armFor(k);
    this.arms.forEach((A, i) => { let p, ap = qrot(Bq, [0, -1, 0]); const a = A.a;
      if (st == 'fabric') { const top = i >= 2, cn = C[[3, 2, 1, 0][i]]; p = cn; ap = qrot(Bq, norm(top ? [Math.cos(a) * .5, -1, 0] : [Math.cos(a) * .4, 1, .3])); }
      else if (st == 'loom' && S.yarn && !S.woven) { const u = cl((S.loom - .15) / .8), y = S.loom < .15 ? .9 : .86 - .82 * u, w = a + t * 1.1, r = .088; p = this.rat([Math.cos(w) * r, y * FH, Math.sin(w) * r]); ap = inward(w); }
      else if (this.job && st != 'fabric') { const y = .98 - .96 * cl(this.job.t), w = a + Math.sin(t * .9 + i) * .35, r = .13; p = this.rat([Math.cos(w) * r, y * FH + .02, Math.sin(w) * r]); ap = inward(w); }
      else if (st == 'wear') p = this.rat([Math.cos(a) * .22, R.y - .07, Math.sin(a) * .22]);
      else p = this.rat([Math.cos(a) * .19, R.y - .17 + .006 * Math.sin(t * .8 + i), Math.sin(a) * .19]);
      if (this.fitting) for (const k of this.fitting.slots) if (fitArm(k) == i) { const u = this.fitting.u, from = this.rat([Math.sign(PLATES[k][2]?.[0] || (k == 4 ? 1 : k == 5 ? -1 : 0)) * .17, .42, .08]), to = this.slotAt(k), m = cl((u - .3) / .55), f = m * m * (3 - 2 * m); p = add(add(from, mul(sub(to, from), f)), [0, Math.sin(f * Math.PI) * .03, 0]); ap = norm(sub(to, from)); }
      if (this.reach && this.reach.arm == i) { p = this.reach.b.p; ap = norm(sub(p, add(this.rat([Math.cos(a) * R.r, R.y, Math.sin(a) * R.r]), [0, .05, 0]))); }
      if (this.carry && this.carry.arm == i) { const C = this.carry, u = C.t, f = u * u * (3 - 2 * u), to = this.slotAt(C.k); p = add(add(C.p0, mul(sub(to, C.p0), f)), [0, Math.sin(f * Math.PI) * .05, 0]); ap = norm(sub(to, C.p0)); A.tip = p; }
      A.tip = A.tip ? add(A.tip, mul(sub(p, A.tip), this.reach?.arm == i ? e * 1.2 : e)) : p; A.ap = norm(add(A.ap, mul(sub(ap, A.ap), e))); }); }
}
