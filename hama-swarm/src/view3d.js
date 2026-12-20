/* =====================================================================
   «سرب» 3D view (three.js). The board floats over a dark abyss; robots
   are glowing «يراعات». The engine stays pure: after each tick the view
   tweens every robot from its previous state and reacts to events.
   ===================================================================== */
const COL = { amber: 0xffb547, cyan: 0x45e6ff, pink: 0xff5ca8, vio: 0xb98cff, mint: 0x5dffb0, fire: 0xff7a2a };
const View = {
  ready: false, W: null, perf: false, trails: true, follow: -1, onPick: null,
  init(canvas) {
    this.cv = canvas;
    let r;
    try { r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
    catch (e) { this.fail = true; return; }
    this.r = r; r.setClearColor(0x000000, 0);
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0x0c1226, 0.012);
    this.cam = new THREE.PerspectiveCamera(38, 1, 0.1, 600);
    this.scene.add(new THREE.HemisphereLight(0x8094d0, 0x1a1830, 0.55));
    this.scene.add(new THREE.AmbientLight(0x26305a, 0.35));
    const sun = this.sun = new THREE.DirectionalLight(0xa8c0ff, 0.75);
    sun.position.set(7, 10, -6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.02;
    this.scene.add(sun); this.scene.add(sun.target);
    const rim = new THREE.DirectionalLight(0x4a6ab0, 0.3); rim.position.set(6, 4, 8); this.scene.add(rim);
    this.tex = this.makeTextures();
    this.root = new THREE.Group(); this.scene.add(this.root);
    this.makeSky();
    this.parts = new Particles(this.scene, this.tex.dot, 700);
    this.cam0 = { az: 0, el: 0.98, zoom: 1 }; this.camS = { az: 0, el: 0.98, zoom: 1 };
    this.bindInput();
    this.ray = new THREE.Raycaster();
    this.ready = true;
    this.resize();
  },
  setPerf(on) {
    this.perf = !!on; if (!this.r) return;
    this.r.setPixelRatio(Math.min(window.devicePixelRatio || 1, on ? 1 : 2));
    this.r.shadowMap.enabled = !on; this.sun.castShadow = !on;
    this.root.traverse(o => { if (o.material) o.material.needsUpdate = true; });
    this.resize();
  },
  resize() {
    if (!this.r) return;
    const p = this.cv.parentElement, w = p.clientWidth || 1, h = p.clientHeight || 1;
    this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    this.fit();
  },

  /* ---------- procedural textures ---------- */
  makeTextures() {
    const mk = (s, fn) => { const c = document.createElement('canvas'); c.width = c.height = s; fn(c.getContext('2d'), s); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
    const glow = mk(128, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
    const dot = mk(64, (g, s) => { const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.4, 'rgba(255,255,255,.6)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
    const flame = mk(128, (g, s) => {
      const r = g.createRadialGradient(s / 2, s * .68, 2, s / 2, s * .6, s * .45);
      r.addColorStop(0, 'rgba(255,250,220,1)'); r.addColorStop(.25, 'rgba(255,200,90,.95)'); r.addColorStop(.6, 'rgba(255,90,30,.6)'); r.addColorStop(1, 'rgba(255,40,10,0)');
      g.fillStyle = r; g.beginPath(); g.moveTo(s / 2, s * .04); g.bezierCurveTo(s * .82, s * .4, s * .9, s * .7, s / 2, s * .96); g.bezierCurveTo(s * .1, s * .7, s * .18, s * .4, s / 2, s * .04); g.fill();
    });
    const beam = mk(64, (g, s) => { const r = g.createLinearGradient(0, s, 0, 0); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
    const plank = mk(128, (g, s) => { g.fillStyle = '#8a6440'; g.fillRect(0, 0, s, s); for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#7a5634' : '#946c46'; g.fillRect(0, i * s / 4 + 2, s, s / 4 - 4); } g.strokeStyle = 'rgba(40,20,5,.6)'; g.lineWidth = 3; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, i * s / 4); g.lineTo(s, i * s / 4); g.stroke(); } g.fillStyle = 'rgba(30,15,0,.7)'; for (let i = 0; i < 4; i++) { g.fillRect(10, i * s / 4 + s / 8 - 3, 6, 6); g.fillRect(s - 16, i * s / 4 + s / 8 - 3, 6, 6); } });
    const tile = mk(128, (g, s) => { g.fillStyle = '#fff'; g.fillRect(0, 0, s, s); for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * .06})`; g.fillRect(Math.random() * s, Math.random() * s, 4 + Math.random() * 14, 3 + Math.random() * 10); } g.strokeStyle = 'rgba(0,0,0,.22)'; g.lineWidth = 6; g.strokeRect(3, 3, s - 6, s - 6); g.fillStyle = 'rgba(255,255,255,.0)'; const r = g.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s * .75); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(1, 'rgba(0,0,0,.18)'); g.fillStyle = r; g.fillRect(0, 0, s, s); });
    const block = mk(128, (g, s) => { g.fillStyle = '#f1dcb6'; g.fillRect(0, 0, s, s); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${140 + Math.random() * 60 | 0},${110 + Math.random() * 40 | 0},70,${Math.random() * .09})`; g.fillRect(Math.random() * s, Math.random() * s, 3 + Math.random() * 8, 2 + Math.random() * 6); } g.strokeStyle = 'rgba(120,90,55,.35)'; g.lineWidth = 2; for (let r = 0; r < 3; r++) { const y = r * s / 3; g.beginPath(); g.moveTo(0, y); g.lineTo(s, y); g.stroke(); const off = r % 2 ? s / 4 : s / 2; g.beginPath(); g.moveTo(off, y); g.lineTo(off, y + s / 3); g.stroke(); } });
    return { glow, dot, flame, beam, plank, tile, block };
  },
  makeSky() {
    const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 v;void main(){float y=clamp(v.y,-.2,1.);vec3 hor=vec3(.10,.12,.24);vec3 mid=vec3(.05,.07,.16);vec3 top=vec3(.01,.02,.06);vec3 c=y<.18?mix(hor,mid,smoothstep(-.05,.18,y)):mix(mid,top,smoothstep(.18,.7,y));float d=dot(normalize(v),normalize(vec3(.55,.35,-.75)));float moon=smoothstep(.9993,.9996,d);float halo=pow(max(0.,d),60.)*.25;gl_FragColor=vec4(c+vec3(.85,.9,1.)*(moon*1.2+halo),1.);}' }));
    this.scene.add(sky);
    this.env = this.makeHama(); this.scene.add(this.env);
    const n = 500, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const u = Math.random() * Math.PI * 2, v = Math.acos(2 * Math.random() - 1), R = 60 + Math.random() * 30;
      pos[i * 3] = R * Math.sin(v) * Math.cos(u); pos[i * 3 + 1] = R * Math.cos(v) * .8 - 5; pos[i * 3 + 2] = R * Math.sin(v) * Math.sin(u);
      const c = new THREE.Color().setHSL(.6 + Math.random() * .15, .6, .6 + Math.random() * .4); col.set([c.r, c.g, c.b], i * 3);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.PointsMaterial({ size: 1.4, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: .35, fog: false, depthWrite: false });
    this.stars = new THREE.Points(g, m); this.scene.add(this.stars);
    // motes drifting up out of the abyss
    const m2 = 160; this.motes = { n: m2, pos: new Float32Array(m2 * 3), sp: new Float32Array(m2) };
    for (let i = 0; i < m2; i++) { this.motes.pos.set([(Math.random() - .5) * 30, -8 + Math.random() * 7, (Math.random() - .5) * 30], i * 3); this.motes.sp[i] = .2 + Math.random() * .5; }
    const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.BufferAttribute(this.motes.pos, 3));
    const mm = new THREE.PointsMaterial({ size: .09, map: this.tex.dot, color: 0xffd27a, transparent: true, opacity: .6, blending: THREE.AdditiveBlending, depthWrite: false });
    this.moteP = new THREE.Points(g2, mm); this.scene.add(this.moteP);
  },


  /* ---------- Hama backdrop: Orontes, a noria, the aqueduct, the old city, cypresses ---------- */
  makeHama() {
    const env = new THREE.Group(), M = (c, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .85 }, o));
    const stone = M(0xe2c08e, { map: this.tex.block }), wood = M(0x5a3a22), dark = M(0x2f4a3a), cream = M(0xf0dcc0);
    // river
    const river = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ color: 0x2fc6c0, roughness: .2, metalness: .3, emissive: 0x06202a, emissiveIntensity: .4 }));
    river.rotation.x = -Math.PI / 2; river.position.y = -5.5; env.add(river);
    // ground ring around the terrace (gardens)
    const gr = new THREE.Mesh(new THREE.RingGeometry(9, 15, 48), M(0x6a7a48)); gr.rotation.x = -Math.PI / 2; gr.position.y = -5.4; env.add(gr);
    // the noria: wheel + spokes + paddles on a stone pier, slowly turning
    const nor = new THREE.Group(); nor.position.set(3.2, -2.2, -7.6); env.add(nor);
    const wheel = new THREE.Group(); nor.add(wheel);
    const rim1 = new THREE.Mesh(new THREE.TorusGeometry(5, .12, 8, 64), wood), rim2 = rim1.clone(); rim1.position.z = .5; rim2.position.z = -.5; wheel.add(rim1, rim2);
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; const sp = new THREE.Mesh(new THREE.BoxGeometry(.08, 5, .08), wood); sp.position.set(Math.cos(a) * 2.5, Math.sin(a) * 2.5, (i % 2 ? .5 : -.5)); sp.rotation.z = a - Math.PI / 2; wheel.add(sp); const pd = new THREE.Mesh(new THREE.BoxGeometry(.5, .14, 1.2), wood); pd.position.set(Math.cos(a) * 5.05, Math.sin(a) * 5.05, 0); pd.rotation.z = a; wheel.add(pd); }
    wheel.add(new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 1.4, 12).rotateX(Math.PI / 2), wood));
    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.2, 5.5, 2.6), stone); pier.position.set(1.6, -1.2, -1.3); nor.add(pier);
    // fireflies riding the noria buckets
    { const bk = M(0x4a3020), ff = new THREE.MeshBasicMaterial({ color: 0xffd060 });
      for (let i = 0; i < 24; i += 3) { const a = i / 24 * Math.PI * 2; const b = new THREE.Mesh(new THREE.BoxGeometry(.5, .4, .7), bk); b.position.set(Math.cos(a) * 5.35, Math.sin(a) * 5.35, 0); wheel.add(b); const f = new THREE.Mesh(new THREE.SphereGeometry(.18, 10, 8), ff); f.position.set(Math.cos(a) * 5.35, Math.sin(a) * 5.35 + .3, 0); wheel.add(f); } }
    // System Zero drones: red-eyed quadcopters that keep Hama dark; they flee when the swarm wins
    { this.drones = []; const body = M(0x2a1416, { metalness: .6, roughness: .4 }), eye = new THREE.MeshBasicMaterial({ color: 0xff2a2a }), rot = M(0x111111);
      for (let k = 0; k < 3; k++) { const d = new THREE.Group(); d.add(new THREE.Mesh(new THREE.BoxGeometry(.9, .25, .9), body)); const e = new THREE.Mesh(new THREE.SphereGeometry(.18, 10, 8), eye); e.position.set(0, -.12, .45); d.add(e);
        for (const [x, z] of [[-.6, -.6], [.6, -.6], [-.6, .6], [.6, .6]]) { const r = new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, .04, 12), rot); r.position.set(x, .18, z); d.add(r); }
        const l = new THREE.PointLight(0xff2020, 2, 6, 1.6); l.position.y = -.4; d.add(l); d.userData = { a: k * 2.1, r: 4.2 + k * .6, h: 2.4 + k * .4, y: 0 }; env.add(d); this.drones.push(d); } }
    this.noria = wheel;
    // aqueduct arches leading from the noria
    for (let i = 0; i < 7; i++) { const x = 7 + i * 2.6; const p = new THREE.Mesh(new THREE.BoxGeometry(.7, 4, 1.2), stone); p.position.set(x, -3.5, -8.9); env.add(p); const a = new THREE.Mesh(new THREE.TorusGeometry(.95, .3, 6, 16, Math.PI), stone); a.position.set(x + 1.3, -1.6, -8.9); env.add(a); }
    const top = new THREE.Mesh(new THREE.BoxGeometry(19, .6, 1.4), stone); top.position.set(15.5, -.4, -8.9); env.add(top);
    // old city on the far bank: cream houses, domes, minarets, warm windows
    const win = this.winMat = M(0x1a1612, { emissive: 0xffb860, emissiveIntensity: 0 });
    for (let i = 0; i < 70; i++) { const a = -Math.PI * .95 + Math.random() * Math.PI * .9, R = 26 + Math.random() * 22; const x = Math.cos(a) * R, z = Math.sin(a) * R; const w = 1.5 + Math.random() * 2.5, h = 1.2 + Math.random() * 2.2; const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), cream); b.position.set(x, -5 + h / 2 + R * .05, z); env.add(b); if (Math.random() < .5) { const wd = new THREE.Mesh(new THREE.PlaneGeometry(.35, .45), win); wd.position.set(x, b.position.y, z + w / 2 + .01); wd.lookAt(0, b.position.y, 0); wd.position.set(x - Math.cos(a) * w / 2, b.position.y, z - Math.sin(a) * w / 2); env.add(wd); } if (Math.random() < .12) { const d = new THREE.Mesh(new THREE.SphereGeometry(w * .45, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), cream); d.position.set(x, b.position.y + h / 2, z); env.add(d); } }
    for (const [x, z] of [[-18, -34], [6, -40], [26, -33]]) { const m = new THREE.Mesh(new THREE.CylinderGeometry(.35, .45, 8, 10), cream); m.position.set(x, -1, z); env.add(m); const c = new THREE.Mesh(new THREE.ConeGeometry(.5, 1.2, 10), cream); c.position.set(x, 3.6, z); env.add(c); }
    // cypresses and olive trees around the terrace
    const cyp = M(0x2f5a3c), olive = M(0x6f8a56), trunk = M(0x5a4632);
    for (let i = 0; i < 26; i++) { const a = Math.random() * Math.PI * 2, R = 10 + Math.random() * 12; const h = 3 + Math.random() * 3; const c = new THREE.Mesh(new THREE.ConeGeometry(.45, h, 8), cyp); c.position.set(Math.cos(a) * R, -5.4 + h / 2 + 1.5, Math.sin(a) * R); c.scale.set(1, 1, 1); env.add(c); }
    for (let i = 0; i < 16; i++) { const a = Math.random() * Math.PI * 2, R = 10 + Math.random() * 6; const t = new THREE.Group(); t.position.set(Math.cos(a) * R, -4.2, Math.sin(a) * R); const tr = new THREE.Mesh(new THREE.CylinderGeometry(.12, .18, 1.6, 6), trunk); tr.position.y = .8; t.add(tr); for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(.7 + Math.random() * .3, 8, 6), olive); s.position.set((Math.random() - .5) * 1, 1.8 + Math.random() * .4, (Math.random() - .5) * 1); t.add(s); } env.add(t); }
    // Hama citadel tell (same look as the Hama world): oval mound by the Orontes, Ayyubid ablaq wall stubs and towers, garden on top, lanterns
    { const C = new THREE.Group(); C.position.set(-7.5, -5.4, -9); env.add(C);
      const tell = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), M(0x6e5a44)); tell.scale.set(5.2, 2.6, 3.9); C.add(tell);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, .08, 24), M(0x3e5a32)); top.scale.z = .75; top.position.y = 2.35; C.add(top);
      const lime = M(0xe6d3ae, { map: this.tex.block }), bas = M(0x2c2a2e);
      for (let i = 0; i < 9; i++) { if (i === 3 || i === 6) continue; const a = i / 9 * Math.PI * 2, x = Math.cos(a) * 3.1, z = Math.sin(a) * 2.3;
        const tw = new THREE.Group(); tw.position.set(x, 2.3, z); C.add(tw);
        for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.55, .22, .55), k % 2 ? bas : lime); b.position.y = .11 + k * .22; tw.add(b); }
        const lp = new THREE.Mesh(new THREE.SphereGeometry(.07, 8, 6), M(0xffd9a0, { emissive: 0xffb050, emissiveIntensity: 2.5 })); lp.position.y = 1.0; tw.add(lp);
        const n = (i + 1) / 9 * Math.PI * 2; if (i % 3 !== 2) { const wl = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(Math.cos(n) * 3.1 - x, Math.sin(n) * 2.3 - z), .35, .18), lime); wl.position.set((x + Math.cos(n) * 3.1) / 2, 2.48, (z + Math.sin(n) * 2.3) / 2); wl.rotation.y = -Math.atan2(Math.sin(n) * 2.3 - z, Math.cos(n) * 3.1 - x); C.add(wl); } }
      for (let i = 0; i < 7; i++) { const t = new THREE.Mesh(new THREE.SphereGeometry(.35 + Math.random() * .2, 8, 6), M(0x3f6a3a)); t.position.set((Math.random() - .5) * 3.4, 2.65, (Math.random() - .5) * 2.4); C.add(t); }
      const ramp = new THREE.Mesh(new THREE.BoxGeometry(.8, .1, 3.2), lime); ramp.position.set(2.2, 1.2, 2.6); ramp.rotation.x = -.7; ramp.rotation.y = .5; C.add(ramp); }
    // distant hills
    for (const [x, z, r, h] of [[-60, -110, 50, 14], [10, -130, 60, 18], [80, -100, 45, 12]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 16), M(0xb49a8a)); c.position.set(x, -5 + h / 2, z); env.add(c); }
    return env;
  },
  /* terrace dressing that depends on the board: lanterns, bougainvillea, an ablaq arch over the far wall */
  dressTerrace(W) {
    const g = new THREE.Group(), w = W.w, h = W.h;
    const stone = new THREE.MeshStandardMaterial({ map: this.tex.block, color: 0xfff0dc, roughness: .9 });
    const brass = new THREE.MeshStandardMaterial({ color: 0x8a6a2a, metalness: .7, roughness: .4 });
    const glass = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb050, emissiveIntensity: 2.2 });
    const pink = new THREE.MeshStandardMaterial({ color: 0xd4247a, roughness: .7 }), leaf = new THREE.MeshStandardMaterial({ color: 0x3e6a34, roughness: .8 });
    const corners = [[-w / 2 - .2, -h / 2 - .2], [w / 2 + .2, -h / 2 - .2], [-w / 2 - .2, h / 2 + .2], [w / 2 + .2, h / 2 + .2]];
    corners.forEach(([x, z], i) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(.5, 1.3, .5), stone); post.position.set(x, .4, z); g.add(post);
      const lamp = new THREE.Group(); lamp.position.set(x, 1.35, z);
      const body = new THREE.Mesh(new THREE.CylinderGeometry(.16, .13, .38, 6), glass); lamp.add(body);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(.2, .2, 6), brass); cap.position.y = .29; lamp.add(cap);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, .06, 6), brass); base.position.y = -.21; lamp.add(base);
      g.add(lamp);
      if (!this.perf && i < 4) { const l = new THREE.PointLight(0xffb060, 2.2, 7, 1.6); l.position.set(x, 1.5, z); g.add(l); }
      const s = this.sprite(0xffb060, 1.1, .5); s.position.set(x, 1.35, z); g.add(s);
    });
    // bougainvillea along the edge walls
    let n = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (W.g[y][x] !== '#' || !(x === 0 || y === 0 || x === w - 1 || y === h - 1)) continue;
      if (((x * 7 + y * 13) % 5) !== 0 || n > 14) continue; n++;
      const b = new THREE.Group(); b.position.set(this.wx(x), .3, this.wz(y));
      for (let k = 0; k < 5; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(.16 + Math.random() * .08, 7, 5), k % 2 ? pink : leaf); s.position.set((Math.random() - .5) * .6, Math.random() * .25, (Math.random() - .5) * .6); b.add(s); }
      g.add(b);
    }
    // ablaq (black & white) arch standing on the far edge
    const arch = new THREE.Group(); arch.position.set(0, 0, -h / 2 - .2);
    const sw = Math.min(3, w * .3);
    for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(.5, 1.9, .5), stone); p.position.set(sx * sw / 2, .7, 0); arch.add(p); }
    const black = new THREE.MeshStandardMaterial({ color: 0x24201e, roughness: .8 }), white = new THREE.MeshStandardMaterial({ color: 0xf1e6d2, roughness: .8 });
    for (let k = 0; k < 9; k++) { const a = Math.PI * k / 8; const v = new THREE.Mesh(new THREE.BoxGeometry(.32, .3, .5), k % 2 ? black : white); v.position.set(Math.cos(a) * sw / 2, 1.65 + Math.sin(a) * sw / 2, 0); v.rotation.z = a - Math.PI / 2; arch.add(v); }
    g.add(arch);
    return g;
  },
  /* ---------- board ---------- */
  wx(x) { return x - this.W.w / 2 + .5; },
  wz(y) { return y - this.W.h / 2 + .5; },
  load(W, opt) {
    if (!this.ready) return;
    opt = opt || {};
    this.W = W; this.arena = !!W.L.arena;
    // clear
    for (const c of [...this.root.children]) { this.root.remove(c); c.traverse && c.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); }); }
    this.decor = new Map(); this.bots = []; this.fx = [];
    const w = W.w, h = W.h;
    const floorCells = [], wallCells = [], solid = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const c = W.g[y][x];
      if (c === ' ') continue;
      solid.push([x, y]);
      if (c === '#') wallCells.push([x, y]); else floorCells.push([x, y]);
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3();
    // floor tiles
    const tg = new THREE.BoxGeometry(.95, .16, .95);
    const tm = new THREE.MeshStandardMaterial({ map: this.tex.tile, roughness: .85, metalness: .0 });
    const tiles = this.tiles = new THREE.InstancedMesh(tg, tm, Math.max(1, floorCells.length + 64));
    tiles.receiveShadow = true; tiles.count = floorCells.length;
    this.tileIdx = new Map();
    floorCells.forEach(([x, y], i) => { m4.makeTranslation(this.wx(x), -.08, this.wz(y)); tiles.setMatrixAt(i, m4); this.tileIdx.set(x + ',' + y, i); tiles.setColorAt(i, this.tileColor(W.g[y][x], x, y)); });
    this.root.add(tiles);
    // walls with glowing caps
    if (wallCells.length) {
      const wg = new THREE.BoxGeometry(.96, 1, .96), wm = new THREE.MeshStandardMaterial({ map: this.tex.block, color: 0xfff0dc, roughness: .9, metalness: 0 });
      const walls = new THREE.InstancedMesh(wg, wm, wallCells.length); walls.castShadow = true; walls.receiveShadow = true;
      const cg = new THREE.BoxGeometry(.98, .05, .98), cmat = new THREE.MeshStandardMaterial({ color: 0xf6e4c4, roughness: .85 });
      const caps = new THREE.InstancedMesh(cg, cmat, wallCells.length);
      wallCells.forEach(([x, y], i) => {
        const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1;
        const hh = edge ? .5 : .4 + ((x * 7 + y * 13) % 3) * .02;
        m4.compose(v.set(this.wx(x), hh / 2 - .16, this.wz(y)), q.identity(), s.set(1, hh + .16, 1)); walls.setMatrixAt(i, m4);
        m4.makeTranslation(this.wx(x), hh - .16 + .025, this.wz(y)); caps.setMatrixAt(i, m4);
      });
      this.root.add(walls, caps);
    }
    // the floating island under every solid cell
    const pg = new THREE.BoxGeometry(.95, 1, .95), pm = new THREE.MeshStandardMaterial({ map: this.tex.block, color: 0xa98a64, roughness: .95, metalness: 0 });
    const pil = new THREE.InstancedMesh(pg, pm, Math.max(1, solid.length + 64)); pil.count = solid.length; this.pil = pil;
    solid.forEach(([x, y], i) => { const d = 1.2 + ((x * 31 + y * 17) % 7) * .22; m4.compose(v.set(this.wx(x), -.16 - d / 2, this.wz(y)), q.identity(), s.set(1, d, 1)); pil.setMatrixAt(i, m4); });
    this.root.add(pil);
    // faint holographic grid lines on floors
    const lp = [];
    for (const [x, y] of floorCells) { const X = this.wx(x), Z = this.wz(y), a = .475; lp.push(X - a, .002, Z - a, X + a, .002, Z - a, X + a, .002, Z - a, X + a, .002, Z + a); }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
    this.root.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x2a2630, transparent: true, opacity: .25 })));
    // Hama dressing scaled to the board
    const big = Math.max(w, h) / 9; this.env.scale.setScalar(Math.max(1, big)); this.root.add(this.dressTerrace(W));
    // decorations
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) this.cell(x, y, true);
    // robots
    for (const r of W.bots) this.addBot(r);
    // shadow camera fits the board
    const S = Math.max(w, h) * .7 + 2, sc = this.sun.shadow.camera; sc.left = -S; sc.right = S; sc.top = S; sc.bottom = -S; sc.near = 1; sc.far = 40; sc.updateProjectionMatrix();
    this.follow = -1;
    if (!opt.keepCam) { this.camS.az = this.cam0.az = 0; this.camS.el = this.cam0.el = .88; this.camS.zoom = this.cam0.zoom = 1; }
    this.fit();
  },
  tileColor(c, x, y) {
    const chk = (x + y) & 1;
    const C = { '.': chk ? 0x8f939e : 0x868a96, ',': chk ? 0x2f8050 : 0x2a7248, '_': chk ? 0x2e2726 : 0x292322, 'E': 0x5d7088, 'p': 0x5a6680, '*': chk ? 0x8f939e : 0x868a96, 'D': 0x6e758a, 'f': 0x5a3218, 'o': 0x6e758a, 'b': 0x6a6058, 'H': 0x3a2a14, 'h': 0x3a1430, 't': 0x24583a, 'F': 0x4a2a18, 'k': 0x2a2322, 'w': 0x1a3050 };
    return new THREE.Color(C[c] != null ? C[c] : 0x6e758a);
  },
  /* (re)build the decoration of one cell */
  cell(x, y, first) {
    const W = this.W, key = x + ',' + y, c = W.g[y][x], old = this.decor.get(key);
    if (old) { this.root.remove(old); this.decor.delete(key); }
    const ti = this.tileIdx.get(key);
    if (ti != null) { this.tiles.setColorAt(ti, this.tileColor(c, x, y)); this.tiles.instanceColor.needsUpdate = true; }
    let g = null;
    const X = this.wx(x), Z = this.wz(y);
    switch (c) {
      case 'o': g = this.mkOre(W.n[y][x]); break;
      case 'b': g = this.mkDepot(); break;
      case 'H': case 'h': g = this.mkHive(c === 'h' ? COL.pink : COL.amber); break;
      case 'E': g = this.mkExit(); break;
      case 'p': g = this.mkPlate(); break;
      case 'D': g = this.mkDoor(x, y); break;
      case '*': g = this.mkSpot(); break;
      case 't': g = this.mkTree(x, y, false); break;
      case 'F': g = this.mkTree(x, y, true); break;
      case 'k': g = this.mkStump(); break;
      case 'f': g = this.mkFire(.9); break;
      case '=': g = this.mkBridge(first); break;
    }
    if (g) { g.position.set(X, 0, Z); g.userData.cell = c; this.root.add(g); this.decor.set(key, g); }
    if (c === '=' && !first && ti == null) { /* bridge tile is its own mesh */ }
  },
  M: {},
  mat(key, make) { return this.M[key] || (this.M[key] = make()); },
  geo(key, make) { if (!this.G) this.G = {}; if (!this.G[key]) { this.G[key] = make(); this.G[key].userData.keep = true; } return this.G[key]; },
  sprite(color, scale, op) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.glow, color, transparent: true, opacity: op == null ? .8 : op, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.setScalar(scale); return s; },
  mkOre(n) {
    const g = new THREE.Group(), k = Math.max(1, Math.min(6, n));
    const geo = this.geo('shard', () => { const o = new THREE.OctahedronGeometry(.11, 0); o.scale(1, 2.2, 1); return o; });
    const m = this.mat('ore', () => new THREE.MeshStandardMaterial({ color: 0xd6c2ff, emissive: COL.vio, emissiveIntensity: 1.1, roughness: .15, metalness: .1, flatShading: true }));
    const m2 = this.mat('ore2', () => new THREE.MeshStandardMaterial({ color: 0xc8f6ff, emissive: COL.cyan, emissiveIntensity: .9, roughness: .15, flatShading: true }));
    for (let i = 0; i < k; i++) {
      const a = i / k * Math.PI * 2 + .4, rr = k === 1 ? 0 : .17;
      const s = new THREE.Mesh(geo, i % 3 === 2 ? m2 : m); s.position.set(Math.cos(a) * rr, .22 + (i % 2) * .05, Math.sin(a) * rr);
      s.rotation.set((Math.random() - .5) * .5, a, (Math.random() - .5) * .6); s.scale.setScalar(.8 + (i === 0 ? .5 : Math.random() * .3)); s.castShadow = true;
      g.add(s);
    }
    const base = new THREE.Mesh(this.geo('oreBase', () => new THREE.CylinderGeometry(.3, .36, .08, 7)), this.mat('rock', () => new THREE.MeshStandardMaterial({ color: 0x3a3456, roughness: .9 })));
    base.position.y = .04; g.add(base);
    const gl = this.sprite(COL.vio, 1.3, .55); gl.position.y = .3; g.add(gl);
    g.userData.spin = .3;
    return g;
  },
  mkDepot() {
    const g = new THREE.Group();
    const geo = this.geo('stone', () => new THREE.BoxGeometry(.34, .26, .34));
    const m = this.mat('stone', () => new THREE.MeshStandardMaterial({ color: 0x9a7650, roughness: .85 }));
    [[-.18, .13, -.12, .1], [.18, .13, .1, -.2], [0, .39, 0, .5], [.1, .13, -.24, .3]].forEach(([x, y, z, r]) => { const b = new THREE.Mesh(geo, m); b.position.set(x, y, z); b.rotation.y = r; b.castShadow = true; g.add(b); });
    const rune = new THREE.Mesh(this.geo('runeR', () => new THREE.RingGeometry(.36, .42, 24).rotateX(-Math.PI / 2)), this.mat('runeM', () => new THREE.MeshBasicMaterial({ color: 0xffc88a, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false })));
    rune.position.y = .01; g.add(rune);
    return g;
  },
  mkHive(col) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(this.geo('hive', () => new THREE.CylinderGeometry(.36, .44, .62, 6)), this.mat('hive' + col, () => new THREE.MeshStandardMaterial({ color: new THREE.Color(col).multiplyScalar(.35), roughness: .5, metalness: .4, emissive: col, emissiveIntensity: .12 })));
    body.position.y = .31; body.castShadow = true; g.add(body);
    const ringM = this.mat('hiveR' + col, () => new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.4 }));
    for (const yy of [.16, .38, .58]) { const r = new THREE.Mesh(this.geo('hring', () => new THREE.TorusGeometry(.42, .025, 6, 6).rotateX(Math.PI / 2)), ringM); r.position.y = yy; r.scale.setScalar(yy > .5 ? .86 : yy > .3 ? .93 : 1); g.add(r); }
    const core = new THREE.Mesh(this.geo('core', () => new THREE.IcosahedronGeometry(.13, 0)), ringM); core.position.y = .8; g.add(core); g.userData.core = core;
    const beam = new THREE.Mesh(this.geo('beam', () => new THREE.CylinderGeometry(.08, .2, 2.2, 12, 1, true)), new THREE.MeshBasicMaterial({ map: this.tex.beam, color: col, transparent: true, opacity: .35, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 1.85; g.add(beam);
    const gl = this.sprite(col, 1.8, .5); gl.position.y = .7; g.add(gl); g.userData.glow = gl;
    return g;
  },
  mkExit() {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(this.geo('exRing', () => new THREE.TorusGeometry(.33, .045, 8, 40).rotateX(Math.PI / 2)), this.mat('exM', () => new THREE.MeshStandardMaterial({ color: 0xbff6ff, emissive: COL.cyan, emissiveIntensity: 1.6 })));
    ring.position.y = .05; g.add(ring);
    const disc = new THREE.Mesh(this.geo('exDisc', () => new THREE.CircleGeometry(.3, 32).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ map: this.tex.glow, color: COL.cyan, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false }));
    disc.position.y = .02; g.add(disc);
    const beam = new THREE.Mesh(this.geo('exBeam', () => new THREE.CylinderGeometry(.3, .3, 1.4, 20, 1, true)), new THREE.MeshBasicMaterial({ map: this.tex.beam, color: COL.cyan, transparent: true, opacity: .28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = .72; g.add(beam); g.userData.beam = beam; g.userData.ring = ring;
    return g;
  },
  mkPlate() {
    const g = new THREE.Group();
    const p = new THREE.Mesh(this.geo('plate', () => new THREE.CylinderGeometry(.36, .4, .07, 28)), this.mat('plateM', () => new THREE.MeshStandardMaterial({ color: 0x5a6aa8, roughness: .3, metalness: .7 })));
    p.position.y = .035; p.receiveShadow = true; g.add(p);
    const ring = new THREE.Mesh(this.geo('plR', () => new THREE.TorusGeometry(.3, .022, 6, 32).rotateX(Math.PI / 2)), new THREE.MeshStandardMaterial({ color: COL.pink, emissive: COL.pink, emissiveIntensity: .8 }));
    ring.position.y = .075; g.add(ring); g.userData.ring = ring; g.userData.plate = p;
    return g;
  },
  mkDoor(x, y) {
    const W = this.W, g = new THREE.Group();
    const horiz = SW.cell(W, x - 1, y) === '#' || SW.cell(W, x + 1, y) === '#';   // walls left/right → bars span along x
    const post = this.geo('post', () => new THREE.BoxGeometry(.12, .8, .12)), pm = this.mat('postM', () => new THREE.MeshStandardMaterial({ color: 0x3a4680, metalness: .6, roughness: .3 }));
    for (const s of [-1, 1]) { const p = new THREE.Mesh(post, pm); p.position.set(horiz ? s * .44 : 0, .4, horiz ? 0 : s * .44); p.castShadow = true; g.add(p); }
    const bars = new THREE.Group(), bm = new THREE.MeshStandardMaterial({ color: 0xffb0d0, emissive: COL.pink, emissiveIntensity: 2, transparent: true, opacity: .95 });
    for (const yy of [.2, .4, .6]) { const b = new THREE.Mesh(this.geo('bar', () => new THREE.BoxGeometry(.86, .035, .035)), bm); b.position.y = yy; if (!horiz) b.rotation.y = Math.PI / 2; bars.add(b); }
    g.add(bars); g.userData.bars = bars; g.userData.bm = bm;
    return g;
  },
  mkSpot() {
    const g = new THREE.Group();
    const geo = this.geo('star', () => { const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .14 : .34; const px = Math.cos(a) * r, py = Math.sin(a) * r; i ? sh.lineTo(px, py) : sh.moveTo(px, py); } const gg = new THREE.ShapeGeometry(sh); gg.rotateX(-Math.PI / 2); return gg; });
    const m = new THREE.MeshBasicMaterial({ color: COL.amber, transparent: true, opacity: .45, blending: THREE.AdditiveBlending, depthWrite: false });
    const st = new THREE.Mesh(geo, m); st.position.y = .012; g.add(st); g.userData.star = m;
    return g;
  },
  mkTree(x, y, burning) {
    const g = new THREE.Group(), rnd = ((x * 73 + y * 37) % 100) / 100;
    const trunk = new THREE.Mesh(this.geo('trunk', () => new THREE.CylinderGeometry(.05, .07, .3, 6)), this.mat('trunkM', () => new THREE.MeshStandardMaterial({ color: 0x5a3a22, roughness: .9 })));
    trunk.position.y = .15; g.add(trunk);
    const leaf = burning ? this.mat('leafB', () => new THREE.MeshStandardMaterial({ color: 0x5a2a10, emissive: 0xff4a10, emissiveIntensity: .6, flatShading: true, roughness: .8 }))
      : this.mat('leaf' + (rnd > .5 ? 1 : 0), () => new THREE.MeshStandardMaterial({ color: rnd > .5 ? 0x3aa864 : 0x2f8f55, flatShading: true, roughness: .75 }));
    const c1 = new THREE.Mesh(this.geo('cone1', () => new THREE.ConeGeometry(.3, .45, 7)), leaf); c1.position.y = .48; c1.castShadow = true;
    const c2 = new THREE.Mesh(this.geo('cone2', () => new THREE.ConeGeometry(.22, .38, 7)), leaf); c2.position.y = .74; c2.castShadow = true;
    g.add(c1, c2); g.rotation.y = rnd * 6; g.scale.setScalar(.85 + rnd * .35);
    if (burning) { const f = this.mkFire(1.1); f.position.y = .3; g.add(f); g.userData.fire = f; }
    return g;
  },
  mkStump() {
    const g = new THREE.Group();
    const s = new THREE.Mesh(this.geo('stump', () => new THREE.CylinderGeometry(.08, .12, .16, 6)), this.mat('stumpM', () => new THREE.MeshStandardMaterial({ color: 0x1e1614, roughness: 1 })));
    s.position.y = .08; g.add(s); g.userData.smoke = 1;
    return g;
  },
  mkFire(sz) {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex.flame, color: i ? 0xff9a40 : 0xffd080, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      s.position.set((i - 1) * .14, .25, (i % 2) * .08 - .04); s.scale.set(.42 * sz, .62 * sz, 1); s.userData.ph = Math.random() * 6; g.add(s);
    }
    const gl = this.sprite(0xff6a20, 1.5 * sz, .6); gl.position.y = .2; g.add(gl);
    g.userData.flames = true;
    return g;
  },
  mkBridge(first) {
    const g = new THREE.Group();
    const b = new THREE.Mesh(this.geo('bridge', () => new THREE.BoxGeometry(.95, .16, .95)), this.mat('bridgeM', () => new THREE.MeshStandardMaterial({ map: this.tex.plank, roughness: .8 })));
    b.position.y = -.08; b.receiveShadow = true; b.castShadow = true; g.add(b);
    const under = new THREE.Mesh(this.geo('bridgeU', () => new THREE.BoxGeometry(.7, .5, .7)), this.mat('bridgeU', () => new THREE.MeshStandardMaterial({ color: 0x6a5038, roughness: .9 })));
    under.position.y = -.4; g.add(under);
    if (!first) { g.userData.drop = { t0: performance.now(), y0: 2.2 }; g.position.y = 2.2; }
    return g;
  },

  /* ---------- robots ---------- */
  roleColor(r) { return r.role === 1 ? (this.arena ? COL.pink : COL.cyan) : COL.amber; },
  addBot(r) {
    const col = this.roleColor(r), g = new THREE.Group();
    const bodyM = this.mat('body' + col, () => new THREE.MeshStandardMaterial({ color: col, roughness: .32, metalness: .25, emissive: col, emissiveIntensity: .16 }));
    const body = new THREE.Mesh(this.geo('body', () => { const s = new THREE.SphereGeometry(.26, 28, 18); s.scale(1, .86, 1); return s; }), bodyM);
    body.castShadow = true; g.add(body);
    const face = new THREE.Mesh(this.geo('face', () => { const s = new THREE.SphereGeometry(.2, 24, 14); s.scale(1, .62, .55); return s; }), this.mat('face', () => new THREE.MeshStandardMaterial({ color: 0x0a0d22, roughness: .12, metalness: .6 })));
    face.position.set(0, .03, .14); g.add(face);
    const eyeM = this.mat('eye', () => new THREE.MeshBasicMaterial({ color: 0xd8fbff }));
    const eg = this.geo('eye', () => new THREE.SphereGeometry(.036, 10, 8));
    const e1 = new THREE.Mesh(eg, eyeM), e2 = new THREE.Mesh(eg, eyeM); e1.position.set(-.07, .04, .245); e2.position.set(.07, .04, .245); g.add(e1, e2);
    const band = new THREE.Mesh(this.geo('band', () => new THREE.TorusGeometry(.262, .018, 6, 36).rotateX(Math.PI / 2)), this.mat('band' + col, () => new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: col, emissiveIntensity: 1.2 })));
    band.position.y = -.05; g.add(band);
    const ant = new THREE.Mesh(this.geo('ant', () => new THREE.CylinderGeometry(.012, .012, .16, 6)), this.mat('face', () => null)); ant.position.y = .29; g.add(ant);
    const bulb = new THREE.Mesh(this.geo('bulb', () => new THREE.SphereGeometry(.05, 12, 10)), this.mat('bulb' + col, () => new THREE.MeshBasicMaterial({ color: new THREE.Color(col).lerp(new THREE.Color(0xffffff), .45) })));
    bulb.position.y = .38; g.add(bulb);
    const halo = this.sprite(col, 1.15, .55); halo.position.y = .0; g.add(halo);
    const top = this.sprite(col, .45, .9); top.position.y = .38; g.add(top);
    const hover = new THREE.Mesh(this.geo('hover', () => new THREE.RingGeometry(.16, .24, 28).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false }));
    const pin = new THREE.Group(); pin.add(hover);
    const shadow = new THREE.Mesh(this.geo('shadowD', () => new THREE.CircleGeometry(.26, 20).rotateX(-Math.PI / 2)), this.mat('shadowM', () => new THREE.MeshBasicMaterial({ map: this.tex.dot, color: 0x000000, transparent: true, opacity: .55, depthWrite: false })));
    shadow.position.y = .006; pin.add(shadow);
    const sel = new THREE.Mesh(this.geo('selR', () => new THREE.RingGeometry(.34, .4, 32).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }));
    sel.position.y = .012; sel.visible = false; pin.add(sel);
    const pick = new THREE.Mesh(this.geo('pickS', () => new THREE.SphereGeometry(.45, 8, 6)), this.mat('pickM', () => new THREE.MeshBasicMaterial({ visible: false })));
    pick.userData.bot = r.id; g.add(pick);
    const X = this.wx(r.x), Z = this.wz(r.y), rot = this.rotOf(r.d);
    pin.position.set(X, 0, Z); g.position.set(X, .42, Z); g.rotation.y = rot;
    this.root.add(g, pin);
    const trail = this.mkTrail(col);
    const B = { id: r.id, g, pin, hover, sel, body, halo, bodyM, col, a: { x: X, z: Z, rot }, b: { x: X, z: Z, rot }, t0: 0, dur: 1, kind: '', alive: true, carry: null, carryK: 0, ph: r.id * 1.7, trail, halt: false, sc: 1 };
    this.bots[r.id] = B;
  },
  mkTrail(col) {
    const n = 40, pos = new Float32Array(n * 3), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setDrawRange(0, 0);
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: .3, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.root.add(l); return { l, pos, n, k: 0, last: null };
  },
  rotOf(d) { return Math.PI - d * Math.PI / 2; },
  /* call before SW.step: remember where everyone was */
  snap(W) { this.prev = W.bots.map(r => ({ x: r.x, y: r.y, d: r.d, alive: r.alive, out: r.out, carry: r.carry, halt: r.halt })); },
  /* call after SW.step: tween to the new state over dur ms and react to the events */
  apply(W, dur) {
    const now = performance.now();
    this.stepDur = dur;
    const evBy = {}; for (const e of W.ev) if (e.id != null) (evBy[e.id] = evBy[e.id] || []).push(e);
    for (const r of W.bots) {
      const B = this.bots[r.id], p = this.prev[r.id]; if (!B || !B.alive) continue;
      const ev = evBy[r.id] || [];
      B.a = { x: B.g.position.x, z: B.g.position.z, rot: B.g.rotation.y };
      B.b = { x: this.wx(r.x), z: this.wz(r.y), rot: this.rotOf(r.d) };
      let dr = B.b.rot - B.a.rot; while (dr > Math.PI) dr -= Math.PI * 2; while (dr < -Math.PI) dr += Math.PI * 2; B.b.rot = B.a.rot + dr;
      B.t0 = now; B.dur = dur; B.kind = '';
      if (ev.some(e => e.t === 'bump')) { B.kind = 'bump'; }
      if (ev.some(e => e.t === 'fall')) { B.kind = 'fall'; Sound.fall(); }
      if (r.out && !p.out) { B.kind = 'exit'; }
      if (ev.some(e => e.t === 'lost')) B.lost = now;
      if (r.carry !== B.carry) this.setCarry(B, r.carry);
      if (r.halt !== B.halt) { B.halt = r.halt; }
    }
    // world events
    for (const e of W.ev) {
      const B = e.id != null ? this.bots[e.id] : null;
      switch (e.t) {
        case 'cell': this.cell(e.x, e.y, false); break;
        case 'pick': this.parts.burst(this.wx(e.x), .35, this.wz(e.y), e.what === 'ore' ? COL.vio : 0xd8a070, 10, 1.4, .3); Sound.pick(); if (e.what === 'ore' && W.g[e.y][e.x] === 'o') this.cell(e.x, e.y, false); break;
        case 'put': { const r = W.bots[e.id]; const q = this.ahead(r); this.parts.burst(q[0], .7, q[1], e.team ? COL.pink : COL.amber, 18, 2.2, .5); this.pulseHive(r); Sound.put(); vibrate(8); break; }
        case 'build': this.parts.burst(this.wx(e.x), .1, this.wz(e.y), 0xc8a070, 22, 2, .7, true); setTimeout(() => Sound.build(), 140); break;
        case 'spray': { const r = W.bots[e.id], q = this.ahead(r); this.spray(r, q, e.miss); Sound.spray(); if (!e.miss) setTimeout(() => { this.parts.burst(q[0], .4, q[1], 0xe8f4ff, 14, .8, .9, false, -1.2); Sound.steam(); }, dur * .5); break; }
        case 'exit': setTimeout(() => { this.parts.burst(this.wx(e.x), .5, this.wz(e.y), COL.cyan, 24, 1.6, .8, false, -2.5); Sound.exit(); }, dur * .6); break;
        case 'ignite': this.parts.burst(this.wx(e.x), .3, this.wz(e.y), COL.fire, 8, 1, .5); Sound.ignite(); break;
        case 'burnout': this.parts.burst(this.wx(e.x), .4, this.wz(e.y), 0x554444, 10, .5, 1.4, false, -.8); if (W.g[e.y][e.x] === 'k') Sound.burn(); break;
        case 'sig': this.ringFx(W.bots[e.id], 0xffffff); break;
        case 'halt': this.ringFx(W.bots[e.id], B ? B.col : COL.amber); Sound.halt(); break;
        case 'door': this.doors(e.open); Sound.door(e.open); break;
        case 'fail': if (B) B.fail = now; break;
      }
    }
    if (W.ev.some(e => e.t === 'bump')) Sound.bump();
    // pressure plates glow when occupied
    for (const [k, g] of this.decor) {
      if (g.userData.cell === 'p') { const [x, y] = k.split(',').map(Number); const on = W.bots.some(r => r.alive && !r.out && r.x === x && r.y === y); g.userData.ring.material.emissive.setHex(on ? COL.mint : COL.pink); g.userData.ring.material.color.setHex(on ? COL.mint : COL.pink); g.userData.plate.position.y = on ? .015 : .035; }
      if (g.userData.cell === '*') { const [x, y] = k.split(',').map(Number); const on = W.bots.some(r => r.alive && !r.out && r.x === x && r.y === y); g.userData.star.opacity = on ? 1 : .45; }
    }
  },
  ahead(r) { return [this.wx(r.x + SW.DX[r.d]), this.wz(r.y + SW.DY[r.d])]; },
  setCarry(B, what) {
    if (B.carryMesh) { B.g.remove(B.carryMesh); B.carryMesh = null; }
    B.carry = what;
    if (!what) return;
    let m;
    if (what === 'ore') { m = new THREE.Mesh(this.geo('shard', () => null), this.mat('ore', () => null)); m.scale.setScalar(.9); }
    else { m = new THREE.Mesh(this.geo('stone', () => null), this.mat('stone', () => null)); m.scale.setScalar(.6); }
    m.position.y = .48; B.g.add(m); B.carryMesh = m;
  },
  pulseHive(r) {
    for (let k = 0; k < 4; k++) { const x = r.x + SW.DX[k], y = r.y + SW.DY[k]; const g = this.decor.get(x + ',' + y); if (g && g.userData.core) { g.userData.pulse = performance.now(); } }
  },
  doors(open) { for (const g of this.decor.values()) if (g.userData.bars) g.userData.open = open; },
  spray(r, q, miss) {
    const B = this.bots[r.id]; if (!B) return;
    const x0 = this.wx(r.x), z0 = this.wz(r.y);
    for (let i = 0; i < 16; i++) {
      const t = Math.random();
      this.parts.emit(x0, .45, z0, (q[0] - x0) * (2.2 + t), 2 + Math.random(), (q[1] - z0) * (2.2 + t), 0x9fe8ff, .55 + Math.random() * .2, .13);
    }
  },
  ringFx(r, col) {
    if (!r) return;
    const m = new THREE.Mesh(this.geo('fxRing', () => new THREE.RingGeometry(.3, .36, 40).rotateX(-Math.PI / 2)), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.set(this.wx(r.x), .05, this.wz(r.y)); this.root.add(m); this.fx.push({ m, t0: performance.now(), d: 700 });
  },
  setFollow(id) {
    this.follow = id;
    for (const B of this.bots) if (B) B.sel.visible = B.id === id;
  },

  /* ---------- camera ---------- */
  fit() {
    if (!this.W || !this.cam) return;
    const w = this.W.w, h = this.W.h, S = this.camS, asp = this.cam.aspect;
    // turn long boards so their long side runs along the long side of the screen
    this.az0 = this.fixAz != null ? this.fixAz : (asp < .95 && w > h * 1.15) || (asp > 1.3 && h > w * 1.15) ? Math.PI / 2 : 0;
    const pts = [[-w / 2, -h / 2], [w / 2, -h / 2], [-w / 2, h / 2], [w / 2, h / 2]].map(([x, z]) => new THREE.Vector3(x, 0, z));
    pts.push(new THREE.Vector3(-w / 2, .8, -h / 2), new THREE.Vector3(w / 2, .8, -h / 2));
    let lo = 2, hi = 120;
    for (let i = 0; i < 28; i++) {
      const d = (lo + hi) / 2; this.place(d, S);
      let ok = true; for (const p of pts) { const v = p.clone().project(this.cam); if (Math.abs(v.x) > .96 || v.y > .88 || v.y < -.96) { ok = false; break; } }
      if (ok) hi = d; else lo = d;
    }
    this.dist = hi;
  },
  place(d, S) {
    const el = S.el, az = S.az + (this.az0 || 0), D = d / (S.zoom || 1);
    const ty = this.W ? -.1 : 0;
    this.cam.position.set(Math.sin(az) * Math.cos(el) * D, Math.sin(el) * D + ty, Math.cos(az) * Math.cos(el) * D);
    this.cam.lookAt(0, ty, 0); this.cam.updateMatrixWorld();
  },
  resetCam() { this.camS.az = 0; this.camS.el = .88; this.camS.zoom = 1; this.fit(); },
  bindInput() {
    const cv = this.cv, ptrs = new Map(); let down = null, pinch = null, lastTap = 0;
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (ptrs.size === 1) down = { x: e.clientX, y: e.clientY, t: performance.now(), az: this.camS.az, el: this.camS.el, moved: false }; else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: this.camS.zoom }; down = null; } });
    cv.addEventListener('pointermove', e => {
      if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); this.camS.zoom = Math.max(.6, Math.min(2.6, pinch.z * d / pinch.d)); this.place(this.dist, this.camS); return; }
      if (down) { const dx = e.clientX - down.x, dy = e.clientY - down.y; if (Math.abs(dx) + Math.abs(dy) > 6) down.moved = true; if (down.moved) { this.camS.az = Math.max(-1.1, Math.min(1.1, down.az - dx * .006)); this.camS.el = Math.max(.42, Math.min(1.45, down.el + dy * .005)); this.place(this.dist, this.camS); } }
    });
    const up = e => {
      ptrs.delete(e.pointerId);
      if (down && !down.moved && performance.now() - down.t < 350) {
        const now = performance.now(); if (now - lastTap < 300) { this.resetCam(); lastTap = 0; } else { lastTap = now; this.tap(e.clientX, e.clientY); }
      }
      if (ptrs.size < 2) pinch = null; if (!ptrs.size) down = null;
    };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    cv.addEventListener('wheel', e => { e.preventDefault(); this.camS.zoom = Math.max(.6, Math.min(2.6, this.camS.zoom * (e.deltaY < 0 ? 1.1 : .91))); this.place(this.dist, this.camS); }, { passive: false });
  },
  tap(cx, cy) {
    const rc = this.cv.getBoundingClientRect(); const v = new THREE.Vector2((cx - rc.left) / rc.width * 2 - 1, -(cy - rc.top) / rc.height * 2 + 1);
    this.ray.setFromCamera(v, this.cam);
    const objs = []; for (const B of this.bots) if (B && B.alive) B.g.traverse(o => { if (o.userData.bot != null) objs.push(o); });
    const hit = this.ray.intersectObjects(objs, false)[0];
    if (this.onPick) this.onPick(hit ? hit.object.userData.bot : -1);
  },

  /* ---------- frame ---------- */
  frame(now, dt) {
    if (!this.ready || !this.W) { if (this.r) this.r.render(this.scene, this.cam); return; }
    const t = now / 1000;
    for (const B of this.bots) {
      if (!B || !B.alive) continue;
      const k = Math.min(1, (now - B.t0) / B.dur), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      let x = B.a.x + (B.b.x - B.a.x) * e, z = B.a.z + (B.b.z - B.a.z) * e, y = .42 + Math.sin(t * 4 + B.ph) * .03;
      const rot = B.a.rot + (B.b.rot - B.a.rot) * Math.min(1, k * 1.6);
      let tilt = (Math.abs(B.b.x - B.a.x) + Math.abs(B.b.z - B.a.z)) > .01 ? Math.sin(k * Math.PI) * .22 : 0;
      if (B.kind === 'bump') { const f = Math.sin(k * Math.PI) * .16; x += Math.sin(B.b.rot) * f; z += Math.cos(B.b.rot) * f; tilt = -Math.sin(k * Math.PI) * .15; }
      if (B.kind === 'fall' && k > .5) { const f = (k - .5) * 2; y -= f * f * 3.5; B.g.rotation.z = f * 2; B.g.scale.setScalar(1 - f * .5); if (k >= 1) { B.alive = false; B.g.visible = false; B.pin.visible = false; B.trail.l.visible = false; } }
      if (B.kind === 'exit' && k > .55) { const f = (k - .55) / .45; y += f * 1.2; B.g.scale.setScalar(Math.max(.01, 1 - f)); B.pin.visible = false; if (k >= 1) { B.alive = false; B.g.visible = false; B.trail.l.visible = false; } }
      if (B.halt) { y = .32 + Math.sin(t * 2 + B.ph) * .01; }
      if (B.lost && now - B.lost < 600) B.g.rotation.z = Math.sin((now - B.lost) / 50) * .12; else if (B.kind !== 'fall') B.g.rotation.z = 0;
      B.g.position.set(x, y, z); B.g.rotation.y = rot; B.g.rotation.x = tilt;
      B.pin.position.set(x, 0, z);
      B.hover.material.opacity = B.halt ? .9 : .35 + Math.sin(t * 5 + B.ph) * .15;
      B.hover.scale.setScalar(B.halt ? 1.25 : 1);
      if (B.fail && now - B.fail < 400) B.bodyM.emissiveIntensity = .16; // shared material; keep subtle
      if (B.carryMesh) { B.carryMesh.rotation.y = t * 2; B.carryMesh.position.y = .5 + Math.sin(t * 5) * .02; }
      if (B.sel.visible) { B.sel.rotation.y = t; B.sel.material.opacity = .6 + Math.sin(t * 6) * .3; }
      // trail
      const T = B.trail; T.l.visible = this.trails && !this.perf;
      if (T.l.visible) {
        if (!T.last || Math.hypot(x - T.last[0], z - T.last[1]) > .12) {
          T.pos.copyWithin(3, 0, (T.n - 1) * 3); T.pos[0] = x; T.pos[1] = .06; T.pos[2] = z; T.k = Math.min(T.n, T.k + 1); T.last = [x, z];
          T.l.geometry.attributes.position.needsUpdate = true; T.l.geometry.setDrawRange(0, T.k);
        }
      }
    }
    if (this.noria) this.noria.rotation.z -= dt * (this.lit ? .25 : .03);
    if (this.drones) this.drones.forEach((d, k) => { const u = d.userData; u.a += dt * (.35 + k * .08); u.y += ((this.lit ? 14 : 0) - u.y) * Math.min(1, dt * (this.lit ? .8 : 2)); d.position.set(Math.cos(u.a) * u.r, u.h + u.y + Math.sin(now * .002 + k) * .25, Math.sin(u.a) * u.r * .7 - 2); d.rotation.y = -u.a; d.visible = u.y < 13; });
    if (this.winMat) { const t = this.lit ? 1.4 : 0; this.winMat.emissiveIntensity += (t - this.winMat.emissiveIntensity) * Math.min(1, dt * 1.5); }
    // decor animation
    for (const g of this.decor.values()) {
      const u = g.userData;
      if (u.spin) g.rotation.y += dt * u.spin;
      if (u.flames || u.fire) { const f = u.fire || g; f.children.forEach(s => { if (s.isSprite && s.userData.ph != null) { const p = s.userData.ph; s.scale.y = (.55 + Math.sin(t * 9 + p) * .1) * (u.fire ? 1.1 : .9); s.material.opacity = .75 + Math.sin(t * 13 + p) * .2; s.position.y = .26 + Math.sin(t * 7 + p) * .03; } }); if (Math.random() < dt * 3 && !this.perf) this.parts.emit(g.position.x + (Math.random() - .5) * .3, .5, g.position.z + (Math.random() - .5) * .3, (Math.random() - .5) * .3, 1 + Math.random(), (Math.random() - .5) * .3, COL.fire, 1, .07); }
      if (u.beam) { u.beam.material.opacity = .22 + Math.sin(t * 3 + g.position.x) * .08; u.ring.rotation.y = t; }
      if (u.core) { u.core.rotation.y = t * 1.5; const pl = u.pulse ? Math.max(0, 1 - (performance.now() - u.pulse) / 500) : 0; u.core.scale.setScalar(1 + pl * .8); u.glow.material.opacity = .45 + pl * .5; }
      if (u.bars) { const o = u.open ? 0 : 1; u.bv = u.bv == null ? o : u.bv + (o - u.bv) * Math.min(1, dt * 8); u.bm.opacity = u.bv * .95; u.bars.visible = u.bv > .02; u.bars.position.y = (1 - u.bv) * -.3; }
      if (u.drop) { const k = Math.min(1, (performance.now() - u.drop.t0) / 420); const b = k < 1 ? 1 - k * k : 0; g.position.y = u.drop.y0 * b + (k > .85 ? Math.sin((k - .85) / .15 * Math.PI) * .05 : 0); if (k >= 1) { g.position.y = 0; delete u.drop; } }
      if (u.smoke && Math.random() < dt * 1.2 && !this.perf) this.parts.emit(g.position.x, .25, g.position.z, (Math.random() - .5) * .1, .5, (Math.random() - .5) * .1, 0x666070, 2, .12);
    }
    for (let i = this.fx.length - 1; i >= 0; i--) { const f = this.fx[i], k = (now - f.t0) / f.d; if (k >= 1) { this.root.remove(f.m); this.fx.splice(i, 1); continue; } f.m.scale.setScalar(1 + k * 4); f.m.material.opacity = (1 - k) * .9; }
    // motes
    const M = this.motes; for (let i = 0; i < M.n; i++) { M.pos[i * 3 + 1] += M.sp[i] * dt; if (M.pos[i * 3 + 1] > -.4) M.pos[i * 3 + 1] = -9; }
    this.moteP.geometry.attributes.position.needsUpdate = true;
    this.stars.rotation.y = t * .004;
    this.parts.update(dt);
    // camera follows a selected robot gently
    this.place(this.dist, this.camS);
    this.r.render(this.scene, this.cam);
  }
};

