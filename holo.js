// The hologram table: throw a suit, a weapon, a gadget or a part onto it, and it comes up as a giant see-through blueprint you can walk around.
// What you can throw hangs on your left, as in the Suit maker. The table floats across the room from the dock, so there's space all the way round it.
// plans.js lists what there is, trace.js turns a solid thing into lines, and holodraw.js draws it. No drawing in here.
import { cl, add, sub, mul, dot, len, norm, mix, qid, qmul, qinv, qaxis, qrot, qmix, qnorm } from './math.js?v=77';
import { KIND, plansOf } from './plans.js?v=77'; import { trace } from './trace.js?v=77';
export const R = .46, OUT = 1.3; // the table's radius, and how far it is from the dock, in meters
export const TIME = { read: .9, rise: 1.7, fall: .45 }; // seconds: the scan, the blueprint coming up, and going back down
const TALL = 1.42, WIDE = 1.3, TALL1 = 1.7, WIDE1 = 1.9, ROWS = 6, SPREAD = .32; // the biggest a blueprint gets, closed and pulled apart, and how far your hands move apart to open it all the way
const sm = u => { u = cl(u); return u * u * (3 - 2 * u); }, body = o => ({ kind: 'plan', p: [0, -9, 0], q: qid(), s: 1, v: [0, 0, 0], w: [0, 0, 0], by: [], hot: 0, rest: true, min: 1, max: 1, back: 0, ...o });
const BUDGET = 4, now = () => performance.now(); // milliseconds a frame for reading a new thing, so the picture never stutters
export class Holo {
  constructor(world, emit) { this.W = world; this.emit = emit; this.t = 0; this.tab = 'suit'; this.page = 0; this.pool = new Map(); this.done = new Map(); this.stale = []; this.fly = null; this.on = null; /* what's on the table */ this.yaw = this.yawV = 0; this.ex = this.exT = 0; this.zoom = this.zoomT = 1; this.real = false; this.duo = null; this.hot = -1; this.side = 0; this.btns = []; this.pills = {}; this.eye = null; this.flash = 0;
    this.grip = body({ name: 'Blueprint', kind: 'grip', rail: true, touch: [], wide: .1 }); }
  // ---------- places ----------
  rat(v) { const d = this.W.dock; return add(d.p, qrot(d.q, v)); }
  // the middle of the table's top. It stays at knee height however tall you are, so a suit still fits under the ceiling
  get mid() { const p = this.rat([0, 0, -OUT]); return [p[0], cl(this.W.dock.p[1] - .62, .3, .45), p[2]]; }
  get q() { return qmul(this.W.dock.q, qaxis([0, 1, 0], this.yaw)); }
  // the rack curves round you, on your left. With a mouse it stands beside the table instead, bigger, and keeps to the left as you go round
  get k() { return this.W.desk ? 2.1 : 1; }
  seat(c, y) { if (this.W.desk) { const q = qaxis([0, 1, 0], this.side); return { p: add(this.mid, qrot(q, [-1.22 + (c - 1.35) * .225, y * 2.1 + .38, .1])), q }; } const a = 1.13 - c * .17; /* left to right */ return { p: this.rat([-.6 * Math.sin(a), y, .56 - .6 * Math.cos(a)]), q: qmul(this.W.dock.q, qaxis([0, 1, 0], a)) }; }
  spot(b) { const n = b.i - this.page * 18, cols = Math.min(3, Math.ceil(this.count / ROWS)); return this.seat(Math.floor(n / ROWS) + (3 - cols) / 2, .385 - .073 * (n % ROWS)); }
  // ---------- the rack ----------
  get list() { return plansOf(this.W); }
  shelve() { const L = this.plans = this.list, S = L.filter(x => x.kind == this.tab); this.count = Math.min(18, S.length - this.page * 18); this.shelf = S.map((x, i) => { let b = this.pool.get(x.id); if (!b) this.pool.set(x.id, b = body({ id: x.id })); b.name = x.name; b.plan = x; b.i = i; return b; }).filter(b => b.i >= this.page * 18 && b.i < this.page * 18 + 18); }
  get items() { const L = this.shelf || []; return [...L, ...[...this.pool.values()].filter(b => b.by.length && !L.includes(b)), ...(this.up > .5 ? [this.grip] : [])]; }
  get up() { return this.on && this.on.st == 'up' ? cl(this.on.t / .6) : 0; }
  rest(b) { b.rest = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; }
  turnTo(kind) { if (this.tab == kind) return; this.tab = kind; this.page = 0; this.rackT = 0; this.shelve(); this.place(1); this.emit('tab', kind); }
  tidy(fresh) { for (const b of [...this.pool.values(), this.grip]) { for (const h of [...b.by]) this.W.drop(h, true); this.rest(b); } this.duo = null; this.fly = null; this.yawV = 0; this.rackT = 0; this.shelve(); this.place(1); if (!fresh) { this.exT = 0; this.zoomT = 1; this.real = false; this.yaw = 0; } else if (this.on && this.on.st != 'up') this.on = null; }
  place(k) { for (const b of this.shelf) if (!b.by.length) { const s = this.spot(b); b.p = mix(b.p, s.p, b.back ? k : 1); b.q = b.back ? qmix(b.q, s.q, k) : s.q; } }
  pick(h, see) { for (const b of this.shelf) { const d = len(sub(h.p, b.p)); if (d < .042) see(b, d - .02); } if (this.up > .5) { const c = this.mid, d = Math.hypot(h.p[0] - c[0], h.p[2] - c[2]), y = h.p[1] - c[1]; if (d < this.box.r * .9 && y > .03 && y < this.box.h + .05) see(this.grip, .045); } }
  aim(f) { for (const b of this.shelf) f(b, b.p, .02); if (this.up > .5) { const h = this.box.h; for (const u of [.2, .5, .8]) f(this.grip, add(this.mid, [0, h * u, 0]), Math.max(.12, Math.min(h * .3, this.box.r * .8))); } }
  grabbed(b) { if (b.kind != 'plan') return; b.p0 = b.p; b.t0 = this.t; b.back = 0; b.rest = false; this.emit('lift', b); }
  // let go of something: thrown toward the table or held over it, it goes there. A quick pinch sends it too. Anywhere else, it goes back on the rack
  drop(b, sp, hard, h) { if (b.kind != 'plan') return true; const c = this.mid, to = sub(c, b.p), v = h?.pk && len(h.pk) > len(b.v) ? h.pk : b.v, flat = a => norm([a[0], 0, a[2]]), near = Math.hypot(to[0], to[2]) < R + .15, toss = len(v) > .7 && dot(flat(v), flat(to)) > .55, tap = this.t - b.t0 < .45 && len(sub(b.p, b.p0)) < .05;
    let over = false; if (this.W.desk && this.eye) { const e = sub(b.p, this.eye), d = Math.hypot(e[0], e[2]) || 1, k = Math.hypot(c[0] - this.eye[0], c[2] - this.eye[2]) / d, x = add(this.eye, mul(e, k)); over = Math.hypot(x[0] - c[0], x[2] - c[2]) < R + .1; } // with a mouse there's no reaching across, so it's enough to let go in front of the table
    if (near || toss || tap || over) this.send(b, toss ? v : [0, 0, 0]); else { b.back = 1; this.rest(b); this.emit(sp > hard ? 'miss' : 'return', b); } return true; }
  send(b, v = [0, 0, 0]) { if (b.plan.own === false) { b.back = 1; this.rest(b); this.emit('unmade', b.plan); return 'unmade'; } this.fly = { plan: b.plan, t: 0, len: cl(.8 - len(v) * .08, .5, .8), p0: b.p, q0: b.q, v }; b.back = 0; b.born = 0; this.rest(b); this.place(1); this.begin(b.plan); this.emit('throw', b); return 'ok'; }
  // by voice, or from a button: HELIX sends it over
  put(id) { const x = this.list.find(p => p.id == id); if (!x) return 'none'; if (this.on?.plan.id == id && this.on.st == 'up' || this.fly?.plan.id == id) { this.emit('same', x); return 'same'; } this.turnTo(x.kind); this.shelve(); const b = this.pool.get(id), p = Math.floor(b.i / 18); if (p != this.page) { this.page = p; this.shelve(); } this.place(1); return this.send(b); }
  // ---------- the table ----------
  begin(plan) { if (this.done.has(plan.key) || this.job?.key == plan.key) return; const L = plan.parts(); this.job = { key: plan.key, run: trace(L), names: L.map(({ name, sub, tint, soft, inner, hot, quiet }) => ({ name, sub, tint, soft, inner, hot, quiet, a: 0 })) }; }
  // the last few stay ready. Older ones go to stale, so holodraw.js can hand their memory back
  finish(J, r) { const T = this.done, held = [J.key, this.on?.plan.key, this.fly?.plan.key]; r.names = J.names; T.set(J.key, r); if (T.size > 4) for (const [k, x] of T) if (!held.includes(k)) { T.delete(k); this.stale.push(x); break; } }
  work(ms = BUDGET) { const J = this.job; if (!J) return; const t = now(); do { const s = J.run.next(); if (s.done) { this.job = null; this.finish(J, s.value); return; } } while (now() - t < ms); }
  clear(quiet) { if (!this.on || this.on.st == 'down') return 'none'; this.on.st = 'down'; this.on.t = 0; this.duo = null; for (const h of [...this.grip.by]) this.W.drop(h, true); if (!quiet) this.emit('cleared'); return 'ok'; }
  get data() { return this.on && this.done.get(this.on.plan.key); }
  // how big it is, in the room, for each unit of its own shape
  fit(d, ex) { const h = v => v[1], w = (a, b) => Math.hypot(b[0] - a[0], b[2] - a[2]), s0 = this.suit ? this.on.plan.unit : Math.min(TALL / (h(d.hi) - h(d.lo)), WIDE / w(d.lo, d.hi)), s1 = Math.min(TALL1 / (h(d.hi1) - h(d.lo1)), WIDE1 / w(d.lo1, d.hi1)); return s0 + (Math.min(s1, s0) - s0) * ex; }
  get scale() { const d = this.data; return d ? this.fit(d, this.ex) * this.zoom : 1; }
  // a suit stands life size from the start. Everything else is a giant
  get suit() { return this.on?.plan.kind == 'suit'; }
  // life size, as a zoom: what makes one unit of the shape as big as it really is
  get lifeZoom() { const d = this.data; return this.suit ? .5 : d ? this.on.plan.unit / this.fit(d, this.exT) : 1; }
  // from the shape's own places to the room's
  at(v) { const F = this.frame; return add(F.p, mul(qrot(F.q, v), F.s)); }
  center(i) { const p = this.data.parts[i]; return this.at(add(p.c, mul(p.go || p.off, this.ex))); }
  lay() { const d = this.data; if (!d) { this.frame = null; return; } const s = this.scale, lo = mix(d.lo, d.lo1, this.ex), hi = mix(d.hi, d.hi1, this.ex), c = mul(add(lo, hi), .5), q = this.q, base = add(this.mid, [0, .05, 0]); this.frame = { p: sub(base, qrot(q, mul([c[0], lo[1], c[2]], s))), q, s }; this.box = { lo, hi, h: (hi[1] - lo[1]) * s, r: Math.max(.2, Math.hypot(hi[0] - lo[0], hi[2] - lo[2]) / 2 * s) }; }
  // ---------- buttons ----------
  act(id) { if (id.startsWith('ho:tab:')) { this.turnTo(id.slice(7)); return 'ok'; } if (id == 'ho:next' || id == 'ho:prev') { const L = this.list.filter(x => x.kind == (this.on?.plan.kind || this.tab) && x.own !== false), i = L.findIndex(x => x.id == (this.fly || this.on)?.plan.id), n = L.length; return this.put(L[(i + (id == 'ho:next' ? 1 : i < 0 ? 0 : n - 1)) % n].id); } if (!this.on || this.on.st == 'down') { this.emit('empty'); return 'empty'; } if (this.on.st != 'up') return 'wait';
    if (id == 'ho:open') { this.exT = this.exT > .5 ? 0 : 1; this.emit(this.exT ? 'open' : 'shut'); } if (id == 'ho:size') { this.real = !this.real; this.zoomT = this.real ? this.lifeZoom : 1; this.emit('size', this.suit ? this.real ? 'half' : 'life' : this.real ? 'real' : 'giant'); } if (id == 'ho:clear') this.clear(); return 'ok'; }
  get other() { return this.suit ? this.real ? 'Life size' : 'Half size' : this.real ? 'Giant' : 'Real size'; }
  btn(id, o) { const b = this.pills[id] || (this.pills[id] = { id, panel: 'holo', hot: 0, press: 0, wait: 0 }); return Object.assign(b, o); }
  panelBtns() { return this.btns; }
  buttons() { const L = KIND.map(([k, label], i) => { const s = this.seat(-.28 + i * 1.09, this.W.desk ? .56 /* over the part names */ : .47); return this.btn('ho:tab:' + k, { label, main: this.tab == k, sort: 'tab', at: s, hw: .05 * this.k, hh: .02 * this.k }); });
    // these stay on your side of the table as you walk round it, at a height you can reach
    if (this.up > .5 && this.eye) { const c = this.mid, d = [Math.sin(this.side), 0, Math.cos(this.side)], x = [d[2], 0, -d[0]], q = qmul(qaxis([0, 1, 0], this.side), qaxis([1, 0, 0], -.5)), o = add(c, mul(d, Math.max(R + .1, .56))); o[1] = c[1] + .1; [['ho:open', this.exT > .5 ? 'Put it together' : 'Pull it apart', true], ['ho:size', this.other], ['ho:clear', 'Clear the table']].forEach(([id, label, main], i) => L.push(this.btn(id, { label, main: !!main, sort: 'rim', at: { p: add(o, mul(x, (i - 1) * .27)), q }, hw: .125, hh: .042 }))); }
    this.btns = L; }
  // ---------- your hands on the blueprint ----------
  // both hands pinched in the air: side to side pulls it apart, up and down changes its size, the same as in Manufacturing
  air() { const W = this.W, [a, c] = W.hands, g = this.grip; if (this.duo) return this.pulling(); if (this.up < 1 || W.off || W.paused || !a.ok || !c.ok || !a.pinch || !c.pinch || W.menu >= 0 || Math.abs(a.pt - c.pt) > .4 || W.t - Math.max(a.pt, c.pt) > .25) return;
    if (W.hands.some(h => h.hold && h.hold != g || h.over && !h.over.far && !h.hold && h.over.o != g)) return; for (const h of [a, c]) { if (h.hold) { h.hold.by = []; h.hold = null; } h.undo = null; } const v = sub(c.p, a.p), l = len(v); this.duo = { a, c, d: l, ex: this.ex, z: this.zoom, open: Math.abs(v[1]) < l * .72 }; this.yawV = 0; this.emit('duo'); }
  pulling() { const d = this.duo, { a, c } = d; if ([a, c].some(h => h.lost > .25 || h.ok && h.open > .09)) { this.duo = null; if (d.open) { const was = this.exT; this.exT = this.ex < .3 ? 0 : Math.max(.6, this.ex); if (!!was != !!this.exT) this.emit(this.exT ? 'open' : 'shut'); } return; } if (!a.ok || !c.ok) return;
    const l = len(sub(c.p, a.p)); if (!d.open) { this.zoom = this.zoomT = cl(d.z * l / Math.max(.05, d.d), .2, 2.6); this.real = false; return; } let x = d.ex + (l - d.d) / SPREAD; if (x < 0 || x > 1) { x = cl(x); d.d = l; d.ex = x; } this.ex = x < .03 ? 0 : x; }
  // one hand turns it: standing beside it, it follows your hand round. From further off, side to side is enough
  spin(dt, e) { const g = this.grip; if (g.by.length > 1) { const [a, c] = g.by; g.by = []; a.hold = c.hold = null; const v = sub(c.p, a.p), l = len(v); this.duo = { a, c, d: l, ex: this.ex, z: this.zoom, open: Math.abs(v[1]) < l * .72 }; return; }
    const h = g.by[0]; if (h && h.ok) { const c = this.mid, r = [h.p[0] - c[0], h.p[2] - c[2]], was = h.sp || h.p, r0 = [was[0] - c[0], was[2] - c[2]]; let d = 0; if (!g.far && Math.hypot(...r) > .08) { d = Math.atan2(r[0], r[1]) - Math.atan2(r0[0], r0[1]); d = Math.atan2(Math.sin(d), Math.cos(d)); } else if (this.eye) { const s = this.side; d = dot(sub(h.p, was), [Math.cos(s), 0, -Math.sin(s)]) * (this.W.desk ? 1.6 : 3.4); } this.yaw += d; h.sp = h.p; if (dt > 0) this.yawV += (cl(d / dt, -5, 5) - this.yawV) * e(14); } else { this.yaw += this.yawV * dt; this.yawV *= Math.exp(-dt * 2); if (Math.abs(this.yawV) < .01) this.yawV = 0; }
    for (const h of this.W.hands) if (h.hold != g) h.sp = null; }
  // which part you mean: the nearest one to a fingertip inside it, or the one you're pointing at
  point() { if (this.up < 1 || this.duo || this.grip.by.length) return -1; const L = this.data.parts, C = L.map((p, i) => this.center(i)); let best = -1, bd = 9; for (const h of this.W.hands) { if (!h.ok || h.hold) continue; const tip = h.tip || h.p, c = this.mid, inside = Math.hypot(tip[0] - c[0], tip[2] - c[2]) < this.box.r + .05; C.forEach((p, i) => { let d = 9; if (inside) d = len(sub(tip, p)) / .22; else if (h.over?.o == this.grip) { if (h.ray) { const v = sub(p, h.ray.o), l = len(v); d = Math.acos(cl(dot(v, h.ray.d) / l, -1, 1)) / .12; } else if (this.W.desk) d = len(sub(h.p, p)) / .14; } if (d < 1 && d < bd) { bd = d; best = i; } }); } return best; }
  // the names stand to the left and right of it as you see it, in order from top to bottom, and never on top of each other
  labels(e) { const d = this.data, N = d.names, c = this.mid, s = this.side, right = [Math.cos(s), 0, -Math.sin(s)], L = []; const all = this.ex > .45; N.forEach((n, i) => { const p = this.center(i), on = i == this.hot; if (!(on || all && !n.quiet)) { n.a = (n.a || 0) * (1 - e(9)); return; } const x = dot(sub(p, c), right); L.push({ n, i, p, x, y: p[1], on }); });
    L.sort((a, b) => a.x - b.x); const half = Math.ceil(L.length / 2); L.forEach((o, k) => o.s = all ? (k < L.length - half ? -1 : 1) : o.x < 0 ? -1 : 1); const gap = .125, top = c[1] + this.box.h + .1, w = Math.min(this.box.r, .8) + .1;
    for (const sd of [-1, 1]) { const M = L.filter(o => o.s == sd).sort((a, b) => b.y - a.y); for (let k = 0; k < M.length; k++) M[k].y = Math.min(M[k].y, k ? M[k - 1].y - gap : top); const low = c[1] + .2, under = M.length ? low - M.at(-1).y : 0; if (under > 0) for (let k = M.length - 1, y = low; k >= 0; k--, y += gap) M[k].y = Math.max(M[k].y, y); for (const o of M) { const to = add([c[0], o.y, c[2]], mul(right, sd * w)), n = o.n, fresh = !(n.a > .02); n.p = p3(o.p); n.to = fresh ? to : mix(n.to, to, e(9)); n.side = sd; n.a = (n.a || 0) + ((this.hot >= 0 && !o.on ? .4 : 1) - (n.a || 0)) * e(9); } } }
  // ---------- each frame ----------
  step(dt, head) { const e = k => 1 - Math.exp(-dt * k), W = this.W, to = (x, g, k) => { x += (g - x) * e(k); return Math.abs(g - x) < .002 ? g : x; }; this.t += dt; this.rackT = (this.rackT || 0) + dt; this.eye = head || this.eye; this.flash = Math.max(0, this.flash - dt * 1.6);
    if (!(this.look0 > 0)) { this.shelve(); this.look0 = .5; } this.look0 -= dt; // what you own can change while you're away
    for (const b of this.pool.values()) { b.born = Math.min(1, (b.born ?? 1) + dt * 1.4); if (b.back && !b.by.length) { b.back = Math.max(0, b.back - dt * 1.6); } } this.place(e(10));
    if (this.eye) { const c = this.mid, a = Math.atan2(this.eye[0] - c[0], this.eye[2] - c[2]), d = Math.atan2(Math.sin(a - this.side), Math.cos(a - this.side)); this.side = this.sided ? this.side + d * e(6) : a; this.sided = true; }
    this.work();
    const f = this.fly, o = this.on; if (f) { f.t += dt; if (o && o.st == 'up' && f.t > .02) this.clear(true); if (f.t >= f.len) { this.fly = null; this.on = { plan: f.plan, st: 'read', t: 0 }; this.ex = this.exT = 0; this.zoom = this.zoomT = 1; this.real = false; this.yaw = f.plan.yaw || 0; this.yawV = 0; this.hot = -1; this.flash = 1; this.begin(f.plan); this.emit('land', f.plan); } }
    if (o && o == this.on) { o.t += dt; if (o.st == 'read' && o.t > TIME.read && this.data) { o.st = 'up'; o.t = 0; this.emit('rise', o.plan); } if (o.st == 'down' && o.t > TIME.fall) this.on = null; if (o.st == 'up' && o.t > TIME.rise && !o.told) { o.told = true; this.emit('ready', { plan: o.plan, n: this.data.parts.length }); } }
    if (this.on?.st == 'up' && this.data) { if (!this.duo) this.ex = to(this.ex, this.exT, 3.2); if (this.real && !this.duo) this.zoomT = this.lifeZoom; this.zoom = to(this.zoom, this.zoomT, 5); this.spin(dt, e); this.lay(); const h = this.point(); if (h != this.hot) { this.hot = h; if (h >= 0) this.emit('part', h); } this.labels(e); this.grip.p = add(this.mid, [0, this.box.h / 2, 0]); this.grip.touch = this.up == 1 ? [...this.data.parts.map((p, i) => this.center(i)), ...[.15, .35, .55, .75, .95].map(u => add(this.mid, [0, this.box.h * u, 0]))] : []; }
    else if (this.data) { this.hot = -1; this.duo = null; this.lay(); } this.buttons(); }
  // where something in the air is on its way over
  flight() { const f = this.fly, u = cl(f.t / f.len), to = add(this.mid, [0, .12, 0]), c = add(add(f.p0, mul(f.v, f.len * .4)), [0, .22, 0]), w = 1 - u, p = add(add(mul(f.p0, w * w), mul(c, 2 * w * u)), mul(to, u * u)); return { p, q: qnorm(qmul(qaxis([0, 1, 0], u * 7), f.q0)), u }; }
}
const p3 = p => [p[0], p[1], p[2]];
export { sm };
