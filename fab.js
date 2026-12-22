// The Fabricator: pieces sent from Manufacturing print here, layer by layer, under three arms on a halo ring.
// The print is simulated. The headset can't talk to the real printer, so times and layers are estimates from the piece's size.
import { add, sub, len, mul, qid, qmul, qaxis, qrot, qinv } from './math.js?v=45';
const LAYER = .2; // mm per layer, shown on the job panel
export class Fab {
  constructor(world, emit) { this.W = world; this.emit = emit; this.t = 0; this.queue = null; this.items = []; this.box = {}; this.fast = true; this.shelf = []; // finished parts moved off the bed to make room
    try { this.job = JSON.parse(localStorage.fabjob || 'null'); this.fast = localStorage.fabfast != '0'; this.shelf = JSON.parse(localStorage.fabshelf || '[]'); } catch { this.job = null; } if (this.job?.saved) this.away(Date.now() - this.job.saved); this.sync(); }
  keep() { if (this.job) this.job.saved = Date.now(); try { localStorage.fabjob = JSON.stringify(this.job); localStorage.fabshelf = JSON.stringify(this.shelf); localStorage.fabfast = this.fast ? '1' : '0'; } catch {} }
  feed(queue) { this.queue = queue; }
  // where things sit: the bed floats above the projector, the chamber rises over it
  // the scrap bin, low on the left of the dock: drop a finished part in and it dissolves
  get bin() { const W = this.W, p = add(W.dock.p, qrot(W.dock.q, [-.36, .02, .03])); return { p, q: W.dock.q, top: add(p, [0, .11, 0]) }; }
  overBin(p) { const d = sub(p, this.bin.top); return Math.hypot(d[0], d[2]) < .1 && d[1] > -.09 && d[1] < .22; }
  scrap(b) { const j = this.job; if (!j) return; this.gone = { piece: j.piece, name: j.name, p: b.p, q: b.q, t: 0 }; this.job = null; this.held = null; this.keep(); this.sync(); this.emit('scrap', j); }
  get bed() { const W = this.W; return { p: add(W.dock.p, qrot(W.dock.q, [0, .14, -.06])), q: W.dock.q }; }
  // size of a piece, in its own units, so it can be scaled to fit the bed and cut layer by layer
  bounds(id) { if (this.box[id]) return this.box[id]; const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const P of this.W.piece(id)) for (const s of P.subs) { const v = s.m.v; for (let i = 0; i < v.length; i += 6) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[i + k]); hi[k] = Math.max(hi[k], v[i + k]); } }
    const ext = sub(hi, lo), s = Math.min(1, .17 / Math.max(ext[0], ext[2]), .15 / ext[1]); return this.box[id] = { lo, hi, ext, s, mm: ext.map(x => Math.round(x * s * 1000)) }; }
  // minutes a real print would take: a rough guess from the piece's size, shown as an estimate
  est(id) { const b = this.bounds(id), v = b.mm[0] * b.mm[1] * b.mm[2] / 1e3; return Math.round(25 + v * .05); }
  layers(id) { return Math.max(1, Math.round(this.bounds(id).mm[1] / LAYER)); }
  get state() { return !this.job ? 'idle' : this.job.prog >= 1 ? 'ready' : this.job.paused ? 'paused' : 'printing'; }
  sync() { this.items = this.job && this.job.prog >= 1 ? [this.part()] : []; }
  part() { if (this.held && this.held.piece == this.job.piece) return this.held; const b = this.bed; return this.held = { name: this.job.name, kind: 'print', piece: this.job.piece, i: 0, p: add(b.p, [0, .03, 0]), q: b.q, s: 1, v: [0, 0, 0], w: [0, 0, 0], by: [], hot: 0, rest: true, min: 1, max: 1 }; }
  // parts thrown here from Manufacturing print one after another. A finished one makes room, and comes back to the bed once it's empty
  auto(dt) { const Q = this.queue?.fab || [], i = Q.findIndex(x => x.auto), b = this.held; if (this.state == 'ready') { this.doneT = (this.doneT || 0) + dt; if (i < 0 || this.doneT < 3 || b && b.by.length) return; this.stow(); } else this.doneT = 0; if (this.job) return; if (i >= 0) { Q.unshift(...Q.splice(i, 1)); this.start(); } else if (this.shelf.length) { this.job = this.shelf.pop(); this.keep(); this.sync(); } }
  stow() { this.shelf.push(this.job); this.job = this.held = null; }
  // a finished part you've moved off the bed isn't in the way, so the next one can start
  start() { if (this.job && this.job.prog < 1) return 'busy'; const Q = this.queue?.fab, aside = this.held && this.held.free && !this.held.by.length; if (this.job && !aside) return 'full'; if (!Q || !Q.length) return 'empty'; if (this.job) this.stow(); const n = Q.shift(); this.job = { piece: n.piece, name: n.name, prog: 0, paused: false, min: this.est(n.piece), at: Date.now() }; this.keep(); this.sync(); this.emit('start', this.job); return 'ok'; }
  act(id) { if (id == 'fstart') return this.start(); if (id == 'fpause') { if (this.state != 'printing' && this.state != 'paused') return 'none'; this.job.paused = !this.job.paused; this.keep(); return this.job.paused ? 'paused' : 'resumed'; }
    if (id == 'fspeed') { this.fast = !this.fast; this.keep(); return this.fast ? 'fast' : 'real'; }
    if (id == 'fsend') { if (this.state != 'ready') return 'none'; if (this.job.piece.includes('/')) return 'part'; // the suit maker fits whole pieces, so a single part would wait there for ever
      for (const h of [...(this.held?.by || [])]) this.W.drop(h, true); const j = this.job; this.job = null; this.held = null; this.keep(); this.sync(); this.emit('send', j); return 'sent'; } }
  tidy() { for (const b of this.items) { for (const h of [...b.by]) this.W.drop(h, true); this.rest(b); b.free = false; } }
  rest(b) { b.rest = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; }
  // how far a point is from the finished part's surface box, so pinching anywhere on it counts, not just its middle
  gap(b, p) { const x = this.bounds(b.piece), l = qrot(qinv(b.q), sub(p, b.p)); let d = 0; for (let k = 0; k < 3; k++) { const o = Math.abs(l[k]) - x.ext[k] * x.s / 2; if (o > 0) d += o * o; } return Math.sqrt(d); }
  pick(h, see) { for (const b of this.items) { const d = this.gap(b, h.p); if (d < .06) see(b, d - .03); } }
  aim(f) { for (const b of this.items) { const x = this.bounds(b.piece); f(b, b.p, Math.max(.05, Math.max(...x.ext) * x.s * .45)); } }
  grabbed(b) { this.emit('grab', b); }
  drop(b) { this.rest(b); if (this.overBin(b.p)) { this.scrap(b); return true; } b.free = len(sub(b.p, add(this.bed.p, [0, .03, 0]))) > .12; if (b.free) this.emit('place', b); return true; }
  step(dt) { this.t += dt; this.auto(dt); const j = this.job; this.binHot = this.items.some(o => o.by.length && this.overBin(o.p)); if (this.gone && (this.gone.t += dt) > 1.4) this.gone = null;
    // a fast print takes about a minute so you can watch it; real time follows the estimate, and keeps going while you're away
    if (j && j.prog < 1 && !j.paused) { const was = j.prog; j.prog = Math.min(1, j.prog + dt / (this.fast ? 60 : j.min * 60)); if (j.prog >= 1) { this.sync(); this.keep(); this.emit('done', j); } else if (Math.floor(was * 20) != Math.floor(j.prog * 20)) this.keep(); }
    const b = this.bed; for (const o of this.items) if (!o.by.length && !o.free) { o.p = add(b.p, [0, .03 + .004 * Math.sin(this.t * 1.4), 0]); o.q = qmul(b.q, qaxis([0, 1, 0], this.t * .25)); } }
  // time spent away counts too when printing in real time
  away(ms) { const j = this.job; if (j && j.prog < 1 && !j.paused && !this.fast) { j.prog = Math.min(1, j.prog + ms / 6e4 / j.min); this.sync(); this.keep(); } }
}
