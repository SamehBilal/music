// The one player behind every section: a queue of { track, album }, an <audio> element, the lock-screen controls
// (Media Session), and Web Audio for the visualizers and the turntable's room and crackle (Interactive Record Player).
// Sections listen to it with Player.on(fn) and never play anything themselves.
(function () {
  const apple = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
  // Two elements: audio from this page, from files kept here and from servers that allow it goes through Web Audio (so it
  // can be measured and given a room); anything else plays straight, since Web Audio would make it silent. On iPhone
  // everything plays straight: audio sent through Web Audio stops when the screen locks.
  const fxEl = new Audio(), plainEl = new Audio();
  fxEl.crossOrigin = 'anonymous';
  [fxEl, plainEl].forEach(a => { a.preload = 'auto'; a.setAttribute('playsinline', ''); });
  const OPEN_HOSTS = /(^|\.)mp3quran\.net$/;
  let el = fxEl;

  const S = {
    queue: [], i: -1, playing: false, loading: false,
    shuffle: false, repeat: 'off', rate: 1, volume: +(localStorage.getItem('samai-vol') ?? 1),
    sleepAt: 0, sleepEnd: false, room: 0, noise: true, vinyl: false,
  };
  const subs = new Set();
  const emit = (type, extra) => subs.forEach(fn => { try { fn(type, extra); } catch (e) { console.error(e); } });

  // ---------- Web Audio ----------
  let ctx, analyser, dry, wet, convolver, master, noiseBuf, noiseNode, noiseGain, fxSource;
  const rooms = {};
  function graph() {
    if (ctx || apple || !window.AudioContext) return ctx;
    try {
      ctx = new AudioContext();
      fxSource = ctx.createMediaElementSource(fxEl);
      master = ctx.createGain(); dry = ctx.createGain(); wet = ctx.createGain(); convolver = ctx.createConvolver();
      analyser = ctx.createAnalyser(); analyser.fftSize = 2048; analyser.smoothingTimeConstant = 0.82;
      wet.gain.value = 0;
      fxSource.connect(dry).connect(master);
      fxSource.connect(convolver).connect(wet).connect(master);
      master.connect(analyser).connect(ctx.destination);
      noiseGain = ctx.createGain(); noiseGain.gain.value = 0; noiseGain.connect(ctx.destination);
    } catch (e) { console.warn('No Web Audio', e); ctx = null; }
    return ctx;
  }
  // The turntable's sounds are kept as base64 scripts (assets/fx/), so they load over file:// too.
  const loaded = {};
  function sound(name) {
    if (loaded[name]) return loaded[name];
    return loaded[name] = new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = `assets/fx/${name}.mp3.js`;
      s.onload = () => {
        const b64 = window.__localFiles?.['fx/' + name];
        if (!b64) return no(new Error(name));
        const bin = atob(b64), bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        ctx.decodeAudioData(bytes.buffer).then(ok, no);
      };
      s.onerror = no;
      document.head.appendChild(s);
    });
  }
  async function setRoom(n) {
    S.room = n; emit('fx');
    if (!graph() || el !== fxEl) return;
    const t = ctx.currentTime;
    if (!n) { wet.gain.setTargetAtTime(0, t, 0.1); dry.gain.setTargetAtTime(1, t, 0.1); return; }
    try {
      rooms[n] = rooms[n] || await sound('room' + n);
      convolver.buffer = rooms[n];
      wet.gain.setTargetAtTime(n === 3 ? 0.9 : 1.1, t, 0.15); dry.gain.setTargetAtTime(0.55, t, 0.15);
    } catch { /* no room: plays straight */ }
  }
  // Crackle while the record turns on the turntable.
  async function crackle() {
    const want = S.vinyl && S.noise && S.playing && !!graph();
    if (!want) { if (noiseGain) noiseGain.gain.setTargetAtTime(0, ctx.currentTime, 0.08); return; }
    try {
      noiseBuf = noiseBuf || await sound('noise');
      if (!noiseNode) { noiseNode = ctx.createBufferSource(); noiseNode.buffer = noiseBuf; noiseNode.loop = true; noiseNode.connect(noiseGain); noiseNode.start(); }
      noiseGain.gain.setTargetAtTime(0.35 * S.volume, ctx.currentTime, 0.1);
    } catch { /* fine without */ }
  }

  // ---------- Sources ----------
  let objectUrl = '';
  async function source(item) {
    const t = item.track;
    if (t.file || t.offline !== false) {
      const blob = await Store.getAudio(t.id).catch(() => null);
      if (blob) { URL.revokeObjectURL(objectUrl); objectUrl = URL.createObjectURL(blob); return { url: objectUrl, open: true }; }
      if (t.file) throw new Error('missing');
    }
    if (!t.url) throw new Error('nourl');
    const u = new URL(t.url, document.baseURI);
    return { url: u.href, open: u.origin === location.origin || OPEN_HOSTS.test(u.hostname) };
  }

  // ---------- Playing ----------
  let errors = 0, heard = 0, counted = false, lastTick = 0, loadId = 0;
  async function load(i, autoplay = true, at = 0) {
    const item = S.queue[i];
    if (!item) return;
    const id = ++loadId;
    S.i = i; S.loading = true; heard = 0; counted = false;
    emit('track');
    let src;
    try { src = await source(item); } catch (e) { return fail(item, e); }
    if (id !== loadId) return;
    const useFx = src.open && !apple && (location.protocol !== 'file:' || src.url.startsWith('blob:'));
    const next = useFx ? fxEl : plainEl;
    if (next !== el) { el.pause(); el.removeAttribute('src'); el.load(); el = next; }
    el.src = src.url;
    el.playbackRate = S.rate; el.volume = S.volume;
    const t = item.track, resume = at || (t.pos > 5 && (!t.dur || t.pos < t.dur - 10) && (t.dur > 480 || item.album?.kind === 'quran') ? t.pos : 0);
    if (resume) el.addEventListener('loadedmetadata', () => { el.currentTime = resume; }, { once: true });
    meta(item);
    if (autoplay) {
      if (el === fxEl) { graph(); ctx?.resume(); setRoom(S.room); }
      try { await el.play(); errors = 0; } catch (e) { if (e.name !== 'AbortError') fail(item, e); }
    }
    S.loading = false; emit('state');
  }
  function fail(item, e) {
    S.loading = false; S.playing = false; emit('state');
    App?.toast?.(e.message === 'missing' ? T('This file is no longer stored here. Add it again from the album.') : navigator.onLine === false ? T('Offline: this one needs the internet.') : T('Couldn’t play “{t}”.', { t: item.track.title }));
    if (++errors < 3 && S.queue.length > 1 && S.i < S.queue.length - 1) setTimeout(() => next(true), 1500);
  }

  function order(items, start) {
    if (!S.shuffle) return { list: items, i: start };
    const first = items[start], rest = items.filter((_, k) => k !== start);
    for (let k = rest.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [rest[k], rest[j]] = [rest[j], rest[k]]; }
    return { list: [first, ...rest], i: 0 };
  }
  function play(items, start = 0, opts = {}) {
    if (!items?.length) return;
    const o = order(items, start);
    S.queue = o.list.slice(); S.original = items.slice();
    S.vinyl = !!opts.vinyl;
    load(o.i, true, opts.at || 0);
    save();
  }
  function toggle() {
    if (!current()) return;
    if (el.paused) { if (!el.getAttribute('src')) return load(S.i, true, current().track.pos || 0); graph(); ctx?.resume(); el.play().catch(() => {}); } else el.pause();
  }
  function next(auto) {
    if (S.repeat === 'one' && auto === 'ended') return load(S.i);
    if (S.i < S.queue.length - 1) return load(S.i + 1);
    if (S.repeat === 'all' && S.queue.length) return load(0);
    if (auto === 'ended') { S.playing = false; emit('state'); emit('end'); }
  }
  function prev() {
    if (el.currentTime > 4 || S.i <= 0) { el.currentTime = 0; return; }
    load(S.i - 1);
  }
  function stop() { el.pause(); el.currentTime = 0; S.playing = false; emit('state'); }
  const current = () => S.queue[S.i];

  // ---------- Events from the element ----------
  [fxEl, plainEl].forEach(a => {
    a.addEventListener('play', () => { if (a !== el) return; S.playing = true; emit('state'); crackle(); position(); });
    a.addEventListener('pause', () => { if (a !== el) return; S.playing = false; emit('state'); crackle(); keep(true); });
    a.addEventListener('ended', () => { if (a !== el) return; const it = current(); if (it) { it.track.pos = 0; keep(true); } next('ended'); });
    a.addEventListener('timeupdate', () => { if (a !== el) return; tick(); });
    a.addEventListener('durationchange', () => { if (a !== el) return; const it = current(); if (it && isFinite(a.duration) && Math.abs((it.track.dur || 0) - a.duration) > 1) { it.track.dur = a.duration; keep(true); } emit('time'); });
    a.addEventListener('error', () => { if (a !== el || !a.src) return; const it = current(); if (it) fail(it, new Error('media')); });
    a.addEventListener('waiting', () => { if (a === el) { S.loading = true; emit('state'); } });
    a.addEventListener('playing', () => { if (a === el) { S.loading = false; emit('state'); } });
  });

  // Listening: seconds per day for Reports, a play counted after 30 seconds (or half a short track), where it stopped.
  let unsaved = 0, lastSave = 0;
  function tick() {
    const now = performance.now(), it = current();
    if (S.playing && lastTick && now - lastTick < 2500) {
      const d = (now - lastTick) / 1000 * S.rate;
      heard += d; unsaved += d;
      if (!counted && it && heard >= Math.min(30, (it.track.dur || 60) / 2)) { counted = true; it.track.plays = (it.track.plays || 0) + 1; it.track.last = Date.now(); emit('played', it); keep(true); }
    }
    lastTick = now;
    if (it) it.track.pos = el.currentTime;
    if (now - lastSave > 10000) keep();
    if (S.sleepAt && Date.now() >= S.sleepAt) sleepNow();
    emit('time');
  }
  async function keep(force) {
    const it = current();
    lastSave = performance.now();
    if (it && !it.track.virtual) Store.touchTrack(it.track).catch(() => {});
    if (it) emit('keep', it);
    if (unsaved >= 1 || force) {
      const sec = Math.round(unsaved); unsaved = 0;
      if (sec) {
        const day = new Date().toISOString().slice(0, 10), log = (await Store.get('log').catch(() => null)) || { days: {}, kinds: {} };
        log.days[day] = (log.days[day] || 0) + sec;
        const k = it?.album?.kind || 'song'; log.kinds[k] = (log.kinds[k] || 0) + sec;
        Store.set('log', log).catch(() => {});
      }
    }
    save();
  }
  // What was playing, so the page can offer to go on from there next time.
  function save() {
    const it = current();
    if (!it) return localStorage.removeItem('samai-now');
    localStorage.setItem('samai-now', JSON.stringify({ q: S.queue.slice(Math.max(0, S.i - 50), S.i + 200).map(x => x.ref), i: Math.min(S.i, 50), at: Math.round(el.currentTime || 0) }));
  }

  // ---------- Sleep timer ----------
  const SLEEP = [0, 15, 30, 45, 60, 'end'];
  function sleepCycle() {
    const now = S.sleepEnd ? 'end' : S.sleepAt ? Math.round((S.sleepAt - Date.now()) / 60000) : 0;
    const k = SLEEP.findIndex(v => v === 'end' ? now === 'end' : typeof now === 'number' && v >= now && v !== 0);
    const nextV = SLEEP[(k < 0 ? 0 : k) + 1] ?? 0;
    S.sleepEnd = nextV === 'end'; S.sleepAt = typeof nextV === 'number' && nextV ? Date.now() + nextV * 60000 : 0;
    emit('sleep');
    return nextV;
  }
  function sleepNow() {
    S.sleepAt = 0; S.sleepEnd = false; emit('sleep');
    const v0 = el.volume, steps = 40; let k = 0;
    const fade = setInterval(() => { k++; el.volume = Math.max(0, v0 * (1 - k / steps)); if (k >= steps) { clearInterval(fade); el.pause(); el.volume = S.volume; } }, 200);
  }
  // "End of this track": stop when it ends instead of going on.
  [fxEl, plainEl].forEach(a => a.addEventListener('ended', () => { if (S.sleepEnd) { S.sleepEnd = false; emit('sleep'); setTimeout(() => el.pause(), 0); } }, true));

  // ---------- Lock screen ----------
  function meta(item) {
    if (!('mediaSession' in navigator)) return;
    const art = window.Art ? Art.src(item.album) : '';
    navigator.mediaSession.metadata = new MediaMetadata({
      title: item.track.title, artist: item.track.artist || item.album.artist || '', album: item.album.title,
      artwork: art ? [{ src: art, sizes: '480x480', type: art.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg' }] : [],
    });
  }
  function position() {
    try { if (isFinite(el.duration)) navigator.mediaSession?.setPositionState?.({ duration: el.duration, position: Math.min(el.currentTime, el.duration), playbackRate: el.playbackRate }); } catch { }
  }
  if ('mediaSession' in navigator) {
    const set = (a, fn) => { try { navigator.mediaSession.setActionHandler(a, fn); } catch { } };
    set('play', () => toggle()); set('pause', () => el.pause()); set('stop', stop);
    set('previoustrack', prev); set('nexttrack', () => next());
    set('seekbackward', d => seek(el.currentTime - (d.seekOffset || 10)));
    set('seekforward', d => seek(el.currentTime + (d.seekOffset || 10)));
    set('seekto', d => seek(d.seekTime));
  }
  function seek(t) { if (!isFinite(el.duration)) return; el.currentTime = Math.max(0, Math.min(el.duration - 0.2, t)); position(); emit('time'); }

  // ---------- Measuring, for the visualizers ----------
  const freq = new Uint8Array(1024), wave = new Uint8Array(2048);
  // Some sound to show even when it can't be measured: a gentle made-up level while playing.
  function level() {
    if (!S.playing) return 0;
    if (analyser && el === fxEl) { analyser.getByteTimeDomainData(wave); let s = 0; for (let i = 0; i < wave.length; i += 4) { const v = (wave[i] - 128) / 128; s += v * v; } return Math.min(1, Math.sqrt(s / (wave.length / 4)) * 3.2); }
    const t = performance.now() / 1000; return 0.35 + 0.25 * Math.sin(t * 2.3) * Math.sin(t * 0.7);
  }
  function spectrum() {
    if (analyser && el === fxEl && S.playing) { analyser.getByteFrequencyData(freq); return freq; }
    if (S.playing) { const t = performance.now() / 300; for (let i = 0; i < freq.length; i++) freq[i] = Math.max(0, 150 + 90 * Math.sin(i / 9 + t) * Math.cos(i / 23 - t / 2) - i / 5); return freq; }
    freq.fill(0); return freq;
  }

  window.Player = {
    S, play, toggle, next: () => next(), prev, stop, seek, current, level, spectrum,
    get el() { return el; },
    get time() { return el.currentTime || 0; },
    get duration() { const d = el.duration; return isFinite(d) ? d : current()?.track.dur || 0; },
    get sampleRate() { return ctx?.sampleRate || 44100; },
    on: fn => { subs.add(fn); return () => subs.delete(fn); },
    jump: i => load(i),
    add(items, soon) {
      if (!S.queue.length) return play(items);
      S.queue.splice(soon ? S.i + 1 : S.queue.length, 0, ...items); emit('queue'); save();
    },
    remove(i) { if (i === S.i) return; S.queue.splice(i, 1); if (i < S.i) S.i--; emit('queue'); save(); },
    clear() { const it = current(); S.queue = it ? [it] : []; S.i = it ? 0 : -1; emit('queue'); save(); },
    setShuffle(v) {
      S.shuffle = v;
      const it = current();
      if (it) {
        if (v) { const rest = S.queue.filter((_, k) => k !== S.i); for (let k = rest.length - 1; k > 0; k--) { const j = Math.floor(Math.random() * (k + 1)); [rest[k], rest[j]] = [rest[j], rest[k]]; } S.queue = [it, ...rest]; S.i = 0; }
        else if (S.original) { S.queue = S.original.slice(); S.i = Math.max(0, S.queue.findIndex(x => x.ref === it.ref)); }
      }
      emit('queue'); save();
    },
    setRepeat(v) { S.repeat = v; emit('state'); },
    setRate(r) { S.rate = r; el.playbackRate = r; emit('state'); position(); },
    setVolume(v) { S.volume = v; el.volume = v; localStorage.setItem('samai-vol', v); crackle(); emit('state'); },
    setRoom, sleepCycle,
    setVinyl(v) { S.vinyl = v; crackle(); },
    setNoise(v) { S.noise = v; crackle(); emit('fx'); },
    // Put back what was playing last time, paused, at the place it stopped.
    restore(items, i, at) { if (!items.length || S.queue.length) return; S.queue = items; S.original = items.slice(); S.i = i; items[i].track.pos = at || items[i].track.pos; meta(items[i]); emit('track'); emit('state'); },
    canMeasure: () => !apple && !!window.AudioContext,
  };
})();
