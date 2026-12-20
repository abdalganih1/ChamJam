// قدود العود — النوتات تنزل نحو الوتر، اسحب إصبعك على زند العود لمكانها قبل أن تصل
// العلم: الوتر الأقصر يهتز أسرع. التردد ∝ 1/الطول: نصف الوتر = أوكتاف، 2/3 = خامسة، 3/4 = رابعة
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { LEVELS, SC } from './levels.js';

const $ = s => document.querySelector(s);
const EMBED = window.parent !== window;
const SAVE_KEY = 'aleppo.oud';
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


// ================= العود =================
// الوتر على محور x: الأنف (المطلق) عند NUT والفرس عند BRIDGE. الإصبع يقصّر الطول المهتز: L = (BRIDGE − x) / LS
const NUT = -7.2, BRIDGE = 6.0, LS = BRIDGE - NUT, SY = .62, SZ = 0, SPEED = 2.6; let FAR = -11;
const xOfL = L => BRIDGE - L * LS, LofX = x => (BRIDGE - x) / LS;
const XMIN = xOfL(1), XMAX = xOfL(.5) + .9;
const oud = new THREE.Group(); scene.add(oud);
const notesG = new THREE.Group(); scene.add(notesG);
let PORTRAIT = false;
const woodM = new THREE.MeshStandardMaterial({ map: ctex(256, 64, (g, w, h) => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#6b3a1c' : '#8a4e26'; g.fillRect(0, i * h / 16, w, h / 16); g.fillStyle = '#e8d2a0'; g.fillRect(0, i * h / 16, w, 1); } }), roughness: .45, metalness: .05 });
const boardM = new THREE.MeshStandardMaterial({ map: ctex(512, 256, (g, w, h) => { g.fillStyle = '#d9b47a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 160; i++) { g.strokeStyle = `rgba(120,80,30,${Math.random() * .25})`; g.beginPath(); const y = Math.random() * h; g.moveTo(0, y); g.lineTo(w, y + (Math.random() - .5) * 8); g.stroke(); } }), roughness: .6 });
const ebonyM = new THREE.MeshStandardMaterial({ color: '#1b120c', roughness: .4 });
const boneM = new THREE.MeshStandardMaterial({ color: '#efe6d2', roughness: .5 });
const strM = new THREE.MeshStandardMaterial({ color: '#f6e7c2', metalness: .6, roughness: .3, emissive: '#ffcf7a', emissiveIntensity: .25 });
let stringMesh = null, liveMesh = null, finger = null, rulerG = null, markG = null;
function buildOud() {
  oud.clear();
  // طاولة واطية (كرسي القانون) تحت العود
  const top = new THREE.Mesh(new THREE.BoxGeometry(LS + 9, .25, 7), M.wood); top.position.set((NUT + BRIDGE) / 2 + 1.5, -.35, -1.2); top.receiveShadow = true; oud.add(top);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(.4, 2, .4), M.wood); l.position.set((NUT + BRIDGE) / 2 + 1.5 + x * (LS + 8) / 2, -1.4, -1.2 + z * 3.1); oud.add(l); }
  // القصعة: نصف إهليلج مضلّع (أضلاع خشب) ووجه مستوٍ
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), woodM); bowl.scale.set(4.3, 1.5, 3.1); bowl.rotation.x = Math.PI; bowl.position.set(3.4, .25, 0); bowl.castShadow = true; oud.add(bowl);
  const face = new THREE.Mesh(new THREE.CircleGeometry(1, 48), boardM); face.scale.set(4.3, 3.1, 1); face.rotation.x = -Math.PI / 2; face.position.set(3.4, .26, 0); face.receiveShadow = true; oud.add(face);
  // الشمسيات (فتحات الصوت) وزخرفتها
  for (const [x, z, r] of [[2.2, 0, .75], [4.6, 1.1, .35], [4.6, -1.1, .35]]) {
    const ros = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshStandardMaterial({ color: '#120a05' })); ros.rotation.x = -Math.PI / 2; ros.position.set(x, .27, z); oud.add(ros);
    const rim = new THREE.Mesh(new THREE.RingGeometry(r, r + .08, 32), M.brass); rim.rotation.x = -Math.PI / 2; rim.position.set(x, .275, z); oud.add(rim);
    for (let k = 0; k < 8; k++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(r * 1.9, .02, .04), M.brass); sp.rotation.y = k * Math.PI / 8; sp.position.set(x, .28, z); oud.add(sp); } }
  // الفرس والزند وبيت المفاتيح المائل للخلف
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(.35, .22, 2.2), ebonyM); bridge.position.set(BRIDGE + .1, .36, 0); oud.add(bridge);
  const neck = new THREE.Mesh(new THREE.BoxGeometry(-NUT - .3 + .1, .35, 1.25), ebonyM); neck.position.set((NUT - .9) / 2 + .1, .3, 0); neck.receiveShadow = true; oud.add(neck);
  const nut = new THREE.Mesh(new THREE.BoxGeometry(.18, .3, 1.3), boneM); nut.position.set(NUT, .5, 0); oud.add(nut);
  const box = new THREE.Group(); box.position.set(NUT - .1, .45, 0); box.rotation.z = .55; oud.add(box);
  const pb = new THREE.Mesh(new THREE.BoxGeometry(3, .3, .9), woodM); pb.position.x = -1.5; box.add(pb);
  for (let k = 0; k < 5; k++) for (const s of [-1, 1]) { const peg = new THREE.Mesh(new THREE.CylinderGeometry(.07, .1, .9, 8), ebonyM); peg.rotation.x = Math.PI / 2; peg.position.set(-.5 - k * .55, .05, s * .6); box.add(peg); }
  // الأوتار: خمسة نائمة ووتر اللعب في الوسط
  for (const z of [-.42, -.21, .21, .42]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, LS, 6), new THREE.MeshStandardMaterial({ color: '#a08a60', metalness: .5, roughness: .4 })); s.rotation.z = Math.PI / 2; s.position.set((NUT + BRIDGE) / 2, SY - .02, z); oud.add(s); }
  stringMesh = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, LS, 8), strM); stringMesh.rotation.z = Math.PI / 2; stringMesh.position.set((NUT + BRIDGE) / 2, SY, SZ); oud.add(stringMesh);
  // الجزء المهتز (من الإصبع للفرس) يتوهج ويرتجف
  liveMesh = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, 1, 8), new THREE.MeshBasicMaterial({ color: '#ffe08a', transparent: true, opacity: 0 })); liveMesh.rotation.z = Math.PI / 2; oud.add(liveMesh);
  // المسطرة: طول الوتر المتبقي بالـ 12 جزء (12 عند الأنف، 6 عند النص)
  rulerG = new THREE.Group(); oud.add(rulerG);
  for (let n = 12; n >= 6; n--) { const x = xOfL(n / 12); const tick = new THREE.Mesh(new THREE.BoxGeometry(.04, .02, .5), boneM); tick.position.set(x, .49, .9); rulerG.add(tick);
    const lb = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex(String(n), '#f3ecdf', null, 128, '900 64px CairoLocal, sans-serif'), transparent: true, depthWrite: false })); lb.scale.setScalar(.75); lb.position.set(x, .7, 1.45); rulerG.add(lb); }
  markG = new THREE.Group(); oud.add(markG);
  // الإصبع: كبسولة فوق الوتر وحلقة على الزند
  finger = new THREE.Group(); oud.add(finger); finger.visible = false;
  const tip = new THREE.Mesh(new THREE.CapsuleGeometry(.22, 1.2, 6, 12), new THREE.MeshStandardMaterial({ color: '#e0a684', roughness: .6 })); tip.position.y = .95; finger.add(tip);
  const ring = new THREE.Mesh(new THREE.RingGeometry(.3, .42, 32), new THREE.MeshBasicMaterial({ color: '#7ffcff', transparent: true, opacity: .9, depthWrite: false })); ring.rotation.x = -Math.PI / 2; ring.position.y = .5; finger.add(ring); finger.userData.ring = ring;
}
function buildMarks() {
  markG.clear();
  Lv.marks.forEach(d => { const L = SC[d], x = xOfL(L);
    const dot = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, .03, 16), new THREE.MeshStandardMaterial({ color: '#ffd76a', emissive: '#ffb020', emissiveIntensity: 1 })); dot.position.set(x, .49, 0); markG.add(dot);
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(.5, -FAR + 1), new THREE.MeshBasicMaterial({ color: '#ffd76a', transparent: true, opacity: .06, depthWrite: false })); lane.rotation.x = -Math.PI / 2; lane.position.set(x, -.2, FAR / 2 - .3); markG.add(lane);
    if (Lv.frac) { const lb = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex(fr(L), '#ffd76a', null, 128, '900 60px CairoLocal, sans-serif'), transparent: true, depthWrite: false })); lb.scale.setScalar(.8); lb.position.set(x, .75, -.9); markG.add(lb); } });
}
const fr = L => { const F = { '1': '1', '0.889': '8/9', '0.833': '5/6', '0.75': '3/4', '0.667': '2/3', '0.6': '3/5', '0.563': '9/16', '0.5': '1/2' }; return F[String(+L.toFixed(3))] || L.toFixed(2); };

