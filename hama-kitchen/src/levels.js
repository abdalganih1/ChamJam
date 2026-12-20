/* =====================================================================
   «مطبخ حلاوة الجبن» — حماة. مبني على «مطبخ الروبوت» من نِزال.
   الروبوت يطبخ حلاوة الجبن الحموية لزبائن المحل، وكل مرحلة تكشف
   سطراً من سرّ الوصفة. sol = الحل المرجعي، fsol = أجسام الوصفات.
   ===================================================================== */
const CHAPTERS = [
  { id: 'seq', n: 'الترتيب', sub: 'محل الحلاوة يفتح أبوابه', col: '#ff6b4a', ico: 'seq' },
  { id: 'loop', n: 'التكرار', sub: 'طابور العيد طويل', col: '#ffb020', ico: 'loop' },
  { id: 'cond', n: 'الشرط', sub: 'كل زبون وذوقه', col: '#e255a8', ico: 'cond' },
  { id: 'fn', n: 'الوصفات', sub: 'علّم الروبوت «عجينة الحلاوة»', col: '#8a62ff', ico: 'fn' },
  { id: 'par', n: 'العمل الجماعي', sub: 'روبوتان ونار واحدة', col: '#2bb6e8', ico: 'par' },
  { id: 'bug', n: 'صيد الأخطاء', sub: 'الروبوت لا يخطئ… البرنامج يخطئ', col: '#2fbf71', ico: 'bug' },
  { id: 'lab', n: 'سوق الجمعة', sub: 'الامتحان الكبير قبل حمص', col: '#ff7aa8', ico: 'lab' },
];

const SECRET = [
  'عجينة السميد تُطبخ مع السكر والماء على نار هادئة.',
  'الجبنة العكاوي تُنقع بالماء حتى تذهب ملوحتها.',
  'تُقطّع الجبنة قطعاً صغيرة لتذوب بسرعة وبالتساوي.',
  'تُعجن الجبنة مع السميد على النار حتى تصير مطّاطة كالعلكة.',
  'تُفرد العجينة رقيقة كورقة الدفتر، ثم تُترك لتبرد.',
  'تُحشى بالقشطة البلدية وتُلفّ أصابع.',
  'يُرشّ الفستق الحلبي المطحون فوقها كالعشب الأخضر.',
  'يُسقى القَطر بارداً على الحلاوة… والعكس خطأ لا يُغتفر!',
  'ملعقة مربى ورد تجعلها حموية أصيلة.',
  'قطرة ماء زهر في القَطر، لا أكثر.',
  'لا تكثر القَطر: الزبون يريد حلاوة لا بحراً.',
  'تُقدّم باردة، ومع ابتسامة.',
  'العجينة الحارة تُفرد بسرعة قبل أن تقسو.',
  'السمن البلدي قليلاً على اليدين حتى لا تلتصق العجينة.',
  'من يستعجل النار يحرق الجبنة.',
  'الوصفة السرية تُحفظ في الرأس، لا على الورق!',
  'وآخر الأسرار: الصبر على النار… وحبّ حماة.',
];

