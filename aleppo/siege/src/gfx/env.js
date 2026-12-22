// بيئة قلعة حلب: السماء عند الغروب، المدينة القديمة، التل المكسو بالحجر، الأسوار والأبراج، المدخل الضخم والجسر المقوّس، والساحات الداخلية
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { W, H, MAP, cellAt } from '../sim/rules.js';
import * as T from './tex.js';

export const cx = x => x - (W - 1) / 2, cz = z => z - (H - 1) / 2;
const R = (() => { let s = 99; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
const std = (o) => new THREE.MeshStandardMaterial(o);

export function buildSky(scene) {
  const uni = { night: { value: 0 }, blue: { value: 0 }, sunDir: { value: new THREE.Vector3(-0.75, 0.12, -0.65).normalize() } };
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: uni,
    vertexShader: 'varying vec3 vp; void main(){ vp = normalize(position); vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position = p.xyww; }',
    fragmentShader: `uniform float night; uniform float blue; uniform vec3 sunDir; varying vec3 vp;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      void main(){
        float y = vp.y; float s = max(dot(vp, sunDir), 0.);
        vec3 top = mix(vec3(.13,.17,.38), vec3(.02,.03,.09), night);
        vec3 mid = mix(vec3(.55,.35,.55), vec3(.07,.07,.18), night);
        vec3 hor = mix(vec3(1.,.58,.33), vec3(.22,.12,.2), night);
        top = mix(top, vec3(.01,.02,.07), blue); mid = mix(mid, vec3(.03,.06,.17), blue); hor = mix(hor, vec3(.09,.13,.27), blue);
        vec3 col = mix(hor, mid, smoothstep(-.02,.18,y)); col = mix(col, top, smoothstep(.15,.7,y));
        col += vec3(1.,.55,.25) * pow(s, 8.) * (1.-night*.8) * .8 + vec3(1.,.8,.5) * pow(s, 400.) * (1.-night);
        // نجوم
        vec2 g = floor(vp.xz / (vp.y + 1.2) * 240.); float st = step(.997, h(g)) * smoothstep(.05,.4,y) * (night*.9+.1) * (1.+blue*.6);
        col += vec3(st);
        if (y < 0.) col = mix(col, mix(vec3(.08,.06,.09), vec3(.03,.04,.08), blue), smoothstep(0.,-.1,y));
        gl_FragColor = vec4(col,1.);
      }`
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), mat); sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
  return uni;
}

// تل القلعة: منحدر حجري (glacis) من حافة الساحة إلى أرض المدينة
function hill() {
  const top = { x: 13.4, z: 8.8 }, depth = 8, K = 10, M = 96, pos = [], uv = [], ind = [];
  const ring = (k) => {
    const t = k / K, out = t * 9.5 + Math.pow(t, 2) * 3, y = -t * depth;
    const pts = [];
    for (let m = 0; m < M; m++) {
      const a = m / M * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const e = 4, rx = top.x + out, rz = top.z + out;
      const r = 1 / Math.pow(Math.pow(Math.abs(c) / rx, e) + Math.pow(Math.abs(s) / rz, e), 1 / e);
      const n = k === 0 ? 0 : (Math.sin(a * 7 + k) * .3 + Math.sin(a * 13) * .2) * t;
      pts.push([c * (r + n), y, s * (r + n), m / M, t]);
    }
    return pts;
  };
  for (let k = 0; k <= K; k++) ring(k).forEach(p => { pos.push(p[0], p[1], p[2]); uv.push(p[3] * 70, p[4] * 9); });
  for (let k = 0; k < K; k++) for (let m = 0; m < M; m++) { const a = k * M + m, b = k * M + (m + 1) % M, c = (k + 1) * M + m, d = (k + 1) * M + (m + 1) % M; ind.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ind); g.computeVertexNormals();
  const gl = T.glacis(); gl.map.repeat.set(1, 1);
  const m = new THREE.Mesh(g, std({ map: gl.map, roughness: .95, color: '#d8c2a0', side: THREE.DoubleSide })); m.receiveShadow = true; return m;
}

