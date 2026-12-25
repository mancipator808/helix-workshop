// The web lab: jars on a shelf, two beakers on the dock, pouring, and pulling a strand to see how it behaves.
import { cl, add, sub, mul, len, norm, mix, qid, qmul, qaxis, qrot, qinv, qmix } from './math.js?v=69';
import { R, fresh, addTo, pour, react, look, pct, mM, setIn, thick, test, snap, SET, POLY, STAGE } from './chem.js?v=69';
import { Station } from './station.js?v=69'; export { STAGE };
// id, label, color, how see-through, fastest pour per second
export const JARS = [['h2o', 'Water', [.55, .8, .95], .3, 22], ['algp', 'Alginate', [.86, .78, .6], .95, 1.1], ['guar', 'Guar gum', [.93, .9, .8], .95, .5], ['pva', 'PVA 4%', [.7, .86, .95], .35, 16], ['pvas', 'PVA 10%', [.62, .82, .95], .45, 14], ['glue', 'School glue', [.97, .97, .95], .97, 10],
  ['lact', 'Calcium lactate', [.96, .96, 1], .95, 1.6], ['cacl', 'Calcium chloride', [.72, .95, .9], .35, 12], ['bor', 'Borax', [.8, .8, 1], .35, 12], ['ace', 'Vinegar', [.95, .85, .55], .4, 14], ['gly', 'Glycerin', [1, .93, .8], .4, 9], ['lat', 'Latex', [1, .96, .86], .97, 10]];
