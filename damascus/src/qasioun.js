// المهمة الأخيرة: قمة قاسيون — المواجهة مع زيرو (3D)
// نواة زيرو تطفو فوق البرج. كل أداة جمعها اللاعب في دمشق تكسر طبقة من درعها، بمرحلة قصيرة لكل أداة:
//  1) مفتاح التلغراف: أرسل «نور» بشيفرة مورس، كل حرف يكسر قطعة من الدرع.
//  2) بكرة الضوء: وجّه ضوء سيلك لينك بالمرايا عبر فتحات الدرع الدوّار (السقوط = الانعكاس).
//  3) خاتم الأبواب السبعة: المس عيون زيرو الأربع وهي مفتوحة، فتضربها نسخك كلها بنفس الثانية.
// النهاية: تنطفئ النواة (مكافأة «نواة زيرو المطفأة»).
import * as THREE from 'three';
import { sfx, setMusic } from './audio.js';
import { h } from './ui.js';
import { zero } from './radaa.js';

const SRC = { x: 112, y: 398 }, CORE = { x: 560, y: 72 }, RING = 36, HALF = 30, SC = 0.2;
const MORSE = { 'ن': '-.', 'و': '.--', 'ر': '.-.' };
const WORD = 'نور';
const PHASES = [
  // مرحلة مورس (مفتاح التلغراف) أُلغيت مع لعبة التلغراف (طلب المستخدم 2026-12-20)
  { kind: 'mirror', tool: '🧵', mirrors: [[430, 372], [250, 212]], rocks: [[488, 235, 28]], gaps: 2, gw: 56, spin: 0.8, pulse: 4.4, aim: [430, 372], goal: '🧵 اسحب المرايا · وجّه ضوء سيلك لينك للنواة' },
  { kind: 'eyes', tool: '💍', mirrors: [], rocks: [], gaps: 4, gw: 30, spin: 0.35, pulse: 4.6, goal: '💍 المس كل عين حمرا وهي مفتوحة' }
];
const ang = a => { a %= Math.PI * 2; return a < 0 ? a + Math.PI * 2 : a; };
const adiff = (a, b) => { const d = ang(a - b); return d > Math.PI ? Math.PI * 2 - d : d; };

