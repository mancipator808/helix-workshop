// The disc player floats at the hub's left. Pinch a cover to load its disc, pinch it again for that disc's next song, pinch the deck to pause or play. No drawing in here.
import { add, sub, len, mix, qid, qmul, qaxis, qrot, qinv, qmix, cl } from './math.js?v=50';
export const ALBUMS = [['night', 'Night Drive', 'rings'], ['focus', 'Focus', 'dots'], ['garage', 'Garage Mix', 'stripes'], ['late', 'Late Shift', 'sunset'], ['lab', 'Lab Hours', 'waves']];
export const SLEEVE = .1, DECK = .115, TILT = .5, SWAP = .7; // meters, meters, radians, seconds for a disc to fly onto the deck
export const PALM = { ring: .065, sweep: 2.4, card: .1267, w: .17, tall: .1058, bar: .1426, len: .1519, keys: .1135, gap: .0425 }; // the palm player, in meters from the middle of its disc. The volume ring runs this many radians each way from the top. The song bar is this long
const WAKE = 4.5; // seconds into the boot: the boards are up by then
const item = (kind, name, i) => ({ kind, name, i, p: [0, 0, 0], q: qid(), s: 1, v: [0, 0, 0], w: [0, 0, 0], by: [], hot: 0, rest: true, min: 1, max: 1 });
export class Disc {
  constructor(world, emit) {
    this.W = world; this.emit = emit; this.items = ALBUMS.map(([, name], i) => item('sleeve', name, i)); this.deck = item('deck', 'Disc player', 0); this.things = [...this.items, this.deck];
    this.cur = 3; try { const i = ALBUMS.findIndex(a => a[0] == localStorage.album); if (i >= 0) this.cur = i; } catch {}
    this.playing = false; this.time = 0; this.spin = 0; this.rate = 0; this.swap = null; this.u = 0; this.boot = 0; this.levels = null; this.songs = ALBUMS.map(() => []); this.track = 0; this.bad = new Set();
    this.vol = .8; try { const v = parseFloat(localStorage.vol); if (v >= 0 && v <= 1) this.vol = v; } catch {} this.drag = false; /* 'vol' or 'bar' while a fingertip has hold of one */ this.scrub = null; this.jump = null; this.over = false; this.turn = 0;
    // the player on your left palm: three buttons, placed from where the palm's anchor is
    const D = this, key = (id, x, run) => ({ id, tile: true, run, i: 0, hot: 0, press: 0, wait: 0, hw: .02, hh: .015, get at() { const m = D.W.anchor; return { p: add(m.p, qrot(m.q, [x, PALM.keys, 0])), q: m.q }; } });
    this.tiles = [key('mprev', -PALM.gap, () => this.prev()), key('mplay', 0, () => this.toggle()), key('mnext', PALM.gap, () => this.next())];
  }
  // where it floats: left of the boards, turned toward you
  get base() { const W = this.W; return { p: add(W.dock.p, qrot(W.dock.q, [-.65, .07, -.01])), q: qmul(W.dock.q, qaxis([0, 1, 0], .85)) }; }
  at(v) { const b = this.base; return add(b.p, qrot(b.q, v)); }
  get tilt() { return qmul(this.base.q, qaxis([1, 0, 0], TILT)); }
  spot(b) { if (b.kind == 'deck') return { p: this.base.p, q: this.tilt }; const x = b.i - (ALBUMS.length - 1) / 2; return { p: this.at([x * .11, .19, -.13 + .016 * x * x]), q: qmul(this.base.q, qaxis([0, 1, 0], -x * .15)) }; }
  get album() { return ALBUMS[this.cur]; }
  // your own songs on each disc (songs.js). A disc with none plays its built-in loop
  stock(all) { const was = this.song?.id; this.songs = ALBUMS.map(([id]) => all.filter(s => s.disc == id)); const i = this.songs[this.cur].findIndex(s => s.id == was); this.track = Math.max(0, i); if (i < 0) this.time = 0; }
  get list() { return this.songs[this.cur].filter(s => !this.bad.has(s.id)); }
  get song() { const s = this.songs[this.cur][this.track]; return s && !this.bad.has(s.id) ? s : this.list[0] || null; }
  // the next song on this disc, back to the first after the last
  skip() { const L = this.list, i = L.indexOf(this.song); if (!L.length) return; this.track = this.songs[this.cur].indexOf(L[(i + 1) % L.length]); this.top(); }
  // a song starts from its beginning
  top() { this.time = 0; this.jump = null; this.turn++; }
  // a file that stopped working is passed over until the page is reloaded
  spoil(s) { const i = this.songs[this.cur].indexOf(s); this.bad.add(s.id); this.top(); const L = this.songs[this.cur], n = L.length; for (let k = 1; k <= n; k++) if (!this.bad.has(L[(i + k) % n].id)) { this.track = (i + k) % n; break; } this.emit('bad', s); }
  // told every frame how far the boot has got. Going to sleep or starting over stops the music
  feed(boot, on) { if (!on || boot < this.boot) this.playing = false; this.boot = boot; const was = this.u; this.u = on ? Math.min(boot - WAKE, ((this.W.modT || 0) - .45) * 1.4) : 0; if (was <= 0 && this.u > 0 && this.W.mod == 'hub') this.emit('wake'); }
  get ready() { return this.u > 1.2; }
  load(i, from) { this.cur = i; this.track = 0; this.top(); this.swap = { t: 0, from: from || this.spot(this.items[i]).p }; this.playing = true; try { localStorage.album = this.album[0]; } catch {} this.emit('load', this.album); }
  toggle(on = !this.playing) { if (on == this.playing) return false; this.playing = on; this.emit(on ? 'play' : 'pause', this.album); return true; }
  next() { if (this.list.length < 2) return this.nextDisc(); this.skip(); this.playing = true; this.emit('song', this.song); }
  // back to the start of this song, or to the one before if it has only just begun
  prev() { const L = this.list, n = L.length; if (this.time > 3 && this.song) { this.top(); this.playing = true; return; } if (n < 2) { this.load((this.cur + ALBUMS.length - 1) % ALBUMS.length); return; } this.track = this.songs[this.cur].indexOf(L[(L.indexOf(this.song) + n - 1) % n]); this.top(); this.playing = true; this.emit('song', this.song); }
  setVol(v) { this.vol = cl(v); try { localStorage.vol = this.vol.toFixed(2); } catch {} }
  nudge(d) { const was = this.vol; this.setVol(Math.round((was + d) * 20) / 20); this.emit('level', this.vol == was ? d : 0); }
  // move to a moment in the song. music.js does the jump, or waits until you press play. It stops short of the very end, so letting go there doesn't skip the last note
  seek(t) { const s = this.song; if (!s?.secs) return false; this.time = this.jump = Math.max(0, Math.min(s.secs - 1, t)); return true; }
  hop(d) { if (!this.seek(this.time + d)) return false; this.emit('at', this.time); return true; }
  get shown() { return this.scrub ? this.scrub.t : this.time; }
  // a fingertip on the palm player. Pushed through from the front it takes hold of the volume ring or the song bar, so a hand reaching past changes nothing. Pulled back out, it lets go
  touch(dt) {
    const W = this.W, m = W.anchor, h = W.menu >= 0 && W.palm == 'music' && W.menuA > .6 && m ? W.hands[1 - W.menu] : null; if (h && this.drag && !h.ok && h.lost < .2) return; // a flicker of tracking doesn't let go
    if (!h || !h.ok || !h.tip || h.hold) { this.release(); this.z = null; this.over = false; return; }
    const l = qrot(qinv(m.q), sub(h.tip, m.p)), r = Math.hypot(l[0], l[1]), a = Math.atan2(l[0], l[1]), y = Math.abs(l[1] - PALM.bar), z = this.z, s = this.song, first = !this.drag; this.z = l[2];
    this.over = s?.secs > 0 && y < .012 && Math.abs(l[0]) < PALM.len / 2 + .008 && l[2] < .05 && l[2] > -.05;
    if (this.drag) { if (l[2] > .02 || l[2] < -.07 || (this.drag == 'vol' ? r < .025 || r > .12 : y > .03 || this.scrub.turn != this.turn)) { this.release(); return; } }
    else if (z != null && z > .004 && l[2] <= .004 && l[2] > -.05) { if (this.over) this.drag = 'bar'; else if (r > .046 && r < .082 && Math.abs(a) < PALM.sweep + .25) this.drag = 'vol'; }
    if (!this.drag || l[2] > .006) return; // on its way out, so the last spot it touched is the one that counts
    if (this.drag == 'vol') { const v = cl((a / PALM.sweep + 1) / 2), was = Math.round(this.vol * 10); if (!first && Math.abs(v - this.vol) > .4) return; /* sliding across the gap at the bottom doesn't jump from loud to silent */ this.setVol(v); if (first || Math.round(v * 10) != was) this.emit('tick', v); return; }
    // the bar: the time follows your finger, and the music jumps there when you hold still or let go
    const to = cl(l[0] / PALM.len + .5) * s.secs; if (first) { this.scrub = { t: to, at: to, still: 0, sent: null, turn: this.turn }; this.emit('tick'); }
    const b = this.scrub; b.t += (to - b.t) * (1 - Math.exp(-dt * 20)); if (Math.abs(b.t - b.at) > s.secs * .012) { b.at = b.t; b.still = 0; } else if ((b.still += dt) > .25 && (b.sent == null || Math.abs(b.t - b.sent) > s.secs * .012)) this.seek(b.sent = b.t);
  }
  release() { const b = this.scrub; this.scrub = null; this.drag = false; if (b && b.turn == this.turn && (b.sent == null || Math.abs(b.t - b.sent) > this.song?.secs * .012)) this.seek(b.t); }
  nextDisc() { this.load((this.cur + 1) % ALBUMS.length); }
  tidy() { for (const b of this.things) { for (const h of [...b.by]) this.W.drop(h, true); const s = this.spot(b); b.p = s.p; b.q = s.q; } }
  pick(h, see) { if (!this.ready) return; for (const b of this.items) { const l = len(sub(h.p, b.p)); if (l < .065) see(b, l - .03); } const d = qrot(qinv(this.tilt), sub(h.p, this.deck.p)); if (Math.hypot(d[0], d[2]) < DECK && Math.abs(d[1]) < .05) see(this.deck, Math.abs(d[1]) - .01); }
  aim(f) { if (this.ready) { for (const b of this.items) f(b, b.p, .045); f(this.deck, this.deck.p, .08); } }
  grabbed(b) { if (b == this.deck) this.toggle(); }
  drop(b) { b.v = [0, 0, 0]; b.w = [0, 0, 0]; b.rest = true; if (b != this.deck) { if (b.i == this.cur && this.playing && this.list.length > 1) this.next(); else this.load(b.i, b.p); } return true; }
  step(dt) {
    this.touch(dt);
    if (this.swap && (this.swap.t += dt) > SWAP) this.swap = null;
    if (this.playing && !this.swap) this.time += dt;
    this.rate += ((this.playing && !this.swap ? 2.4 : .15) - this.rate) * (1 - Math.exp(-dt * 2.5)); this.spin = (this.spin + this.rate * dt) % 6.28318;
    const k = cl(1 - Math.exp(-dt * 12)); for (const b of this.things) if (!b.by.length) { const s = this.spot(b), far = len(sub(b.p, s.p)) > .8; b.p = far ? s.p : mix(b.p, s.p, k); b.q = far ? s.q : qmix(b.q, s.q, k); }
  }
}
