// «البرج الدخيل» background: inside the turbine hall of Al-Zara thermal power station.
// Everything is built in code (three.js): hall, 3 steam turbine-generator sets (3 x 220 MW),
// and outside the windows the three hyperbolic cooling towers with checkered tops and the striped stack.
import * as THREE from 'three';

const stage = document.getElementById('stage');
const cv = document.getElementById('zara');
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
R.setPixelRatio(Math.min(devicePixelRatio, 1.6));
R.outputColorSpace = THREE.SRGBColorSpace;
R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x2a2440, 160, 900);
const cam = new THREE.PerspectiveCamera(55, 1, .5, 2000);

const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: o.r ?? .8, metalness: o.m ?? .1, emissive: o.e ?? 0, emissiveIntensity: o.ei ?? 1, map: o.map || null, transparent: !!o.t, opacity: o.op ?? 1 });
const add = (mesh, x, y, z, p = scene) => { mesh.position.set(x, y, z); p.add(mesh); return mesh; };
const box = (w, h, d, m, x, y, z, p) => add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m), x, y, z, p);
const cyl = (r1, r2, h, m, x, y, z, seg = 24, p) => add(new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, seg), m), x, y, z, p);
function tex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; if (rep) t.repeat.set(rep[0], rep[1]); t.anisotropy = 4; return t; }

// ---------- sky (dusk) ----------
const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uLit: { value: 0 } },
  vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec3 v;uniform float uLit;void main(){float y=clamp(v.y,0.,1.);vec3 hor=mix(vec3(.55,.28,.22),vec3(.95,.62,.38),uLit);vec3 top=mix(vec3(.05,.06,.16),vec3(.25,.42,.7),uLit);gl_FragColor=vec4(mix(hor,top,pow(y,.45)),1.);}' }));
scene.add(sky);

// ---------- outside: ground, basalt hills, towers, stack ----------
const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), M(0x6a5e48, { r: 1 })); ground.rotation.x = -Math.PI / 2; scene.add(ground);
for (const [x, z, r, h] of [[-420, -700, 260, 70], [-80, -760, 300, 95], [300, -720, 240, 60], [620, -680, 220, 50]]) cyl(0, r, h, M(0x5a5246, { r: 1 }), x, h / 2, z, 20);
// basalt rocks in the foreground field (the volcanic stones around Al-Zara)
const basalt = M(0x2c2a28, { r: .95 });
for (let i = 0; i < 70; i++) { const s = 1 + Math.random() * 3; const r = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), basalt); r.position.set((Math.random() - .5) * 500, s * .4, 50 + Math.random() * 260); r.rotation.set(Math.random() * 3, Math.random() * 3, 0); scene.add(r); }
for (let i = 0; i < 40; i++) { const w = 8 + Math.random() * 14, hh = 4 + Math.random() * 6; box(w, hh, 8 + Math.random() * 10, M(0xcfc3a6), (Math.random() - .5) * 600, hh / 2, -260 - Math.random() * 80); }

const concrete = M(0xb9b6ae, { r: .9 });
const checker = tex(512, 64, (g, w, h) => { const n = 32, s = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#f2efe8' : '#c4262e'; g.fillRect(i * s, j * h / 4, s, h / 4); } });
const checkerMat = new THREE.MeshStandardMaterial({ map: checker, roughness: .8, side: THREE.DoubleSide });
function coolingTower(x, z) {
  // hyperboloid of one sheet: r(y) = a*sqrt(1+((y-y0)/b)^2)
  const H = 120, a = 26, y0 = 92, b = 62, R_ = y => a * Math.sqrt(1 + ((y - y0) / b) ** 2), pts = [], top = [];
  for (let i = 0; i <= 24; i++) { const y = 8 + 96 * i / 24; pts.push(new THREE.Vector2(R_(y), y)); }
  for (let i = 0; i <= 6; i++) { const y = 104 + 16 * i / 6; top.push(new THREE.Vector2(R_(y), y)); }
  const g = new THREE.Group(); g.position.set(x, 0, z); scene.add(g);
  g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 48), new THREE.MeshStandardMaterial({ color: 0xb8b8b2, roughness: .9, side: THREE.DoubleSide })));
  const tm = new THREE.Mesh(new THREE.LatheGeometry(top, 48), checkerMat); g.add(tm);
  checker.repeat.set(1, 1);
  // the open air inlet: columns at the base
  const r0 = a * Math.sqrt(1 + ((8 - y0) / b) ** 2);
  for (let i = 0; i < 36; i++) { const an = i / 36 * Math.PI * 2; cyl(.7, .7, 8, concrete, Math.cos(an) * r0, 4, Math.sin(an) * r0, 6, g); }
  cyl(r0 + 2, r0 + 2, .8, concrete, 0, .4, 0, 48, g);
  return g;
}
const TOWERS = [coolingTower(-70, -190), coolingTower(0, -205), coolingTower(72, -190)];
TOWERS.forEach(t => t.scale.setScalar(.72));
// striped stack
const stripes = tex(64, 512, (g, w, h) => { const n = 8; for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? '#f2efe8' : '#c4262e'; g.fillRect(0, i * h / n, w, h / n); } });
cyl(2.4, 3.4, 100, new THREE.MeshStandardMaterial({ map: stripes, roughness: .8 }), 40, 50, -150, 24);

