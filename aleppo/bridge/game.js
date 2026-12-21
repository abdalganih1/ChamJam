// الإنقاذ بالخيط — حلب: ارسم جسراً معلّقاً من خيوط وألواح فوق فجوة بين أسطح السوق، واطلق العربة.
// الفيزياء حقيقية (sim.js): الخيط يحمل بالشد فقط ويحمرّ كلما اقترب من حدّه، ثم ينقطع.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LEVELS } from './levels.js';
import { MAT, WHEEL_R, createWorld, step, usage } from './sim.js';
import { fitCard, idleHint, firstVisible } from '../siege/src/ux.js';

const $ = s => document.querySelector(s);
const EMBED = window.parent !== window;
const SAVE_KEY = 'aleppo.bridge';
const save = (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || { stars: [], best: [], designs: [] }; } catch (e) { return { stars: [], best: [], designs: [] }; } })();
save.best = save.best || []; save.designs = save.designs || [];
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { } };

// ================= الصوت (مركّب بالكود) =================
let AC = null, master = null, soundOn = true;
function audio() { if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = .7; master.connect(AC.destination); } catch (e) { } }
function tone(f, d, type = 'sine', v = .2, t0 = 0, slide = 0) {
  if (!AC || !soundOn) return; const t = AC.currentTime + t0, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g); g.connect(master); o.start(t); o.stop(t + d + .02);
}
function noise(d, v = .25, f = 2000, t0 = 0, q = 1) {
  if (!AC || !soundOn) return; const t = AC.currentTime + t0, n = Math.floor(AC.sampleRate * d), b = AC.createBuffer(1, n, AC.sampleRate), a = b.getChannelData(0);
  for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q; g.gain.value = v;
  s.connect(fl); fl.connect(g); g.connect(master); s.start(t);
}
const SFX = {
  twang: L => { const f = 520 / Math.max(.8, L); tone(f, .5, 'triangle', .16, 0, .98); tone(f * 2, .25, 'sine', .05); },
  knock: () => { noise(.08, .35, 900, 0, 1.5); tone(160, .1, 'triangle', .14); },
  snap: () => { noise(.18, .55, 4200, 0, .7); tone(1500, .12, 'square', .07, 0, .2); },
  crack: () => { noise(.35, .5, 700, 0, .8); tone(90, .3, 'sawtooth', .12, 0, .5); },
  crash: () => { noise(.9, .6, 300, 0, .5); tone(60, .8, 'sawtooth', .18, 0, .4); },
  creak: () => tone(120 + Math.random() * 60, .25, 'sawtooth', .03, 0, 1.3),
  go: () => { tone(392, .12, 'triangle', .12); tone(587, .2, 'triangle', .12, .1); },
  win: () => { [294, 311, 370, 392, 440, 466, 587].forEach((f, i) => tone(f, .35, 'triangle', .14, i * .09)); tone(587, 1.2, 'sine', .1, .65); },
  del: () => tone(240, .12, 'triangle', .1, 0, .6),
  click: () => tone(520, .06, 'triangle', .1)
};

// ================= المحرك والمشهد =================
const canvas = $('#cv');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#0a1020'); scene.fog = new THREE.Fog('#0a1020', 26, 60);
const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
const cam = new THREE.PerspectiveCamera(38, 1, .1, 200);
const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, cam));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .55, .45, .85); composer.addPass(bloom); composer.addPass(new OutputPass());
scene.add(new THREE.HemisphereLight('#8fa6e0', '#1a1420', .55));
const moon = new THREE.DirectionalLight('#b8c8ff', 1.1); moon.position.set(-6, 14, 10); moon.castShadow = true;
moon.shadow.mapSize.set(1536, 1536); Object.assign(moon.shadow.camera, { left: -14, right: 14, top: 12, bottom: -10, near: 1, far: 50 }); moon.shadow.bias = -.0005; scene.add(moon);

