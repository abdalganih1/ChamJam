// بيانات الخريطة الحيّة: المحافظات، الخامات، الخطوط، المهام، المكافآت
// ترتيب الحملة الإلزامي: إدلب ← حلب ← حماة ← حمص ← دمشق، والباقي فروع اختيارية.

export const RES = {
  olive: { name: 'زيت الزيتون', color: '#e2c044', glyph: 'drop' },
  copper: { name: 'نحاس حلبي', color: '#ff8a4c', glyph: 'coil' },
  water: { name: 'ماء العاصي', color: '#45c4ff', glyph: 'wave' },
  fuel: { name: 'وقود حمص', color: '#ff4f6d', glyph: 'flame' },
  silk: { name: 'حرير دمشقي', color: '#c58cff', glyph: 'spool' },
  wood: { name: 'خشب الساحل', color: '#c8935a', glyph: 'plank' },
  wheat: { name: 'قمح الجزيرة', color: '#f5d77a', glyph: 'wheat' },
  rose: { name: 'ورد شامي', color: '#ff6fae', glyph: 'rose' },
  basalt: { name: 'حجر البازلت', color: '#9aa6b8', glyph: 'hex' },
};

export const SKILL = {
  gears: 'تروس',
  circuit: 'دارات',
  code: 'برمجة',
  balance: 'موازنة',
  ratio: 'نِسَب',
  logic: 'منطق',
  all: 'كل المهارات',
  physics: 'فيزياء',
  math: 'رياضيات',
};

