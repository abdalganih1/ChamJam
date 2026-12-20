# إدلب — ردع الظلام (نموذج على محركات نزال)

- `index.html` صفحة إدلب: قصة 2034، خريطة تضيء معالم إدلب مع كل مرحلة، المهام بترتيب إجباري، والمكافآت.
- `press/` معصرة الزيتون — محرك «تروس» من نزال، 6 مراحل (`src/levels.js`, ثم `node test/bake.js && sh build.sh`).
- `orchard/` بساتين إدلب — محرك «تيّار»، 7 مراحل (`node test/verify.js`, `sh build.sh`).
- `bara/` روبوت البارة — محرك «مختبر الروبوت»، 6 مراحل قيادة بالأوامر (`node test/sim.js`, `sh build.sh`).
- `ebla/` بوابة إيبلا — لعبة ميزان عزوم جديدة بنفس الأسلوب، 6 أقفال (ملف واحد).
- `bits/` عقل إيبلا — محرك «مدينة البتّات»، 8 مراحل في مدينتين (سراقب، أريحا). الفحص: `node test/verify.js`، و`node test/all.js` مع three.js محلي (THREE_DIR).

التقدم في localStorage بالمفاتيح `idlib.press.prog` و`idlib.orchard.prog` و`idlib.bara.prog` و`idlib.ebla.prog`، وصفحة إدلب تقرؤها.
