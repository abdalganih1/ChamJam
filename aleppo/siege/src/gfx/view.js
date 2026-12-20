// المحرك المرئي: العارض، المعالجة اللاحقة، الكاميرا، ومزامنة المشهد مع المحاكاة
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { W, H, TICK, DEV, CORE, cellAt, isTunnel, territory, laneMid, LANE_KEYS, BOT } from '../sim/rules.js';
import { isVisibleTo, knownTrap, costFn } from '../sim/sim.js';
import { dijkstra } from '../sim/path.js';
import { buildSky, buildWorld, cx, cz } from './env.js';
import { robot, device, core, inventor, animateInventor, PAL } from './models.js';
import { FX } from './fx.js';

const GradeShader = {
  uniforms: { tDiffuse: { value: null }, eng: { value: 0 }, vig: { value: .9 }, time: { value: 0 }, warm: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float eng, vig, time, warm; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv);
      float l = dot(c.rgb, vec3(.299,.587,.114));
      vec3 blue = vec3(.05,.12,.2) + l * vec3(.25,.55,.75);
      float scan = .03 * sin(vUv.y * 900. + time * 4.);
      c.rgb = mix(c.rgb, blue + scan, eng * .78);
      c.rgb *= mix(vec3(1.), vec3(1.04,1.,.94), warm);
      vec2 d = vUv - .5; c.rgb *= 1. - dot(d,d) * vig;
      gl_FragColor = c; }`
};

export class View {
  constructor(canvas, opts = {}) {
    this.canvas = canvas; this.low = !!opts.low; this.lim = opts.lim || { x: 16, z: 10, dist: 60 };
    const R = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.capture });
    this.dpr = Math.min(window.devicePixelRatio || 1, this.low ? 1.25 : 1.75); R.setPixelRatio(this.dpr);
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = .85; R.outputColorSpace = THREE.SRGBColorSpace;
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    const S = this.scene = new THREE.Scene();
    const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(new RoomEnvironment(), .04).texture; S.environmentIntensity = .12; pm.dispose();
    S.fog = new THREE.Fog('#5a4a72', 45, 210);
    this.cam = new THREE.PerspectiveCamera(40, 1, .1, 900);
    this.skyU = buildSky(S);
    // الإضاءة: شمس غروب منخفضة + سماء + ضوء جانبي بارد
    this.hemi = new THREE.HemisphereLight('#7f8cff', '#3a2a40', .95); S.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight('#ff9654', 2.1); sun.position.set(-20, 13, 9); sun.castShadow = true;
    sun.shadow.mapSize.set(this.low ? 1024 : 2048, this.low ? 1024 : 2048);
    Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 14, bottom: -14, near: 1, far: 70 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .03;
    S.add(sun, sun.target);
    this.rim = new THREE.DirectionalLight('#7b8cff', .45); this.rim.position.set(12, 8, 14); S.add(this.rim);
    this.world = buildWorld(S, opts);
    // النوى
    this.cores = [0, 1].map(t => { const c = core(t); c.position.set(cx(CORE[t].x), 0, cz(CORE[t].z)); S.add(c); return c; });
    // المخترع واقف على السور الجنوبي الغربي
    this.hero = inventor(); this.hero.position.set(cx(1.2), 1.6, cz(H - 1) + .05); this.hero.rotation.y = Math.PI * .85; this.hero.scale.setScalar(1.25); S.add(this.hero); this.heroPose = 'idle'; this.heroPoseT = 0;
    this.fx = new FX(S);
    this.devMeshes = new Map(); this.unitMeshes = new Map(); this.cableGroup = new THREE.Group(); S.add(this.cableGroup);
    this.overlay = new THREE.Group(); S.add(this.overlay); this.engGroup = new THREE.Group(); S.add(this.engGroup);
    this.labels = document.createElement('div'); this.labels.className = 'labels'; canvas.parentElement.appendChild(this.labels); this.labelPool = [];
    // المعالجة اللاحقة
    const comp = this.composer = new EffectComposer(R);
    comp.addPass(new RenderPass(S, this.cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .75, .6, .78); comp.addPass(this.bloom);
    this.grade = new ShaderPass(GradeShader); comp.addPass(this.grade);
    comp.addPass(new OutputPass());
    // الكاميرا
    this.camS = { tx: 0, tz: 1, dist: 30, yaw: 0, pitch: .78 }; this.camT = { ...this.camS }; this.shake = 0; this.slow = 1;
    this.night = 0; this.nightT = 0; this.eng = 0; this.engT = 0; this.engMode = 0;
    this.ray = new THREE.Raycaster(); this.plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    this.t = 0; this.st = null; this.viewTeam = 0;
    this.resize(); addEventListener('resize', () => this.resize());
    this.initControls();
    this.buildGridOverlay();
  }
  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false); this.composer.setSize(w, h); this.cam.aspect = w / h; this.cam.fov = h > w ? 54 : 40; this.cam.updateProjectionMatrix();
    this.bloom.resolution.set(w / 2, h / 2); this.fx.setScale(h * this.dpr); this.portrait = h > w;
  }
  // ---------- الكاميرا: سحب، قرص، عجلة، تدوير ----------
  initControls() {
    const el = this.canvas, ptrs = new Map(); let last = null, pinch0 = null;
    this.drag = { enabled: true };
    el.addEventListener('pointerdown', e => { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); last = { x: e.clientX, y: e.clientY, b: e.button }; this.downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => {
      const p = ptrs.get(e.pointerId); if (this.onHover) this.onHover(e);
      if (!p) return; const prev = { ...p }; p.x = e.clientX; p.y = e.clientY;
      if (ptrs.size === 2) {
        const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y), ang = Math.atan2(b.y - a.y, b.x - a.x);
        if (pinch0) { this.camT.dist = THREE.MathUtils.clamp(this.camT.dist * pinch0.d / d, 8, this.lim.dist); this.camT.yaw += (ang - pinch0.a); }
        pinch0 = { d, a: ang }; return;
      }
      if (this.dragLock) return;
      const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
      if (last && (last.b === 2 || e.shiftKey)) { this.camT.yaw -= dx * .006; this.camT.pitch = THREE.MathUtils.clamp(this.camT.pitch + dy * .004, .5, 1.1); return; }
      const k = this.camT.dist * .0022, cy = Math.cos(this.camT.yaw), sy = Math.sin(this.camT.yaw);
      this.camT.tx -= (dx * cy + dy * sy * 1.2) * k; this.camT.tz -= (-dx * sy + dy * cy * 1.2) * k;
      this.camT.tx = THREE.MathUtils.clamp(this.camT.tx, -this.lim.x, this.lim.x); this.camT.tz = THREE.MathUtils.clamp(this.camT.tz, -this.lim.z, this.lim.z + 4);
    });
    const up = e => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch0 = null; const d = this.downAt; if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8 && performance.now() - d.t < 450 && this.onTap) this.onTap(e); this.downAt = null; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', e => { e.preventDefault(); this.camT.dist = THREE.MathUtils.clamp(this.camT.dist * (1 + Math.sign(e.deltaY) * .1), 8, this.lim.dist); }, { passive: false });
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  focus(kind, p) {
    // بالطول: ندير الكاميرا ربع دورة فتصبح قاعدة اللاعب في الأسفل والطول على امتداد الشاشة
    const P = this.portrait, fit = P ? 1.12 : 1, Y = P ? -Math.PI / 2 : 0;
    if (kind === 'overview') Object.assign(this.camT, P ? { tx: .5, tz: 0, dist: 34, pitch: .8, yaw: Y } : { tx: 0, tz: .6, dist: 27, pitch: .64, yaw: 0 });
    if (kind === 'own') Object.assign(this.camT, P ? { tx: cx(5), tz: 0, dist: 26, pitch: .9, yaw: Y } : { tx: cx(4.5), tz: .8, dist: 21, pitch: .9, yaw: 0 });
    if (kind === 'enemy') Object.assign(this.camT, P ? { tx: cx(W - 5), tz: 0, dist: 21, pitch: .86, yaw: Y } : { tx: cx(W - 5), tz: .5, dist: 17, pitch: .86, yaw: 0 });
    if (kind === 'close' && p) Object.assign(this.camT, { tx: p.x, tz: p.z, dist: 10, pitch: .72 });
    if (kind === 'cinema') Object.assign(this.camT, { tx: -2, tz: 4, dist: 36 * fit, pitch: .5, yaw: Y - .3 });
    if (kind === 'victory') Object.assign(this.camT, { tx: 0, tz: 0, dist: 44 * fit, pitch: .9, yaw: Y + .3 });
  }
  updateCam(dt) {
    const s = this.camS, t = this.camT, k = 1 - Math.pow(.002, dt);
    for (const key of ['tx', 'tz', 'dist', 'yaw', 'pitch', 'ty']) { if (t[key] === undefined) t[key] = key === 'ty' ? -.8 : 0; if (s[key] === undefined) s[key] = t[key]; s[key] += (t[key] - s[key]) * k; }
    const y = Math.sin(s.pitch) * s.dist, h = Math.cos(s.pitch) * s.dist;
    const sh = this.shake > 0 ? (Math.random() - .5) * this.shake * .25 : 0; this.shake = Math.max(0, this.shake - dt * 3);
    this.cam.position.set(s.tx + Math.sin(s.yaw) * h + sh, y + s.ty + .8, s.tz + Math.cos(s.yaw) * h + sh);
    this.cam.lookAt(s.tx, s.ty, s.tz);
  }
  pick(e) {
    const r = this.canvas.getBoundingClientRect(), v = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    this.ray.setFromCamera(v, this.cam); const p = new THREE.Vector3(); if (!this.ray.ray.intersectPlane(this.plane, p)) return null;
    const x = Math.round(p.x + (W - 1) / 2), z = Math.round(p.z + (H - 1) / 2); if (x < 0 || z < 0 || x >= W || z >= H) return null;
    return { x, z, p };
  }
  // ---------- شبكة البناء ----------
  buildGridOverlay() {
    const g = new THREE.Group(); this.grid = g; g.visible = false; this.overlay.add(g);
    const cellG = new THREE.PlaneGeometry(.92, .92); cellG.rotateX(-Math.PI / 2);
    this.gridCells = [];
    const mat = new THREE.MeshBasicMaterial({ color: '#5ff2e0', transparent: true, opacity: .1, depthWrite: false, toneMapped: false });
    for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
      if (cellAt(x, z) !== '.' || territory(x) !== 0) continue;
      const m = new THREE.Mesh(cellG, mat); m.position.set(cx(x), .015, cz(z)); g.add(m);
    }
    this.ghost = new THREE.Group(); this.overlay.add(this.ghost);
    this.ghostTile = new THREE.Mesh(new THREE.PlaneGeometry(.96, .96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#5ff2e0', transparent: true, opacity: .45, depthWrite: false, toneMapped: false })); this.ghostTile.position.y = .02; this.ghost.add(this.ghostTile);
    this.rangeRing = new THREE.Mesh(new THREE.RingGeometry(.97, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#5ff2e0', transparent: true, opacity: .7, depthWrite: false, toneMapped: false })); this.rangeRing.position.y = .03; this.ghost.add(this.rangeRing);
    this.rangeDisk = new THREE.Mesh(new THREE.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#5ff2e0', transparent: true, opacity: .08, depthWrite: false, toneMapped: false })); this.rangeDisk.position.y = .025; this.ghost.add(this.rangeDisk);
    this.ghost.visible = false; this.ghostModel = null; this.ghostKey = '';
  }
  showGrid(on) { this.grid.visible = on; }
  preview(k, cell, ok) {
    if (!k || !cell) { this.ghost.visible = false; return; }
    this.ghost.visible = true; this.ghost.position.set(cx(cell.x), 0, cz(cell.z));
    const col = ok ? '#5ff2e0' : '#ff4a3a'; this.ghostTile.material.color.set(col); this.rangeRing.material.color.set(col); this.rangeDisk.material.color.set(col);
    const r = DEV[k].rng || 0; this.rangeRing.visible = this.rangeDisk.visible = r > 0; this.rangeRing.scale.setScalar(r); this.rangeDisk.scale.setScalar(r);
    if (this.ghostKey !== k) {
      if (this.ghostModel) this.ghost.remove(this.ghostModel);
      if (k !== 'cable') { this.ghostModel = device(k, 0); this.ghostModel.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .55; o.castShadow = false; } }); this.ghost.add(this.ghostModel); } else this.ghostModel = null;
      this.ghostKey = k;
    }
  }
  // ---------- الأجهزة: من خطة البناء أو من حالة المعركة ----------
  syncDevices(list, team0Know = null) {
    const seen = new Set();
    for (const d of list) {
      if (d.k === 'cable') continue;
      // الخصم لا تُرى فخاخه إلا إن انكشفت، ونواته الخدّاعة تبدو حقيقية
      if (d.team !== this.viewTeam && d.k === 'trap' && !(team0Know && team0Know.traps.has(d.id))) continue;
      const key = d.id ? 'd' + d.id : `${d.team}:${d.k}:${d.x},${d.z}`;
      seen.add(key);
      let m = this.devMeshes.get(key);
      if (!m) {
        m = device(d.k, d.team); m.position.set(cx(d.x), 0, cz(d.z)); m.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
        if (d.k === 'gate') m.rotation.y = this.gateRot(d);
        this.scene.add(m); this.devMeshes.set(key, m); m.userData.born = this.t;
        if (d.k === 'decoy' && d.team === this.viewTeam) m.userData.ownDecoy = true;
      }
      m.userData.d = d;
    }
    for (const [k, m] of this.devMeshes) if (!seen.has(k)) { this.scene.remove(m); this.devMeshes.delete(k); }
    this.syncCables(list);
  }
  gateRot(d) { const blocked = (x, z) => cellAt(x, z) === '#' || cellAt(x, z) === 'o'; return (blocked(d.x, d.z - 1) || blocked(d.x, d.z + 1)) ? Math.PI / 2 : 0; }
  // الكابلات: أنابيب مضيئة مطمورة في الأرض، تتدفق فيها نبضات عندما تكون الشبكة حيّة
  syncCables(list) {
    const conduct = d => ['gen', 'cable', 'electric', 'magnet', 'detect', 'gate', 'decoy'].includes(d.k) && (d.hp === undefined || d.hp > 0) && !d.cut;
    const key = list.filter(conduct).map(d => `${d.team}${d.k[0]}${d.x},${d.z}${d.pw ? 1 : 0}`).join('|');
    if (key === this.cableKey) return; this.cableKey = key;
    this.cableGroup.clear();
    if (!this.cableTex) { const c = document.createElement('canvas'); c.width = 64; c.height = 8; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, '#222'); g.addColorStop(.45, '#222'); g.addColorStop(.5, '#fff'); g.addColorStop(.6, '#222'); g.addColorStop(1, '#222'); x.fillStyle = g; x.fillRect(0, 0, 64, 8); this.cableTex = new THREE.CanvasTexture(c); this.cableTex.wrapS = THREE.RepeatWrapping; }
    const at = new Map(); list.filter(conduct).forEach(d => at.set(d.x + ',' + d.z, d));
    const seg = new THREE.BoxGeometry(1, .05, .09);
    for (const d of at.values()) for (const [dx, dz] of [[1, 0], [0, 1]]) {
      const n = at.get((d.x + dx) + ',' + (d.z + dz)); if (!n || n.team !== d.team) continue;
      const on = d.pw && n.pw, col = PAL[d.team].accent;
      const tex = this.cableTex.clone(); tex.needsUpdate = true; tex.repeat.set(2, 1);
      const m = new THREE.Mesh(seg, new THREE.MeshStandardMaterial({ color: on ? col : '#3a3a40', emissive: on ? col : '#000', emissiveMap: on ? tex : null, emissiveIntensity: on ? 2.2 : 0, metalness: .6, roughness: .4 }));
      m.position.set(cx(d.x + dx / 2), .03, cz(d.z + dz / 2)); if (dz) m.rotation.y = Math.PI / 2; m.userData.tex = on ? tex : null; this.cableGroup.add(m);
    }
    // مقابس صغيرة عند كل خلية كابل
    for (const d of at.values()) if (d.k === 'cable') { const m = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, .05, 8), new THREE.MeshStandardMaterial({ color: '#8a6a3a', metalness: .8, roughness: .35 })); m.position.set(cx(d.x), .03, cz(d.z)); this.cableGroup.add(m); }
  }
  // ---------- الروبوتات ----------
  syncUnits(units, alpha) {
    const seen = new Set();
    for (const u of units) {
      const key = u.id + ':' + u.cls + ':' + u.team; let m = this.unitMeshes.get(key);
      if (!m) { m = robot(u.cls, u.team); m.traverse(o => { if (o.isMesh) o.castShadow = true; }); this.scene.add(m); this.unitMeshes.set(key, m); m.userData.hb = this.hpBar(u.team); m.userData.dead = 0; m.userData.uid = u.id; }
      seen.add(key);
      const hidden = this.st && u.team !== this.viewTeam && !u.dead && !isVisibleTo(this.st, this.viewTeam, u) && !(u.revealed > 0);
      m.visible = !hidden || m.userData.dead > 0;
      const x = (u.px ?? u.x) + (u.x - (u.px ?? u.x)) * alpha, z = (u.pz ?? u.z) + (u.z - (u.pz ?? u.z)) * alpha;
      m.position.x = cx(x); m.position.z = cz(z);
      const P = m.userData.parts, t = this.t + u.id;
      if (u.dead) { m.userData.dead += 1 / 60; const k = Math.min(1, m.userData.dead * 2); P.body.rotation.x = -k * 1.3; P.body.position.y = -k * .2; P.ring.visible = false; if (P.face) P.face.userData.setFace('off'); m.userData.hb.style.display = 'none'; if (m.userData.dead > 4) m.visible = false; continue; }
      // الاتجاه بسلاسة
      let dh = u.heading - (m.userData.h ?? u.heading); while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2; m.userData.h = (m.userData.h ?? u.heading) + dh * .2; m.rotation.y = m.userData.h;
      const moving = u.moving && u.stun <= 0, spd = BOT[u.cls].spd;
      P.legs.forEach((l, k) => { l.rotation.x = moving ? Math.sin(t * 9 * Math.max(1, spd) + k * Math.PI) * .6 : l.rotation.x * .8; });
      P.wheels.forEach(w => { w.rotation.x += moving ? .3 : 0; });
      P.body.position.y = moving ? Math.abs(Math.sin(t * 9 * Math.max(1, spd))) * .03 : Math.sin(t * 2) * .01;
      P.body.rotation.z = u.stun > 0 ? Math.sin(t * 40) * .12 : 0;
      if (P.face && m.userData.face !== u.face) { P.face.userData.setFace(u.face || 'norm'); m.userData.face = u.face; }
      if (P.extra.coil) P.extra.orb.scale.setScalar(1 + Math.sin(t * 8) * .15);
      if (P.extra.ring) P.extra.ring.rotation.z = t * 2;
      if (P.extra.cone) { P.extra.cone.rotation.z = Math.sin(t * 2) * .4; P.extra.cone.material.opacity = .07 + Math.sin(t * 3) * .03; }
      if (P.extra.arm) P.extra.arm.rotation.x = u.intent && u.intent.t === 'repair' ? Math.sin(t * 10) * .6 : 0;
      if (P.extra.shield) P.extra.shield.rotation.y = -.5 + (u.fighting ? .4 : 0);
      if (u.cls === 'speed' && moving && Math.random() < .7) { const p = P.extra.thrust.clone(); m.localToWorld(p); this.fx.trail(p, PAL[u.team].accent); }
      if (u.stun > 0 && Math.random() < .15) this.fx.sparks(new THREE.Vector3(m.position.x, .6, m.position.z), u.team ? '#f86' : '#9ff', 3, 1.2);
      P.ring.material.opacity = u.held ? .2 : .55;
      // شريط الحياة
      const hb = m.userData.hb; if (u.hp < u.mx || this.engMode) { hb.style.display = 'block'; const s = this.toScreen(m.position.x, 1.05, m.position.z); hb.style.transform = `translate(${s.x - 16}px,${s.y}px)`; hb.firstChild.style.width = (u.hp / u.mx * 100) + '%'; } else hb.style.display = 'none';
      if (!m.visible) hb.style.display = 'none';
    }
    for (const [id, m] of this.unitMeshes) if (!seen.has(id)) { this.scene.remove(m); m.userData.hb.remove(); this.unitMeshes.delete(id); }
  }
  hpBar(team) { const d = document.createElement('div'); d.className = 'hpbar t' + team; d.innerHTML = '<i></i>'; this.labels.appendChild(d); return d; }
  toScreen(x, y, z) { const v = new THREE.Vector3(x, y, z).project(this.cam); return { x: (v.x + 1) / 2 * this.canvas.clientWidth, y: (1 - v.y) / 2 * this.canvas.clientHeight, behind: v.z > 1 }; }
  // ---------- أحداث المحاكاة إلى مؤثرات ----------
  onEvents(evs, st) {
    const U = id => st.units.find(u => u.id === id), Dm = id => this.devMeshes.get('d' + id), D = id => st.devs.find(d => d.id === id);
    const um = id => { for (const m of this.unitMeshes.values()) if (m.userData.uid === id) return m; return null; };
    for (const e of evs) {
      if (e.e === 'zap') { const d = Dm(e.d), u = um(e.u); if (d && u) { const a = d.position.clone(); a.y = 1.0; const b = u.position.clone(); b.y = .55; this.fx.bolt(a, b, PAL[d.userData.d.team].light); } }
      if (e.e === 'surge') { const d = Dm(e.d); if (d) { this.fx.ring(d.position, PAL[d.userData.d.team].accent, 3.2, .7); (e.hits || []).forEach(id => { const u = um(id); if (u) { const a = d.position.clone(); a.y = 1; const b = u.position.clone(); b.y = .5; this.fx.bolt(a, b, '#cff', .5); this.fx.nuts(b, 6); this.fx.mark(u, '!'); } }); this.shake = .6; } }
      if (e.e === 'corezap') { const c = this.cores[e.team]; e.us.forEach(id => { const u = um(id); if (u) { const a = c.position.clone(); a.y = .65; const b = u.position.clone(); b.y = .5; this.fx.bolt(a, b, PAL[e.team].light, .2); } }); }
      if (e.e === 'trap') { const d = Dm(e.d); if (d) { const P = d.userData.parts; if (P.spikes) { P.spikes.visible = true; P.spikeT = 1.2; } this.fx.sparks(d.position.clone().setY(.3), '#ffb34a', 30, 3.5); this.fx.nuts(d.position.clone().setY(.4), 10); this.shake = .8; } st.units.forEach(u => { if (!u.dead && u.face === 'dizzy') { const m = um(u.id); if (m) this.fx.mark(m, '?', '#ffd84a'); } }); }
      if (e.e === 'die') { const m = um(e.u); if (m) { this.fx.nuts(m.position.clone().setY(.5), 14); this.fx.sparks(m.position.clone().setY(.5), '#fa5', 26, 3); } }
      if (e.e === 'pulse') { this.fx.ring({ x: cx(e.x), z: cz(e.z) }, '#c8f', 2.6, .6); this.fx.ring({ x: cx(e.x), z: cz(e.z) }, '#fff', 1.6, .35); }
      if (e.e === 'scan') this.fx.ring({ x: cx(e.x), z: cz(e.z) }, '#7ffcf0', 4.5, .9);
      if (e.e === 'spot') { const d = D(e.d); if (d) this.fx.ring({ x: cx(d.x), z: cz(d.z) }, '#ff4a3a', .8, .8); }
      if (e.e === 'fake' || e.e === 'decoyoff') { const d = Dm(e.d); if (d) { this.fx.holo(d.position, PAL[d.userData.d.team].accent, 80); d.userData.dissolve = 1; } if (e.u) { const m = um(e.u); if (m) this.fx.mark(m, '?'); } }
      if (e.e === 'break') { const d = Dm(e.d); if (d) { this.fx.nuts(d.position.clone().setY(.5), 12); this.fx.sparks(d.position.clone().setY(.6), '#fa4', 30, 3); } }
      if (e.e === 'gate') { const d = Dm(e.d); if (d) d.userData.gateT = 1; }
      if (e.e === 'heal' || e.e === 'fixing') { const m = um(e.u); if (m) this.fx.sparks(m.position.clone().setY(.5), '#7f7', 3, 1); }
      if (e.e === 'trip') this.fx.ring({ x: 0, z: 0 }, '#ff0', .1, .1);
      if (e.e === 'hit' && Math.random() < .5) { this.fx.sparks(new THREE.Vector3(cx(e.x), .5, cz(e.z)), '#ffd', 4, 1.4); }
      if (e.e === 'capstart') { const c = this.cores[1 - e.team]; this.fx.ring(c.position, PAL[e.team].accent, 2, .8); }
      if (e.e === 'tool') this.fx.ring({ x: cx(e.x ?? 11.5), z: cz(e.z ?? 7) }, '#ffe08a', 3.5, 1.2);
    }
  }
  // ---------- الرؤية الهندسية ----------
  setEng(mode) { this.engMode = mode; this.engT = mode ? 1 : 0; this.engGroup.clear(); this.engDirty = true; }
  updateEng() {
    const st = this.st; this.labelPool.forEach(l => l.style.display = 'none'); let li = 0;
    const lab = (x, y, z, html, cls = '') => { let l = this.labelPool[li]; if (!l) { l = document.createElement('div'); l.className = 'elabel'; this.labels.appendChild(l); this.labelPool.push(l); } li++; const s = this.toScreen(x, y, z); if (s.behind) return; l.className = 'elabel ' + cls; l.innerHTML = html; l.style.display = 'block'; l.style.transform = `translate(-50%,-100%) translate(${s.x}px,${s.y}px)`; };
    if (!this.engMode || !st) return;
    const g = this.engGroup; if (this.t - (this.engAt || 0) > .25) { this.engAt = this.t; g.clear();
      if (this.engMode === 2) { // الخوارزميات: المسار الحالي وبدائله وتكلفتها والمخاطر المعروفة
        const cf = costFn(st, 0, { caution: 1 }); const e = CORE[1];
        const field = dijkstra(cf, [e.z * W + e.x]);
        LANE_KEYS.forEach(k => { const m = laneMid(k); const c = field[m.z * W + Math.round(m.x)]; this.engLane = this.engLane || {}; this.engLane[k] = c; });
        for (const u of st.units) {
          if (u.dead || u.team !== 0 || !u.path) continue;
          const pts = u.path.slice(Math.max(0, u.pk - 1)).map(i => new THREE.Vector3(cx(i % W), .08, cz((i / W) | 0)));
          if (pts.length > 1) { const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineDashedMaterial({ color: '#7ffcf0', dashSize: .25, gapSize: .15, toneMapped: false })); line.computeLineDistances(); g.add(line); }
        }
        st.devs.forEach(d => { if (d.team === 1 && d.hp > 0 && (d.k === 'electric' || d.k === 'magnet')) { const r = new THREE.Mesh(new THREE.RingGeometry(DEV[d.k].rng - .04, DEV[d.k].rng, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff5a4a', transparent: true, opacity: .6, toneMapped: false })); r.position.set(cx(d.x), .06, cz(d.z)); g.add(r); } if (d.team === 1 && d.k === 'trap' && knownTrap(st, 0, d)) { const r = new THREE.Mesh(new THREE.CircleGeometry(.45, 6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff3a2a', transparent: true, opacity: .5, toneMapped: false })); r.position.set(cx(d.x), .06, cz(d.z)); g.add(r); } });
      }
    }
    if (this.engMode === 1) { // الكهرباء: حالة كل جهاز وحمل كل مولّد
      (st.grid[0] || []).forEach(c => { const gen = st.devs.find(d => c.ids.includes(d.id) && d.k === 'gen'); if (gen) lab(cx(gen.x), 1.2, cz(gen.z), `<b>${c.used}/${c.cap}</b>⚡`, c.over ? 'bad' : 'ok'); });
      st.devs.forEach(d => { if (d.team === 0 && DEV[d.k].pow > 0 && d.hp > 0) lab(cx(d.x), 1.25, cz(d.z), d.pw ? '⚡' : '✕', d.pw ? 'ok' : 'bad'); });
    }
    if (this.engMode === 2 && this.engLane) LANE_KEYS.forEach(k => { const m = laneMid(k); const v = this.engLane[k]; lab(cx(m.x), .9, cz(m.z), `${k === 'N' ? 'شمال' : k === 'M' ? 'وسط' : 'نفق'} <b>${isFinite(v) ? v.toFixed(1) : '∞'}</b>`, 'lane'); });
    if (this.engMode === 3) st.units.forEach(u => { if (u.team === 0 && !u.dead) { const m = this.unitMeshes.get(u.id + ':' + u.cls + ':' + u.team); if (m) lab(m.position.x, 1.25, m.position.z, (this.blockName ? this.blockName(u) : (u.intent && u.intent.t)) || '', 'prog'); } });
  }
  // ---------- الإطار ----------
  frame(dt, alpha = 1) {
    this.t += dt; const t = this.t;
    this.updateCam(dt);
    // الغروب يتحول إلى ليل
    this.night += (this.nightT - this.night) * Math.min(1, dt * .5);
    this.skyU.night.value = this.night;
    const d = .3 + this.night * .7; // الأساس: غسق؛ الليل يزيد العمق
    this.sun.intensity = 2.9 * (1 - d * .6); this.sun.color.setHSL(.065 - d * .03, .9 - d * .4, .62 - d * .12);
    this.hemi.intensity = .78 - d * .3; this.hemi.color.setHSL(.64, .75, .72 - d * .25); this.hemi.groundColor.setHSL(.85, .25, .2 - d * .08);
    this.scene.fog.color.setHSL(.75 - d * .08, .3, .36 - d * .22);
    this.world.houseMat.emissiveIntensity = .6 + d * 2 + (this.cityLit || 0) * 1.5;
    this.world.lanterns.forEach((l, k) => { l.userData.glass.emissiveIntensity = 2 + this.night * 2 + Math.sin(t * 7 + k) * .25; });
    this.world.flags.forEach((f, k) => { const c = f.userData.cloth, p = c.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + .275; p.setZ(i, Math.sin(t * 4 + x * 9 + k) * .06 * x * 2); } p.needsUpdate = true; });
    // النوى
    this.cores.forEach((c, k) => { const P = c.userData.parts; P.inner.rotation.x = t * 1.5; P.inner.rotation.y = t; P.swirl.rotation.x = Math.PI / 2 + Math.sin(t) * .5; P.swirl.rotation.y = t * 2; P.orb.scale.setScalar(1 + Math.sin(t * 3 + k) * .04); if (Math.random() < .05) this.fx.particle(c.position.clone().setY(.6), new THREE.Vector3((Math.random() - .5) * .3, .4, (Math.random() - .5) * .3), PAL[c.userData.team ?? k].accent, 1, .08); });
    // الأجهزة
    for (const m of this.devMeshes.values()) {
      const d = m.userData.d, P = m.userData.parts || {}, on = d.pw !== false && !(d.off > 0) && (d.hp === undefined || d.hp > 0);
      const born = Math.min(1, (t - m.userData.born) * 4); if (born < 1) { m.scale.setScalar(.2 + born * .8); } else if (m.scale.x !== 1 && !m.userData.dissolve) m.scale.setScalar(1);
      if (P.core) { P.core.rotation.y = t * 3; P.core.material.emissiveIntensity = on ? 2 + Math.sin(t * 10) * .6 : .1; }
      if (P.piv && on) P.piv.rotation.y = t * .8; if (P.field) { P.field.scale.setScalar(1 + (t * 1.5 % 1) * 1.5); P.field.material.opacity = on ? 1 - (t * 1.5 % 1) : 0; P.field.material.transparent = true; }
      if (P.head && on) P.head.rotation.y = Math.sin(t * .8 + d.x) * 1.4; if (P.beam) P.beam.visible = on;
      if (P.wheel && on) P.wheel.rotation.z = t * 4; if (P.win) P.win.material.emissiveIntensity = on ? 2 + Math.sin(t * 6) * .4 : .1;
      if (P.chim && on && Math.random() < .08) { const p = P.chim.clone(); m.localToWorld(p); this.fx.steam(p); }
      if (P.bars) { const target = d.open === false ? 0 : .95; P.bars.position.y += (target - P.bars.position.y) * Math.min(1, dt * 5); if (P.gear) P.gear.rotation.z += (target - P.bars.position.y) * .4; if (P.lamp) P.lamp.material = on ? P.lamp.material : P.lamp.material; }
      if (P.spikes && P.spikeT > 0) { P.spikeT -= dt; if (P.spikeT <= 0) P.spikes.visible = false; }
      if (P.plate) P.plate.material.opacity = d.team === this.viewTeam ? (d.armed === false ? .35 : .9) : .9;
      if (m.userData.k === 'core' || d.k === 'decoy') {
        const PP = m.userData.parts; PP.inner.rotation.y = t; PP.swirl.rotation.y = t * 2;
        if (m.userData.ownDecoy || (this.st && this.st.know[0].fake.has(d.id))) { PP.orb.material = PP.orb.material.clone(); PP.orb.material.opacity = .5 + Math.sin(t * 20) * .2; }
      }
      if (m.userData.dissolve) { m.userData.dissolve -= dt * .8; m.scale.setScalar(Math.max(.01, m.userData.dissolve)); if (m.userData.dissolve <= 0) m.visible = false; }
      if (d.off > 0 && Math.random() < .1) this.fx.sparks(m.position.clone().setY(.8), '#c8f', 3, 1);
      if (d.hp !== undefined && d.hp <= 0 && d.k !== 'trap') m.visible = d.k === 'gen' || d.k === 'wall' ? true : false;
    }
    this.cableGroup.children.forEach(c => { if (c.userData.tex) c.userData.tex.offset.x -= dt * 1.5; });
    // المخترع
    if (this.heroPoseT > 0) { this.heroPoseT -= dt; if (this.heroPoseT <= 0) this.heroPose = this.heroBase || 'idle'; }
    animateInventor(this.hero, t, this.heroPose);
    this.fx.update(dt);
    this.grade.uniforms.eng.value += ((this.engMode ? 1 : 0) - this.grade.uniforms.eng.value) * Math.min(1, dt * 6);
    this.grade.uniforms.time.value = t;
    this.updateEng();
    if ((this.envTick = (this.envTick || 0) + 1) % 30 === 1) this.tuneEnv();
    this.composer.render(dt);
  }
  // r160 لا يدعم scene.environmentIntensity: نضبط انعكاس البيئة لكل مادة (المعادن أكثر)
  tuneEnv() {
    this.scene.traverse(o => { const ms = o.material; if (!ms) return; (Array.isArray(ms) ? ms : [ms]).forEach(m => { if (m.isMeshStandardMaterial && !m.userData.envT) { m.userData.envT = 1; m.envMapIntensity = m.metalness > .5 ? .85 : .16; } }); });
  }
  pose(p, dur = 2.5) { this.heroPose = p; this.heroPoseT = dur; }
}
