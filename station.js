// The web lab's machines: a dosing scale, magnetic stirrers, a centrifuge, a warmer, a probe arm and lab mode. HELIX runs them on the beakers,
// or your hands do. There are no panels: the controls gather round whatever you reach for, and one amber control waits on the thing that needs doing next.
// The chemistry comes from chem.js. Lumps, trapped air and machine timings are a simple simulation, and the room says so.
import { cl, add, sub, mul, dot, len, mix, norm, qid, qmul, qaxis, qrot, qmix } from './math.js?v=76';
import { R, fresh, addTo, thick } from './chem.js?v=76';
import { BK, JR } from './lab.js?v=76'; import { CRAFT } from './craft.js?v=76';

// where things sit, in meters from the middle of the dock
export const BENCH = { top: .002 }, PAD = { x: [-.105, .105], z: -.01, r: .054, h: .024 }, SPIN = { x: .3, z: -.075, r: .086, h: .1, deck: .03, window: .95, yaw: -.4 }, RAIL = { y: .27, r: .7, step: .083 };
export const EYE_Z = .56, LIST = { x: [-.47, .49], y: .17, z: -.03 }, LAB_SPOT = [0, .15, .02], MOUTH = .145; // the two lists sit out to the sides, turned to you
const LAB_SIZE = 1.25, TURN = .07, NEAR = .115, SWIRL = .3, OVER = .075, AIR = .14, WARM_TO = 45, RPM = { stir: 600, spin: 2000 };
export const TOOLS = [['dose', 'Dose'], ['stir', 'Stir'], ['spin', 'Spin'], ['warm', 'Warm'], ['probe', 'Probe'], ['check', 'Test'], ['labmode', 'Lab mode'], ['hub', 'Hub']];
export const RECIPES = [
  { name: 'Example 1', A: [['h2o', 100], ['algp', 3]], B: [['h2o', 100], ['lact', 5]] },
  { name: 'Example 2', A: [['h2o', 80], ['glue', 20], ['algp', 2]], B: [['h2o', 100], ['lact', 5]] },
  { name: 'Example 3', A: [['h2o', 80], ['glue', 20], ['algp', 3]], B: [['h2o', 100], ['lact', 5]] },
  ...CRAFT.map((c, i) => ({ name: c.fluid, A: c.A, B: c.B, makes: i }))]; // fluids for the weapons you make. These get bottled, not tested as a strand
export const BOTTLE = { at: [0, .2, .05], fill: [.7, 3.1], cap: 3.5, go: 3.9, end: 4.9 }; // seconds
const ACTS = new Set(['dose', 'stir', 'spin', 'warm', 'probe', 'labmode', 'auto', 'recipe', 'bottle']), LUMPY = ['alg', 'guar'];
const smooth = (a, b, x) => { const u = cl((x - a) / (b - a)); return u * u * (3 - 2 * u); }, arc = (a, m, b, u) => mix(mix(a, m, u), mix(m, b, u), u);
const lumpy = v => LUMPY.reduce((s, k) => s + (v.x[k] || 0), 0);
// how much of an ingredient is in there, in the unit its jar pours. The last thing listed in a jar is the one only that jar has
const holds = (v, id) => { const c = R[id][3], k = Object.keys(c).at(-1); return ((k in v.x ? v.x[k] : v.sp[k]) || 0) / c[k]; };
export const mass = v => v.vol + lumpy(v) + holds(v, 'lact');
const today = () => new Date().toDateString();

