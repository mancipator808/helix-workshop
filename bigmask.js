// The giant mask for the Manufacturing room: 18 solid plates with real thickness, cut from the workshop's own mask surface,
// over an inner frame with working mechanics. Built in meters at real head size; the room draws it about six times bigger.
// Each packed mesh carries its material in the length of its normals (see MAT), so a whole part is one draw.
import { add, sub, mul, dot, cross, norm, len, qfrom, qrot, qaxis } from './math.js?v=68'; import { Mesh, K, EYE, W, around, face, buildMask } from './shapes.js?v=68';
export const MAT = { armor: 1, trim: 2, line: 3, steel: 4, dark: 5, copper: 6, lit: 7 };
const D = Math.PI / 180, SQ = .6, TAU = Math.PI * 2; // SQ makes degrees round the head and height roughly even
// ---------- the mask's surface: a point and which way is out ----------
function surf(u, v, h = 0) { const e = .004, w = Math.min(.985, Math.max(-.985, v)), p = around(u, v); let n = norm(cross(sub(around(u + e, w), around(u - e, w)), sub(around(u, w + e), around(u, w - e)))); if (n[0] * p[0] + n[1] * p[1] * .3 + n[2] * p[2] < 0) n = mul(n, -1); return { p: add(p, mul(n, h)), n }; }
const fx = (x, y) => [Math.asin(Math.max(-1, Math.min(1, x / W(y)))) / D, y]; // a point on the face, as degrees round the head and height
const flatten = o => { const c = o.map(([a, v]) => [a * D * SQ, v]); return area(c) < 0 ? c.reverse() : c; }, lift = (q, h) => surf(q[0] / SQ, q[1], h);
const area = p => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0);
// ---------- outlines ----------
function inset(p, d) { const n = p.length, un = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y); return [x / l, y / l]; }; return p.map((b, i) => { const e = un(p[(i + n - 1) % n], b), f = un(b, p[(i + 1) % n]), x = -(e[1] + f[1]), y = e[0] + f[0], q = Math.hypot(x, y) || 1, c = Math.max(.45, (e[0] * y - e[1] * x) / q); return [b[0] + x / q * d / c, b[1] + y / q * d / c]; }); }
const dense = (p, L) => p.flatMap((a, i) => { const b = p[(i + 1) % p.length], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / L)); return [...Array(k)].map((_, j) => [a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); });
function ears(p) { // cut an outline into triangles
  const I = p.map((_, i) => i), T = [], x = (a, b, c) => (p[b][0] - p[a][0]) * (p[c][1] - p[a][1]) - (p[b][1] - p[a][1]) * (p[c][0] - p[a][0]);
  while (I.length > 3) { let best = -1, bs = -1; for (let i = 0; i < I.length; i++) { const a = I[(i + I.length - 1) % I.length], b = I[i], c = I[(i + 1) % I.length], k = x(a, b, c); if (k <= 1e-12) continue; if (I.some(q => q != a && q != b && q != c && x(a, b, q) >= 0 && x(b, c, q) >= 0 && x(c, a, q) >= 0)) continue; const l = Math.hypot(p[a][0] - p[c][0], p[a][1] - p[c][1]), s = k / (l * l + 1e-9); if (s > bs) { bs = s; best = i; } } if (best < 0) best = 0; T.push([I[(best + I.length - 1) % I.length], I[best], I[(best + 1) % I.length]]); I.splice(best, 1); }
  T.push(I); return T; }
