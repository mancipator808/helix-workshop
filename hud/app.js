// The HUD site: a preview you can drag around, the same HUD over your real room on a Quest, and the settings for both.
import { makeHead, DEFAULTS, PAGES, NAME, SPOT, TOL, cl } from './head.js?v=1';
import { makeGL, mul, rot, place } from './gl.js?v=1';
import { makeVisor } from './visor.js?v=1'; import { round, PX } from './round.js?v=1';
import { startData, tickData } from './data.js?v=1'; import { play, wakeSound } from './sound.js?v=1';
const $ = i => document.getElementById(i), D = Math.PI / 180, KEY = 'helixhud', S = { ...DEFAULTS };
try { const o = JSON.parse(localStorage[KEY] || '{}'); for (const k in S) if (typeof o[k] == typeof S[k]) S[k] = o[k]; } catch {}
const save = () => { try { localStorage[KEY] = JSON.stringify(S); } catch {} }, say = s => $('msg').textContent = s;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;

const cv = $('view'), gl = cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
if (!gl) { say('This browser can\u2019t draw the HUD because WebGL 2 is off or missing.'); throw Error('no webgl2'); }
const H = makeHead(S, n => { if (S.sound) play(n); }), G = makeGL(gl), visor = makeVisor(G, S); startData();
document.fonts?.load('500 40px Saira').then(() => Promise.all(['400', '600'].map(w => document.fonts.load(w + ' 40px Saira')))).then(() => G.repaint()).catch(() => {});

// ---------- settings ----------
const both = () => true, vis = () => S.mode == 'visor', mask = () => S.mode == 'round';
const rows = [
  ['col', 'Color', { '#ff2b35': 'Red', '#3aa8ff': 'Blue', '#3dff7a': 'Green', '#ffffff': 'White' }, both],
  ['size', 'Size', [70, 125, 5, '%'], vis], ['tint', 'Lens tint on the headset', [0, 70, 5, '%'], both], ['frame', 'Mask edge around your view', { 1: 'On', 0: 'Off' }, vis],
  ['fov', 'Display width', [25, 50, 1, '\u00b0'], mask], ['eye', 'Which eye', { right: 'Right', left: 'Left' }, mask], ['drift', 'Sensor drift', [0, 60, 5, '\u00b0 a minute'], mask],
  ['hold', 'Hold time', [200, 1500, 50, ' ms'], both], ['up', 'Look-up angle', [10, 35, 1, '\u00b0'], both], ['sound', 'Sound', { 1: 'On', 0: 'Off' }, both]];
