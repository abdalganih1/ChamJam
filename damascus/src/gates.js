// المهمة الأخيرة: أبواب دمشق السبعة (نسخ زمنية + برمجة متوازية)
// زيرو عطّل منظومات الطاقة عند الأبواب السبعة، ولا تعود إلا إذا تفعّلت كلها في اللحظة نفسها.
// اللاعب وحيد: كل جولة (30 ثانية) تُسجَّل حركته، وفي الجولة التالية تعيدها نسخة منه بالضبط.
// بعد 7 جولات تقف 7 نسخ على 7 أبواب عند الثانية 30.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { sfx, setMusic } from './audio.js';
import { h } from './ui.js';
import { zero, abilityBar } from './radaa.js';
import * as TX from './textures.js';

const DT_REC = 0.1, SPEED = 13, FF = 16, PAD_R = 6, BODY_R = 1.4, REWIND_T = 1.4;
// أربع مراحل: كل مرحلة تضيف شيئاً واحداً فقط
// الأعداد الثنائية (اختيار المستخدم 2026-12-21): كل باب = خانة ثنائية (1، 2، 4، 8 …) بترتيب gates،
// وزيرو يطلب رقماً N: تقف نسخك على الأبواب التي مجموعها N، فتُكتب N بالثنائي (باب مشغول = 1، فاضي = 0).
const LEVELS = [
  { gates: ['sharqi', 'jabiya', 'saghir'], N: 4, T: 15, drones: [], shields: [] },
  { gates: ['sharqi', 'jabiya', 'saghir'], N: 5, T: 15, drones: [], shields: [] },
  { gates: ['sharqi', 'touma', 'faradis', 'jabiya', 'saghir'], N: 13, T: 18, drones: [0], shields: [] },
  { gates: ['sharqi', 'touma', 'salam', 'faradis', 'jabiya', 'saghir', 'kisan'], N: 44, T: 22, drones: [0, 1], shields: [] }
];
const bin = (n, w) => n.toString(2).padStart(w, '0');
const A = 60, B = 34;                       // نصفا قطر السور البيضوي (شرق-غرب، شمال-جنوب)
const ORIGIN = new THREE.Vector3(-3000, -600, 3000); // المجسم معزول بعيداً عن المدينة
// الأبواب بترتيبها الحقيقي حول السور (الزاوية: 0 = الشرق، 90 = الشمال)
const GATES = [
  { id: 'sharqi', name: 'باب شرقي', a: 0 },
  { id: 'touma', name: 'باب توما', a: 38, shield: 0 },
  { id: 'salam', name: 'باب السلام', a: 72 },
  { id: 'faradis', name: 'باب الفراديس', a: 100 },
  { id: 'jabiya', name: 'باب الجابية', a: 186 },
  { id: 'saghir', name: 'باب الصغير', a: 252 },
  { id: 'kisan', name: 'باب كيسان', a: 302, shield: 1 }
];
// لوحتا ضغط: من يقف عليهما يفتح درع باب محمي
const PLATES = [{ x: -30, z: 12, opens: 'touma' }, { x: 28, z: -16, opens: 'kisan' }];
const SHIELD_R = 9;
const START = new THREE.Vector2(-6, 2);     // أمام الجامع الأموي
// دوريات زيرو (دالة زمنية حتمية)
const DRONES = [
  t => [Math.sin(t * 0.55) * 40, 4],                                       // على الشارع المستقيم
  t => [-6 + Math.cos(t * 0.7) * 19, -9 + Math.sin(t * 0.7) * 6],           // حول الجامع (شمال الشارع)
  t => [36 + Math.sin(t * 0.9 + 1) * 6, Math.cos(t * 0.45) * 22]            // قرب الشرق
];

const gatePos = (g, k = 0.9) => new THREE.Vector2(Math.cos(g.a * Math.PI / 180) * A * k, -Math.sin(g.a * Math.PI / 180) * B * k);

