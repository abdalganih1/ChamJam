// بعد البناء: بصمة لكل ملف، وقائمة التنزيل بالخلفية (assets/preload.json)، وsw.js للتشغيل بلا نت (الشرح بـ sw.src.js)
import { readdirSync, statSync, readFileSync, writeFileSync, existsSync } from 'fs';
import { createHash } from 'crypto';
import { join, relative } from 'path';
const root = 'dist', walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [relative(root, p).replace(/\\/g, '/')]; });
// أغاني المحافظات والفيديوهات: src/govmusic.js وsrc/film.js بينزّلوها وقت ما يقرب وقتها وبيخزّنوها بـ radaa-gov-audio-v1
const SKIP = new Set(['sw.js', '_headers', 'og.jpg', 'stats.html', '404.html', 'assets/preload.json']);
const files = walk(root).filter((f) => !SKIP.has(f) && !/^assets\/(audio\/gov|video)\//.test(f) && !/\.(md|txt|sh|py)$|LICENSE|^games\/.*\/music_/.test(f)); // موسيقى الألعاب بتجي من الخريطة

// لكل صفحة: شو بتطلب (preload.json من tools/preload-list.mjs). الأساسيات يلي بتنزل مع الخريطة ما بتنعاد
const rec = JSON.parse(readFileSync('preload.json', 'utf8')), has = new Set(files);
const core = files.filter((f) => f === 'index.html' || f === 'games.json' || f === 'manifest.webmanifest' || f === 'icon-192.png' || /^assets\/index-/.test(f) || /^radaa-[\w.-]+$/.test(f) || rec['index.html'].includes(f));
const isCore = new Set(core), pages = {};
for (const p in rec) if (p !== 'index.html' && has.has(p)) pages[p] = [p, ...rec[p].filter((f) => has.has(f) && !isCore.has(f))];
// الأهم أولاً: الكود، بعدين الخط والمجسّمات والصور، بعدين المؤثرات، وصوت زيرو آخر شي
const rank = (f) => (/\.html$/.test(f) ? 0 : /\.(m?js|css|json)$/.test(f) && !/models\//.test(f) ? 1 : /\/voice\//.test(f) ? 4 : /\/sfx\//.test(f) ? 3 : 2);
for (const p in pages) pages[p] = pages[p].map((f, i) => [rank(f), i, f]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
const listed = new Set(Object.values(pages).flat());
writeFileSync(join(root, 'assets/preload.json'), JSON.stringify({ pages, rest: files.filter((f) => !isCore.has(f) && !listed.has(f)) }));
files.push('assets/preload.json'); core.push('assets/preload.json');

// البصمات. الصفحات فيها البصمة نفسها كتعليق، لأن Cloudflare بيضيف سطره عليها
const sum = (b) => createHash('sha1').update(b).digest('hex').slice(0, 10), FILES = {};
for (const f of files) {
  const p = join(root, f), b = readFileSync(p);
  if (!f.endsWith('.html')) { FILES[f] = sum(b); continue; }
  const s = b.toString().replace(/<!--r:\w+-->\s*$/, ''); FILES[f] = sum(s); writeFileSync(p, s + `<!--r:${FILES[f]}-->`);
}
const ver = sum(JSON.stringify(FILES) + readFileSync('sw.src.js'));
writeFileSync(join(root, 'sw.js'), readFileSync('sw.src.js', 'utf8').replace('__VER__', ver).replace('__FILES__', () => JSON.stringify(FILES)).replace('__CORE__', () => JSON.stringify(core)));
// بلا تخزين طويل على السيرفر: الـ service worker هو يلي بيخزّن، فالتحديث بيوصل فوراً
writeFileSync(join(root, '_headers'), `/*\n  X-Robots-Tag: noindex\n/sw.js\n  Cache-Control: no-cache\n/index.html\n  Cache-Control: no-cache\n`);
// ملف ناقص = 404 حقيقي، مو صفحة اللعبة
writeFileSync(join(root, '404.html'), `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ردع الظلام</title><style>html,body{height:100%;margin:0}body{display:grid;place-content:center;justify-items:center;gap:18px;background:#05070f;color:#f4ead2;font:700 20px system-ui;text-align:center}a{background:linear-gradient(#ffd66b,#e0962a);color:#2a1802;padding:12px 26px;border-radius:14px;text-decoration:none}</style><p>هالصفحة مو موجودة</p><a href="/">ارجع للعبة</a></html>`);
const kb = (l) => Math.round(l.reduce((a, f) => a + statSync(join(root, f)).size, 0) / 1024);
console.log(`sw.js ${ver}: ${core.length} files with the map (${kb(core)} KB raw), ${files.length - core.length} later`);
