// Quran: every surah by any reciter of mp3quran.net, in the bands of Codrops' Musical Interactions (its cream and blue,
// Arapey, and SiriWave following the reciter's voice). Recitations stream, or are saved in this browser to play offline.
// Memorization is marked surah by surah (learning, memorized, revising) and counted in pages of the Madinah mushaf.
(function () {
  const { $, esc } = App;
  const { SURAHS } = window.QURAN;
  let RECITERS = window.QURAN.RECITERS;
  const pad = n => String(n).padStart(3, '0');
  const ar = () => I18N.lang === 'ar';
  let st = { r: 123, m: 1, fav: [], repeat: false, pos: {}, plays: {} };    // 123: Mishary Alafasy, Hafs, murattal
  let hifz = {}, offline = new Set(), show = 'all', find = '';

  // ---------- Reciters and their recitations ----------
  const reciter = id => RECITERS.find(r => r[0] === +id);
  const moshafs = r => r ? r[3] : [];
  const nameOf = r => (ar() ? r[1] : r[2] || r[1]);
  const moshafName = m => (ar() ? m[0] : m[1] || m[0]);
  const surahsOf = m => m[3] ? m[3].split(',').map(Number) : SURAHS.map((_, i) => i + 1);
  const hueOf = rid => 150 + (rid * 37) % 110;
  function album(id) {
    const m = /^q-(\d+)-(\d+)$/.exec(id || ''); if (!m) return null;
    const r = reciter(m[1]), ms = moshafs(r)[+m[2]];
    if (!r || !ms) return null;
    return { id, kind: 'quran', virtual: true, rid: r[0], mi: +m[2], title: nameOf(r), artist: moshafName(ms), hue: hueOf(r[0]), cover: '', fav: st.fav.includes(`${r[0]}:${m[2]}`), links: [], added: 0, year: '' };
  }
  const surahTitle = n => ar() ? `سورة ${SURAHS[n - 1][0]}` : `${n}. ${SURAHS[n - 1][1]}`;
  function track(a, n) {
    const ms = moshafs(reciter(a.rid))[a.mi], id = `q:${a.rid}:${a.mi}:${pad(n)}`;
    return { id, virtual: true, n, title: surahTitle(n), artist: a.title, url: ms[2] + pad(n) + '.mp3', dur: st.dur?.[id] || 0, pos: st.pos[id] || 0, plays: st.plays[n] || 0 };
  }
  const tracksOf = a => surahsOf(moshafs(reciter(a.rid))[a.mi]).map(n => track(a, n));
  const cur = () => album(`q-${st.r}-${st.m}`) || album('q-123-1');
  function item(ref) {
    const m = /^q:(\d+):(\d+):(\d+)$/.exec(ref); if (!m) return null;
    const a = album(`q-${m[1]}-${m[2]}`); if (!a) return null;
    return { album: a, track: track(a, +m[3]), ref };
  }
  function play(n, at) {
    const a = cur(), list = tracksOf(a), k = list.findIndex(t => t.n === n);
    if (k < 0) return App.toast(T('This recitation doesn’t have that surah.'));
    Player.play(list.map(t => ({ album: a, track: t, ref: t.id })), k, { at });
    if (st.repeat) Player.setRepeat('one');
  }

  // ---------- Saving: the state, memorization, and the reciters' list from the API once a week ----------
  let saveTimer;
  const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => Store.set('quran', st).catch(() => {}), 400); };
  async function reload() {
    st = { ...st, ...((await Store.get('quran').catch(() => null)) || {}) };
    st.pos = st.pos || {}; st.plays = st.plays || {}; st.dur = st.dur || {}; st.fav = st.fav || [];
    hifz = (await Store.get('hifz').catch(() => null)) || {};
    offline = new Set((await Store.audioKeys().catch(() => [])).filter(k => String(k).startsWith('q:')));
    const fresh = await Store.get('reciters').catch(() => null);
    if (fresh?.list?.length) RECITERS = fresh.list;
    if (navigator.onLine && (!fresh || Date.now() - fresh.at > 7 * 864e5)) refreshReciters();
    App.draw();
  }
  async function refreshReciters() {
    try {
      const get = l => fetch(`https://mp3quran.net/api/v3/reciters?language=${l}`).then(r => r.ok ? r.json() : Promise.reject(r.status));
      const [a, e] = await Promise.all([get('ar'), get('eng')]);
      const en = new Map(e.reciters.map(r => [r.id, r]));
      const all = SURAHS.map((_, i) => i + 1).join(',');
      const list = a.reciters.map(r => { const x = en.get(r.id); return [r.id, r.name.trim(), x ? x.name.trim() : '', r.moshaf.map(m => { const xm = x?.moshaf.find(y => y.id === m.id); return [m.name.trim(), xm ? xm.name.trim() : '', m.server, m.surah_list === all ? '' : m.surah_list]; })]; });
      if (list.length > 50 && list.every(r => r[3].every(m => /^https:\/\/[\w.-]+\.mp3quran\.net\//.test(m[2])))) {
        RECITERS = list; await Store.set('reciters', { at: Date.now(), list }); draw();
      }
    } catch { /* the snapshot in js/quran-data.js stays */ }
  }

  // ---------- Drawing ----------
  function pagesOf(state) {
    const p = new Set();
    for (const [k, v] of Object.entries(hifz)) if (v === state) { const s = SURAHS[k - 1]; for (let i = s[3]; i <= s[4]; i++) p.add(i); }
    return p.size;
  }
  function draw() {
    const r = reciter(st.r) || reciter(123), ms = moshafs(r);
    if (!ms[st.m]) st.m = 0;
    $('qReciters').innerHTML = RECITERS.map(x => `<option value="${esc(nameOf(x))}">${esc(ar() ? x[2] : x[1])}</option>`).join('');
    if (document.activeElement !== $('qReciter')) $('qReciter').value = nameOf(r);
    $('qMoshaf').innerHTML = ms.map((m, i) => `<option value="${i}" ${i === st.m ? 'selected' : ''}>${esc(moshafName(m))}${m[3] ? ` (${I18N.num(m[3].split(',').length)})` : ''}</option>`).join('');
    $('qFav').setAttribute('aria-pressed', st.fav.includes(`${r[0]}:${st.m}`));
    $('qRepeat').setAttribute('aria-pressed', !!st.repeat);
    // Memorization
    const done = pagesOf('done'), learning = pagesOf('learning') + pagesOf('revise'), nDone = Object.values(hifz).filter(v => v === 'done').length;
    $('hifzSum').textContent = ar() ? `حفظت ${I18N.num(done)} من ٦٠٤ صفحات (${I18N.num(Math.round(done / 604 * 100))}٪)، ${I18N.N(nDone, '', '', ['سورة واحدة', 'سورتان', 'سور', 'سورة'])}. وتحت الحفظ أو المراجعة ${I18N.num(learning)} صفحة.`
      : `${done} of 604 pages memorized (${Math.round(done / 604 * 100)}%), ${nDone} ${nDone === 1 ? 'surah' : 'surahs'}. ${learning} more pages being learned or revised.`;
    $('hifzBar').style.inlineSize = done / 604 * 100 + '%'; $('hifzBar2').style.inlineSize = learning / 604 * 100 + '%';
    // Continue where it stopped
    const last = st.last && item(st.last.ref);
    $('qContinue').hidden = !last || Player.current()?.ref === st.last?.ref;
    if (last) $('qContinue').textContent = T('Continue {s} from {t}', { s: last.track.title, t: App.fmt(st.last.at) });
    // The surahs
    const a = cur(), have = new Set(surahsOf(ms[st.m])), playing = Player.current();
    const q = Match.norm(find);
    const list = SURAHS.map((s, i) => ({ s, n: i + 1 })).filter(({ s, n }) => {
      if (q && !(String(n) === q || Match.norm(s[0]).includes(q) || Match.norm(s[1]).includes(q))) return false;
      if (show === 'hifz') return hifz[n] === 'done';
      if (show === 'learning') return hifz[n] === 'learning' || hifz[n] === 'revise';
      if (show === 'offline') return offline.has(`q:${a.rid}:${a.mi}:${pad(n)}`);
      return true;
    });
    $('surahs').innerHTML = list.map(({ s, n }) => {
      const key = `q:${a.rid}:${a.mi}:${pad(n)}`, h = hifz[n] || '', on = playing?.ref === key;
      const pages = s[4] - s[3] + 1;
      return `<li class="surah ${h} ${on ? 'now' : ''} ${have.has(n) ? '' : 'missing'}" data-n="${n}">
        <button type="button" class="s-play" data-s="${n}" ${have.has(n) ? '' : 'disabled'}><span class="star"><svg><use href="#i-star8"/></svg><b>${I18N.num(n)}</b></span>
          <span class="names"><b lang="ar" dir="rtl">${esc(s[0])}</b><small>${esc(s[1])}</small></span>
          <span class="meta">${s[2] ? T('Makki') : T('Madani')} · ${ar() ? `ص ${I18N.num(s[3])}` : `p. ${s[3]}`} · ${I18N.N(pages, 'page', 'pages', ['صفحة واحدة', 'صفحتان', 'صفحات', 'صفحة'])}${st.plays[n] ? ' · ' + I18N.N(st.plays[n], 'listen', 'listens', ['مرة', 'مرتان', 'مرات', 'مرة']) : ''}</span></button>
        <button type="button" class="s-hifz" data-h="${n}" aria-label="${T('Memorization')}: ${T(HIFZ[h])}" title="${T(HIFZ[h])}"><i></i></button>
        <button type="button" class="s-down ${offline.has(key) ? 'saved' : ''}" data-d="${n}" aria-label="${offline.has(key) ? T('Saved offline. Press to remove it.') : T('Save for offline')}" ${have.has(n) ? '' : 'disabled'}><svg><use href="#i-${offline.has(key) ? 'check' : 'down'}"/></svg></button></li>`;
    }).join('') || `<li class="none">${T('No surah matches.')}</li>`;
    now();
  }
  const HIFZ = { '': 'Not marked', learning: 'Learning', done: 'Memorized', revise: 'Revising' };
  const NEXT = { '': 'learning', learning: 'done', done: 'revise', revise: '' };
  function now() {
    const it = Player.current(), mine = it?.album.kind === 'quran' && it.album.virtual;
    $('qNow').textContent = mine ? `${it.track.title} · ${it.album.title}` : '';
    document.querySelectorAll('#surahs .surah').forEach(li => li.classList.toggle('now', mine && it.ref === `q:${cur().rid}:${cur().mi}:${pad(li.dataset.n)}`));
  }

  // ---------- Controls ----------
  $('qReciter').addEventListener('change', e => {
    const v = Match.norm(e.target.value), r = RECITERS.find(x => Match.norm(x[1]) === v || Match.norm(x[2]) === v) || RECITERS.find(x => Match.norm(x[1]).includes(v) || Match.norm(x[2]).includes(v));
    if (!r) { App.toast(T('No reciter by that name.')); return draw(); }
    st.r = r[0]; st.m = Math.max(0, r[3].findIndex(m => /حفص/.test(m[0]) && /مرتل/.test(m[0]))); save(); draw();
    e.target.blur();
  });
  $('qReciter').addEventListener('focus', e => e.target.select());
  $('qMoshaf').onchange = e => { st.m = +e.target.value; save(); draw(); };
  $('qFav').onclick = () => setFav(cur(), !cur().fav);
  function setFav(a, v) {
    const k = `${a.rid}:${a.mi}`;
    st.fav = st.fav.filter(x => x !== k); if (v) st.fav.push(k);
    save(); App.draw();
    App.toast(v ? T('On the Most loved shelf.') : T('Taken off the shelf.'));
  }
  $('qRepeat').onclick = () => { st.repeat = !st.repeat; save(); if (Player.current()?.album.kind === 'quran') Player.setRepeat(st.repeat ? 'one' : 'off'); draw(); };
  $('qContinue').onclick = () => { const l = st.last && item(st.last.ref); if (!l) return; st.r = l.album.rid; st.m = l.album.mi; play(l.track.n, st.last.at); draw(); };
  $('qFind').addEventListener('input', e => { find = e.target.value.trim(); draw(); });
  document.querySelectorAll('#qShow button').forEach(b => b.onclick = () => { show = b.dataset.show; document.querySelectorAll('#qShow button').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); });
  $('surahs').addEventListener('click', async e => {
    const p = e.target.closest('[data-s]'), h = e.target.closest('[data-h]'), d = e.target.closest('[data-d]');
    if (p) play(+p.dataset.s);
    if (h) { const n = h.dataset.h, v = NEXT[hifz[n] || '']; if (v) hifz[n] = v; else delete hifz[n]; await Store.set('hifz', hifz); draw(); App.draw(); }
    if (d) { const n = +d.dataset.d, key = `q:${cur().rid}:${cur().mi}:${pad(n)}`; if (offline.has(key)) { await Store.delAudio(key); offline.delete(key); draw(); } else download([n]); }
  });

  // ---------- Saving recitations for offline ----------
  let busy = null;
  async function download(list) {
    if (busy) { busy.stop = true; return; }
    const a = cur(), ms = moshafs(reciter(a.rid))[a.mi];
    list = list.filter(n => !offline.has(`q:${a.rid}:${a.mi}:${pad(n)}`));
    if (!list.length) return App.toast(T('Already saved.'));
    busy = { stop: false };
    Store.persist();
    $('qDown').hidden = false; $('qAll').textContent = T('Stop downloading');
    let done = 0, failed = 0;
    for (const n of list) {
      if (busy.stop) break;
      $('qDown').textContent = T('Saving {s} ({n} of {all})…', { s: surahTitle(n), n: done + 1, all: list.length });
      try {
        const r = await fetch(ms[2] + pad(n) + '.mp3');
        if (!r.ok) throw new Error(r.status);
        const blob = await r.blob();
        const key = `q:${a.rid}:${a.mi}:${pad(n)}`;
        await Store.putAudio(key, blob); offline.add(key); done++;
        if (list.length < 6 || done % 5 === 0) draw();
      } catch (err) {
        failed++;
        if (err.name === 'QuotaExceededError') { App.toast(T('The browser has no more room for audio.')); break; }
        if (!navigator.onLine) { App.toast(T('Offline: downloading stopped.')); break; }
      }
    }
    busy = null; $('qDown').hidden = true; $('qAll').textContent = T('Download all for offline');
    draw();
    App.toast(T('Saved {n} surahs for offline.', { n: done }) + (failed ? ' ' + T('{f} failed.', { f: failed }) : ''));
  }
  $('qAll').onclick = async () => {
    if (busy) { busy.stop = true; return; }
    const est = await Store.estimate(), free = est ? (est.quota - est.usage) / 1e9 : 0;
    if (!confirm(T('The whole Quran by one reciter is about 1 to 2 GB. Download it to this device?') + (free ? '\n' + T('Room left for this site: about {g} GB.', { g: free.toFixed(1) }) : ''))) return;
    download(surahsOf(moshafs(reciter(cur().rid))[cur().mi]));
  };

  // ---------- Following the player ----------
  let wave;
  Player.on((t, x) => {
    const it = Player.current(), mine = it?.album.kind === 'quran' && it.album.virtual;
    if (t === 'keep' && x?.album.virtual) {
      st.pos[x.ref] = x.track.pos > 5 && (!x.track.dur || x.track.pos < x.track.dur - 10) ? Math.round(x.track.pos) : 0;
      if (!st.pos[x.ref]) delete st.pos[x.ref];
      if (x.track.dur) st.dur[x.ref] = Math.round(x.track.dur);
      st.last = st.pos[x.ref] ? { ref: x.ref, at: st.pos[x.ref] } : st.last?.ref === x.ref ? null : st.last;
      save();
    }
    if (t === 'played' && x?.album.virtual) { st.plays[x.track.n] = (st.plays[x.track.n] || 0) + 1; save(); }
    if (t === 'track' || t === 'state') { now(); $('qContinue').hidden = !st.last || it?.ref === st.last.ref; waveLoop(); }
    if (t === 'track' && mine) Player.setRepeat(st.repeat ? 'one' : Player.S.repeat === 'one' ? 'off' : Player.S.repeat);
  });
  let raf = 0, seen = false;
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; waveLoop(); }).observe($('qWave'));
  function waveLoop() {
    if (!wave && window.SiriWave) wave = new SiriWave({ container: $('qWave'), style: 'ios9', cover: true, width: 1400, height: 300, speed: 0.05, amplitude: 0.1, autostart: true });
    cancelAnimationFrame(raf);
    const it = Player.current(), mine = it?.album.kind === 'quran';
    if (!wave) return;
    if (!seen) { wave.stop(); return; }                 // off screen: no drawing at all
    if (!wave.run) wave.start();
    if (!mine || !Player.S.playing) { wave.setAmplitude(0.06); return; }
    const step = () => { wave.setAmplitude(Math.max(0.06, Player.level() * 1.1)); raf = requestAnimationFrame(step); };
    step();
  }

  // ---------- Search ----------
  function searchItems() {
    return [
      ...SURAHS.map((s, i) => ({ kind: 'surah', n: i + 1, title: `${s[0]} ${s[1]}`, artist: 'سورة surah', more: String(i + 1) })),
      ...RECITERS.map(r => ({ kind: 'reciter', r: r[0], title: r[1], artist: r[2] })),
    ];
  }
  function resultRow(it) {
    if (it.kind === 'surah') { const s = SURAHS[it.n - 1]; return `<li><button type="button" data-res="surah" data-n="${it.n}"><span class="num">${it.n}</span><span><b dir="rtl" lang="ar">سورة ${esc(s[0])}</b><small>${esc(s[1])} · ${esc(nameOf(reciter(st.r) || reciter(123)))}</small></span><svg class="go"><use href="#i-play"/></svg></button></li>`; }
    const r = reciter(it.r);
    return `<li><button type="button" data-res="reciter" data-r="${it.r}"><img src="${Art.src(album(`q-${it.r}-0`))}" alt=""><span><b dir="auto">${esc(r[1])}</b><small>${esc(r[2])} · ${T('Reciter')}</small></span></button></li>`;
  }
  function onResult(b) {
    if (b.dataset.res === 'surah') { play(+b.dataset.n); location.hash = '#quran'; }
    if (b.dataset.res === 'reciter') { st.r = +b.dataset.r; st.m = 0; save(); draw(); location.hash = ''; location.hash = '#quran'; }
  }

  App.register(draw);
  Player.on(t => { if (t === 'played') save(); });
  window.Quran = {
    album, tracksOf, item, setFav, reload, searchItems, resultRow, onResult,
    favAlbums: () => st.fav.map(k => album(`q-${k.replace(':', '-')}`)).filter(Boolean),
    show(a) { if (a?.rid) { st.r = a.rid; st.m = a.mi; save(); draw(); } location.hash = ''; location.hash = '#quran'; },
    stats: () => ({ hifz, plays: st.plays, done: pagesOf('done'), learning: pagesOf('learning') + pagesOf('revise'), offline: offline.size, SURAHS }),
  };
  addEventListener('DOMContentLoaded', reload);
})();
