// الأبواب السبعة: «أبواب الأرقام» (الأعداد الثنائية، طلب المستخدم 2026-12-21: بلا نسخ، ممتعة ومفهومة أثناء اللعب)
// كل باب من أبواب دمشق = خانة ثنائية بقيمة (1، 2، 4، 8، 16، 32، 64). لمسة على الباب تشعل فانوسه أو تطفئه.
// درونات زيرو تهجم على المدينة وعلى كل واحد رقم. إذا صار مجموع الأبواب المضاءة = رقم الدرون،
// تطلق الأبواب أشعتها وتسقطه، فيتعلم اللاعب أن كل رقم = مجموعة أبواب مضاءة (1) ومطفأة (0).
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { sfx, setMusic } from './audio.js';
import { h } from './ui.js';
import { zero, abilityBar } from './radaa.js';
import * as TX from './textures.js';

const PAD_R = 6;
const A = 60, B = 34;
const ORIGIN = new THREE.Vector3(-3000, -600, 3000);
const GATES = [
  { id: 'sharqi', name: 'باب شرقي', a: 0 },
  { id: 'touma', name: 'باب توما', a: 38 },
  { id: 'salam', name: 'باب السلام', a: 72 },
  { id: 'faradis', name: 'باب الفراديس', a: 100 },
  { id: 'jabiya', name: 'باب الجابية', a: 186 },
  { id: 'saghir', name: 'باب الصغير', a: 252 },
  { id: 'kisan', name: 'باب كيسان', a: 302 }
];
// «رسائل سيلك لينك» (اختيار المستخدم 2026-12-21): السبع أبواب = 7 بت = حرف واحد بترميز ASCII الحقيقي.
// الحرف الكبير = 64 + ترتيبه بالأبجدية (A=65=1000001). درونات زيرو تخطف حروف الرسالة، وتضوية الأبواب
// على شيفرة الحرف ترجعه للرسالة. السبع أبواب شغّالة من أول لحظة.
const ALL7 = ['sharqi', 'touma', 'salam', 'faradis', 'jabiya', 'saghir', 'kisan']; // 1، 2، 4، 8، 16، 32، 64
const STAGES = [
  { word: 'HI', speed: 1.8, gap: 2, max: 1, guide: 0 },     // الأسهم تدل على الأبواب من أول لحظة
  { word: 'SILK', speed: 2.2, gap: 2.6, max: 2, guide: 0.5 } // مرحلتين بكل مهمة (المستخدم 2026-12-21)
].map(c => Object.assign(c, { gates: ALL7, nums: [...c.word].map(ch => ch.charCodeAt(0)) }));
const ord = n => n - 64; // ترتيب الحرف الكبير بالأبجدية
const bin = (n, w) => n.toString(2).padStart(w, '0');
const gatePos = (g, k = 0.9) => new THREE.Vector2(Math.cos(g.a * Math.PI / 180) * A * k, -Math.sin(g.a * Math.PI / 180) * B * k);

