// الفيديوهات: الانترو «السما ستارة» أول مرة، ومشهد خيال ظل بعد تحرير كل محافظة.
// الملفات: assets/video/v1 (720p)، ونسخة خفيفة 480p بمجلد lite للنت الضعيف. إذا تغيّر فيديو: مجلد جديد v2 (الاسم القديم محفوظ عند اللاعبين).
// اللاعب ما بيستنى فيديو أبداً:
//  • بينزل بالخلفية قبل وقته (netload.js) وبينحفظ، فبيشتغل فوراً وبلا نت
//  • ما لحق ينزل والنت منيح ← بيشتغل بثّ، وإذا ما بلّش خلال 4 ثواني، أو قطّع أكتر من 3 ثواني، منكمّل بلاه
//  • ما لحق ينزل والنت ضعيف ← منكمّل بلاه فوراً. وبيضل موجود بالإعدادات
const DIR = 'assets/video/v1/', STORE = 'radaa-gov-audio-v1'; // نفس مخزن الأغاني: sw.js ما بيمسحه مع التحديثات
const NAME = { 'SYR-ID': 'idlib', 'SYR-HL': 'aleppo', 'SYR-HM': 'hama', 'SYR-HI': 'homs', 'SYR-DI': 'damascus' };
const VOL = window.RADAA_VOL;
const slow = () => !!(window.RADAA_PERF && window.RADAA_PERF.slowNet);
const tall = () => innerHeight > innerWidth;
const fileOf = (id) => (id === 'intro' ? 'intro-' + (tall() ? '9x16' : '16x9') : NAME[id]) + '.mp4';
const blobs = {}, loading = {};
let box, vid, onState = () => {}, now = null;

/** 'intro' أو رمز المحافظة: بينزّل الفيديو ويحفظه. bg = من طابور الخلفية (بيستنى ملفات اللعبة المفتوحة) */
export function loadFilm(id, bg) {
  const f = fileOf(id); if (blobs[f]) return Promise.resolve();
  if (loading[f]) return loading[f].p;
  const stop = new AbortController(), full = new URL(DIR + f, location.href).href, lite = new URL(DIR + 'lite/' + f, location.href).href;
  const p = (async () => {
    let c = null, r = null;
    try { c = await caches.open(STORE); r = (await c.match(full)) || (await c.match(lite)); } catch (e) {}
    if (!r) {
      const u = slow() ? lite : full;
      r = await fetch(u, { signal: stop.signal, priority: 'low', headers: bg ? { 'x-bg': '1' } : {} });
      if (!r.ok || !/video/.test(r.headers.get('content-type') || '')) throw new Error(u);
      const b = await r.blob(); if (c) c.put(u, new Response(b, { headers: { 'Content-Type': 'video/mp4' } })).catch(() => {});
      blobs[f] = URL.createObjectURL(b); return;
    }
    blobs[f] = URL.createObjectURL(await r.blob());
  })().finally(() => { delete loading[f]; });
  loading[f] = { p, stop }; return p;
}
/** في أمل يشتغل بلا انتظار؟ */
export const canPlay = (id) => !!blobs[fileOf(id)] || (!slow() && navigator.onLine !== false);
export const filmOpen = () => !!now;

