// حالة اللعبة: التقدم + حقيبة المكافآت (غير محدودة، أوصاف غامضة)
const KEY = 'chamjam.damascus.v3';

export const REWARDS = {
  noria:   { name: 'مخطط الناعورة', from: 'حماة', desc: 'يعرف كيف يصير الدوران السريع بطيئاً وقوياً.' },
  circkey: { name: 'مفتاح الدارة', from: 'حمص', desc: 'يكشف الطريق الذي يحمل أثقل حِمل.' },
  navchip: { name: 'شريحة الملاحة', from: 'إدلب', desc: 'من يحملها لا يضل في الأرض المفتوحة.' },
  olive:   { name: 'خلية الزيتون الشمسية', from: 'إدلب', desc: 'تختزن ما تعطيه الشمس لمن يحتاجه.' },
  whistle: { name: 'مفتاح التلغراف', from: 'دمشق', desc: 'نقطة وشرطة… تكفيان لقول كل شيء.' },
  falcon:  { name: 'قطعة بردى الذهبية', from: 'دمشق', desc: 'تعرف مكان كل شيء… حتى لو تخربط.' },
  spool:   { name: 'بكرة الضوء', from: 'دمشق', desc: 'خيط من زجاج لا يقطعه زيرو.' },
  ring7:   { name: 'خاتم الأبواب السبعة', from: 'دمشق', desc: 'سبعة أبواب… ومفتاح واحد.' },
  core:    { name: 'نواة زيرو المطفأة', from: 'دمشق', desc: 'باردة. ساكنة. انتهى كل شيء… أو بدأ.' }
};

// خطة المسابقة (موافقة المستخدم 2026-12-20): حُذفت مهمة الأموي من العالم (الملف باقٍ)، وقمة قاسيون صارت المواجهة الأخيرة
export const MISSIONS = [
  // تلغراف الحجاز أُلغي (طلب المستخدم 2026-12-20 23:50)، الملف src/telegraph.js باقٍ وغير مربوط
  // ترتيب المستخدم 2026-12-21 10:48: لوحة بردى، الأبواب، الأنفاق
  { id: 'umayyad', title: 'لوحة بردى',        place: 'الجامع الأموي',   reward: 'falcon' },
  { id: 'gates',   title: 'الأبواب السبعة',   place: 'الأبواب السبعة',  reward: 'ring7' },
  { id: 'tunnels', title: 'أنفاق قاسيون',     place: 'أنفاق قاسيون',    reward: 'spool' }
  // قمة قاسيون أُلغيت (المستخدم 2026-12-21 10:46 «بدي نستغني عن قمة قاسيون»)، src/qasioun.js باقٍ وغير مربوط
];

const fresh = () => ({ done: [], inventory: ['noria', 'circkey', 'navchip', 'olive'], stars: {}, seenStory: false });
function load() { try { return Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { return fresh(); } }
export const state = load();
// التقدّم المسجّل في خريطة سوريا (نفس الأصل): radaa.map.v1 → prov['SYR-DI'].m = نجوم المهام المنجزة بالترتيب
export function syncFromMap() {
  try {
    const M = JSON.parse(localStorage.getItem('radaa.map.v1'));
    const m = M && M.prov && M.prov['SYR-DI'] && M.prov['SYR-DI'].m;
    if (!Array.isArray(m)) return false;
    m.forEach((st, i) => { const ms = MISSIONS[i]; if (!ms) return; if (!state.done.includes(ms.id)) state.done.push(ms.id); if (!state.inventory.includes(ms.reward)) state.inventory.push(ms.reward); state.stars[ms.id] = Math.max(state.stars[ms.id] || 0, +st || 1); });
    save(); return true;
  } catch (e) { return false; }
}
syncFromMap();
export function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
export function reset() { Object.assign(state, fresh()); save(); }
// وضع الفريق (عقد خيط الفريق 2026-12-21): radaa.map.v1 prov['SYR-DI'].team = { done: { "<رقم المهمة>": نجوم } }.
// إذا موجود: المهام المنجزة بالفريق تنعرض منجزة (وبتنعاد)، وكل المهام مفتوحة. ما منكتبها بحفظنا حتى ما تختلط باللعب الفردي.
export function team() {
  try { const M = JSON.parse(localStorage.getItem('radaa.map.v1')); const t = M && M.prov && M.prov['SYR-DI'] && M.prov['SYR-DI'].team; return t && typeof t === 'object' ? t : null; } catch (e) { return null; }
}
const teamStars = id => { const t = team(); if (!t || !t.done) return 0; const i = MISSIONS.findIndex(m => m.id === id); return +t.done[i] || +t.done[String(i)] || 0; };
export const isDone = id => state.done.includes(id) || teamStars(id) > 0;
export const starsOf = id => Math.max(state.stars[id] || 0, teamStars(id));
export const FREE_ORDER = true; // المستخدم 2026-12-21 05:51: «افتحلي اياها لالعابها» (ارجعها false لترتيب التسليم)
export function isOpen(id) { if (FREE_ORDER || team()) return true; const i = MISSIONS.findIndex(m => m.id === id); return MISSIONS.slice(0, i).every(m => isDone(m.id)); }
export const allDone = () => MISSIONS.every(m => isDone(m.id));
export function complete(id, stars) {
  const first = !isDone(id);
  if (first) state.done.push(id);
  const m = MISSIONS.find(x => x.id === id);
  if (m && !state.inventory.includes(m.reward)) state.inventory.push(m.reward);
  state.stars[id] = Math.max(state.stars[id] || 0, stars || 1);
  save();
  return first;
}
