// عالم حلب: القلعة على تلّها والمدينة القديمة، والمهمات الخمس أماكن حقيقية تطير الكاميرا بينها
import * as THREE from 'three';
import { View } from '../siege/src/gfx/view.js';
import { clockTower, bimaristan, feastKhan, silkKhan, marker } from './landmarks.js';
import { initAudio, sfx, music, setSound, soundOn } from '../siege/src/ui/audio.js';

const $ = s => document.querySelector(s);
const EMBED = window.parent !== window; if (EMBED) document.documentElement.classList.add('rd-emb');
const S = (() => { try { return JSON.parse(localStorage.getItem('chamjam-aleppo-v1') || '{}'); } catch (e) { return {}; } })();
const cleared = new Set(S.cleared || []);
const siegeStars = +(localStorage.getItem('siege.stars') || 0);
const textileStars = +(localStorage.getItem('aleppo.patch.stars') || 0); // المهمة ٦ صارت «رقعة الحرير» (patch/)، النول محفوظ بـ loom/
// تقدّم الخريطة الموحدة أولاً (نفس الأصل): m.length = عدد المهام المخلّصة بالترتيب، m[i] = نجومها. بلا حفظ للخريطة نرجع لحفظ حلب.
// الفوز اللي صار جوّا العالم بتحفظه الخريطة بـ prov.ex (معلّق لحد ما يطلع اللاعب): بنضمّه هون حتى ما ترجع العلامة حمرا، وما منزّل نجمة أبداً
// وضع الفريق: الخريطة بتكتب prov.team.done = {رقم المهمة: نجوم} → كل المهام مفتوحة، واللي خلّصها الفريق خضرا وبتنعاد
const readMap = () => { try { const m = JSON.parse(localStorage.getItem('radaa.map.v1') || 'null'), pv = m && m.prov && m.prov['SYR-HL']; if (!pv) return [null, null];
  const team = pv.team && typeof pv.team === 'object' ? pv.team : null;
  if (team) { const a = []; for (const i in (team.done || {})) a[+i] = Math.max(1, +team.done[i] || 1); return [a, team]; }
  if (!Array.isArray(pv.m)) return [null, null]; const a = pv.m.slice(); for (const i in (pv.ex || {})) a[+i] = Math.max(+a[+i] || 0, +pv.ex[i] || 1); return [a, null]; } catch (e) { return [null, null]; } };
const [MAPM, TEAM] = readMap(), MAPSIG = JSON.stringify(readMap());
addEventListener('storage', e => { if (e.key === 'radaa.map.v1' && TEAM && JSON.stringify(readMap()) !== MAPSIG && pins.length && !leaving) location.reload(); }); // زميلك ربح مهمة
const starsOf = n => { const d = ORDER.indexOf(n); return MAPM ? (d >= 0 && MAPM[d] != null ? Math.max(1, +MAPM[d] || 0) : 0) : localStars(n); };
const localStars = n => n === 5 ? siegeStars : n === 6 ? textileStars : n === 7 ? +(localStorage.getItem('aleppo.oud.stars') || 0) : n === 8 ? +(localStorage.getItem('aleppo.souk.stars') || 0) : n === 9 ? +(localStorage.getItem('aleppo.bridge.stars') || 0) : cleared.has(n - 1) ? (n === 4 ? (S.stars || 3) : 3) : 0;