function ctex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t; }
const sparkTex = ctex(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.3, '#ffe9a0'); r.addColorStop(1, 'rgba(255,200,80,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
// حجر أبلق حلبي: مداميك فاتحة وداكنة
const ablaq = ctex(256, 256, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#2e2724' : '#8c7b62'; g.fillRect(0, i * h / 8, w, h / 8); } for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .12})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 2; for (let r = 0; r < 8; r++) for (let x = (r % 2) * 32; x < w; x += 64) { g.beginPath(); g.moveTo(x, r * h / 8); g.lineTo(x, (r + 1) * h / 8); g.stroke(); } }, [3, 3]);
const woodTex = ctex(256, 64, (g, w, h) => { g.fillStyle = '#8a5a2e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.strokeStyle = `rgba(60,30,10,${.15 + Math.random() * .25})`; g.lineWidth = 1 + Math.random() * 2; g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); g.bezierCurveTo(w / 3, y + 4, w * 2 / 3, y - 4, w, y + Math.random() * 3); g.stroke(); } g.fillStyle = '#3a2410'; [6, w - 10].forEach(x => { g.beginPath(); g.arc(x + 2, h / 2, 3, 0, 7); g.fill(); }); });
const roofTex = ctex(256, 256, (g, w, h) => { g.fillStyle = '#5c4a3a'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = `hsl(28,${16 + Math.random() * 8}%,${26 + Math.random() * 8}%)`; g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30); } }, [4, 2]);
const M = {
  wall: new THREE.MeshStandardMaterial({ map: ablaq, roughness: .9 }),
  roof: new THREE.MeshStandardMaterial({ map: roofTex, roughness: .95 }),
  dome: new THREE.MeshStandardMaterial({ color: '#b9a688', roughness: .85 }),
  wood: new THREE.MeshStandardMaterial({ map: woodTex, roughness: .8 }),
  woodDark: new THREE.MeshStandardMaterial({ color: '#5a3a1c', roughness: .85 }),
  brass: new THREE.MeshStandardMaterial({ color: '#e0ac48', metalness: .85, roughness: .3 }),
  iron: new THREE.MeshStandardMaterial({ color: '#3a3f4a', metalness: .7, roughness: .45 }),
  ring: new THREE.MeshStandardMaterial({ color: '#ffd36b', metalness: .8, roughness: .25, emissive: '#ff9a20', emissiveIntensity: .6 }),
  pin: new THREE.MeshStandardMaterial({ color: '#f2c060', metalness: .8, roughness: .3, emissive: '#5a3a00', emissiveIntensity: .4 }),
  ghost: new THREE.MeshBasicMaterial({ color: '#7ffcff', transparent: true, opacity: .55, depthWrite: false }),
  bad: new THREE.MeshBasicMaterial({ color: '#ff4a3a', transparent: true, opacity: .55, depthWrite: false }),
  lantern: new THREE.MeshStandardMaterial({ color: '#ffcf7a', emissive: '#ffae3a', emissiveIntensity: 2.4 }),
  crate: new THREE.MeshStandardMaterial({ color: '#a8743e', roughness: .8 }),
  cloth: new THREE.MeshStandardMaterial({ color: '#b8302a', roughness: .9 }),
  silk: new THREE.MeshStandardMaterial({ color: '#2a8f86', roughness: .7 }),
  gen: new THREE.MeshStandardMaterial({ color: '#c9b04a', metalness: .6, roughness: .35 }),
  genDark: new THREE.MeshStandardMaterial({ color: '#2b2f38', metalness: .6, roughness: .5 })
};
const DEPTH = 1.3; // عرض الجسر (للرسم فقط، المحاكاة ثنائية الأبعاد)

const world = new THREE.Group(); scene.add(world);
const bridgeG = new THREE.Group(); scene.add(bridgeG);
const cartsG = new THREE.Group(); scene.add(cartsG);
const fxG = new THREE.Group(); scene.add(fxG);

// ================= بناء المشهد لكل مرحلة =================
function box(w, h, d, mat, x, y, z) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; }
function buildWorld(L) {
  world.clear(); const gap = L.gap;
  // سماء ليلية وقمر ونجوم
  const stars = new THREE.BufferGeometry(), sp = []; for (let i = 0; i < 400; i++) sp.push((Math.random() - .5) * 120, 8 + Math.random() * 40, -30 - Math.random() * 10); stars.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  world.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: '#cfe0ff', size: .18, transparent: true, opacity: .8 })));
  const moonM = new THREE.Mesh(new THREE.SphereGeometry(2.2, 24, 16), new THREE.MeshBasicMaterial({ color: '#f4efd8' })); moonM.position.set(-16, 20, -38); world.add(moonM);
  // مدينة بعيدة وقلعة حلب في الخلف
  const castleM2 = new THREE.MeshStandardMaterial({ color: '#3a3542', roughness: 1 });
  for (let i = 0; i < 40; i++) { const w = 1.5 + Math.random() * 2.5, h = 1 + Math.random() * 4; const b = box(w, h, 2, castleM2, -30 + i * 1.8 + Math.random(), -6 + h / 2, -18 - Math.random() * 6); world.add(b); if (Math.random() < .5) { const win = new THREE.Mesh(new THREE.PlaneGeometry(.25, .35), M.lantern); win.position.set(b.position.x + (Math.random() - .5) * w * .6, b.position.y + Math.random() * h * .3, b.position.z + 1.01); world.add(win); } }
  const castleM = new THREE.MeshStandardMaterial({ color: '#4a4452', roughness: 1 }); const hill = new THREE.Mesh(new THREE.CylinderGeometry(8, 13, 6, 24, 1), new THREE.MeshStandardMaterial({ color: '#241f2a', roughness: 1 })); hill.position.set(gap / 2 + 6, -4, -30); world.add(hill);
  const keep = box(10, 4, 7, castleM, gap / 2 + 6, 1, -30); world.add(keep);
  for (let i = 0; i < 5; i++) world.add(box(1.4, 5.5, 1.4, castleM, gap / 2 + 1.5 + i * 2.2, 1.6, -26.6));
  const minaret = box(.9, 9, .9, castleM, gap / 2 + 7, 5, -29); world.add(minaret);
  // أسطح السوق على الجانبين (كتل أبلق) وقبابه
  L.ground.forEach(g => {
    const w = g.x1 - g.x0; world.add(box(w, 9, 5, M.wall, (g.x0 + g.x1) / 2, g.y - 4.5, -1.6));
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, .14, 5), M.roof); top.position.set((g.x0 + g.x1) / 2, g.y + .07 - .0, -1.6); top.receiveShadow = true; world.add(top);
    for (let k = 0; k < 2; k++) { const d = new THREE.Mesh(new THREE.SphereGeometry(.9, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.dome); d.position.set(g.x0 + w * (.3 + .4 * k), g.y, -3.2); d.castShadow = true; world.add(d); }
    // فوانيس على حافة السطح
    const ex = g.x0 < 0 ? g.x1 - .3 : g.x0 + .3, lan = new THREE.Mesh(new THREE.SphereGeometry(.13, 10, 8), M.lantern); lan.position.set(ex, g.y + 1, -.95); world.add(lan);
    const pl = new THREE.PointLight('#ffae3a', 5, 7, 1.6); pl.position.copy(lan.position); world.add(pl);
  });
  // الزقاق تحت الفجوة: ناس صغار وبسطات (عمق الخطر)
  const alley = new THREE.Mesh(new THREE.PlaneGeometry(gap + 2, 8), new THREE.MeshStandardMaterial({ color: '#3a2e24', roughness: 1 })); alley.rotation.x = -Math.PI / 2; alley.position.set(gap / 2, -8.9, -1.2); world.add(alley);
  for (let i = 0; i < 4; i++) { const st = box(1, .5, .8, M.cloth, gap * (i + .5) / 4, -8.6, -1.5 + (i % 2)); world.add(st); }
  const alleyLight = new THREE.PointLight('#ff9a40', 6, 9, 1.4); alleyLight.position.set(gap / 2, -7.5, 0); world.add(alleyLight);
  // قنطرة حجرية فوق الفجوة (للمرحلة الأولى) أو خطاف معلّق
  if (L.arch) { const a = new THREE.Mesh(new THREE.TorusGeometry(gap / 2 + .3, .35, 8, 40, Math.PI), M.wall); a.position.set(gap / 2, 4.6 - (gap / 2 + .3) + .6, -1.6); a.scale.y = .35; world.add(a); world.add(box(gap + 1, .5, .8, M.wall, gap / 2, 4.9, -.9)); }
  if (L.hook) { const top = L.anchors.find(a => a[1] >= 6.5); world.add(box(gap + 2, .35, .6, M.woodDark, gap / 2, top[1] + .35, -.6)); }
  // أعمدة تحت نقاط التثبيت المرتفعة على السطحين
  L.anchors.forEach(([x, y]) => {
    if (y > .2 && (x <= 0 || x >= gap) && !(L.arch && y > 4.4)) { const h = y; const post = box(.28, h + .2, .28, M.woodDark, x + (x <= 0 ? -.05 : .05), h / 2, -.75); world.add(post); world.add(box(.28, h + .2, .28, M.woodDark, x + (x <= 0 ? -.05 : .05), h / 2, .75)); world.add(box(.3, .2, 1.8, M.woodDark, x, y, 0)); }
    if (y < -.2) { world.add(box(.5, .3, 1.8, M.iron, x, y, 0)); }
  });
}

