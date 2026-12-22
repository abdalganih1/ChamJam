// عالم دمشق ثلاثي الأبعاد: سماء، جبل قاسيون ببيوته، المدينة، الجامع الأموي، محطة الحجاز، السكة
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as TX from './textures.js';
import { createCity, mergeStatic } from '../../map-web/public/radaa-city.js'; // عدّة المدينة المشتركة بكل المحافظات

const LITE = !!(self.RADAA_PERF && self.RADAA_PERF.lite);

const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- قوس بفتحات (واجهة رواق) ----------
function arcadeShape(w, h, n, aw, ah, skipCenter) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0);
  const step = w / n;
  for (let i = 0; i < n; i++) {
    const cx = -w / 2 + step * (i + 0.5);
    if (skipCenter && Math.abs(cx) < skipCenter) continue;
    const p = new THREE.Path();
    p.moveTo(cx - aw / 2, 0.01); p.lineTo(cx + aw / 2, 0.01); p.lineTo(cx + aw / 2, ah - aw / 2);
    p.absarc(cx, ah - aw / 2, aw / 2, 0, Math.PI, false); p.lineTo(cx - aw / 2, 0.01);
    s.holes.push(p);
  }
  return s;
}

export function buildWorld(E) {
  const { scene } = E;
  const W = { lit: {}, mats: {}, anim: [] };
  const loader = new GLTFLoader();
  const models = {};
  W.model = name => models[name] || (models[name] = new Promise(res => loader.load('assets/models/' + name + '.gltf.json', g => res(g.scene), undefined, () => res(null))));

  // ---------- السماء والنجوم ----------
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uLit: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform float uLit; varying vec3 vP;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      void main(){ float y = clamp(vP.y, 0.0, 1.0);
        vec3 top = mix(vec3(.012,.022,.07), vec3(.05,.11,.28), uLit), hor = mix(vec3(.045,.07,.17), vec3(.55,.27,.2), uLit * .8);
        vec3 c = mix(hor, top, smoothstep(0., .42, y)); vec2 g = floor(vP.xz / (vP.y + 1.1) * 420.);
        gl_FragColor = vec4(c + step(.9975, h21(g)) * smoothstep(.06, .4, y) * .85, 1.0); }`
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), skyMat));
  W.mats.sky = skyMat;
  const moon = new THREE.Mesh(new THREE.SphereGeometry(60, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff4d6, fog: false }));
  moon.position.set(-1400, 900, -2000); scene.add(moon);

  // ---------- الإضاءة ----------
  const hemi = new THREE.HemisphereLight(0x8ba4e8, 0x3a3026, 1.2); scene.add(hemi);
  const moonL = new THREE.DirectionalLight(0xb4c6ff, 1.65);
  moonL.position.set(-300, 500, 200); moonL.castShadow = true;
  moonL.shadow.mapSize.set(2048, 2048);
  Object.assign(moonL.shadow.camera, { left: -260, right: 320, top: 260, bottom: -200, near: 10, far: 1500 });
  scene.add(moonL);
  W.hemi = hemi; W.moonL = moonL;

  // ---------- جبل قاسيون ----------
  const TOWER = new THREE.Vector3(120, 0, -720);
  function H(x, z) {
    const d = (-z - 330) / 390;
    if (d <= 0) return 0;
    const ridge = 1 + 0.16 * Math.sin(x * 0.0045) + 0.1 * Math.sin(x * 0.013 + 1.3) + 0.05 * Math.sin(x * 0.041);
    const prof = d < 1 ? 1 - Math.pow(1 - d, 2.2) : Math.max(0, 1 - (d - 1) * 0.9);
    const n = Math.sin(x * 0.06) * Math.cos(z * 0.05) * 4 + Math.sin(x * 0.17 + z * 0.13) * 2;
    return Math.max(0, 250 * prof * ridge * smooth(-1300, -900, x) * (1 - smooth(900, 1300, x)) + n * Math.min(1, d * 3));
  }
  W.H = H;
  const tg = new THREE.PlaneGeometry(2800, 900, 280, 90);
  tg.rotateX(-Math.PI / 2); tg.translate(0, 0, -780);
  const tp = tg.attributes.position, cols = [];
  const rockA = new THREE.Color(0x857a72), rockB = new THREE.Color(0x4f463e), c = new THREE.Color();
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), z = tp.getZ(i), y = H(x, z);
    tp.setY(i, y - (z > -452 && Math.abs(x) < 452 ? 2.5 : 0)); // أرض المدينة بتغطّي أول السفح
    c.lerpColors(rockB, rockA, Math.min(1, y / 200 + Math.random() * 0.15));
    cols.push(c.r, c.g, c.b);
  }
  tg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  tg.computeVertexNormals();
  const terrain = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }));
  terrain.receiveShadow = true; scene.add(terrain);
  TOWER.y = H(TOWER.x, TOWER.z);
  W.tower = TOWER;

  // برج البث في القمة
  const tower = new THREE.Group(); tower.position.copy(TOWER);
  const steel = new THREE.MeshStandardMaterial({ color: 0xb8bcc8, metalness: 0.7, roughness: 0.35 });
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 3.2, 70, 6, 1, true), new THREE.MeshStandardMaterial({ color: 0xc8ccd6, metalness: 0.6, roughness: 0.4, wireframe: true }));
  mast.position.y = 35; tower.add(mast);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 72, 8), steel); core.position.y = 36; tower.add(core);
  [20, 42, 58].forEach(y => { const d = new THREE.Mesh(new THREE.CylinderGeometry(4.5 - y / 25, 4.5 - y / 25, 1.5, 12), steel); d.position.y = y; tower.add(d); });
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 22, 6), steel); ant.position.y = 81; tower.add(ant);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff2222 }));
  beacon.position.y = 92.5; tower.add(beacon);
  scene.add(tower); W.towerTop = TOWER.clone().add(new THREE.Vector3(0, 62, 0));
  W.anim.push((dt, t) => { beacon.visible = Math.sin(t * 4) > -0.2; });

  // ---------- المدينة: القديمة جوّا السور، والحديثة حواليه، وبيوت الصالحية والمهاجرين طالعة عالسفح ----------
  const root = new THREE.Group(); scene.add(root);
  const WALL = { x: 0, z: -30, rx: 200, rz: 138 }, wallE = (x, z) => Math.hypot((x - WALL.x) / WALL.rx, (z - WALL.z) / WALL.rz);
  const BR = x => -214 + 9 * Math.sin(x * 0.013) + 4 * Math.sin(x * 0.031); // نهر بردى شمال المدينة القديمة
  const elR = (kx, kz) => Array.from({ length: 41 }, (_, i) => { const a = i / 40 * 6.2832; return [WALL.x + Math.cos(a) * kx, WALL.z + Math.sin(a) * kz]; });
  const row = f => Array.from({ length: 31 }, (_, i) => { const x = -450 + i * 30; return [x, f(x)]; });
  const GATES = [[2.6, 1], [3.75, 0], [4.45, 0], [5.4, 0], [0.42, 0], [1.2, 0], [1.95, 0]].map(([a, big]) => ({ a, big, x: WALL.x + Math.cos(a) * WALL.rx, z: WALL.z + Math.sin(a) * WALL.rz }));
  const hill = [];
  for (let z = -346, r = 0; z > -580; z -= 13.5, r++) for (let x = -640 + (r % 2) * 6; x < 640; x += 11 + rnd() * 3) {
    const zz = z + Math.sin(x * 0.02 + r) * 5, y = H(x, zz); if (y > 128 || rnd() < y / 165 || Math.abs(x) > 560 + rnd() * 80 || (Math.abs(x + 240) < 34 && zz < -420) || Math.sin(x * 0.045 + r * 0.7) > 0.93) continue;
    hill.push({ x, z: zz, w: 8 + rnd() * 3.4, d: 8.5, fl: 2 + Math.floor(rnd() * 2.6), rot: (rnd() - 0.5) * 0.12, dist: 0.3 + 0.7 * Math.abs(x) / 640 });
  }
  const city = createCity(THREE, { seed: 23, radius: 400, height: H, angle: 0.08, block: 41, lite: LITE, cars: 130, extra: hill, far: 1500,
    farHeight: (x, z, k) => z < -300 ? -40 : 90 * k * (0.3 + 0.7 * Math.abs(Math.sin(Math.atan2(z, x) * 4 + 1.3) * Math.sin(Math.atan2(z, x) * 9))) - 0.6,
    roads: [{ pts: elR(218, 156), w: 11, palm: 0 }, { pts: [[-196, 24], [-90, 32], [0, 36], [100, 32], [196, 14]], w: 7.5 }, { pts: [[0, 126], [4, 214], [-6, 330], [0, 460]], w: 13, palm: 1 }, { pts: [[-460, 236], [-200, 218], [4, 214], [200, 212], [460, 230]], w: 12 },
      { pts: row(x => BR(x) + 17), w: 8 }, { pts: row(x => BR(x) - 17), w: 8 }, { pts: [[-20, -231], [-40, -300], [-120, -372], [-220, -420]], w: 9 }, { pts: [[218, -30], [330, -44], [460, -30]], w: 11 }, { pts: [[-218, -30], [-330, -40], [-460, -20]], w: 11 }],
    keep: [[-46, -68, 60], [0, -68, 60], [46, -68, 60], [245, 128, 54], [GATES[0].x - 14, GATES[0].z + 9, 34], [-300, 110, 20], [120, 290, 20], [330, -120, 18]],
    avoid: (x, z, m) => Math.abs(wallE(x, z) - 1) * 168 < 9 + m * 0.8 || Math.abs(z - BR(x)) < 11 + m || (z < -330 && Math.abs(z + 440) < 110 && m > 1),
    old: (x, z) => wallE(x, z) < 1 ? 1 : 0, trees: 120,
    paint: (g, px, sc) => { g.fillStyle = '#8f836a'; g.fillRect(px(-88), px(-128), 176 * sc, 116 * sc); g.fillRect(px(200), px(100), 92 * sc, 68 * sc); g.strokeStyle = '#334a28'; g.lineWidth = 30 * sc; g.beginPath(); for (let x = -450; x <= 450; x += 15) g[x > -450 ? 'lineTo' : 'moveTo'](px(x), px(BR(x))); g.stroke(); } });
  root.add(city.group);
  city.mosque({ x: -300, z: 110, rot: 0.3, s: 0.8, a: '#3b3836', b: '#dccfb4', minarets: [[-13, -10, 42]] }); city.mosque({ x: 120, z: 290, rot: -0.1, s: 0.8, minarets: [[-13, 10, 42], [13, 10, 42]] }); city.mosque({ x: 330, z: -120, rot: -0.3, s: 0.7, minarets: [[13, 10, 38]] });
  { // بردى
    const v = [], idx = []; for (let i = 0; i <= 90; i++) { const x = -450 + i * 10, z = BR(x); v.push(x, 0.5, z - 8, x, 0.5, z + 8); if (i < 90) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals();
    root.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x1b4f7c, emissive: 0x0f3f6c, emissiveIntensity: 0.6, roughness: 0.12, metalness: 0.5 })));
  }
  // السور والأبواب السبعة، كل باب بلون كوكبه
  const wallG = new THREE.Group(); root.add(wallG);
  const wst = new THREE.MeshStandardMaterial({ map: TX.stone([2, 2]), roughness: 0.9 }), wdk = new THREE.MeshStandardMaterial({ color: 0x8f7f63, roughness: 0.9 }), wgl = new THREE.MeshStandardMaterial({ color: 0x2a1a0a, emissive: 0xffa84c, emissiveIntensity: 0.6 });
  const wAdd = (geo, m, x, y, z, ry, p = wallG) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry || 0; o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  const SEG = 84, planets = [0xffc84a, 0x8fd0ff, 0xff7a5a, 0xc8a0ff, 0x7dffb0, 0xffe9a0, 0xa8c0ff], gateMs = [];
  for (let i = 0; i < SEG; i++) {
    const a = i / SEG * 6.2832, b = (i + 1) / SEG * 6.2832, x1 = WALL.x + Math.cos(a) * WALL.rx, z1 = WALL.z + Math.sin(a) * WALL.rz, x2 = WALL.x + Math.cos(b) * WALL.rx, z2 = WALL.z + Math.sin(b) * WALL.rz, mx = (x1 + x2) / 2, mz = (z1 + z2) / 2;
    if (GATES.some(q => Math.hypot(q.x - mx, q.z - mz) < (q.big ? 25 : 12))) continue;
    const L = Math.hypot(x2 - x1, z2 - z1), ry = -Math.atan2(z2 - z1, x2 - x1); wAdd(new THREE.BoxGeometry(L + 0.4, 8, 2.6), wst, mx, 4, mz, ry);
    for (let c = 0; c < 4; c++) wAdd(new THREE.BoxGeometry(1.5, 1.4, 2.7), wst, x1 + (x2 - x1) * (c + 0.5) / 4, 8.6, z1 + (z2 - z1) * (c + 0.5) / 4, ry);
    if (i % 6 === 0) wAdd(new THREE.BoxGeometry(7, 12, 7), wst, x1, 6, z1, ry);
  }
  GATES.forEach((q, i) => {
    const ry = Math.atan2(Math.cos(q.a) / WALL.rx, Math.sin(q.a) / WALL.rz), G = new THREE.Group(); G.position.set(q.x, 0, q.z); G.rotation.y = ry; root.add(G); const k = q.big ? 1 : 0.62;
    const w = q.big ? 46 : 22, hh = q.big ? 20 : 15, sh = arcadeShape(w, hh, q.big ? 3 : 1, q.big ? 7.4 : 8, q.big ? 12.5 : 10.5);
    wAdd(new THREE.ExtrudeGeometry(sh, { depth: 8, bevelEnabled: false }), wst, 0, 0, -4, 0, G); wAdd(new THREE.BoxGeometry(w + 2, 1.6, 10), wdk, 0, hh + 0.6, 0, 0, G); for (let c = 0; c < w / 3; c++) wAdd(new THREE.BoxGeometry(1.7, 1.9, 1.6), wst, -w / 2 + 1.5 + c * 3, hh + 2.2, 4, 0, G);
    if (q.big) { wAdd(new THREE.BoxGeometry(19, 8, 8.4), wst, 0, hh + 4.6, 0, 0, G); const gb = new THREE.Shape(); gb.moveTo(-10.5, 0); gb.lineTo(10.5, 0); gb.lineTo(0, 5); wAdd(new THREE.ExtrudeGeometry(gb, { depth: 9, bevelEnabled: false }), wdk, 0, hh + 8.6, -4.5, 0, G); for (const x of [-21, -8, 8, 21]) { wAdd(new THREE.CylinderGeometry(1.1, 1.25, 15, 12), wdk, x, 7.5, 5.6, 0, G); wAdd(new THREE.BoxGeometry(3.2, 1.2, 3.2), wst, x, 15.4, 5.6, 0, G); } }
    wAdd(new THREE.PlaneGeometry(w - 2, hh * 0.5), wgl, 0, hh * 0.25, -3.4, 0, G); mergeStatic(THREE, G);
    const pm = new THREE.MeshBasicMaterial({ color: planets[i] }); gateMs.push([pm, new THREE.Color(planets[i])]); const disc = wAdd(new THREE.CircleGeometry(q.big ? 2.8 : 1.9, 24), pm, 0, q.big ? hh + 5 : hh - 2.4, q.big ? 4.3 : 4.1, 0, G); disc.castShadow = false;
    if (q.big) { const l = new THREE.PointLight(0xffb566, 260, 90, 1.4); l.position.set(0, 9, 26); G.add(l); W.gateLight = l; W.gatePin = new THREE.Vector3(q.x, 46, q.z); }
  });
  mergeStatic(THREE, wallG);
  // بوابة أنفاق قاسيون على السفح
  { const x = TOWER.x - 360, z = TOWER.z + 260, y = H(x, z + 14), G = new THREE.Group(); G.position.set(x, y, z + 6); root.add(G);
    wAdd(new THREE.ExtrudeGeometry(arcadeShape(44, 25, 1, 22, 20), { depth: 14, bevelEnabled: false }), wst, 0, -2, -8, 0, G); wAdd(new THREE.BoxGeometry(48, 3, 17), wdk, 0, 24.5, -1, 0, G); for (const s of [-1, 1]) wAdd(new THREE.BoxGeometry(8, 30, 17), wst, s * 24, 11, -1, 0, G); wAdd(new THREE.BoxGeometry(60, 6, 24), wdk, 0, -4, 12, 0, G); mergeStatic(THREE, G);
    const tm = new THREE.MeshBasicMaterial({ color: 0xff3a2a }), hole = wAdd(new THREE.PlaneGeometry(24, 20), tm, 0, 8, -6, 0, G); hole.castShadow = false; const tl = new THREE.PointLight(0xff4a30, 900, 130, 1.4); tl.position.set(0, 14, 24); G.add(tl);
    W.tunnelPin = new THREE.Vector3(x, y + 46, z); W.setTunnel = ok => { tm.color.set(ok ? 0xffb55a : 0x8f1a12); tl.color.set(ok ? 0xffb566 : 0xff3a24); }; }
  W.setGates = ok => { gateMs.forEach(([m, c]) => m.color.copy(c).multiplyScalar(ok ? 1.5 : 0.28)); wgl.emissiveIntensity = ok ? 1.3 : 0.5; W.gateLight.intensity = ok ? 620 : 240; };
  // طريق قاسيون الطالع لفوق ومطاعمه: سلاسل ضو عالجبل
  const hl = []; for (let i = 0; i < 230; i++) { const t = i / 229, x = 330 - 150 * t + Math.sin(t * 19) * 150 * (1 - t * 0.5), z = -425 - 270 * t, y = H(x, z) + 3; hl.push(x, y, z); } for (let i = 0; i < 60; i++) { const x = -190 + i * 11; hl.push(x, H(x, -668) + 4 + Math.sin(i * 2.1), -668); }
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(hl, 3));
  const hillLights = new THREE.Points(hg, new THREE.PointsMaterial({ map: city.dotT, color: 0xffc078, size: 11, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); hillLights.frustumCulled = false; root.add(hillLights);
  let cityTo = 0.22;
  W.city = city; if (/[?&]qa/.test(location.search)) window.__W = { scene, cam: E.camera, city };

  // ---------- الجامع الأموي ----------
  W.umayyad = buildUmayyad(W);
  scene.add(W.umayyad.group);
  // ---------- محطة الحجاز ----------
  W.hejaz = buildHejaz(); scene.add(W.hejaz.group);
  mergeStatic(THREE, W.hejaz.group);

  // ---------- التحكم بالإضاءة ----------
  W.setLit = function (what, v) {
    W.lit[what] = v;
    if (what === 'umayyad') W.umayyad.setLit(v);
    if (what === 'hejaz') W.hejaz.setLit(v);
    if (what === 'mountain') hillLights.material.opacity = Math.min(1, 0.3 + v);
    if (what === 'city') cityTo = Math.min(1, 0.22 + v * 0.8);
if (what === 'sky') { skyMat.uniforms.uLit.value = Math.min(1, v * 1.3); hemi.intensity = 1.2 + v * 0.3; scene.fog.color.setRGB(0.063 + v * 0.07, 0.1 + v * 0.05, 0.235 + v * 0.05, THREE.SRGBColorSpace); }
  };
  E.on((dt, t) => {
    const near = E.camera.position.y > -200; root.visible = near; if (!near) return; // المهمات بمشاهدها البعيدة: المدينة بتوقف رسم
    const d = cityTo - city.lit; if (Math.abs(d) > 0.002) city.setLit(city.lit + Math.sign(d) * Math.min(Math.abs(d), dt * 0.5)); city.tick(dt);
    W.anim.forEach(f => f(dt, t));
  });
  return W;
}

// ---------------------------------------------------------------
function buildUmayyad(W) {
  const g = new THREE.Group(); g.position.set(0, 0, -60);
  const stoneM = new THREE.MeshStandardMaterial({ map: TX.stone([6, 1]), roughness: 0.85 });
  const stoneM2 = new THREE.MeshStandardMaterial({ map: TX.stone([2, 2]), roughness: 0.85 });
  const glowM = new THREE.MeshStandardMaterial({ color: 0x2a1a0a, emissive: 0xffa040, emissiveIntensity: 0.05 });
  const mosM = new THREE.MeshStandardMaterial({ map: TX.mosaic([10, 1]), emissive: 0xffffff, emissiveMap: TX.mosaic([10, 1]), emissiveIntensity: 0.08, roughness: 0.4, metalness: 0.3 });
  const mosM2 = new THREE.MeshStandardMaterial({ map: TX.mosaic([2, 1]), emissive: 0xffffff, emissiveMap: TX.mosaic([2, 1]), emissiveIntensity: 0.08, roughness: 0.4, metalness: 0.3 });
  const lead = new THREE.MeshStandardMaterial({ color: 0x55677a, metalness: 0.55, roughness: 0.45 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xffcc55, metalness: 1, roughness: 0.25, emissive: 0x553300, emissiveIntensity: 0.3 });
  const ringM = new THREE.MeshStandardMaterial({ color: 0x332211, emissive: 0x7dffb0, emissiveIntensity: 0.0 });
  const add = (geo, mat, x, y, z, ry) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (ry) m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };

  // الصحن الرخامي
  const floor = add(new THREE.PlaneGeometry(124, 60), new THREE.MeshStandardMaterial({ map: TX.marble([10, 5]), roughness: 0.35, metalness: 0.05 }), 0, 0.05, 0);
  floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
  W.courtyardY = 0.05;

  // حرم الصلاة (شمال الصحن في مشهدنا)، واجهته بقناطر تضيء من الداخل
  add(new THREE.BoxGeometry(140, 18, 24), stoneM2, 0, 9, -42);
  const roof = new THREE.Shape(); roof.moveTo(-12, 0); roof.lineTo(12, 0); roof.lineTo(0, 7); roof.lineTo(-12, 0);
  const roofG = new THREE.ExtrudeGeometry(roof, { depth: 140, bevelEnabled: false }); roofG.translate(0, 0, -70);
  const roofM = add(roofG, lead, 0, 18, -42, Math.PI / 2);
  const facade = add(new THREE.ExtrudeGeometry(arcadeShape(140, 13, 15, 5.2, 10.5, 13), { depth: 1.2, bevelEnabled: false }), stoneM, 0, 0, -30.2);
  add(new THREE.PlaneGeometry(138, 12), glowM, 0, 6, -30.6);
  add(new THREE.BoxGeometry(140, 5, 1.4), mosM, 0, 15.5, -29.6);
  // الجملون المركزي وقبة النسر
  add(new THREE.BoxGeometry(24, 30, 26), stoneM2, 0, 15, -40);
  add(new THREE.ExtrudeGeometry(arcadeShape(24, 16, 3, 5, 12), { depth: 1.2, bevelEnabled: false }), stoneM, 0, 0, -27.4);
  add(new THREE.PlaneGeometry(23, 15), glowM, 0, 7.5, -27.8);
  add(new THREE.BoxGeometry(24, 12, 1.4), mosM2, 0, 23, -26.8);
  const gable = new THREE.Shape(); gable.moveTo(-13, 0); gable.lineTo(13, 0); gable.lineTo(0, 9); gable.lineTo(-13, 0);
  add(new THREE.ExtrudeGeometry(gable, { depth: 26, bevelEnabled: false }), stoneM2, 0, 30, -53);
  add(new THREE.CylinderGeometry(10, 10, 6, 8), stoneM2, 0, 36, -44);
  const dome = add(new THREE.SphereGeometry(10.5, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), lead, 0, 39, -44);
  dome.scale.y = 1.15;
  add(new THREE.CylinderGeometry(0.25, 0.25, 4, 6), gold, 0, 52, -44);
  add(new THREE.SphereGeometry(0.8, 10, 8), gold, 0, 54.5, -44);

  // أروقة الصحن (شرق وغرب وجنوب)
  const sideArc = (len) => new THREE.ExtrudeGeometry(arcadeShape(len, 11, Math.round(len / 6), 4, 8), { depth: 1, bevelEnabled: false });
  add(sideArc(60), stoneM, 61, 0, 0, -Math.PI / 2);
  add(sideArc(60), stoneM, -61, 0, 0, Math.PI / 2);
  add(sideArc(124), stoneM, 0, 0, 30, Math.PI);
  [[64, 0, 0, 6, 12, 64], [-64, 0, 0, 6, 12, 64], [0, 0, 33, 132, 12, 6]].forEach(([x, , z, w, hh, d]) => add(new THREE.BoxGeometry(w, hh, d), stoneM2, x, hh / 2, z));
  add(new THREE.PlaneGeometry(58, 8), glowM, 63.2, 4, 0, -Math.PI / 2);
  add(new THREE.PlaneGeometry(58, 8), glowM, -63.2, 4, 0, Math.PI / 2);
  add(new THREE.PlaneGeometry(120, 8), glowM, 0, 4, 32.4, Math.PI);

  // المآذن الثلاث
  function minaret(x, z, h, octo, spire) {
    const m = new THREE.Group(); m.position.set(x, 0, z);
    const seg = octo ? 8 : 4;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.4, h, seg), stoneM2); shaft.position.y = h / 2; if (!octo) shaft.rotation.y = Math.PI / 4; m.add(shaft);
    [0.55, 0.78].forEach(f => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.0, 1.2, seg * 2), stoneM); b.position.y = h * f; m.add(b);
      const r = new THREE.Mesh(new THREE.TorusGeometry(3.9, 0.22, 6, 24), ringM); r.rotation.x = Math.PI / 2; r.position.y = h * f - 0.8; m.add(r);
    });
    const top = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.3, h * 0.16, seg), stoneM2); top.position.y = h + h * 0.08; m.add(top);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(spire ? 2.4 : 2.6, spire ? h * 0.32 : h * 0.12, seg * 2), spire ? new THREE.MeshStandardMaterial({ color: 0x2e7d52, roughness: 0.4, metalness: 0.3 }) : lead);
    sp.position.y = h * 1.16 + (spire ? h * 0.16 : h * 0.06); m.add(sp);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), gold); ball.position.y = h * 1.16 + (spire ? h * 0.32 : h * 0.12) + 0.4; m.add(ball);
    m.traverse(o => { if (o.isMesh) o.castShadow = true; });
    g.add(m);
    return m;
  }
  const jesus = minaret(66, -32, 56, false, true);       // مئذنة عيسى
  const qaitbay = minaret(-66, -32, 50, true, false);    // مئذنة قايتباي
  const bride = minaret(0, 33, 40, false, false);        // مئذنة العروس
  // شعاع مئذنة عيسى (يظهر عند الفوز)
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 4, 700, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x8dffc0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  beam.position.set(66, 56 * 1.5 + 350, -32); g.add(beam);

  // قبة الخزنة على ثمانية أعمدة (أعمدة من الحزمة)
  const kx = -44, kz = -10;
  W.model('ancient_column').then(col => {
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      if (!col) { add(new THREE.CylinderGeometry(0.35, 0.4, 6, 8), stoneM, kx + Math.cos(a) * 3.4, 3, kz + Math.sin(a) * 3.4); continue; }
      const o = col.clone(); const box = new THREE.Box3().setFromObject(o); const hh = box.max.y - box.min.y;
      o.scale.setScalar(6 / hh); o.position.set(kx + Math.cos(a) * 3.4, 0, kz + Math.sin(a) * 3.4);
      o.traverse(m => { if (m.isMesh) m.castShadow = true; });
      g.add(o);
    }
  });
  add(new THREE.CylinderGeometry(4.4, 4.4, 4, 8), mosM2, kx, 8, kz);
  add(new THREE.SphereGeometry(3.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), lead, kx, 10, kz);

  // إضاءة داخلية
  const inner = new THREE.PointLight(0xffa850, 0, 160, 1.6); inner.position.set(0, 12, -20); g.add(inner);

  function setLit(v) {
    glowM.emissiveIntensity = 0.35 + v * 0.95;
    mosM.emissiveIntensity = mosM2.emissiveIntensity = 0.2 + v * 0.5;
    ringM.emissiveIntensity = v * 3;
    inner.intensity = 180 + v * 520;
  }
  mergeStatic(THREE, g, o => o === beam);
  setLit(0);
  return { group: g, setLit, jesus, qaitbay, bride, beam };
}

function buildHejaz() {
  const g = new THREE.Group(); g.position.set(245, 0, 118);
  const st = new THREE.MeshStandardMaterial({ map: TX.ablaq([6, 1.5]), roughness: 0.85 });
  const st2 = new THREE.MeshStandardMaterial({ map: TX.stone([3, 2]), roughness: 0.85 });
  const win = new THREE.MeshStandardMaterial({ map: TX.archGlow(), transparent: true, emissive: 0xffffff, emissiveMap: TX.archGlow(), emissiveIntensity: 0.03, color: 0x223344 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };
  add(new THREE.BoxGeometry(72, 16, 18), st, 0, 8, 0);
  add(new THREE.BoxGeometry(22, 22, 20), st2, 0, 11, 1.5);
  // شرفات مسننة
  const cren = new THREE.BoxGeometry(1.4, 1.6, 1.4);
  for (let i = 0; i < 24; i++) add(cren, st2, -34.5 + i * 3, 16.8, 8.6);
  for (let i = 0; i < 8; i++) add(cren, st2, -9.8 + i * 2.8, 22.8, 11.2);
  // نوافذ مقوسة بطابقين
  const wGeo = new THREE.PlaneGeometry(2.6, 5.2), wBig = new THREE.PlaneGeometry(4, 8);
  for (let i = 0; i < 12; i++) {
    const x = -32 + i * 5.6; if (Math.abs(x) < 12) continue;
    add(wGeo, win, x, 11.5, 9.05); add(wGeo, win, x, 4.2, 9.05);
  }
  [-6, 0, 6].forEach(x => { add(wBig, win, x, 14, 11.55); add(wBig, win, x, 5, 11.55); });
  // الساعة
  const face = add(new THREE.CircleGeometry(2.2, 32), new THREE.MeshStandardMaterial({ color: 0xf5efe0, emissive: 0xfff2cc, emissiveIntensity: 0.05 }), 0, 19.5, 11.56);
  // رصيف
  add(new THREE.BoxGeometry(110, 1.2, 12), new THREE.MeshStandardMaterial({ color: 0x8c8270 }), -10, 0.6, 22);
  const lamp = new THREE.PointLight(0xffb060, 0, 120, 1.5); lamp.position.set(0, 10, 24); g.add(lamp);
  function setLit(v) { win.emissiveIntensity = 0.5 + v * 0.9; face.material.emissiveIntensity = 0.5 + v * 0.7; lamp.intensity = 150 + v * 260; }
  setLit(0);
  return { group: g, setLit };
}