// ================= صوت الوتر: كاراپلس–سترونغ (وتر حقيقي مركّب) وسرعة التشغيل = 1/L =================
const F0 = 146.83; let ksBuf = null, voice = null;
function ks() { if (ksBuf || !AC) return ksBuf; const sr = AC.sampleRate, n = Math.round(sr / F0), len = sr * 3, b = AC.createBuffer(1, len, sr), d = b.getChannelData(0); const ring = new Float32Array(n); for (let i = 0; i < n; i++) ring[i] = Math.random() * 2 - 1; let p = 0; for (let i = 0; i < len; i++) { const a = ring[p], c = ring[(p + 1) % n]; d[i] = a; ring[p] = (a + c) * .4985; p = (p + 1) % n; } return (ksBuf = b); }
function pluck(L, v = .55) { audio(); if (!AC || !soundOn) return; const b = ks(); if (!b) return; if (voice) { try { voice.g.gain.setTargetAtTime(0, AC.currentTime, .03); voice.s.stop(AC.currentTime + .2); } catch (e) { } }
  const s = AC.createBufferSource(); s.buffer = b; s.playbackRate.value = 1 / L; const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 3200; const g = AC.createGain(); g.gain.value = v; s.connect(f); f.connect(g); g.connect(master); s.start(); voice = { s, g, t: performance.now() }; vib = 1; }
