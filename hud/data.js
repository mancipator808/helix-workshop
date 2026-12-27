// What the HUD shows. The clock, the heading and the battery (when the browser shares it) are real. Everything else is a sample.
export const info = { battery: null, bpm: 72, beat: 0 };
export function startData() {
  navigator.getBattery?.().then(b => { const f = () => { info.battery = { level: b.level, left: b.charging ? 'Charging' : isFinite(b.dischargingTime) && b.dischargingTime > 0 ? hm(b.dischargingTime) + ' left' : 'This device' }; }; f(); b.addEventListener('levelchange', f); b.addEventListener('chargingchange', f); }).catch(() => {});
}
const hm = s => Math.floor(s / 3600) + 'h ' + Math.round(s % 3600 / 60) + 'm';
export const power = () => info.battery || { level: .82, left: '2h 15m left' };
export const clock = () => { const d = new Date(); return [(d.getHours() % 12 || 12) + ':' + String(d.getMinutes()).padStart(2, '0'), d.getHours() < 12 ? 'AM' : 'PM']; };
export const date = () => new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).toUpperCase();
export function tickData(dt, time) { info.bpm = Math.round(73 + 3 * Math.sin(time / 7)); info.beat += dt * info.bpm / 60; }
export const FLUID = .87;
export const MESSAGES = [['Alex', 'On my way', '2m'], ['Sam', 'Call me later', '14m'], ['Jordan', 'Did the print finish?', '1h']];
export const SYSTEMS = [['Lenses', 'Open'], ['Vitals', 'Normal'], ['Comms', 'Linked'], ['Sensors', 'On'], ['Web shooters', '87%'], ['Power', '']];
// a short walk around made-up streets. Blocks are 1 unit, about 260 feet
export const ROUTE = [[0, 0], [0, 3], [2, 3], [2, 5], [-1, 5], [-1, 8], [1, 8], [1, 11]], STREET = ['Grand', 'Third', 'Mercer', 'Hill', 'Canal', 'Fifth'];
export function walk(time) {
  const legs = ROUTE.slice(1).map((b, i) => [ROUTE[i], b, Math.hypot(b[0] - ROUTE[i][0], b[1] - ROUTE[i][1])]), total = legs.reduce((s, l) => s + l[2], 0);
  let s = time * .07 % (total - 3); for (let i = 0; i < legs.length; i++) { const [a, b, l] = legs[i]; if (s > l) { s -= l; continue; }
    const u = s / l, n = legs[i + 1], dir = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], nd = [(n[1][0] - n[0][0]) / n[2], (n[1][1] - n[0][1]) / n[2]], cr = dir[0] * nd[1] - dir[1] * nd[0];
    return { p: [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u], h: Math.atan2(dir[0], dir[1]), h2: Math.atan2(nd[0], nd[1]), near: l - s, feet: Math.max(10, Math.round((l - s) * 26) * 10), turn: cr > 0 ? 'left' : 'right', street: STREET[i % STREET.length] }; } }