// الأماكن (إحداثيات العالم؛ أرض المدينة على ارتفاع −8 وساحة القلعة على 0)
const ALL_PLACES = [
  { n: 1, name: 'ساعة باب الفرج', icon: '🕰️', color: '#e8c27a', pos: [-30, -8, 18], make: clockTower, top: 15, cam: { dist: 24, pitch: .42, yaw: -.35 } },
  { n: 2, name: 'ليلة البيمارستان', icon: '🎶', color: '#7ffcf0', pos: [31, -8, 16], make: bimaristan, top: 6, cam: { dist: 20, pitch: .62, yaw: .45 } },
  { n: 3, name: 'مأدبة حلب الكبرى', icon: '🍲', color: '#ffb36a', pos: [27, -8, -24], make: feastKhan, top: 6, cam: { dist: 20, pitch: .6, yaw: .9 } },
  { n: 4, name: 'روبوت القلعة', icon: '🤖', color: '#9fd8ff', pos: [-8, -8, 22], top: 7, cam: { dist: 24, pitch: .4, yaw: -.45 } },
  { n: 8, name: 'سباق السوق', icon: '🏁', color: '#7ffcff', pos: [27, -8, -24], make: feastKhan, top: 6, cam: { dist: 20, pitch: .6, yaw: .9 } },
  { n: 9, name: 'الإنقاذ بالخيط', icon: '🧵', color: '#ffd36b', pos: [31, -8, 16], make: bimaristan, top: 6, cam: { dist: 20, pitch: .62, yaw: .45 } },
  { n: 7, name: 'قدود العود', icon: '🎶', color: '#7ffcf0', pos: [31, -8, 16], make: bimaristan, top: 6, cam: { dist: 20, pitch: .62, yaw: .45 } },
  { n: 6, name: 'رقعة الحرير', icon: '🧩', color: '#f2b632', pos: [-30, -8, -22], make: silkKhan, top: 6, cam: { dist: 20, pitch: .55, yaw: -.8 } },
  { n: 5, name: 'حصار العقول', icon: '⚔️', color: '#ff7a6a', pos: [0, 0, -1], top: 5, cam: { dist: 30, pitch: .78, yaw: 0 } }
];
/* المستخدم (2026-12-20): الساعة والبيمارستان والمأدبة انشالت من العالم (الملفات باقية). الباقي مرقّم من جديد 1..3 */
const OFF = [1, 2, 3, 4, 7, 9], ORDER = [5, 6, 8]; // الإنقاذ بالخيط (9) انشال بطلب المستخدم، ملفاته محفوظة
const PLACES = ALL_PLACES.filter(p => !OFF.includes(p.n)); PLACES.forEach(p => p.d = ORDER.indexOf(p.n) + 1);
const dOf = n => ORDER.indexOf(n) + 1;
const view = new View($('#cv'), { lim: { x: 60, z: 55, dist: 130 }, clear: PLACES.filter(p => p.make).map(p => ({ x: p.pos[0], z: p.pos[2], r: 6 })) });
window.__hub = { view };
view.grid.visible = false; view.hero.visible = true;
const marks = [];
for (const p of PLACES) {
  if (p.make) { const g = p.make(); g.position.set(...p.pos); g.lookAt(0, p.pos[1], 0); view.scene.add(g); p.obj = g; }
  const m = marker(p.d, p.icon, p.color, starsOf(p.n)); m.position.set(p.pos[0], p.pos[1] + p.top, p.pos[2]); view.scene.add(m); p.mark = m; marks.push(m.userData.sp);
  m.userData.ring.position.y = -p.top + .08;
}
const done = PLACES.filter(p => starsOf(p.n) > 0).length;
const allDone = done === PLACES.length;
$('#status').innerHTML = `<i class="dot ${allDone ? 'g' : 'r'}"></i>حلب · ${done}/${PLACES.length}`;
for (const p of PLACES) p.mark.userData.sp.visible = false; // الدبابيس صارت HTML مثل عالم دمشق
const layer = $('#layer');
const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const pinPt = p => new THREE.Vector3(p.pos[0], p.pos[1] + p.top, p.pos[2]);

