// Everything lives in this browser's IndexedDB: albums, their tracks, the audio files themselves, and a few small records
// (memorization, the Quran reciter, listening log). Backups are plain JSON files of everything but the audio.
(function () {
  const KINDS = ['song', 'music', 'nasheed', 'quran'];
  const uid = p => p + (crypto.randomUUID?.() || Date.now().toString(36) + Math.random().toString(36).slice(2));
  const str = (v, n = 500) => v == null ? '' : String(v).trim().slice(0, n);
  const COVER = /^(data:image\/(webp|jpeg|png|gif);base64,[\w+/=]+|assets\/[\w./-]+\.(webp|jpg|png|svg))$/;

  // A link to open: web addresses only, so a backup file can't slip in anything that runs.
  function link(raw) {
    let text = str(raw?.url, 2000);
    if (!text) return null;
    if (!/^[a-z][a-z\d+.-]*:/i.test(text)) text = 'https://' + text;
    try {
      const u = new URL(text);
      if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) return null;
      return { name: str(raw.name, 80), url: u.href };
    } catch { return null; }
  }
  // An audio address: a web address, or one of the page's own files (the sample albums).
  const audioUrl = v => { v = str(v, 2000); return /^assets\/[\w./-]+\.(mp3|m4a|ogg|opus|wav)$/.test(v) ? v : link({ url: v })?.url || ''; };

  // Only known fields, in known shapes: backup files are checked through here too.
  function album(raw) {
    const a = {
      id: /^a[\w-]{4,64}$/.test(raw.id) ? raw.id : uid('a'),
      kind: KINDS.includes(raw.kind) ? raw.kind : 'song',
      title: str(raw.title, 300) || '—', artist: str(raw.artist, 300), year: /^\d{4}$/.test(raw.year) ? String(raw.year) : '',
      genre: str(raw.genre, 80), notes: str(raw.notes, 5000),
      cover: COVER.test(raw.cover || '') && String(raw.cover).length < 3e6 ? raw.cover : '',
      hue: Number.isFinite(+raw.hue) && raw.hue !== '' && raw.hue != null ? Math.round(+raw.hue) % 360 : Math.floor(Math.random() * 360),
      fav: raw.fav === true, have: raw.have === true, want: raw.want === true, sample: raw.sample === true,
      links: (Array.isArray(raw.links) ? raw.links : []).map(link).filter(Boolean).slice(0, 20),
      added: +raw.added || Date.now(), updated: +raw.updated || Date.now(),
    };
    if (a.have) a.want = false;
    return a;
  }
  function track(raw, albumId) {
    return {
      id: /^t[\w-]{4,64}$/.test(raw.id) ? raw.id : uid('t'),
      albumId: albumId || raw.albumId,
      n: Math.max(0, Math.min(9999, Math.round(+raw.n) || 0)),
      title: str(raw.title, 300) || '—', artist: str(raw.artist, 300),
      dur: Math.max(0, +raw.dur || 0), url: audioUrl(raw.url), file: raw.file === true,
      size: Math.max(0, +raw.size || 0), type: str(raw.type, 60),
      plays: Math.max(0, Math.round(+raw.plays) || 0), last: +raw.last || 0, pos: Math.max(0, +raw.pos || 0),
      fav: raw.fav === true,
    };
  }

  let db;
  const open = () => db ? Promise.resolve(db) : new Promise((ok, no) => {
    const r = indexedDB.open('samai', 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      d.createObjectStore('albums', { keyPath: 'id' });
      d.createObjectStore('tracks', { keyPath: 'id' }).createIndex('albumId', 'albumId');
      d.createObjectStore('audio');        // Blob by track id, or by 'q:<reciter>:<moshaf>:<surah>' for saved recitations
      d.createObjectStore('kv');           // small records: hifz, quran, log
    };
    r.onsuccess = () => { db = r.result; ok(db); };
    r.onerror = () => no(r.error);
  });
  const run = async (stores, mode, fn) => {
    await open();
    return new Promise((ok, no) => {
      const tx = db.transaction(stores, mode), got = fn(...[].concat(stores).map(s => tx.objectStore(s)));
      tx.oncomplete = () => ok(got && 'result' in got ? got.result : got);
      tx.onerror = tx.onabort = () => no(tx.error);
    });
  };
  // Other open tabs reload after a change here.
  const channel = 'BroadcastChannel' in window ? new BroadcastChannel('samai') : null;
  const tell = r => { channel?.postMessage('changed'); return r; };

  window.Store = {
    KINDS, album, track, link, uid,
    albums: () => run('albums', 'readonly', s => s.getAll()),
    tracks: () => run('tracks', 'readonly', s => s.getAll()),
    putAlbums: list => run('albums', 'readwrite', s => { list.forEach(a => s.put(a)); }).then(tell),
    putTracks: list => run('tracks', 'readwrite', s => { list.forEach(t => s.put(t)); }).then(tell),
    // Quiet saves (play counts, where a track stopped) don't make other tabs redraw.
    touchTrack: t => run('tracks', 'readwrite', s => { s.put(t); }),
    async removeAlbums(ids) {
      const all = await this.tracks(), gone = all.filter(t => ids.includes(t.albumId)).map(t => t.id);
      await run(['albums', 'tracks', 'audio'], 'readwrite', (a, t, f) => { ids.forEach(id => a.delete(id)); gone.forEach(id => { t.delete(id); f.delete(id); }); });
      return tell();
    },
    removeTracks: ids => run(['tracks', 'audio'], 'readwrite', (t, f) => { ids.forEach(id => { t.delete(id); f.delete(id); }); }).then(tell),
    putAudio: (key, blob) => run('audio', 'readwrite', s => { s.put(blob, key); }),
    getAudio: key => run('audio', 'readonly', s => s.get(key)),
    delAudio: key => run('audio', 'readwrite', s => { s.delete(key); }),
    audioKeys: () => run('audio', 'readonly', s => s.getAllKeys()),
    get: key => run('kv', 'readonly', s => s.get(key)),
    set: (key, v) => run('kv', 'readwrite', s => { s.put(v, key); }),
    onChange: fn => channel?.addEventListener('message', fn),
    // Ask the browser not to clear stored audio when space runs low.
    persist: () => navigator.storage?.persist?.().catch(() => false),
    estimate: () => navigator.storage?.estimate?.().catch(() => null),
  };
})();
