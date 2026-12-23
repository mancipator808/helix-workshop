// Draws the Fabricator room: one compact machine over the dock, about the size of a desktop printer. Its gears turn the plate and the lead screws,
// the screws lift the carriage, and the three arms on the carriage print the piece. What isn't printed yet is a hologram. There are no panels:
// every readout is tied to the thing it describes (see fab.js for how the room behaves, and STYLE.md for why).
import { cl, add, sub, mul, dot, mix, norm, qmul, qaxis, qrot, qfrom, mat } from './math.js?v=54';
import { Mesh, K } from './shapes.js?v=54'; import { MAT, cyl, box, gear, torus, moved, rod, pack } from './bigmask.js?v=54'; import { PLATE } from './fab.js?v=54';
import { ICE, WHITE, BLUE, latheMesh, flexArm, grabMarks, miniSuit, ease2 } from './draw.js?v=54'; import { flat, cord, dotAt, metal, holo, whole, tag, word, ctrlTex } from './mfgdraw.js?v=54';
const AMBER = [1, .63, .25], MINT = [.44, .94, .63], CORAL = [1, .54, .48], FLAT = qaxis([1, 0, 0], -Math.PI / 2), TAU = Math.PI * 2, D2R = Math.PI / 180;
const C = { ice: '#8fe6ff', steel: '#8fb4c6', amber: '#ffa040', mint: '#6ff0a0', coral: '#ff8a7a' };
const HOTEDGE = [2.4, 1.05, .28, .007]; // the newest layers glow, then cool within 7 mm
const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0'), hm = m => m >= 60 ? Math.floor(m / 60) + ' h ' + Math.round(m % 60) + ' min' : Math.round(m) + ' min';
// ---------- the machine, in meters from the middle of the build plate. The front is left open so you can see in and reach in ----------
const R = PLATE.r, CR = PLATE.col, TOP = .275, DECK = -.1, COLS = [-90, 5, 175].map(a => a * D2R), BULL = .128, PIN = .041, SPOOL = [-.15, .18, -.19];
const ARMS = [-28, -90, -152].map(a => a * D2R);
const on = (r, a, y = 0) => [r * Math.cos(a), y, r * Math.sin(a)];
// a bar bent round from one side column, behind, to the other: w is how wide it is, h how tall
function shoe(r, w, h, a0, a1, n = 44) { const m = new Mesh(), sec = [[-1, -1], [1, -1], [1, 1], [-1, 1]], at = (i, k) => { const [x, y] = sec[k & 3]; return on(r + x * w / 2, a0 + (a1 - a0) * i / n, y * h / 2); }; for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) m.quad(at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)); for (const i of [0, n]) m.quad(at(i, 0), at(i, 1), at(i, 2), at(i, 3)); return m; }
const bend = (r, y, a0, a1, t, n = 44) => new Mesh().tube([...Array(n + 1)].map((_, i) => on(r, a0 + (a1 - a0) * i / n, y)), t, false, 5);
let built = null;
function machine() {
  if (built) return built; const { armor, trim, line, steel, dark, copper, lit } = MAT, A0 = 14 * D2R, A1 = -194 * D2R, still = [], car = [], plate = [];
  const L = (list, m, id, p = [0, 0, 0], dir) => list.push([moved(m, p, dir), id]);
  // deck and columns
  L(still, torus(CR, .006, 72, 8), steel, [0, DECK - .016, 0]); L(still, torus(CR - .012, .0014, 72, 4), lit, [0, DECK - .013, 0]); L(still, cyl(.03, .044, .022, 28), dark, [0, DECK - .016, 0]); L(still, cyl(.013, .013, .07, 20), steel, [0, -.055, 0]);
  for (let i = 0; i < 6; i++) { const a = (i * 60 + 30) * D2R; L(still, rod([on(.036, a, DECK - .017), on(CR - .004, a, DECK - .017)], .0032, 1, 6), dark); }
  for (const a of COLS) { const c = on(CR, a); L(still, cyl(.017, .02, .016, 24), dark, [c[0], DECK - .012, c[2]]); L(still, cyl(.0145, .0155, .02, 28), armor, [c[0], TOP + .006, c[2]]); L(still, torus(.0158, .0009, 28, 4), lit, [c[0], TOP, c[2]]); L(still, cyl(.008, .012, .005, 24), trim, [c[0], TOP + .0185, c[2]]);
    for (const s of [-1, 1]) { const g = on(CR, a + s * .1); L(still, cyl(.0028, .0028, TOP - DECK + .01, 10), steel, [g[0], (TOP + DECK) / 2, g[2]]); } }
  L(still, shoe(CR, .012, .007, A0, A1), dark, [0, TOP - .006, 0]); L(still, bend(CR - .0064, TOP - .006, A0, A1, .0008), line);
  // a ruler up the right column: a mark every 5 mm, longer every 5 cm
  for (let i = 0; i <= 30; i++) { const l = i % 10 ? i % 2 ? .005 : .008 : .015; L(still, box(l, .0007, .0007), line, add(on(CR - .019, COLS[1], i * .005), [-l / 2, 0, .004])); }
  // the plate: machined edge, heater coils and drive hub underneath
  L(plate, cyl(R - .003, R, .004, 72), dark, [0, -.002, 0]); L(plate, cyl(R, R - .006, .008, 72), trim, [0, -.008, 0]); L(plate, torus(R + .0004, .0008, 72, 4), lit, [0, -.004, 0]); L(plate, cyl(.034, .026, .022, 28), steel, [0, -.023, 0]);
  for (const r of [.05, .068, .086, .104]) L(plate, torus(r, .0028, 56, 6), copper, [0, -.0145, 0]); for (let i = 0; i < 12; i++) { const a = i * 30 * D2R; L(plate, rod([on(.03, a, -.019), on(R - .008, a, -.013)], .0016, 1, 5), steel); }
  // the carriage: a horseshoe on three nuts
  L(car, shoe(CR - .006, .021, .011, A0, A1), armor); L(car, bend(CR - .0168, 0, A0, A1, .0009), lit); L(car, bend(CR + .005, .0062, A0, A1, .0007), line); L(car, shoe(CR - .006, .009, .004, A0 - .1, A1 + .1), trim, [0, .0072, 0]);
  for (const a of COLS) { const c = on(CR, a); L(car, cyl(.0145, .0145, .026, 6), steel, c); L(car, torus(.0148, .001, 24, 4), lit, c); } for (const s of ARMS) L(car, cyl(.0115, .009, .016, 20), dark, on(CR - .012, s, -.008));
  // gears, screws and the spool of filament
  const screw = [[cyl(.005, .005, TOP - DECK - .02, 14), steel]], turns = 38; { const m = new Mesh(), n = turns * 9, h = TOP - DECK - .03; m.tube([...Array(n + 1)].map((_, i) => on(.0056, i / 9 * TAU, (i / n - .5) * h)), .0011, false, 4); screw.push([m, trim]); }
  // a gear with a raised lit rim and a hub, so it reads as a machined part from above
  const wheel = (r, n, w, hub, sp, body) => [[gear(r, r * .97 - r * .18, n, w), body], [moved(torus(r * .885, r * .012 + .0004, 48, 4), [0, w / 2, 0]), line], [cyl(hub, hub * 1.15, w * 1.7, 22), steel], [moved(torus(hub * .7, .0006, 22, 4), [0, w * .87, 0]), lit], ...[...Array(sp)].map((_, i) => [rod([on(hub, i * TAU / sp), on(r * .82, i * TAU / sp)], w * .3, 1, 6), trim])];
  const bull = wheel(BULL, 64, .008, .036, 6, armor), pin = wheel(PIN, 20, .011, .0115, 5, copper), idle = wheel(.03, 15, .011, .008, 4, copper);
  const sp = []; for (const y of [-.013, .013]) { sp.push([moved(gear(.045, .034, 60, .0024), [0, y, 0]), dark], [moved(torus(.0445, .0008, 48, 4), [0, y, 0]), line]); for (let i = 0; i < 5; i++) sp.push([moved(rod([on(.012, i * TAU / 5), on(.036, i * TAU / 5)], .0018, 1, 5), [0, y, 0]), steel]); } sp.push([cyl(.032, .032, .024, 40), copper], [cyl(.0125, .0125, .034, 20), steel]); for (let i = 0; i < 7; i++) sp.push([moved(torus(.032, .0016, 40, 4), [0, (i - 3) * .0034, 0]), copper]);
  const roll = [[cyl(.0105, .0105, .084, 16), dark]]; for (let i = 0; i < 7; i++) roll.push([moved(gear(.0185, .0095, 9, .006), [0, (i - 3) * .012, 0], null, i * .24), i % 2 ? dark : armor]);
  const P = m => pack(m); // pack() shrinks by K, so everything here is drawn at 1 / K
  return built = { still: P(still), plate: P(plate), car: P(car), screw: P(screw), bull: P(bull), pin: P(pin), idle: P(idle), spool: P(sp), roll: P(roll), arc: null };
}

