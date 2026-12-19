// The saved copy of the page opens first, so it doesn't wait for the connection, and it works offline.
// VERSION is a fingerprint of the files below. After changing any of them run: node tests/sw.test.js --stamp
// Audio is never cached here: imported files and saved recitations live in IndexedDB, and streams pass straight through.
const VERSION = '81347c7e8c';
const NAME = 'samai-' + VERSION;
const FILES = [
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'css/shelf.css',
  'css/records.css',
  'css/cassette.css',
  'css/tempo.css',
  'css/paper.css',
  'js/i18n.js',
  'js/match.js',
  'js/store.js',
  'js/id3.js',
  'js/art.js',
  'js/quran-data.js',
  'js/samples.js',
  'js/vendor/siriwave.js',
  'js/player.js',
  'js/app.js',
  'js/shelf.js',
  'js/records.js',
  'js/cassette.js',
  'js/quran.js',
  'js/reports.js',
  'js/pwa.js',
  'assets/fonts/quicksand-arapey/quicksand-arapey.css',
  'assets/fonts/quicksand-arapey/quicksand-latin.woff2',
  'assets/fonts/quicksand-arapey/quicksand-latin-ext.woff2',
  'assets/fonts/quicksand-arapey/arapey-latin.woff2',
  'assets/fonts/lato/lato.css',
  'assets/fonts/lato/lato-300-latin.woff2',
  'assets/fonts/gochi-hand/gochi-hand.css',
  'assets/fonts/gochi-hand/gochi-hand.woff2',
  'assets/fonts/amiri/amiri.css',
  'assets/fonts/amiri/amiri-400-arabic.woff2',
  'assets/fonts/amiri/amiri-700-arabic.woff2',
  'assets/fonts/amiri/amiri-400-latin.woff2',
  'assets/fonts/markazi-text/markazi-text.css',
  'assets/fonts/markazi-text/markazi-text-arabic.woff2',
  'assets/fonts/noto-sans-arabic/noto-sans-arabic.css',
  'assets/fonts/noto-kufi-arabic/noto-kufi-arabic.css',
  'assets/fonts/noto-kufi-arabic/noto-kufi-arabic-arabic.woff2',
  'assets/fonts/noto-kufi-arabic/noto-kufi-arabic-latin.woff2',
  'assets/fonts/noto-sans-arabic/noto-sans-arabic-arabic.woff2',
  'assets/fx/noise.mp3.js',
  'assets/fx/room1.mp3.js',
  'assets/fx/room2.mp3.js',
  'assets/fx/room3.mp3.js',
  'assets/icons/samai.svg',
  'assets/icons/samai-192.png',
  'assets/icons/samai-512.png',
];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); });
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  .then(ks => Promise.all(ks.filter(k => k.startsWith('samai-') && k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || e.request.headers.has('range') || /\.(mp3|m4a|ogg|wav)$/.test(url.pathname)) return;
  e.respondWith((async () => {
    const page = await caches.open(NAME), hit = await page.match(e.request.mode === 'navigate' ? 'index.html' : e.request, { ignoreSearch: true });
    if (hit) return hit;
    const r = await fetch(e.request);
    // Anything else of the page's own (other font files) is kept for next time.
    if (r.status === 200 && url.pathname.includes('/assets/')) e.waitUntil(page.put(e.request, r.clone()));
    return r;
  })());
});
