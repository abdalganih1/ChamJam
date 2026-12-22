// سباق السوق: عقلك ضد الخوارزمية — ارسم طريقك بإصبعك في سوق المدينة بحلب، وروبوت زيرو يبحث بخوارزمية حقيقية، ثم يتسابق الطريقان
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LEVELS } from './levels.js';
import { fitCard, idleHint, firstVisible } from '../siege/src/ux.js';
import { bfs, dijkstra, astar, greedy, tour, find, pathCost, passable, cost } from './algo.js';

const $ = s => document.querySelector(s);
const EMBED = window.parent !== window;
const SAVE_KEY = 'aleppo.souk';
const save = (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || { stars: [] }; } catch (e) { return { stars: [] }; } })();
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
  if (!AC || !soundOn) return; const t = AC.currentTime + t0, n = AC.sampleRate * d, b = AC.createBuffer(1, n, AC.sampleRate), a = b.getChannelData(0);
  for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q; g.gain.value = v;
  s.connect(fl); fl.connect(g); g.connect(master); s.start(t);
}
const SFX = {
  pick: () => { tone(660, .12, 'triangle', .12); },
  pluck: (k = 0) => { const f = [196, 220, 233, 262, 294, 311][k % 6]; tone(f * 2, .5, 'triangle', .18); tone(f * 4, .25, 'sine', .06); },
  zap: () => { noise(.5, .5, 3000, 0, .6); tone(90, .45, 'sawtooth', .22, 0, .4); tone(1400, .15, 'square', .08, .05, .3); noise(.25, .4, 6000, .25, .8); },
  leak: () => { noise(.25, .3, 4500, 0, 2); tone(420, .2, 'square', .07, 0, .5); },
  tape: () => { noise(.35, .3, 1200, 0, .5); tone(300, .08, 'triangle', .1, .3); },
  hum: () => { tone(110, .9, 'sawtooth', .07); tone(220, .9, 'sine', .08); },
  win: () => { [294, 311, 370, 392, 440, 466, 587].forEach((f, i) => tone(f, .35, 'triangle', .14, i * .09)); tone(587, 1.2, 'sine', .1, .65); },
  grumble: () => { tone(130, .35, 'sawtooth', .1, 0, 1.4); tone(110, .4, 'sawtooth', .08, .25, .7); },
  bell: () => { tone(1320, .9, 'sine', .15); tone(1980, .5, 'sine', .06); },
  alert: () => { tone(880, .1, 'square', .08); tone(880, .1, 'square', .08, .15); },
  click: () => tone(520, .06, 'triangle', .1)
};
// تسجيلات حقيقية فوق الأصوات المركّبة (radaa-audio.js)
if (self.RADAA_SFX) RADAA_SFX.map(SFX, { pick: ['plug', { vol: .7 }], zap: ['spark', { vol: .75 }], leak: ['zap', { vol: .5 }], tape: ['rip', { vol: .7 }], bell: ['bell', { vol: .8 }], click: ['tap', { vol: .6 }], win: ['done', { vol: .55, keep: 1 }] });

// ================= المحرك =================

// ================= المحرك =================
const canvas = $('#cv');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .92;
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#0d0a12'); scene.fog = new THREE.Fog('#0d0a12', 30, 70);
const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
const cam = new THREE.PerspectiveCamera(36, 1, .1, 200);
const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, cam));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .5, .45, .88); composer.addPass(bloom); composer.addPass(new OutputPass());
scene.add(new THREE.HemisphereLight('#ffd9a8', '#1a1420', .5));
const key = new THREE.DirectionalLight('#ffe2b8', 1.4); key.position.set(-5, 14, 7); key.castShadow = true;
key.shadow.mapSize.set(1536, 1536); Object.assign(key.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 }); key.shadow.bias = -.0005; scene.add(key);

