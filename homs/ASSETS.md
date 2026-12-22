# مصادر الأصول — نماذج حمص

لا تستعمل اللعبة أي صورة مولّدة بالذكاء الاصطناعي. كل الصور في `assets/` رُسمت (render) بالكود من مشهد three.js في `tools/render-scene.html`، وفيه أصول من حزمة المشروع المرخصة.

## الصور في `assets/` وكيف صُنعت
- `square.jpg`: ساحة الساعة ليلاً. البرج والمباني والنافورة والعربة والفوانيس والأرضية مبنية بالكود (أشكال three.js وخامات مرسومة بـ Canvas). الأشجار والزهور من حزمة المشروع (انظر الجدول).
- `krak.jpg`: قلعة الحصن ليلاً، مبنية بالكود بالكامل (أسوار وأبراج دائرية وبوابات) في وضع `mode=krak` من أداة الرسم.
- `factory.jpg`: قاعة معمل في حسياء ليلاً، مبنية بالكود بالكامل (جدران طوب، نوافذ، خزانات، ممشى، مصابيح) في وضع `mode=factory`.
- `boy_*.webp` و`robot_*.webp` و`cleaner.webp` و`core.webp` و`card.webp` (كانت PNG، انحفظت WebP يوم 2026-12-22 لتخفّ على النت الضعيف): شخصيات وأغراض مبنية بالكود من أشكال three.js بسيطة، ثم رُسمت إلى PNG بخلفية شفافة.

## أصول من حزمة المشروع (RadaaAlZalam-Web-Kit)
| الأصل | المصدر الأصلي | الرخصة | أين استُعمل |
|---|---|---|---|
| `tree_fat`, `tree_cone`, `flower_redA`, `flower_redB` | Kenney Nature Kit (kenney.nl) | CC0 | الأشجار والزهور في `square.jpg` |
| `assets/models/tree_fat`, `tree_cone`, `tree_palm` (`.gltf.json`) | Kenney Nature Kit (kenney.nl) | CC0 | الأشجار في `world.html` (عالم حمص 3D)، بلا تعديل |

(أُخذت من نسخة الحزمة على فرع `claude/project-thread-9h83pj` في `map-web/public/assets/models/`، ونِسبها الكاملة في `ASSETS_SOURCES.md` داخل الحزمة.)

## أصول من الإنترنت
| الأصل | المصدر | الرخصة | أين استُعمل |
|---|---|---|---|
| خط Cairo | Google Fonts: https://fonts.google.com/specimen/Cairo | SIL Open Font License 1.1 | كل النصوص |
| مكتبة three.js 0.170.0 | https://www.npmjs.com/package/three | MIT | أداة الرسم `tools/render-scene.html`، و`world.html` (نسخة مضمّنة في `vendor/` بلا تعديل: three.module.min.js وGLTFLoader وOrbitControls وBufferGeometryUtils، مع ملف LICENSE) |

## مرسوم بالكود داخل اللعبة
- القطارات، السكك، الإشارات، المحطات، البراميل، الحواجز، التروس، المؤثرات: Canvas.
- كل الأصوات مولّدة بـ Web Audio، ولا توجد ملفات صوت.
- `world.html` (عالم حمص 3D): الأرض والنهر والبيوت ونسيج النوافذ والمآذن وبرج الساعة والمحطة والقطار وقلعة الحصن ومعامل حسياء والسماء والنجوم، كلها مبنية بالكود في three.js (كتبها Claude، ليست أصولاً مولّدة بنماذج صور).

أي أصل جديد يُجلب من الإنترنت يُضاف إلى الجداول أعلاه مع رابطه ورخصته.

## سرب حمص (`swarm/`)
- مأخوذة من لعبة «سرب» في مشروع نِزال الخاص بصاحب المشروع (repo abdalganih1/nizal، مجلد swarm/). المحرك والواجهة والرسوم الإجرائية كما هي، مع تعديلات: مراحل جديدة بطابع تدمر ومصفاة حمص (6 مراحل)، دروس معدّلة، إزالة الحلبة، منع التمرير، فرض الوضع الطولي على الشاشات القصيرة، وربط بالخريطة (radaa:done).
- three.js من `vendor/` (MIT). خطوط Changa وIBM Plex Sans Arabic وJetBrains Mono من Google Fonts (SIL OFL 1.1). الأصوات مولّدة بـ Web Audio.
- مكان «مصفاة حمص» في `world.html`: خزانات وشعلة مبنية بالكود في three.js.

## البرج الدخيل (`tower/`)
- مبنية على لعبة «الجاسوس بين الروبوتات» من ثريد ألعاب المنطق في هذا المشروع (فرع claude/project-thread-meish4، مجلد logic/: spy.html وcommon.js وcommon.css). المنطق كما هو، مع تعديلات: أبراج اتصالات مرسومة بـ SVG بالكود بدل الروبوتات، 5 مراحل، نصوص حمص، وإرسال radaa:done بعد آخر مرحلة فقط.
- الخلفية `tower/zara.js`: صالة توربينات محطة الزارة الحرارية (3 وحدات بخارية 220 ميغاواط) وأبراج التبريد بقمم مربعات حمراء وبيضاء والمدخنة المخططة، كلها مبنية بالكود في three.js. صورة المستخدم للمحطة استُعملت مرجعاً للشكل فقط ولم تُضمَّن. معلومات الوحدات من https://gem.wiki/Al-Zara_power_plant
- أبراج التحكم (الخزائن) في اللعبة: SVG بالكود.
- مكان «محطة الزارة» في `world.html`: أبراج مبنية بالكود في three.js.

## سكة حمص — خلفية بطراز محطة الحجاز (2026-12-20)
- `assets/station.webp` (كانت JPG، 329 → 117 ك.ب) مرسومة بالكود بالكامل من `tools/render-scene.html` (mode=bg): واجهة محطة مستوحاة من محطة الحجاز بدمشق (1913–1917، المعماري فرناندو دي أراندا): جناحان بطابقين، كتلة وسطى أعلى بثلاث بوابات مقوّسة وثلاث نوافذ علوية طويلة، أقواس بصنج أبلق (بازلت/حجر كلسي)، شرفات مسنّنة، ساعة في الوسط، وقاطرة بخارية معروضة أمام المبنى (كما تُعرض قاطرة سويسرية الصنع أمام محطة الحجاز).
- المراجع (معلومات فقط، بدون أي صورة منسوخة): https://en.wikipedia.org/wiki/Hejaz_Railway_Station,_Damascus ، https://arab-architecture.org/db/building/hijaz-railway-station
- الأشجار: Kenney CC0 كما في الأعلى.

## Reward pictures (2026-12-21)
- `rewards/logic_ctrl.svg` (المتحكّم المنطقي), `rewards/lie_detector.svg` (كاشف الكذب), `rewards/bg.svg` (Homs night background: Khalid ibn al-Walid mosque minarets/domes, Homs clock tower, basalt old city, ablaq band, Orontes). All hand-written SVG code in this repo; no external images, no AI.
