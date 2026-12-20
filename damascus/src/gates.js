// المهمة الأخيرة: أبواب دمشق السبعة (نسخ زمنية + برمجة متوازية)
// زيرو عطّل منظومات الطاقة عند الأبواب السبعة، ولا تعود إلا إذا تفعّلت كلها في اللحظة نفسها.
// اللاعب وحيد: كل جولة (30 ثانية) تُسجَّل حركته، وفي الجولة التالية تعيدها نسخة منه بالضبط.
// بعد 7 جولات تقف 7 نسخ على 7 أبواب عند الثانية 30.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { sfx, setMusic } from './audio.js';
import { h } from './ui.js';
import * as TX from './textures.js';

const ROUND_T = 30, DT_REC = 0.1, SPEED = 6.2, PAD_R = 3.2, BODY_R = 1.2;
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
  const padM = [], beams = [], shields = {}, labels = [];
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
    const el = h('div', { class: 'gt-gate' }, g.name); const lo = new CSS2DObject(el); lo.position.set(gp.x * 1.12, 7, gp.y * 1.15); model.add(lo); labels.push({ el, lo });
    if (g.shield != null) {
      const sm = new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false });
      const sh = add(model, new THREE.SphereGeometry(SHIELD_R, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), sm, pp.x, 0.6, pp.y);
      sh.castShadow = false; shields[g.id] = { mesh: sh, mat: sm, pos: pp, open: false };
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
    return m;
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
    g.scale.setScalar(1.5); model.add(g); return g;
  };
  const me = mkBody(0x7dd3ff, 1);
  const lamp = new THREE.PointLight(0x9fd3ff, 25, 16, 1.8); lamp.position.y = 5; me.add(lamp);
  const targetMark = add(model, new THREE.RingGeometry(1.2, 1.6, 24), new THREE.MeshBasicMaterial({ color: 0x9fd3ff, transparent: true, opacity: 0.7, side: THREE.DoubleSide }), 0, 0.8, 0);
  targetMark.rotation.x = -Math.PI / 2; targetMark.visible = false;
  const fillL = new THREE.PointLight(0xffd8a0, 260, 220, 1.1); fillL.position.set(0, 60, 30); model.add(fillL);

  // ---------- الواجهة ----------
  const ui = h('div', { class: 'hud gt-hud' },
    h('div', { class: 'hud-top' },
      h('div', { class: 'gt-round', id: 'round' }, ''),
      h('div', { class: 'gt-time', id: 'time' }, '30'),
      h('div', { class: 'gt-dots', id: 'dots' })),
    h('div', { class: 'banner hidden', id: 'banner' }),
    h('div', { class: 'gt-bottom' },
      h('button', { class: 'gt-undo', id: 'undo' }, '↶ امسح آخر نسخة'),
      h('div', { class: 'gt-hint', id: 'hint' }, '')),
    h('div', { class: 'center-start', id: 'startBox' },
      h('div', { class: 'brief' },
        h('h2', {}, 'أبواب دمشق السبعة'),
        h('p', {}, 'لازم تشتغل الأبواب السبعة بنفس اللحظة، وأنت وحدك. كل جولة 30 ثانية، وبالجولة الجاية نسخة منك بتعيد اللي عملته.'),
        h('div', { class: 'chips' }, h('span', {}, '👆 اضغط لتمشي'), h('span', {}, '🚪 باب جديد كل جولة'), h('span', {}, '🟦 لوحة تفتح باباً محمياً')),
        h('button', { class: 'cta', id: 'goBtn' }, '▶ ابدأ'))));
  hud.append(ui);
  const $ = id => ui.querySelector('#' + id);
  function banner(text, cls = '', dur = 1.6) { const b = $('banner'); b.className = 'banner ' + cls; b.textContent = text; clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.add('hidden'), dur * 1000); }

  // ---------- الحالة ----------
  const clones = [];           // {path: Float32Array [x,z,...], gate, body, line}
  let S = { round: 0, t: 0, phase: 'ready', pos: START.clone(), target: null, rec: [], recT: 0, fails: 0, stun: 0 };
  const claimed = () => clones.map(c => c.gate);
  function clonePos(c, t) {
    const n = c.path.length / 2, f = Math.min(n - 1, t / DT_REC), i = Math.floor(f), k = f - i, j = Math.min(n - 1, i + 1);
    return [c.path[i * 2] + (c.path[j * 2] - c.path[i * 2]) * k, c.path[i * 2 + 1] + (c.path[j * 2 + 1] - c.path[i * 2 + 1]) * k];
  }
  function dotsUpd() {
    const d = $('dots'); d.innerHTML = '';
    GATES.forEach((g, i) => d.append(h('i', { class: claimed().includes(i) ? 'on' : '', title: g.name })));
    $('round').textContent = `الجولة ${S.round + 1}/7`;
    $('undo').classList.toggle('hidden', !clones.length || S.phase !== 'ready');
  }
  function gateAt(x, z) { return GATES.findIndex(g => gatePos(g, 0.9).distanceTo(new THREE.Vector2(x, z)) < PAD_R); }
  function bodiesAt(t) { const b = clones.map(c => clonePos(c, t)); if (S.phase === 'run') b.push([S.pos.x, S.pos.y]); return b; }

  function readyRound() {
    S.phase = 'ready'; S.t = 0; S.pos.copy(START); S.target = null; S.rec = []; S.stun = 0; S.beeped = false; targetMark.visible = false;
    $('time').textContent = '30'; $('time').classList.remove('low');
    dotsUpd();
    const hints = ['اضغط على المجسم لتمشي، ووصل لأي باب قبل الصفر',
      'نسختك رح تعيد مشوارك. روح على باب تاني',
      'باب توما وكيسان محميين: نسخة على اللوحة الزرقا بتفتحهم'];
    $('hint').textContent = hints[Math.min(S.round, 2)];
    const box = h('div', { class: 'center-start gt-ready' }, h('button', { class: 'cta', onclick: () => { box.remove(); go(); } }, `▶ الجولة ${S.round + 1}`));
    ui.append(box);
  }
  function go() { S.phase = 'run'; sfx('click'); banner('⏱', '', 0.4); }
  function endRound() {
    S.phase = 'eval';
    const gi = gateAt(S.pos.x, S.pos.y);
    targetMark.visible = false;
    if (gi >= 0 && !claimed().includes(gi)) {
      // نحفظ المشوار كنسخة جديدة
      while (S.rec.length < (ROUND_T / DT_REC + 1) * 2) S.rec.push(S.pos.x, S.pos.y);
      const c = { path: Float32Array.from(S.rec), gate: gi, body: mkBody(0xf6d27a, 0.55) };
      const pts = []; for (let i = 0; i < c.path.length; i += 6) pts.push(new THREE.Vector3(c.path[i], 0.9, c.path[i + 1]));
      c.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xf6d27a, transparent: true, opacity: 0.35 }));
      model.add(c.line);
      clones.push(c);
      padM[gi].emissive.set(0x2ecc71); padM[gi].emissiveIntensity = 1.2;
      sfx('ok'); S.round++;
      if (S.round >= 7) return finale();
      banner(`✓ ${GATES[gi].name} · نسخة جديدة`, 'good', 1.6);
      setTimeout(readyRound, 1500);
    } else {
      S.fails++; sfx('err', 0.5); E.shake(0.4);
      banner(gi >= 0 ? 'هاد الباب إلو نسخة! اختار باب تاني' : 'ما وصلت لباب جديد. جرّب مرة تانية', 'bad', 2);
      setTimeout(readyRound, 1800);
    }
  }
  function undo() {
    if (S.phase !== 'ready' || !clones.length) return;
    const c = clones.pop(); model.remove(c.body); model.remove(c.line);
    padM[c.gate].emissive.set(0xffc04a); padM[c.gate].emissiveIntensity = 0.15;
    S.round--; sfx('drop'); ui.querySelectorAll('.gt-ready').forEach(e => e.remove()); readyRound();
  }
  function finale() {
    S.phase = 'done'; setMusic('calm'); sfx('win');
    $('hint').textContent = ''; $('undo').classList.add('hidden');
    banner('الأبواب السبعة اشتغلت بنفس اللحظة!', 'good', 3);
    let k = 0;
    const tick = dt => { k = Math.min(1, k + dt * 0.5); beams.forEach(b => b.material.opacity = 0.55 * k); padM.forEach(m => m.emissiveIntensity = 1.2 + k * 2); if (k >= 1) E.off(tick); };
    E.on(tick);
    const c = ORIGIN.clone();
    E.camTo([c.x + 30, c.y + 120, c.z + 140], [c.x, c.y + 20, c.z], 3.5).then(() => {
      const stars = S.fails <= 2 ? 3 : S.fails <= 5 ? 2 : 1;
      complete(stars, 'سبع نسخ منك فعّلت الأبواب السبعة، واكتمل سيلك لينك حول دمشق القديمة.');
    });
  }

  // ---------- الإدخال ----------
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(ORIGIN.y + 0.8));
  function setTarget(e) {
    if (S.phase !== 'run' && S.phase !== 'ready') return;
    const p = E.rayPlane(e, plane); if (!p) return;
    const l = model.worldToLocal(p.clone());
    S.target = new THREE.Vector2(l.x, l.z); targetMark.position.set(l.x, 0.8, l.z); targetMark.visible = true;
  }
  const canvas = E.renderer.domElement;
  let dragging = false;
  const pd = e => { dragging = true; setTarget(e); }, pm = e => { if (dragging) setTarget(e); }, pu = () => { dragging = false; };
  canvas.addEventListener('pointerdown', pd); canvas.addEventListener('pointermove', pm); window.addEventListener('pointerup', pu);
  $('undo').onclick = undo;
  $('goBtn').onclick = () => { $('startBox').remove(); sfx('click'); setMusic('tense'); readyRound(); };

  // ---------- الحلقة ----------
  const inEllipse = (x, z, k) => (x / (A * k)) ** 2 + (z / (B * k)) ** 2 <= 1;
  function step(dt, time) {
    const t = S.t;
    // الدرونات
    drones.forEach((d, i) => { const [x, z] = DRONES[i](t); d.position.set(x, 3 + Math.sin(time * 3 + i) * 0.4, z); d.rotation.y += dt * 2; });
    // اللوحات والدروع
    const bodies = bodiesAt(t);
    PLATES.forEach((p, i) => {
      const on = bodies.some(([x, z]) => Math.abs(x - p.x) < 2.6 && Math.abs(z - p.z) < 2.6);
      plateM[i].emissiveIntensity = on ? 2.2 : 0.4;
      const sh = shields[p.opens]; sh.open = on;
      sh.mat.opacity += ((on ? 0.04 : 0.28) - sh.mat.opacity) * Math.min(1, dt * 8);
    });
    // النسخ
    clones.forEach(c => { const [x, z] = clonePos(c, t); c.body.position.set(x, 0.6, z); });
    if (S.phase === 'run') {
      S.t = Math.min(ROUND_T, S.t + dt);
      // حركة اللاعب
      if (S.stun > 0) S.stun -= dt;
      else if (S.target) {
        const d = S.target.clone().sub(S.pos), L = d.length();
        if (L > 0.05) {
          const np = S.pos.clone().add(d.multiplyScalar(Math.min(1, SPEED * dt / L)));
          if (!inEllipse(np.x, np.y, 0.95)) { const a = Math.atan2(np.y / B, np.x / A); np.set(Math.cos(a) * A * 0.95, Math.sin(a) * B * 0.95); }
          // الدرع يمنع الدخول من الخارج فقط
          for (const id in shields) {
            const sh = shields[id]; if (sh.open) continue;
            const d0 = S.pos.distanceTo(sh.pos), d1 = np.distanceTo(sh.pos);
            if (d0 >= SHIELD_R && d1 < SHIELD_R) { np.copy(sh.pos.clone().add(np.clone().sub(sh.pos).setLength(SHIELD_R))); if (!S.zapT || time - S.zapT > 1) { sfx('zap', 0.3, 0.6); S.zapT = time; } }
          }
          S.pos.copy(np);
        }
      }
      // اصطدام بدرون
      for (const d of drones) {
        if (Math.hypot(d.position.x - S.pos.x, d.position.z - S.pos.y) < 2.2 + BODY_R && S.stun <= 0) {
          // صدمة: يرتد اللاعب بعيداً عن الدرون ويتجمد ثانية
          const away = new THREE.Vector2(S.pos.x - d.position.x, S.pos.y - d.position.z); if (away.lengthSq() < 0.01) away.set(1, 0);
          S.pos.add(away.setLength(6)); if (!inEllipse(S.pos.x, S.pos.y, 0.95)) S.pos.multiplyScalar(0.9);
          S.stun = 1.0;
          sfx('glitch', 0.6); E.shake(0.5); banner('⚡ زيرو صعقك!', 'bad', 0.9);
        }
      }
      // تسجيل
      while (S.rec.length / 2 <= S.t / DT_REC + 1e-6) S.rec.push(S.pos.x, S.pos.y);
      const left = ROUND_T - S.t;
      if (S.falcon && left < 6 && !S.beeped) { S.beeped = true; sfx('ok', 0.6, 1.5); banner('⭐ 6 ثوانٍ!', '', 1); }
      $('time').textContent = Math.ceil(left); $('time').classList.toggle('low', left < 6);
      if (S.t >= ROUND_T) endRound();
    }
    me.position.set(S.pos.x, 0.6, S.pos.y);
    me.visible = S.phase !== 'done';
    targetMark.rotation.z += dt;
    // لوحات الأبواب: التي يقف عليها أحد الآن تتوهج
    GATES.forEach((g, i) => { if (!claimed().includes(i)) padM[i].emissiveIntensity = bodies.some(([x, z]) => gatePos(g, 0.9).distanceTo(new THREE.Vector2(x, z)) < PAD_R) ? 0.8 : 0.15; });
  }
  E.on(step);

  // الكاميرا: المجسم يدور 90° بالطول حتى يملأ الشاشة
  function layoutCam() {
    const P = portrait();
    model.rotation.y = P ? Math.PI / 2 : 0;
    const c = ORIGIN;
    if (P) E.camTo([c.x, c.y + 172, c.z + 66], [c.x, c.y, c.z + 6], 1.2);
    else E.camTo([c.x, c.y + 78, c.z + 70], [c.x, c.y, c.z + 4], 1.2);
  }
  E.setFollow(null); E.camera.position.copy(ORIGIN).add(new THREE.Vector3(0, 200, 200));
  layoutCam();
  const onOrient = () => { if (S.phase !== 'done') layoutCam(); };
  window.addEventListener('radaa:orient', onOrient);
  window.__mission = { S: () => S, clones, GATES, PLATES, gatePos, setTargetLocal: (x, z) => { S.target = new THREE.Vector2(x, z); }, go: () => { ui.querySelectorAll('.gt-ready').forEach(e => e.remove()); go(); } };

  return {
    onReward(id) {
      if (id === 'falcon') { S.falcon = true; return { ok: true, text: 'النجمة تعرف الوقت: ستلمع قبل نهاية كل جولة بست ثوانٍ.' }; }
      return null;
    },
    stop() {
      E.off(step); window.removeEventListener('radaa:orient', onOrient);
      canvas.removeEventListener('pointerdown', pd); canvas.removeEventListener('pointermove', pm); window.removeEventListener('pointerup', pu);
      labels.forEach(l => l.el.remove()); E.scene.remove(root);
      W.hemi.intensity = saved.hemi; W.moonL.intensity = saved.moon; E.scene.fog.density = saved.fog;
      setMusic('calm');
    }
  };
}