// قوس مدبب (شكل ثنائي الأبعاد) لبثقه في الواجهات
export function pointedArch(w, h, spring = 0.55) {
  const s = new THREE.Shape(), r = w * 0.9;
  s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h * spring);
  s.absarc(-w / 2 + r, h * spring, r, Math.PI, Math.PI - Math.acos((w / 2) / r) + 0.0001, true);
  s.lineTo(0, h); s.absarc(w / 2 - r, h * spring, r, Math.acos((w / 2) / r), 0, true);
  s.lineTo(w / 2, 0); s.lineTo(-w / 2, 0); return s;
}
// جدار حجري بفتحات أقواس
function arcadeWall(len, h, thick, n, aw, ah, mat) {
  const s = new THREE.Shape(); s.moveTo(-len / 2, 0); s.lineTo(len / 2, 0); s.lineTo(len / 2, h); s.lineTo(-len / 2, h); s.lineTo(-len / 2, 0);
  for (let k = 0; k < n; k++) { const x = -len / 2 + (k + .5) * len / n; const a = pointedArch(aw, ah); const hole = new THREE.Path(a.getPoints(16).map(p => new THREE.Vector2(p.x + x, p.y))); s.holes.push(hole); }
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }); g.translate(0, 0, -thick / 2);
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .35, uv.getY(i) * .35);
  const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}
function merlons(group, x0, z0, x1, z1, y, mat, step = 0.5, size = [0.28, 0.34, 0.22]) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(len / step), geo = new THREE.BoxGeometry(...size);
  const ang = Math.atan2(x1 - x0, z1 - z0);
  const im = new THREE.InstancedMesh(geo, mat, n); const o = new THREE.Object3D();
  for (let k = 0; k < n; k++) { const t = (k + .5) / n; o.position.set(x0 + (x1 - x0) * t, y + size[1] / 2, z0 + (z1 - z0) * t); o.rotation.y = ang; o.updateMatrix(); im.setMatrixAt(k, o.matrix); }
  im.castShadow = true; group.add(im); return im;
}
export function lantern(scale = 1) {
  const g = new THREE.Group();
  const brass = std({ color: '#b8862f', metalness: .85, roughness: .35 });
  const glass = std({ color: '#ffcf7a', emissive: '#ffae42', emissiveIntensity: 2.6, roughness: .3 });
  const cage = new THREE.Mesh(new THREE.CylinderGeometry(.09, .07, .2, 6), glass); cage.position.y = .12; g.add(cage);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(.12, .12, 6), brass); cap.position.y = .28; g.add(cap);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(.1, .08, .04, 6), brass); g.add(base);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.04, .01, 4, 8), brass); ring.position.y = .36; g.add(ring);
  g.scale.setScalar(scale); g.userData.glass = glass; return g;
}

