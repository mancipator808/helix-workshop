// The full view: everything arranged around the inside of the mask, with the middle left clear.
import { cl, PAGES, NAME, SPOT } from './head.js?v=1';
import { mul, rot, mat, spin, place, rgb } from './gl.js?v=1';
import { T, icon, line, SOFT, GOOD, BAD } from './art.js?v=1';
import { info, power, clock, date, FLUID, MESSAGES, SYSTEMS, ROUTE, walk } from './data.js?v=1';
const W = [1, 1, 1], ease = x => 1 - (1 - cl(x)) ** 3, TAU = Math.PI * 2;
const tiltX = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]); }, turnY = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]); };

// ---------- shapes ----------
// the outline of the mask lens, as slopes from the middle of your view. tall is for narrow screens
function rimMesh(G, tall) {
  const half = tall ? [[0, .5], [.2, .56], [.32, .46], [.345, .1], [.32, -.38], [.2, -.55], [.07, -.52], [0, -.47]] : [[0, .405], [.3, .43], [.6, .43], [.735, .3], [.71, -.06], [.58, -.33], [.36, -.455], [.15, -.42], [0, -.375]];
  let p = [...half, ...half.slice(1, -1).reverse().map(([x, y]) => [-x, y])]; for (let k = 0; k < 3; k++) p = p.flatMap((a, i) => { const b = p[(i + 1) % p.length]; return [[a[0] * .8 + b[0] * .2, a[1] * .8 + b[1] * .2], [a[0] * .2 + b[0] * .8, a[1] * .2 + b[1] * .8]]; });
  const v = [], N = p.length, nm = i => { const a = p[(i + N - 1) % N], b = p[(i + 1) % N], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(a[1] - b[1]) / l, (b[0] - a[0]) / l]; }, at = (i, s) => { const j = i % N, q = p[j], n = nm(j), k = i / N; return s > 0 ? [q[0] * 12, q[1] * 12, 1, k] : [q[0] - n[0] * .1 * s, q[1] - n[1] * .1 * s, s, k]; };
  for (let i = 0; i < N; i++) for (const [a, b] of [[1, 0], [0, -1]]) { const q = [at(i, a), at(i + 1, a), at(i, b), at(i + 1, b)]; for (const j of [0, 1, 2, 2, 1, 3]) v.push(...q[j]); }
  return G.mesh(v, 4);
}
function box(v, x0, x1, z0, z1, h) { const f = (a, b, c, d) => { const q = [[...a, 0, 0], [...b, 1, 0], [...c, 0, 1], [...d, 1, 1]]; for (const j of [0, 1, 2, 2, 1, 3]) v.push(...q[j]); }; f([x0, 0, z1], [x1, 0, z1], [x0, h, z1], [x1, h, z1]); f([x1, 0, z0], [x0, 0, z0], [x1, h, z0], [x0, h, z0]); f([x0, 0, z0], [x0, 0, z1], [x0, h, z0], [x0, h, z1]); f([x1, 0, z1], [x1, 0, z0], [x1, h, z1], [x1, h, z0]); f([x0, h, z1], [x1, h, z1], [x0, h, z0], [x1, h, z0]); }
function cityMesh(G) { const v = [], R = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return s - Math.floor(s); }; for (let x = -5; x < 6; x++) for (let n = -4; n < 15; n++) { const k = R(x, n), a = .13, b = .87, m = .35 + .3 * R(n, x), H = i => .1 + .75 * R(x * 7 + i, n * 3) ** 2.2, z = -n; if (k < .3) box(v, x + a, x + b, z - b, z - a, H(1)); else if (k < .7) { box(v, x + a, x + m, z - b, z - a, H(1)); box(v, x + m + .05, x + b, z - b, z - a, H(2)); } else { box(v, x + a, x + b, z - m, z - a, H(1)); box(v, x + a, x + m, z - b, z - m - .05, H(2)); box(v, x + m + .05, x + b, z - b, z - m - .05, H(3)); } } return G.mesh(v, 5); }
function routeMesh(G) { const v = [], w = .045; let s = 0; for (let i = 0; i < ROUTE.length - 1; i++) { const [a, b] = [ROUTE[i], ROUTE[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l * w, (b[1] - a[1]) / l * w], q = (p, k, e, u) => [p[0] + d[0] * e + d[1] * k, .012, -(p[1] + d[1] * e - d[0] * k), k * .4 + .5, u], c = [q(a, -1, -1, s), q(a, 1, -1, s), q(b, -1, 1, s + l), q(b, 1, 1, s + l)]; for (const j of [0, 1, 2, 2, 1, 3]) v.push(...c[j]); s += l; } return G.mesh(v, 5); }
function bodyMesh(G) { const v = [], tube = (r, S) => { for (let i = 0; i < r.length - 1; i++) for (let j = 0; j < S; j++) { const P = (k, m) => { const [x, y, z, a, b] = r[k], t = m / S * TAU; return [x + Math.cos(t) * a, y, z + Math.sin(t) * b, m, k]; }, q = [P(i, j), P(i, j + 1), P(i + 1, j), P(i + 1, j + 1)]; for (const o of [0, 1, 2, 2, 1, 3]) v.push(...q[o]); } };
  tube([[0, .9, 0, .13, .1], [0, .96, 0, .165, .11], [0, 1.04, 0, .145, .098], [0, 1.12, 0, .135, .092], [0, 1.2, 0, .155, .105], [0, 1.28, 0, .18, .118], [0, 1.36, 0, .19, .118], [0, 1.43, 0, .165, .095], [0, 1.47, 0, .08, .07], [0, 1.53, 0, .055, .058]], 16);
  tube([[0, 1.53, .01, .045, .05], [0, 1.56, .015, .068, .078], [0, 1.61, .015, .083, .098], [0, 1.67, .012, .09, .106], [0, 1.72, .008, .086, .102], [0, 1.765, 0, .064, .078], [0, 1.79, 0, .01, .01]], 16);
  for (const k of [-1, 1]) { tube([[.17 * k, 1.44, 0, .02, .03], [.205 * k, 1.42, 0, .055, .058], [.235 * k, 1.34, 0, .052, .055], [.262 * k, 1.24, 0, .044, .047], [.283 * k, 1.15, 0, .037, .04], [.3 * k, 1.06, .012, .041, .043], [.322 * k, .95, .03, .032, .032], [.338 * k, .87, .042, .024, .026], [.345 * k, .82, .048, .032, .02], [.35 * k, .75, .055, .026, .016], [.352 * k, .69, .06, .008, .008]], 10);
    tube([[.085 * k, .94, 0, .075, .095], [.095 * k, .85, 0, .088, .098], [.102 * k, .73, 0, .077, .086], [.108 * k, .6, 0, .062, .07], [.112 * k, .5, .005, .053, .058], [.115 * k, .4, -.008, .057, .064], [.12 * k, .28, -.01, .047, .053], [.123 * k, .14, -.005, .032, .037], [.126 * k, .07, .01, .036, .055], [.13 * k, .035, .04, .04, .095], [.13 * k, 0, .045, .042, .1]], 12); }
  return G.mesh(v, 5); }
function eyesMesh(G) { const v = [], z = (x, y) => .012 + .112 * Math.sqrt(Math.max(0, 1 - (x / .097) ** 2)); for (const k of [-1, 1]) { const p = [[.012, 1.645], [.03, 1.632], [.058, 1.648], [.076, 1.692], [.045, 1.684]].map(([x, y]) => [x * k, y, z(x, y), .5, .5]); for (let i = 1; i < p.length - 1; i++) v.push(...p[0], ...p[i], ...p[i + 1]); } return G.mesh(v, 5); }
function arrowMesh(G) { const v = [], t = [0, .1, -.17], l = [-.1, .1, .1], r = [.1, .1, .1], m = [0, .1, .04]; for (const p of [t, l, m, t, m, r]) v.push(...p, .5, .5); return G.mesh(v, 5); }

export function makeVisor(G, S) {
  const M = { wide: rimMesh(G, false), tall: rimMesh(G, true), city: cityMesh(G), route: routeMesh(G), body: bodyMesh(G), eyes: eyesMesh(G), arrow: arrowMesh(G) }, vis = {};
  let lastT = 0, seen = null;
  // V: camera. H: head state. tall: lay it out for a narrow screen. calm: hold decorative motion still
  return function visor(V, H, { tall = false, calm = false, dark = .82 } = {}) {
    G.begin(V); const c = S.col, C = G.col = rgb(c), t = H.time, sp = calm ? 0 : t, b = H.boot, sz = S.size / 100, al = H.alert;
    // both eyes draw the same moment, so fades only step when time has moved
    if (t != lastT) { const dt = Math.min(.1, Math.abs(t - lastT)), k = 1 - Math.exp(-dt * 10), pg = H.menu || al ? null : H.page, quiet = al ? .12 : H.menu ? .05 : 1; if (seen != H.page) { seen = H.page; for (const p of PAGES) if (p != H.page && vis[p] > .3) vis[p] = .3; }
      const L = pg == 'main' ? 1 : pg == 'comms' ? 1 : 0, R = pg == 'main' ? 1 : 0, Q = (n, to) => vis[n] = (vis[n] ?? 0) + (to - (vis[n] ?? 0)) * k; const idle = !pg && H.page == 'main'; Q('left', pg ? (tall && pg != 'main' ? 0 : L) : idle ? quiet : 0); Q('right', pg ? R : idle ? quiet : 0); Q('ring', al || H.menu ? (al == 'call' || al == 'yes' ? .5 : .25) : pg == 'main' ? 1 : pg == 'comms' ? .6 : 0); Q('base', al == 'low' ? .3 : H.menu ? .25 : 1); Q('menu', H.menu ? 1 : 0); for (const p of PAGES) Q(p, pg == p ? 1 : 0); lastT = t; }
    const at = (x, y, w, h, dep = 1, roll = 0) => place((x + H.lag[0] * dep * .5) * sz, (y + H.lag[1] * dep * .5) * sz, w * sz, h * sz, roll), pick = (a, n) => tall ? n : a, up = d => ease((b - d) / .55), age = H.time - H.since, inn = (i = 0) => H.page == 'main' ? 1 : ease((age - .08 - i * .09) / .45);
    const text = (id, key, px, py, fn, x, y, w, a, show = 1, dep = 1) => { if (a > .01) G.card(G.paint(id, key + c, px, py, fn), at(x, y, w, w * py / px, dep), a, show); };

    // ---------- always there: heading along the top, time along the bottom ----------
    const base = vis.base, hy = pick(17.2, 24.5), strip = G.paint('strip', c, 4096, 96, (g, w) => { for (let d = 0; d <= 360; d += 3) { const x = d / 360 * w, big = d % 15 == 0; line(g, [[x, 94], [x, big ? 66 : 80]], big ? '#fff' : 'rgba(255,255,255,.45)', 3); if (d % 30 == 0) T(g, String(d % 360).padStart(3, '0'), x, 46, 38, '#fff', 'center', 500, 2); } }, true), span = .24;
    G.card(strip, at(0, hy, pick(24, 18), 2.1, .4), .8 * base * up(1), 1, [H.yaw / 360 - span / 2, 0, span, 1], .22); G.arc(at(0, hy - 1.5, .9, .9, .4), .35, .3, 0, 1, C, base * up(1));
    const [ck, ap] = clock(), cy = pick(-19.6, -24.8);
    text('time', ck + tall, 720, 130, g => { const w = 360; T(g, ck, w - 12, 88, 76, '#fff', 'center', 500, 1); const m = g.measureText(ck).width; T(g, ap, w + m / 2 + 4, 88, 32, SOFT, 'left', 500); for (const k of [-1, 1]) { line(g, [[w + k * 190, 62], [w + k * 235, 92], [w + k * 345, 92]], 'rgba(255,255,255,.55)', 3); line(g, [[w + k * 235, 104], [w + k * 290, 104]], c, 5); } }, 0, cy, pick(19, 17), base * up(1.2), 1, .4);

    // ---------- the six readouts ----------
    const P = power(), read = (i, id, side, x, y, label, ic, val, unit, sub, v = 1, w = 13.5) => { const a = side < 0 ? vis.left : vis.right; text(id, [val, unit, sub, v].join(), 640, 230, g => { const r = side > 0, X = q => r ? 640 - q : q, A = r ? 'right' : 'left'; line(g, r ? [[596, 6], [634, 6], [634, 40]] : [[44, 6], [6, 6], [6, 40]], 'rgba(255,255,255,.4)', 3); T(g, label.toUpperCase(), X(26), 50, 32, c, A, 600, 5); icon(g, ic, X(64), 122, 36, '#fff', v); let q = 124; if (unit && r) { T(g, unit, X(q), 148, 34, SOFT, A); q += g.measureText(unit).width + 10; } T(g, val, X(q), 148, 80, '#fff', A, 500, 0, 380); if (unit && !r) { const m = g.measureText(val).width; T(g, unit, X(q + m + 10), 148, 34, SOFT, A); } if (sub) T(g, sub, X(26), 208, 32, SOFT, A, 400, 0, 600); }, side * pick(x, 9.3), y, w * pick(1, .92), a, up(1.25 + i * .11)); };
    const ry = pick([10.6, .6, -9.4], [18.6, 12, -13.2]);
    read(0, 'bat', -1, 22.5, ry[0], 'Battery', 'battery', Math.round(P.level * 100) + '%', '', P.left, P.level);
    read(1, 'bpm', -1, 23.5, ry[1], 'Vitals', 'vitals', String(info.bpm), 'BPM', '');
    read(2, 'web', -1, 21.5, ry[2], 'Web shooters', 'web', Math.round(FLUID * 100) + '%', '', 'Fluid level');
    read(3, 'com', 1, 22.5, ry[0], 'Comms', 'comms', MESSAGES[0][0], '', MESSAGES[0][1]);
    read(4, 'len', 1, 23.5, ry[1], 'Lenses', 'lens', 'OK', '', 'Both open');
    read(5, 'lnk', 1, 21.5, ry[2], 'Connection', 'signal', 'Strong', '', 'Phone linked');
    G.wave(at(pick(-24.2, -10), ry[1] - 2.7, pick(10, 10), 2.6), 0, info.beat, W, vis.left * .9 * up(1.6));

    // ---------- the ring in the middle ----------
    const rr = (r, w, f, s, col, a, n, d) => G.arc(at(0, 0, 15, 15, .15), r, w, f, s, col, a * vis.ring * up(.8), n, d), grow = up(.7), pulse = Math.exp(-(info.beat % 1) * 5);
    rr(.9, .012, 0, 1, W, .3, 72, .14); rr(.74, .007, sp * .02, .36 * grow, W, .9); rr(.74, .007, sp * .02 + .5, .36 * grow, W, .9); rr(.655, .012, -sp * .03, .2 * grow, C, .95); rr(.655, .012, -sp * .03 + .5, .2 * grow, C, .95); rr(.59, .004, 0, 1, W, .25 + .2 * pulse); for (let i = 0; i < 4; i++) rr(.83, .035, i / 4 - .004, .008, W, .9);
    if (H.lift > 0 && !al) G.arc(at(0, 0, 15, 15, .15), .82, .014, 0, H.lift, C, 1);
    // start up
    if (b < 3) { const a = Math.min(1, b / .25) * cl((2.7 - b) / .5); text('boot', '', 640, 300, g => { icon(g, 'mark', 320, 70, 56, c, 1, .12); T(g, 'HELIX HUD', 326, 196, 52, '#fff', 'center', 600, 12); T(g, 'ONLINE', 324, 256, 32, SOFT, 'center', 500, 10); }, 0, pick(-9.5, -9), 14, a, ease((b - .5) / .9), 0); G.arc(at(0, 0, 15, 15, 0), .82, .014, 0, ease((b - .4) / 1.9), C, a); }

    // ---------- comms ----------
    if (vis.comms > .01) { const x = pick(21, 0), y0 = pick(12, -8.2); text('mh', '', 640, 80, g => { T(g, 'MESSAGES', 6, 52, 34, c, 'left', 600, 6); line(g, [[6, 72], [540, 72]], 'rgba(255,255,255,.35)', 2); }, x, y0 + .6, 16, vis.comms, inn(0)); MESSAGES.forEach(([n, m, w], i) => text('m' + i, '', 640, 170, g => { g.strokeStyle = i ? 'rgba(255,255,255,.5)' : c; g.lineWidth = 4; g.beginPath(); g.arc(58, 84, 46, 0, 7); g.stroke(); T(g, n[0], 58, 101, 50, '#fff', 'center'); T(g, n, 128, 72, 50); T(g, w, 540, 70, 32, SOFT, 'right', 400); T(g, m, 128, 126, 40, SOFT, 'left', 400, 0, 500); }, x, y0 - 3.4 - i * pick(4.9, 4.5), 16, vis.comms, inn(i + 1))); }

    // ---------- navigation ----------
    if (vis.nav > .01) { const w = walk(t), near = cl(1 - w.near / .35), sm = near * near * (3 - 2 * near), dh = Math.atan2(Math.sin(w.h2 - w.h), Math.cos(w.h2 - w.h)), hd = w.h + dh * sm, pop = inn(0);
      text('turn', w.turn + w.feet + w.street, 720, 200, g => { icon(g, w.turn, 96, 100, 74, c); T(g, w.feet + ' ft', 210, 98, 92); T(g, `Turn ${w.turn} on ${w.street}`, 212, 162, 44, SOFT, 'left', 400, 0, 500); }, pick(1, 1), pick(9.2, 13), pick(17, 17), vis.nav, pop);
      const y = pick(-.2, -.22), mp = mul(mul(mul(rot(H.lag[0] * .3, H.lag[1] * .3), mat(0, y * sz, -2, pick(.215, .16) * sz)), tiltX(.72)), mul(turnY(hd), mat(-w.p[0], 0, w.p[1]))), mid = [w.p[0], -w.p[1]], me = mul(mul(mp, mat(w.p[0], 0, -w.p[1])), turnY(-hd));
      G.wires(mp, [{ m: M.city, col: [.62, .66, .72], fill: [.012, .014, .02], a: vis.nav * pop, rad: 2.7 * pop, mid }, { m: M.route, col: C.map(v => v * .95), a: vis.nav * pop, rad: 2.7 * pop, mid, dash: sp * 1.2 % 1, top: true }]); G.wires(me, [{ m: M.arrow, col: W, fill: W, a: vis.nav * pop, top: true }]);
      text('eta', '', 560, 300, g => { T(g, 'ARRIVE', 554, 50, 32, c, 'right', 600, 5); T(g, '12 min', 554, 128, 76, '#fff', 'right'); T(g, '0.8 mi left', 554, 180, 36, SOFT, 'right', 400); }, pick(22, 9), pick(8.6, 20.5), pick(12, 11), vis.nav * pick(1, 0), inn(2)); }

    // ---------- vitals ----------
    if (vis.vitals > .01) { const a = vis.vitals, x = pick(-18.5, 0), y = pick(5.5, 14.5); text('hr', info.bpm, 720, 240, g => { T(g, 'HEART RATE', 6, 48, 34, c, 'left', 600, 6); T(g, String(info.bpm), 0, 190, 160); const m = g.measureText(String(info.bpm)).width; T(g, 'BPM', m + 18, 190, 48, SOFT); icon(g, 'vitals', 640, 140, 46 + 6 * 0, c); }, x, y, 17, a, inn(0)); G.wave(at(x, y - 7.6, 18, 8.4), 0, info.beat, C, a, inn(1)); G.arc(at(x + 6.7, y - .55, 5, 5), .35 + .5 * (1 - pulse), .012, 0, 1, C, a * pulse * .8);
      [['Oxygen', '98%', .98], ['Temperature', '98.4°', .72], ['Stress', 'Low', .22]].forEach(([n, v, k], i) => { const X = pick(16.5, -11 + i * 11), Y = pick(9 - i * 8.6, -10), Q = at(X, Y, pick(7, 8), pick(7, 8)); G.arc(Q, .8, .012, .125, 1, W, .25 * a * inn(i), 60, .3); G.arc(Q, .8, .035, 0, k * inn(i + 1), W, a); text('g' + i, '', 300, 150, g => { T(g, v, 150, 100, 84, '#fff', 'center', 500, 0, 280); }, X, Y - .15, pick(4.3, 5), a, inn(i)); text('gl' + i, tall, 420, 80, g => T(g, n.toUpperCase(), pick(4, 210), 54, 34, c, pick('left', 'center'), 600, 4, 410), pick(X + 9, X), pick(Y, Y - 5.4), 9.6, a, inn(i + 1)); }); }

    // ---------- systems check ----------
    if (vis.systems > .01) { const a = vis.systems, s = pick(.36, .34) * sz, mm = mul(mul(rot(H.lag[0] * .3, H.lag[1] * .3), mat(0, pick(-.33, -.3) * sz, -2, s)), turnY(calm ? .4 : Math.sin(t * .35) * .75)), cut = age < 2 ? age * .95 : 99; G.wires(mm, [{ m: M.body, col: C.map(v => v * .9), fill: C.map(v => v * .03), a, cut }, { m: M.eyes, col: W, fill: [.95, .97, 1], a, cut }]);
      G.arc(mul(mul(rot(H.lag[0] * .3, H.lag[1] * .3), mat(0, pick(-.33, -.3) * sz, -2, .62 * sz)), tiltX(-1.32)), .8, .012, sp * .03, 1, W, .8 * a * inn(0), 40, .6);
      text('sh', '', 640, 80, g => T(g, 'SYSTEMS CHECK', 320, 54, 36, c, 'center', 600, 8), 0, pick(12.6, 20), 16, a, inn(0));
      SYSTEMS.forEach(([n, v], i) => { const k = i % 2 ? 1 : -1, row = i >> 1; v = v || Math.round(P.level * 100) + '%'; text('s' + i, v, 480, 150, g => { const r = k > 0, X = q => r ? q : 480 - q, A = r ? 'left' : 'right'; g.fillStyle = GOOD; g.beginPath(); g.arc(X(20), 52, 9, 0, 7); g.fill(); T(g, n, X(46), 66, 42, '#fff', A, 500, 0, 420); T(g, v, X(46), 116, 36, SOFT, A, 400); }, k * pick(15, 11.2), pick(7.5, 12.5) - row * pick(7.4, 9.5), pick(11.5, 10.5), a, inn(3 + row * 3)); if (!tall) G.card(G.paint('ld' + k, c, 200, 40, g => { line(g, [[k > 0 ? 196 : 4, 20], [k > 0 ? 40 : 160, 20]], 'rgba(255,255,255,.45)', 4); g.fillStyle = c; g.beginPath(); g.arc(k > 0 ? 30 : 170, 20, 8, 0, 7); g.fill(); }), at(k * 7.2, 8.7 - row * 7.4, 3.4, .68), a, inn(3 + row * 3)); }); }

    // ---------- radar ----------
    if (vis.radar > .01) { const a = vis.radar, q = mul(mul(rot(H.lag[0] * .3, H.lag[1] * .3), mat(0, pick(-.16, -.2) * sz, -2, pick(1.08, .8) * sz)), tiltX(-.92)), o = inn(0); G.arc(q, .9 * o, .006, calm ? .1 : t * .22 % 1, 1, C, a, 0, .5, 1); for (const r of [.3, .6]) G.arc(q, r * o, .003, 0, 1, W, .45 * a); G.arc(q, .84 * o, .02, -H.yaw / 360, 1, W, .35 * a, 60, .12); G.arc(q, .04, .035, 0, 1, W, a);
      [[34, .42, .06], [-118, .66, -.03], [171, .78, .02]].forEach(([y, d, v], i) => { const g = (y + Math.sin(t * .2 + i) * 9 - H.yaw) * Math.PI / 180, m = mul(q, mat(Math.sin(g) * d * .5 * o, Math.cos(g) * d * .5 * o, .004, .11)), ph = calm ? .5 : (t * .8 + i * .33) % 1; G.arc(m, .18, .19, 0, 1, i ? W : C, a); G.arc(m, .2 + ph * .7, .05, 0, 1, i ? W : C, a * (1 - ph) * .7); });
      text('rh', '', 720, 210, g => { T(g, 'MOVEMENT', 360, 48, 34, c, 'center', 600, 8); T(g, '3 nearby', 360, 126, 78, '#fff', 'center'); T(g, 'Closest 40 ft, nothing coming at you', 360, 184, 36, SOFT, 'center', 400, 0, 700); }, 0, pick(10.4, 15), 17, a, inn(1)); }

    // ---------- menu: each page waits in its own direction ----------
    if (vis.menu > .01) { const a = vis.menu; for (const p of PAGES) { const [x, y] = H.menu ? H.spot(p) : [H.at + SPOT[p][0] - H.sy, SPOT[p][1] - H.rel], on = H.target == p, far = cl(1.35 - Math.hypot(x, y) / 60, .3, 1); const Q = (w, h = w, dy = 0) => place(x, y + dy, w, h);
        G.arc(Q(12.5), .8, .006, 0, 1, W, a * (on ? .95 : .5) * far); G.arc(Q(12.5), .9, .012, sp * .02, 1, on ? C : W, a * (on ? .9 : .25) * far, 48, .2); if (on) G.arc(Q(12.5), .8, .035, 0, cl(H.dwell), C, a); G.card(G.paint('t' + p, on + c, 420, 420, g => { icon(g, p, 210, 172, 66, on ? '#fff' : 'rgba(255,255,255,.85)'); T(g, NAME[p].toUpperCase(), 212, 312, 40, on ? '#fff' : c, 'center', 600, 4, 330); }), Q(10.5), a * far); }
      const y = -(H.rel || 0); G.card(G.paint('hint', c, 640, 170, g => { T(g, 'Look at one and hold', 320, 74, 52, '#fff', 'center', 500); T(g, 'UP AGAIN TO CLOSE', 322, 134, 32, c, 'center', 600, 6); }), place(H.at - H.sy, y, 16, 4.25), a * .95); }

    // ---------- alerts ----------
    if (al) { const u = H.alertT, i = ease(u / .3), beat = .6 + .4 * Math.cos(u * 4), R = rgb(BAD), Y = pick(-11, -11.5), ring = (r, w, f, s, col, a, n, d) => G.arc(at(0, 0, 17, 17, .15), r, w, f, s, col, a * i, n, d);
      if (al == 'call' || al == 'yes') { const n = MESSAGES[0][0]; text('ini', al, 300, 300, g => T(g, n[0], 150, 206, 170, '#fff', 'center', 400), 0, 0, 7.5, i, 1, .15); ring(.56, .012, 0, 1, al == 'yes' ? rgb(GOOD) : C, 1); if (al == 'call') for (let k = 0; k < 2; k++) { const p = (u * .6 + k / 2) % 1; ring(.56 + p * .36, .008, 0, 1, C, (1 - p) * .8); }
        if (al == 'call') { text('call', '', 760, 200, g => { T(g, 'INCOMING CALL', 383, 46, 34, c, 'center', 600, 8); T(g, n, 380, 150, 110, '#fff', 'center'); }, 0, Y, 18, i, i); text('ans', '', 760, 90, g => { T(g, 'Nod to answer', 346, 58, 42, GOOD, 'right'); T(g, 'Shake to decline', 414, 58, 42, '#ff7a70', 'left', 500, 0, 340); }, 0, Y - 4.1, pick(21, 18), i, ease((u - .25) / .4)); }
        else { G.wave(at(0, Y - 3.6, 17, 5), 1, calm ? 1 : u, W, i); text('talk', Math.floor(u), 640, 170, g => { T(g, n, 320, 76, 72, '#fff', 'center'); T(g, 'Connected  0:' + String(Math.floor(u)).padStart(2, '0'), 320, 138, 40, GOOD, 'center', 400); }, 0, Y + .7, 15, i, i); } }
      if (al == 'no' || al == 'clear') text(al, '', 640, 160, g => T(g, al == 'no' ? 'Call declined' : 'All clear', 320, 100, 76, al == 'no' ? '#fff' : GOOD, 'center'), 0, Y, 15, i * cl((1.8 - u) / .4), i);
      if (al == 'low') { text('tri', '', 300, 300, g => icon(g, 'alert', 150, 150, 110, BAD, 1, .09), 0, .6, 8.5, i * beat, 1, .15); ring(.8, .008, sp * .04, .3, R, 1); ring(.8, .008, sp * .04 + .5, .3, R, 1); text('low', '', 760, 230, g => { T(g, 'LOW BATTERY', 384, 84, 84, BAD, 'center', 600, 8, 740); T(g, '20% left', 380, 156, 58, '#fff', 'center'); T(g, 'Saving power', 380, 212, 38, SOFT, 'center', 400); }, 0, Y, 19, i, i); }
      if (al == 'threat') { const o = H.off, f = o / 360; ring(.9, .035, f - .09, .18, R, beat); ring(.8, .012, f - .06, .12, R, 1); ring(.9, .006, 0, 1, W, .35, 72, .2); for (let k = 0; k < 3; k++) { const p = calm ? k / 3 : (u * 1.2 + k / 3) % 1; ring(.72 - p * .26, .012, f - .035, .07, R, 1 - p); }
        const m = place(cl(o, -40, 40), Math.abs(o) > 40 ? 0 : -(H.pitch - H.base), 9, 9, Math.PI / 4); if (Math.abs(o) < 40) for (let k = 0; k < 4; k++) G.arc(m, .7, .02, k / 4 - .06, .12, R, i);
        text('thr', [o > 0, Math.abs(o) > 60].join(), 760, 200, g => { T(g, Math.abs(o) > 60 ? 'BEHIND YOU' : 'OVER THERE', 384, 84, 84, BAD, 'center', 600, 8, 740); T(g, 'Turn ' + (o > 0 ? 'right' : 'left') + ' to face it', 380, 156, 50, '#fff', 'center'); }, 0, Y, 18, i, i); } }

    // the mask lens itself, opening as it starts
    if (S.frame) { const o = b < .35 ? 0 : ease((b - .35) / .8); G.rim(tall ? M.tall : M.wide, o, dark + (.95 - dark) * (1 - o), 1); } else if (b < 1) G.veil(.9 * (1 - ease((b - .3) / .6)));
  };
}
