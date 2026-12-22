// The listener, in its own worker so the picture never waits for it. It cuts sound into phrases and turns each one into text.
import * as ort from './ort.mjs';
ort.env.wasm.wasmPaths = { wasm: new URL('./ort-wasm-simd-threaded.wasm', import.meta.url).href, mjs: new URL('./ort-wasm-simd-threaded.mjs', import.meta.url).href }; ort.env.wasm.numThreads = 1;
const RATE = 16000, LAYERS = 6, HEADS = 8, WIDTH = 36, END = 2, FRAME = 320; // 20 ms frames
let enc, dec, words, chain = Promise.resolve(), step = 1, pos = 0, spare = new Float32Array(0);
const file = n => new URL('./' + n, import.meta.url).href;
async function load() {
  const o = { executionProviders: ['wasm'] }; const b = new Uint8Array(await (await fetch(file('words.bin'))).arrayBuffer());
  words = []; for (let i = 0; i < b.length;) { let n = b[i++]; if (n > 127) n = (n - 128) + b[i++] * 128; words.push(b.subarray(i, i + n)); i += n; }
  enc = await ort.InferenceSession.create(file('encoder.onnx'), o); dec = await ort.InferenceSession.create(file('decoder.onnx'), o);
  ids = new Map(words.map((w, i) => [key(w), i]).filter(([, i]) => i > 2)); NAME = tokens(' Helix,'); HEY = tokens(' Hey Helix,');
  await write(new Float32Array(RATE)); // one silent run, so the first real phrase isn't slow
}
// ---------- words to model tokens and back ----------
let ids, tree = {}, NAME, HEY;
const key = b => String.fromCharCode(...b), utf = new TextEncoder();
function tokens(text) { // the model's own way of splitting words: keep joining the pair that comes earliest in its list
  let p = [...text.replace(/ /g, '\u2581')].map(c => key(utf.encode(c))); for (;;) { let at = -1, best = 1e9; for (let i = 0; i + 1 < p.length; i++) { const k = ids.get(p[i] + p[i + 1]); if (k < best) { best = k; at = i; } } if (at < 0) return p.map(x => ids.get(x) ?? 0); p.splice(at, 2, p[at] + p[at + 1]); } }
