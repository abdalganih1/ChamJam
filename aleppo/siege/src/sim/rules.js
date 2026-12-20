// حصار العقول — القواعد والأرقام الثابتة التي يلتزم بها الطرفان (اللاعب وSystem Zero) بلا استثناء
export const W = 24, H = 15, TICK = 0.1;
export const PHASE_T = { build: 60, program: 45, siege: 120 };
export const BUILD_BUDGET = 100, ARMY_BUDGET = 100, ARMY_MAX = 8, HOLD_WIN = 5;
export const CMD_MAX = 10, CMD_REGEN = 10; // طاقة القيادة أثناء المعركة: نقطة كل 10 ثوانٍ

// نصف الخريطة الأيسر (الفريق 0)، والأيمن انعكاسه: x' = W-1-x
// # جدار ثابت  . أرض قابلة للبناء  C النواة  n ممر محايد  T نفق تحت الأرض (مخفي عن الأبراج)  o شجرة زيتون/عائق
const HALF = [
  '############',
  '#....o..nnnn',
  '#.......nnnn',
  '#.......n###',
  '#.......####',
  '#.......####',
  '#.......nnnn',
  '#.C.....nnnn',
  '#.......nnnn',
  '#.......####',
  '#.......####',
  '#.......n###',
  '#.......TTTT',
  '#..o....TTTT',
  '############'
];
export const MAP = HALF.map(r => r + [...r].reverse().join(''));
export const cellAt = (x, z) => (x < 0 || z < 0 || x >= W || z >= H) ? '#' : MAP[z][x];
export const idx = (x, z) => z * W + x, ix = i => i % W, iz = i => (i / W) | 0;
export const CORE = [{ x: 2, z: 7 }, { x: W - 3, z: 7 }];
export const LANES = { N: { z: 2, n: 'الشمالي' }, M: { z: 7, n: 'الأوسط' }, S: { z: 12, n: 'النفق' } };
export const LANE_KEYS = ['N', 'M', 'S'];
// نقطة منتصف كل ممر (نقطة التفتيش) — نفس النقطة للطرفين
export const laneMid = k => ({ x: 11.5, z: LANES[k].z });
export const teamOf = x => (x < W / 2 ? 0 : 1);
export const territory = x => (x <= 7 ? 0 : x >= W - 8 ? 1 : -1);
export const isTunnel = (x, z) => cellAt(x, z) === 'T';
export const buildable = (team, x, z) => cellAt(x, z) === '.' && territory(x) === team && !(x === CORE[team].x && z === CORE[team].z);

// المنشآت الدفاعية — نفس الكلفة والاستهلاك للطرفين
export const DEV = {
  electric: { n: 'برج كهربائي', cost: 20, pow: 3, block: true, hp: 160, rng: 2.7, cd: 10, dmg: 20, stun: 0.8 },
  magnet:   { n: 'برج مغناطيسي', cost: 25, pow: 3, block: true, hp: 160, rng: 2.4, pull: 0.9 },
  detect:   { n: 'برج كشف', cost: 15, pow: 1, block: true, hp: 120, rng: 3.6 },
  wall:     { n: 'جدار ميكانيكي', cost: 10, pow: 0, block: true, hp: 300 },
  trap:     { n: 'فخ ضغط', cost: 5, pow: 0, block: false, hp: 1, dmg: 45, stun: 2.2, rearm: 80 },
  gen:      { n: 'مولّد طاقة', cost: 30, pow: -6, block: true, hp: 220 },
  gate:     { n: 'بوابة آلية', cost: 15, pow: 1, block: false, hp: 260 },
  decoy:    { n: 'نواة خدّاعة', cost: 20, pow: 1, block: true, hp: 120 },
  cable:    { n: 'كابل', cost: 1, pow: 0, block: false, hp: 1 }
};
export const DEV_KEYS = ['wall', 'electric', 'magnet', 'detect', 'gate', 'gen', 'trap', 'decoy', 'cable'];
// النواة نفسها تحمي نفسها بقوس كهربائي (طاقة داخلية لا تحسب من الشبكة)
export const CORE_DEF = { rng: 2.4, cd: 6, dmg: 15, chain: 3 };
export const BASE_GEN = { x: 4, z: 4 }; // مولّد مجاني لكل طرف (ينعكس للطرف الآخر)

// الروبوتات — ميزانية جيش منفصلة
export const BOT = {
  shield:    { n: 'روبوت الدرع', cost: 25, hp: 260, spd: 0.85, dps: 16, aura: 0.45, auraR: 1.7, mag: 0.4 },
  speed:     { n: 'روبوت السرعة', cost: 10, hp: 70, spd: 2.3, dps: 11, mag: 1.4 },
  engineer:  { n: 'روبوت المهندس', cost: 15, hp: 110, spd: 1.2, dps: 7, rep: 18, repR: 1.6, mag: 1 },
  scout:     { n: 'روبوت الكشّاف', cost: 10, hp: 80, spd: 1.8, dps: 7, see: 2.6, mag: 1.2 },
  disruptor: { n: 'روبوت المعطّل', cost: 20, hp: 95, spd: 1.15, dps: 7, pulseR: 2.6, pulseCd: 90, off: 50, mag: 1 }
};
export const BOT_KEYS = ['shield', 'speed', 'engineer', 'scout', 'disruptor'];

// أدوات إدلب: يختار اللاعب اثنتين
export const TOOLS = {
  glove:    { n: 'قفاز الموجة', d: 'يفتح بوابات الخصم ويعطّل أبراجه حول نقطة تختارها', uses: 2 },
  swarm:    { n: 'سرب الزيتون النانوي', d: 'يصلح شبكتك ويكشف الفخاخ في ممر ضيق', uses: 2 },
  analyzer: { n: 'محلّل الإشارات', d: 'يقرأ إشارات النوى: الحقيقية والمزيّفة', uses: 1 }
};

// أفعال طاقة القيادة أثناء المعركة
export const ACTS = {
  redirect: { n: 'وجّه فرقة', cost: 2 },
  trap:     { n: 'فجّر فخاً', cost: 2 },
  gate:     { n: 'بوابة', cost: 1 },
  decoy:    { n: 'فعّل الخدعة', cost: 2 },
  repair:   { n: 'أصلح وصلة', cost: 3 },
  power:    { n: 'أعد توزيع الطاقة', cost: 1 },
  rule:     { n: 'عدّل قاعدة', cost: 2 },
  reinf:    { n: 'تعزيزات', cost: 3 }
};

// عشوائية بذرية (المحاكاة حتمية)
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const mirrorX = x => W - 1 - x;