export function startGates(ctx) {
  const { E, W, hud, complete } = ctx;
  const saved = { hemi: W.hemi.intensity, moon: W.moonL.intensity, fog: E.scene.fog.density };
  W.hemi.intensity = 0.5; W.moonL.intensity = 0.2; E.scene.fog.density = 0.0015;
  const portrait = () => innerWidth < innerHeight;
  const root = new THREE.Group(); root.position.copy(ORIGIN); E.scene.add(root);
  root.add(new THREE.Mesh(new THREE.SphereGeometry(420, 24, 16), new THREE.MeshBasicMaterial({ color: 0x06080f, side: THREE.BackSide, fog: false })));
  const model = new THREE.Group(); root.add(model);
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
  });
  const fillL = new THREE.PointLight(0xffd8a0, 260, 220, 1.1); fillL.position.set(0, 60, 30); model.add(fillL);
  // فانوس على كل باب (يضيء حين يُفتح الباب)
  const lampL = GATES.map((g, i) => { const pp = gatePos(g, 0.9), L = new THREE.PointLight(0x9fffc8, 0, 30, 1.6); L.position.set(pp.x, 6, pp.y); model.add(L); return L; });
  labels.forEach((l, i) => { l.el.style.pointerEvents = 'auto'; l.el.style.cursor = 'pointer'; l.el.addEventListener('pointerdown', e => { e.stopPropagation(); toggle(i); }); });
  const handEl = h('div', {}, h('span', { class: 'gt-hand' }, '👆')); const hand = new CSS2DObject(handEl); hand.visible = false; model.add(hand);

  // ---------- الواجهة ----------
  const ui = h('div', { class: 'hud gt-hud bn-hud' },
    h('div', { class: 'hud-top' },
      h('div', { class: 'gt-meta' }, h('div', { class: 'gt-round', id: 'round' }, ''), h('div', { class: 'bn-hearts', id: 'hearts' }, '')),
      h('div', { class: 'gt-bin', id: 'bits' })),
    h('div', { class: 'bn-target hidden', id: 'target' }, h('b', { id: 'tgL' }, ''), h('span', { id: 'tgS', dir: 'ltr' }, '')),
    h('div', { class: 'bn-msg', id: 'msg' }),
    h('div', { class: 'banner hidden', id: 'banner' }),
    h('div', { class: 'center-start', id: 'startBox' },
      h('div', { class: 'brief' },
        h('h2', {}, 'الأبواب السبعة: رسائل سيلك لينك'),
        h('p', {}, 'زيرو خطف حروف الرسالة. ضوّي الأبواب اللي مجموعها رقم الحرف لترجّعه.'),
        h('div', { class: 'chips' }, h('span', {}, '👆 المس الباب'), h('span', {}, '64 دايماً مضوّي'), h('span', {}, 'H = 64 + 8')),
        h('button', { class: 'cta', id: 'goBtn' }, '▶ يلا'))));
  hud.append(ui);
  const $ = id => ui.querySelector('#' + id);
  // أسماء الأبواب ما تغطّي بعضها ولا تنقص عن حافة الشاشة: الاسم يختفي ويبقى الرقم
  function declutter() {
    const W = innerWidth, vis = labels.filter(l => l.el.style.display !== 'none' && l.el.isConnected);
    vis.forEach(l => l.el.classList.remove('compact'));
    const R = vis.map(l => l.el.getBoundingClientRect());
    vis.forEach((l, i) => {
      let hit = R[i].left < 4 || R[i].right > W - 4;
      for (let j = 0; j < vis.length && !hit; j++) if (j !== i) { const a = R[i], b = R[j]; hit = a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; }
      if (hit) l.el.classList.add('compact');
    });
  }
  function banner(text, cls = '', dur = 1.6) { const b = $('banner'); b.className = 'banner ' + cls; b.textContent = text; clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.add('hidden'), dur * 1000); }

  // ---------- الحالة ----------
  let ST = 0, cfg = STAGES[0], active = [];
  const S = { phase: 'brief', on: new Set(), hearts: 3, lost: 0, idx: 0, spawnT: 0, kills: 0, fast: 0, t: 0, lastKill: 0 };
  const drones = [];
  const val = i => 1 << active.indexOf(i);
  const sum = () => [...S.on].reduce((a, i) => a + val(i), 0);

  // أدوات الحقيبة (بالنقر فقط، طلب المستخدم 21/12): حجر القلعة بعد ما تنقره بيصدّ الضربة الجاية، الخطوة الصامتة بتبطّئ الدرونات لباقي المرحلة،
  // والمتحكّم المنطقي بيسقط أقرب درون. كل أداة مرة بكل مرحلة
  let quiet = false; // الخطوة الصامتة مفعّلة بهالمرحلة
  const AB = abilityBar(ui, {
    citadel_stone: { charges: 1, passive: true, ready: () => S.phase === 'run' },
    silent_step: { charges: 1, ready: () => S.phase === 'run' && !quiet, use: () => { if (quiet) return false; quiet = true; banner('👣 الدرونات صارت أبطأ', 'good', 1.2); } },
    logic_ctrl: { charges: 1, ready: () => S.phase === 'run' && drones.some(d => !d.dead), use: () => {
      const d = drones.filter(d => !d.dead).sort((a, b) => a.r - b.r)[0]; if (!d) return false;
      kill(d, true); banner('🤖 المتحكّم أسقطه', 'good', 1.2);
    } }
  }, { left: 'auto', right: 'max(28px, env(safe-area-inset-right))', bottom: 'calc(max(10px, env(safe-area-inset-bottom)) + 66px)' });
  const slow = () => (quiet ? 0.6 : 1);

  function bitsUpd() {
    const d = $('bits'); d.innerHTML = '';
    const row = h('div', { class: 'gt-bits' });
    active.slice().reverse().forEach(i => row.append(h('i', { class: S.on.has(i) ? 'on' : '' }, h('b', {}, S.on.has(i) ? '1' : '0'), h('small', {}, String(val(i))))));
    const n = sum(), ch = n >= 65 && n <= 90 ? String.fromCharCode(n) : '';
    d.append(row, h('div', { class: 'gt-sum' + (ch ? ' ok' : '') }, h('span', {}, '= ' + n), h('b', {}, ch || '؟')));
    $('round').textContent = `${ST + 1}/${STAGES.length}`;
    // الرسالة: الحروف المرجّعة والفاضية
    const m = $('msg'); m.innerHTML = '';
    [...cfg.word].forEach((c, k) => m.append(h('i', { class: k < S.got ? 'ok' : '' }, c)));
    $('hearts').textContent = '❤'.repeat(S.hearts) + '♡'.repeat(Math.max(0, 3 - S.hearts));
  }
  function gateLook(i) {
    const on = S.on.has(i);
    padM[i].emissive.set(on ? 0x3dff9a : 0xffc04a); padM[i].emissiveIntensity = on ? 1.6 : 0.3;
    beams[i].material.opacity = on ? 0.32 : 0; lampL[i].intensity = on ? 300 : 0;
    labels[i].el.classList.toggle('on', on);
  }
  const K64 = () => active[6]; // باب كيسان = 64: ثابت مضوّي لأن كل حرف كبير بيبدأ فيه
  function toggle(i) {
    if (S.phase !== 'run' || !active.includes(i)) return;
    if (i === K64()) { banner('64 ثابت: كل حرف كبير بيبدأ فيه', '', 1.6); return; }
    if (S.on.has(i)) S.on.delete(i); else S.on.add(i);
    sfx('click', 0.6, S.on.has(i) ? 1.5 : 0.9); gateLook(i); bitsUpd();
    hand.visible = false; handEl.style.display = 'none';
    check();
  }
  // أي درون رقمه = المجموع ينضرب
  function check() {
    const n = sum(); if (!n) return;
    const d = drones.filter(d => !d.dead && d.n === n).sort((a, b) => a.r - b.r)[0];
    if (d) kill(d);
  }
  function kill(d, auto) {
    d.dead = true; S.kills++;
    const lit = [...S.on];
    const p = d.g.position.clone();
    // أشعة من الأبواب المضاءة للدرون
    lit.forEach((i, k) => {
      const gp = gatePos(GATES[i], 0.9), a = new THREE.Vector3(gp.x, 6, gp.y), len = a.distanceTo(p);
      const ray = add(model, new THREE.CylinderGeometry(0.5, 0.5, len, 8), new THREE.MeshBasicMaterial({ color: 0x9fffc8, transparent: true, opacity: 0.9 }), (a.x + p.x) / 2, (a.y + p.y) / 2, (a.z + p.z) / 2);
      ray.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p.clone().sub(a).normalize());
      fx.push({ m: ray, t: 0.5 });
      setTimeout(() => sfx('ok', 0.5, 1 + k * 0.12), k * 80);
    });
    const ring = add(model, new THREE.RingGeometry(1, 1.4, 40), new THREE.MeshBasicMaterial({ color: 0xbfffe0, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }), p.x, p.y, p.z);
    ring.rotation.x = -Math.PI / 2; fx.push({ m: ring, t: 0.7, grow: 18 });
    sfx('boom', 0.5, 1.3); E.shake(0.4);
    d.el.classList.add('hit'); setTimeout(() => { model.remove(d.g); d.lo.element.remove(); }, 350);
    const fast = S.t - d.born < 6;
    S.got++;
    if (!auto) banner(`\u2066${String.fromCharCode(d.n)} = ${bin(d.n, 7)} = ${d.n}\u2069${fast ? ' ⚡' : ''}`, 'good', 1.6);
    // الأبواب تنطفي لحالها بعد الضربة (الرقم الجاي من الصفر)
    setTimeout(() => { S.on.clear(); S.on.add(K64()); active.forEach(gateLook); bitsUpd(); }, 450);
  }
  const fx = [];

  // ---------- المراحل ----------
  function setupStage() {
    cfg = STAGES[ST]; active = cfg.gates.map(id => GATES.findIndex(g => g.id === id));
    S.on.clear(); S.idx = 0; S.spawnT = 1.5; S.hearts = 3; S.got = 0; S.queue = cfg.nums.slice();
    S.on.add(K64());
    drones.splice(0).forEach(d => { model.remove(d.g); d.lo.element.remove(); });
    AB.recharge('citadel_stone'); AB.recharge('logic_ctrl'); AB.recharge('silent_step'); quiet = false;
    GATES.forEach((g, i) => {
      const on = active.includes(i);
      pads[i].visible = on; arrows[i].visible = false; labels[i].lo.visible = on; labels[i].el.style.display = on ? '' : 'none';
      if (on) { labels[i].el.innerHTML = ''; labels[i].el.append(h('em', {}, String(val(i)) + (val(i) === 64 ? ' 🔒' : '')), h('span', { class: 'gn' }, ' ' + g.name)); }
      gateLook(i);
    });
    bitsUpd();
    banner([`📨 رجّع «HI» · \u2066A = 64 + 1\u2069`, '📨 رجّع «SILK» · درونين سوا'][ST], '', 2.6);
    if (ST) zero.glitch();
    S.phase = 'run';
  }
  function spawn() {
    const n = S.queue.shift(); S.idx++; const boss = false;
    const g = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2a1a, emissiveIntensity: 1.6, flatShading: true });
    add(g, new THREE.OctahedronGeometry(boss ? 3.2 : 2, 0), m, 0, 0, 0);
    const r = add(g, new THREE.TorusGeometry(boss ? 4.5 : 3, 0.18, 6, 28), new THREE.MeshBasicMaterial({ color: 0xff3b30 }), 0, 0, 0); r.rotation.x = Math.PI / 2;
    // من خارج السور، بزاوية عشوائية، باتجاه الجامع
    const ang = Math.random() * Math.PI * 2, R0 = 1.45;
    const d = { n, g, r: 1, ang, R0, boss, born: S.t, dead: false, speed: cfg.speed * (boss ? 0.75 : 1) };
    // على الدرون: الحرف وترتيبه بالأبجدية (الشيفرة = 64 + الترتيب)
    const el = h('div', { class: 'bn-drone mini' + (boss ? ' boss' : '') }, h('b', {}, String.fromCharCode(n))); const lo = new CSS2DObject(el); lo.position.set(0, boss ? 7 : 5.5, 0); g.add(lo);
    d.el = el; d.lo = lo; model.add(g); drones.push(d);
    pos(d);
    sfx('glitch', 0.3, 1.3);
    // أول درون: اليد تشير للباب الصحيح
    if (ST === 0 && S.idx === 1) { const gi = active.find(i => !!(n & val(i)) !== S.on.has(i)), gp = gatePos(GATES[gi], 0.9); hand.position.set(gp.x, 6, gp.y); hand.visible = true; handEl.style.display = ''; }
    if (ST === 0 && S.idx === 1) banner(`ضوّي باب ${ord(n)}: \u2066${String.fromCharCode(n)} = 64 + ${ord(n)}\u2069`, '', 3.2);
  }
  function pos(d) { d.g.position.set(Math.cos(d.ang) * A * d.R0 * d.r, 6 + Math.sin(S.t * 3 + d.ang) * 0.6, -Math.sin(d.ang) * B * d.R0 * d.r - 6 * (1 - d.r)); }
  function hit(d) {
    d.dead = true; model.remove(d.g); d.lo.element.remove();
    if (AB.armed('citadel_stone')) { banner('🪨 حجر القلعة صدّ الضربة', 'good', 1.4); return; }
    S.hearts--; S.lost++; zero.glitch(); sfx('err', 0.6); E.shake(1); bitsUpd();
    S.queue.unshift(d.n); // الحرف المخطوف لازم يرجع
    banner(`💔 \u2066${String.fromCharCode(d.n)} = ${bin(d.n, 7)}\u2069`, 'bad', 1.8);
    if (S.hearts <= 0) {
      S.phase = 'lost';
      drones.splice(0).forEach(x => { model.remove(x.g); x.lo.element.remove(); });
      setTimeout(() => { banner('نعيد المرحلة', 'bad', 1.4); setupStage(); }, 1600);
    }
  }
  function stageDone() {
    S.phase = 'between'; sfx('win'); E.shake(0.6);
    active.forEach(i => { beams[i].material.opacity = 0.8; padM[i].emissive.set(0x9fffc8); padM[i].emissiveIntensity = 3; });
    banner(ST < STAGES.length - 1 ? `✨ وصلت «${cfg.word}»` : '✨ SILK وصلت… الخط رجع!', 'good', 2.2);
    setTimeout(() => { if (ST < STAGES.length - 1) { ST++; setupStage(); } else finale(); }, 2400);
  }
  function finale() {
    S.phase = 'done'; setMusic('calm');
    const c = ORIGIN.clone();
    E.camTo([c.x + 30, c.y + 120, c.z + 140], [c.x, c.y + 20, c.z], 3).then(() => {
      const stars = S.lost === 0 ? 3 : S.lost <= 3 ? 2 : 1;
      complete(stars, 'بعتّ «HI» و«SILK» حرف حرف بـ 7 بت: هاد ترميز ASCII، وهيك بيكتب كل حاسوب أي نص. كل حرف كبير = 64 + ترتيبه.');
    });
  }

  // ---------- الإدخال: لمسة قرب باب (≤ 60px) تبدّله ----------
  const canvas = E.renderer.domElement;
  const pd = e => {
    if (S.phase !== 'run') return;
    const r = canvas.getBoundingClientRect(); let best = null;
    active.forEach(i => { const gp = gatePos(GATES[i], 0.95), w = model.localToWorld(new THREE.Vector3(gp.x, 3, gp.y)).project(E.camera);
      const d = Math.hypot(r.left + (w.x + 1) / 2 * r.width - e.clientX, r.top + (1 - w.y) / 2 * r.height - e.clientY);
      if (d < 60 && (!best || d < best.d)) best = { d, i }; });
    if (best) toggle(best.i);
  };
  canvas.addEventListener('pointerdown', pd);
  $('goBtn').onclick = () => { $('startBox').remove(); sfx('click'); setMusic('tense'); setupStage(); };

  // ---------- الحلقة ----------
  function step(dt, time) {
    S.t += dt;
    for (let k = fx.length - 1; k >= 0; k--) { const f = fx[k]; f.t -= dt; f.m.material.opacity = Math.max(0, f.t * 1.6); if (f.grow) f.m.scale.multiplyScalar(1 + dt * f.grow * 0.2); if (f.t <= 0) { model.remove(f.m); fx.splice(k, 1); } }
    drones.forEach(d => { if (!d.dead) d.g.rotation.y += dt * 2; });
    if (S.phase !== 'run') return;
    // ولادة الدرونات
    S.spawnT -= dt;
    const alive = drones.filter(d => !d.dead);
    if (!alive.length && S.spawnT > 0.8) S.spawnT = 0.8; // ما في درون: الجاي بسرعة، بلا انتظار ممل
    if (S.queue.length && S.spawnT <= 0 && alive.length < cfg.max) { spawn(); S.spawnT = cfg.gap; }
    // الحركة نحو المركز
    alive.forEach(d => {
      d.r -= d.speed * slow() * dt / (A * d.R0);
      pos(d);
      d.el.classList.toggle('near', d.r < 0.4);
      if (d.r <= 0.08) hit(d);
    });
    for (let k = drones.length - 1; k >= 0; k--) if (drones[k].dead && !drones[k].g.parent) drones.splice(k, 1);
    // أسهم ذهبية فوق الأبواب اللي لازم تتبدّل للدرون الأقرب (بالمرحلة 1 دايماً، وبعدها لما يقرّب)
    const fr = drones.filter(d => !d.dead).sort((a, b) => a.r - b.r)[0];
    // بطاقة الحرف المطلوب ثابتة تحت (ما بتتداخل مع الأبواب) — ملاحظة المستخدم 2026-12-21
    if ((declutter.t = (declutter.t || 0) + dt) > 0.25) { declutter.t = 0; declutter(); }
    const tg = $('target'); tg.classList.toggle('hidden', !fr); if (fr) { $('tgL').textContent = String.fromCharCode(fr.n); $('tgS').textContent = `= 64 + ${ord(fr.n)}`; tg.classList.toggle('near', fr.r < 0.4); }
    GATES.forEach((g, i) => { arrows[i].visible = !!fr && fr.r < (cfg.guide ? cfg.guide : 9) && active.includes(i) && !!(fr.n & val(i)) !== S.on.has(i); if (arrows[i].visible) arrows[i].position.y = 11 + Math.sin(time * 5 + i) * 1.2; });
    if (S.phase === 'run' && !S.queue.length && !drones.some(d => !d.dead)) stageDone();
  }
  E.on(step);

  function layoutCam() {
    const P = portrait();
    model.rotation.y = P ? Math.PI / 2 : 0;
    const c = ORIGIN;
    if (P) E.camTo([c.x, c.y + 175, c.z + 58], [c.x, c.y, c.z - 6], 1.2);
    else { const asp = (E.dom.clientWidth || innerWidth) / (E.dom.clientHeight || innerHeight), k = Math.max(1, 2.05 / asp) * 1.15; E.camTo([c.x, c.y + 70 * k, c.z + 6 + 60 * k], [c.x, c.y, c.z + 6], 1.2); }
  }
  E.setFollow(null); E.camera.position.copy(ORIGIN).add(new THREE.Vector3(0, 200, 200));
  layoutCam();
  const onOrient = () => { if (S.phase !== 'done') layoutCam(); };
  window.addEventListener('radaa:orient', onOrient);
  window.__mission = { S: () => S, ST: () => ST, active: () => active, drones, toggle, val, GATES };

  return {
    hint() {
      if (S.phase !== 'run') return null;
      const d = drones.filter(d => !d.dead).sort((a, b) => a.r - b.r)[0]; if (!d) return null;
      // أول باب لازم يتبدّل ليقرب المجموع من رقم الدرون
      const i = active.slice().reverse().find(i => !!(d.n & val(i)) !== S.on.has(i)); if (i == null) return null;
      const gp = gatePos(GATES[i], 0.9); hand.position.set(gp.x, 6, gp.y); hand.visible = true; handEl.style.display = '';
      return { off() { hand.visible = false; handEl.style.display = 'none'; } };
    },
    onReward() { return null; },
    stop() {
      E.off(step); window.removeEventListener('radaa:orient', onOrient); AB.remove();
      canvas.removeEventListener('pointerdown', pd);
      labels.forEach(l => l.el.remove()); handEl.remove(); drones.forEach(d => d.lo.element.remove()); E.scene.remove(root);
      W.hemi.intensity = saved.hemi; W.moonL.intensity = saved.moon; E.scene.fog.density = saved.fog;
      setMusic('calm');
    }
  };
}
