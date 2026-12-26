// The living suit's body: a black liquid made of simple rods and balls that melt into each other. living.js decides where they go, and livingdraw.js puts them there.
// Every rod gets the same small mesh. The graphics chip pushes each corner outward until it reaches the surface of the whole blob, so the pieces join with no seams
// and nothing has to be rebuilt between frames. It's used for the goo in the tank, the goo on your hand and the little shapes beside it.
import { sub, dot, len } from './math.js?v=74';
export const MOST = 58; // rods in one blob. Three lists of these have to fit in the headset's 256 slots
export class Goo {
  constructor() { this.A = new Float32Array(MOST * 4); this.B = new Float32Array(MOST * 4); this.F = new Float32Array(MOST * 4); this.clear(); }
  clear() { this.fine = []; this.rough = []; return this; }
  get n() { return this.fine.length + this.rough.length; }
  // a rod from a to b, ra thick at one end and rb at the other. o.flat: [direction, how many times thinner it is that way]. o.fine: give it the detailed mesh
  rod(a, b, ra, rb, o = {}) { if (this.n >= MOST || Math.max(ra, rb) < 2e-4) return this; (o.fine ? this.fine : this.rough).push([a, b, Math.max(1e-4, ra), Math.max(1e-4, rb), o.flat]); return this; }
  ball(p, r, o) { return this.rod(p, p, r, r, o); }
  pack() { [...this.fine, ...this.rough].forEach(([a, b, ra, rb, f], i) => { this.A.set([...a, ra], i * 4); this.B.set([...b, rb], i * 4); this.F.set(f ? [...f[0], f[1]] : [0, 0, 1, 1], i * 4); }); return this; }
  // how far a point is from the surface, on the processor. Only the checks use this
  far(p, K) { let s = 0; for (const [a, b, ra, rb] of [...this.fine, ...this.rough]) { const ba = sub(b, a), q = sub(p, a), l = dot(ba, ba), h = l > 1e-9 ? Math.max(0, Math.min(1, dot(q, ba) / l)) : 0; s += Math.exp(-K * (len(sub(q, ba.map(x => x * h))) - (ra + (rb - ra) * h))); } return -Math.log(s) / K; }
}
const VERT = `in vec3 p,n;uniform mat4 V;uniform vec4 A[${MOST}],B[${MOST}],F[${MOST}],box,cov;uniform vec3 lim;uniform int num,base,it;uniform float K,amp,sc,t;out vec3 w,k;
float one(int i,vec3 p){vec3 a=A[i].xyz,ba=B[i].xyz-a,q=p-a;float l=dot(ba,ba),h=l>1e-10?clamp(dot(q,ba)/l,0.,1.):0.,r=mix(A[i].w,B[i].w,h),f=F[i].w;q-=ba*h;if(f<1.01)return length(q)-r;vec3 m=F[i].xyz,s=q+m*dot(q,m)*(f-1.),g=s+m*dot(s,m)*(f-1.);float z=length(s);return (z-r)*z/max(length(g),1e-7);}
float field(vec3 p){float s=0.;for(int i=0;i<num;i++)s+=exp(clamp(-K*one(i,p),-60.,60.));float d=-log(max(s,1e-30))/K;
  if(amp>0.){vec3 q=p/sc;d-=amp*sc*(sin(q.x*46.+t*1.3+sin(q.y*31.-t))*sin(q.y*39.-t*1.1)+.6*sin(q.z*52.+t*.9+q.x*20.)*sin(q.y*24.+t*.7));}
  if(box.w>0.){float c=max(length(p.xz-box.xz)-box.w,abs(p.y-box.y)-lim.x);d=max(d,c)+.25/K*exp(-abs(d-c)*K*.7);}return d;}
void main(){int i=gl_InstanceID+base;vec3 a=A[i].xyz,b=B[i].xyz,d=b-a;float l=length(d);d=l>1e-5?d/l:vec3(0,1,0);vec3 x=normalize(cross(d,abs(d.y)<.9?vec3(0,1,0):vec3(1,0,0))),y=cross(d,x),u=(x*cos(p.z)+y*sin(p.z))*cos(p.y)+d*sin(p.y),o=mix(a,b,p.x);
  float r=mix(A[i].w,B[i].w,p.x),f=F[i].w,s=r/length(u+F[i].xyz*dot(u,F[i].xyz)*(f-1.));for(int j=0;j<it;j++)s=clamp(s-.96*field(o+u*s),0.,2.6*r+.008*sc);w=o+u*s;
  vec2 e=vec2(1,-1)*.0016*sc;k=e.xyy*field(w+e.xyy)+e.yyx*field(w+e.yyx)+e.yxy*field(w+e.yxy)+e.xxx*field(w+e.xxx);float m=length(k);k=m>0.?k/m:u;
  if(cov.w<8.){float c=cov.w-distance(w,cov.xyz);w+=k*(.0045*exp(-pow((c-.01)/.012,2.))-.0016*(1.-smoothstep(0.,.03,c)));}gl_Position=V*vec4(w,1);}`;
