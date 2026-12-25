// Draws the web lab: two beakers on see-into stirrers over the hologram pad, the jars on their rail, the centrifuge and HELIX's arm. No panels:
// every number floats beside the thing it measures, and controls show up round what you reach for (see station.js for how it behaves, and STYLE.md for why).
import { cl, add, sub, mul, len, norm, mix, qid, qmul, qaxis, qrot, qfrom, mat } from './math.js?v=65';
import { Mesh } from './shapes.js?v=65'; import { labKit } from './labkit.js?v=65'; import { flat, cord, dotAt, metal, holo } from './mfgdraw.js?v=65';
import { BK, JR, STAGE } from './lab.js?v=65'; import { R as STUFF } from './chem.js?v=65';
import { BENCH, PAD, SPIN, RAIL, LIST, MOUTH, RECIPES, mass } from './station.js?v=65';
import { POLY, SET, mM, thick } from './chem.js?v=65';
import { BLUE, ICE, WHITE, flexArm, fabTex, latheMesh, ease2, wrap } from './draw.js?v=65';

const AMBER = [1, .63, .25], MINT = [.44, .94, .63], CORAL = [1, .54, .48], C = { ice: '#8fe6ff', white: '#f2fbff', steel: '#8fb4c6', amber: '#ffa040', mint: '#6ff0a0', coral: '#ff8a7a' };
const line = rim => ({ glow: 1, a: 0, rim }), FLAT = qaxis([1, 0, 0], -Math.PI / 2), comma = n => Math.round(n).toLocaleString('en-US');
const NAMES = { lact: 'Ca lactate', cacl: 'Ca chloride' };

function shapes(D) {
  if (D.labShapes) return D.labShapes;
  // liquid with a whirlpool in it, from still to deep
  const vortex = [...Array(9)].map((_, k) => { const d = k / 8 * .8, P = [[.001, 0], [.9, 0], [.93, .02], [.93, 1 + d * .3]]; for (let i = 1; i <= 10; i++) { const r = 1 - i / 10; P.push([Math.max(.001, .93 * r), 1 + d * .3 - d * (1 - r * r)]); } return latheMesh(P, 36); });
  return D.labShapes = { vortex, bar: new Mesh().tube([[-1, 0, 0], [1, 0, 0]], .22, false, 8), dome: latheMesh([...Array(9)].map((_, i) => { const a = i / 8 * Math.PI / 2; return [Math.max(.001, Math.cos(a)), .42 * Math.sin(a)]; }), 48),
    puck: latheMesh([[.001, 1], [.96, 1], [1, .9], [1, .1], [.96, 0], [.001, 0]], 44), torus: new Mesh().tube([...Array(64)].map((_, i) => { const a = i / 64 * 6.2832; return [Math.cos(a), Math.sin(a), 0]; }), .055, true, 10) };
}

