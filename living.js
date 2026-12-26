// The living suit: a black liquid in a glass containment tank that notices you. Move slowly and it leans over to your hand. Move fast and it bristles.
// Lay your palm on the glass, or pull a strand of it out, and it climbs up your arm. Once it's on you it copies your hand: each pose grows a different gauntlet.
// No drawing in here (that's livingdraw.js), so it can be tested on its own. The goo itself is made in goo.js.
import { cl, add, sub, mul, dot, cross, len, norm, mix, qid, qmul, qaxis, qrot, qfrom } from './math.js?v=79';
export const TANK = { r: .088, lo: .06, hi: .375, z: -.1 }, FULL = .5; // the glass, from the middle of the dock, in meters. FULL: how far it creeps from your palm before all of it is on
export const SHAPES = [
  { id: 'claws', name: 'Claws', how: 'Spread your fingers' }, { id: 'blade', name: 'Blade', how: 'Two fingers out' }, { id: 'maul', name: 'Maul', how: 'Make a fist' },
  { id: 'shield', name: 'Shield', how: 'Palm out, like stop' }, { id: 'whip', name: 'Whip', how: 'Curl your middle two' }];
const TIPS = [3, 8, 13, 18, 23], HOLD = 1.2, WHIP = 14, ZERO = [0, 0, 0], ease = x => { x = cl(x); return x * x * (3 - 2 * x); };
// a hand made of the same bones the headset gives, for a computer or for controllers. Wrist at p, fingers along +y, palm toward +z. bend: how far each finger curls, thumb first, then how far apart they are
export function madeHand(p, q, bend, side = 1, id = 2) {
  const s = side ? 1 : -1, at = v => add(p, qrot(q, [v[0] * s, v[1], v[2]])), bones = [], kn = [], tips = [];
  const D = [[[.03, .024, .012], [.029, .032, .026], [.7, .72, .1], .011], [[.024, .09, 0], [.043, .025, .022], [.13, 1, 0], .0092], [[.004, .094, 0], [.048, .029, .023], [.02, 1, 0], .0094], [[-.016, .088, 0], [.044, .027, .022], [-.09, 1, 0], .0088], [[-.034, .078, 0], [.034, .02, .02], [-.2, 1, 0], .0078]];
  D.forEach(([k, L, dir, r], f) => { const J = f ? [[k[0] * .55, .03, 0], k] : [k]; let d = norm(f ? [dir[0] * (bend[5] ?? 1) + (f == 1 ? .03 : 0) * ((bend[5] ?? 1) - 1), dir[1], dir[2]] : dir), c = k; const ax = f ? norm(cross(d, [0, 0, 1])) : norm([.5, -.5, .4]); L.forEach((l, i) => { const a = bend[f] * (f ? [1.35, 1.75, 1.1][i] : [.5, .7, .7][i]); d = qrot(qaxis(f ? mul(ax, -1) : ax, f ? -a : -a), d); c = add(c, mul(d, l)); J.push(c); }); let o = ZERO; J.forEach((j, i) => { bones.push([at(o), at(j), r + (i ? 0 : .004)]); o = j; }); kn.push(at(k)); tips.push(at(c)); });
  for (let i = 1; i < 4; i++) bones.push([kn[i], kn[i + 1], .0085]); const wr = p;
  return { id, ok: true, made: true, bones, wr, dir: norm(sub(kn[2], wr)), n: qrot(q, [0, 0, 1]), ext: [1, 2, 3, 4].map(i => len(sub(tips[i], wr)) / len(sub(kn[i], wr))), fore: qrot(q, [0, -1, 0]), palm: add(mul(wr, .35), mul(add(kn[2], kn[3]), .325)), p: at([.03, .12, .04]), lost: 0 };
}
export const POSE = { rest: [.35, .16, .12, .14, .2, 1.3], claws: [.2, .16, .14, .15, .18, 2.7], blade: [1, .03, .03, .95, .95], maul: [1.1, 1, 1, 1, 1], shield: [.5, .03, .03, .03, .03, .2], whip: [.9, .05, .95, .95, .05] };
export class Living {
  constructor(world, emit) {
    this.W = world; this.emit = emit; this.t = 0; this.T = 0; this.trust = 0;
    this.blob = { name: 'Living suit', kind: 'living', i: 0, p: ZERO, q: qid(), s: 1, v: ZERO, w: ZERO, by: [], hot: 0, rest: true, min: 1, max: 1 }; this.items = [this.blob];
    const b = (id, label, sort, i = 0) => ({ id, label, sort, i, panel: 'living', hot: 0, press: 0, wait: 0, a: 0 });
    this.next = b('lv:out', 'Let it out', 'next'); this.back = b('lv:home', 'Back in the tank', 'next'); this.auto = b('lv:auto', 'Copies your hand', 'next', 1); this.forms = SHAPES.map((s, i) => b('lv:' + s.id, s.name, 'shape', i)); this.homeBtn = { id: 'hub', label: 'Hub', i: 0, hot: 0, press: 0, wait: 0 };
    this.home(true);
  }
  at(v) { const d = this.W.dock; return add(d.p, qrot(d.q, v)); }
  local(p) { const d = this.W.dock; return qrot([-d.q[0], -d.q[1], -d.q[2], d.q[3]], sub(p, d.p)); }
  get mid() { return this.at([0, (TANK.lo + TANK.hi) / 2, TANK.z]); }
  get here() { return this.W.mod == 'living'; }
  // who it's on, if anyone: one of your hands, or the stand-in arm
  get host() { return this.on < 0 ? null : this.on == 2 ? this.arm : this.W.hands[this.on]; }
  get full() { return cl((this.cov - .02) / (FULL - .02)); }
  covers(i) { return this.on == i && this.full > .45; }
  get mood() { return this.on >= 0 ? this.state == 'climb' ? 'Climbing' : this.state == 'leave' ? 'Letting go' : this.form ? SHAPES[this.form - 1].name : 'Attached' : this.fear > .45 ? 'Startled' : this.hold > 0 ? 'Reaching' : this.keen > .3 ? 'Curious' : 'Calm'; }
  // everything back in the glass, at once
  home(now) { this.on = -1; this.state = 'tank'; this.cov = 0; this.form = 0; this.w = SHAPES.map(() => 0); this.locked = 0; this.want = 0; this.wantT = 0; this.hard = 0; this.link = 0; if (!now) return; this.fear = this.keen = this.hold = this.vein = 0; this.cool = 0; this.pole = null; this.lash = null; this.core = null; this.arms = [0, 1, 2, 3, 4].map(() => ({ k: 0, p: null })); this.pull = null; this.fill = 1; this.said = {}; this.stay = false; this.arm = null; this.busy = 0; this.blob.by = []; this.calmT = 0; }
  // ---------- what the room needs from every bench ----------
  panelBtns() { const L = this.on < 0 ? [this.next] : this.state == 'climb' || this.state == 'leave' ? [] : [this.back, this.auto, ...this.forms]; return [...L, this.homeBtn]; }
  tidy() { for (const h of [...this.blob.by]) this.W.drop(h, true); this.settle(); this.rest(); } rest() { this.blob.rest = true; this.blob.v = this.blob.w = ZERO; }
  settle() { this.blob.p = this.mid; this.blob.q = this.W.dock.q; }
  reach(p) { const l = this.local(p); return Math.max(Math.hypot(l[0], l[2] - TANK.z) - TANK.r, TANK.lo - l[1], l[1] - TANK.hi); } // how far a point is outside the glass
  pickup(h) { return this.on < 0 && this.cool <= 0 && !(this.hold > 0) && h.p && this.reach(h.p) < .045; }
  pick(h, see) { if (this.pickup(h)) see(this.blob, .02 + Math.max(0, this.reach(h.p))); }
  aim(f) { if (this.on < 0 && this.cool <= 0) f(this.blob, this.mid, .08); }
  grabbed(b) { const h = this.W.hands.find(h => !h.hold && h.gt == this.W.t) || this.W.hands[0]; if (!this.W.desk && !h.gfar && h.p) b.p = h.p; this.pull = { far: h.gfar }; this.emit('grab', b); }
  drop(b) { if (this.pull) { this.pull = null; if (this.on < 0) this.emit('snap', b); } this.rest(); this.settle(); return true; }
  // ---------- asked for by a button, your voice or the palm menu ----------
  act(id) {
    const k = id.replace(/^lv:?/, ''), s = SHAPES.findIndex(x => x.id == k);
    if (k == 'out') { if (this.on >= 0) return this.emit('already'), 'no'; const i = this.spare(); if (i == 2 && !this.showArm) return this.emit('nohand'), 'no'; this.join(i); return 'ok'; }
    if (k == 'home') { if (this.on < 0) return this.emit('inside'), 'no'; this.leave(); return 'ok'; }
    if (this.on < 0) return this.emit('first'), 'no'; if (this.state == 'climb' || this.state == 'leave') return this.emit('wait'), 'no';
    if (k == 'auto') { this.locked = this.locked < 0 ? 0 : this.locked ? 0 : -1; if (this.locked) this.shape(0); this.emit('auto', !this.locked); return 'ok'; }
    if (s >= 0) { if (this.locked == s + 1) { this.locked = 0; this.shape(0); this.emit('auto', true); } else { this.locked = s + 1; this.shape(s + 1); } return 'ok'; }
  }
  // the hand it goes to when you ask out loud: one the headset can see, or the stand-in arm
  spare() { const L = this.W.hands.filter(h => h.ok && h.bones), g = this.W.gun.worn; return L.find(h => !h.hold && h.id != g && h.id == 1)?.id ?? L.find(h => h.id != g)?.id ?? 2; }
  join(i, how) { if (this.on >= 0 || i == this.W.gun.worn && this.W.mod == 'shoot') return; if (this.pull) { this.pull = null; for (const h of [...this.blob.by]) this.W.drop(h, true); this.settle(); } this.on = i; this.stay = true; this.state = 'climb'; this.cov = 0; this.link = 0; this.hold = 0; this.fear = 0; this.locked = 0; this.cool = 1; if (i == 2) this.stand(0); this.emit('bond', { how, p: this.host.palm || this.host.wr || this.mid }); }
  leave(why) { if (this.on < 0 || this.state == 'leave') return; this.shape(0, true); this.locked = 0; this.state = 'leave'; this.stay = true; this.cool = 1.5; this.emit('home', { why, p: this.host?.palm || this.mid }); }
  shape(n, quiet) { if (n == this.form) return; this.form = n; this.lash = null; if (!quiet) this.emit('shape', { n, p: this.host?.palm || this.mid }); }
  // a sudden noise, like a clap
  startle(k = 1) { if (!this.here || this.on >= 0 || this.W.off) return; const was = this.fear; this.fear = Math.max(this.fear, k); this.trust = Math.max(0, this.trust - .12); this.hold = 0; if (was < .4 && this.fear > .6) this.emit('scared', { p: this.mid }); }
  // ---------- the stand-in arm ----------
  stand(dt) { const W = this.W, k = this.form ? SHAPES[this.form - 1].id : 'rest', to = POSE[k]; this.bend = this.bend ? this.bend.map((b, i) => b + ((to[i] ?? 1) - b) * (1 - Math.exp(-dt * 7))) : [...to]; this.arm = madeHand(this.at([.34, .17 + .004 * Math.sin(this.T * .8), -.02]), qmul(W.dock.q, qmul(qaxis([0, 1, 0], -.35 + .05 * Math.sin(this.T * .5)), qaxis([0, 0, 1], -.07))), this.bend); }
  get showArm() { return this.on == 2 || this.here && (this.W.desk || this.W.hands.some(h => h.ok && !h.bones)); }
  // which gauntlet your hand is asking for. 0 is none of them
  read(h) {
    const x = h.ext; if (!x || h.made || h.pinch) return 0; const up = i => x[i] > 1.55, in_ = i => x[i] < 1.42;
    if (in_(0) && in_(1) && in_(2) && in_(3)) return 3; if (h.trig) return 5; if (up(0) && up(1) && in_(2) && in_(3)) return 2;
    if (!(up(0) && up(1) && x[2] > 1.5 && x[3] > 1.42)) return 0; const B = h.bones, look = this.W.eye ? norm(sub(this.W.eye, h.palm || h.wr)) : [0, 0, 1], out = h.n ? -dot(h.n, look) : 0;
    const span = len(sub(B[8][1], B[23][1])) / len(sub(B[13][1], h.wr)); if (out < -.45) return 0; /* a palm turned to your face is the menu */
    // fingers together and palm out is stop. Fingers apart is claws. In between, it keeps whichever it has
    if (span > .62 || this.form == 1 && span > .54) return 1; return out > .5 && h.dir[1] > .4 && (span < .5 && Math.min(...x) > 1.7 || this.form == 4 && span < .56) ? 4 : 0;
  }
  // where your forearm goes. The headset doesn't track elbows, so this is halfway between straight back from your hand and where an elbow would be
  elbow(h, head) { if (h.fore) return h.fore; const back = mul(h.dir, -1); if (!head) return back; const s = h.id ? 1 : -1, W = this.W, side = W.look ? norm(cross(W.look, [0, 1, 0])) : qrot(W.dock.q, [1, 0, 0]), sh = add(add(head, [0, -.24, 0]), mul(side, s * .18)), v = sub(sh, h.wr), d = Math.min(.56, Math.max(.2, len(v))), u = norm(v), pole = norm(sub(add([0, -1, 0], mul(side, s * .4)), mul(u, dot(add([0, -1, 0], mul(side, s * .4)), u)))), c = cl((.27 * .27 + d * d - .3 * .3) / (2 * .27 * d), -1, 1), e = norm(add(mul(u, c), mul(pole, Math.sqrt(1 - c * c)))); return dot(e, back) < -.2 ? back : norm(add(e, mul(back, .9))); }
  // ---------- every frame ----------
  step(dt, hands, head) {
    const W = this.W, e = k => 1 - Math.exp(-dt * k), live = this.here && !W.off && !W.paused; this.T += dt; if (this.here) this.t += dt; this.cool = Math.max(0, this.cool - dt); if (this.showArm) this.stand(dt); else this.arm = null;
    if (this.here && this.t > .6 && !this.said.in && !W.off) { this.said.in = 1; }
    this.fill += ((this.on < 0 ? 1 : 1 - .8 * this.full) - this.fill) * e(5); this.fear = Math.max(0, this.fear - dt * .45);
    // your hands near the glass
    let best = null, keen = 0, palm = null, quick = 0; const c = this.mid;
    if (live && this.on < 0) W.hands.forEach((h, i) => { if (!h.ok || !h.p) return; const n = hands[i] || {}, tips = h.bones ? TIPS.map(j => h.bones[j][1]) : [h.tip || h.p], d = Math.min(...tips.map(p => this.reach(p))), v = len(h.v || ZERO); if (d < .3) keen = Math.max(keen, cl(1 - d / .3)); if (d < .22 && !h.hold && this.t > 1) quick = Math.max(quick, v); if (d < .24 && (!best || d < best.d)) best = { d, tips, h };
      // a palm on the glass: open, close, and facing it
      if (!h.hold && h.bones && n.palm && n.open && !n.pinch && W.menu != i) { const l = this.local(n.palm), out = norm(qrot(W.dock.q, [l[0], 0, l[2] - TANK.z])); if (this.reach(n.palm) < .05 && l[1] > TANK.lo - .02 && l[1] < TANK.hi + .02 && dot(n.n, out) < -.45) palm = i; } });
    this.rush = quick > 1.35 ? (this.rush || 0) + dt : 0; if (this.rush > .06 && this.fear < .5) this.startle(1); /* a tracking glitch is one frame long, and doesn't count */ this.keen += (keen - this.keen) * e(4); if (keen > .35 && this.fear < .1) this.trust = cl(this.trust + dt * .05); if (keen > .5 && !this.said.notice) { this.said.notice = 1; this.emit('notice'); }
    // the hand it just moved to or from has to leave the glass before it counts again, or it would go straight back
    if (this.on < 0 && palm == null) this.stay = false; if (palm != null && this.cool <= 0 && !this.stay) { if (this.fear > .3) { if (!this.said.slow) { this.said.slow = 1; this.emit('slow'); } } else { const was = this.hold; this.hold += dt; if (was < .2 && this.hold >= .2) this.emit('hold', { p: hands[palm].palm }); if (this.hold > HOLD) this.join(palm, 'palm'); } } else if (this.on < 0 && this.hold > 0) this.hold = Math.max(0, this.hold - dt * 2);
    // it leans to the nearest hand, or away from a fright, and never quite holds still
    const T = this.T, k = this.keen, lean = best ? sub(mix(best.tips[0], best.tips.at(-1), .5), c) : ZERO, bob = [Math.sin(T * .7) * .008, Math.sin(T * .9 + 1) * .012, Math.cos(T * .6) * .008], to = add(c, add(bob, mul(norm(lean), best ? (.034 * cl(1.2 - best.d / .24)) * (1 - 2.2 * this.fear) : 0))); this.core = this.core && len(sub(this.core, c)) < .3 ? mix(this.core, to, e(4)) : to;
    this.arms.forEach((a, i) => { const tip = best && this.fear < .35 && (this.pull ? null : best.tips[i]), kk = tip ? cl(1.25 - Math.max(0, this.reach(tip)) / .16) : 0; a.k += (kk - a.k) * e(kk > a.k ? 3.5 + i * .5 : 5); if (tip) { const l = this.local(tip), x = [l[0], cl(l[1], TANK.lo + .02, TANK.hi - .02), l[2] - TANK.z], r = Math.hypot(x[0], x[2]) || 1, f = Math.min(1, (TANK.r - .004) / r), g = this.at([x[0] * f, x[1], x[2] * f + TANK.z]); a.p = a.p && len(sub(a.p, g)) < .3 ? mix(a.p, g, e(9)) : g; } if (a.k < .01 && !tip) a.p = null; });
    // pulled out by a pinch: far enough, and it takes that as an invitation
    if (this.pull) { const b = this.blob, h = b.by[0]; if (!h) this.pull = null; else { const d = this.reach(b.p); this.pull.d = d; if (this.arm && len(sub(b.p, this.arm.palm)) < .13) this.join(2, 'pull'); else if (d > .24 && h.bones) this.join(h.id, 'pull'); else if (d > .5) W.drop(h); } } else if (!this.blob.by.length) this.settle();
    this.ride(dt, head, e); for (const b of [this.next, this.back, this.auto, ...this.forms]) b.a += ((this.panelBtns().includes(b) ? 1 : 0) - b.a) * e(7); this.lay();
  }
  // once it's out of the tank
  ride(dt, head, e) {
    const W = this.W, h = this.host; this.w = this.w.map((w, i) => { const on = this.form == i + 1, k = w + (on ? dt / .55 : -dt / .32); return cl(k); }); this.hard += ((this.on >= 0 && this.state == 'on' ? this.form ? 1 : .55 : 0) - this.hard) * e(3); this.vein += ((this.state == 'climb' || this.state == 'leave' ? 1 : this.form ? .5 : this.on >= 0 ? .28 : .1 + .5 * cl(this.hold / HOLD) + .25 * this.trust) - this.vein) * e(3); if (this.on < 0) return;
    // it doesn't share a wrist: the shooter, or a suit you're wearing, sends it home
    if (this.state != 'leave' && (this.on < 2 && W.gun.worn == this.on || W.mod == 'suit' && W.suit.st.worn && W.suit.stage == 'wear' || W.mod == 'lair' && W.lair.worn)) this.leave('share'); if (this.on == 2 && !this.here) { this.home(); return; }
    const seen = h && h.ok && h.bones && h.wr; if (!seen) { this.lash = null; this.gone = (this.gone || 0) + dt; if (this.on == 2 || this.gone > 2 && this.state != 'on') { const st = this.state; this.home(); if (st == 'climb') this.emit('lost'); } return; } this.gone = 0;
    const f = this.elbow(h, head); this.pole = this.pole ? norm(mix(this.pole, f, h.made ? 1 : e(9))) : f;
    if (this.state == 'climb') { const was = this.cov; this.link += (1 - this.link) * e(9); this.cov += dt * (.07 + .22 * ease(this.cov / .2)); if (was < .2 && this.cov >= .2) this.emit('wrist', { p: h.wr }); if (this.cov >= FULL) { this.cov = FULL; this.state = 'on'; this.trust = Math.max(this.trust, .5); this.emit('on', { p: h.wr }); } }
    else if (this.state == 'leave') { this.link += (1 - this.link) * e(7); this.cov -= dt * .34; if (this.cov <= 0) { this.home(); this.cool = 1.5; this.emit('done', { p: this.mid }); return; } }
    else { this.cov = FULL; this.link += -this.link * e(6);
      if (this.here && !this.locked && !W.off && !W.paused) { const n = h.hold || W.menu == h.id ? 0 : this.read(h); if (n != this.want) { this.want = n; this.wantT = 0; } this.wantT += dt; if (n != this.form && this.wantT > (n ? .28 : .5)) this.shape(n); } else if (!this.here && this.form && this.locked <= 0) this.shape(0, true);
      // palm back on the glass, and it goes home
      const n = h.palm || null, l = n && this.local(n); const touch = this.here && !h.made && n && !h.hold && h.pinch === false && this.reach(n) < .045 && l[1] > TANK.lo - .02 && l[1] < TANK.hi + .02 && dot(h.n, norm(qrot(W.dock.q, [l[0], 0, l[2] - TANK.z]))) < -.45; if (!touch) this.stay = false; if (touch && !this.stay && this.cool <= 0) { this.hold += dt; if (this.hold > HOLD * .8) { this.hold = 0; this.leave('palm'); } } else this.hold = 0; }
    if (this.w[4] > .01) this.whip(dt, h); else this.lash = null;
  }
  // the whip is a real rope: it lags behind your hand, so a flick of the wrist runs down it
  whip(dt, h) { const s = add(add(h.wr, mul(h.dir, .1)), mul(h.n, .012)), d = norm(add(h.dir, mul(h.n, .12))), L = .78 * ease(this.w[4]) / (WHIP - 1); if (!this.lash) this.flick = null; if (!this.lash) this.lash = [...Array(WHIP)].map((_, i) => ({ p: add(s, mul(d, L * i)), o: add(s, mul(d, L * i)) })); const N = this.lash, st = Math.max(1, Math.round(dt / .008)), z = Math.min(.012, dt / st), s0 = N[0].p, t0 = N[WHIP - 1].p; // your hand's move is spread over the small steps, so a flick runs down the lash
    for (let q = 0; q < st; q++) { N.forEach((n, i) => { if (!i) { n.o = n.p; n.p = mix(s0, s, (q + 1) / st); return; } const v = mul(sub(n.p, n.o), .992), wav = mul(cross(d, [0, 1, 0]), Math.sin(this.T * 4 - i * .7) * .5), pull = mul(sub(add(s, mul(d, L * i)), n.p), 15 * (1 - i / WHIP * .45)); n.o = n.p; n.p = add(add(n.p, v), mul(add(add(pull, wav), [0, -1.5, 0]), z * z)); });
      for (let i = 1; i < WHIP - 1; i++) N[i].p = mix(N[i].p, mix(N[i - 1].p, N[i + 1].p, .5), .22); // no sharp bends
      for (let r = 0; r < 4; r++) for (let i = 1; i < WHIP; i++) { const a = N[i - 1], b = N[i], v = sub(b.p, a.p), l = len(v) || 1e-6, m = mul(v, (l - L) / l); if (i > 1) { a.p = add(a.p, mul(m, .5)); b.p = sub(b.p, mul(m, .5)); } else b.p = sub(b.p, m); } }
    // it cracks when your wrist snaps and then stops, and the snap runs out along the lash. One bad tracking frame isn't a snap
    const far = add(h.wr, mul(h.dir, .4)), F = this.flick ||= { p: far, v: [0, 0, 0], top: 0, t: 0, way: [0, 0, 0] }; F.v = mix(F.v, mul(sub(far, F.p), 1 / Math.max(dt, .008)), 1 - Math.exp(-dt / .02)); F.p = far; const v = len(F.v), tip = N[WHIP - 1]; this.tipV = len(sub(tip.p, t0)) / Math.max(dt, .008);
    if (v > 2.2) { F.t += dt; if (v > F.top) { F.top = v; F.way = norm(F.v); } } else if (v < F.top * .5 || !F.top) { const go = F.top && F.t > .05 && this.form == 5 && this.w[4] > .9 && this.T - (this.cracked || -9) > .4; if (go) { this.cracked = this.T; N.forEach((n, i) => { n.o = sub(n.o, mul(F.way, Math.min(6, F.top * 1.3) * (i / WHIP) ** 2 * z)); }); this.emit('crack', { p: tip.p }); } F.top = F.t = 0; } }
  // buttons: the gauntlets hang on your left, and what to do next is on your right
  lay() { const q = this.W.dock.q, turn = y => qmul(q, qmul(qaxis([0, 1, 0], y), qaxis([1, 0, 0], -.35))); this.forms.forEach((b, i) => { b.at = { p: this.at([-.22 - .02 * Math.abs(i - 2), .4 - i * .083, .02]), q: turn(.42), hw: .075, hh: .036 }; });
    const P = [.19, .05, .15]; this.next.at = this.back.at = { p: this.at(P), q: turn(-.42), hw: .062, hh: .021 }; this.auto.at = { p: this.at([P[0], P[1] + .05, P[2] - .02]), q: turn(-.42), hw: .062, hh: .021 }; }
}