function glide(L) { if (voice && AC) voice.s.playbackRate.setTargetAtTime(1 / L, AC.currentTime, .015); }
let vib = 0;

// ================= الحالة =================
let LV = 0, Lv = null, notes = [], t = 0, running = false, ended = false, combo = 0, best = 0, hits = 0, good = 0, miss = 0, off = 0, total = 0, cheer = 0, sad = 0;
let down = false, fx = 0, curL = 1;
const beadGeo = new THREE.SphereGeometry(.32, 20, 14);
function nz(n) { return SZ - (n.time - t) * SPEED; }
function loadLevel(i) {
  LV = i; Lv = LEVELS[i]; notesG.clear(); notes = []; t = -2.2; running = false; ended = false; combo = best = hits = good = miss = off = 0;
  const spb = 60 / Lv.bpm;
  Lv.notes.forEach(([b, d]) => { const L = SC[d], x = xOfL(L); const g = new THREE.Group(); g.position.set(x, SY + .1, FAR); notesG.add(g);
    const bead = new THREE.Mesh(beadGeo, new THREE.MeshStandardMaterial({ color: '#ffd76a', emissive: '#ff9a20', emissiveIntensity: 1.3, roughness: .3 })); g.add(bead);
    const trail = new THREE.Mesh(new THREE.PlaneGeometry(.3, 1.6), new THREE.MeshBasicMaterial({ color: '#ffb347', transparent: true, opacity: .25, depthWrite: false, blending: THREE.AdditiveBlending })); trail.rotation.x = -Math.PI / 2; trail.position.z = -.9; g.add(trail);
    if (Lv.frac || !Lv.marks.length) { const lb = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTex(fr(L), '#fff', null, 128, '900 62px CairoLocal, sans-serif'), transparent: true, depthWrite: false, depthTest: false })); lb.scale.setScalar(.9); lb.position.y = .75; lb.renderOrder = 30; g.add(lb); }
    notes.push({ time: b * spb, L, x, d, g, bead, done: false }); });
  total = notes.length; buildMarks();
  $('#lvN').textContent = (i + 1) + '/' + LEVELS.length; updateHUD();
  card(`<h2>${Lv.name}</h2><div class="chips">${i === 0 ? '<span class="chip">👆 حط إصبعك على الوتر محل النوتة لما توصل</span><span class="chip">🎵 الوتر الأقصر = صوت أعلى</span>' : ''}${!Lv.marks.length ? '<span class="chip">📏 بلا علامات: 2/3 من 12 = 8</span>' : ''}</div><button class="cta" id="go">يلا</button>`);
  $('#go').onclick = () => { audio(); ks(); hideCover(); countdown(); };
}
function countdown() { let n = 3; const tick = () => { if (n === 0) { toast('🎶 اعزف!', 'good'); running = true; return; } toast(String(n), 'info'); tone(392, .1, 'triangle', .1); n--; setTimeout(tick, 550); }; tick(); }

