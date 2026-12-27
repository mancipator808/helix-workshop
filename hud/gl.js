// The drawing tools: sharp text cards, arcs, traces and line models. Everything is light, so it works over a camera view.
const D = Math.PI / 180;
export const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) o[c * 4 + r] += a[i * 4 + r] * b[c * 4 + i]; return o; };
export const rot = (yaw, pitch) => { const a = -yaw * D, p = pitch * D, c = Math.cos(a), s = Math.sin(a), C = Math.cos(p), Z = Math.sin(p); return new Float32Array([c, 0, -s, 0, s * Z, C, c * Z, 0, s * C, -Z, c * C, 0, 0, 0, 0, 1]); };
export const mat = (x, y, z, sx = 1, sy = sx, sz = sx) => new Float32Array([sx, 0, 0, 0, 0, sy, 0, 0, 0, 0, sz, 0, x, y, z, 1]);
export const spin = a => { const c = Math.cos(a), s = Math.sin(a); return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); };
export const FAR = 2; // meters to the HUD
const tan = a => Math.tan(a * D);
// a flat piece w by h degrees, x degrees right and y up from the middle of your view, facing you
export const place = (x, y, w, h, roll = 0, far = FAR) => mul(rot(x, y), mul(mat(0, 0, -far, 2 * far * tan(w / 2), 2 * far * tan(h / 2), 1), roll ? spin(roll) : mat(0, 0, 0)));
export const rgb = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255].map(v => v / 255); };