// ================= التصميم (تحرير اللاعب) =================
let LV = 0, Lv = null, design = null, mode = 'edit', tool = 'plank', simW = null, simT = 0, result = null, stressMax = 0;
const SNAP = .5;
function anchorsDesign(L) { return { nodes: L.anchors.map(([x, y]) => ({ x, y, fixed: true })), edges: [] }; }
function findNode(x, y, r = .45) { let best = -1, bd = r; design.nodes.forEach((n, i) => { const d = Math.hypot(n.x - x, n.y - y); if (d < bd) { bd = d; best = i; } }); return best; }
function legalPoint(x, y) { if (y < -3.6 || y > 8.5 || x < -2 || x > Lv.gap + 2) return false; if (y < -.05 && (x < -.05 || x > Lv.gap + .05)) return false; return true; }
function edgeLen(e) { const a = design.nodes[e.a], b = design.nodes[e.b]; return Math.hypot(b.x - a.x, b.y - a.y); }
function threadUsed() { return usage(Lv, design).thread; }
function addEdge(a, b, type) {
  if (a === b) return false; if (design.edges.some(e => (e.a === a && e.b === b) || (e.a === b && e.b === a))) return false;
  const e = { a, b, type }; if (edgeLen(e) > MAT[type].max + 1e-6) return false;
  if (type === 'thread' && Lv.budget && threadUsed() + edgeLen(e) > Lv.budget + 1e-6) { toast('🧵 خلص الخيط! احذف خيط لتوفّر', ''); return false; }
  design.edges.push(e); return true;
}
function deleteEdge(i) {
  design.edges.splice(i, 1);
  // نقاط بلا وصلات تنشال
  for (let n = design.nodes.length - 1; n >= 0; n--) { if (design.nodes[n].fixed) continue; if (!design.edges.some(e => e.a === n || e.b === n)) { design.nodes.splice(n, 1); design.edges.forEach(e => { if (e.a > n) e.a--; if (e.b > n) e.b--; }); } }
}

// ================= الرسم ثلاثي الأبعاد للجسر =================
const cylGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1); cylGeo.translate(0, .5, 0); cylGeo.rotateZ(-Math.PI / 2); // من الأصل على +x
const plankGeo = new THREE.BoxGeometry(1, .14, DEPTH);
const nodeGeo = new THREE.SphereGeometry(.12, 12, 10), ringGeo = new THREE.TorusGeometry(.2, .06, 8, 20);
const thMats = []; for (let i = 0; i <= 20; i++) { const k = i / 20, c = new THREE.Color().setHSL(.14 - .14 * Math.min(1, k * 1.05), .25 + .75 * k, .88 - .38 * k); thMats.push(new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .25 + 1.6 * k * k, roughness: .5 })); }
function threadMat(r) { return thMats[Math.max(0, Math.min(20, Math.round(r * 20)))]; }
const edgeObjs = [], nodeObjs = [];
function placeSeg(obj, ax, ay, bx, by, z) { const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-4; obj.position.set(ax, ay, z); obj.rotation.set(0, 0, Math.atan2(dy, dx)); return L; }
function syncBridge(P, E) {
  // P: مواقع النقاط (من التصميم أو المحاكاة)، E: الوصلات
  while (edgeObjs.length < E.length) { const g = new THREE.Group(); bridgeG.add(g); edgeObjs.push(g); }
  edgeObjs.forEach((g, i) => {
    const e = E[i]; if (!e || e.broken || e.type === 'cart') { g.visible = false; return; } g.visible = true;
    const a = P[e.a], b = P[e.b];
    if (g.userData.type !== e.type) { g.clear(); g.userData.type = e.type;
      if (e.type === 'plank') { const m = new THREE.Mesh(plankGeo, M.wood); m.castShadow = m.receiveShadow = true; g.add(m); g.userData.m = [m]; }
      else { const m1 = new THREE.Mesh(cylGeo, thMats[0]), m2 = new THREE.Mesh(cylGeo, thMats[0]); m1.castShadow = true; g.add(m1, m2); g.userData.m = [m1, m2]; } }
    if (e.type === 'plank') { const m = g.userData.m[0], L = placeSeg(m, a.x, a.y, b.x, b.y, 0); m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, 0); m.scale.set(L + .08, 1, 1); m.material = (e.ratio || 0) > .55 ? (e.mRed ||= M.wood.clone()) : M.wood; if (e.mRed) e.mRed.color.setRGB(1, 1 - Math.min(1, (e.ratio - .55) * 2) * .6, 1 - Math.min(1, (e.ratio - .55) * 2) * .7); }
    else { const r = e.ratio || 0, w = .035 + r * .02; g.userData.m.forEach((m, k) => { const L = placeSeg(m, a.x, a.y, b.x, b.y, k ? -DEPTH / 2 + .04 : DEPTH / 2 - .04); m.scale.set(L, w, w); m.material = threadMat(r); }); }
  });
  while (nodeObjs.length < P.length) { const m = new THREE.Mesh(nodeGeo, M.pin); bridgeG.add(m); nodeObjs.push(m); }
  nodeObjs.forEach((m, i) => { const p = P[i]; if (!p || p.cart != null) { m.visible = false; return; } m.visible = true; if (p.fixed && m.geometry !== ringGeo) { m.geometry = ringGeo; m.material = M.ring; } if (!p.fixed && m.geometry !== nodeGeo) { m.geometry = nodeGeo; m.material = M.pin; } m.position.set(p.x, p.y, DEPTH / 2 - .02); });
}
const nodeBack = []; // نسخة خلفية للنقاط (الجهة الثانية من الجسر)

