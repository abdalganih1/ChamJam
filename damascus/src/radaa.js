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
export function has(id) {
  if (fake.includes(id)) return true;
  try { return !!(window.RADAA_TOOLS && window.RADAA_TOOLS.has(id)); } catch (e) { return false; }
}
export function toolsReady() {
  try { return (window.RADAA_TOOLS && window.RADAA_TOOLS.ready) || Promise.resolve([]); } catch (e) { return Promise.resolve([]); }
}

export const TOOL = {
  jacquard_card: { n: 'بطاقة الجاكار', i: '🎴' },
  logic_ctrl:    { n: 'المتحكّم المنطقي', i: '🤖' },
  fireflies:     { n: 'يراعات العاصي', i: '✨' },
  lie_detector:  { n: 'كاشف الكذب', i: '🔍' },
  citadel_stone: { n: 'حجر القلعة', i: '🪨' },
  silent_step:   { n: 'الخطوة الصامتة', i: '👣' },
  souk_algo:     { n: 'خوارزمية السوق', i: '🧭' }
};

// شريط أزرار القدرات: زر لكل أداة مختارة تنفع هنا (الأداة التي لا تنفع لا تظهر ولا تفعل شيئاً)
// spec = { id: { charges, use() → true إذا نجح الاستخدام, passive } }
export function abilityBar(parent, spec) {
  const bar = h('div', { class: 'ab-bar' });
  const btns = {};
  parent.append(bar);
  function build() {
    for (const id in spec) {
      if (!has(id) || btns[id]) continue;
      const s = spec[id], t = TOOL[id];
      s.left = s.charges ?? 1;
      const cnt = h('em', {}, '');
      const b = h('button', { class: 'ab' + (s.passive ? ' passive' : ''), title: t.n },
        h('i', {}, t.i), h('b', {}, t.n), cnt);
      b.onclick = () => {
        if (s.passive || s.left <= 0) return;
        if (s.use() !== false) { s.left--; b.classList.add('fire'); setTimeout(() => b.classList.remove('fire'), 500); refresh(); }
      };
      btns[id] = { b, cnt, s };
    }
    Object.values(btns).forEach(x => bar.append(x.b));
    refresh();
  }
  function refresh() {
    for (const id in btns) {
      const { b, cnt, s } = btns[id];
      cnt.textContent = s.passive ? (s.left > 0 ? '✓' : '') : '×' + s.left;
      b.classList.toggle('empty', s.left <= 0);
      b.classList.toggle('off', !!(s.ready && !s.ready()));
    }
  }
  toolsReady().then(build);
  if (fake.length) build();
  return {
    refresh,
    recharge(id, n) { if (btns[id]) { btns[id].s.left = n ?? (spec[id].charges ?? 1); refresh(); } else if (spec[id]) spec[id].left = n ?? (spec[id].charges ?? 1); },
    left: id => (btns[id] ? btns[id].s.left : 0),
    flash(id) { if (btns[id]) { btns[id].b.classList.add('fire'); setTimeout(() => btns[id].b.classList.remove('fire'), 600); } },
    remove() { bar.remove(); }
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