// الكاميرا: نختار المسافة بحيث تقع العلامات الخمس بين الشريط العلوي والبطاقة السفلية، مهما كان حجم الشاشة واتجاهها
function fitCam() {
  const r = view.canvas.getBoundingClientRect(), w = r.width || innerWidth, hh = r.height || innerHeight, P = hh > w;
  const cam = view.cam.clone(); cam.aspect = w / hh; cam.fov = P ? 54 : 40; cam.updateProjectionMatrix();
  const yaw = P ? -1.45 : 0, pitch = P ? .8 : (hh < 560 ? .6 : .34), pts = PLACES.map(pinPt);
  // البطاقة السفلية الحقيقية (مرفوعة 62px جوّا الخريطة، وبطاقة «حلب خضراء» فيها صف أزرار): ما نحط علامة تحتها
  const card = document.querySelector('.hub-card'), cr = card && card.getBoundingClientRect(), sideCard = cr && cr.width < w * .45 && cr.top - r.top < hh * .6;
  const cardTop = cr && !sideCard ? cr.top - r.top : hh;
  // +60: اسم العلامة تحت النقطة لازم كمان يضل فوق البطاقة؛ بطاقة جانبية (العرض القصير) = هامش جانبي بعرضها
  const top = (hh < 560 ? 56 : 80) + 30, bot = Math.max((hh < 560 ? 74 : 96) + 10, hh - cardTop + 78), side = 64;
  const sideL = sideCard && cr.left - r.left < w / 2 ? Math.max(side, cr.right - r.left + 80) : side, sideR = sideCard && cr.left - r.left >= w / 2 ? Math.max(side, r.right - cr.left + 80) : side;
  const yTop = 1 - 2 * top / hh, yBot = -1 + 2 * bot / hh, xL = -1 + 2 * sideL / w, xR = 1 - 2 * sideR / w;
  const c = { tx: 0, tz: 0, ty: -6, dist: 60, yaw, pitch };
  const place = () => { const y = Math.sin(pitch) * c.dist, hz = Math.cos(pitch) * c.dist; cam.position.set(c.tx + Math.sin(yaw) * hz, y + c.ty + .8, c.tz + Math.cos(yaw) * hz); cam.lookAt(c.tx, c.ty, c.tz); cam.updateMatrixWorld(); };
  const bb = () => { place(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; pts.forEach(p => { const q = p.clone().project(cam); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }); return { x0, x1, y0, y1 }; };
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  for (c.dist = 75; c.dist < 400; c.dist += 4) {
    for (let k = 0; k < 6; k++) { // توسيط العلامات في المساحة المتاحة
      const b = bb(), halfH = Math.tan(cam.fov * Math.PI / 360) * c.dist, halfW = halfH * cam.aspect;
      const dx = (b.x0 + b.x1) / 2 - (xL + xR) / 2, dy = (b.y0 + b.y1) / 2 - (yTop + yBot) / 2;
      c.tx += right.x * dx * halfW + fwd.x * dy * halfH / Math.sin(pitch); c.tz += right.z * dx * halfW + fwd.z * dy * halfH / Math.sin(pitch);
    }
    const b = bb(); if (b.x1 - b.x0 <= xR - xL && b.y1 - b.y0 <= yTop - yBot) break;
  }
  return c;
}
function overview() { Object.assign(view.camT, fitCam()); view.lim.dist = Math.max(130, view.camT.dist * 1.2); view.scene.fog.near = Math.max(90, view.camT.dist * .9); view.scene.fog.far = Math.max(360, view.camT.dist * 3.2); }
view.scene.fog.near = 90; view.scene.fog.far = 360;
// ليل دمشق: سماء زرقاء ونجوم، ضوء قمر بارد، مدينة رمادية بنوافذ قليلة مضاءة تزيد مع التقدّم
{
  const base = view.frame.bind(view), lit = done / PLACES.length;
  view.skyU.blue.value = 1; view.nightT = view.night = 1;
  view.world.houseMat.color.set('#a3aec8'); view.world.houseMat.emissive.set('#ffc070');
  { /* نوافذ قليلة مضاءة في البداية، وتزيد مع كل مهمة تنجزها */
    const old = view.world.houseMat.emissiveMap, cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, 256, 256); const n = 2 + Math.round(lit * 12), cells = [...Array(16).keys()].sort((a, b) => ((a * 7 + 3) % 16) - ((b * 7 + 3) % 16)).slice(0, n);
    cells.forEach(i => { const r = i >> 2, k = i & 3; x.fillStyle = `hsl(${34 + (i * 5) % 10},95%,62%)`; x.beginPath(); x.roundRect(k * 64 + 24, r * 64 + 20, 16, 26, [8, 8, 1, 1]); x.fill(); });
    const tx = new THREE.CanvasTexture(cv); if (old) { tx.wrapS = old.wrapS; tx.wrapT = old.wrapT; tx.repeat.copy(old.repeat); tx.colorSpace = old.colorSpace; }
    view.world.houseMat.emissiveMap = tx; view.world.houseMat.needsUpdate = true;
  }
  /* حجر حلب الكلسي بالليل: نزيل البرتقالي عن المدينة والتل (بدون لمس الفوانيس والمعالم) */
  const seen = new Set(), hsl = {};
  view.world.root.traverse(o => { const ms = o.material ? [].concat(o.material) : []; ms.forEach(m => { if (seen.has(m) || !m.color || m === view.world.houseMat) return; seen.add(m); if (m.emissiveIntensity > .5 && m.emissive && m.emissive.getHex()) return; m.color.getHSL(hsl); m.color.setHSL(.6, hsl.s * .25, Math.min(.7, hsl.l * .9)); }); });
  view.renderer.toneMappingExposure = Math.min(view.renderer.toneMappingExposure || 1, 1);
  view.frame = (dt, a) => {
    base(dt, a);
    view.sun.color.set('#a8bcff'); view.sun.intensity = 1.25;
    view.hemi.color.set('#6a84c8'); view.hemi.groundColor.set('#141a2c'); view.hemi.intensity = .6;
    view.scene.fog.color.set('#0a1020');
    view.world.houseMat.emissiveIntensity = 1.6;
  };
}

