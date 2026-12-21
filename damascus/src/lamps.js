// الجامع الأموي: «قناديل الأموي» (اختيار المستخدم 2026-12-21 08:35: «زيرو عم ينتشر بالقناديل»، بدّو شي بجنن)
// حرم الأموي بأعمدته وقناطره، وقناديل نحاسية معلّقة مربوطة بخيوط سيلك لينك المضيئة (شبكة = رسم بياني).
// زيرو يدخل قنديلاً، والأحمر يمشي على الخيوط من قنديل لجاره. اللاعب يقصّ الخيط بلمسة (عدد القصّات محدود)
// قبل ما يوصل الأحمر، ليحمي القنديل الذهبي (قبة النسر) وأكبر عدد من القناديل.
// المفهوم: الفيروس بالشبكة ينتشر كالعدوى؛ الجدار الناري = قطع أقل عدد خطوط يعزل الشبكة (Min Cut)، والجسور أهم نقطة.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { sfx, setMusic } from './audio.js';
import { h } from './ui.js';
import { zero } from './radaa.js';
import * as TX from './textures.js';

const ORIGIN = new THREE.Vector3(3000, -600, -3000);
const LY = 7; // ارتفاع القناديل
// المراحل: n = [x, z]، e = خيوط، z = بداية زيرو، g = القنديل الذهبي، cuts = القصّات، T = ثواني الخيط، s3/s2 = عتبات النجوم (قناديل منقذة)
const grid = () => { const n = [], e = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) n.push([-14 + c * 7, -7 + r * 7]); for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) { const i = r * 5 + c; if (c < 4) e.push([i, i + 1]); if (r < 2) e.push([i, i + 5]); } return { n, e }; };
const LEVELS = [
  { n: [[-14, 0], [-9, 0], [-4, 0], [1, 0], [5, -4], [5, 4], [10, 0], [-9, 6], [-4, -6], [10, -7], [10, 7]],
    e: [[0, 1], [1, 2], [2, 3], [3, 4], [3, 5], [4, 6], [5, 6], [1, 7], [2, 8], [4, 9], [5, 10]], z: [0], g: 6, cuts: 2, T: 2.4, s3: 10, s2: 7,
    tip: 'الأحمر ماشي بالخيط! المس الخيط قدّامه لتقصّه ✂' },
  { n: [[-15, 0], [-11, -5], [-11, 5], [-7, 0], [-7, -7], [-7, 7], [-1, 0], [4, -5], [4, 5], [9, 0], [9, -7], [9, 7], [14, 0]],
    e: [[0, 1], [0, 2], [1, 3], [2, 3], [1, 4], [2, 5], [3, 4], [3, 5], [3, 6], [5, 8], [6, 7], [6, 8], [7, 9], [8, 9], [7, 10], [8, 11], [9, 12], [10, 12], [11, 12]], z: [0], g: 9, cuts: 2, T: 1.6, s3: 7, s2: 5,
    tip: 'في جسرين بين الجهتين… اقطعهم قبل ما يوصلهم زيرو' },
  Object.assign(grid(), { z: [0, 14], g: 7, cuts: 5, T: 1.5, s3: 12, s2: 8, tip: 'زيرو دخل من مكانين! اعزل كل واحد بأقل قصّات' })
];

function carpetTex() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#6e1420'; g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#d9a441'; g.lineWidth = 3;
  for (let k = 0; k < 4; k++) { const x = k * 64; g.beginPath(); g.moveTo(x + 8, 120); g.lineTo(x + 8, 50); g.arc(x + 32, 50, 24, Math.PI, 0); g.lineTo(x + 56, 120); g.stroke(); g.fillStyle = '#123a5a'; g.beginPath(); g.arc(x + 32, 64, 6, 0, 7); g.fill(); }
  g.fillStyle = '#d9a441'; g.fillRect(0, 124, 256, 4);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(10, 12); t.anisotropy = 4; return t;
}

