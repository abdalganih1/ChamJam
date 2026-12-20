// «معصرة إدلب» 3D room: a traditional Idlib olive press, built entirely in code (three.js).
// Limestone ashlar hall with pointed transverse arches and a timber ceiling, the stone mill
// (two basalt millstones rolling in a round stone basin around a central shaft), a hydraulic
// press with stacked straw mats (شوامي) and steel plates, clay oil jars, olive sacks, crates,
// oil tins, hanging lanterns, and outside the arched door an olive grove.
// The millstones turn only while the player's gear train drives the malaxer.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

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

  // ---------- materials ----------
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
  const wallTex = ashlar(4, 3), stoneM = M(0xffffff, { map: wallTex });
  const archM = M(0xffffff, { map: ashlar(1, 1) });
  const flags = tex(512, 512, (g, w) => {
    g.fillStyle = '#8a7656'; g.fillRect(0, 0, w, w);
    const n = 4, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const t = 0.8 + rnd() * 0.3; g.fillStyle = `rgb(${150 * t | 0},${128 * t | 0},${96 * t | 0})`; g.fillRect(i * s + 3, j * s + 3, s - 6, s - 6); }
    speck(g, w, w, 3000, 0.15);
    g.fillStyle = 'rgba(60,70,20,.18)'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(rnd() * w, rnd() * w, 20 + rnd() * 40, 10 + rnd() * 20, rnd() * 3, 0, 7); g.fill(); } // oil stains
  }, [5, 6]);
  const woodT = tex(256, 64, (g, w, h) => { g.fillStyle = '#5a3a20'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(${rnd() < 0.5 ? '30,16,6' : '140,96,56'},.35)`; g.beginPath(); const y = rnd() * h; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 4, w * 0.6, y - 4, w, y + 2); g.stroke(); } }, [1, 1]);
  const woodM = M(0xffffff, { map: woodT, r: 0.8 });
  const basaltT = tex(256, 256, (g, w) => { g.fillStyle = '#2e2d2c'; g.fillRect(0, 0, w, w); for (let i = 0; i < 2500; i++) { g.fillStyle = rnd() < 0.6 ? 'rgba(0,0,0,.35)' : 'rgba(150,150,150,.18)'; g.beginPath(); g.arc(rnd() * w, rnd() * w, 0.6 + rnd() * 1.6, 0, 7); g.fill(); } });
  const basaltM = M(0xffffff, { map: basaltT, r: 0.95 });
  const pasteM = M(0x4a5222, { r: 0.45, m: 0.05 });
  const ironM = M(0x3a3634, { m: 0.7, r: 0.5 }), steelM = M(0x8a8c90, { m: 0.8, r: 0.35 });
  const strawM = M(0xa07c3e, { r: 1 }), strawM2 = M(0x7c5c2a, { r: 1 });
  const clayM = M(0xb0643a, { r: 0.85 }), clayM2 = M(0x8c4a26, { r: 0.85 });
  const sackM = M(0x9a8460, { r: 1 });

  // ---------- the hall (x: -7..7, z: -10..6, h 6) ----------
  const HW = 7, ZB = -10, ZF = 6, HH = 6.2;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, ZF - ZB), M(0xffffff, { map: flags, r: 0.9 })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, (ZB + ZF) / 2); scene.add(floor);
  const sideW = (x) => { const m = box(0.6, HH, ZF - ZB, stoneM, x, HH / 2, (ZB + ZF) / 2); m.material = M(0xffffff, { map: ashlar(6, 3) }); };
  sideW(-HW - 0.3); sideW(HW + 0.3);
  box(HW * 2 + 1.2, HH, 0.6, M(0xffffff, { map: ashlar(5, 3) }), 0, HH / 2, ZB - 0.3);
  // tall arched windows in the back wall: dusk over the olive groves of Idlib (code-painted)
  const winT = tex(256, 512, (g, w, h) => {
    const sk = g.createLinearGradient(0, 0, 0, h); sk.addColorStop(0, '#1b2340'); sk.addColorStop(0.55, '#7a4a52'); sk.addColorStop(0.8, '#e08a4a'); sk.addColorStop(1, '#3a2a1a'); g.fillStyle = sk; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,240,220,.8)'; for (let i = 0; i < 40; i++) g.fillRect(rnd() * w, rnd() * h * 0.45, 1.5, 1.5);
    g.fillStyle = '#2a2a1c'; g.beginPath(); g.moveTo(0, h * 0.86); for (let x = 0; x <= w; x += 8) g.lineTo(x, h * 0.84 - Math.sin(x * 0.03) * 8); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    for (let i = 0; i < 9; i++) { const x = rnd() * w, y = h * 0.86 + rnd() * 20, r = 10 + rnd() * 14; g.fillStyle = '#1c2214'; g.fillRect(x - 2, y - 4, 4, 18); g.beginPath(); g.ellipse(x, y - 8, r, r * 0.7, 0, 0, 7); g.fill(); }
    g.strokeStyle = '#1a120c'; g.lineWidth = 7; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); for (let y = h / 4; y < h; y += h / 4) { g.moveTo(0, y); g.lineTo(w, y); } g.stroke();
  });
  const winM = new THREE.MeshBasicMaterial({ map: winT, toneMapped: false, color: 0xc8b8a8 });
  const winShape = (() => { const s = new THREE.Shape(), ww = 0.75, wh = 2.3; s.moveTo(-ww, 0); s.lineTo(ww, 0); s.lineTo(ww, wh); s.quadraticCurveTo(ww, wh + 0.9, 0, wh + 1.15); s.quadraticCurveTo(-ww, wh + 0.9, -ww, wh); s.closePath(); return s; })();
  const winG = new THREE.ShapeGeometry(winShape, 16); { const pos = winG.attributes.position, uv = winG.attributes.uv; for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + 0.75) / 1.5, pos.getY(i) / 3.45); }
  for (const wx of [-4.6, -1.5, 1.6, 4.7]) { const wm = new THREE.Mesh(winG, winM); wm.position.set(wx, 1.9, ZB + 0.02); scene.add(wm); const sill = box(1.8, 0.14, 0.35, archM, wx, 1.86, ZB + 0.15); }
  // front wall with an arched doorway
  const front = new THREE.Shape(); front.moveTo(-HW - 0.6, 0); front.lineTo(HW + 0.6, 0); front.lineTo(HW + 0.6, HH); front.lineTo(-HW - 0.6, HH); front.lineTo(-HW - 0.6, 0);
  const door = new THREE.Path(); door.moveTo(-1.25, 0); door.lineTo(-1.25, 2.4); door.quadraticCurveTo(-1.25, 3.5, 0, 3.75); door.quadraticCurveTo(1.25, 3.5, 1.25, 2.4); door.lineTo(1.25, 0); door.lineTo(-1.25, 0); front.holes.push(door);
  const fg = new THREE.ExtrudeGeometry(front, { depth: 0.6, bevelEnabled: false });
  const fwall = new THREE.Mesh(fg, M(0xffffff, { map: ashlar(0.35, 0.5) })); fwall.position.set(0, 0, ZF - 0.3); scene.add(fwall);
  // timber ceiling: planks + beams
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, ZF - ZB), M(0xffffff, { map: tex(256, 256, (g, w) => { g.fillStyle = '#3a2614'; g.fillRect(0, 0, w, w); for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#43301a' : '#352210'; g.fillRect(i * w / 8, 0, w / 8 - 2, w); } }, [4, 6]) }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, HH, (ZB + ZF) / 2); scene.add(ceil);
  for (let z = ZB + 1; z < ZF; z += 1.6) box(HW * 2, 0.28, 0.24, woodM, 0, HH - 0.14, z);
  // pointed transverse arches (the classic stone ribs of old Levantine presses)
  function arch(z) {
    const s = new THREE.Shape(), o = HW, i = HW - 0.7, sp = 0.35;
    s.moveTo(-o, 0); s.lineTo(-o, HH); s.lineTo(o, HH); s.lineTo(o, 0); s.lineTo(i, 0); s.lineTo(i, 2.6);
    s.quadraticCurveTo(i, HH - 0.5, 0, HH - sp); s.quadraticCurveTo(-i, HH - 0.5, -i, 2.6); s.lineTo(-i, 0); s.lineTo(-o, 0);
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.7, bevelEnabled: false }), archM); m.position.set(0, 0, z - 0.35); scene.add(m);
  }
  arch(-6.4); arch(-1.6); arch(2.8);

  // ---------- the stone mill (البدّ) ----------
  const MILL = new THREE.Group(); MILL.position.set(-2.4, 0, -4.8); scene.add(MILL);
  const basinProf = [[0, 0], [2.05, 0], [2.05, 0.72], [1.85, 0.78], [1.7, 0.62], [1.7, 0.5], [0.3, 0.5], [0.3, 0.62], [0, 0.62]].map(([x, y]) => new THREE.Vector2(x, y));
  MILL.add(new THREE.Mesh(new THREE.LatheGeometry(basinProf, 48), M(0xffffff, { map: ashlar(3, 0.5) })));
  const paste = new THREE.Mesh(new THREE.RingGeometry(0.32, 1.7, 48), pasteM); paste.rotation.x = -Math.PI / 2; paste.position.y = 0.53; MILL.add(paste);
  for (let i = 0; i < 70; i++) { const a = rnd() * 7, r = 0.5 + rnd() * 1.1; const o = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), M(rnd() < 0.5 ? 0x2a3010 : 0x45501a, { r: 0.4 })); o.position.set(Math.cos(a) * r, 0.55, Math.sin(a) * r); MILL.add(o); }
  cyl(0.16, 0.18, HH - 0.6, woodM, 0, (HH - 0.6) / 2 + 0.3, 0, 12, MILL); // vertical shaft to the ceiling beam
  const ROT = new THREE.Group(); ROT.position.y = 0.53; MILL.add(ROT);
  const SR = 0.78, SW = 0.42, PR = [0.62, -0.95];
  box(2.6, 0.16, 0.16, ironM, -0.15, SR, 0, ROT); // horizontal axle through both stones
  const stones = PR.map(px => { const st = new THREE.Mesh(new THREE.CylinderGeometry(SR, SR, SW, 36), basaltM); st.rotation.z = Math.PI / 2; const hold = new THREE.Group(); hold.position.set(px, SR, 0); hold.add(st); ROT.add(hold);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, SW + 0.06, 12), ironM); hub.rotation.z = Math.PI / 2; hold.add(hub); return hold; });
  cyl(0.26, 0.26, 0.2, ironM, 0, SR, 0, 16, ROT);

  // ---------- hydraulic press with straw mats ----------
  const PRS = new THREE.Group(); PRS.position.set(2.7, 0, -6.4); scene.add(PRS);
  box(1.9, 0.5, 1.9, M(0xffffff, { map: ashlar(1, 0.3) }), 0, 0.25, 0, PRS);
  const oilBowl = box(1.5, 0.04, 1.5, M(0x6a5a14, { r: 0.2, m: 0.2 }), 0, 0.51, 0, PRS);
  for (const [x, z] of [[-0.75, -0.75], [0.75, -0.75], [-0.75, 0.75], [0.75, 0.75]]) cyl(0.07, 0.07, 3.4, steelM, x, 2.2, z, 12, PRS);
  box(1.9, 0.32, 1.9, steelM, 0, 3.9, 0, PRS);
  cyl(0.32, 0.32, 0.5, steelM, 0, 0.75, 0, 20, PRS); // ram
  let y = 1.0;
  for (let i = 0; i < 16; i++) { if (i % 4 === 0) { cyl(0.58, 0.58, 0.035, steelM, 0, y, 0, 28, PRS); y += 0.04; } cyl(0.55, 0.55, 0.07, i % 2 ? strawM : strawM2, 0, y + 0.035, 0, 28, PRS); y += 0.075; }
  // a spare stack of mats on the floor + one leaning
  for (let i = 0; i < 9; i++) cyl(0.55, 0.55, 0.07, i % 2 ? strawM : strawM2, 5.6, 0.04 + i * 0.075, -3.6, 24);
  const lean = cyl(0.55, 0.55, 0.06, strawM, 6.55, 0.6, -2.6, 24); lean.rotation.z = 1.2;

  // ---------- jars, sacks, crates, tins ----------
  const jarProf = [[0, 0], [0.22, 0], [0.42, 0.25], [0.5, 0.6], [0.44, 0.95], [0.2, 1.12], [0.16, 1.28], [0.2, 1.32], [0, 1.32]].map(([x, yy]) => new THREE.Vector2(x, yy));
  const jarG = new THREE.LatheGeometry(jarProf, 24);
  for (let i = 0; i < 8; i++) { const j = new THREE.Mesh(jarG, i % 3 ? clayM : clayM2); const s = 0.8 + rnd() * 0.35; j.scale.setScalar(s); j.position.set(-6 + i * 1.1 + rnd() * 0.2, 0, ZB + 0.8 + rnd() * 0.3); scene.add(j); }
  for (let i = 0; i < 4; i++) { const j = new THREE.Mesh(jarG, clayM); j.scale.setScalar(0.6); j.position.set(5.9, 0, 1 + i * 0.9); scene.add(j); }
  const sackG = new THREE.SphereGeometry(0.42, 12, 10);
  for (let i = 0; i < 9; i++) { const sk = new THREE.Mesh(sackG, sackM); sk.scale.set(1, 1.35, 0.85); sk.rotation.y = rnd() * 3; sk.position.set(-6.2 + (i % 3) * 0.75, 0.52 + Math.floor(i / 3) * 0.0, 0.2 + Math.floor(i / 3) * 0.8); scene.add(sk); cyl(0.12, 0.16, 0.18, sackM, sk.position.x, 1.08, sk.position.z, 8); }
  const oliveCols = [0x2a3010, 0x3c4618, 0x1e220c, 0x4a3a2a];
  for (let i = 0; i < 4; i++) { const cx = -4.6 + i * 0.95, cz = 1.8; box(0.85, 0.42, 0.6, woodM, cx, 0.21, cz);
    for (let k = 0; k < 18; k++) { const o = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), M(oliveCols[k % 4], { r: 0.4 })); o.position.set(cx + (rnd() - 0.5) * 0.7, 0.44 + rnd() * 0.05, cz + (rnd() - 0.5) * 0.45); scene.add(o); } }
  const tinM = M(0xc8c8c0, { m: 0.85, r: 0.3 });
  for (let i = 0; i < 6; i++) box(0.24, 0.34, 0.24, tinM, 4.4 + (i % 3) * 0.28, 0.17 + Math.floor(i / 3) * 0.34, 0.6);
  // decanting basin by the press: stone trough with golden oil
  box(1.6, 0.5, 0.8, M(0xffffff, { map: ashlar(1, 0.3) }), 2.7, 0.25, -4.6); box(1.4, 0.03, 0.6, M(0xb08a1a, { r: 0.15, m: 0.3, e: 0x2a1a00 }), 2.7, 0.5, -4.6);

  // ---------- lanterns (warm light) ----------
  const glassM = M(0xffd08a, { e: 0xffa040, ei: 1.1 });
  const lights = [];
  for (const [x, z] of [[-2.4, -2.8], [4.8, -6.8], [-4.8, 1.2]]) {
    const L = new THREE.PointLight(0xffb060, 9, 13, 1.6); L.position.set(x, 3.6, z); scene.add(L); lights.push(L);
    cyl(0.01, 0.01, HH - 3.9, ironM, x, (HH + 3.9) / 2, z, 4);
    cyl(0.14, 0.14, 0.32, glassM, x, 3.65, z, 8); cyl(0.04, 0.2, 0.14, ironM, x, 3.88, z, 8); cyl(0.18, 0.12, 0.06, ironM, x, 3.47, z, 8);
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
  const U = 0.085, CY0 = 1.4, T0 = new THREE.Vector3(0.9, 0, -3.4), GY = 2.2; // metres per board unit, machine centre height, plate position, gear plane (units in front of the plate)
  const BOARD = new THREE.Group(); scene.add(BOARD); BOARD.visible = false;
  const key = new THREE.DirectionalLight(0xffe0b0, 2.0); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.01;
  Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 0.5, far: 12 }); key.position.set(T0.x - 2.6, 3.8, T0.z + 3.2); key.target.position.copy(T0).setY(CY0); scene.add(key, key.target);
  const tl = new THREE.PointLight(0xffb060, 6, 6, 1.5); tl.position.set(T0.x - 2.9, 3.1, T0.z + 1.6); scene.add(tl);
  cyl(0.01, 0.01, HH - 3.35, ironM, tl.position.x, (HH + 3.35) / 2, tl.position.z, 4); cyl(0.13, 0.13, 0.3, glassM, tl.position.x, 3.15, tl.position.z, 8); cyl(0.04, 0.19, 0.13, ironM, tl.position.x, 3.37, tl.position.z, 8);
  const GM = { b0: new THREE.MeshStandardMaterial({ color: 0xb07c26, metalness: 0.85, roughness: 0.36, envMap: envT, envMapIntensity: 0.45 }),
    b1: new THREE.MeshStandardMaterial({ color: 0xa0522a, metalness: 0.85, roughness: 0.4, envMap: envT, envMapIntensity: 0.45 }),
    lk: new THREE.MeshStandardMaterial({ color: 0x77797d, metalness: 0.8, roughness: 0.45, envMap: envT, envMapIntensity: 0.45 }),
    red: new THREE.MeshStandardMaterial({ color: 0xc03a2a, metalness: 0.6, roughness: 0.4, envMap: envT, emissive: 0x401006 }) };
  const ironB = new THREE.MeshStandardMaterial({ color: 0x2e2a28, metalness: 0.8, roughness: 0.5, envMap: envT, envMapIntensity: 0.5 });
  const castRed = new THREE.MeshStandardMaterial({ color: 0x5a261a, metalness: 0.5, roughness: 0.6, envMap: envT, envMapIntensity: 0.4 });
  const bedT = tex(512, 512, (g, w) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#6a4628' : '#5c3c20'; g.fillRect(0, i * w / 8, w, w / 8); g.fillStyle = 'rgba(10,5,2,.6)'; g.fillRect(0, i * w / 8, w, 2);
    for (let k = 0; k < 10; k++) { g.strokeStyle = `rgba(${rnd() < 0.5 ? '30,16,6' : '160,110,64'},.22)`; g.beginPath(); const y = i * w / 8 + rnd() * w / 8; g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 3, w * 0.7, y - 3, w, y + 1); g.stroke(); } }
    g.fillStyle = 'rgba(40,30,8,.25)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(rnd() * w, rnd() * w, 20 + rnd() * 40, 12 + rnd() * 24, rnd() * 3, 0, 7); g.fill(); } }); // oil-darkened oak
  const bedM = new THREE.MeshStandardMaterial({ map: bedT, roughness: 0.75 });
  const shadowM = new THREE.MeshBasicMaterial({ map: tex(64, 64, (g, w) => { const r = g.createRadialGradient(w / 2, w / 2, w * 0.25, w / 2, w / 2, w / 2); r.addColorStop(0, 'rgba(0,0,0,.6)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); }), transparent: true, depthWrite: false });
  function gearShape(T, rp) {
    const m = 2 * rp / T, ro = rp + m, rr = rp - 1.25 * m, p = Math.PI * 2 / T, sh = new THREE.Shape();
    for (let k = 0; k < T; k++) { const a = k * p; [[rr, a - p / 2], [rr, a - p * 0.29], [ro, a - p * 0.12], [ro, a + p * 0.12], [rr, a + p * 0.29]].forEach((q, i) => { const x = q[0] * Math.cos(q[1]), y = q[0] * Math.sin(q[1]); (k || i) ? sh.lineTo(x, y) : sh.moveTo(x, y); }); }
    const h0 = new THREE.Path(); h0.absarc(0, 0, rr * 0.1, 0, Math.PI * 2, true); sh.holes.push(h0);
    const holes = T >= 40 ? 6 : T >= 24 ? 5 : T >= 16 ? 4 : T >= 12 ? 3 : 0;
    if (holes) { const hr = (rr - rp * 0.18) * 0.32, hd = rr * 0.55; for (let i = 0; i < holes; i++) { const a = i * Math.PI * 2 / holes + 0.3, h = new THREE.Path(); h.absarc(Math.cos(a) * hd, Math.sin(a) * hd, hr, 0, Math.PI * 2, true); sh.holes.push(h); } }
    return { sh, rr };
  }
  const gcache = {};
  function gearGeo(T) { if (gcache[T]) return gcache[T]; const rp = GE.R(T) * U, { sh, rr } = gearShape(T, rp), th = U * 0.5;
    const g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: true, bevelThickness: th * 0.15, bevelSize: Math.min(th * 0.15, rp * 0.03), bevelSegments: 1, curveSegments: 6 });
    g.translate(0, 0, -th / 2); return (gcache[T] = { g, rr, th }); }
  const W3 = (ux, uy, h = 0) => new THREE.Vector3(T0.x + (ux - BL.w / 2) * U, CY0 - (uy - BL.h / 2) * U, T0.z + h * U);
  let BL = null, built = '', sig0 = '', meshes = {}, statics = null, devs = [];
  function boardOK(G) { const L = G && G.L; if (!window.Game || !Game.won) return false; /* play flat in 2D; the 3D machine appears only after the win */ if (!L || L.free || !L.outs.every(o => o.kind === 'mixer') || (G.S.belts && G.S.belts.length)) return false; for (const k in G.S.items) if (G.S.items[k].t !== 'g') return false; return true; }
  const plateT = tex(512, 512, (g, w) => { g.fillStyle = '#2c2926'; g.fillRect(0, 0, w, w); for (let i = 0; i < 4000; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,.25)' : 'rgba(150,130,110,.08)'; g.fillRect(rnd() * w, rnd() * w, 2, 2); }
    g.fillStyle = 'rgba(120,60,20,.08)'; for (let i = 0; i < 10; i++) { g.beginPath(); g.ellipse(rnd() * w, rnd() * w, 10 + rnd() * 50, 6 + rnd() * 30, rnd() * 3, 0, 7); g.fill(); } }); // cast iron with rust bloom
  const plateM = new THREE.MeshStandardMaterial({ map: plateT, metalness: 0.6, roughness: 0.7, envMap: envT, envMapIntensity: 0.25 });
  const steelT = new THREE.MeshStandardMaterial({ color: 0xb8bcc2, metalness: 0.9, roughness: 0.28, envMap: envT, envMapIntensity: 0.6, side: THREE.DoubleSide });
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
      const brg = cyl(U * 0.85, U * 0.95, U * 0.4, plateM, P.x, P.y, T0.z + U * 0.2, 16, statics); brg.rotation.x = Math.PI / 2; brg.castShadow = true;
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; const bo = cyl(U * 0.12, U * 0.12, U * 0.14, steelM, P.x + Math.cos(a) * U * 0.65, P.y + Math.sin(a) * U * 0.65, T0.z + U * 0.42, 6, statics); bo.rotation.x = Math.PI / 2; }
      const sh = cyl(U * 0.22, U * 0.22, U * 3.6, GM.lk, P.x, P.y, T0.z + U * 1.8, 12, statics); sh.rotation.x = Math.PI / 2; sh.castShadow = true;
      if (p.k === 'm') { // engine: cast-iron drum with a heavy spoked flywheel behind the gear
        const hs = cyl(U * 1.9, U * 1.9, U * 1.0, castRed, P.x, P.y, T0.z + U * 0.5, 36, statics); hs.rotation.x = Math.PI / 2; hs.castShadow = hs.receiveShadow = true;
        for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; const fin = box(U * 0.12, U * 0.5, U * 0.9, castRed, P.x + Math.cos(a) * U * 2.0, P.y + Math.sin(a) * U * 2.0, T0.z + U * 0.5, statics); fin.rotation.z = a + Math.PI / 2; }
        const fw = new THREE.Group(); fw.position.set(P.x, P.y, T0.z + U * 1.2); statics.add(fw);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(U * 1.55, U * 0.16, 8, 36), ironB); rim.castShadow = true; fw.add(rim);
        for (let i = 0; i < 6; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(U * 3.0, U * 0.14, U * 0.12), ironB); sp.rotation.z = i * Math.PI / 6; fw.add(sp); }
        devs.push({ peg: p.i, obj: fw });
      }
    });
    L.outs.forEach(o => { const P = W3(L.pegs[o.p].x, L.pegs[o.p].y), R1 = U * 2.3, R2 = R1 + U * 0.14, len = U * 7, z0 = T0.z + U * 3.3;
      // malaxer: a horizontal stainless trough on the output shaft (like a real olive malaxer), paste inside, paddles turning
      const sh = new THREE.Shape(); sh.moveTo(-R2, 0); sh.absarc(0, 0, R2, Math.PI, Math.PI * 2, false); sh.lineTo(R1, 0); sh.absarc(0, 0, R1, 0, -Math.PI, true); sh.lineTo(-R2, 0);
      const tr = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false, curveSegments: 20 }), steelT); tr.position.set(P.x, P.y + U * 0.4, z0); tr.castShadow = tr.receiveShadow = true; statics.add(tr);
      for (const ez of [0, len]) { const cap = new THREE.Mesh(new THREE.CircleGeometry(R2, 24, Math.PI, Math.PI), steelT); cap.position.set(P.x, P.y + U * 0.4, z0 + ez); statics.add(cap); }
      for (const lx of [-1, 1]) { const br = box(U * 0.28, U * 0.28, z0 - T0.z + len * 0.85, plateM, P.x + lx * R1 * 0.55, P.y + U * 0.4 - R2 - U * 0.14, T0.z + (z0 - T0.z + len * 0.85) / 2, statics); br.castShadow = true;
        const st = box(U * 0.22, U * 0.22, Math.hypot(R2, len * 0.6), plateM, P.x + lx * R1 * 0.55, P.y + U * 0.4 - R2 * 0.55, z0 + len * 0.45, statics); st.rotation.x = Math.atan2(R2, len * 0.6); }
      const pst = box(R1 * 1.86, U * 0.08, len - U * 0.1, new THREE.MeshStandardMaterial({ color: 0x4f5a22, roughness: 0.5 }), P.x, P.y - R1 * 0.25 + U * 0.4, z0 + len / 2, statics); pst.receiveShadow = true;
      for (let i = 0; i < 22; i++) cyl(U * 0.1, U * 0.1, U * 0.05, M(rnd() < 0.5 ? 0x2c3410 : 0x5c6a24, { r: 0.4 }), P.x + (rnd() - 0.5) * R1 * 1.6, P.y - R1 * 0.25 + U * 0.46, z0 + U * 0.3 + rnd() * (len - U * 0.6), 6, statics);
      const pad = new THREE.Group(); pad.position.set(P.x, P.y, z0); statics.add(pad);
      const shaft = cyl(U * 0.2, U * 0.2, len + U * 0.6, GM.lk, 0, 0, len / 2, 10, pad); shaft.rotation.x = Math.PI / 2;
      for (let i = 0; i < 5; i++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(R1 * 1.6, U * 0.32, U * 0.1), steelT); bl.position.z = U * 0.6 + i * (len - U * 1.2) / 4; bl.rotation.z = i * Math.PI / 5; bl.castShadow = true; pad.add(bl); }
      devs.push({ peg: o.p, obj: pad });
    });
  }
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
      if (!m) { const gg = gearGeo(it.T); m = new THREE.Mesh(gg.g, GM.b0); m.castShadow = m.receiveShadow = true; m.userData.T = it.T; BOARD.add(m); meshes[kk] = m;
        const boss = new THREE.Mesh(new THREE.CylinderGeometry(gg.rr * 0.28, gg.rr * 0.32, gg.th * 2.0, 24), ironB); boss.rotation.x = Math.PI / 2; boss.castShadow = true; m.add(boss);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(gg.rr * 0.86, gg.th * 0.22, 6, 40), GM.b0); ring.position.z = gg.th * 0.55; m.add(ring); m.userData.ring = ring;
        const key2 = new THREE.Mesh(new THREE.BoxGeometry(gg.rr * 0.14, gg.rr * 0.1, gg.th * 2.05), steelM); key2.position.x = gg.rr * 0.3; m.add(key2);
        const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadowM); const ro = GE.R(it.T) * U * 1.15 + U; sh.scale.set(ro * 2.2, ro * 2.2, 1); BOARD.add(sh); m.userData.sh = sh; }
      let st = it.lock ? 'lk' : layer === 1 ? 'b1' : 'b0'; if (G.flash && G.flash[kk] && now < G.flash[kk]) st = 'red'; m.material = GM[st]; m.userData.ring.material = GM[st];
      const hgt = layer === 2 ? GY - 0.6 : layer === 0 ? GY : GY + 0.6, a = (G.ang && G.ang[kk]) || 0, q = W3(P.x, P.y, hgt);
      m.position.copy(q); m.rotation.z = -a; m.userData.sh.position.set(q.x + U * 0.5, q.y - U * 0.6, T0.z + 0.002 + layer * 0.0005);
      sig += kk + it.T + st + a.toFixed(3);
    }
    devs.forEach(d => { const a = (G.pang && G.pang[d.peg]) || 0; d.obj.rotation.z = -a; sig += a.toFixed(3); });
    if (sig !== sig0) { sig0 = sig; return true; } return false;
  }
  // ---------- camera paths ----------
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const VIEW = { game: { p: V(0.3, 4.3, 5.0), t: V(0, 0.7, -4.8) }, home: { p: V(1.2, 2.1, 4.6), t: V(-1.6, 1.4, -5.5) } };
  const OUT = { p: V(0.6, 1.8, ZF + 13), t: V(0, 1.7, ZF) }, DOOR = { p: V(0, 1.75, ZF + 0.4), t: V(0, 1.6, -4) };
  const camP = VIEW.home.p.clone(), camT = VIEW.home.t.clone();
  let path = null, firstGame = !sessionStorage.getItem('idlib.press.entered');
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
          const first = firstGame; if (firstGame) { firstGame = false; sessionStorage.setItem('idlib.press.entered', '1'); }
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
      const w = rpm / 60 * Math.PI * 2 * 0.25 * dt; ang += w; ROT.rotation.y = ang;
      stones.forEach((s, i) => { s.children[0].rotation.x -= w * Math.abs(PR[i]) / SR; });
      dirty = true;
    }
    if (BOARD.visible && G && G.L === BL && syncBoard()) dirty = true;
    if (!dirty) return;
    cam.position.copy(camP); cam.lookAt(camT); R.render(scene, cam); dirty = false;
    if (!window.ROOM3D_OK) { window.ROOM3D_OK = true; if (window.Draw) Draw.base = null; }
  });
}