export function startQasioun(ctx) {
  const { E, W, hud, complete } = ctx;
  const T = W.tower;
  const coreY = W.towerTop.y + 34, planeZ = T.z + 40;
  const to3 = (u, v, z = planeZ) => new THREE.Vector3(T.x + (u - CORE.x) * SC, coreY - (v - CORE.y) * SC, z);
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -planeZ);
  const root = new THREE.Group(); E.scene.add(root);

  // النواة والدرع
  const coreM = new THREE.MeshStandardMaterial({ color: 0x220008, emissive: 0xff1844, emissiveIntensity: 2.2, flatShading: true });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(4, 1), coreM); core.position.copy(to3(CORE.x, CORE.y)); root.add(core);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(7, 24, 16), new THREE.MeshBasicMaterial({ color: 0xff2050, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.position.copy(core.position); root.add(halo);
  const tether = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 34, 6), new THREE.MeshBasicMaterial({ color: 0xff2050, transparent: true, opacity: 0.6 }));
  tether.position.set(T.x, W.towerTop.y + 17, planeZ); root.add(tether);
  const coreLight = new THREE.PointLight(0xff2244, 1500, 220, 1.6); coreLight.position.copy(core.position); root.add(coreLight);
  const shield = new THREE.Group(); shield.position.copy(core.position); root.add(shield);
  const shieldM = new THREE.MeshStandardMaterial({ color: 0x8a93a3, metalness: 0.9, roughness: 0.3, emissive: 0x401018, emissiveIntensity: 0.6 });

  // الكشاف وكابل الطاقة من محطة الحجاز
  const srcP = to3(SRC.x, SRC.y);
  const lampM = new THREE.MeshStandardMaterial({ color: 0x333, metalness: 0.8, roughness: 0.3 });
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, 3, 16), lampM); lamp.position.copy(srcP); root.add(lamp);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(1.5, 20), new THREE.MeshBasicMaterial({ color: 0xfff3c0 })); lens.position.copy(srcP).add(new THREE.Vector3(0, 0, 1.6)); root.add(lens);
  const st = W.hejaz.group.position.clone().add(new THREE.Vector3(0, 20, 0));
  const cable = new THREE.CatmullRomCurve3([st, new THREE.Vector3((st.x + srcP.x) / 2, 90, (st.z + srcP.z) / 2), srcP.clone().add(new THREE.Vector3(0, -2, 0))]);
  root.add(new THREE.Mesh(new THREE.TubeGeometry(cable, 80, 0.5, 6), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.7 })));

  // صخرة طائرة
  const rockM = new THREE.MeshStandardMaterial({ color: 0x7a6250, roughness: 1, flatShading: true });
  const floatRock = (p, r) => { const g = new THREE.Group(); const top = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.3, r * 1.4, 7), rockM); top.position.y = -r * 0.7; g.add(top); g.position.copy(p); return g; };
  root.add(floatRock(srcP.clone().add(new THREE.Vector3(0, -1.6, 0)), 3.4));

  // أشعة (قطع أسطوانية متوهجة)
  const beamCore = new THREE.MeshBasicMaterial({ color: 0xfff6cc });
  const beamGlow = new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
  const segs = [];
  for (let i = 0; i < 10; i++) {
    const a = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1, 8), beamCore), b = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 1, 12), beamGlow);
    root.add(a); root.add(b); segs.push([a, b]);
  }
  const up = new THREE.Vector3(0, 1, 0);
  function setSeg(i, p, q) {
    const [a, b] = segs[i]; const len = p.distanceTo(q);
    [a, b].forEach(m => { m.visible = true; m.position.copy(p).add(q).multiplyScalar(0.5); m.scale.set(1, len, 1); m.quaternion.setFromUnitVectors(up, q.clone().sub(p).normalize()); });
  }

  // شرر
  const NP = 400, spG = new THREE.BufferGeometry(), spP = new Float32Array(NP * 3), spV = [], spL = new Float32Array(NP);
  for (let i = 0; i < NP; i++) spV.push(new THREE.Vector3());
  spG.setAttribute('position', new THREE.BufferAttribute(spP, 3));
  const sparkM = new THREE.PointsMaterial({ color: 0xffb060, size: 1.2, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const sparks = new THREE.Points(spG, sparkM); sparks.frustumCulled = false; root.add(sparks); let spi = 0;
  const burst = (p, n, sp, col) => { for (let k = 0; k < n; k++) { const i = spi++ % NP; spL[i] = 1; spP[i * 3] = p.x; spP[i * 3 + 1] = p.y; spP[i * 3 + 2] = p.z; spV[i].set((Math.random() - 0.5), (Math.random() - 0.5), (Math.random() - 0.5)).normalize().multiplyScalar(sp * (0.3 + Math.random())); } };

  // نبضات الظلام
  const pulses = [];
  const pulseM = () => new THREE.MeshBasicMaterial({ color: 0xff0a3c, transparent: true, opacity: 0.6, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });

  // الزجاج يعكس من وجه واحد (النحاس من الخلف). نلفّ المرآة نصف دورة حتى يواجه زجاجها مصدر الضوء:
  // الكشّاف للمرآة الأولى، والمرآة السابقة لما بعدها (نفس الخط، فالحل ما بيتغيّر)
  function faceLight(i) {
    const m = S.mirrors[i], L = i === 0 ? SRC : S.mirrors[i - 1];
    if ((L.x - m.x) * Math.sin(m.a) - (L.y - m.y) * Math.cos(m.a) < 0) m.a += Math.PI;
  }

  // ---------- الجولة ----------
  let S = { city: 100, t: 0, retries: 0 };
  let phaseObjs = [];
  const eyes = []; // عيون زيرو (المرحلة 3)
  let camReady = false;
  function startPhase(p) {
    phaseObjs.forEach(o => root.remove(o)); phaseObjs = []; eyes.length = 0;
    while (shield.children.length) shield.remove(shield.children[0]);
    const P = PHASES[p];
    Object.assign(S, { phase: p, P, hp: 100, city: Math.max(S.city, 60), rot: 0, pulseT: P.pulse, sel: -1, state: S.state === 'brief' ? 'brief' : 'play', hitting: false, angleInfo: null, letter: 0, entry: '', marked: 0 });
    S.mirrors = P.mirrors.map(([x, y], i) => ({ x, y, a: 0.3 + i * 1.1 }));
    S.mirrors.forEach((m, i) => faceLight(i));
    // المرايا
    S.mirrorObjs = S.mirrors.map(m => {
      const g = new THREE.Group(); g.position.copy(to3(m.x, m.y));
      const pivot = new THREE.Group(); g.add(pivot);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 * SC, 0.6, 3), new THREE.MeshStandardMaterial({ color: 0xdff2ff, metalness: 1, roughness: 0.05, emissive: 0x3a7fb0, emissiveIntensity: 0.6 }));
      pivot.add(glass);
      const frame = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2 * SC + 0.8, 0.4, 3.4), new THREE.MeshStandardMaterial({ color: 0xb08040, metalness: 0.9, roughness: 0.3 }));
      frame.position.y = -0.5; pivot.add(frame);
      const sel = new THREE.Mesh(new THREE.TorusGeometry(7.5, 0.2, 6, 40), new THREE.MeshBasicMaterial({ color: 0x4aa3ff, transparent: true, opacity: 0.25 })); g.add(sel);
      g.add(floatRock(new THREE.Vector3(0, -2.2, 0), 2.6));
      root.add(g); phaseObjs.push(g);
      return { g, pivot, sel };
    });
    P.rocks.forEach(([x, y, r]) => {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r * SC, 0), rockM); m.position.copy(to3(x, y)); m.castShadow = true;
      root.add(m); phaseObjs.push(m);
    });
    if (P.kind === 'morse') {
      // درع كامل من ثلاث قطع: كل حرف صحيح يكسر قطعة
      for (let k = 0; k < 3; k++) {
        const seg = new THREE.Mesh(new THREE.TorusGeometry(RING * SC, 0.9, 8, 24, Math.PI * 2 / 3 - 0.04), shieldM);
        seg.rotation.z = -k * Math.PI * 2 / 3; shield.add(seg);
      }
    } else {
      const gw = P.gw * Math.PI / 180;
      for (let k = 0; k < P.gaps; k++) {
        const a0 = k * Math.PI * 2 / P.gaps + gw / 2, a1 = (k + 1) * Math.PI * 2 / P.gaps - gw / 2;
        const seg = new THREE.Mesh(new THREE.TorusGeometry(RING * SC, 0.7, 8, 24, a1 - a0), shieldM);
        seg.rotation.z = -a1; shield.add(seg);
      }
    }
    if (P.kind === 'eyes') {
      // أربع عيون حول النواة، كل عين تنفتح وتنغلق بإيقاعها
      for (let k = 0; k < 4; k++) {
        const a = Math.PI / 4 + k * Math.PI / 2, r = RING * SC + 4.5;
        const g = new THREE.Group(); g.position.copy(core.position).add(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 1));
        const lid = new THREE.Mesh(new THREE.SphereGeometry(2.2, 20, 14), new THREE.MeshStandardMaterial({ color: 0x2a0a10, metalness: 0.6, roughness: 0.4 }));
        const iris = new THREE.Mesh(new THREE.SphereGeometry(1.3, 16, 12), new THREE.MeshBasicMaterial({ color: 0xff1844 }));
        iris.position.z = 1.3; g.add(lid); g.add(iris);
        const ghost = new THREE.Mesh(new THREE.SphereGeometry(2.8, 16, 12), new THREE.MeshBasicMaterial({ color: 0xf6d27a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
        g.add(ghost); root.add(g); phaseObjs.push(g);
        eyes.push({ g, lid, iris, ghost, ph: k * 1.7 + Math.random(), w: 1.4 + k * 0.25, open: false, marked: false });
      }
    }
    morseUI.classList.toggle('hidden', P.kind !== 'morse'); morseUpd();
    ui.querySelector('.goal-chip').textContent = P.goal;
    ui.querySelector('.goal-chip').classList.toggle('hidden', P.kind === 'morse');
    if (camReady) setCam(P.kind);
    stepsUpd();
    if (S.state !== 'brief') {
      banner(['المرحلة 1 من 2', 'الدرع انكسر! المرحلة الأخيرة'][p], 'info', 2);
      if (p === 1) zero.glitch(); // بلا فقاعات كلام وقت اللعب
    }
  }

  // ---------- واجهة ----------
  const retry = h('button', { class: 'cta hidden', onclick: () => { retry.classList.add('hidden'); startPhase(S.phase); } }, '↺ أعد الجولة');
  const ui = h('div', { class: 'hud qas-hud' },
    h('div', { class: 'hud-top' },
      h('div', { class: 'bar-box' }, h('div', { class: 'bar-lbl' }, '💡 نور دمشق'), h('div', { class: 'prog' }, h('i', { id: 'city', class: 'gold' }))),
      h('div', { class: 'bar-box' }, h('div', { class: 'bar-lbl' }, '☠ قوة النواة'), h('div', { class: 'prog' }, h('i', { id: 'hp', class: 'red' })))),
    h('div', { class: 'goal-chip' }, ''),
    h('div', { class: 'qas-steps', id: 'steps' }),
    h('div', { class: 'angle-chip hidden', id: 'ang' }),
    h('div', { class: 'banner hidden', id: 'banner' }),
    h('div', { class: 'center-start', id: 'startBox' },
      h('div', { class: 'brief' },
        h('h2', {}, 'قمة قاسيون'),
        h('p', {}, 'المواجهة الأخيرة: نواة زيرو فوق البرج. كل أداة جمعتها بدمشق بتكسر طبقة من درعها.'),
        h('div', { class: 'chips' }, h('span', {}, '🧵 بكرة الضوء'), h('span', {}, '💍 خاتم الأبواب')),
        h('button', { class: 'cta', id: 'goBtn' }, '▶ ابدأ المعركة'))),
    h('div', { class: 'bottom-center' }, retry));
  // لوحة مورس للمرحلة الأولى
  const morseUI = h('div', { class: 'qas-morse hidden' },
    h('div', { class: 'qm-word', id: 'qmWord' }),
    h('div', { class: 'qm-code', id: 'qmCode' }),
    h('div', { class: 'qm-keys' },
      h('button', { class: 'qm-k', onclick: () => morseIn('.') }, '•'),
      h('button', { class: 'qm-k', onclick: () => morseIn('-') }, '—')));
  hud.append(ui);
  const $ = id => ui.querySelector('#' + id);
  function stepsUpd() { $('steps').innerHTML = ''; PHASES.forEach((P, i) => $('steps').append(h('i', { class: i < S.phase ? 'done' : i === S.phase ? 'cur' : '' }, P.tool))); }
  function morseUpd() {
    const w = $('qmWord'); if (!w) return; w.innerHTML = '';
    [...WORD].forEach((c, i) => w.append(h('b', { class: i < S.letter ? 'ok' : i === S.letter ? 'cur' : '' }, c)));
    const code = MORSE[WORD[S.letter]] || '';
    $('qmCode').innerHTML = '';
    [...code].forEach((c, i) => $('qmCode').append(h('span', { class: i < (S.entry || '').length ? 'ok' : '' }, c === '.' ? '•' : '—')));
  }
  function morseIn(sym) {
    if (S.state !== 'play' || S.P.kind !== 'morse') return;
    const tgt = MORSE[WORD[S.letter]];
    S.entry += sym; sfx('click', 0.5, sym === '.' ? 1.6 : 1.0);
    if (!tgt.startsWith(S.entry)) { S.entry = ''; sfx('err', 0.4); E.shake(0.3); morseUpd(); return; }
    if (S.entry === tgt) {
      S.entry = ''; S.letter++; S.hp = 100 - S.letter * 34;
      const seg = shield.children[shield.children.length - 1];
      if (seg) { burst(seg.getWorldPosition(new THREE.Vector3()), 60, 22); shield.remove(seg); }
      sfx('boom', 0.5, 1.4); E.shake(0.5);
      if (S.letter >= WORD.length) S.hp = 0;
    }
    morseUpd();
  }
  let bannerT = 0;
  function banner(t, kind, dur = 1.8) { const b = $('banner'); b.textContent = t; b.className = 'banner ' + (kind || ''); bannerT = dur; }

  S.state = 'brief'; startPhase(0);
  $('goBtn').addEventListener('click', () => { $('startBox').classList.add('hidden'); S.state = 'play'; setMusic('tense'); sfx('field', 0.6); banner('المرحلة 1 من 2', 'info', 2); });

  // سحب المرايا
  let drag = null;
  const to2 = p => ({ x: CORE.x + (p.x - T.x) / SC, y: CORE.y - (p.y - coreY) / SC });
  const onDown = e => {
    if (S.state !== 'play') return;
    if (S.P.kind === 'eyes') {
      const hit = E.pick(e, eyes.map(x => x.lid).concat(eyes.map(x => x.iris)));
      const ey = hit && eyes.find(x => x.lid === hit.object || x.iris === hit.object);
      if (!ey || ey.marked) return;
      if (!ey.open) { sfx('err', 0.3); return; }
      ey.marked = true; S.marked++; ey.ghost.material.opacity = 0.55; sfx('ok', 0.5, 1 + S.marked * 0.15);
      banner('👥 ' + S.marked + '/4', 'good', 0.7);
      if (S.marked >= 4) ringStrike();
      return;
    }
    const p3 = E.rayPlane(e, plane); if (!p3) return;
    const p = to2(p3);
    const i = S.mirrors.findIndex(m => Math.hypot(m.x - p.x, m.y - p.y) < 45);
    if (i < 0) return;
    S.sel = i; drag = { i, moved: false, p0: p };
    E.dom.setPointerCapture(e.pointerId);
  };
  const onMove = e => {
    if (!drag) return;
    const p3 = E.rayPlane(e, plane); if (!p3) return;
    const p = to2(p3), m = S.mirrors[drag.i];
    if (Math.hypot(p.x - drag.p0.x, p.y - drag.p0.y) > 6) drag.moved = true;
    if (drag.moved && Math.hypot(p.x - m.x, p.y - m.y) > 10) { m.a = Math.atan2(p.y - m.y, p.x - m.x); faceLight(drag.i); }
  };
  const onUp = () => { if (drag && !drag.moved) { S.mirrors[drag.i].a += Math.PI / 12; faceLight(drag.i); sfx('click', 0.4); } drag = null; };
  E.dom.addEventListener('pointerdown', onDown); E.dom.addEventListener('pointermove', onMove); E.dom.addEventListener('pointerup', onUp);

  // 💍 الخاتم: كل النسخ تضرب عيونها بنفس الثانية
  function ringStrike() {
    S.state = 'strike';
    banner('💍 كل النسخ بنفس الثانية!', 'good', 1.6);
    eyes.forEach((ey, k) => setSeg(k, ey.g.position.clone(), core.position.clone()));
    setTimeout(() => { eyes.forEach(ey => { burst(ey.g.position, 40, 18); ey.g.visible = false; }); S.hp = 0; S.state = 'play'; }, 700);
  }
  function trace() {
    let p = { x: SRC.x, y: SRC.y };
    const aim = S.P.aim; let d = { x: aim[0] - p.x, y: aim[1] - p.y }; const n0 = Math.hypot(d.x, d.y); d.x /= n0; d.y /= n0;
    const pts = [{ ...p }]; let last = -1, result = 'miss', info = null;
    for (let bounce = 0; bounce < 8; bounce++) {
      let best = { t: 900, type: 'edge' };
      S.mirrors.forEach((m, i) => {
        if (i === last) return;
        const ux = Math.cos(m.a), uy = Math.sin(m.a), den = d.x * (-uy) - d.y * (-ux);
        if (Math.abs(den) < 1e-9) return;
        const wx = m.x - p.x, wy = m.y - p.y, t = (wx * (-uy) - wy * (-ux)) / den, s = (d.x * wy - d.y * wx) / den;
        if (t > 0.01 && Math.abs(s) <= HALF && t < best.t) best = { t, type: 'mirror', i };
      });
      const circ = (cx, cy, r) => { const fx = p.x - cx, fy = p.y - cy, b = fx * d.x + fy * d.y, c = fx * fx + fy * fy - r * r, disc = b * b - c; if (disc < 0) return null; const t = -b - Math.sqrt(disc); return t > 0.01 ? t : null; };
      S.P.rocks.forEach(([x, y, r]) => { const t = circ(x, y, r); if (t && t < best.t) best = { t, type: 'rock' }; });
      const tr = circ(CORE.x, CORE.y, RING); if (tr && tr < best.t) best = { t: tr, type: 'ring' };
      p = { x: p.x + d.x * best.t, y: p.y + d.y * best.t }; pts.push({ ...p });
      if (best.type === 'mirror') {
        const m = S.mirrors[best.i], nx = -Math.sin(m.a), ny = Math.cos(m.a), dot = d.x * nx + d.y * ny;
        if (dot <= 0) { result = 'rock'; break; } // وصل الضوء لظهر المرآة (النحاس): ما في انعكاس
        if (best.i === S.sel) info = Math.round(Math.acos(Math.min(1, Math.abs(dot))) * 180 / Math.PI);
        d = { x: d.x - 2 * dot * nx, y: d.y - 2 * dot * ny }; last = best.i; continue;
      }
      if (best.type === 'ring') {
        const th = Math.atan2(p.y - CORE.y, p.x - CORE.x); let open = false;
        for (let k = 0; k < S.P.gaps; k++) if (adiff(th, S.rot + k * Math.PI * 2 / S.P.gaps) < S.P.gw * Math.PI / 360) open = true;
        if (open) { pts.push({ x: CORE.x, y: CORE.y }); result = 'core'; } else result = 'shield';
      } else if (best.type === 'rock') result = 'rock';
      break;
    }
    S.angleInfo = info;
    return { pts, result };
  }

  let finalT = 0;
  function step(dt, t) {
    S.t += dt; bannerT -= dt; if (bannerT <= 0 && S.state === 'play') $('banner').classList.add('hidden');
    const spin = S.state === 'final' ? 0.15 : 1; core.rotation.x += dt * 0.7 * spin; core.rotation.y += dt * spin;
    const pul = 1 + 0.12 * Math.sin(t * 6); halo.scale.setScalar(pul);
    // شرر
    for (let i = 0; i < NP; i++) { if (spL[i] <= 0) { spP[i * 3 + 1] = -999; continue; } spL[i] -= dt * (S.state === 'final' ? 0.4 : 1.6); spP[i * 3] += spV[i].x * dt; spP[i * 3 + 1] += spV[i].y * dt; spP[i * 3 + 2] += spV[i].z * dt; }
    spG.attributes.position.needsUpdate = true;
    // المرايا
    if (S.mirrorObjs) S.mirrorObjs.forEach((o, i) => { o.pivot.rotation.z = -S.mirrors[i].a; o.sel.material.opacity = i === S.sel ? 0.8 : S.hintM && i === 0 ? 0.5 + 0.5 * Math.sin(t * 8) : 0.2; o.sel.scale.setScalar(S.hintM && i === 0 ? 1 + 0.15 * Math.sin(t * 8) : 1); o.g.position.y = to3(S.mirrors[i].x, S.mirrors[i].y).y + Math.sin(t * 1.5 + i) * 0.3; });
    if (S.state === 'final') {
      finalT += dt;
      const k = Math.min(1.05, finalT / 5);
      W.setLit('mountain', k); W.setLit('city', k); W.setLit('sky', Math.min(1, finalT / 7));
      W.setLit('umayyad', Math.max(W.lit.umayyad || 0, Math.min(1, finalT / 3))); W.setLit('hejaz', 1);
      return;
    }
    if (S.state === 'strike') return;
    if (S.state !== 'play') { segs.forEach(s => s.forEach(m => m.visible = false)); return; }
    S.rot += S.P.spin * dt; shield.rotation.z = -S.rot;
    segs.forEach(s => s.forEach(m => m.visible = false));
    if (S.P.kind === 'mirror') {
      const b = trace(); S.hitting = b.result === 'core';
      for (let i = 0; i < b.pts.length - 1 && i < segs.length; i++) setSeg(i, to3(b.pts[i].x, b.pts[i].y), to3(b.pts[i + 1].x, b.pts[i + 1].y));
      const endP = to3(b.pts[b.pts.length - 1].x, b.pts[b.pts.length - 1].y);
      if (S.hitting) { S.hp -= 42 * dt; burst(core.position, 3, 14); coreM.emissive.setHex(0xffffff); if (Math.random() < 0.12) sfx('zap', 0.25, 1 + Math.random() * 0.5); }
      else coreM.emissive.setHex(0xff1844);
      if (b.result === 'shield' || b.result === 'rock') burst(endP, 1, 6);
    } else { S.hitting = false; S.angleInfo = null; coreM.emissive.setHex(0xff1844); }
    if (S.P.kind === 'eyes') eyes.forEach(ey => {
      if (ey.marked) { ey.ghost.material.opacity = 0.45 + Math.sin(t * 6) * 0.15; ey.iris.scale.setScalar(0.3); return; }
      ey.open = Math.sin(t * ey.w + ey.ph) > 0.2;
      if (S.hintEye === ey) ey.ghost.material.opacity = ey.open ? 0.35 + 0.3 * Math.sin(t * 10) : 0.1;
      const k = ey.open ? 1 : 0.15; ey.iris.scale.lerp(new THREE.Vector3(k, k, k), Math.min(1, dt * 12));
    });
    // نبضات
    S.pulseT -= dt;
    if (S.pulseT <= 0) { S.pulseT = S.P.pulse; const r = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), pulseM()); r.position.copy(core.position); r.scale.setScalar(RING * SC); root.add(r); pulses.push(r); sfx('glitch', 0.5); }
    for (let i = pulses.length - 1; i >= 0; i--) {
      const r = pulses[i]; r.scale.multiplyScalar(1 + dt * 1.6); r.material.opacity = Math.max(0, 0.6 - r.scale.x / 160);
      if (r.scale.x > 90) { root.remove(r); pulses.splice(i, 1); S.city -= 9; E.shake(0.8); W.setLit('city', 0.03 + 0.1 * S.city / 100); }
    }
    if (S.hp <= 0) {
      sfx('ok');
      if (S.phase < PHASES.length - 1) { S.city = Math.min(100, S.city + 15); startPhase(S.phase + 1); }
      else {
        S.state = 'final'; pulses.forEach(r => root.remove(r)); pulses.length = 0;
        burst(core.position, 400, 60); E.shake(4); sfx('boom', 1); setTimeout(() => sfx('win', 0.9), 600);
        halo.visible = tether.visible = false; shield.visible = false; coreLight.intensity = 0;
        coreM.emissive.setHex(0x3a5a7a); coreM.emissiveIntensity = 0.35; coreM.color.setHex(0x8899aa); // النواة باردة ساكنة
        morseUI.classList.add('hidden'); ui.querySelector('.goal-chip').classList.add('hidden'); S.phase = 3; stepsUpd();
        zero.hit('شو… هاد… التفكير؟');
        banner('❄ انطفت نواة زيرو! سيلك لينك رجع يضوي', 'good', 999); setMusic('calm');
        E.camTo([60, 160, 40], [0, 10, -120], 6).then(() => setTimeout(() => { $('banner').classList.add('hidden'); complete(1 + (S.city >= 50 ? 1 : 0) + (S.retries ? 0 : 1), 'انطفأت نواة زيرو، ورجع ضوء سيلك لينك يسري في كل سوريا.'); }, 1200));
      }
    }
    if (S.city <= 0) { zero.say('دمشق إلي.'); S.state = 'lost'; S.retries++; S.city = 0; retry.classList.remove('hidden'); banner('انطفأت دمشق! أعد الجولة', 'bad', 999); sfx('err'); }
    $('city').style.width = Math.max(0, S.city) + '%'; $('hp').style.width = Math.max(0, S.hp) + '%';
    const ac = $('ang');
    ui.querySelector('.goal-chip').style.visibility = S.angleInfo != null ? 'hidden' : '';
    if (S.angleInfo != null) { ac.classList.remove('hidden'); ac.textContent = `سقوط ${S.angleInfo}° = انعكاس ${S.angleInfo}°`; } else ac.classList.add('hidden');
  }
  E.on(step);
  window.__mission = { S: () => S, SRC, CORE, morseIn, eyes, ringStrike, MORSE, WORD };
  // الكاميرا: أمام مستوى المرايا في مرحلة البكرة، وقريبة من النواة في المرحلتين الأخريين
  function setCam(kind, dur = 2) {
    const portrait = innerWidth < innerHeight;
    if (kind === 'mirror') { const mid = to3(400, 260); return E.camTo([mid.x - 6, mid.y + 6, planeZ + (portrait ? 300 : 150)], [mid.x - 6, mid.y + 4, planeZ], dur); }
    const c = core.position, y = portrait ? -4 : 3, d = portrait ? 62 : innerHeight < 400 ? 52 : 44;
    return E.camTo([c.x, c.y + y, c.z + d], [c.x, c.y + y, c.z], dur);
  }
  camReady = true; setCam(S.P.kind, 3.5);
  const onOrient = () => { if (S.state !== 'final') setCam(S.P.kind, 1); };
  window.addEventListener('radaa:orient', onOrient);
  W.setLit('city', 0.08);

  return {
    hint() {
      if (S.state !== 'play') return null;
      if (S.P.kind === 'morse') { const sym = (MORSE[WORD[S.letter]] || '')[(S.entry || '').length]; return sym ? morseUI.querySelectorAll('.qm-k')[sym === '.' ? 0 : 1] : null; }
      if (S.P.kind === 'mirror') { S.hintM = true; return { off() { S.hintM = false; } }; }
      const ey = eyes.find(e => !e.marked); if (!ey) return null;
      S.hintEye = ey; return { off() { if (S.hintEye && !S.hintEye.marked) S.hintEye.ghost.material.opacity = 0; S.hintEye = null; } };
    },
    onReward(id) {
      if (id === 'olive') {
        if (S.oliveUsed) return { ok: false, text: 'أعطت الخلية كل ما اختزنته من شمس.' };
        S.oliveUsed = true; S.city = Math.min(100, S.city + 35);
        return { ok: true, text: 'الخلية أفرغت شمسها المخزّنة في أحياء دمشق، فارتفع نور المدينة.' };
      }
      if (id === 'circkey') return { ok: false, text: 'المفتاح لا يجد أسلاكاً هنا، فقط ضوء ومرايا.' };
      return null;
    },
    stop() {
      window.removeEventListener('radaa:orient', onOrient);
      E.off(step); ['pointerdown', 'pointermove', 'pointerup'].forEach((ev, i) => E.dom.removeEventListener(ev, [onDown, onMove, onUp][i]));
      E.scene.remove(root); setMusic('calm');
    }
  };
}
