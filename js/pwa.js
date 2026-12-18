// The installed app: the saved copy of the page (sw.js), the install window, and audio files, backups, shared links and
// shortcuts sent to it. Adapted from the books project's js/pwa.js.
(function () {
  const { $, toast, act } = App;
  const installed = () => matchMedia('(display-mode: standalone), (display-mode: minimal-ui)').matches || navigator.standalone === true;
  const apple = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
  // Off on localhost so edits show at once; ?sw turns it on there.
  const able = 'serviceWorker' in navigator && (location.protocol === 'https:' || new URLSearchParams(location.search).has('sw'));
  let offer = null, ready = false;

  async function show() {
    $('appMenu').textContent = installed() ? T('App and offline') : T('Install the app');
    if (!$('appBox').open) return;
    const here = installed();
    $('app-h').textContent = here ? T("Samā'ī app") : T("Install Samā'ī");
    $('appShots').hidden = here;
    $('appGo').hidden = here || !offer;
    $('appHow').hidden = here || !!offer;
    $('appState').textContent = !able ? T('Saving for offline works on the published site.') : ready ? T('The page is saved on this device and opens without internet.') : T('Saving the page for offline…');
    const est = await Store.estimate(), keys = await Store.audioKeys().catch(() => []);
    $('appStore').textContent = est ? T('Audio kept here: {n} files. Space used: {u} MB of about {q} GB.', { n: keys.length, u: Math.round(est.usage / 1e6), q: (est.quota / 1e9).toFixed(1) }) : '';
  }
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; show(); });
  addEventListener('appinstalled', () => { offer = null; $('appBox').close(); toast(T("Samā'ī is installed. Open it from your home screen or apps.")); });
  function open() {
    $('appHow').innerHTML = apple
      ? `<li>${T('Tap Share in the browser.')}</li><li>${T('Choose Add to Home Screen, then Add.')}</li><li>${T('On iPhone the installed app keeps its own library: move it there with a backup file.')}</li>`
      : `<li>${T('Open the browser’s menu.')}</li><li>${T('Choose Install app or Add to Home screen.')}</li>`;
    if (!$('appShots').childElementCount) $('appShots').innerHTML = [['shelf', 'Most loved'], ['records', 'Songs & music'], ['tapes', 'Anasheed'], ['quran', 'Quran']]
      .map(([f, t]) => `<figure><img src="assets/screenshots/phone-${f}.jpg" width="1080" height="1920" alt="" loading="lazy"><figcaption>${T(t)}</figcaption></figure>`).join('');
    $('appBox').showModal();
    show();
  }
  $('appMenu').onclick = () => { $('menu').hidePopover?.(); open(); };
  $('appGo').onclick = async () => { const o = offer; offer = null; await o.prompt(); await o.userChoice; show(); };
  addEventListener('langchange', show);
  show();

  // ---------- Opened from a shortcut, a shared link, or with files ----------
  function go(href) {
    const p = new URL(href).searchParams, words = [p.get('title'), p.get('text')].filter(Boolean).join(' '), url = p.get('url') || words.match(/https?:\/\/\S+/)?.[0];
    const shared = ['title', 'text', 'url'].some(k => p.get(k));
    if (p.has('do') || shared) history.replaceState(null, '', location.pathname + (p.has('sw') ? '?sw' : '') + location.hash);
    if (document.querySelector('dialog[open]')) return;
    if (shared) {
      // A song shared from YouTube, Spotify or Anghami goes on To listen, with its link.
      const title = (p.get('title') || p.get('text') || '').replace(/https?:\/\/\S+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 200) || (url ? new URL(url).hostname : '');
      const a = Store.album({ ...Match.parseLine(title), kind: 'song', want: true, links: url ? [{ name: '', url }] : [] });
      return Store.putAlbums([a]).then(App.refresh).then(() => { toast(T('Added to To listen.')); location.hash = '#wish'; });
    }
    const what = p.get('do');
    if (what === 'search') $('q').focus();
    else if (what === 'continue') { if (Player.current()) Player.toggle(); }
    else if (what) act(what);
  }
  const first = location.href;
  let fresh = true;
  addEventListener('drawn', () => {
    setTimeout(() => go(first), 300);
    window.launchQueue?.setConsumer(async l => {
      if (l.files?.length) {
        const files = await Promise.all(l.files.map(f => f.getFile()));
        const json = files.find(f => /\.json$/i.test(f.name));
        if (json) return App.restore(await json.text());
        App.openImport(); App.importFiles?.(files);
        return;
      }
      if (l.targetURL && !(fresh && l.targetURL === first)) go(l.targetURL);
      fresh = false;
    });
  }, { once: true });

  // ---------- The saved copy of the page ----------
  if (able) {
    const sw = navigator.serviceWorker, had = !!sw.controller;
    sw.addEventListener('controllerchange', () => { if (had) toast(T('A newer version of this page is ready.'), () => location.reload(), T('Refresh')); });
    const start = () => setTimeout(() => sw.register('sw.js').then(reg => {
      let asked = Date.now();
      document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - asked > 36e5) { asked = Date.now(); reg.update().catch(() => {}); } });
      return sw.ready;
    }).then(() => { ready = true; show(); }).catch(() => {}), 1500);
    if (document.readyState === 'complete') start(); else addEventListener('load', start);
  }
  let told = false;
  addEventListener('offline', () => { if (!told) toast(T('You’re offline. Your library, saved recitations and imported files all still play.')); told = true; });
})();
