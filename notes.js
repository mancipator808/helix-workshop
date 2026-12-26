// Sticky notes: peel one off a pad, toss it at a real wall and it sticks; pinch it to pull it back; throw it hard to crumple it.
import { cl, add, sub, mul, dot, len, norm, cross, qaxis, qmul, qrot, qfrom, qid, qinv } from './math.js?v=71';
import { cross1 } from './shooter.js?v=71';
export const KINDS = { idea: [1, .86, .42], problem: [1, .5, .45], todo: [.45, .92, .8] };
const R3 = v => v.map(x => Math.round(x * 1000) / 1000), R4 = v => v.map(x => Math.round(x * 10000) / 10000);
export class Notes {
  constructor(emit) { this.emit = emit; this.list = []; this.hold = [null, null]; this.pin = [false, false]; this.n = 0; try { this.list = JSON.parse(localStorage.stickies || '[]').map(o => ({ ...o, v: [0, 0, 0], t: 9, st: o.st == 'wall' ? 'wall' : 'float' })); } catch {} for (const o of this.list) this.n = Math.max(this.n, o.id || 0); }
  keep() { try { localStorage.stickies = JSON.stringify(this.list.filter(o => o.st != 'gone').map(({ id, text, kind, p, q, st, ink }) => ({ id, text, kind, p: R3(p), q: R4(q), st, ...(ink && ink.length ? { ink } : {}) }))); } catch {} }
  spawn(text, kind, p, q, held) { const o = { id: ++this.n, text: text || '', kind, p, q, v: [0, 0, 0], st: held != null ? 'held' : 'float', t: 0, wob: Math.random() * 6 }; this.list.push(o); if (held != null) this.hold[held] = { o, off: [0, -.03, 0] }; this.keep(); this.emit('new', o); return o; }
  // pads sit beside the projector: one per color
  pads(dock) { return Object.keys(KINDS).map((kind, i) => ({ kind, p: add(dock.p, qrot(dock.q, [.4, .035, .14 - i * .075])), q: qmul(dock.q, qaxis([1, 0, 0], -Math.PI / 2)) })); }
  // notes keep the spot they had in the room, but a new visit can start from somewhere else. Any that ended up out of reach, or on a wall that isn't there, line up to the right of the dock. walls: null when the headset hasn't shared any
  gather(dock, walls) { let n = 0; for (const o of this.list) { if (o.st != 'float' && o.st != 'wall') continue; const d = sub(o.p, dock.p), l = Math.hypot(d[0], d[2]), f = mul(qrot(o.q, [0, 0, 1]), .12); if (o.st == 'wall' && walls ? cross1(add(o.p, f), sub(o.p, f), walls) : l < (o.st == 'wall' ? 4 : 2.5) && o.p[1] > 0 && o.p[1] < 2.6) continue;
      o.st = 'float'; o.v = [0, 0, 0]; o.p = add(dock.p, qrot(dock.q, [.46 + .1 * (n % 4), .3 + .1 * (Math.floor(n / 4) % 4), -.02 - .03 * Math.floor(n / 16)])); o.q = dock.q; n++; } if (n) this.keep(); return n; }
  face(head, p) { const d = sub(head, p); return qaxis([0, 1, 0], Math.atan2(d[0], d[2])); }
  // writing with the glass pen: touch the tip to a note's face and the ink goes onto the paper. Strokes are kept as 0..1 across and down the note
  write(tip, dt) { if (!tip) return this.endInk(); let best = null, bl = null;
    for (const o of this.list) { if (o.st != 'float' && o.st != 'wall') continue; const l = mul(qrot(qinv(o.q), sub(tip, o.p)), 1 / .085); if (Math.abs(l[0]) < .47 && Math.abs(l[1]) < .47 && l[2] < .085 && l[2] > -.25 && (!best || Math.abs(l[2]) < Math.abs(bl[2]))) { best = o; bl = l; } }
    if (!best) return this.endInk(); const uv = [Math.round((bl[0] + .5) * 1000) / 1000, Math.round((.5 - bl[1]) * 1000) / 1000];
    if (!this.inking || this.inking.o != best) { this.endInk(); best.ink = best.ink || []; if (best.ink.reduce((n, s) => n + s.length, 0) > 2500) return true; const s = [uv]; best.ink.push(s); this.inking = { o: best, s }; this.emit('write', best); }
    else { const s = this.inking.s, q = s.at(-1); if (Math.hypot(uv[0] - q[0], uv[1] - q[1]) > .006) s.push(uv); }
    this.inkT = (this.inkT || 0) + dt; if (this.inkT > .1) { this.inkT = 0; best.rev = (best.rev || 0) + 1; } return true; }
  endInk() { const I = this.inking; if (!I) return false; this.inking = null; if (I.s.length < 2) I.s.push([I.s[0][0] + .003, I.s[0][1]]); I.o.rev = (I.o.rev || 0) + 1; this.last = I.o; this.keep(); return false; }
  undoInk() { const o = this.last; if (!o || !o.ink || !o.ink.length || o.st == 'gone') return false; o.ink.pop(); o.rev = (o.rev || 0) + 1; this.keep(); return true; }
  // returns which hands the notes are using, so nothing else grabs with them
  step(dt, hands, head, planes, dock, text) {
    const used = [false, false];
    hands.forEach((h, i) => { const was = this.pin[i]; this.pin[i] = !!(h.ok && h.pinch); const H = this.hold[i];
      if (H) { used[i] = true; const o = H.o; if (h.ok && h.pinch) { const np = add(h.p, H.off); if (H.lost) o.vs = null; /* the jump after a gap isn't a throw */ else { o.v = mul(sub(np, o.p), 1 / Math.max(dt, 1e-3)); o.vs = o.vs ? add(mul(o.vs, .6), mul(o.v, .4)) : o.v; } H.lost = 0; o.p = np; o.q = this.face(head, o.p); return; }
        if (!h.ok && (H.lost = (H.lost || 0) + dt) < (o.vs && len(o.vs) > 1.2 ? .1 : .3)) return; // a flicker of tracking doesn't drop it, though a fast throw goes soon
        this.hold[i] = null; const v = o.vs || [0, 0, 0], sp = len(v); if (sp > 3.4) { o.st = 'gone'; o.t = 0; this.emit('crumple', o); } else if (sp > .45) { o.st = 'fly'; o.v = mul(v, Math.min(1.7, 4 / sp)); o.t = 0; this.emit('toss', o); } else { o.st = 'float'; this.emit('place', o); } this.keep(); return; }
      if (!h.ok || !h.pinch || was) return;
      let best = null, bd = .055; for (const o of this.list) { if (o.st == 'gone') continue; const d = len(sub(h.p, o.p)); if (d < bd) { bd = d; best = o; } }
      if (best) { this.hold = this.hold.map(x => x?.o == best ? null : x); /* passed from one hand to the other */ best.st = 'held'; best.vs = null; this.hold[i] = { o: best, off: sub(best.p, h.p) }; used[i] = true; this.emit('grab', best); return; }
      if (!this.off) for (const pd of this.pads(dock)) if (len(sub(h.p, pd.p)) < .04) { const t = text(); this.spawn(t, pd.kind, h.p, this.face(head, h.p), i); used[i] = true; return; } });
    const walls = planes.filter(P => Math.abs(P.n[1]) < .5);
    // keep notes within reach: never lower than about knee height (the floor is y = 0)
    const low = Math.max(.55, head[1] - 1.05);
    for (const o of this.list) { o.t += dt;
      if (o.st == 'float' && o.p[1] < low) o.p = [o.p[0], o.p[1] + (low - o.p[1]) * Math.min(1, dt * 3), o.p[2]];
      if (o.st == 'fly') { const a = o.p, v = add(o.v, mul([0, -2.2, 0], dt)); o.v = mul(v, Math.exp(-dt * 1.2)); const b = add(a, mul(o.v, dt)), hit = walls.length ? cross1(a, b, walls) : null; o.wob += dt * 9;
        if (hit) { const n = hit.n; o.p = add(hit.p, mul(n, .004)); o.q = qmul(qfrom([0, 0, 1], n), qaxis([0, 0, 1], (Math.random() - .5) * .25)); const up = qrot(o.q, [0, 1, 0]); if (up[1] < 0) o.q = qmul(o.q, qaxis([0, 0, 1], Math.PI)); o.st = 'wall'; o.t = 0; this.emit('stick', o); this.keep(); }
        else { o.p = b; o.q = qmul(this.face(head, o.p), qaxis([0, 0, 1], Math.sin(o.wob) * .25 * Math.min(1, len(o.v)))); if (o.t > 2.2 || len(o.v) < .15 || (o.p[1] < low && o.v[1] < 0)) { o.st = 'float'; this.keep(); this.emit('place', o); } } } }
    this.list = this.list.filter(o => o.st != 'gone' || o.t < .4); return used;
  }
}
