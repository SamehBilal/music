// The page: loads the library, draws every section, and handles search ("Do I have it?"), adding, editing, importing,
// backups, the Up next list and the dock at the bottom. Each section (shelf.js, records.js, cassette.js, quran.js,
// reports.js) registers a draw function with App.register and is redrawn whenever something changes.
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = s => { s = Math.max(0, Math.round(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
  const KIND = { song: 'Songs', music: 'Music', nasheed: 'Anasheed', quran: 'Quran' };
  const kindName = k => T(KIND[k] || 'Songs');

  const data = { albums: [], tracks: [], byAlbum: new Map(), byId: new Map(), trackById: new Map() };
  const sections = [];
  let drawn = false;

  async function load() {
    const [albums, tracks] = await Promise.all([Store.albums(), Store.tracks()]);
    data.albums = albums; data.tracks = tracks;
    data.byId = new Map(albums.map(a => [a.id, a]));
    data.trackById = new Map(tracks.map(t => [t.id, t]));
    data.byAlbum = new Map();
    for (const t of tracks) { if (!data.byAlbum.has(t.albumId)) data.byAlbum.set(t.albumId, []); data.byAlbum.get(t.albumId).push(t); }
    for (const l of data.byAlbum.values()) l.sort((a, b) => a.n - b.n || a.title.localeCompare(b.title));
    data.artists = [...new Set(albums.map(a => a.artist).filter(Boolean))].sort();
  }
  async function refresh() {
    await load();
    draw();
  }
  function draw() {
    I18N.apply();
    for (const fn of sections) { try { fn(data); } catch (e) { console.error(e); } }
    $('artists').innerHTML = data.artists.map(a => `<option value="${esc(a)}">`).join('');
    const real = data.albums.filter(a => !a.want || (data.byAlbum.get(a.id) || []).length);
    $('nRecords').textContent = I18N.num(real.filter(a => a.kind === 'song' || a.kind === 'music').length);
    $('nTapes').textContent = I18N.num(real.filter(a => a.kind === 'nasheed').length);
    $('nWish').textContent = I18N.num(data.albums.filter(a => a.want).length);
    $('nQuran').textContent = I18N.num(114);
    $('langBtn').textContent = I18N.lang === 'ar' ? 'English' : 'العربية';
    if (!drawn) { drawn = true; dispatchEvent(new Event('drawn')); }
  }

  // ---------- Albums, tracks and what the player gets ----------
  const tracksOf = a => a.virtual ? window.Quran.tracksOf(a) : (data.byAlbum.get(a.id) || []);
  const playable = a => tracksOf(a).filter(t => t.file || t.url);
  const item = (track, album) => ({ track, album, ref: track.virtual ? track.id : 'a:' + track.id });
  function resolve(ref) {
    if (ref.startsWith('q:')) return window.Quran?.item(ref);
    const t = data.trackById.get(ref.slice(2)), a = t && data.byId.get(t.albumId);
    return t && a ? item(t, a) : null;
  }
  function playAlbum(a, from = 0, opts = {}) {
    const list = playable(a);
    if (!list.length) { toast(T('Nothing to play in “{t}” yet. Add its audio files.', { t: a.title }), () => openEdit(a), T('Add files')); return; }
    const k = typeof from === 'string' ? Math.max(0, list.findIndex(t => t.id === from)) : from;
    Player.play(list.map(t => item(t, a)), k, opts);
  }
  // The place each kind lives: records play on the turntable, tapes in the deck, recitations in the Quran section.
  function open(a) {
    if (a.virtual || a.kind === 'quran' && !tracksOf(a).length) return window.Quran?.show(a);
    if (a.want && !playable(a).length) return openEdit(a);
    if (a.kind === 'nasheed') return window.Tapes?.insert(a, true);
    return window.Records?.open(a);
  }
  async function setFav(a, v) {
    if (a.virtual) return window.Quran.setFav(a, v);
    a.fav = v; a.updated = Date.now();
    await Store.putAlbums([a]); await refresh();
    toast(v ? T('On the Most loved shelf.') : T('Taken off the shelf.'));
  }

  // Buttons shown with an album wherever it opens: play, ♥, Up next, edit, links.
  function actions(a, opts = {}) {
    const n = playable(a).length;
    return `${n ? `<button type="button" class="pill solid" data-act="play" data-album="${a.id}"><svg><use href="#i-play"/></svg> ${T('Play')}</button>` : ''}
      <button type="button" class="pill heart" data-act="fav" data-album="${a.id}" aria-pressed="${!!a.fav}" aria-label="${T('Most loved')}"><svg><use href="#i-heart"/></svg></button>
      ${n ? `<button type="button" class="pill" data-act="queue" data-album="${a.id}">${T('Up next')}</button>` : ''}
      ${a.virtual ? '' : `<button type="button" class="pill" data-act="edit" data-album="${a.id}"><svg><use href="#i-edit"/></svg> ${T('Edit')}</button>`}
      ${(a.links || []).map(l => `<a class="pill ghost" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.name || new URL(l.url).hostname.replace(/^www\./, ''))} ↗</a>`).join('')}
      ${opts.find && !n ? findLinks(a) : ''}`;
  }
  // Where to look for something you don't have yet: searches on the big sites (links for you to open).
  function findLinks(a) {
    const q = encodeURIComponent([a.title, a.artist].filter(Boolean).join(' '));
    return [['YouTube', `https://www.youtube.com/results?search_query=${q}`], ['Spotify', `https://open.spotify.com/search/${q}`], ['Anghami', `https://play.anghami.com/search/${q}`]]
      .map(([n, u]) => `<a class="pill ghost" href="${u}" target="_blank" rel="noopener">${n} ↗</a>`).join('');
  }
  const byAlbumId = id => data.byId.get(id) || window.Quran?.album(id);
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const a = byAlbumId(b.dataset.album);
    if (!a) return;
    const act = b.dataset.act;
    if (act === 'play') playAlbum(a, b.dataset.track || 0, { vinyl: !!b.closest('.record') });
    else if (act === 'fav') setFav(a, !a.fav);
    else if (act === 'queue') { Player.add(playable(a).map(t => item(t, a)), true); toast(T('Added to Up next.')); }
    else if (act === 'edit') openEdit(a);
    else if (act === 'open') open(a);
    else if (act === 'have') openEdit(a, { have: true });
  });

  // ---------- Toast ----------
  let toastTimer;
  function toast(text, fn, label) {
    $('toastText').textContent = text;
    $('toastAct').hidden = !fn; $('toastAct').textContent = label || T('Undo');
    $('toastAct').onclick = () => { $('toast').hidden = true; fn?.(); };
    $('toast').hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, fn ? 7000 : 3500);
  }

  // ---------- Search: "Do I have it?" ----------
  const q = $('q'), answer = $('answer');
  function searchAll(text) {
    const albums = data.albums.map(a => ({ kind: 'album', a, title: a.title, artist: a.artist, more: [a.genre, ...(data.byAlbum.get(a.id) || []).map(t => t.title)].join(' ') }));
    const tracks = data.tracks.map(t => ({ kind: 'track', t, a: data.byId.get(t.albumId), title: t.title, artist: t.artist || data.byId.get(t.albumId)?.artist }));
    const quran = window.Quran ? Quran.searchItems() : [];
    return Match.search([...albums, ...tracks, ...quran], text).slice(0, 40);
  }
  function showAnswer() {
    const text = q.value.trim();
    if (!text) { answer.hidden = true; return; }
    const res = searchAll(text), good = res.filter(r => r.score >= Match.NEAR);
    const have = good.filter(r => r.item.kind === 'surah' || r.item.kind === 'reciter' || (r.item.a && !r.item.a.want));
    const want = good.filter(r => r.item.a?.want);
    const head = have.length ? `<p class="yes">${T('Yes, you have it.')}</p>` : want.length ? `<p class="maybe">${T('It’s on your To listen list.')}</p>`
      : res.length ? `<p class="maybe">${T('Not exactly. Close matches:')}</p>` : `<p class="no">${T('No, it isn’t here.')}</p>`;
    const row = r => {
      const it = r.item;
      if (it.kind === 'album') return `<li><button type="button" data-res="album" data-id="${it.a.id}"><img src="${Art.src(it.a)}" alt=""><span><b dir="auto">${esc(it.a.title)}</b><small dir="auto">${esc([it.a.artist, kindName(it.a.kind), it.a.want ? T('To listen') : ''].filter(Boolean).join(' · '))}</small></span></button></li>`;
      if (it.kind === 'track') return `<li><button type="button" data-res="track" data-id="${it.t.id}"><img src="${it.a ? Art.src(it.a) : ''}" alt=""><span><b dir="auto">${esc(it.t.title)}</b><small dir="auto">${esc([it.artist, it.a?.title].filter(Boolean).join(' · '))}</small></span><svg class="go"><use href="#i-play"/></svg></button></li>`;
      return Quran.resultRow(it);
    };
    answer.innerHTML = head + `<ul>${res.slice(0, 14).map(row).join('')}</ul>` +
      (have.length ? '' : `<button type="button" class="pill solid" data-res="wish">${T('Add “{t}” to To listen', { t: esc(text) })}</button>`);
    answer.hidden = false;
  }
  q.addEventListener('input', showAnswer);
  q.addEventListener('focus', showAnswer);
  q.addEventListener('keydown', e => { if (e.key === 'Escape') { q.value = ''; answer.hidden = true; q.blur(); } if (e.key === 'Enter') answer.querySelector('[data-res]')?.click(); });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.search')) answer.hidden = true; });
  answer.addEventListener('click', async e => {
    const b = e.target.closest('[data-res]');
    if (!b) return;
    const kind = b.dataset.res;
    answer.hidden = true;
    if (kind === 'album') open(data.byId.get(b.dataset.id));
    else if (kind === 'track') { const t = data.trackById.get(b.dataset.id), a = data.byId.get(t.albumId); playAlbum(a, t.id); }
    else if (kind === 'wish') { const p = Match.parseLine(q.value); await addWish([{ ...p, kind: 'song' }]); q.value = ''; }
    else window.Quran?.onResult(b);
  });

  async function addWish(list) {
    const fresh = [];
    for (const x of list) {
      if (!x.title) continue;
      const dup = data.albums.find(a => Match.same(a, x));
      if (dup) { if (!dup.want && !playable(dup).length) { dup.want = true; fresh.push(dup); } continue; }
      fresh.push(Store.album({ ...x, want: true }));
    }
    if (!fresh.length) return toast(T('Already here.'));
    await Store.putAlbums(fresh); await refresh();
    toast(I18N.lang === 'ar' ? `أضيف إلى «للاستماع»: ${I18N.N(fresh.length, '', '', ['عنصر واحد', 'عنصران', 'عناصر', 'عنصرًا'])}` : `Added ${fresh.length} to To listen.`);
    location.hash = '#wish';
  }

  // ---------- Edit an album ----------
  const form = $('editForm');
  let editing = null, editTracks = [], newFiles = new Map(), newCover;
  function openEdit(a, preset = {}) {
    editing = a ? { ...a, ...preset } : Store.album({ kind: 'song', have: true, title: '', ...preset });
    editTracks = (a ? tracksOf(a) : []).map(t => ({ ...t }));
    newFiles = new Map(); newCover = undefined;
    $('edit-h').textContent = a ? T('Album') : T('New album');
    for (const k of ['kind', 'title', 'artist', 'year', 'genre', 'notes']) form.elements[k].value = editing[k] || '';
    for (const k of ['fav', 'have', 'want']) form.elements[k].checked = !!editing[k];
    form.elements.links.value = (editing.links || []).map(l => (l.name ? l.name + ' - ' : '') + l.url).join('\n');
    $('eCover').src = Art.src(editing);
    $('eDelete').hidden = !a;
    drawEditTracks();
    $('edit').showModal();
  }
  function drawEditTracks() {
    $('eTracks').innerHTML = editTracks.map((t, i) => `<li><input value="${esc(t.title)}" data-i="${i}" dir="auto" aria-label="${T('Title')}">
      <small>${t.file ? (newFiles.has(t.id) ? T('new file') : T('file')) : t.url ? T('link') : ''}${t.dur ? ' · ' + fmt(t.dur) : ''}</small>
      <button type="button" data-up="${i}" aria-label="${T('Move up')}" ${i ? '' : 'disabled'}>↑</button><button type="button" data-rm="${i}" aria-label="${T('Remove')}">✕</button></li>`).join('');
  }
  $('eTracks').addEventListener('input', e => { const i = e.target.dataset.i; if (i != null) editTracks[i].title = e.target.value; });
  $('eTracks').addEventListener('click', e => {
    const up = e.target.dataset.up, rm = e.target.dataset.rm;
    if (up) { const i = +up; [editTracks[i - 1], editTracks[i]] = [editTracks[i], editTracks[i - 1]]; drawEditTracks(); }
    if (rm) { editTracks.splice(+rm, 1); drawEditTracks(); }
  });
  $('eFiles').addEventListener('change', async e => {
    for (const f of e.target.files) {
      const tags = await ID3.read(f), p = Match.parseFile(f.name);
      const t = Store.track({ title: tags.title || p.title, artist: tags.artist || p.artist, n: tags.n || p.n, file: true, size: f.size, type: f.type });
      newFiles.set(t.id, f); editTracks.push(t);
      if (!editing.cover && !newCover && tags.picture) { try { newCover = await Art.shrink(tags.picture); $('eCover').src = newCover.url; } catch { } }
    }
    e.target.value = ''; form.elements.have.checked = true; drawEditTracks();
  });
  $('eAddLink').onclick = () => {
    const url = prompt(T('Address of an audio file (https://…)'));
    const u = url && Store.link({ url })?.url;
    if (!u) return;
    editTracks.push(Store.track({ title: decodeURIComponent(u.split('/').pop().replace(/\.\w+$/, '')) || T('Link'), url: u }));
    drawEditTracks();
  };
  $('eCoverFile').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try { newCover = await Art.shrink(f); $('eCover').src = newCover.url; } catch { toast(T('That picture couldn’t be read.')); }
    e.target.value = '';
  });
  $('eCoverClear').onclick = () => { newCover = null; $('eCover').src = Art.src({ ...editing, cover: '' }); };
  $('eDelete').onclick = async () => {
    const a = data.byId.get(editing.id);
    if (!a || !confirm(T('Delete “{t}” and its stored audio files? This can’t be undone.', { t: a.title }))) return;
    $('edit').close();
    await Store.removeAlbums([a.id]); await refresh();
    toast(T('Deleted.'));
  };
  $('edit').addEventListener('close', async () => {
    if ($('edit').returnValue !== 'save') return;
    const f = form.elements;
    const links = f.links.value.split('\n').map(l => { const m = l.match(/^(.*?)\s*-\s*(\S+:\/\/\S+|\S+\.\S+)$/); return m ? { name: m[1], url: m[2] } : { url: l }; }).map(Store.link).filter(Boolean);
    const a = Store.album({ ...editing, kind: f.kind.value, title: f.title.value, artist: f.artist.value, year: f.year.value, genre: f.genre.value, notes: f.notes.value,
      fav: f.fav.checked, have: f.have.checked, want: f.want.checked, links, updated: Date.now(),
      cover: newCover === null ? '' : newCover ? newCover.url : editing.cover, hue: newCover ? newCover.hue : editing.hue });
    const old = data.byAlbum.get(a.id) || [];
    const keep = editTracks.map((t, i) => Store.track({ ...t, n: i + 1 }, a.id));
    if (keep.some(t => t.file || t.url)) { a.have = true; a.want = false; }
    for (const t of keep) if (newFiles.has(t.id)) await Store.putAudio(t.id, newFiles.get(t.id));
    await Store.putAlbums([a]);
    await Store.putTracks(keep);
    const gone = old.filter(t => !keep.some(k => k.id === t.id)).map(t => t.id);
    if (gone.length) await Store.removeTracks(gone);
    if (newFiles.size) Store.persist();
    await refresh();
    toast(T('Saved.'));
  });
  form.addEventListener('submit', e => { if (e.submitter?.value === 'save' && !form.elements.title.value.trim()) { e.preventDefault(); form.elements.title.focus(); } });

  // ---------- Import audio files ----------
  const box = $('importBox');
  function openImport(kind) { if (kind) $('impKind').value = kind; $('impState').textContent = ''; $('impBar').hidden = true; box.showModal(); }
  const duration = f => new Promise(ok => {
    const a = new Audio(), url = URL.createObjectURL(f), done = d => { URL.revokeObjectURL(url); ok(isFinite(d) ? d : 0); };
    a.preload = 'metadata'; a.onloadedmetadata = () => done(a.duration); a.onerror = () => done(0); setTimeout(() => done(0), 5000); a.src = url;
  });
  async function importFiles(files) {
    files = [...files].filter(f => /^audio\//.test(f.type) || /\.(mp3|m4a|aac|ogg|opus|wav|flac|weba|webm)$/i.test(f.name));
    if (!files.length) return toast(T('No audio files there.'));
    const kind = $('impKind').value, fav = $('impFav').checked;
    $('impBar').hidden = false; $('impBar').max = files.length; $('impBar').value = 0;
    const groups = new Map();
    let k = 0;
    for (const f of files) {
      const tags = await ID3.read(f), p = Match.parseFile(f.name);
      const folder = (f.webkitRelativePath || '').split('/').slice(-2, -1)[0] || '';
      const artist = tags.albumArtist || tags.artist || p.artist || '';
      const albumTitle = tags.album || folder || (artist ? T('Singles') : (tags.title || p.title));
      const key = (albumTitle + '|' + artist).toLowerCase();
      if (!groups.has(key)) groups.set(key, { title: albumTitle, artist, year: tags.year, genre: tags.genre, picture: tags.picture, files: [] });
      const g = groups.get(key);
      if (!g.picture && tags.picture) g.picture = tags.picture;
      g.files.push({ f, title: tags.title || p.title, artist: tags.artist && tags.artist !== artist ? tags.artist : '', n: tags.n || p.n });
      $('impBar').value = ++k; $('impState').textContent = T('Reading {n} of {all}…', { n: k, all: files.length });
    }
    let added = 0, albums = 0;
    for (const g of groups.values()) {
      let a = data.albums.find(x => x.kind === kind && Match.same(x, g));
      const isNew = !a;
      a = a ? { ...a } : Store.album({ kind, title: g.title, artist: g.artist, year: g.year, genre: g.genre });
      a.have = true; a.want = false; if (fav) a.fav = true; a.updated = Date.now();
      if (!a.cover && g.picture) { try { const c = await Art.shrink(g.picture); a.cover = c.url; a.hue = c.hue; } catch { } }
      const have = (data.byAlbum.get(a.id) || []).slice(), list = [];
      g.files.sort((x, y) => x.n - y.n || x.f.name.localeCompare(y.f.name, undefined, { numeric: true }));
      for (const x of g.files) {
        if (have.some(t => t.title === x.title && t.size === x.f.size)) continue;       // already imported
        const t = Store.track({ title: x.title, artist: x.artist, n: x.n || have.length + list.length + 1, file: true, size: x.f.size, type: x.f.type, dur: await duration(x.f) }, a.id);
        await Store.putAudio(t.id, x.f);
        list.push(t); added++;
        $('impState').textContent = T('Saving {n} of {all}…', { n: added, all: files.length });
      }
      if (!list.length && !isNew) continue;
      await Store.putAlbums([a]); await Store.putTracks(list); albums++;
    }
    Store.persist();
    await refresh();
    $('impBar').hidden = true;
    $('impState').textContent = T('Added {n} in {a}.', { n: I18N.N(added, 'track', 'tracks', ['مقطع واحد', 'مقطعان', 'مقاطع', 'مقطعًا']), a: I18N.N(albums, 'album', 'albums', ['ألبوم واحد', 'ألبومان', 'ألبومات', 'ألبومًا']) });
    toast(T('Added {n} in {a}.', { n: I18N.N(added, 'track', 'tracks', ['مقطع واحد', 'مقطعان', 'مقاطع', 'مقطعًا']), a: I18N.N(albums, 'album', 'albums', ['ألبوم واحد', 'ألبومان', 'ألبومات', 'ألبومًا']) }));
    if (added) setTimeout(() => box.close(), 1200);
  }
  $('impFiles').addEventListener('change', e => { importFiles(e.target.files); e.target.value = ''; });
  $('impDir').addEventListener('change', e => { importFiles(e.target.files); e.target.value = ''; });
  const drop = $('drop');
  drop.addEventListener('dragover', e => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', async e => {
    e.preventDefault(); drop.classList.remove('over');
    const files = [], walk = async entry => {
      if (entry.isFile) files.push(await new Promise(ok => entry.file(ok)));
      else if (entry.isDirectory) { const r = entry.createReader(); let batch; do { batch = await new Promise(ok => r.readEntries(ok)); for (const x of batch) await walk(x); } while (batch.length); }
    };
    const entries = [...e.dataTransfer.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean);
    if (entries.length) for (const x of entries) await walk(x); else files.push(...e.dataTransfer.files);
    importFiles(files);
  });
  // Files dropped anywhere on the page open the import window.
  addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files') && !box.open) { e.preventDefault(); } });
  addEventListener('drop', e => { if (!box.open && e.dataTransfer.files.length && !e.target.closest('#drop')) { e.preventDefault(); openImport(); importFiles(e.dataTransfer.files); } });

  // ---------- Quick list and links ----------
  $('quickBox').addEventListener('close', () => {
    if ($('quickBox').returnValue !== 'add') return;
    const kind = $('quickKind').value, lines = $('quickText').value.split('\n').map(Match.parseLine).filter(x => x.title).map(x => ({ ...x, kind }));
    $('quickText').value = '';
    addWish(lines);
  });
  $('linkBox').addEventListener('close', async () => {
    if ($('linkBox').returnValue !== 'add') return;
    const u = Store.link({ url: $('linkUrl').value })?.url;
    if (!u) return toast(T('That address doesn’t look right.'));
    const audio = /\.(mp3|m4a|aac|ogg|opus|wav|flac)(\?|$)/i.test(u);
    const title = $('linkTitle').value.trim() || decodeURIComponent(new URL(u).pathname.split('/').pop().replace(/\.\w+$/, '')) || new URL(u).hostname;
    const a = Store.album({ kind: $('linkKind').value, title, artist: $('linkArtist').value, have: audio, want: !audio, links: audio ? [] : [{ name: '', url: u }] });
    await Store.putAlbums([a]);
    if (audio) await Store.putTracks([Store.track({ title, url: u, n: 1 }, a.id)]);
    ['linkUrl', 'linkTitle', 'linkArtist'].forEach(id => { $(id).value = ''; });
    await refresh(); toast(T('Added.'));
  });

  // ---------- Up next ----------
  function drawQueue() {
    const S = Player.S;
    $('queueList').innerHTML = S.queue.map((x, i) => `<li class="${i === S.i ? 'now' : ''}"><button type="button" data-q="${i}"><img src="${Art.src(x.album)}" alt=""><span><b dir="auto">${esc(x.track.title)}</b><small dir="auto">${esc(x.track.artist || x.album.artist || x.album.title)}</small></span></button>${i === S.i ? '' : `<button type="button" class="rm" data-qrm="${i}" aria-label="${T('Remove')}">✕</button>`}</li>`).join('') || `<li class="none">${T('Nothing in the list.')}</li>`;
  }
  $('queueList').addEventListener('click', e => { const p = e.target.closest('[data-q]'), r = e.target.closest('[data-qrm]'); if (r) { Player.remove(+r.dataset.qrm); drawQueue(); } else if (p) { Player.jump(+p.dataset.q); drawQueue(); } });
  $('queueClear').onclick = () => { Player.clear(); drawQueue(); };
  const openQueue = () => { drawQueue(); $('queueBox').showModal(); $('queueList').querySelector('.now')?.scrollIntoView({ block: 'center' }); };

  // ---------- Backup ----------
  async function backup() {
    const [albums, tracks, hifz, quran, log] = await Promise.all([Store.albums(), Store.tracks(), Store.get('hifz'), Store.get('quran'), Store.get('log')]);
    const out = { app: 'samai', version: 1, saved: new Date().toISOString(), albums, tracks, kv: { hifz, quran, log } };
    const blob = new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = `samai-backup-${out.saved.slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    localStorage.setItem('samai-backed', Date.now());
    toast(T('Backup saved. Audio files aren’t in it: keep your own copies of them.'));
  }
  async function restore(text) {
    let x;
    try { x = JSON.parse(text); } catch { return toast(T('That file isn’t a Samā’ī backup.')); }
    if (x?.app !== 'samai' || !Array.isArray(x.albums)) return toast(T('That file isn’t a Samā’ī backup.'));
    const have = new Map(data.albums.map(a => [a.id, a])), albums = [], tracks = [];
    for (const r of x.albums) { const a = Store.album(r), old = have.get(a.id); if (!old || old.updated < a.updated) albums.push(a); }
    const ids = new Set([...data.albums.map(a => a.id), ...albums.map(a => a.id)]);
    for (const r of x.tracks || []) { const t = Store.track(r, r.albumId); if (ids.has(t.albumId) && !data.trackById.has(t.id)) tracks.push(t); }
    await Store.putAlbums(albums); await Store.putTracks(tracks);
    // Memorization and the Quran settings: the backup's marks are added to these.
    if (x.kv?.hifz && typeof x.kv.hifz === 'object') {
      const mine = (await Store.get('hifz')) || {};
      for (const [k, v] of Object.entries(x.kv.hifz)) if (/^\d{1,3}$/.test(k) && ['done', 'learning', 'revise'].includes(v) && !mine[k]) mine[k] = v;
      await Store.set('hifz', mine);
    }
    if (x.kv?.quran && !(await Store.get('quran'))) await Store.set('quran', x.kv.quran);
    if (x.kv?.log && !(await Store.get('log'))) await Store.set('log', x.kv.log);
    await refresh(); window.Quran?.reload();
    const missing = tracks.filter(t => t.file).length;
    toast(T('Restored {n}.', { n: I18N.N(albums.length, 'album', 'albums', ['ألبوم واحد', 'ألبومان', 'ألبومات', 'ألبومًا']) }) + (missing ? ' ' + T('{m} need their audio files added again.', { m: I18N.N(missing, 'track', 'tracks', ['مقطع واحد', 'مقطعان', 'مقاطع', 'مقطعًا']) }) : ''));
  }
  $('restoreFile').addEventListener('change', async e => { const f = e.target.files[0]; if (f) restore(await f.text()); e.target.value = ''; });

  // ---------- Samples ----------
  async function addSamples() {
    const albums = [], tracks = [], day = 864e5;
    for (const s of window.SAMPLES) {
      if (data.byId.has(s.album.id)) continue;
      const a = Store.album(s.album); a.added = Date.now() - albums.length * 3 * day; albums.push(a);
      s.tracks.forEach(([title, file, plays], i) => tracks.push(Store.track({ id: 't-' + a.id.slice(2) + '-' + i, title, artist: a.artist, n: i + 1,
        url: `assets/demo/${file}.mp3`, plays: plays || 0, last: plays ? Date.now() - ((i * 5 + albums.length) % 20) * day : 0 }, a.id)));
    }
    await Store.putAlbums(albums); await Store.putTracks(tracks);
    // Listening history, memorization and favourite reciters, only where there are none yet.
    const st = window.SAMPLE_STATS?.(), mark = {};
    if (st) {
      if (!(await Store.get('log'))) { await Store.set('log', st.log); mark.log = true; }
      if (!Object.keys((await Store.get('hifz')) || {}).length) { await Store.set('hifz', st.hifz); mark.hifz = true; }
      const q = (await Store.get('quran')) || {};
      if (!Object.keys(q.plays || {}).length && !(q.fav || []).length) {
        const R = window.QURAN.RECITERS, fav = st.reciters.map(x => typeof x === 'string' ? x : (r => r && r[0] + ':0')(R.find(r => x.test(r[2])))).filter(Boolean);
        await Store.set('quran', { ...q, plays: st.quranPlays, fav }); mark.quran = true;
      }
      if (Object.keys(mark).length) await Store.set('sampleStats', mark);
      await window.Quran?.reload();
    }
    await refresh();
    toast(T('Sample albums added. More > Remove sample albums clears them.'));
  }
  async function removeSamples() {
    const ids = data.albums.filter(a => a.sample).map(a => a.id);
    if (!ids.length) return toast(T('There are no sample albums.'));
    await Store.removeAlbums(ids);
    const mark = await Store.get('sampleStats');
    if (mark) {
      if (mark.log) await Store.set('log', null);
      if (mark.hifz) await Store.set('hifz', {});
      if (mark.quran) { const q = (await Store.get('quran')) || {}; await Store.set('quran', { ...q, plays: {}, fav: [] }); }
      await Store.set('sampleStats', null);
      await window.Quran?.reload();
    }
    await refresh(); toast(T('Sample albums removed.'));
  }

  // ---------- About ----------
  function about() {
    $('aboutText').innerHTML = `<p>${T('Samā’ī is a personal library of the music, songs, anasheed and Quran recitations you listen to. Search it before downloading or buying something, play it anywhere, and keep it with you offline.')}</p>
    <h3>${T('Where things are kept')}</h3><p>${T('Everything stays in this browser on this device: albums, lists, memorization, and the audio files you import. Nothing is uploaded. Move it to another device with a backup file (the audio files themselves aren’t in backups).')}</p>
    <h3>${T('Designs')}</h3><ul>
      <li>Disc Shelf — <a href="https://codepen.io/editor/Maseone/pen/01a1db16-3225-717f-b821-64edce8546ab" target="_blank" rel="noopener">Pavel Troshkin</a></li>
      <li>Interactive Record Player — <a href="http://tympanus.net/codrops/?p=27200" target="_blank" rel="noopener">Codrops</a></li>
      <li>Musical Interactions — <a href="http://tympanus.net/codrops/?p=28980" target="_blank" rel="noopener">Codrops</a> (SiriWave by Caffeina)</li>
      <li>Cassette Tape Player — <a href="https://codepen.io/sankar254" target="_blank" rel="noopener">Sankar</a>, design by <a href="https://dribbble.com/inspired_monster" target="_blank" rel="noopener">Inspired Monster</a></li></ul>
    <h3>${T('Sounds and data')}</h3><ul>
      <li>${T('Quran recitations stream from')} <a href="https://mp3quran.net" target="_blank" rel="noopener">mp3quran.net</a>.</li>
      <li>${T('Sample albums: remixes by Ivan Chew, CC BY 3.0,')} <a href="http://ccmixter.org/people/ramblinglibrarian/profile" target="_blank" rel="noopener">ccMixter</a>.</li>
      <li>${T('Vinyl crackle by Chia (99Sounds); room sounds from the OpenAIR library, CC BY-SA.')}</li>
      <li>${T('Fonts: Quicksand, Arapey, Lato, Gochi Hand, Amiri, Markazi Text and Noto Sans Arabic (SIL Open Font License).')}</li></ul>`;
    $('aboutBox').showModal();
  }

  // ---------- Menu ----------
  function act(what) {
    $('menu').hidePopover?.();
    const go = {
      import: () => openImport(), folder: () => { openImport(); $('impDir').click(); }, link: () => $('linkBox').showModal(), quick: () => $('quickBox').showModal(),
      queue: openQueue, reports: () => { location.hash = ''; location.hash = '#reports'; }, backup, restore: () => $('restoreFile').click(),
      samples: addSamples, unsample: removeSamples, lang: () => I18N.set(I18N.lang === 'ar' ? 'en' : 'ar'), about,
      add: () => openEdit(null), search: () => q.focus(), quran: () => { location.hash = '#quran'; },
    }[what];
    return go?.();
  }
  $('menu').addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (b && b.dataset.do !== 'app') act(b.dataset.do); });
  document.addEventListener('click', e => { const b = e.target.closest('[data-do]:not(#menu [data-do])'); if (b) act(b.dataset.do); const i = e.target.closest('[data-import]'); if (i) openImport(i.dataset.import); });
  $('addBtn').onclick = () => openEdit(null);
  addEventListener('langchange', () => draw());

  // ---------- The dock ----------
  const dock = $('dock');
  function dockState() {
    const it = Player.current(), S = Player.S;
    dock.hidden = !it;
    document.body.classList.toggle('has-dock', !!it);
    if (!it) return;
    $('dockTitle').textContent = it.track.title;
    $('dockSub').textContent = [it.track.artist || it.album.artist, it.album.title].filter(Boolean).join(' · ');
    $('dockArt').style.setProperty('--art', `url("${Art.src(it.album)}")`);
    $('dockArt').classList.toggle('spin', S.playing);
    $('dockPlay').innerHTML = `<svg><use href="#i-${S.playing ? 'pause' : 'play'}"/></svg>`;
    $('dockPlay').setAttribute('aria-label', S.playing ? T('Pause') : T('Play'));
    dock.classList.toggle('loading', S.loading);
    $('dockShuffle').setAttribute('aria-pressed', S.shuffle);
    $('dockRepeat').setAttribute('aria-pressed', S.repeat !== 'off'); $('dockRepeatOne').hidden = S.repeat !== 'one';
    $('dockSpeed').textContent = S.rate + '×';
    $('dockVol').value = Math.round(S.volume * 100);
    document.title = S.playing ? `▶ ${it.track.title} · سماعي` : 'Samā\'ī · سماعي';
  }
  let seeking = false;
  function dockTime() {
    const d = Player.duration, t = Player.time;
    $('dockAt').textContent = fmt(t); $('dockDur').textContent = fmt(d);
    if (!seeking) $('dockSeek').value = d ? Math.round(t / d * 1000) : 0;
    $('dockSeek').style.setProperty('--p', (d ? t / d * 100 : 0) + '%');
  }
  function dockSleep() {
    const S = Player.S, left = S.sleepEnd ? '⏹' : S.sleepAt ? Math.max(1, Math.round((S.sleepAt - Date.now()) / 60000)) + '′' : '';
    $('dockSleepLeft').hidden = !left; $('dockSleepLeft').textContent = left;
    $('dockSleep').setAttribute('aria-pressed', !!left);
  }
  setInterval(dockSleep, 30000);
  Player.on(type => {
    if (type === 'time') return dockTime();
    if (type === 'sleep') return dockSleep();
    if (type === 'state' || type === 'track' || type === 'queue') { dockState(); dockTime(); if ($('queueBox').open) drawQueue(); }
    if (type === 'played') { const it = Player.current(); if (it && !it.track.virtual) { const t = data.trackById.get(it.track.id); if (t && t !== it.track) Object.assign(t, it.track); } }
  });
  $('dockPlay').onclick = () => Player.toggle();
  $('dockPrev').onclick = () => Player.prev();
  $('dockNext').onclick = () => Player.next();
  $('dockSeek').addEventListener('input', () => { seeking = true; $('dockAt').textContent = fmt($('dockSeek').value / 1000 * Player.duration); });
  $('dockSeek').addEventListener('change', () => { Player.seek($('dockSeek').value / 1000 * Player.duration); seeking = false; });
  $('dockShuffle').onclick = () => Player.setShuffle(!Player.S.shuffle);
  $('dockRepeat').onclick = () => Player.setRepeat({ off: 'all', all: 'one', one: 'off' }[Player.S.repeat]);
  $('dockSpeed').onclick = () => { const r = [0.75, 1, 1.25, 1.5, 2], k = r.indexOf(Player.S.rate); Player.setRate(r[(k + 1) % r.length]); };
  $('dockSleep').onclick = () => {
    const v = Player.sleepCycle();
    toast(v === 'end' ? T('Stops at the end of this track.') : v ? T('Stops in {m} minutes.', { m: v }) : T('Sleep timer off.'));
  };
  $('dockQueue').onclick = openQueue;
  $('dockVol').addEventListener('input', e => Player.setVolume(e.target.value / 100));
  $('dockArt').onclick = () => { const it = Player.current(); if (!it) return; if (it.album.kind === 'quran' && it.album.virtual) location.hash = '#quran'; else if (it.album.kind === 'nasheed') location.hash = '#anasheed'; else window.Records?.open(it.album, true); };
  // Keys: space plays or pauses, the media keys work through the lock-screen controls.
  addEventListener('keydown', e => {
    if (e.target.closest('input, textarea, select, [contenteditable], dialog .single, #shelf') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === ' ' && Player.current()) { e.preventDefault(); Player.toggle(); }
    else if (e.key === '/') { e.preventDefault(); q.focus(); }
  });

  // ---------- Now playing band: a piano lit by the music, or a voice wave for anasheed and recitation ----------
  const keys = $('keysviz'), WHITE = 35, kw = 1040 / WHITE;
  {
    let s = '', black = [];
    for (let i = 0; i < WHITE; i++) {
      s += `<rect class="w" x="${i * kw}" y="0" width="${kw - 1.5}" height="120" rx="3"/>`;
      if ([0, 1, 3, 4, 5].includes(i % 7) && i < WHITE - 1) black.push(`<rect class="b" x="${i * kw + kw * 0.68}" y="0" width="${kw * 0.62}" height="74" rx="2"/>`);
    }
    keys.innerHTML = s + black.join('');
  }
  const keyEls = [...keys.querySelectorAll('rect')], order = keyEls.slice().sort((a, b) => +a.getAttribute('x') - +b.getAttribute('x'));
  let wave, raf = 0, bandSeen = true;
  new IntersectionObserver(([e]) => { bandSeen = e.isIntersecting; loop(); }).observe($('nowband'));
  function loop() {
    cancelAnimationFrame(raf);
    const it = Player.current(), voice = it && (it.album.kind === 'quran' || it.album.kind === 'nasheed');
    $('nowband').classList.toggle('voice', !!voice);
    // The wave draws only while it can be seen.
    if (wave) { if (bandSeen && voice) { if (!wave.run) wave.start(); } else wave.stop(); }
    if (!bandSeen || !Player.S.playing) { order.forEach(k => k.style.removeProperty('--on')); wave?.setAmplitude(0.05); return; }
    if (voice) { wave?.setAmplitude(Math.max(0.08, Player.level())); }
    else {
      const f = Player.spectrum(), n = order.length, bins = f.length * 0.55;
      for (let i = 0; i < n; i++) { const lo = Math.floor(Math.pow(i / n, 2) * bins), hi = Math.max(lo + 1, Math.floor(Math.pow((i + 1) / n, 2) * bins)); let m = 0; for (let j = lo; j < hi; j++) m = Math.max(m, f[j]); order[i].style.setProperty('--on', (m / 255) ** 2.2); }
    }
    raf = requestAnimationFrame(loop);
  }
  function band() {
    const it = Player.current();
    $('bandKicker').textContent = !it ? T('Nothing playing') : it.album.kind === 'quran' ? T('Reciting now') : T('Now playing');
    $('bandTitle').textContent = it ? it.track.title : "Samā'ī · سماعي";
    $('bandSub').textContent = it ? [it.track.artist || it.album.artist, it.album.title].filter(Boolean).join(' · ') : '';
    if (!wave && window.SiriWave) { wave = new SiriWave({ container: $('bandWave'), style: 'ios9', cover: true, width: 1200, height: 240, speed: 0.06, amplitude: 0.05, autostart: true }); }
    loop();
  }
  Player.on(type => { if (type === 'state' || type === 'track') band(); });
  addEventListener('langchange', band);

  // ---------- Starting ----------
  window.App = { $, esc, fmt, data, kindName, register: fn => sections.push(fn), refresh, draw, toast, open, openEdit, openImport, importFiles, playAlbum, tracksOf, playable, item, actions, findLinks, setFav, resolve, act, restore, addSamples, byAlbumId };
  Store.onChange(() => refresh());

  addEventListener('DOMContentLoaded', async () => {
    await refresh();
    band();
    // Put back what was playing, paused where it stopped.
    try {
      const now = JSON.parse(localStorage.getItem('samai-now') || 'null');
      if (now?.q?.length) { const items = now.q.map(resolve).filter(Boolean); if (items.length) Player.restore(items, Math.min(now.i, items.length - 1), now.at); }
    } catch { }
    // An empty library offers the sample albums.
    if (!data.albums.length && !localStorage.getItem('samai-offered')) {
      localStorage.setItem('samai-offered', '1');
      toast(T('Your library is empty. Try it with sample albums?'), addSamples, T('Add samples'));
    }
  });
})();

// The section tab of whatever is on screen, in solid ink (as in the books app).
addEventListener('DOMContentLoaded', () => {
  const links = [...document.querySelectorAll('#strip a')], seen = new Map();
  const io = new IntersectionObserver(es => {
    for (const e of es) seen.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0);
    const best = [...seen].sort((a, b) => b[1] - a[1])[0];
    for (const a of links) {
      const on = best && best[1] > 0 && a.getAttribute('href') === '#' + best[0];
      if (on && !a.hasAttribute('aria-current')) { a.setAttribute('aria-current', 'true'); const st = a.parentElement; st.scrollTo({ left: a.offsetLeft - (st.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' }); } else if (!on) a.removeAttribute('aria-current');
    }
  }, { rootMargin: '-160px 0px -35% 0px', threshold: [0, .1, .25, .5, .75, 1] });
  for (const a of links) { const s = document.querySelector(a.getAttribute('href')); if (s) io.observe(s); }
});
