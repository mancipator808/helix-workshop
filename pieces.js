// More pieces for the manufacturing bench: an original gauntlet and chest plate, built the same way as the mask
// (parts that pull apart, each made of raised armor plates, glass panels and glowing seam lines). Meters; the piece is centered.
import { Mesh } from './shapes.js?v=74'; import { add, mul } from './math.js?v=74';
export const T = (n, f) => [...Array(n + 1)].map((_, i) => f(i / n));
// a plate: F(u, v, lift) gives a point on the surface; the middle of the plate is raised, so its edges read as a bevel
const plate = (F, u0, u1, v0, v1, nu = 18, nv = 18, h = .003, o = 0) => T(nv, j => T(nu, i => { const e = Math.min(Math.min(i, 1 - i) / .14, Math.min(j, 1 - j) / .14, 1); return F(u0 + (u1 - u0) * i, v0 + (v1 - v0) * j, o + h * (1 - (1 - e) ** 2)); }));
const edge = (R, m, w = .0007) => { const n = R.length - 1, c = R[0].length - 1; m.tube([...R[0], ...R.map(r => r[c]), ...[...R[n]].reverse(), ...R.map(r => r[0]).reverse()], w, true, 4); return m; };
export function finish(parts, rot) { if (rot) { const [a, b] = rot, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), R = ([x, y, z]) => { const y1 = y * cb - z * sb, z1 = y * sb + z * cb; return [x * ca + z1 * sa, y1, -x * sa + z1 * ca]; }; for (const p of parts) { p.off = R(p.off); for (const s of p.subs) { const v = s.m.v; for (let i = 0; i < v.length; i += 3) { const q = R([v[i], v[i + 1], v[i + 2]]); v[i] = q[0]; v[i + 1] = q[1]; v[i + 2] = q[2]; } } } }
  for (const p of parts) { const v = p.subs.filter(s => s.look != 'line' || p.subs.length == 1).flatMap(s => s.m.v), n = v.length / 6, step = Math.max(1, Math.floor(n / (p.small ? 120 : 420))); p.pts = []; for (let i = 0; i < n; i += step) p.pts.push([v[i * 6], v[i * 6 + 1], v[i * 6 + 2]]); p.c = mul(p.pts.reduce(add), 1 / p.pts.length); } return parts; }