// ================= الإدخال: إصبع واحد يسحب على الزند =================
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -SY);
function fingerAt(e) { ndc.set(e.clientX / innerWidth * 2 - 1, -e.clientY / innerHeight * 2 + 1); ray.setFromCamera(ndc, cam); const p = new THREE.Vector3(); if (!ray.ray.intersectPlane(plane, p)) return null; return THREE.MathUtils.clamp(p.x, XMIN, XMAX); }
canvas.addEventListener('pointerdown', e => { audio(); const x = fingerAt(e); if (x == null) return; canvas.setPointerCapture(e.pointerId); down = true; fx = x; curL = LofX(x); finger.visible = true; pluck(curL, .35); });
canvas.addEventListener('pointermove', e => { if (!down) return; const x = fingerAt(e); if (x == null) return; fx = x; curL = LofX(x); glide(curL); });
const up = () => { down = false; finger.visible = false; if (voice && AC) voice.g.gain.setTargetAtTime(0, AC.currentTime, .08); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
// لوحة المفاتيح للتجربة: 1..8 درجات السلّم
addEventListener('keydown', e => { const k = '12345678'.indexOf(e.key); if (k < 0) return; down = true; fx = xOfL(SC[k]); curL = SC[k]; finger.visible = true; pluck(curL, .35); });
addEventListener('keyup', e => { if ('12345678'.includes(e.key)) up(); });

// ================= الحكم عند وصول النوتة للوتر =================
function judge(n) {
  n.done = true; n.g.visible = false;
  if (!down) { miss++; combo = 0; sad = 1; toast('🤚 حط إصبعك!', ''); spark(n.x, '#888', 4); updateHUD(); return; }
  const cents = Math.abs(1200 * Math.log2(n.L / curL));
  pluck(curL, .6);
  if (cents < 40) { hits++; combo++; best = Math.max(best, combo); spark(n.x, '#ffd76a', 14); if (combo >= 3) cheer = 1.2; if (combo % 5 === 0) toast('🔥 ×' + combo, 'good'); }
  else if (cents < 90) { good++; combo++; best = Math.max(best, combo); spark(n.x, '#7ffcff', 8); }
  else { off++; combo = 0; sad = 1.2; spark(fx, '#ff3a2a', 8); toast(curL > n.L ? '⬅ قصّر الوتر: الصوت لازم يعلى' : '➡ طوّل الوتر: الصوت لازم ينزل', ''); }
  updateHUD();
}
const sparks = [];
function spark(x, color, k) { for (let i = 0; i < k; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: TEX.live, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); s.position.set(x, SY + .2, SZ); s.scale.setScalar(.35); s.userData = { v: new THREE.Vector3((Math.random() - .5) * 4, Math.random() * 4 + 2, (Math.random() - .5) * 3), life: .6 }; scene.add(s); sparks.push(s); } }

