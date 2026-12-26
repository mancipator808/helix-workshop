// "What can I say?": a strip of cards along the front of the dock. Each card is a real command: say it, or tap it.
import { add, cl, qaxis, qmul, qrot } from './math.js?v=73'; import { ICE, panelBg } from './draw.js?v=73'; import { closest, parse } from './voice.js?v=73';
import { CRAFT } from './craft.js?v=73';
const NAME = { hub: 'Hub', mask: 'Manufacturing', lab: 'Web lab', shoot: 'Shooter', fab: 'Fabricator', suit: 'Suit maker', holo: 'Hologram table' }, STAY = 20;
// What to show in each room, six to a page: [what you say, what it does, why it is a good one right now]. The third is only there when it is.
// A new room adds a line here, and its phrases in voice.js.
const ROOM = {
  hub: (W, S) => { const F = W.fab.state, n = S.queue.fab.length; return [['Web lab', 'Go there'], ['Shooter range', 'Go there'], ['Manufacturing', 'Go there'], ['Suit maker', 'Go there'], ['Hologram table', 'Go there'], ['Fabricator', 'Go there', F == 'ready' ? 'Print is ready' : F == 'idle' && n ? n + ' waiting' : ''], ['Make a note', 'Sticky note'], ['Catch me up', 'Status'], ['Play music', 'Disc player'], ['Next song', 'Disc player'], ['Rewind the song', 'Back 15 seconds'], ['Next disc', 'Disc player'], ['Stop music', 'Disc player']]; },
  mask: W => [W.exT ? ['Put it together', 'Close it up', 'It is in pieces'] : ['Pull it apart', 'See the parts'], ['Measure it', 'Fit check'], ['Strength test', 'Pull test'], ['Show versions', 'Older ones'], ['Print this', 'Fabricator'], ['Real size', 'Scale'],
    ...CRAFT.filter((c, i) => c.piece != W.project && !W.suit.gear.st.made[i]).map(c => ['Show the ' + c.part.toLowerCase(), 'Weapon part']), ...[['gauntlet', 'Show the gauntlet'], ['chest', 'Show the chest plate'], ['mask', 'Show the mask']].filter(x => x[0] != W.project).map(x => [x[1], 'On the bench']), ['Tidy up', 'Reset']],
  lab: W => { const L = W.lab, own = CRAFT.filter((c, i) => !W.suit.gear.st.made[i] && !W.suit.gear.st.mix[i]).map(c => ['Mix the ' + c.fluid.toLowerCase(), c.name]), P = L.room.pads, full = L.beakers.map(b => b.v0.vol > .5), any = k => P.some((p, i) => full[i] && p[k] > .01), lumps = any('lumps'), air = any('air');
    return [...(L.room.makes >= 0 && L.room.mixed && !L.room.gotIt ? [['Bottle it', 'For the suit', 'It is ready']] : []), ['Mix it for me', 'Whole recipe', !full[0] && !full[1] ? 'Beakers are empty' : ''], ['Next ingredient', 'Scale'], ['Start stirring', 'Stirrer', lumps ? 'Lumps in the mix' : ''], ['Spin out the air', 'Centrifuge', air && !lumps ? 'Air in the mix' : ''], ['Check my mix', 'Test it', full[0] && !lumps && !air && !L.result ? 'Not tested yet' : ''], L.room.mode ? ['Lab mode off', 'Back to the bench'] : ['Lab mode', 'Scan ring'],
      ['Heat it up', 'Hot plate'], ['How thick is it', 'Probe'], ['Next recipe', 'Recipes'], ['Undo that', 'Last pour'], ['Empty first beaker', 'Beaker A'], ['Empty second beaker', 'Beaker B'], ...own]; },
  shoot: W => { const G = W.gun, mix = !!G.fluids()[0]; return [['Fire', 'One shot', mix && !G.ropes.length ? 'Mix is loaded' : ''], ['Compare nozzles', 'Rank them'], ['Show the nozzles', 'Shelf'], ['Show the cartridges', 'Shelf'], ['Clean up', 'Clear the webs', G.ropes.length ? 'Webs are up' : ''], mix ? ['Put on shooter', 'Wear it'] : ['Web lab', 'Make a mix', 'No mix loaded'], ['Spinning nozzle', 'Six twisted strands'], ['Scan the room', 'Find the walls']]; },
  fab: (W, S) => { const F = W.fab, st = F.state, n = S.queue.fab.length; return [st == 'paused' ? ['Keep printing', 'Resume', 'Print is paused'] : st == 'printing' ? ['Pause the print', 'Hold it'] : ['Start printing', n ? 'Next in the queue' : 'Nothing queued', st == 'idle' && n ? n + ' waiting' : ''], ['How is the print', 'Progress', st == 'printing' ? Math.floor(F.job.prog * 100) + '% done' : ''], F.fast ? ['Real time', 'Print speed'] : ['Print faster', 'Preview speed'], ['Manufacturing', 'Go there', st == 'idle' && !n ? 'Send a part over' : ''], ['Catch me up', 'Status'], ['Take me home', 'Hub']]; },
  holo: W => { const H = W.holo, o = H.on && H.on.st != 'down' && H.on, L = H.list, own = L.filter(x => x.kind == 'weapon' && x.own !== false && x.id != o?.plan?.id); return [...(o ? [H.exT > .5 ? ['Put it together', 'Close it up', 'It is in pieces'] : ['Pull it apart', 'See the parts'], [H.real ? 'Make it giant' : 'Real size', 'Scale'], ['Next one', 'Swap it'], ['Clear the table', 'Take it down']] : []), ...(L[0].id == 'yours' && o?.plan.id != 'yours' ? [['Show my suit', 'As it is now']] : []), ['Show the web shooter', 'Gadget'], ...own.slice(0, 6).map(x => ['Show the ' + x.name.toLowerCase(), 'Weapon']), ['Show the gauntlet', 'Part'], ['Take me home', 'Hub']]; },
  // the suit maker's cards follow the station you are at, then list the other stations
  suit: W => { if (W.vault.on) return [['Open the vault', 'Skip the scan', 'Locked'], ['Take me home', 'Hub']]; const U = W.suit, S = U.st, left = ['graphite', 'ripstop', 'mesh'].findIndex((x, i) => !S.tested[i]), done = S.sw >= 0 && S.tested[S.sw] && left < 0, busy = U.stage == 'fabric' && U.test.i >= 0 && U.test.i < 4;
    const here = { fabric: [...['graphite', 'ripstop', 'mesh'].map((x, i) => ['Test ' + x, 'Swatch', i == left && !busy ? 'Not tested yet' : '']), ['Use this fabric', 'Send to loom', done ? 'All three tested' : '']],
      loom: [...(S.woven ? [] : [U.paused ? ['Resume', 'Keep weaving', 'Loom is paused'] : ['Pause', 'Stop the loom']]), ['Twill weave', 'Pattern'], ['Plain weave', 'Pattern'], ['Ripstop weave', 'Pattern']],
      fit: [['Strider', 'Colourway'], ['Ridgeback', 'Colourway'], ['Tidewater', 'Colourway'], ['Lantern', 'Colourway'], ['Refit the plates', 'Off, then on'], U.exT ? ['Put it together', 'Close the suit'] : ['Pull it apart', 'Open the suit']],
      paint: [['Paint the plates white', 'Plates'], ['Paint the trim orange', 'Trim'], ['Paint the fabric green', 'Fabric'], ['Undo that', 'Last coat'], ['Keep it', 'Go to weapons']],
      arms: [...['Assault', 'Scout', 'Siege', 'Guardian'].map((x, i) => [x, 'Loadout', '']).filter((x, i) => i != S.arms.cur), ['Test fire', 'Light show', U.gear.armed ? 'Weapons are in' : ''], ...[['Missiles', 0], ['Rail cannon', 1], ['Flares', 2], ['Core beam', 3], ['Shield', 4], ['Laser', 5], ['Pulse', 6], ['Web line', 7], ['Minigun', 12], ['Drones', 13], ['Light blade', 14], ['Buckler', 15], ['Prism', 16], ...CRAFT.map((c, i) => [c.name, 8 + i])].filter(x => !S.arms.on.includes(x[1])).map(x => { const own = CRAFT.findIndex(c => c.name == x[0]), N = own >= 0 && !U.gear.has(x[1]) && U.gear.need(own); return N ? [x[0], 'Make it', N.part == 'in' && N.mix ? 'Ready to build' : ''] : [x[0], 'Fit it']; }), ...(U.gear.wideT.some(Boolean) ? [['Close the bays', 'Fold it shut']] : [['Left gauntlet', 'Up close'], ['Right gauntlet', 'Up close'], ['Left shoulder', 'Up close'], ['Right shoulder', 'Up close'], ['Chest up close', 'On its own'], ['Open the bays', 'All five']]), ['Weapons off', 'Empty the mounts']],
      wear: [S.worn ? ['Take the suit off', 'Back on the form'] : ['Suit up', 'Wear it', 'Suit is off'], ...(U.gear.armed ? [['Test fire', 'Light show'], ['Next loadout', 'Swap weapons']] : []), ['Make it default', 'Save the suit'], ['Strider', 'Colourway'], ['Ridgeback', 'Colourway']] }[U.stage];
    const go = [['Fabric test', 'fabric'], ['Go to the loom', 'loom', S.yarn && !S.woven ? 'Loom is next' : ''], ['Fit the plates', 'fit', S.woven && !U.allOn ? 'Undersuit is done' : ''], ['Open the paint booth', 'paint'], ['Weapons', 'arms', U.allOn && !U.gear.armed ? 'Nothing fitted yet' : ''], ['Suit up', 'wear', U.allOn && !S.worn ? 'Plates are on' : '']].filter(x => x[1] != U.stage && U.open(x[1])).map(([t, , why]) => [t, 'Station', why || '']); return [...go.filter(x => x[2]), ...here, ...go.filter(x => !x[2]), ['Take me home', 'Hub']]; },
};
const REST = [
  ['Anywhere', [['Make a note', 'Sticky note'], ['Read my notes', 'Newest one'], ['Open the keyboard', 'Type'], ['Pick up the pen', 'Sketch'], ['Open a blueprint', 'New sheet'], ['What time is it', 'Clock']]],
  ['The workshop', [['Come here', 'Bring it to you'], ['Dim the lights', 'Darker room'], ['Lights up', 'Brighter room'], ['Lock it in place', 'Anchor'], ['Hide everything', 'Clear the room'], ['Go to sleep', 'Power down']]],
];
export class Strip {
  constructor(W, S, run) { Object.assign(this, { W, S, run, on: false, a: 0, t: 0, left: 0, page: 0, btns: [], head: '' }); }
  pages() { const m = this.W.mod, L = ROOM[m]?.(this.W, this.S) || [], P = []; for (let i = 0; i < L.length; i += 6) P.push([NAME[m], L.slice(i, i + 6)]); return [...P, ...REST]; }
  show(page = 0) {
    const P = this.pages(); this.page = page % P.length; const [head, L] = P[this.page], best = L.findIndex(c => c[2]); this.head = head; this.on = true; this.t = 0; this.left = STAY; this.mod = this.W.mod;
    this.btns = L.map(([text, sub, why], i) => ({ id: 'say:' + text, i, text, sub: i == best ? why : sub, best: i == best, panel: 'say', hot: 0, press: 0, wait: .5, run: () => { this.left = .35; this.run(parse(text), text); } }));
    for (const b of this.btns) b.at = this.at(b.i); const b = this.btns[best]; return page ? REST.some(r => r[0] == head) ? 'These work in any room.' : this.page ? 'More for this room.' : 'Back to the first ones.' : 'Here is what works ' + ({ hub: 'in the hub', mask: 'in manufacturing', lab: 'in the web lab', shoot: 'at the shooter range', fab: 'at the fabricator', suit: 'in the suit maker', holo: 'at the hologram table' }[this.mod] || 'anywhere') + '.' + (b ? ' “' + b.text + '” is a good one right now.' : '');
  }
  more() { return this.on ? this.show(this.page + 1) : this.show(); }
  // a near miss still counts when it clearly sounds like one of the cards for this room
  guess(heard) { const t = closest(heard, [...new Set([...(this.on ? this.btns.map(b => b.text) : []), ...this.pages().filter(p => p[0] == NAME[this.W.mod]).flatMap(p => p[1].map(c => c[0]))])], this.on ? .42 : .34); return t ? parse(t) : null; }
  hide() { const was = this.on; this.on = false; return was; }
  // a shallow curve that wraps toward you, where the dock's own buttons usually sit
  at(i, up = 0) { const d = this.W.dock, a = (i - (this.btns.length - 1) / 2) * .188, q = qmul(d.q, qmul(qaxis([0, 1, 0], -a), qaxis([1, 0, 0], -.7))), p = add(d.p, qrot(d.q, [.575 * Math.sin(a), 0, .8 - .575 * Math.cos(a)])); return { p: add(p, qrot(q, [0, up, 0])), q, hw: .052 }; }
  // while the strip is out it stands in for the dock's buttons, even once those are put away for the palm menu
  mix(L) { return this.on ? [...L.filter(b => b.panel != null), ...this.btns] : L; }
  step(dt) {
    this.t += dt; if (this.on) { if (this.btns.some(b => b.hot > .3)) this.left = Math.max(this.left, 4); for (const b of this.btns) { b.wait -= dt; b.press = Math.max(0, b.press - dt * 4); b.hot = this.W.hands.some(h => h.ok && h.over?.o == b) ? 1 : Math.max(0, b.hot - dt * 6); } if ((this.left -= dt) <= 0 || this.mod != this.W.mod || this.W.out || !this.S.on) this.on = false; for (const b of this.btns) b.at = this.at(b.i); }
    this.a = cl(this.a + (this.on ? dt / .15 : -dt / .25));
  }
  draw(D) {
    if (this.a <= 0) return; const gl = D.gl, a = this.a, t = this.t; gl.depthMask(false);
    const mid = (this.btns.length - 1) / 2, lip = i => this.at(i, .031), k = cl(t / .35), n = 24, X = i => mid - 3.05 + 6.1 * (.5 + (i / n - .5) * (1 - (1 - k) ** 3)); for (let i = 0; i < n; i++) D.line(lip(X(i)).p, lip(X(i + 1)).p, .0004, { glow: 1, a: 0, rim: ICE.map(x => x * a * .8) });
    const h = this.at(mid, -.06); D.card(headTex(D, this.head), h.p, h.q, .0145, a, cl((t - .1) / .3));
    for (const b of this.btns) { const hi = b.hot > .3 || b.press > .4, w = b.at, p = add(w.p, qrot(w.q, [0, 0, .005 * b.hot - .008 * b.press])); D.card(cardTex(D, b, hi), p, w.q, .046, a, cl((t - .12 - b.i * .08) / .3)); }
    gl.depthMask(true);
  }
}
const fit = (g, s, size, weight, max) => { do g.font = weight + ' ' + size + 'px Saira, sans-serif'; while (g.measureText(s).width > max && --size > 20); };
const headTex = (D, name) => D.paint('sayh|' + name, 1800, 64, (g, w, h) => {
  g.textAlign = 'center'; g.textBaseline = 'middle'; try { g.letterSpacing = '7px'; } catch {} const s = 'SAY “HELIX” FIRST, OR TAP   ·   ' + name.toUpperCase() + '   ·   “SHOW MORE”'; fit(g, s, 38, 600, w - 60); g.fillStyle = '#8fe6ff'; g.shadowColor = 'rgba(90,190,255,.7)'; g.shadowBlur = 5;
  g.fillText(s, w / 2, h / 2); });
const cardTex = (D, b, hi) => D.paint('say|' + b.text + '|' + b.sub + '|' + b.best + hi, 560, 248, (g, w, h) => {
  panelBg(g, w, h, hi ? 'rgba(70,170,205,.62)' : b.best ? 'rgba(74,40,12,.86)' : 'rgba(6,18,26,.86)', hi ? '#fff' : b.best ? 'rgba(255,160,64,.95)' : 'rgba(143,230,255,.6)', hi ? undefined : b.best ? '#ffc98a' : undefined);
  g.textBaseline = 'middle'; g.shadowColor = 'rgba(140,215,255,.55)'; g.shadowBlur = 6; g.fillStyle = '#f2fbff'; const s = '“' + b.text + '”'; fit(g, s, 66, 500, w - 76); g.fillText(s, 38, 98);
  g.shadowBlur = 0; try { g.letterSpacing = '5px'; } catch {} g.fillStyle = hi ? '#f2fbff' : b.best ? '#ffa040' : '#8fb4c6'; const u = b.sub.toUpperCase(); fit(g, u, 35, 600, w - 76); g.fillText(u, 38, 176); });