// الخريطة: دبابيس مرقّمة (أحمر = متاحة، أخضر = منجزة) وبطاقة سفلية
let pins = [], leaving = false;
// ترتيب إجباري: 1 ← 2 ← … ← 6. العلامة التالية حمراء والباقي مقفل (‎?all للتجربة فقط)
const ALL = /[?&]all\b/.test(location.search) || !!TEAM; /* الترتيب الإجباري هو الأصل؛ ‎?all للتجربة فقط */
const nextN = () => { for (const n of ORDER) if (!starsOf(n)) return n; return 0; };
function hub() {
  layer.innerHTML = ''; overview();
  pins = PLACES.map(p => {
    const s = starsOf(p.n), st = s ? 'done' : (p.n === nextN() || ALL) ? 'open' : 'locked';
    const pin = h('button', 'pin ' + st + (p.n === nextN() ? ' cur' : ''), `<span class="pin-dot">${s ? '✓' : st === 'locked' ? '🔒' : p.d}</span><span class="pin-lbl">${p.name}${s ? ' <em>' + '★'.repeat(s) + '</em>' : ''}</span>`);
    pin.onclick = () => { if (st !== 'locked') return enter(p); sfx('click'); const nx = pins[PLACES.findIndex(q => q.n === nextN())]; if (nx) { nx[0].classList.remove('nudge'); void nx[0].offsetWidth; nx[0].classList.add('nudge'); } }; layer.append(pin); return [pin, pinPt(p)];
  });
  layer.append(allDone ?h('div', 'hub-card good', '<h3>🟢 حلب خضراء</h3><p>عقلك حرّر القلعة كلها</p><div class="hc-btns">' + (EMBED ? '<button class="next" id="toMap">التالي</button>' : '') + '<button class="again" id="replay">↺ العب حلب من جديد</button></div>') : h('div', 'hub-card', '<p>اكبس ع العلامة اللي عم تلمع ☀️</p>'));
  overview(); focusNext(); // بعد ما تنحط البطاقة: الكاميرا بتقيسها
  if ($('#replay')) $('#replay').onclick = () => { sfx('click'); // بنضل بعالم حلب: كل العلامات مفتوحة وبتلمع، اختار أي لعبة
    const c = layer.querySelector('.hub-card'); c.className = 'hub-card'; c.innerHTML = '<p>اختار أي لعبة والعبها من جديد ☀️</p>';
    layer.querySelectorAll('.pin.done').forEach(e => e.classList.add('replay')); overview(); };
  if ($('#toMap')) $('#toMap').onclick = () => { sfx('click'); $('#syria').onclick(); }; // بعد ٤/٤: الخريطة بتعطي بطاقات الاكتشاف وبتحرّر حلب
}
// بعد نظرة عامة قصيرة، الكاميرا بتنزلق للعلامة الجاية وبتقرّب عليها (مثل عالم حماة)
let focusT = 0;
function focusNext() {
  clearTimeout(focusT); const p = PLACES.find(q => q.n === nextN()); if (!p) return;
  focusT = setTimeout(() => { if (leaving) return; const c = view.camT, k = .25; Object.assign(c, { tx: c.tx + (p.pos[0] - c.tx) * k, tz: c.tz + (p.pos[2] - c.tz) * k, ty: c.ty + (p.pos[1] + p.top * .3 - c.ty) * k, dist: c.dist }); }, 900); // ميلان خفيف بس: كل العلامات بتضل جوّا الشاشة
}
function enter(p) {
  if (leaving) return; leaving = true; initAudio(); sfx('phase');
  sessionStorage.setItem('aleppo.fromWorld', '1');
  const go = p.n === 5 ? 'siege/index.html' : p.n === 6 ? 'patch/index.html' : p.n === 7 ? 'oud/index.html' : p.n === 8 ? 'souk/index.html' : p.n === 9 ? 'bridge/index.html' : 'missions.html#m' + p.n;
  Object.assign(view.camT, { tx: p.pos[0], tz: p.pos[2], ty: p.pos[1] + p.top * .45, dist: p.cam.dist * (view.portrait ? 1.3 : .9), pitch: p.cam.pitch, yaw: p.cam.yaw });
  layer.querySelectorAll('.pin').forEach(e => e.style.opacity = e === pins[PLACES.indexOf(p)][0] ? 1 : 0);
  setTimeout(() => { location.href = go; }, 1100);
}
addEventListener('pageshow', e => { if (e.persisted) { leaving = false; hub(); } });
function projectPins() {
  const r = view.canvas.getBoundingClientRect();
  for (const [el, p] of pins) {
    const q = p.clone().project(view.cam), x = (q.x + 1) / 2 * r.width, y = (1 - q.y) / 2 * r.height;
    el.style.transform = `translate(${x}px, ${y}px)`; el.style.display = q.z > 1 ? 'none' : '';
    // اسم العلامة ما بيطلع برّا الشاشة: بنزيحه لجوّا، وإذا ما في محل تحت النقطة بنحطّه فوقها
    const lb = el.lastChild, dot = el.firstChild; if (!lb || q.z > 1) continue;
    const lw = lb.offsetWidth, lh = lb.offsetHeight, dh = dot.offsetHeight, top = y - 26 + dh + 4;
    const onScr = x > 0 && x < r.width && y > 0 && y < r.height;
    const dx = onScr ? Math.max(6 + lw / 2 - x, Math.min(0, r.width - 6 - lw / 2 - x)) : 0, dy = onScr && top + lh > r.height - 4 ? -(lh + dh + 8) : 0;
    lb.style.transform = dx || dy ? `translate(${dx}px, ${dy}px)` : '';
  }
}

