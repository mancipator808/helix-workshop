// Manufacturing: the piece is the room. It stands in front of you, taller than you can reach round, and your hands open it, turn it and throw
// its parts to the Fabricator. No drawing in here (see mfgdraw.js). Loads, clearances, materials and version dates are placeholders.
import { cl, add, sub, mul, dot, len, mix, qmul, qaxis, qrot, qinv } from './math.js?v=70'; import { buildBigMask } from './bigmask.js?v=70'; import { CRAFT, craftPiece } from './craft.js?v=70';
// what a part will be printed in
export const stuff = n => /lens|Display|spine|chamber/i.test(n) ? 'Clear resin' : /Eye|eyelid|guard|Ab|vents/i.test(n) ? 'PETG' : /cuff|Collar|side$/.test(n) ? 'TPU 95A' : 'PETG-CF';
// how each piece came together, oldest first: version, date, what changed, the parts that arrived
const both = (...n) => n.flatMap(x => ['Left ' + x, 'Right ' + x]);
export const VERSIONS = {
  mask: [['V1', 'Oct 28', 'Inner frame only', []], ['V2', 'Nov 9', 'Back and sides', [...both('temple', 'back plate', 'nape'), 'Crown cap']], ['V3', 'Nov 21', 'Eyes added', ['Eye frames', ...both('lens', 'eyelids')]], ['V4', 'Dec 3', 'Face plates', ['Crest', 'Nose', ...both('forehead', 'cheek', 'jaw', 'vents')]], ['V5', 'Dec 19', 'Chin cup, 2 mm clearance', ['Chin cup']]],
  gauntlet: [['V1', '', 'Forearm plates only', ['Forearm plates']], ['V2', '', 'Closed underneath', ['Under plates', 'Side guards']], ['V3', '', 'Cuff and knuckle guard', ['Wrist cuff', 'Knuckle guard']], ['V4', '', 'Display added', ['Display']], ['V5', '', 'Shooter mount added', ['Shooter mount']]],
  chest: [['V1', '', 'Chest plates only', ['Left chest', 'Right chest']], ['V2', '', 'Center spine added', ['Center spine']], ['V3', '', 'Ab plates added', ['Ab plates']], ['V4', '', 'Side panels added', ['Left side', 'Right side']], ['V5', '', 'Collar added', ['Collar']]],
  ...Object.fromEntries(Object.entries({ ioncore: ['Ion chamber', 'Lower cap', 'Top cap', 'Rib cage', 'Contact belt'], frostnozzle: ['Cold tank', 'Cooling fins', 'Throat', 'Bell', 'Feed valves'], arccoil: ['Base plate', 'Coil post', 'Winding', 'Crown ring', 'Spark horns'], novaring: ['Back ring', 'Focus ring', 'Clamps', 'Lens', 'Petals'] }).map(([id, L]) => [id, L.map((n, i) => ['V' + (i + 1), '', n + (i ? ' added' : ' only'), [n]])])),
};
export const RAIL = { w: .34, y: .1, z: .1 };
export const SCAN_AT = [.8, 2.9], LOAD_AT = [.6, 2.6]; // seconds: when the scan and the load start and finish
export const BUILD = { plates: [.5, 2.1], scan: [3, 4.6], done: 4.8 }; // the piece assembling itself when you walk in
export const FULL = { mask: 1.15, gauntlet: 1.05, chest: .75, ...Object.fromEntries(CRAFT.map(c => [c.piece, 1.75])) }; // each piece's starting size (1 is life size), floating over the pad within reach
export const SPOT = { stage: [0, .32, -1.45], fab: [.86, .06, -.5], suit: [-1.1, .15, -.9], helix: [-1.2, .38, -.42], bin: [-.52, .02, .2] }; // from the dock. The piece only backs off to the stage when you make it much bigger
const REGROW = 2.4; // seconds before the piece grows back a part you scrapped
const NAMES = { mask: 'Mask', gauntlet: 'Gauntlet', chest: 'Chest plate', ...Object.fromEntries(CRAFT.map(c => [c.piece, c.part])) }, FLICK = 1.2; // m/s: fast enough to count as a throw at the Fabricator
const smooth = x => { x = cl(x); return x * x * (3 - 2 * x); };
export const flyAt = (a, v, b, u) => { const e = 1 - Math.pow(1 - u, 1.7), q = 1 - e, c = add(a, mul(v, .22)), d = add(b, [0, .75, 0]); return add(add(mul(a, q * q * q), mul(c, 3 * q * q * e)), add(mul(d, 3 * q * e * e), mul(b, e * e * e))); };
export class Mfg {
  constructor(world, emit) {
    this.W = world; this.emit = emit; this.mode = null; this.show = null; this.t = 0; this.a = 0; this.f = 0; this.u = 4; this.duo = null; this.lock = 9; this.flights = []; this.bt = 0; this.spin = 0; this.spinV = 0; this.sel = null; this.selA = 0; this.openT = 0; this.landT = 9; this.sizeTo = FULL.mask;
    const b = (id, label, i) => ({ id, i, mfg: true, label, hot: 0, press: 0, wait: 0, hw: .05, hh: .05, at: { p: [0, -9, 0], q: [0, 0, 0, 1] } });
    this.minis = Object.keys(NAMES).map(id => b('bench:' + id, NAMES[id], 0)); this.ctrl = { fit: b('fit', 'Fit check'), stress: b('stress', 'Pull test'), print: b('print', 'Print'), back: b('putback', 'Put back') };
    this.knob = { name: 'Version', label: 'Version', rail: true, p: [0, 0, 0], q: [0, 0, 0, 1], s: 1, v: [0, 0, 0], w: [0, 0, 0], by: [], hot: 0, rest: true, min: 1, max: 1 };
  }
  get on() { return this.W.mod == 'mask'; }
  get big() { return this.on && this.W.mask.s > 2; }
  get full() { return FULL[this.W.project]; }
  get focus() { return this.mode == 'fit' || this.mode == 'stress'; }
  lit(id) { return this.on && (id == 'pull' ? this.W.exT > 0 : id == { fit: 'fit', stress: 'stress', ver: 'vers' }[this.mode]); }
  // the controls only exist around the part you're reaching for
  get tools() { const p = this.sel, c = this.ctrl; return !p || this.focus ? [] : [...(p == this.W.chin ? [c.fit, c.stress] : []), c.print, ...(p.loose && !p.back ? [c.back] : [])]; }
  get btns() { return !this.on || this.duo ? [] : [...(this.selA > .5 ? this.tools : []), ...this.minis.filter(b => b.id != 'bench:' + this.W.project)]; }
  get extra() { return this.on && this.mode == 'ver' ? [this.knob] : []; }
  get versions() { return VERSIONS[this.W.project]; }
  defs(id) { return id == 'mask' ? buildBigMask() : this.W.piece(id); }
  // ---------- where things sit, from the dock ----------
  at(v) { const d = this.W.dock; return add(d.p, qrot(d.q, v)); }
  notch(u) { return this.at([(u / 4 - .5) * RAIL.w, RAIL.y, RAIL.z]); }
  // full size stands ahead of you with its chin off the floor. Real size comes in over the dock, within reach
  seat(q) { const W = this.W, s = W.mask.s, k = smooth((s - 1.8) / 2.5), near = add(W.dock.p, qrot(W.dock.q, [0, .1 + .145 * Math.min(s, 1.5), 0])), far = this.at(SPOT.stage); far[1] = Math.max(far[1], .128 * s + .04); return { p: mix(near, far, k), q: qmul(q, qaxis([0, 1, 0], this.spin)) }; }
  center(p) { const w = this.W.pose(p); return add(w.p, qrot(w.q, mul(p.d.c, w.s))); }
  // measurements, straight from the model at life size
  extent() { if (this.ext?.id != this.W.project) { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const p of this.W.parts) for (const s of p.d.subs) { const v = s.m.v; for (let i = 0; i < v.length; i += 6) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[i + k]); hi[k] = Math.max(hi[k], v[i + k]); } } this.ext = { id: this.W.project, x: sub(hi, lo) }; } return this.ext.x; }
  // where a strap clips on: the highest point at the chin cup's widest edge
  clip(d) { if (!d.clip) { const v = d.subs.find(s => s.look == 'solid').m.v; let c = [0, -9, 0]; for (let i = 0; i < v.length; i += 6) if (v[i] > d.hi[0] - .004 && v[i + 1] > c[1]) c = [v[i], v[i + 1], v[i + 2]]; d.clip = c; } return d.clip; }
  // a point on the front of the chin cup: u from side to side, v from bottom to top
  chinAt(u, v = 0) { const c = this.W.chin, w = this.W.pose(c), { lo, hi } = c.d, x = u * .9; return add(w.p, qrot(w.q, mul([hi[0] * x, (lo[1] + hi[1]) / 2 + (hi[1] - lo[1]) * v * .5, lo[2] + (hi[2] - lo[2]) * Math.sqrt(Math.max(0, 1 - x * x))], w.s))); }
  // ---------- what the room does to each part ----------
  verOf(p) { return this.versions.findIndex(v => v[3].includes(p.d.name)); }
  arrived(p) { const k = this.verOf(p); return k <= 0 ? 1 : smooth(this.u - (k - 1)); }
  vis(p) { return !this.on ? 1 : p.gone ? 0 : this.arrived(p); }
  home(p, r) {
    if (!this.on) return r; const W = this.W, m = W.mask, a = this.arrived(p), z = p == W.chin ? this.f : 0, ex = W.ex, c = p.d.c, i = p.i, T = W.t; let o = mul(p.d.off, ex + 1.6 * (1 - a)), k = 1;
    if (ex) o = add(o, mul([Math.sin(T * .8 + i), Math.sin(T * .7 + i * 2), 0], .0035 * ex)); if (z) { k = 1 + (this.big ? -.2 : .15) * z; o = mix(o, sub(this.big ? [0, -.03, .125] : [0, -.03, .1], mul(c, k)), z); }
    // opened plates drift a little, each about its own middle
    const x = ex * .12 * (1 - z), side = /^Left/.test(p.name) ? 1 : /^Right/.test(p.name) ? -1 : 0, q = x ? qmul(m.q, qmul(qaxis([0, 1, 0], ex * .2 * side * (1 - z) + x * Math.sin(T * .43 + i * 3)), qaxis([1, 0, 0], x * Math.sin(T * .5 + i)))) : m.q, s = r.s * k;
    return { p: sub(add(m.p, qrot(m.q, add(mul(o, m.s), mul(c, s)))), qrot(q, mul(c, s))), q, s };
  }
  // it sways when you leave it alone, and holds still when it's open or there's something to read off it
  yaw(y) { return y * (this.big ? .3 : 1) * (1 - (this.hold || 0)); }
  // one part of a piece, as something the Fabricator can print on its own: "mask/Chin cup"
  part(id) { const [piece, name] = id.split('/'); const L = this.defs(piece).filter(p => p.name == name); return L.length ? L : this.W.piece(piece).filter(p => p.name == name); }
  // ---------- tools ----------
  enter() { this.bt = 0; this.spin = this.spinV = 0; this.sel = null; this.selA = 0; this.openT = 0; this.wide = false; this.W.mask.s = this.sizeTo = this.full; this.W.mask.docked = true; this.W.ex = this.W.exT = 0; for (const p of this.W.parts) { p.gone = null; p.loose = false; p.back = 0; p.grow = 0; p.st = null; } this.check(); const d = this.W.seat(); this.W.mask.p = d.p; this.W.mask.q = d.q; }
  close() { this.mode = null; }
  tidy() { const W = this.W; for (const h of W.hands) if (h.hold && (h.hold == W.mask || h.hold.d)) W.drop(h, true); if (W.mask.st) W.unstash(W.mask); W.mask.docked = true; for (const p of W.parts) if (p.loose || p.st) { if (p.st) W.unstash(p); W.goHome(p); } }
  begin(mode) { this.mode = this.show = mode; this.t = 0; this.done = false; if (mode != 'ver') { this.sel = this.W.chin; this.spin = this.spinV = 0; } }
  // returns true when the tap was only for this room; anything else carries on in world.js
  act(id) {
    const W = this.W, was = this.mode;
    if (id.startsWith('bench:')) { const p = id.slice(6); if (p == W.project) this.emit('same', p); else { W.setProject(p); W.emit('project', p); } return true; }
    if (id == 'pull' || id == 'reset') { this.close(); if (id == 'reset') { this.spin = this.spinV = 0; this.sizeTo = this.full; W.sizeT = 1; } if (id == 'reset') this.restore(); return false; }
    if (id == 'size') { this.close(); this.sizeTo = Math.abs(W.mask.s - 1) > .02 ? 1 : this.full; return false; }
    if (id == 'back') { this.restore(); return false; }
    if (id == 'fit' || id == 'stress') { if (was == id) { this.close(); this.emit('off'); return true; } if (W.project != 'mask') { this.emit('nochin', id); return true; } if (W.chin.gone) { this.emit('away', W.chin); return true; } this.tidy(); this.begin(id); this.emit(id); return true; }
    if (id == 'vers') { if (was == 'ver') { this.close(); this.emit('off'); return true; } this.tidy(); this.restore(); W.exT = 0; this.begin('ver'); this.u = 4; this.emit('ver'); return true; }
    if (id == 'print') { if (this.sel) this.launch(this.sel, [0, .6, 0]); return true; }
    if (id == 'putback') { if (this.sel) { for (const h of [...this.sel.by]) W.drop(h, true); W.goHome(this.sel); } return true; }
    if (id == 'send') { this.emit('how'); return true; }
    if (id == 'tofab' || id == 'tosuit') { const to = id == 'tofab' || craftPiece(W.project) >= 0 /* a weapon part has to be printed first */ ? 'fab' : 'suit'; if (id == 'tosuit' && to == 'fab') { this.sel = null; this.emit('first'); } const p = to == 'fab' && (W.parts.find(x => x.by.length) || this.sel); /* a part you hold or reach for goes on its own; otherwise it's the whole piece */ if (p) { this.launch(p, [0, .6, 0]); return true; } this.close(); this.flights.push({ t: 0, to, whole: true, name: NAMES[W.project], piece: W.project, from: W.mask.p, q: W.mask.q, s: 1, v: [0, 1, 0] }); this.emit('fly', W.mask); return true; }
    return false;
  }
  // a scrapped part can be hurried back. One at the Fabricator can't
  restore() { for (const p of this.W.parts) if (p.gone?.bin) p.gone = null; }
  // ---------- a part you send to print is off the piece until its print is done: on its way there, waiting in line, or on the bed ----------
  get printing() { const F = this.W.fab, j = F?.job; return [...this.flights.filter(f => f.to == 'fab'), ...(F?.queue?.fab || []), ...(j && j.prog < 1 ? [j] : [])].map(x => x.piece); }
  // worked out from the queue and the bed each time, so it still holds after changing rooms, switching pieces or reloading
  check() { const L = this.printing; for (const p of this.W.parts) { const out = L.includes(this.W.project + '/' + p.name); if (out && !p.gone) { for (const h of [...p.by]) this.W.drop(h, true); Object.assign(p, { gone: { t: 0 }, loose: false, back: 0, grow: 0, st: null }); } else if (p.gone && !p.gone.bin) p.gone.done = !out; } }
  // the parts still at the Fabricator, in words
  get missing() { const L = this.on ? this.W.parts.filter(p => p.gone && !p.gone.bin && !p.gone.done) : []; return !L.length ? '' : L.length > 1 ? L.length + ' parts' : 'the ' + L[0].name.toLowerCase(); }
  // ---------- throwing a part to the Fabricator ----------
  get fabAt() { return add(this.at(SPOT.fab), [0, .16, 0]); }
  flick(b, pk) { const sp = len(pk); if (!this.on || !b.d || b.st) return false; const c = this.center(b), d = sub(this.fabAt, c); if (len(d) > .7 && (sp < FLICK || (d[0] * pk[0] + d[2] * pk[2]) / ((Math.hypot(d[0], d[2]) * sp) || 1) < .4)) return false; /* let go right over it, or thrown its way */ this.launch(b, pk); return true; }
  launch(b, v) { const W = this.W; if (b.gone) return; const from = this.center(b), w = W.pose(b); for (const h of [...b.by]) W.drop(h, true); this.close(); this.flights.push({ t: 0, to: 'fab', b, name: b.name, piece: W.project + '/' + b.name, from, q: w.q, s: w.s, v }); Object.assign(b, { gone: { t: 0 }, loose: false, back: 0, grow: 0, st: null, v: [0, 0, 0], w: [0, 0, 0], hot: 0 }); this.sel = null; this.emit('fly', { p: from }); }
  // ---------- the scrap bin: a part let go over it dissolves, and the piece grows its own back in place. A throw at the Fabricator is checked first (see drop in world.js) ----------
  get overBin() { return this.on && this.W.parts.some(p => p.by.length && this.W.fab.overBin(this.center(p))); }
  scrap(b) { const W = this.W, p = this.on && b.d && !b.st && this.center(b); if (!p || !W.fab.overBin(p)) return false; W.fab.gone = { piece: W.project + '/' + b.name, name: b.name, p, q: b.q, size: b.s, t: 0 }; Object.assign(b, { gone: { t: 0, bin: true }, loose: false, back: 0, grow: 0, v: [0, 0, 0], w: [0, 0, 0], hot: 0 }); this.sel = null; this.emit('scrap', b); return true; }
  land(f) { this.flights = this.flights.filter(x => x != f); this.landT = f.to == 'fab' ? 0 : 9; this.emit('sent', { name: f.name, piece: f.piece, to: f.to, p: f.to == 'fab' ? this.fabAt : this.at(SPOT.suit) }); }
  // ---------- your hands ----------
  // one hand on the piece turns it
  turn(b, e, dt) { if (!this.big) return false; const h = b.by[0], dx = dot(sub(h.p, h.lp), qrot(this.W.dock.q, [1, 0, 0])) * (this.W.desk ? 2 : 3.2); this.spin += dx; if (dt > 0) this.spinV += (dx / dt - this.spinV) * e(14); const d = this.W.seat(); b.p = d.p; b.q = d.q; return true; }
  // both hands pinched in the air: side to side opens the piece, top and bottom resizes it
  air() {
    const W = this.W, [a, c] = W.hands; if (this.duo) return this.pulling(); if (W.off || W.paused || !a.ok || !c.ok || !a.pinch || !c.pinch || W.menu >= 0 || Math.abs(a.pt - c.pt) > .4 || W.t - Math.max(a.pt, c.pt) > .25) return;
    if (W.hands.some(h => h.hold && h.hold != W.mask && !h.gfar || h.over && !h.over.far && !h.hold && h.over.o != W.mask || h.hold == W.dock)) return; // touching something means you want that thing
    for (const h of [c, a]) if (h.hold) { const o = h.hold; o.by = []; h.hold = null; for (const x of W.hands) if (x.hold == o) x.hold = null; if (o == W.mask) o.docked = true; } for (const h of [c, a]) if (h.undo) { Object.assign(h.undo.b, h.undo.was, { by: [] }); h.undo = null; } this.both(a, c);
  }
  both(a, c) { const v = sub(c.p, a.p), l = len(v), W = this.W; this.duo = { a, c, d: l, ex: W.ex, s: W.mask.s, open: Math.abs(v[1]) < l * .72 }; W.sizeT = 0; this.close(); this.emit('duo', this.duo.open); }
  pulling() {
    const d = this.duo, W = this.W, { a, c } = d; if ([a, c].some(h => h.lost > .25 || h.ok && h.open > .09)) { this.duo = null; if (d.open) W.exT = W.ex < .3 ? 0 : Math.max(.6, W.ex); else { this.sizeTo = Math.abs(W.mask.s - 1) < .06 ? 1 : W.mask.s; W.sizeT = 1; } return; } // it keeps the size you leave it at, and clicks to life size when you're close
    if (!a.ok || !c.ok) return;
    const l = len(sub(c.p, a.p)); if (!d.open) { W.mask.s = cl(d.s * l / Math.max(.05, d.d), .5, 8); return; } let x = d.ex + (l - d.d) / .32; if (x < 0 || x > 1) { x = cl(x); d.d = l; d.ex = x; } W.ex = W.exT = x < .03 ? 0 : x;
  }
  pull2(b) { if (!this.on) return false; const [a, c] = b.by; b.by = []; a.hold = c.hold = null; b.docked = true; this.both(a, c); return true; }
  pick(h, see) { for (const o of this.extra) { const l = len(sub(h.p, o.p)); if (l < .06) see(o, l - .03); } }
  aim(f) { for (const o of this.extra) f(o, o.p, .02); }
  // a part you take shrinks to its real size on the way to your hand
  took(b) { if (b.s > 1.05) b.grow = 1; this.sel = b; this.keep = 1; }
  // ---------- each frame ----------
  step(dt, head) {
    const W = this.W, e = k => 1 - Math.exp(-dt * k), to = (x, g, k) => { x += (g - x) * e(k); return Math.abs(g - x) < .004 ? g : x; }; this.lock += dt; this.landT += dt; for (const f of [...this.flights]) if ((f.t += dt) > 1.05 || !this.on) this.land(f);
    if (!this.on) { this.mode = null; this.f = this.a = this.selA = 0; this.u = 4; this.duo = this.sel = null; return; }
    const b0 = this.bt; this.bt += dt; this.t += dt; for (const x of [BUILD.plates[0], ...[0, 1, 2, 3, 4, 5].map(i => 1.15 + i * .27)]) if (b0 < x && this.bt >= x) this.emit(x == BUILD.plates[0] ? 'rise' : 'plate'); if (b0 < BUILD.scan[0] && this.bt >= BUILD.scan[0]) this.emit('scan');
    this.a = to(this.a, this.mode ? 1 : 0, 9); this.f = to(this.f, this.focus ? 1 : 0, 5); this.hold = to(this.hold || 0, W.ex > .3 || this.focus || W.mask.by.length ? 1 : 0, 3);
    if (!W.mask.by.length) { this.spin += this.spinV * dt; this.spinV *= Math.exp(-dt * 1.8); if (Math.abs(this.spinV) < .01) this.spinV = 0; }
    if (W.ex > .55) { this.openT += dt; if (!this.wide) { this.wide = true; this.emit('opened', W.parts.length); } } else this.openT = 0; if (this.wide && W.ex < .02) { this.wide = false; this.lock = 0; for (const p of W.parts) if (p.loose && !p.by.length && !p.st) W.goHome(p); this.emit('locked', W.parts.find(p => p.gone?.bin)); }
    if (this.mode == 'fit' && !this.done && this.t > SCAN_AT[1] + .2) { this.done = true; this.emit('fits'); } if (this.mode == 'stress' && !this.done && this.t > LOAD_AT[1] + .2) { this.done = true; this.emit('holds'); } if (this.focus && this.done && this.t > 11) this.close(); // the result stays up long enough to read, then the piece closes again
    this.check(); for (const p of W.parts) if (p.gone && ((p.gone.t += dt), p.gone.bin ? p.gone.t > REGROW : p.gone.done)) { // a scrapped part grows back, and a printed one flies home once its print is done
      const bin = p.gone.bin; p.gone = null; if (bin) { this.emit('home', p); continue; } Object.assign(p, { p: sub(this.fabAt, mul(p.d.c, .5)), q: W.mask.q, s: .5, loose: true }); W.goHome(p); this.emit('home', p); }
    // the version slider: the knob follows your hand along the rail and settles on the nearest version
    const k = this.knob, h = k.by[0], x = h && qrot(qinv(W.dock.q), h.p)[0]; if (this.mode != 'ver') { if (h) W.drop(h, true); this.drag = null; this.u = to(this.u, 4, 7); }
    else if (h) { this.drag = this.drag || { x, u: this.u }; this.u = cl(this.drag.u + (x - this.drag.x) / RAIL.w * 4, 0, 4); } else { this.drag = null; this.u = to(this.u, Math.round(this.u), 12); }
    const n = Math.round(this.u); if (this.mode == 'ver' && n != this.n) { if (this.n != null) this.emit('version', this.versions[n]); this.n = n; } if (this.mode != 'ver') this.n = null;
    k.p = this.notch(this.u); k.rest = true; k.v = [0, 0, 0]; k.w = [0, 0, 0];
    // which part you're reaching for: in your hand first, then the one you touch or point at. It stays chosen while you go for its controls
    const T = this.tools, held = W.parts.find(p => p.by.length), over = W.hands.map(o => o.ok && o.over && o.over.o).find(o => o && o.d && (W.ex > .5 || o.loose) && !o.gone), busy = W.hands.some(o => o.over && T.includes(o.over.o)) || T.some(b => b.hot > .2);
    if (this.duo) { this.sel = null; this.selA = 0; } else if (this.focus) { this.sel = W.chin; this.keep = 1; } else if (held) { this.sel = held; this.keep = 1; } else if (busy) this.keep = 1; else if (over && over != this.sel) { this.dwell = this.next == over ? (this.dwell || 0) + dt : 0; this.next = over; if (this.dwell > .14) { this.sel = over; this.keep = 1; } } else if (over) this.keep = 1; else if ((this.keep = (this.keep || 0) - dt) < 0 || this.mode) this.sel = null;
    if (this.sel && (this.sel.gone || !W.parts.includes(this.sel) || !this.sel.loose && W.ex < .4 && !this.focus)) this.sel = null; this.selA = to(this.selA, this.sel && !W.fab.binHot ? 1 : 0, 9); // over the bin, its controls get out of the way
    const busyEye = W.parts.some(p => /^Left (lens|eye)|frames/.test(p.name) && (p.loose || p.gone)) || this.mode || W.mask.by.length || this.duo; this.armA = to(this.armA || 0, this.bt > BUILD.done ? 1 : 0, 3); this.armW = to(this.armW || 0, W.project == 'mask' && this.bt > BUILD.done + 1 && !busyEye && W.ex < .1 ? 1 : 0, 2.5);
    if (head) { this.head = head; this.lay(head); }
    for (const b of [...this.minis, ...Object.values(this.ctrl)]) { b.wait -= dt; b.hot = Math.max(0, b.hot - dt * 6); b.press = Math.max(0, b.press - dt * 4); if (W.hands.some(o => o.ok && o.over && o.over.o == b)) b.hot = 1; }
  }
  // controls fan out over the part. They keep the same size to your eye, near or far
  lay(head) {
    const W = this.W, face = p => { const v = sub(head, p); return qaxis([0, 1, 0], Math.atan2(v[0], v[2])); }; const N = [0, 0]; for (const b of this.minis) if (b.id != 'bench:' + W.project) { const up = craftPiece(b.id.slice(6)) >= 0 ? 1 : 0, n = N[up]++, p = this.at(up ? [-.3 - n * .105, .2, -.06 + n * .035] /* weapon parts, on a row of their own */ : [-.28 - n * .1, .02, -.02 * n]); b.k = 1; b.hw = b.hh = .055 * b.k; b.at = { p, q: face(p) }; }
    if (!this.sel) return; const T = this.tools, c = this.center(this.sel), w = W.pose(this.sel), d = Math.max(.25, len(sub(head, c))), q = face(c), k = Math.max(.022, d * .034), z = this.sel.d.lo ? mul(sub(this.sel.d.hi, this.sel.d.lo), w.s / 2) : [.05 * w.s, .05 * w.s, 0], rx = Math.max(Math.max(z[0], z[2] * .7) + k * 2.6, k * (T.length > 3 ? 5.6 : 4.4)), ry = z[1] + k * 1.7; this.ring = { c, q, rx, ry, k };
    T.forEach((b, i) => { const a = (T.length == 1 ? 90 : 158 - i * 136 / (T.length - 1)) * Math.PI / 180; b.k = k; b.ang = a; b.hw = k * 1.9; b.hh = k * .85; b.at = { p: add(c, qrot(q, [Math.cos(a) * rx, Math.sin(a) * ry, z[2] * .6 + .02])), q }; });
  }
}
// ---------- what HELIX says and plays when this room does something. The tools come from app.js ----------
let told = false;
export function mfgSays(e, b, { say, tip, play, send, missing }) {
  if (e == 'fit') { play('pull'); say('Checking the chin cup.'); } else if (e == 'fits') { play('good'); say('It fits. Two millimeters to spare at the jaw.' + (told ? '' : ' That clearance is a sample number for now.')); told = true; }
  else if (e == 'stress') { play('pull'); say('Forty newtons on each strap.'); } else if (e == 'holds') { play('good'); say('It holds. The load gathers at the strap clips.'); }
  else if (e == 'nochin') { play('bad'); say((b == 'fit' ? 'The fit check' : 'The pull test') + ' only knows the chin cup so far. Bring up the mask first.'); }
  else if (e == 'away') { play('bad'); say(b.gone?.bin ? 'One second. A new ' + b.name.toLowerCase() + ' is on its way.' : 'The ' + b.name.toLowerCase() + ' is at the Fabricator.'); }
  else if (e == 'ver') { play('pull'); say('Pinch the slider and drag back through the versions.'); } else if (e == 'version') { play('touch'); if (b[0] == 'V1') tip('v1', 'This is where it started.'); }
  else if (e == 'first') tip('first', 'It has to be printed first. Sending it to the fabricator.'); else if (e == 'how') say('Throw a part at the Fabricator, on your right. For the whole thing, say send to the fabricator.');
  else if (e == 'same') play('touch'); else if (e == 'off') play('close');
  else if (e == 'rise') play('rise'); else if (e == 'plate') play('plate', Math.random() * 1.4 - .7); else if (e == 'scan') { play('scanup'); }
  else if (e == 'duo') play('join'); else if (e == 'opened') { play('open'); tip('opened', b + ' parts. Do keep track of them. Take one, or throw it at the Fabricator.'); }
  else if (e == 'locked') { play('slam'); if (b) say('The ' + b.name.toLowerCase() + ' is on its way back.'); else if (missing) say('Closed, without ' + missing + '. Back when the printing is done.'); } else if (e == 'home') play('lock');
  else if (e == 'scrap') { play('toss', -.6); say('Scrapped the ' + b.name.toLowerCase() + '. The piece grows a fresh one.'); }
  else if (e == 'fly') play('flick', .3); else if (e == 'sent') { play('catch', b.to == 'fab' ? .7 : -.7); send(b); }
}
