// Draws the web lab: the floating bench, jar rail, scales, stirrers, centrifuge, probe arm, panels and lab mode.
import { cl, add, sub, mul, len, norm, mix, qid, qmul, qaxis, qrot, qfrom, mat } from './math.js?v=39';
import { Mesh } from './shapes.js?v=39';
import { BK, JR, STAGE } from './lab.js?v=39';
import { BENCH, PAD, SPIN, RAIL, RECIPES, mass } from './station.js?v=39';
import { POLY, SET, pct, mM, thick } from './chem.js?v=39';
import { BLUE, ICE, WHITE, panelBg, flexArm, fabTex, latheMesh, ease2, wrap } from './draw.js?v=39';

const AMBER = [1, .63, .25], MINT = [.44, .94, .63], C = { ice: '#8fe6ff', white: '#f2fbff', steel: '#8fb4c6', amber: '#ffa040', mint: '#6ff0a0', coral: '#ff8a7a', faint: 'rgba(143,230,255,.35)' };
const line = rim => ({ glow: 1, a: 0, rim }), FLAT = qaxis([1, 0, 0], -Math.PI / 2), comma = n => Math.round(n).toLocaleString('en-US');
const NAMES = { lact: 'Ca lactate', cacl: 'Ca chloride' };

// ---------- shapes only this room uses ----------
function shapes(D) {
  if (D.labShapes) return D.labShapes; const slab = new Mesh(), w = BENCH.w / 2, c = .025, { z0, z1, top } = BENCH, th = .016;
  const edge = [[-w + c, z0], [w - c, z0], [w, z0 + c], [w, z1 - c], [w - c, z1], [-w + c, z1], [-w, z1 - c], [-w, z0 + c]], up = edge.map(([x, z]) => [x, top, z]), lo = edge.map(([x, z]) => [x, top - th, z]);
  for (let i = 1; i < 7; i++) { slab.tri(up[0], up[i + 1], up[i]); slab.tri(lo[0], lo[i], lo[i + 1]); } for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; slab.quad(up[i], up[j], lo[j], lo[i]); }
  const n = 40, half = (12 - 1) / 2 * RAIL.step + .05, y = RAIL.y - JR.h / 2 - .003, arc = (r, y) => [...Array(n + 1)].map((_, i) => { const a = -half + 2 * half * i / n; return [r * Math.sin(a), y, .56 - r * Math.cos(a)]; });
  const rail = new Mesh().grid([arc(RAIL.r - .028, y), arc(RAIL.r + .028, y), arc(RAIL.r + .028, y - .006), arc(RAIL.r - .028, y - .006), arc(RAIL.r - .028, y)]);
  // liquid with a whirlpool in it, from still to deep
  const vortex = [...Array(9)].map((_, k) => { const d = k / 8 * .8, P = [[.001, 0], [.9, 0], [.93, .02], [.93, 1 + d * .3]]; for (let i = 1; i <= 10; i++) { const r = 1 - i / 10; P.push([Math.max(.001, .93 * r), 1 + d * .3 - d * (1 - r * r)]); } return latheMesh(P, 36); });
  // a panel that bows toward you
  const bow = new Mesh(); for (let i = 0; i < 12; i++) { const P = u => [u - .5, 0, .5 * (u - .5) ** 2], a = P(i / 12), b = P((i + 1) / 12), q = (p, y) => [p[0], y, p[2]]; bow.quad(q(a, -.5), q(b, -.5), q(b, .5), q(a, .5), [[i / 12, 1, 0], [(i + 1) / 12, 1, 0], [(i + 1) / 12, 0, 0], [i / 12, 0, 0]]); }
  return D.labShapes = { slab, rail, railEdge: new Mesh().tube(arc(RAIL.r - .029, y - .003), .0011, false, 5), front: new Mesh().tube([[-w + c, top - th / 2, z1 + .001], [w - c, top - th / 2, z1 + .001]], .0013, false, 5), vortex, bow,
    disc: latheMesh([[.001, 1], [.97, 1], [1, .85], [1, .1], [.95, 0], [.001, 0]], 40), bowl: latheMesh([[.85, 0], [1, .12], [1.02, .92], [1, 1], [.91, 1], [.91, .14], [.001, .14]], 48), dome: latheMesh([...Array(9)].map((_, i) => { const a = i / 8 * Math.PI / 2; return [Math.max(.001, Math.cos(a)), .42 * Math.sin(a)]; }), 48), cup: latheMesh([[.001, 0], [1, 0], [1, 1], [.001, 1]], 24), bar: new Mesh().tube([[-1, 0, 0], [1, 0, 0]], .22, false, 8), torus: new Mesh().tube([...Array(64)].map((_, i) => { const a = i / 64 * 6.2832; return [Math.cos(a), Math.sin(a), 0]; }), .055, true, 10) };
}

