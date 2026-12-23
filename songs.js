// Your own songs. You pick the files on the page, and the browser keeps a copy on this device. Nothing here is uploaded or sent anywhere.
const open = () => new Promise((ok, no) => { const r = indexedDB.open('helix-songs', 1); r.onupgradeneeded = () => r.result.createObjectStore('songs', { keyPath: 'id', autoIncrement: true }); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(Error('blocked')); });
let db = null;
// one request against the store. A save only counts once the whole transaction has landed
async function ask(mode, f) { db = db || open(); let d; try { d = await db; } catch (e) { db = null; throw e; } return new Promise((ok, no) => { const t = d.transaction('songs', mode), r = f(t.objectStore('songs')); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error || r.error || Error('storage')); }); }
export const blobOf = id => ask('readonly', s => s.get(id)).then(x => x?.blob);
// everything about the songs except the sound itself, in the order they were added
export async function list() { const L = []; await ask('readonly', s => { const r = s.openCursor(); r.onsuccess = () => { const c = r.result; if (!c) return; const { id, disc, name, artist, size, secs } = c.value; L.push({ id, disc, name, artist, size, secs }); c.continue(); }; return r; }); return L; }
export const remove = id => ask('readwrite', s => s.delete(id));
// the title and artist an MP3 carries inside it (ID3 v2.2 to 2.4)
export function tags(buf) {
  const out = {}, b = new Uint8Array(buf), n32 = i => (b[i] << 24 | b[i + 1] << 16 | b[i + 2] << 8 | b[i + 3]) >>> 0, safe = i => b[i] << 21 | b[i + 1] << 14 | b[i + 2] << 7 | b[i + 3]; if (b.length < 20 || b[0] != 73 || b[1] != 68 || b[2] != 51) return out;
  const v = b[3], old = v == 2, head = old ? 6 : 10, end = Math.min(b.length, 10 + safe(6)); let i = 10; if (b[5] & 64 && !old) i += v == 4 ? safe(10) : n32(10) + 4;
  while (i + head < end && b[i]) { const id = String.fromCharCode(...b.subarray(i, i + (old ? 3 : 4))), n = old ? b[i + 3] << 16 | b[i + 4] << 8 | b[i + 5] : v == 4 ? safe(i + 4) : n32(i + 4), at = i + head; if (n < 1 || at + n > end) break;
    const k = { TIT2: 'name', TT2: 'name', TPE1: 'artist', TP1: 'artist' }[id]; if (k) { try { out[k] = new TextDecoder(['windows-1252', b[at + 1] == 254 ? 'utf-16be' : 'utf-16le', 'utf-16be', 'utf-8'][b[at]] || 'utf-8').decode(b.subarray(at + 1, at + n)).split('\0')[0].trim(); } catch {} } i = at + n; }
  return out;
}
const fromFile = f => f.replace(/\.[^.]+$/, '').replace(/_/g, ' ').replace(/^\d{1,2}\s*[-.]\s+/, '').trim() || 'Untitled';
const TYPE = { mp3: 'audio/mpeg', m4a: 'audio/mp4', aac: 'audio/aac', wav: 'audio/wav', ogg: 'audio/ogg', opus: 'audio/ogg', flac: 'audio/flac' };
// can this browser really play it? Also finds out how long it is
const probe = blob => new Promise(ok => { const a = new Audio(), u = URL.createObjectURL(blob), end = v => { clearTimeout(t); a.onloadedmetadata = a.onerror = null; a.removeAttribute('src'); a.load(); URL.revokeObjectURL(u); ok(v); }, t = setTimeout(() => end(null), 10000); a.preload = 'metadata'; a.onloadedmetadata = () => end({ secs: isFinite(a.duration) ? a.duration : 0 }); a.onerror = () => end(null); a.src = u; });
// saves one picked file onto a disc. Throws a sentence you can show
export async function add(file, disc) {
  let buf; try { buf = await file.arrayBuffer(); } catch { throw Error('The browser would not open ' + file.name + '. Move it to the Download folder and pick it again.'); }
  const blob = new Blob([buf], { type: file.type || TYPE[file.name.split('.').pop().toLowerCase()] || 'audio/mpeg' }), ok = buf.byteLength && await probe(blob); if (!ok) throw Error(file.name + ' will not play here. Use a normal MP3. Downloads from Spotify and Apple Music are locked to their apps.');
  const t = tags(buf); try { await ask('readwrite', s => s.add({ disc, name: t.name || fromFile(file.name), artist: t.artist || '', size: buf.byteLength, secs: ok.secs, blob })); } catch (e) { throw Error(e?.name == 'QuotaExceededError' ? 'There is no room left for ' + file.name + '.' : 'This browser could not save ' + file.name + '. Private windows cannot keep songs.'); }
  try { navigator.storage?.persist?.().catch(() => {}); } catch {} // asks the browser not to clear them when space runs low
}
