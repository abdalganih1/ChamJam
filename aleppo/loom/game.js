// نول الصور — بطاقة جاكار مثقبة تنزل على خيوط النول: اكبس كل ثقب قبل أن يصل المشط فتُنسج الصورة
// العلم: الثقب = 1 يرفع الخيط، بلا ثقب = 0. هكذا عمل نول جاكار (1804) وهكذا وُلد الحاسوب والصور الرقمية
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LEVELS } from './levels.js';
import { fitCard, idleHint, firstVisible } from '../siege/src/ux.js';

const $ = s => document.querySelector(s);
const EMBED = window.parent !== window;
const SAVE_KEY = 'aleppo.loom';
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
TP.arm.visible = false; TP.claw.visible = false;

// ================= النول =================
const N = 7, S = 1.05, RS = .95, CZ = 2.2, BACK = -8.5, FRONT = 5.6;
const laneX = k => (k - (N - 1) / 2) * S;
const loom = new THREE.Group(); scene.add(loom);
const strip = new THREE.Group(); scene.add(strip);
const cloth = new THREE.Group(); scene.add(cloth);
const warpLines = [];
let PORTRAIT = false;
const cardTex = ctex(256, 64, (g, w, h) => { g.fillStyle = '#c9a46a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(90,60,20,${Math.random() * .12})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 1); } g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, w, 2); for (const x of [8, w - 8]) for (let y = 16; y < h; y += 32) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); } });
const M2 = {
  card: new THREE.MeshStandardMaterial({ map: cardTex, roughness: .9 }),
  hole: new THREE.MeshBasicMaterial({ color: '#05060c' }),
  ring: new THREE.MeshStandardMaterial({ color: '#7a5a2a', roughness: .6, metalness: .3 }),
  punched: new THREE.MeshStandardMaterial({ color: '#ffd76a', emissive: '#ffb020', emissiveIntensity: 1.6 }),
  bug: new THREE.MeshStandardMaterial({ color: '#ff3a2a', emissive: '#ff1a0a', emissiveIntensity: 1.8 }),
  miss: new THREE.MeshStandardMaterial({ color: '#555', emissive: '#300', emissiveIntensity: .4 })
};
function buildLoom() {
  loom.clear(); warpLines.length = 0;
  const W = N * S + 1.4, hw = W / 2;
  const box = (w, h, d, x, y, z, m = M.wood) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; loom.add(b); return b; };
  const bed = new THREE.Mesh(new THREE.BoxGeometry(W, .2, FRONT - BACK), M.felt); bed.position.set(0, -.15, (FRONT + BACK) / 2); bed.receiveShadow = true; loom.add(bed);
  for (const sx of [-1, 1]) { box(.45, .5, FRONT - BACK + .6, sx * (hw + .2), 0, (FRONT + BACK) / 2); box(.5, 5, .5, sx * (hw + .5), 1, BACK - .4); box(.5, 2, .5, sx * (hw + .5), -1, FRONT + .6); }
  box(W + 1.5, .45, .45, 0, 3.4, BACK - .4, M.woodDark);
  // خيوط السدى: خيط لكل حارة، من أسطوانة السدى إلى المشط
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, W + 1, 20), M.wood); beam.rotation.z = Math.PI / 2; beam.position.set(0, 2.9, BACK - .4); loom.add(beam);
  for (let k = 0; k < N; k++) { const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(laneX(k), 2.5, BACK - .4), new THREE.Vector3(laneX(k), .5, CZ - .2), new THREE.Vector3(laneX(k), .12, CZ + .3)]);
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#f0e2b8', transparent: true, opacity: .8 })); loom.add(l); warpLines.push(l); }
  // حارات خفيفة على البطاقة
  for (let k = 0; k < N; k++) { const lane = new THREE.Mesh(new THREE.PlaneGeometry(S * .92, CZ - BACK), new THREE.MeshBasicMaterial({ color: '#7ffcff', transparent: true, opacity: 0, depthWrite: false })); lane.rotation.x = -Math.PI / 2; lane.position.set(laneX(k), .09, (CZ + BACK) / 2); loom.add(lane); lane.userData.lane = k; loom.userData['lane' + k] = lane; }
  // المشط النحاسي: هنا تُنسج الصورة
  const comb = box(W + .6, .3, .3, 0, .35, CZ, M.brass); comb.material = M.brass;
  for (let i = 0; i < 40; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(.03, .5, .05), M.brass); t.position.set(-hw + .2 + i * (W - .4) / 39, .3, CZ); loom.add(t); }
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(W, .25), new THREE.MeshBasicMaterial({ color: '#ffd76a', transparent: true, opacity: .5 })); glow.rotation.x = -Math.PI / 2; glow.position.set(0, .1, CZ); loom.add(glow); loom.userData.glow = glow;
  // أسطوانة القماش في الأمام
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, W + .3, 28), new THREE.MeshStandardMaterial({ map: fabricTex, roughness: .8 })); roll.rotation.z = Math.PI / 2; roll.position.set(0, -.75, FRONT + .5); loom.add(roll); loom.userData.roll = roll;
  for (const sx of [-1, 1]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(.8, .8, .15, 24), M.brass); cap.rotation.z = Math.PI / 2; cap.position.set(sx * (hw + .2), -.75, FRONT + .5); loom.add(cap); }
  // المكوك
  const sh = new THREE.Mesh(new THREE.CapsuleGeometry(.14, .9, 6, 12), new THREE.MeshStandardMaterial({ color: '#8a4a1e', roughness: .5 })); sh.rotation.z = Math.PI / 2; sh.position.set(-hw - 1, .3, CZ + .35); loom.add(sh); loom.userData.shuttle = sh;
  const tip = new THREE.Mesh(new THREE.ConeGeometry(.12, .3, 10), M.brass); tip.rotation.z = -Math.PI / 2; tip.position.y = -.6; sh.add(tip);
}
function placeTailor() {
  const hw = (N * S + 1.4) / 2;
  if (PORTRAIT) { tailor.position.set(hw - .6, 3.5, BACK - .9); tailor.rotation.y = -1.875; tailor.scale.setScalar(.7); }
  else { tailor.position.set(hw + 3, -2.2 + .3, 0); tailor.rotation.y = -2.214; tailor.scale.setScalar(1.05); }
}

