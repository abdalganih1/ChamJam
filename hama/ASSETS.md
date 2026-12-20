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
| `audio/music_calm_main_desert.ogg` | `audio/` | موسيقى الخلفية (زر 🔊 يطفئها) |
| `fonts/Lalezar-Regular.ttf`, `fonts/Cairo-Variable.ttf` | خطوط الخريطة | العناوين والنصوص |

الصور مُصيَّرة من المجسمات بـ three.js (إضاءة بسيطة، خلفية شفافة) ثم قُصّت حوافها، دون أي تعديل آخر.
باقي الرسوم (النهر، المباني، الروبوت، الأنابيب) مرسومة بالكود داخل `index.html`.

## الربط مع خريطة المدير
- `index.html#m1` … `#m4` يفتح مهمة واحدة مباشرة (الناعورة، سباق الماء، ليلة محردة، هروب أفاميا).
- عند الفوز في مهمة مفتوحة بـ `#mN` يصير زر «عُد إلى الخريطة»، ويرسل:
  `parent.postMessage({type:'radaa:done', stars:1..3, gov:'SYR-HM', mission:N}, '*')`.
- بدون رقم مهمة: تُلعب الأربع بالترتيب، وفي شاشة «النور» الأخيرة زر «عُد إلى الخريطة» يرسل متوسط النجوم مع `mission:'all'`.
- زر «الخريطة» في الأعلى يظهر فقط حين تكون الصفحة داخل الخريطة.