// ---------- words: no boxes. A changing one is repainted at most ten times a second, and the last picture stays up in between ----------
function live(D, slot, key, w, h, f) { const P = D.labP = D.labP || {}, o = P[slot]; if (o && o.key != key && D.t - o.t < .1 && D.t >= o.t) { const t = D.tex.get(o.key); if (t) { t.seen = D.frame; return t; } } if (!o || o.key != key) P[slot] = { key, t: D.t }; return fabTex(D, key, slot, w, h, f); }
const font = (g, wt, z, track = 0) => { g.font = `${wt} ${z}px Saira, sans-serif`; try { g.letterSpacing = track + 'px'; } catch {} };
const fit = (g, t, wt, z, track, w) => { do font(g, wt, z, track); while (g.measureText(t).width > w && --z > 18); }, halo = g => { g.textBaseline = 'middle'; g.shadowColor = 'rgba(0,8,14,.95)'; g.shadowBlur = 9; };
const far = (W, p) => Math.max(.3, len(sub(W.eye || p, p))), above = D => { D.gl.disable(D.gl.DEPTH_TEST); }, below = D => { D.gl.enable(D.gl.DEPTH_TEST); };
// a number, a hairline and a small name on a thin leader. off is how far the words sit from the part, as a share of the distance to your eye
function tag(D, W, slot, big, small, from, side, off, a, o = {}) {
  if (a <= .01) return; const d = far(W, from), q = D.facing(from), h = d * .062 * (o.size || 1), w = h * 640 / 176, col = o.col || ICE, css = o.css || C.ice, end = add(from, qrot(q, [side * d * off[0], d * off[1], .02])), c = add(end, qrot(q, [side * w / 2, 0, 0]));
  const T = live(D, 'lt' + slot, 'lt' + [slot, big, small, side, css], 640, 176, (g, w) => { const x = side < 0 ? w - 14 : 14; halo(g); g.textAlign = side < 0 ? 'right' : 'left'; fit(g, big, 400, 62, 0, w - 30); g.fillStyle = C.white; g.fillText(big, x, 48); const n = g.measureText(big).width; g.fillStyle = css; fit(g, small.toUpperCase(), 600, 34, 5, w - 30); g.fillText(small.toUpperCase(), x, 126); const l = Math.min(w, Math.max(n, g.measureText(small.toUpperCase()).width) + 30); g.fillRect(side < 0 ? w - l : 0, 88, l, 4); });
  cord(D, from, end, col, .85 * a, { r: .0007 }); flat(D, D.rings.bold, mat(from, q, d * .0045), WHITE, a); D.card(T, c, q, h, a, 1);
}
function word(D, slot, t, p, q, h, a, o = {}) { if (a <= .01) return; D.card(live(D, 'lw' + slot, 'lw' + [slot, t, o.css, o.z, o.wt, o.track], 900, 96, (g, w, H) => { halo(g); g.textAlign = 'center'; fit(g, t, o.wt || 600, o.z || 46, o.track ?? 4, w - 20); g.fillStyle = o.css || C.white; g.fillText(t, w / 2, H / 2); }), p, q, h, a, 1); }
// a short list beside its beaker: a small heading, then rows of [mark, name, value, color, bright]
function list(D, slot, head, rows, p, q, a, foot) {
  if (a <= .01) return; const w = 620, h = 92 + 7 * 60 + 44, T = live(D, 'll' + slot, 'll' + [slot, head, foot, ...rows.flat()], w, h, g => { halo(g); g.textAlign = 'left'; fit(g, head.toUpperCase(), 600, 32, 7, w - 20); g.fillStyle = C.ice; g.fillText(head.toUpperCase(), 10, 34); g.fillRect(10, 62, w - 20, 3);
    rows.forEach(([m, n, v, col, on], i) => { const y = 104 + i * 60; font(g, 600, 32); g.fillStyle = col; g.fillText(m, 10, y); font(g, on ? 600 : 400, 38); g.fillStyle = on ? C.white : C.steel; g.fillText(n, 54, y); const nw = g.measureText(n).width; g.textAlign = 'right'; font(g, 500, 34); g.fillStyle = col; g.fillText(v, w - 10, y); g.textAlign = 'left'; }); if (foot) { g.fillStyle = C.steel; wrap(foot, 38).slice(0, 2).forEach((l, i) => { font(g, 400, 32); g.fillText(l, 10, 112 + rows.length * 60 + i * 38); }); } });
  D.card(T, p, q, h * .000335, a, 1);
}
// a control. Amber means it's the next thing this mix needs
const pill = (D, t, look, wide) => { const w = wide ? 640 : 420; return D.paint('lp' + t + look, w, 168, (g, w, h) => { const hot = look == 'hot', next = look == 'next'; g.beginPath(); g.roundRect(8, 34, w - 16, h - 68, 50); g.fillStyle = hot ? 'rgba(80,185,220,.72)' : next ? 'rgba(66,36,10,.72)' : 'rgba(6,20,30,.55)'; g.fill(); g.lineWidth = 3; g.strokeStyle = hot ? '#fff' : next ? 'rgba(255,176,96,.95)' : 'rgba(143,230,255,.75)'; g.shadowColor = next ? '#ff9a30' : '#5abfff'; g.shadowBlur = hot || next ? 14 : 6; g.stroke(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowBlur = 4; let z = 50; do font(g, 500, z); while (g.measureText(t).width > w - 60 && --z > 20); g.fillStyle = next && !hot ? '#ffe2c2' : C.white; g.fillText(t, w / 2, h / 2 + 3); }); };

// ---------- the room ----------
export function webLab(D, W, S) {
  const gl = D.gl, t = D.t, L = W.lab, M = L.room, R = D.rings, H = shapes(D), K = labKit(), dk = W.dock, J = M.job, mk = M.modeK, away = 1 - mk;
  const pop = i => ease2((W.modT - .1 - i * .05) / .5), at = v => M.at(v), flatQ = qmul(dk.q, FLAT), low = (b, y) => add(b.p, mul(qrot(b.q, [0, 1, 0]), (y - b.h / 2) * b.s)), clear = f => { gl.depthMask(false); f(); gl.depthMask(true); }, yaw = 2 * Math.atan2(dk.q[1], dk.q[3]), yw = [Math.cos(yaw), Math.sin(yaw)];
  const pipe = (a, b, r, o) => { const d = sub(b, a), l = len(d); if (l > 1e-4) D.surf(R.pipe, mat(a, qfrom([0, 0, 1], d), [r, r, l * 1.06]), o); }, strand = (pts, r, o) => { for (let i = 1; i < pts.length; i++) pipe(pts[i - 1], pts[i], r[i - 1], o); };
  const glass = (m, X, o) => clear(() => { gl.enable(gl.CULL_FACE); for (const f of [gl.BACK, gl.FRONT]) { gl.cullFace(f); D.surf(m, X, { col: [.03, .07, .09], a: .1, gloss: .9, scan: .2, ...o }); } gl.disable(gl.CULL_FACE); });
  const k0 = pop(0), sel = M.sel, sa = M.selA; if (k0 <= 0) return;
  // what you're reaching for stays bright, and everything else steps back
  const lit = o => { const g = !sel || sel == o || J ? 1 : 1 - .55 * sa; return g * (o == L.beakers[0] ? 1 : 1 - .7 * mk); }, model = (m, p, q, s, o) => metal(D, m, mat(p, q, s), { yw, ...o }), n = M.hint, jobJar = J?.jar, nextJar = jobJar || n?.jar;

  // stirrers. The magnet turns under the beaker, lazily until there's work to do
  M.pads.forEach((p, i) => { const c = at([PAD.x[i], BENCH.top, PAD.z]), b = L.beakers[i], hi = sel == b ? sa * .5 : 0, k = pop(i); model(K.stir, c, dk.q, k, { dim: lit(b), hi, ln: p.warm ? AMBER : undefined }); model(K.magnet, c, qmul(dk.q, qaxis([0, 1, 0], p.turn * 2 + t * .2)), k, { dim: lit(b), hi: Math.max(hi, cl(p.rpm / 600) * .6), ln: p.warm ? AMBER : undefined });
    clear(() => { const top = add(c, [0, PAD.h + .0005, 0]), run = cl(p.rpm / 600); flat(D, R.thin, mat(top, flatQ, PAD.r * .9), p.warm ? AMBER : ICE, .5 * k * lit(b)); if (run > .02) flat(D, R.arcs, mat(add(top, [0, .001, 0]), qmul(flatQ, qaxis([0, 0, 1], p.turn * 2)), PAD.r * .92), WHITE, run); if (p.warm) D.glow(top, flatQ, PAD.r * 1.7, AMBER, .4 + .08 * Math.sin(t * 3)); D.glow(add(c, [0, .013, 0]), flatQ, PAD.r * 1.25, p.warm ? AMBER : BLUE, (.25 + .5 * run) * k * lit(b)); }); });

  spinner(D, M, H, K, at, dk, flatQ, k0, model, lit('spin') * (1 - .3 * mk), glass, clear);

  // the jars stand on a rail, and a carriage waits under the one that goes in next
  if (away > .02) { const o = dk.p, dim = (.45 + .55 * (sel && sel.kind != 'jar' ? 1 - sa : 1)) * away; if (away > .5) model(K.rail, o, dk.q, k0, { dim }); if (nextJar) { const T = L.spot(nextJar), was = D.sled, dt = was ? cl(t - was.t, 0, .1) : 1, s = was && t >= was.t && t - was.t < 1 ? was.u + (nextJar.i - was.u) * (1 - Math.exp(-dt * 6)) : nextJar.i; D.sled = { u: s, t }; const spot = M.jarSpot(s, L.jars.length); if (away > .5) model(K.sled, add(spot.p, [0, -JR.h / 2, 0]), spot.q, k0, { dim: away, ln: AMBER, hi: .3 }); clear(() => dotAt(D, add(T.p, [0, -JR.h / 2 - .008, 0]), .05, AMBER, .35 * away * k0)); } }

  // what's in the beakers goes first, so the glass goes over it
  L.beakers.forEach((b, i) => { const p = M.pads[i], k = b.s * pop(i), c = L.lookNow[i], lv = b.v0.vol / BK.max, HH = BK.h - .014, base = low(b, BK.floor); if (b.v0.vol <= .5) return;
    const stir = cl(p.rpm / 600), o = { col: c.col.map(x => x * 1.05), a: c.a, gloss: c.set == 'gel' ? 1 : .6, rim: mul(ICE, .55) }, u = c.set ? .25 : 1, r = BK.r / HH, tall = Math.max(.012, lv) * HH * k;
    // lumps and bubbles sit inside the liquid, so they're drawn before it
    if (p.lumps > .01) for (let j = 0; j < 14; j++) { const z = cl(p.lumps * 1.5 - (j % 5) * .1) * (.004 + .0025 * ((j * 37 % 10) / 10)) * k, a = j * 2.4 + p.turn * (3 + j % 3), q = (.25 + .6 * ((j * 53 % 14) / 14)) * BK.r * .85 * k, y = tall * (.12 + .72 * ((j * 29 % 14) / 14)); if (z > .0004) D.surf(R.ball, mat(add(base, qrot(b.q, [q * Math.cos(a), y, q * Math.sin(a)])), b.q, z), { col: [.95, .9, .76], a: 1, gloss: .1, rim: mul(ICE, .3) }); }
    if (p.air > .004) for (let j = 0; j < 18; j++) { const life = J && J.k == 'spin' && J.i == i ? (t * .9 + j * .618) % 1 : (j * 47 % 18) / 18 + .02 * Math.sin(t + j), z = .0013 * (1 + j % 3 * .5) * cl(p.air / .14 * 2.4 - j / 18) * k, a = j * 2.4 + p.turn, q = (.2 + .7 * ((j * 31 % 18) / 18)) * BK.r * .85 * k; if (z > .0003) D.surf(R.ball, mat(add(base, qrot(b.q, [q * Math.cos(a), tall * cl(life, .04, .94), q * Math.sin(a)])), b.q, z), { col: [.7, .9, 1], a: .8, gloss: 1.2, rim: WHITE }); }
    if (stir > .04 && b.rest && !b.by.length) D.surf(H.vortex[Math.round(stir * 8)], mat(base, qmul(b.q, qaxis([0, 1, 0], p.turn)), [BK.r * k, tall, BK.r * k]), o);
    else D.surf(R.fill, mat(base, b.q, [BK.r * k, HH * k, BK.r * k]), { ...o, liq: [Math.max(.012, lv), b.lean[0] * r * u, b.lean[1] * r * u] });
    if (stir > .04) { const o2 = line(mul(WHITE, .55 * stir)), y = tall * (1 - .2 * stir); for (const [q, s] of [[.5, 2.2], [.8, 1.5]]) D.surf(R.arc, mat(add(base, [0, y * (.75 + .3 * q), 0]), qmul(flatQ, qaxis([0, 0, 1], p.turn * s)), BK.r * q * k), o2); }
    D.surf(H.bar, mat(add(base, qrot(b.q, [0, .005 * k, 0])), qmul(b.q, qaxis([0, 1, 0], p.turn * 2)), [.017 * k, .015 * k, .015 * k]), { col: [.85, .92, .96], a: 1, gloss: .8 });
    if (c.set && lv > .04) for (let j = 0; j < 9; j++) { const a = j * 2.4, q = .25 + .55 * ((j * 37 % 10) / 10); D.surf(R.ball, mat(add(low(b, BK.floor + lv * HH * k), qrot(b.q, [BK.r * q * Math.cos(a), -.001, BK.r * q * Math.sin(a)])), b.q, [.011 * k, .0055 * k, .011 * k]), { col: c.col, a: .95, gloss: 1.1, rim: mul(ICE, .6) }); } });
  const jarK = (b, i) => b.s * pop(2 + i * .3) * away, dusty = b => b.a > .9 && b.id != 'glue' && b.id != 'lat';
  L.jars.forEach((b, i) => { const k = jarK(b, i), h = JR.h * .66, l = dusty(b) ? [0, 0] : b.lean; if (k > .02) D.surf(R.fill, mat(low(b, .002), b.q, [JR.r * k, h * k, JR.r * k]), { col: b.col, a: b.a, gloss: dusty(b) ? .05 : .6, rim: mul(ICE, .5), liq: [.82, l[0] * JR.r / h, l[1] * JR.r / h] }); });
  for (const b of L.items) if (b.flow && b.lip) { const jar = b.kind == 'jar', col = jar ? b.col : L.lookNow[b.i].col, a = b.lip, z = b.end, n = 14, path = u => { const g = u * u; return [a[0] + (z[0] - a[0]) * Math.sqrt(u), a[1] + (z[1] - a[1]) * (g * .6 + u * .4), a[2] + (z[2] - a[2]) * Math.sqrt(u)]; };
    if (jar && dusty(b)) { for (let i = 0; i < 44; i++) { const u = (t * 2.2 + i * .618) % 1, p = path(u), j = .003 + u * .005; D.surf(R.ball, mat([p[0] + Math.sin(i * 12.9) * j, p[1], p[2] + Math.cos(i * 7.7) * j], qid(), .0011 + .0006 * (i % 3)), { col: b.col, a: 1, gloss: 0, rim: mul(ICE, .3) }); } } else strand([...Array(n + 1)].map((_, i) => path(i / n)), [...Array(n)].map((_, i) => (.0016 + .0022 * b.flow) * (1 - i / n * .35)), { col, a: Math.max(.6, jar ? b.a : .8), gloss: 1, rim: ICE }); }
  // strands pulled up by hand
  const sag = (a, z, k, m) => [...Array(17)].map((_, i) => { const u = i / 16, p = mix(a, z, u); return [p[0], p[1] - 4 * u * (1 - u) * k.sag * m * .3, p[2]]; });
  for (const g of L.goo) if (g.by.length && g.k) { const a = L.surface(g.src), r = g.k.r * Math.sqrt(.02 / Math.max(.02, g.L)), c = L.lookNow[g.src.i], pts = sag(a, g.p, g.k, Math.hypot(a[0] - g.p[0], a[2] - g.p[2])), near = g.L / g.k.max; strand(pts, pts.slice(1).map((_, i) => r * (1 + 1.6 * Math.pow(Math.abs(i / 15 - .5) * 2, 5)) * (near > .8 ? 1 - (near - .8) * 2.5 * Math.exp(-((i - 8) ** 2) / 6) : 1)), { col: c.col.map(x => x * 1.1), a: Math.max(.75, c.a), gloss: 1.2, rim: near > .8 ? WHITE : ICE }); D.surf(R.ball, mat(g.p, qid(), g.k.r * 1.15), { col: c.col, a: .9, gloss: 1.2 }); }
  for (const d of L.drops) { const u = d.t / .5, c = L.lookNow[d.b.i], m = mix(d.a, d.p, .5), w = 1 - Math.pow(1 - u, 2), A = mix(m, d.a, w), B = add(mix(m, d.p, d.sn ? w : .2), [0, d.sn ? 0 : -u * u * .5, 0]), o = { col: c.col, a: .9 * (1 - u), gloss: 1, rim: mul(ICE, 1 - u) }; pipe(d.a, A, .0022, o); pipe(B, d.p, .0022, o); }
  L.beakers.forEach((b, i) => { const k = b.s * pop(i), X = mat(low(b, 0), b.q, [BK.r * k, BK.h * k, BK.r * k]); glass(R.glass, X, { hot: b.hot }); D.surf(R.marks, X, line(mul(ICE, .8))); D.surf(R.thin, mat(low(b, BK.h), qmul(b.q, FLAT), BK.r * 1.06 * k), line(ICE)); });
  L.jars.forEach((b, i) => { const k = jarK(b, i); if (k > .02) glass(R.jar, mat(low(b, 0), b.q, [JR.r * k, JR.h * k, JR.r * k]), { hot: b.hot }); });
  D.labLid();
  // each jar's collar and dosing cap
  L.jars.forEach((b, i) => { const k = jarK(b, i); if (k > .02 && away > .5) model(K.cap, low(b, 0), b.q, k, { dim: sel && sel != b && sel.kind != 'jar' ? 1 - .5 * sa : 1, hi: b.hot * .5, ln: b == nextJar ? AMBER : undefined }); });

  arm(D, W, M, L, K, at, dk, flatQ, k0, away, model);

  gl.depthMask(false); // words and light from here on
  const face = p => D.facing(p), idle = 1 - sa;
  if (away > .05) {
    // jar names, brighter for the one that's next or in your hand
    L.jars.forEach((b, i) => { if (b.st || b.away) return; const held = b.by.length, big = held || sel == b, on = big || b == nextJar, f = face(b.p), c = held ? add(b.p, [0, .062, 0]) : add(b.auto ? M.jarSpot(b.i, L.jars.length).p : b.p, sel == b ? [0, M.btns.includes(M.jarBtn) || n?.jar == b ? .122 : .082, 0] : qrot(f, [0, -.056, .03])), used = M.plan.rows.some(r => r.id == b.id); word(D, 'j' + i, big ? b.name : NAMES[b.id] || b.name, c, f, big ? .03 : .0165, pop(2 + i * .3) * away * (on ? 1 : (used ? .95 : .6) * (1 - .5 * sa)), { css: b == nextJar ? '#ffc98a' : on ? C.white : used ? '#d5eef7' : C.steel, z: 62, wt: 500, track: 0 }); if (sel == b && !held) word(D, 'jn', STUFF[b.id][4], add(c, [0, -.023, 0]), f, .021, sa * away, { css: C.steel, z: 58, wt: 400, track: 0 }); });
    // a thread of light from the next jar to the beaker it belongs in, and a ring on the glass at the level to reach
    if (n?.jar && !n.jar.by.length && !sel) { const a = add(n.jar.p, [0, -JR.h / 2, .012]), c = add(low(L.beakers[n.i], BK.h), [0, .012, 0]); cord(D, a, c, AMBER, .55 * pop(4), { b: add(mix(a, c, .5), [0, .05, 0]), run: 1, r: .0008 }); }
    const r = M.plan.rows.find(x => x.id && !x.ok); if (r && r.unit == 'mL' && !M.plan.odd && !M.auto) { const b = L.beakers[r.i], v = b.v0.vol + r.want - (J?.k == 'dose' ? J.base + J.got : r.got), y = BK.floor + cl(v / BK.max) * (BK.h - .014); if (b.rest) flat(D, R.bold, mat(low(b, y), qmul(b.q, FLAT), BK.r * 1.02 * b.s), AMBER, (.65 + .25 * Math.sin(t * 3)) * away); }
    readouts(D, W, M, L, H, at, face, low, J, idle, away, pop);
    above(D); for (const b of [...M.tools.flat(), M.jarBtn, ...M.spinBtns, M.next1, ...M.recipeBtns]) press(D, b, M, pop); below(D);
  }
  if (mk > .02) inside(D, W, M, L, H, K, at, flatQ, mk, low, press);
  gl.depthMask(true);
}
function press(D, b, M, pop) { if (b.a < .02) return; const w = b.at, hi = b.hot > .3 || b.press > .3, next = b.next || !!M.hint && b.i != null && b.id == M.hint.id && b.i == M.hint.i, a = b.a * (b.next || b.wide && !b.next ? pop(5) : 1), p = add(w.p, qrot(w.q, [0, 0, b.k * (.25 * b.hot - .35 * b.press)])); D.card(pill(D, b.label, hi ? 'hot' : next ? 'next' : '', b.wide), p, w.q, b.k * 1.55, a, 1); }

// ---------- the numbers, each beside what it measures ----------
function readouts(D, W, M, L, H, at, face, low, J, idle, away, pop) {
  const dose = J?.k == 'dose' ? J : null, res = L.result?.st && !J ? L.result : null, rows = M.plan.rows, now = rows.findIndex(r => !r.ok), sel = M.sel, sa = M.selA, turned = s => qmul(W.dock.q, qmul(qaxis([0, 1, 0], -s * .5), qaxis([1, 0, 0], -.5)));
  // the recipe, written beside the beaker it belongs to
  const quiet = away * (sel == L.beakers[0] || sel == L.beakers[1] || sel == 'spin' ? 1 - .85 * sa : 1), mark = (r, i) => [r.ok ? '✓' : i == now ? '›' : '·', r.name, r.goal ? (r.ok ? 'done' : r.goal) : r.ok ? r.want + ' ' + r.unit : r.got > .05 * r.want ? r.got.toFixed(r.unit == 'g' ? 1 : 0) + ' / ' + r.want + ' ' + r.unit : r.want + ' ' + r.unit, r.ok ? C.mint : i == now ? C.amber : C.steel, r.ok || i == now ? 1 : 0], col = b => rows.map((r, i) => [r, i]).filter(([r]) => r.bk == b).map(([r, i]) => mark(r, i));
  list(D, 'A', RECIPES[M.recipe].name + '  ·  Beaker A', col('A'), at([LIST.x[0], LIST.y, LIST.z]), turned(-1), quiet * pop(2));
  if (!res) list(D, 'B', 'Beaker B', col('B'), at([LIST.x[1], LIST.y, LIST.z]), turned(1), quiet * pop(3)); else strandTest(D, W, M, L, res, at, face, turned, quiet);
  // what's on each scale, engraved in front of it
  L.beakers.forEach((b, i) => { const c = at([PAD.x[i], .014, PAD.z + .083]), q = qmul(W.dock.q, qaxis([1, 0, 0], -.95)), there = b.rest && !b.auto, d = dose && J.i == i, T = d ? (J.base + J.got).toFixed(J.unit == 'g' ? 2 : 0) + ' / ' + J.want + ' ' + J.unit : there ? mass(b.v0).toFixed(1) + ' g' : '–'; word(D, 'm' + i, b.k + '   ' + T, c, q, .03, away * pop(1 + i), { css: d ? J.done ? C.mint : '#ffc98a' : C.white, z: 66, wt: 500, track: 1 }); });
  L.beakers.forEach((b, i) => { const p = M.pads[i], s = i ? 1 : -1, v = b.v0, side = low(b, .03), a = away * (sel && sel != b ? 1 - sa : 1), edge = add(side, qrot(face(side), [s * BK.r, 0, 0])), busy = J && J.i == i; if (v.vol <= .5) return;
    if (busy && J.k == 'stir') { tag(D, W, 's' + i, comma(Math.round(p.rpm / 20) * 20) + ' rpm', p.lumps > .01 ? Math.round(38 * p.lumps) + '% lumps left' : 'Smooth', at([PAD.x[i] + s * PAD.r, .015, PAD.z]), s, [.04, -.02], a, p.lumps > .01 ? { col: AMBER, css: C.amber } : { col: MINT, css: C.mint }); return; }
    const seen = M.read[i]; if (p.probe && seen < 7 && !(sel == b && sa > .5)) { tag(D, W, 'p' + i, comma(p.probe * 1000) + ' mPa·s', L.text[i][2] + ', estimate', edge, s, [.05, -.045], a * cl(seen * 4) * cl(7 - seen), { col: MINT, css: C.mint }); return; }
    if (J || res) return; const f = 1 - (sel == b ? sa : 0); if (p.lumps > .01) tag(D, W, 'x' + i, Math.round(38 * p.lumps) + '%', p.air > .005 ? 'Lumps, and some air' : 'Lumps, simulated', edge, s, [.05, -.045], a * f, { col: AMBER, css: C.amber, size: .85 }); else if (p.air > .005) tag(D, W, 'x' + i, (p.air * 100).toFixed(0) + '%', 'Air, simulated', edge, s, [.05, -.045], a * f, { col: AMBER, css: C.amber, size: .85 }); });
  // reach for a beaker and it tells you what's in it
  const b = sel && sel.kind == 'beaker' ? sel : null; if (b && sa > .02) { const v = b.v0, T = L.text[b.i], c = add(b.p, [0, BK.h / 2 + .062, 0]), f = face(c), y = v => add(c, qrot(f, [0, v, 0])); above(D); if (v.vol > .5) { word(D, 'b1', T[1], y(.024), f, .034, sa * away, { z: 56, wt: 500, track: 0 }); word(D, 'b2', T[2] + '  ·  pH ' + v.r.pH.toFixed(1) + '  ·  ' + Math.round(v.T) + ' °C  ·  ' + v.vol.toFixed(0) + ' mL', y(0), f, .026, sa * away, { z: 52, wt: 500, track: 0, css: C.ice }); if (b.by.length) word(D, 'b3', b.flow ? 'Pouring' : 'Tilt to pour, swirl to mix', y(-.022), f, .022, sa * away, { z: 50, wt: 400, track: 0, css: C.steel }); } else word(D, 'b1', b.name + ' is empty', y(0), f, .03, sa * away, { z: 56, wt: 500, track: 0 }); below(D); }
  if (J?.k == 'spin') { const air = M.pads[J.i].air * 100, left = Math.ceil(30 * (1 - J.done)); tag(D, W, 'c', comma(Math.round(J.rpm / 50) * 50) + ' rpm', (air < .05 ? 'Bubble-free' : air.toFixed(1) + '% air') + ' · 0:' + String(left).padStart(2, '0') + ' simulated', at([SPIN.x - SPIN.r * .85, SPIN.h, SPIN.z]), -1, [.03, .035], away, air < .05 ? { col: MINT, css: C.mint } : {}); }
  if (J?.k == 'probe' && J.go > .2) tag(D, W, 'q', J.read ? comma(M.pads[J.i].probe * 1000) + ' mPa·s' : 'Reading', J.read ? L.text[J.i][2] + ', estimate' : 'Thickness', add(low(L.beakers[J.i], .03), qrot(face(L.beakers[J.i].p), [(J.i ? 1 : -1) * BK.r, 0, 0])), J.i ? 1 : -1, [.05, -.045], away * J.go, J.read ? { col: MINT, css: C.mint } : {});
  for (const g of L.goo) if (g.by.length && g.k) { const c = add(g.p, [0, .035, 0]); word(D, 'g' + g.src.i, Math.round(g.L * 100) + ' cm', c, face(c), .034, 1, { z: 64, wt: 500, track: 0 }); if (g.src.i == 0 && L.beakers[1].v0.vol > .5) { const o = L.beakers[1], e = low(o, BK.h); cord(D, g.p, e, MINT, .35, { b: add(mix(g.p, e, .5), [0, .03, 0]), run: 1, r: .0006 }); word(D, 'gt', 'Touch it to B to test', add(e, [0, .03, 0]), face(e), .024, .9, { z: 54, wt: 500, track: 0, css: C.mint }); } }
}
// ---------- after a test: the strand itself hangs between the beakers, and has to get through seven things ----------
function strandTest(D, W, M, L, r, at, face, turned, quiet) {
  const N = r.st.length, bad = r.st.indexOf(false), age = M.t - M.resT, seen = r == M.seen ? Math.min(N, Math.floor(age / .16)) : 0, over = seen >= N, good = r.grade == 'Success', hold = r.str ? Math.round(Math.min(r.str, r.grip)) : 0, warn = M.problem(), shy = M.sel && M.sel.kind == 'beaker' ? 1 - M.selA : 1, k = cl(age * 2.2) * shy, col = L.lookNow[0].col, m = D.gl;
  const a = at([PAD.x[0], MOUTH, PAD.z]), c = at([PAD.x[1], MOUTH, PAD.z]), late = over ? cl(age - N * .16) * shy : 0, cut = over && bad >= 0 ? (bad + .5) / N : 2, sag = .02 + .045 * late * (bad < 0 ? 1 : .3), P = u => add(mix(a, c, u), [0, .015 - 4 * u * (1 - u) * sag - (cut < 2 ? late * late * .05 * Math.exp(-(((u - cut) * 5) ** 2)) : 0), 0]), n = 28; m.depthMask(true);
  for (let i = 0; i < n * k; i++) { const u = i / n, v = (i + 1) / n; if (late > .05 && Math.abs((u + v) / 2 - cut) < .06 * late) continue; D.line(P(u), P(v), .0019 * (1 + 1.2 * Math.pow(Math.abs(u * 2 - 1), 6)), { col: col.map(x => x * 1.1), a: .95, gloss: 1.2, rim: WHITE }); }
  const K = labKit(), yaw = 2 * Math.atan2(W.dock.q[1], W.dock.q[3]); for (const e of [a, c]) metal(D, K.claw, mat(add(e, [0, .015, 0]), qmul(W.dock.q, qmul(qaxis([0, 1, 0], e == a ? 1.57 : -1.57), qaxis([1, 0, 0], 1.57))), .0055), { yw: [Math.cos(yaw), Math.sin(yaw)] });
  if (bad < 0 && late > .02) { const w = P(.5); metal(D, K.weight, mat(add(w, [0, -.004 + .05 * (1 - ease2(late)), 0]), qmul(W.dock.q, qaxis([0, 1, 0], .3 * Math.sin(D.t * .8))), .036 * cl(late * 3)), { yw: [Math.cos(yaw), Math.sin(yaw)] }); } m.depthMask(false);
  for (let i = 0; i < seen; i++) if (bad < 0 || i <= bad) { const p = P((i + .5) / N); dotAt(D, p, .02, r.st[i] ? MINT : CORAL, .8 * shy); flat(D, D.rings.bold, mat(p, face(p), .0045), r.st[i] ? MINT : CORAL, shy); }
  // the same seven, by name
  list(D, 'B', 'Test  ·  round nozzle, ' + SET.dist + ' m', STAGE.slice(0, N).map((s, i) => { const on = i < seen && (bad < 0 || i <= bad), ok = r.st[i]; return [on ? ok ? '✓' : '✕' : '·', s, '', on ? ok ? C.mint : C.coral : C.steel, on ? 1 : 0]; }), at([LIST.x[1], LIST.y, LIST.z]), turned(1), quiet);
  if (over) { const p = bad < 0 ? add(P(.5), [0, -.02, 0]) : P(cut), t = !good ? r.why + ' ' + r.tip : warn ? warn : 'Worked in ' + r.hits + ' of 5 test shots. Estimate only.', q = at([0, MOUTH + .062, PAD.z]), f = face(q); above(D); word(D, 'r1', good ? 'Holds ' + hold + ' g' : r.grade == 'Close' ? 'Close' : 'It won\'t hold', q, f, .044, late, { z: 74, wt: 400, track: 0, css: good ? C.mint : r.grade == 'Close' ? C.amber : C.coral }); wrap(t, 46).slice(0, 2).forEach((l, i) => word(D, 'r2' + i, l, add(q, [0, -.027 - i * .02, 0]), f, .024, late, { z: 54, wt: 400, track: 0, css: '#d5eef7' })); below(D); if (good) { const s = P(.5); word(D, 'r3', SET.load + ' g goal', add(s, [0, -.052, .02]), face(s), .02, late, { z: 60, wt: 500, track: 0, css: C.steel }); } }
}

// ---------- the centrifuge ----------
function spinner(D, M, H, K, at, dk, flatQ, k0, model, dim, glass, clear) {
  const R = D.rings, J = M.job && M.job.k == 'spin' ? M.job : null, c = at([SPIN.x, BENCH.top, SPIN.z]), h = SPIN.h, r = SPIN.r, body = qmul(dk.q, qaxis([0, 1, 0], SPIN.yaw)), q = qmul(dk.q, qaxis([0, 1, 0], M.rotor)), up = y => add(c, [0, y, 0]), run = J ? J.rpm / 2000 : 0, hi = M.sel == 'spin' ? M.selA * .5 : 0, idle = D.t * .25 + M.rotor * .6, o = { dim, hi };
  model(K.bowl, c, body, k0, o); model(K.sun, c, qmul(dk.q, qaxis([0, 1, 0], idle)), k0, o); for (let i = 0; i < 3; i++) { const a = i * 2.094 + .4; model(K.planet, add(c, qrot(body, [Math.sin(a) * .0435, 0, Math.cos(a) * .0435])), qmul(dk.q, qaxis([0, 1, 0], -idle * 30 / 14)), k0, o); } model(K.arm, c, q, k0, o);
  clear(() => { flat(D, R.arcs, mat(up(SPIN.deck + .002), qmul(flatQ, qaxis([0, 0, 1], M.rotor + D.t * .2)), r * .82), ICE, (.3 + .5 * run) * dim); D.glow(up(.016), flatQ, r * 1.1, BLUE, (.35 + .6 * run) * dim); if (run > .02) { flat(D, R.arcs, mat(up(h + .004), qmul(flatQ, qaxis([0, 0, 1], M.rotor * 1.3)), r * .98), WHITE, run); D.glow(up(.05), flatQ, r * 1.3, ICE, .3 * run); } });
  if (J && J.done > 0 && J.done < 1) { const n = Math.ceil(J.done * 48), p = a => up(h + .005).map((x, k) => x + qrot(dk.q, [Math.sin(a) * r * 1.12, 0, -Math.cos(a) * r * 1.12])[k]); clear(() => { for (let i = 0; i < n; i++) cord(D, p(i / 48 * 6.2832), p((i + 1) / 48 * 6.2832), AMBER, 1, { r: .0016 }); }); }
  // the lid is hinged at the back. Bring a beaker near and it opens for you
  const lq = qmul(dk.q, qaxis([1, 0, 0], 1.25 * M.lid)), lid = add(add(up(h), qrot(dk.q, [0, 0, -r])), qrot(lq, [0, 0, r])); model(K.lid, lid, lq, k0, o); D.labLid = () => glass(H.dome, mat(lid, lq, r * .97 * k0), { a: .05 * dim, rim: mul(ICE, dim) });
}

// ---------- HELIX's arm: carries jars and beakers, dips the probe, and otherwise looks things over ----------
function arm(D, W, M, L, K, at, dk, flatQ, k0, away, model) {
  if (away < .3) return; const gl = D.gl, t = D.t, J = M.job, probe = J?.k == 'probe' ? J : null, carry = J?.k == 'dose' ? J.jar : J?.k == 'spin' && (J.t < 2 || J.t > 6.2) ? L.beakers[J.i] : null, sh = at([.1, .74, -.36]), park = add(at([.05, .47, -.24]), [.012 * Math.sin(t * .5), .008 * Math.sin(t * .9), 0]), metalic = { col: [.24, .28, .32], rim: mul(ICE, .7), a: .98, gloss: 1.5, form: k0 };
  let want = park, ap = [0, -1, 0], hold = null; if (carry) { const r = carry.kind == 'jar' ? JR.r : BK.r * carry.s, back = norm(qrot(dk.q, [0, .25, -1])); hold = [add(carry.p, [0, carry.kind == 'jar' ? 0 : .015, 0]), r]; want = add(hold[0], mul(back, r * 1.55)); ap = mul(back, -1); }
  else if (probe) { const b = L.beakers[J.i]; want = mix(mix(park, add(b.p, [.008, BK.h / 2 + .06, 0]), J.go), add(L.surface(b), [.008, -.012, 0]), J.dip); }
  else if (!J && !M.sel && !L.result) { const u = Math.sin(t * .23), k = cl((Math.sin(t * .31) + .2) * 1.6); want = mix(park, at([.12 * u, .235, -.075]), k * .9); } // nothing to do, so it looks over the beakers
  // the drawn arm eases to where it's wanted, but stays on what it's holding
  const a = D.labArm, dt = a && t >= a.t && t - a.t < .5 ? t - a.t : 9, s = 1 - Math.exp(-dt * (carry || probe ? 14 : 3)), tip = a ? mix(a.tip, want, dt > 1 ? 1 : s) : want, dir = a && dt < 1 ? norm(mix(a.dir, ap, 1 - Math.exp(-dt * 9))) : ap; D.labArm = { tip, dir, t };
  flexArm(D, sh, [0, -1, 0], tip, dir, metalic, ICE, !!probe, .0095, 16); if (hold && len(sub(tip, want)) < .03) model(K.claw, hold[0], qmul(dk.q, FLAT), hold[1] * 1.08, {});
  gl.depthMask(false); flat(D, D.rings.bold, mat(add(sh, [0, .004, 0]), flatQ, .03), ICE, .9 * away); dotAt(D, sh, .06, ICE, .4 * away); if (!carry) dotAt(D, tip, .02, probe ? MINT : ICE, .7);
  if (!J && !M.sel && !L.result && tip[1] - W.dock.p[1] < .3) { const c = at([.12 * Math.sin(t * .23), .09, -.02]); for (const x of [-.02, 0, .02]) cord(D, tip, add(c, qrot(dk.q, [x, 0, 0])), ICE, .16, { r: .0004 }); } gl.depthMask(true);
}

// ---------- the scan: beaker A comes up, a ring reads it, and the mix comes apart into what it's made of ----------
function inside(D, W, M, L, H, K, at, flatQ, mk, low, press) {
  const gl = D.gl, R = D.rings, t = D.t, b = L.beakers[0], v = b.v0, p = M.pads[0], sc = M.scan, f = M.forecast, day = M.day, u = ease2(M.layers), face = q => D.facing(q), eta = thick(v);
  if (sc > 0 && sc < 1) { const a = cl(sc * 12) * cl((1 - sc) * 12), y = BK.h * b.s * (.62 - 1.2 * sc), c = add(b.p, [0, y, 0]), r = .078 * (.7 + .3 * a), M0 = mat(c, flatQ, r); gl.depthMask(true); D.surf(H.torus, M0, { col: [.08, .11, .14], a: .95 * a, gloss: 1.2 }); gl.depthMask(false); for (const s of [1.07, .93]) flat(D, R.thin, mat(c, flatQ, r * s), WHITE, a); flat(D, R.arcs, mat(c, qmul(flatQ, qaxis([0, 0, 1], t * 2)), r * 1.18), ICE, a); D.fuzzy(R.bold, M0, BLUE, 1.3 * a, .01); D.glow(c, flatQ, r * .95, ICE, .5 * a); word(D, 'sc', 'Scanning  ' + Math.round(sc * 20) * 5 + '%', add(at([0, .28, 0]), [0, 0, 0]), face(b.p), .034, a, { z: 52, wt: 500, track: 2, css: C.ice }); }
  // properties sit on the beaker as the ring passes them
  const mins = p.made ? Math.max(0, Math.round((Date.now() - p.made) / 60000)) : null, ago = mins == null ? 'Age unknown' : mins < 1 ? 'Made just now' : mins < 90 ? 'Made ' + mins + ' min ago' : 'Made ' + Math.round(mins / 60) + ' h ago', edge = (s, y) => add(low(b, y), qrot(face(b.p), [s * BK.r * b.s, 0, 0]));
  tag(D, W, 'i0', 'pH ' + v.r.pH.toFixed(1), Math.round(v.T) + ' °C · ' + ago, edge(-1, .06), -1, [.07, .015], mk * cl(sc * 6 - 1.5)); tag(D, W, 'i1', comma(eta * 1000) + ' mPa·s', L.text[0][2] + ', estimate', edge(-1, .02), -1, [.07, -.06], mk * cl(sc * 6 - 3.5));
  const B = L.beakers[1].v0, sets = mM(B, 'Ca') > .004 ? 'Calcium' : mM(B, 'bor') > .004 ? 'Borax' : mM(B, 'ac') > .02 ? 'Vinegar' : ''; if (f) tag(D, W, 'i2', sets || 'Nothing', sets ? 'In B, sets it solid' : 'In B to set it', L.surface(L.beakers[1]), 1, [.08, .06], mk * u, sets ? {} : { col: AMBER, css: C.amber });
  // the mix, layer by layer, biggest first. Water also counts the small amount of dissolved salt
  const total = mass(v) || 1, solids = [...Object.keys(POLY).filter(k => k != 'pva').map(k => [POLY[k], v.x[k] || 0]), ['PVA', (v.x.pva || 0) * .04]].filter(x => x[1] / total > .001).sort((a, b) => b[1] - a[1]).slice(0, 3), wet = (1 - solids.reduce((s, x) => s + x[1], 0) / total) * 100, rows = [['Water', wet, [.55, .82, .95]], ...solids.map(([n, m]) => [n, m / total * 100, /glue|latex/i.test(n) ? [.95, .94, .9] : [.93, .8, .55]]), ['Air', p.air * 100, [.8, .93, 1]]];
  if (u > .01) rows.forEach(([n, x, col], i) => { const k = cl(u * 1.5 - i * .1), c = add(at([0, .235 + i * .052, .02]), [0, (k - 1) * .09 + .002 * Math.sin(t * .9 + i), 0]), hh = .008 + .022 * Math.sqrt(x / 100), r = .044, q = qmul(W.dock.q, qaxis([0, 1, 0], t * .15 * (i % 2 ? 1 : -1))); if (k < .02) return; gl.depthMask(true);
    if (n == 'Air') { for (let j = 0; j < 16 && x > .05; j++) { const a = j * 2.4 + t * .1, z = Math.sqrt((j + .5) / 16) * r * .9; D.surf(R.ball, mat(add(c, [z * Math.cos(a), hh * Math.sin(t + j), z * Math.sin(a)]), qid(), .0022 + .0014 * (j % 3)), { col: [.7, .9, 1], a: .8 * k, gloss: 1.2, rim: WHITE }); } }
    else if (/glue|latex/i.test(n)) for (let j = 0; j < 34; j++) { const a = j * 2.4, z = Math.sqrt((j + .5) / 34) * r * .9; D.surf(R.ball, mat(add(c, qrot(q, [z * Math.cos(a), hh * .4 * Math.sin(j * 7.3), z * Math.sin(a)])), qid(), .0032 + .0016 * (j * 13 % 5) / 5), { col, a: 1, gloss: .7, rim: mul(ICE, .5) }); }
    else if (i) D.surf(K.chains, mat(c, q, [r, hh, r]), { col, a: 1, gloss: .7, rim: mul(ICE, .5) });
    gl.depthMask(false); D.surf(H.puck, mat(sub(c, [0, hh / 2, 0]), q, [r * k, hh, r * k]), { col: col.map(y => y * (i ? .3 : .55)), a: i ? .06 : .35, gloss: .7, rim: mul(ICE, .8) }); flat(D, R.thin, mat(sub(c, [0, hh / 2, 0]), flatQ, r * 1.06), ICE, .7 * k); tag(D, W, 'y' + i, x.toFixed(1) + '%', n, add(c, qrot(face(c), [(i % 2 ? -1 : 1) * r, 0, 0])), i % 2 ? -1 : 1, [.06, .01], mk * k, { size: .85, ...(n == 'Air' ? x > .05 ? { col: AMBER, css: C.amber } : { col: MINT, css: C.mint } : {}) }); });
  // the verdict, and today so far
  if (f) { const hold = f.str ? Math.round(Math.min(f.str, f.grip)) : 0, q = at([0, .035, .13]), a = mk * u, up = qmul(W.dock.q, qaxis([1, 0, 0], -.6)), small = { z: 58, wt: 400, track: 0, css: C.steel }; above(D); word(D, 'v1', f.ready ? 'Ready to load  ·  holds about ' + hold + ' g' : M.problem() || f.why || 'Needs work', q, up, .036, a, { z: 56, wt: 500, track: 0, css: f.ready ? C.mint : C.amber }); word(D, 'v2', 'Started ' + new Date(M.since).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) + '  ·  ' + RECIPES[M.recipe].name + '  ·  estimates', add(q, [0, -.038, .024]), up, .024, a, small); word(D, 'v3', [f.hits != null ? f.hits + ' of 5 test shots' : '', day.tests ? day.tests + (day.tests > 1 ? ' tests today' : ' test today') + ', last held ' + day.last : 'No tests yet today'].filter(Boolean).join('  ·  '), add(q, [0, -.021, .014]), up, .024, a, small); below(D); }
  above(D); press(D, M.backBtn, M, () => 1); below(D);
}
