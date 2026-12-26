// The mech bay. A window opens in the wall ahead of you, and behind it stands an armor 8 meters tall. Ask for its hand and it comes over, kneels and
// reaches through the window, and you work on the hand at full size: lift a cover, pull a dead motor, drop in a new one, then test it, or have it copy your own hand.
// This file is how it behaves. mechkit.js builds the solid things and mechdraw.js draws them. Nothing in here is real hardware: it's all a hologram.
import { cl, add, sub, mul, dot, len, norm, cross, mix, qid, qmul, qinv, qaxis, qrot, qmix, qfrom } from './math.js?v=79';
// ---------- the armor's measurements, in meters ----------
export const TALL = 8, FLOOR = -5.6, UPPER = 1.5, FORE = 1.5, THIGH = 1.85, SHIN = 1.7, HIP = 4.1, SHOULDER = [1.35, 2.35], NECK = 2.72;
// each finger, thumb first: where it leaves the hand (y along the fingers, z out of the palm, x toward the thumb), how long each bone is, and how wide
export const FINGERS = [{ at: [.165, .115, .015], l: [.155, .125, .105], w: .078 }, ...[[.135, .4, .165], [.045, .42, .175], [-.045, .412, .168], [-.13, .385, .14]].map(([x, y, a], i) => ({ at: [x, y, 0], l: [a, a * .72, a * .6], w: i == 3 ? .062 : .07 }))];
export const NAMES = ['Thumb', 'Index finger', 'Middle finger', 'Ring finger', 'Little finger'], REACH = Math.round((FINGERS[2].at[1] + FINGERS[2].l.reduce((a, b) => a + b)) * 100); // wrist to fingertip, in centimeters
export const BAYS = [1, 2, 3, 4].map(j => [FINGERS[j].at[0] * .96, .285]), LID = [.078, .165], SEAT = -.064; // the motor bays in the back of the hand, one a finger
const DEAD = [1, 3], EASY = [.15, .2, .18, .2, .25], WINDOW = { w: 2.3, h: 1.6, d: 1.45, up: .55 }, X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1], smooth = u => { u = cl(u); return u * u * (3 - 2 * u); }, ramp = (t, a, b) => smooth((t - a) / (b - a));
export const GO = 6; // seconds for the hand to come to you
// a turn whose y runs along dir, with z as near to toward as it can be
export function frameQ(dir, toward) { const y = norm(dir), z = norm(sub(toward, mul(y, dot(toward, y)))), q = qfrom(Y, y), z0 = qrot(q, Z), a = Math.atan2(dot(cross(z0, z), y), dot(z0, z)); return qmul(qaxis(y, a), q); }
// where the middle joint goes when a limb of two bones runs from a to b. It bends toward hint, and b is pulled in if it's out of reach
export function bend(a, b, l1, l2, hint) { let v = sub(b, a), d = len(v); const u = norm(v), most = (l1 + l2) * .999; if (d > most) { d = most; b = add(a, mul(u, d)); } const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), n = norm(sub(hint, mul(u, dot(hint, u)))); return { mid: add(add(a, mul(u, x)), mul(n, h)), end: b }; }
// the three bones of finger j, curled by c (0 straight, 1 in a fist). out swings the thumb away from the hand
export function finger(j, c, out = 0) { const f = FINGERS[j], th = j == 0, a = th ? [.12 + .62 * c, .08 + .85 * c, .08 + .8 * c] : [.06 + 1.4 * c, .1 + 1.55 * c, .06 + 1.05 * c]; let q = th ? qmul(qaxis(Z, -.8 - .45 * out), qaxis(Y, -1.05)) : qaxis(Z, [0, -.07, -.015, .04, .1][j] * (1 - c)), p = f.at; const L = []; for (let i = 0; i < 3; i++) { q = qmul(q, qaxis(X, a[i])); L.push({ p, q }); p = add(p, qrot(q, [0, f.l[i], 0])); } return { L, tip: p }; }
const item = (kind, j, name, o = {}) => ({ kind, j, name, p: [0, 0, 0], q: qid(), s: 1, v: [0, 0, 0], w: [0, 0, 0], by: [], hot: 0, rest: true, min: 1, max: 1, ...o });
export class Mech {
  constructor(world, emit) {
    this.W = world; this.emit = emit; this.t = 0; this.win = null; this.wall = false; this.seen = false; this.dead = [...DEAD]; try { const s = JSON.parse(localStorage.mech); if (Array.isArray(s.dead)) this.dead = DEAD.filter(j => s.dead.includes(j)); } catch {}
    this.btn = Object.fromEntries([['call', 'Bring the hand in'], ['fix', 'Fix it for me'], ['copy', 'Copy my hand'], ['fist', 'Make a fist'], ['turn', 'Turn it over'], ['back', 'Send it back'], ['hub', 'Hub']].map(([id, label], i) => [id, { id: id == 'hub' ? id : 'm:' + id, label, i, panel: 'mech', hw: .052, hh: .02, hot: 0, press: 0, wait: 0 }]));
    this.giant = item('giant', 0, 'The armor'); this.fing = [0, 1, 2, 3, 4].map(j => item('finger', j, NAMES[j])); this.lids = [1, 2, 3, 4].map(j => item('lid', j, 'Cover', { k: 0, to: 0 })); this.items = []; this.look = [0, 0]; this.clear();
  }
  keep() { try { localStorage.mech = JSON.stringify({ dead: this.dead }); } catch {} }
  clear() { this.go = this.goT = 0; this.roll = this.rollT = 0; this.out = this.outT = 0; this.copy = this.lost = 0; this.auto = null; this.seats = []; this.gone = []; this.wA = this.armA = 0; this.armP = null; this.curl = [...EASY]; this.want = [...this.curl]; this.kick = [0, 0, 0, 0, 0]; this.seq = []; for (const l of this.lids) l.k = l.to = 0; this.load(); }
  // the dead motors in the hand, and a new one waiting on the dock for each
  load() { this.old = this.dead.map(j => item('dead', j, 'Dead motor', { in: true })); this.spare = this.dead.map((_, n) => item('spare', n, 'New motor')); }
  get here() { return this.go >= GO; } get away() { return this.go <= 0 && !this.goT; } get busy() { return this.goT ? !this.here : this.go > 0; }
  get shut() { return this.want.every((c, j) => this.stuck(j) || c > .8); } get done() { return !this.dead.length; } get live() { return this.t > this.open + .4; } get open() { return this.seen ? 1.2 : 4.4; }
  get next() { const j = this.dead.find(j => !this.seats.some(s => s.j == j)); if (!j) return null; const o = this.old.find(o => o.j == j); return { j, step: this.lids[j - 1].k < .6 && !this.lids[j - 1].by.length ? 'lid' : o && o.in ? 'old' : 'new' }; }
  // ---------- where everything is ----------
  // a real wall if there's one ahead at the right distance, otherwise a window standing on its own
  spot() {
    const d = this.W.dock, f = qrot(d.q, [0, 0, -1]), { w, h, up } = WINDOW; let best = null;
    for (const P of this.W.gun.planes || []) { if (Math.abs(P.n[1]) > .3 || !/^wall/i.test(P.label)) continue; let n = norm([P.n[0], 0, P.n[2]]); if (dot(n, sub(d.p, P.c)) < 0) n = mul(n, -1); const k = dot(f, n); if (k > -.6) continue; const t = dot(sub(P.c, d.p), n) / k; if (t < .95 || t > 2.2 || best && t > best.t) continue;
      const hit = add(d.p, mul(f, t)), u = norm(cross(Y, n)), at = P.pts.map(p => dot(sub(p, hit), u)), ys = P.pts.map(p => p[1]), lo = Math.min(...at), hi = Math.max(...at), y0 = Math.min(...ys), y1 = Math.max(...ys), ww = Math.min(w, hi - lo - .3), hh = Math.min(h, y1 - y0 - .3); if (ww < 1.7 || hh < 1.3) continue; const x = cl(0, lo + ww / 2 + .15, hi - ww / 2 - .15); if (Math.abs(x) > .45) continue;
      const p = add(hit, mul(u, x)), y = cl(d.p[1] + up, y0 + hh / 2 + .15, y1 - hh / 2 - .15); if (Math.abs(y - d.p[1] - up) > .35) continue; best = { t, p: add([p[0], y, p[2]], mul(n, .012)), q: qaxis(Y, Math.atan2(n[0], n[2])), w: ww, h: hh, wall: true }; }
    return best || { p: add(d.p, add(mul(f, WINDOW.d), [0, up, 0])), q: d.q, w, h, wall: false };
  }
  place(dt) { const d = this.W.dock, a = this.at0, moved = !a || len(sub(a.p, d.p)) > .015 || Math.abs(dot(qrot(a.q, X), qrot(d.q, Z))) > .02; if (moved || !this.win.wall && this.W.gun.real && !this.saw) { this.to = this.spot(); this.saw = this.W.gun.real; this.at0 = { p: d.p, q: d.q }; if (!this.win || this.win.w != this.to.w || this.win.h != this.to.h || len(sub(this.win.p, this.to.p)) > .6) this.win = { ...this.to }; } const k = 1 - Math.exp(-dt * 14), w = this.win; w.p = mix(w.p, this.to.p, k); w.q = qmix(w.q, this.to.q, k); w.wall = this.to.wall; }
  world(p) { return add(this.win.p, qrot(this.win.q, p)); } inside(p) { return qrot(qinv(this.win.q), sub(p, this.win.p)); } dockAt(v) { return add(this.W.dock.p, qrot(this.W.dock.q, v)); }
  // every joint, measured from the middle of the window. It rolls forward and kneels, then the arm unfolds through the window
  pose() {
    const g = this.go, t = this.t, on = smooth((t - this.open + .8) / 1.5), near = ramp(g, 0, 2.7), down = ramp(g, 1.5, 3.5), arm = ramp(g, 2.5, 4.1), thru = ramp(g, 3.7, 5.8), dq = this.W.dock.q, iq = qmul(qinv(this.win.q), dq), life = Math.sin(t * .9);
    // where the wrist ends up, and which way the hand lies: across the dock from your left, its back turned up toward you
    const wrist = add(this.inside(this.dockAt([-.38, .34 + .004 * life, -.27])), [0, 0, 0]), dir = norm(qrot(iq, [.86, .0, .42])), flat = qmul(frameQ(dir, qrot(iq, [0, -.86, -.5])), qaxis(Y, this.roll));
    // stand where the arm comes out almost straight
    const drop = 1.05 * down + .012 * life * on, lean = .17 * down, sx = -SHOULDER[0] + .34, sy = FLOOR + HIP - 1.05 + SHOULDER[1] * Math.cos(.17), far = (UPPER + FORE) * .975, dz = Math.sqrt(Math.max(.4, far * far - (wrist[0] - sx) ** 2 - (wrist[1] - sy) ** 2)), z1 = Math.min(-.75, wrist[2] - dz) - SHOULDER[1] * Math.sin(.17), z = -6.4 + (z1 + 6.4) * near, x = .34 * near;
    const P = [x, FLOOR + HIP - drop, z], tq = qmul(qaxis(Y, .05 * Math.sin(t * .31) * on * (1 - near) + .1 * arm), qaxis(X, lean + .008 * life * on)), T = v => add(P, qrot(tq, v)), J = { root: P, torso: tq, cart: [x, FLOOR, z], legs: [], arms: [] };
    for (const s of [-1, 1]) { const hip = add(P, [s * .5, -.1, 0]), ank = [x + s * .62, FLOOR + .8, z - .06], b = bend(hip, ank, THIGH, SHIN, [s * .12, 0, 1]); J.legs.push({ a: hip, qa: frameQ(sub(b.mid, hip), Z), b: b.mid, qb: frameQ(sub(ank, b.mid), Z), c: ank }); }
    // left arm: hangs, then braces on its knee. Right arm (on your left): hangs, folds up behind the window, then straightens through it
    for (const s of [1, -1]) { const sh = T([s * SHOULDER[0], SHOULDER[1], 0]), hang = T([s * 1.72, -.52 + .55 * down * (s > 0), .22 + .5 * down * (s > 0)]), up = [x - .85, sy - .35, Math.min(-.75, sh[2] + .85)], to = s > 0 ? hang : mix(mix(hang, up, arm), wrist, thru), hint = s > 0 ? [.5, -.1, -1] : mix([-.6, -.1, -1], [.25, -1, 0], arm), b = bend(sh, to, UPPER, FORE, hint);
      const rest = frameQ(sub(b.end, b.mid), [-s, 0, .3]), hq = s > 0 ? rest : qmix(rest, flat, ramp(g, 3, 5.2)); J.arms.push({ s, a: sh, qa: frameQ(sub(b.mid, sh), Z), b: b.mid, qb: frameQ(sub(b.end, b.mid), s > 0 ? Z : mix([0, .2, 1], qrot(iq, [0, 1, .5]), arm)), c: b.end, qc: hq }); }
    J.neck = T([0, NECK, .02]); J.head = qmul(tq, qmul(qaxis(Y, this.look[0]), qaxis(X, this.look[1]))); J.on = on; return this.J = J;
  }
  // the hand in the room: a point or a turn given in the hand's own measurements
  get wrist() { return this.world(this.J.arms[1].c); } get handQ() { return qmul(this.win.q, this.J.arms[1].qc); }
  onHand(v) { return add(this.wrist, qrot(this.handQ, v)); }
  seatAt(j) { const b = BAYS[j - 1]; return { p: this.onHand([b[0], b[1], SEAT]), q: this.handQ }; }
  rack(n) { return { p: this.dockAt([-.125 + n * .075, .07 + .004 * Math.sin(this.t * 1.4 + n), .085 + n * .02]), q: qmul(this.W.dock.q, qmul(qaxis(Y, this.t * .5), qaxis(X, .25))) }; }
  lidEnd(j) { const l = this.lids[j - 1], b = BAYS[j - 1]; return this.onHand(add([b[0], b[1] - LID[1] / 2, -.09], qrot(qaxis(X, -1.9 * l.k), [0, LID[1] - .02, -.01]))); }
  // ---------- hands on ----------
  get up() { return this.live && this.J; } // drawn and ready to touch
  pick(h, see) { if (!this.up || this.copy) return; for (const b of this.items) { if (b.kind == 'giant' || b.no) continue; const d = len(sub(h.p, b.p)), r = b.kind == 'finger' ? .085 : .07; if (d < r) see(b, d - (b.kind == 'spare' || b.kind == 'dead' ? .045 : b.kind == 'lid' ? .035 : .02)); } }
  aim(f) { if (!this.up || this.copy) return; for (const b of this.items) if (!b.no) f(b, b.p, b.kind == 'giant' ? 1.1 : .035); }
  grabbed(b) { const h = b.by[0] || this.W.hands.find(h => h.over?.o == b); b.p0 = b.p; b.h0 = h ? h.p : b.p; b.t0 = this.t; b.k0 = b.k; if (b.kind == 'giant') { this.call = true; return; } if (b.kind == 'finger') { this.auto = null; this.seq = []; if (this.stuck(b.j)) this.refuse(b.j); return; } if (b.kind == 'dead') { b.in = false; this.emit('out', b); } this.emit(b.kind == 'lid' ? 'lift' : 'hold', b); }
  stuck(j) { return this.dead.includes(j); }
  refuse(j) { this.kick[j] = 1; this.emit('stuck', this.fing[j]); }
  rest(b) { b.rest = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; if (b.kind == 'dead' && !b.in && len(sub(b.p, this.seatAt(b.j).p)) < .5) b.in = true; }
  drop(b) {
    b.rest = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; const quick = this.t - b.t0 < .35;
    if (b.kind == 'lid') { b.to = quick && Math.abs(b.k - b.k0) < .3 ? (b.k0 > .5 ? 0 : 1) : b.k > .45 ? 1 : 0; this.emit(b.to ? 'lidup' : 'liddown', b); }
    else if (b.kind == 'finger') { if (!this.stuck(b.j)) this.want[b.j] = this.curl[b.j]; }
    else if (b.kind == 'dead') { if (len(sub(b.p, this.seatAt(b.j).p)) < .07) { b.in = true; this.emit('backin', b); } else this.toss(b); }
    else if (b.kind == 'spare') { const j = this.fits(b); if (j > 0) this.seat(b, j); else if (j < 0) this.emit('full', { j: -j }); }
    return true;
  }
  toss(b) { this.old = this.old.filter(o => o != b); this.gone.push({ p: b.p, q: b.q, t: 0 }); this.emit('gone', b); }
  // the bay this new motor is close enough to drop into. Minus means there's something in the way
  fits(b) { let best = 0, d = .12; for (const l of this.lids) { const s = this.seatAt(l.j), v = sub(b.p, s.p); let e = len(v); if (this.W.desk && this.W.eye) { const r = norm(sub(s.p, this.W.eye)); e = len(sub(v, mul(r, dot(v, r)))); } /* with a mouse there's no depth to judge, so lining it up is enough */ if (e < d) { d = e; best = l.k > .5 && this.stuck(l.j) && !this.old.some(o => o.j == l.j) && !this.seats.some(x => x.j == l.j) ? l.j : -l.j; } } return best; }
  seat(b, j) { this.spare = this.spare.filter(x => x != b); this.seats.push({ j, t: 0, p: b.p, q: b.q }); this.emit('seat', { ...this.seatAt(j), j }); }
  // ---------- buttons, voice and the palm menu ----------
  panelBtns() { const B = this.btn, L = !this.live ? [] : this.goT ? this.here ? [this.done ? B.copy : B.fix, B.fist, B.turn, B.back] : [B.back] : this.away ? [B.call] : []; return this.W.desk ? [...L, B.hub] : L; }
  act(id) {
    const need = () => { if (this.here) return true; if (!this.goT) this.bring(); this.after = id; return false; }; if (!this.live && id != 'back') { this.after = id == 'call' ? null : id; this.call = true; return 'wait'; }
    if (id == 'call') return this.goT ? (this.here ? 'here' : 'coming') : (this.bring(), 'coming'); if (id == 'back') { if (!this.goT) return 'gone'; this.send(); return 'sent'; } if (!need()) return 'coming';
    if (id != 'copy') this.stop(); this.auto = id == 'fix' ? this.auto : null;
    if (id == 'fix') { if (this.done) return 'fine'; if (!this.auto) { this.auto = { t: 0, j: 0 }; this.free(); } return 'fixing'; }
    if (id == 'copy') { if (this.W.desk) return 'desk'; if (!this.done) return 'broken'; this.copy = this.copy ? 0 : 1; this.lost = 0; this.seq = []; this.free(); this.outT = 0; if (!this.copy) this.relax(); return this.copy ? 'copy' : 'stopped'; }
    if (id == 'turn') { this.outT = 0; this.seq = []; this.free(); this.relax(); this.rollT = this.rollT > 2 ? 0 : Math.PI; return this.rollT ? 'palm' : 'knuckles'; }
    if (id == 'fist') { this.seq = []; const shut = this.shut; this.outT = 0; shut ? this.relax(0) : this.pose5(1); for (const j of this.dead) this.kick[j] = 1; return this.dead.length ? 'partly' : shut ? 'opened' : 'fist'; }
    if (id == 'thumb') { if (!this.done) return 'broken'; this.thumb(); return 'thumb'; }
    if (id == 'again') { this.dead = [...DEAD]; this.keep(); this.auto = null; this.seats = []; this.gone = []; this.seq = []; this.free(); this.load(); this.relax(); this.rollT = this.outT = 0; for (const l of this.lids) l.to = 0; return 'again'; }
  }
  pose5(c) { this.want = this.want.map(() => c); } relax(c) { this.want = c == null ? [...EASY] : this.want.map(() => c); }
  thumb() { this.seq = []; this.free(); this.rollT = Math.PI / 2; this.outT = 1; this.want = [0, 1, 1, 1, 1]; }
  stop() { if (this.copy) { this.copy = 0; this.relax(); } }
  free() { for (const b of [...this.items, ...this.lids]) for (const h of [...b.by]) this.W.drop(h, true); for (const b of [...this.lids]) { b.rest = true; } for (const b of this.old) if (!b.in) b.in = true; }
  bring() { this.goT = 1; this.after = null; this.call = false; this.emit('come'); }
  send() { this.stop(); this.auto = null; this.after = null; this.seq = []; this.free(); this.finish(); this.goT = 0; this.rollT = this.outT = 0; for (const l of this.lids) l.to = 0; this.pose5(.75); this.emit('leave'); }
  finish() { for (const s of this.seats) if (!s.ok) this.fixed(s); this.seats = []; } // leaving with a motor on its way in counts as in
  fixed(s) { s.ok = true; this.dead = this.dead.filter(j => j != s.j); this.keep(); }
  tidy(now) { for (const b of [...this.items]) { for (const h of [...b.by]) this.W.drop(h, true); this.rest(b); } this.finish(); if (now) { this.clear(); this.win = null; this.at0 = null; this.saw = false; this.told = {}; this.after = null; this.call = false; } else { for (const l of this.lids) l.to = 0; this.stop(); this.auto = null; this.load(); this.relax(); this.rollT = this.outT = 0; } }
  // ---------- every frame ----------
  step(dt, head) {
    const was = this.t, e = k => 1 - Math.exp(-dt * k), hit = x => was < x && this.t >= x; if (was == 0) this.quick = this.seen; this.t += dt; this.place(dt); this.eye = head;
    if (hit(.35)) this.emit('doors'); if (!this.seen) for (let i = 0; i < 3; i++) if (hit(1.5 + i * .55)) this.emit('bank', i); if (hit(this.open - .6)) this.emit('wake'); if (hit(this.open)) { this.emit(this.seen ? 'again' : 'meet'); } if (hit(this.open + 1)) this.seen = true;
    if (this.call && this.live) { this.call = false; if (!this.goT) { const a = this.after; this.bring(); this.after = a; } }
    // the walk over, and back
    { const g0 = this.go; this.go = cl(this.go + (this.goT ? dt : -dt * 1.5), 0, GO); const up = x => g0 < x && this.go >= x, dn = x => g0 > x && this.go <= x; if (up(.1) || dn(2.6)) this.emit('roll'); if (up(1.6)) this.emit('kneel'); if (up(3.8)) this.emit('through'); if (dn(5.6)) this.emit('through'); if (up(3)) this.pose5(.75); if (up(4.9)) this.relax(); if (up(GO)) { this.emit('here'); if (this.after) { const a = this.after; this.after = null; this.W.emit('button', 'm:' + a, this.act(a)); } } if (dn(0)) { this.relax(); this.emit('home'); } }
    this.roll += (this.rollT - this.roll) * e(3.2); this.out += (this.outT - this.out) * e(4); this.pose(); this.watch(e);
    if (this.here) { this.work(dt); this.mirror(dt); }
    // fingers: a dead motor leaves its finger half shut, and it only twitches
    for (let j = 0; j < 5; j++) { this.kick[j] = Math.max(0, this.kick[j] - dt * 1.8); const b = this.fing[j], bad = this.stuck(j), to = bad ? .52 + .05 * Math.sin(this.t * 60) * this.kick[j] ** 2 : this.want[j]; if (b.by.length && !bad && this.here) this.follow(b, e); else this.curl[j] += (to - this.curl[j]) * e(bad ? 30 : this.copy ? 16 : 6); }
    this.items = !this.live ? [] : this.here ? [...this.old, ...this.lids, ...this.spare, ...this.fing] : this.away ? [this.giant] : []; for (const b of [this.giant, ...this.fing, ...this.lids, ...this.old, ...this.spare]) if (b.by.length && !this.items.includes(b)) for (const h of [...b.by]) this.W.drop(h, true);
    this.settle(dt, e); this.layout(); const A = this.auto, c = A && (A.b || A.o); this.wA += ((this.here && !this.copy ? 1 : 0) - this.wA) * e(8); this.armA += ((c ? 1 : 0) - this.armA) * e(8); if (c) { const p = add(c.p, qrot(this.W.dock.q, [.02, .045, 0])); this.armP = this.armP ? mix(this.armP, p, e(18)) : p; } else if (this.armA < .03) this.armP = null;
  }
  // it looks at you, or at the hand while you're working on it
  watch(e) { const J = this.J, at = this.here && !this.copy ? this.inside(this.onHand([0, .3, 0])) : this.eye ? this.inside(this.eye) : [0, 0, 3], v = qrot(qinv(J.torso), sub(at, add(J.neck, [0, .5, 0]))), k = J.on, to = [cl(Math.atan2(v[0], v[2]), -.75, .75) * k, cl(-Math.atan2(v[1], Math.hypot(v[0], v[2])), -.4, .6) * k + (1 - k) * .42]; this.look = this.look.map((a, i) => a + (to[i] - a) * e(2.2)); }
  // held by the fingertip, a finger curls to follow your hand
  follow(b, e) { const h = b.by[0], to = add(b.p0, sub(h.p, b.h0)), iq = qinv(this.handQ), l = qrot(iq, sub(to, this.wrist)); let best = 0, d = 9; for (let i = 0; i <= 24; i++) { const x = len(sub(finger(b.j, i / 24, this.out).tip, l)); if (x < d) { d = x; best = i / 24; } } this.want[b.j] = best; const n = Math.round(this.curl[b.j] * 6); this.curl[b.j] += (best - this.curl[b.j]) * e(14); if (Math.round(this.curl[b.j] * 6) != n) this.emit('tick', b); }
  // your own fingers drive its fingers
  mirror(dt) {
    if (!this.copy) return; const W = this.W, H = W.hands, ok = h => h.ok && h.ext && h.lost < .1 && W.menu != h.id, h = ok(H[1]) ? H[1] : ok(H[0]) ? H[0] : null; if (!h) { this.lost += dt; if (this.lost > 6) { this.lost = -30; this.emit('nohand'); } return; } this.lost = 0;
    const c = h.ext.map(x => cl((1.82 - x) / .6)); let th = this.want[0]; if (h.bones && h.bones.length > 20) { const B = h.bones, z = len(sub(B[5][1], h.wr)) || .09; th = cl((1.2 - len(sub(B[3][1], B[20][1])) / z) / .6); } this.want = [th, ...c];
  }
  // motors dropping into place, and HELIX doing the whole job when asked
  work(dt) {
    for (const s of this.seats) { const a = s.t; s.t += dt; if (a < .45 && s.t >= .45) this.emit('locked', this.seatAt(s.j)); if (a < .7 && s.t >= .7) { this.lids[s.j - 1].to = 0; } if (a < 1.25 && s.t >= 1.25) { this.fixed(s); this.want[s.j] = 1; this.emit('woke', { j: s.j, left: this.dead.length }); } if (a < 2 && s.t >= 2) this.want[s.j] = .1; if (a < 2.7 && s.t >= 2.7) { if (this.want[s.j] == .1) this.want[s.j] = .3; if (this.done) this.finale(); } } this.seats = this.seats.filter(s => s.t < 2.8);
    for (const g of this.gone) { g.t += dt; g.p = add(g.p, [0, -.12 * dt, 0]); } this.gone = this.gone.filter(g => g.t < .9);
    if (this.seq.length) { this.seqT += dt; while (this.seq.length && this.seqT >= this.seq[0][0]) this.seq.shift()[1](); }
    const A = this.auto; if (!A) return; if (!A.j) { const n = this.next; if (!n) { if (!this.seats.length) this.auto = null; return; } if (this.seats.length) return; Object.assign(A, { j: n.j, t: 0, from: null }); }
    const a = A.t, l = this.lids[A.j - 1], hit = x => a < x && A.t >= x; A.t += dt; if (hit(.1) && l.to < 1) { l.to = 1; this.emit('lidup', l); } if (A.t > .8 && a <= .8) { A.o = this.old.find(o => o.j == A.j); if (A.o) { A.o.in = false; this.emit('out', A.o); } } if (A.o && A.t > .8) { const s = this.seatAt(A.j), u = smooth((A.t - .8) / .8); A.o.p = add(s.p, add(qrot(s.q, [0, 0, -.17 * u]), qrot(this.W.dock.q, [.12 * u, 0, 0]))); A.o.q = s.q; if (A.t > 1.65) { this.toss(A.o); A.o = null; } }
    if (A.t > 1.7 && !A.b) { A.b = this.spare[0]; if (!A.b) { this.auto = null; return; } A.from = A.b.p; } if (A.b) { const s = this.seatAt(A.j), u = smooth((A.t - 1.7) / 1.1); A.b.p = add(mix(A.from, add(s.p, qrot(s.q, [0, 0, -.06])), u), [0, .1 * Math.sin(u * Math.PI), 0]); A.b.q = qmix(A.b.q, s.q, 1 - Math.exp(-dt * 6)); if (u >= 1) { this.seat(A.b, A.j); A.b = null; A.j = 0; } }
  }
  // all five work: a ripple, a fist, and its opinion of you
  finale() { this.free(); this.seqT = 0; const S = this.seq = []; for (let j = 0; j < 5; j++) S.push([.15 + (4 - j) * .13, () => this.want[j] = 1]); for (let j = 0; j < 5; j++) S.push([1.1 + (4 - j) * .1, () => this.want[j] = .05]); S.push([2.1, () => { this.thumb(); this.emit('done'); }], [5.2, () => { if (this.outT) { this.outT = this.rollT = 0; this.relax(); } }]); S.sort((a, b) => a[0] - b[0]); }
  settle(dt, e) {
    const A = this.auto; for (const b of this.items) if (!b.by.length) { b.rest = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; if (b.kind == 'dead' && !b.in && A?.o != b) b.in = true; } for (const l of this.lids) { const h = l.by[0]; if (h) { const n = qrot(this.handQ, [0, 0, -1]), v = sub(h.p, l.h0), was = l.k; l.k = cl(l.k0 + (dot(v, n) - (l.k0 > .5 ? 0 : .12) * dot(v, qrot(this.handQ, Y))) / .11); l.to = l.k; if (Math.floor(was * 4) != Math.floor(l.k * 4)) this.emit('tick', l); } else l.k += (l.to - l.k) * e(9); if (Math.abs(l.k - l.to) < .002) l.k = l.to; l.p = this.lidEnd(l.j); l.q = this.handQ; l.no = !this.stuck(l.j) || this.seats.some(s => s.j == l.j) || !!A; }
    for (const o of this.old) { const s = this.seatAt(o.j); if (o.in && !o.by.length) { o.p = mix(o.p, s.p, o.set ? 1 : e(12)); if (len(sub(o.p, s.p)) < .002 || !o.set0) { o.p = s.p; o.set = o.set0 = true; } o.q = s.q; } else o.set = false; o.no = this.lids[o.j - 1].k < .55 || !!A; }
    this.spare.forEach((b, n) => { const r = this.rack(n); b.no = !!A; if (b.by.length) { b.near = this.fits(b); if (b.near > 0) b.q = qmix(b.q, this.handQ, e(12)); return; } b.near = 0; if (A?.b == b) return; if (!b.set0) { b.p = r.p; b.q = r.q; b.set0 = true; } b.p = mix(b.p, r.p, e(7)); b.q = qmix(b.q, r.q, e(7)); });
    this.fing.forEach((b, j) => { b.p = this.onHand(finger(j, this.curl[j], this.out).tip); b.q = this.handQ; }); this.giant.p = this.world(add(this.J.root, [0, 1.6, 0]));
  }
  layout() { const B = this.btn; B.copy.label = this.copy ? 'Stop copying' : 'Copy my hand'; B.fist.label = this.shut ? 'Open the hand' : 'Make a fist'; const L = this.panelBtns(), q0 = this.W.dock.q; L.forEach((b, i) => { const a = i - (L.length - 1) / 2; b.at = { p: this.dockAt([a * .112, .02, .235 - Math.abs(a) * .012]), q: qmul(q0, qmul(qaxis(Y, -a * .1), qaxis(X, -.7))) }; }); }
}