// ---------- panels ----------
// A changing panel is repainted at most ten times a second. In between, the last picture stays up.
function live(D, slot, key, w, h, f) { const P = D.labP = D.labP || {}, o = P[slot]; if (o && o.key != key && D.t - o.t < .1 && D.t >= o.t) { const t = D.tex.get(o.key); if (t) return t; } if (!o || o.key != key) P[slot] = { key, t: D.t }; return fabTex(D, key, slot, w, h, f); }
const font = (g, wt, z, track = 0) => { g.font = `${wt} ${z}px Saira, sans-serif`; try { g.letterSpacing = track + 'px'; } catch {} };
const fit = (g, t, w) => { while (g.measureText(t).width > w && t.length > 3) t = t.slice(0, -2) + '…'; return t; };
function frame(g, w, h, title, right) { panelBg(g, w, h, 'rgba(6,18,26,.86)', 'rgba(143,230,255,.6)'); g.textBaseline = 'middle'; font(g, 600, 27, 5); g.fillStyle = C.ice; g.textAlign = 'left'; g.fillText(title, 44, 54); if (right) { font(g, 500, 24, 1); g.textAlign = 'right'; g.fillText(right, w - 40, 54); g.textAlign = 'left'; } g.fillStyle = C.faint; g.fillRect(44, 82, w - 88, 2); }
function row(g, w, y, name, val, col, dim) { font(g, 500, 32); g.fillStyle = dim ? C.steel : C.white; g.textAlign = 'left'; const v = w - 88; g.fillText(name, 44, y); font(g, 500, 29); g.fillStyle = col || C.ice; g.textAlign = 'right'; g.fillText(fit(g, val, v * .62), w - 44, y); g.textAlign = 'left'; g.fillStyle = 'rgba(143,230,255,.12)'; g.fillRect(44, y + 26, v, 1.5); }
function foot(g, h, t) { font(g, 400, 22); g.fillStyle = '#7f9fb0'; g.textAlign = 'left'; g.fillText(t, 44, h - 34); }
function badge(g, w, y, t, col, a = 1) { g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = 3; g.strokeRect(44, y, w - 88, 58); g.fillStyle = col; font(g, 600, 27, 4); g.textAlign = 'center'; g.fillText(t, w / 2 + 2, y + 31); g.textAlign = 'left'; g.globalAlpha = 1; }

function recipePanel(D, M) {
  const rows = M.rows(), S = RECIPES[M.recipe], J = M.job, now = rows.findIndex(r => !r.ok), key = 'lr|' + S.name + '|' + rows.map(r => (r.ok ? 1 : 0) + ':' + (r.id ? r.got.toFixed(1) : '')).join() + (J ? J.k : '');
  return live(D, 'labL', key, 640, 700, (g, w, h) => { frame(g, w, h, 'RECIPE  ·  ' + S.name.toUpperCase()); let y = 130, last = 'A';
    rows.forEach((r, i) => { if (r.bk != last) { y += 18; last = r.bk; } font(g, 600, 24); g.fillStyle = C.steel; g.fillText(r.bk, 44, y); font(g, i == now ? 600 : 500, 32); g.fillStyle = r.ok || i == now ? C.white : C.steel; g.fillText(r.name, 80, y); font(g, 500, 28); g.textAlign = 'right'; g.fillStyle = r.ok ? C.mint : i == now ? C.amber : C.steel; g.fillText((r.ok ? '✓ ' : '') + (r.goal || (r.want - r.got < r.want && !r.ok ? r.got.toFixed(1) + ' / ' : '') + r.want + (r.unit == 'g' ? ' g' : ' mL')), w - 44, y); g.textAlign = 'left'; g.fillStyle = 'rgba(143,230,255,.12)'; g.fillRect(44, y + 27, w - 88, 1.5); y += 60; });
    foot(g, h, now < 0 ? 'All in. Press Test.' : 'Press Dose, or pour by hand.'); });
}
function scaleBar(g, w, y, eta, label) { const bw = w - 88, u = cl((Math.log10(Math.max(eta, .001)) + 3) / 4.6), names = ['WATER', 'SYRUP', 'HONEY', 'PASTE']; font(g, 600, 22, 3); g.fillStyle = C.steel; g.fillText('THICKNESS', 44, y); g.textAlign = 'right'; g.fillStyle = label ? C.white : C.steel; font(g, 500, 26); g.fillText(label || 'Press Probe', w - 44, y); g.textAlign = 'center';
  names.forEach((s, i) => { g.fillStyle = 'rgba(143,230,255,.12)'; g.fillRect(44 + i * bw / 4 + 2, y + 24, bw / 4 - 4, 14); font(g, 500, 18, 2); g.fillStyle = C.steel; g.fillText(s, 44 + (i + .5) * bw / 4, y + 58); }); g.textAlign = 'left'; if (label) { g.fillStyle = '#fff'; g.fillRect(42 + bw * u, y + 16, 5, 30); } }