// ================= العربات =================
function makeCart(kind) {
  const g = new THREE.Group();
  const body = new THREE.Group(); g.add(body); g.userData.body = body;
  if (kind === 'generator') {
    body.add(box(1.7, .3, 1.1, M.iron, 0, .3, 0));
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(.48, .48, 1.4, 20), M.gen); cyl.rotation.z = Math.PI / 2; cyl.position.y = .85; cyl.castShadow = true; body.add(cyl);
    for (let i = 0; i < 7; i++) { const f = new THREE.Mesh(new THREE.TorusGeometry(.5, .035, 6, 20), M.genDark); f.rotation.y = Math.PI / 2; f.position.set(-.6 + i * .2, .85, 0); body.add(f); }
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, .25, 6), M.lantern); bolt.position.set(0, 1.4, 0); body.add(bolt);
  } else {
    body.add(box(1.6, .14, 1.1, M.wood, 0, .32, 0));
    body.add(box(1.6, .35, .06, M.wood, 0, .55, .52)); body.add(box(1.6, .35, .06, M.wood, 0, .55, -.52));
    if (kind === 'heavy') { for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) body.add(box(.44, .44, .44, M.crate, -.5 + i * .5, .62 + j * .45, 0)); body.add(box(1.2, .2, .9, M.cloth, 0, 1.45, 0)); }
    else if (kind === 'crate') { body.add(box(.6, .5, .7, M.crate, -.35, .65, 0)); const r = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .9, 12), M.silk); r.rotation.x = Math.PI / 2; r.position.set(.38, .62, 0); body.add(r); }
    else { const r = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .9, 12), M.cloth); r.rotation.x = Math.PI / 2; r.position.set(0, .52, 0); body.add(r); }
  }
  const wheels = [];
  for (const sx of [-.65, .65]) for (const sz of [-.55, .55]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(WHEEL_R, WHEEL_R, .1, 16), M.woodDark); w.rotation.x = Math.PI / 2; w.position.set(sx, 0, sz); w.castShadow = true; body.add(w); wheels.push(w); const hub = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, .12, 8), M.brass); hub.rotation.x = Math.PI / 2; hub.position.copy(w.position); body.add(hub); }
  g.userData.wheels = wheels; return g;
}
function syncCarts() {
  if (!simW) { // قبل الانطلاق: العربات واقفة على السطح
    cartsG.children.forEach((g, i) => { const c = Lv.carts[i]; g.position.set(c.x, WHEEL_R, 0); g.rotation.set(0, (c.dir || 1) < 0 ? Math.PI : 0, 0); g.userData.body.rotation.z = 0; }); return; }
  simW.carts.forEach((c, i) => {
    const g = cartsG.children[i], a = simW.P[c.i[0]], b = simW.P[c.i[1]], ang = Math.atan2(b.y - a.y, b.x - a.x);
    g.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, 0); g.rotation.set(0, 0, ang);
    const dist = (a.x - (g.userData.lx ?? a.x)); g.userData.lx = a.x; g.userData.wheels.forEach(w => w.rotation.y -= dist / WHEEL_R);
  });
}

// ================= المؤثرات =================
const fx = [];
function sparks(x, y, color, n, spd = 4) { for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.position.set(x, y, (Math.random() - .5) * DEPTH); s.scale.setScalar(.3); s.userData = { v: new THREE.Vector3((Math.random() - .5) * spd, Math.random() * spd, (Math.random() - .5) * 2), life: .7 }; fxG.add(s); fx.push(s); } }
let shake = 0;
function onBreak(e) {
  const a = simW.P[e.a], b = simW.P[e.b], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  if (e.type === 'thread') { SFX.snap(); sparks(mx, my, '#ff5a3a', 16, 6); shake = Math.max(shake, .25); }
  else { SFX.crack(); sparks(mx, my, '#ffcf7a', 12, 3); shake = Math.max(shake, .45); }
}

// ================= الكاميرا =================
let camGoal = { pos: new THREE.Vector3(3, 2, 18), look: new THREE.Vector3(3, 1, 0) }; const camLook = new THREE.Vector3();
let PORTRAIT = false;
function fitCamera() {
  const w = innerWidth, h = innerHeight; cam.aspect = w / h; cam.fov = PORTRAIT ? 52 : 38; cam.updateProjectionMatrix();
  const maxY = Math.max(...Lv.anchors.map(a => a[1])) + 1, minY = Math.min(-3.8, ...Lv.anchors.map(a => a[1] - .6)), x0 = -3.4, x1 = Lv.gap + 3.4;
  const pts = [[x0, minY], [x1, minY], [x0, maxY], [x1, maxY]].map(([x, y]) => new THREE.Vector3(x, y, 0));
  const top = h < 500 ? 56 : 70, bot = h < 500 ? 62 : 80, yTop = 1 - 2 * top / h, yBot = -1 + 2 * bot / h, xm = 1 - 2 * 10 / w, c = cam.clone(), look = new THREE.Vector3((x0 + x1) / 2, (minY + maxY) / 2, 0), dir = new THREE.Vector3(0, .32, 1).normalize();
  for (let d = 6; d < 120; d += .25) { c.position.copy(look).addScaledVector(dir, d); c.lookAt(look); c.updateMatrixWorld(); let ok = true, X0 = 9, X1 = -9, Y0 = 9, Y1 = -9;
    pts.forEach(p => { const q = p.clone().project(c); if (q.z < -1 || q.z > 1) ok = false; X0 = Math.min(X0, q.x); X1 = Math.max(X1, q.x); Y0 = Math.min(Y0, q.y); Y1 = Math.max(Y1, q.y); });
    if (ok && X1 - X0 <= 2 * xm && Y1 - Y0 <= yTop - yBot) { const halfH = Math.tan(c.fov * Math.PI / 360) * d, dy = ((Y0 + Y1) / 2 - (yTop + yBot) / 2) * halfH; const up = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1).multiplyScalar(dy); camGoal = { pos: c.position.clone().add(up), look: look.clone().add(up) }; return; } }
}
function layout() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setSize(w, h); bloom.resolution.set(w / 2, h / 2); PORTRAIT = h > w * 1.05; if (Lv) fitCamera(); }

