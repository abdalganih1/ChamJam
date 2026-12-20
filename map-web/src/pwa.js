// تثبيت كتطبيق: زر في المقدمة + نافذة تلقائية مرة واحدة
const $ = (s) => document.querySelector(s);
const standalone = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone;
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let deferred = null;

// تحديث تلقائي: أي نسخة جديدة تنزل تُحمَّل لحالها (وننتظر إذا اللاعب جوّا لعبة)
if ('serviceWorker' in navigator && location.protocol === 'https:') {
  const hadCtrl = !!navigator.serviceWorker.controller;
  let pending = false;
  const doReload = () => { if (document.querySelector('#game.show')) { pending = true; return; } location.reload(); };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadCtrl) doReload(); });
  setInterval(() => { if (pending && !document.querySelector('#game.show')) location.reload(); }, 1000);
  addEventListener('load', () => navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then((reg) => {
    const check = () => reg.update().catch(() => {});
    setInterval(check, 60000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
  }).catch(() => {}));
}

function openSheet() {
  const t = $('#install-text'), go = $('#install-go');
  if (deferred) {
    t.textContent = 'العبها من شاشتك الرئيسية بملء الشاشة، وتشتغل حتى بدون إنترنت بعد أول تحميل.';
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
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; maybeAuto(); });
  addEventListener('appinstalled', () => { btn.hidden = true; $('#install').classList.remove('show'); });
  if (ios) maybeAuto();
}
function maybeAuto() {
  try { if (localStorage.getItem('radaa.installAsked')) return; localStorage.setItem('radaa.installAsked', '1'); } catch (e) {}
  setTimeout(openSheet, 1500);
}