const FRAG = `in vec3 w,k;uniform vec3 eye,arm,wr,side;uniform vec4 cov;uniform vec2 yw;uniform float t,sc,vein,hard,dim;out vec4 o;
float strip(vec3 r,vec3 c,vec3 u,vec2 h,float s){float d=dot(r,c);if(d<=0.)return 0.;vec3 q=r*(dot(c,c)/d)-c;vec2 e=abs(vec2(dot(q,u),dot(q,normalize(cross(c,u)))))-h;return smoothstep(s,-s,e.x)*smoothstep(s,-s,e.y);}
float rid(vec3 q){return 1.-abs(sin(q.x+sin(q.z*1.7+q.y*.6))+sin(q.y*1.3+sin(q.x*1.1-q.z*.8)))*.5;}
void main(){vec3 q=(w-wr)/sc,v=normalize(eye-w),n=normalize(k);if(dot(n,v)<0.)n=-n;float edge=0.;
  // the front as it creeps along: ragged, with thin fingers running ahead up the arm
  if(cov.w<8.){vec3 z=vec3(dot(q,side)*150.,dot(q,cross(arm,side))*150.,dot(q,arm)*28.);float c=cov.w-distance(w,cov.xyz)+.034*(rid(z)-.62)+.01*sin(dot(q,arm)*140.+z.x*.5);if(c<0.)discard;edge=exp(-c*150.);}
  float g=0.;vec3 b=vec3(sin(q.y*170.+t*1.7+sin(q.x*90.)),sin(q.z*150.-t*1.3+sin(q.y*110.)),sin(q.x*160.+t*1.1+sin(q.z*95.)));n=normalize(n+b*.035*(1.-.7*hard));
  if(hard>.01){float a=dot(q,-arm),lat=dot(q,side),u=(a-.004+abs(lat)*.55)/.031,f=fract(u),on=hard*smoothstep(.0,.012,a)*(1.-smoothstep(.2,.215,a));n=normalize(n-arm*(f-.45)*.75*on);float fw=fwidth(u)*.8+.02;g=smoothstep(.05+fw,.02,f)*on;}
  float d=max(dot(n,v),0.),f=pow(1.-d,3.2);vec3 r=reflect(-v,n);r.xz=vec2(r.x*yw.x-r.z*yw.y,r.x*yw.y+r.z*yw.x);
  vec3 e=vec3(.03,.045,.06)+vec3(.06,.13,.18)*max(-r.y,0.)+vec3(9.)*strip(r,vec3(0,5,2),vec3(1,0,0),vec2(3.5,.45),.35)+vec3(5.5,6.6,7.)*strip(r,vec3(0,5,-3),vec3(1,0,0),vec2(2.5,.3),.35)+vec3(2.2,4.8,7.)*strip(r,vec3(-6,1,1),vec3(0,1,0),vec2(3.,.4),.3)+vec3(3.7,4.5,5.)*strip(r,vec3(6,1,-1),vec3(0,1,0),vec2(3.,.4),.3)+vec3(2.5)*strip(r,vec3(4,0,5),vec3(0,1,0),vec2(2.5,.25),.35)+vec3(.3,1.4,2.4)*strip(r,vec3(-3,-3,5),vec3(1,0,0),vec2(1.5,.25),.4);
  vec3 film=.5+.5*cos(6.283*(vec3(0,.33,.67)+d*1.15+n.y*.35));e*=mix(vec3(1),film*1.7,.34);
  vec3 c=vec3(.003,.004,.006)+e*(.055+.75*f)+vec3(.05,.2,.32)*f*.55;
  float vn=pow(max(0.,rid(q*62.+vec3(0,-t*.5,0))),48.)*vein*(.55+.45*sin(t*2.2-q.y*24.));c+=vec3(.16,.62,.85)*vn*(.2+.45*d);
  c*=1.-.85*g;c+=vec3(.2,.72,1.)*g*g*(.22+.3*pow(.5+.5*sin(dot(q,-arm)*34.-t*3.2),6.));c+=vec3(.35,.85,1.)*edge*.55;
  c=clamp(c*(2.51*c+.03)/(c*(2.43*c+.59)+.14),0.,1.);o=vec4(pow(c,vec3(.4545))*dim,1);}`;