// ---------- حرم الجامع: سجاد، صفّين أعمدة بقناطر طابقين، جدار بنوافذ وشريط فسيفساء ----------
function buildHall(p) {
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); p.add(m); return m; };
  const stoneM = new THREE.MeshStandardMaterial({ map: TX.ablaq([4, 1]), color: 0xe6d8bc, roughness: 0.8 });
  const colM = new THREE.MeshStandardMaterial({ color: 0xece4d0, roughness: 0.45 });
  const mos = TX.mosaic([8, 1]);
  const goldM = new THREE.MeshStandardMaterial({ map: mos, emissive: 0xffc04a, emissiveMap: mos, emissiveIntensity: 0.3, roughness: 0.6 });
  const winM = new THREE.MeshBasicMaterial({ color: 0x5a7fc0 });
  add(new THREE.BoxGeometry(70, 1, 50), new THREE.MeshStandardMaterial({ map: carpetTex(), roughness: 0.95 }), 0, -0.5, 0);
  for (const z of [-13, 13]) for (let i = 0; i <= 8; i++) {
    const x = -24 + i * 6;
    add(new THREE.CylinderGeometry(0.6, 0.7, 10, 14), colM, x, 5, z);
    add(new THREE.BoxGeometry(1.6, 0.5, 1.6), stoneM, x, 10.2, z);
    if (i < 8) {
      add(new THREE.TorusGeometry(2.7, 0.45, 6, 16, Math.PI), stoneM, x + 3, 10.4, z);
      for (const k of [1.5, 4.5]) add(new THREE.TorusGeometry(1.2, 0.25, 5, 12, Math.PI), stoneM, x + k, 14, z);
    }
  }
  for (const z of [-13, 13]) add(new THREE.BoxGeometry(50, 1, 1.2), stoneM, 0, 13.2, z);
  // جدار القبلة البعيد: نوافذ بقناطر وشريط فسيفساء ذهبي
  add(new THREE.BoxGeometry(70, 22, 1), stoneM, 0, 11, -22);
  add(new THREE.BoxGeometry(70, 3, 1.2), goldM, 0, 17, -21.6);
  for (let i = 0; i < 9; i++) { const w = add(new THREE.BoxGeometry(2.2, 4, 0.3), winM, -28 + i * 7, 9, -21.4); }
  for (const x of [-33, 33]) add(new THREE.BoxGeometry(1, 22, 50), stoneM, x, 11, 0);
  // دائرة ضوء تحت قبة النسر
  const ring = add(new THREE.RingGeometry(3.6, 4.2, 48), new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, opacity: 0.5, side: THREE.DoubleSide }), 0, 0.05, 0);
  ring.rotation.x = -Math.PI / 2;
  return ring;
}

