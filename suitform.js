// The form and its plates as light, simple meshes, for the small suit on the hub.
// The Suit maker's own, detailed ones are in suitkit.js.
import { cl } from './math.js?v=78'; import { Mesh } from './shapes.js?v=78'; import { latheMesh } from './draw.js?v=78';
// ---------- the form's shape, in units of its height: feet at 0, top of the head at 1, facing you (+z) ----------
const TOR = [[.47, .072, .06, 0], [.5, .1, .068, -.004], [.53, .108, .072, -.006], [.57, .098, .066, -.003], [.61, .088, .062, 0], [.66, .096, .068, .004], [.71, .107, .075, .008], [.76, .112, .075, .008], [.795, .11, .066, .004], [.818, .096, .056, 0], [.835, .068, .046, 0], [.85, .043, .04, .002], [.875, .034, .036, .005], [.9, .032, .034, .007]];
const LEG = [[.53, .058, .056, -.004], [.5, .062, .057, -.002], [.45, .058, .057, 0], [.38, .05, .056, .002], [.31, .04, .055, .003], [.285, .037, .055, .004], [.25, .04, .054, 0], [.19, .037, .053, -.004], [.12, .028, .052, -.002], [.07, .022, .051, 0], [.04, .02, .05, 0]];
// smooth lookup in a table sorted by its first column (either direction)
function look(T, y) { const n = T.length, up = T[n - 1][0] > T[0][0]; let i = 0; while (i < n - 2 && (up ? y > T[i + 1][0] : y < T[i + 1][0])) i++; const a = T[Math.max(0, i - 1)], b = T[i], c = T[i + 1], d = T[Math.min(n - 1, i + 2)], u = cl((y - b[0]) / (c[0] - b[0])), u2 = u * u, u3 = u2 * u;
  return b.map((_, k) => k == 0 ? y : .5 * (2 * b[k] + (-a[k] + c[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u2 + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * u3)); }
const ring = (a, b, zo, y, n, w0 = 0, w1 = 6.2832, x0 = 0, open = false) => [...Array(open ? n + 1 : n)].map((_, j) => { const w = w0 + (w1 - w0) * j / n, c = Math.cos(w), s = Math.sin(w), p = .77; return [x0 + a * Math.sign(c) * Math.abs(c) ** p, y, b * Math.sign(s) * Math.abs(s) ** p + zo]; });
const span = (y0, y1, dy) => { const n = Math.max(1, Math.round(Math.abs(y1 - y0) / dy)); return [...Array(n + 1)].map((_, i) => y0 + (y1 - y0) * i / n); };
const tor = (y, o = 0, n = 36, w0, w1, open) => { const [, a, b, zo] = look(TOR, y); return ring(a + o, b + o, zo, y, n, w0, w1, 0, open); };
const leg = (s, y, o = 0, n = 22, w0, w1, open) => { const [, r, x, zo] = look(LEG, y); return ring(r + o, r * 1.06 + o, zo, y, n, w0, w1, s * x, open); };
let F; // meshes, built on first use
export function forms() { if (F) return F; F = {}; const M = () => new Mesh(), front = (s, a) => s > 0 ? [a, Math.PI - a] : [a, Math.PI - a];
  F.torso = M().grid(span(.47, .9, .008).map(y => tor(y)), true);
  F.legs = M(); for (const s of [1, -1]) F.legs.grid(span(.53, .04, .009).map(y => leg(s, y)), true);
  F.feet = M(); for (const s of [1, -1]) F.feet.grid([[-.036, .016, .04], [-.012, .023, .05], [.03, .026, .042], [.07, .025, .026], [.1, .019, .013], [.11, .006, .006]].map(([z, w, h]) => [...Array(16)].map((_, j) => { const a = j / 16 * 6.2832; return [s * .05 + w * Math.cos(a), h / 2 + h / 2 * Math.sin(a), z]; })), true);
  F.head = M().grid([...Array(17)].map((_, i) => { const v = -1 + 2 * i / 16, r = Math.sqrt(Math.max(0, 1 - v * v)), jaw = 1 - .24 * cl((-.05 - v) / .9); return [...Array(28)].map((_, j) => { const a = j / 28 * 6.2832; return [.051 * r * jaw * Math.cos(a), .935 + .069 * v, .057 * r * jaw * Math.sin(a) + .006 + .006 * (v < 0 ? -v : 0)]; }); }), true);
  F.upper = latheMesh([[.001, -.03], [.03, -.02], [.041, .03], [.043, .3], [.036, .7], [.031, .95], [.022, 1.02], [.001, 1.04]], 18);
  F.fore = latheMesh([[.001, -.03], [.028, -.02], [.031, .06], [.03, .35], [.024, .85], [.021, .98], [.001, 1.03]], 18);
  // plates
  const hel = M().grid([...Array(15)].map((_, i) => { const v = -.55 + 1.55 * i / 14, r = Math.sqrt(Math.max(0, 1 - Math.min(1, v) ** 2)); return [...Array(30)].map((_, j) => { const a = j / 30 * 6.2832; return [.064 * r * Math.cos(a), .94 + .079 * Math.min(1, v), .071 * r * Math.sin(a) + .007]; }); }), true);
  const visor = M().tube([...Array(25)].map((_, i) => { const a = -1.05 + 2.1 * i / 24; return [Math.sin(a) * .066, .942, Math.cos(a) * .073 + .007]; }), .0045, false, 6), crest = M().tube([...Array(16)].map((_, i) => { const f = -1.3 + 2.35 * i / 15; return [0, .94 + .082 * Math.cos(f), .007 + .074 * Math.sin(f)]; }), .0028, false, 5);
  F.plates = { helmet: [[hel, 'p'], [visor, 't'], [crest, 'p']] };
  const ch = M().grid(span(.655, .8, .009).map(y => tor(y, .009, 24, .32, Math.PI - .32, true))), che = M(); for (const y of [.655, .8]) che.tube(tor(y, .0105, 24, .32, Math.PI - .32, true), .0016); const hex = M().tube([...Array(6)].map((_, i) => { const a = i / 6 * 6.2832 + Math.PI / 6; return [Math.cos(a) * .016, .745 + Math.sin(a) * .016, look(TOR, .745)[2] + look(TOR, .745)[3] + .013]; }), .0022, true, 4);
  F.plates.chest = [[ch, 'p'], [che, 'l'], [hex, 'g']];
  const ab = M().grid(span(.565, .65, .008).map(y => tor(y, .007, 20, .62, Math.PI - .62, true))), gr = M(); for (const y of [.593, .621]) gr.tube(tor(y, .0085, 20, .62, Math.PI - .62, true), .0012); gr.tube(span(.565, .65, .01).map(y => [0, y, look(TOR, y)[2] + look(TOR, y)[3] + .0085]), .0012);
  const belt = M().tube(tor(.535, .011, 40), .0075, true, 6), buckle = M().grid([...Array(5)].map((_, i) => [...Array(5)].map((_, j) => [-.014 + .007 * j, .528 + .0035 * i, look(TOR, .535)[2] + look(TOR, .535)[3] + .02])));
  F.plates.core = [[ab, 'p'], [gr, 'l'], [belt, 'p'], [buckle, 't']];
  const dome = M().grid([...Array(8)].map((_, i) => { const u = i / 7 * Math.PI / 2; return [...Array(20)].map((_, j) => { const a = j / 20 * 6.2832; return [Math.sin(u) * Math.cos(a), Math.cos(u) * .72, Math.sin(u) * Math.sin(a)]; }); }), true), rim = M().tube(ring(1, 1, 0, 0, 40), .03, true, 4);
  F.dome = [[dome, 'p'], [rim, 'l']];
  F.bracer = [[latheMesh([[.036, .2], [.038, .28], [.035, .7], [.031, .86], [.029, .88]], 22), 'p'], [M().tube(ring(.034, .034, 0, .8, 30).map(([x, y, z]) => [x, y, z]), .003, true, 4), 't']];
  for (const [id, s] of [['lsn', 1], ['rsn', -1]]) { const sh = M().grid(span(.08, .27, .01).map(y => leg(s, y, .008, 16, .38, Math.PI - .38, true))), ke = M().tube(ring(.016, .016, 0, 0, 24).map(([x, y]) => { const [, r, xc, zo] = look(LEG, .292); return [s * xc + x, .292 + y, zo + r * 1.06 + .01]; }), .0028, true, 4), kc = M().grid([...Array(5)].map((_, i) => [...Array(16)].map((_, j) => { const a = j / 16 * 6.2832, r = .018 * Math.sin((i + .01) / 4 * Math.PI / 2), [, rl, xc, zo] = look(LEG, .292); return [s * xc + r * Math.cos(a), .292 + r * Math.sin(a), zo + rl * 1.06 + .006 + .006 * Math.cos((i + .01) / 4 * Math.PI / 2)]; })), true), se = M().tube(span(.08, .27, .01).map(y => leg(s, y, .0095, 2, Math.PI / 2, Math.PI / 2, true)[0]), .0014); F.plates[id] = [[sh, 'p'], [kc, 'p'], [ke, 't'], [se, 'l']]; }
  return F; }
