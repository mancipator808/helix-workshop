// Draws the workshop with WebGL 2. Colors are premultiplied, so black is see-through over the real room.
import { cl, add, sub, mul, len, norm, cross, qid, qmul, qaxis, qrot, qfrom, mat, mmul, mix } from './math.js?v=4';
import { Mesh, circle, ticks } from './shapes.js?v=4';
export const ICE = [.69, .9, .95], RED = [1, .43, .37], WHITE = [.95, .99, 1];
export class Draw {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, xrCompatible: false }); if (!gl) throw Error('This browser has no WebGL 2.'); this.setup();
    canvas.addEventListener('webglcontextlost', e => e.preventDefault()); canvas.addEventListener('webglcontextrestored', () => { this.setup(); this.restored?.(); });
  }
  prog(v, f) { const gl = this.gl, p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, '#version 300 es\nprecision highp float;\n' + s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.bindAttribLocation(p, 0, 'p'); gl.bindAttribLocation(p, 1, 'n'); gl.linkProgram(p); const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a] = gl.getUniformLocation(p, a); } return { p, u }; }
  setup() {
    this.tex = new Map(); this.buf = new Map();
    this.solid = this.prog(`in vec3 p,n;uniform mat4 M,V;uniform vec3 eye;out vec3 w,k,l;void main(){vec4 a=M*vec4(p,1);w=a.xyz;k=mat3(M)*n;l=p;gl_Position=V*a;}`,
      `in vec3 w,k,l;uniform vec3 eye,col,rim;uniform float a,glow,hot,t,cut,scan,gloss;out vec4 o;
      void main(){float e=0.;if(cut<9.){if(l.y>cut)discard;e=smoothstep(.02,0.,cut-l.y);}
      vec3 v=normalize(eye-w),n=normalize(k);if(dot(n,v)<0.)n=-n;float d=max(dot(n,v),0.),f=pow(1.-d,2.6);vec3 r=reflect(-v,n);
      float box=smoothstep(.62,.9,r.y)*.55+smoothstep(.1,.04,abs(r.x*.8+r.y*.35-.42))*smoothstep(-.3,.3,r.y)*.5+smoothstep(.07,.02,abs(r.x*.9-r.y*.2+.6))*.28;
      float li=.32+.5*max(n.y,0.)+.18*max(dot(n,normalize(vec3(-.5,.4,.8))),0.);
      float s=1.+scan*(.5+.5*sin(l.y*1500.-t*3.))*smoothstep(0.,1.,f*1.5+.25);
      vec3 c=col*li+rim*(f*(1.+hot*.9)+hot*.1)*s+vec3(.9,.97,1.)*box*gloss*(.6+.6*f)+rim*e*1.6;c=mix(c,rim*1.15,glow);
      float A=clamp(max(a,f*.85+box*gloss*.7)+e+glow,0.,1.);o=vec4(c*A,A);}`);
    this.light = this.prog(`in vec3 p,n;uniform mat4 M,V;out vec2 q;void main(){q=n.xy;gl_Position=V*M*vec4(p,1);}`, `in vec2 q;uniform vec3 col;uniform float a;out vec4 o;void main(){float d=max(0.,1.-length(q));o=vec4(col*d*d*a,d*d*a*.35);}`);
    this.word = this.prog(`in vec3 p,n;uniform mat4 M,V;out vec2 q;void main(){q=n.xy;gl_Position=V*M*vec4(p,1);}`, `in vec2 q;uniform sampler2D s;uniform float a;out vec4 o;void main(){o=texture(s,q)*a;}`);
    // the strand bends itself on the graphics chip: p = (along, around the rod, which strand), n = (rod direction, filament)
    this.strand = this.prog(`in vec3 p,n;uniform mat4 M,V;uniform float t,tight,talk,grow;out float z,fi,sd;
      vec3 at(float x){float v=.07+.93*exp(-x*x*2.2),a=x*7.6+t+p.z*3.14159+n.z*.085,m=.47*v*(1.+n.z*.022)*(1.-tight*.2)*(1.+talk*.3*sin(t*5.+x*9.+n.z*.4)*sin(t*2.1+x*4.));return vec3(x*.62,m*sin(a),m*cos(a));}
      void main(){float x=p.x*1.75*grow;vec3 c=at(x),d=normalize(at(x+.01)-c),u=normalize(cross(d,vec3(0,1,.01))),w=cross(d,u);float r=(n.z==0.?.0105:.0042);c+=(u*cos(p.y)+w*sin(p.y))*r;z=c.z;fi=abs(n.z);sd=p.z;gl_Position=V*M*vec4(c,1);}`,
      `in float z,fi,sd;uniform vec3 A,B;uniform float a;out vec4 o;void main(){float n=.4+.6*smoothstep(-.35,.35,z);vec3 c=mix(A,B,step(.5,sd));if(fi<.5)c=mix(c,vec3(1),.55*(1.-sd*.6));float k=n*(1.-fi*.15)*a;o=vec4(c*k,k*.9);}`);
    const R = this.rings = {}; const ring = (n, f) => { const m = new Mesh(); f(m); R[n] = m; };
    ring('thin', m => m.tube(circle(1), .006, true, 4)); ring('bold', m => m.tube(circle(1), .013, true, 5)); ring('arcs', m => { for (const [a, l] of [[0, 1.5], [1.9, .35], [2.5, 1.1], [4.2, .8], [5.3, .5]]) m.tube(circle(1, 40, a, a + l), .017, false, 4); }); ring('arc', m => m.tube(circle(1, 40, 0, 1.2), .012, false, 5)); ring('fine', m => ticks(m, 1, .045, 120, .0028)); ring('long', m => ticks(m, 1, .09, 36, .004));
    ring('disc', m => { const c = circle(1, 48); for (let i = 0; i < 48; i++) { const a = c[i], b = c[(i + 1) % 48]; m.tri([0, 0, 0], a, b, [0, 0, 0], a, b); } });
    ring('card', m => m.quad([-.5, -.5, 0], [.5, -.5, 0], [.5, .5, 0], [-.5, .5, 0], [[0, 1, 0], [1, 1, 0], [1, 0, 0], [0, 0, 0]]));
    ring('rod', m => { const s = 12, P = [[0, 0, 0]]; const prof = [[.02, -.98], [.5, -.86], [.86, -.5], [1, 0], [1, 0, 1], [.86, .5, 1], [.5, .86, 1], [.02, .98, 1]]; this.prof = prof; });
    const sv = []; for (const sd of [0, 1]) for (let f = -3; f <= 3; f++) for (let i = 0; i < 90; i++) for (let j = 0; j < 4; j++) { const x0 = i / 45 - 1, x1 = (i + 1) / 45 - 1, a = j * 1.5708, b = a + 1.5708; for (const [x, y] of [[x0, a], [x1, a], [x1, b], [x0, a], [x1, b], [x0, b]]) sv.push(x, y, sd, 0, 0, f); } this.sv = { data: new Float32Array(sv) };
  }
  vao(m) { let b = this.buf.get(m); if (b) return b; const gl = this.gl, d = m.data, v = gl.createVertexArray(), h = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, h); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); b = { v, n: d.length / 6 }; this.buf.set(m, b); return b; }
  go(m) { const b = this.vao(m); this.gl.bindVertexArray(b.v); this.gl.drawArrays(this.gl.TRIANGLES, 0, b.n); }
  use(P) { if (this.cur != P) { this.gl.useProgram(P.p); this.cur = P; if (P.u.V) this.gl.uniformMatrix4fv(P.u.V, false, this.V); if (P.u.eye) this.gl.uniform3fv(P.u.eye, this.eye); if (P.u.t) this.gl.uniform1f(P.u.t, this.t); } return P.u; }
  surf(m, M, o = {}) { const gl = this.gl, u = this.use(this.solid); gl.uniformMatrix4fv(u.M, false, M); gl.uniform3fv(u.col, o.col || [.02, .06, .08]); gl.uniform3fv(u.rim, o.rim || ICE); gl.uniform1f(u.a, o.a ?? .9); gl.uniform1f(u.glow, o.glow || 0); gl.uniform1f(u.hot, o.hot || 0); gl.uniform1f(u.cut, o.cut ?? 99); gl.uniform1f(u.scan, o.scan || 0); gl.uniform1f(u.gloss, o.gloss ?? .5); this.go(m); }
  glow(p, q, s, c, a) { const u = this.use(this.light); this.gl.uniformMatrix4fv(u.M, false, mat(p, q, s)); this.gl.uniform3fv(u.col, c); this.gl.uniform1f(u.a, a); this.go(this.rings.disc); }
  // text is drawn once to a small picture, then reused
  text(key, lines, o = {}) { let t = this.tex.get(key); if (t) return t; const gl = this.gl, c = document.createElement('canvas'), g = c.getContext('2d'), z = o.size || 56, f = `${o.weight || 400} ${z}px "Saira","Roboto",sans-serif`; g.font = f; const w = Math.ceil(Math.max(...lines.map(l => g.measureText(l).width))) + z * 1.3, h = lines.length * z * 1.3 + z * .6; c.width = Math.min(2048, o.w || w); c.height = o.h || h; g.font = f; if (o.bg) { g.fillStyle = o.bg; g.fillRect(0, 0, c.width, c.height); } if (o.edge) { g.strokeStyle = o.edge; g.lineWidth = 4; g.strokeRect(2, 2, c.width - 4, c.height - 4); } g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = o.color || '#fff'; lines.forEach((l, i) => g.fillText(l, c.width / 2, c.height / 2 + (i - (lines.length - 1) / 2) * z * 1.3 + z * .05));
    const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); t = { x, w: c.width, h: c.height }; if (this.tex.size > 60) { const [k, v] = this.tex.entries().next().value; gl.deleteTexture(v.x); this.tex.delete(k); } this.tex.set(key, t); return t; }
  card(t, p, q, h, a = 1) { const gl = this.gl, u = this.use(this.word); gl.bindTexture(gl.TEXTURE_2D, t.x); gl.uniformMatrix4fv(u.M, false, mat(p, q, [h * t.w / t.h, h, 1])); gl.uniform1f(u.a, a); this.go(this.rings.card); }
  facing(p) { const d = norm(sub(this.eye, p)); return qaxis([0, 1, 0], Math.atan2(d[0], d[2])); }
  rod(a, b, ra, rb, o) { // one finger bone
    const d = sub(b, a), l = len(d); if (l < 1e-4) return; const key = Math.round(ra / l * 12) / 12; let m = (this.rods = this.rods || new Map()).get(key); if (!m) { m = new Mesh(); const P = this.prof.map(([r, y, e]) => [...Array(12)].map((_, i) => { const w = i / 12 * 6.2832; return [r * key * Math.cos(w), r * key * Math.sin(w), (e || 0) + (y * key)]; })); m.grid(P, true); this.rods.set(key, m); } this.surf(m, mat(a, qfrom([0, 0, 1], d), l), o); }
  begin(V, eye, t) { const gl = this.gl; this.V = V; this.eye = eye; this.t = t; this.cur = null; gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.CULL_FACE); gl.depthMask(true); gl.colorMask(true, true, true, true); }
}
export function scene(D, W, S) { // S: boot progress, caption, hands, talk, tight
  const gl = D.gl;
  // hands first: they leave depth behind, so holograms pass behind your real fingers
  for (const h of S.hands) if (h.bones) { gl.colorMask(false, false, false, false); for (const [a, b, r] of h.bones) D.rod(a, b, r, r, {}); gl.colorMask(true, true, true, true); for (const [a, b, r] of h.bones) D.rod(a, b, r, r, { a: .05, col: [.01, .04, .05], rim: h.pinch ? WHITE : ICE, hot: h.pinch ? 1.6 : .7, gloss: .12 }); }
  for (const h of S.hands) if (h.ok && h.p && S.power > .5) { gl.depthMask(false); D.glow(h.p, D.facing(h.p), h.pinch ? .022 : .012, WHITE, h.pinch ? .9 : .4); gl.depthMask(true); }
  // parting the curtains: HELIX slides one way, everything else the other. Switching off folds it all into the dock
  const V0 = D.V, E0 = D.eye, gone = W.clear * W.clear * (3 - 2 * W.clear), size = S.power, r = qrot(W.dock.q, [1, 0, 0]), l = sub(W.helix.p, W.dock.p), sd = l[0] * r[0] + l[2] * r[2] > 0 ? 1 : -1;
  if (size > .02 && W.clear < .985) for (const who of gone > .001 ? [1, 2] : [3]) { if (who < 3 || size < .999) { const s = size * (1 - .85 * gone), c = who == 1 ? W.helix.p : W.dock.p, o = add(sub(c, mul(c, s)), mul(r, (who == 1 ? sd : -sd) * gone * .95)); D.V = mmul(V0, mat(o, qid(), s)); D.eye = mul(sub(E0, o), 1 / s); D.cur = null; } workshop(D, W, S, who); D.V = V0; D.eye = E0; D.cur = null; }
  if (W.cur && S.power > .5) { const [a, b] = W.hands; gl.depthMask(false); for (let i = 0; i <= 24; i++) { const p = mix(a.p, b.p, i / 24), e = i % 24 == 0; D.glow(p, D.facing(p), e ? .035 : .006 + .006 * W.cur.k, W.cur.k > .4 ? WHITE : ICE, e ? 1 : .8); } gl.depthMask(true); }
  gl.depthMask(false); if (W.menuA > .03 && W.anchor && S.power > .5) { const m = W.anchor; D.glow(add(m.p, qrot(m.q, [0, 0, -.01])), m.q, .2, ICE, .16 * W.menuA); for (const b of W.tiles) tile(D, W, S, b, W.menuA); }
  if (S.practice && S.power > .5) board(D, W, S); gl.depthMask(true);
}
const label = (b, W, S) => b.id == 'pull' && W.exT ? 'Put together' : b.id == 'sound' ? (S.sound ? 'Sound on' : 'Sound off') : b.id == 'practice' && S.practice ? 'End practice' : b.label;
function tile(D, W, S, b, a) { const w = W.btn(b), T = label(b, W, S), hi = b.hot > .3; D.card(D.text('b' + T + hi, [T], { w: 440, h: 224, size: 70, bg: hi ? 'rgba(165,226,242,.42)' : 'rgba(8,26,34,.78)', edge: hi ? '#fff' : 'rgba(165,226,242,.65)' }), add(w.p, qrot(w.q, [0, 0, .004 * b.hot - .008 * b.press])), w.q, .042, a); }
// practice board: lights up whichever gesture it just saw
function board(D, W, S) { const q = W.dock.q, o = add(W.dock.p, qrot(q, [.04, .53, -.12])), f = D.facing(o), at = (x, y) => add(o, qrot(f, [x, y, 0])); D.card(D.text('pr', ['Practice'], { size: 60 }), at(0, .125), f, .042);
  S.practice.forEach((g, i) => { const hi = D.t - g.t < 1.1 && g.n > 0; D.card(D.text('pg' + g.name + g.n + hi, [g.name + (g.n ? '   ' + g.n : '')], { w: 760, h: 110, size: 52, bg: hi ? 'rgba(165,226,242,.5)' : 'rgba(8,26,34,.78)', edge: hi ? '#fff' : 'rgba(165,226,242,.4)' }), at(0, .075 - i * .045), f, .038); });
  D.card(D.text('ph' + S.see, S.see.split('|'), { size: 44, bg: 'rgba(3,10,14,.6)' }), at(0, -.125), f, .052); }