// ================= الكاميرا =================
let camGoal = { pos: new THREE.Vector3(0, 14, 12), look: new THREE.Vector3(0, 0, 0) };
const camLook = new THREE.Vector3();
function fitCamera() {
  const w = innerWidth, h = innerHeight; cam.aspect = w / h; cam.fov = PORTRAIT ? 52 : 36; cam.updateProjectionMatrix();
  const pts = [[XMIN - 2.2, 0, 1.8], [BRIDGE + 2, 0, 3.2], [XMIN - 1.5, 0, FAR + 2], [BRIDGE + 2, 0, FAR + 2], [XMIN, 1.6, 0]].map(a => new THREE.Vector3(...a));
  const top = 70, bot = 74, yTop = 1 - 2 * top / h, yBot = -1 + 2 * bot / h, xm = 1 - 2 * 10 / w;
  // بالطول: ندوّر الكاميرا 90° فيصير الوتر عمودياً على الشاشة
  const dir = PORTRAIT ? new THREE.Vector3(1.1, 1.6, .25).normalize() : new THREE.Vector3(0, 1.2, 1).normalize();
  const look = new THREE.Vector3((XMIN + BRIDGE) / 2, 0, FAR / 2 + 1.5), c = cam.clone(); c.up.set(PORTRAIT ? -1 : 0, PORTRAIT ? 0 : 1, 0);
  if (PORTRAIT) c.up.set(0, 1, 0);
  for (let d = 10; d < 90; d += .25) { c.position.copy(look).addScaledVector(dir, d); c.lookAt(look); c.updateMatrixWorld();
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9, bad = false; pts.forEach(p => { const q = p.clone().project(c); if (q.z > 1 || q.z < -1) bad = true; x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); });
    if (!bad && x1 - x0 <= 2 * xm && y1 - y0 <= yTop - yBot) { const halfH = Math.tan(c.fov * Math.PI / 360) * d, dy = (y0 + y1) / 2 - (yTop + yBot) / 2, dx = (x0 + x1) / 2;
      /* نوسّط المشهد بين الشريطين */ const right = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 0), upv = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1);
      const sh = right.multiplyScalar(dx * halfH * c.aspect).add(upv.multiplyScalar(dy * halfH)); camGoal = { pos: c.position.clone().add(sh), look: look.clone().add(sh) }; return; } }
}
function placeTailor() {
  if (PORTRAIT) { tailor.position.set(BRIDGE + 1.5, -2.2 + .3, FAR + 2.5); tailor.rotation.y = -2.6; tailor.scale.setScalar(.8); }
  else { tailor.position.set(BRIDGE + 4.6, -2.2 + .3, -3.5); tailor.rotation.y = -2.4; tailor.scale.setScalar(1); }
}
function layout() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setSize(w, h); bloom.resolution.set(w / 2, h / 2); const P = h > w * 1.05; if (P !== PORTRAIT || !oud.children.length) { PORTRAIT = P; FAR = P ? -7 : -10; buildOud(); if (Lv) buildMarks(); placeTailor(); } fitCamera(); }

