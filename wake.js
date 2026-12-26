// The double clap start. Your real room goes dark, then one clean scan runs out from the dock and traces it in fine lines:
// the floor, the walls, the edges of your furniture, each with its real size. The workshop's rooms appear as the scan passes them.
// Nothing comes out of your hands, and there are no props, so it suits any room.
import { cl, add, sub, mul, dot, len, norm, cross, qmul, qaxis, qrot, mat } from './math.js?v=72';
import { Mesh } from './shapes.js?v=72'; import { ICE, WHITE, ease2 } from './draw.js?v=72';
// every moment of the start, in seconds after the second clap. Sound, light and motion all read from here
export const CUE = { scan: .45, rooms: .62, online: 1.8, talk: 2.3, boards: 3.6 };
export const SCAN_T = 3.4; // how long one scan takes, from the first line to the last one fading
const reach = x => 1.4 * x + .9 * x * x; // how far the edge has got, in meters
const PRIME = .85, hub = W => W.mod == 'hub'; // PRIME: how long a first clap waits for the second one
// when you can start touching things, in any room
export const openAt = () => CUE.online;
export const primed = S => !S.on && S.listen > PRIME && S.clapAgo < PRIME;
// how dark the real room should be, and how fast to get there. user: the darkness picked in Settings
export function gloom(W, S, user) { if (!S.on) return primed(S) ? [.45, .3] : [0, .06]; return S.boot < CUE.online ? [.78, .3] : [user, .06]; }
export function cues(W, later, play) { play('hush'); later(CUE.scan, () => play('scan')); if (hub(W)) for (let i = 0; i < W.hub.items.length; i++) later(CUE.rooms + .1 + i * .09, () => play('resolve', (i - 2) * .3)); later(CUE.online, () => play('ready')); }
// the rooms come up in place, left to right, just behind the scan's edge
export const shown = (S, b) => ease2((S.boot - CUE.rooms - b.i * .09) / .6);

const GL = (rim, o) => ({ glow: 1, a: 0, col: [0, 0, 0], rim, gloss: 0, ...o });
// light only adds. Without this, a line fading out turns into a black line over your real room
const lit = (gl, f) => { gl.depthMask(false); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); f(); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(true); };
// ---------- the scan ----------
// p is a point in the room, n.xy where it sits on its surface in meters, n.z 1 on an outline. One sharp edge, a fainter one behind it,
// then half-meter lines with small crosses where they meet, which fade as the edge moves on. Outlines stay longest
const progs = new WeakMap(), prog = D => { let P = progs.get(D.tex); if (!P) { P = D.prog(`in vec3 p,n;uniform mat4 V;out vec3 w,q;void main(){w=p;q=n;gl_Position=V*vec4(p,1);}`, `in vec3 w,q;uniform vec3 mid;uniform float rad,a,far;out vec4 o;
  float ln(float d,float w,float f){return clamp((w+f-d)/(2.*f),0.,1.)*min(1.,w/f+.35);}
  void main(){float d=distance(w,mid),k=rad-d;if(k<0.)discard;float fk=fwidth(d)+1e-4,edge=ln(k,.007,fk),echo=ln(abs(k-.11),.0025,fk)*.45,x;
  if(q.z>.5)x=exp(-k*.16)*.95+edge;
  else{vec2 g=abs(fract(q.xy/.5+.5)-.5)*.5,f=fwidth(q.xy)+1e-4;float far2=clamp(1.3-max(f.x,f.y)*14.,0.,1.),lx=ln(g.x,.0016,f.x),ly=ln(g.y,.0016,f.y),cr=max(ln(g.x,.003,f.x)*step(g.y,.035),ln(g.y,.003,f.y)*step(g.x,.035));x=edge+echo+(max(lx,ly)*.42*exp(-k*1.1)+cr*exp(-k*.35))*far2+exp(-k*10.)*.07;}
  x*=a*(1.-smoothstep(far*.55,far,d));o=vec4(mix(vec3(.42,.8,1.),vec3(.93,.99,1.),clamp(edge+q.z*.3,0.,1.))*x,0.);}`); progs.set(D.tex, P); } return P; };