// steam & smoke particles
const puff = tex(64, 64, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
const steam = [], smoke = [];
for (const t of TOWERS) for (let i = 0; i < 18; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); s.userData = { t: i / 18, x: t.position.x, z: t.position.z }; scene.add(s); steam.push(s); }
for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, color: 0x333333, transparent: true, opacity: .4, depthWrite: false })); s.userData = { t: i / 14 }; scene.add(s); smoke.push(s); }

// ---------- the turbine hall ----------
const HALL = new THREE.Group(); scene.add(HALL);
const wallM = M(0xa8a49a, { r: .85 }), steelM = M(0x6b7280, { m: .6, r: .45 }), yellow = M(0xf2b632, { m: .3, r: .5 });
const floorTex = tex(256, 256, (g, w) => { g.fillStyle = '#5d636e'; g.fillRect(0, 0, w, w); g.strokeStyle = '#4a4f59'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, w); g.moveTo(0, i * w / 4); g.lineTo(w, i * w / 4); g.stroke(); } g.fillStyle = '#f2b632'; g.fillRect(0, w - 10, w, 6); }, [12, 10]);
const hf = new THREE.Mesh(new THREE.PlaneGeometry(92, 82), M(0xffffff, { map: floorTex, r: .7 })); hf.rotation.x = -Math.PI / 2; hf.position.set(0, .05, 0); HALL.add(hf);
const HW = 46, HD = 41, HH = 32;
box(1, HH, HD * 2, wallM, -HW, HH / 2, 0, HALL); box(1, HH, HD * 2, wallM, HW, HH / 2, 0, HALL);
box(HW * 2 + 1, 1, HD * 2, M(0x4a4e57), 0, HH, 0, HALL);
// back wall with three tall windows (one per cooling tower)
const WIN = [[-29.5, 28], [0, 28], [29.5, 28]], wy0 = 5, wy1 = 30.5;
const segs = [-HW, ...WIN.flatMap(([x, w]) => [x - w / 2, x + w / 2]), HW];
for (let i = 0; i < segs.length; i += 2) { const a = segs[i], b = segs[i + 1]; box(b - a, HH, 1, wallM, (a + b) / 2, HH / 2, -HD, HALL); }
for (const [x, w] of WIN) { box(w, wy0, 1, wallM, x, wy0 / 2, -HD, HALL); box(w, HH - wy1, 1, wallM, x, (HH + wy1) / 2, -HD, HALL);
  for (let k = 1; k < 4; k++) box(.4, wy1 - wy0, .6, steelM, x - w / 2 + k * w / 4, (wy0 + wy1) / 2, -HD, HALL);
  box(w, .4, .6, steelM, x, (wy0 + wy1) / 2, -HD, HALL);
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(w, wy1 - wy0), new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: .07, depthWrite: false })); gl.position.set(x, (wy0 + wy1) / 2, -HD + .1); HALL.add(gl); }
// front wall with the big door the camera comes through
const DW = 16, DH = 18;
box(HW - DW / 2, HH, 1, wallM, -(HW + DW / 2) / 2, HH / 2, HD, HALL); box(HW - DW / 2, HH, 1, wallM, (HW + DW / 2) / 2, HH / 2, HD, HALL); box(DW, HH - DH, 1, wallM, 0, (HH + DH) / 2, HD, HALL);
// roof trusses and the overhead crane
for (let z = -HD + 6; z < HD; z += 10) box(HW * 2, 1.2, .8, steelM, 0, HH - 1.5, z, HALL);
for (const x of [-HW + 2, HW - 2]) box(1.2, 1.2, HD * 2, yellow, x, HH - 5, 0, HALL);
const crane = box(HW * 2 - 4, 1.8, 2.2, yellow, 0, HH - 5, 0, HALL); const hook = box(2, 2, 2, M(0x333333), 0, HH - 7, 0, HALL);
// three steam turbine-generator sets (Mitsubishi units, 3 x 220 MW), shafts along z
const casingM = M(0x2f6f6a, { m: .4, r: .5 }), genM = M(0x3d5f8a, { m: .4, r: .5 }), plinthM = M(0x9a9a94, { r: .9 });
const SHAFT = [];
function label(text, sub) { const t = tex(256, 128, (g, w, h) => { g.fillStyle = '#10151f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f2b632'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6); g.fillStyle = '#fff'; g.font = '900 64px sans-serif'; g.textAlign = 'center'; g.fillText(text, w / 2, 70); g.font = '700 30px sans-serif'; g.fillStyle = '#ffd77a'; g.fillText(sub, w / 2, 112); }); return new THREE.Mesh(new THREE.PlaneGeometry(4, 2), new THREE.MeshBasicMaterial({ map: t })); }
[-26, 0, 26].forEach((x, k) => {
  const g = new THREE.Group(); g.position.set(x, 0, -14); HALL.add(g);
  box(9, 2, 30, plinthM, 0, 1, 0, g);
  const hp = cyl(2.4, 2.8, 6, casingM, 0, 4.4, -11, 24, g); hp.rotation.x = Math.PI / 2;
  const lp = cyl(3.8, 3.8, 9, casingM, 0, 5.2, -2, 24, g); lp.rotation.x = Math.PI / 2;
  box(7.6, 3.2, 9, casingM, 0, 3.6, -2, g);
  const gen = cyl(3, 3, 9, genM, 0, 5, 9, 24, g); gen.rotation.x = Math.PI / 2;
  box(6, 2.4, 9, genM, 0, 3.2, 9, g);
  const sh = cyl(.5, .5, 30, M(0x999999, { m: .8, r: .3, e: 0x40ff90, ei: 0 }), 0, 5, 0, 12, g); sh.rotation.x = Math.PI / 2; SHAFT.push(sh);
  // steam pipes from the floor to the HP casing
  for (const dx of [-3.2, 3.2]) { const p = cyl(.6, .6, 6, steelM, dx, 3, -11, 10, g); }
  const lb = label(String(k + 1), '220 MW'); lb.position.set(0, 2.2, 15.06); g.add(lb);
});
// hall lights (off until the plant is restored) and red alarm beacons
const amb = new THREE.HemisphereLight(0x8aa0d0, 0x302820, .55); scene.add(amb);
const moon = new THREE.DirectionalLight(0xffd0a0, .9); moon.position.set(-200, 160, -300); scene.add(moon);
const fill = new THREE.DirectionalLight(0xff9a70, .6); fill.position.set(150, 80, 300); scene.add(fill);
const hallLights = [], alarms = [];
for (const x of [-26, 0, 26]) { const l = new THREE.PointLight(0xfff1d6, 0, 60, 1.4); l.position.set(x, HH - 3, -6); scene.add(l); hallLights.push(l); const lamp = box(3, .4, 3, M(0x222222, { e: 0xfff1d6, ei: 0 }), x, HH - 2.2, -6, HALL); hallLights.push(lamp.material); }
for (const [x, z] of [[-HW + 1.5, -20], [HW - 1.5, -20], [-HW + 1.5, 20], [HW - 1.5, 20]]) { const l = new THREE.PointLight(0xff2a2a, 0, 45, 1.3); l.position.set(x * .9, 18, z); scene.add(l); const b = cyl(.8, .8, 1.2, M(0x330000, { e: 0xff2a2a, ei: 0 }), x, 18, z, 12, HALL); alarms.push([l, b.material]); }

