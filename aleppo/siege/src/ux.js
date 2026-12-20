// قواعد سهولة الاستخدام المشتركة لألعاب حلب:
// 1) fitCard: أي بطاقة (نتيجة/مقدمة) تنصغّر لتنعرض كاملة بلا انزلاق وبلا زر مخفي، بأي شاشة.
// 2) idleHint: إذا وقف اللاعب ٥ ثواني بلا لمس، ضو بينبض على العنصر أو الكبسة الجاية.

const css = document.createElement('style');
css.textContent = `
.rhint{animation:rhint 1s ease-in-out infinite!important}
@keyframes rhint{0%,100%{box-shadow:0 0 0 0 rgba(255,215,106,.7);filter:brightness(1)}50%{box-shadow:0 0 0 8px rgba(255,215,106,0),0 0 26px 8px rgba(255,215,106,.9);filter:brightness(1.35)}}`;
document.head.appendChild(css);

const fitted = new Set();
export function fitCard(card) {
  if (!card) return;
  const fit = () => {
    if (!card.isConnected || card.offsetParent === null) return;
    card.style.maxHeight = 'none'; card.style.overflow = 'visible'; card.style.transform = '';
    const h = card.offsetHeight, w = card.offsetWidth, s = Math.min(1, (innerHeight - 16) / h, (innerWidth - 16) / w);
    card.style.transformOrigin = 'center center'; card.style.transform = s < 1 ? `scale(${s.toFixed(3)})` : '';
  };
  fit(); requestAnimationFrame(fit); setTimeout(fit, 150); setTimeout(fit, 600);
  if (!fitted.has(card)) {
    fitted.add(card);
    addEventListener('resize', () => setTimeout(fit, 60));
    if (window.ResizeObserver) new ResizeObserver(() => fit()).observe(card);
  }
}

// pick(): يرجّع عنصر HTML لينبض، أو دالة تشغّل نبضة داخل المشهد ثلاثي الأبعاد، أو null
export function idleHint(pick, ms = 5000) {
  let last = performance.now(), el = null;
  const reset = () => { last = performance.now(); if (el) { el.classList.remove('rhint'); el = null; } };
  ['pointerdown', 'keydown', 'wheel'].forEach(e => addEventListener(e, reset, true));
  setInterval(() => {
    if (document.hidden || performance.now() - last < ms) return;
    if (el && el.isConnected && el.offsetParent !== null) return;
    if (el) { el.classList.remove('rhint'); el = null; }
    const t = pick(); if (!t) return;
    if (typeof t === 'function') { t(); last = performance.now() - ms + 1400; }
    else { el = t; el.classList.add('rhint'); }
  }, 400);
  return reset;
}

export const visible = el => !!el && el.offsetParent !== null && !el.hidden && !el.disabled;
export function firstVisible(sel, root = document) { for (const e of root.querySelectorAll(sel)) if (visible(e)) return e; return null; }
