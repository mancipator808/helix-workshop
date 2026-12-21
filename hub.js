// The base room: a small live model of each room sits around the projector. Pinch one to go there.
import { add, sub, len, qid, qmul, qaxis, qrot } from './math.js?v=19';
export const ROOMS = [['mask', 'Manufacturing'], ['lab', 'Web lab'], ['shoot', 'Shooter range'], ['suit', 'Suit maker', 1], ['fab', 'Fabricator', 1]];
export class Hub {
  constructor(world, emit) { this.W = world; this.emit = emit; this.t = 0; this.items = ROOMS.map(([id, name, locked], i) => ({ name, kind: 'room', id, i, locked: !!locked, p: [0, 0, 0], q: qid(), s: 1, v: [0, 0, 0], w: [0, 0, 0], by: [], hot: 0, rest: true, min: 1, max: 1 })); this.want = null; }
  spot(b) { const W = this.W, a = (b.i - (ROOMS.length - 1) / 2) * .52; return { p: add(W.dock.p, qrot(W.dock.q, [Math.sin(a) * .36, .2, -Math.cos(a) * .24 + .04])), q: qmul(W.dock.q, qaxis([0, 1, 0], -a * .7)) }; }
  tidy() { for (const b of this.items) { for (const h of [...b.by]) this.W.drop(h, true); this.rest(b); const s = this.spot(b); b.p = s.p; b.q = s.q; } }
  rest(b) { b.rest = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; }
  pick(h, see) { for (const b of this.items) { const l = len(sub(h.p, b.p)); if (l < .085) see(b, l - .04); } }
  aim(f) { for (const b of this.items) f(b, b.p, .05); }
  grabbed(b) { if (b.locked) this.emit('locked', b); else this.want = b.id; }
  drop(b) { this.rest(b); return true; }
  step(dt) { this.t += dt; for (const b of this.items) if (!b.by.length) { const s = this.spot(b); b.p = s.p; b.q = s.q; } if (this.want) { const id = this.want; this.want = null; this.W.open(id); this.emit('enter', id); } }
}
