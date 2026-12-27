// Layered sounds through one room reverb. Everything is made in code, so there are no audio files.
let ac = null, sound = false, B0 = null, where = () => 0; const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
// everything you hear meets here: the workshop's sounds and the music, each at its own level. It passes straight through until the two together would clip, then only rounds off the peaks, so neither one turns the other down
function mixer(){const h=ac.createGain(),s=ac.createWaveShaper(),c=new Float32Array(4097);for(let i=0;i<4097;i++){const x=(i-2048)/1024,a=Math.abs(x);c[i]=Math.sign(x)*(a<.8?a:.8+.2*Math.tanh((a-.8)/.2))}h.gain.value=.5;s.curve=c;h.connect(s);s.connect(ac.destination);return h}
const eq=(type,f,g=0,q=.7)=>{const b=ac.createBiquadFilter();b.type=type;b.frequency.value=f;b.gain.value=g;b.Q.value=q;return b}, gain=v=>{const g=ac.createGain();g.gain.value=v;return g}, chain=(...L)=>{L.reduce((a,b)=>(a.connect(b),b));return L[L.length-1]};
const shaper=f=>{const s=ac.createWaveShaper(),c=new Float32Array(4097);for(let i=0;i<4097;i++)c[i]=f((i-2048)/2048);s.curve=c;return s};
// The room: a few early reflections off the walls, then a tail whose highs die first, like a real room's. Left and right differ, which is what makes it wide
function roomTone(){const n=ac.sampleRate,L=n*2.1|0,ir=ac.createBuffer(2,L,n),taps=[[.011,.5],[.019,-.42],[.027,.34],[.037,-.28],[.052,.22]];
  for(let c=0;c<2;c++){const d=ir.getChannelData(c);let lp=0,lp2=0;for(let i=0;i<L;i++){const t=i/n,k=.62*Math.exp(-t*2.6)+.05;lp+=k*((Math.random()*2-1)-lp);lp2+=k*(lp-lp2);d[i]=lp2/Math.sqrt(k)*Math.min(1,t/.03)*Math.exp(-t*3.6)*Math.min(1,(L-i)/(n*.1))*.5}for(const [t,g] of taps){const at=(t*(c?1.13:1)*n)|0;for(let j=0;j<24;j++)d[at+j]+=g*(1-j/24)*(j%2?.5:1)}}return ir}
// noise for breaths and hits. Pink rather than white, so a whoosh is air and not hiss. Partly shared between the ears, so it's wide but still comes from where it happened
function noise(ch,pink){const n=ac.sampleRate,b=ac.createBuffer(ch,n*3,n),both=ch>1&&Float32Array.from({length:n*3},()=>Math.random()*2-1);for(let c=0;c<ch;c++){const x=b.getChannelData(c);let p=0,q=0,r=0;for(let i=0;i<x.length;i++){const own=Math.random()*2-1,w=both?both[i]*.8+own*.6:own;if(!pink){x[i]=w;continue}p=.99765*p+w*.099046;q=.963*q+w*.2965164;r=.57*r+w*1.0526913;x[i]=(p+q+r+w*.1848)*.34}}return b}
// the workshop's own sounds: tone, a light squeeze, the room, then a limiter. The room joins after the squeeze, so a hit never makes the tail of the last one pump
function bus(){if(B0&&B0.c==ac)return B0;
  const m=gain(1),sum=gain(1),mix=mixer(),glue=ac.createDynamicsCompressor(),lim=ac.createDynamicsCompressor(),v=ac.createConvolver(),pre=ac.createDelay(.1);
  // rumble out, less boxiness, a little air
  glue.threshold.value=-18;glue.knee.value=12;glue.ratio.value=2.5;glue.attack.value=.012;glue.release.value=.2;
  chain(m,eq('highpass',32),eq('lowshelf',75,-4),eq('peaking',310,-2.5,.9),eq('highshelf',8500,2),glue,gain(.8),sum);
  // headset speakers can't play the lowest notes, so their overtones are added where they can: you hear the weight without needing the speaker for it. Turned upside down, because the filters flip them and they'd otherwise cancel the real notes
  chain(m,eq('lowpass',120),shaper(x=>(Math.tanh(x*3+.45)-Math.tanh(.45))*.5),eq('highpass',110),eq('lowpass',520),gain(-.5),sum);
  v.buffer=roomTone();pre.delayTime.value=.012;chain(pre,eq('highpass',190),v,gain(1),sum);
  // however much happens at once, the workshop's own sounds stop short of full, so the music always has room above them. The limiter does that cleanly, and the lid after it only catches what gets past
  lim.threshold.value=-7;lim.knee.value=2;lim.ratio.value=20;lim.attack.value=.002;lim.release.value=.12;
  chain(sum,lim,gain(.7),gain(.5),shaper(x=>{const a=Math.abs(x*2);return Math.sign(x)*(a<.5?a:.5+.2*Math.tanh((a-.5)/.2))}),mix);
  return B0={c:ac,m,w:pre,nb:noise(1),air:noise(2,true),mix}}
