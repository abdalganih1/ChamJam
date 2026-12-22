// يولّد sw.js بقائمة كل ملفات dist للتشغيل دون اتصال
// الطلبات اللي فيها ?استعلام (مثل siege/version.txt?<وقت> كل دقيقة) ما بتنخزّن: بتروح للشبكة مباشرة
import { readdirSync, statSync, writeFileSync } from 'fs';
import { join, relative } from 'path';
const root = 'dist'; const files = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(relative(root, p).replace(/\\/g, '/')); } })(root);
const list = ['./', ...files.filter((f) => f !== 'sw.js' && f !== '_headers' && f !== 'og.jpg' && f !== 'stats.html' && !f.startsWith('games/') && !f.startsWith('vendor/') && !/music_/.test(f))].map((f) => (f === './' ? f : './' + f));
const ver = Date.now().toString(36);
writeFileSync(join(root, 'sw.js'), `const C='radaa-${ver}';const F=${JSON.stringify(list)};
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET'||new URL(r.url).pathname.startsWith('/api/'))return;
 if(r.mode==='navigate'){const root=new URL('./',self.registration.scope).href===r.url.split('#')[0].split('?')[0];e.respondWith(fetch(r).then(res=>{if(res.ok&&!res.redirected){const cp=res.clone();caches.open(C).then(c=>c.put(root?'./':r,cp))}return res}).catch(()=>caches.match(root?'./':r).then(m=>m||caches.match('./'))));return}
 if(new URL(r.url).search)return;
 e.respondWith(caches.match(r).then(m=>m||fetch(r).then(res=>{if(res.ok&&!res.redirected&&new URL(r.url).origin===location.origin){const cp=res.clone();caches.open(C).then(c=>c.put(r,cp))}return res})))});`);
writeFileSync(join(root, '_headers'), `/*\n  X-Robots-Tag: noindex\n/assets/*\n  Cache-Control: public, max-age=604800\n/sw.js\n  Cache-Control: no-cache\n/index.html\n  Cache-Control: no-cache\n`);
console.log('sw.js:', list.length, 'files');
