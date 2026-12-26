// The spinneret nozzle: a small motor turns a head with six 0.6 mm holes, so six fine strands leave as one twisted rope.
import { cl, add, sub, mul, dot, cross, norm, qrot, qmul, qaxis, mat } from './math.js?v=72';
import { Mesh } from './shapes.js?v=72';
import { test, SET } from './chem.js?v=72';
import { WHITE, ICE, panelBg, fabTex } from './draw.js?v=72';
import { NOZ } from './shooter.js?v=72';
const HOLES = 6, RING = .0042, FACE = -.026;
const lathe = (m, prof, n = 32) => m.grid(prof.map(([r, z]) => [...Array(n)].map((_, i) => { const a = -i / n * 6.2832; return [r * Math.cos(a), r * Math.sin(a), z]; })), true);
const loop = (m, r, z, w, o = [0, 0]) => m.tube([...Array(32)].map((_, i) => { const a = i / 32 * 6.2832; return [o[0] + r * Math.cos(a), o[1] + r * Math.sin(a), z]; }), w, true, 5);
// same units as the other nozzles: forward is -z. Anything marked spin turns with the head
export function spinneretParts() {
  const collar = new Mesh(), amber = new Mesh(), rings = new Mesh(), head = new Mesh(), holes = new Mesh();
  lathe(collar, [[.0001, .004], [.0084, .004], [.0086, .003], [.0086, -.007], [.0076, -.008], [.0001, -.008]]); loop(amber, .0088, -.0045, .0005); loop(rings, .0088, -.0005, .0004); loop(rings, .0072, -.0092, .0004);
  lathe(head, [[.0001, -.0098], [.0074, -.0098], [.0076, -.012], [.0069, -.0215], [.0058, FACE], [.0001, FACE]]);
  for (let i = 0; i < HOLES; i++) { const a = i / HOLES * 6.2832, at = (r, s, z) => [r * Math.cos(a) - s * Math.sin(a), r * Math.sin(a) + s * Math.cos(a), z], fin = (s, z) => [at(.0066, s, z), at(.0092, s, z)]; // swept fins, so you can see it turn
    const A = [fin(-.0022, -.0115), fin(-.001, -.0115), fin(.0022, -.021), fin(.001, -.021)]; for (let j = 0; j < 4; j++) { const p = A[j], q = A[(j + 1) % 4]; head.quad(p[0], p[1], q[1], q[0]); } head.quad(A[0][1], A[1][1], A[2][1], A[3][1]); loop(holes, .0009, FACE - .0002, .0004, [RING * Math.cos(a), RING * Math.sin(a)]); }
  return [{ m: collar, look: 'solid' }, { m: amber, look: 'amber' }, { m: rings, look: 'line' }, { m: head, look: 'solid', spin: true }, { m: holes, look: 'line', spin: true }];
}
const isOn = G => G.fitN.id == 'Spinneret', busy = G => G.ropes.some(r => r.fly || r.held);
export function spinTurn(W, D) { const G = W.gun, dt = cl(D.t - (G.spinT ?? D.t), 0, .05); G.spinT = D.t; G.spinV = (G.spinV || 0) + ((busy(G) ? 26 : .8) - (G.spinV || 0)) * (1 - Math.exp(-dt * 5)); G.spinA = (G.spinA || 0) + G.spinV * dt; return G.spinA; }
export const turned = (b, a, s) => mat(b.p, qmul(b.q, qaxis([0, 0, 1], -a)), s);
// where the six strands leave the head and wind together
export function twistOut(D, G, r, rad, o) {
  const m = G.muzzle(), f = m.d, x = norm(cross(f, [0, 1, .01])), y = cross(f, x), n = 9, L = .055, P = r.P; if (!r.held && !r.fly) return; const to = norm(sub(P[P.length - 2], P[P.length - 1]));
  if (dot(to, f) < .3) return; for (let i = 0; i < HOLES; i++) { let q = null; for (let j = 0; j <= n; j++) { const s = j / n, w = rad * .95 + (RING - rad * .95) * Math.exp(-s * 4), a = i / HOLES * 6.2832 + (G.spinA || 0) - s * 7, p = add(add(m.o, mul(f, s * L)), add(mul(x, w * Math.cos(a)), mul(y, w * Math.sin(a)))); if (q) D.line(q, p, rad * .42, { col: o.col, a: o.a, gloss: 1.2, rim: ICE }); q = p; } }
}
// how it compares with the plain round nozzle, worked out from the mix you have loaded
let memo = null; const score = (G, noz) => { const [A, B] = G.fluids(); if (!A) return null; let n = 7; const r = test(A, B, SET, noz, G.fitC.cfg, () => (n = n * 16807 % 2147483647) / 2147483647); return { ok: r.hits > 0, g: Math.round(Math.min(r.str, r.grip)), hits: r.hits }; };
export function spinCard(D, W) {
  const G = W.gun, dk = W.dock; if (!isOn(G) || G.shelf < .3) return; const key = W.lab.beakers.map(b => b.v0.vol.toFixed(1) + JSON.stringify(b.v0.x)).join() + G.fitC.id; if (!memo || memo.key != key) memo = { key, six: score(G, G.fitN.cfg), one: score(G, NOZ[0]) };
  const rpm = G.spinV > 2 ? Math.round(G.spinV / 26 * 30) * 100 : 0, say = r => !r ? 'No mix' : r.ok ? 'About ' + r.g + ' g' : 'Fails', rows = [['Spin', rpm ? rpm.toLocaleString('en-US') + ' rpm' : 'Idle', '#8fe6ff'], ['Strands', '6 × 0.6 mm', '#8fe6ff'], ['Holds', say(memo.six), memo.six?.ok ? '#6ff0a0' : '#ffa040'], ['Round 1.5 mm', say(memo.one), '#8fb4c6']];
  const t = fabTex(D, 'sp|' + rows.map(r => r[1]).join('|'), 'spinCard', 600, 440, (g, w, h) => { panelBg(g, w, h, 'rgba(6,18,26,.86)', 'rgba(143,230,255,.6)'); g.textBaseline = 'middle'; const font = (wt, z, tr) => { g.font = `${wt} ${z}px Saira, sans-serif`; try { g.letterSpacing = tr + 'px'; } catch {} }; font(600, 28, 5); g.fillStyle = '#8fe6ff'; g.fillText('SPINNERET', 44, 54); g.fillStyle = 'rgba(143,230,255,.35)'; g.fillRect(44, 82, w - 88, 2);
    rows.forEach(([n, v, c], i) => { const y = 126 + i * 64; font(500, 33, 0); g.textAlign = 'left'; g.fillStyle = '#f2fbff'; g.fillText(n, 44, y); g.textAlign = 'right'; g.fillStyle = c; g.fillText(v, w - 44, y); g.textAlign = 'left'; }); font(400, 23, 0); g.fillStyle = '#7f9fb0'; g.fillText('Estimates. Confirm with a pull test.', 44, h - 36); });
  const p = add(dk.p, qrot(dk.q, [-.4, .34, -.06])); D.card(t, p, D.facing(p), .16, G.shelf);
}