export function startLamps(ctx) {
  const { E, W, hud, complete } = ctx;
  const saved = { hemi: W.hemi.intensity, moon: W.moonL.intensity, fog: E.scene.fog.density };
  W.hemi.intensity = 0.5; W.moonL.intensity = 0.25; E.scene.fog.density = 0.001;
  const root = new THREE.Group(); root.position.copy(ORIGIN); E.scene.add(root);
  root.add(new THREE.Mesh(new THREE.SphereGeometry(400, 24, 16), new THREE.MeshBasicMaterial({ color: 0x07090f, side: THREE.BackSide, fog: false })));
  const hall = new THREE.Group(); root.add(hall);
  const domeRing = buildHall(hall);
  const warm = new THREE.PointLight(0xffc880, 60, 90, 1.4); warm.position.set(0, 20, 4); hall.add(warm);
  const portrait = () => (E.dom.clientWidth || innerWidth) < (E.dom.clientHeight || innerHeight);

  // ---------- مواد القناديل والخيوط ----------
  const brassM = new THREE.MeshStandardMaterial({ color: 0xb8892f, metalness: 0.9, roughness: 0.3 });
  const glassOn = new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffb84a, emissiveIntensity: 1.1, roughness: 0.3, transparent: true, opacity: 0.95 });
  const glassGold = new THREE.MeshStandardMaterial({ color: 0xfff0b0, emissive: 0xffd040, emissiveIntensity: 1.6, roughness: 0.2 });
  const glassRed = new THREE.MeshStandardMaterial({ color: 0x550000, emissive: 0xff1a1a, emissiveIntensity: 2.2, roughness: 0.4 });
  const chainM = new THREE.LineBasicMaterial({ color: 0x8a6a3a, transparent: true, opacity: 0.35 });
  const fiberGeo = new THREE.CylinderGeometry(0.16, 0.16, 1, 8); fiberGeo.translate(0, 0.5, 0); fiberGeo.rotateX(Math.PI / 2); // على طول z من 0 إلى 1
  const lampGeo = new THREE.SphereGeometry(0.9, 18, 12), capGeo = new THREE.ConeGeometry(0.42, 0.7, 12), tipGeo = new THREE.ConeGeometry(0.35, 0.6, 10);
  const pulseGeo = new THREE.SphereGeometry(0.45, 12, 8), pulseM = new THREE.MeshBasicMaterial({ color: 0xff3030 });

  const net = new THREE.Group(); hall.add(net);
  let L = null, lv = 0, nodes = [], edges = [], pulses = [], fx = [];
  const S = { phase: 'brief', cuts: 0, inf: 0, stars: [], fails: 0, t: 0, started: false, firstCutHint: true };
  const handEl = h('div', {}, h('span', { class: 'gt-hand' }, '👆')); const hand = new CSS2DObject(handEl); hand.visible = false; net.add(hand);
  const goldTagEl = h('div', { class: 'lm-gold' }, 'قنديل قبة النسر'); const goldTag = new CSS2DObject(goldTagEl); net.add(goldTag);

  function buildLevel() {
    while (net.children.length) net.remove(net.children[0]);
    net.add(hand); net.add(goldTag);
    pulses = []; L = LEVELS[lv];
    nodes = L.n.map(([x, z], i) => {
      const g = new THREE.Group(); g.position.set(x, LY, z); net.add(g);
      const gold = i === L.g;
      const glass = new THREE.Mesh(lampGeo, gold ? glassGold : glassOn); glass.scale.set(1, 1.25, 1); if (gold) glass.scale.multiplyScalar(1.35); g.add(glass);
      const cap = new THREE.Mesh(capGeo, brassM); cap.position.y = gold ? 1.8 : 1.35; g.add(cap);
      const tip = new THREE.Mesh(tipGeo, brassM); tip.position.y = gold ? -1.7 : -1.3; tip.rotation.x = Math.PI; g.add(tip);
      const chain = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 1.6, 0), new THREE.Vector3(0, 16, 0)]), chainM); g.add(chain);
      return { g, glass, gold, inf: false, x, z, flick: Math.random() * 6 };
    });
    goldTag.position.set(nodes[L.g].x, LY + 3.2, nodes[L.g].z);
    domeRing.position.set(nodes[L.g].x, 0.05, nodes[L.g].z);
    edges = L.e.map(([a, b]) => {
      const A = nodes[a].g.position, B = nodes[b].g.position;
      const m = new THREE.Mesh(fiberGeo, new THREE.MeshBasicMaterial({ color: 0x7fe0ff, transparent: true, opacity: 0.9 }));
      m.position.copy(A); m.lookAt(B); m.scale.set(1, 1, A.distanceTo(B)); net.add(m);
      return { a, b, m, cut: false, fall: 0 };
    });
    S.cuts = L.cuts; S.started = false; S.phase = 'ready'; hudUpd();
  }
  const ui = h('div', { class: 'hud lm-hud' },
    h('div', { class: 'hud-top' },
      h('div', { class: 'gt-meta' }, h('div', { class: 'gt-round', id: 'round' }, ''), h('div', { class: 'lm-saved', id: 'saved' }, '')),
      h('div', { class: 'lm-cuts', id: 'cuts' }, '')),
    h('div', { class: 'banner hidden', id: 'banner' }),
    h('div', { class: 'center-start', id: 'startBox' },
      h('div', { class: 'brief' },
        h('h2', {}, 'قناديل الأموي'),
        h('p', {}, 'زيرو دخل شبكة قناديل الحرم، والأحمر بيمشي بخيوط سيلك لينك من قنديل لقنديل. قصّ الخيوط قبل ما يوصل، واحمي القنديل الذهبي.'),
        h('div', { class: 'chips' }, h('span', {}, '👆 المس الخيط = ✂'), h('span', {}, '✂ القصّات محدودة'), h('span', {}, '🟡 احمي الذهبي')),
        h('button', { class: 'cta', id: 'goBtn' }, '▶ يلا'))));
  hud.append(ui);
  const $ = id => ui.querySelector('#' + id);
  function banner(text, cls = '', dur = 1.6) { const b = $('banner'); b.className = 'banner ' + cls; b.textContent = text; clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.add('hidden'), dur * 1000); }
  const safeCount = () => nodes.filter((n, i) => !n.inf && !L.z.includes(i)).length;
  const total = () => nodes.length - L.z.length;
  function hudUpd() {
    $('round').textContent = `${lv + 1}/3`;
    $('cuts').textContent = '✂'.repeat(S.cuts) || '✂ 0';
    $('cuts').classList.toggle('empty', S.cuts === 0);
    $('saved').textContent = L ? `💡 ${safeCount()}/${total()}` : '';
  }

  // ---------- العدوى ----------
  function infect(i) {
    const n = nodes[i]; if (n.inf) return;
    n.inf = true; n.glass.material = glassRed; sfx('err', 0.25, 0.6 + Math.random() * 0.3);
    burst(n.g.position, 0xff3030, 1.6);
    if (n.gold) { lose(); return; }
    edges.forEach((e, k) => {
      if (e.cut) return;
      const o = e.a === i ? e.b : e.b === i ? e.a : -1;
      if (o < 0 || nodes[o].inf || pulses.some(p => p.e === k)) return;
      const m = new THREE.Mesh(pulseGeo, pulseM); net.add(m);
      pulses.push({ e: k, from: i, to: o, p: 0, m });
    });
    hudUpd();
  }
  function burst(p, color, s = 1) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.1, 28), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: false }));
    m.position.copy(p); m.lookAt(E.camera.position); m.scale.setScalar(s); net.add(m); fx.push({ m, t: 0.6 });
  }
  function cut(k) {
    const e = edges[k]; if (e.cut || S.cuts <= 0 || S.phase !== 'play') return;
    e.cut = true; S.cuts--; e.m.material.color.set(0x556070); e.fall = 1;
    const mid = nodes[e.a].g.position.clone().lerp(nodes[e.b].g.position, 0.5);
    burst(mid, 0x9fffff, 1.2); sfx('click', 0.6, 1.6); E.shake(0.15); hideHand();
    // الأحمر اللي كان ماشي على هالخيط بينطفي
    pulses.filter(p => p.e === k).forEach(p => { net.remove(p.m); burst(p.m.position, 0xffffff, 0.8); });
    pulses = pulses.filter(p => p.e !== k);
    hudUpd();
  }
  function start() {
    S.phase = 'play'; S.t = 0;
    L.z.forEach(i => { infect(i); }); zero.glitch(); E.shake(0.3);
    banner(L.tip, '', 3.6);
    if (lv === 0) setTimeout(showHand, 900);
  }
  function lose() {
    if (S.phase !== 'play') return;
    S.phase = 'end'; S.fails++; sfx('err'); E.shake(0.8); zero.glitch();
    banner('💔 زيرو وصل للقنديل الذهبي… منعيد', 'bad', 2.2);
    setTimeout(() => { buildLevel(); setTimeout(start, 900); }, 2400);
  }
  function levelEnd() {
    S.phase = 'end';
    const sv = safeCount(), st = sv >= L.s3 ? 3 : sv >= L.s2 ? 2 : 1;
    S.stars.push(st); sfx('win'); E.shake(0.4);
    nodes.forEach(n => { if (!n.inf) n.g.scale.setScalar(1.25); });
    banner(`✨ زيرو انعزل! أنقذت 💡 ${sv}/${total()} ${'★'.repeat(st)}`, 'good', 2.4);
    setTimeout(() => { if (lv < LEVELS.length - 1) { lv++; buildLevel(); setTimeout(start, 1100); } else finale(); }, 2600);
  }
  function finale() {
    S.phase = 'done'; setMusic('calm');
    nodes.forEach(n => { if (!n.inf) n.glass.material = glassGold; });
    const c = root.localToWorld(new THREE.Vector3(0, 8, -6));
    E.camTo([c.x, c.y + 10, c.z + 42], [c.x, c.y + 2, c.z - 8], 3).then(() => {
      const stars = Math.max(1, Math.round(S.stars.reduce((a, b) => a + b, 0) / S.stars.length) - (S.fails > 2 ? 1 : 0));
      complete(stars,
        'عزلت زيرو بأقل عدد قصّات: هاد اسمه «جدار ناري» (Firewall). بالرياضيات اسمها «القطع الأصغر» (Min Cut)، وهيك بتحمي شبكات الألياف والشركات حالها من الفيروسات.',
        'الفيروس بالشبكة بيمشي متل العدوى: كل جهاز بيعدي جيرانه. الذكي ما بيقص جنب الفيروس بس، بيقص الجسور قبل ما توصلها العدوى.');
    });
  }

  // ---------- تلميح: الخيط اللي قدّام الأحمر على أقصر طريق للذهبي ----------
  function hintEdge() {
    const adj = nodes.map(() => []); edges.forEach((e, k) => { if (!e.cut) { adj[e.a].push([e.b, k]); adj[e.b].push([e.a, k]); } });
    const prev = new Array(nodes.length).fill(null), seen = new Set([L.g]), q = [L.g];
    while (q.length) { const u = q.shift(); if (nodes[u].inf) { // أول قنديل مصاب على الطريق: الخيط اللي طالع منه
        const k = prev[u]; return k == null ? -1 : k; }
      for (const [v, k] of adj[u]) if (!seen.has(v)) { seen.add(v); prev[v] = k; q.push(v); } }
    return -1;
  }
  function showHand() {
    if (S.phase !== 'play' || S.cuts <= 0) return false;
    const k = hintEdge(); if (k < 0) return false;
    const e = edges[k], mid = nodes[e.a].g.position.clone().lerp(nodes[e.b].g.position, 0.5);
    hand.position.copy(mid).setY(LY + 0.8); hand.visible = true; handEl.style.display = ''; return true;
  }
  function hideHand() { hand.visible = false; handEl.style.display = 'none'; }

  // ---------- الإدخال: أقرب خيط للمسة على الشاشة ----------
  const canvas = E.renderer.domElement;
  const scr = v => { const p = v.clone().project(E.camera), r = canvas.getBoundingClientRect(); return [r.left + (p.x + 1) / 2 * r.width, r.top + (1 - p.y) / 2 * r.height]; };
  const pd = e => {
    if (S.phase !== 'play') return;
    let best = -1, bd = 34;
    edges.forEach((ed, k) => {
      if (ed.cut) return;
      const [ax, ay] = scr(nodes[ed.a].g.getWorldPosition(new THREE.Vector3())), [bx, by] = scr(nodes[ed.b].g.getWorldPosition(new THREE.Vector3()));
      const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0.12, Math.min(0.88, ((e.clientX - ax) * dx + (e.clientY - ay) * dy) / l2));
      const d = Math.hypot(ax + dx * t - e.clientX, ay + dy * t - e.clientY);
      if (d < bd) { bd = d; best = k; }
    });
    if (best >= 0) cut(best);
  };
  canvas.addEventListener('pointerdown', pd);
  $('goBtn').onclick = () => { $('startBox').remove(); sfx('click'); setMusic('tense'); start(); };

  function step(dt, time) {
    for (let k = fx.length - 1; k >= 0; k--) { const f = fx[k]; f.t -= dt; f.m.material.opacity = Math.max(0, f.t * 1.6); f.m.scale.multiplyScalar(1 + dt * 2.2); if (f.t <= 0) { net.remove(f.m); fx.splice(k, 1); } }
    nodes.forEach(n => { n.g.rotation.y = Math.sin(time * 0.8 + n.flick) * 0.12; if (n.inf) n.glass.scale.setScalar(1 + Math.sin(time * 18 + n.flick) * 0.06).multiply(new THREE.Vector3(1, 1.25, 1)); });
    edges.forEach(e => { if (e.fall > 0) { e.fall = Math.max(0, e.fall - dt * 1.5); e.m.material.opacity = 0.15 + e.fall * 0.75; } });
    if (hand.visible) hand.position.y = LY + 0.8 + Math.sin(time * 5) * 0.3;
    domeRing.material.opacity = 0.35 + Math.sin(time * 2) * 0.15;
    if (S.phase !== 'play') return;
    S.t += dt;
    for (let k = pulses.length - 1; k >= 0; k--) {
      const p = pulses[k], e = edges[p.e];
      p.p += dt / L.T;
      const A = nodes[p.from].g.position, B = nodes[p.to].g.position;
      p.m.position.copy(A).lerp(B, Math.min(1, p.p));
      e.m.material.color.setRGB(0.5 + 0.5 * Math.min(1, p.p), 0.88 * (1 - p.p), 1 - p.p);
      if (p.p >= 1) { net.remove(p.m); pulses.splice(k, 1); e.m.material.color.set(0xff3030); infect(p.to); if (S.phase !== 'play') return; }
    }
    if (S.t > 0.5 && !pulses.length) levelEnd();
  }
  E.on(step);
  buildLevel();

  // الكاميرا: من قدّام الحرم ولفوق، والشبكة كلها ضمن الشاشة؛ بالطول نلفّ الحرم 90°
  function layoutCam() {
    const P = portrait();
    hall.rotation.y = P ? Math.PI / 2 : 0;
    const w = E.dom.clientWidth || innerWidth, hh = E.dom.clientHeight || innerHeight, asp = w / hh;
    const t = Math.tan(E.camera.fov * Math.PI / 360);
    const hx = P ? 11 : 18.5, hz = P ? 18.5 : 11;
    const d = Math.max(hx / (t * asp), hz / t * 0.95) * 1.12;
    const c = root.localToWorld(new THREE.Vector3(0, LY, P ? 1 : 1.5));
    const dir = new THREE.Vector3(0, 0.82, 0.57).normalize();
    E.camTo([c.x + dir.x * d, c.y + dir.y * d, c.z + dir.z * d], [c.x, c.y - 1, c.z - 1], 1.6);
  }
  E.setFollow(null);
  E.camera.position.copy(root.localToWorld(new THREE.Vector3(0, 60, 80)));
  layoutCam();
  const onOrient = () => { if (S.phase !== 'done') layoutCam(); };
  window.addEventListener('radaa:orient', onOrient);
  window.__mission = { S: () => S, lv: () => lv, edges: () => edges, nodes: () => nodes, cut, hintEdge, pulses: () => pulses, E };

  return {
    hint() { if (!showHand()) return null; return { off: hideHand }; },
    onReward() { return null; },
    stop() {
      E.off(step); canvas.removeEventListener('pointerdown', pd); window.removeEventListener('radaa:orient', onOrient);
      handEl.remove(); goldTagEl.remove(); E.scene.remove(root);
      W.hemi.intensity = saved.hemi; W.moonL.intensity = saved.moon; E.scene.fog.density = saved.fog;
      setMusic('calm');
    }
  };
}
