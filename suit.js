// The Suit maker: fabric is tested in a glass chamber, the loom weaves an undersuit onto a body form, four arms fit the plates and paint them, then the suit goes on you.
// There are no panels: choices hang in an arc on your left, facts and the next step sit on your right, and the five stations are marks on the dish's rim.
// Your hands turn the form, pull the suit open and carry colours onto it. See STYLE.md for why, and suitdraw.js for how it looks.
// It is all a preview. Test numbers are placeholders, and the Quest only tracks your head and hands, so the form is sized from your head height.
import { Arms, WEAPONS, LOADOUTS, MOUNTS, freshArms, soundArms, armPose } from './arms.js?v=67'; import { cl, add, sub, mul, dot, len, norm, mix, qinv, qrot, qmul, qaxis } from './math.js?v=67';
export const STAGES = [['fabric', 'Fabric test'], ['loom', 'Loom'], ['fit', 'Plate fitting'], ['paint', 'Paint booth'], ['arms', 'Weapons'], ['wear', 'Suit swap']];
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
// where each plate goes when you pull the suit open, unit height
export const APART = { helmet: [0, .15, .03], chest: [0, .05, .19], lsh: [.13, .07, .02], rsh: [-.13, .07, .02], core: [0, -.02, .2], lsn: [.07, 0, .15], rsn: [-.07, 0, .15] };
export const PULL = .4; // meters your hands move apart to open it all the way
export const ARM = { sh: .118, shy: .8, up: .165, fore: .15 }; // shoulder joint and arm bones, unit height
// the suits you cycle through: a column of holograms that wraps round. By places from the middle one: how far left, how far up or down, how tall (meters) and how bright
const COL = [[.3, 0, .15, 1], [.275, .142, .08, .8], [.24, .226, .052, .5], [.215, .28, .036, 0]], colAt = d => { const a = Math.min(2.999, Math.abs(d)), i = Math.floor(a), u = a - i; return COL[i].map((x, k) => x + (COL[i + 1][k] - x) * u); }, NS = SUITS.length;
const bump = u => cl(u / .3) ** 2 * (3 - 2 * cl(u / .3)) * (1 - cl((u - .75) / .2));
const fresh = () => ({ stage: 'fabric', sw: -1, tested: {}, yarn: null, weave: 0, loom: 0, woven: false, plates: PLATES.map(() => 0), fin: SUITS[0][2].slice(), name: SUITS[0][0], worn: false, undo: [], refit: null, def: [SUITS[0][0], SUITS[0][2].slice()], arms: freshArms() });
export class Suit {
  constructor(world, emit) { this.W = world; this.emit = emit; this.t = 0; this.queue = null; this.tray = []; this.H = 0; this.arms = [0, 1, 2, 3].map(i => ({ a: Math.PI / 4 + i * Math.PI / 2, tip: null, ap: [0, -1, 0] })); this.pose = [armPose(1, 0), armPose(-1, 0)]; this.show = { cham: 0, form: 0 }; this.ring = { y: .52, r: .16 }; this.spin = this.spinV = 0; this.ex = this.exT = 0; this.pull = 0; this.duo = null; this.reachA = 0; this.near = 0; this.hot = -1; this.btns = []; this.pool = {}; this.eye = null;
    this.grip = { name: 'Suit', kind: 'grip', rail: true, p: [0, -9, 0], q: [0, 0, 0, 1], s: 1, v: [0, 0, 0], w: [0, 0, 0], by: [], hot: 0, rest: true, min: 1, max: 1, touch: [] };
    const c = (id, name) => ({ id, name, kind: 'choice', p: [0, -9, 0], q: [0, 0, 0, 1], s: 1, v: [0, 0, 0], w: [0, 0, 0], by: [], hot: 0, rest: true, min: 1, max: 1 }); this.choices = { sw: SWATCH.map((x, i) => c('su:sw' + i, x.name)), wv: WEAVES.map((x, i) => c('su:wv' + i, x)), pf: FINISH.map((x, i) => c('su:pf' + i, x[0])), wp: WEAPONS.map((x, i) => c('su:gw' + i, x.name)), cw: SUITS.map((x, i) => ({ ...c('su:cw' + i, x[0]), rail: true })) }; this.f = this.ft = 0; this.roll = null; this.rowT = 0; this.test = { i: -1, t: 0 }; this.fitT = 0; this.wearT = 0; this.paused = false; this.stageT = 9;
    let s = {}; try { s = JSON.parse(localStorage.suit || '{}'); } catch {} this.st = { ...fresh(), ...s }; { const S = this.st, F = fresh(); if (!STAGES.some(x => x[0] == S.stage)) S.stage = F.stage; if (!SWATCH[S.sw]) S.sw = -1; for (const k of ['tested', 'plates', 'fin', 'undo', 'def']) if (!S[k] || Array.isArray(F[k]) && !(S[k].length >= F[k].length)) S[k] = F[k]; if (Array.isArray(S.refit)) S.plates = S.plates.map((x, i) => x || S.refit[i] || 0); S.refit = null; S.arms = soundArms(S.arms); } // a save from an older version may be missing things
    if (this.st.sw >= 0) this.test = { i: this.st.tested[this.st.sw] ? 4 : 0, t: 0 }; }
  get gear() { return this._gear || (this._gear = new Arms(this, (e, b) => this.emit('arms:' + e, b))); }
  keep() { try { localStorage.suit = JSON.stringify(this.st); } catch {} }
  feed(queue) { this.queue = queue; }
  // plates that are off for a refit, or on their way over in an arm. Saved, so a printed one is never swapped for a plain one
  get refit() { return this.st.refit; } set refit(v) { this.st.refit = v; }
  get stage() { return this.st.stage; }
  get on() { return this.st.plates.filter(Boolean).length; }
  get allOn() { return this.on == PLATES.length; }
  get hubSub() { const S = this.st; return S.worn ? 'Wearing ' + S.name : !S.yarn ? 'Fabric test next' : !S.woven ? 'Loom ' + Math.round(S.loom * 100) + '%' : !this.allOn ? 'Plates ' + this.on + ' of 9' : 'Ready to suit up'; }
  open(id) { return id == 'fabric' || id == 'loom' && !!this.st.yarn || id == 'fit' && this.st.woven || (id == 'paint' || id == 'arms' || id == 'wear') && this.st.woven && this.allOn; }
  // where things sit: the form stands over the dock, facing you
  get base() { const d = this.W.dock; return { p: add(d.p, qrot(d.q, [0, .035, 0])), q: d.q }; }
  // the form itself, which you can turn. Everything round it stays facing the way the dock does
  get body() { const b = this.base; return { p: b.p, q: qmul(b.q, qaxis([0, 1, 0], this.spin)) }; }
  rat(v) { const b = this.base; return add(b.p, qrot(b.q, v)); }
  at(u) { const b = this.body; return add(b.p, qrot(b.q, mul(u, FH))); }
  slotAt(k) { const P = PLATES[k]; if (P[2]) return this.at(P[2]); const a = this.pose[P[0] == 'lfa' ? 0 : 1]; return this.at(add(mul(a.el, .45), mul(a.wr, .55))); }
  // the swatch in the test chamber: where its corners are, how far it is stretched and tilted
  swatch() { const r = SWATCH[Math.max(0, this.st.sw)].r, i = this.test.i, u = cl(this.test.t / TT), k = i == 0 ? bump(u) : this.pull, tilt = i == 2 ? bump(u) * .5236 : 0; return { c: this.rat([0, .15, 0]), sx: 1 + r[0] / 100 * k, sy: 1 - .07 * k, tilt, hw: .06, hh: .06, u, i }; }
  corners() { const s = this.swatch(), q = this.base.q, w = s.hw * s.sx, h = s.hh * s.sy, cy = Math.cos(s.tilt), sz = Math.sin(s.tilt); return [[w, h], [-w, h], [-w, -h], [w, -h]].map(([x, y]) => add(s.c, qrot(q, [x, y * cy, -y * sz]))); }
  get trayOn() { return this.stage == 'fit' || this.stage == 'paint' || this.stage == 'arms' || this.stage == 'wear'; }
  get items() { return [...(this.trayOn ? this.tray : []), ...this.offer, ...(this.stage == 'arms' ? this.gear.mounts.filter(b => b.by.length || b.p[1] > -5) : []), ...(this.stage == 'fabric' ? [] : [this.grip])]; }
  // what hangs on your left right now: swatches, weaves, colours or whole suits
  get offer() { const st = this.stage; return st == 'fabric' ? this.choices.sw : st == 'loom' ? (this.st.woven || !this.st.yarn ? [] : this.choices.wv) : st == 'paint' ? this.choices.pf : st == 'arms' ? this.choices.wp : this.allOn && !this.busy ? this.choices.cw : []; }
  get busy() { return !!(this.fitting || this.job || this.gear.busy || this.carry || this.reach || this.stage == 'wear' && this.allOn && !this.st.worn && !this.off); }
  get canOpen() { return this.stage != 'fabric' && !this.busy && !(this.stage == 'fit' && !this.allOn) && !(this.stage == 'loom' && this.st.yarn && !this.st.woven); }
  // the suits: how many places this one is from the middle, going whichever way round is shorter
  far(o) { const x = this.choices.cw.indexOf(o) - this.f + NS / 2; return x - Math.floor(x / NS) * NS - NS / 2; }
  spotOf(o) { if (o.id.startsWith('su:cw')) { const d = this.far(o), [x, y] = colAt(d); return this.rat([-x, .25 - Math.sign(d) * y, .05]); } const L = this.offer, i = L.indexOf(o), n = L.length, st = Math.min(20, 100 / Math.max(1, n - 1)) * (n < 4 ? 1.3 : 1), a = (180 - ((n - 1) / 2 - i) * st) * Math.PI / 180, r = this.stage == 'fabric' ? .26 : .27; return this.rat([Math.cos(a) * r - .02, (this.stage == 'fabric' ? .18 : .25) + Math.sin(a) * r, .05]); }
  sync() { const Q = this.queue?.suit || [], keep = this.tray; this.tray = Q.filter(n => PIECE_NAME[n.piece]).map((n, i) => { const o = keep.find(b => b.src == n) || { name: n.name, kind: 'part', piece: n.piece, src: n, q: this.base.q, s: 1, v: [0, 0, 0], w: [0, 0, 0], by: [], hot: 0, rest: true, min: 1, max: 1 }; o.i = i; if (!o.p) o.p = this.traySpot(i); return o; }); }
  traySpot(i) { return this.rat([.33 + .095 * i, .08, -.13 + .015 * i]); } // behind the sticky note pads and the blueprints, clear of both
  size(b) { const x = this.W.fab.bounds(b.piece); return x.s * .5; }
  gap(b, p) { const x = this.W.fab.bounds(b.piece), s = this.size(b), l = qrot(qinv(b.q), sub(p, b.p)); let d = 0; for (let k = 0; k < 3; k++) { const o = Math.abs(l[k]) - x.ext[k] * s / 2; if (o > 0) d += o * o; } return Math.sqrt(d); }
  pick(h, see) { for (const o of this.offer) { const d = len(sub(h.p, o.p)), r = o.tall ? .025 + o.tall * .25 : .045; if (o.lit !== 0 && d < r) see(o, d - .02); } if (this.stage == 'arms') for (const b of this.gear.mounts) if (!b.by.length) { const d = len(sub(h.p, b.p)); if (d < .04) see(b, d * .5 - .01); } if (this.stage != 'fabric') { const d = this.off3(h.p); if (d < .045) see(this.grip, .04 + d * .2); }
    for (const b of this.trayOn ? this.tray : []) { if (this.carry && this.carry.b == b) continue; const d = this.gap(b, h.p); if (d < .05) see(b, d - .03); } }
  aim(f) { for (const b of this.trayOn ? this.tray : []) f(b, b.p, .05); if (this.stage != 'fabric') f(this.grip, this.grip.p, .12); if (this.stage == 'arms') { for (const o of this.offer) f(o, o.p, .02); for (const b of this.gear.mounts) if (b.p[1] > -5) f(b, b.p, .02); } for (const o of this.offer) if (o.rail && o.lit > .1) f(o, o.p, o.tall * .45); }
  // how far a point is from the outside of the form
  off3(p) { const l = qrot(qinv(this.base.q), sub(p, this.base.p)); return Math.max(0, Math.hypot(l[0], l[2]) - .075, -l[1], l[1] - FH * 1.03); }
  grabbed(b) { if (b.kind == 'grip') return; if (b.kind == 'weapon') { this.gear.grabbed(b); return; } b.p0 = b.p; b.t0 = this.t; this.emit('grab', b); }
  // let go of a colour over the suit and it goes where you let go. A quick pinch picks it too
  drop(b) { this.rest(b); if (b.kind == 'weapon' || b.id?.startsWith('su:gw')) { this.gear.dropped(b); return true; } if (b.kind == 'choice' && !b.told) { const on = this.stage == 'fabric' ? len(sub(b.p, this.rat([0, .15, 0]))) < .12 : this.off3(b.p) < .05; if (on || this.t - b.t0 < .45 && len(sub(b.p, b.p0)) < .06) { if (on && b.id.startsWith('su:pf')) this.target = this.under(b.p); this.act(b.id); } } return true; }
  // what a colour held here would paint: 0 plates, 1 trim, 2 fabric
  under(p) { const S = this.st, d = u => len(sub(p, this.at(u))); if (Math.min(d([0, .535, .09]), d([0, .942, .09]), d([.11, .65, 0]), d([-.11, .65, 0])) < .018) return 1; return PLATES.some((P, k) => S.plates[k] && len(sub(p, this.slotAt(k))) < (k == 1 || k == 6 ? .05 : .035)) ? 0 : 2; }
  rest(b) { b.rest = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; }
  tidy() { for (const b of this.gear.mounts) for (const h of [...b.by]) this.W.drop(h, true); this.gear.settle(); for (const b of this.tray) { for (const h of [...b.by]) this.W.drop(h, true); this.rest(b); } for (const o of [this.grip, ...Object.values(this.choices).flat()]) for (const h of [...o.by]) this.W.drop(h, true); this.reach = null; this.roll = this.fName = null; this.duo = null; this.ex = this.exT = this.pull = 0; this.spinV = 0; if (this.eye) this.lay(); }
  // ---------- things you can point at or tap, laid out fresh every frame ----------
  face(p) { const v = sub(this.eye, p); return qaxis([0, 1, 0], Math.atan2(v[0], v[2])); }
  // the stations are marks along the front of the dish. On a computer the way home is one of them
  mark(i, n) { const a = (i - (n - 1) / 2) * .14, q = this.W.dock.q, r = .62; return { p: add(this.W.dock.p, qrot(q, [r * Math.sin(a), .004, .226 - r + r * Math.cos(a)])), q: qmul(q, qmul(qaxis([0, 1, 0], a), qaxis([1, 0, 0], -.95))) }; }
  // what you can do next, on your right. The first is the one that moves you on and is always there; the rest show up when you reach in
  get next() { const S = this.st, st = this.stage; if (st == 'fabric') return S.sw >= 0 && this.test.i >= 4 ? [['su:send', 'To the loom', 1]] : []; if (st == 'loom') return S.woven ? [['su:lsend', 'To the plates', 1]] : S.yarn ? [['su:lpause', this.paused ? 'Resume' : 'Pause', this.paused]] : [['sfabric', 'Test a fabric', 1]];
    const open = this.canOpen ? [['sopen', this.exT ? 'Close it' : 'Pull it open', this.exT]] : []; if (st == 'fit') return [...(this.allOn ? [['su:next', 'To the paint', 1]] : []), ...open, ...(this.on ? [['su:refit', 'Refit']] : [])]; if (st == 'arms') return [['su:suit', 'Suit up', 1], ...(this.gear.armed && !this.busy ? [['su:fire', 'Test fire']] : []), ...open]; if (st == 'paint') return [['su:keep', 'Keep it', 1], ...open, ...(S.undo.length ? [['su:pundo', 'Undo']] : [])];
    return [S.worn ? ['su:wundo', 'Take it off', 1] : this.off ? ['su:wundo', 'Suit up', 1] : null, ...(this.allOn && !this.busy ? [...(this.gear.armed ? [['su:ldn', 'Next loadout'], ['su:fire', 'Test fire']] : []), ['su:save', 'Make it default']] : []), ...open].filter(Boolean); }
  btn(id, o) { const b = this.pool[id] = this.pool[id] || { id, hot: 0, press: 0, wait: 0, panel: 'suit' }; return Object.assign(b, { label: '', main: false, sort: '', a: 1 }, o); }
  lay() { const L = [], more = this.reachA > .5, desk = this.W.desk, marks = [...STAGES.map(([id, n]) => ['s' + id, n]), ...(desk ? [['hub', 'Hub']] : [])];
    if (!this.W.cards?.on) marks.forEach(([id, n], i) => { const at = this.mark(i, marks.length); L.push(this.btn(id, { label: n, sort: 'mark', at, hw: .042, hh: .024 })); });
    const L2 = this.next, top = .1 + .042 * Math.max(0, L2.length - 3); L2.filter(x => x[2] || more).forEach(([id, label, main], i) => { const p = this.rat([.235 + .012 * i, top - .042 * i, .1]); L.push(this.btn(id, { label, main: !!main && !i, sort: 'next', a: main ? 1 : cl(this.reachA * 2 - 1), at: { p, q: this.face(p) }, hw: .052, hh: .018 })); });
    if (this.stage == 'paint') [0, 1, 2].forEach(i => { const p = this.rat([.25, .37 - .075 * i, .04]); L.push(this.btn('su:pa' + i, { sort: 'part', i, at: { p, q: this.face(p) }, hw: .062, hh: .028 })); });
    if (this.stage == 'arms') LOADOUTS.forEach((x, i) => { const p = this.rat([.25, .27 - .062 * i, .06]); L.push(this.btn('su:ld' + i, { sort: 'load', i, at: { p, q: this.face(p) }, hw: .062, hh: .026 })); });
    for (const o of this.offer) if (!o.by.length && (!o.rail || !desk && o.lit > .3 && this.W.hands.some(h => h.ok && h.tip && len(sub(h.tip, o.p)) < .12))) /* the suits are for sliding, so they are only buttons to a fingertip */ { const q = this.face(o.p); L.push(this.btn(o.id, { sort: 'choice', at: { p: add(o.p, qrot(q, [0, 0, -.03])), q }, hw: this.stage == 'paint' || this.stage == 'arms' ? .03 : .036, hh: this.stage == 'paint' || this.stage == 'arms' ? .026 : .042 })); }
    return this.btns = L; }
  panelBtns() { return this.btns; }
  // ---------- your hands: both, pinched in the air, pull the suit open or stretch the cloth ----------
  air() { const W = this.W, [a, c] = W.hands, g = this.grip; if (this.duo) return this.pulling(); if (W.off || W.paused || !a.ok || !c.ok || !a.pinch || !c.pinch || W.menu >= 0 || Math.abs(a.pt - c.pt) > .4 || W.t - Math.max(a.pt, c.pt) > .25) return; if (W.hands.some(h => h.hold && h.hold != g && !h.gfar || h.over && !h.over.far && !h.hold && h.over.o != g || h.hold == W.dock)) return;
    const cloth = this.stage == 'fabric'; if (cloth ? this.st.sw < 0 || this.test.i < 4 : !this.canOpen) return; for (const h of [c, a]) if (h.hold) { const o = h.hold; o.by = []; h.hold = null; } for (const h of [c, a]) if (h.undo) { Object.assign(h.undo.b, h.undo.was, { by: [] }); h.undo = null; } this.both(a, c); }
  both(a, c) { this.duo = { a, c, d: len(sub(c.p, a.p)), ex: this.ex, cloth: this.stage == 'fabric' }; this.spinV = 0; this.emit('duo'); }
  pulling() { const d = this.duo, { a, c } = d; if ([a, c].some(h => h.lost > .25 || h.ok && h.open > .09) || !d.cloth && !this.canOpen) { this.duo = null; if (!d.cloth) this.exT = this.ex < .3 ? 0 : Math.max(.6, this.ex); else if (this.pull > .3) this.emit('sprung', this.st.sw); return; } if (!a.ok || !c.ok) return; const l = len(sub(c.p, a.p)); if (d.cloth) { this.pull = cl((l - d.d) / .2); return; }
    let x = d.ex + (l - d.d) / PULL; if (x < 0 || x > 1) { x = cl(x); d.d = l; d.ex = x; } this.ex = this.exT = x < .03 ? 0 : x; }
  toggle(on = !this.exT) { if (!this.canOpen) { this.emit('shut'); return 'none'; } this.exT = on ? 1 : 0; return 'ok'; }
  hands(dt) { const W = this.W, e = k => 1 - Math.exp(-dt * k), g = this.grip, mid = this.at([0, .55, 0]); if (g.by.length > 1) { const [a, c] = g.by; g.by = []; a.hold = c.hold = null; if (this.canOpen) this.both(a, c); }
    const h = g.by[0]; if (h && h.p) { if (g.lx) { const dx = dot(sub(h.p, g.lx), qrot(W.dock.q, [1, 0, 0])) * (W.desk ? 7 : 9); this.spin += dx; if (dt > 0) this.spinV += (dx / dt - this.spinV) * e(14); } g.lx = h.p; } else { g.lx = null; this.spin += this.spinV * dt; this.spinV *= Math.exp(-dt * 2.2); if (Math.abs(this.spinV) < .01) this.spinV = 0; }
    if (this.spin > Math.PI) this.spin -= 2 * Math.PI; if (this.spin < -Math.PI) this.spin += 2 * Math.PI; Object.assign(g, { p: mid, q: W.dock.q, rest: true, v: [0, 0, 0], w: [0, 0, 0] }); g.touch = [mid, ...PLATES.map((P, k) => this.plateAt(k)), this.at([.05, .4, .03]), this.at([-.05, .4, .03])];
    const was = this.exT; if (!this.canOpen) this.exT = 0; if (!this.duo) this.ex += (this.exT - this.ex) * e(5); if (Math.abs(this.exT - this.ex) < .003) this.ex = this.exT; if (this.ex > .55 && !this.wide) { this.wide = true; this.emit('opened'); } if (this.wide && this.ex < .02) { this.wide = false; this.emit('closed'); } if (!this.duo || !this.duo.cloth) { this.pull += (0 - this.pull) * e(9); if (this.pull < .004) this.pull = 0; }
    // reaching in: near the form, on one of its controls, or pointing at it
    const B = this.btns.filter(b => b.sort != 'mark'), on = W.hands.some(o => o.ok && o.p && (this.off3(o.p) < .13 || o.over && (o.over.o == g || B.includes(o.over.o) || o.over.o.kind == 'choice'))) || B.some(b => b.hot > .2) || !!g.by.length; this.near = on ? 1.6 : this.near - dt; this.reachA += ((this.near > 0 || this.stageT < 5 ? 1 : 0) - this.reachA) * e(8);
    // the plate your hand is at, or the one you point at
    let best = -1, bd = .07; for (const o of W.hands) if (o.ok && o.p && !(o.hold && o.hold.kind != 'choice' && o.hold != g)) for (let k = 0; k < PLATES.length; k++) { if (!this.st.plates[k]) continue; const c = this.plateAt(k); let d = len(sub(o.p, c)); if (o.ray && o.over?.o == g && o.over.far) { const v = sub(c, o.ray.o); d = Math.min(d, len(sub(v, mul(o.ray.d, dot(v, o.ray.d))))); } if (d < bd) { bd = d; best = k; } } if (best >= 0) { this.hot = best; this.hotT = .5; } else if ((this.hotT = (this.hotT || 0) - dt) < 0) this.hot = -1;
    const held = this.offer.find(o => o.by.length && o.id.startsWith('su:pf')); this.over = held && this.off3(held.p) < .05 ? this.under(held.p) : -1;
    this.cycle(dt); for (const o of Object.values(this.choices).flat()) { const L = this.offer.includes(o); if (!L) { for (const x of [...o.by]) W.drop(x, true); o.p = [0, -9, 0]; o.seen = false; continue; } const s = this.spotOf(o); if (o.rail) { [, , o.tall, o.lit] = colAt(this.far(o)); o.p = this.roll?.o == o && this.roll.out ? this.roll.h.p : s; o.q = this.base.q; continue; } if (!o.seen) { o.p = s; o.seen = true; } if (!o.by.length) { o.p = add(o.p, mul(sub(s, o.p), e(8))); o.q = this.base.q; } }
    for (const b of this.btns) if (b.sort == 'mark' || b.sort == 'part' || b.sort == 'next' || b.sort == 'choice') { /* world.js cools these down */ } if (this.eye) this.lay(); }
  // pinch the suits and move your hand up or down: they go by, growing in the middle and shrinking at the ends. A quick pinch puts one on the form, and so does carrying it there
  cycle(dt) { const L = this.choices.cw, S = this.st, R = this.roll, shown = this.offer == L, near = i => { const x = i - this.f; return this.f + x - Math.round(x / NS) * NS; }; this.rowT = shown ? this.rowT + dt : 0;
    if (S.name != this.fName || !shown) { this.fName = S.name; const i = SUITS.findIndex(x => x[0] == S.name); if (i >= 0) this.ft = near(i); if (!shown) { this.f = this.ft; this.roll = null; return; } }
    const o = L.find(b => b.by.length), h = o && o.by[0];
    if (h) { if (!R || R.o != o) { this.roll = { o, h, p: h.p, f: this.f, t: this.t, m: 0, v: 0, out: false }; return; } const y = h.p[1] - R.p[1], was = this.f; R.m = Math.max(R.m, len(sub(h.p, R.p))); R.out = !h.gfar && dot(sub(h.p, R.p), qrot(this.base.q, [1, 0, 0])) > .09;
      if (R.out) this.ft = near(L.indexOf(o)); else this.f = this.ft = R.f + Math.sign(y) * Math.max(0, Math.abs(y) - .01) / (h.gfar ? .075 : .1); if (R.out) this.f += (this.ft - this.f) * (1 - Math.exp(-dt * 12)); if (dt > 0) R.v += ((this.f - was) / dt - R.v) * (1 - Math.exp(-dt * 16)); }
    else { if (R) { this.roll = null; const tap = R.m < .022 && this.t - R.t < .8; if (!this.duo && (tap || R.out && this.off3(R.h.p) < .05)) this.act(R.o.id); else if (!R.out) this.ft = Math.round(this.f + Math.max(-1.2, Math.min(1.2, R.v * .16))); } this.f += (this.ft - this.f) * (1 - Math.exp(-dt * 9)); if (Math.abs(this.ft - this.f) < .002) this.f = this.ft = ((this.ft % NS) + NS) % NS; }
    const m = ((Math.round(this.f) % NS) + NS) % NS; if (m != this.mid) { if (this.mid != null && this.rowT > .3) this.emit('cycle', m); this.mid = m; } }
  // where a plate is right now, open or closed
  shift(k) { const P = PLATES[k], x = this.ex; if (!x) return [0, 0, 0]; if (P[0] == 'lfa' || P[0] == 'rfa') { const a = this.pose[P[0] == 'lfa' ? 0 : 1], d = norm(sub(a.wr, a.el)); return add(mul(d, .19 * x), [Math.sign(a.wr[0]) * .06 * x, 0, .06 * x]); } return mul(APART[P[0]], x); }
  plateAt(k) { return add(this.slotAt(k), qrot(this.body.q, mul(this.shift(k), FH))); }
  // what the buttons do
  go(id) { if (!this.open(id)) { this.emit('locked', id); return 'locked'; } if (this.stage == id && id == 'wear' && !this.st.worn && this.allOn) { this.off = false; this.wearT = 0; return 'ok'; } if (this.stage == id) return 'same'; const S = this.st; S.stage = id; this.stageT = 0; if (id == 'fit') this.fitT = 0; if (id == 'wear') { this.wearT = 0; this.off = false; S.worn = false; } this.keep(); this.emit('stage', id); return 'ok'; }
  spray(to, name) { const S = this.st; if (this.job) S.fin = this.job.to.slice(); this.job = { from: S.fin.slice(), to: to.slice(), t: 0 }; S.undo = [...S.undo, [...S.fin, S.name]].slice(-8); /* the name goes with the colours */ if (name) S.name = name; this.keep(); }
  act(id) { const S = this.st, n = +id.slice(-1); 
    if (['sfabric', 'sloom', 'sfit', 'spaint', 'sarms', 'swear'].includes(id)) { const r = this.go(id.slice(1)); if (id == 'swear' && r == 'same' && !S.worn) { this.wearT = 0; return 'again'; } return r; }
    if (id == 'sopen') return this.toggle(); if (id == 'snew') { this.st = { ...fresh(), def: S.def, fin: S.def[1].slice(), name: S.def[0], arms: freshArms() }; this.gear.settle(); this.test = { i: -1, t: 0 }; this.job = null; this.carry = this.reach = this.refit = null; this.paused = false; this.stageT = 0; this.keep(); this.emit('new'); return 'ok'; }
    if (!id.startsWith('su:')) return; const k = id.slice(3, -1);
    if (k == 'sw') { if (S.sw == n && this.test.i < 4) return 'same'; S.sw = n; this.test = { i: 0, t: 0 }; this.keep(); this.emit('swatch', n); return 'ok'; }
    if (id == 'su:send') { if (S.sw < 0 || !S.tested[S.sw]) return 'none'; S.yarn = SWATCH[S.sw].id; S.woven = S.worn = false; S.loom = 0; this.paused = false; this.keep(); this.emit('yarn', S.sw); this.go('loom'); return 'ok'; }
    if (k == 'wv') { S.weave = n; this.keep(); this.emit('weave', n); return 'ok'; }
    if (id == 'su:lpause') { if (S.woven) return 'none'; this.paused = !this.paused; this.emit(this.paused ? 'paused' : 'resumed'); return 'ok'; }
    if (id == 'su:lsend') { if (!S.woven) return 'none'; this.go('fit'); return 'ok'; }
    if (k == 'cw') { if (!this.allOn) return 'none'; if (S.name == SUITS[n][0] && (this.job ? this.job.to : S.fin).join() == SUITS[n][2].join()) { this.ft = this.f + this.far(this.choices.cw[n]); this.emit('onnow', n); return 'same'; } this.spray(SUITS[n][2], SUITS[n][0]); this.emit('colourway', n); return 'ok'; }
    if (id == 'su:refit') { this.refit = S.plates.map((x, i) => x || this.refit?.[i] || 0); S.plates = PLATES.map(() => 0); S.worn = false; this.fitT = 0; this.keep(); this.emit('refit'); return 'ok'; }
    if (id == 'su:next') return this.go('paint');
    if (k == 'pa') { this.target = n; this.emit('target', n); return 'ok'; }
    if (k == 'pf') { const to = (this.job ? this.job.to : S.fin).slice(); if (to[this.target || 0] == n) { this.emit('already', n); return 'same'; } to[this.target || 0] = n; this.spray(to); this.emit('spray', { target: this.target || 0, fin: n }); return 'ok'; }
    if (id == 'su:pundo') { if (!S.undo.length) return 'none'; const was = S.undo[S.undo.length - 1]; this.job = null; this.job = { from: S.fin.slice(), to: was.slice(0, S.fin.length), t: 0 }; if (was[S.fin.length]) S.name = was[S.fin.length]; S.undo = S.undo.slice(0, -1); this.keep(); this.emit('unpaint'); return 'ok'; }
    if (id == 'su:keep') { this.emit('kept'); this.go('arms'); return 'ok'; }
    if (id == 'su:suit') return this.go('wear');
    // weapons: one at a time, a whole loadout, or none. Asked for from another station, it goes there first so you see it happen
    if (k == 'gw' || k == 'ld' || id == 'su:bare' || id == 'su:stock' || id == 'su:fire') { const G = this.gear; if (this.stage != 'arms' && this.stage != 'wear') { const was = S.arms.cur; if (k == 'ld' && S.arms.cur < 0) S.arms.cur = 0; if (this.go('arms') != 'ok') { S.arms.cur = was; return 'locked'; } } if (id == 'su:fire') return G.test(); if (G.fire) { this.emit('arms:wait'); return 'busy'; } if (id == 'su:bare') return G.bare(); if (id == 'su:stock') return G.stock(); return k == 'gw' ? G.put(n) : G.load(id == 'su:ldn' ? (S.arms.cur + 1) % LOADOUTS.length : n); }
    if (id == 'su:wundo') { if (S.worn) { S.worn = false; this.off = true; this.keep(); this.emit('off'); } else { this.off = false; this.wearT = 0; } return 'ok'; }
    if (id == 'su:save') { S.def = [S.name, (this.job ? this.job.to : S.fin).slice()]; this.keep(); this.emit('saved', S.name); return 'ok'; } }
  armFor(k) { const x = PLATES[k][2]?.[0] ?? (PLATES[k][0] == 'lfa' ? 1 : -1); return k == 0 ? 3 : k == 1 ? 0 : k == 6 ? 1 : x > 0 ? 0 : 1; }
  slotFor(piece) { const L = PLATES.map((P, k) => k).filter(k => PLATES[k][3] == piece); return L.find(k => this.st.plates[k] != piece) ?? -1; }
  step(dt, head) { this.t += dt; this.stageT += dt; if (this.t == dt) this.emit('enter', this.stage); const S = this.st, W = this.W, e = k => 1 - Math.exp(-dt * k), st = this.stage; if (head) this.eye = head; this.sync();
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
    // suit swap: the suit goes on the form, which always stands still
    if (st == 'wear' && this.allOn && !S.worn && !this.off) { this.wearT += dt; if (this.wearT > 2.4) { S.worn = true; this.keep(); this.emit('worn', S.name); } }
    // handing a printed part to an arm: hold it out near the form and the nearest arm comes to take it
    const held = this.trayOn && !this.carry && this.tray.find(b => b.by.length), c = this.rat([0, 0, 0]);
    if (held) { const d = sub(held.p, c), r = Math.hypot(d[0], d[2]), y = d[1], k = this.slotFor(held.piece), off = len(sub(held.p, this.traySpot(held.i))) > .06, ok = r < .24 && off && y > .05 && y < this.ring.y + .06 && k >= 0; if (ok) { if (!this.reach || this.reach.b != held) { const arm = this.arms.map((a, i) => [i, len(sub(a.tip || c, held.p))]).sort((a, b) => a[1] - b[1])[0][0]; this.reach = { b: held, arm, t: 0 }; this.emit('reach', held); } } else if (this.reach) this.reach = null; if (!ok && k < 0 && r < .24 && off && !this.full) { this.full = 1; this.emit('full', held); } } else { this.reach = null; this.full = 0; }
    if (this.reach) { const R = this.reach, a = this.arms[R.arm]; if (a.tip && len(sub(a.tip, R.b.p)) < .03) R.t += dt; if (R.t > .3) { const b = R.b, k = this.slotFor(b.piece); for (const h of [...b.by]) W.drop(h, true); const Q = this.queue.suit, i = Q.indexOf(b.src); if (i >= 0) Q.splice(i, 1); S.plates[k] = 0; (S.refit = S.refit || PLATES.map(() => 0))[k] = b.piece; this.carry = { b, piece: b.piece, k, arm: R.arm, t: 0, p0: b.p, q0: b.q, s0: this.size(b) }; this.reach = null; this.full = 0; this.sync(); this.keep(); this.emit('took', { name: b.name, slot: PLATES[k][1], k }); } }
    if (this.carry) { const C = this.carry; C.t += dt / 1.4; if (C.t >= 1) { S.plates[C.k] = C.piece; this.carry = null; this.keep(); this.emit('placed', [C.k]); if (this.allOn && st == 'fit') this.emit('fitted'); } }
    for (const b of this.tray) if (!b.by.length && (!this.carry || this.carry.b != b)) { const s = this.traySpot(b.i); b.p = add(b.p, mul(sub(add(s, [0, .004 * Math.sin(this.t * 1.3 + b.i), 0]), b.p), e(6))); b.q = this.base.q; }
    this.gear.step(dt); this.hands(dt); this.aimArms(dt); }
  // where each arm's tip wants to be right now
  aimArms(dt) { const S = this.st, st = this.stage, t = this.t, e = 1 - Math.exp(-dt * 7), R = this.ring, Bq = this.base.q, inward = a => qrot(Bq, norm([-Math.cos(a), -.25, -Math.sin(a)]));
    this.tender = this.near > 0 || this.ex > .05 || !this.on ? -1 : Math.floor(this.t / 9) % 2; const C = this.corners(), fitArm = k => this.armFor(k);
    this.arms.forEach((A, i) => { let p, ap = qrot(Bq, [0, -1, 0]); const a = A.a;
      if (st == 'fabric') { const top = i >= 2, cn = C[[3, 2, 1, 0][i]]; p = cn; ap = qrot(Bq, norm(top ? [Math.cos(a) * .5, -1, 0] : [Math.cos(a) * .4, 1, .3])); }
      else if (st == 'loom' && S.yarn && !S.woven && this.paused) p = this.rat([Math.cos(a) * .15, R.y - .15, Math.sin(a) * .15]);
      else if (st == 'loom' && S.yarn && !S.woven) { const u = cl((S.loom - .15) / .8), y = S.loom < .15 ? .9 : .86 - .82 * u, w = a + t * 1.1, r = .088; p = this.rat([Math.cos(w) * r, y * FH, Math.sin(w) * r]); ap = inward(w); }
      else if (this.job && st != 'fabric') { const y = .98 - .96 * cl(this.job.t), w = a + Math.sin(t * .9 + i) * .35, r = .13; p = this.rat([Math.cos(w) * r, y * FH + .02, Math.sin(w) * r]); ap = inward(w); }
      else if (st == 'wear') p = this.rat([Math.cos(a) * .22, R.y - .07, Math.sin(a) * .22]);
      else p = this.rat([Math.cos(a) * .19, R.y - .17 + .006 * Math.sin(t * .8 + i), Math.sin(a) * .19]);
      // nothing to do: one arm keeps going over the plates, and backs off when you reach in
      if (i == this.tender && st != 'fabric' && !this.busy) { const k = i ? 5 : 2 + 2 * (Math.floor(t / 4.5) % 2), c = this.slotAt(k), o = norm(add(mul(sub(c, this.at([0, .55, 0])), .4), qrot(Bq, [Math.sign(Math.cos(a)) * .05, .02, .07]))); if (S.plates[k]) { p = add(c, add(mul(o, st == 'arms' || this.gear.armed ? .05 : .02), qrot(Bq, [.008 * Math.sin(t * 1.7), .008 * Math.sin(t * 1.1), 0]))); ap = mul(o, -1); } }
      if (this.fitting) for (const k of this.fitting.slots) if (fitArm(k) == i) { const u = this.fitting.u, from = this.rat([Math.sign(PLATES[k][2]?.[0] || (k == 4 ? 1 : k == 5 ? -1 : 0)) * .17, .42, .08]), to = this.slotAt(k), m = cl((u - .3) / .55), f = m * m * (3 - 2 * m); p = add(add(from, mul(sub(to, from), f)), [0, Math.sin(f * Math.PI) * .03, 0]); ap = norm(sub(to, from)); }
      // bringing a weapon: the arm lifts the old one out, then sets the new one in
      MOUNTS.forEach((m, j) => { const s = this.gear.sw[j]; if (m.arm != i || !s || s.t <= 0 || s.p0) return; const X = this.gear.spot(j); p = add(X.p, mul(X.up, .03 * FH + .012)); ap = mul(X.up, -1); });
      if (this.reach && this.reach.arm == i) { p = this.reach.b.p; ap = norm(sub(p, add(this.rat([Math.cos(a) * R.r, R.y, Math.sin(a) * R.r]), [0, .05, 0]))); }
      if (this.carry && this.carry.arm == i) { const C = this.carry, u = C.t, f = u * u * (3 - 2 * u), to = this.slotAt(C.k); p = add(add(C.p0, mul(sub(to, C.p0), f)), [0, Math.sin(f * Math.PI) * .05, 0]); ap = norm(sub(to, C.p0)); A.tip = p; }
      A.tip = A.tip ? add(A.tip, mul(sub(p, A.tip), this.reach?.arm == i ? e * 1.2 : MOUNTS.some((m, j) => m.arm == i && this.gear.sw[j]) ? 1 - Math.exp(-dt * 16) : e)) : p; A.ap = norm(add(A.ap, mul(sub(ap, A.ap), e))); }); }
}