function fill(o, L) { // then split long edges, both sides of an edge at once, so the surface can curve without cracks
  const P = o.map(q => q.slice()); let T = ears(o);
  for (let it = 0; it < 7; it++) { const cut = new Map(), M = (a, b) => { const k = a < b ? a * 1e5 + b : b * 1e5 + a; if (cut.has(k)) return cut.get(k); let r = -1; if (Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]) > L) { r = P.length; P.push([(P[a][0] + P[b][0]) / 2, (P[a][1] + P[b][1]) / 2]); } cut.set(k, r); return r; }, N = []; let any = false;
    for (const t of T) { const m = [M(t[0], t[1]), M(t[1], t[2]), M(t[2], t[0])], n = m.filter(q => q >= 0).length; if (!n) { N.push(t); continue; } any = true; if (n == 3) { N.push([t[0], m[0], m[2]], [m[0], t[1], m[1]], [m[2], m[1], t[2]], m); continue; }
      let r = 0; while (n == 1 ? m[r] < 0 : m[r] >= 0) r++; const [a, b, c] = [t[r], t[(r + 1) % 3], t[(r + 2) % 3]]; if (n == 1) N.push([a, m[r], c], [m[r], b, c]); else { const q = m[(r + 1) % 3], s = m[(r + 2) % 3]; N.push([a, b, q], [a, q, s], [s, q, c]); } }
    T = N; if (!any) break; }
  return { P, T }; }
// a curved plate with a beveled edge: h is how far it stands off the head, th how thick it is
function slab(m, o, h, th, bev, back = true) {
  const L = .075, outer = dense(o, L), inner = inset(outer, bev), { P, T } = fill(inner, L), top = P.map(q => lift(q, h)), rim = inner.map((q, i) => top[i].p); for (const [a, b, c] of T) m.tri(top[a].p, top[b].p, top[c].p, top[a].n, top[b].n, top[c].n);
  const mid = outer.map(q => lift(q, h - bev * .8).p), low = inner.map(q => lift(q, h - th)); if (back) for (const [a, b, c] of T) { const q = [P[a], P[c], P[b]].map(z => lift(z, h - th)); m.tri(q[0].p, q[1].p, q[2].p, ...q.map(z => mul(z.n, -1))); }
  for (let i = 0; i < outer.length; i++) { const j = (i + 1) % outer.length; m.quad(mid[i], mid[j], rim[j], rim[i]).quad(low[i].p, low[j].p, mid[j], mid[i]); } return { rim, low: low.map(q => q.p) }; }
