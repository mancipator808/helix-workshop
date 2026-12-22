// The double clap start. The room goes dark, a bank of overhead lights slams on, a beam strikes the dock,
// a giant mask builds itself out of plates and opens its eyes, then breaks up into the five rooms.
// Nothing here comes out of your hands: the whole room answers instead.
import { cl, add, sub, mul, len, norm, mix, qmul, qaxis, qrot, mat } from './math.js?v=38';
import { Mesh } from './shapes.js?v=38'; import { BLUE, ICE, HOT, WHITE, ease2 } from './draw.js?v=38';
// every moment of the start, in seconds after the second clap. Sound, light and motion all read from here
export const CUE = { lamps: .5, lampGap: .17, hit: 1.5, plates: 1.65, eyes: 3.1, burst: 3.95, rooms: 4.15, helix: 4.8, online: 4.9, talk: 5.4, boards: 6.6 };
const ROWS = 5, PRIME = .85; // PRIME: how long a first clap waits for the second one
const hub = W => W.mod == 'hub';
// when you can start touching things. Only the hub gets the mask, so other rooms are ready sooner
export const openAt = W => hub(W) ? CUE.online : CUE.hit + 1.1;
export const primed = S => !S.on && S.listen > PRIME && S.clapAgo < PRIME;
// how dark the real room should be, and how fast to get there. user: the darkness picked in Settings
export function gloom(W, S, user) { if (!S.on) return primed(S) ? [.5, .3] : [0, .06]; return S.boot < (hub(W) ? CUE.burst + .3 : CUE.hit + .6) ? [.85, .3] : [user, .06]; }
export function cues(W, later, play) {
  play('hush'); for (let i = 0; i < ROWS; i++) later(CUE.lamps + i * CUE.lampGap, () => play('bank', i % 2 ? .35 : -.35)); later(CUE.hit, () => play('strike'));
  if (!hub(W)) { later(CUE.hit + 1, () => play('ready')); return; }
  later(CUE.plates, () => play('plates')); later(CUE.eyes, () => play('ignite')); later(CUE.burst, () => play('pull')); for (let i = 0; i < W.hub.items.length; i++) later(CUE.rooms + .2 + i * .1, () => play('lock', (i - 2) * .3)); later(CUE.online, () => play('ready'));
}
// the rooms leave the dock one after another and arc out to their places
export const launched = (S, b) => ease2((S.boot - CUE.rooms - b.i * .1) / .7);
export function launchAt(W, S, b) { const e = launched(S, b); return e >= 1 ? b.p : add(mix(add(W.dock.p, [0, .06, 0]), b.p, e), [0, .14 * Math.sin(Math.PI * e), 0]); }

const GL = (rim, o) => ({ glow: 1, a: 0, col: [0, 0, 0], rim, gloss: 0, ...o });
// light only adds. Without this, a line fading out turns into a black line over your real room
const lit = (gl, f) => { gl.depthMask(false); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); f(); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(true); };
// ---------- overhead lights: two bars to a row, far row first ----------
function lamps(D, W, S) { const B = S.boot, dk = W.dock, prime = primed(S), flat = qmul(dk.q, qaxis([1, 0, 0], -Math.PI / 2)); if (!prime && (!S.on || B > 6)) return;
  for (let r = 0; r < ROWS; r++) { let a, kick = 0; if (prime) a = .1 + .07 * Math.sin(D.t * 47 + r * 2) * Math.sin(D.t * 31); else { const x = B - CUE.lamps - r * CUE.lampGap; if (x < 0) continue; kick = Math.exp(-x * 7); a = (x > .05 && x < .09 ? .2 : .8) * (1 - ease2((B - 4.9) / 1)); } if (a < .01) continue;
    for (const sx of [-1, 1]) { const at = (x, y) => add(dk.p, qrot(dk.q, [sx * .95 + x, y, -4.4 + r * 1.1])), c = at(0, 1.55), A = at(-.6, 1.55), E = at(.6, 1.55);
      D.line(A, E, .011, GL(mul(WHITE, Math.min(1, a + kick)))); if (prime) continue; D.glow(c, D.facing(c), [1.1, .3, 1], [.5, .8, 1], .4 * a + .8 * kick);
      const m = at(0, .7); D.glow(m, D.facing(m), [.62, 1.15, 1], BLUE, .07 * a + .12 * kick); D.glow([c[0], .012, c[2]], flat, [1.15, .62, 1], [.35, .7, 1], .22 * a + .4 * kick); } } }