function ctex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t; }
function labelTex(txt, fg = '#fff', bg = null, size = 128, font = '900 84px CairoLocal, Cairo, "Noto Color Emoji", sans-serif') { return ctex(size, size, (g, w, h) => { if (bg) { g.fillStyle = bg; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 4, 0, 7); g.fill(); } g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 6); }); }
const sparkTex = ctex(64, 64, (g, w) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.3, '#ffe9a0'); r.addColorStop(1, 'rgba(255,200,80,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
// حجر حلبي أبلق للجدران، وبلاط للأرض
const ablaq = ctex(128, 256, (g, w, h) => { for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#4a3f3a' : '#d8c3a0'; g.fillRect(0, i * h / 4, w, h / 4); } for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .12})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } g.strokeStyle = 'rgba(0,0,0,.25)'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke(); const o = i % 2 ? w / 2 : 0; g.beginPath(); g.moveTo(o, i * h / 4); g.lineTo(o, (i + 1) * h / 4); g.stroke(); } });
const floorTex = ctex(256, 256, (g, w, h) => { g.fillStyle = '#6b5a48'; g.fillRect(0, 0, w, h); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = `hsl(30,${18 + Math.random() * 8}%,${30 + Math.random() * 8}%)`; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); } }, [8, 8]);
const M = {
  wall: new THREE.MeshStandardMaterial({ map: ablaq, roughness: .9 }),
  top: new THREE.MeshStandardMaterial({ color: '#6e5a46', roughness: 1 }),
  floor: new THREE.MeshStandardMaterial({ map: floorTex, roughness: .95 }),
  alley: new THREE.MeshStandardMaterial({ color: '#a8875e', roughness: .9 }),
  me: new THREE.MeshStandardMaterial({ color: '#3ff0ff', emissive: '#18c8ff', emissiveIntensity: 1.6 }),
  bot: new THREE.MeshStandardMaterial({ color: '#ff4a3a', emissive: '#ff2a1a', emissiveIntensity: 1.6 }),
  brass: new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: .85, roughness: .3 })
};

// ================= الشبكة والمشهد =================
let PORTRAIT = false, G = [], W = 0, H = 0;
const cx = x => x - (W - 1) / 2, cz = y => y - (H - 1) / 2;
const world = new THREE.Group(); scene.add(world);
const pathG = new THREE.Group(); scene.add(pathG);
const botG = new THREE.Group(); scene.add(botG);
let flood = null, crowd = [], lamps = [];
const AWN = ['#b3141b', '#1d6b4a', '#d9a441', '#2a4a8a', '#7a2a6a'];
const SHOPS = { G: '🛍️', '1': '🧵', '2': '🌶️', '3': '🧴', '4': '🥜' };
function transpose(m) { return m[0].split('').map((_, x) => m.map(r => r[x]).join('')); }
function buildWorld() {
  world.clear(); crowd = []; lamps = [];
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(W + 30, H + 30), M.floor); ground.rotation.x = -Math.PI / 2; ground.position.y = -.01; ground.receiveShadow = true; world.add(ground);
  const walls = [], alleys = [];
  G.forEach((r, y) => [...r].forEach((c, x) => (c === '#' ? walls : alleys).push([x, y])));
  const wIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .95, 1), [M.wall, M.wall, M.top, M.top, M.wall, M.wall], walls.length), m4 = new THREE.Matrix4();
  walls.forEach(([x, y], i) => { m4.makeTranslation(cx(x), .475, cz(y)); wIM.setMatrixAt(i, m4); }); wIM.castShadow = wIM.receiveShadow = true; world.add(wIM);
  const aIM = new THREE.InstancedMesh(new THREE.BoxGeometry(.98, .04, .98), M.alley, alleys.length);
  alleys.forEach(([x, y], i) => { m4.makeTranslation(cx(x), .02, cz(y)); aIM.setMatrixAt(i, m4); }); aIM.receiveShadow = true; world.add(aIM);
  // مظلات قماش ملونة فوق بعض الدكاكين (حواف الجدران المطلة على الزقاق)
  walls.forEach(([x, y], i) => { const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => passable(G, x + dx, y + dy)); if (!open || (x * 7 + y * 13) % 3) return;
    const a = new THREE.Mesh(new THREE.BoxGeometry(.9, .04, .42), new THREE.MeshStandardMaterial({ color: AWN[(x + y) % AWN.length], roughness: .8 })); a.position.set(cx(x) + open[0] * .62, .8, cz(y) + open[1] * .62); a.rotation.set(open[1] * -.35, 0, open[0] * .35); if (open[0]) a.rotation.y = Math.PI / 2, a.rotation.x = 0, a.rotation.z = open[0] * .35; world.add(a); });
  // أقواس حجرية تعبر بعض الأزقة (سوق مسقوف)
  alleys.forEach(([x, y]) => { if ((x * 5 + y * 3) % 7) return; const hz = passable(G, x - 1, y) && passable(G, x + 1, y) && !passable(G, x, y - 1) && !passable(G, x, y + 1); const vt = passable(G, x, y - 1) && passable(G, x, y + 1) && !passable(G, x - 1, y) && !passable(G, x + 1, y); if (!hz && !vt) return;
    const arch = new THREE.Mesh(new THREE.TorusGeometry(.5, .07, 6, 16, Math.PI), M.wall); arch.position.set(cx(x), .95, cz(y)); arch.rotation.y = hz ? Math.PI / 2 : 0; arch.scale.y = .6; world.add(arch);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), new THREE.MeshStandardMaterial({ color: '#ffcf7a', emissive: '#ffae3a', emissiveIntensity: 3 })); lamp.position.set(cx(x), .95, cz(y)); world.add(lamp); lamps.push(lamp); });
  // الزحمة: ناس صغار يتمايلون
  const pal = ['#c0392b', '#2e86c1', '#f4d03f', '#27ae60', '#8e44ad', '#e67e22', '#ecf0f1'];
  alleys.forEach(([x, y]) => { if (G[y][x] !== 'c') return; const tint = new THREE.Mesh(new THREE.BoxGeometry(.98, .05, .98), new THREE.MeshStandardMaterial({ color: '#ff8a3a', transparent: true, opacity: .25, emissive: '#ff6a1a', emissiveIntensity: .4 })); tint.position.set(cx(x), .045, cz(y)); world.add(tint);
    for (let k = 0; k < 3; k++) { const p = new THREE.Group(); const b = new THREE.Mesh(new THREE.CapsuleGeometry(.09, .22, 4, 8), new THREE.MeshStandardMaterial({ color: pal[(x * 3 + y + k) % pal.length], roughness: .7 })); b.position.y = .22; p.add(b); const hd = new THREE.Mesh(new THREE.SphereGeometry(.075, 10, 8), new THREE.MeshStandardMaterial({ color: '#d9a57a' })); hd.position.y = .44; p.add(hd); p.position.set(cx(x) + (k - 1) * .27, .04, cz(y) + ((k * 37) % 5 - 2) * .1); p.castShadow = true; world.add(p); crowd.push({ p, ph: x + y * 2 + k }); } });
  // الخان والدكاكين
  const [sx, sy] = find(G, 'S')[0];
  const khan = new THREE.Group(); khan.position.set(cx(sx), 0, cz(sy)); world.add(khan);
  for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.22, .14, .22), new THREE.MeshStandardMaterial({ color: '#8a8a3a', roughness: .8 })); b.position.set((i % 3 - 1) * .24, .09 + Math.floor(i / 3) * .15, -.3); khan.add(b); }
  const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex('🧼', '#fff', '#1d6b4a'), depthTest: false })); sign.position.y = 1.5; sign.scale.setScalar(.8); sign.renderOrder = 20; khan.add(sign);
  Object.keys(SHOPS).forEach(ch => find(G, ch).forEach(([x, y]) => { const g = new THREE.Group(); g.position.set(cx(x), 0, cz(y)); world.add(g);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .05, 24), new THREE.MeshStandardMaterial({ color: '#ffd76a', emissive: '#ffb020', emissiveIntensity: 1.2, transparent: true, opacity: .8 })); disc.position.y = .06; g.add(disc);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex(SHOPS[ch], '#fff', '#b3141b'), depthTest: false })); sp.position.y = 1.5; sp.scale.setScalar(.8); sp.renderOrder = 20; g.add(sp); g.userData = { ch, disc }; shopsG.push(g); }));
  // طبقة موجة البحث
  flood = new THREE.InstancedMesh(new THREE.BoxGeometry(.9, .03, .9), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending }), W * H); flood.setColorAt(0, new THREE.Color('#fff')); flood.count = 0; flood.position.y = .07; world.add(flood);
}
let shopsG = [];

