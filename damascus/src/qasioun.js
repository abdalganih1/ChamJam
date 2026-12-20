// المهمة 3: قلب الظلام على قاسيون (3D)
// نواة System Zero تطفو فوق البرج. مرايا على صخور طائرة توجّه شعاع كشّاف محطة الحجاز
// عبر فتحات الدرع الدوّار. المنطق بإحداثيات مستوية (u,v) كما في النموذج السابق، والرسم ثلاثي الأبعاد.
import * as THREE from 'three';
import { sfx, setMusic } from './audio.js';
import { h } from './ui.js';

const SRC = { x: 112, y: 398 }, CORE = { x: 560, y: 72 }, RING = 36, HALF = 30, SC = 0.2;
const PHASES = [
  { mirrors: [[420, 360]], rocks: [], gaps: 3, gw: 60, spin: 0.6, pulse: 4.2, aim: [420, 360] },
  { mirrors: [[430, 372], [250, 212]], rocks: [[488, 235, 28]], gaps: 2, gw: 50, spin: 0.9, pulse: 3.8, aim: [430, 372] },
  { mirrors: [[330, 412], [650, 322], [420, 190]], rocks: [[440, 300, 30], [600, 200, 26]], gaps: 2, gw: 42, spin: 1.25, pulse: 3.3, aim: [330, 412] }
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

  // ---------- الجولة ----------
  let S = { city: 100, t: 0, retries: 0 };
  let phaseObjs = [];
  function startPhase(p) {
    phaseObjs.forEach(o => root.remove(o)); phaseObjs = [];
    while (shield.children.length) shield.remove(shield.children[0]);
    const P = PHASES[p];
    Object.assign(S, { phase: p, P, hp: 100, city: Math.max(S.city, 60), rot: 0, pulseT: P.pulse, sel: -1, state: 'play', hitting: false, angleInfo: null });
    S.mirrors = P.mirrors.map(([x, y], i) => ({ x, y, a: 0.3 + i * 1.1 }));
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
    const gw = P.gw * Math.PI / 180;
    for (let k = 0; k < P.gaps; k++) {
      const a0 = k * Math.PI * 2 / P.gaps + gw / 2, a1 = (k + 1) * Math.PI * 2 / P.gaps - gw / 2;
      const seg = new THREE.Mesh(new THREE.TorusGeometry(RING * SC, 0.7, 8, 24, a1 - a0), shieldM);
      seg.rotation.z = -a1; shield.add(seg);
    }
    banner(p === 0 ? 'الجولة 1 من 3' : 'الدرع تشقق! الجولة ' + (p + 1), 'info', 2);
  }

  // ---------- واجهة ----------
  const retry = h('button', { class: 'cta hidden', onclick: () => { retry.classList.add('hidden'); startPhase(S.phase); } }, '↺ أعد الجولة');
  const ui = h('div', { class: 'hud qas-hud' },
    h('div', { class: 'hud-top' },
      h('div', { class: 'bar-box' }, h('div', { class: 'bar-lbl' }, '💡 نور دمشق'), h('div', { class: 'prog' }, h('i', { id: 'city', class: 'gold' }))),
      h('div', { class: 'bar-box' }, h('div', { class: 'bar-lbl' }, '☠ قوة النواة'), h('div', { class: 'prog' }, h('i', { id: 'hp', class: 'red' })))),
    h('div', { class: 'goal-chip' }, '👆 اسحب المرايا لتدويرها · زاوية السقوط = زاوية الانعكاس'),
    h('div', { class: 'angle-chip hidden', id: 'ang' }),
    h('div', { class: 'banner hidden', id: 'banner' }),
    h('div', { class: 'center-start', id: 'startBox' },
      h('div', { class: 'brief' },
        h('h2', {}, 'قلب الظلام'),
        h('p', {}, 'فوق برج قاسيون تطفو نواة System Zero. درعها يدور، ومع كل نبضة تنزل موجة ظلام نحو دمشق وتطفئ أنوارها.'),
        h('p', {}, 'بطارية قطار الحجاز شغّلت الكشّاف القديم. وجّه شعاعه بالمرايا ليعبر فتحات الدرع ويضرب النواة. ثلاث جولات.'),
        h('button', { class: 'cta', id: 'goBtn' }, '▶ ابدأ المعركة'))),
    h('div', { class: 'bottom-center' }, retry));
  hud.append(ui);
  const $ = id => ui.querySelector('#' + id);
  let bannerT = 0;
  function banner(t, kind, dur = 1.8) { const b = $('banner'); b.textContent = t; b.className = 'banner ' + (kind || ''); bannerT = dur; }

  startPhase(0); S.state = 'brief';
  $('goBtn').addEventListener('click', () => { $('startBox').classList.add('hidden'); S.state = 'play'; setMusic('tense'); sfx('field', 0.6); banner('الجولة 1 من 3', 'info', 2); });

  // سحب المرايا
  let drag = null;
  const to2 = p => ({ x: CORE.x + (p.x - T.x) / SC, y: CORE.y - (p.y - coreY) / SC });
  const onDown = e => {
    if (S.state !== 'play') return;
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
    if (drag.moved && Math.hypot(p.x - m.x, p.y - m.y) > 10) m.a = Math.atan2(p.y - m.y, p.x - m.x);
  };
  const onUp = () => { if (drag && !drag.moved) { S.mirrors[drag.i].a += Math.PI / 12; sfx('click', 0.4); } drag = null; };
  E.dom.addEventListener('pointerdown', onDown); E.dom.addEventListener('pointermove', onMove); E.dom.addEventListener('pointerup', onUp);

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
    core.rotation.x += dt * 0.7; core.rotation.y += dt;
    const pul = 1 + 0.12 * Math.sin(t * 6); halo.scale.setScalar(pul);
    // شرر
    for (let i = 0; i < NP; i++) { if (spL[i] <= 0) { spP[i * 3 + 1] = -999; continue; } spL[i] -= dt * (S.state === 'final' ? 0.4 : 1.6); spP[i * 3] += spV[i].x * dt; spP[i * 3 + 1] += spV[i].y * dt; spP[i * 3 + 2] += spV[i].z * dt; }
    spG.attributes.position.needsUpdate = true;
    // المرايا
    if (S.mirrorObjs) S.mirrorObjs.forEach((o, i) => { o.pivot.rotation.z = -S.mirrors[i].a; o.sel.material.opacity = i === S.sel ? 0.8 : 0.2; o.g.position.y = to3(S.mirrors[i].x, S.mirrors[i].y).y + Math.sin(t * 1.5 + i) * 0.3; });
    if (S.state === 'final') {
      finalT += dt;
      const k = Math.min(1.05, finalT / 5);
      W.setLit('mountain', k); W.setLit('city', k); W.setLit('sky', Math.min(1, finalT / 7));
      W.setLit('umayyad', Math.max(W.lit.umayyad || 0, Math.min(1, finalT / 3))); W.setLit('hejaz', 1);
      return;
    }
    if (S.state !== 'play') { segs.forEach(s => s.forEach(m => m.visible = false)); return; }
    S.rot += S.P.spin * dt; shield.rotation.z = -S.rot;
    const b = trace(); S.hitting = b.result === 'core';
    segs.forEach(s => s.forEach(m => m.visible = false));
    for (let i = 0; i < b.pts.length - 1 && i < segs.length; i++) setSeg(i, to3(b.pts[i].x, b.pts[i].y), to3(b.pts[i + 1].x, b.pts[i + 1].y));
    const endP = to3(b.pts[b.pts.length - 1].x, b.pts[b.pts.length - 1].y);
    if (S.hitting) { S.hp -= 42 * dt; burst(core.position, 3, 14); coreM.emissive.setHex(0xffffff); if (Math.random() < 0.12) sfx('zap', 0.25, 1 + Math.random() * 0.5); }
    else coreM.emissive.setHex(0xff1844);
    if (b.result === 'shield' || b.result === 'rock') burst(endP, 1, 6);
    // نبضات
    S.pulseT -= dt;
    if (S.pulseT <= 0) { S.pulseT = S.P.pulse; const r = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 64), pulseM()); r.position.copy(core.position); r.scale.setScalar(RING * SC); root.add(r); pulses.push(r); sfx('glitch', 0.5); }
    for (let i = pulses.length - 1; i >= 0; i--) {
      const r = pulses[i]; r.scale.multiplyScalar(1 + dt * 1.6); r.material.opacity = Math.max(0, 0.6 - r.scale.x / 160);
      if (r.scale.x > 90) { root.remove(r); pulses.splice(i, 1); S.city -= 9; E.shake(0.8); W.setLit('city', 0.03 + 0.1 * S.city / 100); }
    }
    if (S.hp <= 0) {
      sfx('ok');
      if (S.phase < 2) { S.city = Math.min(100, S.city + 15); startPhase(S.phase + 1); }
      else {
        S.state = 'final'; pulses.forEach(r => root.remove(r)); pulses.length = 0;
        burst(core.position, 400, 60); E.shake(4); sfx('boom', 1); setTimeout(() => sfx('win', 0.9), 600);
        core.visible = halo.visible = tether.visible = false; shield.visible = false; coreLight.intensity = 0;
        banner('💥 تحطمت النواة! دمشق تضيء من جديد', 'good', 999); setMusic('calm');
        E.camTo([60, 160, 40], [0, 10, -120], 6).then(() => setTimeout(() => complete(1 + (S.city >= 50 ? 1 : 0) + (S.retries ? 0 : 1), 'تحطمت نواة System Zero، وانطلق البث من قاسيون. أنوار دمشق تشتعل حياً بعد حي، من الجبل حتى الجامع الأموي ومحطة الحجاز، والفجر يطلع على المدينة.'), 1200));
      }
    }
    if (S.city <= 0) { S.state = 'lost'; S.retries++; S.city = 0; retry.classList.remove('hidden'); banner('انطفأت دمشق! أعد الجولة', 'bad', 999); sfx('err'); }
    $('city').style.width = Math.max(0, S.city) + '%'; $('hp').style.width = Math.max(0, S.hp) + '%';
    const ac = $('ang');
    if (S.angleInfo != null) { ac.classList.remove('hidden'); ac.textContent = `سقوط ${S.angleInfo}° = انعكاس ${S.angleInfo}°`; } else ac.classList.add('hidden');
  }
  E.on(step);
  window.__mission = { S: () => S, SRC, CORE };
  // الكاميرا أمام مستوى المعركة
  const portrait = innerWidth < innerHeight;
  const mid = to3(400, 260);
  E.camTo([mid.x - 6, mid.y + 6, planeZ + (portrait ? 300 : 150)], [mid.x - 6, mid.y + 4, planeZ], 3.5);
  W.setLit('city', 0.08);

  return {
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
      E.off(step); ['pointerdown', 'pointermove', 'pointerup'].forEach((ev, i) => E.dom.removeEventListener(ev, [onDown, onMove, onUp][i]));
      E.scene.remove(root); setMusic('calm');
    }
  };
}
