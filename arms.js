// The suit's weapons: what there is, which mount holds what, and how a mount opens, lets go of one and takes the next.
// Gauntlets, shoulders and the chest each have a bay. A loadout says what goes in all five, and whatever you change is remembered in the loadout you're on.
// It's a light show. Nothing here fires anything. armsdraw.js draws it, and suit.js runs it.
import { cl, add, sub, mul, dot, cross, len, norm, mix, qmul, qrot, qaxis, qfrom, qmix, qinv, mat, mmul } from './math.js?v=71';
import { ARM, FH, PLATES } from './suit.js?v=71'; import { CRAFT, craftOf } from './craft.js?v=71';
export const KINDS = { sh: 'Shoulders', ch: 'Chest', ga: 'Gauntlets' };
export const WEAPONS = [{ id: 'missiles', name: 'Missiles', at: 'sh' }, { id: 'rail', name: 'Rail cannon', at: 'sh' }, { id: 'flares', name: 'Flares', at: 'sh' }, { id: 'beam', name: 'Core beam', at: 'ch' }, { id: 'shield', name: 'Shield', at: 'ch' }, { id: 'laser', name: 'Laser', at: 'ga' }, { id: 'pulse', name: 'Pulse', at: 'ga' }, { id: 'web', name: 'Web line', at: 'ga' },
  // the ones you make yourself (see craft.js). A save holds places in this list, so new ones go at the end
  ...['sh', 'ga', 'ga', 'ch'].map((at, i) => ({ id: CRAFT[i].id, name: CRAFT[i].name, at })),
  { id: 'minigun', name: 'Minigun', at: 'sh' }, { id: 'drones', name: 'Drones', at: 'sh' }, { id: 'blade', name: 'Light blade', at: 'ga' }, { id: 'buckler', name: 'Buckler', at: 'ga' }, { id: 'prism', name: 'Prism', at: 'ch' }];
