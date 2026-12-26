// The secret lab, under the workshop. Your floor opens into a deep shaft and your suits rise out of it, life size, on platforms.
// The same hand scan guards it and the Suit maker, so one scan opens both until the next start.
// Everything here runs on one clock, u: forward to open, backward to close. So it can turn round at any moment, and closing is opening in reverse.
// It is all light. Your real floor never moves. lairdraw.js draws it.
import { cl, add, sub, mul, dot, len, mix, qmul, qaxis, qrot } from './math.js?v=79';
import { SUITS, PLATES } from './suit.js?v=79';
export const HOLE = 1, RING = .6, DEEP = 15, PAD = .3; // meters: the opening, how far out the platforms stand, how deep it looks, and one platform. All radii
// seconds on the clock: the seam lights up, the floor drops and slides away, the lights run down, the first suit sets off, how far apart they leave, how long each takes, and when you can touch them
export const CUE = { floor: .8, slide: 1.1, lights: 1.4, lift: 2, gap: .3, rise: 2.3, ready: 4.4, end: 5.6 };
export const OPENW = .8, FLY = .55, EACH = .13, WEAR = OPENW + EACH * 8 + FLY + .15; // suiting up: it opens, then the plates come over one after another
const NS = SUITS.length, TAU = Math.PI * 2, TIP = .022; // TIP: how still a pinch must be to count as a tap, in meters
const smooth = x => { x = cl(x); return x * x * (3 - 2 * x); }, wrap = x => x - Math.round(x / NS) * NS, mod = i => ((i % NS) + NS) % NS;
const thing = o => ({ q: [0, 0, 0, 1], p: [0, -9, 0], s: 1, v: [0, 0, 0], w: [0, 0, 0], by: [], hot: 0, rest: true, rail: true, min: 1, max: 1, ...o });
export class Lair {
  constructor(world, emit) { this.W = world; this.emit = emit; this.t = 0; this.u = 0; this.f = this.ft = 0; this.H = 1.75; this.ex = this.exT = 0; this.wear = 0; this.wearT = 0; this.roll = this.duo = null; this.leaving = false; this.uiA = 0; this.btns = []; this.pool = {};
    this.items = SUITS.map(([name], i) => thing({ name, kind: 'stand', i })); this.hatch = thing({ name: 'Floor hatch', kind: 'hatch' }); }
  get here() { return this.W.mod == 'lair' && !this.W.vault.on; }
  get ready() { return this.here && !this.leaving && this.u >= CUE.ready; }
  get front() { return mod(Math.round(this.ft)); }
  // the suit you have on the form in the Suit maker. Until its plates are all on, every suit down here is an outline
  get mine() { return SUITS.findIndex(s => s[0] == this.W.suit.st.name); }
  get built() { return this.W.suit.allOn && this.W.suit.st.woven; }
  // the colours a suit comes in: the ones you left it in, the same as on the wall of suits
  fin(i) { const S = this.W.suit; return i == this.mine ? (S.job ? S.job.to : S.st.fin) : this.W.wall.made[SUITS[i][0]]?.fin || SUITS[i][2]; }
  get worn() { return this.W.suit.st.worn && this.built; }
  get busy() { return this.wear != this.wearT; }
  // ---------- where things are. The opening is in the real floor, past the dock ----------
  at(v) { const d = this.W.dock, p = add(d.p, qrot(d.q, [v[0], 0, v[2] - 1.12])); return [p[0], v[1], p[2]]; }
  up(i) { const x = this.u - CUE.lift - Math.abs(wrap(i - this.f)) * CUE.gap; return 1 - (1 - cl(x / CUE.rise)) ** 3; }
  stand(i) { const a = wrap(i - this.f) / NS * TAU, back = (1 - Math.cos(a)) / 2; return { a, back, p: this.at([Math.sin(a) * RING, .07 + .42 * back - (1 - this.up(i)) * (DEEP * .6), Math.cos(a) * RING]), q: qmul(this.W.dock.q, qaxis([0, 1, 0], a * .22)) }; }
  // what each plate flies to when you suit up: your real forearms if they're in sight, and the rest of you from where your head is
  target(k) { const e = this.eye || [0, 1.5, 0], id = PLATES[k][0], h = id == 'lfa' ? this.W.hands[0] : id == 'rfa' ? this.W.hands[1] : null; if (h && h.ok && h.wr) return h.wr; const s = id[0] == 'l' ? -1 : id[0] == 'r' ? 1 : 0, r = { helmet: [0, .12, 0], chest: [0, -.4, 0], core: [0, -.68, 0] }[id] || (id.endsWith('sh') ? [s * .2, -.24, 0] : id.endsWith('fa') ? [s * .26, -.55, -.1] : [s * .1, -1.2, 0]); return add(e, qrot(this.W.dock.q, r)); }
  // 0 on the suit, 1 on you
  flown(k) { return smooth((this.wear - OPENW - EACH * [8, 3, 4, 5, 6, 7, 2, 0, 1][k]) / FLY); }
  // ---------- opening and closing ----------
  enter() { this.W.suit.tidy(); this.leaving = false; this.said = false; this.sized = false; const m = this.mine; if (this.u <= 0) this.f = this.ft = Math.max(0, m); this.wear = this.wearT = this.worn ? WEAR : 0; if (this.worn && m >= 0) this.ft = this.f + wrap(m - this.f); }
  leave() { if (this.leaving || !this.here) return 'none'; this.leaving = true; this.settle(); this.emit('down'); return 'ok'; }
  settle() { this.exT = 0; this.duo = this.roll = null; for (const o of this.items) for (const h of [...o.by]) this.W.drop(h, true); if (this.busy) this.finish(); }
  tidy() { this.settle(); if (!this.here) { this.ex = 0; this.wear = this.wearT; } }
  rest(b) { b.rest = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; }
  grabbed() {} drop(b) { this.rest(b); return true; }
  pick(h, see) { if (!this.ready || this.busy) return; for (const o of this.items) { const d = Math.max(0, Math.hypot(h.p[0] - o.p[0], h.p[2] - o.p[2]) - .24, Math.abs(h.p[1] - o.p[1]) - this.H * .5); if (d < .05) see(o, d); } }
  aim(f) { if (!this.ready || this.busy) return; for (const o of this.items) f(o, o.p, o.i == this.front ? .4 : .22); }
  // ---------- what you can do ----------
  act(id) { const U = this.W.suit, S = U.st;
    if (id == 'ldown') return this.leave(); if (id == 'lbuild') { this.emit('build'); this.W.open('suit'); return 'ok'; }
    if (!this.ready) return this.later = this.here && !this.leaving && id != 'lopen' ? id : null, 'wait';
    if (this.busy) return 'wait'; if (id == 'lnext' || id == 'lprev') return this.turn(this.ft + (id == 'lnext' ? 1 : -1)); if (/^lsuit\d$/.test(id)) return this.turn(this.ft + wrap(+id.slice(5) - this.ft));
    if (!this.built) { this.emit('outline'); return 'none'; }
    if (id == 'lopen') { if (this.worn && this.front == this.mine) { this.emit('onyou'); return 'none'; } this.exT = this.exT ? 0 : 1; return 'ok'; }
    if (id == 'lwear') { const i = this.front; if (this.worn && i == this.mine) { this.exT = 0; this.wearT = 0; S.worn = false; U.off = true; U.keep(); this.emit('off', i); return 'ok'; }
      this.put(i); this.wear = 0; this.wearT = WEAR; this.exT = 1; this.emit('open', i); return 'ok'; } }
  // the suit you pick is the suit on the form too, colours and all. Your own paint on it is kept, and undo in the paint booth brings the last one back
  put(i) { const U = this.W.suit, S = U.st; if (U.job) { S.fin = U.job.to.slice(); U.job = null; } if (i != this.mine) { S.undo = [...S.undo, [...S.fin, S.name]].slice(-8); S.fin = this.fin(i).slice(); S.name = SUITS[i][0]; } S.worn = false; U.keep(); }
  finish() { const U = this.W.suit, S = U.st; this.wear = this.wearT; if (this.wear) { S.stage = 'wear'; U.stageT = 0; U.wearT = 9; U.off = false; S.worn = true; U.keep(); this.emit('worn', this.front); } this.exT = 0; }
  turn(to) { if (this.busy) return 'wait'; this.exT = 0; if (Math.round(to) != Math.round(this.f)) this.emit('turn'); this.ft = to; return 'ok'; }
  // both hands pinched in the air and pulled apart open the suit in front of you
  air() { const W = this.W, [a, c] = W.hands, D = this.duo, free = h => h.ok && h.pinch;
    if (D) { if ([a, c].some(h => h.lost > .25 || h.ok && h.open > .09) || !this.ready || this.busy) { this.duo = null; this.exT = this.ex > .3 ? 1 : 0; return; } if (a.ok && c.ok) this.ex = this.exT = cl(D.ex + (len(sub(c.p, a.p)) - D.d) / .45); return; }
    if (!this.ready || this.busy || !this.built || this.worn && this.front == this.mine || W.off || W.paused || !free(a) || !free(c) || W.menu >= 0 || Math.abs(a.pt - c.pt) > .4 || W.t - Math.max(a.pt, c.pt) > .25 || [a, c].some(h => h.hold && h.hold.kind != 'stand')) return;
    for (const h of [a, c]) { if (h.hold) { h.hold.by = []; h.hold = null; } h.undo = null; } this.roll = null; this.ft = Math.round(this.f); this.duo = { d: len(sub(c.p, a.p)), ex: this.ex }; this.emit('hold'); }
  // one hand slides them round, and they carry on a little when you let go. A quick pinch brings that one to the front
  slide(dt) { const o = this.items.find(b => b.by.length), h = o && o.by[0], R = this.roll, r = qrot(this.W.dock.q, [1, 0, 0]); if (h && h.p) { if (!R || R.o != o) { this.roll = { o, h, p: h.p, f: this.f, t: this.t, m: 0, v: 0 }; return; } const x = dot(sub(h.p, R.p), r), was = this.f; R.m = Math.max(R.m, len(sub(h.p, R.p))); if (R.m > TIP && this.ex < .05) { this.exT = 0; this.f = this.ft = R.f - (x - Math.sign(x) * Math.min(Math.abs(x), TIP)) / (this.W.desk ? .55 : .24); if (dt > 0) R.v += ((this.f - was) / dt - R.v) * (1 - Math.exp(-dt * 16)); } }
    else { if (R) { this.roll = null; if (R.m <= TIP) { if (this.t - R.t < .8) this.turn(this.f + wrap(R.o.i - this.f)); } else if (this.ex < .05) this.ft = Math.round(this.f + Math.max(-1.2, Math.min(1.2, R.v * .16))); } this.f += (this.ft - this.f) * (1 - Math.exp(-dt * 6)); if (Math.abs(this.ft - this.f) < .001) this.f = this.ft = mod(this.ft); }
    const m = mod(Math.round(this.f)); if (m != this.mid) { if (this.mid != null && this.ready) this.emit('pass', m); this.mid = m; } }
  // ---------- buttons: an arc over the dock, within reach ----------
  btn(id, label, x, main) { const b = this.pool[id] = this.pool[id] || { id, hot: 0, press: 0, wait: 0, panel: 'lair' }, d = this.W.dock, a = x * .2, R = .56; if (this.W.desk) /* on a screen the view stands back, so they go along the front of the opening, and bigger */ return Object.assign(b, { label, main: !!main, k: 3, at: { p: this.at([x * .36, .16, HOLE + .12]), q: qmul(d.q, qaxis([1, 0, 0], -.45)) }, hw: .156, hh: .06 }); const p = add(d.p, qrot(d.q, [Math.sin(a) * R, .02, .66 - Math.cos(a) * R])); return Object.assign(b, { label, main: !!main, k: 1, at: { p, q: qmul(d.q, qmul(qaxis([0, 1, 0], -a), qaxis([1, 0, 0], -.6))) }, hw: .052, hh: .02 }); }
  lay() { if (!this.ready || this.W.cards?.on) return this.btns = []; const on = this.worn && this.front == this.mine, L = [['lprev', '‹ Last'], this.built ? ['lopen', this.exT ? 'Close it' : 'Open it'] : null, !this.built ? ['lbuild', 'Build it', 1] : on ? ['lwear', 'Take it off', 1] : ['lwear', 'Suit up', 1], ['ldown', 'Close the floor'], ['lnext', 'Next ›']].filter(x => x && !(on && x[0] == 'lopen')); return this.btns = L.map(([id, t, m], i) => this.btn(id, t, i - (L.length - 1) / 2, m)); }
  panelBtns() { return this.btns; }
  // the hatch, seen from the hub: a seam in the floor, with a handle on the edge nearest you
  get showHatch() { return this.W.mod == 'hub' && this.u <= 0; }
  step(dt, head) { if (head) this.eye = head; this.t += dt; const W = this.W, h = this.hatch, e = k => 1 - Math.exp(-dt * k); h.p = this.showHatch ? this.at([0, .01, HOLE]) : [0, -9, 0]; h.q = W.dock.q; if (W.mod != 'hub' && h.by.length) for (const x of [...h.by]) W.drop(x, true);
    const was = this.u, hit = x => was < x && this.u >= x, back = x => was > x && this.u <= x; if (this.here && !this.leaving) this.u = Math.min(CUE.end, was + dt); else if (was > 0) this.u = Math.max(0, Math.min(was, CUE.ready + .6) - dt * (this.here ? 1.7 : 2.4));
    if (this.here && !this.leaving) { if (!this.said) { this.said = true; this.emit('enter'); } if (!this.sized && this.eye) { this.sized = true; this.H = W.desk ? 1.75 : cl(this.eye[1] + .11, 1.45, 2.05); } if (hit(CUE.floor)) this.emit('floor'); if (hit(CUE.lift)) this.emit('lift'); if (hit(CUE.ready)) { this.emit('ready'); if (this.later) { const id = this.later; this.later = null; W.emit('button', id, this.act(id)); } } }
    if (back(CUE.lift + .4)) this.emit('shut'); if (back(CUE.floor)) this.emit('sealed'); if (this.leaving && this.u <= 0) { this.leaving = false; if (W.mod == 'lair') { W.open('hub'); this.emit('home'); } }
    if (!this.here) { this.duo = this.roll = null; this.exT = 0; }
    if (W.mod != 'lair') this.later = null; if (this.u <= 0 && !this.here) { this.btns = []; this.ex = 0; this.wide = false; if (this.busy) this.finish(); return; }
    if (this.wear != this.wearT) { const w = this.wear; this.wear = this.wearT > w ? Math.min(this.wearT, w + dt) : Math.max(0, w - dt * 1.3); if (w < OPENW && this.wear >= OPENW) this.emit('fly'); for (let k = 0; k < 9; k++) { const x = OPENW + EACH * k + FLY; if (w < x && this.wear >= x) this.emit('plate', k); } if (this.wear == this.wearT) this.finish(); else this.exT = this.wearT ? 1 : this.wear > OPENW * .5 ? 1 : 0; }
    if (!this.duo) { this.ex += (this.exT - this.ex) * e(5); if (Math.abs(this.exT - this.ex) < .003) this.ex = this.exT; } if (this.ex > .6 && !this.wide) { this.wide = true; if (!this.busy) this.emit('opened'); } if (this.wide && this.ex < .05) { this.wide = false; if (!this.busy && this.here) this.emit('closed'); }
    this.slide(dt); for (const o of this.items) { const s = this.stand(o.i); o.p = add(s.p, [0, this.H * .52, 0]); o.q = s.q; o.v = [0, 0, 0]; o.w = [0, 0, 0]; o.touch = this.ready && !this.busy ? [.06, .19, .32, .45, .58, .71, .84, .96].map(y => add(s.p, qrot(s.q, [0, y * this.H, .05]))) : []; o.wide = .17; }
    this.uiA += ((this.ready ? 1 : 0) - this.uiA) * e(6); this.lay(); }
}