for (const [k, n, o] of rows) { const l = document.createElement('label'), list = !Array.isArray(o); l.htmlFor = k; l.id = k + '-row'; l.append(n); if (!list) { const u = document.createElement('output'); u.id = k + '-o'; l.append(u); } const i = document.createElement(list ? 'select' : 'input'); i.id = k; if (list) for (const v in o) i.add(new Option(o[v], v)); else Object.assign(i, { type: 'range', min: o[0], max: o[1], step: o[2] }); i.value = S[k]; i.addEventListener('input', () => { S[k] = typeof DEFAULTS[k] == 'number' ? +i.value : i.value; show(); }); l.append(i); $('set').append(l); }
function show() {
  for (const [k, , o, on] of rows) { $(k + '-row').hidden = !on(); if (Array.isArray(o)) $(k + '-o').textContent = S[k] + o[3]; }
  for (const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', b.dataset.mode == S.mode);
  $('build').hidden = !mask(); $('vals').textContent = `#define SCREEN_PX ${PX}\n#define VIEW_DEG ${S.fov}\n#define HOLD_MS ${S.hold}\n#define LOOK_UP_DEG ${S.up}\n#define SIDE_DEG ${SPOT.nav[0]}\n#define DOWN_DEG ${-SPOT.vitals[1]}\n#define PICK_TOL_DEG ${TOL}`;
  // the 1.43 inch screen is 36.3 mm across, so half of it sits 18.2 mm from the middle of the lens
  $('lens').textContent = `Lens to match: about ${Math.round(18.16 / Math.tan(S.fov / 2 * D))} mm focal length, for the 1.43 inch round screen. Try it with a cheap lens before you buy the board.`;
  document.documentElement.style.setProperty('--red', S.col == '#ffffff' ? '#e9e4e4' : S.col); save();
}
for (const b of document.querySelectorAll('[data-mode]')) b.addEventListener('click', () => { S.mode = b.dataset.mode; show(); });
show();

// ---------- buttons ----------
const press = (id, f) => $(id).addEventListener('click', () => { wakeSound(); f(); });
for (const p of ['main', ...PAGES]) { const b = document.createElement('button'); b.textContent = p == 'main' ? 'Clear view' : NAME[p]; b.dataset.page = p; b.addEventListener('click', () => { wakeSound(); if (H.alert) H.ring(null); H.boot = Math.max(H.boot, 3); H.pick(p); }); $('pages').append(b); }
press('call', () => H.ring('call')); press('threat', () => H.ring('threat')); press('low', () => H.ring('low')); press('again', () => { ty = tp = 0; py = pp = 0; H.reboot(); });
$('copy').addEventListener('click', () => navigator.clipboard.writeText($('vals').textContent + '\n// ' + $('lens').textContent).then(() => $('copy').textContent = 'Copied').catch(() => $('copy').textContent = 'Select the text to copy it'));
let lit = ''; const marks = () => { const k = H.menu || H.alert ? '-' : H.page; if (k != lit) { lit = k; for (const b of $('pages').children) b.setAttribute('aria-pressed', b.dataset.page == k); } };

// ---------- drawing either display ----------
const face = () => { const id = Math.floor(H.time * 30); return G.paint('round', id + S.col, PX, PX, g => round(g, H, S, calm)); };
// on the headset the mask edge stays light enough to see your room through
function hud(V, tall) { if (S.mode == 'visor') visor(V, H, { tall, calm, dark: xr ? .55 : .82 }); else { G.begin(V); G.card(face(), place(0, 0, S.fov, S.fov)); } }

// ---------- the preview ----------
let py = 0, pp = 0, ty = 0, tp = 0, last = 0, xr = null; const keys = {}, still = location.hash == '#still';
function draw(dt, yaw, pitch) {
  tickData(dt, H.time); H.update(dt, yaw, pitch); marks();
  const r = Math.min(2, devicePixelRatio || 1), w = Math.max(1, Math.round(cv.clientWidth * r)), h = Math.max(1, Math.round(cv.clientHeight * r)); if (cv.width != w || cv.height != h) { cv.width = w; cv.height = h; }
  const as = w / h, tall = as < 1.05, need = S.mode == 'visor' ? tall ? [.36, .62] : [.76, .47] : [Math.tan(S.fov * .56 * D), Math.tan(S.fov * .56 * D)], ky = Math.max(need[1], need[0] / as), kx = ky * as;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); G.sky(rot(yaw, pitch), kx, ky, h, calm ? 0 : H.time);
  hud(new Float32Array([1 / kx, 0, 0, 0, 0, 1 / ky, 0, 0, 0, 0, -1, -1, 0, 0, -.2, 0]), tall);
}
function frame(t) {
  if (xr) return; requestAnimationFrame(frame); const dt = Math.min(.05, (t - last) / 1000); last = t;
  const v = dt * 50; ty += ((keys.ArrowRight | 0) - (keys.ArrowLeft | 0)) * v; tp = cl(tp + ((keys.ArrowUp | 0) - (keys.ArrowDown | 0)) * v, -60, 60);
  const e = 1 - Math.exp(-dt * 16); py += (ty - py) * e; pp += (tp - pp) * e; if (cv.getBoundingClientRect().bottom > 0) draw(dt, py, pp);
}
if (still) window.hud = { H, S, draw, show }; else requestAnimationFrame(frame);
let drag = null;
cv.addEventListener('pointerdown', e => { wakeSound(); drag = [e.clientX, e.clientY]; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', e => { if (!drag) return; const k = 75 / Math.max(500, cv.clientWidth); ty -= (e.clientX - drag[0]) * k; tp = cl(tp + (e.clientY - drag[1]) * k, -60, 60); drag = [e.clientX, e.clientY]; });
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, () => drag = null);
cv.addEventListener('keydown', e => { if (e.key.startsWith('Arrow')) { keys[e.key] = 1; e.preventDefault(); } }); cv.addEventListener('keyup', e => keys[e.key] = 0); cv.addEventListener('blur', () => { for (const k in keys) keys[k] = 0; });

// ---------- on the headset ----------
$('enter').addEventListener('click', async () => {
  wakeSound(); if (!navigator.xr) return say('This browser has no headset mode. Open this page in the Quest browser.');
  let s; try { s = await navigator.xr.requestSession('immersive-ar', { optionalFeatures: ['hand-tracking'] }); } catch (e) { return say('AR didn\u2019t start: ' + (e?.message || 'the browser gave no reason')); }
  try {
    await gl.makeXRCompatible(); const layer = new XRWebGLLayer(s, gl, { alpha: true, antialias: true, depth: true }); await s.updateRenderState({ baseLayer: layer }); const ref = await s.requestReferenceSpace('local'); xr = s; H.reboot(); let lt = 0;
    s.addEventListener('select', () => H.pinch());
    s.addEventListener('end', () => { xr = null; H.reboot(); H.boot = 3; py = pp = ty = tp = 0; last = performance.now(); requestAnimationFrame(frame); say('AR ended. Change the settings and start again whenever you like.'); });
    s.requestAnimationFrame(function loop(t, f) {
      s.requestAnimationFrame(loop); const pose = f.getViewerPose(ref); gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const dt = lt ? Math.min(.05, (t - lt) / 1000) : 0; lt = t; if (!pose) return; const m = pose.transform.matrix; tickData(dt, H.time); H.update(dt, Math.atan2(-m[8], m[10]) / D, Math.asin(cl(-m[9], -1, 1)) / D);
      for (const v of pose.views) { const p = layer.getViewport(v); gl.enable(gl.SCISSOR_TEST); gl.scissor(p.x, p.y, p.width, p.height); gl.viewport(p.x, p.y, p.width, p.height); G.begin(v.projectionMatrix); G.veil(S.tint / 100);
        // the full view hangs in front of your head, for both eyes. The mask screen is centered on its one eye, like the real lens
        if (S.mode == 'visor') hud(mul(v.projectionMatrix, mul(v.transform.inverse.matrix, m)), false); else if (v.eye == S.eye || v.eye == 'none') hud(v.projectionMatrix, false); }
      gl.disable(gl.SCISSOR_TEST);
    });
  } catch (e) { xr = null; s.end().catch(() => {}); say('AR stopped: ' + e.message); }
});
navigator.xr?.isSessionSupported?.('immersive-ar').then(ok => { if (ok) say('Ready. Press Start in AR to put it over your real room.'); }).catch(() => {});
