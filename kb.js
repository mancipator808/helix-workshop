// The split keyboard: two halves that fold out under your hands, and a writing strip between them.
import { cl, add, sub, mul, dot, len, norm, qaxis, qmul, qrot, qinv } from './math.js?v=62';
export const KP = .0195, KS = .017;
// [label, row, column, width, kind]; columns run 0..5 across each half, row 0 is the number row
const LAYOUT = [
  [...'12345'].map((c, i) => [c, 0, i + 1]).concat([['Note', 1, 0, 1, 'cmd'], ['Mix', 2, 0, 1, 'cmd'], ['Measure', 3, 0, 1, 'cmd'], ['Save', 4, 0, 1, 'cmd']], [...'QWERT'].map((c, i) => [c, 1, i + 1]), [...'ASDFG'].map((c, i) => [c, 2, i + 1]), [...'ZXCVB'].map((c, i) => [c, 3, i + 1]), [['Shift', 4, 1, 2, 'mod'], [' ', 4, 3, 3, 'space']]),
  [...'67890'].map((c, i) => [c, 0, i]).concat([...'YUIOP'].map((c, i) => [c, 1, i]), [...'HJKL\''].map((c, i) => [c, 2, i]), [...'NM,.?'].map((c, i) => [c, 3, i]), [['Enter', 4, 0, 2, 'enter'], ['Delete', 4, 2, 2, 'mod'], ['-', 4, 4]], [['Undo', 1, 5, 1, 'cmd'], ['Find', 2, 5, 1, 'cmd'], ['Copy', 3, 5, 1, 'cmd'], ['Paste', 4, 5, 1, 'cmd']])];
