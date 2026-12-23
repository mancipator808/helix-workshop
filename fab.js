// The Fabricator: pieces sent from Manufacturing print here, layer by layer, under three arms on a halo ring.
// The print is simulated. The headset can't talk to the real printer, so times and layers are estimates from the piece's size.
import { add, sub, dot, len, mul, mix, qmul, qmix, qaxis, qrot, qinv } from './math.js?v=53';
import { SPOT } from './mfg.js?v=53';
const ROW = 5; // finished parts shown beside the bed at once, newest first
const LAYER = .2; // mm per layer, shown on the job panel
export class Fab {
  constructor(world, emit) { this.W = world; this.emit = emit; this.t = 0; this.queue = null; this.items = []; this.box = {}; this.fast = true; this.shelf = []; this.bodies = new Map(); // shelf: finished parts off the bed, standing in a row beside it
    try { this.job = JSON.parse(localStorage.fabjob || 'null'); this.fast = localStorage.fabfast != '0'; this.shelf = JSON.parse(localStorage.fabshelf || '[]'); } catch { this.job = null; } if (this.job?.saved) this.away(Date.now() - this.job.saved); this.sync(); }
  keep() { this.sync(); if (this.job) this.job.saved = Date.now(); try { localStorage.fabjob = JSON.stringify(this.job); localStorage.fabshelf = JSON.stringify(this.shelf); localStorage.fabfast = this.fast ? '1' : '0'; } catch {} }
  feed(queue) { this.queue = queue; }
  // where things sit: the bed floats above the projector, the chamber rises over it
  // the scrap bin, low on the left of the dock: drop a finished part in and it dissolves. Manufacturing has it too, further left past the other pieces, on the opposite side from the Fabricator
  get bin() { const W = this.W, p = add(W.dock.p, qrot(W.dock.q, this.far ? SPOT.bin : [-.36, .02, .03])); return { p, q: W.dock.q, top: add(p, [0, .11, 0]) }; }
  overBin(p) { const d = sub(p, this.bin.top); return Math.hypot(d[0], d[2]) < .1 && d[1] > -.09 && d[1] < .22; }
  scrap(b) { const e = this.entry(b); if (!e) return; this.gone = { piece: e.piece, name: e.name, p: b.p, q: b.q, t: 0 }; this.lose(e); this.emit('scrap', e); }
  get bed() { const W = this.W; return { p: add(W.dock.p, qrot(W.dock.q, [0, .14, -.06])), q: W.dock.q }; }
  // Manufacturing has the Fabricator too, off to your right: the same prints stand there and can be picked up there
  get far() { return this.W.mod == 'mask'; }
  from(v) { const W = this.W; return add(W.dock.p, qrot(W.dock.q, v)); }
  // how big a piece is drawn on the pad in Manufacturing, a little bigger than on the bed because it's further away
  farSize(id) { return Math.min(1.2, .2 / Math.max(...this.bounds(id).ext)); }
  // where a finished part waits: i is -1 on the bed, or its place in the row beside it
  spot(b, i) { const x = this.bounds(b.piece), W = this.W, far = this.far, big = Math.max(...x.ext) * x.s;
    if (i < 0) { const s = far ? this.farSize(b.piece) : x.s, up = x.ext[1] * s / 2, bob = .003 * Math.sin(this.t * 1.4); return far ? { p: this.from(add(SPOT.fab, [0, .018 + up + bob, 0])), q: this.turn(), s: s / x.s } : { p: add(this.bed.p, [0, Math.max(.03, .01 + up) + bob, 0]), q: this.turn(), s: 1 }; }
    return { p: this.from(far ? [.6 + .045 * i, .1, -.36 + .14 * i] : [.28 + .115 * i, .08, -.17 + .01 * i] /* behind the sticky note pads, clear of them */), q: qmul(W.dock.q, qaxis([0, 1, 0], this.t * .25 + i)), s: Math.min(far ? 1.2 : 1, (far ? .12 : .09) / big) }; }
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
      for (const h of [...(this.bodies.get(j)?.by || [])]) this.W.drop(h, true); this.lose(j); this.emit('send', j); return 'sent'; } }
  // every finished part back to its place
  tidy() { for (const b of this.bodies.values()) { for (const h of [...b.by]) this.W.drop(h, true); this.rest(b); b.free = false; b.grow = 0; b.snap = true; } this.sync(); }
  rest(b) { b.rest = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; }
  // how far a point is from the finished part's surface box, so pinching anywhere on it counts, not just its middle
  gap(b, p) { const x = this.bounds(b.piece), l = qrot(qinv(b.q), sub(p, b.p)); let d = 0; for (let k = 0; k < 3; k++) { const o = Math.abs(l[k]) - x.ext[k] * x.s * b.s / 2; if (o > 0) d += o * o; } return Math.sqrt(d); }
  pick(h, see) { for (const b of this.items) { const d = this.gap(b, h.p); if (d < .06) see(b, d - .03); } }
  aim(f) { for (const b of this.items) { const x = this.bounds(b.piece); f(b, b.p, Math.max(.05, Math.max(...x.ext) * x.s * b.s * .45)); } }
  // looking at a finished part, or reaching toward it, is enough: it doesn't need exact aim. look is where your head faces, from eye.
  // Your eyes drop further than your head for things down low, so it's more forgiving below than above
  seen(h, eye, look) {
    if (!eye || !look || !this.items.length) return null; const yp = v => [Math.atan2(v[0], -v[2]), Math.atan2(v[1], Math.hypot(v[0], v[2]))], wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ang = (a, b) => Math.acos(Math.max(-1, Math.min(1, dot(a, b) / (len(a) * len(b) || 1)))); const f = yp(look), arm = sub(h.p, eye); let best = null;
    for (const b of this.items) { const v = sub(b.p, eye), l = len(v); if (b.by.length || l < .2 || l > 4) continue; const [y, p] = yp(v), dy = wrap(y - f[0]) * Math.cos(p), dp = p - f[1], gaze = Math.hypot(dy / .3, dp > 0 ? dp / .16 : dp / .42); if (gaze > 1) continue;
      const reach = Math.min(ang(arm, v), h.ray ? ang(h.ray.d, sub(b.p, h.ray.o)) : 9), k = gaze + reach; if (!best || k < best.k) best = { b, k, gaze, reach, d: l }; }
    return best; }
  // picking a print up clears the bed, so the next one in the queue can start
  grabbed(b) { b.free = b.snap = false; b.grow = 1; if (this.job && this.entry(b) == this.job) this.stow(); this.emit('grab', b); }
  // let go: into the bin, back on the bed if it's empty, back in the row if you were still beside it, or it stays where you put it
  drop(b) { this.rest(b); const e = this.entry(b); if (!e) return true; if (this.overBin(b.p)) { this.scrap(b); return true; } const c = this.spot(b, -1).p; b.free = len(sub(b.p, c)) > (this.far ? .2 : .12); if (!b.free && !this.job) { this.shelf = this.shelf.filter(x => x != e); this.job = e; } this.keep(); if (b.free) this.emit('place', b); return true; }
  step(dt) { this.t += dt; this.auto(dt); const j = this.job; this.binHot = this.items.some(o => o.by.length && this.overBin(o.p)) || this.far && this.W.mfg.overBin; if (this.gone && (this.gone.t += dt) > 1.4) this.gone = null;
    // a fast print takes about a minute so you can watch it; real time follows the estimate, and keeps going while you're away
    if (j && j.prog < 1 && !j.paused) { const was = j.prog; j.prog = Math.min(1, j.prog + dt / (this.fast ? 60 : j.min * 60)); if (j.prog >= 1) { this.keep(); const o = this.part(j); Object.assign(o, this.spot(o, -1), { snap: false }); if (!this.far) o.q = this.bed.q; /* it lifts and turns from where it was printed */ this.emit('done', j); } else if (Math.floor(was * 20) != Math.floor(j.prog * 20)) this.keep(); }
    let i = 0; const k = 1 - Math.exp(-dt * 7); for (const o of this.items) { if (o.by.length) continue; this.rest(o); if (o.free) continue; const bed = this.job && this.bodies.get(this.job) == o, w = this.spot(o, bed ? -1 : i++); o.grow = 0; if (o.snap) { Object.assign(o, w); o.snap = false; } else { o.p = mix(o.p, w.p, k); o.q = qmix(o.q, w.q, k); o.s += (w.s - o.s) * k; } } }
  // time spent away counts too when printing in real time
  away(ms) { const j = this.job; if (j && j.prog < 1 && !j.paused && !this.fast) { j.prog = Math.min(1, j.prog + ms / 6e4 / j.min); this.keep(); } }
}
