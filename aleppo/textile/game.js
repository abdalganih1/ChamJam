// خربطها يا خياط — النسيج الذكي (حلب، خان الحرير)
// نول حلبي ثلاثي الأبعاد: فك تشابك الخيوط مع خصائصها الكهربائية الحقيقية (موصل/عازل/قطب/مقاومة/ألياف ضوئية)
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { TYPES, evaluate } from './sim.js';
import { LEVELS } from './levels.js';

const $ = s => document.querySelector(s);
const EMBED = window.parent !== window;
const SAVE_KEY = 'aleppo.textile';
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

// ================= المحرك =================
const canvas = $('#cv');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.background = new THREE.Color('#1a0f0a'); scene.fog = new THREE.Fog('#1a0f0a', 26, 60);
const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
const cam = new THREE.PerspectiveCamera(38, 1, .1, 200);
const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, cam));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .55, .5, .82); composer.addPass(bloom); composer.addPass(new OutputPass());

scene.add(new THREE.HemisphereLight('#ffd9a8', '#2a1a12', .55));
const key = new THREE.DirectionalLight('#ffe2b8', 1.5); key.position.set(-6, 14, 8); key.castShadow = true;
key.shadow.mapSize.set(1536, 1536); Object.assign(key.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 1, far: 40 }); key.shadow.bias = -.0005; scene.add(key);
const rim = new THREE.DirectionalLight('#7aa8ff', .45); rim.position.set(8, 6, -10); scene.add(rim);

// ================= خامات بالكود =================
function ctex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t; }
const rnd = (a, b) => a + Math.random() * (b - a);
const feltTex = ctex(256, 256, (g, w, h) => { g.fillStyle = '#141c3e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rnd(20, 60)},${rnd(30, 70)},${rnd(80, 140)},${rnd(.05, .25)})`; g.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), 1); } }, [3, 2]);
const woodTex = ctex(256, 64, (g, w, h) => { g.fillStyle = '#6a3d1e'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(${rnd(30, 70)},${rnd(15, 35)},8,${rnd(.15, .45)})`; g.lineWidth = rnd(.5, 2.5); g.beginPath(); const y = rnd(0, h); g.moveTo(0, y); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * .03 + i) * rnd(1, 4)); g.stroke(); } }, [2, 1]);
const stoneTex = ctex(512, 512, (g, w, h) => { // حجر أبلق حلبي: مداميك فاتحة وداكنة
  const rows = 8; for (let r = 0; r < rows; r++) { const dark = r % 2; g.fillStyle = dark ? '#3a2c26' : '#c9ad84'; g.fillRect(0, r * h / rows, w, h / rows);
    for (let k = 0; k < 4; k++) { const x0 = ((k + (r % 2) * .5) * w / 4) % w; g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x0, r * h / rows, 3, h / rows); }
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${dark ? 90 : 120},${dark ? 70 : 95},${dark ? 60 : 70},${rnd(.05, .2)})`; g.fillRect(rnd(0, w), r * h / rows + rnd(0, h / rows), rnd(1, 4), rnd(1, 3)); }
    g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, r * h / rows, w, 3); } }, [4, 2]);
const floorTex = ctex(256, 256, (g, w, h) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#5a4330' : '#6e5238'; g.fillRect(x * 64, y * 64, 64, 64); g.strokeStyle = '#2a1c12'; g.lineWidth = 3; g.strokeRect(x * 64, y * 64, 64, 64); } for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${rnd(0, .12)})`; g.fillRect(rnd(0, w), rnd(0, h), 2, 2); } }, [10, 10]);
// قماش البروكار: معينات حلبية بخيط ذهبي على أخضر (تُرسم بكسلاً بكسلاً مثل النسيج الحقيقي)
function brocade(lit) { return ctex(512, 256, (g, w, h) => {
  const px = 8, cols = w / px, rows = h / px; g.fillStyle = lit ? '#0f7a5e' : '#0a4a3c'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const cx = x % 16 - 7.5, cy = y % 16 - 7.5, d = Math.abs(cx) + Math.abs(cy), d2 = Math.abs((x + 8) % 16 - 7.5) + Math.abs((y + 8) % 16 - 7.5);
    let c = null; if (Math.round(d) === 7 || Math.round(d) === 3) c = lit ? '#ffd76a' : '#c79a38'; if (Math.round(d) === 0) c = lit ? '#ff7a4a' : '#b84a2a'; if (Math.round(d2) === 1) c = lit ? '#ffe9a8' : '#d9b65a';
    if (c) { g.fillStyle = c; g.fillRect(x * px, y * px, px - 1, px - 1); }
    g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x * px, y * px + px - 1, px, 1);
  } }, [2, 1]); }
const fabricTex = brocade(false), fabricLit = brocade(true);
function ropeTex(col) { return ctex(64, 32, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); for (let x = -h; x < w + h; x += 10) { g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + h, h); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + 4, 0); g.lineTo(x + 4 + h, h); g.stroke(); } }); }
function labelTex(txt, fg = '#fff', bg = null, size = 128, font = '900 92px CairoLocal, Cairo, sans-serif') { return ctex(size, size, (g, w, h) => { if (bg) { g.fillStyle = bg; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 6, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.stroke(); } g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 6); }); }
function sparkTex(core, edge) { return ctex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(.25, core); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.strokeStyle = edge; g.lineWidth = 5; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.beginPath(); g.moveTo(64 + Math.cos(a) * 14, 64 + Math.sin(a) * 14); g.lineTo(64 + Math.cos(a) * (i % 2 ? 40 : 60), 64 + Math.sin(a) * (i % 2 ? 40 : 60)); g.stroke(); } }); }
const TEX = { short: sparkTex('#ff5a3a', '#ffe08a'), live: sparkTex('#ffd23a', '#fff3b0'), heat: sparkTex('#ff8a1a', '#ff5a00'), glow: sparkTex('#9ff', '#7ff') };

const M = {
  brass: new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: .9, roughness: .32, envMapIntensity: 1.2 }),
  brassDark: new THREE.MeshStandardMaterial({ color: '#8a6420', metalness: .85, roughness: .45 }),
  wood: new THREE.MeshStandardMaterial({ map: woodTex, roughness: .7, color: '#b98a60' }),
  woodDark: new THREE.MeshStandardMaterial({ map: woodTex, roughness: .75, color: '#7a5434' }),
  felt: new THREE.MeshStandardMaterial({ map: feltTex, roughness: .95, envMapIntensity: .3 }),
  hole: new THREE.MeshStandardMaterial({ color: '#05060c', roughness: 1 })
};

