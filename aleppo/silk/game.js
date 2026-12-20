// مظلة الحرير — تنسج مظلتك من حرير حلب وتقفز من سور القلعة فوق المدينة القديمة
// الفيزياء حقيقية (sim.js): مقاومة الهواء، النفاذية، التأرجح، الريح، تيارات الأفران الصاعدة
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DENS, SIZES, LINE, canopy, terminal, newFlight, step, stars, windAt, groundAt } from './sim.js';
import { LEVELS } from './levels.js';

const $ = s => document.querySelector(s);
const EMBED = window.parent !== window;
const KEY = 'aleppo.silk';
const save = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || { stars: [] }; } catch (e) { return { stars: [] }; } })();
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { } };
const rnd = (a, b) => a + Math.random() * (b - a);

// ================= الصوت =================
let AC = null, master = null, soundOn = true, windNode = null;
function audio() {
  if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = .7; master.connect(AC.destination);
    const n = AC.sampleRate * 2, b = AC.createBuffer(1, n, AC.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
    const s = AC.createBufferSource(); s.buffer = b; s.loop = true; const f = AC.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500; const g = AC.createGain(); g.gain.value = 0; s.connect(f); f.connect(g); g.connect(master); s.start(); windNode = { g, f };
  } catch (e) { }
}
function tone(f, d, type = 'sine', v = .2, t0 = 0, slide = 0) { if (!AC || !soundOn) return; const t = AC.currentTime + t0, o = AC.createOscillator(), g = AC.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g); g.connect(master); o.start(t); o.stop(t + d + .02); }
function noise(d, v = .3, f = 1500, t0 = 0) { if (!AC || !soundOn) return; const t = AC.currentTime + t0, n = AC.sampleRate * d, b = AC.createBuffer(1, n, AC.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n); const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; fl.type = 'bandpass'; fl.frequency.value = f; g.gain.value = v; s.connect(fl); fl.connect(g); g.connect(master); s.start(t); }
const SFX = {
  click: () => tone(520, .06, 'triangle', .1), weave: () => { tone(330, .12, 'triangle', .1); noise(.08, .15, 3000); },
  open: () => { noise(.35, .5, 800); tone(180, .25, 'sine', .2, .05, 1.6); }, jump: () => { tone(300, .2, 'triangle', .12, 0, 2); },
  land: () => { noise(.2, .5, 300); tone(90, .2, 'sine', .3); }, crash: () => { noise(.5, .7, 250); tone(70, .5, 'sawtooth', .2, 0, .5); },
  tear: () => { noise(.3, .5, 4000); tone(900, .2, 'square', .06, 0, .4); },
  win: () => { [294, 311, 370, 392, 440, 466, 587].forEach((f, i) => tone(f, .35, 'triangle', .14, i * .09)); tone(587, 1.2, 'sine', .1, .65); },
  thermal: () => { tone(440, .5, 'sine', .06, 0, 1.5); }
};

// ================= المحرك =================
const canvas = $('#cv');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .88;
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#c98a6a', 90, 330);
const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
const cam = new THREE.PerspectiveCamera(40, 1, .5, 900);
const composer = new EffectComposer(renderer); composer.addPass(new RenderPass(scene, cam));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .3, .45, .92); composer.addPass(bloom); composer.addPass(new OutputPass());
scene.add(new THREE.HemisphereLight('#ffd8b0', '#3a2a3a', .8));
const sun = new THREE.DirectionalLight('#ffc890', 1.6); sun.position.set(-60, 70, 50); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -120, right: 120, top: 80, bottom: -40, near: 10, far: 300 }); sun.shadow.bias = -.0006; scene.add(sun); scene.add(sun.target);