// ---------- simple solids, all standing on the y axis ----------
const spin = (r, y, n) => [...Array(n)].map((_, i) => [r * Math.cos(i / n * TAU), y, r * Math.sin(i / n * TAU)]);
function cyl(r0, r1, h, n = 24, open) { const m = new Mesh(), a = spin(r0, h / 2, n), b = spin(r1, -h / 2, n); for (let i = 0; i < n; i++) { const j = (i + 1) % n, u = norm([a[i][0], 0, a[i][2]]), v = norm([a[j][0], 0, a[j][2]]); m.quad(b[i], b[j], a[j], a[i], [u, v, v, u]); if (!open) { m.tri([0, h / 2, 0], a[i], a[j], [0, 1, 0], [0, 1, 0], [0, 1, 0]); m.tri([0, -h / 2, 0], b[i], b[j], [0, -1, 0], [0, -1, 0], [0, -1, 0]); } } return m; }
const torus = (R, r, n = 40, s = 6) => new Mesh().tube(spin(R, 0, n), r, true, s);
function box(w, h, d) { const m = new Mesh(), P = (x, y, z) => [x * w / 2, y * h / 2, z * d / 2]; for (const [a, b, c] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) for (const s of [-1, 1]) { const q = (u, v) => { const o = [0, 0, 0]; o[a] = s; o[b] = u; o[c] = v; return P(...o); }; m.quad(q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)); } return m; }
function rod(p, r, n = 30, s = 5) { const at = i => p[Math.max(0, Math.min(p.length - 1, i))], c = [...Array(n + 1)].map((_, k) => { const u = k / n * (p.length - 1), i = Math.min(p.length - 2, Math.floor(u)), f = u - i, [a, b, d, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; return b.map((x, j) => .5 * (2 * x + (d[j] - a[j]) * f + (2 * a[j] - 5 * x + 4 * d[j] - e[j]) * f * f + (3 * x - a[j] - 3 * d[j] + e[j]) * f ** 3)); }); return new Mesh().tube(c, r, false, s); }
function gear(R, ri, n, w, spokes = 0) { const m = new Mesh(), T = n * 4, o = i => { const a = i / T * TAU, r = i % 4 < 2 ? R : R * (1 - 2 / n); return [r * Math.cos(a), r * Math.sin(a)]; }, q = i => { const a = i / T * TAU; return [ri * Math.cos(a), ri * Math.sin(a)]; }, P = ([x, z], y) => [x, y * w / 2, z];
  for (let i = 0; i < T; i++) { const a = o(i), b = o((i + 1) % T), c = q((i + 1) % T), d = q(i); for (const y of [1, -1]) { const N = [0, y, 0]; m.quad(P(a, y), P(b, y), P(c, y), P(d, y), [N, N, N, N]); } m.quad(P(a, -1), P(b, -1), P(b, 1), P(a, 1)); m.quad(P(d, -1), P(c, -1), P(c, 1), P(d, 1)); }
  if (spokes) { m.v.push(...cyl(R * .24, R * .24, w * 1.3, 14).v); for (let i = 0; i < spokes; i++) m.v.push(...moved(box(ri, w * .7, R * .13), [ri / 2, 0, 0], null, i / spokes * TAU).v); } return m; }
function moved(m, p, dir, turn = 0) { const q = dir ? qfrom([0, 1, 0], dir) : [0, 0, 0, 1], a = qaxis([0, 1, 0], -turn), o = new Mesh(), v = m.v, f = x => qrot(q, turn ? qrot(a, x) : x); for (let i = 0; i < v.length; i += 6) o.v.push(...add(f([v[i], v[i + 1], v[i + 2]]), p), ...f([v[i + 3], v[i + 4], v[i + 5]])); return o; }
// pack meshes into one: normals grow to 1, 2, 3... for the material, and positions shrink to meters
function pack(L) { const n = L.reduce((s, [m]) => s + m.v.length, 0), d = new Float32Array(n); let o = 0; for (const [m, id] of L) { const v = m.v; for (let i = 0; i < v.length; i += 6) { const l = Math.hypot(v[i + 3], v[i + 4], v[i + 5]) || 1; for (let k = 0; k < 3; k++) { d[o + i + k] = v[i + k] * K; d[o + i + 3 + k] = v[i + 3 + k] / l * id; } } o += v.length; } return { data: d }; }
const meters = m => { const o = new Mesh(), v = m.v; for (let i = 0; i < v.length; i += 6) o.v.push(v[i] * K, v[i + 1] * K, v[i + 2] * K, v[i + 3], v[i + 4], v[i + 5]); return o; };

// ---------- the plates: name, outline, height, thickness, raised inner panel (0 is none), one each side?, where it goes when opened ----------
const PLATES = [
  ['Crest', [fx(-.05, .15), fx(.05, .15), fx(.09, .5), fx(.09, .92), fx(-.09, .92), fx(-.09, .5)], .06, .06, .03, 0, [0, 1, -.25]],
  ['forehead', [fx(.055, .15), fx(.2, .17), fx(.55, .37), [60, .44], [58, .92], fx(.095, .92), fx(.095, .5)], .035, .05, .06, 1, [.72, .5, .3]],
  ['temple', [[58, .37], [61, .44], [59, .92], [108, .92], [108, .17], [72, .03], [65, .2]], .03, .05, .07, 1, [1.05, .3, 0]],
  ['cheek', [fx(.11, 0), fx(.26, -.12), fx(.5, -.05), [64, .16], [70, .01], [73, -.27], fx(.43, -.4), fx(.2, -.34), fx(.085, -.24)], .04, .055, .05, 1, [.78, -.06, .52]],
  ['Nose', [fx(-.05, .14), fx(.05, .14), fx(.1, .01), fx(.075, -.23), fx(.03, -.3), fx(-.03, -.3), fx(-.075, -.23), fx(-.1, .01)], .045, .05, .035, 0, [0, 1.12, .3]],
  ['jaw', [[75, -.29], [73, .01], [108, .15], [113, -.35], [104, -.64], [66, -.72], fx(.38, -.66), fx(.445, -.42)], .045, .06, .06, 1, [.95, -.42, .12]],
  ['Chin cup', [fx(-.13, -.7), fx(.13, -.7), fx(.24, -.68), [58, -.7], [70, -.755], [62, -.94], [-62, -.94], [-70, -.755], [-58, -.7], fx(-.24, -.68)], .055, .075, .035, 0, [.12, .45, .72]],
  ['back plate', [[110, .92], [110, .17], [178.6, .1], [178.6, .92]], .03, .05, .08, 1, [1, .62, -.7]],
  ['nape', [[110, .13], [115, -.35], [118, -.76], [178.6, -.76], [178.6, .06]], .035, .05, .07, 1, [1, -.3, -.75]],
];
const SLATS = [[fx(.02, -.34), fx(.075, -.27), fx(.2, -.375), fx(.42, -.435), fx(.41, -.49), fx(.2, -.44), fx(.02, -.41)], [fx(.02, -.43), fx(.2, -.46), fx(.4, -.51), fx(.385, -.57), fx(.2, -.54), fx(.02, -.52)], [fx(.02, -.54), fx(.2, -.56), fx(.38, -.59), fx(.36, -.65), fx(.2, -.66), fx(.02, -.67)]];
const EYES = { 'Eye frames': .27, 'Left lens': .42, 'Right lens': .42, 'Left eyelids': .58, 'Right eyelids': .58 };
function part(name, off, L, small) { // L: [mesh, material]. subs are what the Fabricator and the pickers use, big is what this room draws
  const solid = new Mesh(), line = new Mesh(); for (const [m, id] of L) (id == MAT.line ? line : solid).v.push(...m.v); const s = meters(solid), v = s.v, n = v.length / 6, step = Math.max(1, Math.floor(n / 150)), pts = [], lo = [9, 9, 9], hi = [-9, -9, -9];
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], v[i * 6 + k]); hi[k] = Math.max(hi[k], v[i * 6 + k]); } for (let i = 0; i < n; i += step) pts.push([v[i * 6], v[i * 6 + 1], v[i * 6 + 2]]);
  return { name, off: mul(off, K), small: !!small, subs: [{ m: s, look: 'solid' }, { m: meters(line), look: 'line' }], big: pack(L), pts, lo, hi, c: mul(add(lo, hi), .5) }; }