// cut an outline into triangles
function ears(p) { const I = p.map((_, i) => i), T = [], x = (a, b, c) => (p[b][0] - p[a][0]) * (p[c][1] - p[a][1]) - (p[b][1] - p[a][1]) * (p[c][0] - p[a][0]); let n = 0; while (I.length > 3 && n < 400) { let hit = false; for (let i = 0; i < I.length; i++, n++) { const a = I[(i + I.length - 1) % I.length], b = I[i], c = I[(i + 1) % I.length]; if (x(a, b, c) <= 0 || I.some(j => j != a && j != b && j != c && x(a, b, j) >= 0 && x(b, c, j) >= 0 && x(c, a, j) >= 0)) continue; T.push([a, b, c]); I.splice(i, 1); hit = true; break; } if (!hit) break; } if (I.length >= 3) for (let i = 1; i < I.length - 1; i++) T.push([I[0], I[i], I[i + 1]]); return T; }
// every surface the headset has shared, as one mesh, plus a label for each with its measured size
function survey(W) { const G = W.gun, dk = W.dock, m = new Mesh(), tags = [], put = (p, e, q) => m.v.push(...p, q[0], q[1], e); let floor = false;
  for (const P of G.real ? G.planes : []) { if (P.pts.length < 3) continue; let N = norm(P.n), X = norm(sub(P.pts[1], P.pts[0])); const flat = Math.abs(N[1]) > .8; X = norm(sub(X, mul(N, dot(X, N)))); const Y = cross(N, X), O = P.pts[0], uv = P.pts.map(p => [dot(sub(p, O), X), dot(sub(p, O), Y)]), at = q => add(add(add(O, mul(X, q[0])), mul(Y, q[1])), mul(N, .004)); if (uv.reduce((s, a, i) => { const b = uv[(i + 1) % uv.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) < 0) uv.reverse();
    for (const t of ears(uv)) for (const i of t) put(at(uv[i]), 0, uv[i]);
    uv.forEach((a, i) => { const b = uv[(i + 1) % uv.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [-(b[1] - a[1]) / l * .011, (b[0] - a[0]) / l * .011], c = [b[0] + n[0], b[1] + n[1]], d = [a[0] + n[0], a[1] + n[1]]; for (const q of [a, b, c, a, c, d]) put(at(q), 1, q); });
    const lo = [0, 1].map(k => Math.min(...uv.map(q => q[k]))), hi = [0, 1].map(k => Math.max(...uv.map(q => q[k]))), z = [hi[0] - lo[0], hi[1] - lo[1]], c = at([(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2]), low = flat && c[1] < .25, high = flat && c[1] > 1.9; floor = floor || low; if (low || high || Math.max(...z) < .3) continue;
    const up = Math.abs(Y[1]) > Math.abs(X[1]) ? 1 : 0; tags.push({ c: flat ? add(c, [0, .1, 0]) : add(c, [0, z[up] * .36, 0]), name: P.label || 'Surface', size: flat ? c[1].toFixed(2) + ' m high' : z[1 - up].toFixed(1) + ' \u00d7 ' + z[up].toFixed(1) + ' m' }); }
  // no floor shared: use a level one under the dock that fades out before it ends
  if (!floor) { const R = 5, y = .004, q = [[-R, -R], [R, -R], [R, R], [-R, R]], w = ([x, z]) => { const p = add(dk.p, qrot(dk.q, [x, 0, z])); return [p[0], y, p[2]]; }; for (const i of [0, 1, 2, 0, 2, 3]) put(w(q[i]), 0, q[i]); }
  tags.sort((a, b) => len(sub(a.c, dk.p)) - len(sub(b.c, dk.p))); return { m, tags: tags.slice(0, 7) }; }
// the boot runs one, and so does the first time the headset shares your walls (S.scan)
export function roomScan(D, W, S) { const x = S.boot < CUE.scan + SCAN_T ? S.boot - CUE.scan : S.scan; if (x < 0 || x > SCAN_T || !S.on) return; const G = W.gun, gl = D.gl;
  let V = D.survey; const key = G.real ? G.planes.length : 0; if (!V || V.key != key || x < V.x) { if (V) D.drop(V.m); V = D.survey = { ...survey(W), key }; } V.x = x;
  const rad = reach(x), a = 1 - ease2((x - 2.2) / (SCAN_T - 2.2)), mid = W.dock.p, k = Math.max(.5, S.power);
  lit(gl, () => { const u = D.use(prog(D)); gl.uniform3fv(u.mid, mid); gl.uniform1f(u.rad, rad); gl.uniform1f(u.a, a * k); gl.uniform1f(u.far, G.real ? 9 : 5); D.go(V.m); });
  gl.depthMask(false); for (const t of V.tags) { const d = len(sub(t.c, mid)), since = x - (Math.sqrt(1.96 + 3.6 * d) - 1.4) / 1.8; if (since <= 0) continue; const e = len(sub(t.c, D.eye)), h = .115 * e / 1.6, q = D.facing(t.c); D.card(tagTex(D, t), t.c, q, h, a * ease2(since / .25), cl(since / .3)); } gl.depthMask(true); }
const tagTex = (D, t) => D.paint('scan|' + t.name + '|' + t.size, 520, 150, (g, w, h) => { g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = '600 46px Saira, sans-serif'; g.fillStyle = '#f2fbff'; g.fillText(t.size, w / 2, 46); g.fillStyle = 'rgba(143,230,255,.7)'; g.fillRect(w / 2 - 110, 80, 220, 2); g.font = '600 26px Saira, sans-serif'; try { g.letterSpacing = '6px'; } catch {} g.fillStyle = '#8fe6ff'; g.fillText(t.name.toUpperCase(), w / 2 + 3, 112); });
// ---------- at the dock: one ring leaves level with it as the scan starts, and a small one climbs each room as it comes up ----------
function rings(D, W, S) { const x = S.boot - CUE.scan, dk = W.dock, flat = qmul(dk.q, qaxis([1, 0, 0], -Math.PI / 2)), R = D.rings; if (x < 0 || x > 2) return; const u = cl(x / 1.1); if (u < 1) D.surf(R.thin, mat(dk.p, flat, .02 + reach(x)), GL(mul(WHITE, (1 - u) ** 2)));
  if (hub(W)) for (const b of W.hub.items) { const l = cl((S.boot - CUE.rooms - b.i * .09) / .75); if (l > 0 && l < 1) D.surf(R.thin, mat(add(b.p, [0, -.075 + .17 * ease2(l), 0]), qmul(b.q, qaxis([1, 0, 0], -Math.PI / 2)), .064), GL(mul(l < .5 ? WHITE : ICE, 1 - l * l))); } }
export function wakeShow(D, W, S) { if (S.boot < 5 && S.on) lit(D.gl, () => rings(D, W, S)); }
