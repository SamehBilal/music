// Covers. An album without a picture gets one drawn for it, in its own colour: rings for songs, bars for music,
// an eight-pointed star pattern for anasheed and a gilded frame for Quran recitations, with its title printed on it.
// Drawn once on a canvas and kept as a picture, so it works everywhere a picture does (the lock screen too).
(function () {
  const cache = new Map();
  const SIZE = 480;
  let fontsReady = false;
  const ar = s => /\p{Script=Arabic}/u.test(s);
  document.fonts?.ready.then(() => Promise.all(['700 20px Quicksand', '400 20px Amiri', '700 20px Amiri', '600 20px "Markazi Text"', '20px "Noto Sans Arabic"', '20px Arapey']
    .map(f => document.fonts.load(f, 'aب').catch(() => {})))).then(() => { fontsReady = true; cache.clear(); dispatchEvent(new Event('artready')); });

  function wrap(ctx, text, max, lines) {
    const words = String(text).split(/\s+/), out = [];
    let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (ctx.measureText(t).width > max && line) { out.push(line); line = w; } else line = t;
    }
    if (line) out.push(line);
    if (out.length > lines) { out.length = lines; out[lines - 1] = out[lines - 1].replace(/\s*\S*$/, '') + '…'; }
    return out;
  }
  function star(ctx, x, y, r, inner) {
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = Math.PI / 8 * i - Math.PI / 2, rr = i % 2 ? r * inner : r;
      ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    ctx.closePath();
  }
  function seeded(s) { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ h >>> 15, 2246822507) ^ Math.imul(h ^ h >>> 13, 3266489909)) >>> 0) / 4294967296; }

  function draw(a) {
    const c = document.createElement('canvas'); c.width = c.height = SIZE;
    const x = c.getContext('2d'), h = a.hue ?? 200, rnd = seeded(a.id + a.title), S = SIZE;
    const title = a.title || '', artist = a.artist || '', arT = ar(title);
    const head = arT ? (a.kind === 'quran' ? 'Amiri' : '"Markazi Text", "Noto Sans Arabic"') : 'Quicksand, system-ui';
    if (a.kind === 'quran') {
      const g = x.createRadialGradient(S / 2, S * 0.42, 20, S / 2, S / 2, S * 0.75);
      g.addColorStop(0, `hsl(${h} 45% 22%)`); g.addColorStop(1, `hsl(${h} 50% 9%)`);
      x.fillStyle = g; x.fillRect(0, 0, S, S);
      x.strokeStyle = 'hsl(43 70% 62% / .85)'; x.lineWidth = 3; x.strokeRect(22, 22, S - 44, S - 44);
      x.lineWidth = 1; x.strokeRect(32, 32, S - 64, S - 64);
      x.globalAlpha = 0.18; x.lineWidth = 1.2;
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { star(x, 48 + i * 96, 48 + j * 96, 40, 0.72); x.stroke(); }
      x.globalAlpha = 1; x.strokeStyle = 'hsl(43 70% 62%)'; x.lineWidth = 2.5;
      star(x, S / 2, S * 0.36, 92, 0.76); x.stroke(); star(x, S / 2, S * 0.36, 76, 0.76); x.stroke();
      x.fillStyle = 'hsl(43 70% 66%)'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = `700 44px Amiri, serif`; x.fillText('۞', S / 2, S * 0.36);
      x.font = `700 ${title.length > 18 ? 40 : 50}px ${head}`;
      wrap(x, title, S - 110, 2).forEach((l, i, all) => x.fillText(l, S / 2, S * 0.7 + (i - (all.length - 1) / 2) * 52));
      x.font = `400 22px ${ar(artist) ? 'Amiri' : 'Arapey'}, serif`; x.fillStyle = 'hsl(43 40% 80% / .85)';
      x.fillText(wrap(x, artist, S - 120, 1)[0] || '', S / 2, S * 0.86);
      return c.toDataURL('image/jpeg', 0.86);
    }
    if (a.kind === 'nasheed') {
      x.fillStyle = `hsl(${h} 42% 30%)`; x.fillRect(0, 0, S, S);
      x.strokeStyle = `hsl(${(h + 40) % 360} 60% 70% / .35)`; x.lineWidth = 2;
      for (let i = -1; i < 7; i++) for (let j = -1; j < 7; j++) { star(x, i * 80 + (j % 2) * 40, j * 80, 38, 0.62); x.stroke(); }
      x.fillStyle = `hsl(${h} 45% 14% / .78)`; x.fillRect(0, S * 0.56, S, S * 0.44);
    } else if (a.kind === 'music') {
      const g = x.createLinearGradient(0, 0, S, S);
      g.addColorStop(0, `hsl(${h} 70% 55%)`); g.addColorStop(1, `hsl(${(h + 60) % 360} 70% 35%)`);
      x.fillStyle = g; x.fillRect(0, 0, S, S);
      x.fillStyle = 'hsl(0 0% 100% / .16)';
      for (let i = 0; i < 24; i++) { const bh = 40 + rnd() * S * 0.5; x.fillRect(16 + i * 19.5, S * 0.58 - bh, 11, bh); }
    } else {
      x.fillStyle = `hsl(${h} 65% 52%)`; x.fillRect(0, 0, S, S);
      const cx = S * (0.3 + rnd() * 0.4), cy = S * (0.25 + rnd() * 0.2);
      for (let r = S; r > 20; r -= 34) { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fillStyle = `hsl(${(h + r / 8) % 360} 70% ${30 + (r / S) * 40}% / .5)`; x.fill(); }
      x.beginPath(); x.arc(cx, cy, 60, 0, 7); x.fillStyle = `hsl(${(h + 180) % 360} 80% 70%)`; x.fill();
    }
    // The printed title, bottom left (bottom right in Arabic), as on Disc Shelf's covers.
    x.fillStyle = '#fff'; x.textBaseline = 'alphabetic';
    x.textAlign = arT ? 'right' : 'left';
    const left = arT ? S - 34 : 34;
    x.font = `700 ${title.length > 22 ? 42 : 54}px ${head}`;
    const lines = wrap(x, title, S - 68, 3);
    lines.forEach((l, i) => x.fillText(l, left, S - 70 - (lines.length - 1 - i) * (title.length > 22 ? 46 : 58)));
    x.font = `600 20px ${ar(artist) ? '"Noto Sans Arabic"' : 'Quicksand, system-ui'}`; x.fillStyle = 'rgb(255 255 255 / .8)';
    x.textAlign = ar(artist) ? 'right' : 'left';
    x.fillText((ar(artist) ? artist : artist.toUpperCase()).slice(0, 40), ar(artist) ? S - 34 : 34, S - 34);
    return c.toDataURL('image/jpeg', 0.86);
  }

  // A picture file (or a cover read from a tag), made small: a square of up to 480px, as WebP (JPEG where WebP can't be made).
  async function shrink(blob, size = SIZE) {
    const img = await createImageBitmap(blob);
    const s = Math.min(img.width, img.height), c = document.createElement('canvas');
    c.width = c.height = Math.min(size, s);
    c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, c.width, c.height);
    let url = c.toDataURL('image/webp', 0.82);
    if (!url.startsWith('data:image/webp')) url = c.toDataURL('image/jpeg', 0.84);
    return { url, hue: hueOf(c) };
  }
  // The cover's main colour, for the shelf's backdrop and the spine.
  function hueOf(canvas) {
    const d = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data;
    let x = 0, y = 0;
    for (let i = 0; i < d.length; i += 64) {
      const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx - mn;
      if (sat < 0.15) continue;
      let hh = mx === r ? (g - b) / sat : mx === g ? 2 + (b - r) / sat : 4 + (r - g) / sat;
      hh = hh * 60 * Math.PI / 180;
      x += Math.cos(hh) * sat; y += Math.sin(hh) * sat;
    }
    return x || y ? Math.round((Math.atan2(y, x) * 180 / Math.PI + 360) % 360) : 220;
  }

  window.Art = {
    src(a) {
      if (a.cover) return a.cover;
      const key = [a.id, a.kind, a.title, a.artist, a.hue, fontsReady].join('|');
      if (!cache.has(key)) cache.set(key, draw(a));
      return cache.get(key);
    },
    shrink,
  };
})();