export function makeGL(gl) {
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, '#version 300 es\nprecision highp float;' + s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const QUAD = 'uniform mat4 V,M;out vec2 u;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);u=vec2(q.x,1.-q.y);gl_Position=V*M*vec4(q-.5,0,1);}';
  const card = prog(QUAD, `in vec2 u;uniform sampler2D t;uniform vec4 uv;uniform vec3 tint;uniform float a,show,edge;out vec4 o;void main(){vec4 c=texture(t,u*uv.zw+uv.xy);float s=show*1.08,k=smoothstep(0.,.08,s-u.x);c*=k;float sc=(1.-smoothstep(0.,.012,abs(u.x-s+.04)))*step(show,.999)*step(.001,show)*smoothstep(.5,.2,abs(u.y-.5));c+=vec4(tint*sc,sc)*.5;if(edge>0.)c*=smoothstep(0.,edge,u.x)*smoothstep(0.,edge,1.-u.x);o=c*a;}`);
  const arc = prog(QUAD, `in vec2 u;uniform vec4 P;uniform vec3 col;uniform float a,n,duty,sweep;out vec4 o;void main(){vec2 q=vec2(u.x*2.-1.,1.-u.y*2.);float r=length(q),f=fwidth(r)+1e-5,t=fract(atan(q.x,q.y)/6.28318),x=fract(t-P.z),fa=f/(6.28318*max(r,.02)),d=abs(r-P.x)-P.y,g=P.w>=1.?1.:clamp(x/fa+.5,0.,1.)*clamp((P.w-x)/fa+.5,0.,1.);
if(n>0.)g*=clamp((duty*.5-abs(fract(t*n)-.5))/(fa*n)+.5,0.,1.);
float v=clamp(.5-d/f,0.,1.)*g*min(1.,P.y*2./f+.4)+exp(-max(d,0.)*28.)*.13*g*step(0.,1.-r);
if(sweep>0.)v+=step(r,P.x)*pow(1.-x,7.)*.4;v*=a;o=vec4(col*v,v*.75);}`);
  const wave = prog(QUAD, `in vec2 u;uniform vec3 col;uniform float a,at,kind,show;out vec4 o;float G(float x,float w){return exp(-x*x/(w*w));}
float F(float x){if(kind<.5){float p=fract(x*2.6+at);return .09*G(p-.2,.035)-.14*G(p-.355,.014)+.78*G(p-.4,.016)-.24*G(p-.447,.016)+.16*G(p-.65,.055)-.12;}
float e=smoothstep(0.,.25,x)*smoothstep(1.,.75,x);return e*(.24*sin(x*46.+at*9.)+.17*sin(x*83.-at*13.)+.1*sin(x*131.+at*21.))*(.55+.45*sin(at*2.3+x*5.));}
void main(){float y=.5-u.y,e=.0025,s=(F(u.x+e)-F(u.x-e))/(2.*e),f=fwidth(u.y),k=fwidth(u.x),d=abs(y-F(u.x))/sqrt(f*f+s*s*k*k),fade=smoothstep(0.,.1,u.x)*smoothstep(1.,.96,u.x);if(kind<.5)fade*=mix(.25,1.,u.x);
float v=(clamp(1.7-d,0.,1.)+exp(-d*.22)*.16)*fade*a*step(u.x,show);o=vec4(col*v,v*.75);}`);
  // solid shapes drawn as lines: a line falls wherever uv crosses a whole number. Hides what's behind it
  const wire = prog(`layout(location=0)in vec3 p;layout(location=1)in vec2 t;uniform mat4 V,M;out vec2 u;out vec3 w;void main(){u=t;w=p;gl_Position=V*M*vec4(p,1);}`, `in vec2 u;in vec3 w;uniform vec3 col,fill;uniform float a,rad,cut,dash;uniform vec2 mid;out vec4 o;void main(){float e=1.;if(rad>0.){e=1.-smoothstep(rad*.6,rad,distance(w.xz,mid));if(e<=0.)discard;}if(w.y>cut)discard;vec2 f=fwidth(u)+1e-5,g=abs(fract(u+.5)-.5)/f;float l=clamp(1.5-min(g.x,g.y),0.,1.);l*=clamp(1.6-max(f.x,f.y)*2.2,.12,1.);if(dash>=0.)l=.55+.45*step(.5,fract(u.y*3.-dash));l+=(1.-smoothstep(0.,.03,abs(cut-w.y)))*step(cut,90.);o=vec4(col*l+fill,min(1.,l*.8+.55))*a*e;}`);
  // the edge of the mask lens. s is 1 far outside, 0 on the edge and below 0 inside
  const rim = prog(`layout(location=0)in vec4 v;uniform mat4 V;uniform float open;out float s,k;void main(){s=v.z;k=v.w;vec2 q=v.xy;float y=q.y;q.y=mix(sign(y)*max(0.,abs(y)-.62)*1.,y,open);gl_Position=V*vec4(q*30.,-30.,1.);}`, `in float s,k;uniform vec3 col;uniform float dark,a;out vec4 o;void main(){float f=fwidth(s),line=clamp(1.3-abs(s+.03)/f,0.,1.)*.5,seg=step(.62,fract(k*8.+.31)),l2=clamp(2.2-abs(s+.09)/f,0.,1.)*seg,d=smoothstep(-.9,.05,s);d=mix(d*d*.5,1.,step(0.,s));vec3 c=vec3(.85)*line+col*l2;o=vec4(c*a,max(d*dark,max(line,l2)*.8)*a);}`);
  const flat = prog(`void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(q,0,1);}`, `uniform vec4 c;out vec4 o;void main(){o=c;}`);
  const sky = prog(`uniform vec2 k;out vec3 r;uniform mat4 R;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;r=(R*vec4(q*k,-1,0)).xyz;gl_Position=vec4(q,0,1);}`, `in vec3 r;uniform float px,time;out vec4 o;
float h(float x){return fract(sin(x*91.7)*4375.5);}float h2(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5);}
float box(vec2 f,vec2 lo,vec2 hi,vec2 w){vec2 a=clamp((f-lo)/w+.5,0.,1.)*clamp((hi-f)/w+.5,0.,1.);return a.x*a.y;}
void main(){vec3 d=normalize(r);float z=atan(d.x,-d.z)*57.2958+180.,e=asin(d.y)*57.2958;
vec3 c=mix(vec3(.2,.165,.17),vec3(.022,.026,.042),smoothstep(-6.,42.,e));c+=vec3(.16,.07,.05)*exp(-abs(e)*.12);
vec2 sp=vec2(z*2.,e*2.);float st=h2(floor(sp));c+=step(.985,st)*smoothstep(.3,0.,length(fract(sp)-.5))*smoothstep(12.,35.,e)*.6;
vec3 m=normalize(vec3(.42,.42,-.8));float mo=degrees(acos(clamp(dot(d,m),-1.,1.)));c+=vec3(.82,.8,.78)*clamp((1.7-mo)/px,0.,1.)+vec3(.2,.17,.17)*exp(-mo*.22);
for(int i=0;i<4;i++){float fi=float(i),w=i==0?3.4:i==1?5.:i==2?8.:13.,zz=z+fi*17.3,b=floor(zz/w),n=h(b+fi*50.),lo=i==0?1.:i==1?-3.:i==2?-9.:-27.,hi=i==0?11.:i==1?17.:i==2?9.:-12.,H=lo+(hi-lo)*n*n,x=fract(zz/w)*w,ga=i==0?.0:.12+.5*h(b+7.);
if(h(b+3.)>.72&&i<3)H+=step(abs(x-w*.5),w*.26)*(i==1?3.5:1.6);if(h(b+5.)>.86&&i<2&&abs(x-w*.5)<.07)H+=3.;
float in1=clamp((H-e)/px+.5,0.,1.)*clamp((x-ga)/px+.5,0.,1.);if(in1<=0.)continue;
vec3 k=i==0?vec3(.105,.088,.096):i==1?vec3(.064,.056,.066):i==2?vec3(.036,.032,.042):vec3(.016,.014,.02);k*=.75+.5*h(b+11.);k+=vec3(.07,.035,.03)*exp(-abs(e+4.)*.13)*(1.-fi*.2);
vec2 s=i==0?vec2(.34,.42):i==1?vec2(.5,.62):i==2?vec2(.8,1.):vec2(1.5,1.7),g=vec2(x-ga,e)/s,id=floor(g);float lit=h2(id+b*7.3+fi*31.),row=h(id.y*3.1+b);
float on=step(row>.8?.35:.8,lit)*step(e,H-.7)*step(.25,x-ga)*step(x,w-.3);
vec3 wc=mix(vec3(.95,.62,.34),vec3(.72,.8,.95),step(.72,h(b+lit)));k+=wc*on*(.07+.34*h(lit*9.))*box(fract(g),vec2(.24,.26),vec2(.74,.76),px/s)*(i==0?.45:i==3?.55:.75);
if(i<2&&h(b+5.)>.86)k+=vec3(1.,.08,.06)*smoothstep(.4,0.,length(vec2(x-w*.5,e-H+.1)))*(.35+.65*step(.5,fract(time*.5+n)));
c=mix(c,k,in1);}
if(e<-34.){c=mix(c,vec3(.018,.016,.02),clamp((-34.-e)/px,0.,1.));c+=vec3(.05,.04,.045)*exp(-abs(e+34.4)*3.);}
c*=.86-.25*smoothstep(-10.,-60.,e);o=vec4(c+(h2(gl_FragCoord.xy)-.5)*.008,1);}`);
  const va0 = gl.createVertexArray(), aniso = gl.getExtension('EXT_texture_filter_anisotropic'), tex = new Map();
  const G = { gl, V: null, col: [1, 0, 0] };
  const use = (P, M) => { gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.V, false, G.V); if (M) gl.uniformMatrix4fv(P.u.M, false, M); return P.u; };
  const quad = () => { gl.bindVertexArray(va0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
  G.begin = V => { G.V = V; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); };
  // a card's picture is only painted again when its key changes
  G.paint = (id, key, w, h, draw, wrapX) => { let t = tex.get(id); if (!t) { t = { t: gl.createTexture(), c: document.createElement('canvas') }; t.c.width = w; t.c.height = h; t.g = t.c.getContext('2d'); tex.set(id, t); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapX ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); }
    if (t.key !== key) { t.key = key; const g = t.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.shadowBlur = 0; g.clearRect(0, 0, w, h); draw(g, w, h); gl.bindTexture(gl.TEXTURE_2D, t.t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, t.c); gl.generateMipmap(gl.TEXTURE_2D); } return t.t; };
  G.repaint = () => { for (const t of tex.values()) t.key = undefined; };
  G.card = (t, M, a = 1, show = 1, uv = [0, 0, 1, 1], edge = 0) => { if (a <= .003 || show <= 0) return; const u = use(card, M); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform4fv(u.uv, uv); gl.uniform3fv(u.tint, G.col); gl.uniform1f(u.a, a); gl.uniform1f(u.show, Math.min(1, show)); gl.uniform1f(u.edge, edge); quad(); };
  // r: radius 0 to .95 of the piece, w: half thickness, from: start as a part of a turn clockwise from the top, span: how much of a turn
  G.arc = (M, r, w, from, span, col, a = 1, n = 0, duty = .5, sweep = 0) => { if (a <= .003 || span <= 0) return; const u = use(arc, M); gl.uniform4f(u.P, r, w, from, span); gl.uniform3fv(u.col, col); gl.uniform1f(u.a, a); gl.uniform1f(u.n, n); gl.uniform1f(u.duty, duty); gl.uniform1f(u.sweep, sweep); quad(); };
  G.wave = (M, kind, at, col, a = 1, show = 1) => { if (a <= .003) return; const u = use(wave, M); gl.uniform1f(u.kind, kind); gl.uniform1f(u.at, at); gl.uniform3fv(u.col, col); gl.uniform1f(u.a, a); gl.uniform1f(u.show, show); quad(); };
  G.mesh = (v, n) => { const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); if (n == 4) { gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 16, 0); } else { gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, 20, 12); } gl.bindVertexArray(null); return { a, n: v.length / n }; };
  G.wires = (M, list) => { gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); const u = use(wire, M); for (const { m, col, fill = [0, 0, 0], a = 1, rad = 0, mid = [0, 0], cut = 99, dash = -1, top } of list) { if (a <= .003) continue; if (top) gl.disable(gl.DEPTH_TEST); gl.uniform3fv(u.col, col); gl.uniform3fv(u.fill, fill); gl.uniform1f(u.a, a); gl.uniform1f(u.rad, rad); gl.uniform2fv(u.mid, mid); gl.uniform1f(u.cut, cut); gl.uniform1f(u.dash, dash); gl.bindVertexArray(m.a); gl.drawArrays(gl.TRIANGLES, 0, m.n); } gl.disable(gl.DEPTH_TEST); };
  G.rim = (m, open, dark, a) => { const u = use(rim); gl.uniform1f(u.open, open); gl.uniform1f(u.dark, dark); gl.uniform1f(u.a, a); gl.uniform3fv(u.col, G.col); gl.bindVertexArray(m.a); gl.drawArrays(gl.TRIANGLES, 0, m.n); };
  G.veil = a => { if (a <= .003) return; gl.useProgram(flat.p); gl.uniform4f(flat.u.c, 0, 0, 0, a); gl.bindVertexArray(va0); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  G.sky = (R, kx, ky, h, time) => { gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.useProgram(sky.p); gl.uniformMatrix4fv(sky.u.R, false, R); gl.uniform2f(sky.u.k, kx, ky); gl.uniform1f(sky.u.px, Math.atan(ky / h * 2) / D); gl.uniform1f(sky.u.time, time % 100); gl.bindVertexArray(va0); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  return G;
}