export const part = (parts, name, off, subs, small) => parts.push({ name, off: mul(off, .075), small: !!small, subs });
export const solid = R => ({ m: new Mesh().grid(R), look: 'solid' }), glass = R => ({ m: new Mesh().grid(R), look: 'glass' }), line = m => ({ m, look: 'line' }), hot = m => ({ m, look: 'hot' });
// some pieces are built turned a little so they show well on the bench: turn about y, then tip about x. The Suit maker undoes this to seat them on the dummy
export const TILT = { gauntlet: [.75, -.22] };
// gauntlet: the forearm runs along z with the wrist toward -z, top of the arm +y; layered faceted plates with a ridge down the middle
export function buildGauntlet() {
  const P = [], L = .25, F = (a, t, o = 0) => { const flare = t < .16 ? .012 * (1 - t / .16) ** 2 : 0, r = .044 - .011 * t + flare + o, facet = 1 + .045 * Math.cos(6 * a), ridge = .006 * Math.max(0, Math.cos((a - Math.PI / 2) * 3)) * (Math.sin(a) > 0 ? 1 : 0); return [r * facet * 1.08 * Math.cos(a), (r * facet * .92 + ridge) * Math.sin(a), L / 2 - t * L]; };
  const lay = (a0, a1, segs, out) => segs.map(([t0, t1], i) => plate((a, t, o) => F(a, t, o + .0016 * (t - t0) / (t1 - t0) + i * .0008 * out), a0, a1, t0, t1, 22, 12, .0026));
  const top = lay(.36, Math.PI - .36, [[0, .36], [.31, .64], [.59, .88]], 1), tl = new Mesh(); top.forEach(R => edge(R, tl)); tl.tube(T(30, t => F(Math.PI / 2, .03 + .82 * t, .0085)), .0007);
  part(P, 'Forearm plates', [0, 1, 0], [...top.map(R => solid(R)), line(tl)]);
  const under = lay(Math.PI + .42, 2 * Math.PI - .42, [[.04, .46], [.42, .84]], -1), ul = new Mesh(); under.forEach(R => edge(R, ul)); part(P, 'Under plates', [0, -1, 0], [...under.map(R => solid(R)), line(ul)]);
  const sides = [[-.3, .3], [Math.PI - .3, Math.PI + .3]].map(([a0, a1]) => plate(F, a0, a1, .12, .74, 8, 18, .0022, .0028)), sl = new Mesh(); sides.forEach(R => edge(R, sl)); for (const a of [0, Math.PI]) sl.tube(T(16, t => F(a, .2 + .46 * t, .0062)), .0008); part(P, 'Side guards', [1.3, 0, 0], [...sides.map(R => solid(R)), line(sl)]);
  const cuff = plate(F, 0, 2 * Math.PI, .87, 1, 48, 5, .002, .005), cl = new Mesh(); for (const t of [.875, .995]) cl.tube(T(48, u => F(u * 2 * Math.PI, t, .0064)), .0008, true); part(P, 'Wrist cuff', [0, 0, -1], [solid(cuff), line(cl)]);
  const G = (u, v, o = 0) => [.037 * u * (1 - .15 * v), .025 + .011 * (1 - u * u) - .014 * v * v + o, -L / 2 - .01 - .078 * v], guard = [0, 1, 2].map(i => plate(G, -1, 1, i * .34, i * .34 + .3, 16, 6, .0022)), gl = new Mesh(); guard.forEach(R => edge(R, gl)); part(P, 'Knuckle guard', [0, .5, -1.3], [...guard.map(R => solid(R)), line(gl)]);
  const pane = plate(F, Math.PI / 2 - .34, Math.PI / 2 + .34, .36, .56, 12, 10, .0012, .0062), pl = edge(pane, new Mesh(), .0006); for (let i = 1; i < 4; i++) pl.tube(T(6, u => F(Math.PI / 2 - .26 + .52 * u, .36 + .05 * i, .0078)), .0004); part(P, 'Display', [0, 1.9, .3], [glass(pane), line(pl)], true);
  const mount = plate(F, Math.PI / 2 - .32, Math.PI / 2 + .32, .66, .83, 10, 8, .004, .007), ml = new Mesh(); ml.tube(T(8, u => F(Math.PI / 2 - .22 + .44 * u, .745, .0118)), .001); part(P, 'Shooter mount', [0, 2.2, -.5], [solid(mount), line(edge(mount, new Mesh())), hot(ml)], true);
  return finish(P, TILT.gauntlet);
}
// chest plate: facing +z, top of the chest +y; sculpted chest plates over a glowing spine, segmented abs, side panels and a collar
export function buildChest() {
  const P = [], F = (u, v, o = 0) => { const bulge = .085 * (1 - u * u * .92) * (1 - .7 * (v - .35) ** 2), pec = v < .46 ? .032 * Math.sin(Math.min(1, Math.abs(u) / .9) * Math.PI) ** .8 * Math.sin(Math.min(1, v / .46) * Math.PI) : 0; return [.18 * u * (1 - .2 * v), .15 - .31 * v, bulge + pec + o]; }, V = (f0, f1) => (u, v, o) => F(u, f0(u) + (f1(u) - f0(u)) * v, o);
  for (const s of [-1, 1]) { const R = plate(V(u => .03 + .03 * Math.abs(u) ** 2, u => .47 - .13 * Math.abs(u)), s < 0 ? -1 : .08, s < 0 ? -.08 : 1, 0, 1, 22, 16, .007), l = edge(R, new Mesh()); l.tube(T(16, u => F(s * (.2 + .6 * u), .25 + .06 * u, .0075)), .0006); l.tube(T(16, u => F(s * (.25 + .55 * u), .33 + .05 * u, .0072)), .0005); part(P, s < 0 ? 'Left chest' : 'Right chest', [s, .6, .4], [solid(R), line(l)]); }
  const spine = plate(F, -.06, .06, .03, .45, 4, 16, .002, .006), sl = new Mesh(); sl.tube(T(16, v => F(0, .06 + .36 * v, .0095)), .0013); part(P, 'Center spine', [0, .4, 1.6], [glass(spine), line(edge(spine, new Mesh())), hot(sl)], true);
  const abs = [0, 1, 2].map(i => plate(V(u => .5 + i * .165 - .04 * Math.abs(u) * (i == 0 ? -1 : 0), u => .64 + i * .165 - .03 * u * u), -.6 + i * .07, .6 - i * .07, 0, 1, 16, 6, .006, i * .0015)), al = new Mesh(); abs.forEach(R => edge(R, al)); part(P, 'Ab plates', [0, -1.1, .5], [...abs.map(R => solid(R)), line(al)]);
  for (const s of [-1, 1]) { const R = plate(V(u => .4 - .02 * (1 - Math.abs(u)), u => .92 + .04 * (1 - Math.abs(u))), s < 0 ? -1 : .7, s < 0 ? -.7 : 1, 0, 1, 6, 16, .004), l = edge(R, new Mesh()); part(P, s < 0 ? 'Left side' : 'Right side', [s * 1.5, -.3, 0], [solid(R), line(l)]); }
  const C = (u, v, o = 0) => { const a = (u - .5) * 2.4; return [(.085 + o) * Math.sin(a), .152 + .014 * v + .006 * Math.cos(a), .02 + (.05 + o) * Math.cos(a) + .006 * v]; }, col = plate(C, 0, 1, 0, 1, 26, 4, .004), cl = edge(col, new Mesh()); part(P, 'Collar', [0, 1.4, -.3], [solid(col), line(cl)]);
  return finish(P);
}
