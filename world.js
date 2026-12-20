// Everything you can touch, and what happens when you do. No drawing in here, so it can be tested on its own.
import { cl, add, sub, mul, dot, len, norm, mix, qid, qmul, qinv, qnorm, qaxis, qrot, qmix, qfrom, qvec, cross } from './math.js';
const body = (name, o = {}) => ({ name, p: [0, 0, 0], q: qid(), s: 1, v: [0, 0, 0], w: [0, 0, 0], by: [], far: false, min: .2, max: 8, hot: 0, ...o });
export class World {
  constructor(parts, emit = () => {}) {
    this.emit = emit; this.t = 0; this.ex = 0; this.exT = 0; this.sq = 0; this.near = 9;
    this.mask = body('Mask', { docked: true }); this.dock = body('Dock', { min: 1, max: 1 }); this.helix = body('HELIX', { min: .5, max: 3 });
    this.parts = parts.map((d, i) => body(d.name, { d, i, loose: false, back: 0 })); this.chin = this.parts.find(p => p.name == 'Chin cup');
    this.hands = [0, 1].map(id => ({ id, ok: false, pinch: false, was: false, hold: null, over: null, lost: 0 }));
    this.buttons = [['pull', 'Pull apart'], ['size', 'Real size'], ['reset', 'Reset'], ['sound', 'Sound']].map(([id, label], i) => ({ id, label, i, hot: 0, press: 0, wait: 0 }));
  }
  place(head, yaw) { // put the workshop in front of wherever you are facing
    const q = qaxis([0, 1, 0], yaw), f = qrot(q, [0, 0, -1]), r = qrot(q, [1, 0, 0]), base = [head[0], Math.max(.55, head[1] - .5), head[2]];
    Object.assign(this.dock, { p: add(base, mul(f, .56)), q, v: [0, 0, 0], w: [0, 0, 0] });
    Object.assign(this.helix, { p: add(add(add(base, mul(f, .78)), mul(r, -.42)), [0, .33, 0]), q, s: 1, v: [0, 0, 0], w: [0, 0, 0] });
    this.yaw = yaw; this.reset(true);
  }
  reset(now) { this.exT = 0; for (const h of this.hands) if (h.hold) this.drop(h, true); for (const p of this.parts) if (p.loose) this.goHome(p); this.mask.docked = true; this.mask.s = 1; this.mask.v = [0, 0, 0]; this.mask.w = [0, 0, 0]; if (now) { const d = this.seat(); this.mask.p = d.p; this.mask.q = d.q; } }
  seat() { return { p: add(this.dock.p, qrot(this.dock.q, [0, .1 + .145 * this.mask.s, 0])), q: qmul(this.dock.q, qaxis([0, 1, 0], .38 * Math.sin(this.sway || 0))) }; }
  home(p) { const m = this.mask, s = m.s; return { p: add(m.p, qrot(m.q, mul(p.d.off, this.ex * s))), q: m.q, s }; }
  pose(p) { return p.loose ? p : this.home(p); }
  goHome(p) { p.back = 1; p.from = { p: p.p, q: p.q, s: p.s }; p.v = [0, 0, 0]; p.w = [0, 0, 0]; }
  btn(b) { const a = (b.i - 1.5) * .34, q = qmul(this.dock.q, qmul(qaxis([0, 1, 0], -a * .28), qaxis([1, 0, 0], -.75))); return { p: add(this.dock.p, qrot(this.dock.q, [(b.i - 1.5) * .09, -.005, .225 - Math.abs(b.i - 1.5) * .007])), q }; }
  tap(b) { if (b.wait > 0) return; b.wait = .6; b.press = 1; this.emit('button', b.id); if (b.id == 'pull') { this.exT = this.exT ? 0 : 1; if (!this.exT) for (const p of this.parts) if (p.loose && !p.by.length) this.goHome(p); } else if (b.id == 'size') this.sizeT = 1; else if (b.id == 'reset') this.reset(); }
  // what is this hand touching, or pointing at?
  pick(h) {
    let best = null; const see = (o, d, part) => { if (!best || d < best.d) best = { o, d, part, far: false }; };
    for (const p of this.parts) { if (p.name == 'Head straps' && !p.loose && this.ex < .5) continue; const w = this.pose(p), l = mul(qrot(qinv(w.q), sub(h.p, w.p)), 1 / w.s); if (len(sub(l, p.d.c)) > .26) continue; let d = 9; for (const c of p.d.pts) { const x = c[0] - l[0], y = c[1] - l[1], z = c[2] - l[2], e = x * x + y * y + z * z; if (e < d) d = e; } d = Math.sqrt(d) * w.s; if (d > .1 * Math.max(1, Math.sqrt(w.s))) continue; const whole = !p.d.small && !p.loose && this.ex < .5; see(whole ? this.mask : p, d - (p.d.small ? .014 : 0), p); }
    if (!this.mask.by.length || 1) { const l = len(sub(h.p, this.mask.p)); if (l < .085 * this.mask.s && this.ex < .5) see(this.mask, .03); }
    { const l = len(sub(h.p, this.helix.p)); if (l < .19 * this.helix.s) see(this.helix, .02 + l * .1); }
    { const l = qrot(qinv(this.dock.q), sub(h.p, this.dock.p)), r = Math.hypot(l[0], l[2]); if (Math.abs(l[1]) < .04 && r < .2 && r > .08) see(this.dock, .03 + Math.abs(l[1])); }
    // close misses still count, but a pointing grab needs a moment of steady aim
    if (best && best.d > .05 && h.ray && h.ray.d && best.d > .085) best = null; if (best || !h.ray) return best;
    let a = .13; const aim = (o, c, r, part) => { const v = sub(c, h.ray.o), l = len(v); if (l < .25) return; const g = Math.acos(cl(dot(v, h.ray.d) / l, -1, 1)) - Math.atan(r / l) * .7; if (g < a) { a = g; best = { o, d: l, part, far: true, c }; } };
    for (const b of this.buttons) { const p = this.btn(b).p; const v = sub(p, h.ray.o), l = len(v), g = Math.acos(cl(dot(v, h.ray.d) / l, -1, 1)); if (l > .2 && g < .045) return { o: b, btn: true, far: true, c: p, d: l }; }
    for (const p of this.parts) if (p.loose || this.ex > .5) { const w = this.pose(p); aim(p, add(w.p, qrot(w.q, mul(p.d.c, w.s))), .04 * w.s, p); }
    if (this.ex < .5) aim(this.mask, this.mask.p, .1 * this.mask.s); aim(this.helix, this.helix.p, .13 * this.helix.s); aim(this.dock, this.dock.p, .08); return best;
  }
  grab(h, k) {
    if (k.btn) { this.tap(k.o); return; } const b = k.o;
    if (b.d && !b.loose) { const w = this.home(b); Object.assign(b, { p: w.p, q: w.q, s: w.s, loose: true }); } b.back = 0; if (b == this.mask) b.docked = false;
    b.v = [0, 0, 0]; b.w = [0, 0, 0]; b.far = k.far; b.off = false; if (b.by.length > 1) return; b.by.push(h); h.hold = b; h.part = k.part; h.lp = h.p; h.lq = h.q; if (b == this.mask || b.d) this.sizeT = 0; this.two = null; this.emit(b.by.length > 1 ? 'two' : 'grab', b);
  }
  drop(h, quiet) {
    const b = h.hold; h.hold = null; b.by = b.by.filter(x => x != h); b.two = null; if (b.by.length) { b.by[0].lp = b.by[0].p; b.by[0].lq = b.by[0].q; return; } b.far = false;
    const sp = len(b.v); if (sp < .14) b.v = [0, 0, 0]; else if (sp > 2.6) b.v = mul(b.v, 2.6 / sp); if (len(b.w) < .5) b.w = [0, 0, 0]; if (quiet) return;
    if (b.d) { const w = this.home(b); if (len(sub(b.p, w.p)) < .055 * Math.max(1, w.s) && sp < .8) { this.goHome(b); this.emit('click', b); return; } }
    if (b == this.mask && sp < .6) { const d = this.seat(); if (len(sub(b.p, d.p)) < .11) { b.docked = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; this.emit('dock', b); return; } }
    this.emit(sp > .9 ? 'throw' : 'drop', b);
  }
  step(dt, hands, head) {
    dt = Math.min(.05, dt); this.t += dt; this.near = 9; const e = k => 1 - Math.exp(-dt * k);
    this.hands.forEach((h, i) => { const n = hands[i];
      if (!n || !n.ok) { h.lost += dt; h.ok = false; if (h.lost > .3) { if (h.hold) this.drop(h); h.was = false; h.over = null; h.fresh = true; } return; } // a short tracking loss does not drop things
      const jump = h.fresh !== false || h.lost > .05; h.lost = 0; h.ok = true; h.fresh = false; const k = jump ? 1 : e(30); if (jump || !h.p) { h.p = n.p; h.q = n.q; h.lp = n.p; h.lq = n.q; h.tip0 = n.tip; } else { h.p = mix(h.p, n.p, k); h.q = qmix(h.q, n.q, k); }
      h.tip = n.tip; h.ray = n.ray; h.pinch = n.pinch; this.near = Math.min(this.near, len(sub(h.p, this.mask.p)), len(sub(h.p, this.dock.p)));
      if (h.pinch) h.open = 0; else h.open = (h.open || 0) + dt; if (h.pinch && !h.was) h.early = .28; else h.early = Math.max(0, (h.early || 0) - dt); if (!h.pinch) h.early = 0;
      if (!h.hold) { let o = this.pick(h); const L = h.over; if (L && (!o || o.far && !L.far) && (h.keep = (h.keep || 0) - dt) > 0) o = L; else if (o) h.keep = .18; // hold on to the last target through a wobble
        h.aim = o && L && o.o == L.o ? (h.aim || 0) + dt : 0; if (o && !o.far && (!L || L.o != o.o)) this.emit('touch', o.o); h.over = o; if (h.early > 0 && o && (!o.far || h.aim > .1)) { h.early = 0; this.grab(h, o); } }
      else if (!h.pinch && h.open > .075) this.drop(h); h.was = h.pinch; // one flickering frame does not let go
      if (n.tip && !h.hold) for (const b of this.buttons) { const w = this.btn(b), iq = qinv(w.q), l = qrot(iq, sub(n.tip, w.p)), l0 = qrot(iq, sub(h.tip0 || n.tip, w.p)), on = Math.abs(l[0]) < .042 && Math.abs(l[1]) < .022; if (on && l[2] < .05 && l[2] > -.03) b.hot = 1; if (on && l0[2] > .004 && l[2] <= .004 && l[2] > -.05) this.tap(b); } h.tip0 = n.tip; });
    for (const b of this.buttons) { b.wait -= dt; b.hot = Math.max(0, b.hot - dt * 6); b.press = Math.max(0, b.press - dt * 4); if (this.hands.some(h => h.ok && h.over && h.over.o == b)) b.hot = 1; }
    const all = [this.mask, this.helix, this.dock, ...this.parts];
    for (const b of all) { if (!b.by.length) continue; const p0 = b.p, q0 = b.q;
      if (b.by.length == 1) { const h = b.by[0], dq = qmul(h.q, qinv(h.lq)); b.p = add(h.p, qrot(dq, sub(b.p, h.lp))); b.q = qnorm(qmul(dq, b.q));
        if (b.far) { const c = b.d ? add(b.p, qrot(b.q, mul(b.d.c, b.s))) : b.p, v = sub(h.p, c), l = len(v), stop = b == this.mask ? .1 * b.s : b == this.helix ? .12 : b == this.dock ? .16 : .02; if (l > stop + .01) b.p = add(b.p, mul(v, (1 - stop / l) * e(8))); else b.far = false; } }
      else { const [a, c] = b.by, v0 = sub(c.lp, a.lp), v1 = sub(c.p, a.p), m0 = mul(add(a.lp, c.lp), .5), m1 = mul(add(a.p, c.p), .5), f = len(v0) > .02 && len(v1) > .02, dq = f ? qfrom(v0, v1) : qid(), ax = norm(v1), tw = h => dot(qvec(qmul(h.q, qinv(h.lq))), ax), full = qmul(qaxis(ax, (tw(a) + tw(c)) / 2), dq); let k = f ? len(v1) / len(v0) : 1; const s = cl(b.s * k, b.min, b.max); k = s / b.s; b.s = s; b.p = add(m1, mul(qrot(full, sub(b.p, m0)), k)); b.q = qnorm(qmul(full, b.q)); }
      if (dt > 0 && b.by.every(h => h.ok && !h.open)) { b.v = mix(b.v, mul(sub(b.p, p0), 1 / dt), e(18)); b.w = mix(b.w, mul(qvec(qmul(b.q, qinv(q0))), 1 / dt), e(18)); }
      for (const h of b.by) { h.lp = h.p; h.lq = h.q; }
    }
    for (const h of this.hands) if (!h.hold) { h.lp = h.p; h.lq = h.q; }
    if (this.dock.by.length == 1) { const f = qrot(this.dock.q, [0, 0, -1]); this.dock.q = qmix(this.dock.q, qaxis([0, 1, 0], Math.atan2(-f[0], -f[2])), e(6)); } // the dock stays level
    if (this.near > .3 && this.mask.docked) this.sway = (this.sway || 0) + dt * .45;
    for (const b of all) { if (b.by.length || b.back || b == this.mask && b.docked || b.d && !b.loose) continue; b.p = add(b.p, mul(b.v, dt)); const w = len(b.w); if (w > .01) b.q = qnorm(qmul(qaxis(mul(b.w, 1 / w), w * dt), b.q)); b.v = mul(b.v, Math.exp(-dt * 1.7)); b.w = mul(b.w, Math.exp(-dt * 1.3));
      if (head) { const v = sub(b.p, head), l = len(v); if (l > 2) b.v = add(b.v, mul(v, -dt * 3 * (l - 2) / l)); } if (b.p[1] < .15) { b.p[1] += (.15 - b.p[1]) * e(6); b.v[1] = Math.max(0, b.v[1]); } }
    if (this.sizeT) { this.mask.s += (1 - this.mask.s) * e(7); for (const p of this.parts) if (p.loose) p.s += (1 - p.s) * e(7); if (Math.abs(this.mask.s - 1) < .002) { this.mask.s = 1; this.sizeT = 0; } }
    if (this.mask.docked && !this.mask.by.length) { const d = this.seat(); this.mask.p = mix(this.mask.p, d.p, e(9)); this.mask.q = qmix(this.mask.q, d.q, e(9)); }
    this.ex += (this.exT - this.ex) * e(5); if (Math.abs(this.exT - this.ex) < .001) this.ex = this.exT;
    for (const p of this.parts) if (p.back) { p.back -= dt * 3.2; const w = this.home(p), k = 1 - Math.max(0, p.back), z = k * k * (3 - 2 * k); if (p.back <= 0) { p.back = 0; p.loose = false; this.emit('lock', p); } else { p.p = mix(p.from.p, w.p, z); p.q = qmix(p.from.q, w.q, z); p.s = p.from.s + (w.s - p.from.s) * z; } }
    // pulling the chin cup down works the eyelids, just like opening your jaw
    let j = 0; const c = this.chin; if (c.loose && this.ex < .1) { const w = this.home(c), d = mul(qrot(qinv(w.q), sub(c.p, w.p)), 1 / w.s); if (len(d) < .075) j = cl(-d[1] / .026); } this.sq += (j - this.sq) * e(16);
    for (const b of all) { const on = b.by.length || this.hands.some(h => h.ok && !h.hold && h.over && h.over.o == b); b.hot += ((on ? 1 : 0) - b.hot) * e(12); }
  }
}