// ---------- state ----------
let lit = 0, alarmOn = 1, won = 0, t0 = performance.now(), fly = null;
const CAM_IN = () => { const portrait = cam.aspect < 1; return { p: new THREE.Vector3(0, portrait ? 12 : 9, portrait ? 40 : 37), t: new THREE.Vector3(0, portrait ? 17 : 14, -80) }; };
function size() { const w = stage.clientWidth || innerWidth, h = stage.clientHeight || innerHeight; cam.aspect = w / h; cam.fov = w < h ? 72 : 55; cam.updateProjectionMatrix(); R.setSize(w, h, false); if (!fly) { const c = CAM_IN(); cam.position.copy(c.p); cam.lookAt(c.t); } }
new ResizeObserver(size).observe(stage); size();

function intro() {
  const c = CAM_IN();
  fly = { k: 0, pts: [new THREE.Vector3(0, 46, 300), new THREE.Vector3(0, 20, 120), new THREE.Vector3(0, 9, 55), c.p], tg: [new THREE.Vector3(0, 40, -300), new THREE.Vector3(0, 30, -300), new THREE.Vector3(0, 14, -80), c.t], dur: 4.2 };
}
const curve = (a, k) => { const n = a.length - 1, f = Math.max(0, Math.min(n - 1e-6, k * n)), i = Math.floor(f), u = f - i, e = u * u * (3 - 2 * u); return a[i].clone().lerp(a[i + 1], e); };

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now; const t = (now - t0) / 1000;
  if (fly) { fly.k += dt / fly.dur; const k = Math.min(1, fly.k); const e = 1 - Math.pow(1 - k, 2); cam.position.copy(curve(fly.pts, e)); cam.lookAt(curve(fly.tg, e)); if (k >= 1) fly = null; }
  else { const c = CAM_IN(); cam.position.set(c.p.x + Math.sin(t * .25) * 1.2, c.p.y + Math.sin(t * .4) * .25, c.p.z); cam.lookAt(c.t); }
  // alarms pulse while Zero holds the plant
  const pulse = alarmOn ? (Math.sin(t * 6) > 0 ? 1 : .15) : 0;
  alarms.forEach(([l, m]) => { l.intensity = 260 * pulse; m.emissiveIntensity = 3 * pulse; });
  // restored: hall lights, spinning shafts, steam out of the cooling towers
  const on = won ? 1 : lit / 3 * .12;
  hallLights.forEach(l => { if (l.isLight) l.intensity += (900 * on - l.intensity) * dt * 2; else l.emissiveIntensity += (3 * on - l.emissiveIntensity) * dt * 2; });
  SHAFT.forEach(s => { s.rotation.y += dt * 30 * on; s.material.emissiveIntensity = won ? 1.2 : 0; });
  sky.material.uniforms.uLit.value += ((won ? .55 : 0) - sky.material.uniforms.uLit.value) * dt;
  steam.forEach(s => { const u = s.userData; u.t = (u.t + dt * .07) % 1; s.position.set(u.x + u.t * 22, 88 + u.t * 70, u.z + u.t * 8); s.scale.setScalar(22 + u.t * 55); s.material.opacity += ((won ? .55 * (1 - u.t) : 0) - s.material.opacity) * dt * 2; });
  smoke.forEach(s => { const u = s.userData; u.t = (u.t + dt * .09) % 1; s.position.set(40 + u.t * 40, 102 + u.t * 60, -150); s.scale.setScalar(10 + u.t * 40); s.material.opacity = .45 * (1 - u.t); });
  crane.position.z = Math.sin(t * .12) * 20; hook.position.z = crane.position.z;
  R.render(scene, cam);
}
requestAnimationFrame(frame);

window.ZARA = {
  intro,
  reset() { won = 0; alarmOn = 1; },
  set(v) { lit = v; },
  win() { won = 1; alarmOn = 0; },
  fail() { won = 0; alarmOn = 1; lit = 0; }
};
intro();