// ================= المشهد: خان الحرير =================
const world = new THREE.Group(); scene.add(world);
{
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ map: floorTex, roughness: .9 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -2.2; floor.receiveShadow = true; world.add(floor);
  const wallM = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: .9, envMapIntensity: .3 });
  // الجدار الخلفي مع قوس مدبّب ونافذة على القلعة
  const shape = new THREE.Shape(); shape.moveTo(-30, -3); shape.lineTo(30, -3); shape.lineTo(30, 16); shape.lineTo(-30, 16); shape.lineTo(-30, -3);
  const arch = new THREE.Path(); const aw = 4.2, ah = 5, ab = 2.5; arch.moveTo(-aw, ab); arch.lineTo(-aw, ab + ah); arch.quadraticCurveTo(-aw, ab + ah + 3.4, 0, ab + ah + 4.6); arch.quadraticCurveTo(aw, ab + ah + 3.4, aw, ab + ah); arch.lineTo(aw, ab); arch.lineTo(-aw, ab); shape.holes.push(arch);
  const wall = new THREE.Mesh(new THREE.ShapeGeometry(shape), wallM); wall.position.set(5, -2.2, -14); wall.receiveShadow = true; world.add(wall);
  stoneTex.repeat.set(.05, .1);
  // السماء الليلية والقلعة خلف القوس
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(40, 24), new THREE.MeshBasicMaterial({ map: ctex(256, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0b1438'); gr.addColorStop(.6, '#3a2a6a'); gr.addColorStop(1, '#a8586a'); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(255,255,255,${rnd(.3, 1)})`; g.fillRect(rnd(0, w), rnd(0, h * .55), 1.2, 1.2); } }), fog: false }));
  sky.position.set(5, 6, -30); world.add(sky);
  const hillM = new THREE.MeshStandardMaterial({ color: '#2a1e3a', roughness: 1 }); const hill = new THREE.Mesh(new THREE.SphereGeometry(7, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), hillM); hill.scale.set(1.3, .45, .6); hill.position.set(5, 2.5, -26); world.add(hill);
  const citM = new THREE.MeshStandardMaterial({ color: '#4a3a5a', emissive: '#ffb060', emissiveIntensity: .0, roughness: .9 }); world.userData.citM = citM;
  const cit = new THREE.Group(); cit.position.set(5, 5.4, -26); world.add(cit);
  const bx = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), citM); m.position.set(x, y, z); cit.add(m); };
  bx(9, 1.6, 2, 0, .8, 0); for (let i = -4; i <= 4; i += 2) bx(.9, 2.4, 1, i, 1.2, .6); bx(1.6, 3.2, 1.4, 0, 1.6, .8); bx(.5, 1.6, .5, 2.2, 2.3, -.4);
  for (let i = 0; i < 14; i++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(.18, .26), new THREE.MeshBasicMaterial({ color: '#ffcf7a' })); w.position.set(rnd(-4, 4), rnd(.4, 1.5), 1.02); cit.add(w); }
  // رفوف خيوط الحرير على اليسار
  const shelf = new THREE.Group(); shelf.position.set(-11.5, -2.2, -6); world.add(shelf);
  const sc = ['#c2185b', '#7b1fa2', '#f9a825', '#00897b', '#d84315', '#3949ab', '#c0ca33', '#8e24aa'];
  for (let r = 0; r < 4; r++) { const b = new THREE.Mesh(new THREE.BoxGeometry(5, .2, 1.6), M.woodDark); b.position.set(0, 1 + r * 1.7, 0); b.castShadow = true; shelf.add(b);
    for (let k = 0; k < 7; k++) { const sk = new THREE.Mesh(new THREE.CylinderGeometry(.28, .3, 1.2, 12), new THREE.MeshStandardMaterial({ map: ropeTex(sc[(k + r * 3) % 8]), roughness: .8 })); sk.position.set(-2.1 + k * .7, 1.75 + r * 1.7, 0); shelf.add(sk); } }
  // فوانيس نحاسية
  const lanterns = [];
  for (const [x, y, z] of [[-7.5, 5.5, -8], [9.5, 5.8, -8], [1, 7, -11]]) {
    const L = new THREE.Group(); L.position.set(x, y, z); world.add(L);
    const cage = new THREE.Mesh(new THREE.CylinderGeometry(.35, .5, 1, 6, 1, true), new THREE.MeshStandardMaterial({ color: '#b8862e', metalness: .8, roughness: .4, side: THREE.DoubleSide, wireframe: true })); L.add(cage);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(.3, .44, .9, 6), new THREE.MeshStandardMaterial({ color: '#ffb347', emissive: '#ff9a2a', emissiveIntensity: 2.2 })); L.add(glass);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(.45, .5, 6), M.brass); cap.position.y = .72; L.add(cap);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, 3), M.brassDark); chain.position.y = 2.4; L.add(chain);
    const pl = new THREE.PointLight('#ffae55', 9, 16, 1.6); L.add(pl); lanterns.push({ L, pl, glass, ph: rnd(0, 6) });
  }
  world.userData.lanterns = lanterns;
}