// القصة (أول دخول فقط): نفس قصة اللعبة
function story() {
  view.camS = { tx: -40, tz: 60, ty: 10, dist: 150, pitch: .25, yaw: -.6 };
  Object.assign(view.camT, { tx: 0, tz: 0, ty: -2, dist: 60, pitch: .35, yaw: .2 });
  // القصة العامة (2034/2044) بتحكيها الخريطة مرة وحدة؛ هون بس سطور حلب اللي بتكمّل الحكاية
  const general = [
    ['2034', 'بنت سوريا «سيلك لينك»: ضوء يجري في ألياف زجاج ويصلها بالعالم. فجأة أطفأه فيروس اسمه «زيرو».'],
    ['2044', 'عشر سنين والبشر نسيوا كيف يفكّرون. عقلك آخر عقل بشري يعمل.']
  ];
  const own = [
    ['حلب', 'الضوء اللي رجّعته بإدلب مشي بالكابل لحد حلب… ووقف عند القلعة. هون مركز تبديل سيلك لينك، وزيرو قاعد فيه.'],
    ['حلب', 'زيرو حاصر القلعة، ومزّق قماش الخان، وقطع جسور السوق. فكّها وحدة وحدة، والكابل بيكمل لحماة.']
  ];
  const lines = localStorage.getItem('radaa.introSeen') === '1' ? own : [...general, ...own];
  try { localStorage.setItem('radaa.introSeen', '1'); } catch (e) { }
  let i = 0;
  const card = h('div', 'story-card'), title = h('div', 'story-title'), text = h('p'), next = h('button', 'cta', 'التالي'), skip = h('button', 'skip', 'تخطَّ');
  card.append(title, text, next, skip); layer.append(card);
  const show = () => { title.textContent = lines[i][0]; text.textContent = lines[i][1]; next.textContent = i < lines.length - 1 ? 'التالي' : 'شغّل عقلك'; card.classList.remove('in'); void card.offsetWidth; card.classList.add('in'); };
  const go = () => { localStorage.setItem('aleppo.seenStory', '1'); hub(); };
  next.onclick = () => { initAudio(); sfx('click'); if (++i >= lines.length) go(); else show(); };
  skip.onclick = go; show();
}