let made = null;
export function buildBigMask() { if (made) return made; const parts = [];
  const plate = (name, polys, h, th, ins, off) => { const armor = new Mesh(), trim = new Mesh(), line = new Mesh(); for (const o of polys.map(flatten)) { line.tube(slab(armor, o, h, th, .008).rim, .0022, true, 4);
      if (ins) { const q = inset(o, ins), r = slab(trim, q, h + .013, .016, .007, false), u = slab(trim, q, h - th - .001, .014, .006, false); line.tube(u.rim.map((p, i) => mix2(p, u.low[i], 1.15)), .0018, true, 4); for (const b of inset(o, ins * .5)) { const s = lift(b, h + .004); trim.v.push(...moved(cyl(.011, .011, .012, 6), s.p, s.n).v); } } }
    parts.push(part(name, off, [[armor, MAT.armor], [trim, MAT.trim], [line, MAT.line]])); }, mir = o => o.map(([a, v]) => [-a, v]);
  for (const [name, o, h, th, ins, both, off] of PLATES) { if (!both) plate(name, [o], h, th, ins, off); else { plate('Left ' + name, [o], h, th, ins, off); plate('Right ' + name, [mir(o)], h, th, ins, [-off[0], off[1], off[2]]); } }
  for (const s of [1, -1]) plate((s > 0 ? 'Left' : 'Right') + ' vents', SLATS.map(o => s > 0 ? o : mir(o)), .05, .03, 0, [.36 * s, -.22, .55]);
  { const up = [0, .955, -.03], trim = new Mesh(); for (let i = 0; i < 3; i++) trim.v.push(...moved(torus(.05 + i * .042, .008, 32), [0, .98, -.03]).v); parts.push(part('Crown cap', [0, .62, -.35], [[moved(cyl(.17, .235, .045, 40), up), MAT.armor], [trim, MAT.trim], [moved(torus(.17, .003, 48, 4), [0, .979, -.03]), MAT.line]])); }
  // eyes come straight from the workshop's own mask
  for (const p of buildMask()) { if (!(p.name in EYES)) continue; const s = /Left/.test(p.name) ? 1 : /Right/.test(p.name) ? -1 : 0, id = l => l == 'line' ? MAT.line : MAT.steel; parts.push({ ...p, small: false, off: mul([.06 * s, .06, EYES[p.name]], K), lens: /lens/.test(p.name), subs: p.subs, eye: p.subs.map(q => ({ lid: q.lid || 0, m: { data: repaint(q.m.v, id(q.look)) } })) }); const o = parts[parts.length - 1], v = p.subs.flatMap(q => q.look == 'line' ? [] : q.m.v); o.lo = [9, 9, 9]; o.hi = [-9, -9, -9]; for (let i = 0; i < v.length; i += 6) for (let k = 0; k < 3; k++) { o.lo[k] = Math.min(o.lo[k], v[i + k]); o.hi[k] = Math.max(o.hi[k], v[i + k]); } }
  return made = parts; }