const plateTex = D => D.paint('fabplate', 1024, 1024, (g, w) => { const c = w / 2; g.translate(c, c); g.strokeStyle = 'rgba(143,230,255,.2)'; g.lineWidth = 2; g.save(); g.beginPath(); g.arc(0, 0, 470, 0, TAU); g.clip(); for (let i = -13; i <= 13; i++) { g.globalAlpha = i % 5 ? .55 : 1; g.beginPath(); g.moveTo(i * 37.9, -c); g.lineTo(i * 37.9, c); g.moveTo(-c, i * 37.9); g.lineTo(c, i * 37.9); g.stroke(); } g.restore(); g.globalAlpha = 1; g.strokeStyle = 'rgba(143,230,255,.75)'; for (const [r, l] of [[472, 4], [240, 2]]) { g.lineWidth = l; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); } for (let i = 0; i < 72; i++) { const a = i * 5 * D2R, l = i % 6 ? 12 : 28; g.lineWidth = i % 6 ? 2 : 4; g.beginPath(); g.moveTo(Math.cos(a) * 466, Math.sin(a) * 466); g.lineTo(Math.cos(a) * (466 - l), Math.sin(a) * (466 - l)); g.stroke(); } });
// how much is done, as a run of marks round the plate
const marks = D => D.fabMarks || (D.fabMarks = { data: new Float32Array([...Array(100)].flatMap((_, i) => { const a = (90 + 3.6 * i) * D2R, b = a + .034, N = [0, 1, 0], p = (r, x) => [...on(r, x), ...N]; return [...p(.142, a), ...p(.148, a), ...p(.148, b), ...p(.142, a), ...p(.148, b), ...p(.142, b)]; })) });
function ring(D, M, col, a, from, to) { const m = marks(D), n = Math.round(cl(to) * 100) - Math.round(cl(from) * 100); if (n <= 0) return; flat(D, EMPTY, M, col, a); D.gl.bindVertexArray(D.vao(m).v); D.gl.drawArrays(D.gl.TRIANGLES, Math.round(cl(from) * 100) * 6, n * 6); }
const EMPTY = { data: new Float32Array(18) };
// ---------- a printed piece, solid all the way through ----------
const center = x => mul(add(x.lo, x.hi), .5);
function solid(D, W, o, k, a) { const x = W.fab.bounds(o.piece), s = x.s * o.s * k, M = mat(sub(o.p, qrot(o.q, mul(center(x), s))), o.q, s); metal(D, whole(D, W, o.piece), M, a); return { x, s }; }
// ---------- the scrap bin: a cup with two toothed rollers that chew up whatever you drop in ----------
export function scrapBin(D, W, k) {
  const yaw = 2 * Math.atan2(W.dock.q[1], W.dock.q[3]), yw = [Math.cos(yaw), Math.sin(yaw)], F = W.fab, gl = D.gl, t = D.t, I = machine(), B = F.bin, up = qmul(B.q, FLAT), hot = F.binHot ? 1 : 0, g = F.gone, u = g ? cl(g.t / 1.2) : 1, dt = cl(t - (F.binAt ?? t), 0, .05); F.binAt = t; F.binK = (F.binK || 0) + (hot - (F.binK || 0)) * (1 - Math.exp(-dt * 12)); const h = F.binK, run = Math.max(h, g ? 1 - u : 0); F.binTurn = (F.binTurn || 0) + dt * (.35 + 9 * run);
  const col = mix(ICE, CORAL, h), H = .11, rt = .06, cup = D.fabCup || (D.fabCup = packCup());
  metal(D, cup, mat(B.p, B.q, k / K), { yw, ln: mix([.56, .9, 1], [1.3, .55, .45], h) }); for (const s of [-1, 1]) metal(D, I.roll, mat(add(B.p, qrot(B.q, [s * .0165, .088, 0])), qmul(qmul(B.q, qaxis([1, 0, 0], Math.PI / 2)), qaxis([0, 1, 0], -s * F.binTurn)), k / K), { yw, hi: .3 * run });
  if (g && u < 1) { const e = u * u * (3 - 2 * u), x = F.bounds(g.piece), s = (g.size || x.s) * (1 - .72 * e), p = mix(g.p, add(B.p, [0, H * .9, 0]), Math.min(1, e * 1.5)), top = p[1] + x.ext[1] * s * (.5 - cl(u * 2 - 1)); metal(D, whole(D, W, g.piece), mat(sub(p, qrot(g.q, mul(center(x), s))), g.q, s), { yw, scan: top, ed: [2.4, .8, .5, .01] }); }
  gl.depthMask(false); D.glow(add(B.p, [0, .05, 0]), up, rt * 1.1, mix(BLUE, CORAL, h), .25 + .5 * run); if (h > .02) flat(D, D.rings.thin, mat(add(B.top, [0, .02 + .05 * ((t * .9) % 1), 0]), up, rt * (1.35 - .3 * ((t * .9) % 1))), CORAL, h * Math.sin(((t * .9) % 1) * Math.PI));
  if (g && u < 1) for (let i = 0; i < 9; i++) { const v = (u * 2.2 + i / 9) % 1, a = i * 2.4; dotAt(D, add(B.top, [Math.cos(a) * rt * (.3 + .7 * v), .05 * Math.sin(v * Math.PI), Math.sin(a) * rt * (.3 + .7 * v)]), .006, AMBER, (1 - v) * cl(u * 3) * (1 - u)); }
  const lp = add(B.p, qrot(B.q, [0, -.014, .06])); D.card(word(D, 'bin', h > .5 ? 'Let go to scrap' : 'Scrap', { css: h > .5 ? C.coral : C.ice }), lp, D.facing(lp), .021 * k, k, 1); gl.depthMask(true);
}
function packCup() { const { armor, trim, lit, dark, line, steel, copper } = MAT, H = .11, m = [], wall = p => new Mesh().grid(p.map(([r, y]) => [...Array(48)].map((_, i) => on(r, i / 48 * TAU, y))), true), ringAt = (r, t, y, id) => m.push([moved(torus(r, t, 48, 5), [0, y, 0]), id]);
  // a shallow hopper on a slim canister, with a gap between them that shows the drive
  m.push([wall([[.05, .066], [.057, .078], [.0585, H]]), armor], [wall([[.046, .066], [.054, .08], [.0555, H]]), dark], [moved(cyl(.05, .05, .003, 40), [0, .065, 0]), trim], [moved(cyl(.026, .03, .036, 36), [0, .02, 0]), armor], [moved(cyl(.012, .012, .03, 20), [0, .05, 0]), steel], [moved(gear(.034, .018, 30, .005), [0, .048, 0]), copper]);
  ringAt(.057, .0022, H, trim); ringAt(.057, .0009, H + .0022, lit); ringAt(.0515, .0007, .068, line); ringAt(.0285, .0007, .03, lit); ringAt(.0298, .0007, .008, line); for (let i = 0; i < 6; i++) { const a = (i * 60 + 30) * D2R; m.push([rod([on(.029, a, .034), on(.049, a, .064)], .0017, 1, 5), steel]); } return pack(m.filter(([, id]) => id)); }
