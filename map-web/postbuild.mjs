// يولّد sw.js بقائمة كل ملفات dist للتشغيل دون اتصال
// الطلبات اللي فيها ?استعلام (مثل siege/version.txt?<وقت> كل دقيقة) ما بتنخزّن: بتروح للشبكة مباشرة
import { readdirSync, statSync, writeFileSync } from 'fs';
import { join, relative } from 'path';
const root = 'dist'; const files = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(relative(root, p).replace(/\\/g, '/')); } })(root);
// أغاني المحافظات (17MB) ما بتنزل مع التنصيب: src/govmusic.js بينزّلها محافظة محافظة وبيخزّنها بـ radaa-gov-audio-v1
const SKIP = new Set(['sw.js', '_headers', 'og.jpg', 'stats.html', '404.html']);
const list = ['./', ...files.filter((f) => !SKIP.has(f) && !f.startsWith('games/') && !f.startsWith('vendor/') && !f.startsWith('assets/audio/gov/') && !/music_/.test(f)).map((f) => './' + f)];
const ver = Date.now().toString(36);
// good(): لو ملف ناقص والسيرفر رجّع صفحة html بداله (بثواني النشر الأولى)، ما منخزّنه أبداً
writeFileSync(join(root, 'sw.js'), `const C='radaa-${ver}',SONGS='radaa-gov-audio-v1';const F=${JSON.stringify(list)};
const good=(u,res)=>{const p=new URL(u,self.registration.scope).pathname,html=(res.headers.get('content-type')||'').includes('text/html');return res.ok&&!res.redirected&&!(html&&/[.]([a-z0-9]+)$/i.test(p)&&!p.endsWith('.html'))};
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>Promise.all(F.map(u=>fetch(new Request(u,{cache:'no-cache'})).then(res=>{if(!good(u,res))throw new Error(u);return c.put(u,res)})))).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!==SONGS).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).pathname.startsWith('/api/'))return;
 if(r.mode==='navigate'){const root=new URL('./',self.registration.scope).href===r.url.split('#')[0].split('?')[0];e.respondWith(fetch(r).then(res=>{if(res.ok&&!res.redirected){const cp=res.clone();caches.open(C).then(c=>c.put(root?'./':r,cp))}return res}).catch(()=>caches.match(root?'./':r).then(m=>m||caches.match('./'))));return}
 if(new URL(r.url).search)return;
 e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{if(new URL(r.url).origin===location.origin&&!r.url.includes('/assets/audio/gov/')&&good(r.url,res)){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res})))});`);
// بلا تخزين طويل على السيرفر: الـ service worker هو يلي بيخزّن، فالتحديث بيوصل فوراً
writeFileSync(join(root, '_headers'), `/*\n  X-Robots-Tag: noindex\n/sw.js\n  Cache-Control: no-cache\n/index.html\n  Cache-Control: no-cache\n`);
// ملف ناقص = 404 حقيقي، مو صفحة اللعبة
writeFileSync(join(root, '404.html'), `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ردع الظلام</title><style>html,body{height:100%;margin:0}body{display:grid;place-content:center;justify-items:center;gap:18px;background:#05070f;color:#f4ead2;font:700 20px system-ui;text-align:center}a{background:linear-gradient(#ffd66b,#e0962a);color:#2a1802;padding:12px 26px;border-radius:14px;text-decoration:none}</style><p>هالصفحة مو موجودة</p><a href="/">ارجع للعبة</a></html>`);
console.log('sw.js:', list.length, 'files');