const LEVELS = [
  { id: "a1", ch: "seq", n: "لقمة التجربة", story: "أبو صبحي صاحب المحل اشترى روبوتاً جديداً ولا يثق به: «اعمل لي لقمة تجربة: عجينة سميد مطبوخة على النار، وفوقها قشطة. إذا أعجبتني بتشتغل عندي!»", orders: ["h_try"], sol: "t.smeed f p t.ashta p s", extra: ["w"], hints: ["خذ العجينة، ثم «اطبخ على النار»، ثم ضعها على الطبق.", "بعدها خذ القشطة وضعها فوق العجينة.", "ولا تنسَ «قدّم للزبون» في النهاية، أبو صبحي ينتظر!"], learn: "البرنامج قائمة خطوات مرتّبة، والروبوت ينفّذها حرفياً واحدةً تلو الأخرى." },
  { id: "a2", ch: "seq", n: "الجبنة المالحة", story: "الزبونة أم خالد تذوّقت جبنة الأمس وقالت: «يا لطيف! كأني شربت من البحر!» هذه المرة انقع الجبنة العكاوي بالماء (اغسلها) قبل أن تطبخها.", orders: ["h_cheese"], sol: "t.smeed f p t.akkawi w f p t.ashta p s", extra: ["c"], hints: ["الجبنة تمرّ بخطوتين: «اغسل» لتذهب الملوحة، ثم «اطبخ على النار» لتذوب.", "الترتيب: عجينة، جبنة، قشطة.", "خذ جبنة ← اغسل ← اطبخ ← ضع."], learn: "بعض الخطوات تجهّز لخطوات بعدها: ننقع ثم نطبخ ثم نضع." },
  { id: "a3", ch: "seq", n: "الحلاوة الكاملة", story: "الأستاذ فايز معلّم الرياضيات يريد «حلاوة جبن كاملة الأوصاف»: عجينة، جبنة مقطّعة ومطبوخة، قشطة، فستق مطحون، ثم قَطر. «وإذا نسيت شي، بعطيك صفر!»", orders: ["halawa"], sol: "t.smeed f p t.akkawi w c f p t.ashta p t.fustuq c p t.qater p s", extra: ["t.ward"], hints: ["الجبنة هنا مقطّعة أيضاً: اغسل ← قطّع ← اطبخ.", "الفستق يُقطّع (يُطحن) قبل أن يوضع.", "الترتيب من الأسفل: عجينة، جبنة، قشطة، فستق، قَطر."], learn: "كلما طالت الوصفة صار الترتيب أهم: خطوة واحدة في غير مكانها تفسد الطبق." },
  { id: "a4", ch: "seq", n: "زبونان مستعجلان", story: "سائق تكسي وزوجته! هو يريد حلاوة بالجبن بسيطة لأنه مستعجل، وهي تريد الحلاوة الكاملة. «بسرعة يا روبوت، العدّاد شغّال!»", orders: ["h_cheese", "halawa"], sol: "t.smeed f p t.akkawi w f p t.ashta p s t.smeed f p t.akkawi w c f p t.ashta p t.fustuq c p t.qater p s", hints: ["قدّم الطبق الأول قبل أن تبدأ الثاني.", "الطبق الأول: جبنته مغسولة ومطبوخة فقط، غير مقطّعة.", "الطبق الثاني هو الحلاوة الكاملة."], learn: "برنامج واحد يخدم عدّة زبائن، بالترتيب." },
  { id: "b1", ch: "loop", n: "طابور العيد", story: "صباح العيد! أربعة أطفال بثياب جديدة يريدون حلاوة جبن كاملة… ولديك ١٧ بطاقة فقط!", orders: ["halawa", "halawa", "halawa", "halawa"], sol: "4{t.smeed f p t.akkawi w c f p t.ashta p t.fustuq c p t.qater p s}", max: 17, hints: ["بطاقة «كرّر» تعيد ما بداخلها عدّة مرّات.", "ضع خطوات حلاوة واحدة كاملة (مع «قدّم») داخل «كرّر».", "اجعل عدد التكرار ٤، طفل لكل مرّة."], learn: "«كرّر ٤» توفّر كتابة الخطوات أربع مرّات: البرنامج أقصر والعمل نفسه." },
  { id: "b2", ch: "loop", n: "صينية العرس", story: "عرس في حي الحاضر! أهل العريس طلبوا ستّ قطع حلاوة بالجبن للضيوف. «وإذا تأخرتم، العروس بتزعل!»", orders: ["h_cheese", "h_cheese", "h_cheese", "h_cheese", "h_cheese", "h_cheese"], sol: "6{t.smeed f p t.akkawi w f p t.ashta p s}", max: 12, hints: ["الأطباق الستة متطابقة.", "كرّر ٦ { … قدّم }.", "لا تقطّع الجبنة هذه المرة."], learn: "التكرار يجعل الآلة تعمل ساعات دون أن تتعب، ونحن نكتب مرّة واحدة." },
  { id: "b3", ch: "loop", n: "الطبقة فوق الطبقة", story: "عائلة كبيرة من مصياف طلبت «حلاوة عائلية»: طبقتان من العجينة والجبنة والقشطة، ثم فستق وقَطر في الأعلى.", orders: ["halawa_big"], sol: "2{t.smeed f p t.akkawi w c f p t.ashta p} t.fustuq c p t.qater p s", max: 18, hints: ["ليس كل البرنامج يتكرّر: الفستق والقَطر مرّة واحدة في الأعلى.", "كرّر ٢ { عجينة، جبنة، قشطة }.", "ثم خارج التكرار: فستق، قَطر، قدّم."], learn: "نكرّر الجزء المتشابه فقط، ونترك الباقي خارج الحلقة." },
  { id: "c1", ch: "cond", n: "مع ورد؟", story: "بعض الزبائن يحبّون رشّة مربى الورد فوق الحلاوة، وبعضهم يقول: «ورد؟ أنا مو عروس!» أضف الورد فقط لمن طلبه.", shifts: [{"orders": ["halawa"]}, {"orders": ["halawa_ward"]}], sol: "t.smeed f p t.akkawi w c f p t.ashta p t.fustuq c p t.qater p ?spicy{t.ward p} s", conds: ["spicy"], bad: ["t.smeed f p t.akkawi w c f p t.ashta p t.fustuq c p t.qater p s"], hints: ["بطاقة «إذا» تسأل عن الطلب: مع ورد؟", "الحلاوة نفسها للجميع؛ الفرق ملعقة ورد في الأعلى.", "بعد القَطر: إذا مع ورد { خذ ورد، ضع }."], learn: "الشرط يجعل البرنامج يقرّر بنفسه. والخطوات المشتركة تبقى خارج الشرط." },
  { id: "c2", ch: "cond", n: "جدّو عنده سكّري", story: "جدّو أبو عمر يحب الحلاوة لكن الطبيب منعه من السكر: «بلا قَطر يا ابني، وإذا شافتني ستّك… الله يستر!» غيره يريد القَطر كالعادة.", shifts: [{"orders": ["halawa"]}, {"orders": ["halawa_diet"]}], sol: "t.smeed f p t.akkawi w c f p t.ashta p t.fustuq c p ?!veg{t.qater p} s", conds: ["veg", "!veg"], bad: ["t.smeed f p t.akkawi w c f p t.ashta p t.fustuq c p t.qater p s"], hints: ["القَطر هو الخطوة التي تتغيّر.", "استخدم «إذا الطلب مع قطر».", "بعد الفستق: إذا مع قطر { خذ قطر، ضع }."], learn: "يمكن أن نسأل السؤال بطريقتين: «بلا قطر؟» أو «مع قطر؟». اختر الأوضح." },
  { id: "c3", ch: "cond", n: "طابور الأذواق", story: "أربعة زبائن، وكل واحد له ذوق: مع ورد، بلا قطر، الاثنان معاً، أو عادي. والطابور يتغيّر كل وردية!", shifts: [{"orders": ["halawa", "halawa_dw", "halawa_ward", "halawa_diet"]}, {"orders": ["halawa_diet", "halawa", "halawa_dw", "halawa_ward"]}], sol: "4{t.smeed f p t.akkawi w c f p t.ashta p t.fustuq c p ?!veg{t.qater p} ?spicy{t.ward p} s}", conds: ["veg", "!veg", "spicy"], hints: ["سؤالان منفصلان: القَطر؟ ثم الورد؟", "القَطر يأتي قبل الورد في الطبق.", "كرّر ٤ { الأساس، إذا مع قطر {…}، إذا مع ورد {…}، قدّم }."], learn: "شرطان متتاليان يصنعان أربع حالات مختلفة ببرنامج واحد قصير." },
  { id: "d1", ch: "fn", n: "عجينة الحلاوة", story: "أبو صبحي يهمس: «العجينة مع الجبنة والقشطة هي قلب الشغلة. علّم الروبوت كلمة وحدة: عجينة الحلاوة، وخلّيه يستعملها كل ما بدّه.»", orders: ["halawa", "halawa_big"], fnames: ["عجينة الحلاوة"], max: 28, fsol: ["t.smeed f p t.akkawi w c f p t.ashta p"], sol: "F0 t.fustuq c p t.qater p s F0 F0 t.fustuq c p t.qater p s", hints: ["افتح تبويب «عجينة الحلاوة» واكتب فيه: عجينة، جبنة، قشطة.", "في البرنامج الرئيسي، بطاقة «عجينة الحلاوة» تنفّذ الوصفة كلها.", "الحلاوة العائلية = عجينة الحلاوة مرّتين، ثم فستق وقَطر."], learn: "الوصفة (الدالة) اسم جديد لمجموعة خطوات: نكتبها مرّة ونستخدمها كثيراً." },
  { id: "d2", ch: "fn", n: "الزينة الحموية", story: "وصفتان: «عجينة الحلاوة» و«الزينة» (فستق مطحون). ثلاثة زبائن بأذواق مختلفة ينتظرون.", shifts: [{"orders": ["halawa_ward", "halawa_diet", "halawa"]}, {"orders": ["halawa", "halawa_dw", "halawa_ward"]}], fnames: ["عجينة الحلاوة", "الزينة"], fsol: ["t.smeed f p t.akkawi w c f p t.ashta p", "t.fustuq c p"], sol: "3{F0 F1 ?!veg{t.qater p} ?spicy{t.ward p} s}", conds: ["veg", "!veg", "spicy"], hints: ["اكتب الوصفتين أولاً في تبويبيهما.", "البرنامج الرئيسي: كرّر ٣ { عجينة الحلاوة، الزينة، … }.", "ثم شرط القَطر وشرط الورد، ثم قدّم."], learn: "الوصفات مع الشروط والتكرار تجعل برنامجاً طويلاً قصيراً وسهل القراءة." },
  { id: "e1", ch: "par", n: "روبوتان في المحل", story: "أبو صبحي اشترى روبوتاً ثانياً! أربعة طلبات حلاوة بالجبن. «اشتغلوا سوا، بس انتبهوا: عندنا نار وحدة!»", robots: 2, orders: ["h_cheese", "h_cheese", "h_cheese", "h_cheese"], sol: ["2{t.smeed f p t.akkawi w f p t.ashta p s}", "2{t.smeed f p t.akkawi w f p t.ashta p s}"], hints: ["لكل روبوت تبويب وبرنامج خاص.", "حين تكون النار مشغولة، ينتظر الروبوت الآخر دوره تلقائياً.", "كل روبوت: كرّر ٢ { … قدّم }."], learn: "حين يتشارك المعالجون مورداً واحداً (النار)، يتناوبون عليه وينتظرون." },
  { id: "e3", ch: "par", n: "خطّ الحلاوة", story: "المساعد يجهّز الجبنة (ينقعها ويقطّعها ويذوّبها) ويمرّرها على الرفّ، والشيف يركّب الحلاوة ويقدّمها.", robots: 2, orders: ["halawa", "halawa", "halawa"], sol: ["3{t.akkawi w c f ps}", "3{t.smeed f p rv p t.ashta p t.fustuq c p t.qater p s}"], hints: ["«مرّر» تضع ما يحمله الروبوت على الرفّ، و«استلم» تأخذ منه.", "إن كان الرفّ فارغاً، ينتظر «استلم» حتى يصل شيء.", "المساعد: الجبنة إلى الرفّ. الشيف: العجينة، ثم استلم وضع، ثم الباقي."], learn: "خطّ التجميع: كل روبوت يتقن جزءاً، والرفّ يربط بينهما." },
  { id: "f1", ch: "bug", n: "القشطة تحت!", story: "الروبوت وضع القشطة على الطبق قبل العجينة! الزبون رفع اللقمة فبقيت القشطة في الصحن: «شو هاد؟ حلاوة مقلوبة؟» أصلح الترتيب.", orders: ["h_try", "h_try"], start: "2{t.ashta p t.smeed f p s}", sol: "2{t.smeed f p t.ashta p s}", hints: ["شغّل البرنامج واقرأ شكوى الزبون.", "ما الذي يجب أن يكون في أسفل الطبق؟", "انقل «خذ قشطة، ضع» بعد العجينة."], learn: "صيد الأخطاء يبدأ بالمشاهدة: شغّل، لاحظ، ثم أصلح." },
  { id: "f2", ch: "bug", n: "مالحة يا أبو صبحي!", story: "ثلاثة زبائن وفي البرنامج خطآن: واحد يجعل الجبنة مالحة كالبحر، وآخر يجعل الزبون الثالث ينتظر للأبد.", orders: ["h_cheese", "h_cheese", "h_cheese"], start: "2{t.smeed f p t.akkawi f p t.ashta p s}", sol: "3{t.smeed f p t.akkawi w f p t.ashta p s}", hints: ["اقرأ ما قاله الزبون: الجبنة مالحة!", "الجبنة تحتاج «اغسل» قبل النار.", "وكم زبوناً في الطابور؟ وكم مرّة يتكرّر البرنامج؟"], learn: "قد يكون في البرنامج أكثر من خطأ: أصلح واحداً ثم شغّل من جديد." },
  { id: "f3", ch: "bug", n: "الورد للجميع؟", story: "الذي لا يريد الورد أخذ ورداً، والذي يريده لم يأخذ! «يا روبوت، الشرط عندك مقلوب!»", shifts: [{"orders": ["halawa", "halawa_ward"]}, {"orders": ["halawa_ward", "halawa"]}], conds: ["spicy", "!spicy"], start: "2{t.smeed f p t.akkawi w c f p t.ashta p t.fustuq c p t.qater p ?!spicy{t.ward p} s}", sol: "2{t.smeed f p t.akkawi w c f p t.ashta p t.fustuq c p t.qater p ?spicy{t.ward p} s}", hints: ["من يأخذ الورد في البرنامج الحالي؟", "الشرط يسأل «بلا ورد» بدل «مع ورد».", "غيّر الشرط إلى «الطلب مع ورد»."], learn: "أخطاء الشروط شائعة: اقرأ الشرط بصوت عالٍ لتتأكّد." },
  { id: "g1", ch: "lab", n: "سوق الجمعة", story: "يوم الجمعة لا تعرف كم زبوناً سيأتي! اكتب برنامجاً واحداً يخدم الجميع، مهما كان عددهم وأذواقهم.", shifts: [{"orders": ["halawa", "halawa_ward", "halawa_diet"]}, {"orders": ["halawa_dw", "halawa", "halawa_ward", "halawa", "halawa_diet"]}], fnames: ["عجينة الحلاوة"], fsol: ["t.smeed f p t.akkawi w c f p t.ashta p"], sol: "@orders{F0 t.fustuq c p ?!veg{t.qater p} ?spicy{t.ward p} s}", conds: ["orders", "veg", "!veg", "spicy"], hints: ["«طالما هناك طلبات» تكرّر حتى ينتهي الطابور، مهما كان طوله.", "داخلها: عجينة الحلاوة، فستق، ثم الشرطان، ثم قدّم.", "اكتب «عجينة الحلاوة» في تبويبها أولاً."], learn: "«طالما» أذكى من «كرّر ٥»: لا تحتاج أن تعرف العدد مسبقاً." },
  { id: "g2", ch: "lab", n: "ليلة الوصفة السرية", story: "الامتحان الأخير! ليلة العيد، روبوتان، وطابور لا ينتهي. إذا نجحت، سيكشف لك أبو صبحي آخر سرّ في الوصفة… لتحمله إلى حمص.", robots: 2, shifts: [{"orders": ["halawa", "halawa_ward", "halawa_diet", "halawa_dw", "halawa", "halawa_ward"]}, {"orders": ["halawa_diet", "halawa", "halawa", "halawa_dw"]}], fnames: ["عجينة الحلاوة"], fsol: ["t.smeed f p t.akkawi w c f p t.ashta p"], sol: ["@orders{F0 t.fustuq c p ?!veg{t.qater p} ?spicy{t.ward p} s}", "@orders{F0 t.fustuq c p ?!veg{t.qater p} ?spicy{t.ward p} s}"], conds: ["orders", "veg", "!veg", "spicy"], hints: ["البرنامج نفسه يصلح للروبوتين.", "كل روبوت يأخذ تذكرة الزبون التالي بنفسه.", "استعمل «طالما هناك طلبات» مع الشرطين ووصفة العجينة."], learn: "برنامج واحد ذكي، وعدّة معالجات تشغّله معاً: هكذا تعمل المصانع والحواسيب." },
];
LEVELS.forEach((L, i) => { L.secret = SECRET[i % SECRET.length]; });

