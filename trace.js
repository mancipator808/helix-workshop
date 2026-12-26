// Turns a solid thing into its own blueprint: every sharp edge becomes a line, and its skin becomes glass.
// It's done a little at a time, a few milliseconds a frame, so nothing stutters while the table is reading something. No drawing in here; holodraw.js does that.
import { add, sub, mul, cross, dot, len } from './math.js?v=73';
const CREASE = Math.cos(.56), WELD = 6000; // an edge sharper than this is worth a line. WELD: how finely corners are matched up, across the whole thing
// parts: [{ name, off, spread, meshes: [{ v, f, g }] }]. v holds six numbers a corner (place, then normal), f puts a place where it belongs and g turns a normal.
// off is where the part goes when it's pulled apart, and spread is how far its loose pieces drift from each other.
// Gives back { skin, wire, lo, hi, lo1, hi1, parts: [{ c, lo, hi }], lines }. A corner in skin or wire is ten numbers: place, normal (or the line's direction), where it goes when it's open, and part number (a half on top means it's a thin rod, which glows)
export function* trace(parts) {
  const P = [], N = [], own = [], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; let work = 0; const rest = n => (work += n) > 4000 && (work = 0, true);
  for (let k = 0; k < parts.length; k++) for (const { v, f = x => x, g = x => x } of parts[k].meshes) for (let i = 0; i + 17 < v.length; i += 18) {
    const t = [0, 6, 12].map(j => f([v[i + j], v[i + j + 1], v[i + j + 2]])); if (len(cross(sub(t[1], t[0]), sub(t[2], t[0]))) < 1e-12) continue; // the pointed end of a cone has some of these
    for (let j = 0; j < 3; j++) { const n = g([v[i + j * 6 + 3], v[i + j * 6 + 4], v[i + j * 6 + 5]]), l = len(n) || 1; P.push(t[j]); N.push(mul(n, 1 / l)); for (let a = 0; a < 3; a++) { lo[a] = Math.min(lo[a], t[j][a]); hi[a] = Math.max(hi[a], t[j][a]); } } own.push(k); if (rest(3)) yield; }
  const size = Math.max(...sub(hi, lo)) || 1, q = WELD / size, F = own.length, id = new Int32Array(F * 3), at = new Map(), up = []; const root = i => { while (up[i] != i) i = up[i] = up[up[i]]; return i; };
  // corners in the same place, on the same part, are one corner
  for (let i = 0; i < F * 3; i++) { const p = P[i], key = ((own[i / 3 | 0] * 8192 + Math.round((p[0] - lo[0]) * q)) * 8192 + Math.round((p[1] - lo[1]) * q)) * 8192 + Math.round((p[2] - lo[2]) * q); let n = at.get(key); if (n == null) { n = up.length; up.push(n); at.set(key, n); } id[i] = n; if (i % 3 == 2) { const a = root(id[i - 2]); up[root(id[i - 1])] = a; up[root(id[i])] = a; } if (rest(1)) yield; }
  const FN = [], C = new Map(), of = []; for (let t = 0; t < F; t++) { const [a, b, c] = [P[t * 3], P[t * 3 + 1], P[t * 3 + 2]], x = cross(sub(b, a), sub(c, a)), l = len(x), n = mul(x, 1 / (l || 1)), r = root(id[t * 3]); FN.push(n); let o = C.get(r); if (!o) C.set(r, o = { k: own[t], A: 0, V: 0, S: 0, m: [0, 0, 0], o: a }); const A = l / 2; o.A += A; o.V += dot(sub(a, o.o), n) * A / 3; o.m = add(o.m, mul(add(add(a, b), c), A / 3)); for (let j = 0; j < 3; j++) o.S += A / 3 * Math.abs(dot(n, N[t * 3 + j])); of.push(o); if (rest(3)) yield; }
  // a thin round rod is a line already, so it's drawn as light and not outlined
  for (const o of C.values()) { o.m = mul(o.m, 1 / o.A); o.rod = o.S / o.A < .985 && Math.abs(2 * o.V / o.A) < size * .02 && o.A > 0; }
  const M = parts.map(() => ({ A: 0, m: [0, 0, 0], lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] })); for (const o of C.values()) { const m = M[o.k]; m.A += o.A; m.m = add(m.m, mul(o.m, o.A)); } for (const m of M) m.m = mul(m.m, 1 / (m.A || 1));
  const lo1 = [1e9, 1e9, 1e9], hi1 = [-1e9, -1e9, -1e9]; for (const o of C.values()) o.go = add(parts[o.k].off || [0, 0, 0], mul(sub(o.m, M[o.k].m), parts[o.k].spread || 0));
  const skin = new Float32Array(F * 30), E = new Map(); let s = 0; const put = (B, i, p, n, o) => { B[i] = p[0]; B[i + 1] = p[1]; B[i + 2] = p[2]; B[i + 3] = n[0]; B[i + 4] = n[1]; B[i + 5] = n[2]; B[i + 6] = o.go[0]; B[i + 7] = o.go[1]; B[i + 8] = o.go[2]; B[i + 9] = o.k + (o.rod ? .5 : 0); };
  for (let t = 0; t < F; t++) { const o = of[t], m = M[o.k]; for (let j = 0; j < 3; j++, s += 10) { const i = t * 3 + j, p = P[i]; put(skin, s, p, N[i], o); for (let a = 0; a < 3; a++) { const x = p[a], y = x + o.go[a]; if (x < m.lo[a]) m.lo[a] = x; if (x > m.hi[a]) m.hi[a] = x; if (y < lo1[a]) lo1[a] = y; if (y > hi1[a]) hi1[a] = y; }
    if (o.rod) continue; const a = id[i], b = id[t * 3 + (j + 1) % 3]; if (a == b) continue; const key = Math.min(a, b) * 4194304 + Math.max(a, b), e = E.get(key); if (e) { e.n++; if (Math.abs(dot(FN[e.t], FN[t])) < CREASE) e.on = true; } else E.set(key, { t, i, j: t * 3 + (j + 1) % 3, n: 1, on: false }); } if (rest(6)) yield; }
  const L = []; for (const e of E.values()) { if (e.on || e.n == 1) L.push(e); if (rest(.2)) yield; }
  // each line is a flat ribbon that turns to face you. Both sides of it start in the same place: the direction is stored forward for one side, and backward and doubled for the other
  const wire = new Float32Array(L.length * 60); s = 0; for (const e of L) { const a = P[e.i], b = P[e.j], d = sub(b, a), l = len(d) || 1, u = mul(d, 1 / l), w = mul(d, -2 / l), o = of[e.t]; for (const [p, n] of [[a, u], [b, u], [b, w], [a, u], [b, w], [a, w]]) { put(wire, s, p, n, o); s += 10; } if (rest(6)) yield; }
  return { skin, wire, lo, hi, lo1, hi1, lines: L.length, parts: M.map((m, k) => ({ c: m.A ? mul(add(m.lo, m.hi), .5) : [0, 0, 0], lo: m.lo, hi: m.hi, off: parts[k].off || [0, 0, 0] })) };
}
