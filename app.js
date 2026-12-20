// Ties it together: reads your hands from the headset (or the mouse on a computer), steps the world, draws it.
import { cl, add, sub, mul, dot, len, norm, cross, qid, qmul, qaxis, qrot, persp, view } from './math.js?v=3';
import { buildMask } from './shapes.js?v=3'; import { World } from './world.js?v=3'; import { Draw, scene } from './draw.js?v=3'; import { play, speak, setSound, isOn } from './sound.js?v=3'; import { Gestures, palmOf } from './gestures.js?v=3';
const $ = i => document.getElementById(i), cv = $('view'), msg = s => $('msg').textContent = s;
const JOINTS = ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip', ...['index', 'middle', 'ring', 'pinky'].flatMap(f => ['metacarpal', 'phalanx-proximal', 'phalanx-intermediate', 'phalanx-distal', 'tip'].map(j => f + '-finger-' + j))];
let S, W, D, xr = null, last = 0, T = 0, talkT = 0, queue = [], headP = [0, 1.45, 0], headQ = qid(), placed = false, jobs = [];
const pan = o => { const p = o && o.p ? (o.d ? W.pose(o).p : o.p) : W.dock.p, r = qrot(headQ, [1, 0, 0]), d = sub(p, headP); return dot(d, r) / (len(d) || 1) * 1.3; };
function say(s, loud = true) { const L = ['']; for (const w of s.split(' ')) { if ((L[L.length - 1] + w).length > 30) L.push(''); L[L.length - 1] += w + ' '; } S.say = L.map(x => x.trim()); talkT = Math.max(2.4, s.length * .075); S.sayA = 1; if (loud) speak(s); }
const later = (t, f) => jobs.push([T + t, f]); const once = {}; const tip = (k, s) => { if (!once[k]) { once[k] = 1; say(s); } };
// ---------- gestures ----------
const G = new Gestures((e, a, v) => gesture(e, a, v)), seen = { flick: 0, wave: 1, double: 2 };
const yawNow = () => { const f = qrot(headQ, [0, 0, -1]); return Math.atan2(-f[0], -f[2]); };
function gesture(e, a, v) {
  if (e == 'menu') { if (a >= 0 && !S.on) return; W.menu = a; if (S.on) play(a < 0 ? 'close' : 'menu'); if (S.practice && a >= 0) mark(3); else if (a >= 0 && !W.known) { W.known = true; say('Your tools. Tap with the other hand.'); } return; }
  if (S.practice && e in seen) { mark(seen[e]); return; } if (e == 'double') { power(!S.on); return; } if (e == 'clap') { play('clap'); return; } if (!S.on || S.boot < 2.5) return;
  if (e == 'wave') W.wave(a, headP); if (e == 'flick' && !W.paused) W.flick(a, v);
}
function mark(i) { const g = S.practice[i]; g.n++; g.t = T; play('unstash'); }
function power(on) { S.on = on; if (!on) { W.menu = -1; for (const h of W.hands) if (h.hold) W.drop(h, true); S.say = null; jobs = []; play('off'); return; } W.summon(headP, yawNow()); W.clear = W.clearT = 0; S.boot = 0; S.power = 1; jobs = []; opening(); later(3.3, () => say(['Welcome back. Everything is where you left it.', 'And we are live.', 'I was only resting my eyes.'][Math.random() * 3 | 0])); }
const reach = p => { const k = W.pick({ p, id: -5 }); if (!k || k.d > .07 || k.o.st || k.o == W.dock) return null; return k.o.d && !k.o.loose && W.ex < .5 ? W.mask : k.o; // a closed-up mask goes as one piece
 };