function mixPanel(D, M, L) {
  const J = M.job, i = J ? J.i : 0, b = L.beakers[i], p = M.pads[i], v = b.v0, d = J && J.k == 'dose' ? J : null, name = 'BEAKER ' + b.k;
  if (J && J.k == 'spin') { const air = p.air * 100, left = Math.ceil(30 * (1 - J.done)), rpm = Math.round(J.rpm / 50) * 50; return live(D, 'labR', 'ls|' + [b.k, air.toFixed(1), left, rpm], 640, 700, (g, w, h) => { frame(g, w, h, 'SPIN  ·  ' + name);
    row(g, w, 130, 'Mode', 'Mix and degas'); row(g, w, 194, 'Spin', comma(rpm) + ' rpm'); row(g, w, 258, 'Time left', '0:' + String(left).padStart(2, '0')); row(g, w, 322, 'Bubbles', air.toFixed(1) + '%', air < .05 ? C.mint : C.amber); row(g, w, 386, 'Balance', 'Counterweight ✓', C.mint);
    font(g, 600, 22, 3); g.fillStyle = C.steel; g.fillText('AIR IN THE MIX', 44, 460); g.fillStyle = 'rgba(143,230,255,.12)'; g.fillRect(44, 482, w - 88, 14); g.fillStyle = C.amber; g.fillRect(44, 482, (w - 88) * cl(air / 14), 14); if (air < .05) badge(g, w, 540, 'BUBBLE-FREE', C.mint); foot(g, h, 'Simulated, and the clock is sped up.'); }); }
  const lumps = Math.round(38 * p.lumps), rpm = Math.round(p.rpm / 20) * 20, air = (p.air * 100).toFixed(0), T = Math.round(v.T), pH = v.vol > .5 ? v.r.pH.toFixed(1) : '–', eta = p.probe, dose = d ? (d.base + d.got).toFixed(d.unit == 'g' ? 2 : 0) + ' / ' + (d.unit == 'g' ? d.want.toFixed(2) + ' g' : d.want + ' mL') : L.text[i][0], on = d && !d.done;
  return live(D, 'labR', 'lm|' + [b.k, lumps, rpm, air, T, pH, eta.toFixed(3), dose, on], 640, 700, (g, w, h) => { frame(g, w, h, 'MIX  ·  ' + name); row(g, w, 130, d ? 'Dose' : 'In it', dose, on ? C.amber : d ? C.mint : C.ice); row(g, w, 192, 'Stir', rpm + ' rpm'); row(g, w, 254, 'Lumps', lumps + '%', lumps ? C.amber : C.mint); row(g, w, 316, 'Air', air + '%', +air ? C.amber : C.mint); row(g, w, 378, 'pH', pH); row(g, w, 440, 'Temp', T + ' °C', p.warm ? C.amber : C.ice);
    scaleBar(g, w, 512, eta, eta ? comma(eta * 1000) + ' mPa·s' : ''); foot(g, h, 'Estimates. Lumps and air are simulated.'); });
}
// after Test: the seven things a shot has to get through, ticked off one by one
function strandPanel(D, M, L) {
  const r = L.result, n = r.st ? r.st.length : 0, seen = r == M.seen ? Math.min(n, Math.floor((M.t - M.resT) / .16)) : 0, bad = r.st ? r.st.indexOf(false) : 0, over = seen >= n, good = r.grade == 'Success', hold = r.str ? Math.round(Math.min(r.str, r.grip)) : 0, warn = M.problem();
  return live(D, 'labR', 'lp|' + [r.grade, seen, bad, hold, warn, r.why], 640, 700, (g, w, h) => { frame(g, w, h, 'PREDICTED STRAND'); font(g, 400, 25); g.fillStyle = C.steel; g.fillText(n ? 'A + B, round nozzle, ' + SET.dist + ' m' : 'Beaker A is empty', 44, 116);
    STAGE.slice(0, n || 7).forEach((s, i) => { const y = 162 + i * 46, on = i < seen, reach = bad < 0 || i <= bad, ok = r.st && r.st[i]; font(g, 600, 28); g.fillStyle = !on || !reach ? 'rgba(143,180,198,.5)' : ok ? C.mint : C.coral; g.fillText(!on || !reach ? '○' : ok ? '✓' : '✕', 44, y); font(g, 500, 31); g.fillStyle = on && reach ? C.white : 'rgba(143,180,198,.6)'; g.fillText(s, 88, y); });
    if (over) { const t = n ? (good ? 'Worked ' + r.hits + ' of 5 test shots.' + (warn ? ' ' + warn : '') : r.why + ' ' + r.tip) : r.why; font(g, 400, 25); g.fillStyle = good && warn ? '#ffd2a0' : '#cfe4ee'; wrap(t, 44).slice(0, 3).forEach((l, i) => g.fillText(l, 44, 496 + i * 31)); badge(g, w, 588, good ? 'HOLDS ' + hold + ' G  ·  GOAL ' + SET.load : r.grade.toUpperCase(), good ? C.mint : r.grade == 'Close' ? C.amber : C.coral); }
    font(g, 400, 21); g.fillStyle = '#7f9fb0'; g.textAlign = 'right'; g.fillText('Estimate only', w - 44, 116); g.textAlign = 'left'; });
}
function readout(D, slot, tag, big, small, col) { return live(D, 'labS' + slot, 'lq' + [slot, tag, big, small, col], 420, 124, (g, w, h) => { panelBg(g, w, h, 'rgba(6,18,26,.8)', col || 'rgba(143,230,255,.6)', col); g.textBaseline = 'middle'; font(g, 600, 32); g.fillStyle = C.steel; g.fillText(tag, 28, 40); font(g, 600, 54); g.fillStyle = C.white; g.textAlign = 'right'; g.fillText(big, w - 26, small ? 48 : 64); if (small) { font(g, 500, 28); g.fillStyle = col || C.ice; g.fillText(small, w - 26, 96); } }); }
function callout(D, p, off, title, sub, col, hex, a = 1) { const f = D.facing(p), q = add(p, qrot(f, off)); D.line(p, q, .0006, line(col)); D.glow(p, f, .008, col, .9); const t = D.text('lc' + title + sub, [title, sub], { size: 46, weight: 500, color: hex, bg: 'rgba(6,18,26,.8)', edge: 'rgba(143,230,255,.5)' }), h = .04; D.card(t, add(q, qrot(f, [Math.sign(off[0]) * h * t.w / t.h / 2, 0, 0])), f, h, a); }

