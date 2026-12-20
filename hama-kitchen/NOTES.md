# «مطبخ الروبوت» — kitchen/ (hub mode `kt`, tab «تعلّم»)

Programming-thinking game in the spirit of Japan's elementary "プログラミング的思考" curriculum:
the child writes a recipe with coloured cards and a toon 3D robot chef follows it **literally**
for the customers at the hatch. Arabic UI, single HTML file, three.js 0.160 from the import map.

## Build / test
- `sh build.sh` → `index.html` (concats `src/head.html body.html` + module script:
  `data engine levels sound view3d editor game unplug maker` then `boot();`).
- `node test/verify.js` — engine check of all 42 levels (reference solves, empty/start/bad programs fail, card limits).
- Browser tests (serve this folder on :8766 first: `python3 -m http.server 8766`):
  `node test/ui.js` plays all 42 levels through the real run loop (expects win + 3 stars),
  `node test/tut.js` real taps for the a1 lesson + coach and drag-and-drop,
  `node test/maker.js` maker → solve → share/QR → friend link → print kit PDF, `node test/touch.js` real touch drags via CDP (palette cards are touch-action:pan-x; a non-passive touchmove blocks scrolling while dragging),
  `node test/shots.js 390 844 p [name]` screenshots, `node test/preview.js` previews.
- `?dbg=1` exposes globals (Game, View, Ed, KE, LV, Maker, Unplug…). localStorage prefix `kitchen.`.

## Files
- `src/data.js` FOOD: ingredients, SVG icons, badges (w washed, c chopped, f fried, b baked, k boiled), 32 dishes, match/explain/frac.
- `src/engine.js` KE: deterministic tick engine. Notation: `t.X` take, `o.X.q` pour q quarter-cups, `w c f p b s st h z ps rv dm tk sh rs`,
  `N{…}` repeat, `?c{…}:{…}` if/else, `@c{…}` while, `F#` recipe call. Timed actions, shared exclusive stations, hand-off shelf,
  ticket claim per robot, deadlock/timeout detection; every shift must pass; stars = 1 + (cards ≤ parC) + (ticks ≤ parT), 1 if solution shown.
- `src/levels.js` 7 chapters / 42 levels: الترتيب، التكرار، الشرط، الوصفات، العمل الجماعي، صيد الأخطاء، مطبخ المدرسة (كسور الكوب، الإيقاع، الغليان والجبال).
- `src/view3d.js` View: toon kitchen diorama (pantry, sink, board, plates, stove/pot, oven, shelf, hatch with customers), robots with face screens.
- `src/editor.js` Cards/Ed/Drag: tap-to-insert at cursor, drag & drop, nested blocks, tabs per robot + per recipe.
- `src/game.js` screens, run/step loop, HUD, fail explanations, stars, lessons, hints, guide, coach tutorials (a1 b1 c1 d1 e1 e3 g3 g5).
- `src/unplug.js` «بلا شاشة»: printable kit (4 A4 pages: command cards, control cards, order tickets, rules), 6 family/class games,
  «حَكَم المطبخ» referee (random ticket, timer, reveal program, score).
- `src/maker.js` «صمّم تحدّياً»: cooks 1–2, up to 3 shifts × 8 orders from 27 plate dishes, toggles for repeat / if-while / recipe,
  card limit. Creator must solve it (sets star targets), then link `#k=<base64url JSON>` + QR (qrcode-generator from cdnjs).
  Friend links land straight in the kitchen and are kept under «تحدّيات وصلتك».

## Integration
- `hub_patch.py <nizal/src>` (edu_tab.ensure + hubpatch_lib.patch 'kt' → kitchen/), idempotent.
- Root `nizal/build.sh` copies to `deploy/kitchen/`; `pwa/sw.js` SHELL has `/kitchen/` (VER nizal-v36).
- Naming rule respected (no religious wording); re-grep before shipping.
