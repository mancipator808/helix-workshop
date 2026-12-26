// Weapon upgrades: the parts you can swap on a weapon while it's up close. Three sockets on each one: a power cell, a charge coil and a lens.
// Parts are remembered for that weapon in that mount, so your left and right gauntlets can carry the same laser and feel different.
// This decides what goes where. upgradesdraw.js draws it, and arms.js reads what a part does. To add a part, add a line at the end of its own group's numbers.
import { cl, add, mul, sub, len, qmul, qrot, qaxis } from './math.js?v=78'; import { WEAPONS, MOUNTS, sm } from './arms.js?v=78'; import { FH } from './suit.js?v=78';
export const SOCKETS = [['Power', 'Bigger hits'], ['Charge', 'Fires sooner, and more often'], ['Color', 'The color of its light']];
// s: which socket. v: which part it is in that socket, 1 up. 0 is what the weapon came with
export const PARTS = [{ s: 0, v: 1, name: 'Heavy cell', does: 'Bigger hit' }, { s: 0, v: 2, name: 'Twin cell', does: 'Biggest hit' }, { s: 1, v: 1, name: 'Quick coil', does: 'Charges faster' }, { s: 1, v: 2, name: 'Rapid coil', does: 'Fastest charge' },
  ...[['Amber lens', [1, .66, .26]], ['Mint lens', [.36, .96, .6]], ['Violet lens', [.66, .42, 1]], ['Deep blue lens', [.2, .42, 1]], ['Clear lens', [.96, .98, 1]]].map(([name, col], i) => ({ s: 2, v: i + 1, name, col, does: '' }))];
export const partNo = (s, v) => PARTS.findIndex(p => p.s == s && p.v == v), lensOf = m => m?.[2] ? PARTS[partNo(2, m[2])].col : null;
export const CHARGE = [1, .62, .36], AGAIN = [1, .75, .55]; // how long each coil takes to charge, and how close together its shots come
const TOP = [2, 2, 5], FLY = .34;
export const soundMods = M => MOUNTS.map((m, i) => { const o = {}; if (M?.[i] && typeof M[i] == 'object') for (const w in M[i]) if (WEAPONS[w]?.at == m.at && Array.isArray(M[i][w])) o[w] = TOP.map((n, s) => { const v = M[i][w][s]; return Number.isInteger(v) && v > 0 && v <= n ? v : 0; }); return o; });
// where the sockets are on each weapon, in its own units: c the cell, k the coil and the size of its ring, l the lens and its size. flat ones lie facing out of the bay
const S = (cy, cz, ky, kz, kr, ly, lz, lr, x = {}) => ({ c: [0, cy, cz], k: [0, ky, kz], kr, l: [0, ly, lz], lr, ...x });
const SPOT = { laser: S(-.034, .023, .0225, .0142, .0128, .068, .0142, .0122), pulse: S(-.036, .018, .006, .0145, .016, .054, .0145, .0172), web: S(-.034, .0195, .018, .0125, .0106, .061, .0125, .0075), blade: S(-.034, .0175, -.006, .0135, .0148, .052, .012, .0128), buckler: S(-.036, .0088, 0, .0125, .0195, 0, .0235, .0135, { flat: 1 }),
  missiles: S(-.016, .052, -.05, .026, .0225, .024, .0605, .0085), rail: S(-.027, .0415, .004, .024, .0185, .0865, .024, .0098), flares: S(-.037, .0155, -.002, .008, [.031, .0165], .038, .0165, .0085), minigun: S(-.027, .0485, -.002, .026, .0215, .084, .026, .0145), drones: S(-.034, .0115, -.012, .006, [.036, .012], .038, .0125, .008),
  ion: S(-.036, .043, -.0155, .027, .0195, .086, .027, .0148), frost: S(-.024, .0285, .008, .0145, .0098, .0565, .0145, .0148), arc: S(-.022, .025, .0235, .0145, .0118, .0635, .0145, .0122),
  beam: S(-.001, .0285, 0, 0, .0275, .0125, 0, .0165, { chest: 1 }), shield: S(-.003, .03, -.004, 0, .0288, .0125, 0, .0142, { chest: 1 }), prism: S(-.003, .031, -.004, 0, .0298, .0168, 0, .0192, { chest: 1 }), nova: S(-.003, .0305, -.004, 0, .0288, .0165, 0, .0158, { chest: 1 }) };
