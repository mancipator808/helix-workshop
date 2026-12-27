// Lettering and icons, shared by both displays.
export const SOFT = 'rgba(255,255,255,.72)', GOOD = '#5dff9c', BAD = '#ff4a4a';
export function T(g, s, x, y, z, c = '#fff', al = 'left', wt = 500, sp = 0, max = 0) { g.font = `${wt} ${z}px Saira, "Roboto Condensed", sans-serif`; try { g.letterSpacing = sp + 'px'; } catch {} g.textAlign = al; g.textBaseline = 'alphabetic'; if (max) { const w = g.measureText(s).width; if (w > max) { g.font = g.font.replace(/[\d.]+px/, z * max / w + 'px'); } } g.fillStyle = c; g.shadowColor = c; g.shadowBlur = z * .12; g.fillText(s, x, y); g.shadowBlur = 0; }
export const line = (g, p, c, w = 3, close) => { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); if (close) g.closePath(); g.stroke(); };
// every icon is drawn inside a box from -1 to 1
export function icon(g, n, x, y, s, c = '#fff', v = 1, w = .13) {
  g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = g.fillStyle = c; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; const P = (...a) => { g.beginPath(); a.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); }, C = (x, y, r, f) => { g.beginPath(); g.arc(x, y, r, 0, 7); f ? g.fill() : g.stroke(); };
  if (n == 'battery') { g.strokeRect(-1, -.5, 1.8, 1); g.fillRect(.88, -.2, .14, .4); for (let i = 0; i < 4; i++) { g.globalAlpha = v * 4 > i + .1 ? 1 : .2; g.fillRect(-.86 + i * .4, -.34, .3, .68); } }
  if (n == 'vitals') { g.beginPath(); g.moveTo(0, .85); g.bezierCurveTo(-1.5, -.15, -.75, -1.15, 0, -.4); g.bezierCurveTo(.75, -1.15, 1.5, -.15, 0, .85); g.fill(); }
  if (n == 'comms') { g.beginPath(); g.roundRect(-.95, -.75, 1.9, 1.2, .3); g.stroke(); P([-.4, .47], [-.4, .9], [.05, .47]); g.stroke(); for (const i of [-.42, 0, .42]) C(i, -.15, .11, 1); }
  if (n == 'nav') { P([0, -.95], [.7, .85], [0, .45], [-.7, .85]); g.closePath(); g.stroke(); }
  if (n == 'systems') { C(0, -.68, .24); P([-.62, .1], [-.42, -.28], [.42, -.28], [.62, .1]); g.stroke(); P([-.28, -.25], [-.25, .25], [-.32, .95]); g.stroke(); P([.28, -.25], [.25, .25], [.32, .95]); g.stroke(); }
  if (n == 'radar') { C(0, 0, .92); g.globalAlpha = .55; C(0, 0, .5); g.globalAlpha = 1; P([0, 0], [.62, -.62]); g.stroke(); C(-.4, .3, .12, 1); }
  if (n == 'web') { g.lineWidth = w * .75; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4 + Math.PI / 8; P([-Math.cos(a), -Math.sin(a)], [Math.cos(a), Math.sin(a)]); g.stroke(); } for (const r of [.38, .72]) { g.beginPath(); for (let i = 0; i <= 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8, m = a - Math.PI / 8; i ? g.quadraticCurveTo(Math.cos(m) * r * .72, Math.sin(m) * r * .72, Math.cos(a) * r, Math.sin(a) * r) : g.moveTo(Math.cos(a) * r, Math.sin(a) * r); } g.stroke(); } }
  if (n == 'lens') { C(0, 0, .6); C(0, 0, .16, 1); for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * Math.PI / 2); P([0, -.42], [0, -.98]); g.stroke(); g.restore(); } }
  if (n == 'signal') for (let i = 0; i < 4; i++) { g.globalAlpha = i < v * 4 ? 1 : .25; g.fillRect(-.95 + i * .5, .8 - (i + 1) * .4, .34, (i + 1) * .4); }
  if (n == 'alert') { P([0, -.9], [1, .8], [-1, .8]); g.closePath(); g.stroke(); P([0, -.25], [0, .25]); g.lineWidth = .17; g.stroke(); C(0, .53, .1, 1); }
  if (n == 'left' || n == 'right') { if (n == 'left') g.scale(-1, 1); g.lineWidth = .24; P([-.6, .9], [-.6, -.1], [-.35, -.4], [.6, -.4]); g.stroke(); P([.25, -.85], [.78, -.4], [.25, .05]); g.stroke(); }
  if (n == 'mark') { g.lineWidth = w; for (const k of [1, -1]) { g.beginPath(); for (let i = 0; i <= 24; i++) { const t = i / 24, y = t * 1.9 - .95, xx = Math.sin(t * Math.PI * 2) * .5 * k; i ? g.lineTo(xx, y) : g.moveTo(xx, y); } g.stroke(); } g.lineWidth = w * .7; for (const t of [.17, .31, .69, .83]) { const xx = Math.sin(t * Math.PI * 2) * .5; P([-xx, t * 1.9 - .95], [xx, t * 1.9 - .95]); g.stroke(); } }
  g.restore();
}