export const BK = { r: .04, h: .084, floor: .006, max: 250 }, JR = { r: .021, h: .066 };
const SHELF = .6, level = v => v.vol / BK.max * (BK.h - .014), up = b => qrot(b.q, [0, 1, 0]);
const body = (name, kind, o) => ({ name, kind, p: [0, 0, 0], q: qid(), s: 1, v: [0, 0, 0], w: [0, 0, 0], by: [], far: false, min: 1, max: 1, hot: 0, rest: true, sl: [0, 0, 0], sv: [0, 0, 0], pv: null, ...o });
export class Lab {
  constructor(world, emit) {
    this.W = world; this.emit = emit; this.t = 0; this.past = []; this.drops = []; this.result = null; this.told = {};
    this.jars = JARS.map(([id, name, col, a, rate], i) => body(name, 'jar', { id, i, col, a, rate, r: JR.r, h: JR.h }));
    this.beakers = ['A', 'B'].map((k, i) => body('Beaker ' + k, 'beaker', { k, i, r: BK.r, h: BK.h, v0: fresh('beaker') })); this.goo = this.beakers.map(b => body('Strand', 'goo', { src: b, rest: false, r: .004, h: .004 }));
    this.load(); this.room = new Station(this); this.info();
  }
  get items() { return [...this.beakers, ...this.jars, ...this.goo.filter(g => g.by.length)]; }
  spot(b) { return b.kind == 'beaker' ? this.room.padSpot(b.i) : this.room.jarSpot(b.i, this.jars.length); }
  save() { try { localStorage.weblab = JSON.stringify(this.beakers.map(b => ({ vol: b.v0.vol, sp: b.v0.sp, x: b.v0.x, ind: b.v0.ind, T: b.v0.T }))); } catch {} }
  load() { try { const d = JSON.parse(localStorage.weblab); d.forEach((o, i) => { if (!(o.vol > 0 && o.vol <= BK.max)) return; const v = fresh('beaker'); Object.assign(v, { vol: o.vol, sp: o.sp, ind: o.ind || {}, T: 21 }); Object.assign(v.x, o.x); react(v, .001, true); const w = fresh('beaker'); addTo(w, 'h2o', .0001); pour(w, v, .0001); this.beakers[i].v0 = v; }); } catch {} }
  // remember the mix so a bad pour can be taken back
  mark(b, from) { this.past.push({ t: this.t, v: this.beakers.map(x => structuredClone(x.v0)), pads: this.room.pads.map(p => ({ lumps: p.lumps, air: p.air, sum: p.sum, vol: p.vol, made: p.made })) }); if (this.past.length > 20) this.past.shift(); b.last = from; this.result = null; }
  undo() { if (!this.past.length) return false; this.room.halt(); const p = this.past.pop(); this.beakers.forEach((b, i) => { b.v0 = p.v[i]; Object.assign(this.room.pads[i], p.pads[i]); }); /* as stirred and as bubbly as it was */ this.result = null; this.info(); this.save(); return true; }
  empty(i) { this.room.halt(); if (this.beakers[i].v0.vol <= 0) return false; this.mark(this.beakers[i]); this.beakers[i].v0 = fresh('beaker'); this.info(); this.save(); return true; }
  example() { this.room.halt(); this.room.recipe = 0; this.mark(this.beakers[0]); for (const [i, L] of [[0, [['h2o', 100], ['algp', 3]]], [1, [['h2o', 100], ['lact', 5]]]]) { const v = fresh('beaker'); for (const [k, n] of L) addTo(v, k, n); this.beakers[i].v0 = v; Object.assign(this.room.pads[i], { lumps: 0, air: 0, sum: 0, vol: 0 }); } /* fresh powder, so it's lumpy */ this.info(); this.save(); }
  tidy(now) { this.room.cancel(); for (const b of this.items) { for (const h of [...b.by]) this.W.drop(h, true); this.rest(b); if (now) { const s = this.spot(b.kind == 'goo' ? b.src : b); b.p = s.p; b.q = s.q; } } }
  rest(b) { if (b.kind == 'goo') return; b.rest = true; b.away = 0; if (!b.st && !b.grow && b.s < 1) b.grow = 1; b.v = [0, 0, 0]; b.w = [0, 0, 0]; }
  // what is in a beaker, in plain words
  describe(v) {
    if (v.vol < .5) return ['Empty', '', '']; const L = [], f = x => x < 10 ? x.toFixed(1) : x.toFixed(0); for (const k in POLY) { const p = pct(v, k); if (p > .04) L.push(POLY[k] + ' ' + f(p) + '%'); } for (const [k, n] of [['Ca', 'Calcium'], ['bor', 'Borax'], ['ac', 'Vinegar acid']]) { const m = mM(v, k) * 1000 / (k == 'bor' ? 4 : 1); if (m > .4) L.push(n + ' ' + m.toFixed(0) + ' mM'); }
    const set = setIn(v), e = thick(v); return [v.vol.toFixed(0) + ' mL', L.length ? L.slice(0, 3).join(', ') : 'Plain water', set ? { gel: 'Set into a gel', slime: 'Turned to slime', rubber: 'Clumped into rubber' }[set.k] : 'Thick as ' + (e < .004 ? 'water' : e < .05 ? 'milk' : e < .3 ? 'cooking oil' : e < 2 ? 'syrup' : e < 12 ? 'honey' : 'toothpaste')];
  }
  info() { this.text = this.beakers.map(b => this.describe(b.v0)); this.lookNow = this.beakers.map(b => this.color(b.v0)); }
  color(v) { if (v.vol <= 0) return { col: [.6, .8, .9], a: .2, set: null }; const [c, a] = look(v), w = cl((pct(v, 'glue') + pct(v, 'lat')) / 4), y = cl(pct(v, 'alg') / 5 + pct(v, 'guar') / 4) * .6, set = setIn(v); let k = mix(c.map(x => x / 255), [.9, .84, .7], y); k = mix(k, [.98, .97, .94], w * .9); return { col: k, a: Math.max(a + .12, .3 + y * .5, w * .95, set ? .7 : 0), set: set && set.k }; }
  check() { return this.result = this.forecast(); }
  forecast() { const [a, b] = this.beakers.map(x => x.v0); if (a.vol < 5) return { grade: 'Empty', why: 'Beaker A needs a fluid first.', tip: '' }; const A = snap(a, 'A'), B = b.vol >= 1 ? snap(b, 'B') : null; A.set = !!setIn(a); if (B) B.set = !!setIn(b); let n = 7; const r = test(A, B, SET, undefined, undefined, () => (n = n * 16807 % 2147483647) / 2147483647); return { grade: r.grade, why: r.why, tip: r.tip.replace(/, or use a wider nozzle|, a bigger or multi-strand nozzle/, ''), st: r.st, str: r.str, grip: r.grip, hits: r.hits }; }
  // how far a pulled strand of this stretches before it lets go, and what it does then. Rough, but the order is right
  pull(v) { const s = setIn(v), e = thick(v); if (s) { if (s.k == 'slime') return { max: .42, r: .0055, sag: .5, how: 'slime' }; if (s.k == 'rubber') return { max: .34, r: .004, sag: .04, how: 'rubber' }; return { max: cl(.05 + s.s * .16, .05, .16), r: .006, sag: .06, how: 'gel' }; } return { max: cl(.012 + .062 * Math.max(0, Math.log10(e / .001)) ** 1.1, .012, .34), r: .0036, sag: .3, how: e < .01 ? 'thin' : 'thread' }; }
  // what a hand is touching
  pick(h, see) {
    for (const b of this.items) { if (b.kind == 'goo' || b.st || b.away || b.auto && !(this.room.mode && b == this.beakers[0])) continue; const l = qrot(qinv(b.q), sub(h.p, b.p)), rr = Math.hypot(l[0], l[2]), dy = Math.max(0, Math.abs(l[1]) - b.h / 2);
      if (b.kind == 'beaker' && !b.auto && !b.by.length && b.v0.vol > 3 && rr < b.r * .72 && l[1] > -b.h / 2 && l[1] < b.h / 2 + .03 && up(b)[1] > .9) { see(this.goo[b.i], -.02); continue; } const d = Math.hypot(Math.max(0, rr - b.r), dy); if (d < .06) see(b, d + (b.by.length ? .03 : 0)); }
  }
  aim(f) { for (const b of this.items) if (b.kind != 'goo' && !b.st && !b.away && !b.auto) f(b, b.p, b.kind == 'jar' ? .018 : .04); }
  drop(b, speed, hard) { if (b.kind == 'goo') { this.emit('let', b); return true; } if (b.kind == 'jar') { if (speed > hard) { b.away = .7; b.rest = false; this.emit('hurl', b); } else { this.rest(b); this.emit('shelve', b); } return true; } if (speed <= hard) { this.rest(b); this.emit('seat', b); this.room.dropped(b); return true; } return false; }
  // taking the beaker out of the scan brings the bench back
  grabbed(b) { if (this.room.mode && b == this.beakers[0]) { this.room.lab(false, true); b.rest = false; } }
  surface(b) { const l = b.v0.vol > 0 ? level(b.v0) : 0; return add(b.p, mul(up(b), -b.h / 2 + BK.floor + l)); }
  step(dt) {
    this.t += dt; const e = k => 1 - Math.exp(-dt * k), W = this.W; let flow = false;
    for (const b of this.items) { if (b.kind == 'goo') continue; if (b.rest && !b.by.length && !b.st && !b.auto) { const s = this.spot(b); b.p = mix(b.p, s.p, e(10)); b.q = qmix(b.q, s.q, e(10)); }
      if (b.away) { b.away -= dt; b.s = cl(b.away / .5, .01); if (b.away <= 0) { this.rest(b); const s = this.spot(b); b.p = s.p; b.q = s.q; b.s = .01; b.grow = 1; } }
      // liquid leans against the way the glass is being pushed
      const far = b.pv && len(sub(b.p, b.pv)) > .15, v = b.pv && !far ? mul(sub(b.p, b.pv), dt > 0 ? 1 / dt : 0) : [0, 0, 0]; if (far || !b.vs) b.vs = v; const ac = dt > 0 ? mul(sub(v, b.vs), 1) : [0, 0, 0]; b.vs = v; b.pv = b.p; b.sv = add(b.sv, add(mul(b.sl, -dt * 130), mul([ac[0], 0, ac[2]], -1.1))); b.sv = mul(b.sv, Math.exp(-dt * 5)); b.sl = add(b.sl, mul(b.sv, dt)); const m = len(b.sl); if (m > .5) b.sl = mul(b.sl, .5 / m);
      const u = qrot(qinv(b.q), norm(add([0, 1, 0], b.sl))); b.lean = [u[0] / Math.max(.22, u[1]), u[2] / Math.max(.22, u[1])];
      b.flow = 0; b.into = null; if (b.by.length && !b.st) { const y = up(b), tilt = Math.acos(cl(y[1], -1, 1)), full = b.kind == 'jar' ? 1 : b.v0.vol / BK.max, go = cl((tilt - (1.35 - full * .45)) / .7); if (go > 0 && full > .0005) { const side = norm([y[0], 0, y[2]]), lipDir = sub(side, mul(y, side[0] * y[0] + side[2] * y[2])); b.lip = add(add(b.p, mul(y, b.h / 2)), mul(norm(lipDir), b.r * .9)); const into = this.beakers.filter(x => x != b && !x.st && b.lip[1] > x.p[1] + .01 && up(x)[1] > .7).map(x => [Math.hypot(x.p[0] - b.lip[0], x.p[2] - b.lip[2]), x]).sort((m, n) => m[0] - n[0])[0]; b.into = into && into[0] < .1 ? into[1] : null; b.flow = go ** 1.4; b.end = b.into ? this.surface(b.into) : [b.lip[0], Math.max(0, b.lip[1] - .9), b.lip[2]]; flow = true; this.flowing(b, dt); } }
      if (!b.flow) b.pouring = null; }
    this.room.step(dt); for (const b of this.beakers) if (b.v0.vol > 0) react(b.v0, dt, true); this.tick = (this.tick || 0) - dt; if (this.tick <= 0) { this.tick = .2; this.info(); } if (this.wasFlow && !flow) { this.save(); this.info(); } this.wasFlow = flow;
    if (flow) { this.blip = (this.blip || 0) - dt; if (this.blip <= 0) { this.blip = .09; this.emit('pour', this.items.find(b => b.flow)); } }
    for (const g of this.goo) { if (!g.by.length) continue; const a = this.surface(g.src), L = len(sub(g.p, a)), k = this.pull(g.src.v0); g.L = L; g.k = k; g.top = Math.max(g.top || 0, L); if (L > k.max) { const h = g.by[0]; h.hold = null; g.by = []; g.v = [0, 0, 0]; this.drops.push({ t: 0, a, p: g.p, k, b: g.src, sn: k.how == 'gel' || k.how == 'rubber' }); this.emit('snap', { ...g, cm: k.max * 100, how: k.how }); continue; }
      // carry a strand across to the other beaker and it's tested, end to end
      const o = this.beakers[1 - g.src.i], d = sub(g.p, o.p); if (o.rest && !o.auto && !this.room.job && Math.hypot(d[0], d[2]) < BK.r + .016 && d[1] > -BK.h / 2 && d[1] < .16) { const h = g.by[0]; h.hold = null; g.by = []; g.v = [0, 0, 0]; this.W.tap({ id: 'check', wait: 0, press: 0 }); } }
    for (const d of this.drops) d.t += dt; this.drops = this.drops.filter(d => d.t < .5);
  }
  flowing(b, dt) {
    const n = b.into; if (b.pouring !== (n || 'floor')) { b.pouring = n || 'floor'; if (n) this.mark(n, b); else this.emit('spill', b); if (n) this.emit('start', b); } const q = b.flow * dt;
    if (b.kind == 'jar') { if (!n) return; const g = R[b.id][2] == 'g', k = addTo(n.v0, b.id, Math.min(q * b.rate, g ? 99 : BK.max - n.v0.vol)); if (k == 'dry') { if (!this.told.dry) { this.told.dry = 1; this.emit('dry', b); } } else if (!g && n.v0.vol >= BK.max - .01 && !n.told) { n.told = 1; this.emit('full', n); } else if (n.v0.vol < BK.max - 5) n.told = 0; return; }
    const rate = 45 * q / (1 + thick(b.v0) * .6) * (setIn(b.v0) ? .5 : 1); if (n) pour(b.v0, n.v0, rate); else { const v = b.v0, f = cl(1 - rate / v.vol); if (f < .01 || v.vol < .3) b.v0 = fresh('beaker'); else { v.vol *= f; for (const s of ['sp', 'x', 'ind', 'met']) for (const k in v[s]) v[s][k] *= f; } }
  }
}
