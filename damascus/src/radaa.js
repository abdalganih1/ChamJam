// جسر مع ملفات الخريطة المشتركة (تحقنها خريطة سوريا في الصفحة):
//   radaa-zero.js  → RADAA_ZERO.say(نص) و RADAA_ZERO.glitch()   (عين زيرو ولحظات التخريب)
//   radaa-tools.js → RADAA_TOOLS.ready و RADAA_TOOLS.has(id)       (أدوات اختارها اللاعب من حقيبته)
// خارج الخريطة لا شيء من هذا موجود، فكل شيء هنا صامت وآمن.
// للتجربة فقط: ?tools=logic_ctrl,fireflies تتصرّف كأن اللاعب اختار هذه الأدوات.
import { h } from './ui.js';

const Z = () => window.RADAA_ZERO;
export const zero = {
  say(t) { try { Z() && Z().say(t); } catch (e) {} },
  glitch() { try { Z() && Z().glitch(); } catch (e) {} },
  // لحظة تخريب: ومضة + جملة
  hit(t) { this.glitch(); if (t) this.say(t); }
};

const fake = (new URLSearchParams(location.search).get('tools') || '').split(',').filter(Boolean);
export const TOOL = {
  fireflies:     { n: 'يراعات العاصي', i: '✨', full: 'يراعات العاصي' },
  lie_detector:  { n: 'كاشف الكذب', i: '🔍', full: 'كاشف الكذب' },
  citadel_stone: { n: 'حجر القلعة', i: '🪨', full: 'حجر القلعة' },
  silent_step:   { n: 'الخطوة الصامتة', i: '👣', full: 'خطوة السلورة الصامتة' },
  logic_ctrl:    { n: 'المتحكّم المنطقي', i: '🤖', full: 'المتحكّم المنطقي' },
  souk_algo:     { n: 'خوارزمية السوق', i: '🧭', full: 'خوارزمية السوق' },
  jacquard_card: { n: 'بطاقة الجاكار', i: '🎴', full: 'بطاقة الجاكار المثقّبة' }
};
// المستخدم (2026-12-20): لا شاشة اختيار أدوات. كل أداة يملكها اللاعب (من حفظ الخريطة) تعمل وحدها.
function owned(id) {
  try {
    const S = JSON.parse(localStorage.getItem('radaa.map.v1')) || {};
    const names = (S.tools || []).map(t => t.n);
    return !!(TOOL[id] && names.includes(TOOL[id].full));
  } catch (e) { return false; }
}
export function has(id) {
  if (fake.includes(id) || owned(id)) return true;
  try { return !!(window.RADAA_TOOLS && window.RADAA_TOOLS.has(id)); } catch (e) { return false; }
}
export function toolsReady() {
  try { return (window.RADAA_TOOLS && window.RADAA_TOOLS.ready) || Promise.resolve([]); } catch (e) { return Promise.resolve([]); }
}

// شارات الأدوات: صغيرة وغير قابلة للضغط، والأداة تُستخدم تلقائياً لحظة تصير مفيدة
// spec = { id: { charges, ready() → هل اللحظة مناسبة, use() → false إذا لم تنجح, passive } }
export function abilityBar(parent, spec) {
  const bar = h('div', { class: 'ab-bar' });
  const btns = {};
  parent.append(bar);
  for (const id in spec) {
    if (!has(id)) continue;
    const s = spec[id], t = TOOL[id];
    s.left = s.charges ?? 1;
    const b = h('div', { class: 'ab', title: t.n }, h('i', {}, t.i));
    bar.append(b); btns[id] = { b, s };
  }
  let busy = false;
  function refresh() {
    if (busy) return; busy = true;
    for (const id in btns) {
      const { b, s } = btns[id];
      if (!s.passive && s.left > 0 && (!s.ready || s.ready())) {
        let ok = false; try { ok = s.use() !== false; } catch (e) {}
        if (ok) { s.left--; b.classList.add('fire'); setTimeout(() => b.classList.remove('fire'), 700); }
      }
      b.classList.toggle('empty', s.left <= 0);
    }
    busy = false;
  }
  const iv = setInterval(refresh, 300);
  return {
    refresh,
    recharge(id, n) { if (btns[id]) { btns[id].s.left = n ?? (spec[id].charges ?? 1); btns[id].b.classList.toggle('empty', btns[id].s.left <= 0); } },
    left: id => (btns[id] ? btns[id].s.left : 0),
    flash(id) { if (btns[id]) { btns[id].b.classList.add('fire'); setTimeout(() => btns[id].b.classList.remove('fire'), 700); } },
    remove() { clearInterval(iv); bar.remove(); }
  };
}

// ضو نابض على الخطوة الجاية إذا جمد اللاعب 5 ثوانٍ (قاعدة كل الألعاب)
// fn() ترجع عنصر DOM (يأخذ صنف nudge) أو { off() } لتلميح ثلاثي الأبعاد، أو null إذا لا شيء الآن
export function idleHint(fn, ms = 5000) {
  let last = performance.now(), shownAt = 0, cur = null;
  const clear = () => { document.querySelectorAll('.nudge').forEach(e => e.classList.remove('nudge')); if (cur && cur.off) cur.off(); cur = null; shownAt = 0; };
  const reset = () => { last = performance.now(); clear(); };
  window.addEventListener('pointerdown', reset, true); window.addEventListener('keydown', reset, true);
  const iv = setInterval(() => {
    const now = performance.now();
    if (shownAt && now - shownAt > 6000) { clear(); last = now - ms + 300; } // نعيد اختيار الهدف كل فترة
    if (shownAt || now - last < ms) return;
    let r = null; try { r = fn(); } catch (e) {}
    if (!r) return;
    shownAt = now;
    if (r.nodeType) r.classList.add('nudge'); else cur = r;
  }, 400);
  return { reset, stop() { clearInterval(iv); window.removeEventListener('pointerdown', reset, true); window.removeEventListener('keydown', reset, true); clear(); } };
}

// تصغير البطاقات حتى تتسع للشاشة بلا انزلاق (زر «التالي» دائماً ظاهر)
export function fitCards(root) {
  const fit = () => root.querySelectorAll('.brief, .win-card').forEach(el => {
    el.style.transform = ''; el.style.maxHeight = 'none';
    const r = el.getBoundingClientRect(); if (!r.height) return;
    const s = Math.min(1, (innerHeight - 16) / r.height, (innerWidth - 16) / r.width);
    el.style.transform = s < 1 ? `scale(${s.toFixed(3)})` : '';
  });
  new MutationObserver(() => requestAnimationFrame(fit)).observe(root, { childList: true, subtree: true });
  addEventListener('resize', () => requestAnimationFrame(fit));
  fit();
}
