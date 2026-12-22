// The double clap start. The room goes dark, light gathers across the floor into the dock,
// a beam strikes it, and the five rooms fly out of the flash. No fixtures: it has to suit any real room.
// Nothing here comes out of your hands: the whole room answers instead.
import { cl, add, sub, mul, len, mix, qmul, qaxis, qrot, mat } from './math.js?v=41';
import { BLUE, ICE, WHITE, ease2 } from './draw.js?v=41';
// every moment of the start, in seconds after the second clap. Sound, light and motion all read from here
export const CUE = { hit: .9, rooms: 1.05, online: 2, talk: 2.5, boards: 3.8 };
const TOP = 1.4, PRIME = .85; // TOP: how high the beam reaches above the dock, under a normal ceiling. PRIME: how long a first clap waits for the second one
const hub = W => W.mod == 'hub';
// when you can start touching things, in any room
export const openAt = () => CUE.online;
export const primed = S => !S.on && S.listen > PRIME && S.clapAgo < PRIME;
// how dark the real room should be, and how fast to get there. user: the darkness picked in Settings
export function gloom(W, S, user) { if (!S.on) return primed(S) ? [.5, .3] : [0, .06]; return S.boot < CUE.hit + .6 ? [.85, .3] : [user, .06]; }
export function cues(W, later, play) {
  play('hush'); later(CUE.hit, () => play('strike'));
  if (!hub(W)) { later(CUE.online, () => play('ready')); return; }
  for (let i = 0; i < W.hub.items.length; i++) later(CUE.rooms + .2 + i * .1, () => play('lock', (i - 2) * .3)); later(CUE.online, () => play('ready'));
}
// the rooms leave the dock one after another and arc out to their places
export const launched = (S, b) => ease2((S.boot - CUE.rooms - b.i * .1) / .7);
export function launchAt(W, S, b) { const e = launched(S, b); return e >= 1 ? b.p : add(mix(add(W.dock.p, [0, .06, 0]), b.p, e), [0, .14 * Math.sin(Math.PI * e), 0]); }

const GL = (rim, o) => ({ glow: 1, a: 0, col: [0, 0, 0], rim, gloss: 0, ...o });
// light only adds. Without this, a line fading out turns into a black line over your real room
const lit = (gl, f) => { gl.depthMask(false); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); f(); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(true); };
// ---------- the dark beat before the beam: light is drawn in across the floor to the dock ----------
function gather(D, W, S) { const u = cl((S.boot - .12) / (CUE.hit - .16)); if (u <= 0 || S.boot > CUE.hit) return; const dk = W.dock, flat = qmul(dk.q, qaxis([1, 0, 0], -Math.PI / 2)), e = u * u * u;
  for (const [r, lag] of [[1.5, 0], [1, .12]]) { const v = cl((u - lag) / (1 - lag)); if (v > 0) D.surf(D.rings.thin, mat(dk.p, flat, .03 + r * (1 - v * v)), GL(mul(ICE, .7 * v))); }
  for (let i = 0; i < 26; i++) { const v = cl((u - (i * 37 % 10) * .03) / .72); if (v <= 0 || v >= 1) continue; const w = i * 2.4 + v * .7, r = (.7 + (i * 53 % 10) * .1) * (1 - v * v), p = add(dk.p, [Math.cos(w) * r, .02, Math.sin(w) * r]); D.glow(p, D.facing(p), .008, i % 4 ? ICE : [1, .7, .35], Math.sin(Math.PI * v)); }
  D.glow(add(dk.p, [0, .02, 0]), flat, .06 + .3 * e, BLUE, 1.2 * e); D.glow(add(dk.p, [0, .02, 0]), flat, .03 + .05 * e, WHITE, e); }
// ---------- the beam that lights the dock ----------
function beam(D, W, S) { const x = S.boot - CUE.hit, up = [0, 1, 0]; if (x < -.14 || x > 1.6) return; const dk = W.dock, top = add(dk.p, mul(up, TOP)), tip = x < 0 ? mix(top, dk.p, cl((x + .14) / .14)) : dk.p, a = x < 0 ? 1 : Math.exp(-x * 4.5), flat = qmul(dk.q, qaxis([1, 0, 0], -Math.PI / 2));
  if (a > .02) { for (let i = 0; i < 10; i++) { const h0 = i / 10, h1 = (i + 1) / 10, lo = (tip[1] - dk.p[1]) / TOP; if (h1 > lo) D.line(add(dk.p, mul(up, TOP * Math.max(h0, lo))), add(dk.p, mul(up, TOP * h1)), (.003 + .011 * a) * (1 - .6 * h0), GL(mul(WHITE, a * (1 - h0) ** 1.5))); } const m = mix(top, tip, .5), h = len(sub(top, tip)) / 2; D.glow(m, D.facing(m), [.2 * a + .04, h * 1.2, 1], BLUE, .9 * a); }
  if (x >= 0) { D.glow(add(dk.p, [0, .02, 0]), flat, .5 + 1.2 * ease2(x / .5), [.5, .82, 1], 1.3 * Math.exp(-x * 5)); for (const [d, r, m] of [[0, 1.5, 'thin'], [.09, 1, 'fine'], [.18, .62, 'thin']]) { const u = cl((x - d) / .95); if (u > 0 && u < 1) D.surf(D.rings[m], mat(add(dk.p, [0, .004, 0]), flat, .18 + r * ease2(u)), GL(mul(m == 'fine' ? ICE : WHITE, (1 - u) ** 2))); }
    for (let i = 0; i < 28; i++) { const u = cl(x / (.5 + (i * 37 % 10) * .05)); if (u >= 1) continue; const w = i * 2.4, r = .1 + (.25 + (i * 53 % 10) * .05) * ease2(u), p = add(dk.p, [Math.cos(w) * r, .02 + (.3 + (i * 29 % 7) * .05) * u - .42 * u * u, Math.sin(w) * r]); D.glow(p, D.facing(p), .009, i % 4 ? WHITE : [1, .7, .35], 1 - u); } } }
// ---------- each room leaves a short trail of light as it flies out of the flash ----------
function trails(D, W, S) { if (!hub(W) || S.boot < CUE.rooms || S.boot > CUE.rooms + 1.4) return; const dk = W.dock;
  for (const b of W.hub.items) { const e = launched(S, b); if (e <= 0 || e >= .995) continue; for (let i = 0; i < 9; i++) { const k = Math.max(0, e - i * .035), p = add(mix(add(dk.p, [0, .06, 0]), b.p, k), [0, .14 * Math.sin(Math.PI * k), 0]); D.glow(p, D.facing(p), .03 * (1 - i / 10), i ? [.4, .8, 1] : WHITE, (1 - i / 9) * (1 - e)); } } }
export function wakeShow(D, W, S) { if (S.boot > 5 || !S.on) return; lit(D.gl, () => { gather(D, W, S); beam(D, W, S); trails(D, W, S); }); }
