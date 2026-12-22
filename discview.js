// Draws the disc player: a floating deck, the spinning disc, five covers and what's playing.
import { cl, add, mul, mix, qmul, qaxis, qrot, mat, ease } from './math.js?v=41';
import { Mesh } from './shapes.js?v=41'; import { ALBUMS, SLEEVE, DECK, SWAP } from './disc.js?v=41'; import { ICE, WHITE, BLUE, panelBg } from './draw.js?v=41';
const AMBER = [1, .63, .25], FONT = 'Saira, sans-serif', UP = qaxis([1, 0, 0], -Math.PI / 2);
const space = (g, v) => { try { g.letterSpacing = v + 'px'; } catch {} };
// original cover art, the same five as the render
function art(c, S, kind) {
  const l = (a, b) => { const g = c.createLinearGradient(0, 0, 0, S); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, S, S); }, line = f => { c.beginPath(); f(); c.stroke(); }; c.lineCap = 'round';
  if (kind == 'rings') { l('#12397c', '#081a40'); c.strokeStyle = 'rgba(130,200,255,.8)'; c.lineWidth = 6; for (let r = 30; r < S; r += 34) line(() => c.arc(S * .62, S * .42, r, 0, 7)); }
  if (kind == 'dots') { l('#0d4a41', '#062420'); for (let y = 20; y < S; y += 34) for (let x = 20; x < S; x += 34) { c.fillStyle = `hsl(${150 + y / S * 40},80%,${48 + 20 * Math.sin(x * .03 + y * .02)}%)`; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); } }
  if (kind == 'stripes') { l('#4a3d10', '#2d2306'); c.strokeStyle = '#e6b733'; c.lineWidth = 20; for (let i = -S; i < S * 2; i += 56) line(() => { c.moveTo(i, 0); c.lineTo(i + S, S); }); }
  if (kind == 'sunset') { l('#d06a86', '#5a2253'); c.fillStyle = '#ffd08a'; c.beginPath(); c.arc(S / 2, S * .46, S * .21, Math.PI, 0); c.fill(); for (let i = 0; i < 3; i++) c.fillRect(S * .29, S * .48 + i * 24, S * .42, 12); c.strokeStyle = 'rgba(255,130,205,.85)'; c.lineWidth = 3; for (let i = 0; i < 9; i++) { const y = S * .62 + (i / 8) ** 1.8 * S * .38; line(() => { c.moveTo(0, y); c.lineTo(S, y); }); } for (let i = -8; i <= 8; i++) line(() => { c.moveTo(S / 2 + i * 12, S * .62); c.lineTo(S / 2 + i * 90, S); }); }
  if (kind == 'waves') { l('#4a2a88', '#1f1042'); c.strokeStyle = '#bd9aff'; c.lineWidth = 8; for (let k = 0; k < 7; k++) line(() => { for (let x = 0; x <= S; x += 8) c.lineTo(x, 60 + k * 62 + 22 * Math.sin(x * .025 + k)); }); }
}
// the name sits on a dark band in big letters, so it reads from where you stand
const cover = (D, [id, name, kind], on) => D.paint('dcov|' + id + on, 512, 512, (g, S) => { art(g, S, kind); const k = g.createLinearGradient(0, S * .6, 0, S * .76); k.addColorStop(0, 'rgba(4,10,16,0)'); k.addColorStop(1, 'rgba(4,10,16,.84)'); g.fillStyle = k; g.fillRect(0, S * .6, S, S * .4);
  g.textBaseline = 'middle'; g.fillStyle = '#fff'; let z = 88; do g.font = `600 ${z -= 2}px ${FONT}`; while (g.measureText(name).width > S - 56); g.fillText(name, 28, S - 66); g.lineWidth = on ? 14 : 5; g.strokeStyle = on ? '#f2fbff' : 'rgba(143,230,255,.6)'; g.strokeRect(g.lineWidth / 2, g.lineWidth / 2, S - g.lineWidth, S - g.lineWidth); });