// city: [lon, lat]  landmark: قائمة مجسمات حول المدينة
export const GOV = {
  'SYR-ID': {
    name: 'إدلب', city: [36.63, 35.93], res: 'olive', main: 1,
    tagline: 'مدن ميتة ومعاصر صامتة… والزيت هو أول نور.',
    landmark: [
      { f: 'tree_fat.glb', h: 0.55, dx: 0, dz: 0 },
      { f: 'tree_fat.glb', h: 0.42, dx: 0.35, dz: 0.2, ry: 1 },
      { f: 'tree_fat.glb', h: 0.38, dx: -0.3, dz: 0.25, ry: 2 },
      { f: 'ancient_column.glb', h: 0.5, dx: 0.15, dz: -0.35 },
    ],
    missions: [
      { t: 'معصرة الزيتون', s: 'gears' },
      { t: 'مضخّات الشمس', s: 'circuit' },
      { t: 'روبوت البارة', s: 'code' },
      { t: 'بوابة إيبلا', s: 'balance' },
    ],
    rewards: [
      { n: 'ترس إيبلا النحاسي', d: 'قديم جداً… لكنه يعرف كيف يعيد الوقت إلى مكانه.' },
      { n: 'خلية الزيتون الشمسية', d: 'تشرب الضوء نهاراً، وتنتظر قلباً يحتاجها.' },
      { n: 'شريحة الملاحة', d: 'تحفظ طريقاً ما. لا أحد يذكر إلى أين.' },
    ],
  },
  'SYR-HL': {
    name: 'حلب', city: [37.16, 36.2], res: 'copper', main: 2,
    tagline: 'مدينة الصناعة توقفت دقّة دقّة… ابدأ من الساعة.',
    landmark: [{ kind: 'citadel' }],
    missions: [
      { t: 'ساعة باب الفرج', s: 'gears' },
      { t: 'ليلة البيمارستان', s: 'circuit' },
      { t: 'مأدبة حلب الكبرى', s: 'ratio' },
      { t: 'روبوت القلعة', s: 'code' },
      { t: 'حصار العقول', s: 'logic' },
    ],
    rewards: [
      { n: 'الترس الذهبي', d: 'أسنانه تتغيّر إذا نظرتَ إليه طويلاً.' },
      { n: 'ملفّ النحاس الحلبي', d: 'يحبّ التيار أكثر مما يحبّ الحرارة.' },
      { n: 'شريحة الأزقّة', d: 'كل زقاق فيها يؤدي إلى باب.' },
    ],
  },
  'SYR-HM': {
    name: 'حماة', city: [36.75, 35.13], res: 'water', main: 3,
    tagline: 'النواعير ما زالت تئنّ… فقط تحتاج من يُصغي.',
    landmark: [{ f: 'wooden_wheel_noria.glb', h: 0.8, dx: 0, dz: 0, spin: true, ry: 1.57 },
      { f: 'wooden_wheel_noria.glb', h: 0.55, dx: 0.45, dz: 0.15, spin: true, ry: 1.57 }],
    missions: [
      { t: 'الناعورة', s: 'gears' },
      { t: 'سباق الماء', s: 'ratio' },
      { t: 'ليلة محردة', s: 'circuit' },
      { t: 'هروب أفاميا', s: 'code' },
      { t: 'مطبخ حلاوة الجبن', s: 'ratio' },
    ],
    rewards: [
      { n: 'ناظم سرعة الناعورة', d: 'يهدّئ ما يدور بسرعة… أو يوقظ ما نام.' },
      { n: 'مفتاح التوزيع المائي', d: 'سبعة أسنان لسبعة أبواب.' },
      { n: 'ذاكرة روبوت أفاميا', d: 'فيها خطوات لم تُمشَ بعد.' },
    ],
  },
  'SYR-HI': {
    name: 'حمص', city: [36.72, 34.73], res: 'fuel', main: 4,
    tagline: 'قلب الشبكة: كل القطارات والطاقة تمرّ من هنا.',
    landmark: [{ f: 'stone_tower_homs.glb', h: 0.85, dx: 0, dz: 0 },
      { f: 'tree_palm.glb', h: 0.6, dx: 1.6, dz: 0.4, at: [38.27, 34.55] },
      { f: 'roman_arch.glb', h: 0.45, dx: 0, dz: 0, at: [38.27, 34.56], ry: 0.4 }],
    missions: [
      { t: 'حصار قلعة الحصن', s: 'gears' },
      { t: 'المعمل المجنون — حسياء', s: 'ratio' },
      { t: 'محطة حمص: قطارات بلا سائق', s: 'logic' },
      { t: 'سرقة الزمن — ساعة حمص', s: 'gears' },
    ],
    rewards: [
      { n: 'المتحكّم المنطقي', d: 'يقرّر بدلاً عنك… إذا علّمتَه كيف.' },
      { n: 'مفتاح الدارة', d: 'يفتح شيئاً لا يُرى بالعين.' },
      { n: 'بوصلة القوافل', d: 'تشير دائماً إلى الطريق الأخفّ.' },
    ],
  },
  'SYR-DI': {
    name: 'دمشق', city: [36.29, 33.51], res: 'silk', main: 5,
    tagline: 'هنا قلب النظام صفر… آخر وأصعب تحدّيات الآلة.',
    landmark: [{ f: 'damascus_scimitar.glb', h: 0.9, dx: 0, dz: 0, sword: true }],
    missions: [
      { t: 'قطار الحجاز', s: 'gears' },
      { t: 'ساعة الأموي', s: 'circuit' },
      { t: 'قاسيون', s: 'all' },
    ],
    rewards: [
      { n: 'فانوس الحميدية', d: 'يضيء ما تخفيه العتمة… لا ما تخفيه الجدران.' },
      { n: 'خريطة الأبواب السبعة', d: 'باب واحد منها لا يُفتح من الخارج.' },
      { n: 'شظية نواة الصفر', d: 'باردة. ساكنة. تنتظر شيئاً.' },
    ],
  },
  // ——— الفروع الاختيارية ———
  'SYR-LA': {
    name: 'اللاذقية', city: [35.78, 35.52], res: 'wood',
    tagline: 'قلعة صلاح الدين تحرس الساحل في الظلام.',
    landmark: [{ kind: 'hexcastle' }, { f: 'tree_cone.glb', h: 0.4, dx: 0.35, dz: 0.2 }],
    missions: [{ t: 'قِسْ ما لا تطؤه', s: 'math' }, { t: 'سلّة تأكل الحبل', s: 'physics' }],
    rewards: [{ n: 'بكرة الخندق', d: 'تجعل الثقيل خفيفاً… بثمن.' }],
  },
  'SYR-TA': {
    name: 'طرطوس', city: [35.89, 34.89], res: 'wood',
    tagline: 'مراكب أرواد تنتظر ريحاً لا تأتي.',
    landmark: [{ f: 'tree_palm.glb', h: 0.55, dx: 0, dz: 0 }, { f: 'tree_palm.glb', h: 0.45, dx: -0.3, dz: 0.2, ry: 2 }],
    missions: [{ t: 'قارب من فراغ', s: 'physics' }, { t: 'رسالة بمجدافين', s: 'math' }],
    rewards: [{ n: 'مجداف أرواد', d: 'يعرف اتجاهين في آن واحد.' }],
  },
  'SYR-RA': {
    name: 'الرقة', city: [39.01, 35.95], res: 'wheat',
    tagline: 'أسوار الرافقة على شكل حدوة… تحرس القمح.',
    landmark: [{ f: 'ancient_stone_arch.glb', h: 0.55, dx: 0, dz: 0 }],
    missions: [{ t: 'حدوة تسع مدينة', s: 'math' }, { t: 'منعطف الشَّقّ', s: 'physics' }],
    rewards: [{ n: 'آجرّة الرافقة', d: 'تمسك بجيرانها حتى لا يسقط أحد.' }],
  },
  'SYR-DY': {
    name: 'دير الزور', city: [40.14, 35.33], res: 'water',
    tagline: 'جسر معلّق فوق الفرات… يتذكّر الصيف.',
    landmark: [{ kind: 'bridge' }],
    missions: [{ t: 'قوس الفوانيس', s: 'physics' }, { t: 'الصيف أطول من الجسر', s: 'physics' }],
    rewards: [{ n: 'حبل الجسر', d: 'مشدود دائماً، لكنه لا ينقطع.' }],
  },
  'SYR-HA': {
    name: 'الحسكة', city: [40.75, 36.5], res: 'fuel',
    tagline: 'فخّار تل حلف ومضخّات صامتة.',
    landmark: [{ f: 'oil_pump_engine.glb', h: 0.5, dx: 0, dz: 0 }],
    missions: [{ t: 'ستّ ريشات وإبهام', s: 'math' }, { t: 'كم تسع جرّة من شَقفة؟', s: 'math' }],
    rewards: [{ n: 'شقفة حلف', d: 'نصف نقش… والنصف الآخر في مكان ما.' }],
  },
  'SYR-RD': {
    name: 'ريف دمشق', city: [36.95, 33.75], res: 'rose',
    tagline: 'ورد المراح يتفتّح حتى في العتمة.',
    landmark: [{ f: 'flower_redA.glb', h: 0.3, dx: 0, dz: 0 }, { f: 'flower_redB.glb', h: 0.26, dx: 0.2, dz: 0.15 },
      { f: 'flower_redA.glb', h: 0.24, dx: -0.2, dz: 0.12 }],
    missions: [{ t: 'غيمة في قنّينة', s: 'physics' }, { t: 'لا تقطف الجسر', s: 'math' }],
    rewards: [{ n: 'قطرة ورد', d: 'رائحتها تدلّ على من ضلّ.' }],
  },
  'SYR-QU': {
    name: 'القنيطرة', city: [35.82, 33.13], res: 'basalt',
    tagline: 'بحيرة مسعدة في فوّهة بركان قديم.',
    landmark: [{ f: 'tree_cone.glb', h: 0.45, dx: 0, dz: 0 }, { f: 'tree_cone.glb', h: 0.35, dx: 0.2, dz: 0.15 }],
    missions: [{ t: 'حصّة آب من مطر شباط', s: 'math' }, { t: 'كم شتاءً في ملعقة؟', s: 'physics' }],
    rewards: [{ n: 'عيّنة الفوهة', d: 'كل طبقة فيها سنة نسيها الجميع.' }],
  },
  'SYR-DR': {
    name: 'درعا', city: [36.1, 32.62], res: 'wheat',
    tagline: 'مسرح بصرى ينتظر صوتاً يعود إليه.',
    landmark: [{ f: 'roman_arch.glb', h: 0.5, dx: 0, dz: 0 }],
    missions: [{ t: 'خَيّاط الصدى', s: 'physics' }, { t: 'من يرى قدم الدمية؟', s: 'math' }],
    rewards: [{ n: 'صدى بصرى', d: 'يصل متأخراً… لكنه يصل.' }],
  },
  'SYR-SU': {
    name: 'السويداء', city: [36.57, 32.71], res: 'basalt',
    tagline: 'شارع شهبا الحجري له ظهر يحمي البيوت.',
    landmark: [{ f: 'ancient_column.glb', h: 0.55, dx: 0, dz: 0 }, { f: 'ancient_column.glb', h: 0.45, dx: 0.22, dz: 0.1 },
      { f: 'ancient_column.glb', h: 0.5, dx: -0.22, dz: 0.1 }],
    missions: [{ t: 'شارع له ظهر', s: 'physics' }, { t: 'عين من مئة حجر', s: 'math' }],
    rewards: [{ n: 'حجر الفسيفساء', d: 'لا قيمة له وحده.' }],
  },
};

