// Spots gestures from how your hands move. It only reports what it sees; world.js and app.js decide what to do.
import { cl, add, sub, mul, dot, len, norm, cross, mix } from './math.js?v=3';
const FING = ['index', 'middle', 'ring', 'pinky'];
// palm center, the way it faces, and whether the hand is open, from the headset's finger joints. side: 0 left, 1 right
export function palmOf(J, wrist, side) {
  const k = FING.map(f => J[f + '-finger-phalanx-proximal'].p), m = cross(sub(k[0], wrist), sub(k[3], wrist)), n = norm(mul(m, side ? 1 : -1));
  const out = FING.filter((f, i) => len(sub(J[f + '-finger-tip'].p, wrist)) > 1.5 * len(sub(k[i], wrist))).length;
  return { palm: add(mul(wrist, .35), mul(add(k[1], k[2]), .325)), n, open: out >= 3, fist: out == 0, along: norm(sub(k[1], wrist)) };
}
export class Gestures {
  constructor(emit) { this.emit = emit; this.t = 0; this.h = [0, 1].map(() => ({ v: [0, 0, 0], still: 1, arm: true, cool: 0, start: null, hit: null, up: 0 })); this.clap = { last: -9, shut: false, d: 9, v: 0, seen: -9 }; this.menu = -1; }
  // H: two of { ok, palm, n, open, pinch, busy }. near(p): what an open hand at p is touching. right: your right-hand direction
  step(dt, H, head, right, near = () => null) {
    this.t += dt; const e = k => 1 - Math.exp(-dt * k);
    H.forEach((x, i) => { const g = this.h[i]; g.cool -= dt;
      if (!x.ok) { g.lost = (g.lost || 0) + dt; if (g.lost > .12) { g.p = null; g.start = null; g.hit = null; } g.up = Math.max(0, g.up - dt * 3); return; } g.lost = 0;
      if (!g.p) { g.p = x.palm; g.v = [0, 0, 0]; } if (dt > 0) g.v = mix(g.v, mul(sub(x.palm, g.p), 1 / dt), e(28)); g.p = x.palm; const sp = len(g.v), lat = dot(g.v, right);
      g.still = sp < .3 ? g.still + dt : 0; if (g.still > .14) g.arm = true; const free = x.open && !x.pinch && !x.busy && this.menu != i;
      // wave: an open hand sweeping a good distance sideways, not flat like a hand on a desk. If it bumps into something on the way it has to go further, so a flick stays a flick
      const side = Math.abs(x.n[1]) < .75, going = free && side && Math.abs(lat) > .9 && Math.abs(lat) > sp * .72;
      if (going && g.arm && g.cool <= 0) { if (!g.start || Math.sign(lat) != g.start.s) g.start = { p: x.palm, s: Math.sign(lat), t: this.t }; const d = dot(sub(x.palm, g.start.p), right); if (Math.abs(d) > (g.hit ? .44 : .36) && this.t - g.start.t < .6) { g.start = null; g.hit = null; g.arm = false; g.cool = 1.1; this.h[1 - i].cool = Math.max(this.h[1 - i].cool, .5); this.emit('wave', Math.sign(d)); } } else g.start = null;
      // flick: batting one thing with an open hand, and following through past it
      if (!g.hit && free && sp > .9 && g.arm && g.cool <= 0) { const o = near(x.palm); if (o) g.hit = { o, p: x.palm, t: this.t, v: g.v }; }
      if (g.hit) { if (sp > len(g.hit.v)) g.hit.v = g.v; if (!free) g.hit = null; else if (sp < .55 || this.t - g.hit.t > .34) { const m = len(sub(x.palm, g.hit.p)); if (m > .09 && m < .75 && (m > .17 || near(x.palm) !== g.hit.o)) { g.arm = false; g.cool = .7; this.emit('flick', g.hit.o, g.hit.v); } g.hit = null; } }
      // palm menu: an open palm turned up toward your face, held still
      const look = norm(sub(head, x.palm)), facing = x.open && !x.busy && dot(x.n, look) > (this.menu == i ? .3 : .62) && x.n[1] > (this.menu == i ? -.1 : .15) && sp < (this.menu == i ? 1.2 : .45); g.up = facing ? Math.min(.6, g.up + dt) : Math.max(0, g.up - dt * 1.6);
      if (this.menu < 0 && g.up > .32) { this.menu = i; this.emit('menu', i); } });
    if (this.menu >= 0 && this.h[this.menu].up <= 0) { this.menu = -1; this.emit('menu', -1); }
    // double clap: hands meet fast, part, and meet again. Cameras often lose hands that touch, so vanishing right before contact counts too
    const c = this.clap, [a, b] = H; if (a.ok && b.ok) { const d = len(sub(a.palm, b.palm)); if (c.seen > this.t - .1 && dt > 0) c.v += ((c.d - d) / dt - c.v) * e(30); else c.v = 0; c.d = d; c.seen = this.t; c.ok = !a.busy && !b.busy && !a.pinch && !b.pinch && dot(a.n, b.n) < -.15; if (d > .13) c.shut = false; }
    const met = a.ok && b.ok ? c.d < .085 : this.t - c.seen < .1 && c.d - Math.max(0, c.v) * (this.t - c.seen + .05) < .07; if (met && c.ok && c.v > .55 && !c.shut) { c.shut = true; const g = this.t - c.last; c.v = 0; if (g > .16 && g < .85) { c.last = -9; this.emit('double'); } else { c.last = this.t; this.emit('clap', mix(a.palm || [0, 0, 0], b.palm || a.palm || [0, 0, 0], .5)); } }
    if (!(a.ok && b.ok) && this.t - c.seen > .2) c.shut = false;
  }
}