// ================= النول =================
const loom = new THREE.Group(); scene.add(loom);
const board = new THREE.Group(); scene.add(board); // محتوى اللوح: الثقوب والبكرات والخيوط
let BW = 10.6, BD = 7.4, PORTRAIT = false;
const toW = (x, z) => PORTRAIT ? [z, -x] : [x, z]; // إحداثيات المستوى → العالم
const loomParts = { gears: [], fabric: null, warp: null };
function buildLoom() {
  loom.clear(); loomParts.gears = [];
  const W = BW, D = BD, hw = W / 2, hd = D / 2;
  const box = (w, h, d, x, y, z, m = M.wood) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; loom.add(b); return b; };
  // اللوح المخملي داخل إطار
  const felt = new THREE.Mesh(new THREE.BoxGeometry(W, .2, D), M.felt); felt.position.y = -.1; felt.receiveShadow = true; loom.add(felt);
  box(W + .8, .45, .4, 0, -.05, -hd - .2); box(W + .8, .45, .4, 0, -.05, hd + .2); box(.4, .45, D, -hw - .2, -.05, 0); box(.4, .45, D, hw + .2, -.05, 0);
  // القوائم
  for (const sx of [-1, 1]) { box(.55, 5.6, .55, sx * (hw + .55), .6, -hd - .9); box(.55, 2.1, .55, sx * (hw + .55), -1.15, hd + .9); }
  for (const sx of [-1, 1]) { box(.4, .4, D + 2.2, sx * (hw + .55), -1.4, 0, M.woodDark); }
  box(W + 1.6, .45, .45, 0, 3.35, -hd - .9, M.woodDark);
  // أسطوانة السدى في الخلف مع خيوط السدى النازلة للوح
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, W + 1.2, 20), M.wood); beam.rotation.z = Math.PI / 2; beam.position.set(0, 2.9, -hd - .9); beam.castShadow = true; loom.add(beam);
  const pos = []; for (let i = 0; i <= 110; i++) { const x = -hw + .2 + i * (W - .4) / 110; pos.push(x, 2.5, -hd - .9, x, .05, -hd); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  loom.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#e8d6a8', transparent: true, opacity: .55 })));
  // المشط (الدفّة) فوق أعلى اللوح
  box(W + .4, .25, .25, 0, 1.3, -hd - .3, M.brassDark);
  // القماش المنسوج ينزل من اللوح إلى أسطوانة القماش في الأمام
  const rollTex = fabricTex.clone(); rollTex.needsUpdate = true; rollTex.repeat.set(3, W / 2.6); const roll = new THREE.Mesh(new THREE.CylinderGeometry(.75, .75, W + .4, 28), new THREE.MeshStandardMaterial({ map: rollTex, roughness: .8 })); roll.rotation.z = Math.PI / 2; roll.position.set(0, -1.3, hd + 1.3); roll.castShadow = true; loom.add(roll);
  const sheetM = new THREE.MeshStandardMaterial({ map: fabricTex, roughness: .85, emissive: '#ffffff', emissiveMap: fabricLit, emissiveIntensity: 0 });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(W - .2, 1.9), sheetM); sheet.position.set(0, -.65, hd + .95); sheet.rotation.x = -Math.PI / 2 + .75; loom.add(sheet);
  loomParts.fabric = { roll, sheetM };
  for (const sx of [-1, 1]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(.85, .85, .15, 24), M.brass); cap.rotation.z = Math.PI / 2; cap.position.set(sx * (hw + .3), -1.3, hd + 1.3); loom.add(cap); }
  // تروس نحاسية حقيقية على الجانب: ترس كبير يدير ترساً صغيراً (نسبة 2:1)
  const gear = (r, teeth, x, y, z) => { const s = new THREE.Shape(); const n = teeth * 2; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, rr = i % 2 ? r : r * .84; const a2 = a + Math.PI / n * .5; s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); s.lineTo(Math.cos(a2) * rr, Math.sin(a2) * rr); }
    const h = new THREE.Path(); h.absarc(0, 0, r * .25, 0, Math.PI * 2, true); s.holes.push(h);
    const g = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .14, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 1 }), M.brass); g.rotation.y = Math.PI / 2; g.position.set(x, y, z); g.castShadow = true; loom.add(g); return g; };
  const g1 = gear(1, 20, -hw - .9, 1.2, -hd + .9), g2 = gear(.5, 10, -hw - .9, 1.2, -hd + .9 + 1.42);
  const g3 = gear(.8, 16, hw + .9, 1.6, -hd + .6);
  loomParts.gears = [[g1, 1], [g2, -2], [g3, -1.25]];
}

// ================= البكرات والخيوط =================
let L = null, LV = 0, pos = [], tapes = new Set(), moves = 0, history = [], shocks = 0, heatSeen = false, won = false;
let slotMeshes = [], spoolObjs = [], threadMeshes = [], markObjs = [], tapeObjs = [];
const spoolGeo = { core: new THREE.CylinderGeometry(.3, .3, .62, 24), flange: new THREE.CylinderGeometry(.4, .4, .08, 28), band: new THREE.TorusGeometry(.33, .07, 8, 28), knob: new THREE.SphereGeometry(.13, 16, 10), ring: new THREE.TorusGeometry(.46, .07, 10, 32), hole: new THREE.CircleGeometry(.4, 24), sel: new THREE.TorusGeometry(.62, .05, 8, 40) };
const ropeTexCache = {};
function spoolMesh(type) {
  const g = new THREE.Group(), T = TYPES[type];
  const tex = ropeTexCache[type] || (ropeTexCache[type] = ropeTex(T.col));
  const coreM = new THREE.MeshStandardMaterial({ map: tex, roughness: type === 'gold' ? .35 : .7, metalness: type === 'gold' ? .6 : 0, emissive: type === 'green' ? '#1aff7a' : '#000', emissiveIntensity: type === 'green' ? .5 : 0 });
  const core = new THREE.Mesh(spoolGeo.core, coreM); core.position.y = .43; g.add(core);
  for (const y of [.1, .78]) { const f = new THREE.Mesh(spoolGeo.flange, M.brass); f.position.y = y; f.castShadow = true; g.add(f); }
  const band = new THREE.Mesh(spoolGeo.band, coreM); band.rotation.x = Math.PI / 2; band.position.y = .84; g.add(band);
  const k = new THREE.Mesh(spoolGeo.knob, M.brass); k.position.y = .86; g.add(k);
  const icon = { red: ['+', '#e8352b'], blue: ['−', '#2f7bf0'], purple: ['Ω', '#9b4fe0'], green: ['✦', '#1fbf63'] }[type];
  if (icon) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex(icon[0], '#fff', icon[1]), depthTest: false })); sp.scale.set(.5, .5, 1); sp.position.y = 1.15; sp.renderOrder = 30; g.add(sp); }
  const sel = new THREE.Mesh(spoolGeo.sel, new THREE.MeshBasicMaterial({ color: '#7ffcff', transparent: true, opacity: .9 })); sel.rotation.x = Math.PI / 2; sel.position.y = .05; sel.visible = false; g.add(sel); g.userData.sel = sel;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
const threadMat = {};
function tMat(type) {
  if (threadMat[type]) return threadMat[type];
  const T = TYPES[type], tex = ropeTex(T.col); tex.wrapS = THREE.RepeatWrapping;
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: type === 'gold' ? .3 : .65, metalness: type === 'gold' ? .7 : 0, emissive: type === 'green' ? '#29ff8a' : type === 'white' ? '#000' : T.col, emissiveIntensity: type === 'green' ? .9 : .06 });
  return threadMat[type] = m;
}
function slotXZ(s) { return toW(...L.slots[s]); }