function heard(e, b) {
  if (e == 'lock') { if (S.boot > 4) play('lock', pan(b)); return; } if (e == 'button') { play('button', pan());
    if (b == 'pull') { play(W.exT ? 'join' : 'pull'); say(W.exT ? 'Back in one piece.' : 'Eight parts. Take one. Try not to lose it.'); } else if (b == 'size') say('Real size. About twenty four centimeters tall.'); else if (b == 'reset') say('Everything is back where it was.'); else if (b == 'back') say('All present.'); else if (b == 'practice') { S.practice = S.practice ? null : ['Flick', 'Wave', 'Double clap', 'Palm menu'].map(name => ({ name, n: 0, t: -9 })); say(S.practice ? 'Practice mode. Nothing will move. I will just tell you what I saw.' : 'Practice over.'); } else { setSound(!isOn()); S.sound = isOn(); if (isOn()) { play('ready'); say('Sound on.'); } } return; }
  play(e, pan(b)); if (e == 'grab') { S.tight = 1; if (b == W.mask) tip('two', 'Good grip. Use both hands to stretch it.'); else if (b == W.chin) tip('chin', 'Pull the chin down. Watch the eyelids.'); else if (b == W.helix) say(['Careful. That tickles.', 'Where are we going?', 'I was comfortable there.'][Math.random() * 3 | 0]); else if (b == W.dock) tip('dock', 'Put me wherever you work.'); }
  if (e == 'flick') { if (b == W.helix) say(['Rude.', 'I will be over here, then.'][Math.random() * 2 | 0]); else tip('flick', 'Parked by the dock. Pinch the dot to get it back.'); } if (e == 'unstash' && b == W.helix) say('We will not speak of this.'); if (e == 'clear') tip('wave', 'Cleared. Wave again and it all comes back.');
  if (e == 'throw') { if (b == W.mask) tip('throw', 'Nice arm. Point at it and pinch to call it back.'); else if (b == W.helix) say('Rude.'); }
}
function opening() { play('boot'); for (let i = 0; i < 8; i++) later(1.1 + i * .16, () => play('lock', (i % 2 ? .4 : -.4))); later(3, () => play('ready')); }
function boot() { T = 0; jobs = []; S.boot = 0; S.on = true; S.power = 1; S.practice = null; W.menu = -1; W.known = false; S.say = null; for (const k in once) delete once[k]; W.reset(true); opening(); later(3.3, () => say('Online. Turn a palm toward your face for tools.')); }
function advance(dt, hands) {
  T += dt; S.boot += dt; jobs = jobs.filter(([t, f]) => T < t || (f(), false)); W.paused = !S.on || W.clearT > 0; const r = qrot(qaxis([0, 1, 0], yawNow()), [1, 0, 0]); G.step(dt, hands.map((h, i) => ({ ok: !!(h.ok && h.palm), palm: h.palm, n: h.n, open: h.open, pinch: h.pinch, busy: !!W.hands[i].hold })), headP, r, reach); W.step(dt, hands, headP); S.power += ((S.on ? 1 : 0) - S.power) * (1 - Math.exp(-dt * 5)); if (S.practice) S.see = ['Left', 'Right'].map((n, i) => { const h = hands[i]; return n + ': ' + (!h.ok || !h.palm ? 'not seen' : h.pinch ? 'pinching' : h.open ? 'open' : 'closed'); }).join('    '); talkT -= dt; S.sayA = cl(talkT / .4); const e = k => 1 - Math.exp(-dt * k); S.talk += ((talkT > .5 ? 1 : 0) - S.talk) * e(6); const busy = W.hands.some(h => h.hold); S.tight += ((busy ? .55 : 0) - S.tight) * e(3); S.phase += dt * (.9 + S.tight * 2 + S.talk * 1.5); S.hands = W.hands;
}
// ---------- on a computer or phone: the mouse stands in for one hand ----------
const cam = { yaw: .25, pitch: .2, d: .95 }; let ptr = null, mode = null, depth = 1, mouse = null, start = 0;
const asp = () => cv.clientWidth / cv.clientHeight, fov = () => asp() < 1 ? 1.05 : .78;
function camera() { const c = add(W.dock.p, [0, .2, -.03]), q = qmul(qaxis([0, 1, 0], cam.yaw), qaxis([1, 0, 0], -cam.pitch)); headQ = q; headP = add(c, qrot(q, [0, 0, cam.d * (asp() < 1 ? 1.15 : 1)])); }
const ray = () => { const t = Math.tan(fov() / 2), b = cv.getBoundingClientRect(), x = ((ptr[0] - b.left) / b.width * 2 - 1) * t * asp(), y = (1 - (ptr[1] - b.top) / b.height * 2) * t; return norm(qrot(headQ, [x, y, -1])); };
function under() { const d = ray(); let best = null; const see = (p, r, o) => { const v = sub(p, headP), l = dot(v, d), m = len(sub(v, mul(d, l))); if (l > .05 && m < r) { const k = l + m * 3; if (!best || k < best.k) best = { k, p, o }; } };
  if (!S.on || W.clearT) return null; for (const b of W.buttons) { if (W.known) break; const w = W.btn(b), n = qrot(w.q, [0, 0, 1]), l = dot(sub(w.p, headP), n) / dot(d, n), h = qrot([-w.q[0], -w.q[1], -w.q[2], w.q[3]], sub(add(headP, mul(d, l)), w.p)); if (l > 0 && Math.abs(h[0]) < .042 && Math.abs(h[1]) < .021) return { btn: b }; }
  for (const p of W.parts) { const w = W.pose(p); for (const c of p.d.pts) see(add(w.p, qrot(w.q, mul(c, w.s))), .012 * w.s, p); } for (let i = 0; i < 40; i++) { const a = i * .157; see(add(W.dock.p, qrot(W.dock.q, [.18 * Math.cos(a), 0, .18 * Math.sin(a)])), .02, W.dock); } see(W.helix.p, .13 * W.helix.s, W.helix); return best; }
