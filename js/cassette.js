// Anasheed: the Cassette Tape Player by Sankar (design by Inspired Monster). Every nasheed album is a tape on the rack;
// the one put in the deck plays with the deck's own keys: play, rewind (hold to wind back), stop and fast forward (hold to
// wind on). The reels turn while it plays and the tape moves from one reel to the other as it goes.
(function () {
  const { $, esc, fmt } = App;
  let tapes = [], tape = null;
  const deck = $('deck');

  function draw(d) {
    tapes = d.albums.filter(a => a.kind === 'nasheed' && (!a.want || App.playable(a).length)).sort((a, b) => b.added - a.added);
    $('rack').innerHTML = tapes.map(a => `<li><button type="button" class="tape" data-tape="${a.id}" style="--h:${a.hue}" aria-label="${esc(a.title)}${a.artist ? ', ' + esc(a.artist) : ''}">
      <span class="tape__label"><b dir="auto">${esc(a.title)}</b><small dir="auto">${esc(a.artist || '')}</small><em>${I18N.N(App.tracksOf(a).length, 'track', 'tracks', ['مقطع واحد', 'مقطعان', 'مقاطع', 'مقطعًا'])}</em></span>
      <span class="tape__window" aria-hidden="true"><i></i><i></i></span><span class="tape__screws" aria-hidden="true"></span>${a.fav ? '<svg class="tape__fav" aria-hidden="true"><use href="#i-heart"/></svg>' : ''}</button></li>`).join('');
    $('rackEmpty').hidden = !!tapes.length;
    const want = tape && d.byId.get(tape.id) || tapes.find(a => a.id === localStorage.getItem('samai-tape')) || (Player.current()?.album.kind === 'nasheed' ? Player.current().album : null) || tapes[0];
    insert(want, false, true);
  }

  function insert(a, scroll, quiet) {
    tape = a || null;
    if (tape) localStorage.setItem('samai-tape', tape.id);
    $('deckLabel').textContent = tape ? tape.title : T('Put a tape in');
    $('deckTape').style.setProperty('--h', tape ? tape.hue : 40);
    $('deckTape').classList.toggle('empty', !tape);
    document.querySelectorAll('#rack .tape').forEach(b => b.classList.toggle('in', b.dataset.tape === tape?.id));
    if (!quiet) { $('deckTape').classList.remove('drop'); void $('deckTape').offsetWidth; $('deckTape').classList.add('drop'); }
    side();
    state();
    if (scroll) { location.hash = ''; location.hash = '#anasheed'; }
  }
  function side() {
    const cur = Player.current();
    $('deckSide').innerHTML = !tape ? '' : App.tracksOf(tape).map((t, k) => `<li class="${cur?.track.id === t.id ? 'now' : ''}"><button type="button" data-act="play" data-album="${tape.id}" data-track="${t.id}" ${t.file || t.url ? '' : 'disabled'}><span>${String(k + 1).padStart(2, '0')}</span><b dir="auto">${esc(t.title)}</b><small>${t.dur ? fmt(t.dur) : ''}</small></button></li>`).join('')
      + `<li class="acts">${App.actions(tape, { find: true })}</li>`;
  }
  const mine = () => tape && Player.current()?.album.id === tape.id;
  function state() {
    const on = mine() && Player.S.playing;
    $('deckPlay').classList.toggle('active', on);
    $('deckStop').classList.toggle('active', !!tape && !on);
    deck.querySelectorAll('.cog-img').forEach(c => c.classList.toggle('rotating', on || winding !== 0));
    deck.classList.toggle('winding-back', winding < 0);
    deck.classList.toggle('winding-on', winding > 0);
    time();
  }
  function time() {
    const d = Player.duration, p = mine() && d ? Player.time / d : 0;
    deck.style.setProperty('--p', p.toFixed(4));
    $('deckCounter').textContent = String(Math.floor(mine() ? Player.time : 0) % 1000).padStart(3, '0');
  }

  $('rack').addEventListener('click', e => {
    const b = e.target.closest('[data-tape]');
    if (!b) return;
    const a = tapes.find(x => x.id === b.dataset.tape);
    if (a === tape && !mine()) return App.playAlbum(a);
    insert(a);
    deck.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  $('deckPlay').onclick = () => { if (!tape) return; if (mine()) { if (!Player.S.playing) Player.toggle(); } else App.playAlbum(tape); };
  $('deckStop').onclick = () => { if (mine()) Player.stop(); };
  // Rewind and fast forward: a press goes to the previous or next nasheed, holding winds through the tape.
  let winding = 0, windTimer, held;
  function hold(btn, dir) {
    btn.addEventListener('pointerdown', e => {
      if (!mine()) return;
      held = false; btn.setPointerCapture(e.pointerId); btn.classList.add('active');
      windTimer = setTimeout(function wind() { held = true; winding = dir; state(); Player.seek(Player.time + dir * 6); windTimer = setTimeout(wind, 140); }, 350);
    });
    const up = () => { clearTimeout(windTimer); btn.classList.remove('active'); if (winding) { winding = 0; state(); } };
    btn.addEventListener('pointerup', up); btn.addEventListener('pointercancel', up);
    btn.addEventListener('click', () => { if (held) { held = false; return; } if (!tape) return; if (!mine()) return App.playAlbum(tape); dir < 0 ? Player.prev() : Player.next(); });
  }
  hold($('deckRew'), -1); hold($('deckFf'), 1);

  Player.on(t => {
    if (t === 'time') return time();
    if (t === 'track' && Player.current()?.album.kind === 'nasheed' && Player.current().album.id !== tape?.id) insert(App.data.byId.get(Player.current().album.id), false, true);
    if (t === 'state' || t === 'track') { state(); side(); }
  });

  App.register(draw);
  window.Tapes = { insert: (a, scroll) => insert(a, scroll) };
})();
