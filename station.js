// The web lab's machines: a dosing scale, magnetic stirrers, a centrifuge, a warmer, a probe arm and lab mode. HELIX runs them on the beakers.
// The chemistry comes from chem.js. Lumps, trapped air and machine timings are a simple simulation, and the panels say so.
import { cl, add, mul, mix, qid, qmul, qaxis, qrot, qmix } from './math.js?v=37';
import { R, fresh, addTo, thick } from './chem.js?v=37';
import { BK, JR } from './lab.js?v=37';

// where things sit, in meters from the middle of the dock
export const BENCH = { top: .04, w: .62, z0: -.13, z1: .105 }, PAD = { x: [-.2, -.045], z: -.035, r: .054, h: .012 }, SPIN = { x: .175, z: -.02, r: .092, h: .082 }, RAIL = { y: .27, r: .7, step: .083 };
const EYE_Z = .56, LAB_SPOT = [0, .3, -.06], LAB_SIZE = 1.35, OVER = .075, AIR = .14, WARM_TO = 45, RPM = { stir: 600, spin: 2000 };
export const TOOLS = [['dose', 'Dose'], ['stir', 'Stir'], ['spin', 'Spin'], ['warm', 'Warm'], ['probe', 'Probe'], ['check', 'Test'], ['labmode', 'Lab mode'], ['hub', 'Hub']];
export const RECIPES = [
  { name: 'Example 1', A: [['h2o', 100], ['algp', 3]], B: [['h2o', 100], ['lact', 5]] },
  { name: 'Example 2', A: [['h2o', 80], ['glue', 20], ['algp', 2]], B: [['h2o', 100], ['lact', 5]] },
  { name: 'Example 3', A: [['h2o', 80], ['glue', 20], ['algp', 3]], B: [['h2o', 100], ['lact', 5]] }];
const ACTS = new Set(['dose', 'stir', 'spin', 'warm', 'probe', 'labmode', 'auto', 'recipe']), LUMPY = ['alg', 'guar'];
const smooth = (a, b, x) => { const u = cl((x - a) / (b - a)); return u * u * (3 - 2 * u); }, arc = (a, m, b, u) => mix(mix(a, m, u), mix(m, b, u), u);
const lumpy = v => LUMPY.reduce((s, k) => s + (v.x[k] || 0), 0);
// how much of an ingredient is in there, in the unit its jar pours. The last thing listed in a jar is the one only that jar has
const holds = (v, id) => { const c = R[id][3], k = Object.keys(c).at(-1); return ((k in v.x ? v.x[k] : v.sp[k]) || 0) / c[k]; };
export const mass = v => v.vol + lumpy(v) + holds(v, 'lact');
const today = () => new Date().toDateString();