/* ---------- derived data (palette, pars) ---------- */
const LV = {};
LEVELS.forEach((L, i) => { L.idx = i; LV[L.id] = L; });
function prepLevel(L) {
  if (L._ready) return L;
  L.robots = L.robots || 1;
  if (!L.shifts) L.shifts = [{ orders: L.orders || [] }];
  const asArr = x => x == null ? null : Array.isArray(x) ? x : [x];
  L.solP = L.sol ? asArr(L.sol).map(KE.parse) : Array.from({ length: L.robots }, () => []);
  L.fsolP = (L.fsol || []).map(KE.parse);
  L.nf = (L.fnames || []).length;
  const ref = L.sol ? KE.runAll(L, L.solP, L.fsolP) : { ok: false, ticks: Infinity };
  L.refOk = ref.ok;
  L.parC = L.parC || (L.sol ? KE.countAll(L.solP, L.fsolP) : Infinity);
  L.parT = L.parT || ref.ticks;
  if (L.custom) { L.tools = L.custom.tools.slice(); L.condList = (L.conds || []).slice(); L._ready = true; return L; }
  // palette: everything in the reference solution + extras + loop control from chapter 2 on
  const tk = new Set();
  L.solP.concat(L.fsolP).forEach(p => KE.tokens(p, tk));
  (L.extra || []).forEach(t => tk.add(t));
  (L.conds || []).forEach(c => tk.add('c:' + c));
  const ci = CHAPTERS.findIndex(c => c.id === L.ch);
  if (ci >= 1 && L.vessel !== 'beat') tk.add('rep');
  if (L.conds && L.conds.length) { tk.add('if'); tk.add('while'); }
  for (let f = 0; f < L.nf; f++) tk.add('F' + f);
  L.tools = [...tk];
  L.condList = [...tk].filter(t => t.indexOf('c:') === 0).map(t => t.slice(2));
  L._ready = true;
  return L;
}
if (typeof module !== 'undefined') module.exports = { CHAPTERS, LEVELS, LV, prepLevel, SECRET };