// ---------- the suit maker's ring: there while you're holding a whole piece ----------
function gate(D, W, k) { const F = W.fab, gl = D.gl, t = D.t, a = Math.max(F.gateK, F.sent ? 1 - ease2((F.sent.t - .8) / .3) : 0) * k, c = F.gate, q = D.facing(c), hi = F.gateHot ? 1 : 0; if (a < .02) return; const col = hi ? WHITE : ICE, r = .085 * (.7 + .3 * a);
  miniSuit(D, W, add(c, qrot(q, [0, -.03, -.03])), qmul(q, qaxis([0, 1, 0], .3 * Math.sin(t * .6))), 1.15 * a, hi, t); gl.depthMask(false); flat(D, D.rings.bold, mat(c, q, r), col, .9 * a); flat(D, D.rings.thin, mat(c, q, r * 1.12), ICE, .5 * a); flat(D, D.rings.arcs, mat(c, qmul(q, qaxis([0, 0, 1], t * (.4 + 2 * hi))), r * .88), col, .5 * a); D.glow(c, q, r * 1.4, ICE, (.14 + .2 * hi) * a);
  if (F.offer) cord(D, F.offer.p, c, ICE, .45 * a, { run: 1, r: .0008, b: add(mix(F.offer.p, c, .5), [0, .05, 0]) }); const lp = add(c, qrot(q, [0, -r - .022, 0])); D.card(word(D, 'gate', hi ? 'Let go to send' : 'Suit maker', { css: hi ? '#f2fbff' : C.ice }), lp, q, .024, a, 1); gl.depthMask(true); }