const ID0 = [0, 0, 0, 1], OUT = qaxis([1, 0, 0], Math.PI / 2), ACROSS = qaxis([0, 0, 1], Math.PI / 2);
// one socket: where the part sits, how it's turned and how big, and where you'd take hold of it. e: how far the weapon has come apart, 0 to 1
export function place(id, s, e = 0) { const X = SPOT[id]; if (s == 0) { const p = add(X.c, [0, 0, .014 * e]); return { p, q: X.chest ? ACROSS : ID0, s: 1, at: add(p, [0, 0, .005]) }; } const q = X.flat ? OUT : ID0;
  if (s == 1) { const r = X.kr, k = 1 + .5 * e, R = Array.isArray(r) ? r : [r, r]; return { p: X.k, q, s: [R[0] * k, .012, R[1] * k], at: add(X.k, X.chest ? [-R[0] * k, 0, 0] : X.flat ? [R[0] * k, 0, 0] : [0, 0, R[1] * k]) }; } const p = add(X.l, mul(X.flat ? [0, 0, 1] : [0, 1, 0], .024 * e)); return { p, q, s: [X.lr, .012, X.lr], at: p }; }
export class Tuning {
  constructor(arms) { this.A = arms; this.on = false; this.k = 0; this.last = -1; this.fly = [null, null, null]; this.flash = [0, 0, 0]; this.gone = []; this.over = -1; this.plugs = [0, 1, 2].map(s => ({ id: 'plug' + s, name: 'Part', kind: 'plug', s: 1, slot: s, n: -1, p: [0, -9, 0], q: ID0, v: [0, 0, 0], w: [0, 0, 0], by: [], hot: 0, rest: true, min: 1, max: 1 })); }
  // the mount being worked on, or -1
  get i() { const A = this.A, i = A.solo; return this.on && i >= 0 && A.st.on[i] >= 0 && !A.sw[i] ? i : -1; }
  mods(i, w = this.A.st.on[i]) { return this.A.st.mods[i]?.[w] || [0, 0, 0]; }
  tuned(i, w) { return this.mods(i, w).some(Boolean); }
  get choices() { return this.A.U.choices.md; }
  // the rack: three columns where the weapons were
  spot(n) { const P = PARTS[n]; return this.A.U.rat([[-.24, -.352, -.45][P.s], .36 - .064 * (P.v - 1), .05 + .035 * P.s * P.s]); }
  // start on whatever is up close. With nothing up close it takes the one you're at, or the first that has a weapon
  open() { const A = this.A; if (!A.opening || A.busy) { A.emit('wait'); return 'busy'; } let i = A.solo; if (i < 0) { const h = MOUNTS.findIndex(m => m.k == A.U.hot); i = A.st.on[h] >= 0 ? h : [1, 0, 2, 3, 4].find(j => A.st.on[j] >= 0) ?? -1; if (i < 0) { A.emit('none'); return 'none'; } A.isolate(i, false, true); } if (A.st.on[i] < 0) { A.emit('tnempty'); return 'none'; } if (this.on) { A.emit('tnon'); return 'same'; } this.on = true; A.emit('tune', A.mounts[i]); return 'ok'; }
  close() { if (!this.on) return 'none'; const i = this.i; this.on = false; if (i >= 0) this.A.wideT[i] = 0; this.A.emit('tuned', this.A.mounts[Math.max(0, i)]); return 'ok'; }
  set(i, s, v) { const M = this.A.st.mods, w = this.A.st.on[i]; (M[i][w] = [...this.mods(i)])[s] = v; this.A.U.keep(); }
  // fit part n. from: where it is now, if it's in your hand
  fit(n, from) { const A = this.A, P = PARTS[n]; if (!P) return 'none'; if (A.busy) { A.emit('wait'); return 'busy'; } if (this.i < 0) { const r = this.open(); if (r != 'ok') return r; } const i = this.i, was = this.mods(i)[P.s]; if (i < 0) return 'none'; if (was == P.v) { A.emit('partsame', n); return 'same'; } if (was) this.toss(P.s, partNo(P.s, was)); this.set(i, P.s, P.v); this.fly[P.s] = { n, p: from || this.spot(n), t: 0 }; A.emit('part', n); return 'ok'; }
  toss(s, n, p = this.at(s)) { this.gone.push({ n, p, t: 0 }); }
  plain() { const i = this.i; if (i < 0) return 'none'; const m = this.mods(i); if (!m.some(Boolean)) return 'same'; m.forEach((v, s) => { if (v) this.toss(s, partNo(s, v)); }); this.A.st.mods[i][this.A.st.on[i]] = [0, 0, 0]; this.fly = [null, null, null]; this.A.U.keep(); this.A.emit('plain'); return 'ok'; }
  // a weapon moved from one side to the other takes its parts with it
  move(a, wa, b, wb) { const M = this.A.st.mods, x = M[a][wa], y = M[b][wa], z = M[b][wb]; if (wa == wb) { M[a][wa] = y || [0, 0, 0]; M[b][wa] = x || [0, 0, 0]; return; } M[b][wa] = x || [0, 0, 0]; if (wb >= 0) M[a][wb] = z || [0, 0, 0]; }
  // a socket in the room: where you'd take hold of it
  at(s) { const A = this.A, i = this.last, w = A.st.on[i]; if (w < 0 || i < 0) return [0, -9, 0]; const X = A.spot(i); return add(X.p, qrot(X.q, mul(place(WEAPONS[w].id, s, sm(this.k)).at, X.s))); }
  rise(i) { return i == this.last ? .03 * sm(this.k) : 0; } // meters it lifts clear of the slot
  held() { return this.i < 0 ? null : this.plugs.find(b => b.by.length) || this.choices.find(b => b.by.length && !(b.p0 && len(sub(b.p, b.p0)) < .03)) || null; }
  partOf(b) { return b.kind == 'plug' ? b.n : +b.id.slice(5); }
  near(b) { return len(sub(b.p, this.at(PARTS[this.partOf(b)].s))) < .1; }
  grabbed(b) { b.p0 = b.p; b.t0 = this.A.U.t; this.A.emit(b.kind == 'plug' ? 'unplug' : 'partlift', b); }
  dropped(b) { const A = this.A, n = this.partOf(b), near = this.near(b), i = this.i, tap = A.U.t - b.t0 < .45 && len(sub(b.p, b.p0)) < .04; if (i < 0 || n < 0) return; if (b.kind == 'plug') { if (near && !tap) { this.fly[b.slot] = { n, p: b.p, t: 0 }; return; } this.toss(b.slot, n, b.p); this.set(i, b.slot, 0); A.emit('partoff', b); return; } if (near) this.fit(n, b.p); else if (tap) this.fit(n); }
  settle() { this.on = false; this.k = 0; this.fly = [null, null, null]; this.gone = []; for (const b of this.plugs) { for (const x of [...b.by]) this.A.U.W.drop(x, true); b.p = [0, -9, 0]; } }
  step(dt) { const A = this.A, e = k => 1 - Math.exp(-dt * k); if (this.on && (A.solo < 0 || A.U.stage != 'arms')) this.on = false; const i = this.i; if (i >= 0) { if (this.last != i) { this.last = i; this.fly = [null, null, null]; this.k = 0; } A.shutIn[i] = 0; if (!A.fire) A.wideT[i] = 1; }
    const to = i >= 0 && !A.fire && A.zoom[i] > .8 && A.wide[i] > .6 ? 1 : 0; this.k += (to - this.k) * e(to ? 5 : 9); if (Math.abs(to - this.k) < .003) this.k = to; if (this.k == 0 && i < 0) this.last = -1;
    this.fly.forEach((f, s) => { this.flash[s] = Math.max(0, this.flash[s] - dt * 2.2); if (f && (f.t += dt / FLY) >= 1) { this.fly[s] = null; this.flash[s] = 1; A.emit('partin', { p: this.at(s) }); } }); for (const g of this.gone) g.t += dt * 1.9; this.gone = this.gone.filter(g => g.t < 1);
    for (const b of this.plugs) { const v = i >= 0 ? this.mods(i)[b.slot] : 0, has = i >= 0 && v > 0 && !this.fly[b.slot] && !A.fire && this.k > .6; if (b.by.length && has) continue; for (const x of [...b.by]) A.U.W.drop(x, true); b.rest = true; b.n = has ? partNo(b.slot, v) : -1; if (b.n >= 0) b.name = PARTS[b.n].name; b.p = has ? this.at(b.slot) : [0, -9, 0]; }
    const h = this.held(), o = h && this.near(h) ? PARTS[this.partOf(h)].s : -1; if (o >= 0 && o != this.over) A.emit('partnear', h); this.over = o; }
}