function loadLevel(i) {
  LV = i; L = LEVELS[i]; pos = L.start.slice(); tapes = new Set(); moves = 0; history = []; shocks = 0; heatSeen = false; won = false; sel = null;
  board.clear(); slotMeshes = []; spoolObjs = []; markObjs = []; tapeObjs = []; threadMeshes = [];
  L.slots.forEach((_, s) => { const [x, z] = slotXZ(s); const g = new THREE.Group(); g.position.set(x, 0, z);
    const r = new THREE.Mesh(spoolGeo.ring, M.brass); r.rotation.x = Math.PI / 2; r.position.y = .02; g.add(r); const h = new THREE.Mesh(spoolGeo.hole, M.hole); h.rotation.x = -Math.PI / 2; h.position.y = .015; g.add(h);
    g.userData.slot = s; board.add(g); slotMeshes.push(g); });
  L.threads.forEach((type, t) => { for (const e of [0, 1]) { const m = spoolMesh(type); m.userData.spool = 2 * t + e; board.add(m); spoolObjs.push(m); } });
  placeSpools(true); rebuildThreads(); updateHUD();
  $('#bell').hidden = !L.tailor; tailorState.mode = 'sleep'; tailorState.timer = L.tailor || 0; tailorState.claw = null;
  loomParts.fabric.sheetM.emissiveIntensity = 0; world.userData.citM.emissiveIntensity = LV === LEVELS.length - 1 && save.stars[LV] ? .6 : 0;
  const intro = L.introduce;
  if (intro && !(save.seen || []).includes(i)) showIntro(intro); else hideCover();
}
function placeSpools(snap) {
  spoolObjs.forEach(m => { const s = m.userData.spool; if (m === drag?.obj) return; const [x, z] = slotXZ(pos[s]); m.userData.target = new THREE.Vector3(x, 0, z); if (snap) m.position.copy(m.userData.target); });
}
function spoolXZ(s) { const m = spoolObjs[s]; return [m.position.x, m.position.z]; }
let evalRes = null;
function rebuildThreads() {
  threadMeshes.forEach(m => { board.remove(m); m.geometry.dispose(); }); threadMeshes = [];
  markObjs.forEach(m => board.remove(m)); markObjs = []; tapeObjs.forEach(m => board.remove(m)); tapeObjs = [];
  // يُعاد حساب الكهرباء من مواقع الثقوب (الحقيقة) وتُرسم الخيوط من مواقع البكرات الظاهرة
  for (const k of [...tapes]) { const [i, j] = k.split('-').map(Number); if (!evaluate(L, pos).X.find(x => x.key === k)) tapes.delete(k); }
  evalRes = evaluate(L, pos, tapes);
  L.threads.forEach((type, t) => {
    const a = spoolObjs[2 * t].position, b = spoolObjs[2 * t + 1].position, h = .42 + t * .035;
    const A = new THREE.Vector3(a.x, h, a.z), B = new THREE.Vector3(b.x, h, b.z), mid = A.clone().lerp(B, .5); mid.y -= .06;
    const curve = new THREE.QuadraticBezierCurve3(A, mid, B), len = A.distanceTo(B);
    const geo = new THREE.TubeGeometry(curve, Math.max(8, Math.ceil(len * 4)), type === 'green' ? .06 : .075, 8, false);
    const m = new THREE.Mesh(geo, tMat(type)); m.material.map.repeat.set(len * 3, 1); m.castShadow = true; m.userData.thread = t; board.add(m); threadMeshes.push(m);
  });
  // علامات التقاطعات من الموقع الحقيقي
  for (const x of evalRes.X) {
    const [wx, wz] = toW(...x.at);
    if (x.state === 'taped') { const tp = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .55, 14), new THREE.MeshStandardMaterial({ color: '#f1ece0', roughness: .9 })); const [ax, az] = slotXZ(pos[2 * x.i]), [bx, bz] = slotXZ(pos[2 * x.i + 1]); tp.position.set(wx, .45 + x.i * .035, wz); tp.rotation.z = Math.PI / 2; tp.rotation.y = -Math.atan2(bz - az, bx - ax); board.add(tp); tapeObjs.push(tp); continue; }
    if (x.state === 'safe') continue;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX[x.state], depthTest: false, transparent: true, blending: THREE.AdditiveBlending }));
    sp.position.set(wx, .62, wz); sp.renderOrder = 25; sp.userData = { cross: x, base: x.state === 'short' ? 1.15 : .85, ph: rnd(0, 6) }; board.add(sp); markObjs.push(sp);
  }
  // الخيوط المكهربة تتوهج بلون قطبها
  L.threads.forEach((type, t) => { const lv = evalRes.live[t]; const m = threadMeshes[t].material; if (type === 'gold') { m.emissive.set(lv === '+' ? '#ff4a2a' : lv === '-' ? '#2a7aff' : lv === '±' ? '#ffffff' : '#f2b632'); m.emissiveIntensity = lv ? .45 : .06; } });
  $('#power').classList.toggle('ready', evalRes.ok);
}

// ================= الخياط الروبوت =================
const tailor = new THREE.Group(); scene.add(tailor);
const tailorState = { mode: 'sleep', timer: 0, t: 0, claw: null, hair: 0, spin: 0, cheer: 0 };
const TP = {};
{
  const metal = new THREE.MeshStandardMaterial({ color: '#4f8f84', metalness: .75, roughness: .35 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1.05, 28, 20), metal); body.scale.set(1, 1.05, .9); body.position.y = 1.1; body.castShadow = true; tailor.add(body);
  const apron = new THREE.Mesh(new THREE.SphereGeometry(1.07, 24, 16, -.9, 1.8, .9, 1.4), new THREE.MeshStandardMaterial({ map: ctex(128, 128, (g, w, h) => { g.fillStyle = '#e6d6b0'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2c230'; g.fillRect(14, 0, 14, h); g.fillStyle = '#222'; for (let y = 0; y < h; y += 8) g.fillRect(14, y, 6, 1.5); g.strokeStyle = '#a8824a'; g.lineWidth = 3; g.strokeRect(50, 66, 54, 34); g.fillStyle = '#9a9a9a'; g.fillRect(60, 56, 4, 22); g.fillRect(74, 56, 4, 22); }), roughness: .9 }));
  apron.scale.set(1, 1.05, .9); apron.position.y = 1.1; apron.rotation.y = Math.PI / 2; tailor.add(apron);
  const head = new THREE.Group(); head.position.y = 2.55; tailor.add(head); TP.head = head;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(.68, 24, 18), metal); skull.castShadow = true; head.add(skull);
  const fez = new THREE.Mesh(new THREE.CylinderGeometry(.36, .5, .62, 24), new THREE.MeshStandardMaterial({ color: '#b3141b', roughness: .7 })); fez.position.y = .68; fez.rotation.z = .12; head.add(fez);
  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(.03, .08, .5, 8), new THREE.MeshStandardMaterial({ color: '#f2b632', metalness: .4, roughness: .5 })); tassel.position.set(.35, .62, .1); tassel.rotation.z = -.5; head.add(tassel); TP.tassel = tassel;
  const glassM = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ff2a1a', emissiveIntensity: 2.4 }); TP.glassM = glassM;
  for (const s of [-1, 1]) { const rimm = new THREE.Mesh(new THREE.TorusGeometry(.2, .04, 8, 20), M.brass); rimm.position.set(.6, .08, s * .24); rimm.rotation.y = Math.PI / 2; head.add(rimm); const lens = new THREE.Mesh(new THREE.CircleGeometry(.18, 20), glassM); lens.position.set(.62, .08, s * .24); lens.rotation.y = Math.PI / 2; head.add(lens); }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(.13, 12, 10), new THREE.MeshStandardMaterial({ color: '#e08a7a', roughness: .6 })); nose.position.set(.7, -.12, 0); head.add(nose);
  // الشوارب: لولبان يدوران عند الصعقة
  const must = new THREE.Group(); must.position.set(.66, -.26, 0); head.add(must); TP.must = must;
  const mM = new THREE.MeshStandardMaterial({ color: '#7a3e1c', roughness: .8 });
  for (const s of [-1, 1]) { const pts = []; for (let i = 0; i <= 20; i++) { const a = i / 20; pts.push(new THREE.Vector3(.05 * Math.sin(a * 3), .08 * Math.sin(a * Math.PI * 1.6) + a * a * .14, s * (.05 + a * .5))); }
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .065, 8), mM); must.add(tube); }
  // شعر واقف (يظهر عند القصر)
  const hair = new THREE.Group(); hair.position.y = .1; head.add(hair); TP.hair = hair; hair.visible = false;
  for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(.08, .9, 6), mM); const a = i / 9 * Math.PI * 2; c.position.set(Math.cos(a) * .72, .2, Math.sin(a) * .72); c.rotation.set(Math.sin(a) * 1.1, 0, -Math.cos(a) * 1.1); hair.add(c); }
  // أرجل العنكبوت النحاسية
  TP.legs = [];
  for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + .6; const leg = new THREE.Group(); leg.position.set(Math.cos(a) * .7, .7, Math.sin(a) * .7); leg.rotation.y = -a; tailor.add(leg);
    const u = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 1.1, 8), M.brass); u.rotation.z = -1.0; u.position.set(.45, .3, 0); leg.add(u);
    const d = new THREE.Mesh(new THREE.CylinderGeometry(.06, .04, 1.2, 8), M.brass); d.rotation.z = .35; d.position.set(1.0, -.2, 0); leg.add(d);
    const j = new THREE.Mesh(new THREE.SphereGeometry(.1, 10, 8), M.brassDark); j.position.set(.9, .62, 0); leg.add(j); TP.legs.push(leg); }
  // ذراع الملقط (تمتد لتخطف بكرة)
  const armM = new THREE.MeshStandardMaterial({ color: '#c9a050', metalness: .85, roughness: .35 });
  TP.arm = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, 1, 10), armM); scene.add(TP.arm);
  TP.claw = new THREE.Group(); TP.claw.scale.setScalar(1.7); scene.add(TP.claw);
  for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.ConeGeometry(.08, .5, 6), armM); f.position.set(0, -.2, s * .12); f.rotation.x = s * .35; TP.claw.add(f); }
  const hub = new THREE.Mesh(new THREE.SphereGeometry(.14, 10, 8), armM); TP.claw.add(hub);
  // وسادة يجلس عليها
  const cush = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.6, .5, 24), new THREE.MeshStandardMaterial({ map: brocade(false), roughness: .9, color: '#c06060' })); cush.position.y = .05; cush.receiveShadow = true; tailor.add(cush);
  TP.zzz = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex('Zz', '#cfe8ff', null, 128, '900 70px CairoLocal, sans-serif'), depthTest: false, transparent: true })); TP.zzz.scale.set(1, 1, 1); TP.zzz.position.set(.4, 3.9, 0); TP.zzz.renderOrder = 40; tailor.add(TP.zzz);
  TP.bang = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex('!', '#fff', '#e8352b'), depthTest: false })); TP.bang.scale.set(.9, .9, 1); TP.bang.position.set(.3, 4.1, 0); TP.bang.renderOrder = 40; TP.bang.visible = false; tailor.add(TP.bang);
}
function placeTailor() {
  if (PORTRAIT) { tailor.position.set(BW / 2 - 1.6, 3.4, -BD / 2 - 1.1); tailor.rotation.y = -1.875; tailor.scale.setScalar(.7); return; }
  else { tailor.position.set(BW / 2 + 3.2, -2.2 + .3, -.6); tailor.rotation.y = -2.214; }
  tailor.scale.setScalar(1.05);
}
function shoulder() { return tailor.localToWorld(new THREE.Vector3(.5, 1.7, 0)); }

