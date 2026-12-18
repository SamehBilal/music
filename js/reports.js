// To listen (the wish list) and Reports: counts, listening time by day and by kind, most played, top artists, and the
// 604 pages of the mushaf coloured by memorization. Worked out from the library each time it draws.
(function () {
  const { $, esc } = App;

  function wish(d) {
    const list = d.albums.filter(a => a.want).sort((a, b) => b.added - a.added);
    $('wishes').innerHTML = list.map(a => `<li><img src="${Art.src(a)}" alt="" loading="lazy"><h3 dir="auto">${esc(a.title)}</h3>
      <p dir="auto">${esc([a.artist, App.kindName(a.kind), a.year].filter(Boolean).join(' · '))}</p>
      <div class="acts"><button type="button" class="pill solid" data-act="have" data-album="${a.id}">${T('I have it now')}</button>${App.actions(a, { find: true }).replace(/<button[^>]*data-act="play"[\s\S]*?<\/button>/, '')}</div></li>`).join('');
    $('wishEmpty').hidden = !!list.length;
  }

  const hours = s => s > 0 && s < 30 ? (I18N.lang === 'ar' ? 'أقل من دقيقة' : '< 1 min') : s >= 3600 ? (I18N.lang === 'ar' ? `${I18N.num((s / 3600).toFixed(1))} ساعة` : `${(s / 3600).toFixed(1)} h`) : (I18N.lang === 'ar' ? `${I18N.num(Math.round(s / 60))} دقيقة` : `${Math.round(s / 60)} min`);
  const bars = rows => { const max = Math.max(1, ...rows.map(r => r[1])); return `<ul class="bars">${rows.map(([k, v, label]) => `<li><span dir="auto">${esc(k)}</span><i style="inline-size:${v / max * 100}%"></i><small>${label ?? I18N.num(v)}</small></li>`).join('')}</ul>`; };

  async function draw(d) {
    wish(d);
    const log = (await Store.get('log').catch(() => null)) || { days: {}, kinds: {} };
    const q = window.Quran?.stats() || { hifz: {}, plays: {}, done: 0, learning: 0, offline: 0, SURAHS: [] };
    const owned = d.albums.filter(a => !a.want || App.playable(a).length), files = d.tracks.filter(t => t.file);
    const total = Object.values(log.days).reduce((a, b) => a + b, 0);
    const nums = [
      [I18N.num(owned.length), T('albums and tapes')], [I18N.num(d.tracks.length), T('tracks')], [I18N.num(files.length), T('audio files kept here')],
      [hours(total), T('listened in all')], [I18N.num(d.albums.filter(a => a.want).length), T('waiting to be heard')],
      [`${I18N.num(Math.round(q.done / 604 * 100))}%`, T('of the Quran memorized')], [I18N.num(q.offline), T('surahs saved offline')],
    ];
    // The last 30 days
    const days = [];
    for (let i = 29; i >= 0; i--) { const t = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10); days.push([t, log.days[t] || 0]); }
    const dmax = Math.max(60, ...days.map(x => x[1]));
    const byKind = ['song', 'music', 'nasheed', 'quran'].map(k => [App.kindName(k), log.kinds[k] || 0, hours(log.kinds[k] || 0)]).filter(x => x[1]);
    const top = d.tracks.filter(t => t.plays).sort((a, b) => b.plays - a.plays).slice(0, 10).map(t => [t.title, t.plays]);
    const artists = new Map();
    for (const t of d.tracks) { const a = d.byId.get(t.albumId), who = t.artist || a?.artist; if (who && t.plays) artists.set(who, (artists.get(who) || 0) + t.plays); }
    const topArtists = [...artists].sort((a, b) => b[1] - a[1]).slice(0, 8);
    const surahs = Object.entries(q.plays).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([n, v]) => [I18N.lang === 'ar' ? 'سورة ' + q.SURAHS[n - 1][0] : q.SURAHS[n - 1][1], v]);
    const kinds = ['song', 'music', 'nasheed', 'quran'].map(k => [App.kindName(k), owned.filter(a => a.kind === k).length]).filter(x => x[1]);
    // The mushaf, page by page
    const page = Array(605).fill('');
    for (const [n, v] of Object.entries(q.hifz)) { const s = q.SURAHS[n - 1]; if (s) for (let p = s[3]; p <= s[4]; p++) if (page[p] !== 'done') page[p] = v; }
    $('repBody').innerHTML = `<div class="rep-nums">${nums.map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('')}</div>
      <div class="rep-grid">
        <section><h3>${T('Listening, last 30 days')}</h3><div class="days">${days.map(([t, s]) => `<i style="block-size:${s / dmax * 100}%" data-t="${t.slice(5)} · ${hours(s)}"></i>`).join('')}</div>
          <div class="days-x"><span>${days[0][0].slice(5)}</span><span>${T('today')}</span></div></section>
        ${byKind.length ? `<section><h3>${T('Time by kind')}</h3>${bars(byKind)}</section>` : ''}
        ${top.length ? `<section><h3>${T('Most played')}</h3>${bars(top)}</section>` : ''}
        ${topArtists.length ? `<section><h3>${T('Most played artists')}</h3>${bars(topArtists)}</section>` : ''}
        ${surahs.length ? `<section><h3>${T('Surahs listened to most')}</h3>${bars(surahs)}</section>` : ''}
        ${kinds.length ? `<section><h3>${T('What you have')}</h3>${bars(kinds)}</section>` : ''}
        <section><h3>${T('The mushaf, page by page')}</h3><div class="mushaf" aria-label="${T('604 pages; coloured pages are memorized, being learned or revised')}">${page.slice(1).map(v => `<i class="${v}"></i>`).join('')}</div>
          <p class="rep-note">${T('Blue: memorized. Yellow: learning. Clay: revising.')}</p></section>
      </div>`;
  }
  App.register(d => { draw(d); });
  Player.on(t => { if (t === 'played') setTimeout(() => draw(App.data), 1500); });
})();
