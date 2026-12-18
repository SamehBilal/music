// node tools/serve.js [port=8796] — serves the app on http://localhost:<port> (service workers and installing need http, not file://).
// Answers Range requests so audio can seek.
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..'), port = +process.argv[2] || 8796;
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.md': 'text/plain; charset=utf-8' };
http.createServer((req, res) => {
  let p = path.join(root, decodeURIComponent(req.url.split('?')[0]));
  if (!p.startsWith(root) || p.includes(`${path.sep}.`)) { res.statusCode = 403; return res.end(); }
  if (p === root + path.sep) p += 'index.html';
  fs.stat(p, (e, st) => {
    if (e || !st.isFile()) { res.statusCode = 404; return res.end(); }
    res.setHeader('Content-Type', types[path.extname(p)] || 'application/octet-stream');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'no-cache');
    const r = /bytes=(\d*)-(\d*)/.exec(req.headers.range || '');
    if (r) {
      const start = r[1] ? +r[1] : st.size - +r[2], end = r[1] && r[2] ? Math.min(+r[2], st.size - 1) : st.size - 1;
      if (start >= st.size || start > end) { res.statusCode = 416; res.setHeader('Content-Range', `bytes */${st.size}`); return res.end(); }
      res.statusCode = 206; res.setHeader('Content-Range', `bytes ${start}-${end}/${st.size}`); res.setHeader('Content-Length', end - start + 1);
      return fs.createReadStream(p, { start, end }).pipe(res);
    }
    res.setHeader('Content-Length', st.size);
    fs.createReadStream(p).pipe(res);
  });
}).listen(port, '127.0.0.1', () => console.log(`Samā'ī on http://localhost:${port}/`));