// ================= الكاميرا (تلائم أي شاشة) =================
let camGoal = { pos: new THREE.Vector3(0, 12, 10), look: new THREE.Vector3(0, 0, .5) }, shake = 0;
function fitCamera() {
  const w = innerWidth, h = innerHeight; cam.aspect = w / h; cam.fov = h > w ? 46 : 36; cam.updateProjectionMatrix();
  const pts = []; const hw = BW / 2 + .9, hd = BD / 2;
  for (const [x, z] of [[-hw, -hd - 1], [hw, -hd - 1], [-hw, hd + 2.1], [hw, hd + 2.1]]) pts.push(new THREE.Vector3(x, 0, z));
  pts.push(PORTRAIT ? new THREE.Vector3(BW / 2 - 1.6, 6.6, -BD / 2 - 1.1) : new THREE.Vector3(BW / 2 + 4.2, 3.4, -.6));
  const top = (Math.min(w, h) < 500 ? 56 : 70), bot = (Math.min(w, h) < 500 ? 70 : 90);
  const yTop = 1 - 2 * top / h, yBot = -1 + 2 * bot / h, xm = 1 - 2 * 8 / w;
  const dir = new THREE.Vector3(0, PORTRAIT ? 1.6 : 1.25, 1).normalize(), look = new THREE.Vector3(PORTRAIT ? 0 : 1.1, 0, .5), c = cam.clone();
  let best = null;
  for (let d = 8; d < 60; d += .25) {
    c.position.copy(look).addScaledVector(dir, d); c.lookAt(look); c.updateMatrixWorld();
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9; pts.forEach(p => { const q = p.clone().project(c); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); });
    if (x1 - x0 <= 2 * xm && y1 - y0 <= yTop - yBot) { /* توسيط عمودي بين الشريطين */
      const halfH = Math.tan(c.fov * Math.PI / 360) * d, dy = (y0 + y1) / 2 - (yTop + yBot) / 2, dx = (x0 + x1) / 2;
      const lk = look.clone(); lk.z -= dy * halfH / Math.max(.3, dir.y) * .9; lk.x += dx * halfH * c.aspect;
      best = { pos: lk.clone().addScaledVector(dir, d), look: lk }; break; }
  }
  camGoal = best || { pos: look.clone().addScaledVector(dir, 30), look };
}
function layout() {
  const w = innerWidth, h = innerHeight; const P = h > w * 1.05;
  renderer.setSize(w, h, false); composer.setSize(w, h); bloom.resolution.set(w / 2, h / 2);
  if (P !== PORTRAIT || !loom.children.length) { PORTRAIT = P; [BW, BD] = P ? [7.4, 10.6] : [10.6, 7.4]; buildLoom(); placeTailor(); if (L) { const s = LV; const keepPos = pos.slice(), keepT = new Set(tapes), km = moves, kh = history; board.clear(); loadLevelKeep(s, keepPos, keepT, km, kh); } }
  fitCamera();
}
function loadLevelKeep(i, p, t, m, h) { const intro = $('#cover').hidden; loadLevel(i); pos = p; tapes = t; moves = m; history = h; placeSpools(true); rebuildThreads(); updateHUD(); if (intro) hideCover(); }