// ================= حالة اللعب =================
let LV = 0, Lv = null, rows = [], t = 0, running = false, ended = false, combo = 0, best = 0, hits = 0, total = 0, wrong = 0, bugs = 0, woven = [], cheer = 0, sad = 0;
const HIJAZ = [293.7, 311.1, 370, 392, 440, 466.2, 523.3, 587.3];
const holeGeo = new THREE.CircleGeometry(.3, 24), ringGeo = new THREE.RingGeometry(.3, .38, 24), segGeo = new THREE.PlaneGeometry(N * S + .6, RS * .96);
const pixGeo = new THREE.BoxGeometry(S * .94, .12, RS * .9);
function parse(L) { // الصف 0 = أسفل الصورة (يُنسج أولاً فيظهر قرب اللاعب، فتبدو الصورة معتدلة)
  if (L.bits) { // وضع الألوان: كل سطر صورة = بطاقتان، الأولى خانة «2» والثانية خانة «1»؛ اللون = مجموعهما
    const out = []; picRows(L).slice().reverse().forEach(p => { out.push({ cells: p.map(v => v >> 1 & 1), bit: 2, pix: p }); out.push({ cells: p.map(v => v & 1), bit: 1, pix: p }); }); return out;
  }
  return L.img.slice().reverse().map(line => ({ cells: [...line].map(c => c === '#' ? 1 : c === 'z' ? 2 : 0) }));
}
// ألوان البتّين: 00 خلفية، 01 فيروزي، 10 أحمر، 11 ذهبي
const PAL = ['#0a4a3c', '#3fd0c0', '#e8352b', '#ffd23a'], PCH = { '.': 0, b: 1, r: 2, y: 3 };
const picRows = L => L.img.map(l => [...l].map(c => PCH[c] ?? 0));
// شبكة للرسم على canvas: أرقام 1/2/3 للنمط العادي، و 10+لون لنمط الألوان
const imgGrid = L => L.bits ? picRows(L).map(r => r.map(v => 10 + v)) : L.img.map(l => [...l].map(c => c === '#' ? 1 : c === 'z' ? 2 : 0));
const bitsOf = v => (v >> 1 & 1) + '' + (v & 1);
function legendHTML() { return `<div class="legend">${PAL.map((c, v) => `<span><i style="background:${v ? c : 'transparent'}"></i>${bitsOf(v)}</span>`).join('')}</div>`; }
const cardTint = { 2: M2.card.clone(), 1: M2.card.clone() }; cardTint[2].color.set('#f4b4a4'); cardTint[1].color.set('#a8eadf');
const tagTex = { 2: labelTex('2', '#fff', '#b0302a'), 1: labelTex('1', '#fff', '#2a8f86') }, tagGeo = new THREE.PlaneGeometry(.6, .6);
const LEAD = 4.2;
let vmul = 1, progMode = false, grid = [];
let slowT = 0, gearUsed = false, zSaid = 0;
function rowZ(r) { return CZ - (r + LEAD) * RS + t * Lv.v * vmul * RS; }
/* أصفار مطبوعة على البطاقة: الثقب = 1 والفراغ = 0 */
function digitTex(cells) { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 64; const g = cv.getContext('2d'); g.fillStyle = 'rgba(60,40,20,.55)'; g.font = '900 40px CairoLocal, Cairo, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const W = 512, cw = W * S / (N * S + .6); cells.forEach((c, k) => { if (c) return; g.fillText('0', W / 2 + (k - (N - 1) / 2) * cw, 34); }); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
const digGeo = new THREE.PlaneGeometry(N * S + .6, RS * .96);
function loadLevel(i) {
  LV = i; Lv = LEVELS[i]; const data = parse(Lv); progMode = !!Lv.prog; vmul = progMode ? 1.7 : 1; $('#prog').hidden = true; document.body.classList.remove('prog'); strip.clear(); cloth.clear(); rows.forEach(R => R.pend && scene.remove(R.pend)); rows = []; woven = []; t = 0; running = false; ended = false; combo = 0; best = 0; hits = 0; wrong = 0; bugs = 0; total = 0;
  data.forEach((D, r) => { const cells = D.cells;
    const g = new THREE.Group(); strip.add(g);
    const seg = new THREE.Mesh(segGeo, D.bit ? cardTint[D.bit] : M2.card); seg.rotation.x = -Math.PI / 2; seg.receiveShadow = true; g.add(seg);
    if (!progMode) { const dg = new THREE.Mesh(digGeo, new THREE.MeshBasicMaterial({ map: digitTex(cells), transparent: true, depthWrite: false })); dg.rotation.x = -Math.PI / 2; dg.position.y = .008; g.add(dg); }
    const holes = cells.map((c, k) => { if (!c) return null; if (c === 1) total++; if (progMode) return null;
      const ring = new THREE.Mesh(ringGeo, M2.ring); ring.rotation.x = -Math.PI / 2; ring.position.set(laneX(k), .012, 0); g.add(ring);
      const h = new THREE.Mesh(holeGeo, c === 2 ? M2.bug : M2.hole); h.rotation.x = -Math.PI / 2; h.position.set(laneX(k), .015, 0); g.add(h); return h; });
    if (D.bit) { const tg = new THREE.Mesh(tagGeo, new THREE.MeshBasicMaterial({ map: tagTex[D.bit], transparent: true, depthWrite: false })); tg.rotation.x = -Math.PI / 2; tg.position.set(-(N * S / 2 + .95), .25, 0); g.add(tg); }
    rows.push({ bit: D.bit, pix: D.pix, cells, g, holes, punched: cells.map(() => false), stain: cells.map(() => false), zero: cells.map(() => false), cut: cells.map(() => false), zm: [], done: false });
  });
  planZero(); slowT = 0; gearUsed = false; gearUI();
  $('#lvN').textContent = (i + 1) + '/' + LEVELS.length; drawTarget(); updateHUD(); placeStrip();
  card(`<h2>${Lv.name}</h2>${i === 0 ? '<div class="story">زيرو خرّب نول الحرير اللي بينسج ألياف سيلك لينك: رجّع الصورة بإيدك</div>' : ''}<canvas id="tgt2" width="140" height="${Math.round(140 / 7 * Lv.img.length)}"></canvas>
    <div class="chips">${progMode ? '<span class="chip">✍️ إنت المبرمج: اكتب البطاقة بنفسك</span>' : ''}${i === 0 ? '<span class="chip">👆 اكبس كل ثقب قبل ما يوصل للمشط</span><span class="chip">🕳️ = 1 · ▢ = 0</span>' : ''}${Lv.bits && progMode ? `<span class="chip">🎨 اختار لون وارسم: كل لون رقمه بتّين</span>${legendHTML()}` : ''}${Lv.bits && !progMode ? `<span class="chip">٢ بطاقة لكل سطر: خانة «2» + خانة «1» = اللون</span>${legendHTML()}` : ''}${Lv.zt ? '<span class="chip">✂️ خيط زيرو الأحمر؟ اكبسه لتقطعه</span>' : ''}</div><button class="cta" id="go">يلا</button>`);
  paintImg($('#tgt2'), imgGrid(Lv), Lv.color, true);
  $('#go').onclick = () => { audio(); hideCover(); if (progMode) openProg(); else countdown(); };
}
function countdown() { if (Lv.zt && window.RADAA_ZERO && !progMode) { zSaid = 1; RADAA_ZERO.say(['خيطي الأحمر أسرع من إيدك.', 'خيط غلط واحد… والصورة كلها بتخرب.'][LV % 2], 2200); } let n = 3; const tick = () => { if (n === 0) { $('#toast').hidden = true; tone(587, .3, 'triangle', .15); running = true; return; } toast(String(n), 'info'); tone(392, .12, 'triangle', .12); n--; setTimeout(tick, 600); }; tick(); }
function placeStrip() { rows.forEach((R, r) => { const z = rowZ(r); R.g.position.set(0, .02, z); R.g.visible = !R.done && z > BACK - .5 && z < CZ + .6; }); }

// ================= الإدخال: كبسة على الحارة =================
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
canvas.addEventListener('pointerdown', e => {
  audio(); if (!running || ended) return;
  ndc.set(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1); ray.setFromCamera(ndc, cam);
  const p = new THREE.Vector3(); if (!ray.ray.intersectPlane(plane, p)) return;
  // الحارات أعمدة بطول الشاشة كلها: أقرب حارة بالأفقي (مكان الكبسة العمودي ما بيهم)
  const sx = k => new THREE.Vector3(laneX(k), 0, CZ - 1.5 * RS).project(cam).x;
  const px = e.clientX / innerWidth * 2 - 1, xs = Array.from({ length: N }, (_, k) => sx(k)), sp = Math.abs(xs[1] - xs[0]);
  let k = 0; xs.forEach((x, i) => { if (Math.abs(x - px) < Math.abs(xs[k] - px)) k = i; });
  if (Math.abs(xs[k] - px) > sp * .9) return;
  tapLane(k);
});
addEventListener('keydown', e => { const k = '1234567'.indexOf(e.key); if (k >= 0 && running) tapLane(k); });
function tapLane(k) {
  flashLane(k);
  // أقرب ثقب غير مكبوس في هذه الحارة، ظاهر وقبل المشط
  let best = null, bz = -1e9;
  rows.forEach((R, r) => { if (R.done || R.punched[k] || !(R.cells[k] || (R.zero[k] && R.zshow && !R.cut[k]))) return; const z = rowZ(r); if (z > CZ + .3 || z < CZ - 6.5 * RS) return; if (z > bz) { bz = z; best = R; } });
  if (best) {
    if (!best.cells[k]) { cutZero(best, k, bz); updateHUD(); return; }
    best.punched[k] = true;
    if (best.cells[k] === 2) { bugs++; best.holes[k].material = M2.bug; best.holes[k].scale.setScalar(1.4); buzz(); sad = 1.5; combo = 0; toast('🐞 هاد ثقب فيروس!'); }
    else { hits++; best.holes[k].material = M2.punched; tone(HIJAZ[k], .35, 'triangle', .16); tone(HIJAZ[k] * 2, .15, 'sine', .05); sparks(laneX(k), bz, '#ffd76a', 6); }
  } else {
    // كبسة على مكان بلا ثقب: خيط إضافي ينرفع = نقطة غلط بالقماش
    wrong++; combo = 0; buzz();
    const next = rows.find((R, r) => !R.done && rowZ(r) > CZ - 6.5 * RS); if (next) next.stain[k] = true;
  }
  updateHUD();
}
function buzz() { tone(110, .18, 'square', .08); noise(.1, .15, 600); }
function flashLane(k) { const l = loom.userData['lane' + k]; if (l) l.material.opacity = .28; }

// ================= النسج عند المشط =================
function weaveRow(R, r) {
  R.done = true; R.g.visible = false;
  R.zero.forEach((z, k) => { if (z && !R.cut[k]) { R.stain[k] = true; bugs++; zeroWins(); } });
  if (R.bit) { weaveColor(R, r); return; }
  const res = R.cells.map((c, k) => (c === 1 && R.punched[k]) ? 1 : (c === 2 && R.punched[k]) || R.stain[k] ? 2 : c === 1 ? 3 : 0);
  woven.push(res);
  const perfect = res.every((v, k) => v !== 2 && v !== 3);
  if (perfect && R.cells.some(c => c === 1)) { combo++; best = Math.max(best, combo); if (combo >= 3) cheer = 1.2; } else if (res.some(v => v === 2 || v === 3)) { combo = 0; sad = 1; }
  // صف القماش: بكسلات منسوجة (ذهبي = صح، أحمر = غلط، رمادي = ثقب فاتك)
  const g = new THREE.Group(); cloth.add(g); g.position.set(0, .06, CZ + .45);
  const base = new THREE.Mesh(new THREE.BoxGeometry(N * S, .06, RS * .96), new THREE.MeshStandardMaterial({ color: '#0a4a3c', roughness: .85 })); g.add(base);
  res.forEach((v, k) => { if (!v) return; const m = new THREE.Mesh(pixGeo, v === 1 ? new THREE.MeshStandardMaterial({ color: Lv.color, roughness: .5, metalness: .2, emissive: Lv.color, emissiveIntensity: .25 }) : v === 2 ? M2.bug : M2.miss); m.position.set(laneX(k), .07, 0); m.castShadow = true; g.add(m); if (v === 3) m.scale.set(.4, 1, .4); });
  cloth.children.forEach(c => { if (c !== g) c.userData.tz = (c.userData.tz ?? c.position.z) + RS; }); g.userData.tz = CZ + .45;
  // المكوك يطير ويرفع الخيوط
  shuttleT = 0; liftT = .35; tone(140, .12, 'sine', .25); noise(.08, .25, 2500);
  if (perfect) sparks(0, CZ, Lv.color, 10);
  updateHUD();
}
// نمط الألوان: بطاقة «2» ترفع خيوطها وتنتظر، وبطاقة «1» بعدها تكمل اللون: قيمة البكسل = 2×الأولى + 1×الثانية
function bitOf(R, k) { return (R.cells[k] ? R.punched[k] : R.stain[k]) ? 1 : 0; }
function weaveColor(R, r) {
  liftT = .35; tone(140, .1, 'sine', .2);
  if (R.bit === 2) { // خانة «2» تنرفع وتستنى فوق المشط لحتى تجي خانة «1»
    const pg = new THREE.Group(); pg.position.set(0, .55, CZ); scene.add(pg); R.pend = pg;
    R.cells.forEach((c, k) => { if (!bitOf(R, k)) return; const m = new THREE.Mesh(pixGeo, new THREE.MeshBasicMaterial({ color: PAL[2], transparent: true, opacity: .8 })); m.scale.set(.6, 1, .6); m.position.x = laneX(k); pg.add(m); });
    updateHUD(); return; }
  const H = rows[r - 1]; if (H.pend) { scene.remove(H.pend); H.pend = null; }
  const val = R.cells.map((c, k) => 2 * bitOf(H, k) + bitOf(R, k)), ok = val.map((v, k) => v === R.pix[k]);
  woven.push(val.map((v, k) => v ? 10 + v : (R.pix[k] ? 3 : 0)));
  const perfect = ok.every(Boolean);
  if (perfect && R.pix.some(Boolean)) { combo++; best = Math.max(best, combo); if (combo >= 3) cheer = 1.2; } else if (!perfect) { combo = 0; sad = 1; }
  const g = new THREE.Group(); cloth.add(g); g.position.set(0, .06, CZ + .45);
  g.add(new THREE.Mesh(new THREE.BoxGeometry(N * S, .06, RS * .96), new THREE.MeshStandardMaterial({ color: PAL[0], roughness: .85 })));
  val.forEach((v, k) => { const miss = !v && R.pix[k]; if (!v && !miss) return; const col = miss ? '#555' : PAL[v];
    const m = new THREE.Mesh(pixGeo, new THREE.MeshStandardMaterial({ color: col, roughness: .5, metalness: .2, emissive: col, emissiveIntensity: miss ? 0 : .25 })); m.position.set(laneX(k), .07, 0); if (miss) m.scale.set(.4, 1, .4); if (!ok[k] && !miss) m.scale.set(.75, 1, .75); m.castShadow = true; g.add(m); });
  cloth.children.forEach(c => { if (c !== g) c.userData.tz = (c.userData.tz ?? c.position.z) + RS; }); g.userData.tz = CZ + .45;
  shuttleT = 0; noise(.08, .25, 2500); if (perfect) sparks(0, CZ, PAL[3], 10);
  updateHUD();
}
let shuttleT = 9, liftT = 0, fx = [];
const sparkTexL = TEX.live;
function sparks(x, z, color, n) { for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTexL, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.position.set(x, .4, z); s.scale.setScalar(.35); s.userData = { v: new THREE.Vector3((Math.random() - .5) * 5, Math.random() * 5 + 2, (Math.random() - .5) * 3), life: .6 }; scene.add(s); fx.push(s); } }