// a headset can only play so many layers at once before all sound breaks up, music included. Past this many, new layers are left out
const MOST=70;let busy=[];const room=(n,t,d)=>{const now=ac.currentTime;busy=busy.filter(e=>e>now);if(busy.length+n>MOST)return false;for(let i=0;i<n;i++)busy.push(t+d+.1);return true};
const env=(p,t,v,a,d)=>{p.setValueAtTime(0,t);p.linearRampToValueAtTime(Math.max(.0002,v),t+a);p.exponentialRampToValueAtTime(.0001,t+a+d);p.linearRampToValueAtTime(0,t+a+d+.01)};
// a filter's sweep moves every few milliseconds instead of every sample. You can't hear the difference, and it takes the headset far less work
const coarse=b=>{try{b.frequency.automationRate='k-rate'}catch{}};
let trim=1,vary=1; // set by play(): how loud this sound sits among the rest, and a slight change of pitch so the same sound twice is never identical
function out(node,o,t){const b=bus(),p=ac.createStereoPanner?ac.createStereoPanner():ac.createGain(),s=ac.createGain();if(p.pan){p.pan.setValueAtTime(o.pan||0,t);if(o.pan1!=null)p.pan.linearRampToValueAtTime(cl(o.pan1,-1,1),t+(o.len||1))}s.gain.value=o.wet??.35;node.connect(p);p.connect(b.m);p.connect(s);s.connect(b.w)}
// a pitched layer: start and end pitch, length, level. Only sounds with overtones go through a filter, and it's a steep one, so they come out warm and not buzzy. o.wide spreads the detuned voices across both ears
function vox(f0,f1,d,v,o={}){if(!sound||!ac)return;const t=ac.currentTime+(o.at||0),a=o.att??.004;if(!room(o.spread?3:1,t,a+d))return;const q=ac.createGain(),saw=o.type&&o.type!='sine',end=t+a+d;let into=q;
  if(saw){const top=o.lp||9000,F=top<3000?[.54,1.1]:[.7];const L=F.map(Q=>{const b=ac.createBiquadFilter();b.type='lowpass';b.Q.value=Q;coarse(b);b.frequency.setValueAtTime(top,t);if(o.lp1)b.frequency.exponentialRampToValueAtTime(o.lp1,end);return b});chain(...L,q);into=L[0]}
  env(q.gain,t,v*trim,a,d);const k=o.tune?1:vary;
  for(const c of o.spread?[-o.spread,0,o.spread]:[0]){const s=ac.createOscillator();s.type=o.type||'sine';s.detune.value=c;s.frequency.setValueAtTime(f0*k,t);if(f1!=f0)s.frequency.exponentialRampToValueAtTime(Math.max(12,f1*k),t+(o.bend||d));if(o.wide&&c&&ac.createStereoPanner){const p=ac.createStereoPanner();p.pan.value=Math.sign(c)*o.wide;s.connect(p);p.connect(into)}else s.connect(into);s.start(t);s.stop(end+.02)}out(q,{...o,len:d},t)}
// a breath of filtered noise: sweep from one frequency to another. Short hits come from one point, longer ones fill the room
function wind(f0,f1,d,v,o={}){if(!sound||!ac)return;const t=ac.currentTime+(o.at||0),a=o.att??d*.35;if(!room(1,t,a+d))return;const s=ac.createBufferSource(),b=ac.createBiquadFilter(),q=ac.createGain(),hit=d<.12;s.buffer=hit?bus().nb:bus().air;s.loop=true;b.type=o.band||'bandpass';b.Q.value=o.q||(hit?1.1:.9);coarse(b);b.frequency.setValueAtTime(f0*vary,t);b.frequency.exponentialRampToValueAtTime(f1*vary,t+a+d);env(q.gain,t,v*trim*(o.band?1.3:hit?2.2:2.8),a,d);s.connect(b);b.connect(q);out(q,{...o,len:d},t);s.start(t,Math.random()*2);s.stop(t+a+d+.02)}
const boom=(v=1,at=0)=>{vox(150,46,1.1,.62*v,{at,bend:.2,wet:.18});vox(260,88,.4,.3*v,{at,type:'triangle',bend:.14,wet:.25});wind(1400,160,.3,.34*v,{at,att:.003,band:'lowpass',wet:.5})},
 brass=(f,v=1,at=0,d=1.8)=>{for(const [m,g] of [[1,.2],[1.5,.11],[2,.1],[3,.04]])vox(f*m,f*m*.985,d,g*v,{at,type:'sawtooth',spread:9,wide:.5,tune:1,att:.05,lp:1900,lp1:220,wet:.6})},
 // metal on metal: a tick, a body, and a ring whose high notes die first
 clank=(v=1,at=0,p=0)=>{wind(4200,1900,.03,.4*v,{at,att:.001,pan:p,wet:.25});vox(210,104,.12,.34*v,{at,type:'triangle',pan:p,bend:.05,wet:.2});for(const [f,g,d] of [[523,.07,.42],[1187,.045,.26],[2093,.022,.14]])vox(f,f*.997,d,g*v,{at,pan:p,wet:.55,att:.002})},
 pad=(L,v=1,at=0,d=2.6)=>L.forEach((f,i)=>{vox(f,f,d,.075*v,{at:at+i*.07,type:'sawtooth',spread:8,wide:.7,tune:1,att:.22,lp:700,lp1:1500,pan:(i%2?.35:-.35),wet:.8})}),
 // a motor: a smooth whine with a little gear noise under it
 servo=(a,b,d,v=1,at=0)=>{vox(a,b,d,.075*v,{at,type:'sawtooth',lp:900,att:.03,wet:.2});wind(a*7,b*7,d,.07*v,{at,q:5})};

