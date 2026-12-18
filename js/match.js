// Forgiving search in English and Arabic ("Do I have it?"), and "is this the same album?" for spotting duplicates.
// Taken from the books project (js/match.js there). No DOM here, so tests/match.test.js can run it in node.
(function (root) {
  const STOP = new Set(['the', 'a', 'an', 'of', 'and', 'in', 'to', 'feat', 'ft']);

  function norm(s) {
    return String(s || '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
      .replace(/ـ/g, '').replace(/[ٱأإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
      .replace(/['’`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }
  // "سورة البقرة" and "البقرة" are one word to search; "ال" is dropped from longer words.
  function tokens(s) {
    const all = norm(s).split(' ').filter(Boolean).map(t => (t.length > 4 && t.startsWith('ال') ? t.slice(2) : t));
    const kept = all.filter(t => !STOP.has(t));
    return kept.length ? kept : all;
  }
  function distance(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const row = [i];
      for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = row;
    }
    return prev[b.length];
  }
  const isNum = t => /^\d+$/.test(t);
  function wordScore(q, t) {
    if (q === t) return 1;
    if (q.length >= 2 && t.startsWith(q)) return 0.9;
    if (isNum(q) || isNum(t)) return 0;
    if (q.length >= 4 && t.length >= 4 && distance(q, t, 1) <= 1) return 0.75;
    if (q.length >= 7 && distance(q, t, 2) <= 2) return 0.65;
    if (q.length >= 4 && t.includes(q)) return 0.6;
    return 0;
  }

  // item: { title, artist, more } — more is any other text that should be found (track titles, genre).
  function score(item, query) {
    const qs = tokens(query);
    if (!qs.length) return 0;
    const title = tokens(item.title), other = tokens([item.artist, item.more].filter(Boolean).join(' '));
    let sum = 0, found = 0, inTitle = false;
    for (const q of qs) {
      const t1 = Math.max(0, ...title.map(t => wordScore(q, t)));
      const best = Math.max(t1, ...other.map(t => wordScore(q, t) * 0.8));
      if (best) found++;
      if (t1) inTitle = true;
      sum += best;
    }
    if (found < qs.length) return inTitle && found / qs.length >= 0.6 ? sum / qs.length / 2 : 0;
    const nt = norm(item.title), nq = norm(query);
    return sum / qs.length + (nt === nq ? 1 : nt.startsWith(nq) ? 0.3 : 0);
  }
  const NEAR = 0.5;
  function search(items, query) {
    return items.map(item => ({ item, score: score(item, query) })).filter((r, i, all) => r.score > 0 && (r.score >= NEAR || !all.some(x => x.score >= NEAR)))
      .sort((a, b) => b.score - a.score || String(a.item.title).localeCompare(b.item.title));
  }

  const covers = (a, b) => a.every(x => b.some(y => x === y || (x.length >= 4 && !isNum(x) && !isNum(y) && distance(x, y, 1) <= 1)));
  const sameWords = (a, b) => a.length > 0 && b.length > 0 && covers(a, b) && covers(b, a);
  // The same album or song: the same title words, by a compatible artist (or one of them has none).
  function same(a, b) {
    if (!sameWords(tokens(a.title), tokens(b.title))) return false;
    const aa = tokens(a.artist), ab = tokens(b.artist);
    if (!aa.length || !ab.length) return true;
    const near = (x, y) => x.length > 1 && wordScore(x, y) >= 0.65;
    const shared = aa.filter(x => ab.some(y => near(x, y))).length;
    return shared >= Math.min(2, aa.length, ab.length) || near(aa[aa.length - 1], ab[ab.length - 1]);
  }

  // "3. طلع البدر علينا - سامي يوسف" -> title and artist. Also takes / | tabs (from Excel) and "أداء".
  function parseLine(line) {
    const s = String(line).replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim()
      .replace(/^(?:[-*•]\s+|[\d٠-٩]{1,3}\s*[.)]\s*(?=\D)|[\d٠-٩]{1,3}\s*[-–]\s+)/, '').trim();
    const m = s.match(/^(.+?)(?:\s+[-–—|/]\s+|\s*\t+\s*|\s*[،,]?\s+(?:أداء|غناء|by)\s*:?\s+)(.+)$/i);
    return { title: (m ? m[1] : s).trim(), artist: m ? m[2].replace(/\s*\t+\s*/g, ' ').trim() : '' };
  }
  // "01 - Artist - Title.mp3" and the like -> number, artist and title.
  function parseFile(name) {
    let s = String(name).replace(/\.[a-z0-9]{2,5}$/i, '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
    const n = s.match(/^(\d{1,3})(?:\s*[-.)]\s*|\s+)(?=\S)/);
    if (n) s = s.slice(n[0].length);
    const parts = s.split(/\s+[-–—]\s+/);
    return { n: n ? +n[1] : 0, artist: parts.length > 1 ? parts[0].trim() : '', title: (parts.length > 1 ? parts.slice(1).join(' - ') : s).trim() };
  }

  const api = { norm, tokens, NEAR, score, search, same, parseLine, parseFile };
  if (typeof module !== 'undefined') module.exports = api; else root.Match = api;
})(this);
