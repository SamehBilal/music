// Most loved: the Disc Shelf by Pavel Troshkin. Its Reactive CSS states (which case is chosen, whether it is open) are
// kept here in two custom properties, --sel and --open, so the shelf can hold the real library; the CSS (css/shelf.css)
// still works out every case's place from its distance to the chosen one.
(function () {
  const { $, esc, fmt } = App;
  const lib = $('loved'), shelf = $('shelf'), cases = $('cases'), mirror = $('casesMirror');
  let list = [], sel = 0, open = false, tried = !!localStorage.getItem('samai-tried'), keyNow = '';

  function albums(d) {
    const fav = d.albums.filter(a => a.fav).sort((a, b) => a.added - b.added);
    return [...fav, ...(window.Quran?.favAlbums() || [])];
  }
  function caseHtml(a, i, reflect) {
    const tracks = App.tracksOf(a), src = Art.src(a), shown = tracks.slice(0, 7);
    const art = `<p class="art"><b dir="auto">${esc(a.title)}</b><span dir="auto">${esc(a.artist || App.kindName(a.kind))}</span></p>`;
    const pick = reflect ? '' : `<button class="pick" type="button" tabindex="-1" aria-label="${esc(a.title)}${a.artist ? ', ' + esc(a.artist) : ''}"></button>`;
    return `<li class="case" style="--i:${i};--h:${a.hue}" data-id="${a.id}">${pick}
      <div class="box" aria-hidden="true">
        <div class="cover">
          <div class="out"><img src="${src}" alt="" ${i > 6 ? 'loading="lazy"' : ''} draggable="false"><i class="hinge"></i>${a.cover ? art : ''}</div>
          <div class="in" dir="auto"><p class="notes-title">${esc(a.title)}</p><ol>${shown.map((t, k) => `<li><span>${String(k + 1).padStart(2, '0')}</span><button type="button" tabindex="-1" data-shelf-track="${t.id}">${esc(t.title)}</button><small>${t.dur ? fmt(t.dur) : ''}</small></li>`).join('')}</ol>
            <p class="notes-foot">${esc([a.artist, a.year, a.genre].filter(Boolean).join(' · '))}${tracks.length > shown.length ? ` · +${tracks.length - shown.length}` : ''}</p></div>
        </div>
        <div class="spine"><b dir="auto">${esc(a.title)}</b><span>${esc(a.year || '')}</span></div>
        <div class="edge"></div><div class="lid"></div><div class="base"></div>
        <div class="tray"><div class="disc"><img src="${src}" alt="" loading="lazy" draggable="false"><i></i></div></div>
      </div></li>`;
  }

  function draw(d) {
    const next = albums(d), key = next.map(a => [a.id, a.title, a.artist, a.cover.length, a.hue, App.tracksOf(a).length].join(':')).join('|') + I18N.lang;
    const keepId = list[sel]?.id;
    list = next;
    $('shelfEmpty').hidden = !!list.length;
    lib.classList.toggle('is-empty', !list.length);
    if (key !== keyNow) {
      keyNow = key;
      cases.innerHTML = list.map((a, i) => caseHtml(a, i)).join('');
      mirror.innerHTML = list.map((a, i) => caseHtml(a, i, true)).join('');
      $('titles').innerHTML = list.map((a, i) => `<div style="--i:${i}"><h2 dir="auto">${esc(a.title)}</h2><p dir="auto">${esc([a.artist, a.year, App.kindName(a.kind), I18N.N(App.tracksOf(a).length, 'track', 'tracks', ['مقطع واحد', 'مقطعان', 'مقاطع', 'مقطعًا'])].filter(Boolean).join(' · '))}</p></div>`).join('');
    }
    const k = list.findIndex(a => a.id === keepId);
    set(k >= 0 ? k : Math.min(sel, Math.max(0, list.length - 1)), true);
  }

  function set(i, quiet) {
    if (!list.length) { $('shelfAt').textContent = 0; $('shelfAll').textContent = 0; $('caseActions').innerHTML = ''; return; }
    sel = Math.max(0, Math.min(list.length - 1, i));
    lib.style.setProperty('--sel', sel);
    lib.style.setProperty('--last', list.length - 1);
    $('shelfAt').textContent = sel + 1; $('shelfAll').textContent = list.length;
    [...cases.children].forEach((c, k) => { const far = Math.abs(k - sel) > 13; c.classList.toggle('is-sel', k === sel); c.hidden = far; mirror.children[k].hidden = far; mirror.children[k].classList.toggle('is-sel', k === sel); });
    backdrop(list[sel]);
    const a = list[sel];
    $('caseActions').innerHTML = App.actions(a);
    spin();
    if (!quiet && !tried) { tried = true; localStorage.setItem('samai-tried', '1'); lib.classList.add('tried'); }
  }
  // The room: the chosen cover, blurred and tinted, cross-fading as you browse (two layers, so only two are ever painted).
  let layer = 0;
  function backdrop(a) {
    const b = $('backdrops');
    if (b.childElementCount < 2) b.innerHTML = '<div></div><div></div>';
    const src = Art.src(a), cur = b.children[layer];
    if (cur.dataset.src === src) return;
    layer = 1 - layer;
    const el = b.children[layer];
    el.dataset.src = src;
    el.style.cssText = `--h:${a.hue};--img:url("${src}")`;
    el.classList.add('on'); b.children[1 - layer].classList.remove('on');
  }
  function setOpen(v) {
    open = v && !!list.length;
    lib.style.setProperty('--open', open ? 1 : 0);
    lib.classList.toggle('is-open', open);
    cases.querySelectorAll('[data-shelf-track]').forEach(b => { b.tabIndex = open ? 0 : -1; });
    spin();
    if (!tried) { tried = true; localStorage.setItem('samai-tried', '1'); lib.classList.add('tried'); }
  }
  // The opened case's disc turns; faster while its album is the one playing.
  function spin() {
    const it = Player.current(), a = list[sel];
    const playing = !!(a && it && Player.S.playing && (it.album.id === a.id));
    [cases, mirror].forEach(l => [...l.children].forEach((c, k) => { c.classList.toggle('spin', open && k === sel); c.classList.toggle('playing', playing && k === sel); }));
  }
  Player.on(t => { if (t === 'state' || t === 'track') spin(); });
  if (tried) lib.classList.add('tried');

  // ---------- Browsing: click, drag, keys, wheel ----------
  let drag = null, moved = false;
  shelf.addEventListener('pointerdown', e => {
    if (open || e.button || e.target.closest('.shelf-empty')) return;
    drag = { x: e.clientX, s: sel, id: e.pointerId }; moved = false;
  });
  shelf.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 6 && !moved) { moved = true; shelf.setPointerCapture(e.pointerId); shelf.classList.add('dragging'); }
    if (moved) set(drag.s - Math.round(dx / 70));
  });
  const end = () => { drag = null; shelf.classList.remove('dragging'); };
  shelf.addEventListener('pointerup', end); shelf.addEventListener('pointercancel', end);
  shelf.addEventListener('click', e => {
    if (moved) { moved = false; return; }
    const t = e.target.closest('[data-shelf-track]');
    if (t && open) { const a = list[sel]; App.playAlbum(a, t.dataset.shelfTrack); return; }
    if (e.target.closest('#openHit')) { setOpen(!open); return; }
    const c = e.target.closest('.cases:not(.reflect) .case');
    if (c && !open) { const k = [...cases.children].indexOf(c); if (k === sel) setOpen(true); else set(k); }
  });
  shelf.addEventListener('keydown', e => {
    if (!list.length) return;
    const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (k && !open) { e.preventDefault(); set(sel + k); }
    else if (e.key === 'Home' && !open) { e.preventDefault(); set(0); }
    else if (e.key === 'End' && !open) { e.preventDefault(); set(list.length - 1); }
    else if (e.key === 'Enter' && e.target === shelf) { e.preventDefault(); setOpen(!open); }
    else if (e.key === 'Escape') setOpen(false);
    else if (e.key === ' ' && e.target === shelf) { e.preventDefault(); App.playAlbum(list[sel]); }
  });
  let wheelAt = 0;
  shelf.addEventListener('wheel', e => {
    const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
    if (!dx || open) return;
    e.preventDefault();
    if (performance.now() - wheelAt < 90) return;
    wheelAt = performance.now(); set(sel + Math.sign(dx));
  }, { passive: false });
  $('shelfClose').onclick = () => setOpen(false);

  App.register(draw);
  addEventListener('artready', () => { keyNow = ''; App.draw(); });
  window.Shelf = { show(id) { const k = list.findIndex(a => a.id === id); if (k >= 0) { set(k); location.hash = '#loved'; } } };
})();
