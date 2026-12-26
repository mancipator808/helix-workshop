// The Fabricator: pieces sent from Manufacturing print here, layer by layer, under three arms on a carriage that climbs as they work.
// No drawing in here (see fabdraw.js). The machine is the interface: its controls show up when you reach for it, and nothing sits on a panel.
// The print is simulated. The headset can't talk to the real printer, so times and layers are estimates from the piece's size.
import { add, sub, dot, len, norm, mul, mix, qmul, qmix, qaxis, qrot, qinv } from './math.js?v=72';
import { SPOT } from './mfg.js?v=72';
const ROW = 5; // finished parts shown beside the bed at once, newest first
const LAYER = .2; // mm per layer
export const PLATE = { r: .135, col: .165 }; // the build plate, and how far out the three columns stand
const THROW = 1.5; // m/s: let go of a finished part this fast toward the scrap bin or the suit maker's ring and it flies there
export class Fab {
  constructor(world, emit) { this.W = world; this.emit = emit; this.t = 0; this.queue = null; this.items = []; this.box = {}; this.fast = true; this.ang = 0; this.angV = 0; this.ctlA = 0; this.gateK = 0; this.shelf = []; this.bodies = new Map(); this.setup(); // shelf: finished parts off the bed, standing in a row beside it
    try { this.job = JSON.parse(localStorage.fabjob || 'null'); this.fast = localStorage.fabfast != '0'; this.shelf = JSON.parse(localStorage.fabshelf || '[]'); } catch { this.job = null; } if (this.job?.saved) this.away(Date.now() - this.job.saved); this.sync(); }
  // ---------- the machine's own controls ----------
  // pause and speed sit on the front of the machine, and only while there's a print they'd change
  setup() { const b = (id, label, i) => ({ id, i, label, fab: true, hot: 0, press: 0, wait: 0, k: .026, hw: .05, hh: .022, at: { p: [0, -9, 0], q: [0, 0, 0, 1] } }); this.ctrl = [b('fpause', 'Pause', -1), b('fspeed', 'Speed', 1)]; this.plate = { name: 'Build plate', rail: true, p: [0, -9, 0], q: [0, 0, 0, 1], s: 1, v: [0, 0, 0], w: [0, 0, 0], by: [], hot: 0, rest: true, min: 1, max: 1 }; }
  get here() { return this.W.mod == 'fab'; }
  get live() { return this.here && !!this.job && this.job.prog < 1; }
  get btns() { return this.live && this.ctlA > .5 && !this.plate.by.length ? this.ctrl : []; }
  get extra() { return this.live ? [this.plate] : []; }
  get plateQ() { return qmul(this.W.dock.q, qaxis([0, 1, 0], this.ang)); }
  // how high the newest layer is, from the bed
  get layerY() { const j = this.job; if (!j) return 0; const b = this.bounds(j.piece); return b.ext[1] * b.s * Math.max(.002, j.prog); }
  // the ring the suit maker takes whole pieces from. It's only there while you're holding one
  get gate() { return this.from([.46, .3, -.4]); }
  get offer() { return this.here ? this.items.find(b => b.by.length && !b.piece.includes('/')) : null; }
  overGate(b) { return this.here && !b.piece.includes('/') && len(sub(b.p, this.gate)) < .13; }
  // which of the two a throw was meant for
  thrown(b, h, sp) { const v = h?.pk; if (!this.here || !v || sp < THROW) return null; const f = p => { const d = sub(p, b.p); return dot(d, v) / ((len(d) * len(v)) || 1); }, a = f(this.bin.top), g = b.piece.includes('/') ? -1 : f(this.gate); return Math.max(a, g) < .86 ? null : a > g ? 'bin' : 'gate'; }
  hand(b) { const e = this.entry(b); if (!e) return; this.sent = { piece: e.piece, p: b.p, q: b.q, t: 0 }; this.lose(e); this.emit('send', e); }
  // turning the plate to see round a print, and which controls to show
  machine(dt) {
    const W = this.W, P = this.plate, h = P.by[0], e = k => 1 - Math.exp(-dt * k), hs = W.hands.filter(o => o.ok), c = add(this.bed.p, qrot(W.dock.q, [0, 0, .08])); if (!this.live && h) W.drop(h, true);
    if (P.by.length) { const x = qrot(qinv(W.dock.q), P.by[0].p)[0]; if (this.grip == null) this.grip = x; const d = (x - this.grip) / PLATE.r; this.grip = x; this.ang += d; if (dt > 0) this.angV += (d / dt - this.angV) * e(14); } else { this.grip = null; this.angV += ((this.state == 'printing' ? .12 : 0) - this.angV) * e(1.8); this.ang += this.angV * dt; }
    const mid = this.live ? this.bounds(this.job.piece) : null; P.p = add(this.bed.p, [0, mid ? Math.max(.03, this.layerY / 2) : 0, 0]); P.q = W.dock.q; P.hot += ((P.by.length || hs.some(o => !o.hold && o.over?.o == P) ? 1 : 0) - P.hot) * e(12);
    const near = this.live && (W.desk || hs.some(o => !o.hold && (len(sub(o.p, c)) < .3 || o.ray && dot(norm(sub(c, o.ray.o)), o.ray.d) > .97)) || this.ctrl.some(b => b.hot > .3)); this.linger = near ? .8 : (this.linger || 0) - dt; this.ctlA += ((this.linger > 0 && this.live && !this.offer ? 1 : 0) - this.ctlA) * e(9); if (this.ctlA < .004) this.ctlA = 0;
    this.gateK += ((this.offer ? 1 : 0) - this.gateK) * e(8); this.gateHot = !!this.offer && this.overGate(this.offer); if (this.sent && (this.sent.t += dt) > 1.1) this.sent = null;
    for (const b of this.ctrl) { b.wait -= dt; b.press = Math.max(0, b.press - dt * 4); b.hot = Math.max(0, b.hot - dt * 6); if (hs.some(o => o.over?.o == b)) b.hot = 1; b.label = b.id == 'fpause' ? this.job?.paused ? 'Resume' : 'Pause' : this.fast ? 'Speed: fast' : 'Speed: real'; b.at = { p: this.from([b.i * .058, .072, .2]), q: qmul(W.dock.q, qaxis([1, 0, 0], -.55)) }; }
  }
  keep() { this.sync(); if (this.job) this.job.saved = Date.now(); try { localStorage.fabjob = JSON.stringify(this.job); localStorage.fabshelf = JSON.stringify(this.shelf); localStorage.fabfast = this.fast ? '1' : '0'; } catch {} }
  feed(queue) { this.queue = queue; }
  // where things sit: the bed floats above the projector, the chamber rises over it
  // the scrap bin, low on the left of the dock: drop a finished part in and it dissolves. Manufacturing has it too, further left past the other pieces, on the opposite side from the Fabricator
  get bin() { const W = this.W, p = add(W.dock.p, qrot(W.dock.q, this.far ? SPOT.bin : [-.36, .02, .03])); return { p, q: W.dock.q, top: add(p, [0, .11, 0]) }; }
  overBin(p) { const d = sub(p, this.bin.top); return Math.hypot(d[0], d[2]) < .1 && d[1] > -.09 && d[1] < .22; }
  scrap(b) { const e = this.entry(b); if (!e) return; this.gone = { piece: e.piece, name: e.name, p: b.p, q: b.q, t: 0 }; this.lose(e); this.emit('scrap', e); }
  get bed() { const W = this.W; return { p: add(W.dock.p, qrot(W.dock.q, [0, .14, 0])), q: W.dock.q }; }
  // Manufacturing has the Fabricator too, off to your right: the same prints stand there and can be picked up there
  get far() { return this.W.mod == 'mask'; }
  from(v) { const W = this.W; return add(W.dock.p, qrot(W.dock.q, v)); }
  // how big a piece is drawn on the pad in Manufacturing, a little bigger than on the bed because it's further away
  farSize(id) { return Math.min(1.2, .2 / Math.max(...this.bounds(id).ext)); }
  // where a finished part waits: i is -1 on the bed, or its place in the row beside it
  spot(b, i) { const x = this.bounds(b.piece), W = this.W, far = this.far, big = Math.max(...x.ext) * x.s;
    if (i < 0) { const s = far ? this.farSize(b.piece) : x.s, up = x.ext[1] * s / 2, bob = .003 * Math.sin(this.t * 1.4); return far ? { p: this.from(add(SPOT.fab, [0, .018 + up + bob, 0])), q: this.turn(), s: s / x.s } : { p: add(this.bed.p, [0, Math.max(.03, .01 + up) + bob, 0]), q: this.turn(), s: 1 }; }
    return { p: this.from(far ? [.6 + .045 * i, .1, -.36 + .11 * i] : [.28 + .115 * i, .08, -.17 + .01 * i] /* behind the sticky note pads, clear of them */), q: qmul(W.dock.q, qaxis([0, 1, 0], this.t * .25 + i)), s: Math.min(far ? 1.2 : 1, (far ? .12 : .09) / big) }; }
  turn() { return qmul(this.W.dock.q, qaxis([0, 1, 0], this.far ? -.5 + this.t * .08 : this.t * .25)); }
  // size of a piece, in its own units, so it can be scaled to fit the bed and cut layer by layer
  bounds(id) { if (this.box[id]) return this.box[id]; const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const P of this.W.piece(id)) for (const s of P.subs) { const v = s.m.v; for (let i = 0; i < v.length; i += 6) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[i + k]); hi[k] = Math.max(hi[k], v[i + k]); } }
    const ext = sub(hi, lo), s = Math.min(1, .17 / Math.max(ext[0], ext[2]), .15 / ext[1]); return this.box[id] = { lo, hi, ext, s, mm: ext.map(x => Math.round(x * s * 1000)) }; }
  // minutes a real print would take: a rough guess from the piece's size, shown as an estimate
  est(id) { const b = this.bounds(id), v = b.mm[0] * b.mm[1] * b.mm[2] / 1e3; return Math.round(25 + v * .05); }
  layers(id) { return Math.max(1, Math.round(this.bounds(id).mm[1] / LAYER)); }
  get state() { return !this.job ? 'idle' : this.job.prog >= 1 ? 'ready' : this.job.paused ? 'paused' : 'printing'; }
  // everything finished that you can pick up: what's on the bed, the newest few in the row, and any you've put down somewhere
  sync() { const L = this.shelf, all = this.job && this.job.prog >= 1 ? [...L, this.job] : L; for (const e of this.bodies.keys()) if (!all.includes(e)) this.bodies.delete(e); let n = 0; const row = []; for (let i = L.length - 1; i >= 0; i--) { const b = this.bodies.get(L[i]); if (b && (b.free || b.by.length)) row.push(b); else if (n++ < ROW) row.push(this.part(L[i])); } this.items = [...(all != L ? [this.part(this.job)] : []), ...row]; }
  part(e) { let b = this.bodies.get(e); if (!b) this.bodies.set(e, b = { name: e.name, kind: 'print', piece: e.piece, i: 0, p: this.bed.p, q: this.bed.q, s: 1, v: [0, 0, 0], w: [0, 0, 0], by: [], hot: 0, rest: true, min: 1, max: 1, snap: true }); return b; }
  entry(b) { for (const [e, x] of this.bodies) if (x == b) return e; }
  lose(e) { if (e == this.job) this.job = null; this.shelf = this.shelf.filter(x => x != e); this.keep(); }
  // whatever is in the queue prints, one after another. A finished part you leave on the bed is set aside in the row after a moment
  auto(dt) { if (this.state == 'ready') { this.doneT = (this.doneT || 0) + dt; if (this.doneT < 3) return; } else this.doneT = 0; if (this.queue?.fab?.length && (!this.job || this.job.prog >= 1)) this.start(); }
  stow() { this.shelf.push(this.job); this.job = null; this.keep(); }
  start() { if (this.job && this.job.prog < 1) return 'busy'; const Q = this.queue?.fab; if (!Q || !Q.length) return 'empty'; if (this.job) this.stow(); const n = Q.shift(); this.job = { piece: n.piece, name: n.name, prog: 0, paused: false, min: this.est(n.piece), at: Date.now() }; this.keep(); this.emit('start', this.job); return 'ok'; }
  act(id) { if (id == 'fstart') return this.start(); if (id == 'fpause') { if (this.state != 'printing' && this.state != 'paused') return 'none'; this.job.paused = !this.job.paused; this.keep(); return this.job.paused ? 'paused' : 'resumed'; }
    if (id == 'fspeed') { this.fast = !this.fast; this.keep(); return this.fast ? 'fast' : 'real'; }
    if (id == 'fsend') { const held = this.items.filter(b => b.by.length).map(b => this.entry(b)), L = held.length ? held : [...(this.state == 'ready' ? [this.job] : []), ...[...this.shelf].reverse()], j = L.find(e => !e.piece.includes('/')); if (!j) return L.length ? 'part' : 'none'; // the suit maker fits whole pieces, so a single part would wait there for ever
      const b = this.part(j); for (const h of [...b.by]) this.W.drop(h, true); this.hand(b); return 'sent'; } }
  // every finished part back to its place
  tidy() { for (const b of this.bodies.values()) { for (const h of [...b.by]) this.W.drop(h, true); this.rest(b); b.free = false; b.grow = 0; b.snap = true; } this.sync(); }
  rest(b) { b.rest = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; }
  // how far a point is from the finished part's surface box, so pinching anywhere on it counts, not just its middle
  gap(b, p) { const x = this.bounds(b.piece), l = qrot(qinv(b.q), sub(p, b.p)); let d = 0; for (let k = 0; k < 3; k++) { const o = Math.abs(l[k]) - x.ext[k] * x.s * b.s / 2; if (o > 0) d += o * o; } return Math.sqrt(d); }
  pick(h, see) { for (const b of this.items) { const d = this.gap(b, h.p); if (d < .06) see(b, d - .03); }
    if (this.live) { const l = qrot(qinv(this.W.dock.q), sub(h.p, this.bed.p)), rim = Math.hypot(Math.hypot(l[0], l[2]) - PLATE.r, l[1]), mid = len(sub(h.p, this.plate.p)); if (rim < .04 || mid < .07) see(this.plate, .035); } }
  aim(f) { for (const b of this.items) { const x = this.bounds(b.piece); f(b, b.p, Math.max(.05, Math.max(...x.ext) * x.s * b.s * .45)); } if (this.live) f(this.plate, this.plate.p, .04); }
  // looking at a finished part, or reaching toward it, is enough: it doesn't need exact aim. look is where your head faces, from eye.
  // Your eyes drop further than your head for things down low, so it's more forgiving below than above
  seen(h, eye, look) {
    if (!eye || !look || !this.items.length) return null; const yp = v => [Math.atan2(v[0], -v[2]), Math.atan2(v[1], Math.hypot(v[0], v[2]))], wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (len(a) * len(b) || 1)))); const f = yp(look), arm = sub(h.p, eye); let best = null;
    for (const b of this.items) { const v = sub(b.p, eye), l = len(v); if (b.by.length || l < .2 || l > 4) continue; const [y, p] = yp(v), dy = wrap(y - f[0]) * Math.cos(p), dp = p - f[1], gaze = Math.hypot(dy / .3, dp > 0 ? dp / .16 : dp / .42); if (gaze > 1) continue;
      const reach = Math.min(ang(arm, v), h.ray ? ang(h.ray.d, sub(b.p, h.ray.o)) : 9), k = gaze + reach; if (!best || k < best.k) best = { b, k, gaze, reach, d: l }; }
    return best; }
  // picking a print up clears the bed, so the next one in the queue can start
  grabbed(b) { b.free = b.snap = false; b.grow = 1; if (this.job && this.entry(b) == this.job) this.stow(); this.emit('grab', b); }
  // let go: into the bin, to the suit maker, back on the bed if it's empty, back in the row if you were still beside it, or it stays where you put it
  drop(b, sp = 0, hard, h) { this.rest(b); const e = this.entry(b); if (!e) return true; const play = this.W.practice /* practice throws always come back */, to = play ? null : this.thrown(b, h, sp); if (play) { this.keep(); return true; } if (this.overBin(b.p) || to == 'bin') { this.scrap(b); return true; } if (this.overGate(b) || to == 'gate') { this.hand(b); return true; } const c = this.spot(b, -1).p; b.free = len(sub(b.p, c)) > (this.far ? .2 : .12); if (!b.free && !this.job) { this.shelf = this.shelf.filter(x => x != e); this.job = e; } this.keep(); if (b.free) this.emit('place', b); return true; }
  step(dt) { this.t += dt; this.auto(dt); this.machine(dt); const j = this.job; this.binHot = this.items.some(o => o.by.length && this.overBin(o.p)) || this.far && this.W.mfg.overBin; if (this.gone && (this.gone.t += dt) > 1.4) this.gone = null;
    // a fast print takes about a minute so you can watch it; real time follows the estimate, and keeps going while you're away
    if (j && j.prog < 1 && !j.paused) { const was = j.prog; j.prog = Math.min(1, j.prog + dt / (this.fast ? 60 : j.min * 60)); if (j.prog >= 1) { this.keep(); const o = this.part(j); Object.assign(o, this.spot(o, -1), { snap: false }); if (!this.far) o.q = this.plateQ; /* it lifts and turns from where it was printed */ this.emit('done', j); } else if (Math.floor(was * 20) != Math.floor(j.prog * 20)) this.keep(); }
    let i = 0; const k = 1 - Math.exp(-dt * 7); for (const o of this.items) { if (o.by.length) continue; this.rest(o); if (o.free) continue; const bed = this.job && this.bodies.get(this.job) == o, w = this.spot(o, bed ? -1 : i++); o.grow = 0; if (o.snap) { Object.assign(o, w); o.snap = false; } else { o.p = mix(o.p, w.p, k); o.q = qmix(o.q, w.q, k); o.s += (w.s - o.s) * k; } } }
  // time spent away counts too when printing in real time
  away(ms, top = 1) { const j = this.job; if (j && j.prog < 1 && !j.paused && !this.fast) { j.prog = Math.min(top, j.prog + ms / 6e4 / j.min); this.keep(); } }
}