function screen(t) {
  if (xr) return; requestAnimationFrame(screen); const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; const r = Math.min(2, devicePixelRatio || 1), w = Math.round(cv.clientWidth * r), h = Math.round(cv.clientHeight * r); if (cv.width != w || cv.height != h) { cv.width = w; cv.height = h; } if (!mode || mode == 'hold') { const k = headP; camera(); if (mode == 'hold') headP = k; }
  let hand = { ok: false }; if (ptr && mode != 'turn') { const d = ray(); if (mode != 'hold') { const u = under(); mouse = u && !u.btn ? u.p : null; cv.style.cursor = u ? 'grab' : 'default'; if (u && u.btn) u.btn.hot = 1; if (mouse) depth = dot(sub(mouse, headP), d); } else mouse = add(headP, mul(d, depth)); if (mouse) hand = { ok: true, p: mouse, q: headQ, pinch: mode == 'hold', tip: null }; }
  if (mode != 'hold' && W.hands[0].hold) hand = { ok: true, p: W.hands[0].p, q: W.hands[0].q, pinch: false }; advance(dt, [hand, { ok: false }]); const gl = D.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); D.begin(view(headP, headQ), headP, T); D.V = mulP(persp(fov(), w / h), D.V); gl.clearColor(.012, .03, .04, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); scene(D, W, S);
}
import { mmul as mulP } from './math.js?v=3';
function mouseOn() {
  cv.addEventListener('pointerdown', e => { ptr = [e.clientX, e.clientY]; const u = under(); if (u && u.btn) { W.tap(u.btn); mode = 'tap'; return; } if (u) { depth = dot(sub(u.p, headP), ray()); W.hands[0].fresh = true; W.step(0, [{ ok: true, p: u.p, q: headQ, pinch: false }, { ok: false }], headP); mode = 'hold'; } else mode = 'turn'; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { const o = ptr; ptr = [e.clientX, e.clientY]; if (mode == 'turn' && o) { cam.yaw -= (ptr[0] - o[0]) * .006; cam.pitch = cl(cam.pitch + (ptr[1] - o[1]) * .005, -.5, 1.2); camera(); } });
  const up = e => { mode = null; if (e.pointerType != 'mouse') ptr = null; }; cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => { if (!mode) ptr = null; });
  cv.addEventListener('wheel', e => { e.preventDefault(); const b = W.hands[0].hold || W.hands[0].over?.o; if (b && b.max > 1) b.s = cl(b.s * Math.exp(-e.deltaY * .001), b.min, b.max); else cam.d = cl(cam.d * Math.exp(e.deltaY * .001), .4, 2.5); }, { passive: false });
}
addEventListener('keydown', e => { if (xr || e.repeat || e.ctrlKey || e.metaKey) return; const k = e.key.toLowerCase(); if (k == 'c') gesture('double'); if (k == 'w') gesture('wave', 1); if (k == 'f') { const o = W.hands[0].over?.o; if (o && !o.label) gesture('flick', o, qrot(headQ, [1.6, .3, 0])); } });
// ---------- in the headset ----------
const P3 = p => [p.x, p.y, p.z], Q4 = q => [q.x, q.y, q.z, q.w]; const pin = [false, false];
function readHands(f, ref, src) {
  const out = [{ ok: false }, { ok: false }]; for (const s of src) { const i = s.handedness == 'right' ? 1 : s.handedness == 'left' ? 0 : -1; if (i < 0) continue; const H = W.hands[i]; let R = null; try { const p = s.targetRaySpace && f.getPose(s.targetRaySpace, ref); if (p) R = { o: P3(p.transform.position), d: qrot(Q4(p.transform.orientation), [0, 0, -1]) }; } catch {}
    if (s.hand) { const J = {}; let miss = 0; for (const n of JOINTS) { const sp = s.hand.get(n), p = sp && f.getJointPose(sp, ref); if (p) J[n] = { p: P3(p.transform.position), q: Q4(p.transform.orientation), r: p.radius || .008 }; else miss++; } const ws = s.hand.get('wrist'), wp = ws && f.getJointPose(ws, ref); if (miss || !wp) { if (H.lost > .1) H.bones = null; continue; }
      const a = J['thumb-tip'].p, b = J['index-finger-tip'].p, g = len(sub(a, b)); pin[i] = pin[i] ? g < .036 : g < .023; const w = P3(wp.transform.position), B = []; for (const k of ['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger']) { const L = JOINTS.filter(n => n.startsWith(k)); let o = { p: w, r: .016 }; for (const n of L) { B.push([o.p, J[n].p, Math.min(o.r, J[n].r + .002)]); o = J[n]; } } const K = ['index', 'middle', 'ring', 'pinky'].map(k => J[k + '-finger-phalanx-proximal']); for (let j = 0; j < 3; j++) B.push([K[j].p, K[j + 1].p, K[j].r * .9]);
      H.bones = B; out[i] = { ok: true, p: mul(add(a, b), .5), q: Q4(wp.transform.orientation), pinch: pin[i], tip: b, ray: R, ...palmOf(J, w, i) }; }
    else { H.bones = null; const p = s.gripSpace && f.getPose(s.gripSpace, ref); if (p) { const q = Q4(p.transform.orientation), o = P3(p.transform.position), t = add(o, qrot(q, [0, -.01, -.06])), g = s.gamepad; out[i] = { ok: true, p: t, q, pinch: !!(g && (g.buttons[0]?.pressed || g.buttons[1]?.pressed)), tip: t, ray: R }; } } } return out;
}
async function enter() {
  if (!navigator.xr) { msg(isSecureContext ? 'This browser has no AR. Open this page in the Quest browser. You can still try it here with your mouse.' : 'AR needs an https address.'); return; } setSound(true); S.sound = true; let s;
  try { s = await navigator.xr.requestSession('immersive-ar', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking'] }); } catch (e) { msg('AR did not start: ' + (e.message || e.name)); return; }
  try {
    const gl = D.gl; await gl.makeXRCompatible(); const layer = new XRWebGLLayer(s, gl, { antialias: true, alpha: true, framebufferScaleFactor: 1.15 }); await s.updateRenderState({ baseLayer: layer, depthNear: .01, depthFar: 60 }); try { layer.fixedFoveation = .4; } catch {} const ref = await s.requestReferenceSpace('local-floor'); xr = s; placed = false; last = 0; mode = null; let warned = false; ref.addEventListener?.('reset', () => placed = false);
    s.addEventListener('end', () => { xr = null; last = performance.now(); for (const h of W.hands) { h.bones = null; h.hold && W.drop(h, true); } W.place([0, 1.45, 0], 0); boot(); msg('Welcome back. How did it feel?'); requestAnimationFrame(screen); });
    s.requestAnimationFrame(function loop(t, f) { s.requestAnimationFrame(loop); const pose = f.getViewerPose(ref); gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer); gl.depthMask(true); gl.colorMask(true, true, true, true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); if (!pose) return; const dt = last ? Math.min(.05, (t - last) / 1000) : 0; last = t;
      try { headP = P3(pose.transform.position); headQ = Q4(pose.transform.orientation); if (!placed) { placed = true; const d = qrot(headQ, [0, 0, -1]); W.place(headP, Math.atan2(-d[0], -d[2])); boot(); } advance(dt, readHands(f, ref, s.inputSources)); for (const v of pose.views) { const p = layer.getViewport(v); if (!p) continue; gl.viewport(p.x, p.y, p.width, p.height); D.begin(mulP(v.projectionMatrix, v.transform.inverse.matrix), P3(v.transform.position), T); scene(D, W, S); } }
      catch (e) { if (!warned) { warned = true; msg('Something broke: ' + e.message); s.end(); } } });
  } catch (e) { s.end().catch(() => {}); msg('AR failed: ' + e.message); }
}
try {
  S = { on: true, power: 1, practice: null, see: '', boot: 0, talk: 0, tight: 0, phase: 0, say: null, sayA: 0, hands: [], sound: false }; W = new World(buildMask(), (e, b) => heard(e, b)); D = new Draw(cv); W.place([0, 1.45, 0], 0); camera(); mouseOn(); boot(); document.fonts?.load('400 56px "Saira"').then(() => { for (const v of D.tex.values()) D.gl.deleteTexture(v.x); D.tex.clear(); }).catch(() => {}); requestAnimationFrame(screen); $('enter').addEventListener('click', enter); window.helix = { W, S, D, G, advance, gesture };
  navigator.xr?.isSessionSupported?.('immersive-ar').then(y => { if (y) msg('Ready. Put the controllers down and press Start.'); }).catch(() => {});
} catch (e) { msg('Could not start: ' + e.message); }