// ================= الكاميرا =================
let camGoal = { pos: new THREE.Vector3(0, 14, 12), look: new THREE.Vector3(0, 0, 0) };
const camLook = new THREE.Vector3();
function fitCamera() {
  const w = innerWidth, h = innerHeight; cam.aspect = w / h; cam.fov = h > w ? 50 : 38; cam.updateProjectionMatrix();
  // الموبايل (طول أو عرض قصير): الكاميرا بتقرّب لحد المشط وشوي من القماش، حتى تصير كل حارة ≥٤٠px تحت الإصبع
  const shortL = !PORTRAIT && h < 520, near = PORTRAIT || shortL, hw = N * S / 2 + (near ? .2 : .9), fz = near ? CZ + 1.6 : FRONT + 1, bz = near ? BACK + 3 : BACK + 1.5;
  const pts = [[-hw, bz], [hw, bz], [-hw, fz], [hw, fz]].map(([x, z]) => new THREE.Vector3(x, 0, z));
  if (!PORTRAIT && !shortL) pts.push(new THREE.Vector3(hw + 4, 3.4, 0));
  const top = shortL ? 50 : 70, bot = shortL ? 8 : 70, yTop = 1 - 2 * top / h, yBot = -1 + 2 * bot / h, xm = 1 - 2 * 10 / w;
  const dir = new THREE.Vector3(0, PORTRAIT ? 1.5 : 1.15, 1).normalize(), look = new THREE.Vector3(PORTRAIT || shortL ? 0 : 1.6, 0, (BACK + FRONT) / 2 + .8), c = cam.clone();
  for (let d = 6; d < 80; d += .25) { c.position.copy(look).addScaledVector(dir, d); c.lookAt(look); c.updateMatrixWorld();
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9; pts.forEach(p => { const q = p.clone().project(c); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); });
    if (x1 - x0 <= 2 * xm && y1 - y0 <= yTop - yBot) { const halfH = Math.tan(c.fov * Math.PI / 360) * d, dy = (y0 + y1) / 2 - (yTop + yBot) / 2; const lk = look.clone(); lk.z -= dy * halfH / Math.max(.3, dir.y) * .9; camGoal = { pos: lk.clone().addScaledVector(dir, d), look: lk }; return; } }
}
function layout() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setSize(w, h); bloom.resolution.set(w / 2, h / 2); const P = h > w * 1.05; if (P !== PORTRAIT || !loom.children.length) { PORTRAIT = P; buildLoom(); placeTailor(); } fitCamera(); }