// ---------- the room ----------
export function webLab(D, W, S) {
  const gl = D.gl, t = D.t, L = W.lab, M = L.room, R = D.rings, H = shapes(D), dk = W.dock, J = M.job, mk = M.modeK, bench = 1 - .72 * mk, away = 1 - mk;
  const pop = i => ease2((W.modT - .1 - i * .05) / .5), at = v => M.at(v), flat = qmul(dk.q, FLAT), dockM = mat(dk.p, dk.q, 1), low = (b, y) => add(b.p, mul(qrot(b.q, [0, 1, 0]), (y - b.h / 2) * b.s)), clear = f => { gl.depthMask(false); f(); gl.depthMask(true); };
  const pipe = (a, b, r, o) => { const d = sub(b, a), l = len(d); if (l > 1e-4) D.surf(R.pipe, mat(a, qfrom([0, 0, 1], d), [r, r, l * 1.06]), o); }, strand = (pts, r, o) => { for (let i = 1; i < pts.length; i++) pipe(pts[i - 1], pts[i], r[i - 1], o); };
  const glass = (m, X, o) => clear(() => { gl.enable(gl.CULL_FACE); for (const f of [gl.BACK, gl.FRONT]) { gl.cullFace(f); D.surf(m, X, { col: [.03, .07, .09], a: .1, gloss: .9, scan: .2, ...o }); } gl.disable(gl.CULL_FACE); });
  const k0 = pop(0); if (k0 <= 0) return;

  // the bench is a sheet of dark glass, and the jars stand on a curved rail behind it
  clear(() => { D.surf(H.slab, dockM, { col: [.05, .08, .1], a: .5 * bench * k0, rim: mul(ICE, .5 * bench), gloss: .7 * bench, form: k0 }); if (away > .02) D.surf(H.rail, dockM, { col: [.05, .08, .1], a: .6 * away, rim: mul(ICE, .5 * away), gloss: .7 * away, form: k0 }); });
  D.surf(H.front, dockM, line(mul(ICE, 1.1 * bench * k0))); if (away > .02) D.surf(H.railEdge, dockM, line(mul(ICE, .8 * away * k0))); clear(() => { D.fuzzy(H.front, dockM, BLUE, .8 * bench * k0, .006); D.fuzzy(H.railEdge, dockM, BLUE, .5 * away * k0, .004); });

  // stirrer pads. The ring turns with the magnet and glows amber when it's warming
  M.pads.forEach((p, i) => { const c = at([PAD.x[i], BENCH.top, PAD.z]), top = add(c, [0, PAD.h + .001, 0]), k = pop(i) * bench, rim = p.warm ? AMBER : ICE; D.surf(H.disc, mat(c, dk.q, [PAD.r * k0, PAD.h, PAD.r * k0]), { col: [.06, .08, .1], a: .85 * bench, rim: mul(rim, .6 * bench), gloss: bench }); D.surf(R.bold, mat(top, flat, PAD.r * .97 * k0), line(mul(rim, k)));
    if (p.rpm > 5) D.surf(R.arcs, mat(add(top, [0, .001, 0]), qmul(flat, qaxis([0, 0, 1], p.turn * 2)), PAD.r * .82), line(mul(WHITE, cl(p.rpm / 300)))); clear(() => { D.fuzzy(R.bold, mat(top, flat, PAD.r * .97), p.warm ? [1, .5, .15] : BLUE, (.5 + .3 * cl(p.rpm / 600)) * k, .006); if (p.warm) D.glow(top, flat, PAD.r * 1.5, AMBER, .3 + .08 * Math.sin(t * 3)); }); });

  spinner(D, M, H, at, dk, flat, bench, k0, glass, clear);

  // what's in the beakers goes first, so the glass goes over it
  L.beakers.forEach((b, i) => { const p = M.pads[i], k = b.s * pop(i), c = L.lookNow[i], lv = b.v0.vol / BK.max, HH = BK.h - .014, base = low(b, BK.floor); if (b.v0.vol <= .5) return;
    const stir = cl(p.rpm / 600), o = { col: c.col.map(x => x * 1.05), a: c.a, gloss: c.set == 'gel' ? 1 : .6, rim: mul(ICE, .55) }, u = c.set ? .25 : 1, r = BK.r / HH, tall = Math.max(.012, lv) * HH * k;
    // lumps and bubbles sit inside the liquid, so they're drawn before it
    if (p.lumps > .01) for (let j = 0; j < 14; j++) { const z = cl(p.lumps * 1.5 - (j % 5) * .1) * (.004 + .0025 * ((j * 37 % 10) / 10)) * k, a = j * 2.4 + p.turn * (3 + j % 3), q = (.25 + .6 * ((j * 53 % 14) / 14)) * BK.r * .85 * k, y = tall * (.12 + .72 * ((j * 29 % 14) / 14)); if (z > .0004) D.surf(R.ball, mat(add(base, qrot(b.q, [q * Math.cos(a), y, q * Math.sin(a)])), b.q, z), { col: [.95, .9, .76], a: 1, gloss: .1, rim: mul(ICE, .3) }); }
    if (p.air > .004) for (let j = 0; j < 18; j++) { const life = J && J.k == 'spin' && J.i == i ? (t * .9 + j * .618) % 1 : (j * 47 % 18) / 18 + .02 * Math.sin(t + j), z = .0013 * (1 + j % 3 * .5) * cl(p.air / .14 * 2.4 - j / 18) * k, a = j * 2.4 + p.turn, q = (.2 + .7 * ((j * 31 % 18) / 18)) * BK.r * .85 * k; if (z > .0003) D.surf(R.ball, mat(add(base, qrot(b.q, [q * Math.cos(a), tall * cl(life, .04, .94), q * Math.sin(a)])), b.q, z), { col: [.7, .9, 1], a: .8, gloss: 1.2, rim: WHITE }); }
    if (stir > .04 && b.rest && !b.by.length) D.surf(H.vortex[Math.round(stir * 8)], mat(base, qmul(b.q, qaxis([0, 1, 0], p.turn)), [BK.r * k, tall, BK.r * k]), o);
    else D.surf(R.fill, mat(base, b.q, [BK.r * k, HH * k, BK.r * k]), { ...o, liq: [Math.max(.012, lv), b.lean[0] * r * u, b.lean[1] * r * u] });
    if (stir > .04) { const o2 = line(mul(WHITE, .55 * stir)), y = tall * (1 - .2 * stir); for (const [q, s] of [[.5, 2.2], [.8, 1.5]]) D.surf(R.arc, mat(add(base, [0, y * (.75 + .3 * q), 0]), qmul(flat, qaxis([0, 0, 1], p.turn * s)), BK.r * q * k), o2); }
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

  // the probe arm hangs from up behind the bench and dips into the mix
  const probe = J && J.k == 'probe' ? J : null, target = L.beakers[probe ? J.i : 0], sh = at([.1, .74, -.36]), park = add(at([.05, .47, -.24]), [0, .006 * Math.sin(t * .9), 0]), over = add(target.p, [.008, BK.h / 2 + .06, 0]), dip = add(L.surface(target), [.008, -.012, 0]), down = [0, -1, 0], tip = probe ? mix(mix(park, over, J.go), dip, J.dip) : park, metal = { col: [.3, .34, .38], rim: mul(ICE, .7 * away), a: .97, gloss: 1.4, form: k0 };
  if (away > .3) { flexArm(D, sh, down, tip, down, metal, ICE, false, .0095, 18); D.surf(H.disc, mat(add(sh, [0, -.004, 0]), dk.q, [.026, .016, .026]), { col: [.06, .08, .1], a: .95 }); D.surf(R.thin, mat(add(sh, [0, .006, 0]), flat, .027), line(ICE)); }

  gl.depthMask(false); // words from here on
  const tilt = qmul(dk.q, qaxis([1, 0, 0], -.75)), side = s => qmul(dk.q, qmul(qaxis([0, 1, 0], -s * .62), qaxis([1, 0, 0], -.22)));
  if (away > .05) {
    L.jars.forEach((b, i) => { if (b.st || b.away) return; const held = b.by.length, hi = b.hot > .4 || b.auto, big = held || b.hot > .4, f = D.facing(b.p), c = held ? add(b.p, [0, .062, 0]) : add(b.auto ? M.jarSpot(b.i, L.jars.length).p : b.p, qrot(f, [0, big ? -.062 : -.053, .034])); D.card(D.text('j' + b.name + hi, [big ? b.name : NAMES[b.id] || b.name], { size: 52, weight: 500, color: b.auto ? '#ffd2a0' : hi ? '#fff' : '#bfe6f2', bg: hi ? 'rgba(20,62,78,.88)' : 'rgba(3,10,14,.5)' }), c, f, big ? .03 : .0165, pop(2 + i * .3) * away); });
    L.beakers.forEach((b, i) => { const d = J && J.k == 'dose' && J.i == i ? J : null, there = b.rest && !(J && J.k == 'spin' && J.i == i), g = mass(b.v0), T = d ? (d.base + d.got).toFixed(d.unit == 'g' ? 2 : 0) + (d.unit == 'g' ? ' g' : ' mL') : there ? g.toFixed(1) + ' g' : '–', rpm = Math.round(M.pads[i].rpm / 20) * 20, sub = d ? (d.done ? '✓ ' : '→ ') + d.want + ' ' + d.unit : rpm ? rpm + ' rpm' : ''; D.card(readout(D, i, b.k, T, sub, d ? (d.done ? C.mint : C.amber) : null), at([PAD.x[i], BENCH.top + .017, .068]), tilt, .036, pop(1 + i) * away); });
    const rpm = J && J.k == 'spin' ? Math.round(J.rpm / 50) * 50 : 0; D.card(readout(D, 2, 'Spin', comma(rpm), 'rpm', null), at([SPIN.x, BENCH.top + .017, .094]), tilt, .036, pop(3) * away);
    D.card(recipePanel(D, M), at([-.475, .2, -.06]), side(-1), .3, pop(2) * away); D.card(L.result && !J ? strandPanel(D, M, L) : mixPanel(D, M, L), at([.475, .2, -.06]), side(1), .3, pop(3) * away);
    for (const g of L.goo) if (g.by.length && g.k) { const c = add(g.p, [0, .035, 0]), T = Math.round(g.L * 100) + ' cm'; D.card(D.text('g' + T, [T], { size: 60 }), c, D.facing(c), .024); }
    if (J && J.k == 'dose' && J.live) callout(D, J.jar.lip, [-.06, -.035, .02], 'Dosing cap', 'Weighs as it pours', AMBER, '#ffd2a0');
    if (J && J.k == 'stir' && J.t > .5 && J.t < 3.5) callout(D, add(target0(L, J), [0, -BK.h * .3, 0]), [-.08, -.004, .045], 'Magnetic stirrer', 'Breaks up clumps', ICE, '#dff4ff');
    if (probe && J.read && J.go > .2) callout(D, dip, [-.08, .06, 0], 'Thickness probe', comma(M.pads[J.i].probe * 1000) + ' mPa·s', MINT, '#c9ffdd');
    if (J && J.k == 'spin' && J.t > 2.6 && J.t < 5.6) callout(D, at([SPIN.x + .03, BENCH.top + SPIN.h + .03, SPIN.z]), [-.06, .03, .03], 'Planetary spin', 'The cup turns as it orbits', ICE, '#dff4ff');
  }
  if (mk > .02) labMode(D, W, M, L, H, at, dk, flat, mk);
  gl.depthMask(true);
}
const target0 = (L, J) => L.beakers[J.i].p;

function spinner(D, M, H, at, dk, flat, bench, k0, glass, clear) {
  const R = D.rings, J = M.job && M.job.k == 'spin' ? M.job : null, c = at([SPIN.x, BENCH.top, SPIN.z]), h = SPIN.h, r = SPIN.r, q = qmul(dk.q, qaxis([0, 1, 0], M.rotor)), up = y => add(c, [0, y, 0]), run = J ? J.rpm / 2000 : 0, dark = { col: [.06, .08, .1], a: .93 * bench, rim: mul(ICE, .55 * bench), gloss: 1.1 * bench, form: k0 };
  D.surf(H.bowl, mat(c, dk.q, [r * k0, h, r * k0]), dark); D.surf(H.cup, mat(add(up(.014), qrot(q, [-.05, 0, 0])), q, [.022, .04, .022]), { ...dark, col: [.14, .17, .2] }); D.line(add(up(.016), qrot(q, [-.06, 0, 0])), add(up(.016), qrot(q, [.06, 0, 0])), .005, { ...dark, col: [.14, .17, .2] }); D.surf(R.thin, mat(add(up(.02), qrot(q, [.03, 0, 0])), flat, .042), line(mul(ICE, .7 * bench)));
  D.surf(R.bold, mat(up(h), flat, r * k0), line(mul(ICE, bench))); if (run > .02) D.surf(R.arcs, mat(up(h + .002), qmul(flat, qaxis([0, 0, 1], M.rotor)), r * .92), line(mul(WHITE, run)));
  if (J && J.done > 0 && J.done < 1) { const n = Math.ceil(J.done * 60); for (let i = 0; i < n; i++) { const a = i / 60 * 6.2832, b = (i + 1) / 60 * 6.2832, p = a => up(h + .003).map((x, k) => x + qrot(dk.q, [Math.sin(a) * r * 1.09, 0, -Math.cos(a) * r * 1.09])[k]); D.line(p(a), p(b), .0014, line(AMBER)); } }
  // the lid is hinged at the back
  const lq = qmul(dk.q, qaxis([1, 0, 0], 1.25 * M.lid)), lid = add(add(up(h), qrot(dk.q, [0, 0, -r])), qrot(lq, [0, 0, r])); glass(H.dome, mat(lid, lq, r), { a: .07 * bench, rim: mul(ICE, bench) }); D.surf(R.thin, mat(lid, qmul(lq, FLAT), r), line(mul(ICE, .9 * bench)));
  clear(() => { D.fuzzy(R.bold, mat(up(h), flat, r), BLUE, (.5 + .6 * run) * bench, .006); D.glow(up(.03), flat, r * 1.3, ICE, .2 * run); });
}

// ---------- lab mode: five curved panels around beaker A, filled in by the scan ring ----------
function trace(g, x, y, w, h, u, peaks) { g.strokeStyle = C.ice; g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= 120 * u; i++) { const z = i / 120; let v = .03 * Math.sin(z * 90) + .04; for (const [c, a, s] of peaks) v += a * Math.exp(-(((z - c) / s) ** 2)); g[i ? 'lineTo' : 'moveTo'](x + z * w, y + h - v * h); } g.stroke(); }
function labMode(D, W, M, L, H, at, dk, flat, mk) {
  const R = D.rings, t = D.t, b = L.beakers[0], v = b.v0, p = M.pads[0], sc = M.scan, f = M.forecast, day = M.day, got = i => sc > (i + 1) / 6.2, clock = new Date(M.since).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }), now = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  // rings on the bench under it
  const z = at([0, BENCH.top + .004, -.02]); D.surf(R.thin, mat(z, flat, .3 * mk), line(mul(ICE, .6 * mk))); D.surf(R.fine, mat(z, qmul(flat, qaxis([0, 0, 1], t * .06)), .27 * mk), line(mul(ICE, .7 * mk))); D.surf(R.long, mat(z, qmul(flat, qaxis([0, 0, 1], -t * .05)), .24 * mk), line(mul(ICE, .5 * mk)));
  // the scan ring sweeps from the rim to the base
  if (sc > 0 && sc < 1) { const a = cl(sc * 12) * cl((1 - sc) * 12), y = BK.h * b.s * (.62 - 1.2 * sc), c = add(b.p, [0, y, 0]), r = .082 * (.7 + .3 * a), M0 = mat(c, flat, r); D.gl.depthMask(true); D.surf(H.torus, M0, { col: [.08, .11, .14], a: .95 * a, gloss: 1.2 }); for (const [s, o] of [[1.07, 1], [.93, .8]]) D.surf(R.thin, mat(c, flat, r * s), line(mul(WHITE, o * a))); D.gl.depthMask(false); D.surf(R.arcs, mat(c, qmul(flat, qaxis([0, 0, 1], t * 2)), r * 1.18), line(mul(ICE, a))); D.fuzzy(R.bold, M0, BLUE, 1.3 * a, .01); D.glow(c, flat, r * .95, ICE, .5 * a); }
  const total = mass(v) || 1, solids = [...Object.keys(POLY).filter(k => k != 'pva').map(k => [POLY[k], v.x[k] || 0]), ['PVA', (v.x.pva || 0) * .04]].filter(x => x[1] / total > .001).sort((a, b) => b[1] - a[1]).slice(0, 3), wet = (1 - solids.reduce((s, x) => s + x[1], 0) / total) * 100, air = p.air * 100;
  const mixRows = [['Water', wet, C.ice], ...solids.map(([n, m]) => [n, m / total * 100, C.amber]), ['Air', air, '#cfe4ee']], filled = mixRows.map((_, i) => sc > (i + .6) / (mixRows.length + 1)), eta = thick(v), word = L.text[0][2].replace('Thick as ', ''), mins = p.made ? Math.max(0, Math.round((Date.now() - p.made) / 60000)) : null, ago = mins == null ? 'Unknown' : mins < 1 ? 'Just now' : mins < 90 ? mins + ' min ago' : Math.round(mins / 60) + ' h ago';
  // Water also counts the small amount of dissolved salt
  const comp = live(D, 'labC', 'c|' + mixRows.map((r, i) => r[0] + (filled[i] ? r[1].toFixed(1) : '')).join() + Math.round(sc * 30), 520, 600, (g, w, h) => { frame(g, w, h, 'COMPOSITION'); mixRows.forEach(([n, x, c], i) => { const y = 126 + i * 70; font(g, 500, 31); g.fillStyle = filled[i] ? C.white : C.steel; g.fillText(n, 44, y); g.textAlign = 'right'; font(g, 500, 28); g.fillStyle = c; g.fillText(filled[i] ? x.toFixed(1) + '%' : '··', w - 44, y); g.textAlign = 'left'; g.fillStyle = 'rgba(143,230,255,.12)'; g.fillRect(44, y + 22, w - 88, 7); if (filled[i]) { g.fillStyle = c; g.fillRect(44, y + 22, (w - 88) * cl(Math.sqrt(x / 100)), 7); } }); trace(g, 44, h - 130, w - 88, 76, cl(sc * 1.1), mixRows.slice(1).map(([, x], i) => [.28 + i * .22, cl(Math.sqrt(x / 25), 0, .85), .045])); font(g, 400, 20); g.fillStyle = '#7f9fb0'; g.fillText('Simulated trace', 44, h - 28); });
  const prop = live(D, 'labQ', 'p|' + [0, 1, 2, 3, 4].map(got) + v.r.pH.toFixed(1) + word + Math.round(v.T) + ago + air.toFixed(1), 460, 540, (g, w, h) => { frame(g, w, h, 'PROPERTIES'); [['pH', v.r.pH.toFixed(1)], ['Like', word], ['mPa·s', comma(eta * 1000)], ['Temp', Math.round(v.T) + ' °C'], ['Made', ago]].forEach(([n, x], i) => row(g, w, 130 + i * 68, n, got(i) ? x : '··', got(i) ? C.ice : C.steel, !got(i))); foot(g, h, 'Estimates'); });
  const B = L.beakers[1].v0, sets = mM(B, 'Ca') > .004 ? 'Calcium in B' : mM(B, 'bor') > .004 ? 'Borax in B' : mM(B, 'ac') > .02 ? 'Vinegar in B' : 'Nothing in B', hold = f && f.str ? Math.round(Math.min(f.str, f.grip)) : 0;
  const fore = live(D, 'labF', 'f|' + (f ? [f.grade, hold, f.ready, sets] : ''), 460, 540, (g, w, h) => { frame(g, w, h, 'FORECAST'); [['Sets with', sets], ['Holds', 'About ' + hold + ' g'], ['Test shots', (f?.hits || 0) + ' of 5'], ['Lumps, air', M.problem() ? 'Not clean' : 'Clean']].forEach(([n, x], i) => row(g, w, 130 + i * 68, n, f ? x : '··', f ? (i < 3 ? (f.grade == 'Success' ? C.mint : C.amber) : M.problem() ? C.amber : C.mint) : C.steel, !f)); if (f) badge(g, w, 418, f.ready ? 'READY TO LOAD' : 'NEEDS WORK', f.ready ? C.mint : C.amber); foot(g, h, 'Estimate only'); });
  const sess = live(D, 'labE', 's|' + [clock, day.tests, day.grade, day.last, RECIPES[M.recipe].name], 520, 600, (g, w, h) => { frame(g, w, h, 'SESSION'); [['Started', clock], ['Recipe', RECIPES[M.recipe].name], ['Tests today', String(day.tests)], ['Last result', day.grade || 'None yet'], ['Last hold', day.last || '–']].forEach(([n, x], i) => row(g, w, 130 + i * 72, n, x, i == 3 && day.grade ? { Success: C.mint, Close: C.amber }[day.grade] || C.coral : C.ice)); });
  const beat = Math.floor(t * 10), stamp = sc > 0 && sc < 1 ? 'SCAN ' + Math.round(sc * 20) * 5 + '%' : now, head = live(D, 'labH', 'h|' + stamp + beat, 760, 220, (g, w, h) => { frame(g, w, h, 'LAB MODE  ·  BEAKER A', stamp); g.strokeStyle = C.ice; g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= w - 88; x += 6) { const u = x / 60 - beat * .25; g[x ? 'lineTo' : 'moveTo'](44 + x, 148 + 26 * Math.sin(u) * Math.sin(u * .37 + 1)); } g.stroke(); });
  const put = (tex, az, y, h, i) => { const k = ease2(mk * 1.6 - i * .15), a = az * (1.25 - .25 * k), P = at([Math.sin(a) * .72, y, .56 - Math.cos(a) * .72]), q = qmul(qmul(dk.q, qaxis([0, 1, 0], -a)), qaxis([1, 0, 0], -.18)), w = h * tex.w / tex.h; D.sheet(tex, mat(P, q, [w, h, w]), k, H.bow); };
  put(head, 0, .475, .088, 0); put(prop, -.33, .245, .23, 1); put(fore, .33, .245, .23, 1); put(comp, -.66, .235, .25, 2); put(sess, .66, .235, .25, 2);
}