// ================= الواجهة =================
function updateHUD() { $('#combo b').textContent = combo; $('#combo').classList.toggle('hot', combo >= 3); const n = hits + good + miss + off, acc = n ? Math.round((hits + good * .6) / n * 100) : 100; $('#acc b').textContent = acc + '%'; }
function readout() { const el = $('#len'); if (!down) { el.classList.remove('on'); return; } el.classList.add('on'); const L12 = curL * 12; $('#lenL').textContent = (Math.abs(L12 - Math.round(L12)) < .15 ? Math.round(L12) : L12.toFixed(1)) + ' / 12'; $('#lenF').textContent = Math.round(F0 / curL) + ' Hz'; }
let toastT = 0; function toast(tx, cls = '') { const el = $('#toast'); el.textContent = tx; el.className = cls; el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; clearTimeout(toastT); toastT = setTimeout(() => el.hidden = true, 1100); }
function hideCover() { $('#cover').hidden = true; }
function card(html) { $('#card').innerHTML = html; $('#cover').hidden = false; }
function finish() {
  ended = true; running = false;
  const acc = total ? (hits + good * .6) / total : 0, st = acc >= .9 ? 3 : acc >= .75 ? 2 : acc >= .55 ? 1 : 0;
  if (st) { save.stars[LV] = Math.max(save.stars[LV] || 0, st); persist(); SFX.win(); cheer = 3; } else { sad = 2; tone(110, .3, 'square', .08); }
  const last = LV === LEVELS.length - 1; if (st && last) notifyDone();
  setTimeout(() => {
    card(`<h2>${st ? (st === 3 ? 'طرب!' : 'حلو!') : 'نشاز!'}</h2>${st ? `<div class="stars">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</div>` : ''}
    <div class="law"><span>🎸</span><b>نص الوتر ← صوت أعلى بالضعف</b></div>
    <div class="chips"><span class="chip">🎯 ${Math.round(acc * 100)}%</span>${best >= 3 ? `<span class="chip">🔥 ×${best}</span>` : ''}<span class="chip">${Lv.fact}</span></div>
    ${st && last ? '<div class="reward"><small>🎁 مكافأة</small><b>وتر الفارابي</b><span>«وتر يعرف نسبته… ويرنّ حيث يجب»</span></div>' : ''}
    <div class="btns"><button class="cta alt" id="again">↺ مرة تانية</button>${st ? (last ? '<button class="cta" id="map">الخريطة</button>' : '<button class="cta" id="next">التالي</button>') : ''}</div>`);
    $('#again').onclick = () => { SFX.click(); loadLevel(LV); hideCover(); countdown(); };
    if ($('#next')) $('#next').onclick = () => { SFX.click(); loadLevel(LV + 1); };
    if ($('#map')) $('#map').onclick = () => goBack();
  }, 900);
}
function levelMenu() { if (running) return; card(`<h2>القدود</h2><div class="lvgrid">${LEVELS.map((l, i) => `<button data-i="${i}">${i + 1}<small>${'★'.repeat(save.stars[i] || 0) || '·'}</small></button>`).join('')}</div><button class="cta alt" id="close">✕</button>`); $('#card').querySelectorAll('[data-i]').forEach(b => b.onclick = () => { SFX.click(); loadLevel(+b.dataset.i); }); $('#close').onclick = () => { SFX.click(); hideCover(); }; }
$('#lvl').onclick = () => { audio(); SFX.click(); levelMenu(); };
$('#back').onclick = () => goBack();
$('#snd').onclick = () => { audio(); soundOn = !soundOn; $('#snd').textContent = soundOn ? '🔊' : '🔇'; };
function notifyDone() { const tot = Math.max(1, Math.round(save.stars.reduce((a, b) => a + (b || 0), 0) / LEVELS.length)); localStorage.setItem('aleppo.oud.stars', String(tot)); if (EMBED) try { parent.postMessage({ type: 'radaa:done', stars: tot, game: 'aleppo', mission: 7, governorate: 'aleppo' }, '*'); } catch (e) { } }
function goBack() { if (sessionStorage.getItem('aleppo.fromWorld') || !EMBED) { location.href = '../index.html'; return; } try { parent.postMessage({ type: 'radaa:back', game: 'aleppo', governorate: 'aleppo' }, '*'); } catch (e) { } }

