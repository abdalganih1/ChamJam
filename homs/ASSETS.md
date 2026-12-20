# مصادر الأصول — نماذج حمص

لا تستعمل اللعبة أي صورة مولّدة بالذكاء الاصطناعي. كل الصور في `assets/` رُسمت (render) بالكود من مشهد three.js في `tools/render-scene.html`، وفيه أصول من حزمة المشروع المرخصة.

## الصور في `assets/` وكيف صُنعت
- `square.jpg`: ساحة الساعة ليلاً. البرج والمباني والنافورة والعربة والفوانيس والأرضية مبنية بالكود (أشكال three.js وخامات مرسومة بـ Canvas). الأشجار والزهور من حزمة المشروع (انظر الجدول).
- `boy_*.png` و`robot_*.png` و`cleaner.png` و`core.png` و`card.png`: شخصيات وأغراض مبنية بالكود من أشكال three.js بسيطة، ثم رُسمت إلى PNG بخلفية شفافة.

## أصول من حزمة المشروع (RadaaAlZalam-Web-Kit)
| الأصل | المصدر الأصلي | الرخصة | أين استُعمل |
|---|---|---|---|
| `tree_fat`, `tree_cone`, `flower_redA`, `flower_redB` | Kenney Nature Kit (kenney.nl) | CC0 | الأشجار والزهور في `square.jpg` |

(أُخذت من نسخة الحزمة على فرع `claude/project-thread-9h83pj` في `map-web/public/assets/models/`، ونِسبها الكاملة في `ASSETS_SOURCES.md` داخل الحزمة.)

## أصول من الإنترنت
| الأصل | المصدر | الرخصة | أين استُعمل |
|---|---|---|---|
| خط Cairo | Google Fonts: https://fonts.google.com/specimen/Cairo | SIL Open Font License 1.1 | كل النصوص |
| مكتبة three.js 0.170.0 | https://www.npmjs.com/package/three | MIT | أداة الرسم `tools/render-scene.html` فقط (ليست داخل اللعبة) |

## مرسوم بالكود داخل اللعبة
- القطارات، السكك، الإشارات، المحطات، البراميل، الحواجز، التروس، المؤثرات: Canvas.
- كل الأصوات مولّدة بـ Web Audio، ولا توجد ملفات صوت.

أي أصل جديد يُجلب من الإنترنت يُضاف إلى الجداول أعلاه مع رابطه ورخصته.
