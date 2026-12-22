// Blueprints: a sheet unrolls on the desk, glass pen drawings made on it become part of it, and it rolls up into a rack.
import { cl, add, sub, mul, qaxis, qmul, qrot, qinv } from './math.js?v=23';
export const BW = .42, BH = .28;
export class Prints {
  constructor(emit) { this.emit = emit; this.k = 0; this.open = -1; this.f = null; try { this.rack = JSON.parse(localStorage.blueprints || '[]'); } catch { this.rack = []; } }
  keep() { try { localStorage.blueprints = JSON.stringify(this.rack.slice(-40)); } catch {} }
  start(name, p, yaw, i = -1) { if (this.open >= 0) return false; if (i < 0) { const mk = this.rack.filter(b => b.name == name).length + 1; this.rack.push({ name, mark: mk, date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }), status: 'Idea', lines: [] }); i = this.rack.length - 1; } this.open = i; this.f = { p, q: qaxis([0, 1, 0], yaw) }; this.rolling = 0; this.keep(); this.emit('unroll', this.rack[i]); return true; }
  stow() { if (this.open < 0 || this.rolling) return false; this.rolling = 1; this.emit('rollup', this.rack[this.open]); return true; }
  get cur() { return this.open >= 0 ? this.rack[this.open] : null; }
  local(w) { return qrot(qinv(this.f.q), sub(w, this.f.p)); }
  // a pen line drawn on the sheet joins the blueprint
  take(world) { const b = this.cur; if (!b || this.k < .9) return false; const L = world.map(w => this.local(w)), on = L.filter(l => Math.abs(l[0]) < BW / 2 + .01 && Math.abs(l[2]) < BH / 2 + .01 && Math.abs(l[1]) < .035).length; if (on < L.length * .8) return false; b.lines.push(L.map(l => [Math.round(l[0] * 1e4) / 1e4, Math.round(l[2] * 1e4) / 1e4])); this.keep(); return true; }
  rackSpot(dock, i) { return add(dock.p, qrot(dock.q, [-.33, .03 + (i % 6) * .045, .02 - Math.floor(i / 6) * .06])); }
  step(dt, hands, dock) { const t = this.open >= 0 && !this.rolling ? 1 : 0; this.k += (t - this.k) * (1 - Math.exp(-dt * 4)); if (this.rolling && this.k < .02) { this.rolling = 0; this.k = 0; const b = this.cur; this.open = -1; this.keep(); this.emit('stored', b); }
    const used = [false, false]; if (this.open < 0) hands.forEach((h, i) => { const was = h.was0; h.was0 = h.ok && h.pinch; if (!h.ok || !h.pinch || was) return; this.rack.slice(-12).forEach((b, j) => { const n = this.rack.length - Math.min(12, this.rack.length) + j; if (this.open < 0 && len3(sub(h.p, this.rackSpot(dock, j))) < .03) { const y = Math.atan2(-qrot(dock.q, [0, 0, -1])[0], -qrot(dock.q, [0, 0, -1])[2]); this.start(b.name, add(dock.p, qrot(dock.q, [0, -.02, .32])), y, n); used[i] = true; } }); }); return used; }
}
const len3 = v => Math.hypot(v[0], v[1], v[2]);