// ================= الإدخال: اسحب من نقطة لتمدّ خيطاً أو لوحاً =================
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -DEPTH / 2 + .02);
function worldAt(e) { ndc.set(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1); ray.setFromCamera(ndc, cam); const p = new THREE.Vector3(); return ray.ray.intersectPlane(plane, p) ? p : null; }
const ghost = new THREE.Group(); scene.add(ghost); const ghostLine = new THREE.Mesh(cylGeo, M.ghost), ghostPlank = new THREE.Mesh(plankGeo, M.ghost), ghostEnd = new THREE.Mesh(new THREE.SphereGeometry(.16, 12, 10), M.ghost); ghost.add(ghostLine, ghostPlank, ghostEnd); ghost.visible = false;
const lenTag = $('#len');
let drag = null;
function snapEnd(from, p) {
  const a = design.nodes[from], M0 = MAT[tool].max; let x = p.x, y = p.y;
  const hit = findNode(x, y, .5); if (hit >= 0 && hit !== from) return { x: design.nodes[hit].x, y: design.nodes[hit].y, node: hit, ok: Math.hypot(design.nodes[hit].x - a.x, design.nodes[hit].y - a.y) <= M0 + 1e-6 };
  let dx = x - a.x, dy = y - a.y, L = Math.hypot(dx, dy); if (L > M0) { dx *= M0 / L; dy *= M0 / L; }
  x = Math.round((a.x + dx) / SNAP) * SNAP; y = Math.round((a.y + dy) / SNAP) * SNAP;
  if (Math.hypot(x - a.x, y - a.y) > M0 + 1e-6) { x = Math.round((a.x + dx * .9) / SNAP) * SNAP; y = Math.round((a.y + dy * .9) / SNAP) * SNAP; }
  const ex = findNode(x, y, .05); return { x, y, node: ex >= 0 ? ex : -1, ok: legalPoint(x, y) && Math.hypot(x - a.x, y - a.y) > .4 };
}
function edgeAt(p) { let best = -1, bd = .28; design.edges.forEach((e, i) => { const a = design.nodes[e.a], b = design.nodes[e.b], dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy; let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2; if (t < .08 || t > .92) return; const d = Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y); if (d < bd) { bd = d; best = i; } }); return best; }
canvas.addEventListener('pointerdown', e => {
  audio(); if (mode !== 'edit' || !$('#cover').hidden) return; const p = worldAt(e); if (!p) return;
  const n = findNode(p.x, p.y, .55);
  if (n >= 0) { drag = { from: n, id: e.pointerId, moved: false }; canvas.setPointerCapture(e.pointerId); updateGhost(p); return; }
  const ei = edgeAt(p); if (ei >= 0) { deleteEdge(ei); SFX.del(); sparks(p.x, p.y, '#ffd76a', 6, 2); refresh(); }
});
canvas.addEventListener('pointermove', e => { if (!drag) return; const p = worldAt(e); if (p) { drag.moved = true; updateGhost(p); } });
function endDrag(e) {
  if (!drag) return; const p = worldAt(e); ghost.visible = false; lenTag.hidden = true;
  if (p && drag.moved) { const s = snapEnd(drag.from, p);
    if (s.ok) { let to = s.node; if (to < 0) { design.nodes.push({ x: s.x, y: s.y }); to = design.nodes.length - 1; }
      if (addEdge(drag.from, to, tool)) { const L = edgeLen(design.edges[design.edges.length - 1]); tool === 'thread' ? SFX.twang(L) : SFX.knock(); sparks(s.x, s.y, '#ffd76a', 5, 1.5); }
      else if (s.node < 0) { design.nodes.pop(); } } }
  drag = null; refresh();
}
canvas.addEventListener('pointerup', endDrag); canvas.addEventListener('pointercancel', () => { drag = null; ghost.visible = false; lenTag.hidden = true; });
function updateGhost(p) {
  const s = snapEnd(drag.from, p), a = design.nodes[drag.from]; ghost.visible = true;
  const mat = s.ok ? M.ghost : M.bad; ghostLine.material = ghostPlank.material = ghostEnd.material = mat;
  const L = Math.hypot(s.x - a.x, s.y - a.y);
  ghostLine.visible = tool === 'thread'; ghostPlank.visible = tool === 'plank';
  placeSeg(ghostLine, a.x, a.y, s.x, s.y, DEPTH / 2 - .04); ghostLine.scale.set(L, .05, .05);
  ghostPlank.position.set((a.x + s.x) / 2, (a.y + s.y) / 2, 0); ghostPlank.rotation.set(0, 0, Math.atan2(s.y - a.y, s.x - a.x)); ghostPlank.scale.set(L, 1, 1);
  ghostEnd.position.set(s.x, s.y, DEPTH / 2);
  // ملصق الطول قرب الإصبع
  const v = new THREE.Vector3(s.x, s.y + .5, DEPTH / 2).project(cam); lenTag.hidden = false; lenTag.style.left = ((v.x + 1) / 2 * innerWidth) + 'px'; lenTag.style.top = ((1 - v.y) / 2 * innerHeight) + 'px';
  lenTag.textContent = L.toFixed(1) + ' م'; lenTag.classList.toggle('bad', !s.ok);
}

