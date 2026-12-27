// The disc player's music. A disc plays the songs you added to it from this device's storage (songs.js). With none, it plays a short loop made live from code.
import { audio } from './sound.js?v=80'; import { blobOf } from './songs.js?v=80';
const hz = m => 440 * 2 ** ((m - 69) / 12);
// chords are MIDI notes, one bar each; patterns are 16 steps
const SETS = {
  night: { lvl: 1.4, bpm: 96, ch: [[45, 60, 64, 67], [41, 57, 60, 64], [48, 55, 60, 64], [43, 59, 62, 67]], kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', bass: 'x.x.x.x.x.x.x.x.', arp: 'x..x..x.x..x..x.', cut: 1500 },
  focus: { lvl: 2.9, bpm: 70, ch: [[50, 57, 62, 66], [47, 57, 62, 66], [43, 59, 62, 66], [45, 57, 61, 64]], kick: '', snare: '', hat: '', bass: 'x...............', arp: 'x.....x.....x...', cut: 900 },
  garage: { lvl: 1.45, bpm: 126, ch: [[40, 55, 59, 64], [40, 55, 59, 64], [45, 57, 60, 64], [43, 55, 59, 62]], kick: 'x...x...x...x...', snare: '....x.......x..x', hat: 'x.xxx.xxx.xxx.xx', bass: 'x..x..x.x..x..xx', arp: '....x..x....x.x.', cut: 2200 },
  late: { lvl: 1.5, bpm: 84, ch: [[41, 57, 60, 64], [40, 55, 59, 62], [38, 57, 60, 65], [43, 59, 62, 65]], kick: 'x......x..x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx', bass: 'x.....x...x.....', arp: '..x..x....x..x..', cut: 1200 },
  lab: { lvl: 1.05, bpm: 108, ch: [[38, 57, 62, 65], [46, 58, 62, 65], [41, 57, 60, 65], [36, 55, 60, 64]], kick: 'x.....x.x.......', snare: '........x.......', hat: '..x..x..x..x..x.', bass: 'x.......x...x...', arp: 'x.x.xx.x.x.xx.x.', cut: 1800 },
};
let M = null, freq = null;
const env = (p, t, v, a, d) => { p.setValueAtTime(0, t); p.linearRampToValueAtTime(v, t + a); p.exponentialRampToValueAtTime(.0001, t + a + d); p.linearRampToValueAtTime(0, t + a + d + .01); };
// where a note goes: its place between your ears, and how much of it echoes
function place(m, g, pan, echo) { const p = m.ac.createStereoPanner ? m.ac.createStereoPanner() : m.ac.createGain(); if (p.pan) p.pan.value = pan; g.connect(p); p.connect(m.in); if (echo) { const e = m.ac.createGain(); e.gain.value = echo; p.connect(e); e.connect(m.echo); } }
function tone(m, t, type, f, v, a, d, cut, f1 = f, pan = 0, echo = 0) { const { ac } = m, o = ac.createOscillator(), l = ac.createBiquadFilter(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1 != f) o.frequency.exponentialRampToValueAtTime(f1, t + .09); l.type = 'lowpass'; l.Q.value = .6; l.frequency.value = cut; env(g.gain, t, v, a, d); o.connect(l); l.connect(g); place(m, g, pan, echo); o.start(t); o.stop(t + a + d + .05); }
function hiss(m, t, f, v, d, pan = 0) { const { ac } = m, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = m.nb; b.type = 'highpass'; b.frequency.value = f; env(g.gain, t, v, .001, d); s.connect(b); b.connect(g); place(m, g, pan, 0); s.start(t, Math.random() * 2); s.stop(t + d + .05); }
// what a loop plays into: a level that matches the other loops, and an echo that crosses from one ear to the other in time with the beat
function rig(ac, S, out) {
  const g = v => { const x = ac.createGain(); x.gain.value = v; return x; }, input = g(S.lvl), echo = g(1), beat = 60 / S.bpm, L = ac.createDelay(2), R = ac.createDelay(2), dark = ac.createBiquadFilter(), thin = ac.createBiquadFilter(), back = g(.38), join = ac.createChannelMerger(2);
  L.delayTime.value = R.delayTime.value = beat * .75; dark.type = 'lowpass'; dark.frequency.value = 3200; thin.type = 'highpass'; thin.frequency.value = 280;
  input.connect(out); echo.connect(thin); thin.connect(dark); dark.connect(L); L.connect(R); R.connect(back); back.connect(L); L.connect(join, 0, 0); R.connect(join, 0, 1); join.connect(input); return { in: input, echo };
}
function step16(m, S, n, t) {
  const i = n % 16, bar = (n >> 4) % S.ch.length, [root, ...top] = S.ch[bar], on = k => S[k][i] == 'x', beat = 60 / S.bpm;
  if (i == 0) for (const c of top) for (const e of [-1, 1]) tone(m, t, 'sawtooth', hz(c) * (1 + e * .003), .026, .18, beat * 4, S.cut * .7, undefined, e * .65, .15);
  if (on('kick')) { tone(m, t, 'sine', 165, .46, .002, .24, 2000, 50); hiss(m, t, 3000, .035, .012); } if (on('snare')) { hiss(m, t, 1500, .16, .14); tone(m, t, 'triangle', 210, .14, .002, .09, 1800, 150); } if (on('hat')) hiss(m, t, 7500, i % 4 == 2 ? .055 : .036, i % 4 == 2 ? .06 : .035, .25);
  if (on('bass')) tone(m, t, 'sawtooth', hz(root - (root > 44 ? 12 : 0)), .15, .008, beat * .6, 620);
  if (on('arp')) tone(m, t, 'triangle', hz(top[(n * 5 + (n >> 4)) % 3] + 12 * (n % 7 == 0 ? 2 : 1)), .07, .005, beat * .8, S.cut * 2.4, undefined, n % 4 < 2 ? -.35 : .35, .4);
}
function stop() { if (!M) return; const m = M; M = null; try { m.out.gain.cancelScheduledValues(0); m.out.gain.setTargetAtTime(0, m.ac.currentTime, .08); setTimeout(() => { m.in.disconnect(); m.out.disconnect(); m.an.disconnect(); }, 700); } catch {} }
const bars = (disc, an) => { freq = freq || new Uint8Array(an.frequencyBinCount); an.getByteFrequencyData(freq); disc.levels = disc.levels || []; for (let i = 0; i < 24; i++) disc.levels[i] = freq[Math.min(127, Math.floor(1.22 ** i) + i >> 0)] / 255 * (1 + i * .07); };
const scope = ac => { const an = ac.createAnalyser(); an.fftSize = 256; an.smoothingTimeConstant = .75; return an; };
// ---------- your own songs ----------
// One audio element streams the file, so a long song never has to be unpacked into memory. Music never goes through the limiter the workshop's sounds share, so nothing else that plays can dip it.
let F = null, seen = 0; const loud = disc => disc.vol ** 1.5; // the volume ring, bent so each step sounds even
function deck({ ac, bus }) { if (F?.ac == ac) return F; const el = new Audio(), out = ac.createGain(), an = scope(ac); out.gain.value = 0; ac.createMediaElementSource(el).connect(an); an.connect(out); out.connect(bus.mix); F = { ac, el, out, an, key: null, url: null, ready: false, want: false }; setInterval(() => { if (F.want && performance.now() - seen > 900) { F.want = false; el.pause(); } }, 500); /* headset off or page hidden: no frames, so no music */ return F; }
function rest() { if (!F?.want) return; const f = F; f.want = false; f.out.gain.setTargetAtTime(0, f.ac.currentTime, .05); setTimeout(() => f.want || f.el.pause(), 250); }
function eject() { if (!F?.key) return; rest(); F.key = null; F.ready = false; }
function song(disc, s, A) {
  const f = deck(A), key = s.id + '|' + (disc.turn || 0), fail = () => { if (f.key != key) return; f.want = false; f.ready = false; f.el.pause(); f.key = null; disc.spoil(s); }; seen = performance.now();
  if (f.key != key) { f.key = key; f.ready = f.want = false; f.el.pause(); blobOf(s.id).then(b => { if (f.key != key) return; if (!b) return fail(); if (f.url) URL.revokeObjectURL(f.url); f.el.onerror = fail; f.el.onended = () => { if (f.key == key) disc.skip(); }; f.el.src = f.url = URL.createObjectURL(b); f.ready = true; }, fail); }
  if (!f.ready) { disc.levels = null; return; }
  if (isFinite(f.el.duration) && f.el.duration) s.secs = f.el.duration; if (disc.jump != null) { f.el.currentTime = disc.jump; disc.jump = null; } // moved along the song bar, or asked to rewind
  if (!f.want) { f.want = true; f.el.play().catch(e => { if (f.key == key && e.name == 'NotSupportedError') fail(); else if (e.name == 'NotAllowedError') disc.playing = false; }); }
  f.out.gain.setTargetAtTime(loud(disc), A.ac.currentTime, .05); disc.time = f.el.currentTime; bars(disc, f.an);
}
// called every frame: keeps the next moments of music scheduled, holds it at the volume you set, and reports how loud each band is for the bars
export function tune(disc) {
  const A = disc.playing && !disc.swap ? audio() : null, id = disc.album[0]; disc.muted = !audio();
  if (!A) { stop(); rest(); disc.levels = null; return; }
  if (disc.song) { stop(); song(disc, disc.song, A); return; } eject();
  if (!M || M.id != id || M.ac != A.ac) { stop(); const out = A.ac.createGain(), an = scope(A.ac); out.gain.value = 0; out.connect(an); an.connect(A.bus.mix); M = { id, ac: A.ac, nb: A.bus.nb, out, an, ...rig(A.ac, SETS[id], out), n: 0, at: A.ac.currentTime + .08 }; }
  const S = SETS[id], now = M.ac.currentTime, len = 15 / S.bpm; M.out.gain.setTargetAtTime(loud(disc), now, .05);
  if (M.at < now) M.at = now + .03; // after a pause in frames, carry on from here instead of rushing to catch up
  while (M.at < now + .18) { step16(M, S, M.n, M.at + (M.n % 2 ? len * .12 : 0)); M.n++; M.at += len; }
  bars(disc, M.an);
}