// ================= الواجهة =================
function updateHUD() { $('#combo b').textContent = combo; $('#combo').classList.toggle('hot', combo >= 3); const seen = rows.reduce((a, R) => a + (R.done ? R.cells.filter(c => c === 1).length : 0), 0), den = ended ? total : Math.max(seen, hits), acc = den ? Math.max(0, Math.round((hits - wrong - bugs) / den * 100)) : 100; $('#acc b').textContent = acc + '%'; }
function paintImg(cv, grid, color, isTarget) { if (!cv) return; const g = cv.getContext('2d'), w = cv.width, h = cv.height, cw = w / N, ch = h / grid.length; g.fillStyle = '#0a4a3c'; g.fillRect(0, 0, w, h);
  grid.forEach((row, y) => row.forEach((v, x) => { if (!v || v === 10) return; g.fillStyle = v > 10 ? PAL[v - 10] : v === 1 ? color : v === 2 ? (isTarget ? '#ff3a2a55' : '#ff3a2a') : '#666'; const s = v === 3 ? .35 : .9; g.fillRect(x * cw + cw * (1 - s) / 2, y * ch + ch * (1 - s) / 2, cw * s, ch * s); })); }
function drawTarget() { const cv = $('#tgt'); cv.height = Math.round(cv.width / N * Lv.img.length); paintImg(cv, imgGrid(Lv), Lv.color, true); const lg = $('#tgtBox .legend'); if (lg) lg.remove(); if (Lv.bits) $('#tgtBox').insertAdjacentHTML('beforeend', legendHTML()); }
let toastT = 0; function toast(tx, cls = '') { const el = $('#toast'); el.textContent = tx; el.className = cls; el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; clearTimeout(toastT); toastT = setTimeout(() => el.hidden = true, 1200); }
function hideCover() { $('#cover').hidden = true; }
function card(html) { $('#card').innerHTML = html; $('#cover').hidden = false; fitCard($('#card')); }
function finish() {
  ended = true; running = false;
  const acc = total ? Math.max(0, (hits - wrong - bugs) / total) : 0, st = acc >= .95 ? 3 : acc >= .8 ? 2 : acc >= .6 ? 1 : 0;
  if (st) { save.stars[LV] = Math.max(save.stars[LV] || 0, st); persist(); SFX.win(); cheer = 3; } else { buzz(); sad = 2; }
  const last = LV === LEVELS.length - 1; if (st && last) notifyDone();
  const mine = woven.slice().reverse();
  setTimeout(() => {
    card(`<h2>${st ? (st === 3 ? 'نسيج مثالي!' : 'انتسجت!') : 'القماش خربان!'}</h2>
    <div class="cmp"><div><canvas id="cA" width="120" height="${Math.round(120 / N * mine.length)}"></canvas><small>المطلوب</small></div><div><canvas id="cB" width="120" height="${Math.round(120 / N * mine.length)}"></canvas><small>قماشك</small></div></div>
    ${st ? `<div class="stars">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</div>` : ''}<div class="chips"><span class="chip">🎯 ${Math.round(acc * 100)}%</span>${best >= 3 ? `<span class="chip">🔥 ×${best}</span>` : ''}<span class="chip">${Lv.fact}</span></div>
    ${st && last ? '<div class="reward"><small>🎁 مكافأة</small><b>بطاقة الجاكار المثقّبة</b><span>«ثقوبها تحفظ ما يتكرّر.»</span></div>' : ''}
    <div class="btns"><button class="cta alt" id="again">↺ مرة تانية</button>${st ? (last ? '<button class="cta next" id="map">التالي</button>' : '<button class="cta next" id="next">التالي</button>') : ''}</div>`);
    paintImg($('#cA'), imgGrid(Lv), Lv.color, true); paintImg($('#cB'), mine, Lv.color, false);
    $('#again').onclick = () => { SFX.click(); loadLevel(LV); hideCover(); if (progMode) openProg(); else countdown(); };
    if ($('#next')) $('#next').onclick = () => { SFX.click(); loadLevel(LV + 1); };
    if ($('#map')) $('#map').onclick = () => goBack(true);
  }, 900);
}
function levelMenu() { if (running) return; card(`<h2>بطاقات النول</h2><div class="lvgrid">${LEVELS.map((l, i) => `<button data-i="${i}">${i + 1}<small>${'★'.repeat(save.stars[i] || 0) || '·'}</small></button>`).join('')}</div><button class="cta alt" id="close">✕</button>`); $('#card').querySelectorAll('[data-i]').forEach(b => b.onclick = () => { SFX.click(); loadLevel(+b.dataset.i); }); $('#close').onclick = () => { SFX.click(); hideCover(); }; }
$('#lvl').onclick = () => { audio(); SFX.click(); levelMenu(); };
$('#back').onclick = () => goBack();
$('#snd').onclick = () => { audio(); soundOn = !soundOn; $('#snd').textContent = soundOn ? '🔊' : '🔇'; };
function notifyDone() { const tot = Math.max(1, Math.round(save.stars.reduce((a, b) => a + (b || 0), 0) / LEVELS.length)); localStorage.setItem('aleppo.loom.stars', String(tot)); if (EMBED) try { parent.postMessage({ type: 'radaa:done', stars: tot, game: 'aleppo', mission: 6, governorate: 'aleppo' }, '*'); } catch (e) { } }
// من عالم حلب: زر الفوز الأخير بيرجّع للعالم والعلامة الجاية بتلمع؛ بس لما تخلص الألعاب الأربعة بيرجع للخريطة (بطاقات الاكتشاف + تحرير حلب)
// كل ألعاب حلب الأربعة انحسبت؟ (حفظ الخريطة: m بالترتيب + ex اللي انربح جوّا العالم)
function aleppoAllDone() { try { const pv = JSON.parse(localStorage.getItem('radaa.map.v1')).prov['SYR-HL'], a = (pv.m || []).slice(); for (const i in (pv.ex || {})) a[+i] = 1; return [0, 1, 2, 3].every(i => a[i] != null); } catch (e) { return false; } }
function goBack(final) { if (!EMBED || (sessionStorage.getItem('aleppo.fromWorld') && !(final && aleppoAllDone()))) { location.href = '../index.html'; return; } try { parent.postMessage({ type: 'radaa:back', game: 'aleppo', governorate: 'aleppo' }, '*'); } catch (e) { } }

