// The gadget bench: put small gear together out of its parts, then throw it round the room. No drawing in here (see gadgetdraw.js).
// Four gadgets hang on your left. One you haven't built is an outline. Put one on the bench, bring its parts together, and it's yours from then on:
// the rack never runs out. What you throw flies to your real walls, floor and furniture if the headset shares them, or to a set of made-up ones.
import { cl, add, sub, mul, dot, cross, len, norm, mix, qid, qmul, qaxis, qrot, qinv, qmix, qnorm, qfrom } from './math.js?v=76';
import { cross1, facing } from './shooter.js?v=76'; import { kitOf } from './gadgetkit.js?v=76';
export const GADGETS = [
  { id: 'web', name: 'Web grenade', note: 'Bursts into a web', r: .035, g: 6 },
  { id: 'tracer', name: 'Spider tracer', note: 'Crawls, then pings', r: .012, g: 5 },
  { id: 'hook', name: 'Grapple', note: 'Pull back to reel in', r: .02, g: 1.5 },
  { id: 'decoy', name: 'Decoy', note: 'A hologram of your suit', r: .02, g: 6.5 }];
export const BIG = 2.1; // how much bigger a gadget is on the bench than in your hand
export const FUSE = .8, STAND = 25; // seconds before a grenade goes off, and how long a decoy stays up
const THROW = .9, TAU = Math.PI * 2, SNAP = .05; // THROW: how fast your hand has to be moving, in m/s, for letting go to be a throw
const PARTS = [[-.2, .17, .05], [.19, .15, .06], [.02, .37, -.04]]; // where the loose parts wait, round the one that's in the middle
const body = (name, kind, o) => ({ name, kind, p: [0, 0, 0], q: qid(), s: 1, v: [0, 0, 0], w: [0, 0, 0], by: [], far: false, min: 1, max: 1, hot: 0, rest: true, z: 1, ...o });
const ease = x => 1 - Math.pow(1 - cl(x), 3), rnd = (a, b) => a + Math.random() * (b - a);
// the throw that gets from a to b, for something that falls at g
export function lob(a, b, g, speed = 5) { const T = Math.max(.25, len(sub(b, a)) / speed); return add(mul(sub(b, a), 1 / T), [0, g * T / 2, 0]); }
// a web on whatever is around c: spokes out to the surface, threads between them, and a few long lines to anything else in reach
export function weave(c, n, S) {
  const u = norm(cross(n, Math.abs(n[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), v = cross(n, u), hub = add(c, mul(n, .05)), L = [], ends = [], N = 14;
  for (let i = 0; i < N; i++) { const a = (i + rnd(-.25, .25)) / N * TAU, d = add(mul(u, Math.cos(a)), mul(v, Math.sin(a))); let r = rnd(.3, .56), e = null; for (let k = 0; k < 5 && !e; k++, r *= .65) { const side = cross1(hub, add(hub, mul(d, r)), S), to = add(c, mul(d, r)); e = (side || cross1(add(to, mul(n, .12)), add(to, mul(n, -.2)), S))?.p; } ends.push(e || add(c, mul(d, .06))); L.push([hub, mix(hub, ends[i], .5), ends[i]]); }
  for (let k = 0; k < 6; k++) { const f = .15 + k * .14, P = []; for (let i = 0; i <= N; i++) { const e = ends[i % N]; P.push(mix(hub, e, f)); if (i < N) P.push(mix(hub, mix(e, ends[(i + 1) % N], .5), f * .88)); } L.push(P); }
  let far = 0; for (let k = 0; k < 40 && far < 6; k++) { const d = norm(add(mul(n, rnd(.15, 1)), add(mul(u, rnd(-1, 1)), mul(v, rnd(-1, 1))))), h = cross1(hub, add(hub, mul(d, 2)), S); if (!h || len(sub(h.p, hub)) < .35) continue; far++; L.push([...Array(9)].map((_, i) => add(mix(hub, h.p, i / 8), [0, -.05 * Math.sin(i / 8 * Math.PI), 0]))); }
  return L; }
export class Gadgets {
  constructor(world, emit) {
    this.W = world; this.emit = emit; this.t = 0; this.sel = 0; this.made = GADGETS.map(() => false); try { const L = JSON.parse(localStorage.gadgets || '[]'); this.made = this.made.map((_, i) => !!L[i]); } catch {}
    this.rack = GADGETS.map((g, i) => body(g.name, 'gadget', { g: i, i })); this.show = body('', 'gadget', { g: 0, bench: true }); this.shots = []; this.webs = []; this.target = null; this.caught = 0; this.n = 0; this.tip = null; this.pool = {}; this.lay(0);
  }
  get id() { return GADGETS[this.sel].id; }
  get done() { return this.made[this.sel]; }
  at(v) { const d = this.W.dock; return add(d.p, qrot(d.q, v)); }
  get seatP() { return this.at([0, .19 + .004 * Math.sin(this.t * 1.1), 0]); }
  get seatQ() { return qmul(this.W.dock.q, qmul(qaxis([0, 1, 0], this.ang || 0), qaxis([1, 0, 0], { hook: .25, tracer: .3 }[this.id] || .12))); }
  // ---------- the bench ----------
  // put gadget i on the bench: whole if it's built, in parts if not
  lay(i) { for (const b of [this.show, ...(this.parts || [])]) for (const h of [...b.by]) this.W.drop(h, true); this.sel = i; this.auto = this.arm = null; this.ready = 0; this.layT = 0; Object.assign(this.show, { name: GADGETS[i].name, g: i, snap: true, pop: 0, age: 0 }); this.parts = kitOf(GADGETS[i].id).map((k, n) => body(k.name, 'gpart', { n, c: k.c, in: n == 0, k: n ? 0 : 1, snap: true })); }
  get loose() { return this.done ? [] : this.parts.filter(b => !b.in); }
  get items() { return [...this.rack, ...(this.done || this.show.by.length ? [this.show] : []), ...this.loose]; }
  get out() { return this.shots.filter(o => o.st != 'gone'); } // everything of yours that's out in the room
  spot(b) { const q = this.W.dock.q; if (b.kind == 'gpart') { const v = PARTS[b.n - 1], a = this.t * .5 + b.n * 2; return { p: this.at([v[0], v[1] + .006 * Math.sin(a), v[2]]), q: qmul(q, qmul(qaxis([0, 1, 0], .5 * Math.sin(a * .7)), qaxis([1, 0, 0], .25))), z: BIG }; }
    if (b.bench) return { p: this.seatP, q: this.seatQ, z: BIG }; const a = b.i - 1.5; return { p: this.at([-.37 - .012 * a * a, .245 - a * .124, -.03]), q: qmul(q, qmul(qaxis([0, 1, 0], .5 + .35 * Math.sin(this.t * .4 + b.i)), qaxis([1, 0, 0], .3))), z: 1.15 }; }
  // where a part goes on the bench: its own middle, with the whole gadget at the seat
  slot(b) { return { p: add(this.seatP, qrot(this.seatQ, mul(b.c, BIG))), q: this.seatQ }; }
  rest(b) { b.rest = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; }
  tidy(now) { for (const b of [...this.rack, this.show, ...this.parts]) { for (const h of [...b.by]) this.W.drop(h, true); this.rest(b); if (now) b.snap = true; } if (now) this.layT = 0; }
  close() { this.clear(); this.target = null; }
  clear() { const n = this.shots.length + this.webs.length; this.shots = []; this.webs = []; return n; }
  pick(h, see) { for (const b of this.items) { if (b.wait > 0) continue; const l = len(sub(h.p, b.p)), r = b.bench ? .085 : b.kind == 'gpart' ? .06 : .05; if (l < r + .02) see(b, l - .035); } }
  aim(f) { for (const b of this.items) if (!(b.wait > 0)) f(b, b.p, b.bench ? .06 : .04); }
  grabbed(b) { if (b.kind == 'gpart') { if (this.arm?.b == b) this.arm = null; this.emit('part', b); return; } if (!this.made[b.g]) { this.want = b.g; return; } this.emit('take', b); }
  drop(b, speed, hard, h) {
    this.rest(b); if (b.kind == 'gpart') { if (len(sub(b.p, this.slot(b).p)) < .1) this.seat(b); return true; } if (!this.made[b.g] || this.W.practice) return true;
    if (speed > (this.W.desk ? .5 : THROW)) { this.toss(b, h); return true; }
    // held against something and let go: it goes on right there
    const S = this.surfaces(); let near = null; for (const P of S) { const c = cross1(add(b.p, mul(P.n, .12)), add(b.p, mul(P.n, -.12)), [P]); if (c && (!near || len(sub(c.p, b.p)) < len(sub(near.p, b.p)))) near = c; }
    if (near && this.real && GADGETS[b.g].id != 'hook') { const o = this.launch(b.g, b.p, [0, 0, 0], h.id); this.hit(o, near); this.used(b); } else this.emit('back', b); return true;
  }
  // ---------- putting it together ----------
  seat(b) { if (b.in) return; b.in = true; b.from = { p: b.p, q: b.q }; b.k = 0; this.emit('seat', b); if (this.parts.every(x => x.in)) this.ready = .0001; }
  build() { if (this.done) return 'done'; this.auto = true; return 'ok'; }
  // HELIX's arm fetches one part at a time
  help(dt) { if (!this.auto || this.done) { this.arm = null; return; } if (!this.arm) { const b = this.loose.find(x => !x.by.length); if (!b) return; this.arm = { b, t: 0, p: b.p, q: b.q }; } const A = this.arm, s = this.slot(A.b); A.t += dt; const u = cl((A.t - .45) / .75), e = u * u * (3 - 2 * u); if (u <= 0) { A.p = A.b.p; A.q = A.b.q; } else { A.b.p = add(mix(A.p, s.p, e), [0, .05 * Math.sin(e * Math.PI), 0]); A.b.q = qmix(A.q, s.q, e); } if (u >= 1) { this.arm = null; this.seat(A.b); } }
  finish() { this.made[this.sel] = true; this.ready = 0; this.auto = null; this.show.snap = true; this.show.pop = 1; try { localStorage.gadgets = JSON.stringify(this.made); } catch {} this.emit('built', this.sel); }
  // ---------- throwing ----------
  get real() { return this.W.gun.real; }
  // your real walls and furniture, or six flat sides of a made-up room round the bench. The floor is always there
  surfaces() { const floor = { c: [0, 0, 0], n: [0, 1, 0], pts: [[-20, 0, -20], [20, 0, -20], [20, 0, 20], [-20, 0, 20]], label: 'Floor' }; if (this.real) return [...this.W.gun.planes, floor]; const d = this.W.dock, w = 2.1, q = d.q, y = 2.5, side = (v, n, r) => { const c = add([d.p[0], 0, d.p[2]], qrot(q, v)), R = qrot(q, r); return { c: add(c, [0, y / 2, 0]), n: qrot(q, n), pts: [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([a, b]) => add(add(c, mul(R, a * 2.4)), [0, b * y, 0])), label: 'Wall', made: true }; };
    const up = { ...floor, c: [d.p[0], y, d.p[2]], n: [0, -1, 0], pts: floor.pts.map(p => [p[0], y, p[2]]), label: 'Ceiling', made: true }; return [side([0, 0, -w], [0, 0, 1], [1, 0, 0]), side([-w, 0, .2], [1, 0, 0], [0, 0, 1]), side([w, 0, .2], [-1, 0, 0], [0, 0, 1]), side([0, 0, w + .4], [0, 0, -1], [1, 0, 0]), up, floor]; }
  // it leaves your hand faster than your hand was going, so an easy flick reaches the wall. Close to the target counts as at it
  toss(b, h) { const g = GADGETS[b.g]; let v; if (this.W.desk) { const d = norm(sub(h.p, this.W.eye)); v = add(mul(d, 5), [0, 1.1, 0]); } else { const pk = h.pk || [0, 0, 0], sp = len(pk); v = mul(pk, cl(sp * 2.4, 2.6, 8) / (sp || 1)); } this.launch(b.g, b.p, this.assist(b.p, v, g.g), h.id); this.used(b); }
  assist(p, v, g) { const T = this.target; if (!T || T.st != 'fly') return v; const sp = Math.max(4.5, len(v)), to = add(T.p, mul(T.v, len(sub(T.p, p)) / sp)), w = lob(p, to, g, sp); return dot(norm(v), norm(sub(to, p))) > .955 ? mix(v, w, .85) : v; }
  used(b) { this.rest(b); Object.assign(b, { snap: true, pop: 0, wait: 1 }); }
  launch(g, p, v, hand = -1) { const o = { g, id: GADGETS[g].id, n: ++this.n, p, v, q: len(v) > .1 ? facing(norm(v), [0, 1, 0]) : qid(), w: [rnd(-6, 6), rnd(-4, 4), rnd(-6, 6)], t: 0, age: 0, st: 'fly', hand, up: [0, 1, 0] }; if (o.id == 'hook') for (const x of this.shots) if (x.id == 'hook') x.st = 'gone', x.t = 0; this.shots.push(o); if (this.shots.length > 9) this.fade(this.shots.find(x => x.st != 'gone')); this.emit('throw', o); return o; }
  // no hands needed: at the target if it's up, otherwise where you're looking
  fling() { if (!this.done) return 'parts'; if (this.show.wait > 0) return 'wait'; const g = GADGETS[this.sel], p = this.show.p, T = this.target, W = this.W, f = W.look && !W.desk ? W.look : null, to = T?.st == 'fly' ? add(T.p, mul(T.v, len(sub(T.p, p)) / 5)) : f ? add(W.eye, mul(f, 3)) : this.at([rnd(-.8, .8), g.id == 'decoy' ? -.95 : rnd(.1, .7), g.id == 'decoy' ? -1.6 : -2.1]); for (const h of [...this.show.by]) W.drop(h, true); this.launch(this.sel, p, lob(p, to, g.g, g.id == 'decoy' ? 2.6 : 5)); this.used(this.show); return 'ok'; }
  fade(o) { if (o && o.st != 'gone') { o.st = 'gone'; o.t = 0; } }
  // where the line is tied: your hand, or the front of the bench when there isn't one
  tie(o) { const h = this.W.hands[o.hand]; if (h && !this.W.desk && h.p && h.lost < 1) return h.p; return this.at([.03, .14, .24]); }
  // it touched something: c is where, and which way that surface faces
  hit(o, c) { const g = GADGETS[o.g], n = c.n; o.on = c; if (o.id == 'decoy' && n[1] < .6) { const k = dot(o.v, n); o.v = mul(sub(o.v, mul(n, 2 * k)), .3); o.p = add(c.p, mul(n, .03)); if (len(o.v) < .1) o.v = add(o.v, mul(n, .3)); this.emit('bounce', o); return; } // a decoy needs the floor, or a table
    o.v = [0, 0, 0]; o.w = [0, 0, 0]; o.t = 0; o.up = n; o.p = add(c.p, mul(n, g.id == 'web' ? .028 : g.id == 'hook' ? .012 : g.id == 'decoy' ? .016 : .0095)); const fwd = sub(this.W.eye || this.at([0, .5, .5]), o.p), f = sub(fwd, mul(n, dot(fwd, n)));
    if (o.id == 'web') { o.st = 'arm'; o.beep = 0; } else if (o.id == 'tracer') { o.st = 'walk'; o.dir = norm([rnd(-1, 1), rnd(-.4, 1), rnd(-1, 1)]); o.go = rnd(1.4, 2.4); o.no = this.shots.filter(x => x.id == 'tracer').length; } else if (o.id == 'decoy') { o.st = 'stand'; o.q = qaxis([0, 1, 0], Math.atan2(f[0], f[2])); } else { o.st = 'bite'; o.far = len(sub(o.p, this.tie(o))); o.got = this.shots.find(x => x != o && ['walk', 'sit', 'stand', 'arm'].includes(x.st) && len(sub(x.p, o.p)) < .22) || null; }
    this.emit('hit', o); }
  // ---------- the practice target ----------
  send() { if (this.target && this.target.st != 'off') { this.target.st = 'off'; this.target.t = 0; return 'down'; } this.target = { p: this.at([.3, .1, -.25]), v: [0, .6, 0], q: this.W.dock.q, st: 'fly', t: 0, to: null, wait: 0 }; return 'up'; }
  roam(T) { const S = this.surfaces(), d = this.at([0, .5, 0]), D = this.shots.find(o => o.st == 'stand' && o.t > 1); let to; if (D) { const a = this.t * 1.1; to = add(D.p, [Math.cos(a) * .55, 1.35 + .15 * Math.sin(a * 2), Math.sin(a) * .55]); } else { const a = rnd(-1, 1), r = rnd(1.1, 1.8); to = this.at([Math.sin(a) * r, rnd(.25, .8), -Math.cos(a) * r]); } const h = cross1(d, to, S); if (h && h.t < 1) to = mix(d, h.p, Math.max(.2, 1 - .25 / len(sub(h.p, d)))); T.to = to; T.wait = D ? .25 : rnd(1.6, 3); }
  fly(T, dt) {
    T.t += dt; const e = k => 1 - Math.exp(-dt * k), face = sub(this.W.eye || this.at([0, .5, .6]), T.p), want = qmul(qaxis([0, 1, 0], Math.atan2(face[0], face[2])), qaxis([1, 0, 0], cl(dot(T.v, norm([face[0], 0, face[2]])) * .35, -.4, .4)));
    if (T.st == 'fly') { if (!T.to || (T.wait -= dt) < 0) this.roam(T); const d = sub(T.to, T.p), l = len(d); T.v = mix(T.v, mul(d, Math.min(.75, l * 1.4) / (l || 1)), e(2)); T.p = add(T.p, mul(T.v, dt)); T.p = add(T.p, [0, .02 * Math.sin(this.t * 2.1) * dt, 0]); T.q = qmix(T.q, want, e(4)); }
    else if (T.st == 'web') { if (!T.down) { T.v = add(mul(T.v, Math.exp(-dt)), [0, -5 * dt, 0]); const p = add(T.p, mul(T.v, dt)), c = cross1(T.p, add(p, [0, -.05, 0]), this.surfaces().filter(P => P.n[1] > .6)); T.q = qnorm(qmul(qaxis([.6, 0, .8], dt * 3), T.q)); if (c || p[1] < .05) { T.down = true; T.t = 0; T.p = c ? add(c.p, [0, .05, 0]) : [p[0], .05, p[2]]; this.emit('down', T); } else T.p = p; } else if (T.t > 4) { T.st = 'off'; T.t = 0; } }
    else if (T.st == 'held') { const to = this.at([.12, .34, .12]); T.p = mix(T.p, to, e(6)); T.q = qmix(T.q, want, e(4)); if (T.t > 3) { T.st = 'fly'; T.t = 0; T.v = [0, .4, -.6]; T.to = null; this.emit('loose', T); } }
    else if (T.st == 'off') { T.p = add(T.p, [0, dt * .05, 0]); if (T.t > .7) { const again = T.down; this.target = null; for (const o of this.shots) if (o.st == 'ride') this.fade(o); if (again) this.next = 1.2; } }
  }
  net(T, o) { T.st = 'web'; T.t = 0; T.down = false; T.col = this.tone(); this.caught++; for (const x of this.shots) if (x.id == 'hook' && x.ride) x.ride = false; this.emit('netted', T); }
  // the web takes its colour from the mix in beaker A, if there is one
  tone() { const L = this.W.lab, b = L.beakers?.[0]; return b && b.v0.vol > 5 && L.lookNow?.[0]?.col ? mix(L.lookNow[0].col, [1, 1, 1], .4) : [.8, .93, 1]; }
  burst(o) { const S = this.surfaces(), T = this.target; this.webs.push({ c: o.p, n: o.up, L: weave(sub(o.p, mul(o.up, .024)), o.up, S), t: 0, col: this.tone() }); if (this.webs.length > 5) this.webs[0].t = Math.max(this.webs[0].t, 44); if (T?.st == 'fly' && len(sub(T.p, o.p)) < .75) this.net(T, o); this.shots = this.shots.filter(x => x != o); this.emit('burst', o); }
  reel(o) { if (!o || o.st != 'bite' && o.st != 'latch') return false; o.st = 'reel'; o.t = 0; o.v0 = 0; this.emit('reel', o); return true; }
  // ---------- everything in the air, on the walls and on the end of the line ----------
  shot(o, dt) {
    const g = GADGETS[o.g], T = this.target; o.t += dt; o.age += dt; const e = k => 1 - Math.exp(-dt * k);
    if (o.st == 'fly') { const S = this.surfaces(), p = add(o.p, add(mul(o.v, dt), [0, -g.g * dt * dt / 2, 0])), c = cross1(o.p, add(p, mul(norm(o.v), .01)), S);
      if (T?.st == 'fly') { const d = sub(p, o.p), k = cl(dot(sub(T.p, o.p), d) / (dot(d, d) || 1)), m = add(o.p, mul(d, k)), near = len(sub(T.p, m)); if (near < (o.id == 'web' ? .26 : .15) && o.id != 'decoy' && !(c && c.t < k)) { o.p = m; if (o.id == 'web') { this.net(T, o); this.shots = this.shots.filter(x => x != o); this.emit('burst', o); } else { o.st = o.id == 'hook' ? 'latch' : 'ride'; o.t = 0; o.off = qrot(qinv(T.q), sub(m, T.p)); o.off = mul(norm([o.off[0], o.off[1], Math.abs(o.off[2]) + .02]), o.id == 'hook' ? .02 : .034); o.no = this.shots.filter(x => x.id == 'tracer').length; this.emit('tag', o); } return; } }
      if (c) { this.hit(o, c); return; } o.p = p; o.v = add(o.v, [0, -g.g * dt, 0]); if (o.id == 'hook') o.q = facing(norm(o.v), [0, 1, 0]); else { const w = len(o.w); o.q = qnorm(qmul(qaxis(mul(o.w, 1 / w), w * dt), o.q)); } if (o.t > 5 || len(sub(o.p, this.W.dock.p)) > 12) this.fade(o); return; }
    if (o.st == 'arm') { const n = Math.floor(o.t / FUSE * 4); if (n > o.beep && n < 4) { o.beep = n; this.emit('beep', o); } if (o.t > FUSE) this.burst(o); return; }
    if (o.st == 'walk' || o.st == 'sit') { const n = o.up; if (o.st == 'walk') { if (o.t > .55) { o.dir = norm(add(o.dir, mul(cross(n, o.dir), dt * 1.6 * Math.sin(o.t * 2.3 + o.n)))); let d = norm(sub(o.dir, mul(n, dot(o.dir, n)))); const to = add(o.p, mul(d, .17 * dt)), ahead = add(o.p, mul(d, .06)); if (cross1(add(ahead, mul(n, .05)), add(ahead, mul(n, -.05)), this.surfaces())) { o.p = to; o.gait = (o.gait || 0) + dt * 13; } else o.dir = norm(cross(n, d)); if (o.t > .55 + o.go) { o.st = 'sit'; o.t = 0; this.emit('sit', o); } } } else if (Math.floor(o.t / 2.4) != Math.floor((o.t - dt) / 2.4)) { o.ping = 0; this.emit('ping', o); }
      const d = norm(sub(o.dir, mul(n, dot(o.dir, n)))); o.q = qmix(o.q, facing(d, n), e(o.t < .3 && o.st == 'walk' ? 14 : 7)); }
    if (o.st == 'ride') { if (!T) { this.fade(o); return; } o.p = add(T.p, qrot(T.q, o.off)); o.up = qrot(T.q, norm(o.off)); o.q = facing(qrot(T.q, [0, 1, 0]), o.up); if (Math.floor(o.t / 1.4) != Math.floor((o.t - dt) / 1.4)) { o.ping = 0; this.emit('ping', o); } }
    if (o.ping != null) o.ping += dt; if (o.st == 'stand' && o.t > STAND) { this.emit('fold', o); this.fade(o); }
    if (o.id != 'hook') return; const tie = this.tie(o), away = norm(sub(tie, o.p)), h = this.W.hands[o.hand];
    if (o.st == 'latch') { if (!T || T.st == 'off') { this.reel(o); return; } o.p = add(T.p, qrot(T.q, o.off)); o.q = facing(norm(sub(T.p, tie)), [0, 1, 0]); }
    if (o.st == 'bite' || o.st == 'latch') { const tug = !this.W.desk && h?.ok && o.t > .45 && dot(h.v || [0, 0, 0], away) > .85; if (tug || o.t > (this.W.desk ? 1.5 : 15)) this.reel(o); }
    else if (o.st == 'reel') { const d = sub(tie, o.p), l = len(d); o.v0 = Math.min(4.5, (o.v0 || 0) + dt * 9); o.p = add(o.p, mul(d, Math.min(1, o.v0 * dt / (l || 1)))); o.p = add(o.p, [0, .15 * dt * Math.sin(o.t * 9), 0]); o.q = qmix(o.q, facing(mul(away, -1), [0, 1, 0]), e(8));
      const R = T && o.off && T.st != 'web' ? T : null; if (R) { R.st = 'reel'; R.p = add(o.p, mul(away, -.03)); R.q = qnorm(qmul(R.q, qaxis([0, 0, 1], dt * 5))); } if (o.got) o.got.p = add(o.p, mul(away, -.04)); if (l < .1) { this.shots = this.shots.filter(x => x != o && x != o.got); if (R) { R.st = 'held'; R.t = 0; this.caught++; } this.emit('home', { o, target: !!R, got: o.got }); } }
  }
  // ---------- buttons: on the right, as in the other rooms ----------
  btn(id, o) { const b = this.pool[id] || (this.pool[id] = { id, hot: 0, press: 0, wait: 0, panel: 'gad', hw: .062, hh: .02 }); return Object.assign(b, o); }
  panelBtns() { const L = [], hooked = this.shots.some(o => o.st == 'bite' || o.st == 'latch'); if (!this.done) L.push(['gbuild', this.auto ? 'Building…' : 'Build it', true]); else if (hooked) L.push(['greel', 'Reel it in', true]); else L.push(['gthrow', 'Throw it', false]); L.push(['gtarget', this.target && this.target.st != 'off' ? 'Target down' : 'Send up target', false]); if (this.out.length || this.webs.length) L.push(['gclear', 'Clear the room', false]);
    return L.map(([id, label, main], i) => this.btn(id, { label, main, i, at: { p: this.at([.33, .235 - i * .05, -.03]), q: qmul(this.W.dock.q, qmul(qaxis([0, 1, 0], -.42), qaxis([1, 0, 0], -.15))) } })); }
  act(id) {
    if (id == 'gbuild') return this.emit('build', this.build()); if (id == 'gthrow') { const r = this.fling(); if (r != 'ok') this.emit('noThrow', r); return r; } if (id == 'gtarget') { this.next = 0; return this.emit('target', this.send()); } if (id == 'gclear') return this.emit('clear', this.clear()); if (id == 'gnext') { this.choose((this.sel + 1) % GADGETS.length); return; }
    if (id == 'greel') { const o = this.shots.find(x => x.st == 'bite' || x.st == 'latch'); if (!o) this.emit('noReel'); else this.reel(o); return; } if (/^gp\d$/.test(id)) return this.choose(+id[2]);
  }
  choose(i) { if (i != this.sel) this.lay(i); this.emit('choose', i); }
  step(dt, head) {
    this.t += dt; this.layT += dt; const e = k => 1 - Math.exp(-dt * k), W = this.W;
    if (this.want != null) { const i = this.want; this.want = null; const b = this.rack[i]; for (const h of [...b.by]) W.drop(h, true); this.rest(b); this.choose(i); }
    const near = W.hands.some(h => h.ok && !h.hold && len(sub(h.p, this.seatP)) < .2) && !this.loose.length ? 1 : 0; this.openK = (this.openK || 0) + ((near && this.done && !this.show.by.length ? 1 : 0) - (this.openK || 0)) * e(5); this.ang = (this.ang || 0) + dt * (this.done ? .25 : 0) * (1 - this.openK); if (!this.done) this.ang *= Math.exp(-dt * 3);
    for (const b of this.items) { if (b.wait > 0) { b.wait -= dt; b.snap = true; } if (b.by.length) { b.z += (1 - b.z) * e(b.kind == 'gpart' ? 0 : 9); b.snap = false; if (b.kind == 'gpart' && len(sub(b.p, this.slot(b).p)) < SNAP) { for (const h of [...b.by]) W.drop(h, true); this.seat(b); } continue; }
      if (this.arm?.b == b && this.arm.t > .45) continue; const s = this.spot(b), k = b.snap ? 1 : e(8); b.p = mix(b.p, s.p, k); b.q = qmix(b.q, s.q, k); b.z += (s.z - b.z) * k; b.snap = false; b.pop = b.wait > 0 ? 0 : Math.min(1, (b.pop ?? 1) + dt * 2.2); }
    for (const b of this.parts) if (b.in && b.k < 1) b.k = Math.min(1, b.k + dt * 5); this.help(dt); if (this.ready) { this.ready += dt; if (this.ready > .75) this.finish(); }
    for (const o of [...this.shots]) this.shot(o, Math.min(dt, .03)); this.shots = this.shots.filter(o => !(o.st == 'gone' && o.t > .5)); for (const w of this.webs) w.t += dt; this.webs = this.webs.filter(w => w.t < 45); if (this.target) this.fly(this.target, Math.min(dt, .03)); if (this.next > 0 && (this.next -= dt) <= 0 && !this.target) { this.send(); this.emit('again'); }
  }
}