// ================= الحالة =================
let LV = 0, Lv = null, me = [], S0 = null, goal = null, shops = [], phase = 'intro', robot = null, opt = null, raceT = 0, floodT = 0, tokMe = null, tokBot = null, result = null;
const ALGO_NAME = { bfs: 'بحث بالعرض BFS', greedy: 'الجشع (بالشم)', tour: 'أقرب دكانة أولاً' };
function loadLevel(i) {
  LV = i; Lv = LEVELS[i]; G = PORTRAIT ? transpose(Lv.map) : Lv.map.slice(); H = G.length; W = G[0].length; shopsG = [];
  buildWorld(); S0 = find(G, 'S')[0]; goal = find(G, 'G')[0] || null; shops = ['1', '2', '3', '4'].flatMap(c => find(G, c));
  me = [S0]; phase = 'draw'; result = null; pathG.clear(); botG.clear(); flood.count = 0; drawMe();
  if (Lv.algo === 'bfs') robot = bfs(G, S0, goal); else if (Lv.algo === 'greedy') robot = greedy(G, S0, goal); else robot = tour(G, S0, shops, true);
  opt = Lv.algo === 'tour' ? tour(G, S0, shops, false) : dijkstra(G, S0, goal);
  tokMe = token(M.me, S0, .2); tokBot = token(M.bot, S0, -.2); tokBot.visible = false;
  $('#lvN').textContent = (i + 1) + '/' + LEVELS.length; hud(); fitCamera(); layoutBtns();
  card(`<h2>${Lv.name}</h2>${i === 0 ? '<div class="story">روبوت زيرو بيسابقك ع زواريب السوق لحتى يوصل قبلك لكابل سيلك لينك</div>' : ''}<div class="chips">${i === 0 ? '<span class="chip">✍️ ارسم طريقك بإصبعك من 🧼 للدكانة 🛍️</span><span class="chip">🤖 الروبوت رح يدوّر بخوارزمية</span>' : ''}${G.some(r => r.includes('c')) ? '<span class="chip">👥 الزحمة أبطأ 4 مرات</span>' : ''}${shops.length ? '<span class="chip">🏪 مرّ على الدكاكين الأربعة بأي ترتيب</span>' : ''}</div><div class="vs"><span class="me">🧠 إنت</span><b>ضد</b><span class="bot">🤖 ${ALGO_NAME[Lv.algo]}</span></div><button class="cta" id="go">يلا</button>`);
  $('#go').onclick = () => { audio(); SFX.click(); hideCover(); toast('✍️ ارسم من 🧼', 'info'); };
}
function token(mat, [x, y], off) { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.SphereGeometry(.2, 18, 14), mat); b.position.y = .3; b.castShadow = true; g.add(b); const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, color: mat.color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: .7 })); glow.scale.setScalar(1.1); glow.position.y = .3; g.add(glow); g.position.set(cx(x) + off, 0, cz(y) + off); g.userData.off = off; scene.add(g); scene.children.filter(c => c.userData.tok === mat).forEach(c => scene.remove(c)); g.userData.tok = mat; return g; }
function ribbon(group, path, mat, y, w) { group.clear(); for (let i = 1; i < path.length; i++) { const [ax, ay] = path[i - 1], [bx, by] = path[i]; const seg = new THREE.Mesh(new THREE.BoxGeometry(ax === bx ? w : 1 + w, .03, ay === by ? w : 1 + w), mat); seg.position.set((cx(ax) + cx(bx)) / 2, y, (cz(ay) + cz(by)) / 2); group.add(seg); } const dot = new THREE.Mesh(new THREE.CylinderGeometry(w * .9, w * .9, .04, 16), mat); const e = path[path.length - 1]; dot.position.set(cx(e[0]), y, cz(e[1])); group.add(dot); }
function drawMe() { ribbon(pathG, me, M.me, .09, .22); hud(); layoutBtns(); }
const done = () => shops.length ? shops.every(s => me.some(p => p[0] === s[0] && p[1] === s[1])) : (me.length > 1 && me[me.length - 1][0] === goal[0] && me[me.length - 1][1] === goal[1]);