function workshop(D, W, S, who) { // who: 1 HELIX, 2 everything else, 3 both
  const gl = D.gl, t = D.t, B = S.boot, R = D.rings, on = ease2(B / .9), dk = W.dock, face = qaxis([1, 0, 0], -Math.PI / 2);
  const ring = (m, p, q, s, o) => D.surf(R[m], mat(p, q, s), { glow: 1, a: 0, ...o }); const dq = qmul(dk.q, face), k = on * (1 + dk.hot * .04), h = W.helix; if (who & 2) {
  ring('thin', dk.p, dq, .165 * k); ring('bold', dk.p, qmul(dq, qaxis([0, 0, 1], 0)), .18 * k, { rim: dk.hot > .4 ? WHITE : RED }); ring('fine', dk.p, qmul(dq, qaxis([0, 0, 1], t * .12)), .14 * k); ring('arcs', add(dk.p, [0, .002, 0]), qmul(dq, qaxis([0, 0, 1], -t * .35)), .12 * k, { rim: WHITE }); ring('thin', dk.p, dq, .1 * k);
  // solid pieces, then glass
  const build = cl((B - .5) / 2.2); const each = f => W.parts.forEach((p, i) => { const w = W.pose(p), b = ease2((B - .7 - i * .16) / .7); if (b <= 0) return; const off = mul(qrot(W.mask.q, mul(norm(p.d.off), (1 - b) * .45)), 1); f(p, { p: add(w.p, off), q: w.q, s: w.s * (.6 + .4 * b) }, b); });
  const hot = p => p.loose || W.ex > .5 ? p.hot : Math.max(p.hot, p.d.small ? 0 : W.mask.hot * .8);
  each((p, w, b) => { for (const s of p.d.subs) { if (s.look == 'glass' || s.look == 'lens') continue; const o = s.lid ? add(w.p, qrot(w.q, [0, s.lid * W.sq * (s.lid < 0 ? .0165 : .0095) * w.s, (s.lid < 0 ? .0007 : 0) * w.s])) : w.p, M = mat(o, w.q, w.s); if (s.look == 'solid') D.surf(s.m, M, { col: [.2, .24, .26], a: .97, hot: hot(p), gloss: 1.1 }); else D.surf(s.m, M, { glow: 1, a: 0, rim: s.look == 'hot' ? RED : mul(ICE, .82 + hot(p) * .3) }); } });
  each((p, w, b) => { for (const s of p.d.subs) if (s.look == 'lens') D.surf(s.m, mat(w.p, w.q, w.s), { col: [1.15, 1.25, 1.3], a: .92, hot: hot(p) * .6, gloss: .6 }); });
  gl.enable(gl.CULL_FACE); each((p, w, b) => { for (const s of p.d.subs) if (s.look == 'glass') { const M = mat(w.p, w.q, w.s), o = { col: [.15, .18, .2], a: W.ex > .05 || p.loose ? .62 : .84, hot: hot(p), scan: .35, gloss: 1.25, cut: build < 1 ? -.125 + build * .25 : 99 }; gl.depthMask(false); gl.cullFace(gl.BACK); D.surf(s.m, M, { ...o, a: .3, col: [.02, .05, .07], gloss: .2 }); gl.depthMask(true); gl.cullFace(gl.FRONT); D.surf(s.m, M, o); } }); gl.disable(gl.CULL_FACE);
  }
  // HELIX
  const r = .135 * h.s * ease2((B - .3) / 1.1) * (1 + S.tight * .06 + h.hot * .05), sp = t * (.35 + S.tight * 1.1 + S.talk * .5), tilt = (x, y, z = 0) => qmul(h.q, qmul(qaxis([0, 1, 0], y), qmul(qaxis([1, 0, 0], x), qaxis([0, 0, 1], z)))), gx = .16 * Math.sin(t / 2.6), gy = .24 * Math.sin(t / 3.3) + .2;
  if (who & 1 && r > .001) { gl.depthMask(false); D.glow(h.p, D.facing(h.p), r * 1.9, ICE, .2 + S.talk * .22 + S.tight * .16 + h.hot * .12); gl.depthMask(true); const dim = mul(ICE, .62);
    ring('thin', h.p, tilt(gx, gy), r * 1.16, { rim: dim }); ring('fine', h.p, tilt(gx, gy), r * 1.16, { rim: dim }); ring('fine', h.p, tilt(gx, gy), r * 1.05, { rim: dim }); ring('arcs', h.p, tilt(gx, gy, sp), r * .96, { rim: mul(ICE, .5) }); ring('arc', h.p, tilt(gx, gy, -sp * 1.6), r * .88, { rim: WHITE }); ring('arc', h.p, tilt(gx, gy, -sp * 1.6 + 3.1), r * .88, { rim: WHITE });
    ring('thin', h.p, tilt(1.15 + gx, sp * .9), r * .82, { rim: mul(ICE, .75) }); ring('arc', h.p, tilt(1.15 + gx, sp * .9, sp * 2), r * .82, { rim: WHITE }); ring('thin', h.p, tilt(1.3 - gy, -sp * 1.2 + 1.4), r * .72, { rim: dim }); ring('arc', h.p, tilt(1.3 - gy, -sp * 1.2 + 1.4, -sp * 2.4), r * .72, { rim: RED });
    const u = D.use(D.strand); gl.uniformMatrix4fv(u.M, false, mat(h.p, h.q, r * 1.02)); gl.uniform1f(u.t, S.phase); gl.uniform1f(u.tight, S.tight); gl.uniform1f(u.talk, S.talk); gl.uniform1f(u.grow, ease2((B - .5) / 1.3)); gl.uniform3fv(u.A, ICE); gl.uniform3fv(u.B, RED); gl.uniform1f(u.a, 1); D.go(D.sv); }
  // soft light, pointers, buttons and words last, without writing depth
  gl.depthMask(false); if (who & 2) { D.glow(add(dk.p, [0, -.002, 0]), dq, .3 * on, ICE, .3); D.glow(add(dk.p, [0, .02, 0]), dq, .12 * on, WHITE, .16);
  for (const h of S.hands) if (h.over && h.over.far && !h.hold && h.ray) { const c = h.over.c, n = 14; for (let i = 1; i < n; i++) { const p = mix(h.p, c, i / n); D.glow(p, D.facing(p), .004 + .003 * Math.sin(t * 8 - i), WHITE, .8 * Math.sin(i / n * 3.14)); } D.glow(c, D.facing(c), .035, WHITE, .5); }
  for (const b of W.stashed) { const k = cl((b.st.t - .35) / .4), p = W.slot(b); D.glow(p, D.facing(p), .05 * k, b == W.helix ? RED : ICE, .55 + b.hot * .4 + .1 * Math.sin(t * 3 + b.st.n)); D.glow(p, D.facing(p), .016 * k, WHITE, 1); }
  if (B > 1.6 && !W.known) for (const b of W.buttons) tile(D, W, S, b, ease2((B - 1.6 - b.i * .12) / .4));
  const lab = S.hands.map(h => h.hold || h.over && h.over.o).find(o => o && !o.label && o != dk); if (lab && B > 3) { const c = lab.st ? add(lab.p, [0, .045, 0]) : lab.d ? add(W.pose(lab).p, qrot(W.pose(lab).q, mul(add(lab.d.c, [0, .045, 0]), W.pose(lab).s))) : add(lab.p, [0, Math.max(.04, (lab == h ? .2 : .155) * lab.s), 0]); const a = lab.by && lab.by.length > 1 ? Math.round(lab.s * 100) + '%' : lab.name + (lab.st ? ' (away)' : ''); D.card(D.text('l' + a, [a], { size: 60 }), c, D.facing(c), .026); }
  }
  if (who & 1 && S.say && S.sayA > 0) { const c = add(h.p, [0, .215 * h.s + .02 * S.say.length, 0]); D.card(D.text('s' + S.say.join(), S.say, { size: 54, bg: 'rgba(3,10,14,.72)' }), c, D.facing(c), .03 * S.say.length + .016, S.sayA); }
  gl.depthMask(true);
}
const ease2 = x => 1 - Math.pow(1 - cl(x), 3);