// the mesh each rod gets: p is how far along, how far round either end, and the angle round it
function skin(caps, along, round) { const rows = [], v = [], x = [], H = Math.PI / 2; for (let i = 0; i < caps; i++) rows.push([0, (i / caps - 1) * H]); for (let i = 0; i <= along; i++) rows.push([i / along, 0]); for (let i = 1; i <= caps; i++) rows.push([1, i / caps * H]);
  for (const [h, a] of rows) for (let j = 0; j <= round; j++) v.push(h, a, j / round * 2 * Math.PI, 0, 0, 0); const R = round + 1; for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < round; j++) { const a = i * R + j; x.push(a, a + 1, a + R + 1, a, a + R + 1, a + R); } return { v: new Float32Array(v), x: new Uint16Array(x) }; }
function parts(D) { if (D.gooP && D.gooFor == D.solid) return D.gooP; D.gooFor = D.solid; const gl = D.gl, up = s => { const a = gl.createVertexArray(); gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, s.v, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, s.x, gl.STATIC_DRAW); gl.bindVertexArray(null); return { a, n: s.x.length }; };
  return D.gooP = { p: D.prog(VERT, FRAG), fine: up(skin(14, 16, 48)), rough: up(skin(4, 4, 18)) }; }
// o.K: how freely it melts together (small is runny). o.box: [middle, radius, half height] of the glass it can't leave. o.cov: [where it touched you, how far it has crept]
// o.sc: size next to the real thing, so the ripples shrink with it. o.arm, o.wr, o.side: the forearm, for the plates it grows there when it hardens
export function drawGoo(D, G, o) { if (!G.n) return; const gl = D.gl, P = parts(D), u = D.use(P.p); G.pack(); gl.uniform4fv(u['A[0]'], G.A); gl.uniform4fv(u['B[0]'], G.B); gl.uniform4fv(u['F[0]'], G.F); gl.uniform1i(u.num, G.n); gl.uniform1i(u.it, D.q < 1 ? 4 : 7); /* fewer steps if the headset falls behind */
  const f = (n, v) => gl.uniform1f(u[n], v), sc = o.sc || 1; f('K', o.K / sc); f('amp', o.amp ?? .0016); f('sc', sc); f('vein', o.vein || 0); f('hard', o.hard || 0); f('dim', o.dim ?? 1); gl.uniform4fv(u.box, o.box ? [...o.box[0], o.box[1]] : [0, 0, 0, 0]); gl.uniform3fv(u.lim, [o.box ? o.box[2] : 0, 0, 0]);
  gl.uniform4fv(u.cov, o.cov ? [...o.cov[0], o.cov[1]] : [0, 0, 0, 9]); gl.uniform3fv(u.wr, o.wr || [0, 0, 0]); gl.uniform3fv(u.arm, o.arm || [0, 1, 0]); gl.uniform3fv(u.side, o.side || [1, 0, 0]); gl.uniform2fv(u.yw, o.yw);
  for (const [m, n, b] of [[P.fine, G.fine.length, 0], [P.rough, G.rough.length, G.fine.length]]) if (n) { gl.uniform1i(u.base, b); gl.bindVertexArray(m.a); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, n); } }