// ================= الرسم بالإصبع =================
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
function cellAt(e) { ndc.set(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1); ray.setFromCamera(ndc, cam); const p = new THREE.Vector3(); if (!ray.ray.intersectPlane(plane, p)) return null; const x = Math.round(p.x + (W - 1) / 2), y = Math.round(p.z + (H - 1) / 2); return x >= 0 && y >= 0 && x < W && y < H ? [x, y] : null; }
let drawing = false;
const ptrs = new Map(); let orbit = null;
function orbitStart(e) { orbit = { x: e.clientX, y: e.clientY, yaw: ORB.yaw, pitch: ORB.pitch, id: e.pointerId }; try { canvas.setPointerCapture(e.pointerId); } catch (_) { } }
canvas.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, e); if (ptrs.size >= 2) { drawing = false; const a = [...ptrs.values()]; orbit = { x: (a[0].clientX + a[1].clientX) / 2, y: (a[0].clientY + a[1].clientY) / 2, yaw: ORB.yaw, pitch: ORB.pitch, two: true }; } }, true);
canvas.addEventListener('pointermove', e => { if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, e); if (!orbit) return;
  let x = e.clientX, y = e.clientY; if (orbit.two) { const a = [...ptrs.values()]; if (a.length < 2) return; x = (a[0].clientX + a[1].clientX) / 2; y = (a[0].clientY + a[1].clientY) / 2; } else if (e.pointerId !== orbit.id) return;
  ORB.yaw = orbit.yaw - (x - orbit.x) / innerWidth * Math.PI * 1.6; ORB.pitch = Math.max(.55, Math.min(1.45, orbit.pitch + (y - orbit.y) / innerHeight * 2.2)); fitCamera(); });
const endP = e => { ptrs.delete(e.pointerId); if (orbit && (orbit.two ? ptrs.size < 2 : e.pointerId === orbit.id)) orbit = null; };
canvas.addEventListener('pointerup', endP); canvas.addEventListener('pointercancel', endP);
$('#view').onclick = () => { SFX.click(); ORB.yaw = 0; ORB.pitch = 1.45; fitCamera(); };
canvas.addEventListener('pointerdown', e => { audio(); if (ptrs.size >= 2) return; if (!$('#cover').hidden) return; if (phase !== 'draw') return orbitStart(e); const c = cellAt(e); if (!c) return;
  const idx = me.findIndex(p => p[0] === c[0] && p[1] === c[1]);
  if (idx >= 0) { me = me.slice(0, idx + 1); drawing = true; canvas.setPointerCapture(e.pointerId); drawMe(); return; }
  const l = me[me.length - 1]; if (Math.abs(l[0] - c[0]) + Math.abs(l[1] - c[1]) <= 3) { drawing = true; canvas.setPointerCapture(e.pointerId); extend(c); } });
