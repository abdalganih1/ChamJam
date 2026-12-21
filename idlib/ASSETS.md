# توثيق الأصول — إدلب

كل ما يظهر في إدلب إما من حزمة المشروع التي رفعها صاحب المشروع، أو مرسوم بالكود داخل المستودع، أو كود ألعاب «نزال» لصاحب المشروع نفسه. **لا يوجد أي أصل مولّد بالذكاء الاصطناعي.**

## 1) مجسمات من حزمة المشروع (`RadaaAlZalam-Web-Kit`)
المصدر: `https://pub-644c69c8d7454f63a376767d070558e9.r2.dev/radaa/RadaaAlZalam-Web-Kit.zip`.
شبكة بيئة العمل تمنع هذا النطاق، فنُسخت الملفات من نسخة الحزمة في فرع الخريطة `claude/project-thread-9h83pj` (`map-web/public/assets/models`)، حيث حُوّلت من `.glb` إلى `.gltf.json` (نفس المجسم، بيانات مضمّنة). الرخص التفصيلية في `ASSETS_SOURCES.md` داخل الحزمة الأصلية.

| الملف | أين يظهر في عالم إدلب (`index.html`) | التعديل في الكود |
|---|---|---|
| `world/models/gears_cluster.gltf.json` | تروس تدور بجانب معصرة الزيتون | الحجم والموضع والدوران فقط |
| `world/models/tree_fat.gltf.json` | أشجار الزيتون حول المعصرة والبساتين | الحجم والموضع |
| `world/models/water_tank_tower.gltf.json` | خزان الماء وسط البساتين | الحجم والموضع |
| `world/models/roman_arch.gltf.json` | القوس الروماني في البارة (المدن المنسية) | الحجم والموضع |
| `world/models/ancient_column.gltf.json` | أعمدة البارة | الحجم والموضع |
| `world/models/ancient_stone_arch.gltf.json` | بوابة أرشيف إيبلا | الحجم والموضع |

## 2) مرسوم بالكود
- `index.html`: السماء والنجوم، التضاريس (دالة رياضية)، الطرق، منصات الأماكن والحلقات وأعمدة الضوء، بناء المعصرة وسقفها ونوافذها، الروبوت الصغير، برج العقل وكرته، باب إيبلا المضيء. كلها أشكال three.js أساسية.
- `ebla/index.html`: لعبة الميزان مرسومة بالكامل على Canvas.
- الأصوات: مولّدة بالكود (Web Audio) وقت التشغيل، لا ملفات صوت.

## 3) كود ألعاب «نزال» (لصاحب المشروع)
`press/` و`orchard/` و`bara/` و`bits/` نسخ معدّلة من محركات مستودع `abdalganih1/nizal` (تروس، تيّار، مختبر الروبوت، مدينة البتّات): مراحل ونصوص جديدة لإدلب.

## 4) مكتبات وخطوط من الإنترنت
- `three` 0.160.0 (رخصة MIT) من `cdn.jsdelivr.net` (عالم إدلب وعقل إيبلا).
- خطوط Google Fonts: Reem Kufi و Tajawal (رخصة SIL Open Font License)، تُحمّل من `fonts.googleapis.com` بلا تعديل.

## Press 3D room (press/src/room3d.js)
Traditional Idlib olive-press hall (stone arches, timber ceiling, basalt mill, hydraulic press with straw mats, jars, sacks, crates, tins, lanterns, olive grove outside). Every model and texture is generated in code by Claude with three.js (no downloaded or AI-image assets). three.js 0.160 (MIT) from jsdelivr.

## World entry font (2026-12-20)
- world/fonts/Lalezar-Regular.ttf — Lalezar by Borna Izadpanah, SIL Open Font License 1.1 (Google Fonts). Copied from the Damascus world (damascus/src/fonts) so the Idlib entry matches it.

## Ebla archive hall (bits, 2026-12-20)
- bits/src/hall3d.js: hall, shelves, clay tablets, jars, lanterns, arch niche — all built in code with three.js (MIT). No downloaded models or textures.
- Press windows (press/src/room3d.js): dusk sky and olive trees painted in code on a canvas.
- world/fonts/Cairo-Variable.ttf — Cairo (Mohamed Gaber, Accademia di Belle Arti), SIL OFL 1.1 via Google Fonts; copied from the Aleppo/Damascus worlds so every Idlib game uses the same fonts as the other governorates (Cairo text + Lalezar titles).

## Blender models (2026-12-20) — idlib/models/*.gltf.json
Built entirely by Python scripts in Blender (no AI, no downloads) by the project's Blender thread: sources `blender/idlib/01..08_*.py` + `.blend` on branch `claude/project-thread-86deqs`. Procedural materials baked to JPEG textures. Converted here from `.glb` to `.gltf.json` (same mesh data, buffer embedded) so the artifact host serves them; loaded by `idlib/glbkit.js`.
| File | Used in | Changes here |
|---|---|---|
| 01_mill | press hall: basin, paste, olives, shaft, rotor + 2 millstones (turn with the gear train) | placement, millstones re-parented to roll |
| 02_press | press hall: hydraulic press, mats, pump; spare mat stack made of Press_Mat copies | placement |
| 03_geartable | press machine after the win: gear set T08..T40 (geometry, recoloured per layer by the game), engine + flywheel, bearings, malaxer with turning paddles | placement, game colours on gears |
| 04_hall | press hall: walls, dusk windows, arches, ceiling, beams | none |
| 05_props | press hall: jars, sacks, crates of olives, oil tins, lanterns, decanting trough | copies, placement, scale |
| 06_city | Idlib world: clock tower, Grand Mosque, 6 house types (instanced ~500 times) | instancing, scale; lit-window emissive map added to house walls and clock faces |
| 07_bara | Idlib world: Al-Bara tombs, columns, arch (replaces the kit column/arch there) | placement, scale |
| 08_ebla | Ebla hall (bits): console frame/back/rosette/plinth/step stretched to each panel, colonnade bays, tablet racks, jars, lanterns, conduits | stretch to panel size, console back darkened |
The code-drawn versions of these parts were removed from press/src/room3d.js, bits/src/hall3d.js and index.html. Still drawn in code: outside grove and sky in the press, the board frame/posts and shafts, Ebla walls/floor/ceiling, world terrain, olive groves, lamps.

## أول كيلومتر (cable/index.html)
كل شيء في هذه اللعبة مبني بالكود داخل الملف (three.js): الجرّار، بكرة الكبل، الأوتوستراد، أشجار الزيتون، الجدران الحجرية، الدرونات، لافتة الطريق، السماء والقمر، والأصوات (WebAudio). لا صور ولا نماذج خارجية. الخطوط: Cairo وLalezar (OFL) من ../world/fonts.

## أثبت إنك إنسان (human/index.html)
- Every picture (Zero's eye, gears, gates, robots, olives, lever, wires, warped word) is inline SVG written in code. No images, no AI-generated assets.
- Background: the Ebla archive hall from «عقل إيبلا» (human/hall.js is generated from bits/src/hall3d.js, using the code-built Blender models in models/08_ebla.gltf.json).
- Sounds are Web Audio oscillators generated in code.
- Fonts: Cairo and Lalezar (SIL OFL), the same local copies used across idlib/.

## rewards/ (2026-12-21)
- rewards/olive_gear.svg, rewards/ebla_tablet.svg, rewards/bg.svg: hand-written SVG (drawn in code in this repo, no external or AI assets). Reward pictures + Idlib background (night sky, sunset, clock tower, red soil, olive groves) for the liberation card.
