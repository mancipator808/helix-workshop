// The base room: a small live model of each room sits around the projector. Pinch one to go there.
import { add, sub, len, qid, qmul, qaxis, qrot } from './math.js?v=79';
export const BOARD_H = .42; // board height in meters
export const ROOMS = [['mask', 'Manufacturing'], ['lab', 'Web lab'], ['shoot', 'Shooter range'], ['suit', 'Suit maker'], ['fab', 'Fabricator'], ['gad', 'Gadget bench'], ['living', 'Living suit'], ['mech', 'Mech bay'], ['holo', 'Holo table']];
export class Hub {
  constructor(world, emit) { this.W = world; this.emit = emit; this.t = 0; this.notes = []; this.queue = { fab: [], suit: [] }; this.go = [0, 1, 2, 3].map(i => ({ id: null, label: 'Go', i, panel: i, hot: 0, press: 0, wait: 0 })); this.items = ROOMS.map(([id, name, locked], i) => ({ name, kind: 'room', id, i, locked: !!locked, p: [0, 0, 0], q: qid(), s: 1, v: [0, 0, 0], w: [0, 0, 0], by: [], hot: 0, rest: true, min: 1, max: 1 })); this.want = null; }
  spot(b) { const W = this.W, a = (b.i - (ROOMS.length - 1) / 2) * Math.min(.52, 2.4 / (ROOMS.length - 1)), r = Math.max(0, ROOMS.length - 8); /* more than eight need a wider arc, or their dishes touch */ return { p: add(W.dock.p, qrot(W.dock.q, [Math.sin(a) * (.42 + .055 * r), .2, -Math.cos(a) * (.26 + .06 * r) + .05])), q: qmul(W.dock.q, qaxis([0, 1, 0], -a * .7)) }; }
  tidy() { this.W.disc.tidy(); for (const b of this.items) { for (const h of [...b.by]) this.W.drop(h, true); this.rest(b); const s = this.spot(b); b.p = s.p; b.q = s.q; } }
  rest(b) { b.rest = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; }
  pick(h, see) { this.W.disc.pick(h, see); this.W.wall.reachLever(h, see); for (const b of this.items) { const l = len(sub(h.p, b.p)); if (l < .085) see(b, l - .04); } { const l = len(sub(h.p, this.W.lair.hatch.p)); if (l < .1) see(this.W.lair.hatch, l - .04); } }
  aim(f) { this.W.disc.aim(f); this.W.wall.aimLever(f); for (const b of this.items) f(b, b.p, .05); f(this.W.lair.hatch, this.W.lair.hatch.p, .03); }
  grabbed(b) { if (b.kind == 'hatch') this.want = 'lair'; else if (b.kind == 'lever') this.W.wall.grabbed(b); else if (b.kind != 'room') this.W.disc.grabbed(b); else if (b.locked) this.emit('locked', b); else this.want = b.id; }
  drop(b) { if (b.kind != 'room' && b.kind != 'hatch') return this.W.disc.drop(b); this.rest(b); return true; }
  // three boards behind the stations: your sticky notes, what's waiting, and what HELIX would do next. Every line comes from the workshop's own state
  feed(notes, queue) { this.notes = notes.filter(o => o.st != 'gone'); this.queue = queue || this.queue; }
  board(i) { const W = this.W, a = (i - 1) * .62, R = 1.2; return { p: add(W.dock.p, qrot(W.dock.q, [Math.sin(a) * R, .44, -Math.cos(a) * R + .12])), q: qmul(W.dock.q, qaxis([0, 1, 0], -a)) }; }
  goAt(row) { const B = this.board(2); return { p: add(B.p, qrot(B.q, [(1110 / 1240 - .5) * BOARD_H * 1240 / 720, BOARD_H / 2 - (196 + row * 128) / 720 * BOARD_H, .004])), q: B.q }; }
  tips() { const W = this.W, L = [], n = this.notes.length, Q = this.queue, mix = W.lab.text?.[0]?.[0], has = mix && mix != 'Empty';
    L.push(has ? ['Test Mix A on the range', mix + ' is in beaker A.', 'shoot'] : ['Make a mix in the web lab', 'Nothing is loaded in beaker A yet.', 'lab']);
    L.push(['Keep going on the ' + String(W.mask.name || 'mask').toLowerCase(), W.parts.length + ' parts on the bench in Manufacturing.', 'mask']);
    const F = W.fab, j = F?.job, nm = j && j.name.toLowerCase(), more = Q.fab.length ? Q.fab.length + ' more waiting after it.' : 'Nothing else in the queue.';
    if (j && F.state == 'ready') L.unshift(['The ' + nm + ' is ready to grab', 'It finished printing. Pick it up in the Fabricator.', 'fab']);
    else if (j) L.push(['The ' + nm + ' is ' + (F.state == 'paused' ? 'paused at ' : 'printing, ') + Math.round(j.prog * 100) + '%', more, 'fab']);
    else if (Q.fab.length) L.push([Q.fab.length + (Q.fab.length > 1 ? ' jobs are' : ' job is') + ' waiting to print', 'Next up: ' + Q.fab[0].name + '. It starts by itself.', 'fab']);
    if (n) { const o = this.notes.reduce((a, b) => (a.id < b.id ? a : b)); L.push([n + (n > 1 ? ' sticky notes are' : ' sticky note is') + ' still open', o.text ? 'Oldest: “' + o.text.slice(0, 40) + (o.text.length > 40 ? '…' : '') + '”' : 'The oldest one is handwritten.', null]); }
    if (Q.suit.length && L.length < 4) L.push([Q.suit.length + (Q.suit.length > 1 ? ' parts are' : ' part is') + ' waiting for the suit maker', Q.suit.length > 1 ? 'Hand them to an arm in the Suit maker.' : 'Hand it to an arm in the Suit maker.', 'suit']);
    return L.slice(0, 4); }
  step(dt) { this.t += dt; const T = this.tips(); this.go.forEach((b, i) => b.id = T[i]?.[2] || null); for (const b of this.items) if (!b.by.length) { const s = this.spot(b); b.p = s.p; b.q = s.q; } if (this.want) { const id = this.want; this.want = null; this.W.open(id); this.emit('enter', id); } }
}
