// قواعد سهولة الاستخدام المشتركة لألعاب حلب:
// 1) fitCard: أي بطاقة (نتيجة/مقدمة) تنصغّر وتتوسّط لتنعرض كاملة بلا انزلاق وبلا زر مخفي، بأي شاشة،
//    وتبتعد عن طرف الشاشة حيث زر الخريطة ✕.
// 2) idleHint: إذا وقف اللاعب ٥ ثواني بلا لمس، ضو بينبض على العنصر أو الكبسة الجاية.
// 3) زر «التالي/الخريطة» دائماً أخضر كبير (class next).

const css = document.createElement('style');
css.textContent = `
.rhint{animation:rhint 1s ease-in-out infinite!important}
@keyframes rhint{0%,100%{box-shadow:0 0 0 0 rgba(255,215,106,.7);filter:brightness(1)}50%{box-shadow:0 0 0 8px rgba(255,215,106,0),0 0 26px 8px rgba(255,215,106,.9);filter:brightness(1.35)}}
.cta.next,button.next{background:linear-gradient(#5be08a,#23a352)!important;color:#04210f!important;box-shadow:0 4px 0 #136b33,0 0 18px rgba(91,224,138,.45)!important;font-size:22px!important;padding:12px 34px!important;min-height:52px;border:0!important;border-radius:16px!important;font-weight:900}
.ux-fit{position:fixed!important;left:50%!important;top:50%!important;margin:0!important;max-height:none!important;overflow:visible!important;animation:none!important}
.story{font-size:14px;line-height:1.5;color:#ffd9a0;margin:2px 0 6px;opacity:.95}`;
document.head.appendChild(css);

const fitted = new Set();
export function fitCard(card) {
  if (!card) return;
  const fit = () => {
    if (!card.isConnected || !card.getClientRects().length) return;
    card.classList.add('ux-fit'); card.style.transform = 'translate(-50%,-50%)';
    const portrait = innerHeight > innerWidth, side = portrait ? 52 : 12;
    const h = card.offsetHeight, w = card.offsetWidth, s = Math.min(1, (innerHeight - 16) / h, (innerWidth - 2 * side) / w);
    card.style.transform = `translate(-50%,-50%) scale(${s.toFixed(3)})`;
  };
  fit(); requestAnimationFrame(fit); setTimeout(fit, 150); setTimeout(fit, 600);
  if (!fitted.has(card)) {
    fitted.add(card);
    addEventListener('resize', () => setTimeout(fit, 60));
    if (window.ResizeObserver) new ResizeObserver(() => fit()).observe(card);
    let p = card.parentElement; while (p && p !== document.body) { new MutationObserver(() => setTimeout(fit, 30)).observe(p, { attributes: true, attributeFilter: ['hidden', 'class'] }); p = p.parentElement; }
  }
}

// pick(): يرجّع عنصر HTML لينبض، أو دالة تشغّل نبضة داخل المشهد ثلاثي الأبعاد، أو null
export function idleHint(pick, ms = 5000) {
  let last = performance.now(), el = null;
  const reset = () => { last = performance.now(); if (el) { el.classList.remove('rhint'); el = null; } };
  ['pointerdown', 'keydown', 'wheel'].forEach(e => addEventListener(e, reset, true));
  setInterval(() => {
    if (document.hidden || performance.now() - last < ms) return;
    if (el && el.isConnected && visible(el)) return;
    if (el) { el.classList.remove('rhint'); el = null; }
    const t = pick(); if (!t) return;
    if (typeof t === 'function') { t(); last = performance.now() - ms + 1400; }
    else { el = t; el.classList.add('rhint'); }
  }, 400);
  return reset;
}

export const visible = el => { if (!el || el.hidden || el.disabled || !el.getClientRects().length) return false; const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none'; };
export function firstVisible(sel, root = document) { for (const e of root.querySelectorAll(sel)) if (visible(e)) return e; return null; }
