// «معصرة إدلب» 3D room: a traditional Idlib olive press, built entirely in code (three.js).
// Limestone ashlar hall with pointed transverse arches and a timber ceiling, the stone mill
// (two basalt millstones rolling in a round stone basin around a central shaft), a hydraulic
// press with stacked straw mats (شوامي) and steel plates, clay oil jars, olive sacks, crates,
// oil tins, hanging lanterns, and outside the arched door an olive grove.
// The millstones turn only while the player's gear train drives the malaxer.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loadAll, find, part, piece, bake, shadows } from '../glbkit.js';

const cv = document.getElementById('room3d');
let R;
try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'low-power' }); } catch (e) { R = null; }
if (R) {
  R.setPixelRatio(1);
  R.outputColorSpace = THREE.SRGBColorSpace;
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0e0b08);
  scene.fog = new THREE.Fog(0x1a130c, 18, 60);
  const cam = new THREE.PerspectiveCamera(55, 1, 0.1, 400);

  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? 0.85, metalness: o.m ?? 0, map: o.map || null, emissive: o.e ?? 0, emissiveIntensity: o.ei ?? 1, side: o.side ?? THREE.FrontSide });
  const add = (m, x, y, z, p = scene) => { m.position.set(x, y, z); p.add(m); return m; };
  const box = (w, h, d, m, x, y, z, p) => add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), x, y, z, p);
  const cyl = (r1, r2, h, m, x, y, z, seg = 20, p) => add(new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m), x, y, z, p);
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function tex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(rep[0], rep[1]); t.anisotropy = 4; return t; }
  const speck = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = rnd() < 0.5 ? `rgba(90,66,36,${a})` : `rgba(255,250,235,${a})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); } };

  // ---------- materials (only what the code still draws: machine frame, shafts, chains) ----------
  const ashlar = (rx, ry) => tex(512, 256, (g, w, h) => {
    g.fillStyle = '#cbb894'; g.fillRect(0, 0, w, h);
    const bh = h / 4, bw = w / 4;
    for (let r = 0; r < 4; r++) for (let c = -1; c < 5; c++) {
      const x = c * bw + (r % 2) * bw / 2, t = 0.86 + rnd() * 0.22;
      g.fillStyle = `rgb(${205 * t | 0},${185 * t | 0},${148 * t | 0})`; g.fillRect(x + 3, r * bh + 3, bw - 6, bh - 6);
    }
    speck(g, w, h, 2600, 0.18);
    g.strokeStyle = 'rgba(70,52,30,.6)'; g.lineWidth = 4;
    for (let r = 0; r <= 4; r++) { g.beginPath(); g.moveTo(0, r * bh); g.lineTo(w, r * bh); g.stroke(); }
    for (let r = 0; r < 4; r++) for (let c = -1; c < 5; c++) { const x = c * bw + (r % 2) * bw / 2; g.beginPath(); g.moveTo(x, r * bh); g.lineTo(x, r * bh + bh); g.stroke(); }
  }, [rx, ry]);
  const woodT = tex(256, 64, (g, w, h) => { g.fillStyle = '#5a3a20'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(${rnd() < 0.5 ? '30,16,6' : '140,96,56'},.35)`; g.beginPath(); const y = rnd() * h; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 4, w * 0.6, y - 4, w, y + 2); g.stroke(); } });
  const woodM = M(0xffffff, { map: woodT, r: 0.8 });
  const ironM = M(0x3a3634, { m: 0.7, r: 0.5 }), steelM = M(0x8a8c90, { m: 0.8, r: 0.35 });
  const HW = 7, ZB = -10, ZF = 6, HH = 6.2;

  // ---------- the hall, the stone mill, the press and the props: Blender models (built by code, see ../glbkit.js) ----------
  // Hall: limestone ashlar walls, dusk windows over the groves, pointed transverse arches, timber ceiling.
  // Mill (البدّ): round stone basin, olive paste, two basalt millstones on a horizontal axle around a vertical shaft.
  // Press: hydraulic ram, steel columns and crosshead, stacked straw mats (شوامي) with steel plates, hand pump.
  let ROT = null, stones = [], GT = null; const PR = [0.62, -0.95], SR = 0.78;
  const LANTERNS = [[-2.4, -2.8], [4.8, -6.8], [-4.8, 1.2]];
  const models = loadAll(['04_hall', '01_mill', '02_press', '05_props', '03_geartable']).then(([hall, mill, press, props, gt]) => {
    GT = gt;
    if (hall) scene.add(shadows(bake(part(hall, ['Hall_*'])), false, true));
    if (mill) {
      const MILL = new THREE.Group(); MILL.position.set(-2.4, 0, -4.8); scene.add(MILL);
      MILL.add(bake(part(mill, ['Mill_Basin', 'Mill_Paste', 'Olive*', 'Mill_Shaft'])));
      ROT = find(mill, 'Mill_Rotor').clone(true); MILL.add(ROT);
      stones = ['Mill_Stone_A', 'Mill_Stone_B'].map(n => { const s = find(ROT, n), h = new THREE.Group(); h.position.copy(s.position); s.position.set(0, 0, 0); ROT.add(h); h.add(s); return h; });
    }
    if (press) {
      const P = part(press, ['Press_*', 'Pump_*']); P.position.set(2.7, 0, -6.4); scene.add(bake(P));
      const spare = new THREE.Group(); // a spare stack of mats on the floor + one leaning on it
      for (let i = 0; i < 9; i++) { const m = piece(press, 'Press_Mat'); m.position.set(5.6, 0.04 + i * 0.075, -3.6); m.rotateY(i * 0.7); spare.add(m); }
      const lean = piece(press, 'Press_Mat'); lean.position.set(6.55, 0.6, -2.6); lean.rotation.set(0, 0, 1.2); spare.add(lean);
      scene.add(bake(spare));
    }
    if (props) {
      const T = { jar: part(props, ['Prop_Jar']), sack: part(props, ['Prop_Sack', 'Prop_SackNeck'], [1.3, 0, 0]),
        crate: part(props, ['Prop_Crate', 'Prop_CrateOlive*'], [2.595, 0, 0]), tin: part(props, ['Prop_OilTin', 'Prop_OilTinCap'], [3.6, 0, 0]),
        lantern: part(props, ['Prop_Lantern'], [4.4, 1.6, 0]), trough: part(props, ['Prop_Trough', 'Prop_TroughOil'], [6.0, 0, 0]) };
      const deco = new THREE.Group(), put = (t, x, y, z, s = 1, ry = 0) => { const o = T[t].clone(true); o.position.set(x, y, z); o.scale.setScalar(s); o.rotation.y = ry; deco.add(o); return o; };
      for (let i = 0; i < 8; i++) put('jar', -6 + i * 1.1 + rnd() * 0.2, 0, ZB + 0.8 + rnd() * 0.3, 0.8 + rnd() * 0.35, rnd() * 6);
      for (let i = 0; i < 4; i++) put('jar', 5.9, 0, 1 + i * 0.9, 0.6, rnd() * 6);
      for (let i = 0; i < 9; i++) put('sack', -6.2 + (i % 3) * 0.75, 0, 0.2 + Math.floor(i / 3) * 0.8, 1, rnd() * 3);
      for (let i = 0; i < 4; i++) put('crate', -4.6 + i * 0.95, 0, 1.8, 1, i % 2 ? Math.PI : 0);
      for (let i = 0; i < 6; i++) put('tin', 4.4 + (i % 3) * 0.28, Math.floor(i / 3) * 0.34, 0.6);
      put('trough', 2.7, 0, -4.6); // decanting basin by the press, golden oil inside
      for (const [x, z] of LANTERNS) put('lantern', x, 3.65, z);
      put('lantern', T0.x - 2.9, 3.15, T0.z + 1.6, 0.93); // the lantern over the gear table
      scene.add(bake(deco));
    }
    built = ''; dirty = true;
  });

  // ---------- lanterns (warm light; the lantern bodies are Blender props) ----------
  for (const [x, z] of LANTERNS) {
    const L = new THREE.PointLight(0xffb060, 9, 13, 1.6); L.position.set(x, 3.6, z); scene.add(L);
    cyl(0.01, 0.01, HH - 3.9, ironM, x, (HH + 3.9) / 2, z, 4);
  }
  scene.add(new THREE.HemisphereLight(0xffe0b0, 0x2a1c10, 0.55));
  const sun = new THREE.DirectionalLight(0xfff0d0, 1.6); sun.position.set(6, 12, 30); scene.add(sun);
  // daylight spilling through the door
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 6), new THREE.MeshBasicMaterial({ color: 0xffe2a8, transparent: true, opacity: 0.12, depthWrite: false }));
  spill.rotation.x = -Math.PI / 2; spill.position.set(0, 0.02, ZF - 3); scene.add(spill);

  // ---------- outside: olive grove under a warm sky ----------
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec3 v;void main(){float y=clamp(v.y,0.,1.);gl_FragColor=vec4(mix(vec3(.98,.78,.5),vec3(.36,.55,.82),pow(y,.5)),1.);}' }));
  scene.add(sky);
  const outside = new THREE.Mesh(new THREE.PlaneGeometry(300, 300), M(0x8a5a36, { r: 1 })); outside.rotation.x = -Math.PI / 2; outside.position.set(0, -0.01, ZF + 150); scene.add(outside);
  const trunkM = M(0x5a4632, { r: 1 }), leafM = M(0x6b7a3a, { r: 0.9 }), leafM2 = M(0x8a9455, { r: 0.9 });
  for (let i = 0; i < 46; i++) {
    const x = (rnd() - 0.5) * 70, z = ZF + 6 + rnd() * 60; if (Math.abs(x) < 2.5 && z < ZF + 10) continue;
    const t = new THREE.Group(); t.position.set(x, 0, z); scene.add(t);
    const tr = cyl(0.14, 0.26, 1.4, trunkM, 0, 0.7, 0, 6, t); tr.rotation.z = (rnd() - 0.5) * 0.4;
    for (let k = 0; k < 4; k++) { const c = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7 + rnd() * 0.4, 0), k % 2 ? leafM : leafM2); c.position.set((rnd() - 0.5) * 1.2, 1.7 + rnd() * 0.6, (rnd() - 0.5) * 1.2); c.scale.y = 0.7; t.add(c); }
  }
  for (let i = 0; i < 14; i++) { const h = 3 + rnd() * 5, w = 5 + rnd() * 8; box(w, h, 5, M(0xd8c8a4), (rnd() - 0.5) * 140, h / 2, ZF + 70 + rnd() * 30); } // far village


  // ================= the machine: a real gear table standing in the press hall =================
  // Gears lie flat on vertical shafts on a heavy wooden bed (like a mill's drive), the motor shaft comes up out of a
  // cast-iron housing and the output shaft goes down into the stone malaxer tank. The camera looks down at it in
  // perspective; the 2D game canvas is warped (CSS homography) onto the gear plane so touch, labels and
  // highlights land exactly on the 3D machine.
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const pm = new THREE.PMREMGenerator(R), envT = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const U = 0.085, CY0 = 1.4, T0 = new THREE.Vector3(0.9, 0, -3.4), GY = 2.2; // metres per board unit, machine centre height, plate position, gear plane (units in front of the plate)
  const BOARD = new THREE.Group(); scene.add(BOARD); BOARD.visible = false;
  const key = new THREE.DirectionalLight(0xffe0b0, 2.0); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.01;
  Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 0.5, far: 12 }); key.position.set(T0.x - 2.6, 3.8, T0.z + 3.2); key.target.position.copy(T0).setY(CY0); scene.add(key, key.target);
  const tl = new THREE.PointLight(0xffb060, 6, 6, 1.5); tl.position.set(T0.x - 2.9, 3.1, T0.z + 1.6); scene.add(tl);
  cyl(0.01, 0.01, HH - 3.35, ironM, tl.position.x, (HH + 3.35) / 2, tl.position.z, 4);
  const GM = { b0: new THREE.MeshStandardMaterial({ color: 0xb07c26, metalness: 0.85, roughness: 0.36, envMap: envT, envMapIntensity: 0.45 }),
    b1: new THREE.MeshStandardMaterial({ color: 0xa0522a, metalness: 0.85, roughness: 0.4, envMap: envT, envMapIntensity: 0.45 }),
    lk: new THREE.MeshStandardMaterial({ color: 0x77797d, metalness: 0.8, roughness: 0.45, envMap: envT, envMapIntensity: 0.45 }),
    red: new THREE.MeshStandardMaterial({ color: 0xc03a2a, metalness: 0.6, roughness: 0.4, envMap: envT, emissive: 0x401006 }) };
  const bedT = tex(512, 512, (g, w) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#6a4628' : '#5c3c20'; g.fillRect(0, i * w / 8, w, w / 8); g.fillStyle = 'rgba(10,5,2,.6)'; g.fillRect(0, i * w / 8, w, 2);
    for (let k = 0; k < 10; k++) { g.strokeStyle = `rgba(${rnd() < 0.5 ? '30,16,6' : '160,110,64'},.22)`; g.beginPath(); const y = i * w / 8 + rnd() * w / 8; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 3, w * 0.7, y - 3, w, y + 1); g.stroke(); } }
    g.fillStyle = 'rgba(40,30,8,.25)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(rnd() * w, rnd() * w, 20 + rnd() * 40, 12 + rnd() * 24, rnd() * 3, 0, 7); g.fill(); } }); // oil-darkened oak
  const bedM = new THREE.MeshStandardMaterial({ map: bedT, roughness: 0.75 });
  const shadowM = new THREE.MeshBasicMaterial({ map: tex(64, 64, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, w * 0.25, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(0,0,0,.6)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }), transparent: true, depthWrite: false });
  // gear set from the Blender geartable (8..40 teeth, same module as the game): geometry only, the game colours it per layer
  const gcache = {};
  function gearGeo(T) { if (gcache[T]) return gcache[T]; const n = find(GT, 'Gear_T' + String(T).padStart(2, '0')); if (!n) return null;
    const g = n.geometry.clone().applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(n.quaternion)); return (gcache[T] = { g }); }
  const W3 = (ux, uy, h = 0) => new THREE.Vector3(T0.x + (ux - BL.w / 2) * U, CY0 - (uy - BL.h / 2) * U, T0.z + h * U);
  let BL = null, built = '', sig0 = '', meshes = {}, statics = null, devs = [];
  function boardOK(G) { const L = G && G.L; if (!window.Game || !Game.won || !GT) return false; /* play flat in 2D; the 3D machine appears only after the win */ if (!L || L.free || !L.outs.every(o => o.kind === 'mixer') || (G.S.belts && G.S.belts.length)) return false; for (const k in G.S.items) if (G.S.items[k].t !== 'g') return false; return true; }
  const plateT = tex(512, 512, (g, w) => { g.fillStyle = '#2c2926'; g.fillRect(0, 0, w, w); for (let i = 0; i < 4000; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.25)' : 'rgba(150,130,110,.08)'; g.fillRect(rnd() * w, rnd() * w, 2, 2); }
    g.fillStyle = 'rgba(120,60,20,.08)'; for (let i = 0; i < 10; i++) { g.beginPath(); g.ellipse(rnd() * w, rnd() * w, 10 + rnd() * 50, 6 + rnd() * 30, rnd() * 3, 0, 7); g.fill(); } }); // cast iron with rust bloom
  const plateM = new THREE.MeshStandardMaterial({ map: plateT, metalness: 0.6, roughness: 0.7, envMap: envT, envMapIntensity: 0.25 });
  function buildStatic(L) {
    if (statics) BOARD.remove(statics); statics = new THREE.Group(); BOARD.add(statics); devs = [];
    for (const k in meshes) { BOARD.remove(meshes[k]); BOARD.remove(meshes[k].userData.sh); } meshes = {};
    const bw = L.w * U, bh = L.h * U, m = 0.1, c = W3(L.w / 2, L.h / 2), top = c.y + bh / 2 + m, bot = c.y - bh / 2 - m;
    // cast-iron back plate the shafts are bolted into, framed by two oak posts and a lintel on a stone plinth
    plateT.repeat.set(bw / 1.2, bh / 1.2);
    const pl = box(bw + m * 2, bh + m * 2, 0.06, plateM, c.x, c.y, T0.z - 0.03, statics); pl.receiveShadow = true;
    for (let i = 0; i < 2; i++) for (let k = 0; k <= 12; k++) { const t = k / 12; cyl(0.012, 0.012, 0.02, steelM, c.x - bw / 2 - m + 0.04 + t * (bw + m * 2 - 0.08), i ? top - 0.035 : bot + 0.035, T0.z + 0.005, 6, statics).rotation.x = Math.PI / 2; }
    for (const sx of [-1, 1]) { const po = box(0.2, top + 0.35, 0.24, woodM, c.x + sx * (bw / 2 + m + 0.1), (top + 0.35) / 2, T0.z, statics); po.castShadow = po.receiveShadow = true; }
    const li = box(bw + m * 2 + 0.6, 0.22, 0.28, woodM, c.x, top + 0.42, T0.z, statics); li.castShadow = true;
    box(bw + m * 2 + 0.7, Math.max(0.05, bot), 0.5, M(0xffffff, { map: ashlar(1.2, 0.4) }), c.x, Math.max(0.05, bot) / 2, T0.z + 0.05, statics).receiveShadow = true;
    // shafts: bearing boss on the plate + steel shaft toward the viewer
    L.pegs.forEach(p => { const P = W3(p.x, p.y);
      if (p.k === 'z') { const ey = new THREE.Mesh(new THREE.CircleGeometry(U * 0.9, 24), new THREE.MeshBasicMaterial({ color: 0xff3b30 })); ey.position.set(P.x, P.y, T0.z + 0.01); statics.add(ey); return; } // axle locked by زيرو
      const brg = find(GT, 'Bearing').clone(true); brg.rotation.x = Math.PI / 2; brg.position.set(P.x, P.y, T0.z); statics.add(shadows(brg));
      const sh = cyl(U * 0.22, U * 0.22, U * 3.6, GM.lk, P.x, P.y, T0.z + U * 1.8, 12, statics); sh.rotation.x = Math.PI / 2; sh.castShadow = true;
      if (p.k === 'm') { // engine: cast-iron finned drum with a heavy spoked flywheel behind the gear (Blender)
        const en = find(GT, 'Engine').clone(true); en.position.set(P.x, P.y, T0.z); statics.add(shadows(en)); const fw = find(en, 'Engine_Flywheel'); fw.userData.ax = 'y';
        devs.push({ peg: p.i, obj: fw });
      }
    });
    L.outs.forEach(o => { const P = W3(L.pegs[o.p].x, L.pegs[o.p].y), R1 = U * 2.3, R2 = R1 + U * 0.14, len = U * 7, z0 = T0.z + U * 3.3;
      // malaxer: a horizontal stainless trough on the output shaft (like a real olive malaxer), paste inside, paddles turning (Blender)
      const mx = find(GT, 'Malaxer').clone(true); mx.position.set(P.x, P.y, z0 + len); statics.add(shadows(mx)); const pad = find(mx, 'Malaxer_Paddles');
      for (const lx of [-1, 1]) { const br = box(U * 0.28, U * 0.28, z0 - T0.z + len * 0.85, plateM, P.x + lx * R1 * 0.55, P.y - R2 - U * 0.14, T0.z + (z0 - T0.z + len * 0.85) / 2, statics); br.castShadow = true; }
      devs.push({ peg: o.p, obj: pad }); cableFrom(V3(P.x, P.y, z0 + len * 0.5));
    });
  }
  // ---- fibre-optic cable (SilkLink): leaves the gear table, crosses the hall and goes out of the door toward the road ----
  const cableT = tex(256, 8, (g, w, h) => { g.fillStyle = '#3a2808'; g.fillRect(0, 0, w, h); const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(255,200,90,0)'); gr.addColorStop(0.5, 'rgba(255,230,150,1)'); gr.addColorStop(1, 'rgba(255,200,90,0)'); g.fillStyle = gr; g.fillRect(w * 0.35, 0, w * 0.3, h); });
  cableT.repeat.set(30, 1);
  const cableM = new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: 0.5, emissive: 0xffc870, emissiveMap: cableT, emissiveIntensity: 2.2 });
  const CABLE = new THREE.Mesh(new THREE.BufferGeometry(), cableM); CABLE.visible = false; scene.add(CABLE);
  function cableFrom(P) { // from under the malaxer down to the floor, across the hall and out of the door
    const c = new THREE.CatmullRomCurve3([V3(P.x, P.y - U * 2.6, P.z), V3(P.x, P.y - U * 4, P.z + 0.15), V3(P.x - 0.1, 0.04, P.z + 0.6), V3(-0.3, 0.03, 0.8), V3(0, 0.03, ZF - 1), V3(0, 0.03, ZF + 2), V3(0.6, 0.03, ZF + 40)]);
    CABLE.geometry.dispose(); CABLE.geometry = new THREE.TubeGeometry(c, 200, 0.03, 8, false); }
  // ---- camera fit + homography (canvas px -> stage px) ----
  const _v = new THREE.Vector3();
  function proj(p, w, h) { _v.copy(p).project(cam); return [(_v.x + 1) / 2 * w, (1 - _v.y) / 2 * h]; }
  function solveH(src, dst) { // 4 point homography, returns [h0..h8]
    const A = [], b = [];
    for (let i = 0; i < 4; i++) { const [x, y] = src[i], [u, v] = dst[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v); }
    for (let c = 0; c < 8; c++) { let mx = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[mx][c])) mx = r; [A[c], A[mx]] = [A[mx], A[c]]; [b[c], b[mx]] = [b[mx], b[c]];
      for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; } }
    return [...b.map((v, i) => v / A[i][i]), 1];
  }
  function inv3(m) { const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
    return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det, B / det, (a * i - c * g) / det, -(a * f - c * d) / det, C / det, -(a * h - b * g) / det, (a * e - b * d) / det]; }
  const PITCH = THREE.MathUtils.degToRad(3), YAW = THREE.MathUtils.degToRad(-12);
  function fitPose(L) { // camera pose that shows the whole gear table inside the game stage
    const w = innerWidth, h = innerHeight, sr = Draw.rect(), tgt = W3(L.w / 2, L.h / 2, GY), dir = new THREE.Vector3(Math.sin(YAW) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(YAW) * Math.cos(PITCH));
    cam.fov = w < h ? 58 : 46; cam.aspect = w / h; cam.clearViewOffset(); cam.updateProjectionMatrix();
    const pad = 16, mg = 1.2, cs = [W3(-mg, -mg), W3(L.w + mg, -mg), W3(L.w + mg, L.h + mg), W3(-mg, L.h + mg)];
    let lo = 0.6, hi = 24, bb; const FW = w < h ? 0.8 : 0.6, FH = w < h ? 0.56 : 0.6;
    const meas = d => { cam.position.copy(tgt).addScaledVector(dir, d); cam.lookAt(tgt); cam.updateMatrixWorld(); const ps = cs.map(p => proj(p, w, h)); const xs = ps.map(q => q[0]), ys = ps.map(q => q[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
    for (let i = 0; i < 30; i++) { const d = (lo + hi) / 2; bb = meas(d); if (bb[2] - bb[0] <= (sr.width - pad * 2) * FW && bb[3] - bb[1] <= (sr.height - pad * 2) * FH) hi = d; else lo = d; }
    bb = meas(hi);
    return { p: cam.position.clone(), t: tgt.clone(), off: [(bb[0] + bb[2]) / 2 - (sr.left + sr.width / 2), (bb[1] + bb[3]) / 2 - (sr.top + sr.height * (w < h ? 0.64 : 0.6))] };
  }
  function applyH(L) {
    const w = innerWidth, h = innerHeight, sr = Draw.rect();
    const src = [[Draw.X(0), Draw.Y(0)], [Draw.X(L.w), Draw.Y(0)], [Draw.X(L.w), Draw.Y(L.h)], [Draw.X(0), Draw.Y(L.h)]];
    const dst = [W3(0, 0, GY), W3(L.w, 0, GY), W3(L.w, L.h, GY), W3(0, L.h, GY)].map(p => { const q = proj(p, w, h); return [q[0] - sr.left, q[1] - sr.top]; });
    const H = solveH(src, dst); Draw.HM = H; Draw.HMi = inv3(H);
    Draw.cv.style.transformOrigin = '0 0';
    Draw.cv.style.transform = `matrix3d(${H[0]},${H[3]},0,${H[6]},${H[1]},${H[4]},0,${H[7]},0,0,1,0,${H[2]},${H[5]},0,${H[8]})`;
  }
  function clearH() { if (Draw.HM) { Draw.HM = Draw.HMi = null; Draw.cv.style.transform = ''; } }
  let curOff = [0, 0];
  function setOff(o) { curOff = o; const w = innerWidth, h = innerHeight; if (Math.abs(o[0]) + Math.abs(o[1]) < 0.5) cam.clearViewOffset(); else cam.setViewOffset(w, h, o[0], o[1], w, h); cam.updateProjectionMatrix(); }
  function syncBoard() { // per frame while playing: gear meshes follow the game state
    const G = Draw.lastG, L = G.L, items = G.S.items, now = performance.now(); let sig = built;
    for (const kk in meshes) if (!items[kk] || meshes[kk].userData.T !== items[kk].T) { BOARD.remove(meshes[kk]); BOARD.remove(meshes[kk].userData.sh); delete meshes[kk]; }
    for (const kk in items) {
      const it = items[kk], layer = kk % 3, P = L.pegs[Math.floor(kk / 3)];
      let m = meshes[kk];
      if (!m) { const gg = gearGeo(it.T); if (!gg) continue; m = new THREE.Mesh(gg.g, GM.b0); m.castShadow = m.receiveShadow = true; m.userData.T = it.T; BOARD.add(m); meshes[kk] = m;
        const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadowM); const ro = GE.R(it.T) * U * 1.15 + U; sh.scale.set(ro * 2.2, ro * 2.2, 1); BOARD.add(sh); m.userData.sh = sh; }
      let st = it.lock ? 'lk' : layer === 1 ? 'b1' : 'b0'; if (G.flash && G.flash[kk] && now < G.flash[kk]) st = 'red'; m.material = GM[st];
      const hgt = layer === 2 ? GY - 0.6 : layer === 0 ? GY : GY + 0.6, a = (G.ang && G.ang[kk]) || 0, q = W3(P.x, P.y, hgt);
      m.position.copy(q); m.rotation.z = -a; m.userData.sh.position.set(q.x + U * 0.5, q.y - U * 0.6, T0.z + 0.002 + layer * 0.0005);
      sig += kk + it.T + st + a.toFixed(3);
    }
    devs.forEach(d => { const a = (G.pang && G.pang[d.peg]) || 0; d.obj.rotation[d.obj.userData.ax || 'z'] = -a; sig += a.toFixed(3); });
    if (sig !== sig0) { sig0 = sig; return true; } return false;
  }
  // ---------- camera paths ----------
  const V = V3;
  const VIEW = { game: { p: V(0.3, 4.3, 5.0), t: V(0, 0.7, -4.8) }, home: { p: V(1.2, 2.1, 4.6), t: V(-1.6, 1.4, -5.5) } };
  const OUT = { p: V(0.6, 1.8, ZF + 13), t: V(0, 1.7, ZF) }, DOOR = { p: V(0, 1.75, ZF + 0.4), t: V(0, 1.6, -4) };
  const camP = VIEW.home.p.clone(), camT = VIEW.home.t.clone();
  let path = null, firstGame = !sessionStorage.getItem('idlib.press2.entered');
  function fly(points, dur) { path = { pts: points, t: 0, dur }; }
  function curvePoint(pts, u) { // Catmull-Rom over control views
    const n = pts.length - 1, f = Math.min(n - 1e-6, u * n), i = Math.floor(f), t = f - i;
    const g = k => pts[Math.max(0, Math.min(n, k))];
    const cr = (a, b, c, d) => { const t2 = t * t, t3 = t2 * t; return b.clone().multiplyScalar(2).add(c.clone().sub(a).multiplyScalar(t)).add(a.clone().multiplyScalar(2).sub(b.clone().multiplyScalar(5)).add(c.clone().multiplyScalar(4)).sub(d).multiplyScalar(t2)).add(b.clone().multiplyScalar(3).sub(a).sub(c.clone().multiplyScalar(3)).add(d).multiplyScalar(t3)).multiplyScalar(0.5); };
    return { p: cr(g(i - 1).p, g(i).p, g(i + 1).p, g(i + 2).p), t: cr(g(i - 1).t, g(i).t, g(i + 1).t, g(i + 2).t) };
  }

  // ---------- loop: render only when something changes ----------
  let dirty = true, lastCur = null, ang = 0, last = performance.now(), sizeK = '', offA = [0, 0], offB = [0, 0], pose = null;
  function size() { const w = innerWidth, h = innerHeight, k = w + 'x' + h; if (k === sizeK) return; sizeK = k; R.setSize(w, h, false); cam.aspect = w / h; cam.fov = w < h ? 58 : 46; cam.updateProjectionMatrix(); built = ''; dirty = true; }
  function outRpm() { const G = window.Game; if (!G || !G.run || !G.L || !G.L.outs || !G.prpm) return 0; const o = G.L.outs[0]; return o ? (G.prpm[o.p] || 0) : 0; }
  function boardOff() { BOARD.visible = false; clearH(); if (window.ROOM3D_BOARD) { window.ROOM3D_BOARD = false; if (window.Draw) Draw.base = null; } }
  function flyTo(target, off, dur, fromOut) { offA = curOff.slice(); offB = off; const from = { p: camP.clone(), t: camT.clone() };
    fly(fromOut ? [OUT, DOOR, target] : [from, target], dur); if (fromOut) { camP.copy(OUT.p); camT.copy(OUT.t); offA = [0, 0]; } }
  R.setAnimationLoop(() => {
    const now = performance.now(), dt = Math.min(0.05, (now - last) / 1000); last = now;
    size();
    const cur = window.UI && UI.cur, G = window.Draw && Draw.lastG;
    if (cur !== lastCur) {
      if (cur !== 'game') { boardOff(); flyTo(VIEW.home, [0, 0], lastCur === null ? 0.01 : 1.0); }
      built = ''; cv.style.opacity = cur === 'game' ? '1' : '.55'; lastCur = cur;
    }
    if (cur === 'game' && G && G.L && window.Game && G.L === Game.L) {
      const ok = boardOK(G), k = ok ? G.L.id + ':' + Draw.s.toFixed(3) + ':' + Draw.ox.toFixed(1) + ':' + Draw.oy.toFixed(1) + ':' + sizeK : 'flat';
      if (k !== built) {
        built = k; boardOff();
        if (ok) { BL = G.L; buildStatic(G.L); pose = fitPose(G.L); cam.position.copy(camP); cam.lookAt(camT);
          const first = firstGame; if (firstGame) { firstGame = false; sessionStorage.setItem('idlib.press2.entered', '1'); }
          flyTo({ p: pose.p, t: pose.t }, pose.off, first ? 3.4 : (path ? 0.9 : 0.7), first);
        } else { pose = null; flyTo(VIEW.game, [0, 0], 0.9, false); }
      }
    }
    if (path) {
      path.t += dt / path.dur; const u = Math.min(1, path.t), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      const q = curvePoint(path.pts, e); camP.copy(q.p); camT.copy(q.t); setOff([offA[0] + (offB[0] - offA[0]) * e, offA[1] + (offB[1] - offA[1]) * e]); dirty = true;
      if (u >= 1) { path = null; if (cur === 'game' && pose && BL) { cam.position.copy(camP); cam.lookAt(camT); cam.updateMatrixWorld(); applyH(BL); BOARD.visible = true; window.ROOM3D_BOARD = true; Draw.base = null; sig0 = ''; } }
    }
    const rpm = outRpm();
    if (rpm) { // the gear train also drives the big stone mill in the hall (slowed for realism)
      const w = rpm / 60 * Math.PI * 2 * 0.25 * dt; ang += w; if (ROT) ROT.rotation.y = ang;
      stones.forEach((s, i) => { s.rotation.x -= w * Math.abs(PR[i]) / SR; });
      dirty = true;
    }
    CABLE.visible = BOARD.visible; if (CABLE.visible) { cableT.offset.x -= dt * 2.5; dirty = true; }
    if (BOARD.visible && G && G.L === BL && syncBoard()) dirty = true;
    if (!dirty) return;
    cam.position.copy(camP); cam.lookAt(camT); R.render(scene, cam); dirty = false;
    if (!window.ROOM3D_OK) { window.ROOM3D_OK = true; if (window.Draw) Draw.base = null; }
  });
}
