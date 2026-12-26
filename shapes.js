// Builds the mask: an original angular design, in separate pieces, at real head size.
import { cl, add, sub, mul, cross, norm, len } from './math.js?v=74';
export const K = .122; // half the height of the mask, in meters
const TB = { wx: [.2, .33, .47, .58, .645, .68, .62, .42, .02], zf: [.5, .68, .76, .78, .75, .74, .64, .42, .02], zb: [.2, .28, .36, .52, .74, .86, .82, .56, .02] }, VV = [-1, -.86, -.6, -.3, 0, .3, .6, .87, 1];
const tab = (t, v) => { let i = 0; while (i < 7 && v > VV[i + 1]) i++; const h = VV[i + 1] - VV[i], k = cl((v - VV[i]) / h), m = j => j <= 0 ? (t[1] - t[0]) / .14 : j >= 8 ? (t[8] - t[7]) * 2.2 / .13 : (t[j + 1] - t[j - 1]) / (VV[j + 1] - VV[j - 1]); return Math.max(.01, t[i] * (1 + 2 * k) * (1 - k) ** 2 + t[i + 1] * k * k * (3 - 2 * k) + h * m(i) * k * (1 - k) ** 2 + h * m(i + 1) * k * k * (k - 1)); };
const nose = (x, v) => .1 * Math.exp(-(x * x) / .012) * Math.exp(-((v + .2) ** 2) / .035); export const W = v => tab(TB.wx, v);
export const around = (u, v, o = 0) => { const x = (W(v) + o) * Math.sin(u), c = Math.cos(u); return [x, v, c > 0 ? (tab(TB.zf, v) + o) * c + nose(x, v) : (tab(TB.zb, v) + o) * c]; };
export const face = (x, y, o = 0) => [x, y, tab(TB.zf, y) * Math.sqrt(Math.max(0, 1 - (Math.min(Math.abs(x), W(y) * .985) / W(y)) ** 2)) + nose(x, y) + o];
export const EYE = [[.09, .04], [.2, .13], [.56, .33], [.6, .2], [.5, -.02], [.26, -.1]];
const loop = (p, n) => p.flatMap((a, i) => { const b = p[(i + 1) % p.length]; return [...Array(n)].map((_, j) => [a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]); });
const path = (p, n) => p.flatMap((a, i) => { const b = p[i + 1]; return b ? [...Array(n)].map((_, j) => a.map((x, k) => x + (b[k] - x) * j / n)) : [a]; });
const inEye = (x, y) => { x = Math.abs(x); let c = false; for (let i = 0, j = EYE.length - 1; i < EYE.length; j = i++) { const a = EYE[i], b = EYE[j]; if ((a[1] > y) != (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

export class Mesh {
  constructor() { this.v = []; }                     // position + normal, six numbers per corner
  tri(a, b, c, na, nb, nc) { if (!na) na = nb = nc = norm(cross(sub(b, a), sub(c, a))); this.v.push(...a, ...na, ...b, ...nb, ...c, ...nc); return this; }
  quad(a, b, c, d, N) { return N ? this.tri(a, b, c, N[0], N[1], N[2]).tri(a, c, d, N[0], N[2], N[3]) : this.tri(a, b, c).tri(a, c, d); }
  // smooth surface from a grid of points
  grid(P, closed, skip) { const R = P.length, C = P[0].length, N = P.map((r, i) => r.map((_, j) => { const a = P[Math.max(0, i - 1)][j], b = P[Math.min(R - 1, i + 1)][j], c = closed ? r[(j + C - 1) % C] : r[Math.max(0, j - 1)], d = closed ? r[(j + 1) % C] : r[Math.min(C - 1, j + 1)]; return norm(cross(sub(d, c), sub(b, a))); })); for (let i = 0; i < R - 1; i++) for (let j = 0; j < (closed ? C : C - 1); j++) { const k = (j + 1) % C; if (skip && skip(i, j, k)) continue; this.quad(P[i][j], P[i][k], P[i + 1][k], P[i + 1][j], [N[i][j], N[i][k], N[i + 1][k], N[i + 1][j]]); } return this; }
  // thin rod that follows a path
  tube(p, r, closed, sides = 6) { const n = p.length, rings = p.map((c, i) => { const a = p[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = p[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], t = norm(sub(b, a)), u = norm(cross(t, Math.abs(t[1]) < .9 ? [0, 1, 0] : [1, 0, 0])), v = cross(t, u); return [...Array(sides)].map((_, j) => { const q = j / sides * 6.2832, d = add(mul(u, Math.cos(q)), mul(v, Math.sin(q))); return [add(c, mul(d, r)), d]; }); }); for (let i = 0; i < (closed ? n : n - 1); i++) for (let j = 0; j < sides; j++) { const A = rings[i], B = rings[(i + 1) % n], k = (j + 1) % sides; this.quad(A[j][0], A[k][0], B[k][0], B[j][0], [A[j][1], A[k][1], B[k][1], B[j][1]]); } return this; }
  get data() { return new Float32Array(this.v); }
}
const S = p => mul(p, K);
export function buildMask() {
  const parts = [], part = (name, off, small, subs) => parts.push({ name, off, small, subs });
  // subs: mesh, look (glass, solid, lens, line, hot), lid (which way it slides when the jaw opens)
  const NU = 120, NV = 84, shell = [...Array(NV + 1)].map((_, j) => [...Array(NU)].map((_, i) => around(i / NU * 6.28318, -1 + j * 2 / NV)));
  const cut = (i, j, k) => [shell[i][j], shell[i][k], shell[i + 1][j], shell[i + 1][k]].some(q => q[2] > 0 && inEye(q[0], q[1]));
  const seams = new Mesh(), SE = [[[.07, .96], [.07, .46], [.045, .2]], [[.045, -.3], [.075, -.5], [.3, -.62], [.46, -.3]], [[.11, -.6], [.11, -.8]], [[.2, -.66], [.2, -.8]], [[.5, -.16], [.57, -.12]], [[.48, -.23], [.56, -.19]], [[.46, -.3], [.545, -.26]]];
  for (const s of SE) for (const m of [-1, 1]) seams.tube(path(s, 8).map(([x, y]) => S(face(m * x, y, .006))), .0007);
  seams.tube([...Array(80)].map((_, i) => S(around(i / 80 * 6.2832, -.985))), .0011, true); seams.tube([...Array(40)].map((_, i) => S(around(Math.PI, -.98 + i * .049, .005))), .0007);
  for (const m of [-1, 1]) { const f = new Mesh(); f.tube([[.07, .9], [.07, .7], [.07, .46]].map(([x, y]) => S(face(m * x, y, .02))), .0022); seams.v.push(...f.v); } // raised crest
  part('Fabric mask', [0, 0, -.16], 0, [{ m: new Mesh().grid(shell.map(r => r.map(S)), true, cut), look: 'glass' }, { m: seams, look: 'line' }]);
  const ring = (m, k, o) => loop(EYE, 8).map(([x, y]) => { const X = (x - .35) * k + .35, Y = (y - .11) * k + .11; return S(face(m * X, Y, o)); });
  const fr = new Mesh(), ed = new Mesh();
  for (const m of [-1, 1]) { const C = [ring(m, 1.2, .012), ring(m, 1.16, .085), ring(m, 1.03, .1), ring(m, 1.0, .015)]; for (let c = 0; c < 4; c++) { const A = C[c], B = C[(c + 1) % 4]; for (let i = 0; i < A.length; i++) { const k = (i + 1) % A.length; m > 0 ? fr.quad(A[i], A[k], B[k], B[i]) : fr.quad(A[i], B[i], B[k], A[k]); } } ed.tube(C[1], .0007, true); ed.tube(C[2], .0007, true); }
  const br = [-.1, -.05, 0, .05, .1].map(x => [S(face(x, .075, .075)), S(face(x, .03, .075))]); for (let i = 0; i < 4; i++) fr.quad(br[i][0], br[i + 1][0], br[i + 1][1], br[i][1]); ed.tube(br.map(b => b[0]), .0006).tube(br.map(b => b[1]), .0006);
  part('Eye frames', [0, .005, .07], 1, [{ m: fr, look: 'solid' }, { m: ed, look: 'line' }]);
  const c0 = [.37, .1];
  for (const m of [1, -1]) { const e = loop(EYE, 6), g = [...Array(9)].map((_, i) => [...e, e[0]].map(([x, y]) => { const s = i / 8 * 1.02 + .001; return S(face(m * (c0[0] + (x - c0[0]) * s), c0[1] + (y - c0[1]) * s, .028)); })); part(m > 0 ? 'Left lens' : 'Right lens', [m * .02, .005, .13], 1, [{ m: new Mesh().grid(g), look: 'lens' }]); }
  for (const m of [1, -1]) {
    const up = path([[.085, .075], [.2, .165], [.585, .36]], 7), lo = path([[.24, -.125], [.5, -.045], [.625, .1]], 7), strip = (p, d, o) => [0, .25, .5, .75, 1].map(t => p.map(([x, y]) => S(face(m * x, y + d * t, o))));
    const subs = []; for (const [p, d, dir] of [[up, -.07, -1], [lo, .05, 1]]) { const s = strip(p, d, .06), q = strip(p, d, .045), rim = [...s[0], ...[...s[4]].reverse()]; subs.push({ m: new Mesh().grid(s).grid(q), look: 'solid', lid: dir }, { m: new Mesh().tube(rim, .0006, true), look: 'line', lid: dir }); }
    part(m > 0 ? 'Left eyelids' : 'Right eyelids', [m * .035, .01, .2], 1, subs);
  }
  const chin = [...Array(6)].map((_, i) => [...Array(31)].map((_, j) => S(around(-1 + j / 15, -.74 - i * .036, .05)))), cl2 = new Mesh().tube(chin[0], .0008).tube(chin[5], .0008);
  for (const m of [-1, 1]) cl2.tube([[.45, -.07], [.46, -.3], [.37, -.55], [.29, -.74]].map(([x, y]) => S(face(m * x, y, .05))), .0006);
  part('Chin cup', [0, -.075, .06], 1, [{ m: new Mesh().grid(chin), look: 'solid' }, { m: cl2, look: 'hot' }]);
  const band = [.4, .44, .48, .52].map(y => [...Array(72)].map((_, i) => S(around(i / 72 * 6.28318, y, -.03)))), over = [-.035, 0, .035].map(x => [...Array(30)].map((_, i) => { const t = .62 + i / 29 * 1.95; return S([x, .5 + .46 * Math.sin(t), .74 * Math.cos(t) - .05]); }));
  part('Head straps', [0, .12, -.04], 1, [{ m: new Mesh().grid(band, true).grid(over), look: 'solid' }, { m: new Mesh().tube(band[0], .0005, true).tube(band[3], .0005, true), look: 'line' }]);
  for (const p of parts) { // points used to work out what a hand is touching
    const v = p.subs.filter(s => s.look != 'line' || p.subs.length == 1).flatMap(s => s.m.v), n = v.length / 6, step = Math.max(1, Math.floor(n / (p.small ? 120 : 420))); p.pts = []; for (let i = 0; i < n; i += step) p.pts.push([v[i * 6], v[i * 6 + 1], v[i * 6 + 2]]); p.c = mul(p.pts.reduce(add), 1 / p.pts.length);
  }
  return parts;
}
export const circle = (r, n = 96, a0 = 0, a1 = Math.PI * 2) => [...Array(n + (a1 - a0 < 6.28 ? 1 : 0))].map((_, i) => { const a = a0 + (a1 - a0) * i / n; return [r * Math.cos(a), r * Math.sin(a), 0]; });
export const ticks = (m, r, l, n, w) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832, c = Math.cos(a), s = Math.sin(a), t = [-s * w, c * w, 0], p = [r * c, r * s, 0], q = [(r + l) * c, (r + l) * s, 0]; m.quad(sub(p, t), add(p, t), add(q, t), sub(q, t), [[0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]]); } return m; };
export const capsule = (sides = 14, n = 6) => { const P = []; for (let i = 0; i <= n; i++) P.push([Math.cos(i / n * Math.PI / 2 - Math.PI / 2), Math.sin(i / n * Math.PI / 2 - Math.PI / 2), 0]); for (let i = 0; i <= n; i++) P.push([Math.cos(i / n * Math.PI / 2), Math.sin(i / n * Math.PI / 2), 1]); return P.map(([r, y, t]) => ({ r, y, t, s: sides })); };
