// حالة اللعبة: التقدم + حقيبة المكافآت (غير محدودة، أوصاف غامضة)
const KEY = 'chamjam.damascus.v3';

export const REWARDS = {
  noria:   { name: 'مخطط الناعورة', from: 'حماة', desc: 'يعرف كيف يصير الدوران السريع بطيئاً وقوياً.' },
  circkey: { name: 'مفتاح الدارة', from: 'حمص', desc: 'يكشف الطريق الذي يحمل أثقل حِمل.' },
  navchip: { name: 'شريحة الملاحة', from: 'إدلب', desc: 'من يحملها لا يضل في الأرض المفتوحة.' },
  olive:   { name: 'خلية الزيتون الشمسية', from: 'إدلب', desc: 'تختزن ما تعطيه الشمس لمن يحتاجه.' },
  whistle: { name: 'مفتاح التلغراف النحاسي', from: 'دمشق', desc: 'يتكلّم حين يصمت كل شيء.' },
  falcon:  { name: 'نجمة الفسيفساء الذهبية', from: 'دمشق', desc: 'تعرف متى يحين الوقت، ولا تضيّع الطريق.' },
  spool:   { name: 'بكرة الضوء', from: 'دمشق', desc: 'تعرف أن الباب الثاني أكرم من الأول.' },
  ring7:   { name: 'خاتم الأبواب السبعة', from: 'دمشق', desc: 'يجعل الواحد سبعة، إن عرف متى يمشي.' },
  core:    { name: 'قطعة من نواة زيرو', from: 'دمشق', desc: 'قلب الظلام بين يديك.' }
};

export const MISSIONS = [
  { id: 'train',   title: 'تلغراف الحجاز',   place: 'تلغراف الحجاز',   reward: 'whistle' },
  { id: 'umayyad', title: 'نجمة الفسيفساء الضوئية', place: 'نجمة الأموي', reward: 'falcon' },
  { id: 'tunnels', title: 'أنفاق قاسيون',         place: 'أنفاق قاسيون',  reward: 'spool' },
  { id: 'qasioun', title: 'قلب الظلام على قاسيون', place: 'قمة قاسيون',    reward: 'core' },
  { id: 'gates',   title: 'أبواب دمشق السبعة',     place: 'الأبواب السبعة', reward: 'ring7' }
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
export const isDone = id => state.done.includes(id);
export const FREE_ORDER = false; // تقرير التدقيق 2026-12-20: المهام بالترتيب
export function isOpen(id) { if (FREE_ORDER) return true; const i = MISSIONS.findIndex(m => m.id === id); return MISSIONS.slice(0, i).every(m => isDone(m.id)); }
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