// ---------- the beam that lights the dock ----------
function beam(D, W, S) { const x = S.boot - CUE.hit, up = [0, 1, 0]; if (x < -.14 || x > 1.6) return; const dk = W.dock, top = add(dk.p, mul(up, 2.2)), tip = x < 0 ? mix(top, dk.p, cl((x + .14) / .14)) : dk.p, a = x < 0 ? 1 : Math.exp(-x * 4.5), flat = qmul(dk.q, qaxis([1, 0, 0], -Math.PI / 2));
  if (a > .02) { D.line(top, tip, .003 + .012 * a, GL(mul(WHITE, a))); const m = mix(top, tip, .5), h = len(sub(top, tip)) / 2; D.glow(m, D.facing(m), [.2 * a + .04, h * 1.2, 1], BLUE, .9 * a); }
  if (x >= 0) { D.glow(add(dk.p, [0, .02, 0]), flat, .5 + 1.2 * ease2(x / .5), [.5, .82, 1], 1.3 * Math.exp(-x * 5)); for (const [d, r, m] of [[0, 1.5, 'thin'], [.09, 1, 'fine'], [.18, .62, 'thin']]) { const u = cl((x - d) / .95); if (u > 0 && u < 1) D.surf(D.rings[m], mat(add(dk.p, [0, .004, 0]), flat, .18 + r * ease2(u)), GL(mul(m == 'fine' ? ICE : WHITE, (1 - u) ** 2))); }
    for (let i = 0; i < 28; i++) { const u = cl(x / (.5 + (i * 37 % 10) * .05)); if (u >= 1) continue; const w = i * 2.4, r = .1 + (.25 + (i * 53 % 10) * .05) * ease2(u), p = add(dk.p, [Math.cos(w) * r, .02 + (.3 + (i * 29 % 7) * .05) * u - .42 * u * u, Math.sin(w) * r]); D.glow(p, D.facing(p), .009, i % 4 ? WHITE : [1, .7, .35], 1 - u); } } }
// ---------- the mask, cut into plates ----------
const C0 = [0, 0, 0]; let kit = null;
function rimOf(v) { const K = new Map(), P = i => [v[i * 6], v[i * 6 + 1], v[i * 6 + 2]], id = p => p.map(x => Math.round(x * 2e4)).join(); for (let i = 0; i < v.length / 6; i += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const p = P(i + a), q = P(i + b), x = id(p), y = id(q); if (x == y) continue; const k = x < y ? x + '|' + y : y + '|' + x, o = K.get(k); if (o) o.n++; else K.set(k, { p, q, n: 1 }); } const m = new Mesh(); for (const o of K.values()) if (o.n == 1) m.tube([o.p, o.q], .00055, false, 3); return m; }
function build(defs) { const L = []; for (const d of defs) for (const s of d.subs) if (s.look != 'glass') { const c = d.name == 'Head straps' ? C0 : d.c; L.push({ m: s.m, look: s.look, lid: s.lid || 0, c, g: d.name, off: norm(d.off) }); }
  // the shell is one smooth piece, so split it by angle and height (whole squares, so the cuts are clean), and pull each plate in a touch to leave a seam
  const shell = defs[0].subs.find(s => s.look == 'glass').m.v, bins = new Map(); for (let i = 0; i < shell.length; i += 36) { let x = 0, y = 0, z = 0; for (let j = i; j < i + 36; j += 6) { x += shell[j] / 6; y += shell[j + 1] / 6; z += shell[j + 2] / 6; } const k = Math.floor((Math.atan2(x, z) + Math.PI) / 6.2833 * 6) + '|' + (y < -.045 ? 0 : y < .05 ? 1 : 2); if (!bins.has(k)) bins.set(k, []); const b = bins.get(k); for (let j = 0; j < 36; j++) b.push(shell[i + j]); }
  for (const [k, v] of bins) { let c = [0, 0, 0]; const n = v.length / 6; for (let i = 0; i < n; i++) c = add(c, [v[i * 6], v[i * 6 + 1], v[i * 6 + 2]]); c = mul(c, 1 / n); for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) v[i * 6 + j] = c[j] + (v[i * 6 + j] - c[j]) * .965; const m = new Mesh(); m.v = v; L.push({ m, edge: rimOf(v), look: 'plate', lid: 0, c, g: k, off: norm([c[0], c[1] * .6, c[2]]) }); }
  const G = [...new Set(L.map(x => x.g))]; for (const x of L) x.i = (G.indexOf(x.g) * 7) % G.length; L.n = G.length; return L; }
