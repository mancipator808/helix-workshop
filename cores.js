// The parts that go inside the weapons you make: an ion core, a frost nozzle, an arc coil and a nova ring. Each comes apart in five on the manufacturing bench,
// built the same way as the gauntlet and chest plate (see pieces.js). Meters, y up, centered, about the size of an orange.
import { Mesh } from './shapes.js?v=77'; import { add, mul } from './math.js?v=77'; import { T, part, finish, solid, line, hot } from './pieces.js?v=77';
const TAU = Math.PI * 2, S = m => ({ m, look: 'solid' });
const lathe = (prof, n = 36, c = [0, 0, 0], m = new Mesh()) => m.grid(prof.map(([r, y]) => T(n - 1, i => i * (n - 1)).map(j => { const w = j / n * TAU; return [c[0] + r * Math.cos(w), c[1] + y, c[2] + r * Math.sin(w)]; })), true);
const ring = (r, w, y, m = new Mesh(), n = 48) => m.tube([...Array(n)].map((_, i) => [r * Math.cos(i / n * TAU), y, r * Math.sin(i / n * TAU)]), w, true, 8);
const ball = (c, r, m = new Mesh()) => lathe(T(9, u => [Math.max(.0001, Math.sin(u * Math.PI)) * r, -Math.cos(u * Math.PI) * r]), 20, c, m), rod = (a, b, r, m = new Mesh()) => m.tube([a, b], r, false, 10), round = (n, f) => { for (let i = 0; i < n; i++) { const w = i / n * TAU; f([Math.cos(w), 0, Math.sin(w)], w, i); } };
// a bright ball held in a cage of ribs, with a ring round its waist
function ion() { const P = [], m = () => new Mesh();
  part(P, 'Ion chamber', [0, 0, 0], [{ m: ball([0, 0, 0], .021), look: 'line' }, S(ring(.0245, .0022, .009)), S(ring(.0245, .0022, -.009))], true);
  for (const s of [1, -1]) { const cap = lathe([[.0002, .057], [.012, .057], [.017, .053], [.027, .044], [.03, .037], [.027, .034], [.0002, .034]].map(([r, y]) => [r, y * s])), l = ring(.0205, .0009, s * .0502); part(P, s > 0 ? 'Top cap' : 'Lower cap', [0, s * 1.1, 0], [S(cap), line(l), hot(ring(.0085, .0014, s * .0575))]); }
  const ribs = m(), rl = m(); round(6, d => { const at = (u, r) => { const a = (u - .5) * 2.1; return add(mul(d, r * Math.cos(a) + .004), [0, r * 1.03 * Math.sin(a), 0]); }; ribs.tube(T(14, u => at(u, .042)), .0036, false, 8); rl.tube(T(10, u => at(.2 + .6 * u, .0462)), .0006, false, 5); }); part(P, 'Rib cage', [1.4, 0, 0], [S(ribs), line(rl)]);
  const belt = lathe([[.0465, -.007], [.052, -.007], [.0545, -.004], [.0545, .004], [.052, .007], [.0465, .007], [.0465, -.007]], 48), studs = m(); round(8, d => ball(mul(d, .055), .0042, studs)); part(P, 'Contact belt', [0, 0, 1.5], [S(belt), S(studs), line(ring(.0549, .0008, 0))]);
  return finish(P); }
// a finned tank that narrows to a throat and opens out again
function frost() { const P = [], m = () => new Mesh();
  part(P, 'Cold tank', [0, -1.2, 0], [S(lathe([[.0002, -.06], [.018, -.06], [.026, -.055], [.029, -.047], [.029, -.012], [.024, -.004], [.0002, -.004]])), line(ring(.0294, .0009, -.047)), line(ring(.0294, .0009, -.013))]);
  const fins = m(); for (let i = 0; i < 5; i++) lathe([[.029, -.0425 + i * .0065], [.0385, -.042 + i * .0065], [.0385, -.0405 + i * .0065], [.029, -.04 + i * .0065]], 40, [0, 0, 0], fins); part(P, 'Cooling fins', [1.4, -.2, 0], [S(fins), hot(ring(.0388, .0007, -.0282))]);
  part(P, 'Throat', [0, .3, 0], [S(lathe([[.022, -.004], [.022, .004], [.014, .013], [.0115, .02], [.0125, .026], [.0002, .026]])), line(ring(.0125, .0012, .0185))]);
  part(P, 'Bell', [0, 1.3, 0], [S(lathe([[.0125, .024], [.015, .034], [.0215, .047], [.0305, .058], [.0322, .0605], [.029, .0595], [.0195, .0475], [.0125, .035], [.0105, .026]], 44)), line(ring(.0318, .0011, .0608)), line(ring(.0225, .0007, .047))]);
  const v = m(), vl = m(); round(3, d => { rod(add(mul(d, .024), [0, .001, 0]), add(mul(d, .0315), [0, .013, 0]), .0032, v); rod(add(mul(d, .0315), [0, .013, 0]), add(mul(d, .0175), [0, .029, 0]), .0032, v); ball(add(mul(d, .0322), [0, .013, 0]), .0052, v); ball(add(mul(d, .0375), [0, .013, 0]), .0021, vl); }); part(P, 'Feed valves', [0, .1, 1.5], [S(v), line(vl)], true);
  return finish(P); }