// ================= الواجهة =================
function refresh() {
  const u = usage(Lv, design); $('#thr b').textContent = (Lv.budget ? u.thread.toFixed(1) + '/' + Lv.budget : u.thread.toFixed(1)) + 'م';
  $('#thr').classList.toggle('low', !!Lv.budget && u.thread > Lv.budget * .85);
  $('#tPlank').classList.toggle('on', tool === 'plank'); $('#tThread').classList.toggle('on', tool === 'thread');
  $('#go').hidden = mode !== 'edit'; $('#stop').hidden = mode === 'edit'; $('#wipe').hidden = mode !== 'edit'; $('#hint').hidden = mode === 'run'; $('#tools').classList.toggle('off', mode !== 'edit');
  if (mode === 'edit') syncBridge(design.nodes, design.edges);
  save.designs[LV] = design; persist(); autoGo();
}
// قاعدة «الفوز لحاله»: لما الألواح توصل السطحين والتصميم يثبت ١.٥ ثانية، بنجرّبه بالسرّ بنفس الفيزياء (حتمية)؛ إذا بيعدّي العربة بتنطلق لحالها.
// التصميم الناقص ما بينهار بنص البنا؛ زر ▶ باقي لتجربة أي تصميم بإيدك (وبيضوي بعد ٥ ثواني وقوف)
let autoT = 0, lastRun = '';
const sig = () => JSON.stringify([design.nodes, design.edges]);
function autoGo() { clearTimeout(autoT); if (mode !== 'edit') return; autoT = setTimeout(() => {
  if (mode !== 'edit' || drag || !$('#cover').hidden || !deckDone() || sig() === lastRun) return;
  const s0 = sig(), W = createWorld(Lv, design); let n = 0;
  const chunk = () => { // التجربة السرّية على دفعات صغيرة حتى ما تعلّق الشاشة؛ أي تعديل بيلغيها
    if (mode !== 'edit' || drag || !$('#cover').hidden || sig() !== s0) return;
    for (let k = 0; k < 90 && !W.over && n < 3000; k++, n++) step(W, 1 / 60, 24);
    if (!W.over && n < 3000) autoT = setTimeout(chunk, 0); else if (W.win) launch(); };
  chunk(); }, 1500); }
function loadLevel(i, keep) {
  LV = i; Lv = LEVELS[i]; mode = 'edit'; simW = null; result = null; lastRun = ''; buildWorld(Lv);
  design = keep && save.designs[i] && save.designs[i].nodes.length >= Lv.anchors.length ? JSON.parse(JSON.stringify(save.designs[i])) : anchorsDesign(Lv);
  bridgeG.clear(); edgeObjs.length = 0; nodeObjs.length = 0; cartsG.clear(); Lv.carts.forEach(c => cartsG.add(makeCart(c.kind)));
  syncCarts(); layout(); refresh(); $('#lvN').textContent = (i + 1) + '/' + LEVELS.length;
  const goal = Lv.carts.length > 1 ? '🛒⬅️➡️🛒' : (Lv.carts[0].kind === 'generator' ? '⚡🛒 ➡️' : '🛒 ➡️');
  card(`<h2>${Lv.name}</h2>${i === 0 ? '<div class="story">زيرو قطع جسور السوق، وكابل سيلك لينك متدلّي فوق الأسطح: شدّ خيطك الذكي وعدّي البضاعة</div>' : ''}<div class="goalrow">${goal}</div>
    <div class="chips">${i === 0 ? '<span class="chip">👆 اسحب من حلقة لحلقة</span><span class="chip">🪵 لوح = أرض للعربة</span><span class="chip">🧵 خيط ذكي = بيشدّ لفوق</span>' : ''}${Lv.wind ? '<span class="chip">🌬️ ريح بتهزّ الجسر</span>' : ''}${Lv.budget ? `<span class="chip">🧵 عندك ${Lv.budget} م خيط بس</span>` : ''}<span class="chip">⭐ ≤ ${Lv.par} م خيط</span><span class="chip">💡 علقت؟ كل كبسة = خطوة</span></div>
    <button class="cta" id="ok">يلا</button>`);
  $('#ok').onclick = () => { audio(); SFX.click(); hideCover(); autoGo(); };
}
function launch() {
  if (mode !== 'edit') return;
  if (!design.edges.some(e => e.type === 'plank')) { toast('🪵 ارسم ألواح من السطح للسطح أول', ''); return; }
  clearTimeout(autoT); lastRun = sig(); mode = 'run'; simW = createWorld(Lv, design); simT = 0; stressMax = 0; lastBroke = 0; SFX.go(); refresh();
}
function stopRun() { mode = 'edit'; simW = null; syncCarts(); refresh(); }
let lastBroke = 0;
function finish() {
  mode = 'done'; const W = simW, u = usage(Lv, design); W.endT = W.t;
  const st = W.win ? (u.thread <= Lv.par + .05 ? 3 : u.thread <= Lv.par * 1.35 ? 2 : 1) : 0;
  const last = LV === LEVELS.length - 1;
  if (st) { save.stars[LV] = Math.max(save.stars[LV] || 0, st); if (!save.best[LV] || u.thread < save.best[LV]) save.best[LV] = +u.thread.toFixed(1); persist(); SFX.win(); if (last) notifyDone(); } else SFX.crash();
  const why = W.win ? '' : W.stuck ? '🐢 العربة علقت: الجسر مايل كتير' : (W.broke[0] ? (W.broke[0].e.type === 'thread' ? '🧵 انقطع الخيط الذكي: انشدّ أكتر من طاقته' : '🪵 انكسر لوح: ما في شي شايله') : '💥 وقعت العربة');
  const pct = Math.round(Math.min(1.5, W.maxRatio) * 100);
  setTimeout(() => {
    card(`<h2>${W.win ? (st === 3 ? 'مهندس حلبي!' : 'عبرت العربة!') : 'انهار الجسر!'}</h2>
      ${st ? `<div class="stars">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</div>` : `<div class="why">${why}</div>`}
      <div class="chips"><span class="chip">🧵 ${u.thread.toFixed(1)} م</span><span class="chip ${pct > 85 ? 'hot' : ''}">💪 أقصى شد ${pct}%</span>${save.best[LV] ? `<span class="chip">🏅 أفضل تصميم إلك ${save.best[LV]} م</span>` : ''}</div>
      <div class="fact">${Lv.fact}</div>
      ${st && last ? '<div class="reward"><small>🎁 مكافأة</small><b>بكرة الخيط الذكي</b><span>«بتشدّ كل شي… إذا عرفت من وين»</span></div>' : ''}
      <div class="btns">${st ? '' : '<button class="cta hintb" id="hintC">💡 ساعدني</button>'}<button class="cta ${st ? 'alt' : ''}" id="edit">🔧 عدّل التصميم</button>${st ? (last ? '<button class="cta next" id="map">التالي</button>' : '<button class="cta next" id="next">التالي</button>') : ''}</div>`);
    $('#edit').onclick = () => { SFX.click(); hideCover(); stopRun(); };
    if ($('#hintC')) $('#hintC').onclick = () => { SFX.click(); hint(); };
    if ($('#next')) $('#next').onclick = () => { SFX.click(); loadLevel(LV + 1, true); };
    if ($('#map')) $('#map').onclick = () => goBack(true);
  }, W.win ? 700 : 1500);
}
function notifyDone() { const tot = Math.max(1, Math.round(save.stars.reduce((a, b) => a + (b || 0), 0) / LEVELS.length)); localStorage.setItem('aleppo.bridge.stars', String(tot)); if (EMBED) try { parent.postMessage({ type: 'radaa:done', stars: tot, game: 'aleppo', mission: 9, governorate: 'aleppo' }, '*'); } catch (e) { } }
// من عالم حلب: زر الفوز الأخير بيرجّع للعالم والعلامة الجاية بتلمع؛ بس لما تخلص الألعاب الأربعة بيرجع للخريطة (بطاقات الاكتشاف + تحرير حلب)
// كل ألعاب حلب الأربعة انحسبت؟ (حفظ الخريطة: m بالترتيب + ex اللي انربح جوّا العالم)
function aleppoAllDone() { try { const pv = JSON.parse(localStorage.getItem('radaa.map.v1')).prov['SYR-HL'], a = (pv.m || []).slice(); for (const i in (pv.ex || {})) a[+i] = 1; return [0, 1, 2, 3].every(i => a[i] != null); } catch (e) { return false; } }
function goBack(final) { if (!EMBED || (sessionStorage.getItem('aleppo.fromWorld') && !(final && aleppoAllDone()))) { location.href = '../index.html'; return; } try { parent.postMessage({ type: 'radaa:back', game: 'aleppo', governorate: 'aleppo' }, '*'); } catch (e) { } }
let toastT = 0; function toast(tx, cls = '') { const el = $('#toast'); el.textContent = tx; el.className = cls; el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; clearTimeout(toastT); toastT = setTimeout(() => el.hidden = true, 2200); }
function hideCover() { $('#cover').hidden = true; }
function card(html) { $('#card').innerHTML = html; $('#cover').hidden = false; fitCard($('#card')); }
function levelMenu() { if (mode === 'run') return; card(`<h2>الإنقاذ بالخيط</h2><div class="lvgrid">${LEVELS.map((l, i) => `<button data-i="${i}">${i + 1}<small>${'★'.repeat(save.stars[i] || 0) || '·'}</small></button>`).join('')}</div><button class="cta alt" id="cl">✕</button>`);
  document.querySelectorAll('.lvgrid button').forEach(b => b.onclick = () => { SFX.click(); loadLevel(+b.dataset.i, true); }); $('#cl').onclick = () => hideCover(); }