// cutting the plates takes a moment, so it's done while the workshop sleeps
export function prepare(W, D) { kit = kit || build(W.lib.mask); if (D) for (const x of kit) { D.vao(x.m); if (x.edge) D.vao(x.edge); } }
const BIG = 4.1, expo = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
function giant(D, W, S) { const B = S.boot; if (!hub(W) || B < CUE.plates || B > CUE.burst + .75) return; prepare(W, D); const gl = D.gl, dk = W.dock, look = ease2((B - 2.3) / .9), wake = cl((B - CUE.eyes) / .16), lean = ease2((B - CUE.eyes) / .8), w = v => add(dk.p, qrot(dk.q, v)), O = w([0, .47, -1 + .14 * lean]);
  const Q = qmul(qmul(dk.q, qaxis([0, 1, 0], -.75 * (1 - look))), qaxis([1, 0, 0], .3 * (1 - look))), metal = cl((B - 2.55) / .5), cut = -.14 + .29 * metal, sq = 1 - ease2((B - CUE.eyes) / .18), glass = [];
  for (const x of kit) { const t = (B - CUE.plates - x.i * .032) / .85; if (t <= 0) continue; const e = expo(t), go = cl((B - CUE.burst - x.i * .012) / .42), g = go * go * go; if (g >= 1) continue;
    // a third of the plates come from behind you, wide of your shoulders; the rest from all round the mask
    const sd = x.c[0] < 0 || !x.c[0] && x.i % 2 ? -1 : 1, from = x.look == 'plate' && x.i % 3 == 0 ? w([sd * (1.5 + (x.i % 4) * .15), .75, 1.5]) : add(O, qrot(dk.q, [sd * (1 + (x.i % 5) * .22), x.off[1] * 1.3 + .3, -.5 + x.off[2] * .5])), seat = add(O, qrot(Q, mul(x.c, BIG))), breathe = mul(qrot(Q, x.off), .16 * Math.sin(Math.PI * cl(go * 2.2)) * (1 - go)), p = add(mix(mix(from, seat, e), add(dk.p, [0, .04, 0]), g), breathe), spin = qaxis(norm([.4 + x.off[1], 1, x.off[0]]), sd * (2.6 * (1 - e) + 3 * g)), q = qmul(spin, Q), s = BIG * (1 - .93 * g), lid = x.lid ? [0, x.lid * sq * (x.lid < 0 ? .0165 : .0095), 0] : C0, M = mat(sub(p, qrot(q, mul(sub(x.c, lid), s))), q, s), land = Math.exp(-Math.abs(t - .5) * 7), form = cl(t * 3);
    if (x.look == 'plate') { glass.push([x, M, form, land]); if (metal > 0) D.surf(x.m, M, { col: [.13, .18, .23], a: .97, rim: ICE, gloss: 1.3, hot: .1, cut: metal < 1 ? cut : 99 }); D.surf(x.edge, M, GL(mix(mul(ICE, .8), WHITE, land), { form })); }
    else if (x.look == 'solid') D.surf(x.m, M, { col: [.17, .23, .28], a: .97, rim: ICE, gloss: 1.25, form, hot: .2 + land });
    else if (x.look == 'lens') { D.surf(x.m, M, { col: mix([.05, .09, .12], [1.5, 1.6, 1.7], wake), a: .95, rim: ICE, gloss: .6, hot: wake * .6, form }); if (wake > 0) { gl.depthMask(false); const c = add(p, qrot(q, [0, 0, .06])), f = Math.exp(-(B - CUE.eyes) * 5); D.glow(c, D.facing(c), (.3 + .35 * f) * (1 - g), [.6, .88, 1], (.45 + .8 * f) * wake); D.glow(c, D.facing(c), [1.1 * f + .1, .02, 1], WHITE, f * wake); gl.depthMask(true); } }
    else D.surf(x.m, M, GL(x.look == 'hot' ? HOT : ICE, { form })); }
  // still a hologram until the scan has passed, drawn last because you can see through it
  if (metal < 1) { gl.depthMask(false); for (const [x, M, form, land] of glass) D.surf(x.m, M, { col: [.02, .12, .2], a: .16, rim: [.35, .8, 1], hot: .5 + land * 2, scan: .8, gloss: .4, form }); if (metal > 0) { const c = add(O, qrot(Q, [0, cut * BIG, 0])), up = qmul(Q, qaxis([1, 0, 0], -Math.PI / 2)); D.surf(D.rings.thin, mat(c, up, .5), GL(WHITE)); D.glow(c, up, .7, BLUE, .5); } gl.depthMask(true); }
}
// it all lands in the dock at once, and the rooms come out of that flash
function release(D, W, S) { const x = S.boot - CUE.burst - .3; if (!hub(W) || x < 0 || x > 1.4) return; const dk = W.dock, flat = qmul(dk.q, qaxis([1, 0, 0], -Math.PI / 2)), f = Math.exp(-x * 5), c = add(dk.p, [0, .06, 0]); D.glow(c, D.facing(c), .3 + .25 * (1 - f), WHITE, f); D.glow(c, flat, 1.1, BLUE, f); const u = cl(x / .9); if (u < 1) D.surf(D.rings.thin, mat(dk.p, flat, .18 + 1.3 * ease2(u)), GL(mul(WHITE, (1 - u) ** 2)));
  for (const b of W.hub.items) { const e = launched(S, b); if (e <= 0 || e >= .995) continue; for (let i = 0; i < 9; i++) { const k = Math.max(0, e - i * .035), p = add(mix(add(dk.p, [0, .06, 0]), b.p, k), [0, .14 * Math.sin(Math.PI * k), 0]); D.glow(p, D.facing(p), .03 * (1 - i / 10), i ? [.4, .8, 1] : WHITE, (1 - i / 9) * (1 - e)); } } }
export function wakeShow(D, W, S) { if (S.boot > 7 && !primed(S)) return; lit(D.gl, () => lamps(D, W, S)); if (!S.on) return; giant(D, W, S); lit(D.gl, () => { beam(D, W, S); release(D, W, S); }); }
