// بلا نت + تحديث خفيف. postbuild.mjs بيحط محل VER وFILES وCORE وبيكتب dist/sw.js
//  • مع التنصيب بتنزل الأساسيات بس (CORE: الخريطة). الباقي بينحفظ وقت ما ينطلب، أو لمّا src/netload.js ينزّله بالخلفية
//  • كل ملف إله بصمة: ملف مغلوط (مثلاً نسخة قديمة بثواني النشر الأولى) ما بينحفظ أبداً
//  • مع كل تحديث: الملفات يلي ما تغيّرت بتنتقل من النسخة القديمة بلا تنزيل
//  • طلب الخلفية (x-bg) بيستنى لحتى تخلص طلبات اللعبة المفتوحة
const C = 'radaa-__VER__', SONGS = 'radaa-gov-audio-v1', FILES = __FILES__, CORE = __CORE__, INDEX = '__files';
const ROOT = self.registration.scope;
const clean = (href) => { const u = new URL(href); return u.href.startsWith(ROOT) ? decodeURI((u.origin + u.pathname).slice(ROOT.length)) : null; };
/** اسم الملف بالقائمة: «games/homs/world» → «games/homs/world.html»، «games/idlib/» → «games/idlib/index.html» */
const nameOf = (href) => { const k = clean(href); if (k === null) return null; for (const n of [k, k + 'index.html', k + '/index.html', k + '.html']) if (FILES[n]) return n; return null; };
const isHtml = (n) => n.endsWith('.html');

async function right(name, buf) {
  if (isHtml(name)) return new TextDecoder().decode(buf).includes('<!--r:' + FILES[name] + '-->');
  const d = new Uint8Array(await crypto.subtle.digest('SHA-1', buf));
  return Array.from(d.slice(0, 5), (x) => x.toString(16).padStart(2, '0')).join('') === FILES[name];
}
/** بيحفظ الملف إذا طلع هو نفسه يلي انبنى. بيرجع true إذا انحفظ */
async function keep(name, res) {
  if (!res.ok) return false;
  const buf = await res.arrayBuffer(); if (!(await right(name, buf))) return false;
  // Response جديد: بلا علامة «redirected» يلي بتمنع فتح الصفحة من الذاكرة
  await (await caches.open(C)).put(name, new Response(buf, { headers: { 'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream', 'Content-Length': String(buf.byteLength) } }));
  return true;
}
const saved = async (name) => (await caches.open(C)).match(name, { ignoreVary: true });

self.addEventListener('install', (e) => e.waitUntil((async () => {
  const c = await caches.open(C);
  for (const n of await caches.keys()) {
    if (!n.startsWith('radaa-') || n === C || n === SONGS) continue;
    const o = await caches.open(n), list = await o.match(INDEX); if (!list) continue;
    const had = await list.json();
    for (const f in had) if (FILES[f] === had[f] && !(await c.match(f))) { const r = await o.match(f); if (r) await c.put(f, r); }
  }
  await c.put(INDEX, new Response(JSON.stringify(FILES)));
  const todo = CORE.slice(), one = async () => {
    for (let f; (f = todo.shift());) if (!(await c.match(f)) && !(await keep(f, await fetch(new Request(f === 'index.html' ? './' : f, { cache: 'no-cache' }))))) throw new Error(f);
  };
  await Promise.all([one(), one(), one()]);
  await self.skipWaiting();
})()));

self.addEventListener('activate', (e) => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== C && k !== SONGS) await caches.delete(k);
  await self.clients.claim();
})()));

// ── التنزيل: نفس الملف ما بينزل مرتين سوا، وطلبات الخلفية بتستنى دورها
const now = new Map(); let front = 0, calm = [];
const frontDone = () => { front--; if (front <= 0) { front = 0; calm.splice(0).forEach((f) => f()); } };
const quiet = () => new Promise((ok) => { if (!front) return ok(); calm.push(ok); setTimeout(ok, 20000); }); // طلب عالق ما بيوقّف الباقي
async function get(name, req, bg) {
  for (const end = Date.now() + 20000; bg && front && Date.now() < end;) await quiet();
  let p = now.get(name);
  if (!p) {
    if (!bg) front++;
    p = fetch(req).then((res) => {
      const copy = res.clone();
      keep(name, copy).catch(() => {}).then(() => { now.delete(name); if (!bg) frontDone(); });
      return res;
    }, (err) => { now.delete(name); if (!bg) frontDone(); throw err; });
    now.set(name, p);
  }
  return p.then((r) => r.clone());
}
async function ranged(req, res) { // الصوت بـ <audio>: سفاري ما بيقبل إلا جواب جزئي 206
  const m = /bytes=(\d+)-(\d*)/.exec(req.headers.get('range') || ''); if (!m) return res;
  const b = await res.blob(), from = +m[1], to = m[2] ? Math.min(+m[2], b.size - 1) : b.size - 1;
  return new Response(b.slice(from, to + 1), { status: 206, headers: { 'Content-Type': res.headers.get('Content-Type'), 'Content-Range': `bytes ${from}-${to}/${b.size}`, 'Content-Length': String(to - from + 1), 'Accept-Ranges': 'bytes' } });
}
async function page(req) {
  const name = nameOf(req.url);
  if (name && name !== 'index.html') { const hit = await saved(name); if (hit) return hit; } // صفحات الألعاب: من الذاكرة فوراً (نفس نسخة ملفاتها)
  const net = fetch(req);
  if (name) {
    const store = net.then((res) => (res.type === 'basic' && res.ok ? keep(name, res.clone()) : 0)).catch(() => {});
    if (name !== 'index.html') return net.catch(async () => (await saved('index.html')) || Response.error());
    // الخريطة: النت أولاً حتى يوصل التحديث، بس ما منستنّاه أكتر من 3 ثواني
    void store;
    const late = new Promise((ok) => setTimeout(ok, 3000)).then(() => saved(name));
    return Promise.race([net, late.then((r) => r || net)]).catch(async () => (await saved(name)) || Response.error());
  }
  return net.catch(async () => (await saved('index.html')) || Response.error());
}
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  if (r.mode === 'navigate') { e.respondWith(page(r)); return; }
  if (u.search) return;
  const name = nameOf(r.url), bg = r.headers.get('x-bg') === '1';
  if (!name) { // الأغاني: بتخزّنها src/govmusic.js، والفيديوهات src/film.js
    if (bg && /\/assets\/video\//.test(u.pathname)) e.respondWith(quiet().then(() => fetch(r)));
    if (/\/assets\/audio\/gov\//.test(u.pathname)) e.respondWith(caches.match(r.url, { ignoreVary: true }).then(async (m) => { if (m) return ranged(r, m); if (bg) await quiet(); return fetch(r); }));
    return;
  }
  e.respondWith(saved(name).then((hit) => (hit ? ranged(r, hit) : r.headers.has('range') ? fetch(r) : get(name, r, bg))));
});
