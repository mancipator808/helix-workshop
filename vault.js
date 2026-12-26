// The first time you go into the Suit maker or the secret lab after the workshop starts, it's locked. One scan opens both. A vault door stands over the dock with a hand scanner beside it.
// Lay either hand on the scanner and the vault opens, then the room comes up through it. After that you walk straight in until the next start.
// It's for show: any hand opens it, and nothing about your hand is read or kept. vaultdraw.js draws it.
import { cl, add, sub, dot, len, qinv, qmul, qaxis, qrot } from './math.js?v=78';
// seconds your hand rests on the glass, then, counted from the moment it's accepted: the bolts, the door, and the room behind it
export const SCAN = 1.7, GO = { bolts: .35, door: 1, suits: 1.25, room: 2.7, below: .9 }, FADE = 1.3;
export const PANEL = { w: .2, h: .27, y: -.03 }; // y: where the middle of your palm goes, from the panel's middle
export class Vault {
  constructor(world, emit) { this.W = world; this.emit = emit; this.items = []; this.pad = { id: 'scanner', label: 'Hand scanner', panel: 'vault', hot: 0, press: 0, wait: 0, hw: PANEL.w / 2, hh: PANEL.h / 2, run: () => this.press() }; this.home = { id: 'hub', label: 'Hub', i: 0, hot: 0, press: 0, wait: 0 }; this.lock(); }
  // every workshop start locks it again
  lock() { this.state = 'locked'; this.out = 9; this.clear(); }
  clear() { this.t = this.k = this.g = 0; this.side = 1; this.hand = -1; this.auto = false; this.off = 0; this.then = []; }
  // in the way right now
  get on() { return (this.W.mod == 'suit' || this.below) && this.state != 'open'; }
  get below() { return this.W.mod == 'lair'; } // the secret lab: the same scanner, but it's your floor that opens, so there's no door
  enter() { if (this.state == 'granted') { this.state = 'open'; this.out = 9; } if (this.state == 'locked') this.clear(); }
  at(v) { const d = this.W.dock; return add(d.p, qrot(d.q, v)); }
  get center() { return this.at([-.06, .3, -.3]); }
  // the scanner stands to the right within reach, turned to face you
  place() { const p = this.at([.3, .31, .12]), v = sub(this.eye || this.at([0, .5, .56]), p); this.pad.at = { p, q: qmul(qaxis([0, 1, 0], Math.atan2(v[0], v[2])), qaxis([1, 0, 0], -.16)) }; }
  local(p) { const a = this.pad.at; return qrot(qinv(a.q), sub(p, a.p)); }
  // pressing it from a distance, with a controller or with the mouse scans too. A tracked hand that's right there has to lie flat instead
  press() { if (this.state != 'locked' || this.close) return; this.auto = true; }
  // asked for something in the room while it's locked: it happens once you're in
  ask(id) { if (this.below) { if (id == 'ldown') { this.W.open('hub'); return 'ok'; } if (/^l(wear|next|prev|suit\d)$/.test(id)) { this.W.lair.later = id; this.emit('first'); } return 'locked'; } if (!/^(s(fabric|loom|fit|paint|arms|wear|open|new)$|su:)/.test(id)) return; if (this.then.length < 4) this.then.push(id); if (this.state == 'locked') this.emit('first'); return 'locked'; }
  grant(how) { if (this.state != 'locked') return; this.state = 'granted'; this.k = 1; this.g = 0; this.emit(how || 'granted'); }
  step(dt, hands, head) {
    if (head) this.eye = head; if (this.state == 'open') { const was = this.out; this.out += dt; if (was < .9 && this.out >= .9) for (const id of this.then.splice(0)) this.W.emit('button', id, this.W.suit.act(id)); return; }
    this.place(); if (this.t == 0) this.emit('wait'); this.t += dt;
    if (this.state == 'locked') { if (!this.W.off && !this.W.paused) this.feel(dt, hands); if (this.k >= 1) this.grant(); return; }
    const was = this.g, hit = x => was < x && this.g >= x; this.g += dt; if (hit(GO.bolts)) this.emit('bolts'); if (hit(GO.door)) this.emit('door');
    if (this.below) { if (this.g >= GO.below) { this.state = 'open'; this.out = 9; this.W.modT = 0; } return; } if (this.g >= GO.room) { const W = this.W; this.state = 'open'; this.out = 0; W.modT = 0; W.suit.tidy(); W.suit.t = 0; for (const b of W.btnsNow) b.wait = .6; }
  }
  feel(dt, hands) {
    const near = hands.map(h => h.ok && (h.palm || h.tip) ? this.local(h.palm || h.tip) : null), far = near.map(l => l ? len(sub(l, [0, PANEL.y, 0])) : 9); this.close = far.some((d, i) => d < .2 && hands[i].palm);
    if (this.hand < 0) { const i = far[0] < far[1] ? 0 : 1; if (far[i] < .5 && far[i] < far[1 - i] - .06) this.side = i; } // the outline turns to match the hand you bring
    const nz = qrot(this.pad.at.q, [0, 0, 1]), flat = (i, z) => { const l = near[i], h = hands[i]; return !!l && Math.abs(l[0]) < .07 * z && Math.abs(l[1] - PANEL.y) < .075 * z && l[2] > -.08 * z && l[2] < .06 * z && (!h.palm || h.open && dot(h.n, nz) < -.35 / z); };
    if (this.hand < 0) { const i = [0, 1].findIndex(i => flat(i, 1)); this.rest = Math.max(0, (this.rest || 0) + (i < 0 ? -dt : dt)); if (i >= 0 && this.rest > .15) { this.hand = this.side = i; this.auto = false; this.off = 0; if (this.k < .15) this.emit('scan'); } }
    else if (flat(this.hand, 1.35)) this.off = 0; else if ((this.off += dt) > .3) { this.hand = -1; this.rest = 0; this.emit('lost'); }
    if (this.auto && !this.k) this.emit('scan'); const on = this.auto || this.hand >= 0; this.k = cl(this.k + dt / (on ? SCAN : -.8)); this.idle = on ? 0 : (this.idle || 0) + dt; if (this.idle > 11) { this.idle = -25; this.emit('hint'); }
  }
  // the rest of what a room needs, for when it's the one in the way. There's nothing in here to pick up
  panelBtns() { return this.W.desk ? [this.pad, this.home] : [this.pad]; }
  tidy() {} pick() {} aim() {} rest() {} grabbed() {} drop() { return true; }
}
