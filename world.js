// Everything you can touch, and what happens when you do. No drawing in here, so it can be tested on its own.
import { cl, add, sub, mul, dot, len, norm, mix, qid, qmul, qinv, qnorm, qaxis, qrot, qmix, qfrom, qvec, cross } from './math.js?v=74';
import { Gadgets } from './gadgets.js?v=74'; import { Lab } from './lab.js?v=74'; import { TOOLS } from './station.js?v=74'; import { Hub } from './hub.js?v=74'; import { Disc } from './disc.js?v=74'; import { Fab } from './fab.js?v=74'; import { Suit } from './suit.js?v=74'; import { Vault } from './vault.js?v=74'; import { Mech } from './mech.js?v=74'; import { buildGauntlet, buildChest } from './pieces.js?v=74'; import { CORES } from './cores.js?v=74'; import { CRAFT } from './craft.js?v=74';
export const PIECES = [['mask', 'Mask'], ['gauntlet', 'Gauntlet'], ['chest', 'Chest plate'], ...CRAFT.map(c => [c.piece, c.part])]; import { Mfg, SPOT } from './mfg.js?v=74'; import { Shooter } from './shooter.js?v=74';
const body = (name, o = {}) => ({ name, p: [0, 0, 0], q: qid(), s: 1, v: [0, 0, 0], w: [0, 0, 0], by: [], far: false, min: .2, max: 8, hot: 0, ...o });
export const HARD = 1.8; // how fast your hand must be moving, in meters a second, for a throw to send something away
const btns = tile => ([id, label], i) => ({ id, label, i, tile, hot: 0, press: 0, wait: 0 });
export class World {
  constructor(parts, emit = () => {}) {
    this.emit = emit; this.t = 0; this.ex = 0; this.exT = 0; this.sq = 0; this.near = 9;
    this.mask = body('Mask', { docked: true }); this.dock = body('Dock', { min: 1, max: 1 }); this.helix = body('HELIX', { min: .5, max: 3 });
    this.lib = { mask: parts }; this.project = 'mask'; this.parts = []; this.desk = false;
    this.hands = [0, 1].map(id => ({ id, ok: false, pinch: false, was: false, hold: null, over: null, lost: 0 }));
    this.buttons = [['pull', 'Pull apart'], ['fit', 'Fit check'], ['stress', 'Pull test'], ['vers', 'Versions'], ['size', 'Real size'], ['tofab', 'Print it'], ['hub', 'Hub']].map(btns(false));
    this.labButtons = TOOLS.map(btns(false));
    this.labTiles = [['up', '‹ Back'], ['auto', 'Mix it for me'], ['recipe', 'Next recipe'], ['undo', 'Undo'], ['reset', 'Tidy up'], ['emptya', 'Empty A'], ['emptyb', 'Empty B']].map(btns(true));
    this.gunButtons = [['fire', 'Fire'], ['compare', 'Compare'], ['wear', 'Put on'], ['clean', 'Clean up'], ['hub', 'Hub']].map(btns(false));
    this.gunTiles = [['up', '‹ Back'], ['fire', 'Fire'], ['compare', 'Compare'], ['wear', 'Put on'], ['clean', 'Clean up'], ['scan', 'Scan room'], ['cnoz', 'Nozzles'], ['ccart', 'Cartridges']].map(btns(true));
    this.mfg = new Mfg(this, (e, b) => this.emit('mfg:' + e, b)); this.mod = 'mask'; this.load(); this.lab = new Lab(this, (e, b) => this.emit('lab:' + e, b)); this.gun = new Shooter(this, this.lab, (e, b) => this.emit('gun:' + e, b)); this.hub = new Hub(this, (e, b) => this.emit('hub:' + e, b)); this.fab = new Fab(this, (e, b) => this.emit('fab:' + e, b)); this.disc = new Disc(this, (e, b) => this.emit('disc:' + e, b)); this.suit = new Suit(this, (e, b) => this.emit('suit:' + e, b)); this.vault = new Vault(this, (e, b) => this.emit('vault:' + e, b)); this.gad = new Gadgets(this, (e, b) => this.emit('gad:' + e, b)); this.mech = new Mech(this, (e, b) => this.emit('mech:' + e, b));
    this.mechTiles = [['up', '‹ Back'], ['m:call', 'Bring the hand in'], ['m:fix', 'Fix it for me'], ['m:copy', 'Copy my hand'], ['m:fist', 'Fist or open'], ['m:turn', 'Turn it over'], ['m:thumb', 'Thumbs up'], ['m:back', 'Send it back'], ['m:again', 'Break it again']].map(btns(true));
    this.tiles = [['up', '‹ Back'], ['pull', 'Pull apart'], ['fit', 'Fit check'], ['stress', 'Pull test'], ['vers', 'Versions'], ['size', 'Real size'], ['tofab', 'Print it'], ['tosuit', 'To Suit maker'], ['back', 'Bring back'], ['reset', 'Reset']]
    this.hubTiles = [['up', '‹ Back'], ['back', 'Bring back']].map(btns(true));
    this.pages = { top: [['p:rooms', 'Rooms ›'], ['p:bench', 'This room ›'], ['p:tools', 'Tools ›'], ['p:settings', 'Settings ›'], ['lock', 'Anchor']], rooms: [['up', '‹ Back'], ['hub', 'Hub'], ['mask', 'Manufacturing'], ['lab', 'Web lab'], ['shoot', 'Shooter'], ['fab', 'Fabricator'], ['suit', 'Suit maker'], ['gad', 'Gadget bench'], ['mech', 'Mech bay']], tools: [['up', '‹ Back'], ['keys', 'Keyboard'], ['pen', 'Sketch'], ['pundo', 'Undo line'], ['sticky', 'Sticky note'], ['bp', 'Blueprint']], settings: [['up', '‹ Back'], ['sound', 'Sound'], ['hands', 'Scan hands'], ['practice', 'Practice'], ['dim', 'Dim room']] }; for (const k in this.pages) this.pages[k] = this.pages[k].map(btns(true)); this.page = null; this.hubButtons = [['sound', 'Sound']].map(btns(false)); this.fabButtons = [['fsend', 'To Suit maker'], ['hub', 'Hub']].map(btns(false)); this.fabTiles = [['up', '‹ Back'], ['fstart', 'Start print'], ['fpause', 'Pause'], ['fspeed', 'Speed'], ['fsend', 'To Suit maker'], ['back', 'Bring back']].map(btns(true)); this.suitTiles = [['up', '‹ Back'], ['sfabric', 'Fabric test'], ['sloom', 'Loom'], ['sfit', 'Fit plates'], ['spaint', 'Paint'], ['sarms', 'Weapons'], ['swear', 'Suit up'], ['sopen', 'Pull it open'], ['snew', 'Start over'], ['back', 'Bring back']].map(btns(true));
    this.tiles = this.tiles.map(btns(true)); this.gadButtons = [['hub', 'Hub']].map(btns(false)); this.gadTiles = [['up', '‹ Back'], ['gbuild', 'Build it'], ['gnext', 'Next gadget'], ['gtarget', 'Target'], ['greel', 'Reel it in'], ['gclear', 'Clear the room']].map(btns(true));
    this.menu = -1; this.palm = 'menu'; /* what the open palm shows: 'menu' on the right hand, 'music' on the left */ this.menuA = 0; this.known = false; this.clear = 0; this.clearT = 0; this.out = false; this.cur = null; this.off = false; this.paused = false; this.locked = false;
  }
  place(head, yaw) { // put the workshop in front of wherever you are facing
    const q = qaxis([0, 1, 0], yaw), f = qrot(q, [0, 0, -1]), r = qrot(q, [1, 0, 0]), base = [head[0], Math.max(.55, head[1] - .5), head[2]];
    Object.assign(this.dock, { p: add(base, mul(f, .56)), q, v: [0, 0, 0], w: [0, 0, 0] });
    Object.assign(this.helix, { p: this.helixSpot(), q, s: 1, v: [0, 0, 0], w: [0, 0, 0], st: null, glide: null });
    this.yaw = yaw; this.reset(true);
  }
  // things thrown hard fly off, then shrink into a dot beside the dock
  get things() { return this.bench ? this.mod == 'hub' ? [...this.hub.items, ...this.disc.things] : this.bench.items : [this.mask, ...this.parts, ...this.mfg.extra, ...this.fab.items]; } // only one module is out at a time
  get bench() { return this.mod == 'lab' ? this.lab : this.mod == 'shoot' ? this.gun : this.mod == 'hub' ? this.hub : this.mod == 'fab' ? this.fab : this.mod == 'gad' ? this.gad : this.mod == 'suit' ? this.vault.on ? this.vault : this.suit : this.mod == 'mech' ? this.mech : null; }
  owner(b) { return b.kind == 'print' ? this.fab : this.bench; } // finished prints can be picked up in Manufacturing too, where there's no bench
  get btnsNow() { return this.mod == 'lab' ? this.labButtons : this.mod == 'shoot' ? this.gunButtons : this.mod == 'hub' ? [...this.hubButtons, ...this.hub.go.filter(b => b.id)] : this.mod == 'fab' ? this.fabButtons : this.mod == 'gad' ? [...this.gadButtons, ...this.gad.panelBtns()] : this.mod == 'suit' ? (this.vault.on ? this.vault : this.suit).panelBtns() : this.mod == 'mech' ? this.mech.panelBtns() : this.buttons; }
  get tilesNow() { if (this.palm == 'music') return this.disc.tiles; if (!this.page) return this.pages.top; if (this.page != 'bench') return this.pages[this.page]; return this.mod == 'lab' ? this.labTiles : this.mod == 'shoot' ? this.gunTiles : this.mod == 'hub' ? this.hubTiles : this.mod == 'fab' ? this.fabTiles : this.mod == 'gad' ? this.gadTiles : this.mod == 'suit' ? this.suitTiles : this.mod == 'mech' ? this.mechTiles : this.tiles; }
  open(mod) { if (mod == this.mod) return; this.mfg.close(); for (const h of this.hands) { if (h.hold) this.drop(h, true); h.over = null; } this.exT = 0; this.gun.close(); this.gad.close(); this.mod = mod; this.modT = 0; if (mod == 'mask') this.mfg.enter(); if (mod == 'suit') this.vault.enter(); this.helix.glide = !this.helix.st; if (this.bench) { this.bench.tidy(true); this.bench.t = 0; } if (this.mod == 'mask') this.fab.tidy(); for (const b of [...this.btnsNow, ...Object.values(this.pages).flat(), ...this.tiles, ...this.labTiles, ...this.gunTiles, ...this.hubTiles, ...this.fabTiles, ...this.gadTiles, ...this.suitTiles, ...this.mechTiles]) b.wait = .9; this.menu = -1; this.menuA = 0; this.page = null; }
  // the piece on the manufacturing bench can be swapped for another
  piece(id) { if (!this.lib[id]) this.lib[id] = id.includes('/') ? this.mfg.part(id) : CORES[id] ? CORES[id]() : id == 'gauntlet' ? buildGauntlet() : buildChest(); return this.lib[id]; }
  setProject(id) { if (!PIECES.some(p => p[0] == id)) return false; for (const h of this.hands) if (h.hold) this.drop(h, true); this.mfg.close(); this.project = id; this.load(); this.sq = 0; Object.assign(this.mask, { name: PIECES.find(p => p[0] == id)[1], st: null, v: [0, 0, 0], w: [0, 0, 0], by: [] }); this.mfg.enter(); return true; }
  load() { this.parts = this.mfg.defs(this.project).map((d, i) => body(d.name, { d, i, loose: false, back: 0 })); this.chin = this.parts.find(p => p.name == 'Chin cup'); }
  get stashed() { return [this.helix, ...this.things].filter(b => b.st).sort((a, b) => a.st.n - b.st.n); }
  slot(b) { const i = this.stashed.indexOf(b); return add(this.dock.p, qrot(this.dock.q, [.25 + .06 * Math.floor(i / 5), .03, .1 - .06 * (i % 5)])); }
  toss(b, v) { if (b.st || b == this.dock || b.by.length) return false; if (b.d && !b.loose) { const w = this.home(b); Object.assign(b, { p: w.p, q: w.q, s: w.s, loose: true }); } b.back = 0; b.glide = null; if (b == this.mask) { b.docked = false; this.sizeT = 0; } const sp = len(v); b.v = mul(v, Math.min(1.25, 4 / (sp || 1))); b.w = [v[2] * 3, 0, -v[0] * 3]; b.st = { t: 0, s: b.grow || b.s, n: this.count = (this.count || 0) + 1 }; b.grow = 0; this.emit('toss', b); return true; }
  // anchored: something thrown hard goes back where it belongs instead of flying off
  keep(b) {
    b.v = [0, 0, 0]; b.w = [0, 0, 0];
    if (b == this.mask) b.docked = true;
    else if (b == this.helix) b.glide = true;
    else if (b.d) this.goHome(b);
    else if (b.kind) this.owner(b)?.rest?.(b);
    this.emit('kept', b);
  }
  unstash(b) { b.grow = b.st.s; b.st = null; b.v = [0, 0, 0]; b.w = [0, 0, 0]; }
  bring() { const L = this.stashed; for (const b of L) { this.unstash(b); if (b == this.mask) b.docked = true; else if (b == this.helix) b.glide = true; else if (b.kind) this.owner(b).rest(b); else this.goHome(b); } return L.length; }
  setClear(on) { const was = this.out; this.out = !!on; this.clearT = on ? 1 : 0; if (was != this.out) this.emit(on ? 'clear' : 'unclear', this.dock); }
  // pinch empty air with both hands and pull apart, like curtains: the workshop parts. Bring them together and it returns
  curtains() {
    if (this.mod == 'suit' && !this.out && !this.cur) { if (!this.vault.on) this.suit.air(); return; } if (this.mod == 'mask' && !this.out && !this.cur) { this.mfg.air(); return; } // in Manufacturing the same gesture opens the piece
    const [a, b] = this.hands, c = this.cur, d = a.p && b.p ? len(sub(a.p, b.p)) : 0;
    if (c) { if ([a, b].some(h => h.lost > .25 || h.ok && h.open > .09)) { this.cur = null; this.setClear(c.out ? c.k < .4 : c.k > .4); } else if (a.ok && b.ok) { c.k = cl(c.out ? Math.abs(d - c.d) / .22 : (d - c.d - .03) / .3); this.clearT = c.out ? 1 - c.k : c.k; } return; }
    if (this.off || this.locked && !this.out || !a.ok || !b.ok || !a.pinch || !b.pinch || this.menu >= 0 || Math.abs(a.pt - b.pt) > .4 || this.t - Math.max(a.pt, b.pt) > .25 || !this.out && d > .5) return;
    if ([a, b].some(h => h.hold && !h.gfar || h.over && !h.over.far && !h.hold)) return; // touching something means you want that thing
    for (const h of [b, a]) if (h.hold) { const o = h.hold; o.by = []; h.hold = null; for (const x of this.hands) if (x.hold == o) x.hold = null; } for (const h of [b, a]) if (h.undo) { Object.assign(h.undo.b, h.undo.was, { by: [] }); h.undo = null; }
    this.cur = { d, k: 0, out: this.out }; this.emit('curtain', this.dock);
  }
  // carry the whole workshop, just as you left it, to where you are now
  summon(head, yaw, force) { if (this.locked && !force) return false; const v = sub(this.dock.p, head), f = [-Math.sin(yaw), 0, -Math.cos(yaw)], l = Math.hypot(v[0], v[2]); if (!force && l < 1.2 && (v[0] * f[0] + v[2] * f[2]) / (l || 1) > .6) return false; const q = qaxis([0, 1, 0], yaw); this.carry(add([head[0], Math.max(.55, head[1] - .5), head[2]], mul(f, .56)), qmul(q, qinv(this.dock.q))); this.yaw = yaw; return true; }
  carry(to, dq) { const from = this.dock.p; for (const b of new Set([this.mask, this.helix, ...this.parts, this.dock, ...this.lab.items, ...this.gun.items, ...this.fab.items, ...this.things])) { b.p = add(to, qrot(dq, sub(b.p, from))); b.q = qnorm(qmul(dq, b.q)); b.v = [0, 0, 0]; b.w = [0, 0, 0]; } }
  // the headset's view was recentered, so every position now means somewhere else. T is where the new center sits in the old one, when the headset says.
  // Anchored, the workshop stays where it is in the room. Otherwise it comes with you, just as you left it
  recenter(head, yaw, T, notes) {
    for (const h of this.hands) { if (h.hold) this.drop(h, true); h.over = null; h.fresh = true; } this.menu = -1; this.cur = null; this.gun.ropes = []; this.gun.drops = []; this.gun.splats = []; this.gun.planes = []; this.gad.close();
    const iq = T && qinv(T.q), move = p => qrot(iq, sub(p, T.p)); if (T) for (const o of notes) { o.p = move(o.p); o.q = qnorm(qmul(iq, o.q)); }
    if (T && this.locked) { this.carry(move(this.dock.p), iq); const f = qrot(this.dock.q, [0, 0, -1]); this.yaw = Math.atan2(-f[0], -f[2]); } else { const p0 = this.dock.p, q0 = this.dock.q; this.summon(head, yaw, true); if (!T) { const dq = qmul(this.dock.q, qinv(q0)); for (const o of notes) { o.p = add(this.dock.p, qrot(dq, sub(o.p, p0))); o.q = qnorm(qmul(dq, o.q)); } } } // with nothing to go by, notes come along too
  }
  helixSpot() { return add(this.dock.p, qrot(this.dock.q, this.mod == 'mask' ? SPOT.helix : [1.12, .44, -.58])); } // set back to the right of the boards, out of reach. HELIX can't be grabbed
  reset(now) { this.mfg.close(); if (this.bench && !now) { this.clearT = 0; this.out = false; this.cur = null; this.bring(); this.helix.glide = true; if (this.helix.s != 1) this.helix.grow = 1; this.bench.tidy(); return; } if (now) this.mod = 'mask'; this.exT = 0; this.clearT = 0; this.out = false; this.cur = null; this.bring(); this.helix.glide = true; this.helix.v = [0, 0, 0]; this.helix.w = [0, 0, 0]; if (this.helix.s != 1) this.helix.grow = 1; if (now) { this.clear = 0; for (const b of [this.mask, this.helix, ...this.parts]) if (b.grow) { b.s = b.grow; b.grow = 0; } } for (const h of this.hands) if (h.hold) this.drop(h, true); for (const p of this.parts) if (p.loose) this.goHome(p); this.fab.tidy(); this.mask.docked = true; this.mask.v = [0, 0, 0]; this.mask.w = [0, 0, 0]; if (now) this.mfg.enter(); }
  seat() { return this.mfg.seat(qmul(this.dock.q, qaxis([0, 1, 0], this.mfg.yaw(.38 * Math.sin(this.sway || 0))))); }
  home(p) { const m = this.mask, s = m.s; return this.mfg.home(p, { p: add(m.p, qrot(m.q, mul(p.d.off, this.ex * s))), q: m.q, s }); }
  pose(p) { return p.loose ? p : this.home(p); }
  goHome(p) { p.grow = 0; p.back = 1; p.from = { p: p.p, q: p.q, s: p.s }; p.v = [0, 0, 0]; p.w = [0, 0, 0]; }
  btn(b) { if (b.at) return b.at; if (b.panel != null) return this.hub.goAt(b.panel); if (b.tile) { const m = this.anchor; return { p: add(m.p, qrot(m.q, [(b.i % 2 - .5) * .09, ((Math.ceil(this.tilesNow.length / 2) - 1) / 2 - (b.i >> 1)) * .05, 0])), q: m.q }; } const c = (this.btnsNow.filter(x => x.panel == null).length - 1) / 2; const a = (b.i - c) * .34, q = qmul(this.dock.q, qmul(qaxis([0, 1, 0], -a * .28), qaxis([1, 0, 0], -.75))); return { p: add(this.dock.p, qrot(this.dock.q, [(b.i - c) * .09, -.005, .225 - Math.abs(b.i - c) * .007])), q }; }
  tap(b) { if (b.wait > 0) return; b.wait = .6; b.press = 1; if (b.run) return b.run(); if (b.tile && b.id == this.mod) b = this.pages.top.find(x => x.id == 'p:bench'); /* picking the room you're already in shows what you can do there */ if (this.mod == 'mask' && this.mfg.act(b.id)) return; if (b.id == 'up' || b.id.startsWith('p:')) { this.page = b.id == 'up' ? null : b.id.slice(2); for (const t of this.tilesNow) { t.wait = .5; t.press = 0; } this.emit('button', b.id); return; } const L = this.lab; let r; if (b.id == 'lock') { this.locked = !this.locked; this.emit('anchor', this.locked); return; }
    if (b.id == 'lab' || b.id == 'mask' || b.id == 'shoot' || b.id == 'hub' || b.id == 'fab' || b.id == 'suit' || b.id == 'gad' || b.id == 'mech') this.open(b.id); else if (this.mod == 'gad' && !['sound', 'back', 'reset'].includes(b.id)) r = this.gad.act(b.id); else if (this.mod == 'mech' && b.id.startsWith('m:')) r = this.mech.act(b.id.slice(2)); else if (this.mod == 'fab' && b.id != 'sound' && b.id != 'back') r = this.fab.act(b.id); else if (this.mod == 'suit' && b.id != 'sound' && b.id != 'back') r = this.vault.on ? this.vault.ask(b.id) : this.suit.act(b.id); else if (this.mod == 'shoot' && b.id != 'sound') r = this.gun.act(b.id); else if (this.mod == 'lab' && L.room.owns(b.id)) r = L.room.act(b.id); else if (b.id == 'check') r = L.check(); else if (b.id == 'example') L.example(); else if (b.id == 'undo') r = L.undo(); else if (b.id == 'emptya' || b.id == 'emptyb') r = L.empty(b.id == 'emptya' ? 0 : 1); this.emit('button', b.id, r); if (b.id == 'pull') { this.exT = this.exT ? 0 : 1; if (!this.exT) for (const p of this.parts) if (p.loose && !p.by.length) this.goHome(p); } else if (b.id == 'size') this.sizeT = 1; else if (b.id == 'reset') this.reset(); else if (b.id == 'back') { this.bring(); this.fab.tidy(); this.setClear(false); } }
  // what is this hand touching, pointing at, or (for finished prints) reaching toward while you look at it?
  pick(h) {
    const k = this.aimed(h); if (this.mod != 'mask' && this.mod != 'fab' || this.paused || this.cur || this.menu == h.id || k && (!k.far || k.btn)) return k;
    const s = this.fab.seen(h, this.eye, this.look); if (!s || k && k.o == s.b) return k;
    // pointing right at something else wins, unless you're looking at the print and not at that
    if (k) { const v = sub(k.c, this.eye), g = Math.acos(cl(dot(v, this.look) / (len(v) || 1), -1, 1)), w = sub(s.b.p, this.eye), gb = Math.acos(cl(dot(w, this.look) / (len(w) || 1), -1, 1)); if (g < gb + .1) return k; }
    return { o: s.b, d: s.d, far: true, c: s.b.p };
  }
  // closing your whole hand works for finished prints too, not only a pinch: around one, or reaching out toward the one you're looking at
  clutch(h, n) {
    const x = n.ext, bend = x ? (x[0] + x[1] + x[2]) / 3 : 9, shut = n.fist !== false && !!x && (h.fist ? bend < 1.58 : bend < 1.44 && Math.max(x[0], x[1], x[2]) < 1.52); // fingertips drawn in toward the palm. It takes a clear opening to let go
    if (h.hold) return h.fist && shut; if (!shut || this.mod != 'mask' && this.mod != 'fab') return false; if (h.fist) return true; const p = n.palm || n.p, near = this.fab.items.some(b => !b.by.length && Math.min(this.fab.gap(b, n.p), this.fab.gap(b, p)) < .06);
    const o = h.over?.o; return near || o?.kind == 'print' && h.aim > .1 && this.t - (h.let ?? -9) > 1 /* not the follow-through of a throw */ && !!this.eye && len(sub(n.p, this.eye)) > .42 && (this.fab.seen({ p: n.p, ray: n.ray }, this.eye, this.look)?.reach ?? 9) < .35;
  }
  aimed(h) {
    if (this.paused || this.cur || this.menu == h.id) return null; let best = null; const lab = this.bench, near = this.mask.st || lab, parts = lab ? [] : this.parts; for (const b of this.stashed) if (b.st.t > 1) { const l = len(sub(h.p, b.p)); if (l < .075 && (!best || l < best.d)) best = { o: b, d: l - .05, far: false }; } if (best) return best; const see = (o, d, part) => { if (!best || d < best.d) best = { o, d, part, far: false }; }; const big = this.mfg.big;
    if (lab) lab.pick(h, see); else { this.mfg.pick(h, see); this.fab.pick(h, see); }
    for (const p of parts) { if (p.st || near && !p.loose || this.mfg.vis(p) < .5) continue; const w = this.pose(p), l = mul(qrot(qinv(w.q), sub(h.p, w.p)), 1 / w.s); if (len(sub(l, p.d.c)) > .26) continue; let d = 9; for (const c of p.d.pts) { const x = c[0] - l[0], y = c[1] - l[1], z = c[2] - l[2], e = x * x + y * y + z * z; if (e < d) d = e; } d = Math.sqrt(d) * w.s; if (d > (big ? .1 : .1 * Math.max(1, Math.sqrt(w.s)))) continue; const whole = (big || !p.d.small) && !p.loose && this.ex < .5; see(whole ? this.mask : p, d - (p.d.small ? .014 : 0), p); }
    if (!near) { const l = len(sub(h.p, this.mask.p)); if (l < (big ? .11 : .085) * this.mask.s && this.ex < .5) see(this.mask, .03); }
    { const l = qrot(qinv(this.dock.q), sub(h.p, this.dock.p)), r = Math.hypot(l[0], l[2]); if (!this.locked && Math.abs(l[1]) < .04 && r < .2 && r > .08) see(this.dock, .03 + Math.abs(l[1])); }
    // close misses still count, but a pointing grab needs a moment of steady aim
    if (best && best.d > .05 && h.ray && h.ray.d && best.d > .085) best = null; if (best || !h.ray) return best;
    let a = .13; const aim = (o, c, r, part) => { const v = sub(c, h.ray.o), l = len(v); if (l < .25) return; const g = Math.acos(cl(dot(v, h.ray.d) / l, -1, 1)) - Math.atan(r / l) * .7; if (g < a) { a = g; best = { o, d: l, part, far: true, c }; } };
    for (const b of this.live) { if (b.tile) continue; const p = this.btn(b).p; const v = sub(p, h.ray.o), l = len(v), g = Math.acos(cl(dot(v, h.ray.d) / l, -1, 1)); if (l > .2 && g < .045) return { o: b, btn: true, far: true, c: p, d: l }; }
    for (const b of this.stashed) if (b.st.t > 1) aim(b, b.p, .02); if (lab) lab.aim(aim); else { this.mfg.aim(aim); this.fab.aim(aim); } for (const p of parts) if (!p.st && this.mfg.vis(p) > .5 && (p.loose || this.ex > .5 && !near)) { const w = this.pose(p); aim(p, add(w.p, qrot(w.q, mul(p.d.c, w.s))), (big ? .03 : .04) * w.s, p); }
    if (this.ex < .5 && !near) aim(this.mask, this.mask.p, .1 * this.mask.s); if (big && !best) { a = .3; aim(this.mask, this.mask.p, .1 * this.mask.s); } if (!this.locked) aim(this.dock, this.dock.p, .08); return best;
  }
  get strip() { return this.mod == 'mask' || this.mod == 'fab' || this.mod == 'lab' || this.mod == 'gad' ? this.desk : !this.known; } // the row of buttons under the dock goes once you know the palm menu. Manufacturing, the Fabricator and the web lab never show it in the headset: their controls sit on the things themselves
  get live() { const L = this.paused ? [] : this.strip ? this.btnsNow : this.btnsNow.filter(b => b.panel != null); /* buttons drawn on a panel or board always work */ return [...(this.cards ? this.cards.mix(L) : L), ...(this.paused ? [] : [...this.mfg.btns, ...this.fab.btns]), ...(this.paused ? [] : this.lab.room.btns), ...(this.menu >= 0 && this.menuA > .6 ? this.tilesNow : [])]; }
  grab(h, k) {
    if (k.btn) { this.tap(k.o); return; } if (k.o.gone) return; /* it left for the Fabricator, or the scrap bin, just as you closed your hand */ let b = k.o; const o2 = this.hands[1 - h.id], part = x => x.d && !x.loose, whole = !k.far && !this.mask.st; h.gt = this.t; h.att = part(b);
    if (this.mfg.big && part(b) && !k.far && o2?.hold == this.mask) b = this.mask;
    // both hands closing on the mask together means stretch it, even if one landed on a small piece
    if (whole && o2 && o2.hold && !o2.gfar && this.t - o2.gt < .25 && (b == this.mask || h.att) && (o2.hold == this.mask || o2.att)) { const x = o2.hold; b = this.mask; if (x != b) { x.by = []; x.loose = false; o2.hold = b; o2.lp = o2.p; o2.lq = o2.q; b.by = [o2]; b.docked = false; } }
    const was = b.st; h.gfar = k.far; h.pk = [0, 0, 0]; h.undo = k.far && !b.by.length ? { b, was: { ...b } } : null; if (was) this.unstash(b); b.glide = null;
    if (b.d && !b.loose) { const w = this.home(b); Object.assign(b, { p: w.p, q: w.q, s: w.s, loose: true }); } b.back = 0; b.rest = false; if (b.kind) this.owner(b).grabbed?.(b); if (b.kind == 'goo') { b.p = h.p; b.q = h.q; b.s = 1; b.top = 0; } if (b == this.mask) b.docked = false;
    b.v = [0, 0, 0]; b.w = [0, 0, 0]; b.far = k.far; b.off = false; if (b.d) this.mfg.took(b); if (b.by.length > 1) return; b.by.push(h); h.hold = b; h.part = k.part; h.lp = h.p; h.lq = h.q; if (b == this.mask || b.d) this.sizeT = 0; this.two = null; this.emit(was ? 'unstash' : b.by.length > 1 ? 'two' : 'grab', b);
  }
  drop(h, quiet) {
    const b = h.hold, pk = h.pk || [0, 0, 0]; h.let = this.t; h.undo = null; h.hold = null; b.by = b.by.filter(x => x != h); b.two = null; if (b.by.length) { b.by[0].lp = b.by[0].p; b.by[0].lq = b.by[0].q; return; } b.far = false; if (b.rail) return; if (b == this.mask && this.mod == 'mask' && !this.practice) { /* it always settles back over the pad */ this.last = len(pk); b.docked = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; if (!quiet) this.emit(this.mfg.big ? 'turned' : 'dock', b); return; }
    const sp = len(b.v); if (sp < .14) b.v = [0, 0, 0]; else if (sp > 2.6) b.v = mul(b.v, 2.6 / sp); if (len(b.w) < .5) b.w = [0, 0, 0]; if (quiet) return; this.last = len(pk); if (this.practice && this.last > HARD) this.emit('hard', b); if (b.d && !this.practice && (this.mfg.flick(b, pk) || this.mfg.scrap(b))) return; if (this.locked && this.last > HARD && b != this.dock && !['goo', 'sleeve', 'print', 'gadget', 'gpart'].includes(b.kind)) { this.keep(b); return; }
    if (b.kind && this.owner(b).drop(b, this.last, HARD, h)) return; if (b.rest) return; if (b.d && this.mod == 'mask' && this.last > HARD && !this.practice) { this.goHome(b); this.emit('kept', b); return; } /* a part thrown anywhere else goes back to its place */ if (this.last > HARD && b != this.dock) { this.toss(b, pk); return; }
    if (b.d && !this.mask.st) { const w = this.home(b); if (len(sub(add(b.p, qrot(b.q, mul(b.d.c, b.s))), this.mfg.center({ ...b, loose: false }))) < .055 * Math.max(1, w.s * .5) && sp < .8) { this.goHome(b); this.emit('click', b); return; } }
    if (b == this.mask && sp < .6) { const d = this.seat(); if (len(sub(b.p, d.p)) < .11) { b.docked = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; this.emit('dock', b); return; } }
    this.emit(sp > .9 ? 'throw' : 'drop', b);
  }
  step(dt, hands, head, look) {
    this.eye = head; this.look = look; dt = Math.min(.05, dt); this.t += dt; this.near = 9; const e = k => 1 - Math.exp(-dt * k);
    this.clear += (this.clearT - this.clear) * e(this.cur ? 20 : 6); if (Math.abs(this.clearT - this.clear) < .004) this.clear = this.clearT; this.menuA += ((this.menu >= 0 ? 1 : 0) - this.menuA) * e(14); if (this.menu < 0) this.page = null;
    if (this.menu >= 0 && hands[this.menu]?.palm && head) { const c = hands[this.menu].palm, to = this.palm == 'music' ? add(add(c, [0, .15, 0]), mul(norm(sub(head, c)), .04)) : add(c, [0, .085 + .025 * Math.ceil(this.tilesNow.length / 2), 0]), v = sub(head, to), q = qmul(qaxis([0, 1, 0], Math.atan2(v[0], v[2])), qaxis([1, 0, 0], -Math.atan2(v[1], Math.hypot(v[0], v[2])) * .8)), o = hands[1 - this.menu], poke = o && o.ok && o.tip && this.anchor && len(sub(o.tip, this.anchor.p)) < (this.palm == 'music' ? .21 : .18), k = e(poke ? 3 : 14); this.anchor = this.anchor && this.menuA > .1 ? { p: mix(this.anchor.p, to, k), q: qmix(this.anchor.q, q, k) } : { p: to, q }; }
    this.hands.forEach((h, i) => { let n = hands[i]; if (n && n.ok) { h.fist = this.clutch(h, n); if (h.fist && !n.pinch) n = { ...n, pinch: true }; } else if (!h.hold) h.fist = false;
      if (!n || !n.ok) { h.lost += dt; h.ok = false; if (h.lost > (h.hold && len(h.pk || [0, 0, 0]) > HARD ? .1 : .3)) { if (h.hold) this.drop(h); h.was = false; h.over = null; h.fresh = true; } return; } // a short tracking loss does not drop things
      const jump = h.fresh !== false || h.lost > .05; h.lost = 0; h.ok = true; h.fresh = false; const k = jump ? 1 : e(30); if (jump || !h.p) { h.p = n.p; h.q = n.q; h.lp = n.p; h.lq = n.q; h.tip0 = n.tip; } else { h.p = mix(h.p, n.p, k); h.q = qmix(h.q, n.q, k); }
      if (jump) { h.raw = n.p; h.v = h.pk = [0, 0, 0]; } else if (dt > 0) { h.v = mix(h.v, mul(sub(n.p, h.raw), 1 / dt), e(40)); h.raw = n.p; if (len(h.v) > len(h.pk)) { h.pk = h.v; h.pkt = this.t; } else if (this.t - h.pkt > .12) h.pk = mul(h.pk, Math.exp(-dt * 14)); } if (n.pinch && !h.was) h.pt = this.t;
      h.tip = n.tip; h.ray = n.ray; h.wr = n.wr || h.wr; h.dir = n.dir || h.dir; h.n = n.n || h.n; h.tipd = n.tipd || h.tipd; h.trig = !!n.trig; h.ext = n.ext; h.pinch = n.pinch; this.near = Math.min(this.near, len(sub(h.p, this.mask.p)), len(sub(h.p, this.dock.p)));
      if (h.pinch) h.open = 0; else h.open = (h.open || 0) + dt; if (h.pinch && !h.was) h.early = .28; else h.early = Math.max(0, (h.early || 0) - dt); if (!h.pinch) h.early = 0;
      if (!h.hold) { const at = this.menu >= 0 && n.tip && len(sub(n.tip, this.anchor.p)) < (this.palm == 'music' ? .21 : .17); let o = at ? null : this.pick(h); if (at || this.paused || this.cur) h.over = null; const L = h.over; if (L && (!o || o.far && !L.far) && (h.keep = (h.keep || 0) - dt) > 0) o = L; else if (o) h.keep = .18; // hold on to the last target through a wobble
        h.aim = o && L && o.o == L.o ? (h.aim || 0) + dt : 0; if (o && !o.far && (!L || L.o != o.o)) this.emit('touch', o.o); h.over = o; if (h.early > 0 && o && (!o.far || h.aim > .1)) { h.early = 0; this.grab(h, o); } }
      else if (!h.pinch && h.open > .075) this.drop(h); h.was = h.pinch; // one flickering frame does not let go
      if (n.tip && !h.hold && i != this.menu) for (const b of this.live) { const w = this.btn(b), iq = qinv(w.q), l = qrot(iq, sub(n.tip, w.p)), l0 = qrot(iq, sub(h.tip0 || n.tip, w.p)), on = Math.abs(l[0]) < (w.hw || b.hw || .042) && Math.abs(l[1]) < (w.hh || b.hh || .022); if (on && l[2] < .05 && l[2] > -.03) b.hot = 1; if (on && l0[2] > .004 && l[2] <= .004 && l[2] > -.05) { this.tap(b); break; } /* one press, one button: a tap can swap the page, which would slide another button under the same finger */ } h.tip0 = n.tip; });
    this.curtains();
    for (const b of [...this.btnsNow, ...this.tilesNow]) { b.wait -= dt; b.hot = Math.max(0, b.hot - dt * 6); b.press = Math.max(0, b.press - dt * 4); if (this.hands.some(h => h.ok && h.over && h.over.o == b)) b.hot = 1; }
    this.modT = (this.modT || 0) + dt; const all = [this.helix, this.dock, ...this.things];
    for (const b of all) { if (!b.by.length) continue; const p0 = b.p, q0 = b.q;
      if (b == this.mask && b.by.length == 1 && this.mfg.turn(b, e, dt)) {}
      else if (b.by.length == 1) { const h = b.by[0], dq = qmul(h.q, qinv(h.lq)); b.p = add(h.p, qrot(dq, sub(b.p, h.lp))); b.q = qnorm(qmul(dq, b.q));
        if (b.far) { const c = b.d ? add(b.p, qrot(b.q, mul(b.d.c, b.s))) : b.p, v = sub(h.p, c), l = len(v), stop = b == this.mask ? .1 * b.s : b == this.helix ? .12 : b == this.dock ? .16 : .02; if (l > stop + .01) b.p = add(b.p, mul(v, (1 - stop / l) * e(8))); else b.far = false; } }
      else if (b == this.mask && this.mfg.pull2(b)) {}
      else { const [a, c] = b.by, v0 = sub(c.lp, a.lp), v1 = sub(c.p, a.p), m0 = mul(add(a.lp, c.lp), .5), m1 = mul(add(a.p, c.p), .5), f = len(v0) > .02 && len(v1) > .02, dq = f ? qfrom(v0, v1) : qid(), ax = norm(v1), tw = h => dot(qvec(qmul(h.q, qinv(h.lq))), ax), full = qmul(qaxis(ax, (tw(a) + tw(c)) / 2), dq); let k = f ? len(v1) / len(v0) : 1; const s = cl(b.s * k, b.min, b.max); k = s / b.s; b.s = s; b.p = add(m1, mul(qrot(full, sub(b.p, m0)), k)); b.q = qnorm(qmul(full, b.q)); }
      if (dt > 0 && b.by.every(h => h.ok && !h.open)) { b.v = mix(b.v, mul(sub(b.p, p0), 1 / dt), e(18)); b.w = mix(b.w, mul(qvec(qmul(b.q, qinv(q0))), 1 / dt), e(18)); }
      for (const h of b.by) { h.lp = h.p; h.lq = h.q; }
    }
    for (const h of this.hands) if (!h.hold) { h.lp = h.p; h.lq = h.q; }
    if (this.dock.by.length == 1) { const f = qrot(this.dock.q, [0, 0, -1]); this.dock.q = qmix(this.dock.q, qaxis([0, 1, 0], Math.atan2(-f[0], -f[2])), e(6)); } // the dock stays level
    if (this.near > .3 && this.mask.docked) this.sway = (this.sway || 0) + dt * .45;
    const hx = this.helix; if (hx.st) this.unstash(hx); for (const h of [...hx.by]) this.drop(h, true); if (!hx.glide && len(sub(hx.p, this.helixSpot())) > .01) hx.glide = true; // HELIX stays put beside the dock
    for (const b of all) { if (b.grow) { if (b.by.length > 1) b.grow = 0; else { const s = b.s + (b.grow - b.s) * e(9), k = s - b.s; if (b.d) b.p = sub(b.p, qrot(b.q, mul(b.d.c, k))); b.s = s; if (Math.abs(b.grow - s) < .004) { b.s = b.grow; b.grow = 0; } } }
      if (b.glide) { b.p = mix(b.p, this.helixSpot(), e(6)); b.q = qmix(b.q, this.dock.q, e(6)); if (len(sub(b.p, this.helixSpot())) < .004) b.glide = null; }
      if (b.st) { b.st.t += dt; const k = cl((b.st.t - .42) / .3); b.s += (b.st.s * .06 - b.s) * e(10) * k; if (k) { b.v = mul(b.v, Math.exp(-dt * 12 * k)); const to = this.slot(b), off = b.d ? qrot(b.q, mul(b.d.c, b.s)) : [0, 0, 0]; b.p = mix(b.p, sub(to, off), e(9) * k); if (b.st.t > 1.05 && !b.st.in) { b.st.in = 1; this.emit('stash', b); } } } }
    for (const b of all) { if (b.by.length || b.back || b.glide || b.rest || b.kind == 'goo' || b == this.mask && b.docked || b.d && !b.loose) continue; b.p = add(b.p, mul(b.v, dt)); const w = len(b.w); if (w > .01) b.q = qnorm(qmul(qaxis(mul(b.w, 1 / w), w * dt), b.q)); b.v = mul(b.v, Math.exp(-dt * 1.7)); b.w = mul(b.w, Math.exp(-dt * 1.3));
      if (head) { const v = sub(b.p, head), l = len(v); if (l > 2) b.v = add(b.v, mul(v, -dt * 3 * (l - 2) / l)); } if (b.p[1] < .15) { b.p[1] += (.15 - b.p[1]) * e(6); b.v[1] = Math.max(0, b.v[1]); } }
    if (this.mask.st) this.sizeT = 0; if (this.sizeT) { const g = this.mfg.sizeTo; this.mask.s += (g - this.mask.s) * e(4); for (const p of this.parts) if (p.loose && !p.st) p.s += (1 - p.s) * e(7); if (Math.abs(this.mask.s - g) < .004) { this.mask.s = g; this.sizeT = 0; } }
    if (this.mask.docked && !this.mask.by.length) { const d = this.seat(); this.mask.p = mix(this.mask.p, d.p, e(9)); this.mask.q = qmix(this.mask.q, d.q, e(9)); }
    this.ex += (this.exT - this.ex) * e(5); if (Math.abs(this.exT - this.ex) < .001) this.ex = this.exT;
    for (const p of this.parts) if (p.back) { p.back -= dt * 3.2; const w = this.home(p), k = 1 - Math.max(0, p.back), z = k * k * (3 - 2 * k); if (p.back <= 0) { p.back = 0; p.loose = false; this.emit('lock', p); } else { p.p = mix(p.from.p, w.p, z); p.q = qmix(p.from.q, w.q, z); p.s = p.from.s + (w.s - p.from.s) * z; } }
    // pulling the chin cup down works the eyelids, just like opening your jaw
    let j = 0; const c = this.chin || {}; if (c.loose && this.ex < .1 && !this.mfg.big) { const w = this.home(c), d = mul(qrot(qinv(w.q), sub(c.p, w.p)), 1 / w.s); if (len(d) < .075) j = cl(-d[1] / .026); } this.sq += (j - this.sq) * e(16);
    if (this.mod == 'lab') this.lab.step(dt); if (this.mod == 'shoot') this.gun.step(dt); if (this.mod == 'hub') this.hub.step(dt); if (this.mod == 'gad') this.gad.step(dt, head); this.fab.step(dt); this.mfg.step(dt, head); this.disc.step(dt); if (this.mod == 'suit') { this.vault.step(dt, hands, head); if (!this.vault.on) this.suit.step(dt, head); } if (this.mod == 'mech') this.mech.step(dt, head);
    for (const b of all) { const on = b.by.length || this.hands.some(h => h.ok && !h.hold && h.over && h.over.o == b); b.hot += ((on ? 1 : 0) - b.hot) * e(12); }
  }
}
