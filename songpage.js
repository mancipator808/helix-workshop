// The "Add music" window on the page: five discs, the songs on each, and a button to add more. Files are picked here, before AR starts.
import { ALBUMS } from './disc.js?v=63'; import { list, add, remove } from './songs.js?v=63';
const el = (t, c, s) => { const e = document.createElement(t); if (c) e.className = c; if (s != null) e.textContent = s; return e; };
const mins = s => s ? Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') : '';
export class SongPage {
  constructor(box, disc) { this.box = box; this.disc = disc; this.rows = box.querySelector('#discs'); this.line = box.querySelector('#songmsg'); this.used = box.querySelector('#songused'); this.busy = false; this.pick = el('input'); this.pick.type = 'file'; this.pick.multiple = true; this.pick.accept = 'audio/*,.mp3,.m4a,.wav,.ogg,.flac'; this.pick.hidden = true; box.append(this.pick);
    this.pick.addEventListener('change', () => { const f = [...this.pick.files]; this.pick.value = ''; this.take(f, this.to); }); box.querySelector('#songdone').addEventListener('click', () => box.close()); this.load(); }
  show() { this.box.showModal(); this.load(); }
  async load() { try { this.all = await list(); this.disc.stock(this.all); } catch { this.all = []; this.line.textContent = 'This browser will not keep songs. Private windows cannot.'; } this.draw(); }
  async take(files, disc) {
    if (this.busy || !files.length) return; this.busy = true; let n = 0; const bad = [];
    for (const [i, f] of files.entries()) { this.line.textContent = 'Saving ' + (i + 1) + ' of ' + files.length + ': ' + f.name; this.draw(); try { await add(f, disc); n++; } catch (e) { bad.push(e.message); } }
    this.busy = false; const name = ALBUMS.find(a => a[0] == disc)[1]; await this.load(); this.line.textContent = [n ? n + (n > 1 ? ' songs' : ' song') + ' saved to ' + name + '.' : '', ...bad].join(' ').trim();
  }
  draw() {
    this.rows.replaceChildren(...ALBUMS.map(([id, name]) => { const L = this.all.filter(s => s.disc == id), r = el('section'), h = el('div', 'dh'), b = el('button', 'sm', 'Add songs'); h.append(el('h3', '', name), el('span', 'n', L.length ? L.length + (L.length > 1 ? ' songs' : ' song') : 'Built-in loop'), b); b.disabled = this.busy; b.setAttribute('aria-label', 'Add songs to ' + name); b.addEventListener('click', () => { this.to = id; this.pick.click(); }); r.append(h);
      if (L.length) { const u = el('ul'); for (const s of L) { const li = el('li'), x = el('button', 'x', 'Remove'); x.disabled = this.busy; x.setAttribute('aria-label', 'Remove ' + s.name); x.addEventListener('click', async () => { try { await remove(s.id); this.line.textContent = s.name + ' removed.'; } catch { this.line.textContent = 'Could not remove ' + s.name + '.'; } this.load(); }); li.append(el('span', 'sn', s.name + (s.artist ? ' · ' + s.artist : '')), el('span', 'n', mins(s.secs)), x); u.append(li); } r.append(u); } return r; }));
    const mb = this.all.reduce((a, s) => a + s.size, 0) / 1048576; this.used.textContent = this.all.length ? Math.max(1, Math.round(mb)) + ' MB on this device' : '';
  }
}