canvas.addEventListener('pointermove', e => { if (!drawing || orbit) return; const c = cellAt(e); if (c) extend(c); });
const stop = () => { const was = drawing; drawing = false; if (was && phase === 'draw' && done()) { clearTimeout(window.__ar); window.__ar = setTimeout(() => { if (phase === 'draw' && done() && !drawing) race(); }, 450); } }; canvas.addEventListener('pointerup', stop); canvas.addEventListener('pointercancel', stop);
function extend(c) {
  let guard = 0, changed = false;
  while (guard++ < 30) { const l = me[me.length - 1]; if (l[0] === c[0] && l[1] === c[1]) break;
    const prev = me[me.length - 2]; if (prev && prev[0] === c[0] && prev[1] === c[1]) { me.pop(); changed = true; tone(300, .04, 'triangle', .05); break; }
    if (!shops.length && goal && l[0] === goal[0] && l[1] === goal[1]) break;
    const dx = Math.sign(c[0] - l[0]), dy = Math.sign(c[1] - l[1]); const opts = Math.abs(c[0] - l[0]) >= Math.abs(c[1] - l[1]) ? [[dx, 0], [0, dy]] : [[0, dy], [dx, 0]];
    const st = opts.find(([a, b]) => (a || b) && passable(G, l[0] + a, l[1] + b)); if (!st) break;
    const n = [l[0] + st[0], l[1] + st[1]]; if (prev && prev[0] === n[0] && prev[1] === n[1]) { me.pop(); changed = true; continue; }
    me.push(n); changed = true; tone(420 + Math.min(40, me.length) * 12, .05, 'triangle', .06);
    const sh = shopsG.find(g => g.position.x === cx(n[0]) && g.position.z === cz(n[1])); if (sh) { SFX.bell(); sh.userData.disc.scale.setScalar(1.4); }
  }
  if (changed) drawMe();
  if (done() && phase === 'draw') { $('#race').classList.add('ready'); }
}

// ================= السباق =================
function race() {
  if (phase !== 'draw' || !done()) { toast(shops.length ? '🏪 لسا في دكاكين ما مرّيت عليها' : '✍️ وصّل طريقك للدكانة 🛍️', ''); return; }
  phase = 'search'; floodT = 0; botG.clear(); tokBot.visible = true; SFX.alert(); toast('🤖 الروبوت عم يفكّر…', 'info'); layoutBtns();
}
const STEP = .16; // ثانية لكل وحدة كلفة
function posAlong(path, t) { // t بالثواني → موقع على الطريق حسب الكلفة
  let acc = 0; for (let i = 1; i < path.length; i++) { const c = cost(G, path[i][0], path[i][1]) * STEP; if (t <= acc + c) { const k = (t - acc) / c; return [path[i - 1][0] + (path[i][0] - path[i - 1][0]) * k, path[i - 1][1] + (path[i][1] - path[i - 1][1]) * k, false]; } acc += c; }
  const e = path[path.length - 1]; return [e[0], e[1], true];
}
function finish() {
  phase = 'end';
  const mc = pathCost(G, me), rc = pathCost(G, robot.path), oc = pathCost(G, opt.path);
  const st = mc <= oc ? 3 : mc < rc ? 2 : 0;
  if (st) { save.stars[LV] = Math.max(save.stars[LV] || 0, st); persist(); SFX.win(); } else SFX.grumble();
  const last = LV === LEVELS.length - 1; if (st && last) notifyDone();
  const smart = Lv.algo === 'tour' ? '' : astar(G, S0, goal);
  setTimeout(() => {
    card(`<h2>${st ? (mc < rc ? '🧠 عقلك غلب الآلة!' : '🤝 قد الآلة!') : '🤖 الآلة أسرع'}</h2>${st ? `<div class="stars">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</div>` : ''}
    <div class="score"><div class="me"><small>إنت</small><b>${mc}</b></div><div class="bot"><small>الروبوت</small><b>${rc}</b><em>🔍 ${robot.order.length}</em></div></div>
    <p class="lesson">${Lv.lesson}</p>
    <div class="chips"><span class="chip">${Lv.fact}</span>${smart ? `<span class="chip">⭐ A* كان لقى ${pathCost(G, smart.path)} وفحص ${smart.order.length} بس</span>` : ''}${st < 3 ? `<span class="chip">🎯 الأقصر: ${oc}</span>` : ''}</div>
    ${st && last ? '<div class="reward"><small>🎁 مكافأة</small><b>خوارزمية السوق</b><span>«تعرف أقصر طريق… إذا عرفتَ إلى أين.»</span></div>' : ''}
    <div class="btns"><button class="cta alt" id="again">↺ مرة تانية</button>${st ? (last ? '<button class="cta next" id="map">التالي</button>' : '<button class="cta next" id="next">التالي</button>') : '<button class="cta" id="show">👀 وريني الأقصر</button>'}</div>`);
    $('#again').onclick = () => { SFX.click(); loadLevel(LV); hideCover(); };
    if ($('#next')) $('#next').onclick = () => { SFX.click(); loadLevel(LV + 1); };
    if ($('#map')) $('#map').onclick = () => goBack(true);
    if ($('#show')) $('#show').onclick = () => { SFX.click(); hideCover(); ribbon(botG, opt.path, new THREE.MeshBasicMaterial({ color: '#5fff9a', transparent: true, opacity: .8 }), .12, .14); phase = 'draw'; me = [S0]; drawMe(); toast('🟩 هاد الأقصر. جرّب ترسمه', 'good'); };
  }, 700);
}

