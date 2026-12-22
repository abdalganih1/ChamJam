# موارد مهام حماة (hama/)

كل الرسوميات والأصوات والخطوط في `assets/` مأخوذة من حزمة موارد المشروع المرخّصة
`RadaaAlZalam-Web-Kit` (النسخة الموجودة في `map-web/public/assets` على فرع `claude/project-thread-9h83pj`).
مصادر الحزمة وتراخيصها الأصلية موثّقة في `ASSETS_SOURCES.md` داخل الحزمة. لا يوجد أي أصل مولّد بالذكاء الاصطناعي.

| الملف هنا | المصدر في الحزمة | الاستعمال |
|---|---|---|
| `img/wheel.png` | `models/wooden_wheel_noria.gltf.json` (مُصيَّر من المجسم، منظر أمامي) | الترس الخشبي على محور الناعورة |
| `img/palm.png` | `models/tree_palm.gltf.json` | نخيل ضفاف العاصي ومحردة |
| `img/tree.png` | `models/tree_fat.gltf.json` | أشجار الخلفية |
| `img/column.png` | `models/ancient_column.gltf.json` (مُصيَّر بلون حجر رملي) | أعمدة أفاميا المتساقطة |
| `img/arch.png` | `models/roman_arch.gltf.json` | بوابة الهروب في أفاميا |
| `audio/click_002.ogg`, `confirmation_002.ogg`, `error_004.ogg`, `explosionCrunch_000.ogg`, `sfx_success_chime_jingle.ogg`, `drop_002.ogg`, `forceField_001.ogg` | `audio/` | أصوات اللعب |
| `models/tree_palm.gltf.json`, `models/tree_fat.gltf.json`, `models/roman_arch.gltf.json` | `models/` (نُسخت كما هي) | نخيل وأشجار ضفاف العاصي وقوس أفاميا في عالم حماة ثلاثي الأبعاد (المادة غير المضيئة بُدّلت بمادة تتأثر بالإضاءة، وقوس أفاميا لُوّن بلون الحجر الرملي) |
| `audio/music_calm_main_desert.ogg` | `audio/` | موسيقى الخلفية (زر 🔊 يطفئها) |
| `fonts/Lalezar-Regular.ttf`, `fonts/Cairo-Variable.ttf` | خطوط الخريطة | العناوين والنصوص |

الصور مُصيَّرة من المجسمات بـ three.js (إضاءة بسيطة، خلفية شفافة) ثم قُصّت حوافها، دون أي تعديل آخر.
باقي الرسوم (النهر، المباني، الروبوت، الأنابيب) مرسومة بالكود داخل `index.html`.

## عالم حماة ثلاثي الأبعاد (`index.html`)
صفحة المحور: مشهد three.js مبني بالكود (العاصي، الناعورة مع القناطر، سهل الغاب، محطة محردة وأبراج النقل، حماة القديمة ومحل الحلويات، شارع أعمدة أفاميا). الأعمدة والناعورة والأبراج والمباني مجسمات بالكود كتبها Claude، والنخيل والأشجار والقوس من الحزمة.
المهام تُفتح في إطار فوق العالم: `play.html#m1..#m4` والمطبخ `../hama-kitchen/index.html`.

## ليلة حلاوة أبو صبحي (`sweets.html`)
لعبة طبخ خفيفة مرسومة بالكود بالكامل (canvas ثنائي الأبعاد، بلا three.js). تستعمل نفس الأصوات والخطوط أعلاه. `#n1..#n3` يفتح الليلة مباشرة، وعند الفوز ترسل `{type:'radaa:done', stars, gov:'SYR-HM', game:'hama-sweets'}`.

## الربط مع خريطة المدير
- `index.html` بلا رقم = عالم حماة. `index.html#m1..#m5` يفتح المهمة مباشرة.
- عند إنهاء أي مهمة داخل العالم (مع أو بدون رقم) يرسل العالم للخريطة:
  `{type:'radaa:done', stars, mission:1..5, governorate:'hama', gov:'SYR-HM'}` (المطبخ يضيف `game:'hama-kitchen'`).
- زر «🗺 الخريطة» يرسل `{type:'radaa:back', governorate:'hama', gov:'SYR-HM'}`.

## الألعاب المنفردة (`play.html`)
- `index.html#m1` … `#m4` يفتح مهمة واحدة مباشرة (الناعورة، سباق الماء، ليلة محردة، هروب أفاميا).
- عند الفوز في مهمة مفتوحة بـ `#mN` يصير زر «عُد إلى الخريطة»، ويرسل:
  `parent.postMessage({type:'radaa:done', stars:1..3, gov:'SYR-HM', mission:N}, '*')`.
- بدون رقم مهمة: تُلعب الأربع بالترتيب، وفي شاشة «النور» الأخيرة زر «عُد إلى الخريطة» يرسل متوسط النجوم مع `mission:'all'`.
- زر «الخريطة» في الأعلى يظهر فقط حين تكون الصفحة داخل الخريطة.

## ghost.html — شبح قلعة حماة (mission 1)
- 100% procedural canvas 2D (no external images/models/audio). Sound = WebAudio synth. Emoji are system fonts.
- Stages: square + witnesses → lamp distance vs shadow size (m = (Xwall−xLamp)/(xObj−xLamp)) → 3 mirror rooms (true reflection d' = d − 2(d·n)n) → PIR motion-sensor corridor (raycast cones, motion meter) → finale (move toy toward wall).
- Deep links: #intro #shadow #mirror1..3 #sensor #final. On the end card "↩ الخريطة" posts radaa:done {stars, mission:1, governorate:'hama', game:'hama-ghost'}.

## escape.html — هروب حلاوة الجبن (mission 1, replaces ghost on the map)
- Sensor stage of ghost.html on its own, 2 levels, Sallourah restaurant theme. All procedural (marble tile pattern, wooden counters with trays, halawa roll hero, System Zero eye sensors + patrol robot). #l1 #l2. Posts radaa:done {game:'hama-halawa', mission:1} from the end card.