$('#tPlank').onclick = () => { audio(); tool = 'plank'; SFX.click(); refresh(); };
$('#tThread').onclick = () => { audio(); tool = 'thread'; SFX.click(); refresh(); };
$('#go').onclick = () => { audio(); launch(); };
$('#stop').onclick = () => { SFX.click(); stopRun(); };
$('#wipe').onclick = () => { SFX.del(); design = anchorsDesign(Lv); refresh(); };
$('#hint').onclick = () => { SFX.click(); hint(); };
$('#lvl').onclick = () => { audio(); SFX.click(); levelMenu(); };
$('#back').onclick = () => goBack();
$('#snd').onclick = () => { audio(); soundOn = !soundOn; $('#snd').textContent = soundOn ? '🔊' : '🔇'; };

// 💡 زر التلميح: كل كبسة خطوة وحدة نحو حلّ مجرّب بالفيزياء نفسها (levels.js sol).
// أول شي بيشيل قطعة مو بمحلها، وبعدين بيحط القطعة الجاية وبيشرح ليش.
function solEdges() { const S = Lv.sol, out = []; if (!S) return out; const xs = Array.from({ length: S.deck + 1 }, (_, i) => Lv.gap * i / S.deck);
  for (let i = 0; i < S.deck; i++) out.push({ p: [xs[i], 0, xs[i + 1], 0], type: 'plank' });
  S.thr.forEach(t => out.push({ p: t, type: 'thread' })); return out; }
const near = (a, b) => Math.abs(a - b) < .01;
function sameEdge(e, s) { const A = design.nodes[e.a], B = design.nodes[e.b], [x1, y1, x2, y2] = s.p; return e.type === s.type && ((near(A.x, x1) && near(A.y, y1) && near(B.x, x2) && near(B.y, y2)) || (near(A.x, x2) && near(A.y, y2) && near(B.x, x1) && near(B.y, y1))); }
function nodeAt(x, y) { let i = design.nodes.findIndex(n => near(n.x, x) && near(n.y, y)); if (i < 0) { design.nodes.push({ x, y }); i = design.nodes.length - 1; } return i; }
function hintWhy(s) { const [x1, y1, x2, y2] = s.p;
  if (s.type === 'plank') return '🪵 كمّل الأرض: لوح ورا لوح من السطح للسطح';
  const lo = Math.min(y1, y2) < -.1, top = Math.max(y1, y2), vert = near(x1, x2);
  if (lo) return '🌬️ خيط لتحت: بيمسك الجسر لا تهزّه الريح';
  if (vert) return '🧵 خيط عمودي: أقل شد، بيشيل نص الأرض';
  if (top > 5) return '🧵 خيط للنقطة العالية: كل ما كان أعمَد، كل ما شدّه أقل';
  return '🧵 خيط من الأرض لفوق: بيشيل الوزن وبيوزّعه'; }