// ---------- what's waiting to print, in line on the left. The next one up is nearest ----------
function line(D, W, S, k, yw) { const F = W.fab, Q = F.queue?.fab || [], n = Math.min(4, Q.length), gl = D.gl, q = W.dock.q, at = i => F.from([-.33 - .115 * i, .23 + .01 * i, -.16 + .05 * i]), seen = D.fabLine || (D.fabLine = new WeakMap()); if (!n || k <= .01) return;
  gl.depthMask(false); cord(D, F.from([-.22, .165, -.18]), add(at(n - 1), [0, -.066, 0]), AMBER, .45 * k, { r: .0006, run: 1 }); gl.depthMask(true);
  for (let i = 0; i < n; i++) { const o = Q[i], x = F.bounds(o.piece), s = .1 / Math.max(...x.ext) * k, was = seen.get(o), dt = was ? cl(D.t - was.t, 0, .1) : 0, u = was ? was.u + (i - was.u) * (1 - Math.exp(-dt * 5)) : i + .6; seen.set(o, { u, t: D.t }); const p = at(u), r = qmul(q, qaxis([0, 1, 0], D.t * .3 + i)); metal(D, whole(D, W, o.piece), mat(sub(p, qrot(r, mul(center(x), s))), r, s), { yw, dim: i ? .8 : 1, hi: i ? .1 : .4, ln: i ? undefined : AMBER });
    gl.depthMask(false); const b = add(p, [0, -.084, 0]); D.card(word(D, 'fq', i ? o.name : 'Next: ' + o.name, { css: i ? C.steel : C.amber, z: 50, track: 1 }), b, D.facing(b), .0185, k, 1); gl.depthMask(true); }
  if (Q.length > n) { const b = add(at(n - .15), [0, -.02, 0]); gl.depthMask(false); D.card(word(D, 'fq', '+' + (Q.length - n) + ' more', { css: C.steel, z: 60, track: 2 }), b, D.facing(b), .026, k, 1); gl.depthMask(true); } }