// ================= الحلقة =================
let last = performance.now(), T = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; T += dt;
  if (running) {
    slowT = Math.max(0, slowT - dt); t += dt * (slowT > 0 ? .5 : 1); zeroTick(dt);
    rows.forEach((R, r) => { if (!R.done && rowZ(r) >= CZ) weaveRow(R, r); });
    if (rows.every(R => R.done) && !ended) finish();
  }
  placeStrip();
  rows.forEach(R => R.holes.forEach((h, k) => { if (h && R.punched[k] && R.cells[k] === 1) h.scale.setScalar(1 + Math.sin(T * 10 + k) * .08); }));
  for (let k = 0; k < N; k++) { const l = loom.userData['lane' + k]; if (l) l.material.opacity = Math.max(0, l.material.opacity - dt * 1.4); }
  cloth.children.forEach(c => { if (c.userData.tz != null) c.position.z += (c.userData.tz - c.position.z) * Math.min(1, dt * 10); c.visible = c.position.z < FRONT + .1; });
  // المكوك ورفع الخيوط
  shuttleT += dt; const sh = loom.userData.shuttle, hw = N * S / 2 + 1.2; if (sh) { const k = Math.min(1, shuttleT / .3); sh.position.x = -hw + k * hw * 2; sh.visible = k < 1; }
  liftT = Math.max(0, liftT - dt); warpLines.forEach((l, k) => { l.position.y = liftT > 0 ? Math.sin(liftT / .35 * Math.PI) * .25 : 0; });
  if (loom.userData.glow) loom.userData.glow.material.opacity = .35 + Math.sin(T * 6) * .15;
  if (loom.userData.roll) loom.userData.roll.rotation.x -= dt * (running ? .6 : .05);
  for (let i = fx.length - 1; i >= 0; i--) { const s = fx[i], u = s.userData; u.life -= dt; u.v.y -= 12 * dt; s.position.addScaledVector(u.v, dt); s.material.opacity = Math.max(0, u.life / .6); if (u.life <= 0) { scene.remove(s); fx.splice(i, 1); } }
  // الخياط يتفاعل
  cheer = Math.max(0, cheer - dt); sad = Math.max(0, sad - dt);
  TP.head.position.y = 2.55 + (cheer > 0 ? Math.abs(Math.sin(T * 10)) * .18 : 0); TP.head.rotation.z = sad > 0 ? -.3 : Math.sin(T * 1.5) * .05;
  TP.zzz.visible = !running && !ended; TP.zzz.position.y = 3.9 + (T * .4 % 1) * .6; TP.bang.visible = false;
  TP.glassM.emissive.set(cheer > 0 ? '#3fffe0' : sad > 0 ? '#ff2a1a' : '#ffb040'); TP.glassM.emissiveIntensity = running ? 2.4 : .6;
  TP.hair.visible = sad > 0 && bugs > 0; TP.must.rotation.x = cheer > 0 ? T * 20 : 0;
  TP.legs.forEach((l, i) => l.rotation.z = Math.sin(T * (cheer ? 10 : 1.5) + i) * (cheer ? .3 : .05));
  world.userData.lanterns.forEach(l => { l.pl.intensity = 9 * (.88 + Math.sin(T * 7 + l.ph) * .08); });
  cam.position.lerp(camGoal.pos, 1 - Math.pow(.02, dt)); camLook.lerp(camGoal.look, 1 - Math.pow(.02, dt)); cam.lookAt(camLook);
  composer.render(); requestAnimationFrame(frame);
}

