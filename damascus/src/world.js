// عالم دمشق ثلاثي الأبعاد: سماء، جبل قاسيون ببيوته، المدينة، الجامع الأموي، محطة الحجاز، السكة
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as TX from './textures.js';

const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- أضواء نقطية تشتعل بموجة ----------
function lightPoints(positions, orders, color, size) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('aOrder', new THREE.Float32BufferAttribute(orders, 1));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(orders.map(() => Math.random()), 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uLit: { value: 0 }, uTime: { value: 0 }, uSize: { value: size }, uColor: { value: new THREE.Color(color) }, uBase: { value: 0.06 } },
    vertexShader: `attribute float aOrder; attribute float aSeed; uniform float uLit; uniform float uTime; uniform float uSize; uniform float uBase;
      varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0);
        float on = smoothstep(aOrder - 0.04, aOrder, uLit);
        float base = step(0.93, aSeed) * uBase * 6.0;
        vA = max(on, base) * (0.75 + 0.25 * sin(uTime * 2.0 + aSeed * 40.0));
        gl_PointSize = uSize * (300.0 / -mv.z) * (0.6 + on * 0.6);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uColor; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.0, d) * vA; gl_FragColor = vec4(uColor * (1.0 + a), a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  });
  return new THREE.Points(g, m);
}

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
      void main(){ float h = clamp(vP.y, 0.0, 1.0);
        vec3 nightTop = vec3(0.01,0.02,0.06), nightHor = vec3(0.07,0.09,0.17);
        vec3 dawnTop = vec3(0.10,0.18,0.38), dawnHor = vec3(0.95,0.55,0.32);
        vec3 top = mix(nightTop, dawnTop, uLit), hor = mix(nightHor, dawnHor, uLit);
        gl_FragColor = vec4(mix(hor, top, pow(h, 0.45)), 1.0); }`
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(3000, 32, 16), skyMat));
  W.mats.sky = skyMat;
  const starPos = [];
  for (let i = 0; i < 2500; i++) {
    const th = rnd() * Math.PI * 2, ph = Math.acos(0.05 + rnd() * 0.95);
    starPos.push(2800 * Math.sin(ph) * Math.cos(th), 2800 * Math.cos(ph), 2800 * Math.sin(ph) * Math.sin(th));
  }
  const starGeo = new THREE.BufferGeometry(); starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.4, sizeAttenuation: false, transparent: true, opacity: 0.9, fog: false });
  scene.add(new THREE.Points(starGeo, starMat)); W.mats.stars = starMat;
  const moon = new THREE.Mesh(new THREE.SphereGeometry(60, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff4d6, fog: false }));
  moon.position.set(-1400, 900, -2000); scene.add(moon);

  // ---------- الإضاءة ----------
  const hemi = new THREE.HemisphereLight(0x6a84c8, 0x1a1612, 0.75); scene.add(hemi);
  const moonL = new THREE.DirectionalLight(0xa8bcff, 1.25);
  moonL.position.set(-300, 500, 200); moonL.castShadow = true;
  moonL.shadow.mapSize.set(2048, 2048);
  Object.assign(moonL.shadow.camera, { left: -260, right: 320, top: 260, bottom: -200, near: 10, far: 1500 });
  scene.add(moonL);
  W.hemi = hemi; W.moonL = moonL;

  // ---------- الأرض ----------
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), new THREE.MeshStandardMaterial({ color: 0x3a3226, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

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
  const rockA = new THREE.Color(0x8a6e55), rockB = new THREE.Color(0x5c4a3c), c = new THREE.Color();
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), z = tp.getZ(i), y = H(x, z);
    tp.setY(i, y);
    c.lerpColors(rockB, rockA, Math.min(1, y / 200 + Math.random() * 0.15));
    cols.push(c.r, c.g, c.b);
  }
  tg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  tg.computeVertexNormals();
  const terrain = new THREE.Mesh(tg, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.95 }));
  terrain.receiveShadow = true; scene.add(terrain);
  TOWER.y = H(TOWER.x, TOWER.z);
  W.tower = TOWER;

  // بيوت الصالحية والمهاجرين على السفح + أضواؤها
  const houseGeo = new THREE.BoxGeometry(1, 1, 1); houseGeo.translate(0, 0.5, 0);
  const houseMat = new THREE.MeshStandardMaterial({ color: 0xd9c7a6, roughness: 0.9 });
  const NH = 1500, houses = new THREE.InstancedMesh(houseGeo, houseMat, NH);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), ps = new THREE.Vector3();
  const mPos = [], mOrd = [];
  let k = 0;
  for (let tries = 0; k < NH && tries < 20000; tries++) {
    const x = -900 + rnd() * 1800, z = -335 - rnd() * 200;
    const y = H(x, z); if (y > 95 || rnd() < y / 120) continue;
    const w = 5 + rnd() * 6, hh = 4 + rnd() * 6, dd = 5 + rnd() * 6;
    q.setFromEuler(new THREE.Euler(0, (rnd() - 0.5) * 0.4, 0));
    houses.setMatrixAt(k, m4.compose(ps.set(x, y - 1, z), q, sc.set(w, hh, dd)));
    houses.setColorAt(k, c.setHSL(0.09 + rnd() * 0.03, 0.25 + rnd() * 0.2, 0.55 + rnd() * 0.25));
    const nl = 1 + Math.floor(rnd() * 2);
    for (let j = 0; j < nl; j++) {
      mPos.push(x + (rnd() - 0.5) * w * 0.7, y + 1 + rnd() * (hh - 2), z + dd / 2 + 0.3);
      mOrd.push(Math.min(1, Math.hypot(x - TOWER.x, (z - TOWER.z) * 1.4) / 1100));
    }
    k++;
  }
  houses.count = k; houses.castShadow = true; houses.receiveShadow = true; scene.add(houses);
  const mountainLights = lightPoints(mPos, mOrd, 0xffc070, 2.4); scene.add(mountainLights);
  W.mats.mountainLights = mountainLights.material;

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

  // ---------- المدينة ----------
  const blockGeo = new THREE.BoxGeometry(1, 1, 1); blockGeo.translate(0, 0.5, 0);
  const NB = 2400, blocks = new THREE.InstancedMesh(blockGeo, new THREE.MeshStandardMaterial({ color: 0xcdb898, roughness: 0.95 }), NB);
  const cPos = [], cOrd = [];
  const domes = [], minis = [];
  k = 0;
  const free = (x, z) => !(Math.abs(x) < 95 && z > -140 && z < 0) && !(x > 160 && x < 330 && z > 60 && z < 200) && !(z > 95 && z < 215 && x < 270) && Math.hypot(x, z - 240) > 50;
  for (let tries = 0; k < NB && tries < 30000; tries++) {
    const x = -700 + rnd() * 1400, z = -320 + rnd() * 640;
    if (!free(x, z)) continue;
    const w = 7 + rnd() * 9, hh = 5 + rnd() * 10 + (Math.abs(x) > 300 ? rnd() * 18 : 0), dd = 7 + rnd() * 9;
    blocks.setMatrixAt(k, m4.compose(ps.set(x, 0, z), q.identity(), sc.set(w, hh, dd)));
    blocks.setColorAt(k, c.setHSL(0.08 + rnd() * 0.04, 0.18 + rnd() * 0.15, 0.5 + rnd() * 0.25));
    for (let j = 0; j < 2; j++) {
      cPos.push(x + (rnd() - 0.5) * w * 0.8, 1.5 + rnd() * (hh - 2), z + dd / 2 + 0.3);
      cOrd.push(Math.min(1, 0.15 + Math.hypot(x - TOWER.x * 0.3, z - TOWER.z) / 1400));
    }
    if (rnd() < 0.04) domes.push([x, hh, z, w * 0.35]);
    if (rnd() < 0.02) minis.push([x + w * 0.4, hh, z]);
    k++;
  }
  blocks.count = k; blocks.castShadow = true; blocks.receiveShadow = true; scene.add(blocks);
  const domeGeo = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const domeI = new THREE.InstancedMesh(domeGeo, new THREE.MeshStandardMaterial({ color: 0x7f9a9a, metalness: 0.4, roughness: 0.5 }), domes.length);
  domes.forEach(([x, y, z, r], i) => domeI.setMatrixAt(i, m4.compose(ps.set(x, y, z), q.identity(), sc.set(r, r * 1.1, r))));
  scene.add(domeI);
  const miniGeo = new THREE.CylinderGeometry(0.8, 1, 1, 8); miniGeo.translate(0, 0.5, 0);
  const miniI = new THREE.InstancedMesh(miniGeo, new THREE.MeshStandardMaterial({ color: 0xe0d2b4 }), minis.length);
  minis.forEach(([x, y, z], i) => miniI.setMatrixAt(i, m4.compose(ps.set(x, 0, z), q.identity(), sc.set(1.2, y + 16, 1.2))));
  scene.add(miniI);
  const cityLights = lightPoints(cPos, cOrd, 0xffb860, 2.6); scene.add(cityLights);
  W.mats.cityLights = cityLights.material;

  // ---------- الجامع الأموي ----------
  W.umayyad = buildUmayyad(W);
  scene.add(W.umayyad.group);
  // ---------- محطة الحجاز والسكة ----------
  W.hejaz = buildHejaz(); scene.add(W.hejaz.group);
  W.rail = buildRail(W); scene.add(W.rail.group);

  // نخيل وأشجار حول الأماكن (أصول الحزمة)
  Promise.all([W.model('tree_palm'), W.model('tree_fat')]).then(([palm, fat]) => {
    const spots = [[150, 190], [330, 190], [130, 90], [-80, 20], [80, 20], [-120, -60], [120, -60], [-300, 160], [-200, 175], [-420, 170], [-560, 182]];
    spots.forEach(([x, z], i) => {
      const src = i % 3 ? palm : fat; if (!src) return;
      const o = src.clone(); const s = 7 + (i % 3) * 2; o.scale.setScalar(s); o.position.set(x, 0, z);
      o.traverse(m => { if (m.isMesh) { m.castShadow = true; } });
      scene.add(o);
    });
  });

  // ---------- التحكم بالإضاءة ----------
  W.setLit = function (what, v) {
    W.lit[what] = v;
    if (what === 'umayyad') W.umayyad.setLit(v);
    if (what === 'hejaz') W.hejaz.setLit(v);
    if (what === 'mountain') W.mats.mountainLights.uniforms.uLit.value = v;
    if (what === 'city') W.mats.cityLights.uniforms.uLit.value = v;
    if (what === 'sky') { skyMat.uniforms.uLit.value = v * 0.55; starMat.opacity = 0.9 - v * 0.6; hemi.intensity = 0.75 + v * 0.6; scene.fog.color.setRGB(0.04 + v * 0.25, 0.06 + v * 0.15, 0.12 + v * 0.1); }
  };
  E.on((dt, t) => {
    W.mats.mountainLights.uniforms.uTime.value = t;
    W.mats.cityLights.uniforms.uTime.value = t;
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

  // ساعة باب جيرون على الرواق الشرقي (تواجه الصحن)
  const clock = new THREE.Group(); clock.position.set(58.5, 0, -2); clock.rotation.y = -Math.PI / 2; g.add(clock);
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a3b22, roughness: 0.7 });
  const panel = new THREE.Mesh(new THREE.BoxGeometry(22, 18, 1), wood); panel.position.y = 9; clock.add(panel);
  const doors = [], lamps = [];
  for (let i = 0; i < 12; i++) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 0.3), new THREE.MeshStandardMaterial({ color: 0x2a1a0e, emissive: 0xffc040, emissiveIntensity: 0 }));
    d.position.set(-9.1 + i * 1.65, 9, 0.6); clock.add(d); doors.push(d);
    const a = Math.PI - (i + 0.5) / 12 * Math.PI;
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), new THREE.MeshStandardMaterial({ color: 0x333, emissive: 0xffdd77, emissiveIntensity: 0 }));
    l.position.set(Math.cos(a) * 8, 12 + Math.sin(a) * 4.5, 0.7); clock.add(l); lamps.push(l);
  }
  const falcons = [-1, 1].map(s => {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.6, 6), gold); f.rotation.z = s * Math.PI / 2; f.position.set(s * 9.6, 5.5, 0.9); clock.add(f);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.6, 1.2, 12, 1, true), gold); cup.position.set(s * 9.6, 1.2, 1.2); clock.add(cup);
    return f;
  });
  const res = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 5, 16), new THREE.MeshStandardMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.45, roughness: 0.1 }));
  res.position.set(0, 3, 1.6); clock.add(res);

  // إضاءة داخلية
  const inner = new THREE.PointLight(0xffa850, 0, 160, 1.6); inner.position.set(0, 12, -20); g.add(inner);

  function setLit(v) {
    glowM.emissiveIntensity = 0.05 + v * 1.6;
    mosM.emissiveIntensity = mosM2.emissiveIntensity = 0.08 + v * 0.55;
    ringM.emissiveIntensity = v * 3;
    inner.intensity = v * 220;
  }
  setLit(0);
  return { group: g, setLit, jesus, qaitbay, bride, beam, clock, doors, lamps, falcons, res };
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
  function setLit(v) { win.emissiveIntensity = 0.03 + v * 2.2; face.material.emissiveIntensity = 0.05 + v * 1.2; lamp.intensity = v * 250; }
  setLit(0);
  return { group: g, setLit };
}