/* additive point particles with per-particle size, colour and life */
class Particles {
  constructor(scene, tex, n) {
    this.n = n; this.i = 0;
    this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.c = new Float32Array(n * 3); this.a = new Float32Array(n); this.s = new Float32Array(n); this.life = new Float32Array(n); this.max = new Float32Array(n); this.gr = new Float32Array(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.c, 3)); g.setAttribute('alpha', new THREE.BufferAttribute(this.a, 1)); g.setAttribute('size', new THREE.BufferAttribute(this.s, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { map: { value: tex }, scale: { value: 420 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'attribute float alpha; attribute float size; attribute vec3 color; varying float va; varying vec3 vc; uniform float scale; void main(){ va=alpha; vc=color; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_PointSize=size*scale/-mv.z; gl_Position=projectionMatrix*mv; }',
      fragmentShader: 'uniform sampler2D map; varying float va; varying vec3 vc; void main(){ vec4 t=texture2D(map,gl_PointCoord); gl_FragColor=vec4(vc*t.a*va, t.a*va); }'
    });
    this.pts = new THREE.Points(g, m); this.pts.frustumCulled = false; scene.add(this.pts);
    this.col = new THREE.Color();
  }
  emit(x, y, z, vx, vy, vz, col, life, size, grav) {
    const i = this.i = (this.i + 1) % this.n;
    this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); this.col.set(col); this.c.set([this.col.r, this.col.g, this.col.b], i * 3);
    this.life[i] = this.max[i] = life; this.s[i] = size; this.gr[i] = grav == null ? 4 : grav;
  }
  burst(x, y, z, col, n, sp, life, ground, grav) {
    for (let k = 0; k < n; k++) { const a = Math.random() * Math.PI * 2, r = Math.random() * sp; this.emit(x, y, z, Math.cos(a) * r * .6, ground ? Math.random() * sp * .5 : (.6 + Math.random()) * sp, Math.sin(a) * r * .6, col, life * (.6 + Math.random() * .6), .12 + Math.random() * .1, grav); }
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { this.a[i] = 0; continue; }
      this.life[i] -= dt; const k = this.life[i] / this.max[i];
      this.v[i * 3 + 1] -= this.gr[i] * dt;
      this.p[i * 3] += this.v[i * 3] * dt; this.p[i * 3 + 1] += this.v[i * 3 + 1] * dt; this.p[i * 3 + 2] += this.v[i * 3 + 2] * dt;
      this.a[i] = Math.max(0, k);
    }
    const g = this.pts.geometry; g.attributes.position.needsUpdate = true; g.attributes.alpha.needsUpdate = true; g.attributes.color.needsUpdate = true; g.attributes.size.needsUpdate = true;
  }
}
