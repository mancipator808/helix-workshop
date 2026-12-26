// The wall of suits. A lever stands beside the dock in the hub. Pull it and the wall in front of you turns over, a panel at a time, and shows every suit and weapon you've made.
// If the headset has found a real wall ahead, that's the one that turns over. Otherwise it stands in the air. Push the lever back up and it turns round again.
// What isn't made yet hangs as an outline. walldraw.js draws it.
import { cl, add, sub, mul, dot, len, norm, mix, qid, qmul, qinv, qnorm, qaxis, qrot, qmix } from './math.js?v=79';
import { SUITS } from './suit.js?v=79'; import { WEAPONS, turnTo, sm } from './arms.js?v=79';
// sizes in meters, before the wall is fitted to the room
export const TALL = 1.42, STAND = .16, HIGH = 2.12, SUITW = .67, RACKW = .62, OUT = .42; // a suit's height, the step it stands on, the panels, and how far a suit steps out
export const TURN = .95, LAG = .13, RISE = .8; // seconds one panel takes to turn, how long the next one waits, and how long the blank wall takes to appear first
const G = at => WEAPONS.map((w, i) => i).filter(i => WEAPONS[i].at == at);
// left to right. A rack holds [heading, weapons, column] groups, in rows from the top
export const PANELS = [{ suit: 0 }, { rack: 'ga' }, { suit: 1 }, { suit: 2 }, { suit: 3 }, { rack: 'top' }, { suit: 4 }].map((c, i, L) => ({ ...c, i, w: c.rack ? RACKW : SUITW }));
export const WIDE = PANELS.reduce((n, c) => n + c.w, 0); { let x = -WIDE / 2; for (const c of PANELS) { c.x = x + c.w / 2; x += c.w; } }
export const END = TURN + LAG * (PANELS.length - 1);
const SLOT = []; { const put = (L, panel, y0) => L.forEach((w, j) => { SLOT[w] = { panel, x: (j % 2 - .5) * .26 * (j == L.length - 1 && L.length % 2 ? 0 : 1), y: y0 - .3 * (j >> 1) }; }); put(G('ga'), 1, 1.62); put(G('sh'), 5, 1.78); put(G('ch'), 5, .8); }
export const HEADS = [[1, 'Gauntlets', 1.86], [5, 'Shoulders', 1.98], [5, 'Chest', .965]];
// how each kind hangs: its own y (forward) and z (up out of the bay) turned to show its best side
const HANG = { ga: turnTo([-.82, .38, .42], [0, 0, 1], [.25, .5, .83]), sh: turnTo([-.62, .08, .78], [0, 0, 1], [0, 1, .2]), ch: turnTo([-.18, .2, .96], [0, 0, 1], [0, 1, 0]) };
export const LEVER = { at: [-.27, 0, .2], l: .125, from: -.62, to: 1.05 }; // where it stands, how long the arm is, and its angle at rest and pulled
export const leverAng = u => LEVER.from + (LEVER.to - LEVER.from) * u;
const thing = (name, kind, o) => ({ name, kind, p: [0, -9, 0], q: qid(), s: 1, v: [0, 0, 0], w: [0, 0, 0], by: [], hot: 0, rest: true, min: 1, max: 1, ...o });
export class Wall {
  constructor(world, emit) { this.W = world; this.emit = emit; this.t = 0; this.f = -RISE; this.on = false; this.u = this.sweep = 0; this.sel = null; this.F = null; this.real = false; this.spin = 0; this.btns = []; this.eye = null; this.cam = 0;
    this.lever = thing('Lever', 'lever', { rail: true }); this.suits = SUITS.map((s, n) => thing(s[0], 'wsuit', { rail: true, n, out: 0, touch: [] })); this.guns = WEAPONS.map((w, n) => thing(w.name, 'wgun', { n }));
    this.go = { id: 'wallgo', panel: 'wall', main: true, hot: 0, press: 0, wait: 0, hw: .062, hh: .02, run: () => this.act() }; this.no = { id: 'wallno', panel: 'wall', label: 'Put it back', hot: 0, press: 0, wait: 0, hw: .062, hh: .02, run: () => this.choose(null) };
    let m; try { m = JSON.parse(localStorage.wall || '{}'); } catch {} this.made = {}; for (const [n] of SUITS) { const r = m && typeof m == 'object' && m[n]; if (r && Array.isArray(r.fin) && r.fin.length == 3 && r.fin.every(x => Number.isInteger(x) && x >= -1 && x < 8) && r.fin[0] >= 0 && r.fin[1] >= 0) this.made[n] = { fin: r.fin, yarn: String(r.yarn || '') }; }
    const U = world.suit.st; for (const L of U.undo || []) if (Array.isArray(L)) this.record(L[3], L.slice(0, 3), U.yarn, true); } // suits you'd already painted before there was a wall to hang them on
  // ---------- what you've made ----------
  record(name, fin, yarn, old) { if (!SUITS.some(s => s[0] == name) || !Array.isArray(fin) || fin.length != 3 || !(fin[0] >= 0 && fin[1] >= 0)) return; const r = this.made[name]; if (r && (old || r.fin.join() == fin.join() && r.yarn == yarn)) return; this.made[name] = { fin: fin.slice(), yarn: yarn || '' }; try { localStorage.wall = JSON.stringify(this.made); } catch {} }
  // a suit counts once it's whole and its paint is dry, in whichever colours you left it
  note() { const U = this.W.suit; if (U.allOn && U.st.woven && !U.job) this.record(U.st.name, U.st.fin, U.st.yarn); }
  has(b) { return b.kind == 'wsuit' ? !!this.made[b.name] : this.W.suit.gear.has(b.n); }
  get count() { return [this.suits, this.guns].map(L => L.filter(b => this.has(b)).length); }
  // ---------- where it stands ----------
  // a real wall straight ahead, if the headset has found one that's wide enough. The whole thing shrinks a little to fit
  find() { const d = this.W.dock, f = qrot(d.q, [0, 0, -1]); let best = null; for (const P of this.W.gun.planes || []) { if (Math.abs(P.n[1]) > .3 || P.label && !/^wall/i.test(P.label)) continue; let n = norm([P.n[0], 0, P.n[2]]); if (dot(n, f) > 0) n = mul(n, -1); const c = -dot(n, f); if (c < .8) continue; const far = dot(sub(P.c, d.p), n) / -c; if (far < .95 || far > 3.6 || best && best.far < far) continue;
      const side = [n[2], 0, -n[0]], X = P.pts.map(p => dot(sub(p, P.c), side)), Y = P.pts.map(p => p[1]), lo = Math.min(...X), hi = Math.max(...X), x = dot(sub(add(d.p, mul(f, far)), P.c), side), k = Math.min(1, (hi - lo) / (WIDE + .06), Math.max(...Y) / (HIGH + .04)); if (k < .62 || x < lo || x > hi) continue;
      const w = WIDE * k / 2, at = cl(x, lo + w, hi - w), p = add(P.c, mul(side, at)); best = { far, F: { p: [p[0], 0, p[2]], q: qaxis([0, 1, 0], Math.atan2(n[0], n[2])), k } }; } return best && best.F; }
  place() { const d = this.W.dock, F = this.find(); this.real = !!F; this.F = F || this.air(); this.lost = false; this.seat = d.p; }
  air() { const d = this.W.dock, p = add(d.p, qrot(d.q, [0, 0, -1.7])); return { p: [p[0], 0, p[2]], q: d.q, k: 1 }; }
  moved() { this.lost = true; this.look4 = 3; } // the workshop came to you, or the view was recentered: find the wall again
  at(v) { const F = this.F; return add(F.p, qrot(F.q, mul(v, F.k))); }
  // how far round a panel is: 0 blank side, 1 the suits. They go in order from the lever's side
  turned(i) { return sm((this.f - LAG * i) / TURN); }
  // a point on the back of a panel, and which way that side faces
  back(c) { const F = this.F, q = qmul(F.q, qaxis([0, 1, 0], Math.PI * (this.turned(c.i) - 1))); return { q, p: v => add(this.at([c.x, 0, 0]), qrot(q, mul(v, F.k))) }; }
  suitAt(b) { const o = sm(b.out), B = this.back(PANELS.find(c => c.suit == b.n)); return { foot: B.p([0, STAND, .17 + OUT * o]), q: qmul(B.q, qaxis([0, 1, 0], b.turn || 0)), h: TALL * this.F.k }; }
  gunAt(b) { const s = SLOT[b.n], B = this.back(PANELS[s.panel]); return { p: B.p([s.x, s.y, .1]), q: qmul(B.q, HANG[WEAPONS[b.n].at]) }; }
  slot(n) { return SLOT[n]; }
  get open() { return this.on && this.f >= END - .15; }
  get shutting() { return !this.on && this.W.mod == 'wall'; }
  // ---------- the lever ----------
  base() { const d = this.W.dock; return { p: add(d.p, qrot(d.q, LEVER.at)), q: d.q }; }
  knob() { const b = this.base(), a = leverAng(this.u); return add(b.p, qrot(b.q, [0, .03 + LEVER.l * Math.cos(a), LEVER.l * Math.sin(a)])); }
  flip(on) { if (on == this.on) return 'same'; this.on = on; this.choose(null, true); this.emit(on ? 'pulled' : 'pushed', this.lever); if (on && this.W.mod != 'wall') this.W.open('wall'); return 'ok'; }
  pull(dt) { const L = this.lever, h = L.by[0], e = k => 1 - Math.exp(-dt * k); if (h) { const g = this.held || (this.held = { p: h.p, u: this.u, t: 0, far: 0 }), d = qrot(qinv(this.base().q), sub(h.p, g.p)); g.t += dt; const was = this.u, x = (d[2] - d[1]) / .19; g.far = Math.max(g.far, Math.abs(x)); this.u = cl(g.u + x); if (Math.floor(was * 6) != Math.floor(this.u * 6)) this.emit('tick', L); if (!this.on && this.u > .72) this.flip(true); else if (this.on && this.u < .28) this.flip(false); }
    else { const g = this.held; this.held = null; if (g && g.t < .45 && g.far < .15) this.flip(!this.on); /* a quick pinch throws it for you */ this.u += ((this.on ? 1 : 0) - this.u) * e(this.on ? 9 : 7); if (Math.abs(this.u - (this.on ? 1 : 0)) < .002) this.u = this.on ? 1 : 0; }
    L.p = this.knob(); L.q = this.base().q; L.rest = true; }
  // ---------- looking at one ----------
  choose(b, quiet) { const was = this.sel; this.sel = b; if (b && b != was) { b.turn = b.turn || 0; for (const x of [this.go, this.no]) x.wait = .4; } if (!quiet && b != was) this.emit(b ? 'chose' : 'back', b || was); }
  get label() { const b = this.sel, U = this.W.suit; if (!b) return ''; if (b.kind == 'wsuit') return !this.has(b) ? 'Make this one' : U.st.worn && U.st.name == b.name ? 'Wearing it' : 'Suit up'; return this.has(b) ? U.st.arms.on.includes(b.n) ? 'Fitted' : 'Fit it' : 'Make it'; }
  // wear a suit, fit a weapon, or go and make one that's still an outline. It all happens in the Suit maker
  act() { const b = this.sel, W = this.W, U = W.suit; if (!b) return 'none'; const own = this.has(b), tap = id => W.tap({ id, wait: 0, press: 0 }); if (b.kind == 'wsuit' && !(U.allOn && U.st.woven)) { this.emit('nosuit', b); W.open('suit'); return 'none'; } W.open('suit'); if (b.kind == 'wsuit') tap((own ? 'su:wl' : 'su:cw') + b.n); else tap('su:gw' + b.n); return 'ok'; }
  // the Suit maker calls this once you're in: the suit from the wall, in the colours you left it in, goes on
  dress(n) { const U = this.W.suit, S = U.st, r = this.made[SUITS[n]?.[0]]; if (!r || !U.allOn || !S.woven) return 'none'; const name = SUITS[n][0], same = S.name == name && (U.job ? U.job.to : S.fin).join() == r.fin.join(); if (same && S.worn) { U.emit('onnow', n); return 'same'; } if (U.gear.busy) { U.emit('arms:wait'); return 'busy'; } if (!same) U.spray(r.fin, name); if (U.stage != 'wear' || !S.worn) U.go('wear'); if (!same) U.emit('colourway', n); return 'ok'; }
  // ---------- what a room needs ----------
  get items() { return [this.lever, ...(this.open ? [...this.suits, ...this.guns] : [])]; }
  enter() { this.t = 0; this.f = -RISE; this.on = true; this.place(); this.look4 = 0; }
  leave() { this.on = false; this.f = -RISE; this.sel = null; for (const b of this.suits) b.out = 0; }
  tidy() { for (const b of [this.lever, ...this.suits, ...this.guns]) { for (const h of [...b.by]) this.W.drop(h, true); this.rest(b); } this.held = null; if (this.W.mod == 'wall') this.choose(null, true); }
  rest(b) { b.rest = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; }
  reachLever(h, see) { const d = len(sub(h.p, this.knob())); if (d < .06) see(this.lever, d - .045); }
  aimLever(f) { f(this.lever, this.knob(), .02); }
  pick(h, see) { this.reachLever(h, see); if (!this.open) return; for (const b of this.suits) { const S = this.suitAt(b), l = sub(h.p, S.foot), d = Math.max(0, Math.hypot(l[0], l[2]) - .16, -l[1], l[1] - S.h); if (d < .05) see(b, d); } for (const b of this.guns) { const d = len(sub(h.p, b.p)); if (d < .1) see(b, d - .06); } }
  aim(f) { this.aimLever(f); if (!this.open) return; for (const b of this.guns) f(b, b.p, .06); for (const b of this.suits) f(b, b.p, .2 * this.F.k); }
  grabbed(b) { if (b == this.lever) { this.emit('hold', b); return; } if (b.kind == 'wsuit') { this.px = null; b.t0 = this.t; b.was = this.sel == b; } this.choose(b); }
  drop(b) { this.rest(b); return true; } // a weapon floats back to its hook by itself
  step(dt, head) { const W = this.W, e = k => 1 - Math.exp(-dt * k); if (head) this.eye = head; this.t += dt; this.pull(dt); if (W.mod != 'wall') return;
    if (!this.F || this.lost) this.place(); else if (!this.real && (this.look4 -= dt) > 0) { const F = this.find(); if (F) { this.F = F; this.real = true; this.seat = W.dock.p; } } if (this.real ? len(sub(W.dock.p, this.seat)) > .8 : false) this.place(); else if (!this.real) this.F = this.air(); // drag the dock well away and it looks for a wall again
    const was = this.f, hit = x => was < x && this.f >= x; if (this.on) { if (this.f < 0 || this.u > .6) this.f = Math.min(END, this.f + dt); if (hit(.01)) this.emit('turning'); if (hit(END)) this.emit('shown'); } else { this.f -= dt * 1.25; if (was >= END - .2 && this.f < END - .2) this.emit('turning'); if (this.f <= -RISE) { W.open('hub'); this.emit('home'); return; } }
    for (const b of this.suits) { const on = this.sel == b, S = this.suitAt(b), h = b.by[0]; b.out += ((on ? 1 : 0) - b.out) * e(5); if (b.out < .001) b.out = 0; if (h) { const x = qrot(qinv(this.F.q), h.p)[0]; if (this.px != null) b.turn = (b.turn || 0) + (x - this.px) * 9; this.px = x; } else if (on) b.turn = (b.turn || 0) + dt * .2; else { const T = Math.PI * 2; b.turn = (b.turn || 0) - Math.round((b.turn || 0) / T) * T; b.turn += -b.turn * e(5); } b.p = add(S.foot, [0, S.h * .62, 0]); b.q = S.q; b.rest = true; b.touch = [.1, .22, .34, .46, .58, .7, .82, .94].map(y => add(S.foot, [0, S.h * y, 0])); }
    for (const b of this.guns) if (!b.by.length) { const S = this.gunAt(b), k = this.open ? e(7) : 1; b.p = mix(b.p, S.p, k); b.q = k == 1 ? S.q : qmix(b.q, S.q, k); b.rest = true; }
    this.lay(); }
  // the one you're looking at has its button beside the dock, within reach
  lay() { this.btns = []; if (!this.sel || !this.open || !this.eye) return; const d = this.W.dock, spot = y => { const p = add(d.p, qrot(d.q, [.33, y, .06])), v = sub(this.eye, p); return { p, q: qmul(qaxis([0, 1, 0], Math.atan2(v[0], v[2])), qaxis([1, 0, 0], -Math.atan2(v[1], Math.hypot(v[0], v[2])) * .7)) }; }; this.go.label = this.label; this.go.at = spot(.13); this.no.at = spot(.08); this.btns = [this.go, this.no]; }
}
// what HELIX says about it. The wall shows what you've really made, so he counts it
export function wallSays(k, b, W, { say, tip, play }) {
  const w = W.wall, [n, g] = w.count, U = W.suit;
  ({ hold: () => { play('touch', -.4); tip('lever', 'Pull it all the way down.'); }, tick: () => play('ratchet', -.4), pulled: () => play('lever', -.4), pushed: () => play('lever', -.4), turning: () => play(w.on ? 'panels' : 'panelsback'),
    shown: () => { play('slam'); say((n == 5 ? 'All five suits' : n ? n + (n > 1 ? ' suits' : ' suit') : 'No suits yet') + (n ? ' and ' : ', but ') + (g == w.guns.length ? 'every weapon' : g + ' weapons') + '.' + (n < 5 ? ' The outlines are still to make.' : '')); tip('wallpick', (n ? n + (n > 1 ? ' suits' : ' suit') + ', ' : 'No suits yet, ') + g + ' weapons. Pinch one to look at it. Push the lever up to turn it back.'); },
    chose: () => { play(b.kind == 'wsuit' ? 'pull' : 'glass'); say(b.name + (w.has(b) ? '.' : '. Not made yet.')); if (b.kind == 'wsuit') tip('wallturn', b.name + (w.has(b) ? '. ' : '. Not made yet. ') + 'Pinch it and move your hand sideways to turn it.'); }, back: () => play('fold'), home: () => say('Hub.'),
    nosuit: () => { play('pull'); say(!U.st.yarn ? 'There is no suit on the form yet. Pinch a fabric to start one.' : !U.st.woven ? 'The undersuit has to be woven first.' : 'The plates go on first.'); } })[k]?.();
}
