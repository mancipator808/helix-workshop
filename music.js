// The disc player's music. A disc plays the songs you added to it from this device's storage (songs.js). With none, it plays a short loop made live from code.
import { audio } from './sound.js?v=47'; import { blobOf } from './songs.js?v=47';
const hz = m => 440 * 2 ** ((m - 69) / 12);
// chords are MIDI notes, one bar each; patterns are 16 steps
const SETS = {
  night: { bpm: 96, ch: [[45, 60, 64, 67], [41, 57, 60, 64], [48, 55, 60, 64], [43, 59, 62, 67]], kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', bass: 'x.x.x.x.x.x.x.x.', arp: 'x..x..x.x..x..x.', cut: 1500 },
  focus: { bpm: 70, ch: [[50, 57, 62, 66], [47, 57, 62, 66], [43, 59, 62, 66], [45, 57, 61, 64]], kick: '', snare: '', hat: '', bass: 'x...............', arp: 'x.....x.....x...', cut: 900 },
  garage: { bpm: 126, ch: [[40, 55, 59, 64], [40, 55, 59, 64], [45, 57, 60, 64], [43, 55, 59, 62]], kick: 'x...x...x...x...', snare: '....x.......x..x', hat: 'x.xxx.xxx.xxx.xx', bass: 'x..x..x.x..x..xx', arp: '....x..x....x.x.', cut: 2200 },
  late: { bpm: 84, ch: [[41, 57, 60, 64], [40, 55, 59, 62], [38, 57, 60, 65], [43, 59, 62, 65]], kick: 'x......x..x.....', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx', bass: 'x.....x...x.....', arp: '..x..x....x..x..', cut: 1200 },
  lab: { bpm: 108, ch: [[38, 57, 62, 65], [46, 58, 62, 65], [41, 57, 60, 65], [36, 55, 60, 64]], kick: 'x.....x.x.......', snare: '........x.......', hat: '..x..x..x..x..x.', bass: 'x.......x...x...', arp: 'x.x.xx.x.x.xx.x.', cut: 1800 },
};
let M = null, freq = null;
const env = (p, t, v, a, d) => { p.setValueAtTime(.0001, t); p.exponentialRampToValueAtTime(v, t + a); p.exponentialRampToValueAtTime(.0001, t + a + d); };
function tone(m, t, type, f, v, a, d, cut, f1 = f) { const { ac } = m, o = ac.createOscillator(), l = ac.createBiquadFilter(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f1 != f) o.frequency.exponentialRampToValueAtTime(f1, t + .11); l.type = 'lowpass'; l.frequency.value = cut; env(g.gain, t, v, a, d); o.connect(l); l.connect(g); g.connect(m.out); o.start(t); o.stop(t + a + d + .05); }
function hiss(m, t, f, v, d) { const { ac } = m, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = m.nb; b.type = 'highpass'; b.frequency.value = f; env(g.gain, t, v, .002, d); s.connect(b); b.connect(g); g.connect(m.out); s.start(t, Math.random() * 2); s.stop(t + d + .05); }
function step16(m, S, n, t) {
  const i = n % 16, bar = (n >> 4) % S.ch.length, [root, ...top] = S.ch[bar], on = k => S[k][i] == 'x', beat = 60 / S.bpm;
  if (i == 0) for (const c of top) for (const e of [.997, 1.003]) tone(m, t, 'sawtooth', hz(c) * e, .022, .25, beat * 4, S.cut * .55);
  if (on('kick')) tone(m, t, 'sine', 130, .5, .003, .24, 900, 44); if (on('snare')) { hiss(m, t, 1500, .16, .14); tone(m, t, 'triangle', 210, .14, .002, .09, 1800, 150); } if (on('hat')) hiss(m, t, 7500, .045, .04);
  if (on('bass')) tone(m, t, 'sawtooth', hz(root - (root > 44 ? 12 : 0)), .15, .008, beat * .6, 420);
  if (on('arp')) tone(m, t, 'triangle', hz(top[(n * 5 + (n >> 4)) % 3] + 12 * (n % 7 == 0 ? 2 : 1)), .07, .005, beat * .8, S.cut * 2);
}
function stop() { if (!M) return; const m = M; M = null; try { m.out.gain.cancelScheduledValues(0); m.out.gain.setTargetAtTime(0, m.ac.currentTime, .08); setTimeout(() => { m.out.disconnect(); m.an.disconnect(); }, 700); } catch {} }
const bars = (disc, an) => { freq = freq || new Uint8Array(an.frequencyBinCount); an.getByteFrequencyData(freq); disc.levels = disc.levels || []; for (let i = 0; i < 24; i++) disc.levels[i] = freq[Math.min(127, Math.floor(1.22 ** i) + i >> 0)] / 255 * (1 + i * .07); };
const scope = ac => { const an = ac.createAnalyser(); an.fftSize = 256; an.smoothingTimeConstant = .75; return an; };
// ---------- your own songs ----------
// One audio element streams the file, so a long song never has to be unpacked into memory. Music never goes through the limiter the workshop's sounds share, so nothing else that plays can dip it.
let F = null, seen = 0; const loud = disc => disc.vol ** 1.5; // the volume ring, bent so each step sounds even
// the workshop's own sounds sit lower while music is on, so the music stays in front and the two together don't clip
const under = on => { const b = audio()?.bus; if (b && b.low != on) { b.low = on; b.z.gain.setTargetAtTime(on ? .45 : .82, b.c.currentTime, .3); } };
function deck(ac) { if (F?.ac == ac) return F; const el = new Audio(), out = ac.createGain(), an = scope(ac); out.gain.value = 0; ac.createMediaElementSource(el).connect(an); an.connect(out); out.connect(ac.destination); F = { ac, el, out, an, key: null, url: null, ready: false, want: false }; setInterval(() => { if (F.want && performance.now() - seen > 900) { F.want = false; el.pause(); } }, 500); /* headset off or page hidden: no frames, so no music */ return F; }
function rest() { if (!F?.want) return; const f = F; f.want = false; f.out.gain.setTargetAtTime(0, f.ac.currentTime, .05); setTimeout(() => f.want || f.el.pause(), 250); }
function eject() { if (!F?.key) return; rest(); F.key = null; F.ready = false; }
function song(disc, s, A) {
  const f = deck(A.ac), key = s.id + '|' + (disc.turn || 0), fail = () => { if (f.key != key) return; f.want = false; f.ready = false; f.el.pause(); f.key = null; disc.spoil(s); }; seen = performance.now();
  if (f.key != key) { f.key = key; f.ready = f.want = false; f.el.pause(); blobOf(s.id).then(b => { if (f.key != key) return; if (!b) return fail(); if (f.url) URL.revokeObjectURL(f.url); f.el.onerror = fail; f.el.onended = () => { if (f.key == key) disc.skip(); }; f.el.src = f.url = URL.createObjectURL(b); f.ready = true; }, fail); }
  if (!f.ready) { disc.levels = null; return; }
  if (!f.want) { f.want = true; f.el.play().catch(e => { if (f.key == key && e.name == 'NotSupportedError') fail(); else if (e.name == 'NotAllowedError') disc.playing = false; }); }
  f.out.gain.setTargetAtTime(loud(disc), A.ac.currentTime, .05); disc.time = f.el.currentTime; bars(disc, f.an);
}
// called every frame: keeps the next moments of music scheduled, holds it at the volume you set, and reports how loud each band is for the bars
export function tune(disc) {
  const A = disc.playing && !disc.swap ? audio() : null, id = disc.album[0]; disc.muted = !audio(); under(!!A);
  if (!A) { stop(); rest(); disc.levels = null; return; }
  if (disc.song) { stop(); song(disc, disc.song, A); return; } eject();
  if (!M || M.id != id || M.ac != A.ac) { stop(); const out = A.ac.createGain(), an = scope(A.ac); out.gain.value = 0; out.connect(an); an.connect(A.ac.destination); M = { id, ac: A.ac, nb: A.bus.nb, out, an, n: 0, at: A.ac.currentTime + .08 }; }
  const S = SETS[id], now = M.ac.currentTime, len = 15 / S.bpm; M.out.gain.setTargetAtTime(loud(disc), now, .05);
  if (M.at < now) M.at = now + .03; // after a pause in frames, carry on from here instead of rushing to catch up
  while (M.at < now + .18) { step16(M, S, M.n, M.at + (M.n % 2 ? len * .12 : 0)); M.n++; M.at += len; }
  bars(disc, M.an);
}
