// Reads the tags at the start of an MP3 file (ID3v2.2, 2.3 and 2.4): title, artist, album, year, track number, genre and
// the cover picture. Other formats come back empty and are named from their file name. No DOM here except Blob.
(function (root) {
  const FIELDS = { TIT2: 'title', TT2: 'title', TPE1: 'artist', TP1: 'artist', TPE2: 'albumArtist', TP2: 'albumArtist', TALB: 'album', TAL: 'album',
    TYER: 'year', TYE: 'year', TDRC: 'year', TRCK: 'n', TRK: 'n', TCON: 'genre', TCO: 'genre' };

  function decode(bytes, enc) {
    try {
      if (enc === 0) return new TextDecoder('latin1').decode(bytes);
      if (enc === 1) return new TextDecoder(bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : 'utf-16le').decode(bytes);
      if (enc === 2) return new TextDecoder('utf-16be').decode(bytes);
      return new TextDecoder('utf-8').decode(bytes);
    } catch { return ''; }
  }
  const clean = s => s.replace(/^\ufeff/, '').replace(/\0+$/, '').split('\0')[0].trim();
  // Where a NUL-terminated string ends: one zero byte, or two (aligned) in UTF-16.
  function end(b, at, enc) {
    if (enc === 1 || enc === 2) { for (let i = at; i + 1 < b.length; i += 2) if (!b[i] && !b[i + 1]) return i; return b.length; }
    const i = b.indexOf(0, at); return i < 0 ? b.length : i;
  }
  const syncsafe = (b, i) => (b[i] & 0x7f) << 21 | (b[i + 1] & 0x7f) << 14 | (b[i + 2] & 0x7f) << 7 | (b[i + 3] & 0x7f);
  // Undo "unsynchronisation": FF 00 -> FF.
  const unsync = b => { const out = []; for (let i = 0; i < b.length; i++) { out.push(b[i]); if (b[i] === 0xff && b[i + 1] === 0) i++; } return Uint8Array.from(out); };

  function parse(buf) {
    let b = new Uint8Array(buf);
    const tags = {};
    if (b.length < 10 || b[0] !== 0x49 || b[1] !== 0x44 || b[2] !== 0x33) return tags;     // "ID3"
    const v = b[3], flags = b[5], size = syncsafe(b, 6);
    b = b.subarray(10, Math.min(b.length, 10 + size));
    if (flags & 0x80 && v < 4) b = unsync(b);
    let i = 0;
    if (flags & 0x40) i += v === 4 ? syncsafe(b, 0) : 4 + ((b[0] << 24 | b[1] << 16 | b[2] << 8 | b[3]) >>> 0);   // extended header
    const idLen = v === 2 ? 3 : 4, headLen = v === 2 ? 6 : 10;
    while (i + headLen <= b.length) {
      const id = String.fromCharCode(...b.subarray(i, i + idLen));
      if (!/^[A-Z0-9]{3,4}$/.test(id)) break;
      const len = v === 2 ? b[i + 3] << 16 | b[i + 4] << 8 | b[i + 5] : v === 4 ? syncsafe(b, i + 4) : (b[i + 4] << 24 | b[i + 5] << 16 | b[i + 6] << 8 | b[i + 7]) >>> 0;
      const fl = v === 2 ? 0 : b[i + 9];
      let data = b.subarray(i + headLen, i + headLen + len);
      i += headLen + len;
      if (!len || len > b.length) break;
      if (v === 4 && fl & 0x02) data = unsync(data);
      if (v === 4 && fl & 0x01) data = data.subarray(4);           // data length indicator
      if (v === 4 && fl & 0x0c) continue;                           // compressed or encrypted
      if (FIELDS[id]) {
        const key = FIELDS[id];
        if (!tags[key]) tags[key] = clean(decode(data.subarray(1), data[0]));
      } else if ((id === 'APIC' || id === 'PIC') && !tags.picture) {
        const enc = data[0];
        let at = 1, mime;
        if (id === 'PIC') { mime = 'image/' + String.fromCharCode(...data.subarray(1, 4)).toLowerCase().replace('jpg', 'jpeg'); at = 4; }
        else { const e = data.indexOf(0, 1); mime = decode(data.subarray(1, e), 0) || 'image/jpeg'; at = e + 1; }
        const type = data[at]; at++;
        at = end(data, at, enc) + (enc === 1 || enc === 2 ? 2 : 1);
        if (!mime.includes('/')) mime = 'image/' + mime.toLowerCase();
        if (type === 3 || type === 0 || !tags.picture) tags.picture = new Blob([data.slice(at)], { type: mime === 'image/jpg' ? 'image/jpeg' : mime });
      }
    }
    if (tags.n) tags.n = parseInt(tags.n, 10) || 0;
    if (tags.year) tags.year = (tags.year.match(/\d{4}/) || [''])[0];
    if (tags.genre) tags.genre = tags.genre.replace(/^\((\d+)\)/, '').trim();
    return tags;
  }

  // Reads only the tag (its size is in the first 10 bytes), not the whole song.
  async function read(file) {
    try {
      const head = new Uint8Array(await file.slice(0, 10).arrayBuffer());
      if (head[0] !== 0x49 || head[1] !== 0x44 || head[2] !== 0x33) return {};
      return parse(await file.slice(0, 10 + syncsafe(head, 6)).arrayBuffer());
    } catch { return {}; }
  }

  const api = { parse, read };
  if (typeof module !== 'undefined') module.exports = api; else root.ID3 = api;
})(this);