// ---------- everything ----------
export function fabRoom(D, W, S) {
  const gl = D.gl, t = D.t, F = W.fab, I = machine(), T = W.modT || 0, k = ease2((T - .1) / .5) * cl((S.boot - .45) * 1.4); if (k <= 0) return;
  const B = F.bed, j = F.job, st = F.state, busy = st == 'printing', live = !!j && j.prog < 1, ready = st == 'ready', q = B.q, up = qmul(q, FLAT), at = v => add(B.p, qrot(q, v)), yaw = 2 * Math.atan2(q[1], q[3]), yw = [Math.cos(yaw), Math.sin(yaw)], held = F.items.some(o => o.by.length), dt = cl(t - (F.drawT ?? t), 0, .05), e = x => 1 - Math.exp(-dt * x); F.drawT = t;
  const col = busy ? AMBER : ready ? MINT : ICE, lay = live ? F.layerY : 0;
  // the carriage follows the print, lifts clear when it's done, and breathes a little when there's nothing to do
  const want = live ? Math.min(.245, lay + .1) : ready ? .248 : .19 + .012 * Math.sin(t * .5); F.lift = F.lift == null ? want : F.lift + (want - F.lift) * e(3); F.drive = (F.drive || 0) + dt * (F.angV + (busy ? .35 : live ? 0 : .1)) ; F.dim = (F.dim ?? 1) + ((held ? .55 : 1) - (F.dim ?? 1)) * e(6);
  // walking in, the machine arrives as a hologram and a line of light turns it solid from the deck up
  const lo = B.p[1] + DECK - .04, sy = T > 1.7 ? 99 : lo + .5 * ease2((T - .35) / 1.2), o = { yw, scan: sy, dim: F.dim, hi: .25 * F.ctlA }, ghosts = [], put = (m, p, r, s = 1) => { const M = mat(at(p), r, k * s / K); metal(D, m, M, o); if (sy < 50) ghosts.push([m, M]); };
  put(I.still, [0, 0, 0], q); put(I.plate, [0, 0, 0], F.plateQ); const spinY = a => qmul(q, qaxis([0, 1, 0], a)), g = F.drive; put(I.bull, [0, DECK, 0], spinY(g)); COLS.forEach((a, i) => { put(I.pin, on(CR, a, DECK), spinY(-g * 64 / 20 + i * .04)); put(I.screw, on(CR, a, (TOP + DECK) / 2), spinY(-g * 64 / 20)); }); put(I.idle, on(BULL + .026, 62 * D2R, DECK), spinY(-g * 64 / 15 + .1)); put(I.car, [0, F.lift, 0], q);
  // filament runs off the spool to the carriage
  F.reel = (F.reel || 0) + dt * (busy ? .8 : 0); { const a = -128 * D2R, s = add(SPOOL, [0, 0, .001]); put(I.spool, SPOOL, qmul(qmul(q, qaxis([1, 0, 0], Math.PI / 2)), qaxis([0, 1, 0], F.reel))); const top = at(add(s, [.02, .03, 0])), end = at(on(CR - .012, ARMS[1], F.lift + .008)); cord(D, top, end, mul(AMBER, busy ? 1 : .6), .9 * k, { r: .0011, b: add(mix(top, end, .5), [0, .07, 0]) }); D.line(at(on(CR, a, TOP - .006)), at(add(SPOOL, [0, 0, -.016])), .0032 * k, { col: [.1, .12, .14], rim: mul(ICE, .5), a: .97, gloss: 1.2 }); }
  D.sheet(plateTex(D), mat(at([0, .0006, 0]), qmul(F.plateQ, FLAT), R * 2 * k), .8 * F.dim * (sy > 50 ? 1 : ease2((T - 1) / .6)));
  // the piece: solid up to the newest layer, and a hologram of what's still to come
  let x, E; if (live) { x = F.bounds(j.piece); const c = [center(x)[0], x.lo[1], center(x)[2]], s = x.s, base = at([0, .001, 0]), M = mat(sub(base, qrot(F.plateQ, mul(c, s))), F.plateQ, s * k), cut = base[1] + lay; if (T > 1) { metal(D, whole(D, W, j.piece), M, { yw, scan: cut, ed: busy ? HOTEDGE : [.5, 1.2, 1.5, .003], hi: .3 * F.plate.hot }); ghosts.push([whole(D, W, j.piece), M, .95 + .3 * F.plate.hot, cut]); }
    const w = Math.min(.05, .4 * x.ext[0] * s), d = Math.min(.04, .4 * x.ext[2] * s); E = busy ? [w * Math.sin(t * 2.3), lay + .005, d * Math.sin(t * 3.1 + 1)] : [0, lay + .035, 0]; }
  else E = ready ? null : [.055 * Math.sin(t * .5), .045 + .01 * Math.sin(t * .8), .05 * Math.sin(t * .37)];
  for (const f of F.items) { solid(D, W, f, k, { yw, hi: Math.max(f.hot * .8, f.by.length ? .25 : 0) }); if (f.hot > .05 && !f.by.length) { const b = F.bounds(f.piece); grabMarks(D, f.p, Math.max(...b.ext) * b.s * f.s * (.62 + .1 * (1 - f.hot)), f.hot * k); } }
  if (F.sent) { const f = F.sent, u = ease2(f.t / .85), b = F.bounds(f.piece), p = add(mix(f.p, F.gate, u), [0, .06 * Math.sin(u * Math.PI), 0]); if (u < 1) solid(D, W, { piece: f.piece, p, q: qmul(f.q, qaxis([0, 1, 0], u * 3)), s: 1 - .75 * u }, k, { yw, hi: .6 }); gl.depthMask(false); cord(D, f.p, p, ICE, .6 * (1 - u), { run: 1 }); D.glow(F.gate, D.facing(F.gate), .2, WHITE, .7 * cl(1 - Math.abs(f.t - .85) * 5)); gl.depthMask(true); }
  // three arms under the carriage: working the layer, folded up out of the way, or idly checking the plate
  const arm = { col: [.22, .26, .3], rim: mul(ICE, .7), a: .98, gloss: 1.5, form: k * ease2((T - .8) / .7) }; if (T > .8) ARMS.forEach((a, i) => { const sh = at(on(CR - .012, a, F.lift - .014)), dn = qrot(q, [0, -1, 0]), park = on(CR - .06, a, F.lift - .055 + .003 * Math.sin(t * 1.1 + i)), goal = E ? add(E, on(busy ? .013 : .03, a, busy ? 0 : .006 * Math.sin(t * .9 + i * 2))) : park; F.tips = F.tips || []; const tip = F.tips[i] = F.tips[i] ? mix(F.tips[i], goal, e(busy ? 22 : 4)) : goal; flexArm(D, sh, norm(qrot(q, on(-.5, a, -1))), at(tip), dn, arm, col, busy, .0062, 11); });
  scrapBin(D, W, k); gate(D, W, k); line(D, W, S, k * ease2((T - .5) / .7), yw);
  // light and words last, without writing depth
  gl.depthMask(false); for (const [m, M, a, y] of ghosts) holo(D, m, M, (a ?? .8) * k, y ?? sy); if (sy < 50) { const c = [B.p[0], sy, B.p[2]]; flat(D, D.rings.thin, mat(c, up, .2), WHITE, .9); D.glow(c, FLAT, .3, ICE, .35); }
  const heat = live ? busy ? 1 : .4 : 0; F.heat = (F.heat || 0) + (heat - (F.heat || 0)) * e(1.5); D.glow(at([0, -.016, 0]), up, .13, AMBER, .5 * F.heat * k); D.glow(at([0, DECK - .01, 0]), up, .2, BLUE, .35 * k);
  { const M = mat(at([0, .001, 0]), q, k); ring(D, M, ICE, .22 * k * F.dim, 0, 1); if (j) ring(D, M, ready ? MINT : AMBER, k, 0, j.prog); }
  if (busy) { const p = at(E), fl = .75 + .25 * Math.sin(t * 31) * Math.sin(t * 7.3); D.glow(p, D.facing(p), .03, AMBER, .8 * fl); D.glow(p, D.facing(p), .009, WHITE, fl); D.glow(at([0, lay + .001, 0]), up, .1, AMBER, .16); for (let i = 0; i < 7; i++) { const u = (t * 1.7 + i / 7) % 1, a = i * 2.4 + Math.floor(t * 1.7 + i / 7) * 1.3; dotAt(D, at(add(E, on(.035 * u, a, .012 * Math.sin(u * 3) - .03 * u * u))), .0028, AMBER, (1 - u) * .9); } }
  if (ready) { const u = (t * .35) % 1; flat(D, D.rings.thin, mat(at([0, .01 + u * .16, 0]), up, .11 * (1 - .15 * u)), MINT, .55 * Math.sin(u * Math.PI) * F.dim); }
  words(D, W, S, k * ease2((T - 1.1) / .6), { at, x, lay, st, live, held }); gl.depthMask(true);
}
// ---------- readouts, and the controls that show up when you reach for the machine ----------
function words(D, W, S, k, { at, x, lay, st, live, held }) {
  const F = W.fab, j = F.job, n = (F.queue?.fab || []).length, dim = held ? .3 : 1, a = k * dim, gl = D.gl; if (k <= .01) return;
  if (live) { const N = F.layers(j.piece), left = (1 - j.prog) * (F.fast ? 60 : j.min * 60), pause = st == 'paused';
    tag(D, W, 'fp', Math.floor(j.prog * 100) + '%', j.name + (pause ? ' · paused' : ' · layer ' + Math.min(N, Math.ceil(j.prog * N)) + ' of ' + N), at([CR - .02, lay, .006]), 1, [.1, .17], a, { col: pause ? ICE : AMBER, css: pause ? C.ice : C.amber });
    tag(D, W, 'ft', F.fast ? mmss(Math.ceil(left)) + ' left' : hm(left / 60) + ' left', F.fast ? 'Simulated, sped up' : 'Simulated, real time', at(on(CR, COLS[2], F.lift)), -1, [.07, .15], a, { size: .85 });
    // reach in and it tells you about the piece itself
    const z = Math.max(F.plate.hot, W.desk ? 0 : F.ctlA) * a; tag(D, W, 'fs', x.mm.join(' × ') + ' mm', (x.s < .995 ? Math.round(x.s * 100) + '% scale' : 'Life size') + ' · est. ' + hm(j.min), at(on(CR, COLS[1], F.lift)), 1, [.08, .19], z, { size: .95 });
    if (F.plate.hot > .02) { const p = at([0, .004, 0]), up = qmul(W.dock.q, FLAT); flat(D, D.rings.bold, mat(p, up, .152), F.plate.by.length ? AMBER : WHITE, F.plate.hot * .8); } }
  else if (st == 'ready' && !held) { const o = F.items[0]; if (o && !o.by.length) tag(D, W, 'fp', 'Done', 'Look, then pinch', add(o.p, qrot(W.dock.q, [.04, .02, 0])), 1, [.25, .17], a * (1 - o.hot), { col: MINT, css: C.mint }); }
  else if (!held) tag(D, W, 'fp', 'Ready', n ? n + ' waiting' : 'Waiting for a part', at([R * .7, 0, R * .5]), 1, [.16, .1], a);
  // a finished part says what it is while you're looking at it or holding it
  const o = F.items.find(b => b.by.length) || F.items.find(b => b.hot > .3); if (o && !(o.by.length && (F.binHot || F.gateHot))) { const b = F.bounds(o.piece), w = Math.max(...b.ext) * b.s * o.s * .4, s = o.by.length && dot(sub(o.p, W.dock.p), qrot(W.dock.q, [1, 0, 0])) < -.1 ? 1 : -1; tag(D, W, 'fo', b.mm.join(' × ') + ' mm', o.name + (b.s < .995 ? ' · ' + Math.round(b.s * 100) + '% scale' : ' · life size'), add(o.p, qrot(D.facing(o.p), [s * w, w * .5, 0])), s, [.07, .09], k * Math.max(o.hot, o.by.length ? 1 : 0), { col: MINT, css: C.mint, size: .85 }); }
  // two studs mark where the controls are, and open into words when a hand comes near
  if (live) { gl.disable(gl.DEPTH_TEST); for (const b of F.ctrl) { const c = F.ctlA, hi = b.hot > .3 || b.press > .3, w = b.at; dotAt(D, w.p, .012, ICE, .8 * (1 - c) * a); flat(D, D.rings.thin, mat(w.p, w.q, .007), ICE, (1 - c) * a); D.card(ctrlTex(D, b.label, hi), add(w.p, qrot(w.q, [0, 0, b.k * (.2 * b.hot - .3 * b.press)])), w.q, b.k * 1.6 * (.6 + .4 * c), c * a, 1); } gl.enable(gl.DEPTH_TEST); }
}