// خطوط النور: [من، إلى، تكلفة، رئيسي؟]
export const ROUTES = [
  { a: 'SYR-ID', b: 'SYR-HL', cost: { olive: 3 }, main: true },
  { a: 'SYR-HL', b: 'SYR-HM', cost: { copper: 2, olive: 1 }, main: true },
  { a: 'SYR-HM', b: 'SYR-HI', cost: { water: 3, copper: 1 }, main: true },
  { a: 'SYR-HI', b: 'SYR-DI', cost: { fuel: 3, water: 2 }, main: true },
  { a: 'SYR-ID', b: 'SYR-LA', cost: { olive: 2 } },
  { a: 'SYR-LA', b: 'SYR-TA', cost: { wood: 2 } },
  { a: 'SYR-HL', b: 'SYR-RA', cost: { copper: 2 } },
  { a: 'SYR-RA', b: 'SYR-DY', cost: { wheat: 2 } },
  { a: 'SYR-DY', b: 'SYR-HA', cost: { water: 2, wheat: 1 } },
  { a: 'SYR-DI', b: 'SYR-RD', cost: { silk: 2 } },
  { a: 'SYR-DI', b: 'SYR-QU', cost: { silk: 1, rose: 1 } },
  { a: 'SYR-DI', b: 'SYR-DR', cost: { silk: 2 } },
  { a: 'SYR-DR', b: 'SYR-SU', cost: { wheat: 2 } },
];