// ================= الكاميرا والواجهة =================
let camGoal = { pos: new THREE.Vector3(0, 16, 8), look: new THREE.Vector3() }; const camLook = new THREE.Vector3();
// الكاميرا: من فوق افتراضياً، واسحب بإصبع على أي مكان فاضي (أو بإصبعين) لتدوّر اللوحة 3D
const ORB = { yaw: 0, pitch: 1.45 };
function fitCamera() {
  const w = innerWidth, h = innerHeight; cam.aspect = w / h; cam.fov = PORTRAIT ? 46 : 36; cam.updateProjectionMatrix();
  const pts = [[-W / 2, -H / 2], [W / 2, -H / 2], [-W / 2, H / 2], [W / 2, H / 2]].map(([x, z]) => new THREE.Vector3(x, 0, z)).concat([new THREE.Vector3(0, 1.6, -H / 2)]);
  const shortL = !PORTRAIT && h < 500, top = shortL ? 52 : 66, bot = shortL ? 10 : 76, yTop = 1 - 2 * top / h, yBot = -1 + 2 * bot / h, xm = 1 - 2 * 8 / w, dir = new THREE.Vector3(Math.sin(ORB.yaw) * Math.cos(ORB.pitch), Math.sin(ORB.pitch), Math.cos(ORB.yaw) * Math.cos(ORB.pitch)), look = new THREE.Vector3(), c = cam.clone();
  for (let d = 8; d < 90; d += .25) { c.position.copy(look).addScaledVector(dir, d); c.lookAt(look); c.updateMatrixWorld(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    pts.forEach(p => { const q = p.clone().project(c); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); });
    if (x1 - x0 <= 2 * xm && y1 - y0 <= yTop - yBot) { const halfH = Math.tan(c.fov * Math.PI / 360) * d, dy = (y0 + y1) / 2 - (yTop + yBot) / 2, upv = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1).multiplyScalar(dy * halfH); camGoal = { pos: c.position.clone().add(upv), look: look.clone().add(upv) }; return; } }
}
function layout() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setSize(w, h); bloom.resolution.set(w / 2, h / 2); const P = h > w * 1.05; if (P !== PORTRAIT || !Lv) { PORTRAIT = P; if (Lv) { const keep = phase; loadLevel(LV); if (keep !== 'intro') hideCover(); } } fitCamera(); }
function hud() { $('#mine b').textContent = pathCost(G, me); $('#bots b').textContent = phase === 'draw' || phase === 'intro' ? '?' : pathCost(G, robot.path); }
function layoutBtns() { $('#race').classList.toggle('ready', phase === 'draw' && done()); $('#race').disabled = phase !== 'draw'; $('#clear').disabled = phase !== 'draw'; }
let toastT = 0; function toast(tx, cls = '') { const el = $('#toast'); el.textContent = tx; el.className = cls; el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; clearTimeout(toastT); toastT = setTimeout(() => el.hidden = true, 1400); }
function hideCover() { $('#cover').hidden = true; }
function card(html) { $('#card').innerHTML = html; $('#cover').hidden = false; fitCard($('#card')); }
function levelMenu() { if (phase === 'search' || phase === 'race') return; card(`<h2>سباق السوق</h2><div class="lvgrid">${LEVELS.map((l, i) => `<button data-i="${i}">${i + 1}<small>${'★'.repeat(save.stars[i] || 0) || '·'}</small></button>`).join('')}</div><button class="cta alt" id="close">✕</button>`); $('#card').querySelectorAll('[data-i]').forEach(b => b.onclick = () => { SFX.click(); loadLevel(+b.dataset.i); }); $('#close').onclick = () => { SFX.click(); hideCover(); }; }
$('#lvl').onclick = () => { audio(); SFX.click(); levelMenu(); };
$('#back').onclick = () => goBack();
$('#snd').onclick = () => { audio(); soundOn = !soundOn; $('#snd').textContent = soundOn ? '🔊' : '🔇'; };
$('#clear').onclick = () => { SFX.click(); if (phase !== 'draw') return; me = [S0]; shopsG.forEach(g => g.userData.disc.scale.setScalar(1)); drawMe(); };
$('#race').onclick = () => { audio(); race(); };
$('#race').hidden = true; // السباق يبدأ لحاله أول ما يوصل طريقك
// ضو بينبض بعد 5 ثواني وقوف: الزر الجاي، أو الخانة الجاية على أقصر طريق، أو زر المسح إذا ضعت
const hintM = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, .05, 24), new THREE.MeshBasicMaterial({ color: '#ffd76a', transparent: true, opacity: 0, depthWrite: false })); scene.add(hintM); let hintT = 9;
idleHint(() => {
  if (!$('#cover').hidden) return firstVisible('#card .cta:not(.alt)') || firstVisible('#card .cta');
  if (phase !== 'draw' || !opt) return null;
  const onOpt = me.every((p, i) => opt.path[i] && opt.path[i][0] === p[0] && opt.path[i][1] === p[1]);
  if (!onOpt) { if (shops.length) return $('#clear'); const end = me[me.length - 1], r = dijkstra(G, end, goal), n2 = r && r.path && r.path[1]; if (!n2) return $('#clear'); return () => { hintM.position.set(cx(n2[0]), .12, cz(n2[1])); hintT = 0; }; }
  const n = opt.path[me.length]; if (!n) return null;
  return () => { hintM.position.set(cx(n[0]), .12, cz(n[1])); hintT = 0; };
});
function notifyDone() { const tot = Math.max(1, Math.round(save.stars.slice(0, LEVELS.length).reduce((a, b) => a + (b || 0), 0) / LEVELS.length)); localStorage.setItem('aleppo.souk.stars', String(tot)); if (EMBED) try { parent.postMessage({ type: 'radaa:done', stars: tot, game: 'aleppo', mission: 8, governorate: 'aleppo' }, '*'); } catch (e) { } }
// من عالم حلب: زر الفوز الأخير بيرجّع للعالم والعلامة الجاية بتلمع؛ بس لما تخلص الألعاب الأربعة بيرجع للخريطة (بطاقات الاكتشاف + تحرير حلب)
// كل ألعاب حلب الأربعة انحسبت؟ (حفظ الخريطة: m بالترتيب + ex اللي انربح جوّا العالم)
function aleppoAllDone() { try { const pv = JSON.parse(localStorage.getItem('radaa.map.v1')).prov['SYR-HL'], a = (pv.m || []).slice(); for (const i in (pv.ex || {})) a[+i] = 1; return [0, 1, 2].every(i => a[i] != null); } catch (e) { return false; } }
function goBack(final) { if (!EMBED || (sessionStorage.getItem('aleppo.fromWorld') && !(final && aleppoAllDone()))) { location.href = '../index.html'; return; } try { parent.postMessage({ type: 'radaa:back', game: 'aleppo', governorate: 'aleppo' }, '*'); } catch (e) { } }

