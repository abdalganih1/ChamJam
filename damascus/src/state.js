// حالة اللعبة: التقدم + حقيبة المكافآت (غير محدودة، أوصاف غامضة)
const KEY = 'chamjam.damascus.v3';

export const REWARDS = {
  noria:   { name: 'مخطط الناعورة', from: 'حماة', desc: 'يعرف كيف يصير الدوران السريع بطيئاً وقوياً.' },
  circkey: { name: 'مفتاح الدارة', from: 'حمص', desc: 'يكشف الطريق الذي يحمل أثقل حِمل.' },
  navchip: { name: 'شريحة الملاحة', from: 'إدلب', desc: 'من يحملها لا يضل في الأرض المفتوحة.' },
  olive:   { name: 'خلية الزيتون الشمسية', from: 'إدلب', desc: 'تختزن ما تعطيه الشمس لمن يحتاجه.' },
  whistle: { name: 'مفتاح التلغراف النحاسي', from: 'دمشق', desc: 'يتكلّم حين يصمت كل شيء.' },
  falcon:  { name: 'صقر الساعة النحاسي', from: 'دمشق', desc: 'يعرف متى يحين الوقت، ولا يخطئ الكأس.' },
  spool:   { name: 'بكرة الضوء', from: 'دمشق', desc: 'تعرف أن الباب الثاني أكرم من الأول.' },
  core:    { name: 'قطعة من نواة System Zero', from: 'دمشق', desc: 'قلب الظلام بين يديك.' }
};

export const MISSIONS = [
  { id: 'train',   title: 'تلغراف الحجاز',   place: 'محطة الحجاز',   reward: 'whistle' },
  { id: 'umayyad', title: 'سر ساعة الجامع الأموي', place: 'الجامع الأموي', reward: 'falcon' },
  { id: 'tunnels', title: 'أنفاق قاسيون',         place: 'أنفاق قاسيون',  reward: 'spool' },
  { id: 'qasioun', title: 'قلب الظلام على قاسيون', place: 'جبل قاسيون',    reward: 'core' }
];

const fresh = () => ({ done: [], inventory: ['noria', 'circkey', 'navchip', 'olive'], stars: {}, seenStory: false });
function load() { try { return Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { return fresh(); } }
export const state = load();
export function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} }
export function reset() { Object.assign(state, fresh()); save(); }
export const isDone = id => state.done.includes(id);
// حالياً كل المراحل مفتوحة ويختار اللاعب الترتيب (قرار صاحب المشروع 2026-12-20)
export const FREE_ORDER = true;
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