// ================= خامات بالكود =================
function ctex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t; }
const skyTex = ctex(16, 256, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2b3a78'); gr.addColorStop(.45, '#8a5a9a'); gr.addColorStop(.75, '#f08a5a'); gr.addColorStop(1, '#ffd08a'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
scene.background = skyTex;
function stoneTex(light, dark, ablaq) { return ctex(256, 256, (g, w, h) => { const rows = 8; for (let r = 0; r < rows; r++) { g.fillStyle = ablaq && r % 2 ? dark : light; g.fillRect(0, r * h / rows, w, h / rows); for (let k = 0; k < 5; k++) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(((k + (r % 2) * .5) * w / 5) % w, r * h / rows, 2, h / rows); } for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(60,40,20,${rnd(.04, .14)})`; g.fillRect(rnd(0, w), r * h / rows + rnd(0, h / rows), rnd(1, 4), rnd(1, 3)); } g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, r * h / rows, w, 2); } }, [1, 1]); }
const TX = { stone: stoneTex('#d8bf98', '#3a2c26', false), ablaq: stoneTex('#dcc4a0', '#4a3a30', true), wall: stoneTex('#c8ac84', '#3a2c26', false) };
const mats = {
  stone: new THREE.MeshStandardMaterial({ map: TX.stone, roughness: .92 }), ablaq: new THREE.MeshStandardMaterial({ map: TX.ablaq, roughness: .92 }),
  wall: new THREE.MeshStandardMaterial({ map: TX.wall, roughness: .95, color: '#e6cfa8' }), dark: new THREE.MeshStandardMaterial({ color: '#1a120c', roughness: 1 }),
  dome: new THREE.MeshStandardMaterial({ color: '#cdb896', roughness: .8 }), domeG: new THREE.MeshStandardMaterial({ color: '#4d8a7a', roughness: .5, metalness: .3 }),
  brass: new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: .85, roughness: .35 }), glacis: new THREE.MeshStandardMaterial({ map: stoneTex('#b89a74', '#8a7050', false), roughness: .95 })
};
mats.glacis.map.repeat.set(6, 3); mats.glacis.map.wrapS = mats.glacis.map.wrapT = THREE.RepeatWrapping;
const glowTex = ctex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(.3, 'rgba(255,220,150,.8)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
const smokeTex = ctex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,240,220,.55)'); gr.addColorStop(1, 'rgba(255,240,220,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });

// ================= العالم الثابت: القلعة على تلّها =================
const fixed = new THREE.Group(); scene.add(fixed);
const groundTex = ctex(128, 128, (g, w, h) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.fillStyle = (x + y) % 2 ? '#9a7e60' : '#8a6e52'; g.fillRect(x * 32, y * 32, 32, 32); g.strokeStyle = '#5a4430'; g.strokeRect(x * 32, y * 32, 32, 32); } }, [300, 150]);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 600), new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.set(100, -.05, -100); ground.receiveShadow = true; fixed.add(ground);
{
  // التل المنحدر (الجلاسيه) يرتفع 45م، والسور فوقه
  const prof = new THREE.Shape(); prof.moveTo(-120, 0); prof.lineTo(-38, 45); prof.lineTo(-4, 45); prof.lineTo(14, 0); prof.lineTo(-120, 0);
  const hill = new THREE.Mesh(new THREE.ExtrudeGeometry(prof, { depth: 64, bevelEnabled: false }), mats.glacis); hill.position.z = -60; hill.receiveShadow = true; hill.castShadow = true; fixed.add(hill);
  const box = (w, h, d, x, y, z, m = mats.wall) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; fixed.add(b); return b; };
  box(36, 6, 60, -21, 48, -30);
  for (let z = -58; z <= -2; z += 2.2) box(1.1, 1.2, 1.1, -3.6, 51.6, z);
  for (let x = -38; x <= -4; x += 2.2) box(1.1, 1.2, 1.1, x, 51.6, -.6);
  const tower = box(9, 12, 9, -8, 51, -12); box(9.6, 1, 9.6, -8, 57.5, -12, mats.stone);
  for (const [dx, dz] of [[-4, -4], [4, -4], [-4, 4], [4, 4], [0, -4], [0, 4], [-4, 0], [4, 0]]) box(1.2, 1.4, 1.2, -8 + dx, 58.6, -12 + dz);
  // منصة القفز (خشبية) على حافة السور
  box(5, .4, 2.4, -.5, 51.2, 0, new THREE.MeshStandardMaterial({ color: '#7a4a24', roughness: .8 }));
  // راية
  const pole = box(.15, 6, .15, -6, 54, 0, mats.brass); const flag = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.4, 8, 1), new THREE.MeshStandardMaterial({ color: '#1f8f5a', side: THREE.DoubleSide, roughness: .7 })); flag.position.set(-4.7, 56.2, 0); fixed.add(flag); fixed.userData.flag = flag;
  // المدينة البعيدة (خلفية) ومآذن وقباب
  const houseG = new THREE.BoxGeometry(1, 1, 1), inst = new THREE.InstancedMesh(houseG, new THREE.MeshStandardMaterial({ map: TX.stone, roughness: .95 }), 900); let k = 0; const m4 = new THREE.Matrix4(), col = new THREE.Color();
  for (let i = 0; i < 900; i++) { const x = rnd(-40, 330), z = rnd(-180, -24); if (x < 14 && z > -60) continue; const w = rnd(5, 12), h = rnd(5, 13), d = rnd(5, 12); m4.compose(new THREE.Vector3(x, h / 2, z), new THREE.Quaternion(), new THREE.Vector3(w, h, d)); inst.setMatrixAt(k, m4); inst.setColorAt(k, col.setHSL(.08, rnd(.2, .35), rnd(.55, .75))); k++; }
  inst.count = k; inst.receiveShadow = true; fixed.add(inst);
  for (let i = 0; i < 16; i++) { const x = rnd(20, 320), z = rnd(-160, -40), h = rnd(22, 34); const mi = new THREE.Group(); mi.position.set(x, 0, z); fixed.add(mi);
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.3, h, 10), mats.stone); sh.position.y = h / 2; mi.add(sh); const bal = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, .6, 12), mats.stone); bal.position.y = h * .8; mi.add(bal); const cone = new THREE.Mesh(new THREE.ConeGeometry(1, 3, 10), mats.domeG); cone.position.y = h + 1.5; mi.add(cone); }
  for (let i = 0; i < 22; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(rnd(3, 6), 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), i % 3 ? mats.dome : mats.domeG); d.position.set(rnd(15, 320), rnd(8, 12), rnd(-170, -30)); fixed.add(d); }
}

// ================= عناصر المستوى: الأسطح، الهدف، الأفران، المآذن، الدرونات =================
const lvG = new THREE.Group(); scene.add(lvG);
let L = null, LV = 0, cfg = { d: 2, s: 1, vent: 0 }, F = null, phase = 'weave', drones = [], smoke = [], targetRing = null;
function buildLevel() {
  lvG.clear(); drones = []; smoke = [];
  const add = o => { lvG.add(o); o.traverse(c => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }); return o; };
  // الأسطح: صفوف بيوت حجرية بعمق، بفناءات بينها
  for (const r of L.roofs) { const w = r.x1 - r.x0; const b = add(new THREE.Mesh(new THREE.BoxGeometry(w, r.h, 16), r.h > 10 ? mats.ablaq : mats.stone)); b.position.set((r.x0 + r.x1) / 2, r.h / 2, -2);
    const par = add(new THREE.Mesh(new THREE.BoxGeometry(w, .6, .4), mats.stone)); par.position.set((r.x0 + r.x1) / 2, r.h + .3, 6);
    for (let x = r.x0 + 2; x < r.x1 - 1; x += 4) { const win = new THREE.Mesh(new THREE.PlaneGeometry(.8, 1.3), new THREE.MeshStandardMaterial({ color: '#2a1a10', emissive: '#ffb050', emissiveIntensity: Math.random() < .5 ? 1.5 : 0 })); win.position.set(x, r.h * .55, 6.02); lvG.add(win); } }
  // الهدف: فناء/سطح بسجادة حلبية وحلقة ضوء
  const T = L.target, tx = (T.x0 + T.x1) / 2, th = groundAt(L, tx);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(T.x1 - T.x0, 8), new THREE.MeshStandardMaterial({ map: ctex(256, 128, (g, w, h) => { g.fillStyle = '#8a1a22'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f2c050'; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); for (let i = 0; i < 5; i++) { g.save(); g.translate(28 + i * 50, h / 2); g.rotate(Math.PI / 4); g.strokeRect(-12, -12, 24, 24); g.restore(); } }), roughness: .9 }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(tx, th + .05, -2); add(rug);
  targetRing = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.6, 40), new THREE.MeshBasicMaterial({ color: '#5fffa0', transparent: true, opacity: .85, side: THREE.DoubleSide })); targetRing.rotation.x = -Math.PI / 2; targetRing.position.set(tx, th + .12, -2); lvG.add(targetRing);
  const arrow = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctex(128, 128, (g, w, h) => { g.fillStyle = '#5fffa0'; g.shadowColor = '#5fffa0'; g.shadowBlur = 16; g.beginPath(); g.moveTo(64, 112); g.lineTo(20, 56); g.lineTo(46, 56); g.lineTo(46, 12); g.lineTo(82, 12); g.lineTo(82, 56); g.lineTo(108, 56); g.closePath(); g.fill(); }), depthTest: false, transparent: true })); arrow.scale.setScalar(4); arrow.position.set(tx, th + 7, -2); arrow.renderOrder = 30; lvG.add(arrow); targetRing.userData.arrow = arrow; targetRing.userData.ay = th + 7;
  // جدران الفناء حول الهدف (للإحساس بالعمق)
  for (const s of [-1, 1]) { const w2 = add(new THREE.Mesh(new THREE.BoxGeometry(.6, 3, 8), mats.ablaq)); w2.position.set(s < 0 ? T.x0 - .3 : T.x1 + .3, th + 1.5, -2); }
  // المآذن العائقة
  for (const o of L.walls || []) { const mi = new THREE.Group(); mi.position.set((o.x0 + o.x1) / 2, 0, 0); add(mi);
    const sh = new THREE.Mesh(new THREE.CylinderGeometry((o.x1 - o.x0) / 2, (o.x1 - o.x0) / 2 + .3, o.h, 12), mats.ablaq); sh.position.y = o.h / 2; mi.add(sh);
    const bal = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.4, .8, 14), mats.stone); bal.position.y = o.h * .82; mi.add(bal);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.1, 3.2, 12), mats.domeG); cone.position.y = o.h + 1.6; mi.add(cone);
    const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffb060', blending: THREE.AdditiveBlending, depthWrite: false })); lamp.scale.setScalar(3); lamp.position.y = o.h * .82 + 1; mi.add(lamp); }
  // أفران الحلبية: مدخنة يخرج منها هواء ساخن صاعد (تيار حراري حقيقي)
  for (const t of L.thermals || []) { const h = groundAt(L, t.x); const ch = add(new THREE.Mesh(new THREE.CylinderGeometry(.9, 1.2, 4, 12), mats.stone)); ch.position.set(t.x, h + 2, -1);
    const fire = new THREE.PointLight('#ff7a2a', 30, 18, 1.5); fire.position.set(t.x, h + 4.5, 0); lvG.add(fire); const ov = add(new THREE.Mesh(new THREE.SphereGeometry(2.2, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mats.dome)); ov.position.set(t.x + 3, h, -1);
    for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false, opacity: .5 })); s.userData = { t, ph: Math.random(), base: h + 4 }; lvG.add(s); smoke.push(s); } }
  // درونات System Zero
  for (const d of L.drones || []) { const g = new THREE.Group(); add(g);
    const body = new THREE.Mesh(new THREE.SphereGeometry(.7, 16, 12), new THREE.MeshStandardMaterial({ color: '#202630', metalness: .8, roughness: .3 })); g.add(body);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.28, 12, 8), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ff2a1a', emissiveIntensity: 3 })); eye.position.z = .55; g.add(eye);
    const rot = []; for (const [rx, rz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const arm = new THREE.Mesh(new THREE.BoxGeometry(.9, .08, .08), body.material); arm.position.set(rx * .6, .1, rz * .6); arm.rotation.y = Math.atan2(rz, rx); g.add(arm); const r = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, .03, 16), new THREE.MeshBasicMaterial({ color: '#ff6a5a', transparent: true, opacity: .45 })); r.position.set(rx * 1, .2, rz * 1); g.add(r); rot.push(r); }
    g.userData = { d, rot, hit: 0 }; drones.push(g); }
  // جزيئات الريح
  windParts.forEach(p => { p.position.set(rnd(-10, L.xmax), rnd(5, 60), rnd(-14, 10)); });
}
const windParts = []; { const geo = new THREE.PlaneGeometry(2.2, .05); const m = new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .35, depthWrite: false }); for (let i = 0; i < 70; i++) { const p = new THREE.Mesh(geo, m); scene.add(p); windParts.push(p); } }

// ================= البطل والمظلة =================
const rig = new THREE.Group(); scene.add(rig); // نقطة التعليق = مركز القبة
const hero = new THREE.Group(); rig.add(hero);
{
  const suit = new THREE.MeshStandardMaterial({ color: '#e8a83a', roughness: .7 }), skin = new THREE.MeshStandardMaterial({ color: '#d9a07a', roughness: .6 }), pants = new THREE.MeshStandardMaterial({ color: '#3a4a6a', roughness: .8 });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(.32, .55, 6, 12), suit); torso.position.y = 1.05; hero.add(torso);
  const head = new THREE.Mesh(new THREE.SphereGeometry(.26, 16, 12), skin); head.position.y = 1.72; hero.add(head);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(.31, 16, 12, 0, Math.PI * 2, 0, Math.PI * .62), suit); hood.position.y = 1.76; hood.rotation.x = -.35; hero.add(hood);
  const gog = new THREE.Mesh(new THREE.TorusGeometry(.1, .035, 8, 16), mats.brass); gog.position.set(.24, 1.78, .02); gog.rotation.y = Math.PI / 2; hero.add(gog);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(.4, .5, .25), new THREE.MeshStandardMaterial({ color: '#6a3a1a', roughness: .8 })); pack.position.set(-.3, 1.1, 0); hero.add(pack);
  for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CapsuleGeometry(.11, .5, 4, 8), pants); leg.position.set(0, .4, s * .14); hero.add(leg); hero.userData['leg' + s] = leg;
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(.08, .5, 4, 8), suit); arm.position.set(0, 1.55, s * .32); arm.rotation.x = -s * .25; hero.add(arm); }
  hero.userData.box = new THREE.Mesh(new THREE.BoxGeometry(.6, .5, .5), new THREE.MeshStandardMaterial({ color: '#a87a4a', roughness: .8 })); hero.userData.box.position.set(.3, .2, 0); hero.add(hero.userData.box);
  hero.traverse(o => { if (o.isMesh) o.castShadow = true; });
}
let canopyMesh = null, linesMesh = null, ventRing = null;
const GORE = ['#c2185b', '#f2b632', '#0f7a5e', '#f2b632', '#3949ab', '#f2b632', '#d84315', '#f2b632'];
function silkTex(p) {
  // قماش حرير بنسج فعلي: خيوط سدى ولحمة مع فراغات بحجم النفاذية (تظهر بالشفافية)
  const t = ctex(512, 256, (g, w, h) => { const n = GORE.length; for (let i = 0; i < n; i++) { g.fillStyle = GORE[i]; g.fillRect(i * w / n, 0, w / n + 1, h); } g.fillStyle = 'rgba(255,255,255,.12)'; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1); });
  const holes = ctex(256, 256, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); const cell = 16, gap = Math.sqrt(p) * cell * 1.05; g.fillStyle = '#000'; for (let y = 0; y < h; y += cell) for (let x = 0; x < w; x += cell) g.fillRect(x + (cell - gap) / 2, y + (cell - gap) / 2, gap, gap); }, [16, 6]);
  holes.colorSpace = THREE.NoColorSpace; return [t, holes];
}
let lastCanopyKey = '';
function buildCanopy(c) {
  const key = [c.d, c.s, c.vent, (c.tear || 0).toFixed(2)].join(); if (key === lastCanopyKey) return; lastCanopyKey = key;
  if (canopyMesh) { rig.remove(canopyMesh); canopyMesh.geometry.dispose(); } if (linesMesh) { rig.remove(linesMesh); }
  const cp = canopy(c), R = Math.sqrt(cp.A / Math.PI) * 1.15, th0 = c.vent ? .16 : 0, th1 = Math.PI * .42;
  const [map, alpha] = silkTex(cp.p);
  canopyMesh = new THREE.Mesh(new THREE.SphereGeometry(R, 40, 16, 0, Math.PI * 2, th0, th1 - th0), new THREE.MeshStandardMaterial({ map, alphaMap: alpha, alphaTest: .5, side: THREE.DoubleSide, roughness: .55, sheen: 1 }));
  canopyMesh.scale.y = .62; canopyMesh.castShadow = true; rig.add(canopyMesh);
  // الحبال من حافة القبة إلى الكتفين
  const rimY = Math.cos(th1) * R * .62, rimR = Math.sin(th1) * R, pts = [];
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; pts.push(Math.cos(a) * rimR, rimY, Math.sin(a) * rimR, 0, -LINE + 1.5, 0); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); linesMesh = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: '#f0e6d0', transparent: true, opacity: .8 })); rig.add(linesMesh);
  hero.position.y = -LINE; hero.userData.box.visible = !!L?.mass;
}

// ================= الكاميرا =================
let camT = { x: 0, y: 50, dist: 30 }, camS = { x: 0, y: 50, dist: 30 }, shake = 0;
function camFrame(dt) {
  const k = 1 - Math.pow(.015, dt); for (const key of ['x', 'y', 'dist']) camS[key] += (camT[key] - camS[key]) * k;
  cam.position.set(camS.x + (Math.random() - .5) * shake, camS.y + camS.dist * .1 + (Math.random() - .5) * shake, camS.dist); cam.lookAt(camS.x, camS.y, 0);
  shake = Math.max(0, shake - dt * 2);
  sun.position.set(camS.x - 60, 70, 50); sun.target.position.set(camS.x, 10, 0);
}
function layout() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); composer.setSize(w, h); bloom.resolution.set(w / 2, h / 2); cam.aspect = w / h; cam.fov = h > w ? 40 : 26; cam.updateProjectionMatrix(); }

// ================= شاشة النسج =================
function swatch(p) { const c = document.createElement('canvas'); c.width = 80; c.height = 50; const g = c.getContext('2d'); g.fillStyle = '#0d1a38'; g.fillRect(0, 0, 80, 50); const cell = 10, gap = Math.sqrt(p) * cell * 1.05; g.fillStyle = '#f2b632'; for (let y = 0; y < 50; y += cell) for (let x = 0; x < 80; x += cell) { g.fillRect(x, y, cell, cell); } g.fillStyle = '#0d1a38'; for (let y = 0; y < 50; y += cell) for (let x = 0; x < 80; x += cell) g.fillRect(x + (cell - gap) / 2, y + (cell - gap) / 2, gap, gap); g.strokeStyle = 'rgba(0,0,0,.35)'; for (let x = 0; x < 80; x += cell) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 50); g.stroke(); } return c; }
function sizeIcon(i) { const c = document.createElement('canvas'); c.width = 80; c.height = 50; const g = c.getContext('2d'); const r = [12, 17, 23][i]; g.fillStyle = '#e05a8a'; g.beginPath(); g.ellipse(40, 32, r, r * .7, 0, Math.PI, 0); g.fill(); g.strokeStyle = '#f0e6d0'; g.lineWidth = 1; for (const dx of [-r, -r / 2, r / 2, r]) { g.beginPath(); g.moveTo(40 + dx, 32); g.lineTo(40, 48); g.stroke(); } return c; }
DENS.forEach((d, i) => { const b = document.createElement('button'); b.className = 'opt'; b.appendChild(swatch(d.p)); b.onclick = () => { audio(); SFX.weave(); cfg.d = i; weaveUI(); }; $('#dens').appendChild(b); });
SIZES.forEach((s, i) => { const b = document.createElement('button'); b.className = 'opt'; b.appendChild(sizeIcon(i)); b.onclick = () => { audio(); SFX.weave(); cfg.s = i; weaveUI(); }; $('#size').appendChild(b); });
{ const c = document.createElement('canvas'); c.width = 80; c.height = 50; const g = c.getContext('2d'); g.fillStyle = '#e05a8a'; g.beginPath(); g.ellipse(40, 36, 26, 22, 0, Math.PI, 0); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.ellipse(40, 15, 8, 4, 0, 0, Math.PI * 2); g.fill(); g.globalCompositeOperation = 'source-over'; g.strokeStyle = '#7ffcff'; g.lineWidth = 2; for (const dx of [-5, 0, 5]) { g.beginPath(); g.moveTo(40 + dx, 12); g.lineTo(40 + dx * 1.8, 2); g.stroke(); } $('#vent').innerHTML = ''; $('#vent').appendChild(c); }
$('#vent').onclick = () => { audio(); SFX.weave(); cfg.vent = cfg.vent ? 0 : 1; weaveUI(); };
function weaveUI() {
  [...$('#dens').children].forEach((b, i) => b.classList.toggle('on', i === cfg.d)); [...$('#size').children].forEach((b, i) => b.classList.toggle('on', i === cfg.s)); $('#vent').classList.toggle('on', !!cfg.vent);
  const m = L.mass || 45, vt = terminal(cfg, m), c = canopy(cfg);
  $('#gFall i').style.width = Math.min(100, vt / 12 * 100) + '%'; $('#gFall em').style.left = (6 / 12 * 100) + '%'; $('#gFall b').textContent = vt.toFixed(1);
  $('#gSwing i').style.width = Math.max(4, Math.min(100, (1.2 - c.damp) / 1.6 * 100)) + '%';
  buildCanopy(cfg);
}
function enterWeave() {
  phase = 'weave'; F = null; cfg.tear = 0; $('#weave').hidden = false; $('#steer').hidden = true; $('#fall').hidden = true; $('#alt').hidden = true; hideCover();
  rig.position.set(-1, 51.4 + LINE, 0); rig.rotation.set(0, 0, 0); hero.rotation.set(0, Math.PI / 2, 0);
  const P = innerHeight > innerWidth, sh = innerHeight < 520; camT = { x: P ? -1 : sh ? 6 : 3.5, y: P ? 51 : sh ? 55.5 : 54, dist: P ? 26 : sh ? 27 : 17 }; weaveUI();
}

// ================= الطيران =================
let u = 0; const keys = { L: 0, R: 0 };
function bindHold(el, k) { const on = e => { e.preventDefault(); audio(); keys[k] = 1; el.classList.add('on'); }, off = () => { keys[k] = 0; el.classList.remove('on'); }; el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointerleave', off); el.addEventListener('pointercancel', off); }
bindHold($('#sL'), 'L'); bindHold($('#sR'), 'R');
addEventListener('keydown', e => { if (e.key === 'ArrowLeft') keys.L = 1; if (e.key === 'ArrowRight') keys.R = 1; if (e.key === ' ' && phase === 'weave') jump(); });
addEventListener('keyup', e => { if (e.key === 'ArrowLeft') keys.L = 0; if (e.key === 'ArrowRight') keys.R = 0; });
$('#jump').onclick = () => jump();
let jumpT = 0, inThermal = false;
function jump() {
  audio(); if (phase !== 'weave') return; SFX.jump(); phase = 'run'; jumpT = 0; $('#weave').hidden = true;
  F = newFlight(L, cfg); F.open = 0; F.x = -1; F.y = 51.4 + LINE;
}
function startFlight() { phase = 'fly'; SFX.open(); $('#steer').hidden = false; $('#fall').hidden = false; $('#alt').hidden = false; F.x = 2; F.y = L.h0 + 1.4; F.vx = 3; F.vy = -1; }
function flyTick(dt) {
  u = (keys.R ? 1 : 0) - (keys.L ? 1 : 0);
  const sub = 4; for (let i = 0; i < sub; i++) step(L, F, u, dt / sub);
  // الدرونات تمزّق القماش: تزيد الفراغات فتزيد سرعة الهبوط
  drones.forEach(g => { const d = g.userData.d; const dx = F.x - g.position.x, dy = (F.y + LINE * .2) - g.position.y; if (Math.hypot(dx, dy) < 2.6 && g.userData.hit <= 0) { g.userData.hit = 2; F.cfg.tear = Math.min(.2, (F.cfg.tear || 0) + .08); buildCanopy(F.cfg); SFX.tear(); shake = .6; toast('🕷️ الدرون مزّق المظلة!'); } g.userData.hit -= dt; });
  const [, wy] = windAt(L, F.x, F.y, F.t); if (wy > 1 && !inThermal) { inThermal = true; SFX.thermal(); toast('🔥 هوا سخن صاعد!', 'good'); } if (wy <= 1) inThermal = false;
  const vs = -F.vy; $('#fall b').textContent = Math.max(0, vs).toFixed(1); $('#fall').className = 'plate ' + (vs < 5 ? 'ok' : vs < 6.2 ? 'mid' : 'bad');
  $('#alt b').textContent = Math.max(0, F.y - groundAt(L, F.x)).toFixed(0);
  if (windNode) { windNode.g.gain.value = soundOn ? Math.min(.25, Math.hypot(F.vx, F.vy) * .03) : 0; windNode.f.frequency.value = 300 + Math.hypot(F.vx, F.vy) * 60; }
  if (F.done) land();
}
function land() {
  phase = 'landed'; $('#steer').hidden = true; if (windNode) windNode.g.gain.value = 0;
  const d = F.done, s = stars(F); d.ok ? SFX.land() : SFX.crash(); if (!d.ok) shake = 1;
  if (d.ok) { setTimeout(() => SFX.win(), 300); for (let i = 0; i < 60; i++) confetti(); }
  setTimeout(() => resultCard(d, s), d.ok ? 1600 : 1100);
}
let fx = [];
function confetti() { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color().setHSL(Math.random(), .9, .6), blending: THREE.AdditiveBlending, depthWrite: false })); s.position.set(F.x, F.y + 2, 1); s.scale.setScalar(rnd(.3, .7)); s.userData = { v: new THREE.Vector3(rnd(-6, 6), rnd(4, 12), rnd(-3, 3)), life: rnd(1, 2) }; scene.add(s); fx.push(s); }

// ================= الواجهة =================
let toastT = 0; function toast(t, cls = '') { const el = $('#toast'); el.textContent = t; el.className = cls; el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; clearTimeout(toastT); toastT = setTimeout(() => el.hidden = true, 2000); }
function hideCover() { $('#cover').hidden = true; }
function card(html) { $('#card').innerHTML = html; $('#cover').hidden = false; }
function resultCard(d, s) {
  if (d.ok) { save.stars[LV] = Math.max(save.stars[LV] || 0, s); persist(); }
  const c = canopy(F.cfg), why = [];
  if (d.why === 'hard') { why.push(`💥 ${d.impact.toFixed(1)} م/ث`); if (c.p >= .25) why.push('🧵 القماش مفتوح كتير'); if (F.maxSwing > .4) why.push('〰 تأرجح: جرّب فتحة القمة'); if (SIZES[F.cfg.s].A < 20) why.push('⛱️ المظلة صغيرة'); }
  if (d.why === 'miss') why.push('🎯 بعيد عن السجادة', '◀ ▶ شدّ الحبال');
  if (d.why === 'wall') why.push('🕌 صدمت المئذنة', '⛱️ ضل عالي أو التف');
  if (d.ok) why.push(`⬇ ${d.impact.toFixed(1)} م/ث`);
  const last = LV === LEVELS.length - 1;
  if (d.ok && last) notifyDone();
  card(`<h2>${d.ok ? (last ? 'وصل الطرد للخان!' : 'هبوط آمن!') : d.why === 'hard' ? 'هبوط قاسي!' : d.why === 'wall' ? 'آخ!' : 'فاتتك السجادة'}</h2>
  ${d.ok ? `<div class="stars">${'★'.repeat(s)}${'☆'.repeat(3 - s)}</div>` : ''}<div class="chips">${why.map(w => `<span class="chip">${w}</span>`).join('')}</div>
  ${d.ok && last ? '<div class="reward"><small>🎁 مكافأة</small><b>مظلة الحرير الحلبي</b><span>«تحملك حيث لا تصل الأقدام... إذا عرفت كيف تتنفس»</span></div>' : ''}
  <div class="btns"><button class="cta alt" id="edit">🧵 عدّل المظلة</button>${d.ok && !last ? '<button class="cta" id="next">التالي</button>' : d.ok && last ? '<button class="cta" id="map">الخريطة</button>' : '<button class="cta" id="again">↺ اقفز ثاني</button>'}</div>`);
  $('#edit').onclick = () => { SFX.click(); enterWeave(); };
  if ($('#again')) $('#again').onclick = () => { SFX.click(); enterWeave(); jump(); };
  if ($('#next')) $('#next').onclick = () => { SFX.click(); loadLevel(LV + 1); };
  if ($('#map')) $('#map').onclick = () => goBack();
}
function levelMenu() {
  card(`<h2>قفزات القلعة</h2><div class="lvgrid">${LEVELS.map((l, i) => `<button data-i="${i}">${i + 1}<small>${'★'.repeat(save.stars[i] || 0) || '·'}</small></button>`).join('')}</div><button class="cta alt" id="close">✕</button>`);
  $('#card').querySelectorAll('[data-i]').forEach(b => b.onclick = () => { SFX.click(); loadLevel(+b.dataset.i); });
  $('#close').onclick = () => { SFX.click(); hideCover(); };
}
$('#lvl').onclick = () => { audio(); SFX.click(); if (phase === 'weave' || phase === 'landed') levelMenu(); };
$('#back').onclick = () => goBack();
$('#snd').onclick = () => { audio(); soundOn = !soundOn; $('#snd').textContent = soundOn ? '🔊' : '🔇'; if (!soundOn && windNode) windNode.g.gain.value = 0; };
function notifyDone() {
  const total = Math.max(1, Math.round(save.stars.reduce((a, b) => a + (b || 0), 0) / LEVELS.length));
  localStorage.setItem('aleppo.silk.stars', String(total));
  if (EMBED) try { parent.postMessage({ type: 'radaa:done', stars: total, game: 'aleppo', mission: 6, governorate: 'aleppo' }, '*'); } catch (e) { }
}
function goBack() { if (sessionStorage.getItem('aleppo.fromWorld') || !EMBED) { location.href = '../index.html'; return; } try { parent.postMessage({ type: 'radaa:back', game: 'aleppo', governorate: 'aleppo' }, '*'); } catch (e) { } }
function loadLevel(i) { LV = i; L = LEVELS[i]; $('#lvN').textContent = (i + 1) + '/' + LEVELS.length; buildLevel(); lastCanopyKey = ''; enterWeave(); toast(L.title, 'info'); }

// ================= الحلقة =================
let last = performance.now(), T = 0;
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; T += dt;
  if (phase === 'weave') {
    // معاينة: المظلة منفوخة فوق منصة القفز، تتأرجح بقدر عدم ثباتها، والريح تمر من فراغات القماش
    const c = canopy(cfg), amp = Math.max(.03, Math.min(.5, (1.1 - c.damp) * .35));
    rig.rotation.z = Math.sin(T * 1.6) * amp; hero.position.y = -LINE + Math.sin(T * 3) * .05;
  }
  if (phase === 'run') { jumpT += dt; F.x += dt * 3; rig.position.x = F.x; hero.userData['leg1'].rotation.z = Math.sin(jumpT * 14) * .6; hero.userData['leg-1'].rotation.z = -Math.sin(jumpT * 14) * .6; if (jumpT > .7) startFlight(); }
  if (phase === 'fly') flyTick(dt);
  if (F && (phase === 'fly' || phase === 'landed')) {
    rig.position.set(F.x, F.y + LINE, 0); rig.rotation.z = -F.th * .9 + (phase === 'fly' ? -u * .12 : 0);
    const sq = phase === 'fly' ? .62 * (1 + Math.sin(T * 7) * .02) * (.4 + .6 * F.open) : .3; if (canopyMesh) canopyMesh.scale.set(1, sq, 1);
    if (phase === 'landed' && canopyMesh) { canopyMesh.position.y = Math.max(-LINE + .6, canopyMesh.position.y - dt * 6); canopyMesh.rotation.z = Math.min(1.2, canopyMesh.rotation.z + dt); }
    hero.userData['leg1'].rotation.z = phase === 'fly' ? Math.sin(T * 2) * .15 : 0; hero.userData['leg-1'].rotation.z = phase === 'fly' ? -Math.sin(T * 2) * .15 : 0;
    const P = innerHeight > innerWidth, gy = groundAt(L, F.x + 6), top = F.y + LINE + 7, bot = Math.min(gy, F.y) - 1, span = top - bot;
    const half = Math.tan(cam.fov * Math.PI / 360), need = Math.max(span / 2 / half, (P ? 30 : 46) / 2 / (half * cam.aspect)) * 1.1;
    camT = { x: F.x + (P ? 0 : 8) + F.vx * .8, y: (top + bot) / 2 - need * .06, dist: Math.max(34, Math.min(110, need)) };
  }
  if (phase === 'weave' && canopyMesh) { canopyMesh.position.y = 0; canopyMesh.rotation.z = 0; canopyMesh.scale.set(1, .62, 1); }
  // الدرونات والدخان والريح
  drones.forEach(g => { const d = g.userData.d; g.position.set(d.x + Math.sin(T * d.sp) * d.r, d.y + Math.sin(T * 2.2) * .6, 0); g.rotation.y = T * .5; g.userData.rot.forEach(r => r.rotation.y += dt * 40); });
  smoke.forEach(s => { const u2 = s.userData; u2.ph = (u2.ph + dt * .18) % 1; const h = u2.ph * (u2.t.top - u2.base); s.position.set(u2.t.x + Math.sin(u2.ph * 9 + T) * u2.t.w * .35 * u2.ph, u2.base + h, -1 + Math.cos(u2.ph * 7) * 2); s.scale.setScalar(2 + u2.ph * 6); s.material.opacity = .45 * (1 - u2.ph); });
  windParts.forEach(p => { const [wx, wy] = windAt(L, p.position.x, p.position.y, T); const sp = Math.hypot(wx, wy); p.visible = sp > .3; p.position.x += wx * dt * 3; p.position.y += wy * dt * 2; p.rotation.z = Math.atan2(wy, wx); if (p.position.x > L.xmax) p.position.x = -10; if (p.position.x < -10) p.position.x = L.xmax; if (p.position.y > 62) p.position.y = 6; });
  if (targetRing) { targetRing.scale.setScalar(1 + Math.sin(T * 3) * .1); const a = targetRing.userData.arrow; if (a) a.position.y = targetRing.userData.ay + Math.abs(Math.sin(T * 3)) * 1.2; }
  const fl = fixed.userData.flag; if (fl) { const pa = fl.geometry.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i) + 1.2; pa.setZ(i, Math.sin(T * 5 + x * 2) * .15 * x); } pa.needsUpdate = true; }
  for (let i = fx.length - 1; i >= 0; i--) { const s = fx[i], u2 = s.userData; u2.life -= dt; u2.v.y -= 12 * dt; s.position.addScaledVector(u2.v, dt); s.material.opacity = Math.max(0, u2.life); if (u2.life <= 0) { scene.remove(s); fx.splice(i, 1); } }
  camFrame(dt); composer.render(); requestAnimationFrame(frame);
}

// ================= البداية =================
addEventListener('resize', () => { clearTimeout(window.__rz); window.__rz = setTimeout(() => { layout(); if (phase === 'weave') enterWeave(); }, 120); });
layout();
const hashLv = +((location.hash.match(/^#l(\d)$/) || [])[1] || 0);
loadLevel(hashLv ? hashLv - 1 : Math.min(LEVELS.length - 1, save.stars.filter(Boolean).length));
camS = { ...camT, dist: camT.dist + 30, y: camT.y + 10 };
$('#loading').hidden = true; requestAnimationFrame(frame); window.ready = true;
window.__silk = { ff: (sec, steer = 0) => { if (phase === 'run') startFlight(); for (let i = 0; i < sec * 60 && phase === 'fly'; i++) { keys.R = steer > 0 ? 1 : 0; keys.L = steer < 0 ? 1 : 0; flyTick(1 / 60); } }, cfg, jump, state: () => ({ phase, F }), load: loadLevel, set: (k, v) => { cfg[k] = v; weaveUI(); }, keys };
setInterval(async () => { try { const r = await fetch('../siege/version.txt?' + Date.now(), { cache: 'no-store' }); const v = (await r.text()).trim(); if (!window.__ver) window.__ver = v; else if (v !== window.__ver && phase === 'weave') location.reload(); } catch (e) { } }, 60000);