// ================= الإطار =================
const FLOOD_T = 2.2, col = new THREE.Color(), m4 = new THREE.Matrix4();
function step(dt) {
  if (phase === 'search') {
    floodT += dt; const n = Math.min(robot.order.length, Math.floor(robot.order.length * floodT / FLOOD_T)), prevN = flood.count;
    for (let i = prevN; i < n; i++) { const [x, y] = robot.order[i]; m4.makeTranslation(cx(x), 0, cz(y)); flood.setMatrixAt(i, m4); col.setHSL(.0 + .12 * (1 - i / robot.order.length), 1, .55); flood.setColorAt(i, col); if (i % 3 === 0) tone(300 + i * 4, .03, 'sine', .03); }
    flood.count = n; flood.instanceMatrix.needsUpdate = true; if (flood.instanceColor) flood.instanceColor.needsUpdate = true; $('#bots b').textContent = '🔍' + n;
    if (floodT >= FLOOD_T + .3) { ribbon(botG, robot.path, M.bot, .11, .14); phase = 'race'; raceT = 0; toast('🏁 سباق!', 'good'); hud(); }
  } else if (phase === 'race') {
    raceT += dt; const a = posAlong(me, raceT), b = posAlong(robot.path, raceT);
    tokMe.position.set(cx(a[0]) + .2, Math.abs(Math.sin(raceT * 14)) * .06, cz(a[1]) + .2); tokBot.position.set(cx(b[0]) - .2, Math.abs(Math.sin(raceT * 14 + 1)) * .06, cz(b[1]) - .2);
    if (a[2] && b[2]) finish();
  }
}
let last = performance.now(), T = 0;
function frame(now) {
  { const dt0 = .016; hintT += dt0; hintM.material.opacity = hintT < 1.3 ? Math.sin(hintT / 1.3 * Math.PI) * .85 : 0; hintM.scale.setScalar(1 + hintT * .4); }
  const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now; T += dt; step(dt);
  crowd.forEach(c => { c.p.position.y = .04 + Math.abs(Math.sin(T * 3 + c.ph)) * .05; c.p.rotation.y = Math.sin(T + c.ph) * .6; });
  shopsG.forEach(g => { const d = g.userData.disc; d.scale.lerp(new THREE.Vector3(1, 1, 1), dt * 2); d.material.emissiveIntensity = 1 + Math.sin(T * 4) * .4; });
  if (flood && phase === 'race') flood.material.opacity = Math.max(.18, flood.material.opacity - dt * .3); else if (flood) flood.material.opacity = .55;
  lamps.forEach((l, i) => l.material.emissiveIntensity = 2.6 + Math.sin(T * 7 + i) * .4);
  { const kk = 1 - Math.pow(orbit ? 1e-6 : .02, dt); cam.position.lerp(camGoal.pos, kk); camLook.lerp(camGoal.look, kk); } cam.lookAt(camLook);
  composer.render(); requestAnimationFrame(frame);
}
addEventListener('resize', () => { clearTimeout(window.__rz); window.__rz = setTimeout(layout, 150); });
PORTRAIT = innerHeight > innerWidth * 1.05;
loadLevel(Math.min(LEVELS.length - 1, save.stars.filter(Boolean).length)); layout();
cam.position.copy(camGoal.pos).add(new THREE.Vector3(0, 5, 5)); camLook.copy(camGoal.look);
$('#loading').hidden = true; requestAnimationFrame(frame); window.ready = true;
window.__souk = { lift: () => { drawing = true; stop(); }, snap: () => { cam.position.copy(camGoal.pos); camLook.copy(camGoal.look); cam.lookAt(camLook); }, load: loadLevel, start: hideCover, setPath: p => { me = p; drawMe(); }, opt: () => opt.path, robot: () => robot, race, adv: s => { for (let i = 0; i < s * 60; i++) step(1 / 60); }, st: () => ({ phase, me: pathCost(G, me), bot: pathCost(G, robot.path), opt: pathCost(G, opt.path) }), extend };
setInterval(async () => { try { const r = await fetch('../siege/version.txt?' + Date.now(), { cache: 'no-store' }); const v = (await r.text()).trim(); if (!window.__ver) window.__ver = v; else if (v !== window.__ver && phase !== 'race' && phase !== 'search' && phase !== 'end') location.reload(); } catch (e) { } }, 60000);