const text = out => new TextDecoder().decode(Uint8Array.from(out.flatMap(k => [...words[k]]))).replace(/\u2581/g, ' ').trim();
function learn(list) { tree = {}; for (const w of list) for (const v of [w, w[0].toUpperCase() + w.slice(1)]) { let n = tree; for (const k of tokens(' ' + v)) n = n[k] = n[k] || {}; } }
// ---------- sound to text ----------
async function hearing(wave) {
  const h = (await enc.run({ input_values: new ort.Tensor('float32', wave, [1, wave.length]) })).last_hidden_state, blank = {};
  for (let i = 0; i < LAYERS; i++) for (const a of ['decoder', 'encoder']) for (const b of ['key', 'value']) blank[`past_key_values.${i}.${a}.${b}`] = new ort.Tensor('float32', new Float32Array(0), [0, HEADS, 1, WIDTH]);
  const next = async (id, was) => { const r = await dec.run({ input_ids: new ort.Tensor('int64', BigInt64Array.of(BigInt(id)), [1, 1]), encoder_hidden_states: h, use_cache_branch: new ort.Tensor('bool', [!!was], [1]), ...(was || blank) }), past = { ...(was || blank) };
    for (const k in past) if (!was || k.includes('decoder')) past[k] = r[k.replace('past_key_values', 'present')]; return { L: r.logits.data, past }; };
  return { next, first: await next(1), max: Math.ceil(wave.length / RATE * 6.5) + 2 };
}
const top = L => { let k = 0; for (let i = 1; i < L.length; i++) if (L[i] > L[k]) k = i; return k; };
// how far the sound is from "these tokens came next": 0 means it is exactly what the model heard, bigger is less likely
async function fits(H, list, s = H.first) { let gap = 0; for (const k of list) { gap += s.L[top(s.L)] - s.L[k]; if (gap > 24) return { gap, s }; s = await H.next(k, s.past); } return { gap, s }; }
// writes down the rest, leaning a little toward words HELIX knows. Once it is a note, it stops leaning
async function rest(H, s, had, lean) {
  const out = []; let live = [tree]; for (let n = had; n < H.max; n++) { const L = s.L; if (lean) for (const t of live) for (const k in t) L[k] += lean; const k = top(L); if (k == END) break; out.push(k); live = [tree, ...live.map(t => t[k]).filter(Boolean)]; if (lean && /\b(note|remind|reminder|write)\b/i.test(text(out))) lean = 0; s = await H.next(k, s.past); }
  return text(out);
}
async function write(wave, open) {
  const H = await hearing(wave); let a = await fits(H, NAME), hey = false; if (a.gap > 1) { const b = await fits(H, HEY); if (b.gap < a.gap) { a = b; hey = true; } }
  if (a.gap < (open ? FAR * .7 : FAR)) return { text: 'Helix, ' + await rest(H, a.s, 4, LEAN), gap: a.gap };
  return { text: open ? await rest(H, H.first, 0, LEAN) : '', gap: a.gap }; // not for him, so it isn't even written down
}
let FAR = 12, LEAN = 1.5; // tuned on spoken test recordings
// phrase cutter: a phrase starts when sound rises clearly above the room's own noise, and ends after a short pause
let left = new Float32Array(0), floor = .004, loud = 0, quiet = 0, on = false, buf = [], before = [];
function frame(f) {
  let e = 0; for (const v of f) e += v * v; e = Math.sqrt(e / f.length); const hot = e > Math.max(.006, floor * 2.8);
  if (!on) { floor += (e - floor) * (e < floor ? .2 : .01); before.push(f); if (before.length > 18) before.shift(); loud = hot ? loud + 1 : 0; if (loud >= 4) { on = true; quiet = 0; buf = before; before = []; postMessage({ on: true }); } return; }
  buf.push(f); quiet = hot ? 0 : quiet + 1; if (quiet >= 30 || buf.length > 450) { const long = buf.length > 450, L = buf; on = false; loud = 0; buf = []; if (long) floor = Math.min(.05, floor * 1.5); cut(L); }
}
function cut(L) {
  if (L.length < 55) { postMessage({ on: false }); return; } // a tap or a click, not a word
  const w = new Float32Array(L.length * FRAME); L.forEach((f, i) => w.set(f, i * FRAME)); let m = .001; for (const v of w) m = Math.max(m, Math.abs(v)); const g = Math.min(12, .7 / m); for (let i = 0; i < w.length; i++) w[i] *= g;
  const at = performance.now(); chain = chain.then(() => write(w, all)).then(r => postMessage({ ...r, secs: w.length / RATE, ms: performance.now() - at })).catch(e => postMessage({ fail: String(e.message || e) }));
}
let all = false; // true while he has just asked something, when his name isn't needed
onmessage = async ({ data: d }) => {
  if (d.open != null) { all = d.open; return; } if (d.tune) { ({ FAR = FAR, LEAN = LEAN } = d.tune); return; }
  if (d.rate) { step = d.rate / RATE; try { await load(); learn(d.words || []); postMessage({ ready: true }); } catch (e) { postMessage({ fail: String(e.message || e) }); } return; }
  if (!words || !dec) return; let x = d;
  if (step != 1) { const D = new Float32Array(spare.length + d.length); D.set(spare); D.set(d, spare.length); const n = Math.max(0, Math.floor((D.length - pos) / step)), y = new Float32Array(n); // average down to the model's rate, keeping the odd samples for next time
    for (let i = 0; i < n; i++) { const a = Math.floor(pos + i * step), b = Math.max(a + 1, Math.floor(pos + (i + 1) * step)); let t = 0; for (let k = a; k < b; k++) t += D[k]; y[i] = t / (b - a); } const end = pos + n * step, cut = Math.floor(end); spare = D.slice(cut); pos = end - cut; x = y; }
  const q = new Float32Array(left.length + x.length); q.set(left); q.set(x, left.length); let i = 0; for (; i + FRAME <= q.length; i += FRAME) frame(q.slice(i, i + FRAME)); left = q.slice(i);
};
