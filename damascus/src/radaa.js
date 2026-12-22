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
  olive_gear:    { n: 'ترس الزيتون', i: '⚙️', full: 'ترس الزيتون' },
  ebla_tablet:   { n: 'لوح إيبلا', i: '📜', full: 'لوح إيبلا المنطقي' },
  jacquard_card: { n: 'بطاقة الجاكار', i: '🎴', full: 'بطاقة الجاكار المثقّبة' }
};
// المستخدم (2026-12-20): لا شاشة اختيار أدوات. (2026-12-21): كل أداة يملكها اللاعب لها زر، وما بتشتغل إلا بالنقر.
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

// أزرار الأدوات (طلب المستخدم 2026-12-21 07:53): الأداة ما بتشتغل لحالها أبداً، اللاعب بينقر على زرها.
// يظهر زر صغير فقط للأدوات اللي مع اللاعب وبتنفع بهاللعبة.
// spec = { id: { charges, ready() → هل اللحظة مناسبة (الزر يخفت إذا لا), use() → false إذا لم تنجح, passive } }
// passive = أداة «تُجهَّز» بالنقر (مثل حجر القلعة): النقرة بتسلّحها، واللعبة بتسأل AB.armed(id) لحظة الحاجة.
export function abilityBar(parent, spec, pos) {
  const bar = h('div', { class: 'ab-bar' });
  if (pos) { for (const k in pos) bar.style.setProperty(k, pos[k]); }
  const btns = {};
  parent.append(bar);
  const shake = b => { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); };
  const fire = b => { b.classList.remove('fire'); void b.offsetWidth; b.classList.add('fire'); };
  for (const id in spec) {
    if (!has(id)) continue;
    const s = spec[id], t = TOOL[id];
    s.left = s.charges ?? 1; s.armed = false;
    const b = h('button', { class: 'ab', type: 'button', title: t.full, 'aria-label': t.full }, h('i', {}, t.i), h('span', { class: 'ab-n' }, t.n));
    b.addEventListener('pointerdown', e => e.stopPropagation());
    b.addEventListener('click', e => {
      e.stopPropagation();
      if (s.left <= 0 || s.armed) return shake(b);
      let ready = true; try { ready = !s.ready || s.ready(); } catch (er) { ready = false; }
      if (!ready) return shake(b);
      if (s.passive) { s.armed = true; fire(b); try { s.use && s.use(); } catch (er) {} refresh(); return; }
      let ok = false; try { ok = s.use() !== false; } catch (er) {}
      if (ok) { s.left--; fire(b); } else shake(b);
      refresh();
    });
    bar.append(b); btns[id] = { b, s };
  }
  function refresh() {
    for (const id in btns) {
      const { b, s } = btns[id];
      let ready = true; try { ready = !s.ready || s.ready(); } catch (e) { ready = false; }
      b.classList.toggle('empty', s.left <= 0);
      b.classList.toggle('armed', !!s.armed);
      b.classList.toggle('dim', s.left > 0 && !s.armed && !ready);
    }
  }
  const iv = setInterval(refresh, 300);
  return {
    refresh,
    recharge(id, n) { if (btns[id]) { const s = btns[id].s; s.left = n ?? (spec[id].charges ?? 1); s.armed = false; refresh(); } },
    left: id => (btns[id] ? btns[id].s.left : 0),
    // أداة مجهّزة بالنقر: true مرة وحدة، وبتنصرف الشحنة
    armed(id) { const x = btns[id]; if (!x || !x.s.armed) return false; x.s.armed = false; x.s.left = Math.max(0, x.s.left - 1); fire(x.b); refresh(); return true; },
    flash(id) { if (btns[id]) fire(btns[id].b); },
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