// ================= الإدخال: سحب البكرات / اختيار ثم ثقب / شريط عازل / طرد الخياط =================
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.4);
let drag = null, sel = null;
function setRay(e) { ndc.set(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1); ray.setFromCamera(ndc, cam); }
function spoolAt() { const hits = ray.intersectObjects(spoolObjs, true); if (!hits.length) return null; let o = hits[0].object; while (o && o.userData.spool === undefined) o = o.parent; return o; }
function groundAt() { const p = new THREE.Vector3(); return ray.ray.intersectPlane(plane, p) ? p : null; }
function nearestSlot(p, onlyEmpty = true, maxD = 1.1) { const used = new Set(pos); let best = null, bd = maxD; L.slots.forEach((_, s) => { if (onlyEmpty && used.has(s)) return; const [x, z] = slotXZ(s); const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; best = s; } }); return best; }
canvas.addEventListener('pointerdown', e => {
  audio(); if (won || !$('#cover').hidden) return; setRay(e);
  // طرد الخياط بالنقر عليه
  if (tailorState.mode === 'reach' && ray.intersectObject(tailor, true).length) { shoo(); return; }
  // شريط عازل على شرارة
  const mh = ray.intersectObjects(markObjs)[0];
  const sp = spoolAt();
  if (!sp && mh) { tryTape(mh.object.userData.cross); return; }
  if (sp) { drag = { obj: sp, x: e.clientX, y: e.clientY, moved: false }; canvas.setPointerCapture(e.pointerId); SFX.pick(); return; }
  if (sel != null) { const g = groundAt(); const s = g && nearestSlot(g, true, .9); if (s != null) doMove(sel, s); setSel(null); }
});
canvas.addEventListener('pointermove', e => {
  if (!drag) return; if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag.moved = true; if (!drag.moved) return;
  setRay(e); const g = groundAt(); if (!g) return; drag.obj.position.set(g.x, .5, g.z); rebuildThreadsVisual();
  const s = nearestSlot(g); slotMeshes.forEach((m, k) => m.children[0].material = k === s ? hiM : M.brass);
});
const hiM = new THREE.MeshStandardMaterial({ color: '#7ffcff', emissive: '#3ff', emissiveIntensity: 1.2 });
canvas.addEventListener('pointerup', e => {
  if (!drag) return; const d = drag; drag = null; slotMeshes.forEach(m => m.children[0].material = M.brass);
  if (!d.moved) { setSel(sel === d.obj.userData.spool ? null : d.obj.userData.spool); return; }
  setRay(e); const g = groundAt(); const s = g && nearestSlot(g);
  if (s != null) doMove(d.obj.userData.spool, s); else { placeSpools(); }
  setSel(null);
});
function setSel(s) { sel = s; spoolObjs.forEach((m, k) => m.userData.sel.visible = k === s); }
let visT = 0; function rebuildThreadsVisual() { const now = performance.now(); if (now - visT < 40) return; visT = now; rebuildThreads(); }
function doMove(s, slot) {
  if (pos[s] === slot) return; history.push({ pos: pos.slice(), tapes: new Set(tapes) }); pos[s] = slot; moves++;
  placeSpools(); const before = evalRes; rebuildThreads(); SFX.pluck(Math.floor(s / 2));
  if (evalRes.heat) heatSeen = true; updateHUD();
  if (evalRes.ok && !before.ok) toast('⚡ جاهز! شغّل الكهرباء', 'good');
}
function tryTape(x) {
  if (!x || x.state === 'taped') return;
  const left = (L.tapes || 0) - tapes.size; if (left <= 0) { toast(L.tapes ? 'خلص الشريط العازل!' : 'ما في شريط بهالمرحلة'); SFX.click(); return; }
  history.push({ pos: pos.slice(), tapes: new Set(tapes) }); tapes.add(x.key); SFX.tape(); rebuildThreads(); updateHUD();
  if (evalRes.ok) toast('⚡ جاهز! شغّل الكهرباء', 'good');
}
$('#undo').onclick = () => { audio(); const h = history.pop(); if (!h || won) return; pos = h.pos; tapes = h.tapes; moves = Math.max(0, moves - 1); placeSpools(); rebuildThreads(); updateHUD(); SFX.click(); };
$('#snd').onclick = () => { audio(); soundOn = !soundOn; $('#snd').textContent = soundOn ? '🔊' : '🔇'; };
$('#bell').onclick = () => { audio(); SFX.bell(); if (tailorState.mode === 'reach' || tailorState.mode === 'alert') shoo(); };
$('#lvl').onclick = () => { audio(); SFX.click(); levelMenu(); };
$('#back').onclick = () => goBack();

// ================= تشغيل الكهرباء =================
let fx = [];
$('#power').onclick = () => {
  audio(); if (won || !$('#cover').hidden) return;
  if (!evalRes.ok) {
    shocks++; const bad = evalRes.X.filter(x => x.state === 'short' || x.state === 'live');
    const isShort = evalRes.short; isShort ? SFX.zap() : SFX.leak(); shake = isShort ? 1 : .5;
    bad.forEach(x => burst(toW(...x.at), isShort ? 40 : 18));
    tailorState.hair = 2.2; tailorState.spin = 2.2; if (tailorState.mode === 'sleep') tailorState.timer = Math.max(tailorState.timer, 3);
    toast(isShort ? '💥 قصر كهربائي! الموجب لمس السالب' : '⚡ تسريب! خيط مكشوف صار مكهرب');
    return;
  }
  // نجاح: التيار يسري في الدارة ويضيء القماش الذكي
  won = true; SFX.hum(); setTimeout(() => SFX.win(), 450);
  tailorState.mode = 'sleep'; tailorState.claw = null; tailorState.cheer = 3;
  const t0 = performance.now(); flowStart = t0;
  flowFx(); setTimeout(() => winCard(), 2300);
};
let flowStart = 0;
// نبضات التيار تسري على الخيوط الموصلة من الموجب نحو السالب، والضوء في الألياف الخضراء
function flowFx() {
  L.threads.forEach((type, t) => { if (type === 'white') return; const a = spoolObjs[2 * t].position, b = spoolObjs[2 * t + 1].position;
    for (let k = 0; k < 4; k++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: type === 'green' ? TEX.glow : TEX.live, blending: THREE.AdditiveBlending, depthTest: false, transparent: true })); s.scale.setScalar(type === 'purple' ? .35 : .6); s.renderOrder = 45;
      s.userData = { a: a.clone(), b: b.clone(), ph: k / 4, life: 2.4, flow: type === 'blue' ? -1 : 1, h: .5 + t * .035 }; scene.add(s); fx.push(s); } });
}
function burst([x, z], n) { for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.live, blending: THREE.AdditiveBlending, depthTest: false, transparent: true })); s.position.set(x, .7, z); s.scale.setScalar(rnd(.2, .5)); s.renderOrder = 50; s.userData = { v: new THREE.Vector3(rnd(-4, 4), rnd(2, 7), rnd(-4, 4)), life: rnd(.4, .9) }; scene.add(s); fx.push(s); } }

