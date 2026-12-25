// Shapes for the wrist shooter: an original slim design. Forward is -z, up (away from your wrist) is +y. Meters.
import { Mesh } from './shapes.js?v=62'; import { spinneretParts } from './spinneret.js?v=62';
const turn = (m, prof, o = [0, 0, 0], n = 28, f = () => 1) => m.grid(prof.map(([r, z]) => [...Array(n)].map((_, i) => { const a = -i / n * 6.2832, k = r * f(a, z); return [o[0] + k * Math.cos(a), o[1] + k * Math.sin(a), o[2] + z]; })), true);
const loop = (m, r, z, o = [0, 0, 0], w = .0005, n = 36) => m.tube([...Array(n)].map((_, i) => { const a = i / n * 6.2832; return [o[0] + r * Math.cos(a), o[1] + r * Math.sin(a), o[2] + z]; }), w, true, 5);
const arc = (r, z, a0, a1, n = 40) => [...Array(n + 1)].map((_, i) => { const a = a0 + (a1 - a0) * i / n; return [r * 1.12 * Math.sin(a), -.029 + r * .86 * Math.cos(a), z]; });
export function buildGear() {
  const shell = new Mesh(), line = new Mesh(), hot = new Mesh(), band = new Mesh();
  // a low faceted housing that tapers toward the nozzle
  const sec = [[.036, .0135, .0095], [.03, .0165, .012], [-.012, .0165, .0125], [-.032, .0115, .0105], [-.037, .0085, .0085]], ring = ([z, w, h]) => [[-w, -.002], [-w * .92, h * .5], [-w * .45, h], [w * .45, h], [w * .92, h * .5], [w, -.002], [w * .7, -.006], [-w * .7, -.006]].map(([x, y]) => [x, y, z]);
  const S = sec.map(ring); for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < 8; j++) { const k = (j + 1) % 8; shell.quad(S[i][j], S[i][k], S[i + 1][k], S[i + 1][j]); } for (const [s, d] of [[S[0], 1], [S[4], -1]]) for (let j = 1; j < 7; j++) d > 0 ? shell.tri(s[0], s[j + 1], s[j]) : shell.tri(s[0], s[j], s[j + 1]);
  for (const j of [2, 3]) line.tube(S.map(s => s[j]), .0005); for (const i of [1, 2, 3]) line.tube(S[i].slice(0, 6), .0005); hot.tube([[-.004, .0135, .012], [-.004, .0135, -.008]], .0008).tube([[.004, .0135, .012], [.004, .0135, -.008]], .0008);
  for (const z of [.022, -.016]) { const A = arc(.0335, z - .006, -2.75, 2.75), B = arc(.0335, z + .006, -2.75, 2.75); band.grid([A, B]); line.tube(A, .0004).tube(B, .0004); }
  for (const x of [-.021, .021]) loop(line, .0078, -.02, [x, .002, 0]); // cartridge clips
  const N = {}, nz = (id, f) => { const s = new Mesh(), l = new Mesh(); turn(s, [[.0001, .004], [.0078, .004], [.0078, -.004], [.006, -.006]]); loop(l, .008, .001); f(s, l); N[id] = [{ m: s, look: 'solid' }, { m: l, look: 'line' }]; };
  nz('Round', (s, l) => { turn(s, [[.006, -.006], [.0036, -.02], [.0032, -.026], [.0016, -.026], [.0012, -.018]]); loop(l, .0033, -.026); });
  nz('Wide', (s, l) => { turn(s, [[.006, -.006], [.0052, -.014], [.0062, -.024], [.0042, -.024], [.002, -.012]]); loop(l, .0063, -.024); });
  nz('Ribbon', (s, l) => { const e = z => { const w = .0062 + (z + .006) * -.18, h = .006 - (z + .006) * -.22; return [...Array(20)].map((_, i) => { const a = -i / 20 * 6.2832; return [w * Math.cos(a), Math.max(.0011, h) * Math.sin(a), z]; }); }; s.grid([e(-.006), e(-.014), e(-.022), e(-.027)], true); l.tube(e(-.027), .0005, true); });
  nz('Star', (s, l) => { const f = (a, z) => z > -.008 ? 1 : 1 + .3 * Math.cos(a * 5); turn(s, [[.006, -.006], [.0046, -.014], [.004, -.026], [.0022, -.026]], undefined, 40, f); l.tube([...Array(50)].map((_, i) => { const a = i / 50 * 6.2832, r = .0041 * (1 + .3 * Math.cos(a * 5)); return [r * Math.cos(a), r * Math.sin(a), -.026]; }), .0004, true); });
  nz('Triple', (s, l) => { for (let i = 0; i < 3; i++) { const a = i * 2.0944 + 1.57, o = [.0032 * Math.cos(a), .0032 * Math.sin(a), 0]; turn(s, [[.0026, -.005], [.002, -.025], [.001, -.025]], o, 14); loop(l, .0021, -.025, o, .0004, 16); } });
  nz('Spray', (s, l) => { turn(s, [[.006, -.006], [.0068, -.013], [.0068, -.018], [.0001, -.019]]); loop(l, .0069, -.016); for (let i = 0; i < 7; i++) { const a = i * 1.0472, r = i ? .0042 : 0; loop(l, .0008, -.0192, [r * Math.cos(a), r * Math.sin(a), 0], .0003, 10); } });
  nz('Mixer', (s, l) => { turn(s, [[.006, -.006], [.0042, -.009], [.0042, -.034], [.0016, -.036]]); l.tube([...Array(60)].map((_, i) => { const a = i * .42; return [.0046 * Math.cos(a), .0046 * Math.sin(a), -.009 - i * .0004]; }), .0005); });
  N.Spinneret = spinneretParts();
  const C = {}; for (const [id, r, h] of [['Slim tube', .0052, .042], ['Syringe', .0068, .046], ['Spring', .0068, .046], ['Pump tank', .0092, .05]]) { const g = new Mesh(), f = new Mesh(), l = new Mesh(), s = new Mesh(); turn(g, [[.0001, h / 2], [r, h / 2], [r, -h / 2], [r * .4, -h / 2 - .004], [.0001, -h / 2 - .004]]); turn(f, [[.0001, h / 2 - .008], [r * .86, h / 2 - .008], [r * .86, -h / 2 + .001], [.0001, -h / 2 + .001]]); loop(l, r, h / 2); loop(l, r, -h / 2); turn(s, [[.0001, h / 2 + .004], [r * 1.12, h / 2 + .004], [r * 1.12, h / 2 - .003], [r, h / 2 - .003]]);
    if (id == 'Spring') l.tube([...Array(90)].map((_, i) => { const a = i * .5; return [r * 1.12 * Math.cos(a), r * 1.12 * Math.sin(a), h / 2 - i * .0005]; }), .0005); if (id == 'Pump tank') for (const z of [-.008, .004]) loop(l, r * 1.06, z); C[id] = { glass: g, fill: f, line: l, solid: s }; }
  return { body: [{ m: shell, look: 'solid' }, { m: band, look: 'band' }, { m: line, look: 'line' }, { m: hot, look: 'hot' }], N, C };
}