const mix2 = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), repaint = (v, id) => { const d = new Float32Array(v); for (let i = 3; i < d.length; i += 6) for (let k = 0; k < 3; k++) d[i + k] *= id; return d; };

// ---------- what's inside: a frame, a power cell, cables and boards, and the pieces that move ----------
let core = null;
export function buildCore() { if (core) return core; const L = [], put = (m, id, p = [0, 0, 0], dir) => L.push([moved(m, p, dir), id]), rib = (u, v, h = -.1) => surf(u * D, v, h); let s = 5; const R = () => (s = s * 16807 % 2147483647) / 2147483647, { steel, dark, copper, lit } = MAT;
  for (const u of [-150, -118, -84, -52, -20, 20, 52, 84, 118, 150, 180]) { const lo = Math.abs(u) < 60 ? .3 : -.7; L.push([rod([...Array(9)].map((_, i) => rib(u, lo + (.9 - lo) * i / 8).p), .013, 16), steel]); for (const v of [.45, .72, -.1, -.5]) if (v > lo) { const q = rib(u, v, -.085); put(cyl(.026, .026, .03, 10), dark, q.p, q.n); put(cyl(.012, .012, .04, 6), copper, q.p, q.n); } }
  for (const [v, a, b, r] of [[.45, -180, 180, .017], [.72, -180, 180, .014], [-.1, 84, 276, .015], [-.5, 84, 276, .016]]) L.push([new Mesh().tube([...Array(49)].map((_, i) => rib(a + (b - a) * i / 48, v).p), r, false, 5), steel]);
  { const N = (r, y) => spin(r, y, 48).map(([x, h, z]) => [x, h, z * 1.25 - .08]); L.push([new Mesh().tube(N(.3, -.9), .035, true, 8), dark], [new Mesh().tube(N(.262, -.885), .006, true, 4), lit]); }
  for (let i = 0; i < 9; i++) { const y = -.42 + i * .085, r = .15 - .012 * Math.abs(i - 4); put(cyl(r, r, .056, 24), i % 2 ? steel : dark, [0, y, -.25]); put(cyl(r * .86, r * .86, .03, 24, true), lit, [0, y + .042, -.25]); }
  for (let i = 0; i < 13; i++) put(box(.008, .5, .15), copper, [-.18 + i * .03, .12, -.62 + .009 * Math.abs(i - 6)]); for (const y of [-.05, .28]) put(box(.42, .02, .03), steel, [0, y, -.6]);
  for (const m of [1, -1]) for (let i = 0; i < 7; i++) L.push([rod([[m * (.05 + .03 * i), .52 + .1 * R(), .3 + .1 * R()], [m * (.3 + .1 * R()), .3 * R(), -.1 + .2 * R()], [m * (.42 + .05 * R()), -.25 - .1 * R(), -.1 + .15 * R()], [m * (.16 + .1 * R()), -.86, -.1 + .1 * R()]], .008 + .006 * R(), 24), i % 3 ? dark : i % 2 ? copper : steel]);
  put(box(.72, .46, .012), dark, [0, .57, .185]); for (let i = 0; i < 26; i++) put(box(.03 + .05 * R(), .03 + .05 * R(), .02), i % 5 ? dark : steel, [-.3 + .6 * R(), .38 + .36 * R(), .2]); for (let i = 0; i < 18; i++) { const h = R() > .5; put(box(h ? .12 : .004, h ? .004 : .12, .006), lit, [-.3 + .6 * R(), .36 + .4 * R(), .212]); }
  const mv = [], mover = (id, side, p, dir, M, o = {}) => mv.push({ id, side, p: mul(p, K), q: qfrom([0, 1, 0], norm(dir)), m: pack(M), spin: 0, ...o });
  const blade = (() => { const m = new Mesh(), P = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * 1.25; P.push([[.112 * Math.cos(a), .112 * Math.sin(a)], (t => { const u = 1 - t; return [u * u * .112 + 2 * u * t * .03 + t * t * .112 * Math.cos(1.25), 2 * u * t * .06 + t * t * .112 * Math.sin(1.25)]; })(i / 10)]); } for (let i = 0; i < 10; i++) { const [a, b] = P[i], [c, d] = P[i + 1], f = ([x, z]) => [x, 0, z], N = [0, 1, 0]; m.quad(f(a), f(c), f(d), f(b), [N, N, N, N]); } return m; })();
  for (const m of [1, -1]) { const e = face(m * .35, .1), dir = norm([m * .32, .02, 1]), p = add(e, mul(dir, -.16)), q = add(p, mul(dir, -.03));
    mover('eye', m, p, dir, [[cyl(.145, .165, .1, 32, true), steel], [moved(cyl(.115, .13, .16, 32, true), [0, .02, 0]), steel], [moved(cyl(.16, .12, .06, 32), [0, -.08, 0]), dark], [moved(torus(.128, .005, 40), [0, .1, 0]), lit]]);
    mover('ring', m, q, dir, [[gear(.19, .15, 40, .03), copper]], { spin: .9 * m }); mover('pin', m, add(q, [m * .175, .155, -.055]), dir, [[gear(.05, .012, 11, .035), steel]], { spin: -.9 * m * 40 / 11 }); for (let k = 0; k < 7; k++) mover('blade', m, add(p, mul(dir, .06)), dir, [[blade, dark]], { k });
    [[0, .28, .11, 24], [.155, .33, .055, 12], [.02, .455, .072, 16], [-.12, .2, .05, 11]].forEach(([z, y, r, n], i) => mover('gear', m, [m * .5, y, z], [m, 0, 0], [[gear(r, r * .74, n, .035, 5), i % 2 ? steel : copper]], { spin: (i ? -1 : 1) * m * .7 * 24 / n }));
    const fan = new Mesh(); for (let i = 0; i < 9; i++) fan.v.push(...moved(tilt(box(.075, .004, .03), .6), [.055 * Math.cos(i / 9 * TAU), 0, .055 * Math.sin(i / 9 * TAU)], null, -i / 9 * TAU).v); mover('fan', m, [m * .16, -.5, .42], [m * .4, 0, 1], [[fan, steel], [cyl(.022, .022, .03, 12), steel], [torus(.105, .011, 32), dark]], { spin: 9 * m }); }
  return core = { still: pack(L), moving: mv, eye: [1, -1].map(m => mul([m * .4, .11, .5], K)), piston: pack([[cyl(1, 1, 1, 14), dark]]), shaft: pack([[cyl(1, 1, 1, 12), steel]]) }; }
export { cyl, box, gear, torus, moved, rod, pack }; // the Fabricator and the web lab are built from the same solids
const tilt = (m, a) => { const q = qaxis([1, 0, 0], a), o = new Mesh(), v = m.v; for (let i = 0; i < v.length; i += 6) o.v.push(...qrot(q, [v[i], v[i + 1], v[i + 2]]), ...qrot(q, [v[i + 3], v[i + 4], v[i + 5]])); return o; };
