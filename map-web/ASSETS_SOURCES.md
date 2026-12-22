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

## الفيديوهات (`public/assets/video/v1`، والنسخ الخفيفة بـ `lite/`)
| الملف | شو هو | المصدر |
|---|---|---|
| `intro-16x9.mp4`، `intro-9x16.mp4` | الانترو «السما ستارة» | الصورة مولّدة بـ Meta Muse Video 2 من صور مرجعية (تحت)، والمونتاج والعنوان والصوت من عنا |
| `idlib.mp4`، `aleppo.mp4`، `hama.mp4`، `homs.mp4`، `damascus.mp4` | مشاهد «خيال الظل» بعد تحرير كل محافظة | مرسومة بالكود 100% (Canvas2D + WebGL2) |

- الأصوات البشرية: أصوات VIBI (موديل eleven_v4). موسيقى صعود الانترو: «رجال العز» (ملك صاحب اللعبة). العود مكتوب بالكود من نوتات مسجّلة، والباقي مؤثرات Freesound، كلها CC0: 160461 Oud (حساب محذوف) · 640582 Oud Body Moving Hits (gokalp_gonen) · 440816 ney-01 (avnonsen) · 196099 General murmur (peridactyloptrix) · 453472 match strike (kyles) · 510767 fire crackling 3 (Keleti) · 528662 Paper Burn (Soonus) · 452999 Postapocalyptic Drone (Breviceps) · 503818 riser 3 (reathance) · 749465 و 749466 و 751345 Impact SFX و 749956 Riser Hit (AudioPapkin) · 322416 Twig Snap 05 (Glitchedtones) · 443293 Wood Break (Deathscyp) · 369017 Heartbeats 61 (patobottos) · 807942 candle (نتيجة بحث بفلتر CC0، صفحته ما فتحت للتأكد؛ شبه مو مسموع)
- صور ويكيميديا كومنز المرجعية للانترو:
  - Khan_As'ad_Pasha_Panorama.jpg | Bassel Khabbaz | CC BY-SA 4.0 https://commons.wikimedia.org/wiki/File:Khan_As'ad_Pasha_Panorama.jpg
  - Khan_Asad_Pasha,_Damascus.jpg | Dan Palraz | CC BY-SA 4.0 https://commons.wikimedia.org/wiki/File:Khan_Asad_Pasha,_Damascus.jpg
  - Damascus_Al-Hamidiyah_Souq_5041.jpg | Dosseman | CC BY-SA 4.0 https://commons.wikimedia.org/wiki/File:Damascus_Al-Hamidiyah_Souq_5041.jpg
  - Damascus_Al-Hamidiyah_Souq_5045.jpg | Dosseman | CC BY-SA 4.0 https://commons.wikimedia.org/wiki/File:Damascus_Al-Hamidiyah_Souq_5045.jpg
  - Damascus,_Umayyad_Mosque_(6368698875).jpg | Arian Zwegers | CC BY 2.0 https://commons.wikimedia.org/wiki/File:Damascus,_Umayyad_Mosque_(6368698875).jpg
  - Big_Noria_at_night_in_Hama,_Syria.JPG | Erik Albers | CC0 https://commons.wikimedia.org/wiki/File:Big_Noria_at_night_in_Hama,_Syria.JPG
  - HAMA_Noria_-_GAR_-_6-26.jpg | Gianfranco Gazzetti | CC BY-SA 4.0 https://commons.wikimedia.org/wiki/File:HAMA_Noria_-_GAR_-_6-26.jpg
  - 15.8_Aleppo.jpg | Gerhard Haubold | CC BY-SA 4.0 https://commons.wikimedia.org/wiki/File:15.8_Aleppo.jpg
  - The_New_Clock_Tower_(0)_in_Homs,_Syria_-_May_2023.jpg | Hayan Alhasan | CC BY-SA 4.0 https://commons.wikimedia.org/wiki/File:The_New_Clock_Tower_(0)_in_Homs,_Syria_-_May_2023.jpg
  - Idlib,_Syria,_Dead_Cities,_Al-Bara_2.jpg | Vyacheslav Argenberg | CC BY 4.0 https://commons.wikimedia.org/wiki/File:Idlib,_Syria,_Dead_Cities,_Al-Bara_2.jpg
  - Al-Hamidiyah_Souq.JPG | Alaaalyaseen | CC BY-SA 3.0 https://commons.wikimedia.org/wiki/File:Al-Hamidiyah_Souq.JPG
  - Jabal_Qasioun_at_Night.JPG | Wurzelgnohm | CC0 https://commons.wikimedia.org/wiki/File:Jabal_Qasioun_at_Night.JPG
- فيديو تغيّر؟ حطّه بمجلد جديد `v2` وغيّر `DIR` بـ `src/film.js`، لأن القديم محفوظ عند اللاعبين بنفس الاسم.