$('#syria').hidden = !EMBED;
$('#syria').onclick = () => { try { parent.postMessage({ type: 'radaa:back', game: 'aleppo', governorate: 'aleppo' }, '*'); } catch (e) { } };
$('#snd').onclick = () => { initAudio(); setSound(!soundOn()); $('#snd').textContent = soundOn() ? '🔊' : '🔇'; };

// النقر على المبنى نفسه يدخل المهمة أيضاً
const ray = new THREE.Raycaster();
view.onTap = e => {
  initAudio(); music('calm'); if (!pins.length) return;
  const r = view.canvas.getBoundingClientRect(), v = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(v, view.cam);
  const hit = ray.intersectObjects(PLACES.filter(p => p.obj).map(p => p.obj), true)[0];
  if (hit) { const p = PLACES.find(p => p.obj && isChild(hit.object, p.obj)); if (p) enter(p); }
};
const isChild = (o, root) => { while (o) { if (o === root) return true; o = o.parent; } return false; };

// الحلقة
let last = performance.now(), t = 0;
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
  for (const p of PLACES) {
    if (p.obj && p.obj.userData.tick) p.obj.userData.tick(t);
        p.mark.userData.ring.material.opacity = .45 + Math.sin(t * 4 + p.n) * .3; p.mark.userData.ring.scale.setScalar(1 + (t * .8 + p.n * .2) % 1 * .6);
    if (p.obj && p.obj.userData.steam && Math.random() < .25) { const q = p.obj.userData.steam[(Math.random() * 3) | 0].clone(); p.obj.localToWorld(q); view.fx.steam(q); }
  }
  view.frame(dt); projectPins();
  requestAnimationFrame(loop);
}
let dragging = false; view.canvas.addEventListener('pointerdown', () => dragging = true); addEventListener('pointerup', () => dragging = false);
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { const P = view.portrait; view.resize(); if (pins.length && !leaving) { overview(); focusNext(); } }, 120); });
if (localStorage.getItem('aleppo.seenStory')) { hub(); view.camS = { ...view.camT, dist: view.camT.dist * 1.6, pitch: 1.1 }; } else story();
$('#loading').hidden = true;
window.__hub.hub = hub;
requestAnimationFrame(loop);
window.ready = true;
// تحديث ذاتي للرابط
setInterval(async () => { try { const r = await fetch('siege/version.txt?' + Date.now(), { cache: 'no-store' }); const v = (await r.text()).trim(); if (!window.__ver) window.__ver = v; else if (v !== window.__ver) location.reload(); } catch (e) { } }, 60000);