// ================= الإطار =================
let last = performance.now(), T = 0;
function step(dt) {
  if (running) { t += dt; notes.forEach(n => { if (!n.done && t >= n.time) judge(n); }); if (notes.every(n => n.done) && !ended) finish(); }
}
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; T += dt;
  step(dt);
  const nx = notes.find(n => !n.done);
  notes.forEach(n => { if (n.done) return; const z = nz(n); n.g.position.z = Math.max(FAR, z); n.g.visible = z > FAR - .1; n.bead.scale.setScalar(1 + Math.sin(T * 8) * .06 * (n === nx ? 1 : 0)); n.bead.material.emissiveIntensity = n === nx ? 2 : .9; });
  // الإصبع والجزء المهتز
  if (finger) { finger.position.set(fx, 0, SZ); const ok = nx && down && Math.abs(1200 * Math.log2(nx.L / curL)) < 40; finger.userData.ring.material.color.set(ok ? '#5fff9a' : '#7ffcff'); }
  vib = Math.max(0, vib - dt * .9);
  if (liveMesh) { const x0 = down ? fx : NUT, len = BRIDGE - x0; liveMesh.scale.set(1, len, 1); liveMesh.position.set((x0 + BRIDGE) / 2, SY + Math.sin(T * 90) * .03 * vib, SZ); liveMesh.material.opacity = .2 + vib * .7; }
  readout();
  for (let i = sparks.length - 1; i >= 0; i--) { const s = sparks[i], u = s.userData; u.life -= dt; u.v.y -= 10 * dt; s.position.addScaledVector(u.v, dt); s.material.opacity = Math.max(0, u.life / .6); if (u.life <= 0) { scene.remove(s); sparks.splice(i, 1); } }
  cheer = Math.max(0, cheer - dt); sad = Math.max(0, sad - dt);
  TP.head.position.y = 2.55 + (cheer > 0 ? Math.abs(Math.sin(T * 10)) * .18 : Math.abs(Math.sin(T * 4)) * .04 * (running ? 1 : 0)); TP.head.rotation.z = sad > 0 ? -.3 : Math.sin(T * 2.2) * (running ? .15 : .05);
  TP.zzz.visible = !running && !ended; TP.zzz.position.y = 3.9 + (T * .4 % 1) * .6; TP.bang.visible = false;
  TP.glassM.emissive.set(cheer > 0 ? '#3fffe0' : sad > 0 ? '#ff2a1a' : '#ffb040'); TP.glassM.emissiveIntensity = running ? 2.4 : .6;
  TP.hair.visible = false; TP.must.rotation.x = cheer > 0 ? T * 20 : 0;
  TP.legs.forEach((l, i) => l.rotation.z = Math.sin(T * (cheer ? 10 : 1.5) + i) * (cheer ? .3 : .05));
  world.userData.lanterns.forEach(l => { l.pl.intensity = 9 * (.88 + Math.sin(T * 7 + l.ph) * .08); });
  cam.position.lerp(camGoal.pos, 1 - Math.pow(.02, dt)); camLook.lerp(camGoal.look, 1 - Math.pow(.02, dt)); cam.lookAt(camLook);
  composer.render(); requestAnimationFrame(frame);
}
addEventListener('resize', () => { clearTimeout(window.__rz); window.__rz = setTimeout(layout, 120); });
layout();
loadLevel(Math.min(LEVELS.length - 1, save.stars.filter(Boolean).length));
cam.position.copy(camGoal.pos).add(new THREE.Vector3(0, 6, 6)); camLook.copy(camGoal.look);
$('#loading').hidden = true; requestAnimationFrame(frame); window.ready = true;
window.__oud = { snap: () => { cam.position.copy(camGoal.pos); camLook.copy(camGoal.look); cam.lookAt(camLook); }, load: loadLevel, start: () => { hideCover(); running = true; t = 0; }, st: () => ({ t, hits, good, miss, off, total, ended }), notes: () => notes.map(n => ({ time: n.time, L: n.L })),
  hold: L => { down = true; curL = L; fx = xOfL(L); finger.visible = true; }, release: up, adv: s => { for (let i = 0; i < s * 60 && running; i++) step(1 / 60); },
  play: () => { /* بوت مثالي للاختبار */ const N = notes; for (const n of N) { while (running && t < n.time - .03) step(1 / 60); down = true; curL = n.L; fx = n.x; finger.visible = true; } while (running) step(1 / 60); } };
setInterval(async () => { try { const r = await fetch('../siege/version.txt?' + Date.now(), { cache: 'no-store' }); const v = (await r.text()).trim(); if (!window.__ver) window.__ver = v; else if (v !== window.__ver && !running) location.reload(); } catch (e) { } }, 60000);
