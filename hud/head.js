// How you steer the HUD with your head. No drawing in here, so the same logic can move to the mask's own board later.
// Angles are degrees: yaw to the right, pitch up. Times are seconds.
export const PAGES = ['comms', 'nav', 'vitals', 'systems', 'radar'];
export const NAME = { comms: 'Comms', nav: 'Navigation', vitals: 'Vitals', systems: 'Systems', radar: 'Radar' };
// where each page waits while the menu is open, measured from straight ahead
export const SPOT = { comms: [-26, 0], nav: [26, 0], vitals: [0, -20], systems: [-26, -20], radar: [26, -20] };
export const TOL = 8, SHAKE = 5; // how close you have to look, and how big a nod has to be
export const DEFAULTS = { mode: 'visor', hold: 500, up: 18, col: '#ff2b35', size: 100, frame: 1, tint: 25, fov: 40, eye: 'right', drift: 0, sound: 1 };
export const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const wrap = a => ((a + 540) % 360 + 360) % 360 - 180;

export function makeHead(S, say = () => {}) {
  const zig = () => ({ e: null, d: 0, t: [] });
  let ly = null, upT = 0, armed = true, zp = zig(), zy = zig(), next = 0;
  const H = { time: 0, boot: 0, page: 'main', since: 0, menu: false, menuT: 0, alert: null, alertT: 0, target: null, dwell: 0, yaw: 0, pitch: 0, base: 0, at: 0, lag: [0, 0], threat: 0, off: 0 };
  // counts back-and-forth moves of a few degrees, for nods and shakes
  function swing(z, v) {
    if (z.e === null) z.e = v;
    if (!z.d) { if (Math.abs(v - z.e) > SHAKE) { z.d = Math.sign(v - z.e); z.e = v; z.t.push(H.time); } }
    else if ((v - z.e) * z.d > 0) z.e = v;
    else if ((z.e - v) * z.d > SHAKE) { z.d = -z.d; z.e = v; z.t.push(H.time); }
    z.t = z.t.filter(t => H.time - t < 1.8); return z.t.length >= 3;
  }
  H.go = p => { if (H.page != p) { H.page = p; H.since = H.time; } H.menu = false; H.target = null; H.dwell = 0; };
  H.pick = p => { H.go(p); say(p == 'main' ? 'close' : 'pick'); };
  H.ring = a => { H.alert = a; H.alertT = 0; H.menu = false; zp = zig(); zy = zig(); if (a == 'threat') { H.side = H.side == 1 ? -1 : 1; H.threat = H.yaw + 115 * H.side; } if (a) say(a); };
  H.test = () => H.ring(['call', 'threat', 'low'][next++ % 3]);
  // a pinch or the trigger: answers a call, otherwise shows the next sample alert
  H.pinch = () => { if (H.alert == 'call') H.ring('yes'); else if (!H.alert) H.test(); };
  H.reboot = () => { H.boot = 0; H.page = 'main'; H.menu = false; H.alert = null; H.base = 0; ly = null; upT = 0; armed = true; H.lag = [0, 0]; say('boot'); };
  H.update = (dt, yaw, pitch) => {
    H.time += dt; H.boot += dt;
    if (ly === null) ly = H.yaw = yaw;
    const dy = wrap(yaw - ly), dp = pitch - H.pitch; H.yaw += dy; ly = yaw; H.pitch = pitch;
    // things float a little behind your head, then catch up
    const k = Math.exp(-dt * 9); H.lag = [cl((H.lag[0] - dy) * k, -5, 5), cl((H.lag[1] - dp) * k, -5, 5)];
    const sy = H.yaw + S.drift * H.time / 60, hold = S.hold / 1000;
    H.sy = sy;
    if (H.alert) {
      H.alertT += dt; const a = H.alert, t = H.alertT;
      if (a == 'call') { const n = swing(zp, pitch), s = swing(zy, H.yaw); if (n || s) H.ring(n && !(s && zy.t.length > zp.t.length) ? 'yes' : 'no'); else if (t > 20) H.ring(null); }
      else if (a == 'threat') { H.off = wrap(H.threat - H.yaw); if (Math.abs(H.off) < 9) H.ring('clear'); else if (t > 15) H.ring(null); }
      else if (t > { yes: 7, no: 1.8, clear: 1.8, low: 4.5 }[a]) H.ring(null);
      upT = 0; armed = false; return;
    }
    if (H.boot < 2.6) return;
    // straight ahead settles to wherever you actually hold your head
    if (!H.menu && Math.abs(pitch - H.base) < S.up * .6) H.base += (cl(pitch, -15, 15) - H.base) * dt / 8;
    const rel = pitch - H.base; H.rel = rel;
    if (rel > S.up) { upT += dt; if (upT > hold && armed) { armed = false; if (!H.menu && H.page == 'main') { H.menu = true; H.at = sy; H.menuT = 0; H.target = null; H.dwell = 0; say('open'); } else H.pick('main'); } }
    else { upT = 0; if (rel < S.up * .6) armed = true; }
    H.lift = armed ? cl(upT / hold) : 0;
    if (!H.menu) return;
    H.menuT += dt; if (H.menuT > 12) return H.pick('main');
    let hit = null; for (const p of PAGES) { const [x, y] = H.spot(p); if (Math.hypot(x, y) < TOL) hit = p; }
    if (hit != H.target) { H.target = hit; H.dwell = 0; if (hit) say('tick'); }
    if (hit) { H.menuT = 0; H.dwell += dt / hold; if (H.dwell >= 1) H.pick(hit); }
  };
  // how far a page's spot is from where you're looking now
  H.spot = p => [H.at + SPOT[p][0] - H.sy, SPOT[p][1] - (H.pitch - H.base)];
  return H;
}