export function buildWorld(scene, opts = {}) {
  const clear = opts.clear || [];
  const root = new THREE.Group(); scene.add(root);
  const stoneT = T.ashlar(), stoneT2 = T.ashlar({ key: 'ash2', rows: 5, cols: 4, base: [200, 176, 138] }), ablaq = T.ashlar({ key: 'ablaq', rows: 6, cols: 3, ablaq: true });
  const stone = std({ map: stoneT.map, normalMap: stoneT.normalMap, normalScale: new THREE.Vector2(.9, .9), roughness: .9, color: '#e2c9a8' });
  const stoneDark = std({ map: stoneT2.map, normalMap: stoneT2.normalMap, roughness: .92, color: '#c4a888' });
  const ablaqM = std({ map: ablaq.map, normalMap: ablaq.normalMap, roughness: .9 });
  const lanterns = [];

  // --- الأرض البعيدة والتل ---
  const ground = new THREE.Mesh(new THREE.CircleGeometry(260, 64), std({ color: '#4a3c34', roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.y = -8.02; ground.receiveShadow = true; root.add(ground);
  root.add(hill());
  // خندق جاف عند قاعدة التل
  const moat = new THREE.Mesh(new THREE.RingGeometry(27, 29.5, 96), std({ color: '#2e2620', roughness: 1 })); moat.rotation.x = -Math.PI / 2; moat.position.y = -7.98; moat.scale.z = .78; root.add(moat);

  // --- أرضية الساحة: بلاط مرصوف ---
  const cb = T.cobble(); cb.map.repeat.set(W / 2, H / 2); cb.normalMap.repeat.set(W / 2, H / 2);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(W + 2, .4, H + 2), [std({ map: cb.map, normalMap: cb.normalMap, normalScale: new THREE.Vector2(1.2, 1.2), roughness: .88, color: '#d2b896' })]);
  floor.material = std({ map: cb.map, normalMap: cb.normalMap, normalScale: new THREE.Vector2(1.2, 1.2), roughness: .88, color: '#d2b896' });
  floor.position.y = -.2; floor.receiveShadow = true; root.add(floor);
  // خطوط الأقاليم المضيئة المطعّمة في الأرض
  [[7.5, '#3ff2e0'], [W - 8.5, '#ff4a3a']].forEach(([x, col]) => {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(.06, .02, H - 2), std({ color: col, emissive: col, emissiveIntensity: 1.6 })); strip.position.set(cx(x), .005, 0); root.add(strip);
  });

  // --- الأسوار الداخلية والخارجية من خلايا الخريطة ---
  const wallGeo = [], wallGeoTall = [];
  const isWall = (x, z) => cellAt(x, z) === '#';
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    if (!isWall(x, z)) continue;
    const outer = x === 0 || z === 0 || x === W - 1 || z === H - 1;
    const neutralBlock = !outer && x >= 8 && x <= W - 9;
    if (neutralBlock) continue; // كتل السوق تُبنى كمبانٍ أدناه
    const h = outer ? (z === H - 1 ? .75 : 1.05) : .95;
    const g = new THREE.BoxGeometry(1, h, 1); g.translate(cx(x), h / 2 - .02, cz(z));
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .5 + (x % 2) * .5, uv.getY(i) * h * .5);
    (outer ? wallGeoTall : wallGeo).push(g);
  }
  const wm = new THREE.Mesh(mergeGeometries(wallGeoTall), stone); wm.castShadow = wm.receiveShadow = true; root.add(wm);
  if (wallGeo.length) { const wi = new THREE.Mesh(mergeGeometries(wallGeo), stoneDark); wi.castShadow = wi.receiveShadow = true; root.add(wi); }
  // شرفات (merlons) على حافة السور الخارجي
  const X0 = cx(0), X1 = cx(W - 1), Z0 = cz(0), Z1 = cz(H - 1);
  for (const [a, b, c, d] of [[X0 - .4, Z0 - .4, X1 + .4, Z0 - .4], [X0 - .4, Z1 + .4, X1 + .4, Z1 + .4], [X0 - .4, Z0 - .4, X0 - .4, Z1 + .4], [X1 + .4, Z0 - .4, X1 + .4, Z1 + .4]]) merlons(root, a, b, c, d, b === Z1 + .4 && d === Z1 + .4 ? .73 : 1.03, stone, .62, [.34, .28, .3]);
  // أبراج السور
  const towerSpots = [[0, 0], [W - 1, 0], [0, H - 1], [W - 1, H - 1], [6, 0], [W - 7, 0], [11.5, 0], [0, 7], [W - 1, 7], [5, H - 1], [W - 6, H - 1], [W - 1, 11]];
  for (const [x, z] of towerSpots) {
    const t = new THREE.Group(); t.position.set(cx(x), 0, cz(z)); root.add(t);
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.9, 1.6), stone); body.position.y = .95; body.castShadow = body.receiveShadow = true; t.add(body);
    const band = new THREE.Mesh(new THREE.BoxGeometry(1.86, .16, 1.86), stoneDark); band.position.y = 1.85; t.add(band);
    merlons(t, -.85, -.85, .85, -.85, 1.93, stone, .5, [.3, .26, .28]); merlons(t, -.85, .85, .85, .85, 1.93, stone, .5, [.3, .26, .28]); merlons(t, -.85, -.85, -.85, .85, 1.93, stone, .5, [.3, .26, .28]); merlons(t, .85, -.85, .85, .85, 1.93, stone, .5, [.3, .26, .28]);
    // فتحات رمي
    for (const [ox, oz, ry] of [[0, .86, 0], [0, -.86, 0], [.86, 0, Math.PI / 2], [-.86, 0, Math.PI / 2]]) { const slit = new THREE.Mesh(new THREE.BoxGeometry(.08, .45, .02), std({ color: '#1a120c' })); slit.position.set(ox, 1.1, oz); slit.rotation.y = ry; t.add(slit); }
    const l = lantern(1.1); l.position.set(0, 2.02, 0); t.add(l); lanterns.push(l);
  }

  // --- كتل السوق في المنطقة المحايدة: مبانٍ حجرية بقباب ومظلات ---
  const blocks = [{ x0: 8, x1: W - 9, z0: 3, z1: 5 }, { x0: 8, x1: W - 9, z0: 9, z1: 11 }];
  for (const b of blocks) {
    const w = b.x1 - b.x0 + 1, d = b.z1 - b.z0 + 1, xc = cx((b.x0 + b.x1) / 2), zc = cz((b.z0 + b.z1) / 2);
    const base = new THREE.Mesh(new THREE.BoxGeometry(w - .1, 1.5, d - .1), ablaqM); base.position.set(xc, .75, zc); base.castShadow = base.receiveShadow = true; root.add(base);
    // واجهات مقوّسة على الجهتين
    for (const s of [-1, 1]) { const f = arcadeWall(w - .3, 1.45, .12, Math.round(w / 1.4), .62, 1.05, stone); f.position.set(xc, 0, zc + s * (d / 2 - .02)); root.add(f); }
    // سطح وقباب
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w + .1, .14, d + .1), stoneDark); roof.position.set(xc, 1.57, zc); roof.castShadow = true; root.add(roof);
    for (let k = 0; k < 3; k++) {
      const dm = new THREE.Mesh(new THREE.SphereGeometry(.62 - (k % 2) * .12, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), stone); dm.position.set(xc + (k - 1) * 2.4, 1.64, zc); dm.castShadow = true; root.add(dm);
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(.64 - (k % 2) * .12, .66 - (k % 2) * .12, .22, 24), stoneDark); drum.position.set(xc + (k - 1) * 2.4, 1.6, zc); root.add(drum);
      const fin = new THREE.Mesh(new THREE.ConeGeometry(.05, .3, 6), std({ color: '#c99a3a', metalness: .9, roughness: .3 })); fin.position.set(xc + (k - 1) * 2.4, 2.4 - (k % 2) * .12, zc); root.add(fin);
    }
    // مظلات السوق
    const aw = T.awning();
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) {
      const a = new THREE.Mesh(new THREE.PlaneGeometry(1.4, .7), std({ map: aw, side: THREE.DoubleSide, roughness: .9 }));
      a.position.set(xc + (k ? 1.6 : -1.6), 1.25, zc + s * (d / 2 + .3)); a.rotation.x = s * (Math.PI / 2 - .45); a.castShadow = true; root.add(a);
    }
    for (const s of [-1, 1]) { const l = lantern(); l.position.set(xc + s * (w / 2 - .4), 1.64, zc + (d / 2 + .05)); root.add(l); lanterns.push(l); }
  }

  // --- النفق: رواق مقوّس مسقوف بعوارض يرى اللاعب من خلالها ---
  const tz = cz(12.5), tx0 = cx(8) - .5, tx1 = cx(W - 9) + .5, tlen = tx1 - tx0;
  const tun = arcadeWall(tlen, 1.25, .18, 6, .9, 1.05, stoneDark); tun.position.set(0, 0, cz(11.5) + .45); root.add(tun);
  for (let k = 0; k <= 12; k++) { const beam = new THREE.Mesh(new THREE.BoxGeometry(.16, .14, 2.2), std({ color: '#5a3a22', roughness: .9 })); beam.position.set(tx0 + k * tlen / 12, 1.3, tz); beam.castShadow = true; root.add(beam); }
  const lip = new THREE.Mesh(new THREE.BoxGeometry(tlen, .16, .3), stoneDark); lip.position.set(0, 1.32, cz(11.5) + .45); root.add(lip);

  // --- أشجار الزيتون ---
  const olive = (x, z, s = 1) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.07, .13, .7, 7), std({ color: '#6a5038', roughness: 1 })); trunk.position.y = .35; trunk.rotation.z = .15; trunk.castShadow = true; g.add(trunk);
    const leaf = std({ color: '#5b7a4a', roughness: .85, flatShading: true });
    for (let k = 0; k < 7; k++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(.28 + R() * .12, 0), leaf); b.position.set((R() - .5) * .6, .75 + R() * .3, (R() - .5) * .6); b.scale.y = .7; b.castShadow = true; g.add(b); }
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(.3, .26, .12, 12), stoneDark); pot.position.y = .06; g.add(pot);
    return g;
  };
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (cellAt(x, z) === 'o') root.add(olive(cx(x), cz(z)));

  // --- المدخل الضخم والجسر المقوّس المنحدر (جنوباً نحو الكاميرا) ---
  const gx = cx(11.5), gz = cz(H - 1) + .4;
  const gate = new THREE.Group(); gate.position.set(gx, 0, gz); root.add(gate);
  const gb = new THREE.Mesh(new THREE.BoxGeometry(3.4, 4.4, 2.6), stone); gb.position.set(0, .4, 1.6); gb.castShadow = gb.receiveShadow = true; gate.add(gb);
  const mach = new THREE.Mesh(new THREE.BoxGeometry(3.7, .4, 2.9), stoneDark); mach.position.set(0, 2.45, 1.6); gate.add(mach);
  merlons(gate, -1.8, 3.0, 1.8, 3.0, 2.65, stone, .5, [.34, .42, .3]);
  merlons(gate, -1.8, .2, -1.8, 3.0, 2.65, stone, .5, [.34, .42, .3]); merlons(gate, 1.8, .2, 1.8, 3.0, 2.65, stone, .5, [.34, .42, .3]);
  // بوابة مقوّسة غائرة بزخرفة
  const arch = new THREE.Mesh(new THREE.ExtrudeGeometry(pointedArch(1.3, 2.1), { depth: .3, bevelEnabled: false }), std({ color: '#140e0a', roughness: 1 })); arch.position.set(0, -1.6, 2.75); gate.add(arch);
  const frame = new THREE.Mesh(new THREE.ExtrudeGeometry(pointedArch(1.7, 2.45), { depth: .06, bevelEnabled: false }), ablaqM); frame.position.set(0, -1.65, 2.9); gate.add(frame);
  const doorGlow = new THREE.PointLight('#ffb35c', 6, 6, 2); doorGlow.position.set(0, -.5, 3.6); gate.add(doorGlow);
  for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.BoxGeometry(.12, .5, .02), std({ color: '#1a120c' })); w.position.set(s * 1.3, 1.2, 2.92); gate.add(w); const l = lantern(1.3); l.position.set(s * 1.1, -.35, 3.0); gate.add(l); lanterns.push(l); }
  // الجسر: سطح منحدر على أقواس
  const bLen = 13, drop = 7.6, bz0 = gz + 2.9, ang = Math.atan2(drop, bLen);
  const deck = new THREE.Group(); deck.position.set(gx - .6, -.8, bz0 - .6); deck.rotation.y = -.55; root.add(deck);
  const slope = new THREE.Mesh(new THREE.BoxGeometry(2.2, .35, Math.hypot(bLen, drop)), stone); slope.rotation.x = ang; slope.position.set(0, -drop / 2, bLen / 2); slope.castShadow = slope.receiveShadow = true; deck.add(slope);
  for (const s of [-1, 1]) { const par = new THREE.Mesh(new THREE.BoxGeometry(.18, .45, Math.hypot(bLen, drop)), stoneDark); par.rotation.x = ang; par.position.set(s * 1.05, -drop / 2 + .35, bLen / 2); par.castShadow = true; deck.add(par); }
  const piers = 6;
  for (let k = 0; k < piers; k++) {
    const z = (k + .5) / piers * bLen, top = -z / bLen * drop - .2, hgt = 8 + top - .8;
    if (hgt < .6) continue;
    const wall = arcadeWall(2.0, hgt, 1.9, 1, 1.25, Math.max(.8, hgt * .78), stone);
    wall.rotation.y = Math.PI / 2; wall.position.set(0, top - hgt, z); deck.add(wall);
    if (k % 2 === 0) { const l = lantern(1.2); l.position.set(1.08, top + .55, z); deck.add(l); lanterns.push(l); const l2 = lantern(1.2); l2.position.set(-1.08, top + .55, z); deck.add(l2); lanterns.push(l2); }
  }
  // برج المدخل المتقدم أسفل الجسر
  const adv = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.4, 2.6), stone); adv.position.set(0, -8 + 1.7 + .8, bLen + 1.3); adv.castShadow = true; deck.add(adv);
  merlons(deck, -1.6, bLen + .05, 1.6, bLen + .05, -8 + 3.4 + .8, stone, .45);
  const advArch = new THREE.Mesh(new THREE.ExtrudeGeometry(pointedArch(1.1, 1.9), { depth: .1, bevelEnabled: false }), std({ color: '#140e0a' })); advArch.position.set(0, -8 + .8, bLen + 2.61); deck.add(advArch);

  // --- المدينة القديمة: بيوت حجرية بأسطح مستوية، قباب، مآذن، أضواء دافئة ---
  const win = T.windows();
  const houseMat = std({ map: win.map, emissiveMap: win.emissiveMap, emissive: '#ffb050', emissiveIntensity: 1.5, roughness: .95, color: '#ffffff' });
  const roofMat = std({ color: '#b9a080', roughness: 1 });
  const houses = [];
  for (let k = 0; k < 2600; k++) {
    const a = R() * Math.PI * 2, r = 27 + Math.pow(R(), .8) * 100;
    const x = Math.cos(a) * r, z = Math.sin(a) * r * .85;
    if (clear.some(c => Math.hypot(x - c.x, z - c.z) < c.r)) continue;
    if (x < gx + 2 && x > gx - 14 && z > 8 && z < 30 && Math.abs((x - gx) + (z - 9) * .6) < 4) continue; // طريق الجسر
    houses.push({ x, z, w: .9 + R() * 1.3, d: .9 + R() * 1.3, h: .7 + R() * 1.1 + (r < 45 ? R() * .5 : 0), rot: Math.round(R() * 4) * Math.PI / 2 + (R() - .5) * .2 });
  }
  const hIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), houseMat, houses.length);
  const rIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), roofMat, houses.length);
  const o = new THREE.Object3D();
  houses.forEach((h, i) => {
    o.position.set(h.x, -8 + h.h / 2, h.z); o.rotation.set(0, h.rot, 0); o.scale.set(h.w, h.h, h.d); o.updateMatrix(); hIM.setMatrixAt(i, o.matrix);
    o.position.y = -8 + h.h + .06; o.scale.set(h.w + .12, .12, h.d + .12); o.updateMatrix(); rIM.setMatrixAt(i, o.matrix);
  });
  const hc = new THREE.Color(); houses.forEach((h, i) => { hc.setHSL(.06 + R() * .05, .2 + R() * .2, .32 + R() * .2); hIM.setColorAt(i, hc); rIM.setColorAt(i, hc.multiplyScalar(.85)); });
  hIM.receiveShadow = true; root.add(hIM, rIM);
  const domeMat = std({ color: '#a8977e', roughness: .85 }), greenDome = std({ color: '#5f8f7a', roughness: .6, metalness: .2 });
  const domes = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), domeMat, 70);
  for (let k = 0; k < 70; k++) { const h = houses[(R() * houses.length) | 0]; const s = .55 + R() * .6; o.position.set(h.x, -8 + h.h + .1, h.z); o.rotation.set(0, 0, 0); o.scale.set(s, s * 1.05, s); o.updateMatrix(); domes.setMatrixAt(k, o.matrix); }
  root.add(domes);
  // مآذن (مربعة على الطراز الحلبي ومستديرة)
  const minaret = (x, z, h, square) => {
    const g = new THREE.Group(); g.position.set(x, -8, z);
    const sh = square ? new THREE.BoxGeometry(1, h, 1) : new THREE.CylinderGeometry(.42, .5, h, 12);
    const m = new THREE.Mesh(sh, stoneDark); m.position.y = h / 2; g.add(m);
    const bal = new THREE.Mesh(square ? new THREE.BoxGeometry(1.4, .25, 1.4) : new THREE.CylinderGeometry(.72, .6, .25, 12), stone); bal.position.y = h * .82; g.add(bal);
    const top = new THREE.Mesh(square ? new THREE.BoxGeometry(.8, h * .14, .8) : new THREE.CylinderGeometry(.3, .34, h * .14, 12), stoneDark); top.position.y = h * .9; g.add(top);
    const cone = new THREE.Mesh(square ? new THREE.ConeGeometry(.6, 1.2, 4) : new THREE.ConeGeometry(.36, 1.2, 12), square ? domeMat : greenDome); cone.position.y = h * .97 + .5; if (square) cone.rotation.y = Math.PI / 4; g.add(cone);
    const light = new THREE.Mesh(new THREE.TorusGeometry(square ? .7 : .62, .03, 4, 24), std({ color: '#ffd27a', emissive: '#ffb64a', emissiveIntensity: 2.5 })); light.rotation.x = Math.PI / 2; light.position.y = h * .82 + .14; g.add(light);
    root.add(g);
  };
  minaret(-38, -42, 14, true); minaret(30, -48, 11, false); minaret(-60, 10, 10, false); minaret(52, 6, 12, true); minaret(14, -70, 10, false); minaret(-22, 46, 9, false); minaret(-80, -30, 11, true); minaret(70, -40, 9, false);
  // مسجد كبير بقبة خضراء في الخلفية
  const big = new THREE.Mesh(new THREE.SphereGeometry(4.2, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), greenDome); big.position.set(-30, -8 + 4, -50); root.add(big);
  const bigDrum = new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.6, 4, 32), stone); bigDrum.position.set(-30, -8 + 2, -50); root.add(bigDrum);
  // جبال بعيدة
  const mGeo = new THREE.ConeGeometry(1, 1, 5);
  const mIM = new THREE.InstancedMesh(mGeo, std({ color: '#5a4668', roughness: 1, flatShading: true }), 40);
  for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2 + R() * .1, r = 170 + R() * 30; o.position.set(Math.cos(a) * r, -8 + 6, Math.sin(a) * r); o.rotation.set(0, R() * 3, 0); o.scale.set(25 + R() * 25, 14 + R() * 18, 25 + R() * 20); o.updateMatrix(); mIM.setMatrixAt(k, o.matrix); }
  root.add(mIM);

  // --- رايات الطرفين على السور ---
  const flag = (x, z, team) => {
    const g = new THREE.Group(); g.position.set(x, 1.6, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.6, 6), std({ color: '#c99a3a', metalness: .8, roughness: .3 })); pole.position.y = .8; g.add(pole);
    const cloth = new THREE.Mesh(new THREE.PlaneGeometry(.55, 1.1, 6, 8), std({ map: T.banner(team), side: THREE.DoubleSide, roughness: .8 })); cloth.position.set(.3, 1.0, 0); cloth.castShadow = true; g.add(cloth); g.userData.cloth = cloth;
    root.add(g); return g;
  };
  const flags = [flag(cx(2), cz(0) - .2, 0), flag(cx(5), cz(0) - .2, 0), flag(cx(W - 3), cz(0) - .2, 1), flag(cx(W - 6), cz(0) - .2, 1)];

  return { root, lanterns, flags, houseMat, gatePos: new THREE.Vector3(gx, 0, gz) };
}