// a tall winding under a fat ring, with two horns for the spark to jump between
function arc() { const P = [], m = () => new Mesh();
  part(P, 'Base plate', [0, -1.2, 0], [S(lathe([[.0002, -.056], [.036, -.056], [.04, -.053], [.04, -.047], [.034, -.043], [.0002, -.043]], 44)), line(ring(.0402, .0009, -.05))]);
  part(P, 'Coil post', [0, -.3, -1.3], [S(lathe([[.0002, -.045], [.0125, -.045], [.0125, .026], [.0002, .026]], 28)), line(ring(.0128, .0008, .024))]);
  const w = m().tube(T(330, u => { const g = u * 15 * TAU; return [.0195 * Math.cos(g), -.038 + .058 * u, .0195 * Math.sin(g)]; }), .0016, false, 6), st = m(); round(4, d => rod(add(mul(d, .0235), [0, -.043, 0]), add(mul(d, .0235), [0, .025, 0]), .0019, st)); part(P, 'Winding', [1.5, -.2, 0], [S(st), hot(w)]);
  part(P, 'Crown ring', [0, .9, 0], [S(ring(.0255, .0088, .0345, m(), 44)), S(lathe([[.0002, .026], [.021, .029], [.021, .038], [.0002, .041]], 32)), line(ring(.0344, .0008, .0345))]);
  const h = m(), tip = m(); for (const s of [1, -1]) { h.tube(T(12, u => [s * (.008 + .019 * Math.sin(u * Math.PI * .92)), .04 + .0215 * u, 0]), .0027, false, 8); ball([s * .0128, .0625, 0], .0034, tip); } part(P, 'Spark horns', [0, 1.7, 0], [S(h), line(tip)], true);
  return finish(P); }
// a flat ring of petals round a lens
function nova() { const P = [], m = () => new Mesh();
  part(P, 'Back ring', [0, 0, -1.2], [S(lathe([[.044, -.013], [.055, -.013], [.0575, -.009], [.0575, .001], [.054, .004], [.044, .004], [.044, -.013]], 56)), line(ring(.0578, .0009, -.004))]);
  const pet = m(), pl = m(); round(8, d => { const t = [-d[2], 0, d[0]], at = (r, x, y) => add(add(mul(d, r), mul(t, x)), [0, y, 0]), F = (u, v) => at(.0265 + .024 * u, (v - .5) * (.012 + .013 * u), .005 + .0065 * Math.sin(u * Math.PI) + .0015 * (1 - (2 * v - 1) ** 2)); pet.grid(T(8, u => T(6, v => F(u, 1 - v)))); pet.grid(T(2, u => T(2, v => at(.0265 + .024 * u, (v - .5) * (.012 + .013 * u), .004)))); pl.tube(T(6, u => at(.031 + .015 * u, 0, .0072 + .0065 * Math.sin((.19 + .62 * u) * Math.PI))), .0007, false, 5); }); part(P, 'Petals', [0, 1.3, 0], [S(pet), line(pl)]);
  part(P, 'Focus ring', [1.2, .5, 0], [S(lathe([[.0195, -.009], [.0255, -.009], [.027, -.004], [.0255, .009], [.022, .0115], [.0195, .009], [.0195, -.009]], 44)), line(ring(.0222, .0009, .0117))]);
  part(P, 'Lens', [0, 1.9, .8], [{ m: lathe([[.019, .003], [.0175, .008], [.0125, .0125], [.006, .0148], [.0002, .0155]], 32), look: 'glass' }, S(lathe([[.0002, -.006], [.019, -.006], [.019, .003]], 32)), hot(ring(.0105, .0012, .0138))], true);
  const c = m(), cl = m(); round(4, (d, w) => { rod(add(mul(d, .0255), [0, -.007, 0]), add(mul(d, .046), [0, -.007, 0]), .0036, c); ball(add(mul(d, .0585), [0, -.004, 0]), .0055, c); ball(add(mul(d, .0635), [0, -.004, 0]), .0019, cl); }); part(P, 'Clamps', [0, -1.2, .4], [S(c), line(cl)]);
  return finish(P, [.4, 1.02]); /* tipped up so its face shows on the bench */ }
export const CORES = { ioncore: ion, frostnozzle: frost, arccoil: arc, novaring: nova };
