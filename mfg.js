// The Manufacturing bench's tools: labels when a piece is pulled apart, the chin cup fit check and pull test, the version slider,
// opening a piece with two hands, and the panel that sends it on. No drawing in here (see mfgdraw.js).
// Materials, times, measurements, loads and version dates are placeholders, and the panels say so.
import { cl, add, sub, mul, dot, len, norm, mix, qmul, qnorm, qaxis, qrot, qinv, qmix, qfrom } from './math.js?v=38';
// what each label covers: name, the parts it stands for, material, print time
export const LABELS = {
  mask: [['Fabric mask', ['Fabric mask'], 'TPU 95A', '2 h 40 m'], ['Eye frames', ['Eye frames'], 'PETG', '38 m'], ['Lenses ×2', ['Left lens', 'Right lens'], 'Clear resin'], ['Eyelids ×2', ['Left eyelids', 'Right eyelids'], 'PETG', '22 m'], ['Chin cup', ['Chin cup'], 'PETG-CF', '1 h 25 m'], ['Head straps', ['Head straps'], 'TPU 95A', '55 m']],
  gauntlet: [['Forearm plates', ['Forearm plates'], 'PETG-CF'], ['Under plates', ['Under plates'], 'PETG-CF'], ['Side guards', ['Side guards'], 'PETG'], ['Wrist cuff', ['Wrist cuff'], 'TPU 95A'], ['Knuckle guard', ['Knuckle guard'], 'PETG-CF'], ['Display', ['Display'], 'Clear resin'], ['Shooter mount', ['Shooter mount'], 'PETG-CF']],
  chest: [['Chest plates ×2', ['Left chest', 'Right chest'], 'PETG-CF'], ['Center spine', ['Center spine'], 'Clear resin'], ['Ab plates', ['Ab plates'], 'PETG'], ['Side panels ×2', ['Left side', 'Right side'], 'TPU 95A'], ['Collar', ['Collar'], 'TPU 95A']],
};
// how each piece came together, oldest first: version, date, what changed, the parts that arrived
export const VERSIONS = {
  mask: [['V1', 'Oct 28', 'Fabric shell only', ['Fabric mask']], ['V2', 'Nov 9', 'Head straps added', ['Head straps']], ['V3', 'Nov 21', 'Eye frames added', ['Eye frames', 'Left lens', 'Right lens']], ['V4', 'Dec 3', 'Chin cup, 2 mm clearance', ['Chin cup']], ['V5', 'Dec 19', 'Eyelids added', ['Left eyelids', 'Right eyelids']]],
  gauntlet: [['V1', '', 'Forearm plates only', ['Forearm plates']], ['V2', '', 'Closed underneath', ['Under plates', 'Side guards']], ['V3', '', 'Cuff and knuckle guard', ['Wrist cuff', 'Knuckle guard']], ['V4', '', 'Display added', ['Display']], ['V5', '', 'Shooter mount added', ['Shooter mount']]],
  chest: [['V1', '', 'Chest plates only', ['Left chest', 'Right chest']], ['V2', '', 'Center spine added', ['Center spine']], ['V3', '', 'Ab plates added', ['Ab plates']], ['V4', '', 'Side panels added', ['Left side', 'Right side']], ['V5', '', 'Collar added', ['Collar']]],
};
// the side panels: how big they are, where their rows sit, and how far a row reaches from its middle
export const PANEL = { w: 760, h: 720, H: .21, row: i => 178 + i * 146, rowH: 126 };
export const RAIL = { w: .34, y: .062, z: .165 };
export const SCAN_AT = [.8, 2.9], LOAD_AT = [.6, 2.6]; // seconds: when the scan and the load start and finish
const NAMES = { mask: 'Mask', gauntlet: 'Gauntlet', chest: 'Chest plate' };
const smooth = x => { x = cl(x); return x * x * (3 - 2 * x); };
export class Mfg {
  constructor(world, emit) {
    this.W = world; this.emit = emit; this.mode = null; this.show = null; this.t = 0; this.a = 0; this.f = 0; this.u = 4; this.la = 0; this.tags = []; this.duo = null; this.lock = 9; this.fly = null; this.pick1 = null; this.sent = 0;
    const b = (id, i, side) => ({ id, i, side, mfg: true, label: id, hot: 0, press: 0, wait: 0, hw: .094, hh: .018 });
    this.rows = ['mask', 'gauntlet', 'chest'].map((id, i) => b('bench:' + id, i, -1)); this.sends = ['tofab', 'tosuit', 'swhat'].map((id, i) => b(id, i, 1));
    this.knob = { name: 'Version', label: 'Version', rail: true, p: [0, 0, 0], q: [0, 0, 0, 1], s: 1, v: [0, 0, 0], w: [0, 0, 0], by: [], hot: 0, rest: true, min: 1, max: 1 };
  }
  get on() { return this.W.mod == 'mask'; }
  get focus() { return this.mode == 'fit' || this.mode == 'stress'; }
  lit(id) { return this.on && (id == 'pull' ? !this.mode && this.W.exT > 0 : id == { fit: 'fit', stress: 'stress', ver: 'vers', send: 'send' }[this.mode]); }
  get btns() { return !this.on ? [] : this.mode == 'send' && !this.sent ? [...this.rows, ...this.sends] : this.rows; }
  get extra() { return this.on && this.mode == 'ver' ? [this.knob] : []; }
  get versions() { return VERSIONS[this.W.project]; }
  // ---------- where things sit, from the dock ----------
  at(v) { const d = this.W.dock; return add(d.p, qrot(d.q, v)); }
  panel(side) { return { p: this.at([side * .41, .3, -.03]), q: qmul(this.W.dock.q, qaxis([0, 1, 0], -side * .42)) }; }
  spot(b) { const P = this.panel(b.side); return { p: add(P.p, qrot(P.q, [0, (.5 - PANEL.row(b.i) / PANEL.h) * PANEL.H, .002])), q: P.q }; }
  notch(u) { return this.at([(u / 4 - .5) * RAIL.w, RAIL.y, RAIL.z]); }
  // ---------- what the bench does to each part: pushes it aside, hides it, or brings it forward ----------
  verOf(p) { return this.versions.findIndex(v => v[3].includes(p.d.name)); }
  arrived(p) { const k = this.verOf(p); return k <= 0 ? 1 : smooth(this.u - (k - 1)); }
  vis(p) { return !this.on ? 1 : Math.min(this.arrived(p), p == this.W.chin || p.loose && p.by.length ? 1 : 1 - this.f); }
  home(p, r) {
    if (!this.on) return r; const m = this.W.mask, a = this.arrived(p), z = p == this.W.chin ? this.f : 0; if (a > .999 && z < .001) return r;
    let o = mul(p.d.off, this.W.ex + 1.6 * (1 - a)), k = 1; if (z) { k = 1 + .35 * z; o = mix(o, sub([0, -.01, .02], mul(p.d.c, 1.35)), z); }
    return { p: add(m.p, qrot(m.q, mul(o, m.s))), q: m.q, s: r.s * k };
  }
  // the piece sways when idle, and holds a three-quarter view when there's something to read off it
  yaw(y) { return y + (.42 - y) * (this.hold || 0); }
  // one part of a piece, as something the Fabricator can print on its own: "mask/Chin cup"
  part(id) { const [piece, name] = id.split('/'); return this.W.piece(piece).filter(p => p.name == name); }
  // what the send panel would send right now: the whole piece, or one part of it
  get load() { const id = this.W.project; return this.pick1 ? { name: this.pick1, piece: id + '/' + this.pick1 } : { name: NAMES[id], piece: id }; }
  // ---------- tools ----------
  close() { this.mode = null; this.pick1 = null; this.sent = 0; }
  tidy() { const W = this.W; for (const h of W.hands) if (h.hold && (h.hold == W.mask || h.hold.d)) W.drop(h, true); if (W.mask.st) W.unstash(W.mask); W.mask.docked = true; for (const p of W.parts) if (p.loose || p.st) { if (p.st) W.unstash(p); W.goHome(p); } }
  begin(mode) { this.mode = this.show = mode; this.t = 0; this.done = false; this.sent = 0; }
  // returns true when the tap was only for the bench; anything else carries on in world.js
  act(id) {
    const W = this.W, was = this.mode;
    if (id.startsWith('bench:')) { const p = id.slice(6); if (p == W.project) this.emit('same', p); else { W.setProject(p); W.emit('project', p); } return true; }
    if (id == 'pull' || id == 'reset' || id == 'size') { this.close(); return false; }
    if (id == 'fit' || id == 'stress') { if (was == id) { this.close(); this.emit('off'); return true; } if (W.project != 'mask') { this.emit('nochin', id); return true; } this.tidy(); this.pick1 = null; this.begin(id); this.emit(id); return true; }
    if (id == 'vers') { if (was == 'ver') { this.close(); this.emit('off'); return true; } this.tidy(); this.pick1 = null; W.exT = 0; this.begin('ver'); this.u = 4; this.emit('ver'); return true; }
    if (id == 'send') { if (was == 'send') { this.close(); this.emit('off'); return true; } const loose = W.parts.find(p => p.loose && !p.st); this.pick1 = this.focus ? 'Chin cup' : loose ? loose.name : null; this.begin('send'); this.emit('send'); return true; }
    if (id == 'swhat') { const L = [null, ...W.parts.map(p => p.name)]; this.pick1 = L[(L.indexOf(this.pick1) + 1) % L.length]; this.emit('what'); return true; }
    if (id == 'tofab' || id == 'tosuit') { if (was != 'send' || id == 'tosuit') this.pick1 = null; /* the suit maker only fits whole pieces */ this.fly = { t: 0, name: this.load.name, to: id == 'tofab' ? 'fab' : 'suit', from: was == 'send' ? this.spot(this.sends[id == 'tofab' ? 0 : 1]).p : W.mask.p }; if (was == 'send') this.sent = 1e-3; return false; }
    return false;
  }
  // ---------- two hands on the piece: side to side opens it, top and bottom still resizes it ----------
  pull2(b, e) {
    const [a, c] = b.by, W = this.W, v = sub(c.p, a.p), l = len(v); let d = this.duo;
    if (!d || d.a != a || d.c != c) { d = this.duo = { a, c, d: l, ex: W.ex, top: W.ex, open: this.on && Math.abs(v[1]) < l * .72 }; if (d.open) { this.close(); this.emit('duo'); } }
    if (!d.open) return false;
    let x = d.ex + (l - d.d) / .26; if (x < 0 || x > 1) { x = cl(x); d.d = l; d.ex = x; } if (x < .03) x = 0; W.ex = W.exT = x; d.top = Math.max(d.top, x); if (!x && d.top > .25) { d.top = 0; this.lock = 0; this.emit('locked'); }
    const m0 = mul(add(a.lp, c.lp), .5), m1 = mul(add(a.p, c.p), .5); b.p = mix(add(b.p, sub(m1, m0)), m1, e(4));
    // the mask turns side-on, so it opens along the line between your hands
    if (W.project == 'mask') { const [L, R] = W.hands; b.q = qmix(b.q, qfrom([0, 0, 1], sub(R.p, L.p)), e(6)); } else b.q = qnorm(qmul(qfrom(sub(c.lp, a.lp), v), b.q));
    return true;
  }
  pick(h, see) { for (const o of this.extra) { const l = len(sub(h.p, o.p)); if (l < .06) see(o, l - .03); } }
  aim(f) { for (const o of this.extra) f(o, o.p, .02); }
  // ---------- each frame ----------
  step(dt, head) {
    const W = this.W, e = k => 1 - Math.exp(-dt * k), to = (x, g, k) => { x += (g - x) * e(k); return Math.abs(g - x) < .004 ? g : x; }; this.lock += dt; if (this.fly && (this.fly.t += dt) > 1.3) this.fly = null;
    if (!this.on) { if (this.mode) this.close(); this.f = this.a = this.la = 0; this.u = 4; this.tags = []; this.duo = null; return; }
    this.t += dt; this.a = to(this.a, this.mode ? 1 : 0, 9); this.f = to(this.f, this.focus ? 1 : 0, 6);
    if (W.mask.by.length < 2 && this.duo) { if (this.duo.open && W.exT < .12) W.exT = 0; this.duo = null; }
    const apart = W.ex > .5 && !this.mode; this.hold = to(this.hold || 0, W.ex > .5 || this.focus || this.mode == 'ver' ? 1 : 0, 3); this.la = to(this.la, apart ? 1 : 0, 7);
    if (this.mode == 'fit' && !this.done && this.t > SCAN_AT[1] + .2) { this.done = true; this.emit('fits'); } if (this.mode == 'stress' && !this.done && this.t > LOAD_AT[1] + .2) { this.done = true; this.emit('holds'); }
    if (this.sent && (this.sent += dt) > 1.9) this.close();
    // the version slider: the knob follows your hand along the rail and settles on the nearest version
    const k = this.knob, h = k.by[0], x = h && qrot(qinv(W.dock.q), h.p)[0]; if (this.mode != 'ver') { if (h) W.drop(h, true); this.drag = null; this.u = to(this.u, 4, 7); }
    else if (h) { this.drag = this.drag || { x, u: this.u }; this.u = cl(this.drag.u + (x - this.drag.x) / RAIL.w * 4, 0, 4); } else { this.drag = null; this.u = to(this.u, Math.round(this.u), 12); }
    const n = Math.round(this.u); if (this.mode == 'ver' && n != this.n) { if (this.n != null) this.emit('version', this.versions[n]); this.n = n; } if (this.mode != 'ver') this.n = null;
    k.p = this.notch(this.u); k.rest = true; k.v = [0, 0, 0]; k.w = [0, 0, 0];
    for (const b of [...this.rows, ...this.sends]) { b.wait -= dt; b.hot = Math.max(0, b.hot - dt * 6); b.press = Math.max(0, b.press - dt * 4); if (W.hands.some(o => o.ok && o.over && o.over.o == b)) b.hot = 1; }
    if (this.la > .01 && head) this.label(head, e(10)); else this.tags = [];
  }
  // labels stand either side of the piece as you look at it, or above and below when it's opened side-on
  label(head, k) {
    const W = this.W, m = W.mask, v = sub(m.p, head), L0 = len(v), seen = q => { const d = sub(q, head); return add(head, mul(d, L0 / Math.max(.1, dot(d, v) / L0))); }, r = norm([-v[2], 0, v[0]]), side = Math.abs(dot(qrot(m.q, [0, 0, 1]), r)) > .75 && W.project == 'mask', c = [];
    for (const [name, names, mat, time] of LABELS[W.project]) { const P = W.parts.filter(p => names.includes(p.d.name) && !p.st); if (!P.length) continue; const o = P.map(p => { const w = W.pose(p), q = add(w.p, qrot(w.q, mul(p.d.c, w.s))); return { q, x: dot(sub(seen(q), m.p), r) }; }).sort((a, b) => b.x - a.x)[0]; c.push({ name, mat, time, from: o.q, x: o.x, y: seen(o.q)[1] }); }
    c.sort((a, b) => a.x - b.x);
    if (side) { let j = 0; for (const o of c) { const low = o.name == 'Fabric mask' || o.name == 'Chin cup', y = low ? (o.name == 'Chin cup' ? -.075 : -.17) : o.name == 'Head straps' ? .05 : j++ % 2 ? .125 : .07; o.to = add(o.from, [0, y, 0]); o.side = 0; o.up = y > 0 ? 1 : -1; } }
    else { const cut = Math.floor(c.length / 2); [c.slice(0, cut), c.slice(cut)].forEach((L, i) => { const far = cl(Math.max(...L.map(o => Math.abs(o.x))) + .045, .19, .3); L.sort((a, b) => b.y - a.y); L.forEach((o, j) => { o.side = i ? 1 : -1; o.to = add(add(m.p, mul(r, o.side * far)), [0, .03 + ((L.length - 1) / 2 - j) * .058, 0]); }); }); }
    for (const o of c) { const was = this.tags.find(t => t.name == o.name); if (was) o.to = mix(was.to, o.to, k); } this.tags = c;
  }
}
// ---------- what HELIX says and plays when the bench does something. A comes from app.js ----------
let told = false;
export function mfgSays(e, b, { say, tip, play }) {
  if (e == 'fit') { play('pull'); say('Checking the chin cup.'); } else if (e == 'fits') { play('good'); say('It fits. Two millimeters to spare at the jaw.' + (told ? '' : ' Those are sample numbers for now.')); told = true; }
  else if (e == 'stress') { play('pull'); say('Forty newtons on each strap.'); } else if (e == 'holds') { play('good'); say('It holds. The load gathers at the strap clips.'); }
  else if (e == 'nochin') { play('bad'); say((b == 'fit' ? 'The fit check' : 'The pull test') + ' only knows the chin cup so far. Put the mask on the bench first.'); }
  else if (e == 'ver') { play('pull'); say('Pinch the slider and drag back through the versions.'); } else if (e == 'version') { play('touch'); if (b[0] == 'V1') tip('v1', 'This is where it started.'); }
  else if (e == 'send') { play('menu'); say('Where to?'); } else if (e == 'what' || e == 'same') play('touch'); else if (e == 'off') play('close');
  else if (e == 'duo') { play('join'); tip('duo', 'Pull to open it. Push together to close it.'); } else if (e == 'locked') { play('lock'); tip('locked', 'Locked back together.'); }
}