// a control that floats in the room. at, hw and hh are where it is and how far it reaches either side
const ctrl = (id, label, o) => ({ id, label, lab: true, hot: 0, press: 0, wait: 0, k: .021, hw: .04, hh: .0165, a: 0, at: { p: [0, -9, 0], q: qid() }, ...o });
const TOOLSET = [['stir', 'Stir'], ['spin', 'Spin'], ['warm', 'Warm'], ['probe', 'Thickness'], ['empty', 'Empty'], ['labmode', 'Scan it']];
export class Station {
  constructor(lab) {
    this.L = lab; this.W = lab.W; this.t = 0; this.job = null; this.auto = false; this.mode = false; this.modeK = 0; this.modeT = 0; this.recipe = 2; this.forecast = null; this.resT = 0; this.rotor = 0; this.lid = 0; this.since = Date.now();
    this.pads = [0, 1].map(() => ({ lumps: 0, air: 0, probe: 0, warm: false, rpm: 0, turn: 0, sum: 0, vol: 0, made: 0 }));
    this.day = { day: today(), tests: 0, last: '', grade: '' }; this.sel = null; this.selA = 0; this.keep = 0; this.plan = { rows: [], odd: false }; this.planT = 0; this.hint = null; this.layers = 0; this.read = [9, 9];
    this.tools = [0, 1].map(i => TOOLSET.slice(0, i ? 5 : 6).map(([id, label]) => ctrl(id, label, { i, run: () => this.use(id, i) }))); this.jarBtn = ctrl('dose', 'Weigh it', { run: () => this.use('dose', null, this.sel) }); this.spinBtns = [0, 1].map(i => ctrl('spin', 'Spin ' + 'AB'[i], { i, run: () => this.use('spin', i) }));
    this.next1 = ctrl('next', '', { next: true, k: .024, hw: .048, hh: .019, run: () => { const n = this.hint; if (n) this.use(n.id, n.i); } }); this.recipeBtns = [ctrl('auto', 'Mix it for me', { hw: .05, wide: 1 }), ctrl('recipe', 'Next recipe', { hw: .05, wide: 1 })]; this.backBtn = ctrl('labmode', 'Back to the bench', { hw: .052, wide: 1 });
    this.load();
  }
  // ---------- the controls ----------
  // press a tool on one beaker or jar. It goes through the same door as the voice commands and the palm menu
  use(id, i, jar) { this.pick = { i, jar }; this.W.tap({ id: id == 'empty' ? i ? 'emptyb' : 'emptya' : id, wait: 0, press: 0 }); this.pick = null; }
  get btns() {
    if (this.L.W.mod != 'lab') return []; if (this.mode) return this.scan > .2 ? [this.backBtn] : []; if (this.job || this.auto) return [];
    const s = this.sel, L = this.selA > .5 && s ? s == 'spin' ? this.spinBtns.filter(b => this.L.beakers[b.i].v0.vol > .5) : s.kind == 'beaker' ? s.by.length ? [] : s.v0.vol > .5 ? this.tools[s.i] : [] : this.wanted(s) && this.hint?.jar != s ? [this.jarBtn] : [] : [];
    return [...L, ...(this.hint && !(s?.kind == 'beaker' && this.selA > .5) ? [this.next1] : []), ...(s ? [] : this.recipeBtns)];
  }
  wanted(jar) { return this.plan.rows.find(r => r.id && !r.ok && r.jar == jar); }
  // what this mix needs next, as one control on the thing that needs it
  think() {
    const L = this.L, B = L.beakers, full = B.map(b => b.v0.vol > .5), res = L.result, rows = this.rows(), odd = this.foreign(); this.plan = { rows, odd }; this.hint = null; if (this.job || this.auto || this.mode) return;
    const clump = [0, 1].find(i => full[i] && this.pads[i].lumps > .01), fizz = [0, 1].find(i => full[i] && this.pads[i].air > .005), r = rows.find(x => !x.ok);
    if (this.makes >= 0) { // a weapon's fluid: weigh, stir, bottle, and off to the suit
      const empty = !full[0] && !full[1]; if (this.gotIt && (empty || !odd && !r)) this.hint = { id: 'suit', label: 'Go to the suit' }; else if (odd) this.hint = { id: 'auto', label: 'Start clean' }; else if (!r) this.hint = { id: 'bottle', label: 'Bottle it' };
      if (this.hint) return; }
    if (res && res.st && (res.grade != 'Success' || clump == null && fizz == null)) this.hint = res.grade == 'Success' ? { id: 'shoot', label: 'Take it to the shooter' } : null;
    else if (r && !odd) this.hint = r.step ? { id: r.step, i: r.i, label: r.step == 'stir' ? 'Stir it' : 'Spin out the air' } : { id: 'dose', i: r.i, jar: r.jar, label: 'Weigh ' + (r.unit == 'g' ? +(r.want - r.got).toFixed(1) + ' g' : Math.ceil(r.want - r.got) + ' mL') };
    else if (clump != null) this.hint = { id: 'stir', i: clump, label: 'Stir it' }; else if (fizz != null) this.hint = { id: 'spin', i: fizz, label: 'Spin out the air' }; else if (B[0].v0.vol >= 5) this.hint = { id: 'check', label: 'Test the strand' };
  }
  // which thing you're reaching for: in your hand first, then what you touch or point at. It stays chosen while you go for its controls
  reach(dt) {
    const W = this.W, B = this.btns, hs = W.hands.filter(h => h.ok), c = this.at([SPIN.x, .06, SPIN.z]), held = hs.map(h => h.hold).find(o => o && (o.kind == 'beaker' || o.kind == 'jar')), over = hs.map(h => !h.hold && h.over && h.over.o).find(o => o && (o.kind == 'beaker' || o.kind == 'jar' || o.kind == 'goo')), busy = hs.some(h => h.over && B.includes(h.over.o)) || B.some(b => b.hot > .2 && !b.next && !b.wide);
    const near = hs.some(h => { if (h.hold || h.over && !h.over.far) return false; if (len(sub(h.p, c)) < NEAR) return true; const r = h.ray; if (!r || h.over) return false; const v = sub(c, r.o), l = len(v); return l > .25 && Math.acos(cl(dot(v, r.d) / l, -1, 1)) < .1; }), o = held || (over ? over.kind == 'goo' ? over.src : over : near ? 'spin' : null);
    if (this.job || this.auto || this.mode) this.sel = null; else if (held) { this.sel = held; this.keep = .3; } else if (busy) this.keep = 1; else if (o && o != this.sel) { this.dwell = this.nextSel == o ? (this.dwell || 0) + dt : 0; this.nextSel = o; if (this.dwell > .14) { this.sel = o; this.keep = 1; } } else if (o) this.keep = 1; else if ((this.keep -= dt) < 0) this.sel = null;
    this.selA += ((this.sel ? 1 : 0) - this.selA) * (1 - Math.exp(-dt * 10)); if (this.selA < .004) this.selA = 0;
  }
  // put every control beside what it works on, facing you
  lay() {
    const eye = this.W.eye || this.at([0, .5, EYE_Z]), face = p => { const v = sub(eye, p); return qmul(qaxis([0, 1, 0], Math.atan2(v[0], v[2])), qaxis([1, 0, 0], -Math.atan2(v[1], Math.hypot(v[0], v[2])) * .6)); }, put = (b, p) => { b.at = { p, q: face(p) }; }, side = qrot(this.W.dock.q, [1, 0, 0]);
    this.tools.forEach((T, i) => { const c = this.L.beakers[i].p; T.forEach((b, j) => put(b, add(add(c, mul(side, (j % 2 ? 1 : -1) * .089)), [0, .048 - (j >> 1) * .043, 0]))); });
    this.spinBtns.forEach((b, i) => put(b, this.at([SPIN.x + (i ? .046 : -.046), SPIN.h + .075, SPIN.z + .03])));
    const above = j => add(this.L.spot(j).p, add([0, .066, 0], qrot(this.W.dock.q, [0, 0, .02]))); if (this.sel?.kind == 'jar') { const r = this.wanted(this.sel); if (r) this.jarBtn.label = 'Weigh ' + (r.unit == 'g' ? +(r.want - r.got).toFixed(1) + ' g' : Math.ceil(r.want - r.got) + ' mL'); put(this.jarBtn, above(this.sel)); }
    const n = this.hint, b = this.next1; if (n) { b.label = n.label; b.wide = n.label.length > 13; b.hw = b.wide ? .064 : .046; put(b, n.jar ? above(n.jar) : n.i != null ? add(this.L.beakers[n.i].p, [0, .078, 0]) : this.at(n.id == 'shoot' || n.id == 'suit' ? [0, .02, .13] : [0, .19, 0])); }
    this.recipeBtns.forEach((b, i) => put(b, this.at([LIST.x[0] + .035, .045 - i * .042, LIST.z + .06 + i * .012]))); put(this.backBtn, this.at([0, -.015, .215]));
  }
  // ---------- your hands ----------
  // let go of a beaker over the centrifuge and it takes it from there
  above(b) { const c = this.at([SPIN.x, 0, SPIN.z]), d = sub(b.p, c); return Math.hypot(d[0], d[2]) < SPIN.r * 1.25 && d[1] < .32; }
  dropped(b) { if (b.v0.vol <= .5 || this.job || !this.above(b)) return; this.auto = false; const p = b.p, q = b.q; this.use('spin', b.i); if (this.job?.k == 'spin') { this.job.from = { p, q }; this.job.t = .5; } }
  // both hands on beaker A, pulled apart: bring it up and look inside
  parted() { const b = this.L.beakers[0]; if (b.by.length < 2) { this.pull = null; return; } const l = len(sub(b.by[0].p, b.by[1].p)); this.pull = this.pull || l; if (l > this.pull + TURN) { this.pull = null; for (const h of [...b.by]) this.W.drop(h, true); this.L.rest(b); this.use('labmode', 0); } }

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
    }
    if (this.job?.k == 'bottle' || this.gotIt && this.L.beakers.every(b => b.v0.vol < .5)) for (const r of out) r.ok = true; // it's in the bottle, so the empty beakers aren't asking for more
    return out;
  }
  // is there anything in the beakers that this recipe doesn't call for?
  foreign() { return this.L.beakers.some((b, i) => { const ref = fresh('beaker'), v = b.v0; for (const [id, n] of RECIPES[this.recipe]['AB'[i]]) addTo(ref, id, n); return v.vol > ref.vol * 1.05 || ['x', 'sp'].some(s => Object.keys(v[s]).some(k => v[s][k] > (ref[s][k] || 0) * 1.1 + .05)); }); }
  // the weapon this recipe is for, and whether its fluid is already waiting at the suit, or used
  get makes() { return RECIPES[this.recipe].makes ?? -1; }
  get gotIt() { const c = this.makes, S = this.W.suit.gear.st; return c >= 0 && (S.mix[c] || S.made[c]); }
  choose(i) { this.recipe = i; this.auto = false; this.save(); }
  get mixed() { return this.rows().every(r => r.ok) && !this.foreign(); }
  free(b) { return b.rest && !b.by.length && !b.st && !b.away; }
  // the beaker a tool should work on: whichever needs it most, otherwise A, otherwise whatever has something in it
  target(k) { const P = this.pads, B = this.L.beakers; if (k && P[1][k] > P[0][k] + .01) return 1; return B[0].v0.vol > .5 ? 0 : B[1].v0.vol > .5 ? 1 : -1; }
  owns(id) { return ACTS.has(id); }
  act(id) {
    if (id == 'recipe') { this.recipe = (this.recipe + 1) % RECIPES.length; this.auto = false; this.save(); const c = this.makes; this.say(RECIPES[this.recipe].name + (c >= 0 ? ', for the ' + CRAFT[c].name.toLowerCase() : '') + '. Take the jar that lights up, or let me weigh it.'); return true; }
    if (id == 'labmode') return this.lab(!this.mode);
    if (this.mode) this.lab(false, true);
    const J = this.job; if (J) { if (J.k == id && id == 'stir') { J.end = true; this.auto = false; return true; } this.say(id == 'auto' ? 'I am already on it.' : 'One thing at a time. Let this finish.'); return false; }
    if (id == 'auto') { if (this.gotIt && this.L.beakers.every(b => b.v0.vol < .5)) return this.start('bottle'); if (this.foreign()) { this.L.mark(this.L.beakers[0]); for (const b of this.L.beakers) b.v0 = fresh('beaker'); this.L.info(); this.say('Starting clean. Undo brings the old mix back.'); } else this.say('Mixing ' + RECIPES[this.recipe].name + '.'); this.auto = true; return true; }
    this.auto = false; if (id == 'stir' || id == 'spin') this.L.result = null; return this.start(id);
  }
  start(id) {
    const B = this.L.beakers;
    if (id == 'dose') {
      const jar = this.pick?.jar, r = this.rows().find(x => x.id && !x.ok && (!jar || x.jar == jar)); if (!r) { this.say('Everything in the recipe is already in.'); return false; }
      if (!this.free(r.jar) || !this.free(B[r.i])) return this.blocked(this.free(r.jar) ? B[r.i] : r.jar);
      const n = r.want - r.got; this.L.mark(B[r.i], r.jar); this.job = { k: 'dose', t: 0, jar: r.jar, i: r.i, id: r.id, base: r.got, want: r.want, n, got: 0, unit: r.unit, from: this.L.spot(r.jar), pour: r.unit == 'g' ? 1.8 : 1.4 };
      r.jar.auto = true; this.cue('pull'); this.say((r.unit == 'g' ? +n.toFixed(1) + ' grams' : Math.round(n) + ' milliliters') + ' of ' + r.name.toLowerCase() + ' into ' + r.bk + '. Weighing as I pour.'); return true;
    }
    if (id == 'bottle') {
      const c = this.makes; if (c < 0) { this.say('That one goes to the shooter, not in a bottle.'); return false; } if (this.gotIt) { this.say(this.W.suit.gear.st.made[c] ? 'The ' + CRAFT[c].name.toLowerCase() + ' is already built.' : 'One is enough. It is already waiting at the suit.'); return false; } if (!this.mixed) { this.say(this.foreign() ? 'There is something else in there. Start clean.' : 'It is not finished yet.'); return false; }
      for (const b of B) if (!this.free(b)) return this.blocked(b); this.L.mark(B[0]); this.job = { k: 'bottle', t: 0, c, fill: 0, p: this.at(BOTTLE.at), s: 0, had: B.map(b => b.v0.vol) }; this.W.suit.gear.st.mix[c] = true; this.W.suit.keep(); /* yours from here, even if you walk off while it fills */ this.cue('pull'); return true;
    }
    const i = this.pick?.i ?? this.target({ stir: 'lumps', spin: 'air' }[id]); if (i < 0) { this.say('Both beakers are empty. Weigh something in first.'); return false; }
    const b = B[i], p = this.pads[i]; if (!this.free(b)) return this.blocked(b);
    if (id == 'warm') { p.warm = !p.warm; this.cue(p.warm ? 'fit' : 'close'); this.say(p.warm ? 'Warming ' + b.k + ' to ' + WARM_TO + ' degrees. Lumps melt faster warm.' : 'Heat off.'); return true; }
    if (id == 'stir') { this.job = { k: 'stir', t: 0, i, had: p.lumps > .01 }; this.cue('join'); this.say(p.lumps > .01 ? 'Powder clumps, so I am stirring it out.' : 'Stirring ' + b.k + '.'); return true; }
    if (id == 'spin') { b.auto = true; this.job = { k: 'spin', t: 0, i, air: p.air, rpm: 0, done: 0 }; this.cue('pull'); this.say(p.air > .005 ? 'Into the centrifuge. There is air in it.' : 'Into the centrifuge. There is not much air to find.'); return true; }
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
  // the mix is about to change under a machine, so the machine stops first
  halt() { if (this.job || this.auto || this.mode) { const warm = this.pads.map(p => p.warm); this.cancel(); this.pads.forEach((p, i) => p.warm = warm[i]); } }
  cancel() { this.job = null; this.sel = this.hint = null; this.selA = 0; this.lid = 0; this.auto = false; this.mode = false; for (const b of [...this.L.beakers, ...this.L.jars]) if (b.auto) { b.auto = false; b.s = 1; } for (const p of this.pads) p.warm = false; }
  // powder that lands in a beaker clumps, however it got there
  watch() {
    this.L.beakers.forEach((b, i) => { const p = this.pads[i], v = b.v0, s = lumpy(v); if (v.vol < .5) { p.lumps = p.air = p.probe = p.made = 0; p.warm = false; } else { if (s > p.sum + 1e-6) { p.lumps = cl(p.lumps + (s - p.sum) / 3); p.made = Date.now(); } else if (s < p.sum - 1e-6) p.lumps *= s / p.sum; if (Math.abs(s - p.sum) > 1e-6 || Math.abs(v.vol - p.vol) > .01) p.probe = 0; } p.sum = s; p.vol = v.vol; });
    const r = this.L.result; if (r && r != this.seen) { this.resT = this.t; if (r.st) { if (this.day.day != today()) this.day = { day: today(), tests: 0 }; this.day.tests++; this.day.grade = r.grade; this.day.last = r.str ? Math.round(Math.min(r.str, r.grip)) + ' g' : '0 g'; this.save(); } } this.seen = r;
  }
  finish() { this.job = null; this.L.info(); this.L.save(); this.save(); }
  step(dt) {
    this.t += dt; this.watch(); if ((this.planT -= dt) <= 0 || this.wasJob != this.job || this.wasRes != this.L.result || this.wasMode != this.mode) { this.planT = .2; this.wasJob = this.job; this.wasRes = this.L.result; this.wasMode = this.mode; this.think(); } this.reach(dt); this.parted(); this.lay();
    for (const b of [...this.tools.flat(), this.jarBtn, ...this.spinBtns, this.next1, ...this.recipeBtns, this.backBtn]) { b.wait -= dt; b.hot = Math.max(0, b.hot - dt * 6); b.press = Math.max(0, b.press - dt * 4); if (this.W.hands.some(h => h.ok && h.over && h.over.o == b)) b.hot = 1; }
    const shown = this.btns; for (const b of [...this.tools.flat(), this.jarBtn, ...this.spinBtns, this.next1, ...this.recipeBtns, this.backBtn]) b.a = cl(b.a + (shown.includes(b) ? dt * 6 : -dt * 9));
    if (this.job?.k != 'spin') this.lid += ((this.L.beakers.some(b => b.by.length && b.v0.vol > .5 && this.above(b)) ? 1 : 0) - this.lid) * (1 - Math.exp(-dt * 8)); this.pads.forEach((p, i) => { this.read[i] += dt; const b = this.L.beakers[i], v = Math.hypot(...b.sv); if (b.by.length && !b.flow && v > SWIRL && p.lumps > 0) { p.lumps = Math.max(0, p.lumps - dt * .09 * Math.min(2.5, v / SWIRL)); this.L.emit('swirl', b); } }); const e = k => 1 - Math.exp(-dt * k), B = this.L.beakers; this.modeK += ((this.mode ? 1 : 0) - this.modeK) * e(5);
    const J = this.job; if (J) { J.t += dt; this[J.k](J, dt, B[J.i], this.pads[J.i]); }
    else if (this.auto) { this.wait = (this.wait || 0) + dt; if (this.wait > .5) { this.wait = 0; this.next(); } }
    for (const o of this.W.labButtons) if (J && J.k == o.id || this.mode && o.id == 'labmode' || o.id == 'warm' && this.pads.some(p => p.warm)) o.hot = 1; // the tool in use stays lit
    this.pads.forEach((p, i) => {
      const want = J && J.k == 'stir' && J.i == i && !J.end ? RPM.stir : 0, v = B[i].v0; p.rpm += (want - p.rpm) * e(want ? 3 : 2.2); if (p.rpm < 4 && !want) p.rpm = 0; p.turn += dt * p.rpm / 60 * 1.6; // drawn slower than it spins, so the eye can follow
      if (p.warm && v.vol > 0) v.T += (WARM_TO - v.T) * e(.35);
      if (p.rpm > 60 && v.vol > .5) { p.lumps = Math.max(0, p.lumps - dt * .28 * p.rpm / RPM.stir * (v.T > 30 ? 1.6 : 1)); p.air += ((thick(v) > .02 ? AIR : 0) - p.air) * e(.9); } });
    if (this.mode) { this.modeT += dt; const b = B[0], q = this.W.dock.q; b.p = mix(b.p, add(this.at(LAB_SPOT), [0, .004 * Math.sin(this.t * 1.4), 0]), e(5)); b.q = qmix(b.q, qmul(q, qaxis([0, 1, 0], this.t * .2)), e(5)); b.s += (LAB_SIZE - b.s) * e(5); this.layers += ((this.scan >= 1 ? 1 : 0) - this.layers) * e(2.6);
      if (this.scan >= 1 && !this.forecast) { const f = this.forecast = this.L.forecast(), bad = this.problem(); f.ready = f.grade == 'Success' && !bad; this.cue(f.ready ? 'good' : 'bad'); this.say(f.ready ? 'Holds about ' + Math.round(Math.min(f.str, f.grip)) + ' grams. Ready to load on the shooter.' : bad || f.why || 'Not ready yet.'); } }
  }
  // mixing a whole recipe, one step after another
  next() { const r = this.rows().find(x => !x.ok); if (r) { if (!this.start(r.step || 'dose')) this.auto = false; return; } if (this.makes >= 0) { this.auto = false; if (!this.gotIt) this.start('bottle'); return; } if (!this.pads[0].probe) { this.start('probe'); return; } this.auto = false; this.W.tap({ id: 'check', wait: 0, press: 0 }); }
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
    const pad = this.padSpot(J.i), q = qmul(this.W.dock.q, qaxis([0, 1, 0], this.rotor)), slot = add(this.at([SPIN.x, BENCH.top + SPIN.deck + .012 + BK.h * .4, SPIN.z]), qrot(q, [.03, 0, 0])), a = J.from || pad, tilt = qmul(qmul(q, qaxis([0, 0, 1], .22)), qaxis([0, 1, 0], -this.rotor * 1.6)), hi = add(mix(ret > 0 ? pad.p : a.p, slot, .5), [0, J.from && !ret ? .1 : .22, 0]);
    const u = go * (1 - ret); b.p = ret > 0 ? arc(slot, hi, pad.p, ret) : arc(a.p, hi, slot, go); b.q = qmix(ret > 0 ? pad.q : a.q, tilt, smooth(.5, 1, u)); b.s = 1 - .2 * smooth(.5, 1, u);
    if (T > 2.1 && !J.told) { J.told = 1; this.cue('join'); this.say('Two thousand rpm. The bubbles get forced up and out.'); } if (T > 6 && !J.told2) { J.told2 = 1; p.air = 0; this.cue('ready'); this.say('Bubble-free. No air pockets to snap a strand.'); }
    if (T > 8) { b.s = 1; b.auto = false; this.lid = 0; this.finish(); }
  }
  // both beakers run up into one bottle, which caps itself and goes over to the suit maker
  bottle(J, dt) {
    const B = this.L.beakers, T = J.t, O = BOTTLE; J.s = smooth(0, .6, T); J.fill = smooth(O.fill[0], O.fill[1], T); J.cap = smooth(O.fill[1], O.cap, T); const u = smooth(O.go, O.end, T); J.u = u; J.p = add(this.at(add(O.at, mul([-.75, .22, -.5], u * u))), [0, .05 * J.s - .05 + .004 * Math.sin(T * 2), 0]);
    B.forEach((b, i) => { const v = b.v0, want = J.had[i] * (1 - J.fill); if (v.vol <= 0) return; if (want < .6) { b.v0 = fresh('beaker'); return; } const f = want / v.vol; if (f >= 1) return; v.vol = want; for (const s of ['sp', 'x', 'ind', 'met']) for (const k in v[s]) v[s][k] *= f; });
    if (J.fill > 0 && J.fill < 1 && (J.blip = (J.blip || 0) - dt) <= 0) { J.blip = .12; this.L.emit('pour', { p: J.p }); }
    if (T >= O.cap && !J.did) { J.did = 1; const C = CRAFT[J.c]; this.cue('lock'); this.say('Bottled. One ' + C.fluid.toLowerCase() + ', for the ' + C.name.toLowerCase() + '. ' + (this.toldPlay ? 'Off to the suit.' : 'What it does in there is make-believe.')); this.toldPlay = 1; }
    if (T >= O.go && !J.gone) { J.gone = 1; this.cue('flick'); } if (T >= O.end) this.finish(); }
  probe(J, dt, b, p) { J.go = smooth(0, .9, J.t) * (1 - smooth(2.9, 3.8, J.t)); J.dip = smooth(.9, 1.3, J.t) * (1 - smooth(2.5, 2.9, J.t)); if (J.t > 2.1 && !J.read) { J.read = 1; this.read[J.i] = 0; p.probe = thick(b.v0); this.cue('lock'); const w = this.L.describe(b.v0)[2]; this.say(w + '. About ' + Math.round(p.probe * 1000).toLocaleString('en-US') + ' millipascal seconds.'); } if (J.t > 3.8) this.finish(); }
}