export class Station {
  constructor(lab) {
    this.L = lab; this.W = lab.W; this.t = 0; this.job = null; this.auto = false; this.mode = false; this.modeK = 0; this.modeT = 0; this.recipe = 2; this.forecast = null; this.resT = 0; this.rotor = 0; this.lid = 0; this.since = Date.now();
    this.pads = [0, 1].map(() => ({ lumps: 0, air: 0, probe: 0, warm: false, rpm: 0, turn: 0, sum: 0, vol: 0, made: 0 }));
    this.day = { day: today(), tests: 0, last: '', grade: '' }; this.load();
  }
  save() { try { localStorage.labroom = JSON.stringify({ recipe: this.recipe, day: this.day, pads: this.pads.map(p => ({ lumps: p.lumps, air: p.air, made: p.made })) }); } catch {} }
  load() {
    let d = null; try { d = JSON.parse(localStorage.labroom || 'null'); } catch {}
    if (d) { if (RECIPES[d.recipe]) this.recipe = d.recipe; if (d.day?.day == today()) this.day = d.day; d.pads?.forEach((p, i) => Object.assign(this.pads[i] || {}, { lumps: cl(+p.lumps || 0), air: cl(+p.air || 0, 0, AIR), made: +p.made || 0 })); }
    this.L.beakers.forEach((b, i) => { const p = this.pads[i]; p.sum = lumpy(b.v0); p.vol = b.v0.vol; if (p.vol < .5) p.lumps = p.air = p.made = 0; });
  }
  say(t) { this.L.emit('say', t); }
  cue(k) { this.L.emit('cue', k); }
  at(v) { const d = this.W.dock; return add(d.p, qrot(d.q, v)); }
  padSpot(i) { return { p: this.at([PAD.x[i], BENCH.top + PAD.h + BK.h / 2, PAD.z]), q: this.W.dock.q }; }
  jarSpot(i, n) { const a = (i - (n - 1) / 2) * RAIL.step; return { p: this.at([RAIL.r * Math.sin(a), RAIL.y, EYE_Z - RAIL.r * Math.cos(a)]), q: qmul(this.W.dock.q, qaxis([0, 1, 0], -a)) }; }
  // the recipe, and how far along each line is
  rows() {
    const S = RECIPES[this.recipe], out = [];
    for (const [i, bk] of [[0, 'A'], [1, 'B']]) {
      const v = this.L.beakers[i].v0, p = this.pads[i], others = S[bk].filter(([id]) => id != 'h2o' && R[id][2] == 'mL').reduce((s, [id]) => s + holds(v, id), 0);
      for (const [id, want] of S[bk]) { const got = id == 'h2o' ? Math.max(0, v.vol - others) : holds(v, id), jar = this.L.jars.find(j => j.id == id); out.push({ bk, i, id, jar, want, got, unit: R[id][2], name: jar.name, ok: got >= want * .97 }); }
      if (S[bk].some(([id]) => LUMPY.includes(Object.keys(R[id][3])[0]))) { const smoothed = lumpy(v) > 0 && p.lumps < .01; out.push({ bk, i, step: 'stir', name: 'Stir smooth', goal: 'no lumps', ok: smoothed }, { bk, i, step: 'spin', name: 'Spin out air', goal: 'no bubbles', ok: smoothed && p.air < .005 }); }
    } return out;
  }
  // is there anything in the beakers that this recipe doesn't call for?
  foreign() { return this.L.beakers.some((b, i) => { const ref = fresh('beaker'), v = b.v0; for (const [id, n] of RECIPES[this.recipe]['AB'[i]]) addTo(ref, id, n); return v.vol > ref.vol * 1.05 || ['x', 'sp'].some(s => Object.keys(v[s]).some(k => v[s][k] > (ref[s][k] || 0) * 1.1 + .05)); }); }
  free(b) { return b.rest && !b.by.length && !b.st && !b.away; }
  // the beaker a tool should work on: whichever needs it most, otherwise A, otherwise whatever has something in it
  target(k) { const P = this.pads, B = this.L.beakers; if (k && P[1][k] > P[0][k] + .01) return 1; return B[0].v0.vol > .5 ? 0 : B[1].v0.vol > .5 ? 1 : -1; }
  owns(id) { return ACTS.has(id); }
  act(id) {
    if (id == 'recipe') { this.recipe = (this.recipe + 1) % RECIPES.length; this.auto = false; this.save(); this.say(RECIPES[this.recipe].name + '. Press Dose to weigh out the next ingredient.'); return true; }
    if (id == 'labmode') return this.lab(!this.mode);
    if (this.mode) this.lab(false, true);
    const J = this.job; if (J) { if (J.k == id && id == 'stir') { J.end = true; this.auto = false; return true; } this.say(id == 'auto' ? 'I am already on it.' : 'One thing at a time. Let this finish.'); return false; }
    if (id == 'auto') { if (this.foreign()) { this.L.mark(this.L.beakers[0]); for (const b of this.L.beakers) b.v0 = fresh('beaker'); this.L.info(); this.say('Starting clean. Undo brings the old mix back.'); } else this.say('Mixing ' + RECIPES[this.recipe].name + '.'); this.auto = true; return true; }
    this.auto = false; return this.start(id);
  }
  start(id) {
    const B = this.L.beakers;
    if (id == 'dose') {
      const r = this.rows().find(x => x.id && !x.ok); if (!r) { this.say('Everything in the recipe is already in.'); return false; }
      if (!this.free(r.jar) || !this.free(B[r.i])) return this.blocked(this.free(r.jar) ? B[r.i] : r.jar);
      const n = r.want - r.got; this.L.mark(B[r.i], r.jar); this.job = { k: 'dose', t: 0, jar: r.jar, i: r.i, id: r.id, base: r.got, want: r.want, n, got: 0, unit: r.unit, from: this.L.spot(r.jar), pour: r.unit == 'g' ? 1.8 : 1.4 };
      r.jar.auto = true; this.cue('pull'); this.say((r.unit == 'g' ? +n.toFixed(1) + ' grams' : Math.round(n) + ' milliliters') + ' of ' + r.name.toLowerCase() + ' into ' + r.bk + '. Weighing as I pour.'); return true;
    }
    const i = this.target({ stir: 'lumps', spin: 'air' }[id]); if (i < 0) { this.say('Both beakers are empty. Press Dose first.'); return false; }
    const b = B[i], p = this.pads[i]; if (!this.free(b)) return this.blocked(b);
    if (id == 'warm') { p.warm = !p.warm; this.cue(p.warm ? 'fit' : 'close'); this.say(p.warm ? 'Warming ' + b.k + ' to ' + WARM_TO + ' degrees. Lumps melt faster warm.' : 'Heat off.'); return true; }
    if (id == 'stir') { this.job = { k: 'stir', t: 0, i, had: p.lumps > .01 }; this.cue('join'); this.say(p.lumps > .01 ? 'Powder clumps, so I am stirring it out.' : 'Stirring ' + b.k + '.'); return true; }
    if (id == 'spin') { b.auto = true; this.job = { k: 'spin', t: 0, i, air: p.air }; this.cue('pull'); this.say(p.air > .005 ? 'Into the centrifuge. There is air in it.' : 'Into the centrifuge. There is not much air to find.'); return true; }
    if (id == 'probe') { this.job = { k: 'probe', t: 0, i }; this.cue('menu'); return true; }
  }
  blocked(b) { this.say('Put ' + (b.kind == 'jar' ? 'the ' + b.name.toLowerCase() : b.name.toLowerCase()) + ' back first.'); this.auto = false; return false; }
  // lab mode: the room falls away, beaker A comes up to you, and a ring scans it
  lab(on, quiet) {
    if (on == this.mode) return false; const b = this.L.beakers[0];
    if (on) { if (this.job) { this.say('Let this finish first.'); return false; } if (b.v0.vol < .5) { this.say('Beaker A is empty. There is nothing to scan yet.'); return false; } if (!this.free(b)) return this.blocked(b); this.auto = false; this.mode = true; this.modeT = 0; this.forecast = null; b.auto = true; this.cue('pull'); this.say('Lab mode. Bringing up beaker A.'); }
    else { this.mode = false; this.release(b); if (!quiet) { this.cue('close'); this.say('Back to the bench.'); } } return true;
  }
  get scan() { return this.mode ? cl((this.modeT - 1.2) / 3.2) : 0; }
  // what still stands between this mix and the shooter
  problem(i = 0) { const p = this.pads[i]; return p.lumps > .01 ? 'It still has lumps. Stir it.' : p.air > .005 ? 'There is air in it. Spin it out.' : ''; }
  release(b) { b.auto = false; b.rest = true; if (!b.grow && b.s != 1) b.grow = 1; }
  cancel() { this.job = null; this.auto = false; this.mode = false; for (const b of [...this.L.beakers, ...this.L.jars]) if (b.auto) { b.auto = false; b.s = 1; } for (const p of this.pads) p.warm = false; }
  // powder that lands in a beaker clumps, however it got there
  watch() {
    this.L.beakers.forEach((b, i) => { const p = this.pads[i], v = b.v0, s = lumpy(v); if (v.vol < .5) { p.lumps = p.air = p.probe = p.made = 0; p.warm = false; } else { if (s > p.sum + 1e-6) { p.lumps = cl(p.lumps + (s - p.sum) / 3); p.made = Date.now(); } else if (s < p.sum - 1e-6) p.lumps *= s / p.sum; if (Math.abs(s - p.sum) > 1e-6 || Math.abs(v.vol - p.vol) > .01) p.probe = 0; } p.sum = s; p.vol = v.vol; });
    const r = this.L.result; if (r && r != this.seen) { this.resT = this.t; if (r.st) { if (this.day.day != today()) this.day = { day: today(), tests: 0 }; this.day.tests++; this.day.grade = r.grade; this.day.last = r.str ? Math.round(Math.min(r.str, r.grip)) + ' g' : '0 g'; this.save(); } } this.seen = r;
  }
  finish() { this.job = null; this.L.info(); this.L.save(); this.save(); }
  step(dt) {
    this.t += dt; this.watch(); const e = k => 1 - Math.exp(-dt * k), B = this.L.beakers; this.modeK += ((this.mode ? 1 : 0) - this.modeK) * e(5);
    const J = this.job; if (J) { J.t += dt; this[J.k](J, dt, B[J.i], this.pads[J.i]); }
    else if (this.auto) { this.wait = (this.wait || 0) + dt; if (this.wait > .5) { this.wait = 0; this.next(); } }
    for (const o of this.W.labButtons) if (J && J.k == o.id || this.mode && o.id == 'labmode' || o.id == 'warm' && this.pads.some(p => p.warm)) o.hot = 1; // the tool in use stays lit
    this.pads.forEach((p, i) => {
      const want = J && J.k == 'stir' && J.i == i && !J.end ? RPM.stir : 0, v = B[i].v0; p.rpm += (want - p.rpm) * e(want ? 3 : 2.2); if (p.rpm < 4 && !want) p.rpm = 0; p.turn += dt * p.rpm / 60 * 1.6; // drawn slower than it spins, so the eye can follow
      if (p.warm && v.vol > 0) v.T += (WARM_TO - v.T) * e(.35);
      if (p.rpm > 60 && v.vol > .5) { p.lumps = Math.max(0, p.lumps - dt * .28 * p.rpm / RPM.stir * (v.T > 30 ? 1.6 : 1)); p.air += ((thick(v) > .02 ? AIR : 0) - p.air) * e(.9); } });
    if (this.mode) { this.modeT += dt; const b = B[0], q = this.W.dock.q; b.p = mix(b.p, add(this.at(LAB_SPOT), [0, .004 * Math.sin(this.t * 1.4), 0]), e(5)); b.q = qmix(b.q, qmul(q, qaxis([0, 1, 0], this.t * .2)), e(5)); b.s += (LAB_SIZE - b.s) * e(5);
      if (this.scan >= 1 && !this.forecast) { const f = this.forecast = this.L.forecast(), bad = this.problem(); f.ready = f.grade == 'Success' && !bad; this.cue(f.ready ? 'good' : 'bad'); this.say(f.ready ? 'Holds about ' + Math.round(Math.min(f.str, f.grip)) + ' grams. Ready to load on the shooter.' : bad || f.why || 'Not ready yet.'); } }
  }
  // mixing a whole recipe, one step after another
  next() { const r = this.rows().find(x => !x.ok); if (r) { if (!this.start(r.step || 'dose')) this.auto = false; return; } if (!this.pads[0].probe) { this.start('probe'); return; } this.auto = false; this.W.tap({ id: 'check', wait: 0, press: 0 }); }
  dose(J, dt, b, p) {
    const j = J.jar, up = smooth(0, .9, J.t), t0 = .9, t1 = t0 + .45, t2 = t1 + J.pour, flip = smooth(t0, t1, J.t) * (1 - smooth(t2, t2 + .35, J.t)), back = smooth(t2 + .35, t2 + 1.25, J.t);
    const home = this.L.spot(j), over = add(this.padSpot(J.i).p, [0, BK.h / 2 + OVER + JR.h / 2, 0]), mid = add(mix(home.p, over, .5), [0, .07, 0]);
    j.p = back > 0 ? arc(over, mid, home.p, back) : arc(home.p, mid, over, up); j.q = qmul(qmix(home.q, this.W.dock.q, up * (1 - back)), qaxis([0, 0, 1], Math.PI * flip)); j.lean = [0, 0]; J.live = false;
    if (J.t > t1 && J.t < t2 + dt && !J.stop) {
      const to = J.n * cl((J.t - t1) / J.pour), r = to > J.got ? addTo(b.v0, J.id, to - J.got) : ''; if (r) { J.stop = r; this.auto = false; this.say({ dry: 'Powder needs water first.', full: 'That beaker is full.', locked: 'I am not adding anything to that. Empty it.' }[r]); } else J.got = Math.max(J.got, to);
      J.live = !r; if (J.live) { j.flow = .7; j.lip = add(j.p, mul(qrot(j.q, [0, 1, 0]), JR.h / 2)); j.end = this.L.surface(b); this.blip = (this.blip || 0) - dt; if (this.blip <= 0) { this.blip = .09; this.L.emit('pour', j); } }
    }
    if (!J.done && (J.t >= t2 || J.stop)) { J.done = true; this.L.info(); if (!J.stop) this.cue('lock'); } if (J.t > t2 + 1.25) { j.auto = false; this.finish(); }
  }
  stir(J, dt, b, p) { if (!J.end && J.t > 3.2 && p.lumps <= 0) { J.end = true; if (J.had) this.say(p.air > .02 ? 'Smooth. Stirring folded some air in, though.' : 'Smooth. No lumps left.'); } if (J.end && p.rpm < 20) this.finish(); }
  // lid up, beaker in, lid down, spin, lid up, beaker back
  spin(J, dt, b, p) {
    const T = J.t, go = smooth(.5, 1.6, T), ret = smooth(6.5, 7.6, T), run = Math.min(smooth(2.1, 3, T), 1 - smooth(5.2, 6, T)); this.lid = Math.max(smooth(0, .5, T) * (1 - smooth(1.7, 2.1, T)), smooth(6, 6.5, T) * (1 - smooth(7.6, 8, T)));
    J.rpm = RPM.spin * run; J.done = cl((T - 2.1) / 3.9); this.rotor += dt * 11 * run; p.air = Math.min(p.air, J.air * (1 - smooth(2.6, 5.4, T)));
    const pad = this.padSpot(J.i), q = qmul(this.W.dock.q, qaxis([0, 1, 0], this.rotor)), slot = add(this.at([SPIN.x, BENCH.top + .016 + BK.h * .42, SPIN.z]), qrot(q, [.03, 0, 0])), tilt = qmul(qmul(q, qaxis([0, 0, 1], .3)), qaxis([0, 1, 0], -this.rotor * 1.6)), hi = add(mix(pad.p, slot, .5), [0, .22, 0]);
    const u = go * (1 - ret); b.p = ret > 0 ? arc(slot, hi, pad.p, ret) : arc(pad.p, hi, slot, go); b.q = qmix(pad.q, tilt, smooth(.5, 1, u)); b.s = 1 - .14 * smooth(.5, 1, u);
    if (T > 2.1 && !J.told) { J.told = 1; this.cue('join'); this.say('Two thousand rpm. The bubbles get forced up and out.'); } if (T > 6 && !J.told2) { J.told2 = 1; p.air = 0; this.cue('ready'); this.say('Bubble-free. No air pockets to snap a strand.'); }
    if (T > 8) { b.s = 1; b.auto = false; this.lid = 0; this.finish(); }
  }
  probe(J, dt, b, p) { J.go = smooth(0, .9, J.t) * (1 - smooth(2.9, 3.8, J.t)); J.dip = smooth(.9, 1.3, J.t) * (1 - smooth(2.5, 2.9, J.t)); if (J.t > 2.1 && !J.read) { J.read = 1; p.probe = thick(b.v0); this.cue('lock'); const w = this.L.describe(b.v0)[2]; this.say(w + '. About ' + Math.round(p.probe * 1000).toLocaleString('en-US') + ' millipascal seconds.'); } if (J.t > 3.8) this.finish(); }
}