// ================= البداية =================
addEventListener('resize', () => { clearTimeout(window.__rz); window.__rz = setTimeout(layout, 120); });
layout();
loadLevel(Math.min(LEVELS.length - 1, save.stars.filter(Boolean).length));
cam.position.copy(camGoal.pos).add(new THREE.Vector3(0, 6, 6)); camLook.copy(camGoal.look);
$('#loading').hidden = true; requestAnimationFrame(frame); window.ready = true;

// ================= خيوط زيرو: يتسلل خيط أحمر على البطاقة، اقطعه بكبسة في وقته وإلا خرّب القماش =================
const zMat = new THREE.MeshBasicMaterial({ color: '#ff2a1a', transparent: true, opacity: .95 }), zHeadMat = new THREE.MeshBasicMaterial({ map: labelTex('◉', '#ffe0d0', '#d0180c'), transparent: true, depthWrite: false });
const zHeadGeo = new THREE.CircleGeometry(.46, 24);
const Z = () => window.RADAA_ZERO;
function planZero() {
  zSaid = 0; if (progMode || !Lv.zt) return;
  const cand = []; rows.forEach((R, r) => { if (r < 2) return; R.cells.forEach((c, k) => { if (!c) cand.push([r, k]); }); });
  const used = new Set(); let n = Lv.zt, guard = 0;
  while (n > 0 && cand.length && guard++ < 200) { const [r, k] = cand[Math.floor(Math.random() * cand.length)]; if ([...used].some(u => Math.abs(u - r) < 2)) continue; used.add(r); rows[r].zero[k] = true; n--; }
}
function zeroTick(dt) {
  rows.forEach((R, r) => {
    if (R.done || R.zshow || !R.zero.some(Boolean)) return;
    if (rowZ(r) < CZ - 6.2 * RS) return;
    R.zshow = true; R.zt = 0;
    R.zero.forEach((z, k) => { if (!z) return;
      const from = k < N / 2 ? -1 : 1, x0 = from * (N * S / 2 + .3), x1 = laneX(k), len = Math.abs(x1 - x0);
      const strand = new THREE.Mesh(new THREE.BoxGeometry(1, .08, .2), zMat); strand.position.set((x0 + x1) / 2, .04, 0); strand.userData = { len, x0, x1 }; strand.scale.x = .01; R.g.add(strand);
      const head = new THREE.Mesh(zHeadGeo, zHeadMat); head.rotation.x = -Math.PI / 2; head.position.set(x0, .05, 0); R.g.add(head);
      R.zm.push({ k, strand, head });
    });
    noise(.25, .2, 900, 0, 4); tone(90, .3, 'sawtooth', .06, 0, .5);
    if (Z()) Z().glitch();
  });
  rows.forEach(R => { if (!R.zshow || R.done) return; R.zt += dt; const k2 = Math.min(1, R.zt / .45);
    R.zm.forEach(m => { const u = m.strand.userData; if (R.cut[m.k]) return; m.strand.scale.x = u.len * k2; m.strand.position.x = u.x0 + (u.x1 - u.x0) * k2 / 2; m.head.position.x = u.x0 + (u.x1 - u.x0) * k2; m.head.scale.setScalar(1 + Math.sin(T * 14) * .15); }); });
}
function cutZero(R, k, z) {
  R.cut[k] = true; R.punched[k] = true;
  const m = R.zm.find(m => m.k === k); if (m) { m.strand.visible = false; m.head.visible = false; }
  combo++; best = Math.max(best, combo); cheer = 1; sparks(laneX(k), z, '#ff6a4a', 10); sparks(laneX(k), z, '#ffd76a', 6);
  tone(1320, .08, 'square', .06); tone(880, .2, 'triangle', .12, .05); toast('✂️ قطعت خيط زيرو!', 'good');
}
function zeroWins() { sad = 1.2; if (Z()) Z().glitch(); }
// ترس الزيتون (أداة من معصرة إدلب): صغير يدير كبيراً… فيُبطئ النول ثواني
function gearUI() {
  let b = $('#gear'); const has = !!(window.RADAA_TOOLS && window.RADAA_TOOLS.has && window.RADAA_TOOLS.has('olive_gear'));
  if (!has || progMode) { if (b) b.hidden = true; return; }
  if (!b) { b = document.createElement('button'); b.id = 'gear'; b.className = 'rb gear'; b.title = 'ترس الزيتون'; b.innerHTML = '⚙️<i>🫒</i>'; $('#ui').append(b);
    b.onpointerdown = e => { e.preventDefault(); if (!running || gearUsed) return; gearUsed = true; slowT = 5; b.classList.add('used'); tone(160, .5, 'triangle', .14, 0, .6); toast('⚙️ ترس الزيتون: النول أبطأ', 'info'); }; }
  b.hidden = false; b.classList.toggle('used', gearUsed);
}
if (window.RADAA_TOOLS && window.RADAA_TOOLS.ready) window.RADAA_TOOLS.ready.then(() => gearUI());
// ضو بينبض بعد ٥ ثواني وقوف: زر البطاقة، أو الخانة الغلط بالبرنامج، أو حارة الثقب الجاي
idleHint(() => {
  if (!$('#cover').hidden) return firstVisible('#card .cta:not(.alt)') || firstVisible('#card .cta');
  if (!$('#prog').hidden) { const T0 = progTarget(); for (let r = T0.length - 1; r >= 0; r--) for (let k = 0; k < N; k++) if (grid[r][k] !== T0[r][k]) {
    if (Lv.bits && brush !== T0[r][k] && T0[r][k]) return $(`#prog .brushes button[data-v="${T0[r][k]}"]`);
    return $(Lv.bits ? `#prog .pgrid button[data-p="${r}"][data-k="${k}"]` : `#prog .pgrid button[data-r="${r}"][data-k="${k}"]`); }
    return $('#run'); }
  if (!running) return null;
  let bz = -1e9, bk = -1; rows.forEach((R, r) => { if (R.done) return; const z = rowZ(r); if (z > CZ || z < CZ - 6.5 * RS) return; R.cells.forEach((c, k) => { if ((c === 1 || (R.zero[k] && R.zshow && !R.cut[k])) && !R.punched[k] && z > bz) { bz = z; bk = k; } }); });
  return bk < 0 ? null : () => { const l = loom.userData['lane' + bk]; if (l) l.material.opacity = .6; };
}, 5000);

