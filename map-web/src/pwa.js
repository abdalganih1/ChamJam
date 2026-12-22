// تثبيت كتطبيق: زر في المقدمة فقط (بلا نافذة تلقائية فوق بطاقة البداية)
const $ = (s) => document.querySelector(s);
const standalone = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone;
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let deferred = null;

// تحديث تلقائي: أي نسخة جديدة تنزل تُحمَّل لحالها، بس على الخريطة الهادية:
// مش جوّا لعبة/عالم، ولا فوق بطاقة اكتشاف أو مكافأة أو تحرير أو المقدمة أو الخاتمة (main.js بيعرّف __radaa.busy)
const busy = () => !!(document.querySelector('.overlay.show, #prologue.show') || document.body.classList.contains('in-prologue') || (window.__radaa && window.__radaa.busy && window.__radaa.busy()));
if ('serviceWorker' in navigator && (location.protocol === 'https:' || /[?&]sw\b/.test(location.search))) {
  const hadCtrl = !!navigator.serviceWorker.controller;
  let pending = false, idle = 0;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadCtrl) pending = true; });
  // لازم الخريطة تضل هادية ثانيتين متتاليتين (بين بطاقة وبطاقة في لحظات فاضية قصيرة)
  setInterval(() => { if (!pending) return; idle = busy() ? 0 : idle + 1; if (idle >= 2) location.reload(); }, 1000);
  // أول زيارة: بعد ما تنزل الخريطة. الزيارات يلي بعدها: فوراً، لأن المتصفح بيأجّل فحص التحديث إذا الرسم شاغل الجهاز
  const reg0 = () => navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
    const check = () => reg.update().catch(() => {});
    setInterval(check, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  }).catch(() => {});
  if (hadCtrl) reg0(); else addEventListener('load', reg0);
}

function openSheet() {
  const t = $('#install-text'), go = $('#install-go');
  if (deferred) {
    t.textContent = 'بتفتح من شاشتك على كامل الشاشة، وبتشتغل حتى بلا نت بعد أول مرة.';
    go.hidden = false;
  } else if (ios) {
    t.innerHTML = 'افتح الرابط في <b class="ios">Safari</b>، ثم اضغط زر المشاركة <b class="ios">⬆︎</b> أسفل الشاشة، واختر <b class="ios">إضافة إلى الشاشة الرئيسية ➕</b>.';
    go.hidden = true;
  } else {
    t.textContent = 'من قائمة المتصفح (⋮) اختر «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».';
    go.hidden = true;
  }
  $('#install').classList.add('show');
}

export function initPWA() {
  if (standalone) return;
  const btn = $('#install-btn'); btn.hidden = false; btn.onclick = openSheet;
  $('#install-go').onclick = async () => {
    if (!deferred) return;
    deferred.prompt(); await deferred.userChoice.catch(() => {}); deferred = null; $('#install').classList.remove('show'); btn.hidden = true;
  };
  // ما منفتح نافذة التثبيت لحالها (كانت تغطّي بطاقة البداية)؛ الزر «📲 ثبّت اللعبة كتطبيق» بيفتحها
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; });
  addEventListener('appinstalled', () => { btn.hidden = true; $('#install').classList.remove('show'); });
}

// ملء الشاشة تلقائي على أندرويد (المتصفح بيخبي شريط العنوان وشريط الأدوات):
// أول لمسة على الخريطة بتطلبه، وإذا طلع منه اللاعب منرجع نطلبه باللمسة الجاية. iOS ما فيه Fullscreen API للصفحات.
(function autoFullscreen() {
  const de = document.documentElement;
  if (standalone || ios || !de.requestFullscreen || !matchMedia('(pointer: coarse)').matches) return;
  const go = () => {
    if (document.fullscreenElement || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches) return;
    try { const p = de.requestFullscreen({ navigationUI: 'hide' }); if (p && p.catch) p.catch(() => {}); } catch (e) {}
  };
  addEventListener('click', go, true);
  addEventListener('touchend', go, { capture: true, passive: true });
})();