export function initFilm(o) {
  onState = o.onState || onState;
  box = document.createElement('section'); box.id = 'film'; box.className = 'overlay';
  box.innerHTML = '<video playsinline webkit-playsinline disablepictureinpicture disableremoteplayback preload="auto"></video><i class="film-wait"></i><button class="film-go" hidden aria-label="شغّل الفيديو">▶</button><div class="film-turn">لفّ الموبايل لتشوفه أكبر ↻</div><button class="btn film-skip">تخطّى ⏭</button>';
  document.body.appendChild(box); vid = box.querySelector('video');
  box.querySelector('.film-skip').onclick = () => end('skipped');
  addEventListener('keydown', (e) => { if (now && e.key === 'Escape') end('skipped'); });
  document.addEventListener('visibilitychange', () => { if (!now || !now.live) return; if (document.hidden) vid.pause(); else start(); });
  if (VOL) VOL.on(setVol);
  // فيديوهات قديمة تغيّر مجلدها: منمسحها من المخزن
  if (window.caches) caches.open(STORE).then(async (c) => { for (const k of await c.keys()) if (/\/assets\/video\//.test(k.url) && !k.url.includes(DIR)) c.delete(k); }).catch(() => {});
}
/** الآيفون ما بيشغّل فيديو بصوت إلا إذا انلمست الشاشة وقتها: أول لمسة بتفتح العنصر، وبعدها منقدر نشغّله لحالنا */
let primed = false;
export function primeFilm() { if (primed || now || !vid) return; primed = true; try { vid.load(); } catch (e) {} }

// الآيفون ما بيسمح بتغيير مستوى الصوت، فهنيك: كل شي صفر = صامت
function setVol() { if (!vid) return; const v = !VOL ? 1 : VOL.get('off') ? 0 : Math.max(VOL.raw('music'), VOL.raw('sfx'), VOL.raw('voice')); vid.volume = v; vid.muted = v < 0.02; }
function start() {
  const me = now, p = vid.play();
  if (p && p.catch) p.catch((e) => { // المتصفح بدّه لمسة: زر تشغيل كبير، وبلا مهلة
    if (now !== me || !e || e.name !== 'NotAllowedError') return;
    clearTimeout(me.t); const b = box.querySelector('.film-go'); box.classList.add('live'); b.hidden = false; b.onclick = () => { b.hidden = true; start(); };
  });
}
function end(how) {
  const me = now; if (!me) return; now = null; clearTimeout(me.t);
  box.classList.remove('stall'); vid.onplaying = vid.onwaiting = vid.onended = vid.onerror = null; vid.pause(); vid.removeAttribute('src'); try { vid.load(); } catch (e) {}
  if (me.lock) try { screen.orientation.unlock(); } catch (e) {}
  box.classList.add('bye'); setTimeout(() => { if (!now) box.classList.remove('show', 'live', 'bye'); onState(false); me.res(how); }, how === 'none' ? 0 : 350);
}
/** بيشغّل الفيديو ملء الشاشة. الجواب: 'ended' أو 'skipped' أو 'none' (ما اشتغل، ومنكمّل بلاه). wait = أطول انتظار قبل ما يبلّش */
export function playFilm(id, wait = 4000) {
  const f = fileOf(id), src = blobs[f] || (id === 'intro' && blobs[f.includes('16x9') ? 'intro-9x16.mp4' : 'intro-16x9.mp4']);
  if (now || !vid || (!src && wait <= 4000 && !canPlay(id))) return Promise.resolve('none');
  if (!src && loading[f]) loading[f].stop.abort(); // منبثّه مباشرة، بلا تنزيلين سوا
  return new Promise((res) => {
    const me = (now = { res, t: 0, live: false, patience: Math.max(3000, wait - 4000), since: 0 }); // patience = كم فينا نتحمّل تقطيع بالمجموع
    const limit = (ms) => { clearTimeout(me.t); me.t = setTimeout(() => { if (now === me) end(broken()); }, ms); };
    const broken = () => (me.live && vid.currentTime > 5 ? 'skipped' : 'none'); // قطع من أوله = كأنه ما اشتغل
    onState(true); setVol(); primed = true;
    vid.onplaying = () => { clearTimeout(me.t); if (me.since) { me.patience -= performance.now() - me.since; me.since = 0; } me.live = true; box.classList.remove('stall'); box.classList.add('live'); };
    vid.onwaiting = () => { if (me.live && !vid.paused && !me.since) { me.since = performance.now(); box.classList.add('stall'); limit(Math.max(0, me.patience)); } };
    vid.onended = () => end('ended'); vid.onerror = () => end(broken());
    box.classList.remove('bye', 'live'); box.querySelector('.film-go').hidden = true;
    vid.src = src || DIR + (slow() ? 'lite/' : '') + f; box.classList.add('show'); limit(src ? 8000 : wait); start();
    // المشاهد كلها بالعرض: ع أندرويد (ملء الشاشة) منلفّ الشاشة لحالها، وغيره سطر صغير
    box.classList.toggle('wide', id !== 'intro');
    if (id !== 'intro' && tall() && document.fullscreenElement && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').then(() => { if (now === me) me.lock = true; else screen.orientation.unlock(); }).catch(() => {});
  });
}
