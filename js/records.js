// Songs & music: the Interactive Record Player by Codrops. A record shop of every album, an album page (number, cover,
// artist, play), and the turntable: the record turns, the tone arm follows the track and can be dragged to move in it,
// the side can be flipped, and the sound can be put in a room (acoustic room, cathedral, stadium) with vinyl crackle.
(function () {
  const { $, esc, fmt } = App;
  let kind = 'all', sort = localStorage.getItem('samai-recsort') || 'added', shown = [], at = -1, album = null, side = 0;
  const dlg = $('record');

  function list(d) {
    const plays = a => (d.byAlbum.get(a.id) || []).reduce((n, t) => n + (t.plays || 0), 0);
    const l = d.albums.filter(a => (a.kind === 'song' || a.kind === 'music') && (kind === 'all' || a.kind === kind) && (!a.want || App.playable(a).length));
    const by = { added: (a, b) => b.added - a.added, artist: (a, b) => (a.artist || '~').localeCompare(b.artist || '~') || a.title.localeCompare(b.title), title: (a, b) => a.title.localeCompare(b.title),
      year: (a, b) => (b.year || 0) - (a.year || 0), plays: (a, b) => plays(b) - plays(a) }[sort];
    return l.sort(by);
  }
  function draw(d) {
    shown = list(d);
    $('grid').innerHTML = shown.map((a, i) => `<li class="grid__item" style="--h:${a.hue}">
      <a class="grid__link" href="#record-${a.id}" data-rec="${i}">
        <div class="img-wrap"><img class="img" src="${Art.src(a)}" alt="" loading="lazy" draggable="false"><span class="lp" aria-hidden="true" style="--label:url('${Art.src(a)}')"></span>${a.year ? `<span class="year">${esc(a.year)}</span>` : ''}${a.fav ? '<svg class="fav" aria-label="♥"><use href="#i-heart"/></svg>' : ''}</div>
        <span class="artist" dir="auto">${esc(a.artist || App.kindName(a.kind))}</span><h3 class="title" dir="auto">${esc(a.title)}</h3></a></li>`).join('');
    $('gridEmpty').hidden = !!shown.length;
    document.querySelectorAll('#records .seg button').forEach(b => b.setAttribute('aria-pressed', b.dataset.kind === kind));
    $('recSort').value = sort;
    if (dlg.open && album) { const fresh = d.byId.get(album.id); if (fresh) { album = fresh; at = shown.findIndex(a => a.id === album.id); fill(); } }
  }
  document.querySelectorAll('#records .seg button').forEach(b => b.onclick = () => { kind = b.dataset.kind; App.draw(); });
  $('recSort').onchange = e => { sort = e.target.value; localStorage.setItem('samai-recsort', sort); App.draw(); };
  $('grid').addEventListener('click', e => { const l = e.target.closest('[data-rec]'); if (!l) return; e.preventDefault(); show(+l.dataset.rec); });
  // The shop's big faint year follows the album under the pointer.
  $('grid').addEventListener('pointerover', e => { const l = e.target.closest('[data-rec]'); if (l) $('records').style.setProperty('--bigyear', `"${shown[+l.dataset.rec]?.year || ''}"`); });

  // ---------- The album page ----------
  function show(i, toDeck) {
    at = i; album = shown[i]; side = 0;
    fill();
    view(toDeck ? 'deck' : 'single');
    if (!dlg.open) dlg.showModal();
  }
  function open(a, toDeck) {
    let i = shown.findIndex(x => x.id === a.id);
    if (i < 0) { shown = [a, ...shown]; i = 0; }
    show(i, toDeck && Player.current()?.album.id === a.id);
  }
  function fill() {
    const a = album, tracks = App.tracksOf(a), cur = Player.current();
    $('recCover').src = Art.src(a);
    $('single').style.setProperty('--h', a.hue);
    $('recNumber').innerHTML = `${String(at + 1).padStart(2, '0')}<span class="number__total">${String(shown.length).padStart(2, '0')}</span>`;
    $('recArtist').textContent = a.artist || App.kindName(a.kind);
    $('recTitle').textContent = a.title;
    $('recYear').textContent = a.year || ''; $('recYear').hidden = !a.year;
    $('recTracks').innerHTML = tracks.map((t, k) => `<li class="${cur?.track.id === t.id ? 'now' : ''}"><button type="button" data-act="play" data-album="${a.id}" data-track="${t.id}" ${t.file || t.url ? '' : 'disabled'}><span>${String(k + 1).padStart(2, '0')}</span><b dir="auto">${esc(t.title)}</b><small>${t.dur ? fmt(t.dur) : ''}</small></button></li>`).join('');
    $('recActs').innerHTML = App.actions(a, { find: true }) + (a.notes ? `<p class="notes" dir="auto">${esc(a.notes)}</p>` : '');
    $('recPlay').disabled = !App.playable(a).length;
    // The turntable
    $('ttArtist').textContent = a.artist || App.kindName(a.kind); $('ttTitle').textContent = a.title; $('ttYear').textContent = a.year || ''; $('ttYear').hidden = !a.year;
    $('ttLabel').style.backgroundImage = `url("${Art.src(a)}")`;
    $('turntable').style.setProperty('--h', a.hue);
    const sides = split(tracks);
    $('ttTracks').innerHTML = sides.map((s, k) => `<li class="side-h">${k ? 'B' : 'A'}</li>` + s.map(t => `<li class="${cur?.track.id === t.id ? 'now' : ''}"><button type="button" data-act="play" data-album="${a.id}" data-track="${t.id}" dir="auto">${esc(t.title)}</button></li>`).join('')).join('');
    $('ttFlip').hidden = sides.length < 2;
    deck();
  }
  // A record has two sides: the first half of the tracks, then the rest.
  const split = l => l.length > 3 ? [l.slice(0, Math.ceil(l.length / 2)), l.slice(Math.ceil(l.length / 2))] : [l];
  function view(v) {
    $('single').hidden = v !== 'single'; $('turntable').hidden = v !== 'deck';
    dlg.classList.toggle('is-deck', v === 'deck');
    Player.setVinyl(v === 'deck' && Player.current()?.album.id === album?.id);
    deck();
  }
  $('recBack').onclick = () => dlg.close();
  $('ttBack').onclick = () => view('single');
  $('recNext').onclick = () => { if (shown.length) show((at + 1) % shown.length); };
  $('recPrev').onclick = () => { if (shown.length) show((at - 1 + shown.length) % shown.length); };
  $('recPlay').onclick = () => {
    const playing = Player.current()?.album.id === album.id;
    view('deck');
    if (!playing) setTimeout(() => App.playAlbum(album, 0, { vinyl: true }), 650);   // the arm swings over first
    else if (!Player.S.playing) Player.toggle();
  };
  dlg.addEventListener('close', () => { Player.setVinyl(false); album = null; });
  dlg.addEventListener('keydown', e => {
    if ($('single').hidden || e.target.closest('input, button')) return;
    if (e.key === 'ArrowRight') $(document.dir === 'rtl' ? 'recPrev' : 'recNext').click();
    if (e.key === 'ArrowLeft') $(document.dir === 'rtl' ? 'recNext' : 'recPrev').click();
  });
  $('ttPlay').onclick = () => {
    if (Player.current()?.album.id === album.id) { if (Player.S.playing) Player.stop(); else Player.toggle(); }
    else App.playAlbum(album, 0, { vinyl: true });
  };
  $('ttFlip').onclick = () => {
    const sides = split(App.tracksOf(album)), cur = Player.current();
    side = cur && sides[1]?.some(t => t.id === cur.track.id) ? 0 : 1;
    const vinyl = $('ttVinyl');
    vinyl.classList.remove('flip'); void vinyl.offsetWidth; vinyl.classList.add('flip');
    setTimeout(() => App.playAlbum(album, sides[side][0].id, { vinyl: true }), 700);
  };
  document.querySelectorAll('.tt-fx [data-room]').forEach(b => b.onclick = () => Player.setRoom(+b.dataset.room));
  $('ttNoise').onclick = () => Player.setNoise(!Player.S.noise);
  Player.on(t => {
    if (t === 'fx') { document.querySelectorAll('.tt-fx [data-room]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.room === Player.S.room)); $('ttNoise').setAttribute('aria-pressed', Player.S.noise); }
    if ((t === 'track' || t === 'state') && dlg.open && album) { fill(); Player.setVinyl(!$('turntable').hidden && Player.current()?.album.id === album.id); }
    if (t === 'time' && dlg.open && !$('turntable').hidden) arm();
  });
  if (!Player.canMeasure()) $('turntable').classList.add('no-fx');

  // ---------- The deck: platter, arm and the little level meter ----------
  const REST = -26, START = 2, END = 26;     // arm angles: resting, at the record's edge, at the label
  let dragging = false;
  function mine() { return Player.current()?.album.id === album?.id; }
  function deck() {
    if (!album) return;
    const on = mine() && Player.S.playing;
    $('ttPlatter').classList.toggle('turning', on);
    $('ttPlay').innerHTML = `<svg><use href="#i-${on ? 'stop' : 'play'}"/></svg>`;
    $('ttName').textContent = mine() ? Player.current().track.title : '';
    arm();
    viz();
  }
  function arm() {
    if (dragging || !album) return;
    const d = Player.duration, p = mine() && d ? Player.time / d : 0;
    $('ttArm').style.setProperty('--a', (mine() && (Player.S.playing || Player.time > 0) ? START + (END - START) * p : REST) + 'deg');
  }
  let raf = 0;
  function viz() {
    cancelAnimationFrame(raf);
    const c = $('ttViz'), x = c.getContext('2d');
    const step = () => {
      x.clearRect(0, 0, c.width, c.height);
      if (!dlg.open || $('turntable').hidden) return;
      const f = Player.spectrum(), n = 32;
      x.fillStyle = getComputedStyle(c).color;
      for (let i = 0; i < n; i++) { const v = f[Math.floor(i * i / n * 0.9) + 1] / 255, h = Math.max(1, v * c.height); x.fillRect(i * 5, c.height - h, 3, h); }
      if (Player.S.playing) raf = requestAnimationFrame(step);
    };
    step();
  }
  // Drag the arm across the record to move in the track (as in the original, where the arm is the way to seek).
  const armEl = $('ttArm');
  armEl.addEventListener('pointerdown', e => {
    if (!mine()) return;
    dragging = true; armEl.setPointerCapture(e.pointerId); armEl.classList.add('held');
    // The pivot is where css/records.css puts the top of the arm: 84% across the deck, 9% down.
    const r = $('turntable').querySelector('.tt-deck').getBoundingClientRect(), px = r.left + r.width * 0.84, py = r.top + r.height * 0.09;
    const move = ev => {
      // 0° hangs straight down; turning clockwise swings the needle in towards the label.
      const a = Math.max(REST, Math.min(END, Math.atan2(-(ev.clientX - px), ev.clientY - py) * 180 / Math.PI));
      armEl.style.setProperty('--a', a + 'deg');
      armEl.dataset.p = Math.max(0, Math.min(1, (a - START) / (END - START)));
    };
    const up = () => {
      armEl.removeEventListener('pointermove', move); dragging = false; armEl.classList.remove('held');
      if (armEl.dataset.p != null) { Player.seek(+armEl.dataset.p * Player.duration); delete armEl.dataset.p; }
    };
    armEl.addEventListener('pointermove', move);
    armEl.addEventListener('pointerup', up, { once: true });
  });

  App.register(draw);
  window.Records = { open };
})();
