// المهمة 1: قطار الحجاز الهارب (3D، كاميرا مطاردة)
import * as THREE from 'three';
import { railPoint, SLOPES, CURVES } from './world.js';
import { sfx, setMusic } from './audio.js';
import { h } from './ui.js';

const END = 9000, ZONE = [8840, 8975], LIMIT_T = 70;            // وحدات المنطق (×10 = متر)
const VMAX = [0, 130, 230, 340], TRACTION = [0, 3, 2, 1];
const OBST = [[1200, 1], [2200, 0], [3300, 1], [4300, 0], [5600, 1], [6050, 0], [6750, 1], [7850, 0], [8400, 1]];
const LS = SLOPES.filter(s => s.g).map(s => ({ a: s.a * 10, b: s.b * 10, g: s.g }));
const LC = CURVES.map(c => ({ a: c.a * 10, b: c.b * 10, lim: c.lim }));

function buildTrain() {
  const g = new THREE.Group();
  const black = new THREE.MeshStandardMaterial({ color: 0x1a1d20, metalness: 0.6, roughness: 0.4 });
  const green = new THREE.MeshStandardMaterial({ color: 0x1f4a33, metalness: 0.4, roughness: 0.45 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd4a53a, metalness: 1, roughness: 0.3 });
  const red = new THREE.MeshStandardMaterial({ color: 0x8a1f1a, metalness: 0.3, roughness: 0.5 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b2e1e, roughness: 0.6 });
  const winM = new THREE.MeshStandardMaterial({ color: 0x111, emissive: 0xffc870, emissiveIntensity: 1.6 });
  const loco = new THREE.Group(); g.add(loco);
  const add = (p, geo, mat, x, y, z, rx, rz) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (rx) m.rotation.x = rx; if (rz) m.rotation.z = rz; m.castShadow = true; p.add(m); return m; };
  add(loco, new THREE.CylinderGeometry(1.5, 1.5, 8, 20), green, 1, 2.9, 0, 0, Math.PI / 2);
  add(loco, new THREE.CylinderGeometry(1.6, 1.6, 0.6, 20), brass, 5, 2.9, 0, 0, Math.PI / 2);
  add(loco, new THREE.CylinderGeometry(0.45, 0.6, 2.4, 12), black, 3.6, 5, 0);
  add(loco, new THREE.CylinderGeometry(0.7, 0.45, 0.5, 12), black, 3.6, 6.3, 0);
  add(loco, new THREE.SphereGeometry(0.7, 12, 8), brass, 0.5, 4.4, 0);
  add(loco, new THREE.BoxGeometry(3.4, 4.4, 3.4), green, -4.2, 3.6, 0);
  add(loco, new THREE.BoxGeometry(3.8, 0.4, 3.8), black, -4.2, 5.9, 0);
  add(loco, new THREE.BoxGeometry(1.2, 1.1, 3.45), winM, -4.2, 4.4, 0);
  add(loco, new THREE.BoxGeometry(11, 0.5, 3), black, 0, 1.3, 0);
  const lamp = add(loco, new THREE.SphereGeometry(0.45, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff1b0 }), 5.4, 3.6, 0);
  add(loco, new THREE.ConeGeometry(1.4, 1.4, 4), black, 6, 0.9, 0, 0, -Math.PI / 2);
  const wheels = [];
  [[-4, 1], [-1.5, 1.2], [1.4, 1.2], [4, 0.8]].forEach(([x, r]) => [-1.3, 1.3].forEach(z => {
    const w = add(loco, new THREE.CylinderGeometry(r, r, 0.3, 18), red, x, r, z, Math.PI / 2); wheels.push(w);
  }));
  const head = new THREE.SpotLight(0xfff0c0, 900, 160, 0.35, 0.5, 1.4); head.position.set(5.6, 3.6, 0); head.target.position.set(40, 0, 0);
  loco.add(head); loco.add(head.target);
  const cars = [0, 1].map(() => {
    const c = new THREE.Group(); g.add(c);
    add(c, new THREE.BoxGeometry(10, 3.4, 3), wood, 0, 3, 0);
    add(c, new THREE.BoxGeometry(10.4, 0.4, 3.4), black, 0, 4.9, 0);
    for (let i = 0; i < 4; i++) [-1.52, 1.52].forEach(z => add(c, new THREE.BoxGeometry(1.4, 1.2, 0.05), winM, -3.6 + i * 2.4, 3.4, z));
    [-3.4, 3.4].forEach(x => [-1.2, 1.2].forEach(z => wheels.push(add(c, new THREE.CylinderGeometry(0.7, 0.7, 0.3, 14), black, x, 0.7, z, Math.PI / 2))));
    return c;
  });
  return { g, loco, cars, wheels, chimney: new THREE.Vector3(3.6, 6.6, 0), winM };
}