// ================= الخياط: يصحى ويخربط =================
function shoo() { if (tailorState.mode !== 'reach' && tailorState.mode !== 'alert') return; SFX.grumble(); tailorState.mode = 'sleep'; tailorState.timer = L.tailor; tailorState.claw = null; toast('😤 رجع نام', 'info'); $('#bell').classList.remove('ring'); }
function tailorTick(dt) {
  const S = tailorState; S.t += dt;
  if (L && L.tailor && !won && $('#cover').hidden) {
    if (S.mode === 'sleep') { S.timer -= dt; if (S.timer <= 0) { S.mode = 'alert'; S.alertT = 1.2; SFX.alert(); } }
    else if (S.mode === 'alert') { S.alertT -= dt; if (S.alertT <= 0) { /* يختار بكرة ليخطفها */
        const s = Math.floor(Math.random() * pos.length); S.mode = 'reach'; S.target = s; S.reachT = 0; S.dur = 3.2; $('#bell').classList.add('ring'); } }
    else if (S.mode === 'reach') { S.reachT += dt; if (S.reachT >= S.dur) { /* خربطها! */
        const used = new Set(pos), empty = L.slots.map((_, k) => k).filter(k => !used.has(k));
        let s = S.target, to = null;
        if (empty.length) to = empty[Math.floor(Math.random() * empty.length)];
        if (to != null) { history.push({ pos: pos.slice(), tapes: new Set(tapes) }); pos[s] = to; }
        else { const o = (s + 2 + Math.floor(Math.random() * (pos.length - 2))) % pos.length; [pos[s], pos[o]] = [pos[o], pos[s]]; }
        placeSpools(); rebuildThreads(); SFX.pluck(2); SFX.grumble(); toast('🧵 خربطها الخياط!'); shake = .4;
        S.mode = 'sleep'; S.timer = L.tailor; $('#bell').classList.remove('ring'); } }
  }
  // الحركة
  const sleeping = S.mode === 'sleep' && !S.cheer;
  TP.head.rotation.z = sleeping ? -.25 + Math.sin(S.t * 1.3) * .05 : Math.sin(S.t * 6) * .05;
  TP.head.position.y = 2.55 + (sleeping ? Math.sin(S.t * 1.3) * .04 : 0) + (S.cheer > 0 ? Math.abs(Math.sin(S.t * 10)) * .15 : 0);
  TP.zzz.visible = sleeping; TP.zzz.position.y = 3.9 + (S.t * .4 % 1) * .6; TP.zzz.material.opacity = 1 - (S.t * .4 % 1);
  TP.bang.visible = S.mode === 'alert' || S.mode === 'reach'; TP.bang.scale.setScalar(.9 + Math.sin(S.t * 14) * .1);
  TP.glassM.emissive.set(S.cheer > 0 ? '#3fffe0' : S.mode === 'sleep' ? '#401010' : '#ff2a1a'); TP.glassM.emissiveIntensity = S.mode === 'sleep' && !S.cheer ? .4 : 2.6;
  S.hair = Math.max(0, S.hair - dt); TP.hair.visible = S.hair > 0; TP.hair.scale.y = 1 + Math.sin(S.t * 30) * .15;
  S.spin = Math.max(0, S.spin - dt); TP.must.rotation.x = S.spin > 0 ? S.t * 25 : 0;
  S.cheer = Math.max(0, S.cheer - dt);
  TP.legs.forEach((l, i) => l.rotation.z = Math.sin(S.t * (S.mode === 'sleep' ? 1 : 8) + i) * (S.cheer > 0 ? .3 : .06));
  TP.tassel.rotation.z = -.5 + Math.sin(S.t * 3) * .2;
  // ذراع الملقط
  const sh = shoulder(); let tip;
  if (S.mode === 'reach' && spoolObjs[S.target]) { const k = Math.min(1, S.reachT / S.dur), e = k * k * (3 - 2 * k); const tgt = spoolObjs[S.target].position.clone(); tgt.y = 1.2; tip = sh.clone().lerp(tgt, e); tip.y += Math.sin(k * Math.PI) * 1.2; }
  else tip = sh.clone().add(new THREE.Vector3(PORTRAIT ? 0 : -.5, -.6, PORTRAIT ? .5 : 0));
  TP.claw.position.copy(tip);
  spoolObjs.forEach((m, k) => { const warn = S.mode === 'reach' && k === S.target; if (warn) { m.userData.sel.visible = true; m.userData.sel.material.color.set('#ff3a2a'); } else if (m.userData.sel.material.color.getHex() !== 0x7ffcff) { m.userData.sel.material.color.set('#7ffcff'); m.userData.sel.visible = k === sel; } }); const mid = sh.clone().lerp(tip, .5); const len = sh.distanceTo(tip);
  TP.arm.position.copy(mid); TP.arm.scale.set(1, Math.max(.01, len), 1); TP.arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tip.clone().sub(sh).normalize());
  TP.claw.children.forEach((f, i) => { if (f.geometry.type === 'ConeGeometry') f.rotation.x = (i ? -1 : 1) * (.35 + (S.mode === 'reach' ? Math.sin(S.t * 10) * .25 : 0)); });
}

