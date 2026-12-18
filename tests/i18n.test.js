// Every English string the page shows has its Arabic. Lists what is missing: node tests/i18n.test.js
const fs = require('fs'), path = require('path'), vm = require('vm'), root = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const ctx = { localStorage: { getItem: () => 'en', setItem() {} }, navigator: { language: 'en' }, dispatchEvent() {}, Event: class {} };
ctx.window = ctx;
vm.runInNewContext(read('js/i18n.js'), ctx);
const AR = ctx.I18N.AR, want = new Set();
const html = read('index.html');
const clean = s => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&middot;/g, '·').replace(/\s+/g, ' ').trim();
for (const m of html.matchAll(/<(\w+)[^>]*\sdata-t[\s>][^>]*>([^<]*)<\/\1>/g)) want.add(clean(m[2]));
for (const m of html.matchAll(/data-t-ph[^>]*?placeholder="([^"]+)"|placeholder="([^"]+)"[^>]*?data-t-ph/g)) want.add(clean(m[1] || m[2]));
for (const m of html.matchAll(/<[^>]*data-t-label[^>]*>/g)) { const l = m[0].match(/aria-label="([^"]+)"/); if (l) want.add(clean(l[1])); }
for (const f of fs.readdirSync(path.join(root, 'js')).filter(f => f.endsWith('.js')).map(f => 'js/' + f)) {
  const src = read(f);
  for (const m of src.matchAll(/\bT\(\s*(['"`])((?:\\.|(?!\1).)*)\1/g)) if (!m[2].includes('${')) want.add(m[2].replace(/\\(['"`\\])/g, '$1'));
  for (const m of src.matchAll(/\bN\([^,]+,\s*'([^']+)',\s*'([^']+)'/g)) { /* plural forms carry their own Arabic */ }
}
want.delete('');
const missing = [...want].filter(s => !AR[s] && /[A-Za-z]/.test(s));
if (process.argv.includes('--list')) { console.log(JSON.stringify(missing, null, 1)); return; }
const test = require('node:test'), assert = require('node:assert');
test('every English string has its Arabic', () => assert.deepEqual(missing, []));