export function startTrain(ctx) {
  const { E, W, hud, complete } = ctx;
  const T = buildTrain(); E.scene.add(T.g);
  W.setLit('hejaz', 0.06);

  // الصخور على السكة
  const rockGeo = new THREE.DodecahedronGeometry(2.2, 0);
  const rockM = new THREE.MeshStandardMaterial({ color: 0x6d5c4b, roughness: 1, flatShading: true });
  const warnM = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  const rocks = OBST.map(([d, lane]) => {
    const r = new THREE.Group();
    const m = new THREE.Mesh(rockGeo, rockM); m.scale.set(1.2, 0.8, 1); m.castShadow = true; r.add(m);
    const m2 = new THREE.Mesh(rockGeo, rockM); m2.scale.setScalar(0.6); m2.position.set(1.6, -0.4, 0.8); r.add(m2);
    const w = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6), warnM); w.position.y = 3; r.add(w);
    r.position.copy(railPoint(d / 10, lane)).add(new THREE.Vector3(0, 1.4, 0));
    E.scene.add(r); return r;
  });
  // لافتات تحذير
  const signs = [];
  const signTex = (txt) => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#f1c40f'; g.fillRect(0, 0, 256, 128); g.strokeStyle = '#111'; g.lineWidth = 10; g.strokeRect(5, 5, 246, 118); g.fillStyle = '#111'; g.font = 'bold 64px Lalezar, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 128, 68); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  [...LS.map(s => [s.a - 380, s.g > 0 ? '⛰ صعود' : '⬇ نزول']), ...LC.map(c => [c.a - 380, '↪ ' + c.lim])].forEach(([d, txt]) => {
    const p = railPoint(d / 10, 1).add(new THREE.Vector3(0, 0, 9));
    const s = new THREE.Group(); s.position.copy(p);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 5), new THREE.MeshStandardMaterial({ color: 0x333 })); post.position.y = 2.5; s.add(post);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.5), new THREE.MeshStandardMaterial({ map: signTex(txt), emissive: 0xffffff, emissiveMap: signTex(txt), emissiveIntensity: 0.5 }));
    board.position.y = 5.6; s.add(board); s.lookAt(p.clone().add(new THREE.Vector3(-30, 0, 30)));
    E.scene.add(s); signs.push(s);
  });
  // منطقة التوقف والحاجز
  const zoneM = new THREE.MeshBasicMaterial({ color: 0x2ecc71, transparent: true, opacity: 0.35, depthWrite: false });
  const zp0 = railPoint(ZONE[0] / 10, 0.5), zp1 = railPoint(ZONE[1] / 10, 0.5);
  const zone = new THREE.Mesh(new THREE.BoxGeometry(zp1.x - zp0.x, 0.2, 14), zoneM); zone.position.set((zp0.x + zp1.x) / 2, zp0.y + 0.6, zp0.z); E.scene.add(zone);
  const barrier = new THREE.Group(); barrier.position.copy(railPoint(END / 10 + 2, 0.5));
  for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.2, 14), new THREE.MeshStandardMaterial({ color: i % 2 ? 0xffffff : 0xc0392b, emissive: i % 2 ? 0x222222 : 0x550000 })); b.position.y = 0.8 + i * 1.2; barrier.add(b); }
  E.scene.add(barrier);

  // دخان
  const NP = 220, smokeGeo = new THREE.BufferGeometry();
  const sp = new Float32Array(NP * 3), life = new Float32Array(NP), vel = [];
  for (let i = 0; i < NP; i++) { life[i] = 0; vel.push(new THREE.Vector3()); }
  smokeGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const smokeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(230,230,240,.9)'); gr.addColorStop(1, 'rgba(230,230,240,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const smoke = new THREE.Points(smokeGeo, new THREE.PointsMaterial({ size: 3.2, map: smokeTex, transparent: true, depthWrite: false, opacity: 0.32 }));
  smoke.frustumCulled = false; E.scene.add(smoke);
  let spi = 0;

  // ---------- واجهة ----------
  const ui = h('div', { class: 'hud train-hud' },
    h('div', { class: 'hud-top' },
      h('div', { class: 'dial' }, h('div', { class: 'dial-svg', html: '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="40" class="dial-bg"/><circle cx="50" cy="50" r="40" class="dial-fg" id="dialFg"/></svg>' }),
        h('div', { class: 'dial-num', id: 'spd' }, '0'), h('div', { class: 'dial-lbl', id: 'gearLbl' }, 'ترس 1')),
      h('div', { class: 'hud-mid' }, h('div', { class: 'prog' }, h('i', { id: 'progBar' }), h('b', { class: 'zone' })), h('div', { class: 'prog-lbl' }, '🚉 محطة الحجاز')),
      h('div', { class: 'hud-right' }, h('div', { id: 'hearts', class: 'hearts' }, '❤❤❤'), h('div', { id: 'timer', class: 'timer' }, '70'))),
    h('div', { class: 'banner hidden', id: 'banner' }),
    h('div', { class: 'ctrls' },
      h('div', { class: 'gears' }, [1, 2, 3].map(i => h('button', { class: 'gearbtn', 'data-g': i }, 'ترس ' + i))),
      h('button', { class: 'switch', id: 'swBtn' }, '⇅ حوّل السكة'),
      h('button', { class: 'brake', id: 'brBtn' }, '🛑 فرامل')),
    h('div', { class: 'center-start', id: 'startBox' },
      h('div', { class: 'brief' },
        h('h2', {}, 'القطار الهارب'),
        h('p', {}, 'آخر قاطرة بخارية من خط الحجاز تحمل بطارية الطوارئ لدمشق، ومكابحها الذكية معطّلة. أمامك 70 ثانية قبل أن يغلق System Zero بوابات المحطة.'),
        h('ul', {}, h('li', {}, '⚙️ ترس 1 قوة كبيرة، ترس 3 سرعة كبيرة'), h('li', {}, '⇅ حوّل السكة لتتفادى الصخور'), h('li', {}, '🛑 أوقف القطار في المنطقة الخضراء قبل الحاجز')),
        h('button', { class: 'cta', id: 'goBtn' }, '▶ انطلق'))));
  hud.append(ui);
  const $ = id => ui.querySelector('#' + id);
  const gearBtns = [...ui.querySelectorAll('.gearbtn')];

  let S;
  function reset() {
    S = { d: 0, v: 0, gear: 1, lane: 1, laneT: 1, braking: false, t: 0, hearts: 3, hit: {}, danger: 0, state: 'ready', count: 3, flashT: 0 };
    rocks.forEach(r => r.visible = true);
    gearBtns.forEach((b, i) => b.classList.toggle('on', i === 0));
  }
  reset();
  const setGear = g => { if (S.state !== 'run') return; S.gear = g; gearBtns.forEach((b, i) => b.classList.toggle('on', i === g - 1)); sfx('click', 0.5, 0.8 + g * 0.15); };
  const switchLane = () => { if (S.state !== 'run') return; S.lane = 1 - S.lane; sfx('drop', 0.5); };
  gearBtns.forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); setGear(+b.dataset.g); }));
  $('swBtn').addEventListener('pointerdown', e => { e.preventDefault(); switchLane(); });
  const br = $('brBtn');
  const setBr = v => e => { e.preventDefault(); S.braking = v; br.classList.toggle('on', v); };
  br.addEventListener('pointerdown', setBr(true));
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => br.addEventListener(ev, setBr(false)));
  const onKey = e => {
    if (S.state !== 'run') return;
    if ('123'.includes(e.key) && e.type === 'keydown') setGear(+e.key);
    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && e.type === 'keydown') { e.preventDefault(); switchLane(); }
    if (e.key === ' ') { e.preventDefault(); S.braking = e.type === 'keydown'; br.classList.toggle('on', S.braking); }
  };
  window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);

  function banner(t, kind, dur = 1.6) { const b = $('banner'); b.textContent = t; b.className = 'banner ' + (kind || ''); S.flashT = dur; }
  function start() {
    reset(); S.state = 'count'; $('startBox').classList.add('hidden'); setMusic('tense'); sfx('click');
  }
  $('goBtn').addEventListener('click', start);

  const within = (list, d) => list.find(s => d >= s.a && d <= s.b);
  function lose(text) {
    S.state = 'lost'; setMusic('calm'); sfx('err');
    banner(text, 'bad', 999);
    const sb = $('startBox'); sb.classList.remove('hidden'); sb.querySelector('#goBtn').textContent = '↺ حاول من جديد';
  }
  function win() {
    S.state = 'won'; S.v = 0; setMusic('calm'); sfx('win', 0.8);
    banner('🎉 وقف القطار على رصيف محطة الحجاز!', 'good', 999);
    const stars = 1 + (S.hearts >= 2 ? 1 : 0) + (S.t <= 55 ? 1 : 0);
    let k = 0; const lightUp = (dt) => { k = Math.min(1, k + dt * 0.5); W.setLit('hejaz', k); if (k >= 1) E.off(lightUp); };
    E.on(lightUp);
    E.setFollow(null);
    E.camTo([300, 26, 175], [245, 10, 118], 3).then(() => setTimeout(() => complete(stars, `وصلت بطارية الطوارئ بعد ${S.t.toFixed(1)} ثانية، وأضاءت محطة الحجاز لأول مرة منذ بداية العطل.`), 600));
  }

  function step(dt, t) {
    // جسيمات الدخان دائماً
    const cp = T.chimney.clone().applyMatrix4(T.loco.matrixWorld);
    const rate = S.state === 'run' ? 2 + Math.floor(S.v / 80) : 1;
    for (let k = 0; k < rate; k++) { const i = spi++ % NP; life[i] = 1; sp[i * 3] = cp.x; sp[i * 3 + 1] = cp.y; sp[i * 3 + 2] = cp.z; vel[i].set(-S.v * 0.04 + (Math.random() - 0.5) * 2, 4 + Math.random() * 3, (Math.random() - 0.5) * 2); }
    for (let i = 0; i < NP; i++) { if (life[i] <= 0) { sp[i * 3 + 1] = -999; continue; } life[i] -= dt * 0.6; sp[i * 3] += vel[i].x * dt; sp[i * 3 + 1] += vel[i].y * dt; sp[i * 3 + 2] += vel[i].z * dt; }
    smokeGeo.attributes.position.needsUpdate = true;

    if (S.state === 'count') { S.count -= dt; banner(S.count > 0 ? String(Math.ceil(S.count)) : 'انطلق!', 'count', 0.3); if (S.count <= 0) { S.state = 'run'; S.t = 0; sfx('ok'); } }
    else if (S.state === 'run') {
      S.t += dt;
      const slope = within(LS, S.d), curve = within(LC, S.d);
      let target = VMAX[S.gear];
      if (slope && slope.g > 0) { if (TRACTION[S.gear] < 2) { target = 45; if (S.flashT <= 0) banner('القاطرة تختنق في الصعود! تحتاج قوة أكبر', 'bad'); } else target *= 0.75; }
      if (slope && slope.g < 0) target += 170;
      if (S.braking) S.v = Math.max(0, S.v - 210 * dt); else S.v += (target - S.v) * (S.v < target ? 0.55 : 0.35) * dt;
      S.d += S.v * dt;
      S.laneT += (S.lane - S.laneT) * Math.min(1, dt * 6);
      if (curve && S.v > curve.lim + 8) {
        S.danger += dt; E.shake(0.25);
        if (S.flashT <= 0) banner(`خطر انقلاب! حد المنعطف ${curve.lim}`, 'bad');
        if (S.danger > 0.7) { S.hearts--; S.v = 60; S.danger = 0; E.shake(2); sfx('boom', 0.6); banner('خرجت العربات عن السكة للحظة!', 'bad'); }
      } else S.danger = Math.max(0, S.danger - dt);
      OBST.forEach(([x, lane], i) => {
        if (!S.hit[i] && S.d >= x) {
          S.hit[i] = true;
          if ((S.laneT > 0.5 ? 1 : 0) === lane) { S.hearts--; S.v = 40; E.shake(3); sfx('boom', 0.9); banner('اصطدام بالصخور!', 'bad'); rocks[i].visible = false; }
        }
      });
      if (S.d > 8000 && S.d < ZONE[0] && S.flashT <= 0) banner('المحطة أمامك! استعد للفرملة', 'info');
      if (S.hearts <= 0) lose('تضرر القطار كثيراً وتوقف.');
      else if (S.t > LIMIT_T) lose('أغلق System Zero بوابات المحطة قبل وصولك.');
      else if (S.d >= END) { E.shake(4); sfx('boom'); lose('اصطدم القطار بالحاجز! ابدأ الفرملة أبكر.'); }
      else if (S.d > ZONE[0] && S.v < 1 && S.braking) win();
    }
    S.flashT -= dt; if (S.flashT <= 0 && S.state === 'run') $('banner').classList.add('hidden');

    // وضع القطار على السكة
    const s = S.d / 10;
    const place = (obj, ss) => {
      const p = railPoint(ss, S.laneT), p2 = railPoint(ss + 1, S.laneT);
      obj.position.copy(p);
      obj.rotation.set(0, -Math.atan2(p2.z - p.z, p2.x - p.x), Math.atan2(p2.y - p.y, Math.hypot(p2.x - p.x, p2.z - p.z)));
      if (S.danger > 0) obj.rotation.x = Math.sin(t * 40) * 0.05;
    };
    place(T.loco, s); place(T.cars[0], s - 13); place(T.cars[1], s - 24.5);
    T.wheels.forEach(w => w.rotation.y -= S.v * dt * 0.06);
    // الواجهة
    $('spd').textContent = Math.round(S.v);
    $('gearLbl').textContent = 'ترس ' + S.gear;
    const fr = Math.min(1, S.v / 520); $('dialFg').style.strokeDashoffset = 251 - 251 * 0.75 * fr;
    $('dialFg').style.stroke = fr > 0.6 ? '#ff5b4a' : fr > 0.42 ? '#f1c40f' : '#2ecc71';
    $('hearts').textContent = '❤'.repeat(Math.max(0, S.hearts)) + '♡'.repeat(3 - Math.max(0, S.hearts));
    const left = Math.max(0, LIMIT_T - S.t); $('timer').textContent = '⏱ ' + left.toFixed(0); $('timer').classList.toggle('low', left < 15);
    $('progBar').style.width = Math.min(100, S.d / END * 100) + '%';
  }
  E.on(step);
  window.__mission = { S: () => S, setGear, switchLane };
  // كاميرا مطاردة
  E.setFollow(() => {
    const p = T.loco.position, fwd = railPoint(S.d / 10 + 1, S.laneT).sub(p).normalize();
    const side = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const portrait = innerWidth < innerHeight;
    const back = portrait ? 34 : 26, up = portrait ? 16 : 11, sd = portrait ? 16 : 13;
    return [p.clone().addScaledVector(fwd, -back).addScaledVector(side, sd).add(new THREE.Vector3(0, up, 0)), p.clone().addScaledVector(fwd, 22).add(new THREE.Vector3(0, 2, 0)), 5];
  });
  E.camera.position.copy(railPoint(-30, 1).add(new THREE.Vector3(0, 14, 20)));

  return {
    onReward(id) {
      if (id === 'navchip') { warnM.color.set(0x4aa3ff); rocks.forEach(r => r.children[2].scale.setScalar(4)); return { ok: true, text: 'الشريحة تضيء الصخور على السكة بالأزرق من مسافة بعيدة.' }; }
      return null;
    },
    stop() {
      E.off(step); E.setFollow(null); window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey);
      [T.g, smoke, zone, barrier, ...rocks, ...signs].forEach(o => E.scene.remove(o));
      setMusic('calm');
    }
  };
}