export const BIG = { ga: 1.28, sh: 1.16, ch: 1.12 }; // how much bigger than drawn each kind sits on the suit
const W = id => WEAPONS.findIndex(w => w.id == id);
// the five mounts: which plate opens, what fits it, and which arm brings it. The chest needs no arm: its weapon rises from inside
export const MOUNTS = [{ k: 4, at: 'ga', name: 'Left gauntlet', arm: 0 }, { k: 5, at: 'ga', name: 'Right gauntlet', arm: 1 }, { k: 2, at: 'sh', name: 'Left shoulder', arm: 3 }, { k: 3, at: 'sh', name: 'Right shoulder', arm: 2 }, { k: 1, at: 'ch', name: 'Chest', arm: -1 }];
export const LOADOUTS = [['Assault', ['laser', 'laser', 'missiles', 'missiles', 'beam']], ['Scout', ['web', 'web', 'flares', 'flares', '']], ['Siege', ['pulse', 'pulse', 'rail', 'rail', 'shield']], ['Guardian', ['blade', 'buckler', 'drones', 'minigun', 'prism']]];
// which craftable weapon a place in the list is, or -1
export const craftNo = w => craftOf(WEAPONS[w]?.id);
// made: the weapons you've built. mix: the fluids that have come over from the lab and are waiting for their part
export const freshArms = () => ({ made: CRAFT.map(() => false), mix: CRAFT.map(() => false), cur: -1, off: false, on: MOUNTS.map(() => -1), sets: LOADOUTS.map(([, L]) => L.map(W)) });
// a save from an older version, or a damaged one, falls back to something that fits
export function soundArms(a) { const F = freshArms(); if (!a || typeof a != 'object') return F; const yes = L => CRAFT.map((c, i) => L?.[i] === true), made = yes(a.made), fits = (L, d) => MOUNTS.map((m, i) => { const w = L?.[i]; return w === -1 || WEAPONS[w]?.at == m.at && made[craftNo(w)] !== false ? w : d[i]; }); return { made, mix: yes(a.mix), cur: LOADOUTS[a.cur] ? a.cur : -1, off: a.off === true, on: fits(a.on, F.on), sets: F.sets.map((d, i) => fits(a.sets?.[i], d)) }; }
// how long a swap takes, in seconds, and the moments in it, 0 to 1: the bay is open, the old one is out, the new one is seated, and it's shut again
export const SWAP = 2.9, QUICK = 1.7, CUES = { open: .2, out: .44, seat: .78 }, FIRE = 4.4, BUILT = 3.6, MEET = 1.15, FLASH = 2.45; // building one: the part and the fluid meet, then it flashes into a weapon
export const GROW = { ga: .32, sh: .42, ch: .4 }; // how much bigger a mount gets when it's pulled wide open
export const REACH = .15, HALF = .45; // meters your hands move apart to open one all the way, and how far is far enough for it to stay open
export const LIFE = { laser: 1.5, pulse: .55, web: 1.1, missiles: 1.15, rail: .5, flares: 1.7, beam: 1.5, shield: 1.9, ion: 1.5, frost: 1.6, arc: .75, nova: 1.8, minigun: 1.5, drones: 2.9, blade: 2, buckler: 2.2, prism: 1.8 }; // seconds of light
export const CLOSE = { ga: 3.2, sh: 3.1, ch: 2.8 }; // how much bigger one gets when it comes out in front of you on its own
export const sm = u => { u = cl(u); return u * u * (3 - 2 * u); };
// turns y to face along d, then rolls until b points as near to up as it can
export function turnTo(d, b, up) { d = norm(d); const q = qfrom([0, 1, 0], d), y = qrot(q, b), u = norm(sub(up, mul(d, dot(up, d)))); return qmul(qaxis(d, Math.atan2(dot(cross(y, u), d), dot(y, u))), q); }
// the form's arm, from hanging at its side (0) to held out in front (1). up is the side of the forearm that opens
export function armPose(s, k) { const sh = [s * ARM.sh, ARM.shy, 0], el = add(sh, mul(norm(mix([s * .36, -.93, .03], [s * .62, -.78, -.16], k)), ARM.up)); return { sh, el, wr: add(el, mul(norm(mix([s * .2, -.96, .16], [s * .33, .16, .92], k)), ARM.fore)), up: mix([s * .9, 0, .42], [s * .3, 1, -.1], k), thumb: [-s * .975, 0, .217] }; }
const FWD = [0, Math.SQRT1_2, Math.SQRT1_2, 0]; // for the shoulders and chest: a weapon's own forward (y) to the suit's front, its top (z) to up
export class Arms {
  constructor(suit, emit) { this.U = suit; this.emit = emit; this.up = 0; this.sw = MOUNTS.map(() => null); this.gape = MOUNTS.map(() => 0); this.kick = MOUNTS.map(() => 0); this.wide = MOUNTS.map(() => 0); this.wideT = MOUNTS.map(() => 0); /* how far you've pulled each one open, and where it's heading */ this.solo = -1; this.zoom = MOUNTS.map(() => 0); this.held3 = null; /* the one that's out in front of you, how far out each is, and where your hands have it */ this.grip = MOUNTS.map(() => 1); this.shutIn = MOUNTS.map(() => 0); this.notch = MOUNTS.map(() => 0); this.whirl = 0; this.lid = 0; this.shots = []; this.fire = this.forge = null; this.sel = -1; /* the craftable one you're looking into */ this.cool = [0, 0]; this.trig = [true, true];
    this.mounts = MOUNTS.map((m, i) => ({ id: 'mount' + i, name: m.name, kind: 'weapon', i, gun: -1, p: [0, -9, 0], q: [0, 0, 0, 1], s: 1, v: [0, 0, 0], w: [0, 0, 0], by: [], hot: 0, rest: true, min: 1, max: 1 }));
    this.vials = CRAFT.map((x, c) => ({ id: 'vial' + c, name: x.fluid, kind: 'vial', c, p: null, q: [0, 0, 0, 1], s: 1, v: [0, 0, 0], w: [0, 0, 0], by: [], hot: 0, rest: true, min: 1, max: 1 })); }
  // the bottles that are here and can be picked up
  get bottles() { return this.U.trayOn && this.U.tray ? this.vials.filter(v => this.st.mix[v.c]) : []; }
  get st() { return this.U.st.arms; }
  get busy() { return this.sw.some(Boolean) || !!this.fire || !!this.forge; }
  get armed() { return this.st.on.some(w => w >= 0); }
  get live() { const U = this.U; return U.allOn && (U.stage == 'arms' || U.stage == 'wear') && !U.fitting && !U.carry; }
  want(i) { const S = this.st; return S.cur < 0 || S.off ? -1 : S.sets[S.cur][i]; }
  // ---------- pulling one wide open ----------
  // how far a mount is spread, 0 to 1: your hands, a weapon you're bringing near, or an arm at work, whichever wants it most
  spread(i) { const s = this.sw[i], g = this.gape[i]; let k = 0; if (s && s.t > 0) { const u = cl(s.t / s.len), top = s.p0 ? Math.max(.85, s.e0) : Math.max(.6, s.e0); k = u < CUES.open ? s.e0 + (top - s.e0) * sm(u / CUES.open) : u < CUES.seat ? top : 0; } else if (s) k = s.e0; return Math.max(this.wide[i], k, .8 * g); }
  // ---------- one on its own ----------
  // bring one off the suit and up close, open, several times its size. Whatever you pick then goes in that one alone, so each side can carry something different
  isolate(i, by) { if (!this.opening || this.busy) { this.emit('wait'); return 'busy'; } if (!this.U.st.plates[MOUNTS[i].k]) return 'none'; const was = this.solo; this.U.exT = 0; if (was == i && this.wideT[i]) return 'same'; this.wideT.forEach((w, j) => { if (j != i) this.wideT[j] = 0; }); this.solo = i; if (!by) { this.wideT[i] = 1; this.shutIn[i] = 0; } this.emit('solo', { i, was, by }); return 'ok'; }
  putBack() { const i = this.solo; if (i < 0) return 'none'; this.solo = -1; this.wideT[i] = 0; this.emit('back', this.mounts[i]); return 'ok'; }
  // the move from the suit to the air in front of you, as a matrix for the plates and a turn, a size and a shift for the weapon
  lift(i) { const z = sm(this.zoom[i]); if (z < .001) return null; const U = this.U, at = MOUNTS[i].at, s = i % 2 ? -1 : 1, B = this.seated(i), Q = qmul(U.base.q, at == 'ga' ? turnTo([.95 * s, 0, .3], [0, 0, 1], [0, .8, .6]) : at == 'sh' ? turnTo([.4 * s, 0, .92], [0, 0, 1], [0, 1, .25]) : turnTo([0, .2, .98], [0, 0, 1], [0, 1, 0])), k = 1 + (CLOSE[at] - 1) * z, r = qmix([0, 0, 0, 1], qmul(Q, qinv(B.q)), z), to = this.held3 && this.held3.i == i ? this.held3.p : this.spotUp(at), p = add(mix(B.p, to, z), [0, .03 * Math.sin(Math.PI * z), 0]); return { k, r, to: v => add(p, mul(qrot(r, sub(v, B.p)), k)), M: mmul(mat(p, r, k), mat(mul(B.p, -1), [0, 0, 0, 1])) }; }
  spotUp(at) { return this.U.rat([.03, at == 'ga' ? .26 : .25, .2]); }
  liftAt(k) { const i = MOUNTS.findIndex(m => m.k == k); return i < 0 ? null : this.lift(i); }
  get opening() { return this.live && this.U.stage == 'arms' && !this.fire && !this.forge; }
  // which mount two pinched hands are at: they start close together, one on either side of it
  between(a, c) { if (!this.opening || this.U.ex > .1) return -1; const m = mix(a, c, .5), d = len(sub(a, c)); let j = -1, best = 1; MOUNTS.forEach((M, i) => { if (!this.U.st.plates[M.k]) return; const w = this.wideT[i], p = this.mount(i).p, far = len(sub(m, p)) / (w ? .1 : .075); const big = 1 + 1.2 * this.zoom[i]; if (this.solo >= 0 && this.solo != i) return; if (d < (w ? .42 : .2) * big && far / big < best) { best = far / big; j = i; } }); return j; }
  widen(i, on, quiet) { if (on == !!this.wideT[i]) return; this.wideT[i] = on ? 1 : 0; this.shutIn[i] = 0; if (!quiet) this.emit(on ? 'wide' : 'narrow', this.mounts[i]); }
  // open or close a kind of mount: 'ga', 'sh', 'ch' or 'all'
  bays(at, on) { if (this.busy || !this.opening) { this.emit('wait'); return 'busy'; } const L = MOUNTS.map((m, i) => i).filter(i => (at == 'all' || MOUNTS[i].at == at) && this.U.st.plates[MOUNTS[i].k]), to = on ?? !L.some(i => this.wideT[i]); this.U.exT = 0; this.solo = -1; if (to) this.wideT.forEach((w, i) => { if (!L.includes(i)) this.wideT[i] = 0; }); if (L.every(i => !!this.wideT[i] == to)) { this.emit('already', { at, on: to }); return 'same'; } L.forEach(i => this.widen(i, to, true)); this.emit('bays', { at, on: to }); return 'ok'; }
  shutAll() { this.wideT.fill(0); this.solo = -1; }
  // held close, a weapon is drawn into line with its slot, so it's already straight when you let go
  magnet(b) { const j = this.near(b); if (j < 0) return null; const m = this.mount(j), hover = add(m.p, mul(MOUNTS[j].at == 'ch' ? m.d : m.up, .035 * FH * m.z)), k = sm((1 - len(sub(b.p, m.p)) / this.pullOf(j)) * 1.8); return { j, k, p: mix(b.p, hover, .8 * k), q: m.q, s: m.s }; }
  pullOf(i) { return .085 * (1 + .4 * this.spread(i)) * (1 + .6 * this.zoom[i]); }
  // where a mount is in the room: p is the floor of the bay, q turns a weapon's own axes (y forward, z out of the bay) to the room's. Pulled open, it grows and rises with the plates
  mount(i) { const T = this.seated(i, sm(this.spread(i))), X = this.lift(i); return X ? { s: T.s * X.k, z: X.k, p: X.to(T.p), q: qmul(X.r, T.q), up: qrot(X.r, T.up), d: qrot(X.r, T.d) } : T; }
  // the same, still on the suit. w: how far it's spread
  seated(i, w = 0) { const U = this.U, m = MOUNTS[i], b = U.body, off = qrot(b.q, mul(U.shift(m.k), FH)), K = 1 + GROW[m.at] * w; let p, q;
    if (m.at == 'ga') { const P = U.pose[i], d = norm(sub(P.wr, P.el)); q = turnTo(d, [0, 0, 1], P.up); p = add(add(P.el, mul(sub(P.wr, P.el), .47)), mul(qrot(q, [0, 0, 1]), (U.st.plates[m.k] == 'stock' ? .0365 : .044) * K + .012 * w)); }
    else if (m.at == 'sh') { const s = i == 2 ? 1 : -1; q = FWD; p = [s * (.122 + .007 * K + .04 * w), .812 + .036 * K + .02 * w, -.004]; } else { q = FWD; p = [0, .745, (U.st.plates[m.k] == 'stock' ? .083 : .1) + .03 * w]; }
    q = qmul(b.q, q); return { s: FH * BIG[m.at] * K, z: 1, p: add(U.at(p), off), q, up: qrot(q, m.at == 'ch' ? [0, 1, 0] : [0, 0, 1]), d: qrot(q, [0, 1, 0]) }; }
  // what a mount looks like now: how far open, which weapon, how far out of the bay (unit height), how solid, and where it is coming from
  state(i) { const w = this.st.on[i], m = MOUNTS[i], rest = x => x < 0 ? 0 : m.at == 'ga' ? .42 : 1, s = this.sw[i], held = this.mounts[i].by.length; if (!s) return { w: held ? -1 : w, open: Math.max(held ? 1 : rest(w), this.gape[i], sm(this.spread(i) * 2.5)), lift: 0, form: 1, flash: this.kick[i] };
    const u = cl(s.t / s.len), C = CUES, ch = m.at == 'ch', open = u < C.open ? rest(s.from) + (1 - rest(s.from)) * sm(u / C.open) : u < C.seat ? 1 : 1 + (rest(s.to) - 1) * sm((u - C.seat) / (1 - C.seat)), o = { open: Math.max(open, this.gape[i], sm(this.spread(i) * 2.5)), w: -1, lift: 0, form: 1, flash: this.kick[i] };
    if (u < C.out) { const v = cl((u - C.open) / (C.out - C.open)); o.w = s.from; o.lift = (ch ? -.05 : .12) * v * v; o.form = 1 - sm((v - .35) / .65); o.out = v; } else { const v = cl((u - C.out) / (C.seat - C.out)); o.w = s.to; o.lift = (ch ? -.06 : .14) * (1 - v ** 3); o.form = cl(v * 3); o.in = v; if (s.p0) { /* from your hand: over the slot first, then straight down into it */ const g = cl((v - .45) / .55); o.from = s.p0; o.k = sm(v / .45); o.lift = .045 * (1 - g ** 3); o.form = 1; } } return o; }
  // how far open a plate is, for the plates that open
  openAt(k) { const i = MOUNTS.findIndex(m => m.k == k); return i < 0 ? 0 : this.state(i).open; }
  spreadAt(k) { const i = MOUNTS.findIndex(m => m.k == k); return i < 0 ? 0 : this.spread(i); }
  // where the weapon itself is
  spot(i, o = this.state(i)) { const m = this.mount(i), p = add(m.p, mul(MOUNTS[i].at == 'ch' ? m.d : m.up, o.lift * FH * Math.min(m.z, 1.8))); return { ...m, p: o.from ? mix(o.from, p, o.k) : p }; }
  has(w) { return this.st.made[craftNo(w)] !== false; }
  // ---------- weapons you make ----------
  // how far its two halves have got. part: 'in' the room, 'done' printing, on its way through the Fabricator ('print'), or not started
  need(c) { const p = CRAFT[c].piece, W = this.U.W, F = W.fab, Q = this.U.queue || {}, has = L => !!L?.some(x => x.piece == p), j = F.job?.piece == p; return { part: has(Q.suit) ? 'in' : has(F.shelf) || j && F.job.prog >= 1 ? 'done' : j || has(Q.fab) || W.mfg.flights.some(f => f.piece == p) ? 'print' : '', mix: this.st.mix[c] }; }
  get opened() { return this.U.stage == 'arms' && this.sel >= 0 && !this.st.made[this.sel] ? this.sel : -1; }
  vialSpot(c) { const L = this.st.mix.map((x, i) => i).filter(i => this.st.mix[i]); return this.U.traySpot(this.U.tray.length + Math.max(0, L.indexOf(c))); }
  // where they come together: out in front of the suit, chest high
  get meet() { return this.U.rat([0, .29, .17]); }
  look(c, p) { const N = this.need(c); this.sel = c; if (N.part == 'in' && N.mix) return this.build(c, p); this.emit('need', { c, ...N }); return 'need'; }
  build(c, p) { const U = this.U, S = this.st, N = this.need(c); if (this.busy) { this.emit('wait'); return 'busy'; } if (S.made[c] || N.part != 'in' || !N.mix) return this.look(c); const b = U.tray.find(x => x.piece == CRAFT[c].piece), v = this.vials[c]; if (!b) return 'none'; const at = b.p, from = v.p || this.vialSpot(c); S.made[c] = true; S.mix[c] = false; for (const h of [...b.by, ...v.by]) U.W.drop(h, true); v.p = null; const Q = U.queue.suit, i = Q.indexOf(b.src);
    this.forge = { c, t: 0, piece: b.piece, p0: p || at, q0: b.q, s0: U.size(b), v0: from }; if (i >= 0) Q.splice(i, 1); U.exT = 0; this.shutAll(); U.sync(); U.keep(); this.emit('build', c); return 'ok'; }
  // choose what goes where. With no mount named, it goes in every one it fits
  put(w, i = -1, p0) { if (!this.has(w)) return this.look(craftNo(w), p0); this.sel = -1; const S = this.st, at = WEAPONS[w].at, L = MOUNTS.map((m, j) => j).filter(j => MOUNTS[j].at == at && (i < 0 || j == i)); if (S.cur < 0) S.cur = 0; if (!L.length) return 'none'; S.off = false; if (L.every(j => S.sets[S.cur][j] == w && S.on[j] == w)) { this.emit('same', w); return 'same'; } for (const j of L) { S.sets[S.cur][j] = w; if (p0) this.p0 = { j, p: p0 }; } this.U.keep(); this.emit('pick', w); return 'ok'; }
  load(n) { const S = this.st; if (S.cur == n && !S.off && S.on.every((w, i) => w == S.sets[n][i])) { this.emit('sameload', n); return 'same'; } S.cur = n; S.off = false; this.U.keep(); this.emit('load', n); return 'ok'; }
  bare() { const S = this.st; if (!this.armed) { this.emit('none'); return 'none'; } S.off = true; /* the loadout itself is kept */ this.U.keep(); this.emit('bare'); return 'ok'; }
  // back to how this loadout came
  stock() { const S = this.st; if (S.cur < 0) return 'none'; S.sets[S.cur] = freshArms().sets[S.cur]; S.off = false; this.U.keep(); this.emit('load', S.cur); return 'ok'; }
  gunOf(b) { return b.kind == 'weapon' ? b.gun : +b.id.slice(5); } // su:gw10 is the eleventh
  // the mount a weapon held here would drop into
  near(b) { const w = this.gunOf(b), at = this.has(w) && WEAPONS[w]?.at; let j = -1, bd = 1; MOUNTS.forEach((m, i) => { if (m.at != at || !this.U.st.plates[m.k] || this.solo >= 0 && this.solo != i) return; const d = len(sub(b.p, this.mount(i).p)) / this.pullOf(i); if (d < bd) { bd = d; j = i; } }); return j; }
  held() { return this.U.stage == 'arms' ? this.mounts.find(b => b.by.length) || this.U.choices.wp.find(b => b.by.length && !this.tapping(b)) : null; }
  tapping(b) { return b.p0 && len(sub(b.p, b.p0)) < .03; }
  grabbed(b) { b.p0 = b.p; b.t0 = this.U.t; b.gun = this.st.on[b.i]; this.emit('pull', b); }
  // let go of one near a mount and it snaps in. Pulled one off and let go in the air, it's gone from this loadout
  dropped(b) { const j = this.near(b), S = this.st; if (b.kind != 'weapon') { if (j >= 0) this.put(this.gunOf(b), j, this.magnet(b).p); else if (this.U.t - b.t0 < .45 && len(sub(b.p, b.p0)) < .06) this.U.act(b.id); return; }
    const w = b.gun, L = S.sets[S.cur]; if (this.tapping(b) && this.U.t - b.t0 < .6) { /* a quick pinch on it opens or closes its bay */ if (this.solo == b.i && this.wideT[b.i]) this.putBack(); else this.isolate(b.i); return; } S.on[b.i] = -1; this.p0 = { j: Math.max(0, j), p: this.magnet(b)?.p || b.p }; if (j == b.i || j < 0 && this.tapping(b)) { this.p0.j = b.i; this.sw[b.i] = null; } else if (j >= 0) { L[b.i] = L[j]; L[j] = w; this.emit('pick', w); } else { this.p0 = null; L[b.i] = -1; this.gone = { w, p: b.p, q: b.q, t: 0 }; if (this.solo == b.i) this.wideT[b.i] = 1; this.emit('off', w); } this.U.keep(); }
  // leaving the room, or the plates coming off: whatever was moving is simply done
  settle() { const S = this.st; for (let i = 0; i < 5; i++) if (this.sw[i] || this.U.allOn && S.cur >= 0) S.on[i] = this.want(i); this.sw = MOUNTS.map(() => null); this.p0 = this.gone = this.fire = this.forge = null; this.sel = -1; this.shots = []; for (const L of [this.gape, this.kick, this.wide, this.wideT, this.shutIn, this.notch, this.zoom]) L.fill(0); this.solo = -1; this.held3 = null; this.grip.fill(1); }
  test() { if (this.busy) { this.emit('wait'); return 'busy'; } if (!this.armed) { this.emit('none'); return 'none'; } this.fire = { t: 0 }; this.shutAll(); this.U.exT = 0; this.emit('fire'); return 'ok'; }
  // where a shot leaves from and where it goes. by: a mount on the form, or one of your own arms
  muzzle(s) { if (s.hand != null) { const h = this.U.W.hands[s.hand]; if (h.ok && h.wr && h.dir) s.last = { p: add(add(h.wr, mul(h.dir, -.02)), mul(h.n, -.055)), d: h.dir, up: mul(h.n, -1), z: 4.2 }; return s.last; } const m = this.spot(s.i), y = MOUNTS[s.i].at == 'ch' ? 0 : .016; return { p: add(add(m.p, mul(m.d, (MOUNTS[s.i].at == 'ga' ? .06 : .01) * m.s)), mul(m.up, y * m.s)), d: m.d, up: m.up, z: 1 }; }
  shoot(w, o) { const id = WEAPONS[w].id, s = { w, id, t: 0, life: LIFE[id], n: 0, ...o }; if (!this.muzzle(s)) return; this.shots.push(s); if (o.i != null) this.kick[o.i] = 1; this.emit('shot', { id, p: this.muzzle(s).p }); }
  step(dt) { const U = this.U, S = this.st, on = this.live, e = k => 1 - Math.exp(-dt * k);
    if (!on && (this.busy || this.p0)) this.settle(); if (on && U.stage == 'arms' && S.cur < 0) this.load(0);
    // the arms come up to show you the gauntlets
    const up = on && (U.stage == 'arms' || this.busy || S.cur >= 0 && MOUNTS.some((m, i) => S.on[i] != this.want(i))) ? 1 : 0; this.up += (up - this.up) * e(3.2); if (Math.abs(up - this.up) < .002) this.up = up; const k = sm(this.up); U.pose = [armPose(1, k), armPose(-1, k)];
    if (on && !this.fire && this.up > .5) MOUNTS.forEach((m, i) => { const to = this.want(i); if (this.sw[i] || S.on[i] == to || this.mounts[i].by.length) return; const from = S.on[i], hand = this.p0?.j == i ? this.p0.p : null; if (hand) this.p0 = null; this.sw[i] = { from: hand ? -1 : from, /* what was there has already faded out from under your hand */ to, e0: this.spread(i), p0: hand, len: hand ? QUICK : SWAP, t: hand ? CUES.open * QUICK : -(m.at == 'sh' ? .3 : m.at == 'ch' ? .6 : 0), did: 0 }; });
    // the bottles wait beside the printed parts. Bring a bottle and its part together, in your hands, and that starts it
    for (const v of this.vials) { if (!S.mix[v.c] || !U.trayOn) { for (const x of [...v.by]) U.W.drop(x, true); v.p = null; continue; } const s = add(this.vialSpot(v.c), [0, .004 * Math.sin(U.t * 1.5 + v.c), 0]); if (!v.p) v.p = s; if (!v.by.length) { v.p = mix(v.p, s, e(6)); v.q = U.base.q; }
      const b = U.tray.find(x => x.piece == CRAFT[v.c].piece); if (b?.p && U.stage == 'arms' && on && !this.busy && (b.by.length || v.by.length) && len(sub(b.p, v.p)) < .062) this.build(v.c); }
    // building one: they fly in, wind round each other, flash, and it goes straight to its mount
    if (this.forge) { const F = this.forge, was = F.t, hit = x => was < x && F.t >= x; F.t += dt; if (hit(MEET)) this.emit('meet'); if (hit(FLASH)) this.emit('born', F.c); if (F.t >= BUILT) { this.forge = null; this.emit('built', F.c); this.put(W(CRAFT[F.c].id), -1, this.meet); } }
    let done = false; this.sw.forEach((s, i) => { if (!s) return; const C = CUES, was = s.t; s.t += dt; const u = s.t / s.len, hit = (n, x) => { if (u >= x && s.did < n) { s.did = n; return true; } }; if (was <= 0 && s.t > 0) this.emit('bay', this.mounts[i]); if (s.from < 0 && u >= C.open && u < C.out) s.t = C.out * s.len; if (s.to < 0 && u >= C.out && u < C.seat) s.t = C.seat * s.len; if (hit(1, C.out)) { S.on[i] = -1; } if (hit(2, C.seat)) { this.wide[i] = Math.max(this.wide[i], s.p0 ? Math.max(.85, s.e0) : Math.max(.6, s.e0)); this.wideT[i] = s.to < 0 && this.solo == i ? 1 : 0; /* emptied while it's up close, it stays open for the next one */ if (s.to >= 0) { S.on[i] = s.to; this.kick[i] = 1; /* the clamps close first, then the armor folds back round it */ this.wideT[i] = this.wide[i]; this.shutIn[i] = .3; this.emit('seat', this.mounts[i]); } } if (u >= 1) { S.on[i] = s.to; this.sw[i] = null; done = true; this.emit('shut', this.mounts[i]); } }); if (done) { U.keep(); if (!this.sw.some(Boolean) && MOUNTS.every((m, i) => S.on[i] == this.want(i))) this.emit('ready', S.cur); }
    // carry one close and the bays that fit it open for it
    const h = this.held(), j = h ? this.near(h) : -1, at = h && this.has(this.gunOf(h)) && WEAPONS[this.gunOf(h)]?.at; this.at = j; MOUNTS.forEach((m, i) => { const to = h && m.at == at && (this.solo < 0 || this.solo == i) ? j == i ? 1 : .5 : 0; if (to == 1 && this.gape[i] < .55 && !(this.told == i)) { this.told = i; this.emit('gape', this.mounts[i]); } this.gape[i] += (to - this.gape[i]) * e(to ? 11 : 6); if (this.gape[i] < .004) this.gape[i] = 0; this.kick[i] = Math.max(0, this.kick[i] - dt * 2.4); }); if (j < 0) this.told = -1;
    // a bay you've pulled open stays that way until you push it shut or something locks into it
    const duo = U.duo?.bay ?? -1; if (!this.opening) this.solo = -1; this.zoom.forEach((z, i) => { const out = duo == i ? Math.max(U.duo.was0, this.wide[i]) : this.solo == i ? 1 : 0; z += (out - z) * e(duo == i ? 14 : 5); this.zoom[i] = Math.abs(out - z) < .002 ? out : z; }); { const H = this.held3, i = H ? H.i : -1; if (duo >= 0) { const D = U.duo, c = this.spotUp(MOUNTS[duo].at), m = mix(D.a.p, D.c.p, .5); this.held3 = { i: duo, p: mix(H?.i == duo ? H.p : c, mix(c, m, .6), e(12)) }; } else if (H) { const c = this.spotUp(MOUNTS[i].at); H.p = mix(H.p, c, e(5)); if (len(sub(H.p, c)) < .002) this.held3 = null; } } /* it stays between your hands while you pull, then settles in front of you */ this.whirl += dt * (this.shots.some(s => s.id == 'minigun') ? 26 : this.fire ? 9 : .4); MOUNTS.forEach((m, i) => { if (!this.opening && this.wideT[i]) this.wideT[i] = 0; if (this.shutIn[i] > 0 && (this.shutIn[i] -= dt) <= 0) { this.wideT[i] = 0; this.emit('fold', this.mounts[i]); } if (duo != i) { this.wide[i] += (this.wideT[i] - this.wide[i]) * e(this.wideT[i] ? 6 : 5); if (Math.abs(this.wideT[i] - this.wide[i]) < .003) this.wide[i] = this.wideT[i]; }
      const n = Math.floor(this.spread(i) * 4 + .02); if (n > this.notch[i] && !this.shutIn[i]) this.emit('notch', { p: this.mounts[i].p, i, n }); this.notch[i] = n; const w = this.state(i), in1 = w.w >= 0 && (w.in == null && w.out == null || w.in > .93); this.grip[i] += ((in1 ? 1 : 0) - this.grip[i]) * e(in1 ? 22 : 9); });
    for (const b of this.mounts) { const has = U.stage == 'arms' && on && !this.sw[b.i] && S.on[b.i] >= 0 && !this.fire; if (b.by.length) { if (has) continue; for (const x of [...b.by]) U.W.drop(x, true); } b.rest = true; if (has) { const m = this.mount(b.i); b.p = add(m.p, mul(m.up, .012 * FH * m.z)); b.q = m.q; b.gun = S.on[b.i]; } else b.p = [0, -9, 0]; }
    if (this.gone && (this.gone.t += dt) > .6) this.gone = null;
    // the covers on the missiles open when it's about to fire, and when you reach in
    this.lid += ((this.fire && this.fire.t > .3 && this.fire.t < 3.4 || U.hot == 2 || U.hot == 3 ? 1 : 0) - this.lid) * e(7);
    if (this.fire) { const F = this.fire, was = F.t; F.t += dt; if (this.up < .93) F.t = Math.min(F.t, .7); MOUNTS.forEach((m, i) => { const id = WEAPONS[S.on[i]]?.id, L = { laser: [1], pulse: [1, 1.5, 2], web: [1.1, 1.8], missiles: [1.5, 1.72, 1.94, 2.16, 2.38, 2.6], rail: [1.6, 2.3], flares: [1.7], beam: [2.7], shield: [2.5], ion: [1.6], frost: [1.05], arc: [1, 1.45, 1.9], nova: [2.5], minigun: [1.5], drones: [1.3], blade: [1], buckler: [1.7], prism: [2.4] }[id] || [], late = i % 2 * .11; L.forEach((x, n) => { if (was < x + late && F.t >= x + late) this.shoot(S.on[i], { i, n }); }); }); if (F.t >= FIRE) { this.fire = null; this.emit('fired'); } }
    // wearing it: curl your two middle fingers and your own gauntlet fires
    U.W.hands.forEach((x, n) => { this.cool[n] -= dt; const go = U.stage == 'wear' && U.st.worn && on && x.ok && x.trig && !x.pinch && !x.hold && U.W.menu != n && !U.W.paused; if (go && !this.trig[n] && this.cool[n] <= 0 && S.on[n] >= 0 && !this.sw[n]) { this.cool[n] = { laser: 1.2, frost: 1.5, blade: 1.8, buckler: 2 }[WEAPONS[S.on[n]].id] || .4; this.shoot(S.on[n], { hand: n }); } this.trig[n] = !x.ok || !!x.trig; });
    for (const s of this.shots) s.t += dt; this.shots = this.shots.filter(s => s.t < s.life); }
}
