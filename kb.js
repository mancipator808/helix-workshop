// The split keyboard: two halves that fold out under your hands, and a writing strip between them.
import { cl, add, sub, mul, dot, len, norm, qaxis, qmul, qrot, qinv } from './math.js?v=14';
export const KP = .0195, KS = .017;
const ROWS = [[['Q', 'W', 'E', 'R', 'T'], ['A', 'S', 'D', 'F', 'G'], ['Z', 'X', 'C', 'V', 'B'], [['Save', 2], [' ', 3]]], [['Y', 'U', 'I', 'O', 'P', ['Del', 1.3]], ['H', 'J', 'K', 'L', "'", ['Enter', 1.3]], ['N', 'M', ',', '.', '?'], [[' ', 3], ['Clear', 2]]]];
export const HALF = ROWS.map((rows, side) => { const keys = []; rows.forEach((row, r) => { let x = 0; const shift = r < 3 ? (side ? -1 : 1) * r * .25 : 0, items = row.map(k => Array.isArray(k) ? k : [k, 1]), wide = items.reduce((a, [, w]) => a + w, 0); for (const [c, w] of items) { keys.push({ c, w, x: (x + w / 2 - wide / 2 + shift) * KP, z: (r - 1.5) * KP * 1.05 }); x += w; } }); return keys; });
export const HW = 7.2 * KP, HD = 4.6 * KP; // size of one half
const WORDS = 'the and that have for not with you this but from they say her she will one all would there their what out about who get which when make can like time just him know take people into year your good some could them see other than then now look only come its over think also back after use two how our work first well way even new want because any these give day most us is was are been has had were said did may tool mask lens strap foam fabric glue borax alginate calcium nozzle cartridge shooter strand weight test mix batch suit glove gauntlet helmet visor chest plate boot measure size wrist hand arm leg note idea problem todo fix print part design sketch blueprint version mark build order buy cut sew stitch paint sand print'.split(' ');
export class Keys {
  constructor(emit) { this.emit = emit; this.open = false; this.k = 0; this.halves = null; this.fing = {}; this.hot = new Map(); this.down = 0; this.up = 0; this.sug = []; this.cool = 0;
    try { this.text = localStorage.kbtext || ''; this.notes = JSON.parse(localStorage.notes || '[]'); } catch { this.text = ''; this.notes = []; } this.suggest(); }
  keep() { try { localStorage.kbtext = this.text; localStorage.notes = JSON.stringify(this.notes.slice(-200)); } catch {} }
  place(c, yaw, gap = .2) { const q0 = qaxis([0, 1, 0], yaw), r = qrot(q0, [1, 0, 0]); this.halves = [-1, 1].map(s => ({ p: add(c, mul(r, s * gap / 2)), q: qmul(q0, qaxis([0, 1, 0], -s * .21)) })); this.mid = { p: add(c, qrot(q0, [0, .004, -.035])), q: q0 }; this.yaw = yaw; }
  show(on, c, yaw) { if (on == this.open) return; this.open = on; if (on && c) this.place(c, yaw); this.cool = .5; this.fing = {}; this.emit(on ? 'open' : 'close'); }
  local(h, p) { return qrot(qinv(h.q), sub(p, h.p)); }
  keyAt(side, l) { for (const k of HALF[side]) if (Math.abs(l[0] - k.x) < k.w * KP / 2 && Math.abs(l[2] - k.z) < KP / 2) return k; return null; }
  sugAt(l) { if (Math.abs(l[2]) > .011 || Math.abs(l[0]) > .075) return -1; const i = Math.floor((l[0] + .075) / .05); return this.sug[i] ? i : -1; }
  suggest() { const m = this.text.match(/([a-zA-Z']+)$/), w = m ? m[1].toLowerCase() : ''; this.sug = w.length < 1 ? [] : [...new Set(WORDS.filter(x => x.startsWith(w) && x != w))].sort((a, b) => a.length - b.length).slice(0, 3); }
  press(c, at) { let t = this.text; const start = !t.trim() || /[.?!\n]\s*$/.test(t);
    if (c == 'Del') t = t.slice(0, -1); else if (c == 'Clear') { if (t) this.last = t; t = ''; } else if (c == 'Save' || c == 'Enter') { if (t.trim()) { this.notes.push({ text: t.trim(), at: Date.now() }); this.emit('save', t.trim()); t = ''; } else this.emit('empty'); } else if (c == ' ') t += ' '; else t += c.length == 1 && /[A-Z]/.test(c) ? (start ? c : c.toLowerCase()) : c;
    this.text = t.slice(-400); this.suggest(); this.keep(); this.emit('key', c, at); }
  pick(i, at) { const w = this.sug[i]; if (!w) return; this.text = this.text.replace(/([a-zA-Z']+)$/, m => (m[0] == m[0].toUpperCase() ? w[0].toUpperCase() + w.slice(1) : w)) + ' '; this.suggest(); this.keep(); this.emit('key', 'word', at); }
  // inp: what the headset says about each hand (palm, facing, open); bones: the finger bones
  step(dt, inp, bones, head, yaw, busy) {
    this.k += ((this.open ? 1 : 0) - this.k) * (1 - Math.exp(-dt * 9)); this.cool -= dt; this.hot.clear();
    const both = inp[0].ok && inp[1].ok && inp[0].n && inp[1].n && bones[0] && bones[1] && !busy, free = both || inp[0].ok && inp[1].ok && inp[0].n && inp[1].n && busy == 'menu';
    // both palms flat and facing down, held still: open under your hands. Both palms up: fold away
    if (both && inp[0].n[1] < -.8 && inp[1].n[1] < -.8 && inp[0].open && inp[1].open) this.down += dt; else this.down = 0; if (free && inp[0].n[1] > .75 && inp[1].n[1] > .75) this.up += dt; else this.up = 0;
    if (!this.open && this.down > .8 && this.cool < 0) { const tips = bones.flatMap(B => [8, 13, 18].map(i => B[i][1])), c = mul(tips.reduce((a, b) => add(a, b), [0, 0, 0]), 1 / tips.length); c[1] = Math.min(...tips.map(p => p[1])) - .012; this.show(true, c, yaw); this.gap = len(sub(inp[0].palm, inp[1].palm)); this.place(c, yaw, cl(this.gap, .14, .32)); }
    if (this.open && this.up > .6 && this.cool < 0) this.show(false);
    if (!this.open || this.k < .8) return;
    bones.forEach((B, hi) => { if (!B) return; [3, 8, 13, 18, 23].forEach((bi, fi) => { const tip = B[bi][1], id = hi * 5 + fi, f = this.fing[id] = this.fing[id] || { armed: false };
      let hit = null; for (let s = 0; s < 2; s++) { const l = this.local(this.halves[s], tip); if (Math.abs(l[0]) < HW / 2 + .01 && Math.abs(l[2]) < HD / 2 + .01 && l[1] > -.03 && l[1] < .045) { const k = this.keyAt(s, l); if (k) hit = { s, k, y: l[1], at: tip }; } }
      if (!hit) { const l = this.local(this.mid, tip); if (l[1] > -.03 && l[1] < .045) { const i = this.sugAt(l); if (i >= 0) hit = { s: 2, i, y: l[1], at: tip }; } }
      if (fi == 0 && hit && hit.k && hit.k.c != ' ') hit = null; // thumbs only press space
      if (!hit) { f.armed = true; return; } this.hot.set(hit.k || 'sug' + hit.i, Math.max(this.hot.get(hit.k || 'sug' + hit.i) || 0, cl(1 - hit.y / .04)));
      if (hit.y > .012) f.armed = true; else if (hit.y < 0 && f.armed) { f.armed = false; hit.k ? (hit.k.flash = 1, this.press(hit.k.c, hit.at)) : (this.flashS = hit.i, this.pick(hit.i, hit.at)); } }); });
    for (const H of HALF) for (const k of H) if (k.flash) k.flash = Math.max(0, k.flash - dt * 5);
  }
}