const SFX = {
  touch(p) { vox(880, 900, .05, .05, { pan: p, wet: .6 }); wind(3200, 4200, .04, .05, { pan: p }); },
  grab(p) { clank(.45, 0, p); servo(120, 190, .16, .7); },
  two(p) { vox(98, 147, .5, .14, { type: 'sawtooth', spread: 8, lp: 300, lp1: 900, att: .08, wet: .6 }); clank(.35, 0, p); },
  drop(p) { wind(900, 380, .22, .14, { pan: p }); vox(196, 147, .2, .1, { pan: p, type: 'triangle' }); },
  throw(p) { wind(500, 3000, .5, .42, { pan: p * .4, pan1: p * 1.4, wet: .6 }); vox(180, 70, .4, .18, { pan: p }); },
  click(p) { clank(.7, .28, p); }, lock(p) { clank(.75, 0, p); vox(110, 82, .12, .2, { type: 'triangle', pan: p }); },
  dock(p) { boom(.5); clank(.6, .05, p); pad([147, 220, 294], .6, .1, 1.1); },
  button(p) { clank(.4, 0, p); wind(700, 2600, .2, .14, { pan: p }); },
  toss(p) { wind(700, 5200, .3, .5, { pan: p, pan1: p + .7, wet: .5 }); vox(420, 120, .26, .16, { pan: p, type: 'triangle' }); },
  stash(p) { vox(660, 990, .12, .1, { pan: p, wet: .7 }); clank(.2, .03, p); },
  unstash(p) { vox(330, 660, .22, .13, { pan: p, wet: .6 }); clank(.45, .1, p); },
  clear() { wind(260, 2400, .6, .5, { pan: -.7, pan1: .8, wet: .7 }); vox(196, 73, .6, .2, { type: 'triangle' }); },
  unclear() { wind(2200, 320, .6, .42, { pan: .8, pan1: 0, wet: .7 }); vox(82, 196, .5, .2, { type: 'triangle' }); clank(.5, .42); },
  curtain() { vox(147, 220, .18, .12, { type: 'triangle', wet: .6 }); servo(90, 130, .14, .6); },
  pour(p) { const f = 260 + Math.random() * 420; vox(f, f * 1.7, .05, .05, { pan: p, wet: .3 }); wind(900, 1500, .1, .06, { pan: p }); },
  snap(p) { wind(2400, 700, .05, .4, { pan: p, att: .002 }); vox(520, 150, .1, .2, { pan: p, type: 'triangle' }); },
  glass(p) { for (const [f, g] of [[2380, .05], [3710, .03], [5200, .015]]) vox(f, f * .998, .35, g, { pan: p, wet: .6 }); clank(.12, 0, p); },
  good() { pad([196, 294, 392, 587], 1.1, 0, 1.8); boom(.5); }, bad() { vox(147, 98, .5, .2, { type: 'sawtooth', lp: 700, lp1: 200, wet: .5 }); clank(.4); },
  shot(p) { wind(5200, 700, .16, .75, { pan: p, att: .003, wet: .35 }); vox(640, 95, .14, .3, { pan: p, type: 'triangle' }); wind(1800, 5200, .22, .22, { pan: p, at: .04 }); clank(.35, 0, p); },
  land(p) { wind(1500, 260, .09, .5, { pan: p, att: .002, band: 'lowpass', wet: .5 }); vox(170, 70, .12, .22, { pan: p, type: 'triangle', wet: .5 }); },
  tear(p) { vox(330, 60, .22, .28, { pan: p, type: 'sawtooth', lp: 1800, lp1: 300 }); wind(3200, 500, .09, .5, { pan: p, att: .002 }); }, fizzle(p) { wind(900, 220, .4, .25, { pan: p }); vox(140, 60, .3, .14, { pan: p }); },
  fit(p) { clank(.8, 0, p); clank(.5, .09, p); servo(140, 260, .16, .7, .1); }, worn(p) { servo(80, 200, .3, 1); clank(.8, .22, p); vox(110, 165, .5, .12, { at: .25, type: 'sawtooth', lp: 400, lp1: 1200, wet: .6 }); },
  // the suit's weapons: a bay opening, one cracking open as you bring something close, and a sound for each kind of light
  open1(p) { servo(90, 240, .32, 1.1); clank(.5, 0, p); clank(.35, .24, p); wind(300, 2600, .3, .2, { pan: p, wet: .5 }); }, gape(p) { servo(160, 300, .14, .9); vox(660, 990, .1, .06, { pan: p, wet: .6 }); },
  // pulling a bay open by hand: the latch goes, it clicks past three stops, and the last one spreads it. Then the clamps, and the armor folding shut
  latch(p) { clank(.45, 0, p); vox(1500, 700, .05, .08, { pan: p, type: 'triangle' }); wind(5200, 1800, .3, .16, { pan: p, at: .02, att: .01, wet: .5 }); }, notch1(p) { clank(.35, 0, p); servo(110, 170, .16, .9, 0); }, notch2(p) { clank(.42, 0, p); servo(140, 220, .18, 1); vox(294, 300, .2, .05, { pan: p, wet: .7 }); }, notch3(p) { clank(.5, 0, p); clank(.3, .06, p); servo(170, 290, .22, 1); vox(392, 400, .25, .06, { pan: p, wet: .7 }); },
  spread(p) { boom(.45); clank(.6, .02, p); wind(600, 5200, .45, .3, { pan: p, att: .04, wet: .6 }); vox(196, 588, .45, .09, { pan: p, type: 'triangle', wet: .7 }); }, clamp(p) { clank(1, 0, p); clank(.7, .07, p); boom(.55, .01); vox(880, 1320, .3, .07, { at: .1, pan: p, wet: .8 }); wind(3200, 900, .25, .24, { pan: p, at: .02, att: .004 }); },
  fold(p) { servo(260, 90, .4, 1.1); for (let i = 0; i < 5; i++) clank(.26 + i * .07, .08 + i * .075, p + (i % 2 ? .12 : -.12)); wind(2600, 300, .45, .2, { pan: p, wet: .5 }); },
  // weapon parts: one pulled out, one going home, and what a cell and a coil add
  unplug(p) { clank(.4, 0, p); vox(720, 420, .08, .08, { pan: p, type: 'triangle' }); wind(4200, 1400, .18, .14, { pan: p, att: .01 }); }, partin(p) { clank(.8, 0, p); clank(.4, .06, p); vox(440, 880, .22, .08, { at: .04, pan: p, wet: .7 }); servo(180, 300, .14, .6, .04); },
  heavy1(p) { boom(.7, .02); vox(70, 40, .4, .2, { pan: p, type: 'triangle' }); }, heavy2(p) { boom(1, .02); vox(58, 32, .7, .28, { pan: p, type: 'triangle' }); wind(2400, 160, .5, .22, { pan: p, at: .04, att: .004, wet: .6 }); },
  charge0(p) { vox(110, 440, 1.3, .1, { pan: p, type: 'sawtooth', lp: 400, lp1: 2600, att: .3 }); servo(80, 170, .5, .8); }, charge1(p) { vox(147, 660, .95, .1, { pan: p, type: 'sawtooth', lp: 500, lp1: 3400, att: .2 }); servo(80, 190, .4, .8); }, charge2(p) { vox(196, 990, .7, .1, { pan: p, type: 'sawtooth', lp: 700, lp1: 4600, att: .12 }); servo(90, 220, .3, .8); },
  zminigun(p) { servo(120, 420, .3, 1.2); for (let i = 0; i < 22; i++) { wind(3600, 700, .04, .4, { pan: p, at: i * .055, att: .002 }); vox(230, 80, .05, .2, { pan: p, at: i * .055, type: 'triangle' }); } servo(420, 90, .5, .8, 1.25); }, zdrones(p) { for (let i = 0; i < 3; i++) vox(210 + i * 34, 330 + i * 40, 2.6, .05, { at: i * .08, pan: p, pan1: -p, type: 'sawtooth', spread: 12, lp: 1500, lp1: 1100, att: .3 }); for (let i = 0; i < 6; i++) vox(1500, 500, .12, .07, { at: .6 + i * .28, pan: i % 2 ? .4 : -.4, wet: .6 }); },
  zblade(p) { wind(500, 4200, .22, .4, { pan: p, att: .02 }); vox(70, 140, .25, .3, { pan: p, type: 'sawtooth', lp: 900, lp1: 2600 }); vox(92, 90, 1.6, .16, { at: .15, pan: p, type: 'sawtooth', spread: 11, lp: 620, wet: .4 }); wind(3200, 300, .3, .24, { at: 1.65, pan: p }); }, zbuckler(p) { vox(294, 588, .3, .12, { pan: p, type: 'triangle', wet: .8 }); vox(147, 145, 1.9, .07, { pan: p, type: 'sawtooth', spread: 7, lp: 800 }); for (const t of [.7, 1.4]) { boom(.3, t); vox(1180, 590, .4, .1, { at: t, pan: p, wet: .9 }); } },
  zprism() { wind(700, 5200, .5, .24, { att: .1, wet: .6 }); [294, 370, 440, 554, 659, 740, 880].forEach((f, i) => vox(f, f * 1.01, 1.3, .055, { at: .16 + i * .05, pan: (i - 3) / 4, wet: .9, att: .03 })); boom(.7, .1); },
  zlaser(p) { vox(1320, 1180, 1.2, .07, { pan: p, type: 'sawtooth', spread: 6, lp: 5200, lp1: 2400, wet: .4 }); vox(110, 98, 1.2, .14, { type: 'sawtooth', lp: 700, pan: p }); wind(5200, 3800, 1.2, .1, { pan: p, att: .02 }); },
  zpulse(p) { vox(90, 520, .1, .2, { pan: p, type: 'triangle' }); vox(620, 70, .4, .34, { pan: p, at: .08, wet: .5 }); wind(3800, 300, .3, .5, { pan: p, at: .08, att: .004 }); }, zweb(p) { wind(5200, 700, .16, .6, { pan: p, att: .003 }); vox(640, 95, .14, .24, { pan: p, type: 'triangle' }); },
  zmissiles(p) { wind(500, 4200, .6, .42, { pan: p, att: .02, wet: .4 }); vox(210, 90, .2, .2, { pan: p, type: 'triangle' }); boom(.4, .72); }, zrail(p) { vox(2400, 60, .35, .3, { pan: p, type: 'sawtooth', lp: 7000, lp1: 300 }); boom(.8); clank(.5, .2, p); }, zflares(p) { for (let i = 0; i < 6; i++) { wind(1800, 5200, .2, .2, { pan: p, at: i * .05, att: .004 }); vox(700 + i * 90, 300, .12, .06, { pan: p, at: i * .05 }); } },
  forge() { vox(110, 440, 1.3, .16, { type: 'sawtooth', spread: 8, lp: 500, lp1: 4200, att: .2, wet: .5 }); wind(600, 6400, 1.3, .34, { att: .9, wet: .4 }); for (let i = 0; i < 12; i++) vox(900 + i * 140, 1200 + i * 150, .06, .05, { at: i * i * .009, pan: i % 2 ? .3 : -.3 }); }, born() { boom(1); clank(.8, .04); pad([294, 440, 587, 880], 1, .05, 2); },
  zion(p) { vox(90, 520, .55, .16, { pan: p, type: 'sawtooth', spread: 9, lp: 700, lp1: 4800, att: .3 }); for (let i = 0; i < 8; i++) wind(4200, 6000, .03, .16, { at: i * .066, pan: p, att: .002 }); boom(.8, .85); vox(1500, 180, .5, .14, { at: .85, pan: p, type: 'sawtooth', lp: 5000, lp1: 400, wet: .6 }); }, zfrost(p) { wind(6200, 3600, 1, .34, { pan: p, att: .05, wet: .5 }); for (let i = 0; i < 7; i++) vox(1900 + (i * 531 % 1300), 1900 + (i * 531 % 1300), .4, .035, { at: .25 + i * .09, pan: p, wet: .9 }); },
  zarc(p) { for (let i = 0; i < 9; i++) { const t = i * .05 + (i % 3) * .012; wind(5200, 1800, .035, .36, { pan: p, at: t, att: .001 }); vox(120 + (i % 2) * 60, 60, .05, .2, { pan: p, at: t, type: 'square', lp: 3200 }); } vox(60, 58, .6, .14, { type: 'sawtooth', lp: 900, pan: p }); }, znova() { vox(55, 330, .6, .2, { type: 'sawtooth', spread: 9, lp: 400, lp1: 3600, att: .4 }); wind(400, 5200, .6, .3, { att: .5 }); boom(1, .6); pad([196, 294, 392, 587], 1, .62, 2.2); wind(5200, 500, 1.2, .34, { at: .6, att: .01, wet: .7 }); },
  zbeam() { boom(1); vox(65, 73, 1.4, .3, { type: 'sawtooth', spread: 9, lp: 900, lp1: 2200, wet: .5 }); vox(880, 1175, 1.3, .06, { type: 'sawtooth', spread: 8, lp: 5000, wet: .7 }); wind(700, 4200, 1.3, .3, { att: .05 }); }, zshield() { vox(196, 392, .5, .16, { type: 'triangle', wet: .8 }); pad([294, 440, 587], .8, 0, 1.5); wind(900, 5200, .5, .24, { wet: .7 }); },
  // the mech bay: a heavy shutter, banks of lamps, and eight meters of armor on the move
  gate() { boom(.9); servo(48, 74, 1.5, 1.6, .05); wind(140, 900, 1.6, .3, { att: .4, wet: .8 }); clank(.8, 0, -.5); clank(.8, .05, .5); clank(1, 1.55, -.4); clank(1, 1.6, .4); boom(.6, 1.56); }, lamp(p) { clank(.9, 0, p); boom(.4); vox(100, 100, .9, .05, { type: 'sawtooth', lp: 900, wet: .9, pan: p }); }, eyes() { vox(65, 196, 1.2, .16, { type: 'sawtooth', spread: 9, lp: 300, lp1: 1600, att: .5, wet: .8 }); vox(784, 1175, .5, .06, { at: .55, wet: .9 }); },
  roll() { servo(34, 52, 2.3, 2.2); wind(90, 260, 2.4, .5, { band: 'lowpass', att: .5, wet: .7 }); for (let i = 0; i < 6; i++) clank(.35, .2 + i * .38, i % 2 ? .3 : -.3); }, kneel() { servo(88, 44, 1.5, 2); wind(2600, 500, .8, .3, { att: .02, wet: .7, at: .1 }); boom(1, 1.5); clank(.7, 1.5); }, reach() { servo(52, 96, 1.7, 1.8); wind(300, 1300, 1.5, .24, { wet: .5 }); }, settle() { boom(.8); clank(.8, .03); wind(3200, 700, .7, .26, { att: .01, at: .08, wet: .6 }); },
  grip() { servo(70, 130, .5, 1.6); for (let i = 0; i < 4; i++) clank(.35, .28 + i * .05, (i - 1.5) * .15); }, tock(p) { clank(.28, 0, p); servo(110, 130, .07, .6); }, strain(p) { for (let i = 0; i < 4; i++) vox(74, 62, .07, .16, { at: i * .09, type: 'sawtooth', lp: 700, pan: p }); clank(.4, .4, p); }, pull1(p) { clank(.6, 0, p); wind(3600, 900, .3, .24, { pan: p, att: .01, wet: .5 }); servo(190, 110, .25, 1); },
  menu() { vox(520, 780, .09, .08, { wet: .6 }); servo(160, 240, .12, .6); }, close() { vox(700, 420, .09, .06, { wet: .6 }); },
  clap() { vox(98, 73, .3, .18, { type: 'triangle', wet: .5 }); },
  off() { brass(65, .5, 0, .9); vox(220, 36, 1.1, .4, { wet: .6 }); wind(3000, 120, .9, .34, { wet: .7 }); clank(.6, .75); },
  rise() { wind(140, 1500, 2.2, .26, { pan: -.6, pan1: .6, wet: .8 }); pad([98, 147, 220], .8, .1, 2.4); servo(60, 130, 1.4, .7); },
  // the wall of suits: the lever's teeth, the lever going home, and the panels turning over one after another from its side
  ratchet(p) { clank(.22, 0, p); vox(520, 420, .03, .05, { pan: p, type: 'triangle' }); }, lever(p) { clank(1, 0, p); clank(.5, .08, p); servo(70, 150, .3, 1, .05); boom(.5, .04); },
  panels() { boom(.6); wind(140, 900, 1.7, .3, { pan: -.7, pan1: .7, len: 1.8, wet: .7 }); servo(48, 96, 1.6, 1); for (let i = 0; i < 7; i++) clank(.34 + i * .05, .8 + i * .13, -.75 + i * .25); }, panelsback() { wind(900, 140, 1.3, .28, { pan: .7, pan1: -.7, len: 1.4, wet: .7 }); servo(96, 46, 1.3, 1); for (let i = 0; i < 7; i++) clank(.5 - i * .04, .2 + i * .1, .75 - i * .25); },
  plate(p) { clank(.5, 0, p); servo(150, 260, .12, .5, .02); },
  scanup() { vox(196, 784, 1.6, .09, { type: 'triangle', wet: .8, att: .1 }); wind(900, 5200, 1.6, .1, { wet: .8 }); boom(.6, 1.6); },
  open() { boom(.7); servo(60, 190, .7, 1.2); wind(200, 3200, .7, .34, { wet: .7 }); for (let i = 0; i < 5; i++) clank(.32, .06 + i * .07, (i % 2 ? .6 : -.6)); },
  slam() { boom(1); clank(.9, 0, 0); clank(.6, .07, -.4); clank(.6, .1, .4); wind(2600, 200, .4, .3, { wet: .7 }); },
  flick(p) { wind(600, 6200, .55, .6, { pan: 0, pan1: p + .6, wet: .6, att: .05 }); vox(330, 880, .4, .1, { pan: p, wet: .7 }); },
  catch(p) { clank(1, 0, p); boom(.6, .02); servo(220, 90, .35, 1, .05); vox(587, 587, .5, .06, { at: .1, pan: p, wet: .8 }); },
  turned() { servo(120, 80, .14, .4); },
  pull() { servo(70, 210, .6, 1.1); wind(200, 2600, .8, .3, { wet: .7 }); boom(.45); },
  join() { servo(210, 80, .5, 1); wind(2400, 260, .6, .24, { wet: .7 }); },
  // the secret lab: the floor grinding open, and the platforms coming up the shaft
  floor() { boom(1); vox(46, 34, 2.2, .34, { type: 'sawtooth', spread: 12, lp: 190, lp1: 120, att: .15, wet: .7 }); wind(160, 420, 1.9, .5, { band: 'lowpass', att: .2, wet: .7 }); for (let i = 0; i < 8; i++) clank(.4 + (i % 3) * .1, .25 + i * .06, Math.sin(i * 2.4) * .8); servo(70, 150, 1.2, 1.2, .3); wind(300, 60, 1.6, .3, { at: .9, wet: 1 }); },
  lift() { vox(49, 73, 2.8, .2, { type: 'sawtooth', spread: 8, lp: 240, lp1: 700, att: .5, wet: .7 }); servo(50, 120, 2.6, .9); wind(120, 900, 2.6, .24, { att: 1, wet: .9 }); pad([73, 110, 147], .9, .5, 2.6); for (let i = 0; i < 5; i++) clank(.35, 2 + i * .17, (i - 2) * .35); },
// the living suit: wet, low and close. It never clanks, so you always know what moved
  gootouch(p) { for (let i = 0; i < 3; i++) vox(170 + i * 60, 90 + i * 22, .09, .12, { at: i * .05, pan: p, type: 'triangle', wet: .3 }); wind(700, 260, .16, .16, { pan: p }); },
  gooscare(p) { wind(3800, 6200, .5, .3, { pan: p, att: .01, wet: .5 }); vox(310, 90, .3, .16, { pan: p, type: 'sawtooth', lp: 1500, lp1: 300 }); for (let i = 0; i < 5; i++) vox(900 + i * 210, 1500 + i * 240, .05, .05, { at: i * .02, pan: p }); },
  goosnap(p) { vox(120, 420, .12, .2, { pan: p, type: 'triangle' }); vox(220, 70, .2, .2, { at: .1, pan: p }); wind(500, 1700, .1, .2, { pan: p, at: .1 }); },
  gooclimb(p) { vox(46, 72, 2.4, .26, { type: 'sawtooth', spread: 10, lp: 180, lp1: 620, att: .3, pan: p, wet: .5 }); wind(240, 900, 2.4, .22, { pan: p, att: .5, wet: .4 }); for (let i = 0; i < 14; i++) vox(110 + (i * 53 % 130), 60 + (i * 31 % 50), .1, .11, { at: .1 + i * .16, pan: p, type: 'triangle' }); },
  gooon(p) { boom(.7); vox(55, 55, 1.2, .2, { type: 'sawtooth', spread: 8, lp: 300, pan: p, wet: .6 }); vox(55, 55, .3, .24, { at: .5, pan: p }); },
  gooform(p) { vox(70, 190, .4, .2, { pan: p, type: 'sawtooth', lp: 400, lp1: 1700, att: .05 }); wind(400, 3400, .4, .28, { pan: p, att: .2 }); vox(1250, 1320, .4, .04, { at: .36, pan: p, wet: .8 }); vox(150, 70, .2, .24, { at: .36, pan: p, type: 'triangle' }); },
  goocrack(p) { wind(6200, 1500, .07, .8, { pan: p, att: .001, wet: .7 }); vox(900, 120, .08, .24, { pan: p, type: 'triangle', wet: .5 }); },
// the double clap start, in order: first clap, second clap, the scan, each room coming up
  prime() { boom(.45); vox(58, 55, .9, .2, { type: 'sawtooth', spread: 6, lp: 200, lp1: 380, att: .2, wet: .5 }); },
  hush() { boom(.7); vox(240, 32, .5, .26, { wet: .7 }); wind(2600, 90, .4, .34, { att: .01, wet: .8 }); },
  scan() { boom(.4); wind(420, 6400, 1.5, .3, { att: .12, q: 3, wet: .7 }); vox(392, 784, 1.5, .05, { att: .08, wet: .9 }); vox(98, 147, 1.6, .12, { type: 'sawtooth', spread: 7, lp: 260, lp1: 1100, att: .3, wet: .5 }); },
  resolve(p) { vox(1175, 1180, .22, .05, { pan: p, wet: .8 }); clank(.2, 0, p); },
  // the gadget bench: a fuse counting down, a web going off, a tracer's ping, and line coming in
  gbeep(p) { vox(1320, 1320, .07, .12, { pan: p, wet: .5 }); vox(2640, 2640, .05, .03, { pan: p, wet: .6 }); }, gburst(p) { boom(.7); wind(6200, 500, .35, .6, { pan: p, att: .004, wet: .6 }); for (let i = 0; i < 7; i++) vox(900 - i * 80, 260, .07, .09, { pan: cl(p + (i - 3) * .15, -1, 1), at: .02 + i * .025, type: 'triangle', wet: .5 }); },
  gping(p) { vox(988, 985, .5, .05, { pan: p, wet: .9 }); vox(1976, 1970, .3, .015, { pan: p, wet: .9 }); }, greel(p) { servo(140, 380, .7, 1.1); for (let i = 0; i < 12; i++) wind(3600, 2200, .02, .16, { pan: p * (1 - i / 12), at: i * .05, att: .002 }); },
  ready() { boom(.9); pad([147, 220, 294, 440], 1.1, .05, 2.6); },
};
// How far each sound is moved up or down, in decibels, so a light touch can be heard and a big moment doesn't swamp the room. Measured from recordings; a new sound can go without one
const TRIM = { bad: 3, born: -5, button: -3, catch: -1, charge1: 1, charge2: 2, clap: 4, clear: -12, click: 5, close: 7, curtain: 4, dock: -2, drop: -7, eyes: -2, fit: 3, fizzle: -10, flick: -11, floor: -8, fold: -6, forge: -12, gape: 3, gate: -7, gbeep: 4, gburst: 2, glass: 3, gooclimb: -9, goocrack: 9, good: -4, gooform: -9, gooon: 1, gooscare: -4, goosnap: 3, gootouch: -6, gping: 3, grab: 5, greel: 1, grip: 1, heavy2: -1, hush: -2, join: -10, kneel: -7, lamp: 2, land: 5, latch: -1, lift: -11, lock: 5, menu: 5, notch1: 4, notch2: 4, notch3: 3, off: -11, open: -9, open1: -5, panels: -11, panelsback: -12, partin: 4, plate: 5, pour: 8, prime: -4, pull: -10, pull1: -3, ratchet: 7, reach: -11, ready: -5, resolve: 5, rise: -12, roll: -6, scan: -7, scanup: -7, settle: -6, shot: -3, slam: -8, snap: 5, spread: -7, stash: 5, strain: 5, tear: 7, throw: -11, tock: 7, toss: -11, touch: 5, turned: 4, two: -1, unclear: -12, unstash: 4, worn: 3, zarc: 1, zbeam: -5, zblade: -6, zflares: -6, zfrost: -6, zion: -2, zlaser: -3, zminigun: -1, zmissiles: -9, znova: -8, zprism: -6, zshield: -9, zweb: 6 };
// five plates moving together make one sound, not five on top of each other
const lastAt = {}; export const play = (n, pan = 0) => { const t = ac ? ac.currentTime : 0; if (t - lastAt[n] >= 0 && t - lastAt[n] < .07) return; lastAt[n] = t; trim = 10 ** ((TRIM[n] || 0) / 20) * (.94 + Math.random() * .12); vary = .985 + Math.random() * .03; try { SFX[n] && SFX[n](cl(pan, -1, 1)); } catch {} trim = vary = 1; };
export const isOn = () => sound;
export const audio = () => sound && ac ? { ac, bus: bus() } : null; // for music.js
export const canSpeak = () => 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
export function setSound(v) { sound = v; if (!v) { try { speechSynthesis.cancel(); } catch {} return; } try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} ac = ac || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'balanced' }); ac.resume(); try { bus(); } catch {} /* ready before the first sound, which used to come out at about a quarter of its volume */ }
export function speak(text, done = () => {}) { if (!sound) return; try { const u = new SpeechSynthesisUtterance(text.replace(/HELIX/g, 'Helix')); u.lang = 'en-US'; u.pitch = .75; u.onend = u.onerror = done; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch {} }
export const hush = () => { try { speechSynthesis.cancel(); } catch {} };