const face = (D, [id, , kind]) => D.paint('ddisc|' + id, 512, 512, (g, S) => { art(g, S, kind); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.1)'; for (let r = 90; r < 250; r += 20) { g.beginPath(); g.arc(S / 2, S / 2, r, 0, 7); g.stroke(); } });
// the light a disc catches: it stays still while the disc turns under it
const shine = D => D.paint('dshine', 256, 256, (g, S) => { const k = g.createConicGradient(.5, S / 2, S / 2); for (const o of [0, .5]) { [[0, '160,220,255', 0], [.05, '160,220,255', .3], [.08, '255,255,255', .55], [.11, '200,170,255', .3], [.17, '160,255,220', 0]].forEach(([p, c, a]) => k.addColorStop(o + p, `rgba(${c},${a})`)); } g.fillStyle = k; g.fillRect(0, 0, S, S); });
function parts(D) { if (D.discm) return D.discm; const n = 64, P = (r, i) => { const a = i / n * 6.28318; return [r * Math.cos(a), r * Math.sin(a), 0]; }, U = p => [p[0] / 2 + .5, .5 - p[1] / 2, 0], disc = new Mesh(), body = new Mesh();
  for (let i = 0; i < n; i++) { const a = P(.17, i), b = P(1, i), c = P(1, i + 1), d = P(.17, i + 1); disc.quad(a, b, c, d, [a, b, c, d].map(U)); }
  body.grid([[.001, -.12], [.9, -.12], [1.06, -.1], [1.07, -.04], [1, .1], [.97, .115], [.87, .115], [.85, .09], [.001, .09]].map(([r, y]) => [...Array(48)].map((_, j) => { const w = j / 48 * 6.28318; return [r * Math.cos(w), y, r * Math.sin(w)]; })), true); return D.discm = { disc, body }; }
// a picture that changes: the old one is thrown away when the words do
function slot(D, name, key, w, h, f) { const K = D.dsk = D.dsk || {}, k = 'ds|' + name + '|' + key; if (K[name] && K[name] != k) { const o = D.tex.get(K[name]); if (o) { D.gl.deleteTexture(o.x); D.tex.delete(K[name]); } } K[name] = k; return D.paint(k, w, h, f); }
const clock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
export function discPlayer(D, W) {
  const P = W.disc, u = P.u; if (u <= 0) return; const gl = D.gl, R = D.rings, t = D.t, m = parts(D), bob = [0, .004 * Math.sin(t * 1.1), 0], B = P.base, tq = P.tilt, flat = qmul(tq, UP), hi = P.deck.hot, c = add(B.p, bob), on = ease(u / .55), up = qrot(tq, [0, 1, 0]), run = P.playing, tint = run ? AMBER : ICE, r = DECK;
  const at = v => add(c, qrot(B.q, v)), over = d => add(c, mul(up, d)), line = (n, d, s, rim) => D.surf(R[n], mat(over(d), flat, s), { glow: 1, a: 0, rim });
  // the deck builds itself, with a ring that sweeps up through it as it powers on
  D.surf(m.body, mat(c, tq, r * on), { col: [.05, .075, .1], a: .96, rim: ICE, hot: hi * .6, gloss: .5, form: on }); D.surf(R.disc, mat(over(.105 * r), flat, r * .9 * on), { col: [.03, .06, .085], a: .96 * on, rim: [0, 0, 0], gloss: 0 });
  line('bold', .1 * r, r * on, hi > .4 ? WHITE : ICE); line('thin', -.1 * r, r * 1.07 * on, ICE); line('fine', -.03 * r, r * 1.16 * on, mul(tint, .75)); D.surf(R.arcs, mat(over(-.05 * r), qmul(flat, qaxis([0, 0, 1], run ? -t * .5 : -t * .15)), r * 1.24 * on), { glow: 1, a: 0, rim: mul(tint, .7) });
  gl.depthMask(false); D.fuzzy(R.bold, mat(over(.1 * r), flat, r * on), run ? AMBER : BLUE, .4 + .4 * hi, .005); D.glow(over(-.14 * r), flat, r * 1.6 * on, run ? AMBER : BLUE, .16); if (u < .8) line('thin', -.1 * r + .17 * ease(u / .8), r * 1.07 * (1 - .25 * ease(u / .8)), mul(WHITE, Math.sin(Math.PI * cl(u / .8)))); gl.depthMask(true);
  // covers stand in an arc behind it, one after another
  for (const b of P.items) { const k = ease((u - .35 - b.i * .08) / .35); if (k <= 0) continue; const sel = b.i == P.cur, h = b.hot, held = b.by.length, p = held ? b.p : add(add(b.p, bob), qrot(b.q, [0, (sel ? .012 : 0) - .03 * (1 - k), .035 * h])); D.card(cover(D, ALBUMS[b.i], sel || h > .5 ? 1 : 0), p, b.q, SLEEVE * (1 + .16 * h), k * (sel || h > .3 ? 1 : .86), 1); }
  // the disc: settles onto the deck at boot, and flies over from its cover when you pick another
  const dk = ease((u - .6) / .5); if (dk > 0) { const seat = over(.13 * r), s = P.swap && ease(P.swap.t / SWAP), spin = qmul(flat, qaxis([0, 0, 1], -P.spin)), p = P.swap ? add(mix(P.swap.from, seat, s), mul(up, .08 * Math.sin(Math.PI * s))) : add(seat, mul(up, .07 * (1 - dk))), z = r * .84 * (P.swap ? .45 + .55 * s : 1);
    D.sheet(face(D, P.album), mat(p, spin, z), dk, m.disc); gl.depthMask(false); D.sheet(shine(D), mat(add(p, mul(up, .0008)), flat, z), dk * .75, m.disc); D.surf(R.thin, mat(add(p, mul(up, .001)), flat, z), { glow: 1, a: 0, rim: mul(ICE, .8 * dk) }); D.surf(R.thin, mat(add(p, mul(up, .001)), flat, z * .17), { glow: 1, a: 0, rim: mul(WHITE, dk) }); gl.depthMask(true); }
  gl.depthMask(false);
  // its name, above the covers
  const n = ease((u - .5) / .4); if (n > 0) D.card(D.paint('dname', 900, 150, (g, w) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 60px ${FONT}`; space(g, 10); g.fillStyle = '#f2fbff'; g.shadowColor = 'rgba(90,190,255,.8)'; g.shadowBlur = 7; g.fillText('DISC PLAYER', w / 2 + 5, 48); g.shadowBlur = 0; g.font = `500 36px ${FONT}`; space(g, 0); g.fillStyle = '#8fb4c6'; g.fillText('Pinch a cover to play it', w / 2, 112); }), at([0, .292, -.13]), B.q, .052, n, n);
  // what's on, in front. The bars follow the real sound
  const a = ease((u - .9) / .4); if (a > 0) { const q = qmul(B.q, qaxis([1, 0, 0], -.5)), p = at([0, -.128, .13]), H = .072, wide = H * 900 / 250, st = !run ? (P.time ? 'PAUSED' : 'READY') : P.muted ? 'SOUND IS OFF' : 'NOW PLAYING', col = run ? '#ffa040' : '#8fe6ff', sub = run ? clock(P.time) : 'Pinch the deck';
    D.card(slot(D, 'now', [st, P.album[0], sub].join('|'), 900, 250, (g, w, h) => { panelBg(g, w, h, 'rgba(6,18,26,.86)', run ? 'rgba(255,170,90,.6)' : 'rgba(143,230,255,.6)', run ? '#ffc78a' : undefined); g.textBaseline = 'middle'; g.font = `600 34px ${FONT}`; space(g, 5); g.fillStyle = col; g.fillText(st, 48, 50); space(g, 0); g.font = `600 68px ${FONT}`; g.fillStyle = '#f2fbff'; g.fillText(P.album[1], 46, 114); g.font = `500 40px ${FONT}`; g.textAlign = 'right'; g.fillStyle = '#8fb4c6'; g.fillText(sub, w - 48, 116); g.textAlign = 'left'; }), p, q, H, a, a);
    for (let i = 0; i < 24; i++) { const v = run && P.levels ? P.levels[i] : 0, h = .0012 + .014 * v; D.surf(R.card, mat(add(p, qrot(q, [(i - 11.5) * wide * .0375, -.027 + h / 2, .001])), q, [.0022, h, 1]), { glow: 1, a: 0, rim: mul(tint, a * (.45 + .55 * v)) }); } }
  gl.depthMask(true);
}