let hints = 0;
function hint() {
  if (mode === 'run') return; if (mode === 'done') { hideCover(); stopRun(); }
  audio(); hints++; const sol = solEdges();
  const bad = design.edges.findIndex(e => !sol.some(s => sameEdge(e, s)));
  if (bad >= 0) { const e = design.edges[bad], A = design.nodes[e.a], B = design.nodes[e.b]; sparks((A.x + B.x) / 2, (A.y + B.y) / 2, '#ff5a4a', 10, 2); SFX.del(); deleteEdge(bad); toast('❌ هالقطعة مو بمحلها: شلتها', ''); refresh(); return; }
  const miss = sol.find(s => !design.edges.some(e => sameEdge(e, s)));
  if (!miss) { toast('✅ الجسر جاهز! اكبس ▶ انطلق', 'good'); $('#go').classList.remove('rhint'); void $('#go').offsetWidth; $('#go').classList.add('rhint'); return; }
  const [x1, y1, x2, y2] = miss.p, a = nodeAt(x1, y1), b = nodeAt(x2, y2);
  design.edges.push({ a, b, type: miss.type }); tool = miss.type;
  miss.type === 'thread' ? SFX.twang(Math.hypot(x2 - x1, y2 - y1)) : SFX.knock();
  sparks(x1, y1, '#ffd76a', 8, 1.5); sparks(x2, y2, '#ffd76a', 8, 1.5); pulse.position.set(x2, y2, DEPTH / 2 + .02); pulseT = 0;
  toast(hintWhy(miss), 'info'); refresh();
}
// ضو بينبض بعد ٥ ثواني وقوف: حلقة البداية، أو زر الخيط، أو زر الانطلاق
const pulse = new THREE.Mesh(new THREE.RingGeometry(.3, .45, 28), new THREE.MeshBasicMaterial({ color: '#ffd76a', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); scene.add(pulse); let pulseT = 9;
function deckDone() { // في أرضية ألواح موصولة من السطح الأيسر للأيمن؟
  const adj = new Map(); design.edges.forEach(e => { if (e.type !== 'plank') return; (adj.get(e.a) || adj.set(e.a, []).get(e.a)).push(e.b); (adj.get(e.b) || adj.set(e.b, []).get(e.b)).push(e.a); });
  const s = design.nodes.findIndex(n => n.fixed && n.x === 0 && n.y === 0), t = design.nodes.findIndex(n => n.fixed && n.x === Lv.gap && n.y === 0), seen = new Set([s]), q = [s];
  while (q.length) { const v = q.shift(); if (v === t) return true; (adj.get(v) || []).forEach(w => { if (!seen.has(w)) { seen.add(w); q.push(w); } }); } return false;
}
idleHint(() => {
  if (!$('#cover').hidden) return firstVisible('#card .cta:not(.alt)') || firstVisible('#card .cta');
  if (mode !== 'edit') return null;
  if (!deckDone()) { if (tool !== 'plank') return $('#tPlank'); const ends = design.nodes.map((n, i) => i).filter(i => design.nodes[i].y === 0 && design.nodes[i].x < Lv.gap); const far = ends.reduce((b, i) => design.nodes[i].x > design.nodes[b].x && (design.nodes[i].fixed || design.edges.some(e => e.type === 'plank' && (e.a === i || e.b === i))) ? i : b, ends[0]); const n = design.nodes[far]; return () => { pulse.position.set(n.x, n.y, DEPTH / 2 + .02); pulseT = 0; }; }
  if (!design.edges.some(e => e.type === 'thread')) { if (tool !== 'thread') return $('#tThread'); const a = design.nodes.find(n => n.fixed && n.y > .5); return a ? () => { pulse.position.set(a.x, a.y, DEPTH / 2 + .02); pulseT = 0; } : null; }
  return idleN++ % 2 ? $('#hint') : $('#go');
});
let idleN = 0;

// ================= الحلقة =================
let last = performance.now(), T = 0, creakT = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; T += dt;
  if (mode === 'run' && simW) {
    step(simW, 1 / 60, 24); if (dt > .025) step(simW, 1 / 60, 24); // نفس سرعة الزمن الحقيقي على الأجهزة البطيئة
    while (lastBroke < simW.broke.length) onBreak(simW.broke[lastBroke++].e);
    const mx = simW.E.reduce((m, e) => e.type !== 'cart' && !e.broken ? Math.max(m, e.ratio || 0) : m, 0); creakT -= dt; if (mx > .7 && creakT <= 0) { SFX.creak(); creakT = .35 - mx * .2; }
    syncBridge(simW.P, simW.E); syncCarts();
    if (simW.over) finish();
  } else if (mode === 'done' && simW && !simW.win && simW.t < simW.endT + 4) { simW.post = true; step(simW, 1 / 60, 24); syncBridge(simW.P, simW.E); syncCarts(); }
  if (Lv && Lv.wind && mode !== 'edit') { /* حركة الريح مرئية عبر الجسر نفسه */ }
  pulseT += dt; pulse.material.opacity = pulseT < 1.3 ? Math.sin(pulseT / 1.3 * Math.PI) * .9 : 0; pulse.scale.setScalar(1 + pulseT * .8);
  for (let i = fx.length - 1; i >= 0; i--) { const s = fx[i], u = s.userData; u.life -= dt; u.v.y -= 9 * dt; s.position.addScaledVector(u.v, dt); s.material.opacity = Math.max(0, u.life / .7); if (u.life <= 0) { fxG.remove(s); fx.splice(i, 1); } }
  shake = Math.max(0, shake - dt); const sh = shake * shake * .6;
  cam.position.lerp(camGoal.pos, 1 - Math.pow(.02, dt)); camLook.lerp(camGoal.look, 1 - Math.pow(.02, dt));
  cam.position.x += (Math.random() - .5) * sh; cam.position.y += (Math.random() - .5) * sh; cam.lookAt(camLook);
  composer.render(); requestAnimationFrame(frame);
}

addEventListener('resize', () => { clearTimeout(window.__rz); window.__rz = setTimeout(layout, 120); });
layout();
loadLevel(Math.min(LEVELS.length - 1, save.stars.filter(Boolean).length), true);
cam.position.copy(camGoal.pos).add(new THREE.Vector3(0, 3, 6)); camLook.copy(camGoal.look);
$('#loading').hidden = true; requestAnimationFrame(frame); window.ready = true;
window.__bridge = { scr: (x, y) => { const v = new THREE.Vector3(x, y, DEPTH / 2 - .02).project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, snap: () => { cam.position.copy(camGoal.pos); camLook.copy(camGoal.look); cam.lookAt(camLook); }, load: loadLevel, hint, design: () => design, setDesign: d => { design = d; refresh(); }, launch, stop: stopRun, st: () => simW && { t: simW.t, over: simW.over, win: simW.win, broke: simW.broke.length, max: simW.maxRatio }, start: hideCover };
setInterval(async () => { try { const r = await fetch('../siege/version.txt?' + Date.now(), { cache: 'no-store' }); const v = (await r.text()).trim(); if (!window.__ver) window.__ver = v; else if (v !== window.__ver && mode !== 'run') location.reload(); } catch (e) { } }, 60000);
