// The glass pen: sketch mode puts a clear pen in your right hand. Pinch to draw in the air; rough lines and circles snap clean and show their size. Touch the tip to a sticky note to write on it.
import { add, sub, mul, dot, len, norm, cross, qrot, qinv } from './math.js?v=70';
const R3 = v => v.map(x => Math.round(x * 1000) / 1000);
export class Pen {
  constructor(emit) { this.emit = emit; this.on = false; this.k = 0; this.lines = []; this.cur = null; this.tip = null; this.dir = [0, -1, 0]; this.ink = 0; this.rev = 0; try { this.lines = JSON.parse(localStorage.sketch || '[]').filter(l => l && Array.isArray(l.pts) && l.pts.length > 1).map(l => ({ ...l, rev: 1, mid: mul(l.pts.reduce((a, b) => add(a, b), [0, 0, 0]), 1 / l.pts.length) })); /* a circle's middle isn't saved, so work it out again */ } catch {} }
  keep() { try { localStorage.sketch = JSON.stringify(this.lines.slice(-150).map(({ pts, kind, size }) => ({ pts: pts.map(R3), kind, size }))); } catch {} }
  toggle(on = !this.on) { this.on = on; this.cur = null; this.emit(on ? 'pen' : 'nopen'); }
  // points are kept relative to the projector, so the sketch travels with the workshop
  toLocal(d, p) { return qrot(qinv(d.q), sub(p, d.p)); } toWorld(d, p) { return add(d.p, qrot(d.q, p)); }
  step(dt, inp, bones, dock) {
    this.k += ((this.on ? 1 : 0) - this.k) * (1 - Math.exp(-dt * 6)); const B = bones[1]; this.lost = B && inp[1].ok ? 0 : (this.lost || 0) + dt;
    if (this.on && this.lost && this.lost < .15 && (this.cur || this.onNote)) { /* a flicker of tracking doesn't break the line */ } else if (!this.on || !B || !inp[1].ok) { this.end(dock); this.tip = null; this.onNote = false; if (this.paper) this.paper(null); }
    else { const pin = mul(add(B[3][1], B[8][1]), .5), dir = norm(sub(pin, B[5][1])), raw = add(pin, mul(dir, .035)); this.dir = dir; this.tip = this.tip ? add(this.tip, mul(sub(raw, this.tip), 1 - Math.exp(-dt * 28))) : raw;
      this.onNote = !!(this.paper && this.paper(this.tip, dt)); if (this.onNote) this.end(dock); else if (inp[1].pinch) { const l = this.toLocal(dock, this.tip); if (!this.cur) { this.cur = { pts: [l], kind: 'free', rev: 0 }; this.emit('ink'); } else if (len(sub(l, this.cur.pts.at(-1))) > .0025) { this.cur.pts.push(l); this.cur.rev++; } } else this.end(dock); }
    this.ink += ((this.cur || this.onNote ? 1 : 0) - this.ink) * (1 - Math.exp(-dt * 12));
    // the other hand pinching a line rubs it out
    const L = bones[0]; if (this.on && L && inp[0].ok && inp[0].pinch && !this.was0) { const p = this.toLocal(dock, mul(add(L[3][1], L[8][1]), .5)); let best = null, bd = .025; for (const l of this.lines) for (const q of l.pts) { const d = len(sub(q, p)); if (d < bd) { bd = d; best = l; } } if (best) { this.lines = this.lines.filter(x => x != best); this.rev++; this.keep(); this.emit('erase'); } } this.was0 = !!(inp[0].ok && inp[0].pinch);
  }
  near(dock, w) { const p = this.toLocal(dock, w); return this.lines.some(l => l.pts.some(q => len(sub(q, p)) < .04)); } // is this hand reaching for a line to rub out?
  end() { const c = this.cur; if (!c) return; this.cur = null; if (c.pts.length < 3) return; this.snap(c); this.lines.push(c); c.rev = 1; this.rev++; this.keep(); this.emit(c.kind == 'free' ? 'free' : 'snap', c); }
  undo() { if (!this.lines.length) return false; this.lines.pop(); this.rev++; this.keep(); return true; }
  clear() { const n = this.lines.length; this.lines = []; this.rev++; this.keep(); return n; }
  snap(c) { const P = c.pts, n = P.length; let L = 0; for (let i = 1; i < n; i++) L += len(sub(P[i], P[i - 1])); const ends = len(sub(P[n - 1], P[0])); if (L < .015) return;
    const ax = norm(sub(P[n - 1], P[0])), off = Math.max(...P.map(p => { const v = sub(p, P[0]); return len(sub(v, mul(ax, dot(v, ax)))); })); if (ends > .02 && off < ends * .08) { c.pts = [P[0], P[n - 1]]; c.kind = 'line'; c.size = ends; return; }
    if (ends < L * .2 && n > 8) { const m = mul(P.reduce((a, b) => add(a, b), [0, 0, 0]), 1 / n), rs = P.map(p => len(sub(p, m))), r = rs.reduce((a, b) => a + b) / n, dev = Math.sqrt(rs.reduce((a, b) => a + (b - r) ** 2, 0) / n) / r; if (dev > .2) return;
      let nn = [0, 0, 0]; for (let i = 0; i < n; i++) nn = add(nn, cross(sub(P[i], m), sub(P[(i + 1) % n], m))); nn = norm(nn); const u = norm(sub(P[0], mul(nn, dot(sub(P[0], m), nn)) ).map((x, i) => x - m[i])), v = cross(nn, u);
      c.pts = [...Array(49)].map((_, i) => { const a = i / 48 * 6.2832; return add(m, add(mul(u, r * Math.cos(a)), mul(v, r * Math.sin(a)))); }); c.kind = 'circle'; c.size = r * 2; c.mid = m; }
  }
}