// ================= الواجهة =================
function updateHUD() {
  $('#lvN').textContent = (LV + 1) + '/' + LEVELS.length;
  $('#moves b').textContent = moves;
  const n = L.tapes || 0; $('#tapes').hidden = !n; $('#tapes').innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i < tapes.size ? 'used' : ''}"></i>`).join('');
}
let toastT = 0; function toast(t, cls = '') { const el = $('#toast'); el.textContent = t; el.className = cls; el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; clearTimeout(toastT); toastT = setTimeout(() => el.hidden = true, 2200); }
function hideCover() { $('#cover').hidden = true; }
function card(html) { $('#card').innerHTML = html; $('#cover').hidden = false; }
const CHIP = {
  red: ['#e8352b', '+ موجب'], blue: ['#2f7bf0', '− سالب'], white: ['#eee8dc', 'عازل: بيمرق فوق الكل'], gold: ['#f2b632', 'موصل: بينقل الشحنة'],
  purple: ['#9b4fe0', 'مقاومة عالية: بيسخن'], green: ['#2fd17a', 'ضو مو كهربا'], tape: [null, '🩹 اكبس على الشرارة لتعزلها'], tailor: [null, '🧔 إذا صحي اكبس عليه أو على 🔔']
};
function showIntro(list) {
  card(`<h2>${L.title}</h2><div class="chips">${list.map(k => { const [c, t] = CHIP[k]; return `<span class="chip">${c ? `<i style="background:${c};color:${c}"></i>` : ''}${t}</span>`; }).join('')}</div>
  <div class="chips"><span class="chip">💥 أحمر + أزرق = قصر</span><span class="chip">🟢 لا شرارة = ⚡</span></div><button class="cta" id="go">يلا</button>`);
  $('#go').onclick = () => { audio(); SFX.click(); save.seen = [...new Set([...(save.seen || []), LV])]; persist(); hideCover(); };
}
function stars() { let s = 3; const par = L.par ?? 2; if (moves > par + 1) s--; if (heatSeen || evalRes.heat) s--; if (shocks > 1) s--; return Math.max(1, s); }
function winCard() {
  const s = stars(); save.stars[LV] = Math.max(save.stars[LV] || 0, s); persist();
  const last = LV === LEVELS.length - 1;
  const why = [evalRes.heat ? '🟣 في خيط سخن' : '', moves > (L.par ?? 2) + 1 ? '↔ نقلات كتير' : '', shocks > 1 ? '💥 صعقات' : ''].filter(Boolean).join(' · ');
  if (last) { world.userData.citM.emissiveIntensity = .6; notifyDone(); }
  card(`<h2>${last ? 'النسيج الذكي اشتغل!' : 'الدارة آمنة!'}</h2><div class="stars">${'★'.repeat(s)}${'☆'.repeat(3 - s)}</div>${why ? `<div class="chips"><span class="chip">${why}</span></div>` : ''}
  ${last ? '<div class="reward"><small>🎁 مكافأة</small><b>خيط الذهب الموصل</b><span>«خيط يحمل الشحنة إلى حيث تشاء... أو إلى حيث لا تشاء»</span></div>' : ''}
  <button class="cta alt" id="again">↺ إعادة</button>${last ? '<button class="cta" id="map">الخريطة</button>' : '<button class="cta" id="next">التالي</button>'}`);
  $('#again').onclick = () => { SFX.click(); loadLevel(LV); };
  if ($('#next')) $('#next').onclick = () => { SFX.click(); loadLevel(LV + 1); };
  if ($('#map')) $('#map').onclick = () => goBack();
}
function levelMenu() {
  card(`<h2>مراحل النول</h2><div class="lvgrid">${LEVELS.map((l, i) => `<button data-i="${i}">${i + 1}<small>${'★'.repeat(save.stars[i] || 0) || '·'}</small></button>`).join('')}</div><button class="cta alt" id="close">✕</button>`);
  $('#card').querySelectorAll('[data-i]').forEach(b => b.onclick = () => { SFX.click(); loadLevel(+b.dataset.i); });
  $('#close').onclick = () => { SFX.click(); hideCover(); };
}
function notifyDone() {
  const total = Math.round(save.stars.reduce((a, b) => a + (b || 0), 0) / LEVELS.length) || 1;
  localStorage.setItem('aleppo.textile.stars', String(total));
  if (EMBED) try { parent.postMessage({ type: 'radaa:done', stars: total, game: 'aleppo', mission: 6, governorate: 'aleppo' }, '*'); } catch (e) { }
}
function goBack() {
  if (sessionStorage.getItem('aleppo.fromWorld') || !EMBED) { location.href = '../index.html'; return; }
  try { parent.postMessage({ type: 'radaa:back', game: 'aleppo', governorate: 'aleppo' }, '*'); } catch (e) { }
}

// ================= الحلقة =================
let last = performance.now(), T = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; T += dt;
  // البكرات تنزلق إلى ثقوبها
  let movingAny = false;
  spoolObjs.forEach(m => { if (m === drag?.obj || !m.userData.target) return; const d = m.position.distanceTo(m.userData.target); if (d > .005) { m.position.lerp(m.userData.target, 1 - Math.pow(.0005, dt)); m.position.y = Math.min(.8, d * .6); movingAny = true; } else m.position.copy(m.userData.target); });
  if (movingAny) rebuildThreadsVisual(); else if (visT && !drag && performance.now() - visT < 200) rebuildThreads();
  markObjs.forEach(s => { const u = s.userData; const k = u.base * (1 + Math.sin(T * 12 + u.ph) * .22 + (Math.random() < .08 ? .4 : 0)); s.scale.set(k, k, 1); s.material.rotation = T * 3 + u.ph; });
  spoolObjs.forEach(m => { if (m.userData.sel.visible) { m.userData.sel.scale.setScalar(1 + Math.sin(T * 6) * .08); m.position.y = .25; } });
  // تيار النجاح: نبضات ضوئية على كل الخيوط الموصلة + القماش يضيء
  if (won) { const k = Math.min(1, (now - flowStart) / 1400); loomParts.fabric.sheetM.emissiveIntensity = k * 1.1; threadMeshes.forEach((m, t) => { const ty = L.threads[t]; if (ty !== 'white') { m.material.emissiveIntensity = .3 + Math.sin(T * 10 - t) * .25; } }); }
  for (let i = fx.length - 1; i >= 0; i--) { const s = fx[i], u = s.userData; u.life -= dt; if (u.a) { u.ph = (u.ph + dt * .9 * u.flow + 1) % 1; s.position.copy(u.a).lerp(u.b, u.ph); s.position.y = u.h; } else { u.v.y -= 14 * dt; s.position.addScaledVector(u.v, dt); } s.material.opacity = Math.max(0, u.life * 1.5); if (u.life <= 0) { scene.remove(s); s.material.dispose(); fx.splice(i, 1); } }
  loomParts.gears.forEach(([g, r]) => g.rotation.x += dt * r * (won ? 2.5 : .25));
  world.userData.lanterns.forEach(l => { const f = .85 + Math.sin(T * 7 + l.ph) * .08 + Math.sin(T * 13 + l.ph) * .05; l.pl.intensity = 9 * f; l.L.rotation.z = Math.sin(T * .8 + l.ph) * .04; });
  tailorTick(dt);
  // الكاميرا
  cam.position.lerp(camGoal.pos, 1 - Math.pow(.02, dt)); const lk = camLook.lerp(camGoal.look, 1 - Math.pow(.02, dt));
  shake = Math.max(0, shake - dt * 2); cam.lookAt(lk.x + (Math.random() - .5) * shake * .3, lk.y + (Math.random() - .5) * shake * .3, lk.z);
  composer.render();
  requestAnimationFrame(frame);
}
const camLook = new THREE.Vector3(0, 0, .5);

// ================= البداية =================
addEventListener('resize', () => { clearTimeout(window.__rz); window.__rz = setTimeout(layout, 120); });
layout();
const hashLv = +((location.hash.match(/^#l(\d)$/) || [])[1] || 0);
const startLv = hashLv ? hashLv - 1 : Math.min(LEVELS.length - 1, save.stars.filter(Boolean).length);
loadLevel(startLv);
fitCamera(); cam.position.copy(camGoal.pos).add(new THREE.Vector3(0, 6, 6)); camLook.copy(camGoal.look);
$('#loading').hidden = true;
requestAnimationFrame(frame);
window.ready = true;
window.__tex = { TP, cam, spoolObjs: () => spoolObjs, slotXZ: s => slotXZ(s), evaluate: () => evalRes, move: doMove, pos: () => pos, load: loadLevel, power: () => $('#power').click(), state: tailorState };
// تحديث ذاتي للرابط
setInterval(async () => { try { const r = await fetch('../siege/version.txt?' + Date.now(), { cache: 'no-store' }); const v = (await r.text()).trim(); if (!window.__ver) window.__ver = v; else if (v !== window.__ver && !won && $('#cover').hidden) location.reload(); } catch (e) { } }, 60000);
