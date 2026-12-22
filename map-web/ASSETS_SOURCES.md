# مصادر الأصول الخارجية (نسخة syria.md2.dev)

| الملف | شو هو | المصدر | الرخصة |
|---|---|---|---|
| `public/assets/fonts/radaa-emoji.woff2` | إيموجي موحّد بكل الأجهزة (مقصوص على رموز اللعبة) | Fluent Emoji Flat من Microsoft، عبر https://github.com/tetunori/fluent-emoji-webfont | MIT |
| `public/assets/fonts/radaa-symbols.woff2` | رموز وأسهم | Noto Sans Symbols 2 من Google، https://fonts.google.com/noto/specimen/Noto+Sans+Symbols+2 | OFL 1.1 |
| `public/assets/audio/sfx`, `public/assets/audio/amb` | المؤثرات والأجواء | تسجيلات freesound.org، التفصيل ملف ملف بـ `AUDIO_SFX_SOURCES.md` | CC0 |
| `public/assets/audio/gov` | أغاني المحافظات | ملك صاحب اللعبة | خاصة |
| `public/assets/audio/*.ogg` | المؤثرات القديمة (احتياط) | Kenney.nl، وثلاث قطع من opengameart.org (Desert theme / yd، Tense drum loop / Fupi، Win Jingle / Fupi) | CC0 |

المدن الخمس الجديدة (`public/radaa-city.js` وعوالم المحافظات) مرسومة بالكود، ومعها موديلات Blender الخاصة باللعبة.

## النسخ الخفيفة (2026-12-22)
نفس الأصول ونفس الرخص، بس محفوظة بحجم أصغر:
- `assets/fonts/Cairo-Variable.woff2` و`Lalezar-Regular.woff2`: انشال محور الميلان وأشكال العرض القديمة (FBxx/FExx) بـ fontTools. `radaa-emoji-colr.woff2` هو `radaa-emoji.woff2` بلا جدول SVG (كروم وأندرويد)، والأصلي بيضل لسفاري.
- `assets/audio/gov/lite/*.mp3`: نفس الأغاني بـ 56 كيلوبت، بتنزل بس على النت الضعيف. `music_calm_main_desert.mp3` من نفس ملف OGG.
- مجسّمات glTF (`idlib/models` وغيرها): الصور صارت WebP 512، والأرقام مدوّرة لتنضغط. الأداة: `tools/slim-gltf.py "المصدر|الهدف|أكبر بُعد|الجودة"`.
