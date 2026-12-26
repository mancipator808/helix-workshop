// HELIX's ears. Say his name, then what you want. Speech becomes text inside the headset (see ears/), and this file decides what it means.
import { RECIPES } from './station.js?v=75'; import { SUITS } from './suit.js?v=75';
const NAMES = ['helix', 'helux', 'heelix', 'helex', 'helics', 'healix', 'hillix', 'helixs', 'elix', 'felix', 'halix', 'hilix', 'helicks', 'helic', 'helixes'];
const near = (a, b) => { if (a == b) return 0; const p = [...Array(b.length + 1).keys()]; for (let i = 1; i <= a.length; i++) { let d = p[0]; p[0] = i; for (let j = 1; j <= b.length; j++) { const t = p[j]; p[j] = Math.min(p[j] + 1, p[j - 1] + 1, d + (a[i - 1] != b[j - 1])); d = t; } } return p[b.length]; };
export const plain = s => s.toLowerCase().replace(/[’']/g, '').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
// splits off his name: null if he wasn't called, otherwise what came after it
export function called(text) {
  const w = plain(text).split(' '); for (let i = 0; i < Math.min(4, w.length); i++) { for (const n of [2, 1]) { const x = w.slice(i, i + n).join(''); if (i + n <= w.length && (NAMES.includes(x) || n == 1 && x.length > 3 && near(x, 'helix') < 2 || n == 2 && ['helix', 'heelix', 'helics', 'helicks', 'healix', 'healicks', 'hellicks', 'helick', 'hesalex'].includes(x))) { let k = i + n; return { rest: w.slice(k).join(' '), raw: after(text, k) }; } } if (!/^(hey|ok|okay|hi|yo|hello|a|so|and|um|uh|alright)$/.test(w[i])) break; }
  return null;
}
const after = (text, k) => { let n = 0; const m = text.trim().split(/\s+/); let i = 0; for (; i < m.length && n < k; i++) n += plain(m[i]) ? plain(m[i]).split(' ').length : 0; return m.slice(i).join(' '); };
// Every command: what it does, and the ways people say it. A phrase matches when all of its words are heard, in order. Longer matches win.
// In a phrase, a|b means either word, and ? marks a word that helps but isn't needed.
const SAY = [
  ['go:hub', 'hub', 'go home', 'home base', 'main room', 'go back', 'take me home'], ['go:mask', 'manufacturing', 'workbench', 'manufacture'], ['go:lab', 'web lab', 'weblab', 'the lab', 'to lab', 'open lab', 'chemistry'],
  ['go:shoot', 'shooter range|room|bench', 'the shooter', 'to shooter', 'open shooter', 'shooting range', 'the range', 'web shooter|shooters', 'web range'], ['go:fab', 'fabricator', 'printer', 'print room', '3d printer'], ['go:suit', 'suit maker', 'suitmaker', 'suit room'], ['go:wall', 'wall of suits', 'suit wall', 'wall suits', 'show|see my|all suits', 'show|see all my suits', 'my suits', 'pull lever', 'flip|turn wall', 'flip|turn wall over'], ['wallback', 'turn it back', 'flip it back', 'turn|flip wall back', 'close wall', 'hide suits', 'push lever', 'lever up|back'], ['wallgo', 'fit it', 'make it', 'make this one'],
  ['go:gad', 'gadget|gadgets bench', 'gadget|gadgets', 'gadget room'],
  ['go:lair', 'secret lab|lair|room|base', 'the lair', 'open floor', 'open the floor', 'under the floor', 'suit elevator|lift'], ['ldown', 'close floor', 'close the floor', 'close secret lab|lair', 'send them|suits down', 'seal floor'],
  ['gad:gp0', 'web|webbed grenade|grenades', 'grenade|grenades'], ['gad:gp1', 'spider tracer|tracers|tracker', 'tracer|tracers'], ['gad:gp2', 'grapple', 'grappling hook', 'grapple hook'], ['gad:gp3', 'decoy|decoys'], ['gad:gnext', 'next gadget', 'another gadget'], ['gad:gthrow', 'throw it', 'throw that|one|gadget', 'throw grenade|tracer|grapple|decoy'], ['gad:gbuild', 'build gadget', 'put gadget together', 'build it for me'], ['gad:greel', 'reel it in', 'reel in', 'pull it in'], ['gad:up', 'send up|out target', 'send target', 'launch target', 'target up', 'practice target'], ['gad:down', 'target down', 'target away|off', 'stop target'],
  ['piece:gauntlet', 'gauntlet'], ['piece:chest', 'chest plate', 'chestplate', 'chest piece'], ['piece:mask', 'the mask', 'show mask', 'my mask', 'load mask', 'helmet'],
  ['piece:ioncore', 'ion|iron core'], ['piece:frostnozzle', 'frost nozzle'], ['piece:arccoil', 'arc|ark coil'], ['piece:novaring', 'nova ring'], ['print:ioncore', 'print|make ion|iron core'], ['print:frostnozzle', 'print|make frost nozzle'], ['print:arccoil', 'print|make arc|ark coil'], ['print:novaring', 'print|make nova ring'],
  ['mix:0', 'stabilizer|stabiliser', 'mix|make stabilizer|stabiliser'], ['mix:1', 'coolant', 'mix|make coolant'], ['mix:2', 'conductive gel', 'mix|make conductive gel'], ['mix:3', 'glow gel', 'mix|make glow gel'], ['bottle', 'bottle it', 'bottle that', 'bottle mix', 'bottle up'],
  ['suit:gw8', 'ion|iron cannon', 'build|make ion|iron cannon'], ['suit:gw9', 'frost jet', 'build|make frost jet'], ['suit:gw10', 'arc|ark caster', 'build|make arc|ark caster'], ['suit:gw11', 'nova burst', 'build|make nova burst'],
  ['print:mask', 'print mask'], ['print:gauntlet', 'print gauntlet'], ['print:chest', 'print chest'],
  ['apart', 'pull apart', 'political part', 'take apart', 'pull it|mask|that|this apart', 'take it|mask|that|this apart', 'explode', 'separate', 'show parts', 'disassemble', 'break it down', 'apart', 'pull it|suit|mask|that|this open', 'pull open', 'open suit'], ['together', 'back together', 'put it together', 'put everything together', 'assemble', 'reassemble', 'close it up', 'close suit|mask'],
  ['size', 'real size', 'actual size', 'life size', 'true size', 'full size'], ['reset', 'reset', 'tidy up', 'tidy', 'start over', 'put everything back'], ['back', 'bring back', 'bring it back', 'bring everything back', 'show everything', 'come back'], ['hide', 'hide everything', 'clear the room', 'clear everything', 'move everything', 'hide the workshop'],
  ['tofab', 'send to fabricator', 'send fabricator', 'sent to fabricator', 'send to printer', 'send print', 'print this', 'queue this'], ['tosuit', 'send suit maker', 'send suitmaker', 'send to suit'],
  ['fit', 'fit check', 'check fit', 'will it|chin fit', 'does it|chin fit', 'measure'], ['stress', 'pull test', 'stress test', 'strength test'], ['vers', 'versions', 'version history', 'older version|versions', 'previous version'], ['send', 'send it', 'send piece|part|mask', 'send panel'],
  ['vault', 'open vault', 'the vault', 'unlock vault', 'let me in'], ['suit:sfabric', 'fabric test', 'test fabric|fabrics'], ['suit:sloom', 'loom|lume', 'weaving'], ['suit:sfit', 'fit plates', 'to plates', 'plate fitting', 'plates on'], ['suit:spaint', 'paint booth', 'paint suit', 'painting', 'to paint'], ['suit:sarms', 'weapons', 'weapon|weapons station|room|bay', 'loadout|loadouts', 'the armory', 'arm the suit'], ['suit:ld0', 'assault', 'assault loadout'], ['suit:ld1', 'scout', 'scout loadout'], ['suit:ld2', 'siege|seige', 'siege|seige loadout'], ['suit:stock', 'reset loadout'], ['suit:ldn', 'next loadout', 'change|swap|switch loadout|weapons', 'another loadout'], ['suit:bare', 'weapons off', 'take|remove weapons', 'take off weapons', 'disarm'], ['suit:gw0', 'missiles|missile'], ['suit:gw1', 'rail cannon', 'cannon|cannons'], ['suit:gw2', 'flares|flare'], ['suit:gw3', 'core beam', 'chest beam'], ['suit:gw4', 'shield'], ['suit:gw5', 'laser|lasers'], ['suit:gw6', 'pulse'], ['suit:gw7', 'web line|lines'], ['suit:gw12', 'minigun|minigun', 'mini gun'], ['suit:gw13', 'drones|drone'], ['suit:gw14', 'light blade|blades', 'blade|blades', 'energy blade'], ['suit:gw15', 'buckler|bucklers', 'arm shield'], ['suit:gw16', 'prism'], ['suit:ld3', 'guardian', 'guardian loadout'],
  ['suit:tn', 'upgrade', 'upgrade it|weapon|weapons|this|that', 'swap|change parts', 'open weapon up', 'weapon upgrades'], ['suit:tnx', 'done upgrading', 'finish|finished upgrading', 'close weapon up'], ['suit:tn0', 'stock parts', 'take parts off', 'remove parts|upgrades'], ['suit:try', 'try it', 'try it out', 'try weapon'],
  ['suit:md0', 'heavy cell', 'heavy|power cell', 'more power'], ['suit:md1', 'twin cell', 'full|maximum power'], ['suit:md2', 'quick coil', 'faster charge', 'charge faster'], ['suit:md3', 'rapid coil|charge', 'fastest charge'], ['suit:md4', 'amber lens', 'amber beam'], ['suit:md5', 'mint lens', 'mint|green beam|lens'], ['suit:md6', 'violet lens', 'violet|purple beam|lens'], ['suit:md7', 'deep blue lens', 'blue beam|lens'], ['suit:md8', 'clear lens', 'clear|white beam|lens'],
  ['suit:up0', 'left gauntlet|gauntlets', 'bring|show left gauntlet', 'open|expand|isolate left gauntlet'], ['suit:up1', 'right gauntlet|gauntlets', 'bring|show right gauntlet', 'open|expand|isolate right gauntlet'], ['suit:up2', 'left shoulder', 'open|expand|isolate left shoulder'], ['suit:up3', 'right shoulder', 'open|expand|isolate right shoulder'], ['suit:up4', 'isolate chest', 'bring chest closer', 'chest up close'], ['suit:upx', 'put gauntlet|shoulder back', 'put gauntlet back on', 'back on the suit', 'put it back on', 'put it back', 'put back on'],
  ['suit:opall', 'open bays|mounts', 'open all bays|mounts', 'open weapon bays'], ['suit:opga', 'open gauntlets|gauntlet', 'expand gauntlets|gauntlet', 'spread gauntlets'], ['suit:opsh', 'open shoulders|shoulder', 'expand shoulders|shoulder'], ['suit:opch', 'open chest', 'expand chest', 'open chest plate'], ['suit:clall', 'close bays|mounts', 'close all bays|mounts'], ['suit:clga', 'close gauntlets|gauntlet'], ['suit:clsh', 'close shoulders|shoulder'], ['suit:clch', 'close chest', 'close chest plate'],
  ['suit:fire', 'fire weapons|lasers|missiles|everything', 'test weapons', 'test fire weapons'],
  ['suit:swear', 'suit up', 'suit swap', 'suit on', 'put on suit', 'wear suit'],
  ['suit:graphite', 'graphite'], ['suit:ripstop', 'ripstop', 'rip stop'], ['suit:mesh', 'mesh'], ['suit:send', 'send to loom|lume|room', 'use this fabric', 'weave it', 'weave suit'], ['suit:wv0', 'twill'], ['suit:wv1', 'plain weave'], ['suit:wv2', 'ripstop weave|grid', 'rip stop weave|grid'],
  ['suit:cw1', 'strider'], ['suit:cw2', 'ridgeback', 'ridge back'], ['suit:cw3', 'tidewater', 'tide water'], ['suit:cw4', 'lantern'], ['suit:next', 'next suit', 'another suit', 'change suit'], ['suit:prev', 'previous suit', 'last suit'], ['suit:refit', 'refit', 're fit', 'fit again', 'fit plates again', 'plates off'], ['suit:keep', 'keep it', 'keep paint', 'keep that'], ['suit:off', 'suit off', 'take suit off', 'take it off', 'take off suit', 'take off shooter', 'take shooter off', 'put shooter away'], ['suit:save', 'save suit', 'save it', 'make default'],
  ...[['copper'], ['charcoal'], ['ice blue', 'blue'], ['bone white', 'white'], ['olive', 'green'], ['orange'], ['gunmetal', 'gun metal', 'gray|grey'], ['teal']].map((L, i) => ['finish:' + i, ...L.map(c => 'paint|spray|make ' + c)]),
  ['check', 'check it', 'check mix', 'check the mix', 'check my mix', 'test mix', 'will this work', 'check formula', 'check', 'test strand'], ['example', 'example', 'starter mix', 'show me an example'], ['undo', 'undo', 'undo that', 'and do that', 'and do', 'undue'], ['emptya', 'empty a', 'empty beaker a', 'empty first'], ['emptyb', 'empty b', 'empty beaker b', 'empty second'],
  ['dose', 'dose', 'next ingredient', 'weigh it out', 'pour it for me'], ['stir', 'stir', 'stir it', 'start stirring', 'stirrer', 'stop stirring'], ['spin', 'spin it', 'spin', 'centrifuge', 'spin out the air', 'get bubbles|air out', 'take bubbles|air out'], ['warm', 'warm it', 'warm', 'heat it', 'heat beaker|mix', 'turn off heat', 'turn heat off', 'heat off'], ['probe', 'probe', 'how thick', 'check thickness'], ['labmode', 'lab mode', 'scan beaker', 'scan the mix', 'check ph', 'whats ph', 'whats the ph'], ['auto', 'mix it for me', 'mix the recipe', 'mix example', 'make the mix', 'automatic'], ['recipe', 'next recipe', 'another recipe', 'change recipe'], ['spinneret', 'spinneret', 'spinning nozzle', 'twisted nozzle'],
  ['fire', 'fire', 'fire shooter', 'fire the shooter', 'shoot it', 'shoot', 'test fire', 'take a shot'], ['compare', 'compare nozzles|cartridges|shooters', 'compare', 'which is best', 'which one is best'], ['wear', 'put on shooter', 'wear shooter', 'wear the shooter', 'put shooter on', 'put it on', 'wear it', 'suit me up'], ['clean', 'clean up', 'clean shooter', 'cleanup', 'clean wall', 'clear webs|web', 'clean'], ['cnoz', 'nozzle', 'nozzles'], ['ccart', 'cartridge', 'cartridges'], ['scan', 'scan room', 'scan the room', 'scan walls', 'find walls'],
  ['fstart', 'start print', 'start printing', 'start the print', 'begin printing', 'start printer', 'print it'], ['pause', 'pause', 'pause print', 'hold print', 'stop loom', 'pause loom', 'stop weaving', 'stop printing', 'stop print', 'stop printer', 'pause printer', 'cancel print', 'cancel the print'], ['resume', 'resume', 'resume print|printing', 'keep printing', 'continue', 'carry on', 'keep going', 'start loom', 'resume loom', 'start weaving', 'unpause', 'resume printer'], ['fast', 'faster', 'speed up', 'fast preview', 'print faster'], ['real', 'real time', 'slow down', 'slower'], ['print?', 'hows print', 'how is print', 'how long print', 'how long left', 'how long until done', 'whats in queue', 'print status', 'print going|coming|doing', 'print done', 'is it done', 'what is printing', 'whats printing', 'is it printing', 'still printing', 'anything printing'],
  ['music:1', 'play music', 'play song|album', 'music on', 'turn on music', 'start music', 'resume music', 'put on music|songs', 'put some music'], ['music:0', 'stop music|song', 'pause music|song', 'music off', 'turn off music|song', 'turn music off'], ['music:next', 'next song|track', 'skip song|track', 'change music|song', 'skip this'], ['music:prev', 'previous song|track', 'last song|track', 'song|track before', 'go back song|track'], ['music:back', 'rewind', 'rewind song|music', 'skip back', 'back seconds|second|minute|minutes', 'go back seconds|second|minute|minutes', 'go back in song|music'], ['music:fwd', 'fast forward', 'skip ahead|forward', 'jump|go ahead|forward', 'ahead|forward seconds|second|minute|minutes', 'skip seconds|second|minute|minutes'], ['music:over', 'start song|track|music over', 'restart song|track|music', 'song|track again', 'play that again', 'from beginning|top'], ['music:up', 'louder', 'turn it up', 'turn music up', 'turn up music', 'music up|louder', 'volume up', 'raise volume|music'], ['music:down', 'quieter', 'softer', 'turn it down', 'turn music down', 'turn down music', 'music down|quieter', 'volume down', 'lower volume|music'], ['music:disc', 'next disc|disk|album', 'change disc|disk|album', 'skip album'],
  ['keys', 'keyboard'], ['pen', 'sketch', 'pen', 'draw', 'drawing'], ['pundo', 'undo line', 'undo that line', 'undo stroke'], ['bp', 'blueprint', 'blue print', 'blueprints'],
  ['sound:0', 'sound off', 'turn off sound', 'mute', 'be quiet', 'quiet', 'shut up', 'silence'], ['sound:1', 'sound on', 'turn on sound', 'unmute'], ['hands', 'scan hands', 'scan my hands', 'measure hands'], ['practice', 'practice'], ['darker', 'darker', 'dim', 'lights off', 'turn off lights', 'turn lights off', 'turn down lights', 'lights down', 'dim the lights'], ['brighter', 'brighter', 'lights up', 'lights on', 'turn on lights', 'turn lights on', 'turn up lights', 'light up', 'brighten'],
  ['anchor', 'anchor', 'anchor|enter workshop', 'lock in place', 'lock it', 'stay there', 'lock workshop'], ['unanchor', 'unanchor', 'un anchor', 'an anchor', 'and anchor', 'unlock', 'remove anchor', 'release anchor'],
  ['here', 'come here', 'over here', 'bring workshop', 'follow me'], ['sleep', 'go to sleep', 'sleep', 'shut down', 'shutdown', 'power down', 'power off', 'good night', 'goodnight', 'turn off workshop', 'turn workshop off', 'turn yourself off'], ['wake', 'wake up', 'wake', 'power up', 'power on', 'im home', 'daddys home', 'boot up', 'turn on workshop', 'turn workshop on'],
  ['time', 'what time', 'whats the time'], ['notes?', 'how many notes', 'read notes', 'read my notes', 'my notes', 'whats on my list'], ['status', 'status', 'whats going on', 'whats waiting', 'catch me up', 'report'], ['help', 'help', 'what can you do', 'what can i say', 'what do i say', 'commands'], ['more', 'more', 'show more', 'more commands', 'what else'], ['deaf', 'stop listening', 'microphone off', 'mic off'],
  ['hi', 'hello', 'hi', 'hey', 'good morning', 'good evening', 'you there', 'are you there', 'can you hear me'], ['thanks', 'thank you', 'thanks', 'good job', 'nice work', 'good work'], ['never', 'never mind', 'nevermind', 'cancel', 'forget it', 'close list', 'hide list', 'close commands'],
].flatMap(([id, ...L]) => L.map(p => ({ id, w: p.split(' ').map(x => x.split('|')) })));
// words from the buttons that are too common to act on inside a longer sentence: they only count when they are all you said
const WHOLE = { shooter: 'go:shoot', paint: 'suit:spaint', 'put on': 'wear', 'close it': 'together', 'test it': 'check', 'open it': 'apart', mask: 'piece:mask', auto: 'auto', stop: 'pause', 'stop it': 'pause', 'mix it': 'stir', 'mix it up': 'stir', 'turn off': 'sleep', 'turn on': 'wake', 'scan it': 'labmode', 'weigh it': 'dose', 'build it': 'gad:gbuild' };
// the words worth listening for
export const WORDS = [...new Set(SAY.flatMap(c => c.w.flat()))].filter(w => w.length > 2);
const same = (a, b) => a == b || b.length > 5 && a.length > 4 && near(a, b) <= (b.length > 7 ? 2 : 1);
const NOTE = /^(?:please )?(?:can you |could you )?(?:make|maker|makin|making|take|write|add|leave|create|new|put|stick)?\s*(?:me )?(?:down )?(?:a |an |up a |another )?(?:new )?(?:sticky )?(?:note|reminder)\b(?: that says| saying| to self| that| about| to|,|:)?\s*(.*)$|^(?:please )?remind me (?:to|about) (.+)$|^(?:write|jot) (?:this )?down\s*(.*)$/;
// "go back thirty seconds": how long that is. With no number, 15 seconds
const NUM = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, ninety: 90 };
export function howLong(t) { const w = plain(t).split(' '), i = w.findIndex(x => /^(second|minute)s?$/.test(x)), min = i >= 0 && w[i][0] == 'm', n = k => +w[k] || NUM[w[k]] || 0, one = i > 0 ? n(i - 1) : 0; return ((one + (one < 10 && n(i - 2) >= 20 ? n(i - 2) : 0)) || (min ? 1 : 15)) * (min ? 60 : 1); }
export function parse(rest, raw = rest) {
  const s = plain(rest); if (!s) return { id: 'name' }; const m = s.match(NOTE);
  if (m && !/\bnotes\b/.test(s)) { const t = m[1] ?? m[2] ?? m[3] ?? '', n = t ? t.split(' ').length : 0; let body = n ? raw.trim().split(/\s+/).slice(-n).join(' ') : ''; if (n && plain(body) != t) body = t; body = body.replace(/[.,]+$/, ''); return { id: 'note', text: body && body[0].toUpperCase() + body.slice(1) }; }
  if (/\b(dont|do not|not|never)\b/.test(s) && !/^never ?mind/.test(s)) return { id: 'huh' };
  const all = s.replace(/^please | please$/g, ''); if (Object.hasOwn(WHOLE, all)) return { id: WHOLE[all], whole: true };
  const w = s.split(' '); let best = null, tie = false;
  for (const c of SAY) { let i = 0, hit = 0, gap = 0, exact = 0; for (const alt of c.w) { let k = i; while (k < w.length && !alt.some(a => same(w[k], a))) k++; if (k == w.length) { hit = -1; break; } if (hit) gap += k - i; hit += Math.max(...alt.filter(a => same(w[k], a)).map(a => a.length)); exact += alt.includes(w[k]) ? 1 : 0; i = k + 1; }
    if (hit < 0 || gap > 3) continue; const sc = c.w.length * 4 + hit + exact * 3 - gap; if (!best || sc > best.sc) { best = { id: c.id, sc, n: c.w.length }; tie = false; } else if (sc == best.sc && c.id != best.id) tie = true; }
  // a lone word buried in a long sentence is more likely a story than an order
  if (!best || tie || best.n == 1 && w.length > 8) return { id: 'huh' }; return { id: best.id, one: best.n == 1 && w.length > 2 };
}
// the one phrase in a short list that this sounds most like, or null if none is close or two are
export function closest(heard, list, max = .42) {
  const h = plain(heard).replace(/ /g, ''), L = list.map(t => { const p = plain(t).replace(/ /g, ''); return [near(h, p) / Math.max(h.length, p.length), t]; }).sort((a, b) => a[0] - b[0]);
  return h.length > 3 && L[0] && L[0][0] <= max && (!L[1] || L[1][0] - L[0][0] >= .12) ? L[0][1] : null;
}
// ---------- doing it ----------
const pick = L => L[Math.random() * L.length | 0];
export class Voice {
  // api: what the workshop lets him do (see app.js)
  constructor(api) { this.a = api; this.state = 'off'; this.until = 0; this.log = []; }
  get on() { return this.state == 'on'; }
  get listening() { return this.on && (!!this.talk || performance.now() < this.until); } // someone is mid-sentence, or he is waiting for an answer
  async start() {
    if (this.state == 'on' || this.state == 'loading') return; this.state = 'loading'; const a = this.a;
    try {
      if (!navigator.mediaDevices?.getUserMedia || !window.AudioWorkletNode) throw Error('This browser has no microphone access.');
      this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }).catch(e => { throw Error(e.name == 'NotAllowedError' ? 'The microphone is blocked. Allow it for this page in the browser, then try again.' : 'No microphone found.'); });
      a.status('Getting HELIX’s ears ready. The first time downloads about 40 MB.');
      this.ac = new AudioContext(); this.ac.resume(); await this.ac.audioWorklet.addModule('ears/mic.js?v=75');
      this.work = new Worker('ears/listen.js?v=75', { type: 'module' });
      await new Promise((ok, no) => { this.work.onmessage = ({ data: d }) => d.ready ? ok() : d.fail && no(Error('HELIX could not load his ears: ' + d.fail)); this.work.onerror = e => no(Error('HELIX could not load his ears. ' + (e.message || ''))); this.work.postMessage({ rate: this.ac.sampleRate, words: WORDS }); });
      if (this.state != 'loading') return; this.work.onmessage = ({ data }) => this.got(data);
      const n = new AudioWorkletNode(this.ac, 'mic', { numberOfOutputs: 0 }); n.port.onmessage = ({ data }) => this.work?.postMessage(data, [data.buffer]); this.ac.createMediaStreamSource(this.mic).connect(n);
      for (const t of this.mic.getTracks()) t.onended = () => { this.stop(); a.status('The microphone stopped. Press Turn on voice to start it again.'); };
      this.state = 'on'; a.changed(true); a.status('HELIX can hear you. Try: “HELIX, what can I say?”' + (a.mute() ? ' This browser has no built-in voice, so he answers in captions.' : ''));
    } catch (e) { this.stop(); a.status(e.message); }
  }
  stop() { this.state = 'off'; for (const t of this.mic?.getTracks() || []) { t.onended = null; t.stop(); } this.work?.terminate(); this.ac?.close().catch(() => {}); this.mic = this.work = this.ac = null; this.talk = false; this.until = 0; this.a.changed(false); }
  got(d) {
    this.talk = !!d.on; if (d.on) { this.over = this.a.talking(); this.follow = performance.now() < this.until; if (this.until && !this.follow) { this.until = 0; this.work?.postMessage({ open: false }); } if (this.follow) this.a.cue(); return; }
    if (d.fail) { console.warn('HELIX ears:', d.fail); return; } if (d.text) this.hear(d.text, d);
  }
  hear(text, d = {}) {
    const c = called(text), open = !c && this.follow && !this.over; this.log.push({ text, ms: d.ms, called: !!c }); if (this.log.length > 30) this.log.shift(); if (!c && !open) return null;
    let o = c ? parse(c.rest, c.raw) : parse(text, text); if (c && o.id == 'huh' && !/\b(dont|not|never)\b/.test(plain(text))) o = this.a.W.cards.guess(c.raw) || o; this.until = 0; this.follow = false; this.work?.postMessage({ open: false });
    if (!this.a.awake() && !['wake', 'hi', 'name', 'deaf'].includes(o.id)) { if (c) this.a.say('I am asleep. Say, HELIX, wake up.'); return o; }
    if (o.id == 'huh' && (!c || d.gap > 4) || o.one && d.gap > 6) return o; // unless he clearly heard his name, he only acts on something he is sure of
    if (o.id != 'huh' && o.id != 'name') this.a.acted(c ? c.raw : text); this.a.cue(); this.run(o, c ? c.raw : text); return o;
  }
  // asks again and listens without his name for a few seconds
  ask(line) { this.a.say(line); this.until = performance.now() + 9000 + line.length * 60; this.work?.postMessage({ open: true }); }
  run(o, raw) {
    const a = this.a, { W, S } = a, [id, arg] = o.id.split(':'), show = () => { if (W.out) W.setClear(false); }, room = r => { show(); if (W.mod != r) a.tap(r); }, inRoom = (r, b) => { show(); if (W.mod != r) W.open(r); a.tap(b); };
    if (id != 'help' && id != 'more' && id != 'name' && id != 'huh') { const was = W.cards.hide(); if (was && id == 'never') return a.say('Closed.'); }
    if (id == 'vault' || id == 'hands' && W.vault.on) { if (W.vault.on) { show(); return W.vault.grant('spoken'); } return W.vault.state == 'open' ? a.say(W.mod == 'lair' ? 'You are already in.' : 'The vault is already open. It is the Suit maker.') : W.mod == 'suit' ? null : room('suit'); }
    if (o.whole) { // short words that mean whatever is in front of you
      if (id == 'together') { if (S.kb.open) return a.tap('keys'); if (S.bp.open >= 0) return a.tap('bp'); }
      if (id == 'labmode' && W.mod == 'shoot') return a.tap('scan');
      if ((id == 'together' || id == 'apart') && W.mod != 'mask' && W.mod != 'suit' && W.mod != 'lair' || ['check', 'labmode', 'dose'].includes(id) && W.mod != 'lab') return this.ask('Not sure what you mean in here. Try again, or say help.'); }
    if (W.mod == 'gad') { if (o.id == 'suit:upx' || id == 'back') { W.gad.tidy(); return a.say('Back on the rack.'); } if (id == 'clean' || id == 'hide' && /\b(clear|room)\b/.test(plain(raw))) return a.tap('gclear'); if (id == 'apart') return a.say('Reach in and it opens up.'); if (id == 'together' || /^build it\b/.test(plain(raw))) return a.tap('gbuild'); if (id == 'fire') return a.tap('gthrow'); }
    if (o.whole && o.id == 'gad:gbuild') return this.ask('Build what? Try, HELIX, build the ion cannon, or go to the gadget bench.');
    if (id == 'gad') return this.gadget(arg, inRoom, plain(raw));
    if (id == 'print') { show(); if (W.mod != 'mask') W.open('mask'); if (W.project != arg) { W.setProject(arg); W.emit('project', arg); } W.mfg.sel = null; return a.tap('tofab'); }
    if (W.mod != 'shoot' && o.id == 'suit:off' && /\bshooter\b/.test(plain(raw))) return a.say('You are not wearing it.');
    if ((id == 'pause' || id == 'resume') && /\b(loom|weaving)\b/.test(plain(raw))) { const U = W.suit, stop = id == 'pause'; if (!U.st.yarn || U.st.woven) return a.say(U.st.woven ? 'The undersuit is already woven.' : 'Test a fabric first, then send it to the loom.'); if (U.stage != 'loom') return a.say('The loom is waiting. Say, HELIX, go to the loom.'); return U.paused == stop ? a.say(stop ? 'It is already paused.' : 'It is already weaving.') : inRoom('suit', 'su:lpause'); }
    if ((id == 'apart' || id == 'together') && W.mod != 'suit' && W.mod != 'lair' && /\bsuit\b/.test(plain(raw))) { if (!W.suit.allOn) return a.say(id == 'apart' ? 'There is no suit to open yet. The plates go on first.' : 'It is already closed.'); show(); W.open('suit'); if (W.vault.on) return; } // the suit, not the piece on the bench
    if (id == 'ldown') return W.mod == 'lair' ? (show(), a.tap('ldown')) : a.say('The floor is already closed.');
    if (W.mod == 'lair') { // the suits in front of you, not the one on the form
      const L = W.lair, sc = id == 'suit' && arg, on = L.worn && L.front == L.mine; if (id == 'wear' || sc == 'swear') { show(); return on ? a.say('You are already wearing it.') : a.tap('lwear'); } if (sc == 'off') { show(); if (!L.worn) return a.say('It is not on.'); if (!on) a.tap('lsuit' + L.mine); return a.tap('lwear'); }
      if (id == 'apart' || id == 'together') { show(); return !!L.exT == (id == 'apart') ? a.say(L.exT ? 'It is already open.' : 'It is already closed.') : a.tap('lopen'); }
      if (sc == 'next' || sc == 'prev') { show(); return a.tap('l' + sc); } const n = sc == 'graphite' ? 0 : /^cw\d$/.test(sc || '') ? +sc[2] : -1; if (n >= 0) { show(); return a.tap('lsuit' + n); } }
    if (W.mod == 'suit') { // a few words mean something else in this room
      const U = W.suit, L = U.stage == 'loom' && !U.st.woven; if (id == 'wear') return this.suit('swear', inRoom); if ((id == 'pause' || id == 'resume') && L) return U.paused == (id == 'pause') ? a.say(U.paused ? 'It is already paused.' : 'It is already weaving.') : a.tap('su:lpause');
      if (id == 'apart' || id == 'together') { show(); const want = id == 'apart' ? 1 : 0; return !!U.exT == !!want ? a.say(want ? 'It is already open.' : 'It is already closed.') : a.tap('sopen'); }
      if (id == 'reset' && /\bstart over\b/.test(plain(raw))) { show(); return a.tap('snew'); }
      if (id == 'fire' && U.allOn) return a.tap('su:fire');
      if (id == 'undo') return U.st.undo.length ? a.tap('su:pundo') : a.say('Nothing to undo.'); }
    if (W.mod == 'wall') { // here a suit's name means the one hanging on the wall
      const w = W.wall, n = +(/^cw(\d)$/.exec(arg)?.[1] ?? (arg == 'graphite' ? 0 : -1)), g = +(/^gw(\d+)$/.exec(arg)?.[1] ?? -1), b = id == 'suit' ? w.suits[n] || w.guns[g] : null; if (b) { show(); if (!w.on) return a.tap('wall'); return w.sel == b ? a.say('That is the one.') : w.choose(b); }
      if (id == 'wear' || id == 'wallgo' && !/\bmake it (?!now|please|for)\w/.test(plain(raw)) || o.id == 'suit:swear') { show(); return w.sel ? w.act() : a.say('Pinch one first, or say its name.'); } if (o.id == 'suit:upx') return w.sel ? w.choose(null) : a.say('They are all on the wall.'); }
    if (id == 'wallgo') return this.ask('Not sure what you mean in here. Try again, or say help.');
    if (id == 'wallback') return W.mod == 'wall' ? (show(), a.tap('wallback')) : a.say('The wall is already turned back.');
    if (id == 'name' && !a.awake()) return a.say('I am asleep. Say, HELIX, wake up.'); if (id == 'hi' && !a.awake()) return a.say('Still here. Say, HELIX, wake up.');
    if (id == 'name') return this.ask(pick(['Yes?', 'Listening.', 'Go ahead.']));
    if (id == 'huh') return this.ask('I heard “' + raw.replace(/[.?!]+$/, '').slice(0, 60) + '”. I do not know that one. Try again, or say help.');
    if (id == 'note') return o.text ? (a.note(o.text), a.say('Noted. ' + o.text + '.')) : this.ask2();
    if (id == 'go') return W.mod == arg && !W.out ? a.say('You are already there.') : room(arg);
    if (id == 'piece' || id == 'apart' || id == 'together') show();
    if (id == 'undo' && W.mod != 'lab' || id == 'pundo') return S.pen.lines.length || S.inkLast == 'note' ? a.tap('pundo') : a.say('Nothing to undo in here.');
    if (W.mod == 'shoot' && o.id == 'suit:off') return W.gun.worn < 0 ? a.say('You are not wearing it.') : a.tap('wear');
    if (id == 'wear' && W.mod == 'shoot' && W.gun.worn >= 0) return a.say('You are already wearing it.');
    if (id == 'piece') { if (W.mod != 'mask') W.open('mask'); return W.project == arg ? a.say('Already on the bench.') : W.setProject(arg) && W.emit('project', arg); }
    if (id == 'apart' || id == 'together') { if (W.mod != 'mask') W.open('mask'); const want = id == 'apart' ? 1 : 0; return !!W.exT == !!want ? a.say(want ? 'It is already in pieces.' : 'It is already together.') : a.tap('pull'); }
    if (id == 'size' && W.mod == 'mask' && /\b(real|actual|life|true)\b/.test(plain(raw)) && Math.abs(W.mfg.sizeTo - 1) < .02) return a.say('It is already real size.');
    if (['fit', 'stress', 'vers', 'send'].includes(id)) return inRoom('mask', id); if (id == 'size' || id == 'tofab' || id == 'tosuit') return inRoom('mask', id);
    if (id == 'spinneret') { if (W.mod != 'shoot') W.open('shoot'); return W.gun.fit(W.gun.noz.find(n => n.id == 'Spinneret')); }
    if (['stir', 'warm', 'labmode', 'practice'].includes(id)) { // these buttons switch something on and off, but words say which one is meant
      const R = W.lab.room, quit = /\b(stop|end|quit|exit|leave|off|close|done)\b/.test(plain(raw)), on = id == 'stir' ? R.job?.k == 'stir' : id == 'warm' ? R.pads.some(p => p.warm) : id == 'labmode' ? R.mode : !!S.practice;
      if (id == 'warm' && quit && on) { for (const p of R.pads) p.warm = false; return a.say('Heat off.'); }
      if (id == 'warm' && !quit && R.pads[R.target()]?.warm) return a.say('It is already warming.');
      if (quit && !on || !quit && on && id != 'warm') return a.say({ stir: ['Already stirring.', 'Nothing is stirring.'], warm: ['', 'The heat is already off.'], labmode: ['Lab mode is already on.', 'Lab mode is already off.'], practice: ['Practice is already on.', 'Practice is already off.'] }[id][+quit]); }
    if (id == 'mix') { show(); if (W.mod != 'lab') W.open('lab'); const R = W.lab.room, i = RECIPES.findIndex(r => r.makes == arg); if (R.job) return a.say('One thing at a time. Let this finish.'); R.choose(i); return R.gotIt ? R.start('bottle') : a.tap(R.mixed ? 'bottle' : 'auto'); }
    if (['bottle', 'check', 'example', 'undo', 'emptya', 'emptyb', 'dose', 'stir', 'spin', 'warm', 'probe', 'labmode', 'auto', 'recipe'].includes(id)) return inRoom('lab', id);
    if (['fire', 'compare', 'wear', 'clean', 'cnoz', 'ccart', 'scan'].includes(id)) return inRoom('shoot', id);
    if (id == 'fstart' && W.mod == 'mask' && /\bprint (it|this|that)\b/.test(plain(raw))) return inRoom('mask', 'tofab'); // the button in here says Print it, and means the piece in front of you
    if (id == 'fstart') return inRoom('fab', W.fab.state == 'paused' ? 'fpause' : id); // starting a paused print means carrying on with it
    if (id == 'pause' && W.fab.state != 'printing' && W.disc.toggle(false)) return; // nothing printing, so he means the music
    if (id == 'suit') return this.suit(arg == 'graphite' && /\btest\b/.test(plain(raw)) ? 'knit' : arg, inRoom); if (id == 'finish') return this.paint(+arg, raw, inRoom);
    if (id == 'pause' || id == 'resume') { const st = W.fab.state; if (st != (id == 'pause' ? 'printing' : 'paused')) return a.say(st == 'ready' ? 'It is already finished.' : id == 'pause' ? st == 'paused' ? 'It is already paused.' : 'Nothing is printing right now.' : st == 'printing' ? 'It is already printing.' : 'Nothing is paused.'); return inRoom('fab', 'fpause'); }
    if (id == 'fast' || id == 'real') return W.fab.fast == (id == 'fast') ? a.say(id == 'fast' ? 'That is as fast as it goes.' : 'Already in real time.') : inRoom('fab', 'fspeed');
    if (id == 'print?') return a.say(this.print());
    if (id == 'keys') { const off = /\b(away|off|down|stop|close|done|hide)\b/.test(plain(raw)); return S.kb.open == !off ? a.say(off ? 'The keyboard is already away.' : 'The keyboard is already open.') : a.tap('keys'); }
    if (id == 'practice' || id == 'hands' || id == 'reset' || id == 'back') return a.tap(id);
    if (id == 'music') return arg == 'next' ? W.disc.next() : arg == 'disc' ? W.disc.nextDisc() : arg == 'prev' ? W.disc.prev() : arg == 'back' || arg == 'fwd' || arg == 'over' ? W.disc.hop(arg == 'over' ? -1e6 : howLong(raw) * (arg == 'back' ? -1 : 1)) || a.say('That only works on your own songs. This disc is a short loop.') : arg == 'up' || arg == 'down' ? W.disc.nudge(arg == 'up' ? .15 : -.15) : W.disc.toggle(arg == '1') || a.say(arg == '1' ? 'It is already playing.' : 'Nothing is playing.');
    if (id == 'pen') { const off = /\b(away|off|down|stop|close|done)\b/.test(plain(raw)); return S.pen.on == !off ? a.say(off ? 'The pen is already away.' : 'You are holding it.') : a.tap('pen'); }
    if (id == 'bp') { const off = /\b(away|roll|close|store|down)\b/.test(plain(raw)); return off == S.bp.open < 0 ? a.say(off ? 'No blueprint is open.' : 'One is already open.') : a.tap('bp'); }
    if (id == 'hide') return W.out ? a.say('Already hidden.') : W.setClear(true);
    if (id == 'sound') { if (a.sound() == (arg == '1')) return a.say(arg == '1' ? 'It is already on.' : ''); return a.tap('sound'); }
    if (id == 'darker' || id == 'brighter') return a.dim(id == 'darker' ? 1 : -1);
    if (id == 'anchor' || id == 'unanchor') return W.locked == (id == 'anchor') ? a.say(W.locked ? 'Already anchored.' : 'It is not anchored.') : a.tap('lock');
    if (id == 'here') return a.here(); if (id == 'sleep') return a.power(false); if (id == 'wake') return a.awake() ? a.say('Already up.') : a.power(true);
    if (id == 'time') return a.say('It is ' + new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) + '.');
    if (id == 'notes?') { const L = S.notes.list.filter(n => n.st != 'gone'), T = L.filter(n => n.text), K = S.kb.notes; return a.say(!T.length && K.length ? (L.length ? L.length + ' handwritten. ' : '') + K.length + ' saved from the keyboard. Newest: ' + K.at(-1).text.slice(0, 90) + '.' : !L.length ? 'No notes. Say, HELIX, make a note.' : L.length + (L.length > 1 ? ' notes. ' : ' note. ') + (T.length ? 'Newest: ' + T.at(-1).text.slice(0, 90) + '.' : 'All handwritten.')); }
    if (id == 'status') { const n = S.notes.list.filter(x => x.st != 'gone').length, q = S.queue.fab.length; return a.say([W.fab.state == 'idle' && !q ? 'Nothing is printing.' : this.print(), n ? n + (n > 1 ? ' notes are' : ' note is') + ' open.' : ''].join(' ').trim()); }
    if (id == 'help' || id == 'more') { W.setClear(false); return this.ask(id == 'help' ? W.cards.show() : W.cards.more()); } if (id == 'hi') return this.ask(pick(['Loud and clear.', 'I hear you.', 'At your service. Mostly.']));
    if (id == 'thanks') return a.say(pick(['Any time.', 'I know.', 'You are welcome.'])); if (id == 'never') return a.say('Forgotten.');
    if (id == 'deaf') { this.stop(); return a.say('Microphone off. Turn me back on from the page.'); }
  }
  // the gadget bench. Naming a gadget puts it on the bench, and "throw a grenade" throws that one
  gadget(k, inRoom, said = '') { const a = this.a, G = a.W.gad, n = k == 'gthrow' ? [/grenade/, /tracer/, /grapple/, /decoy/].findIndex(r => r.test(said)) : -1; if (n >= 0 && n != G.sel) G.lay(n); const up = !!G.target && G.target.st != 'off'; if (k == 'up' || k == 'down') return up == (k == 'up') ? a.say(up ? 'It is already up.' : 'There is no target up.') : inRoom('gad', 'gtarget'); return inRoom('gad', k); }
  // the suit maker: stations first, then what each one can do
  suit(k, inRoom) {
    const a = this.a, U = a.W.suit, st = U.st, first = 'Fit the plates first.', go = s => a.W.vault.on ? a.tap('s' + s) : U.go(s); // while the vault is shut it waits its turn with the rest
    if (k[0] == 's' && k != 'send' && k != 'save') return a.W.mod == 'suit' && U.stage == k.slice(1) && k != 'swear' ? a.say('You are already there.') : k == 'swear' && st.worn && U.stage == 'wear' ? a.say('It is already on.') : inRoom('suit', k);
    const sw = k == 'knit' ? 0 : ['graphite', 'ripstop', 'mesh'].indexOf(k); /* graphite is a fabric and a suit: saying test means the fabric */ if (k == 'graphite' && a.W.mod == 'suit' && U.stage != 'fabric' && U.allOn) k = 'cw0'; else if (sw >= 0) { if (a.W.mod != 'suit') a.W.open('suit'); if (U.stage != 'fabric') go('fabric'); return a.tap('su:sw' + sw); }
    if (k == 'send') return st.sw < 0 || !st.tested[st.sw] ? a.say('Test a fabric first.') : st.woven && U.stage != 'fabric' ? a.say('Your undersuit is already woven.') : inRoom('suit', 'su:send');
    if (k[0] == 'w') return !st.yarn ? a.say('Test a fabric first, then send it to the loom.') : inRoom('suit', 'su:' + k);
    if (k == 'refit') { if (!st.woven) return a.say('The undersuit comes first.'); if (U.stage != 'fit') { if (a.W.mod != 'suit') a.W.open('suit'); go('fit'); } return inRoom('suit', 'su:refit'); }
    if (k == 'off') return st.worn ? inRoom('suit', 'su:wundo') : a.say('It is not on.'); if (!U.allOn) return a.say(first); if (k == 'next' || k == 'prev') { const n = SUITS.length, i = SUITS.findIndex(x => x[0] == st.name); k = 'cw' + (i + (k == 'next' ? 1 : n - 1)) % n; } return inRoom('suit', 'su:' + k);
  }
  paint(n, raw, inRoom) { // "paint the trim ice blue"
    const a = this.a, U = a.W.suit, w = plain(raw); if (!U.open('paint')) return a.say(U.allOn ? 'Weave the new undersuit first, then I can paint.' : 'Fit the plates first, then I can paint them.'); if (a.W.mod != 'suit') a.W.open('suit'); if (U.stage != 'paint') a.W.vault.on ? a.tap('spaint') : U.go('paint');
    const t = /\btrim\b/.test(w) ? 1 : /\b(fabric|undersuit)\b/.test(w) ? 2 : /\b(plates?|armou?r)\b/.test(w) ? 0 : U.target || 0; if (t != (U.target || 0)) a.tap('su:pa' + t); a.tap('su:pf' + n);
  }
  ask2() { this.ask('What should it say? Start with, note.'); }
  print() { const F = this.a.W.fab, j = F.job, q = this.a.S.queue.fab.length; return { idle: q ? q + (q > 1 ? ' pieces are' : ' piece is') + ' waiting to print.' : 'Nothing is printing.', printing: 'The ' + j?.name.toLowerCase() + ' is ' + Math.floor((j?.prog || 0) * 100) + ' percent done.', paused: 'The ' + j?.name.toLowerCase() + ' is paused at ' + Math.floor((j?.prog || 0) * 100) + ' percent.', ready: 'The ' + j?.name.toLowerCase() + ' is ready to grab.' }[F.state]; }
}