// ================= أداة الحقيبة (بالنقر فقط) =================
// لوح إيبلا المنطقي «يعرف متى تكون الجملة صادقة»: نقرة واحدة بكل جولة = لمحة ثانية ونص عن الطريق الصادق (الأقصر) ثم يختفي
let eblaT = 0, eblaLv = -1;
const eblaMat = new THREE.MeshBasicMaterial({ color: '#ffd76a', transparent: true, opacity: .75 });
const eblaG = new THREE.Group(); scene.add(eblaG);
function eblaTool() {
  const RT = window.RADAA_TOOLS; if (!RT || !RT.button) return;
  const b = RT.button('ebla_tablet', {
    pos: { left: 'max(10px, env(safe-area-inset-left))', bottom: 'calc(max(10px, env(safe-area-inset-bottom)) + var(--h, 52px) + 22px)' },
    show: () => $('#cover').hidden,
    ready: () => phase === 'draw' && $('#cover').hidden && eblaLv !== LV && !!opt,
    use: () => {
      if (phase !== 'draw' || !opt || eblaLv === LV) return false;
      eblaLv = LV; ribbon(eblaG, opt.path, eblaMat, .13, .12); SFX.bell(); toast('📜 هاد الطريق الصادق… احفظه', 'good');
      clearTimeout(eblaT); eblaT = setTimeout(() => eblaG.clear(), 1600);
    }
  });
  // شحنة جديدة لكل جولة
  if (b) setInterval(() => { if (eblaLv !== LV && b.left() <= 0) b.recharge(1); }, 400);
}
if (document.readyState === 'complete') eblaTool(); else addEventListener('load', eblaTool);
