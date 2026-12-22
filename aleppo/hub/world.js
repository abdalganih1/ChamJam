// عالم حلب: القلعة على تلّها المكسي بالحجر، الجسر والبوابة، خان الحرير، والسوق المسقوف وسط المدينة القديمة
// نفس واجهة View تبع الحصار (cam, camT, camS, lim, onTap, frame, resize) بس بمشهد خفيف خاص بالعالم
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createCity, mergeStatic } from '../../../radaa-city.js'; // عدّة المدينة المشتركة (map-web/public)

const LITE = !!(self.RADAA_PERF && RADAA_PERF.lite), std = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .92 }, o));
const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
const lerp = (a, b, k) => a + (b - a) * k;
export const CIT = { x: 0, z: -20, rx: 94, rz: 72, h: 31 }; // تلّ القلعة
export const KHAN = { x: -94, z: 102 }, SOUK = { x: 98, z: 100 };

export class HubView {
  constructor(canvas) {
    this.canvas = canvas; this.lim = { x: 150, z: 150, dist: 520 };
    const R = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1; R.shadowMap.enabled = !LITE; R.shadowMap.type = THREE.PCFSoftShadowMap;
    const S = this.scene = new THREE.Scene(); S.fog = new THREE.FogExp2(0x101a3c, .00125); this.cam = new THREE.PerspectiveCamera(40, 1, 1, 3000);
    this.sky = { uLit: { value: 0 } };
    const sky = this.skyM = new THREE.Mesh(new THREE.SphereGeometry(2200, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.sky, vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 v;uniform float uLit;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}void main(){float y=clamp(v.y,0.,1.);vec3 top=mix(vec3(.012,.022,.07),vec3(.05,.11,.28),uLit),hor=mix(vec3(.045,.07,.17),vec3(.62,.3,.2),uLit*.8);vec3 c=mix(hor,top,smoothstep(0.,.42,y));vec2 g=floor(v.xz/(v.y+1.1)*230.);c+=step(.9975,h(g))*smoothstep(.06,.4,y)*.85;gl_FragColor=vec4(c,1.);}' })); sky.frustumCulled = false; S.add(sky);
    this.hemi = new THREE.HemisphereLight(0x8ba4e8, 0x3a3026, 1.2); S.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight(0xb4c6ff, 1.6); sun.position.set(-190, 260, 170); sun.castShadow = !LITE; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -230, right: 230, top: 230, bottom: -230, near: 40, far: 700 }); sun.shadow.bias = -.0008; S.add(sun);
    const comp = this.composer = new EffectComposer(R); comp.addPass(new RenderPass(S, this.cam)); comp.addPass(this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .42, .5, .86)); comp.addPass(new OutputPass());
    this.camS = { tx: 0, tz: 0, ty: 6, dist: 300, yaw: 0, pitch: .4 }; this.camT = { ...this.camS };
    this.lit = 0; this.t = 0; this.ticks = []; this.objs = {}; this.build(); this.resize(); this.controls();
  }
  // الإنارة: v = نسبة المهمات المخلّصة، on = {5:bool,6:bool,8:bool}
  setProgress(v, on) { this.lit = v; this.on = on; this.city.setLit(.26 + .74 * v); this.sky.uLit.value = v >= 1 ? 1 : v * .25; }
  build() {
    const S = this.scene, ring = Array.from({ length: 37 }, (_, i) => { const a = i / 36 * 6.2832; return [CIT.x + Math.cos(a) * 124, CIT.z + Math.sin(a) * 124]; });
    const city = this.city = createCity(THREE, { seed: 41, radius: 330, angle: .1, block: 34, lite: LITE, far: 1050,
      roads: [{ pts: ring, w: 11, palm: 0 }, { pts: [[0, 104], [4, 170], [-10, 250], [6, 380]], w: 12, palm: 1 }, { pts: [[-122, -36], [-210, -60], [-370, -40]], w: 11 }, { pts: [[122, -40], [220, -70], [370, -30]], w: 11 }, { pts: [[-30, -140], [-50, -230], [-30, -380]], w: 11 }, { pts: [[-330, 190], [-180, 176], [-8, 180], [170, 176], [330, 200]], w: 11 }],
      keep: [[CIT.x, CIT.z, 130], [KHAN.x, KHAN.z, 37], [SOUK.x, SOUK.z, 40], [-196, -2, 46], [205, 20, 20], [110, -190, 20], [-140, -190, 20]],
      old: (x, z) => Math.hypot(x, z) < 236 ? 1 : 0, tones: ['#d9d2c2', '#cfc6b2', '#c2b9a6', '#e0dacb', '#b8ae9a'], oldTones: ['#d3c4a4', '#c4b28e', '#dccfb2', '#b3a180'], trees: 160,
      treeSpots: Array.from({ length: 44 }, (_, i) => { const a = i / 44 * 6.2832, r = 113; return Math.abs(Math.cos(a)) < .22 && Math.sin(a) > 0 ? null : [CIT.x + Math.cos(a) * r, CIT.z + Math.sin(a) * r, i % 3 ? 0 : 1, 1.15 + (i % 5) * .1]; }).filter(Boolean),
      paint: (g, px, sc) => { const e = (rx, rz, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(px(CIT.x), px(CIT.z), rx * sc, rz * sc, 0, 0, 6.2832); g.fill(); };
        g.fillStyle = '#7d725c'; for (const p of [KHAN, SOUK]) g.fillRect(px(p.x - 35), px(p.z - 33), 70 * sc, 66 * sc); g.fillRect(px(-238), px(-34), 84 * sc, 64 * sc);
        e(117, 117, '#86795f'); e(109, 104, '#3b4a2a'); e(104, 84, '#2c2a26'); g.fillStyle = '#978a6e'; g.fillRect(px(-17), px(62), 34 * sc, 46 * sc); } });
    S.add(city.group);
    const mesh = (geo, m, x, y, z, p) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; p.add(q); return q; }, box = (w, h, d, m, x, y, z, p) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z, p);
    const stoneTex = cv(128, 128, (x, w) => { x.fillStyle = '#cdbd9c'; x.fillRect(0, 0, w, w); for (let r = 0; r < 8; r++) for (let c = -1; c < 5; c++) { x.fillStyle = `rgba(${(r * 7 + c * 5) % 3 ? '40,28,12' : '255,246,220'},${.05 + ((r * 13 + c * 7) % 5) * .028})`; x.fillRect(c * 32 + (r % 2) * 16, r * 16, 32, 16); x.strokeStyle = 'rgba(50,36,18,.35)'; x.strokeRect(c * 32 + (r % 2) * 16, r * 16, 32, 16); } });
    const ablTex = cv(64, 128, (x, w, h) => { for (let r = 0; r < 8; r++) { x.fillStyle = r % 2 ? '#4a433c' : '#dccfb0'; x.fillRect(0, r * 16, w, 16); } });
    const stone = std(0xffffff, { map: stoneTex }), stoneD = std(0xa8977a), abl = std(0xffffff, { map: ablTex }), dark = std(0x14100c), roofM = std(0x9b8d72), lampM = std(0x2a1c0e, { emissive: 0xffb766, emissiveIntensity: .5 });
    const dot = city.dotT, points = (arr, color, size, parent) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ map: dot, color, size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); p.frustumCulled = false; parent.add(p); return p; };
    const arch = (w, h) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h * .62); s.quadraticCurveTo(-w / 2, h * .86, 0, h); s.quadraticCurveTo(w / 2, h * .86, w / 2, h * .62); s.lineTo(w / 2, 0); return new THREE.ShapeGeometry(s, 8); };
    const merl = (x1, z1, x2, z2, y, p, m = stone, s = 1.3) => { const L = Math.hypot(x2 - x1, z2 - z1), n = Math.max(2, Math.floor(L / (s * 1.9))), ry = -Math.atan2(z2 - z1, x2 - x1); for (let i = 0; i <= n; i++) box(s, s * 1.15, s * .8, m, lerp(x1, x2, i / n), y + s * .57, lerp(z1, z2, i / n), p).rotation.y = ry; };

    // ───── القلعة
    const C = new THREE.Group(); C.position.set(CIT.x, 0, CIT.z); S.add(C); const T = CIT.h, el = (a, f = 1) => [Math.cos(a) * CIT.rx * f, Math.sin(a) * CIT.rz * f];
    { // المنحدر الحجري مضوّى من تحت مثل القلعة بالليل
      const t2 = stoneTex.clone(); t2.repeat.set(44, 7); t2.needsUpdate = true;
      const gm = this.glacis = std(0xb9aa8c, { map: t2, emissive: 0xffa44e, emissiveIntensity: .3, emissiveMap: cv(8, 128, (x, w, h) => { const g = x.createLinearGradient(0, h, 0, 0); g.addColorStop(0, '#fff'); g.addColorStop(.3, '#7a7a7a'); g.addColorStop(.75, '#161616'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, w, h); }) });
      const pr = [[1, -1], [.965, 3], [.9, 11], [.83, 21], [.775, T - 1], [.755, T]].map(([r, y]) => new THREE.Vector2(r * CIT.rx, y)), m = mesh(new THREE.LatheGeometry(pr, 72), gm, 0, 0, 0, C); m.scale.z = CIT.rz / CIT.rx; m.userData.live = 1;
      const topM = mesh(new THREE.CircleGeometry(.76 * CIT.rx, 56), std(0x6d6a48), 0, T + .1, 0, C); topM.rotation.x = -Math.PI / 2; topM.scale.y = CIT.rz / CIT.rx; }
    const torch = [];
    { const N = 44; for (let k = 0; k < N; k++) { const a = k / N * 6.2832 + .07, b = (k + 1) / N * 6.2832 + .07, [x1, z1] = el(a, .745), [x2, z2] = el(b, .745), L = Math.hypot(x2 - x1, z2 - z1), h = 7.5 + (k * 7 % 3), ry = -Math.atan2(z2 - z1, x2 - x1);
        if (Math.sin((a + b) / 2) > .97) continue; box(L + .4, h, 2.6, stone, (x1 + x2) / 2, T + h / 2 - 1.5, (z1 + z2) / 2, C).rotation.y = ry; merl(x1, z1, x2, z2, T + h - 1.5, C);
        if (k % 4 === 0) { const w = 9.5, th = 14 + (k * 5 % 4), t = new THREE.Group(); t.position.set(x1, T - 3, z1); t.rotation.y = ry; C.add(t); box(w, th, 8, stone, 0, th / 2, 0, t); box(w + 1, .9, 9, stoneD, 0, th, 0, t); merl(-w / 2, -4, w / 2, -4, th + .4, t); merl(-w / 2, 4, w / 2, 4, th + .4, t); for (const s of [-1, 1]) { const q = new THREE.Mesh(arch(1.1, 2.8), lampM); q.position.set(s * 2.2, th - 6.5, s * 4.05); if (s < 0) q.rotation.y = Math.PI; t.add(q); } torch.push(x1, T + th - 1, z1); } } }
    { // البوابة الكبيرة والجسر على قناطره والبرج المتقدّم تحت
      const G = new THREE.Group(); C.add(G); const z0 = 54, W = 30, HH = 27, y0 = 12;
      box(W, HH, 17, stone, 0, y0 + HH / 2, z0 - 5, G); box(W + 1.6, 2.2, 18.4, abl, 0, y0 + HH - 7, z0 - 5, G); box(W + 1.4, 1.1, 18.2, stoneD, 0, y0 + HH, z0 - 5, G); merl(-W / 2, z0 + 3.4, W / 2, z0 + 3.4, y0 + HH + .5, G, stone, 1.7); for (const s of [-1, 1]) merl(s * W / 2, z0 - 13, s * W / 2, z0 + 3.4, y0 + HH + .5, G, stone, 1.7);
      for (let i = -3; i <= 3; i++) box(1.5, 3, 1.6, stoneD, i * 4, y0 + HH - 10, z0 + 4, G);
      const door = new THREE.Mesh(arch(7.2, 13.5), dark); door.position.set(0, y0 + 9.5, z0 + 3.62); G.add(door); const fr = new THREE.Mesh(arch(9.6, 16), abl); fr.position.set(0, y0 + 9.5, z0 + 3.56); G.add(fr);
      for (const x of [-10.5, 10.5]) for (const y of [y0 + 11, y0 + 21.5]) { const q = new THREE.Mesh(arch(2.2, 4.4), lampM); q.position.set(x, y, z0 + 3.6); G.add(q); }
      const z1 = z0 + 3.5, z2 = z1 + 40, yT = y0 + 9.4, yB = 9, sh = new THREE.Shape(); sh.moveTo(z1, -2); sh.lineTo(z2, -2); sh.lineTo(z2, yB); sh.lineTo(z1, yT); sh.lineTo(z1, -2); // مقطع الجسر الجانبي
      for (let i = 0; i < 7; i++) { const a = z1 + 1.4 + i * 5.55, w = 3.9, top = lerp(yT, yB, (a + w / 2 - z1) / (z2 - z1)) - 2.6, h = new THREE.Path(); h.moveTo(a, -2); h.lineTo(a + w, -2); h.lineTo(a + w, top - 1.9); h.absarc(a + w / 2, top - 1.9, w / 2, 0, Math.PI, false); h.lineTo(a, -2); sh.holes.push(h); }
      const br = mesh(new THREE.ExtrudeGeometry(sh, { depth: 9, bevelEnabled: false }), stoneD, 4.5, 0, 0, G); br.rotation.y = -Math.PI / 2; br.position.set(4.5, 0, 0);
      const ang = Math.atan2(yT - yB, z2 - z1), len = Math.hypot(yT - yB, z2 - z1); for (const s of [-1, 1]) { const q = box(.9, 1.7, len, stone, s * 4.3, (yT + yB) / 2 + .7, (z1 + z2) / 2, G); q.rotation.x = ang; }
      for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const f = (i + .5) / 6; torch.push(s * 4.3, lerp(yT, yB, f) + 3.2, lerp(z1, z2, f)); }
      box(15, 21, 11, stone, 0, 10.5, z2 + 4.5, G); box(16.2, 1, 12.2, stoneD, 0, 21, z2 + 4.5, G); merl(-7.5, z2 + 10, 7.5, z2 + 10, 21.4, G, stone, 1.5); merl(-7.5, z2 - 1, 7.5, z2 - 1, 21.4, G, stone, 1.5); for (const s of [-1, 1]) merl(s * 7.5, z2 - 1, s * 7.5, z2 + 10, 21.4, G, stone, 1.5);
      const d2 = new THREE.Mesh(arch(5, 9.4), dark); d2.position.set(0, 0, z2 + 10.12); G.add(d2); const f2 = new THREE.Mesh(arch(7, 11.6), abl); f2.position.set(0, 0, z2 + 10.06); G.add(f2); for (const s of [-1, 1]) { const q = new THREE.Mesh(arch(1.5, 3.2), lampM); q.position.set(s * 5.4, 11.5, z2 + 10.1); G.add(q); torch.push(s * 5.4, 7.5, z2 + 11); }
      mergeStatic(THREE, G); }
    { // فوق التل: جامع القلعة بمئذنته المربعة، القصر الأيوبي، المدرّج
      const G = new THREE.Group(); G.position.y = T; C.add(G);
      box(9, 26, 9, stone, -34, 13, -16, G); box(10.4, 1.2, 10.4, stoneD, -34, 21, -16, G); box(6, 6, 6, stone, -34, 28.5, -16, G); const dm = mesh(new THREE.SphereGeometry(3.4, 16, 8, 0, 6.2832, 0, Math.PI / 2), roofM, -34, 31.5, -16, G); torch.push(-34, T + 24, -11); box(22, 8, 18, stone, -18, 4, -16, G); mesh(new THREE.SphereGeometry(5.4, 18, 9, 0, 6.2832, 0, Math.PI / 2), roofM, -18, 8, -16, G);
      box(26, 10, 18, abl, 26, 5, -14, G); box(27, .9, 19, stoneD, 26, 10.3, -14, G); for (const [x, r] of [[19, 3.4], [32, 3.4]]) mesh(new THREE.SphereGeometry(r, 16, 8, 0, 6.2832, 0, Math.PI / 2), roofM, x, 10.6, -14, G); for (let i = -2; i <= 2; i++) { const q = new THREE.Mesh(arch(2.4, 5.2), lampM); q.position.set(26 + i * 4.8, 1.4, -4.94); G.add(q); }
      for (let i = 0; i < 6; i++) { const q = mesh(new THREE.CylinderGeometry(8 + i * 2.1, 8 + i * 2.1, 1 + i, 30, 1, false, Math.PI * .5, Math.PI), i % 2 ? stoneD : stone, 40, .5 + i * .5, 12, G); q.rotation.y = 0; }
      for (const [x, z, w, d, h] of [[4, -28, 14, 9, 6], [-6, 6, 12, 8, 5], [48, -14, 10, 9, 6], [-48, 4, 10, 10, 6], [8, -8, 9, 7, 4.5]]) box(w, h, d, stone, x, h / 2, z, G);
      const tm = std(0x35502a, { flatShading: true }), tg = new THREE.IcosahedronGeometry(1, 1); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt((i + .5) / 26) * .62, [x, z] = el(a, r), s = 2 + (i % 4) * .5; mesh(tg, tm, x, s * .9, z, G).scale.set(s, s * 1.25, s); }
      mergeStatic(THREE, G); }
    mergeStatic(THREE, C, o => o.userData.live); const torchP = points(torch, 0xffc070, 7, C);
    // قلب زيرو الأحمر فوق القلعة، بيصير أخضر لما تتحرّر
    const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: 0xff2a22, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); core.position.set(4, T + 12, 0); core.scale.setScalar(50); C.add(core);
    const cl = new THREE.PointLight(0xff3a2a, 900, 90, 1.4); cl.position.set(4, T + 20, 4); C.add(cl); const gl = new THREE.PointLight(0xffb060, 700, 80, 1.4); gl.position.set(0, 16, 104); C.add(gl);

    // ───── خان الحرير: صحن مكشوف بقناطر على طابقين وبيارق حرير
    { const K = this.objs[6] = new THREE.Group(); K.position.set(KHAN.x, 0, KHAN.z); K.rotation.y = .22; S.add(K); const W = 48, D = 40, t = 9, h = 12;
      for (const [w, d, x, z] of [[W, t, 0, -D / 2 + t / 2], [W, t, 0, D / 2 - t / 2], [t, D - 2 * t, -W / 2 + t / 2, 0], [t, D - 2 * t, W / 2 - t / 2, 0]]) { box(w, h, d, stone, x, h / 2, z, K); box(w + .8, .8, d + .8, stoneD, x, h + .3, z, K); }
      for (let i = 0; i < 7; i++) if (i !== 3) for (const z of [-D / 2 + t / 2, D / 2 - t / 2]) mesh(new THREE.SphereGeometry(2.5, 14, 7, 0, 6.2832, 0, Math.PI / 2), roofM, (i - 3) * 6.6, h + .6, z, K);
      for (let i = -3; i <= 3; i++) for (const y of [1, 6.8]) { if (i || y > 5) { const q = new THREE.Mesh(arch(2.7, 4), lampM); q.position.set(i * 6.4, y, D / 2 + .06); K.add(q); } const b = new THREE.Mesh(arch(2.9, 4.2), lampM); b.position.set(i * 4.2, y, -D / 2 + t + .06); K.add(b); }
      box(12, 17, 3.4, abl, 0, 8.5, D / 2 + .6, K); box(13, 1, 4.4, stoneD, 0, 17.2, D / 2 + .6, K); const f = new THREE.Mesh(arch(8, 13), stoneD); f.position.set(0, 0, D / 2 + 2.34); K.add(f); const dr = new THREE.Mesh(arch(5.8, 10.4), std(0x3a2412, { emissive: 0xff9a40, emissiveIntensity: .8 })); dr.position.set(0, 0, D / 2 + 2.4); K.add(dr);
      mesh(new THREE.CylinderGeometry(3.6, 4, 1.4, 8), stoneD, 0, .7, 0, K); mesh(new THREE.CylinderGeometry(3, 3, .2, 8), std(0x2a86b8, { emissive: 0x1a6a90, emissiveIntensity: .7 }), 0, 1.45, 0, K); mergeStatic(THREE, K);
      const cols = ['#e0483e', '#f2b632', '#2fb6a8', '#7a4fd0', '#e86aa6', '#3f8fe0'], silk = this.silk = [];
      cols.forEach((c, i) => { const g = new THREE.PlaneGeometry(4.6, 24, 1, 14), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const v = p.getY(k) / 24 + .5; p.setZ(k, 0); p.setXYZ(k, p.getX(k), h + 1 - Math.sin(v * Math.PI) * 4.2, (v - .5) * (D - t * 1.6)); } g.computeVertexNormals(); const m = std(c, { emissive: c, emissiveIntensity: .1, side: THREE.DoubleSide, roughness: .5 }), q = new THREE.Mesh(g, m); q.position.x = (i - 2.5) * 5; K.add(q); silk.push(m); });
      this.kl = new THREE.PointLight(0xffb060, 0, 80, 1.4); this.kl.position.set(6, 12, D / 2 + 16); K.add(this.kl); }

    // ───── السوق المسقوف: عقود حجر طويلة بفتحات ضو بالسقف
    { const K = this.objs[8] = new THREE.Group(); K.position.set(SOUK.x, 0, SOUK.z); K.rotation.y = -.24; S.add(K); const L = 46;
      const v = (r, len) => { const g = new THREE.CylinderGeometry(r, r, len, 18, 1, false, 0, Math.PI); g.rotateZ(Math.PI / 2); g.rotateY(Math.PI / 2); return g; };
      for (const [x, w, h] of [[-17, 13, 8], [0, 17, 11], [17, 13, 8]]) { box(w, h, L, stone, x, h / 2, 0, K); box(w + .6, .7, L + .6, stoneD, x, h + .1, 0, K); const g = new THREE.CylinderGeometry(w * .4, w * .4, L, 18, 1, false, -Math.PI / 2, Math.PI); g.rotateX(-Math.PI / 2); mesh(g, roofM, x, h + .3, 0, K);
        for (let i = 0; i < 6; i++) { mesh(new THREE.CylinderGeometry(1.1, 1.3, 1.3, 10), stoneD, x, h + w * .4 + .4, (i - 2.5) * 7.4, K); mesh(new THREE.CylinderGeometry(.9, .9, .2, 10), lampM, x, h + w * .4 + 1.1, (i - 2.5) * 7.4, K); }
        const f = new THREE.Mesh(arch(w * .74, h * 1.05), abl); f.position.set(x, 0, L / 2 + .34); K.add(f); const q = new THREE.Mesh(arch(w * .56, h * .88), lampM); q.position.set(x, 0, L / 2 + .4); K.add(q); }
      const cols = ['#c8263a', '#2f8f86', '#d9a441', '#3f6fb0']; for (let i = 0; i < 8; i++) { const s = i % 2 ? 1 : -1, z = (Math.floor(i / 2) - 1.5) * 10; const a = box(3.6, .25, 7, std(cols[Math.floor(i / 2)]), s * 25.4, 5.4, z, K); a.rotation.z = -s * .35; const g = new THREE.Mesh(arch(4.6, 5), lampM); g.position.set(s * 23.56, 0, z); g.rotation.y = s * Math.PI / 2; K.add(g); }
      mergeStatic(THREE, K); this.sl = new THREE.PointLight(0xffb060, 0, 80, 1.4); this.sl.position.set(0, 11, L / 2 + 15); K.add(this.sl); }

    // ───── الجامع الأموي الكبير بحلب: صحن واسع ومئذنة مربعة، وجوامع الأحياء
    { const G = new THREE.Group(); G.position.set(-196, 0, -2); G.rotation.y = .1; S.add(G); box(72, 10, 15, stone, 0, 5, -20, G); box(72, 7, 5, stone, 0, 3.5, 26, G); for (const s of [-1, 1]) box(5, 7, 42, stone, s * 33.5, 3.5, 5, G); mesh(new THREE.SphereGeometry(6, 20, 10, 0, 6.2832, 0, Math.PI / 2), std(0x7f9a86, { metalness: .3, roughness: .5 }), 0, 11.4, -20, G); mesh(new THREE.CylinderGeometry(6.2, 6.2, 2, 20), abl, 0, 11, -20, G);
      for (let i = -6; i <= 6; i++) { const q = new THREE.Mesh(arch(3, 6), lampM); q.position.set(i * 5, .4, -12.4); G.add(q); }
      box(8.6, 38, 8.6, stone, -34, 19, -26, G); for (const y of [13, 21, 29]) box(9.2, .9, 9.2, abl, -34, y, -26, G); box(10.6, 1.2, 10.6, stoneD, -34, 38, -26, G); box(5.4, 6, 5.4, stone, -34, 41.6, -26, G); mesh(new THREE.SphereGeometry(3, 14, 8, 0, 6.2832, 0, Math.PI / 2), roofM, -34, 44.6, -26, G); for (const y of [15.5, 23.5, 31.5]) { const q = new THREE.Mesh(arch(2, 4), lampM); q.position.set(-34, y, -21.66); G.add(q); } mergeStatic(THREE, G); }
    city.mosque({ x: 205, z: 20, rot: -.2, s: .74, minarets: [[-12, -10, 40]] }); city.mosque({ x: 110, z: -190, rot: 0, s: .7, a: '#4a433c', b: '#dccfb0', minarets: [[13, 10, 38]] }); city.mosque({ x: -140, z: -190, rot: .2, s: .7, minarets: [[-12, 10, 38]] });

    this.ticks.push((dt, t) => { const on = this.on || {}, p = this.lit, f = .9 + .1 * Math.sin(t * 5);
      lampM.emissiveIntensity = .55 + 1.1 * p; this.glacis.emissiveIntensity = .22 + .62 * (on[5] ? 1 : p * .6); torchP.material.opacity = (.45 + .55 * p) * f; core.material.color.set(on[5] ? 0x2ee07a : 0xff2a22); cl.color.set(on[5] ? 0x35e07f : 0xff3a2a); cl.intensity = (on[5] ? 420 : 760) * (.8 + .2 * Math.sin(t * 2.6)); core.scale.setScalar((on[5] ? 34 : 48) + 7 * Math.sin(t * 2.6)); core.material.opacity = on[5] ? .4 : .7;
      gl.intensity = 260 + 380 * p; this.kl.intensity = 170 + (on[6] ? 420 : 0); this.sl.intensity = 170 + (on[8] ? 420 : 0); this.silk.forEach((m, i) => { m.emissiveIntensity = on[6] ? .55 + .12 * Math.sin(t * 2 + i) : .12; }); });
  }
  resize() { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; this.w = w; this.h = h; this.renderer.setSize(w, h, false); this.composer.setSize(w, h); this.cam.aspect = w / h; this.cam.fov = h > w ? 54 : 40; this.cam.updateProjectionMatrix(); this.portrait = h > w; this.setShift(this.shift || 0); }
  // إزاحة أفقية للمشهد (كسر من عرض الشاشة) لما تكون البطاقة عالجنب
  setShift(k) { this.shift = k; if (k && !this.portrait && this.h <= 560) this.cam.setViewOffset(this.w, this.h, this.w * k, 0, this.w, this.h); else this.cam.clearViewOffset(); }
  controls() { const el = this.canvas; let d = null, x0 = 0, y0 = 0, t0 = 0;
    el.addEventListener('pointerdown', e => { d = { x: e.clientX, yaw: this.camT.yaw }; x0 = e.clientX; y0 = e.clientY; t0 = performance.now(); try { el.setPointerCapture(e.pointerId); } catch (_) { } });
    el.addEventListener('pointermove', e => { if (d) this.camT.yaw = d.yaw - (e.clientX - d.x) * .004; });
    const up = e => { if (d && Math.hypot(e.clientX - x0, e.clientY - y0) < 8 && performance.now() - t0 < 450 && this.onTap) this.onTap(e); d = null; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => d = null);
    el.addEventListener('contextmenu', e => e.preventDefault()); }
  frame(dt) { this.t += dt; const s = this.camS, t = this.camT, k = 1 - Math.pow(.03, dt); for (const q of ['tx', 'tz', 'ty', 'dist', 'yaw', 'pitch']) s[q] += (t[q] - s[q]) * k;
    const yaw = s.yaw + .05 * Math.sin(this.t * .13), y = Math.sin(s.pitch) * s.dist, h = Math.cos(s.pitch) * s.dist; this.cam.position.set(s.tx + Math.sin(yaw) * h, y + s.ty, s.tz + Math.cos(yaw) * h); this.cam.lookAt(s.tx, s.ty, s.tz); this.skyM.position.copy(this.cam.position);
    this.ticks.forEach(f => f(dt, this.t)); this.city.tick(dt); this.composer.render(); }
}