// مسار السكة: s من 0 إلى 900 متر، ينتهي عند رصيف محطة الحجاز
export const SLOPES = [{ a: 150, b: 260, g: 1, dy: 10 }, { a: 380, b: 450, g: -1, dy: -10 }, { a: 620, b: 700, g: 1, dy: 8 }, { a: 815, b: 870, g: 0, dy: -8 }];
export const CURVES = [{ a: 290, b: 350, lim: 240, dz: 22 }, { a: 465, b: 525, lim: 200, dz: -26 }, { a: 740, b: 800, lim: 240, dz: 20 }];
export function railPoint(s, lane = 0.5) {
  let y = 0.4, z = 150;
  SLOPES.forEach(sl => { y += sl.dy * smooth(sl.a, sl.b, s); });
  CURVES.forEach(cv => { const k = smooth(cv.a - 40, cv.b + 40, s); z += cv.dz * Math.sin(k * Math.PI); });
  return new THREE.Vector3(-655 + s, y, z + (lane - 0.5) * 8);
}
function buildRail(W) {
  const g = new THREE.Group();
  const railM = new THREE.MeshStandardMaterial({ color: 0xb8bcc4, metalness: 0.9, roughness: 0.3 });
  const tieM = new THREE.MeshStandardMaterial({ color: 0x3b2a1d, roughness: 1 });
  const bedM = new THREE.MeshStandardMaterial({ color: 0x4a4238, roughness: 1 });
  [0, 1].forEach(lane => {
    [-0.75, 0.75].forEach(off => {
      const pts = []; for (let s = -40; s <= 930; s += 5) { const p = railPoint(s, lane); p.z += off; p.y += 0.35; pts.push(p); }
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 400, 0.12, 5), railM); g.add(tube);
    });
    const N = 330, ties = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.25, 2.6), tieM, N);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < N; i++) {
      const s = -40 + i * 3, p = railPoint(s, lane), p2 = railPoint(s + 1, lane);
      q.setFromEuler(new THREE.Euler(0, -Math.atan2(p2.z - p.z, p2.x - p.x), 0));
      ties.setMatrixAt(i, m4.compose(p.clone().add(new THREE.Vector3(0, 0.15, 0)), q, new THREE.Vector3(1, 1, 1)));
    }
    g.add(ties);
  });
  // جسر ترابي تحت السكة
  const bedPts = []; for (let s = -40; s <= 930; s += 10) bedPts.push(railPoint(s, 0.5).add(new THREE.Vector3(0, -6.1, 0)));
  const bed = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bedPts), 200, 6.2, 4), bedM);
  bed.scale.y = 1; bed.receiveShadow = true; g.add(bed);
  return { group: g };
}