export function startGates(ctx) {
  const { E, W, hud, complete } = ctx;
  const saved = { hemi: W.hemi.intensity, moon: W.moonL.intensity, fog: E.scene.fog.density };
  W.hemi.intensity = 0.5; W.moonL.intensity = 0.2; E.scene.fog.density = 0.0015;
  const portrait = () => innerWidth < innerHeight;

  // ---------- المجسم ----------
  const root = new THREE.Group(); root.position.copy(ORIGIN); E.scene.add(root);
  // خلفية داكنة تخفي العالم البعيد حول المجسم
  root.add(new THREE.Mesh(new THREE.SphereGeometry(420, 24, 16), new THREE.MeshBasicMaterial({ color: 0x06080f, side: THREE.BackSide, fog: false })));
  const model = new THREE.Group(); root.add(model);          // يدور 90° بالطول
  const add = (p, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; p.add(m); return m; };
  const woodM = new THREE.MeshStandardMaterial({ color: 0x3a2214, roughness: 0.6 });
  const groundM = new THREE.MeshStandardMaterial({ map: TX.stone([10, 6]), color: 0x8f8068, roughness: 1 });
  const wallM = new THREE.MeshStandardMaterial({ map: TX.ablaq([20, 1]), color: 0xd8c7a6, roughness: 0.85 });
  const houseM = new THREE.MeshStandardMaterial({ color: 0xa8977a, roughness: 0.95 });
  const domeM = new THREE.MeshStandardMaterial({ color: 0x4a7aa8, roughness: 0.5, metalness: 0.2 });
  // قاعدة المجسم
  const table = add(model, new THREE.CylinderGeometry(A + 16, A + 18, 4, 64), woodM, 0, -2, 0); table.scale.z = (B + 16) / (A + 16);
  const plate = add(model, new THREE.CylinderGeometry(A + 12, A + 12, 0.6, 64), groundM, 0, 0.3, 0); plate.scale.z = (B + 12) / (A + 12);
  // نهر بردى شمال السور
  const river = new THREE.CatmullRomCurve3([[-A - 10, 0, -B - 4], [-20, 0, -B - 6], [10, 0, -B - 3], [A + 10, 0, -B - 7]].map(p => new THREE.Vector3(...p)));
  add(model, new THREE.TubeGeometry(river, 60, 1.6, 6), new THREE.MeshStandardMaterial({ color: 0x1d5f8a, emissive: 0x1d6fa0, emissiveIntensity: 0.6 }), 0, 0.4, 0).scale.y = 0.2;
  // السور: قطع على محيط القطع الناقص مع فتحات عند الأبواب
  const seg = 120;
  for (let i = 0; i < seg; i++) {
    const a0 = i / seg * Math.PI * 2, a1 = (i + 1) / seg * Math.PI * 2, am = (a0 + a1) / 2;
    const deg = (am * 180 / Math.PI + 360) % 360;
    if (GATES.some(g => Math.abs(((deg - g.a + 540) % 360) - 180) < 3.2)) continue;
    const p0 = new THREE.Vector2(Math.cos(a0) * A, -Math.sin(a0) * B), p1 = new THREE.Vector2(Math.cos(a1) * A, -Math.sin(a1) * B);
    const len = p0.distanceTo(p1) + 0.2;
    const w = add(model, new THREE.BoxGeometry(len, 3.2, 1.3), wallM, (p0.x + p1.x) / 2, 2.2, (p0.y + p1.y) / 2);
    w.rotation.y = -Math.atan2(p1.y - p0.y, p1.x - p0.x);
    if (i % 4 === 0) add(model, new THREE.BoxGeometry(2.2, 4.4, 2.2), wallM, p0.x, 2.8, p0.y);
  }
  // البيوت (مثبّتة كنسخ متعددة)
  const houses = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), houseM, 900);
  const dm = new THREE.Object3D(); let hc = 0;
  for (let k = 0; k < 4000 && hc < 900; k++) {
    const x = (Math.random() * 2 - 1) * A * 0.92, z = (Math.random() * 2 - 1) * B * 0.9;
    if ((x / (A - 4)) ** 2 + (z / (B - 4)) ** 2 > 1) continue;
    if (Math.abs(z - 4) < 2.2) continue;                                   // الشارع المستقيم
    if (x > -22 && x < 10 && z > -14 && z < 0.5) continue;                 // الجامع الأموي
    if (GATES.some(g => gatePos(g, 0.86).distanceTo(new THREE.Vector2(x, z)) < 6)) continue;
    if (PLATES.some(p => Math.hypot(p.x - x, p.z - z) < 4)) continue;
    const s = 1.2 + Math.random() * 1.6, hh = 1 + Math.random() * 1.8;
    dm.position.set(x, 0.6 + hh / 2, z); dm.scale.set(s, hh, s * (0.7 + Math.random() * 0.6)); dm.rotation.y = Math.random() * 0.3; dm.updateMatrix();
    houses.setMatrixAt(hc++, dm.matrix);
  }
  houses.count = hc; houses.castShadow = true; houses.receiveShadow = true; model.add(houses);
  // الجامع الأموي المصغّر
  const um = new THREE.Group(); um.position.set(-6, 0.6, -7); model.add(um);
  add(um, new THREE.BoxGeometry(30, 0.4, 13), new THREE.MeshStandardMaterial({ color: 0x9c9384 }), 0, 0.2, 0);
  add(um, new THREE.BoxGeometry(30, 3.2, 4.5), wallM, 0, 1.6, -4.3);
  add(um, new THREE.SphereGeometry(2.4, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), domeM, 0, 3.2, -4.3);
  [[13.5, -5.5], [-13.5, -5.5], [0, 5.8]].forEach(([x, z]) => { add(um, new THREE.CylinderGeometry(0.55, 0.7, 7, 8), wallM, x, 3.5, z); add(um, new THREE.ConeGeometry(0.7, 1.6, 8), domeM, x, 7.8, z); });
  // الشارع المستقيم: خط ضوء خافت
  add(model, new THREE.BoxGeometry(A * 1.8, 0.05, 1.6), new THREE.MeshStandardMaterial({ color: 0x6b5a40, emissive: 0xffb060, emissiveIntensity: 0.15 }), 0, 0.65, 4);

  // الأبواب: برج + قوس + لوحة طاقة + اسم + شعاع
  const padM = [], beams = [], shields = {}, labels = [], arrows = [], pads = [];
  GATES.forEach((g, i) => {
    const gp = gatePos(g, 1), pp = gatePos(g, 0.9);
    const ang = -Math.atan2(-Math.sin(g.a * Math.PI / 180) * B, Math.cos(g.a * Math.PI / 180) * A);
    const tw = new THREE.Group(); tw.position.set(gp.x, 0.6, gp.y); tw.rotation.y = ang + Math.PI / 2; model.add(tw);
    add(tw, new THREE.BoxGeometry(2.4, 6, 2.6), wallM, -3.2, 3, 0); add(tw, new THREE.BoxGeometry(2.4, 6, 2.6), wallM, 3.2, 3, 0);
    add(tw, new THREE.TorusGeometry(2.2, 0.6, 6, 12, Math.PI), wallM, 0, 4, 0);
    const m = new THREE.MeshStandardMaterial({ color: 0x222, emissive: 0xffc04a, emissiveIntensity: 0.15 });
    padM.push(m);
    add(model, new THREE.CylinderGeometry(PAD_R, PAD_R, 0.3, 28), m, pp.x, 0.75, pp.y);
    const beam = add(model, new THREE.CylinderGeometry(1.2, 1.2, 60, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0x9fffc8, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }), pp.x, 30, pp.y);
    beams.push(beam);
    const arrow = add(model, new THREE.ConeGeometry(2.8, 5.5, 4), new THREE.MeshBasicMaterial({ color: 0xffd76a }), pp.x, 11, pp.y); arrow.rotation.x = Math.PI; arrows.push(arrow);
    pads.push(model.children[model.children.length - 3]);
    const el = h('div', { class: 'gt-gate' }, g.name); const lo = new CSS2DObject(el); lo.position.set(gp.x * 1.12, 7, gp.y * 1.15); model.add(lo); labels.push({ el, lo });
    if (g.shield != null) {
      const sm = new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
      const sh = add(model, new THREE.SphereGeometry(SHIELD_R, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), sm, pp.x, 0.6, pp.y);
      sh.castShadow = false; shields[g.id] = { mesh: sh, mat: sm, pos: pp, open: false };
      const le = h('div', {}, h('span', { class: 'gt-lock' }, '🔒')); const llo = new CSS2DObject(le);
      llo.position.set(pp.x * 0.9, 2, pp.y * 0.9); model.add(llo); // جوّا الدرع، بعيد عن اسم الباب
      shields[g.id].chip = { el: le, lo: llo, in: le.firstChild };
    }
  });
  // لوحات الضغط وخيط ضوء يصلها بالباب الذي تفتحه
  const plateM = PLATES.map(p => {
    const m = new THREE.MeshStandardMaterial({ color: 0x111, emissive: 0x4aa3ff, emissiveIntensity: 0.4 });
    add(model, new THREE.BoxGeometry(5.2, 0.5, 5.2), m, p.x, 0.8, p.z);
    const gp = gatePos(GATES.find(g => g.id === p.opens), 0.9);
    const mid = new THREE.Vector3((p.x + gp.x) / 2, 7, (p.z + gp.y) / 2);
    const c = new THREE.QuadraticBezierCurve3(new THREE.Vector3(p.x, 0.9, p.z), mid, new THREE.Vector3(gp.x, 0.9, gp.y));
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(c.getPoints(40)), new THREE.LineDashedMaterial({ color: 0x4aa3ff, dashSize: 1.2, gapSize: 0.8, transparent: true, opacity: 0.8 }));
    line.computeLineDistances(); model.add(line);
    const ce = h('div', {}, h('span', { class: 'gt-rule', style: 'display:inline-block; position:relative; top:22px' }, '👥 هون = 🔓')); const clo = new CSS2DObject(ce); clo.position.set(p.x, 0.9, p.z); model.add(clo);
    return { m, mesh: model.children[model.children.length - 3], line, opens: p.opens, chip: { el: ce, lo: clo, in: ce.firstChild } };
  });
  // درونات زيرو
  const droneM = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2a1a, emissiveIntensity: 1.6, flatShading: true });
  const drones = DRONES.map(() => { const g = new THREE.Group(); add(g, new THREE.OctahedronGeometry(1.4, 0), droneM, 0, 0, 0); const r = add(g, new THREE.TorusGeometry(2.2, 0.12, 6, 24), new THREE.MeshBasicMaterial({ color: 0xff3b30 }), 0, 0, 0); r.rotation.x = Math.PI / 2; model.add(g); return g; });
  // اللاعب ونسخه
  const mkBody = (color, op) => {
    const g = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.8, transparent: op < 1, opacity: op });
    add(g, new THREE.CylinderGeometry(0.7, 0.9, 2.2, 12), m, 0, 1.7, 0); add(g, new THREE.SphereGeometry(0.65, 12, 10), m, 0, 3.3, 0);
    add(g, new THREE.TorusGeometry(1.3, 0.12, 6, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op }), 0, 0.75, 0).rotation.x = Math.PI / 2;
    g.scale.setScalar(2.8); model.add(g); return g;
  };
  const me = mkBody(0x7dd3ff, 1);
  const lamp = new THREE.PointLight(0x9fd3ff, 25, 16, 1.8); lamp.position.y = 5; me.add(lamp);
  const targetMark = add(model, new THREE.RingGeometry(1.2, 1.6, 24), new THREE.MeshBasicMaterial({ color: 0x9fd3ff, transparent: true, opacity: 0.7, side: THREE.DoubleSide }), 0, 0.8, 0);
  targetMark.rotation.x = -Math.PI / 2; targetMark.visible = false;
  const fillL = new THREE.PointLight(0xffd8a0, 260, 220, 1.1); fillL.position.set(0, 60, 30); model.add(fillL);

  // يد تلمّح لأول حركة
  const handEl = h('div', {}, h('span', { class: 'gt-hand' }, '👆')); const hand = new CSS2DObject(handEl); hand.visible = false; model.add(hand);
  const chime = (k) => sfx('ok', 0.5, 1 + k * 0.12);

  // ---------- الواجهة ----------
  const ui = h('div', { class: 'hud gt-hud' },
    h('div', { class: 'hud-top' },
      h('div', { class: 'gt-meta' }, h('div', { class: 'gt-round', id: 'round' }, ''), h('div', { class: 'gt-bin', id: 'dots' })),
      h('div', { class: 'gt-clock', html: '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" class="ck-bg"/><circle cx="50" cy="50" r="44" class="ck-fg" id="ckFg"/></svg><b id="time">15</b>' })),
    h('div', { class: 'gt-rewind hidden', id: 'rewind' }, '⏪'),
    h('div', { class: 'banner hidden', id: 'banner' }),
    h('div', { class: 'gt-bottom' }, h('button', { class: 'gt-undo hidden', id: 'undo' }, '↶')),
    h('div', { class: 'center-start', id: 'startBox' },
      h('div', { class: 'brief' },
        h('h2', {}, 'أبواب دمشق السبعة'),
        h('p', {}, 'كل باب إلو رقم. وقّف نسخك على أبواب مجموعها رقم زيرو.'),
        h('div', { class: 'chips' }, h('span', {}, '🔢 1 · 2 · 4 · 8'), h('span', {}, '⏪ الزمن بيرجع'), h('span', {}, '👥 نسختك بتساعدك')),
        h('button', { class: 'cta', id: 'goBtn' }, '▶ يلا'))));
  hud.append(ui);
  const $ = id => ui.querySelector('#' + id);
  function banner(text, cls = '', dur = 1.6) { const b = $('banner'); b.className = 'banner ' + cls; b.textContent = text; clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.add('hidden'), dur * 1000); }
  // شارات الأدوات تنتظر حتى تخلص قاعدة المرحلة (ما تغطّيها)، وبتطلع وحدة ورا التانية
  let ruleUntil = 0;
  function toolBanner(text, cls, dur) { const now = performance.now(), at = Math.max(now, ruleUntil); ruleUntil = at + dur * 1000; if (at > now) setTimeout(() => { if (S.phase !== 'done') banner(text, cls, dur); }, at - now); else banner(text, cls, dur); }

  // ---------- الحالة ----------
  let LV = 0, cfg = LEVELS[0], active = [];          // active = فهارس أبواب المرحلة
  const clones = [];
  const S = { round: 0, t: 0, phase: 'ready', pos: START.clone(), target: null, rec: [], fails: 0, stun: 0, rw: 0, tapped: false };
  const claimed = () => clones.map(c => c.gate);

  // ---------- أدوات الحقيبة ----------
  // حجر القلعة: يتلقّى ضربة درون واحدة كل جولة. الخطوة الصامتة: تُظهر مجال رؤية الدرونات ومسارها.
  // المتحكّم المنطقي: روبوت ينتظر على اللوحة الزرقاء طول الجولة. خوارزمية السوق: ترسم أقصر طريق لأقرب باب فاضي.
  const helpers = [];   // روبوتات المتحكّم على اللوحات
  const sight = [];     // مجالات رؤية الدرونات
  let pathLine = null, souk = false;
  const AB = abilityBar(ui, {
    citadel_stone: { charges: 1, passive: true },
    silent_step: { charges: 1, ready: () => cfg.drones.length > 0, use: () => {
      if (!cfg.drones.length) return false;
      sight.forEach(o => o.visible = true); toolBanner('👣 شايف وين بتشوف الدرونات', 'good', 1.6);
    } },
    logic_ctrl: { charges: 1, ready: () => cfg.shields.length > 0 && S.phase === 'ready' && !helpers.length, use: () => {
      if (!cfg.shields.length || S.phase !== 'ready' || helpers.length) return false;
      PLATES.forEach(P => { if (!cfg.shields.includes(P.opens)) return; const b = mkBody(0x9aa7ff, 0.9); b.position.set(P.x, 0.6, P.z); b.scale.setScalar(2.2); helpers.push({ b, x: P.x, z: P.z }); });
      toolBanner('🤖 المتحكّم واقف على اللوحة: الدرع مفتوح', 'good', 1.8);
    } },
    souk_algo: { charges: 1, ready: () => S.phase === 'ready' && !souk, use: () => {
      if (S.phase !== 'ready' || souk) return false;
      souk = true; drawPath(); toolBanner('🧭 هاد أقصر طريق', 'good', 1.4);
    } }
  });
  // مجال رؤية كل درون: قرص أحمر شفاف بنصف قطر الإصابة + خط مداره
  DRONES.forEach((f, i) => {
    const g = new THREE.Group(); g.visible = false; model.add(g);
    const disc = add(g, new THREE.CircleGeometry(2.2 + BODY_R + 0.4, 32), new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.28, depthWrite: false }), 0, 0.9, 0);
    disc.rotation.x = -Math.PI / 2;
    const pts = []; for (let t = 0; t <= 30.01; t += 0.25) { const [x, z] = f(t); pts.push(new THREE.Vector3(x, 0.85, z)); }
    const orbit = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: 0xff6a5a, dashSize: 1.2, gapSize: 1, transparent: true, opacity: 0.7 }));
    orbit.computeLineDistances(); g.add(orbit); g.userData.disc = disc; g.userData.i = i;
    sight.push(g);
  });
  function drawPath() {
    if (pathLine) { model.remove(pathLine); pathLine = null; }
    if (!souk) return;
    const free = active.filter(i => !claimed().includes(i));
    if (!free.length) return;
    const near = free.map(i => [i, gatePos(GATES[i], 0.9)]).sort((a, b) => a[1].distanceTo(START) - b[1].distanceTo(START))[0];
    const pts = [new THREE.Vector3(START.x, 1, START.y), new THREE.Vector3(near[1].x, 1, near[1].y)];
    pathLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: 0x3dff9a, dashSize: 1.5, gapSize: 1 }));
    pathLine.computeLineDistances(); model.add(pathLine);
  }
  const gidx = id => GATES.findIndex(g => g.id === id);
  function clonePos(c, t) {
    const n = c.path.length / 2, f = Math.max(0, Math.min(n - 1, t / DT_REC)), i = Math.floor(f), k = f - i, j = Math.min(n - 1, i + 1);
    return [c.path[i * 2] + (c.path[j * 2] - c.path[i * 2]) * k, c.path[i * 2 + 1] + (c.path[j * 2 + 1] - c.path[i * 2 + 1]) * k];
  }
  const recPos = t => clonePos({ path: S.rec }, t);
  // قيمة كل باب بالمرحلة الحالية، والمجموع
  const val = i => 1 << active.indexOf(i);
  const sumOf = set => [...set].reduce((a, i) => a + val(i), 0);
  // لوحة الثنائي: خانات من الأكبر للأصغر (1 = باب عليه نسخة)، ثم المجموع والهدف
  function dotsUpd() {
    const d = $('dots'); d.innerHTML = '';
    const row = h('div', { class: 'gt-bits' });
    const cl = S.phase === 'burst' && S.winSet ? [...S.winSet] : claimed();
    active.slice().reverse().forEach(i => row.append(h('i', { class: cl.includes(i) ? 'on' : '' }, h('b', {}, cl.includes(i) ? '1' : '0'), h('small', {}, String(val(i))))));
    const sum = sumOf(cl);
    d.append(row, h('div', { class: 'gt-sum' + (sum === cfg.N ? ' ok' : '') }, h('span', {}, '= ' + sum), h('b', {}, '🎯 ' + cfg.N)));
    $('round').textContent = `${LV + 1}/4`;
    $('undo').classList.toggle('hidden', !clones.length || S.phase !== 'ready');
  }
  function gateAt(x, z) { return active.find(i => gatePos(GATES[i], 0.9).distanceTo(new THREE.Vector2(x, z)) < PAD_R) ?? -1; }
  // هل في نسخة رح توقف على لوحة هالدرع من اللحظة t لآخر الجولة؟ (وقتها الانتظار عند الدرع خطة صحيحة)
  function plateLater(id, t0, dwell = 1) { // dwell = كم عيّنة متتالية (0.1 ث) لازم توقف النسخة
    const P = PLATES.find(p => p.opens === id); if (!P) return false;
    if (helpers.length) return true;
    return clones.some(c => { let n = 0; for (let k = Math.floor(t0 / DT_REC); k < c.path.length / 2; k++) { if (Math.abs(c.path[k * 2] - P.x) < 2.8 && Math.abs(c.path[k * 2 + 1] - P.z) < 2.8) { if (++n >= dwell) return true; } else n = 0; } return false; });
  }
  function bodiesAt(t) { const b = clones.map(c => clonePos(c, t)); helpers.forEach(x => b.push([x.x, x.z])); if (S.phase === 'run' || S.phase === 'rewind') b.push([S.pos.x, S.pos.y]); return b; }

  function setupLevel() {
    cfg = LEVELS[LV]; active = cfg.gates.map(gidx); S.winSet = null;
    clones.splice(0).forEach(c => { model.remove(c.body); model.remove(c.line); });
    helpers.splice(0).forEach(x => model.remove(x.b)); souk = false; drawPath();
    AB.recharge('logic_ctrl'); AB.recharge('souk_algo');
    sight.forEach(o => { if (!cfg.drones.includes(o.userData.i)) o.visible = false; });
    GATES.forEach((g, i) => {
      const on = active.includes(i);
      pads[i].visible = on; arrows[i].visible = on; beams[i].material.opacity = 0;
      padM[i].emissive.set(0xffc04a); padM[i].emissiveIntensity = 0.3;
      labels[i].lo.visible = on; labels[i].el.style.display = on ? '' : 'none';
      if (on) { labels[i].el.innerHTML = ''; labels[i].el.append(h('em', {}, String(1 << cfg.gates.indexOf(g.id))), ' ' + g.name); }
      if (shields[g.id]) { const sOn = cfg.shields.includes(g.id); shields[g.id].mesh.visible = sOn; shields[g.id].active = sOn; }
    });
    plateM.forEach(p => { const on = cfg.shields.includes(p.opens); p.mesh.visible = on; p.line.visible = on; p.active = on; p.chip.lo.visible = on; p.chip.el.style.display = on ? '' : 'none'; });
    for (const id in shields) { const on = cfg.shields.includes(id); shields[id].chip.lo.visible = on; shields[id].chip.el.style.display = on ? '' : 'none'; }
    drones.forEach((d, i) => { d.visible = cfg.drones.includes(i); });
    S.round = 0;
    const intro = [`🎯 زيرو بدو الرقم ${cfg.N}`, `🎯 ${cfg.N}: باب واحد ما بيكفي`, `🎯 ${cfg.N} ⚡ وانتبه للدرون`, `🎯 ${cfg.N} … متل سنة 20${cfg.N}`];
    banner(intro[LV], LV === 2 ? 'bad' : '', 3); ruleUntil = performance.now() + 3000;
    if (LV === 1 || LV === 3) zero.glitch(); // بلا فقاعات كلام وقت اللعب
    readyRound();
  }
  function readyRound() {
    S.phase = 'ready'; S.t = 0; S.pos.copy(START); S.target = null; S.rec = []; S.stun = 0; targetMark.visible = false; S.beeped = false;
    S.inv = 0; S.zapped = false; S.blockT = 0; S.blockId = null; S.blockEnd = false; AB.recharge('citadel_stone'); drawPath(); AB.refresh();
    clockUpd(); dotsUpd();
    arrows.forEach((a, i) => { a.visible = active.includes(i) && !claimed().includes(i); });
    // تلميح اليد في أول جولة من أول مرحلة
    if (LV === 0 && S.round === 0 && !S.tapped) { const gp = gatePos(GATES[active[0]], 0.9); hand.position.set(gp.x, 6, gp.y); hand.visible = true; handEl.style.display = ''; }
    // لا زر بدء: أول لمسة على المجسم تبدأ الجولة وتحدد الوجهة
    ui.querySelectorAll('.gt-ready').forEach(e => e.remove());
    ui.append(h('div', { class: 'gt-ready' }, S.round === 0 ? '👆 المس باباً لتبدأ' : `👆 جولة ${S.round + 1}: المس باباً`));
  }
  function go() { ui.querySelectorAll('.gt-ready').forEach(e => e.remove()); S.phase = 'run'; sfx('click'); $('undo').classList.add('hidden'); AB.refresh(); }
  function clockUpd() {
    const left = Math.max(0, cfg.T - S.t);
    $('time').textContent = Math.ceil(left);
    $('ckFg').style.strokeDashoffset = 276 * (1 - left / cfg.T);
    ui.querySelector('.gt-clock').classList.toggle('low', left < 4 && S.phase === 'run');
  }
  function endRound() {
    S.phase = 'eval'; S.tEnd = S.t; targetMark.visible = false; hand.visible = false; handEl.style.display = 'none';
    S.ff = false; $('rewind').classList.add('hidden');
    const gi = gateAt(S.pos.x, S.pos.y);
    const free = gi >= 0 && !claimed().includes(gi);
    const over = free && sumOf(claimed()) + val(gi) > cfg.N; // بيطلع الرقم أكبر من المطلوب
    const ok = free && !over;
    // لحظة الحقيقة: الأبواب المشغولة الآن تطلق شعاعاً
    const occupied = new Set(clones.map(c => c.gate)); if (ok) occupied.add(gi);
    [...occupied].forEach((i, k) => { beams[i].material.opacity = 0.6; setTimeout(() => chime(k), k * 120); });
    if (ok && sumOf(occupied) === cfg.N) return levelWin();
    if (ok) {
      const sum = sumOf(occupied), rest = active.filter(i => !occupied.has(i));
      // ما في باب بيكمّل الرقم؟ (كل الباقي أكبر من اللي ناقص) → بنطلب التراجع
      const stuck = !rest.some(i => val(i) <= cfg.N - sum);
      banner(stuck ? `${sum} … ما في باب بيكمّل لـ ${cfg.N}: ↶ تراجع` : `✓ ${val(gi)} · صار ${sum} من ${cfg.N}`, stuck ? 'bad' : 'good', stuck ? 2.4 : 1.3);
      setTimeout(() => rewind(gi), 1100);
    } else {
      S.fails++; sfx('err', 0.5); E.shake(0.4);
      banner(over ? `${sumOf(claimed())} + ${val(gi)} = ${sumOf(claimed()) + val(gi)} أكبر من ${cfg.N}!` : gi >= 0 ? 'هاد الباب إلو نسخة!' : S.blockEnd ? 'الدرع مسكّر: خلّي نسخة واقفة على اللوحة الزرقا' : 'ما وصلت لباب!', 'bad', S.blockEnd ? 2.6 : 1.3);
      setTimeout(() => rewind(-1), 1200);
    }
  }
  // ⏪ ترجيع الزمن: كل شيء يمشي للوراء حتى البداية، ثم تولد نسخة ذهبية من مشوارك
  function rewind(gi) {
    S.phase = 'rewind'; S.rw = 0; S.rwGate = gi;
    beams.forEach(b => b.material.opacity = 0);
    $('rewind').textContent = '⏪'; $('rewind').classList.remove('hidden'); E.renderer.domElement.style.filter = 'sepia(.7) hue-rotate(-15deg) contrast(1.15)';
    sfx('field', 0.5, 1.6);
  }
  function rewindDone() {
    $('rewind').classList.add('hidden'); E.renderer.domElement.style.filter = '';
    const gi = S.rwGate;
    if (gi >= 0) {
      while (S.rec.length < (cfg.T / DT_REC + 1) * 2) S.rec.push(S.rec[S.rec.length - 2], S.rec[S.rec.length - 1]);
      const c = { path: Float32Array.from(S.rec), gate: gi, body: mkBody(0xf6d27a, 0.75) };
      // لحظة وصول النسخة لبابها (بعدها تبقى واقفة)
      { const gp = gatePos(GATES[gi], 0.9); let k = c.path.length / 2 - 1; while (k > 0 && Math.hypot(c.path[k * 2] - gp.x, c.path[k * 2 + 1] - gp.y) < PAD_R) k--; c.arrive = (k + 1) * DT_REC; }
      const pts = []; for (let i = 0; i < c.path.length; i += 4) pts.push(new THREE.Vector3(c.path[i], 0.95, c.path[i + 1]));
      c.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xf6d27a, transparent: true, opacity: 0.45 }));
      model.add(c.line); clones.push(c);
      padM[gi].emissive.set(0x2ecc71); padM[gi].emissiveIntensity = 1.2;
      S.round++; sfx('ok', 0.6, 0.8);
      if (S.round === 1 && LV === 0) banner('👥 هاي نسختك! رح تعيد مشوارك', 'good', 2.6);
      else banner('👥 +1', 'good', 0.9);
    }
    readyRound();
  }
  function undo() {
    if (S.phase !== 'ready' || !clones.length) return;
    const c = clones.pop(); model.remove(c.body); model.remove(c.line);
    padM[c.gate].emissive.set(0xffc04a); padM[c.gate].emissiveIntensity = 0.3;
    S.round--; sfx('drop'); ui.querySelectorAll('.gt-ready').forEach(e => e.remove()); readyRound();
  }
  // 💥 كل الأبواب في اللحظة نفسها
  function levelWin() {
    S.phase = 'burst'; sfx('win'); E.shake(0.8);
    claimed().concat(gateAt(S.pos.x, S.pos.y)).filter(i => i >= 0).forEach(i => { beams[i].material.opacity = 0.85; padM[i].emissive.set(0x9fffc8); padM[i].emissiveIntensity = 3; });
    S.winSet = new Set(claimed().concat(gateAt(S.pos.x, S.pos.y)).filter(i => i >= 0));
    dotsUpd();
    burst.visible = true; burst.scale.setScalar(1); burstM.opacity = 0.9; S.burstK = 0;
    // الرقم بالثنائي: 1 للباب المشغول و0 للفاضي، من الخانة الكبيرة للصغيرة
    banner(`✨ ${cfg.N} = ${active.slice().reverse().map(i => S.winSet.has(i) ? 1 : 0).join('')}`, 'good', 2.6);
    setTimeout(() => {
      burst.visible = false;
      if (LV < LEVELS.length - 1) { LV++; setupLevel(); }
      else finale();
    }, 2600);
  }
  function finale() {
    S.phase = 'done'; setMusic('calm');
    active.forEach(i => beams[i].material.opacity = 0.6);
    const c = ORIGIN.clone();
    E.camTo([c.x + 30, c.y + 120, c.z + 140], [c.x, c.y + 20, c.z], 3).then(() => {
      const stars = S.fails <= 2 ? 3 : S.fails <= 6 ? 2 : 1;
      complete(stars, 'كتبت 44 بالنظام الثنائي: 0101100. هيك الحاسوب بيكتب كل رقم، بأبواب مفتوحة (1) ومسكّرة (0).');
    });
  }
  // حلقة الانفجار الضوئي
  const burstM = new THREE.MeshBasicMaterial({ color: 0xbfffe0, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const burst = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 96), burstM); burst.rotation.x = -Math.PI / 2; burst.position.y = 2; burst.visible = false; model.add(burst);

  // ---------- الإدخال ----------
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(ORIGIN.y + 0.8));
  function setTarget(e) {
    if (S.phase !== 'run') return;
    const p = E.rayPlane(e, plane); if (!p) return;
    const l = model.worldToLocal(p.clone());
    // اللمسة قرب باب (≤ 44px على الشاشة) تلتقط الباب نفسه
    { const r = canvas.getBoundingClientRect(); let best = null;
      active.forEach(i => { const gp = gatePos(GATES[i], 0.9), w = model.localToWorld(new THREE.Vector3(gp.x, 0.9, gp.y)).project(E.camera);
        const d = Math.hypot(r.left + (w.x + 1) / 2 * r.width - e.clientX, r.top + (1 - w.y) / 2 * r.height - e.clientY);
        if (d < 44 && (!best || d < best.d)) best = { d, gp }; });
      if (best) { l.x = best.gp.x; l.z = best.gp.y; } }
    S.target = new THREE.Vector2(l.x, l.z); targetMark.position.set(l.x, 0.8, l.z); targetMark.visible = true; S.ff = false;
    if (!S.tapped) { S.tapped = true; hand.visible = false; handEl.style.display = 'none'; }
  }
  const canvas = E.renderer.domElement;
  let dragging = false;
  const pd = e => { if (S.phase === 'ready' && e.target === canvas) go(); dragging = true; setTarget(e); }, pm = e => { if (dragging) setTarget(e); }, pu = () => { dragging = false; };
  canvas.addEventListener('pointerdown', pd); canvas.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu);
  $('undo').onclick = undo;
  $('goBtn').onclick = () => { $('startBox').remove(); sfx('click'); setMusic('tense'); setupLevel(); };

  // ---------- الحلقة ----------
  const inEllipse = (x, z, k) => (x / (A * k)) ** 2 + (z / (B * k)) ** 2 <= 1;
  function step(dt, time) {
    if (S.phase === 'rewind') {
      S.rw += dt; const k = Math.min(1, S.rw / REWIND_T);
      S.t = (S.tEnd ?? cfg.T) * (1 - k * k * (3 - 2 * k));
      const [x, z] = recPos(S.t); S.pos.set(x, z); clockUpd();
      if (k >= 1) { S.t = 0; rewindDone(); }
    }
    const t = S.t;
    drones.forEach((d, i) => { const [x, z] = DRONES[i](t); d.position.set(x, 3 + Math.sin(time * 3 + i) * 0.4, z); d.rotation.y += dt * 2; sight[i].userData.disc.position.set(x, 0.9, z); });
    const bodies = bodiesAt(t);
    plateM.forEach((p, i) => {
      if (!p.active) return;
      const P = PLATES[i];
      const on = bodies.some(([x, z]) => Math.abs(x - P.x) < 2.8 && Math.abs(z - P.z) < 2.8);
      const warn = !on && S.blockId === p.opens && S.blockT > 0, wv = Math.sin(time * 14);
      p.m.emissiveIntensity = on ? 2.4 : warn ? 1.8 + wv * 1.4 : 0.5 + Math.sin(time * 4) * 0.3;
      p.line.material.opacity = warn ? 0.55 + wv * 0.45 : 0.8;
      const sh = shields[p.opens]; sh.open = on;
      sh.mat.opacity += ((on ? 0.04 : warn ? 0.5 + wv * 0.2 : 0.3) - sh.mat.opacity) * Math.min(1, dt * 8);
      if (sh.chip.open !== on) { sh.chip.open = on; sh.chip.in.textContent = on ? '🔓' : '🔒'; }
      sh.chip.in.classList.toggle('warn', warn); p.chip.in.classList.toggle('warn', warn);
    });
    clones.forEach(c => { const [x, z] = clonePos(c, t); c.body.position.set(x, 0.6, z); });
    if (S.phase === 'run') {
      // وصلت لباب فاضي ووقفت: الجولة تخلص فوراً. إذا في نسخة لسا ماشية لبابها نسرّع الزمن ×16 لحد ما توصل
      const still = !S.target || S.target.distanceTo(S.pos) < 0.3;
      const onFree = gateAt(S.pos.x, S.pos.y);
      const arrived = still && S.stun <= 0 && onFree >= 0 && !claimed().includes(onFree);
      if (arrived) {
        const need = clones.reduce((m, c) => Math.max(m, c.arrive || 0), 0);
        if (S.t >= need) { while (S.rec.length / 2 <= S.t / DT_REC + 1e-6) S.rec.push(S.pos.x, S.pos.y); endRound(); return; }
        if (!S.ff) { S.ff = true; $('rewind').textContent = '⏩'; $('rewind').classList.remove('hidden'); }
      } else if (S.ff) { S.ff = false; $('rewind').classList.add('hidden'); }
      S.t = Math.min(cfg.T, S.t + dt * (S.ff ? FF : 1));
      if (S.inv > 0) S.inv -= dt;
      if (S.stun > 0) S.stun -= dt;
      else if (S.target) {
        const d = S.target.clone().sub(S.pos), L = d.length();
        if (L > 0.05) {
          const np = S.pos.clone().add(d.multiplyScalar(Math.min(1, SPEED * dt / L)));
          if (!inEllipse(np.x, np.y, 0.95)) { const a = Math.atan2(np.y / B, np.x / A); np.set(Math.cos(a) * A * 0.95, Math.sin(a) * B * 0.95); }
          let blk = null;
          for (const id in shields) {
            const sh = shields[id]; if (!sh.active || sh.open) continue;
            const d0 = S.pos.distanceTo(sh.pos), d1 = np.distanceTo(sh.pos);
            if (d0 >= SHIELD_R - 1e-3 && d1 < SHIELD_R) { blk = id; np.copy(sh.pos.clone().add(np.clone().sub(sh.pos).setLength(SHIELD_R + 1e-3))); if (!S.zapT || time - S.zapT > 1) { sfx('zap', 0.3, 0.6); S.zapT = time; } }
          }
          // واقف عند درع مسكّر: نلمّع الدرع واللوحة الزرقا، وبعد 1.5 ث نخلّص الجولة ونشرح السبب
          if (blk && np.distanceTo(S.pos) < SPEED * dt * 0.5) { S.blockId = blk; S.blockT += dt; } else if (!blk) { S.blockT = 0; S.blockId = null; }
          S.pos.copy(np);
        }
      }
      for (const [i, d] of drones.entries()) {
        if (!d.visible) continue;
        if (Math.hypot(d.position.x - S.pos.x, d.position.z - S.pos.y) < 2.2 + BODY_R && S.stun <= 0 && S.inv <= 0) {
          if (AB.left('citadel_stone') > 0) { AB.recharge('citadel_stone', 0); AB.flash('citadel_stone'); S.inv = 1.2; sfx('drop', 0.6, 0.6); banner('🪨 الحجر تلقّى الضربة', 'good', 1); continue; }
          if (!S.zapped) { S.zapped = true; zero.glitch(); }
          const away = new THREE.Vector2(S.pos.x - d.position.x, S.pos.y - d.position.z); if (away.lengthSq() < 0.01) away.set(1, 0);
          const p0 = S.pos.clone();
          S.pos.add(away.setLength(6)); if (!inEllipse(S.pos.x, S.pos.y, 0.95)) S.pos.multiplyScalar(0.9);
          for (const id in shields) { const sh = shields[id]; if (sh.active && !sh.open && p0.distanceTo(sh.pos) >= SHIELD_R && S.pos.distanceTo(sh.pos) < SHIELD_R) S.pos.copy(sh.pos.clone().add(S.pos.clone().sub(sh.pos).setLength(SHIELD_R + 1e-3))); } // الضربة ما بتدفعك لجوّا درع مسكّر
          S.stun = 1.0; sfx('glitch', 0.6); E.shake(0.5); banner('⚡', 'bad', 0.6);
        }
      }
      while (S.rec.length / 2 <= S.t / DT_REC + 1e-6) S.rec.push(S.pos.x, S.pos.y);
      const left = cfg.T - S.t;
      if (S.falcon && left < 6 && !S.beeped) { S.beeped = true; sfx('ok', 0.6, 1.5); }
      if (left < 3.5 && Math.ceil(left) !== S.lastTick) { S.lastTick = Math.ceil(left); sfx('click', 0.7, 1.4); }
      clockUpd();
      if (S.blockT > 1.5 && !S.ff && !plateLater(S.blockId, S.t)) { S.blockEnd = true; endRound(); }
      else if (S.t >= cfg.T) endRound();
    }
    me.position.set(S.pos.x, 0.6, S.pos.y);
    me.visible = S.phase !== 'done';
    targetMark.rotation.z += dt;
    arrows.forEach((a, i) => { if (a.visible) a.position.y = 11 + Math.sin(time * 4 + i) * 1.2; });
    if (burst.visible) { S.burstK += dt; burst.scale.setScalar(1 + S.burstK * 70); burstM.opacity = Math.max(0, 0.9 - S.burstK * 0.45); }
    clampLabels();
    if (S.phase === 'run' || S.phase === 'ready') active.forEach(i => { if (!claimed().includes(i)) padM[i].emissiveIntensity = bodies.some(([x, z]) => gatePos(GATES[i], 0.9).distanceTo(new THREE.Vector2(x, z)) < PAD_R) ? 1.2 : 0.3 + Math.sin(time * 3) * 0.15; });
  }
  E.on(step);
  // أسماء الأبواب ولافتة اللوحة تبقى كاملة داخل الشاشة (بالطول كان «باب الفراديس» يطلع برّا)
  const lblV = new THREE.Vector3();
  function clampLabels() {
    const W = E.dom.clientWidth || innerWidth, m0 = (window.parent !== window && /^#m\d/.test(location.hash)) || document.documentElement.classList.contains('rd-embed') ? 54 : 6; // داخل الخريطة مباشرة (#m5): زر ✕ على اليسار
    labels.concat(plateM.map(p => p.chip)).forEach(({ el, lo }) => {
      if (!lo.visible || el.style.display === 'none') return;
      const w = el._w || (el._w = el.offsetWidth); if (!w) return;
      const x = E.project(lo.getWorldPosition(lblV)).x;
      const dx = Math.round(Math.min(Math.max(x, m0 + w / 2), W - 6 - w / 2) - x);
      if (dx !== (el._dx || 0)) { el._dx = dx; el.style.marginLeft = dx + 'px'; }
    });
  }

  // الكاميرا: المجسم يدور 90° بالطول حتى يملأ الشاشة
  function layoutCam() {
    const P = portrait();
    model.rotation.y = P ? Math.PI / 2 : 0;
    const c = ORIGIN;
    if (P) E.camTo([c.x, c.y + 150, c.z + 64], [c.x, c.y, c.z + 6], 1.2);
    else { const asp = (E.dom.clientWidth || innerWidth) / (E.dom.clientHeight || innerHeight), k = Math.max(1, 2.05 / asp); E.camTo([c.x, c.y + 70 * k, c.z + 6 + 60 * k], [c.x, c.y, c.z + 6], 1.2); }
  }
  E.setFollow(null); E.camera.position.copy(ORIGIN).add(new THREE.Vector3(0, 200, 200));
  layoutCam();
  const onOrient = () => { if (S.phase !== 'done') layoutCam(); };
  window.addEventListener('radaa:orient', onOrient);
  window.__mission = { S: () => S, LV: () => LV, active: () => active, clones, GATES, PLATES, gatePos, setTargetLocal: (x, z) => { S.target = new THREE.Vector2(x, z); S.tapped = true; }, go: () => { ui.querySelectorAll('.gt-ready').forEach(e => e.remove()); go(); } };

  return {
    hint() {
      if (S.phase !== 'run' && S.phase !== 'ready') return null;
      if (S.phase === 'run' && (S.ff || S.stun > 0 || (S.target && S.target.distanceTo(S.pos) > 0.3))) return null;
      // الأبواب اللي بتلزم للرقم (خانات N) ولسا فاضية؛ وإذا علقت (باب غلط) → التراجع
      const need = active.filter(i => (cfg.N & val(i)) && !claimed().includes(i));
      if (claimed().some(i => !(cfg.N & val(i))) && S.phase === 'ready') return $('undo');
      const free = need.length ? need : active.filter(i => !claimed().includes(i)); if (!free.length) return null;
      const near = free.slice().sort((a, b) => gatePos(GATES[a], 0.9).distanceTo(S.pos) - gatePos(GATES[b], 0.9).distanceTo(S.pos))[0];
      let gp = gatePos(GATES[near], 0.9);
      const sh = shields[GATES[near].id], shut = id => shields[id] && shields[id].active && !plateLater(id, S.phase === 'run' ? S.t : 0, 10);
      if (sh && shut(GATES[near].id)) {
        // الباب الأقرب عليه درع مسكّر: أول شي اللوحة الزرقا، وبعدها باب تاني فاضي
        const P = PLATES.find(p => p.opens === GATES[near].id), alt = free.filter(i => !shields[GATES[i].id] || !shields[GATES[i].id].active);
        const onPlate = Math.abs(S.pos.x - P.x) < 2.8 && Math.abs(S.pos.y - P.z) < 2.8;
        if (alt.length && onPlate) gp = alt.map(i => gatePos(GATES[i], 0.9)).sort((a, b) => a.distanceTo(S.pos) - b.distanceTo(S.pos))[0];
        else if (alt.length) gp = new THREE.Vector2(P.x, P.z);
        else if (S.phase === 'ready' && clones.length) return $('undo'); // ما ضل باب حر: ارجع خطوة
        else gp = new THREE.Vector2(P.x, P.z);
      }
      hand.position.set(gp.x, 6, gp.y); hand.visible = true; handEl.style.display = '';
      return { off() { hand.visible = false; handEl.style.display = 'none'; } };
    },
    onReward(id) {
      if (id === 'falcon') { S.falcon = true; return { ok: true, text: 'النجمة تعرف الوقت: ستلمع قبل نهاية كل جولة بست ثوانٍ.' }; }
      return null;
    },
    stop() {
      E.off(step); window.removeEventListener('radaa:orient', onOrient); AB.remove();
      canvas.removeEventListener('pointerdown', pd); canvas.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu);
      canvas.style.filter = '';
      labels.forEach(l => l.el.remove()); plateM.forEach(p => p.chip.el.remove()); for (const id in shields) shields[id].chip.el.remove(); handEl.remove(); E.scene.remove(root);
      W.hemi.intensity = saved.hemi; W.moonL.intensity = saved.moon; E.scene.fog.density = saved.fog;
      setMusic('calm');
    }
  };
}