const STAG = [.3, .2, 0, -.12, -.18, -.1];
export const HALF = LAYOUT.map((L, side) => L.map(([c, row, col, w = 1, kind = 'key']) => { const mid = col + w / 2 - .5, sc = side ? 5 - Math.round(mid) : Math.round(mid), cmd = kind == 'cmd'; return { c, w: cmd ? 1.25 : w, kind, bump: c == 'F' || c == 'J', x: (mid - 2.5 + (cmd ? (side ? .2 : -.2) : 0)) * KP, z: (row - 2) * KP * 1.04 + (row < 4 || kind == 'space' ? STAG[cl(sc, 0, 5)] * KP : 0) }; }));
export const HW = 7 * KP, HD = 5.9 * KP; // size of one half
const WORDS = 'the and that have for not with you this but from they say her she will one all would there their what out about who get which when make can like time just him know take people into year your good some could them see other than then now look only come its over think also back after use two how our work first well way even new want because any these give day most us is was are been has had were said did may tool mask lens strap foam fabric glue borax alginate calcium nozzle cartridge shooter strand weight test mix batch suit glove gauntlet helmet visor chest plate boot measure size wrist hand arm leg note idea problem todo fix print part design sketch blueprint version mark build order buy cut sew stitch paint sand print'.split(' ');
export class Keys {
  constructor(emit) { this.emit = emit; this.open = false; this.k = 0; this.halves = null; this.fing = {}; this.hot = new Map(); this.down = 0; this.up = 0; this.sug = []; this.cool = 0; this.hist = []; this.shift = false; this.clip = '';
    try { this.text = localStorage.kbtext || ''; this.notes = JSON.parse(localStorage.notes || '[]'); } catch { this.text = ''; this.notes = []; } this.suggest(); }
  keep() { try { localStorage.kbtext = this.text; localStorage.notes = JSON.stringify(this.notes.slice(-200)); } catch {} }
  place(c, yaw, gap = .2) { const q0 = qaxis([0, 1, 0], yaw), r = qrot(q0, [1, 0, 0]); this.halves = [-1, 1].map(s => ({ p: add(c, mul(r, s * gap / 2)), q: qmul(q0, qaxis([0, 1, 0], -s * .21)) })); this.mid = { p: add(c, qrot(q0, [0, .004, -.035])), q: q0 }; this.yaw = yaw; }
  show(on, c, yaw) { if (on == this.open) return; this.open = on; if (on && c) this.place(c, yaw); this.cool = .5; this.fing = {}; this.emit(on ? 'open' : 'close'); }
  local(h, p) { return qrot(qinv(h.q), sub(p, h.p)); }
  keyAt(side, l) { for (const k of HALF[side]) if (Math.abs(l[0] - k.x) < k.w * KP / 2 && Math.abs(l[2] - k.z) < KP / 2) return k; return null; }
  // is this fingertip over the keys or the word pills? Then it's typing, and nothing behind the keyboard should feel it
  over(p) { return this.open && !!p && (this.halves.some(h => { const l = this.local(h, p); return Math.abs(l[0]) < HW / 2 + .015 && Math.abs(l[2]) < HD / 2 + .015 && l[1] > -.05 && l[1] < .06; }) || this.sug.some((_, i) => len(sub(p, this.pill(i))) < .035)); }
  pill(i) { return add(this.mid.p, qrot(this.mid.q, [(i - 1) * .055, .06, -.03])); }
  suggest() { const m = this.text.match(/([a-zA-Z']+)$/), w = m ? m[1].toLowerCase() : ''; this.sug = w.length < 1 ? [] : [...new Set(WORDS.filter(x => x.startsWith(w) && x != w))].sort((a, b) => a.length - b.length).slice(0, 3); }
  press(c, at) { let t = this.text; const start = !t.trim() || /[.?!\n]\s*$/.test(t), was = t;
    if (c == 'Delete') t = t.slice(0, -1); else if (c == 'Shift') { this.shift = !this.shift; this.emit('key', c, at); return; } else if (c == 'Undo') { t = this.hist.pop() ?? t; this.text = t; this.suggest(); this.keep(); this.emit('key', c, at); return; }
    else if (c == 'Note') { if (t.trim()) { this.emit('sticky', t.trim()); t = ''; } else this.emit('empty'); } else if (c == 'Save' || c == 'Enter') { if (t.trim()) { this.notes.push({ text: t.trim(), at: Date.now() }); this.emit('save', t.trim()); t = ''; } else this.emit('empty'); }
    else if (c == 'Copy') { if (t.trim()) { this.clip = t; this.emit('copy'); } else this.emit('nocopy'); } else if (c == 'Paste') t += this.clip || ''; else if (c == 'Find') { this.emit('find'); return; } else if (c == 'Mix') t += (t && !/\s$/.test(t) ? ' ' : '') + 'Mix: '; else if (c == 'Measure') t += (t && !/\s$/.test(t) ? ' ' : '') + '__ cm';
    else if (c == ' ') t += ' '; else if (c.length == 1 && /[A-Z]/.test(c)) { t += start || this.shift ? c : c.toLowerCase(); this.shift = false; } else t += c;
    if (t != was) { this.hist.push(was); if (this.hist.length > 60) this.hist.shift(); } this.text = t.slice(-400); this.pulse = 1; this.suggest(); this.keep(); this.emit('key', c, at); }
  pick(i, at) { const w = this.sug[i]; if (!w) return; this.hist.push(this.text); if (this.hist.length > 60) this.hist.shift(); this.text = this.text.replace(/([a-zA-Z']+)$/, m => (m[0] == m[0].toUpperCase() ? w[0].toUpperCase() + w.slice(1) : w)) + ' '; this.suggest(); this.keep(); this.emit('key', 'word', at); }
  // inp: what the headset says about each hand (palm, facing, open); bones: the finger bones
  step(dt, inp, bones, head, yaw, busy) {
    this.k += ((this.open ? 1 : 0) - this.k) * (1 - Math.exp(-dt * 9)); this.cool -= dt; this.hot.clear(); this.pulse = Math.max(0, (this.pulse || 0) - dt * 3);
    const both = inp[0].ok && inp[1].ok && inp[0].n && inp[1].n && bones[0] && bones[1] && !busy, free = both || inp[0].ok && inp[1].ok && inp[0].n && inp[1].n && busy == 'menu';
    // both palms flat and facing down, held still: open under your hands. Both palms up: fold away
    // forgiving: palms only need to face mostly down, side by side at about the same height, and a flicker of tracking slows the count instead of restarting it
    const loose = h => !h.pinch && (h.open || !!h.ext && h.ext.filter(b => b > 1.3).length >= 3), flat = both && inp[0].n[1] < -.6 && inp[1].n[1] < -.6 && loose(inp[0]) && loose(inp[1]) && inp[0].palm && inp[1].palm, lvl = flat && Math.abs(inp[0].palm[1] - inp[1].palm[1]) < .12 && len(sub(inp[0].palm, inp[1].palm)) > .08 && len(sub(inp[0].palm, inp[1].palm)) < .6 && Math.max(inp[0].palm[1], inp[1].palm[1]) < head[1] - .12;
    if (lvl && !this.open && this.cool < 0) this.down += dt; else this.down = Math.max(0, this.down - dt * (both ? 1.5 : 4)); if (free && inp[0].n[1] > .75 && inp[1].n[1] > .75) this.up += dt; else this.up = 0;
    this.charge = this.open ? 0 : cl(this.down / .6); this.at = lvl ? [inp[0].palm, inp[1].palm] : this.at;
    if (!this.open && this.down > .6 && this.cool < 0) { this.down = 0; const tips = bones.flatMap(B => [8, 13, 18].map(i => B[i][1])), c = mul(tips.reduce((a, b) => add(a, b), [0, 0, 0]), 1 / tips.length); c[1] = Math.min(...tips.map(p => p[1])) - .012; this.show(true, c, yaw); this.gap = len(sub(inp[0].palm, inp[1].palm)); this.place(c, yaw, cl(this.gap, .14, .32)); }
    if (this.open && this.up > .6 && this.cool < 0) this.show(false);
    if (!this.open || this.k < .8) return;
    bones.forEach((B, hi) => { if (!B) return; [3, 8, 13, 18, 23].forEach((bi, fi) => { const tip = B[bi][1], id = hi * 5 + fi, f = this.fing[id] = this.fing[id] || { armed: false };
      let hit = null; for (let s = 0; s < 2; s++) { const l = this.local(this.halves[s], tip); if (Math.abs(l[0]) < HW / 2 + .01 && Math.abs(l[2]) < HD / 2 + .01 && l[1] > -.03 && l[1] < .045) { const k = this.keyAt(s, l); if (k) hit = { s, k, y: l[1], at: tip }; } }
      if (fi == 0 && hit && hit.k && hit.k.c != ' ' && hit.k.c != 'Shift') hit = null; // thumbs only press space and shift
      for (let i = 0; i < this.sug.length; i++) { const d = len(sub(tip, this.pill(i))), k = 'sug' + i, inside = d < .018; if (inside) this.hot.set(k, 1); if (inside && !(f.pill == i)) { f.pill = i; this.flashS = i; this.pick(i, tip); } else if (!inside && f.pill == i && d > .03) f.pill = -1; }
      if (!hit) { f.armed = true; return; } this.hot.set(hit.k || 'sug' + hit.i, Math.max(this.hot.get(hit.k || 'sug' + hit.i) || 0, cl(1 - hit.y / .04)));
      if (hit.y > .012) f.armed = true; else if (hit.y < 0 && f.armed) { f.armed = false; hit.k.flash = 1; this.press(hit.k.c, hit.at); } }); });
    for (const H of HALF) for (const k of H) if (k.flash) k.flash = Math.max(0, k.flash - dt * 5);
  }
}
