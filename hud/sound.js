// Small clean sounds, made in code. Browsers only allow them after you've pressed something.
let ac, out;
export const wakeSound = () => { try { if (!ac) { ac = new AudioContext(); out = ac.createDynamicsCompressor(); const g = ac.createGain(); g.gain.value = .5; out.connect(g).connect(ac.destination); } ac.resume(); } catch {} };
function tone(f, at, len, vol, to = f, type = 'sine') { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.012, len / 4)); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + .02); }
const SET = {
  boot() { tone(110, 0, .9, .3, 220); tone(440, .35, .5, .06, 880); [660, 880, 1320].forEach((f, i) => tone(f, .9 + i * .16, .16, .09)); tone(990, 2.1, .5, .12); tone(1485, 2.1, .6, .07); },
  open() { tone(520, 0, .16, .13, 780); tone(1040, .06, .2, .06); }, close() { tone(780, 0, .16, .12, 460); }, tick() { tone(1500, 0, .05, .07); },
  pick() { tone(780, 0, .1, .13); tone(1170, .08, .22, .12); },
  call() { for (let i = 0; i < 3; i++) { tone(880, i * 1.5, .16, .15); tone(1100, i * 1.5 + .18, .22, .15); } }, yes() { tone(660, 0, .12, .14); tone(990, .1, .28, .14); }, no() { tone(520, 0, .12, .14); tone(350, .1, .28, .14); },
  threat() { for (let i = 0; i < 4; i++) tone(300, i * .22, .14, .22, 240, 'triangle'); }, clear() { tone(700, 0, .3, .13, 1050); }, low() { tone(440, 0, .22, .18, 420, 'triangle'); tone(330, .26, .4, .18, 310, 'triangle'); },
};
export const play = n => { if (ac && ac.state == 'running') SET[n]?.(); };
