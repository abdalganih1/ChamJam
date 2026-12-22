// بيفتح كل عالم وكل لعبة من dist وبيسجّل الملفات يلي بتطلبها → preload.json (src/netload.js بينزّلها قبل ما يوصل اللاعب)
// شغّله بعد ما تنضاف لعبة أو يتغيّر شو بتحمّل:  npm run build:all && node tools/preload-list.mjs && npm run build:all
import { createServer } from 'http';
import { readFileSync, writeFileSync, existsSync, statSync } from 'fs';
import { join, extname } from 'path';
import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIST = new URL('../dist/', import.meta.url).pathname, reg = JSON.parse(readFileSync(new URL('../games.json', import.meta.url)));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.mp3': 'audio/mpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = createServer((q, r) => {
  let f = join(DIST, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
  if (!existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { 'Content-Type': TYPES[extname(f)] || 'application/octet-stream' }); r.end(readFileSync(f));
}).listen(0);
const BASE = `http://127.0.0.1:${srv.address().port}/`;
const pages = ['index.html', ...new Set([...Object.values(reg.worlds), ...reg.games.map((g) => g.path.split('#')[0])].map((p) => 'games/' + p))];
const hash = {}; for (const g of reg.games) { const [p, h] = g.path.split('#'); if (h) (hash['games/' + p] = hash['games/' + p] || []).push('#' + h); }
const b = await chromium.launch(), out = {};
const one = async (p) => {
  const all = new Set();
  for (const h of p === 'index.html' ? [''] : ['', ...(hash[p] || [])]) {
    const c = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true }), pg = await c.newPage();
    pg.on('request', (r) => { const u = r.url(); if (u.startsWith(BASE) && r.headers()['x-bg'] !== '1') all.add(decodeURI(u.slice(BASE.length).replace(/[?#].*/, ''))); });
    await pg.goto(BASE + p + '?q=1&net=slow' + h, { waitUntil: 'load' }).catch(() => {}); await pg.waitForTimeout(p === 'index.html' ? 4000 : 3000);
    if (p !== 'index.html') { // لمستين بمكان فاضي: بيفتحوا الصوت وبتبلّش تنزل أصوات اللعبة
      for (const [x, y] of [[3, 380], [422, 195]]) { await pg.mouse.click(x, y); await pg.waitForTimeout(700); }
      await pg.evaluate(() => { const s = [...document.querySelectorAll('button,.btn,.cta')].find((e) => e.offsetWidth && /يلا|ابدأ|ابدا|جاهز|سهل|العب/.test(e.textContent)); if (s) s.click(); }).catch(() => {});
      await pg.waitForTimeout(2200);
    }
    await c.close();
  }
  out[p] = [...all].filter((f) => f && f !== p && existsSync(join(DIST, f)) && !statSync(join(DIST, f)).isDirectory() && !(p === 'index.html' ? /^assets\/index-|audio\/(gov|amb)\/|music_|(zag|crowd)\.mp3/ : /audio\/gov\/|music_/).test(f)).sort();
  console.log(p, out[p].length, 'files', Math.round(out[p].reduce((a, f) => a + statSync(join(DIST, f)).size, 0) / 1024), 'KB raw');
};
const todo = pages.slice(); await Promise.all([0, 1].map(async () => { for (let p; (p = todo.shift());) await one(p); }));
writeFileSync(new URL('../preload.json', import.meta.url), JSON.stringify(Object.fromEntries(pages.map((p) => [p, out[p]])), null, 1) + '\n');
await b.close(); srv.close();