// ================= وضع المبرمج: اللاعب يثقب البطاقة بنفسه، والنول ينفّذ حرفياً =================
function openProg() {
  if (Lv.bits) return openProgColor();
  const H = rows.length; grid = rows.map(() => Array(N).fill(0));
  const el = $('#prog'); el.hidden = false; document.body.classList.add('prog');
  el.innerHTML = `<div class="pgrid" style="--r:${H}">${rows.slice().reverse().map((R, ri) => { const r = H - 1 - ri; return R.cells.map((c, k) => `<button data-r="${r}" data-k="${k}" class="${c === 1 ? 'ghost' : ''}">0</button>`).join(''); }).join('')}</div><button class="cta" id="run">▶ شغّل النول</button>`;
  el.querySelectorAll('.pgrid button').forEach(b => b.onpointerdown = e => { e.preventDefault(); audio(); const r = +b.dataset.r, k = +b.dataset.k; grid[r][k] ^= 1; b.textContent = grid[r][k]; autoRun(); b.classList.toggle('on', !!grid[r][k]); if (grid[r][k]) tone(HIJAZ[k], .2, 'triangle', .12); else tone(200, .06, 'square', .04); });
  $('#run').onclick = () => { SFX.click(); runProg(); };
}
// إذا صار البرنامج مطابق للصورة: النول يشتغل لحاله بلا زر
function progTarget() { return Lv.bits ? picRows(Lv).slice().reverse() : rows.map(R => R.cells.map(c => c === 1 ? 1 : 0)); }
function autoRun() { const T0 = progTarget(); if (grid.every((row, r) => row.every((v, k) => v === T0[r][k]))) { clearTimeout(window.__arun); window.__arun = setTimeout(() => { if (!$('#prog').hidden) { toast('✅ برنامجك مطابق!', 'good'); runProg(); } }, 500); } }
function runProg() {
  if (Lv.bits) return runProgColor();
  $('#prog').hidden = true; document.body.classList.remove('prog');
  rows.forEach((R, r) => { R.cells.forEach((c, k) => { if (!grid[r][k]) return;
    const ring = new THREE.Mesh(ringGeo, M2.ring); ring.rotation.x = -Math.PI / 2; ring.position.set(laneX(k), .012, 0); R.g.add(ring);
    const h = new THREE.Mesh(holeGeo, M2.punched); h.rotation.x = -Math.PI / 2; h.position.set(laneX(k), .015, 0); R.g.add(h); R.holes[k] = h;
    R.punched[k] = true; if (c === 1) hits++; else { wrong++; R.stain[k] = true; } }); });
  toast('⚙️ النول عم ينفّذ برنامجك', 'info'); running = true; updateHUD();
}
// وضع المبرمج بالألوان: اختر لوناً (يظهر رقمه بالبتّين) وارسم، ثم النول يثقب بطاقة «2» وبطاقة «1» لكل سطر
let brush = 3;
function openProgColor() {
  const P = rows.length / 2; grid = Array.from({ length: P }, () => Array(N).fill(0));
  const el = $('#prog'); el.hidden = false; document.body.classList.add('prog');
  const cells = []; for (let pi = P - 1; pi >= 0; pi--) for (let k = 0; k < N; k++) { const tv = picRows(Lv).slice().reverse()[pi][k]; cells.push(`<button data-p="${pi}" data-k="${k}" class="${tv ? 'ghost' : ''}" style="--g:${PAL[tv]}">00</button>`); }
  el.innerHTML = `<div class="brushes">${PAL.map((c, v) => `<button data-v="${v}" style="--c:${v ? c : '#d9c9a4'}">${bitsOf(v)}</button>`).join('')}</div><div class="pgrid color" style="--r:${P}">${cells.join('')}</div><button class="cta" id="run">▶ شغّل النول</button>`;
  const setBrush = v => { brush = v; el.querySelectorAll('.brushes button').forEach(b => b.classList.toggle('on', +b.dataset.v === v)); };
  setBrush(brush);
  el.querySelectorAll('.brushes button').forEach(b => b.onpointerdown = e => { e.preventDefault(); audio(); setBrush(+b.dataset.v); tone(300 + 120 * brush, .12, 'triangle', .1); });
  el.querySelectorAll('.pgrid button').forEach(b => b.onpointerdown = e => { e.preventDefault(); audio(); const p = +b.dataset.p, k = +b.dataset.k; grid[p][k] = grid[p][k] === brush ? 0 : brush; const v = grid[p][k];
    b.textContent = bitsOf(v); b.style.background = v ? PAL[v] : ''; autoRun(); b.classList.toggle('on', !!v); if (v) tone(HIJAZ[k], .2, 'triangle', .12); else tone(200, .08, 'sine', .08); });
  $('#run').onclick = () => { SFX.click(); runProg(); };
}
function runProgColor() {
  $('#prog').hidden = true; document.body.classList.remove('prog');
  rows.forEach((R, r) => { const p = r >> 1; R.cells.forEach((c, k) => { const bit = R.bit === 2 ? grid[p][k] >> 1 & 1 : grid[p][k] & 1; if (!bit) return;
    const ring = new THREE.Mesh(ringGeo, M2.ring); ring.rotation.x = -Math.PI / 2; ring.position.set(laneX(k), .012, 0); R.g.add(ring);
    const h = new THREE.Mesh(holeGeo, M2.punched); h.rotation.x = -Math.PI / 2; h.position.set(laneX(k), .015, 0); R.g.add(h); R.holes[k] = h;
    if (c === 1) { R.punched[k] = true; hits++; } else { wrong++; R.stain[k] = true; } }); });
  toast('⚙️ النول عم ينفّذ برنامجك', 'info'); running = true; updateHUD();
}
window.__loom = { lanes: () => Array.from({ length: N }, (_, k) => Math.round((new THREE.Vector3(laneX(k), 0, CZ - 1.5 * RS).project(cam).x + 1) / 2 * innerWidth)), cz: () => [CZ, RS], rowsFull: () => rows, gear: () => { gearUsed = false; slowT = 5; }, zrows: () => rows.map(R => R.zero.some(Boolean) ? (R.zshow ? 'S' : 'z') : '.').join(''), prog: () => grid, setGrid: g => { grid = g; }, runProg, openProg,  tap: tapLane, load: loadLevel, start: () => { hideCover(); running = true; }, st: () => ({ t, hits, wrong, bugs, total, ended, rows: rows.length }), rowZ: r => rowZ(r), rowsData: () => rows.map(R => R.cells), adv: s => { for (let i = 0; i < s * 60 && running; i++) { t += 1 / 60; rows.forEach((R, r) => { if (!R.done && rowZ(r) >= CZ) weaveRow(R, r); }); if (rows.every(R => R.done) && !ended) finish(); } } };
setInterval(async () => { try { const r = await fetch('../siege/version.txt?' + Date.now(), { cache: 'no-store' }); const v = (await r.text()).trim(); if (!window.__ver) window.__ver = v; else if (v !== window.__ver && !running) location.reload(); } catch (e) { } }, 60000);
