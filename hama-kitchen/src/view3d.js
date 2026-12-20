/* =====================================================================
   «مطبخ الروبوت» — 3D kitchen (three.js, toon shading). A TV-cooking-show
   set: front counter (sink, board, plates, stove), back wall (pantry,
   hand-off shelf, oven, serving hatch with customers). The engine runs
   tick by tick; View.play() animates each tick's events.
   ===================================================================== */
var View = (function () {
  const T = THREE;
  let R = null, scene, cam, host = null, W = 320, H = 240, perf = false, lastT = 0, mode = 'home', ready = false;
  let grad, root, level = null, plates = [], customers = [], crates = {}, robots = [], parts = {}, fx = [], flyers = [];
  const RCOL = ['#ff7a3d', '#16b3a3', '#8a62ff'];
  const FRONT_Z = -0.3, BACK_Z = -1.2;
  const ST = { sink: -2.3, board: -1.3, stove: 1.95, oven: 0.35, shelf: -0.85, window: 2.05, bell: 2.6 };
  const PLX = [-0.35, 0.35, 1.05];
  const camS = { x: 0, y: 4.6, z: 7.6, tx: 0, ty: 1.0, tz: -0.6, fov: 32, zoom: 1, follow: null, orbit: 0 };

  /* ---------- materials & helpers ---------- */
  const MC = {};
  function mat(col, o) { const k = col + (o ? JSON.stringify(o) : ''); if (!MC[k]) MC[k] = new T.MeshToonMaterial(Object.assign({ color: new T.Color(col), gradientMap: grad }, o || {})); return MC[k]; }
  function mesh(geo, col, o) { const m = new T.Mesh(geo, col instanceof T.Material ? col : mat(col, o)); m.castShadow = true; m.receiveShadow = true; return m; }
  function at(m, x, y, z) { m.position.set(x, y, z); return m; }
  function rx(m, a) { m.rotation.x = a; return m; }
  function rbox(w, h, d, r, col, o) {
    r = Math.min(r, w / 2 - .002, d / 2 - .002, h / 2 - .002);
    const bs = r * .6, iw = w - bs * 2, id = d - bs * 2, cr = Math.max(.001, Math.min(r - bs, iw / 2 - .001, id / 2 - .001));
    const s = new T.Shape(), x = -iw / 2, y = -id / 2;
    s.moveTo(x + cr, y); s.lineTo(x + iw - cr, y); s.quadraticCurveTo(x + iw, y, x + iw, y + cr); s.lineTo(x + iw, y + id - cr); s.quadraticCurveTo(x + iw, y + id, x + iw - cr, y + id);
    s.lineTo(x + cr, y + id); s.quadraticCurveTo(x, y + id, x, y + id - cr); s.lineTo(x, y + cr); s.quadraticCurveTo(x, y, x + cr, y);
    const g = new T.ExtrudeGeometry(s, { depth: Math.max(.001, h - r * 2), bevelEnabled: true, bevelThickness: r, bevelSize: bs, bevelSegments: 3, curveSegments: 6 });
    g.rotateX(-Math.PI / 2); g.translate(0, r, 0);
    return mesh(g, col, o);
  }
  const SPH = new T.SphereGeometry(1, 20, 14), CYL = new T.CylinderGeometry(1, 1, 1, 24), BOX = new T.BoxGeometry(1, 1, 1);
  function sph(r, col, o) { const m = mesh(SPH, col, o); m.scale.setScalar(r); return m; }
  function cyl(r, h, col, o, seg) { const m = mesh(seg ? new T.CylinderGeometry(r, r, h, seg) : CYL, col, o); if (!seg) m.scale.set(r, h, r); return m; }
  function bx(w, h, d, col, o) { const m = mesh(BOX, col, o); m.scale.set(w, h, d); return m; }
  function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
  const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  /* ---------- init ---------- */
  function init() {
    R = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(window.devicePixelRatio || 1, perf ? 1 : 2));
    R.shadowMap.enabled = !perf; R.shadowMap.type = T.PCFSoftShadowMap;
    R.domElement.className = 'gl';
    grad = new T.DataTexture(new Uint8Array([110, 175, 225, 255]), 4, 1, T.RedFormat); grad.minFilter = grad.magFilter = T.NearestFilter; grad.needsUpdate = true;
    scene = new T.Scene();
    cam = new T.PerspectiveCamera(32, 1, .1, 80);
    scene.add(new T.HemisphereLight(0xfff4e6, 0xffc9a8, 1.25));
    const sun = new T.DirectionalLight(0xffffff, 1.6); sun.position.set(-3.5, 8, 6); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 5, bottom: -4, near: 1, far: 22 }); sun.shadow.bias = -0.0015; sun.shadow.radius = 3;
    scene.add(sun);
    const rim = new T.DirectionalLight(0xffd6b0, .55); rim.position.set(5, 3, -4); scene.add(rim);
    buildSet();
    window.addEventListener('resize', resize);
    requestAnimationFrame(loop);
    ready = true;
  }
  function attach(el) {
    if (!R) init();
    if (host === el) { resize(); return; }
    host = el; el.appendChild(R.domElement); resize();
  }
  function resize() {
    if (!host || !R) return;
    const r = host.getBoundingClientRect(); W = Math.max(50, r.width | 0); H = Math.max(50, r.height | 0);
    R.setSize(W, H, false); R.domElement.style.width = W + 'px'; R.domElement.style.height = H + 'px';
    cam.aspect = W / H; cam.updateProjectionMatrix();
  }
  function setPerf(p) { perf = p; if (!R) return; R.setPixelRatio(Math.min(window.devicePixelRatio || 1, p ? 1 : 2)); R.shadowMap.enabled = !p; scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); resize(); }

  /* ---------- the set ---------- */
  function tileTex(c1, c2, n, grout) {
    return canvasTex(256, 256, (g, w) => { const s = w / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { g.fillStyle = (i + j) % 2 ? c1 : c2; g.fillRect(i * s, j * s, s, s); } if (grout) { g.strokeStyle = grout; g.lineWidth = 3; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, w); g.stroke(); g.beginPath(); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); } } });
  }
  function buildSet() {
    root = new T.Group(); scene.add(root);
    // floating floor slab
    const slab = rbox(7.2, .5, 4.5, .22, '#f6c9a6'); at(slab, 0, -.5, -0.6); root.add(slab);
    const ft = tileTex('#fff4e6', '#ffd9c2', 8); ft.wrapS = ft.wrapT = T.RepeatWrapping; ft.repeat.set(2.6, 1.6);
    const floor = new T.Mesh(new T.PlaneGeometry(6.9, 4.2), new T.MeshToonMaterial({ map: ft, gradientMap: grad })); floor.rotation.x = -Math.PI / 2; at(floor, 0, .005, -0.6); floor.receiveShadow = true; root.add(floor);
    // back wall with serving hatch (x 1.45..2.65, y 1.05..2.05)
    const wt = tileTex('#e7f7f1', '#d6f0e7', 10, '#c3e3d8'); wt.wrapS = wt.wrapT = T.RepeatWrapping;
    const wm = new T.MeshToonMaterial({ map: wt, gradientMap: grad });
    const wallPart = (x0, x1, y0, y1) => { const m = new T.Mesh(new T.BoxGeometry(x1 - x0, y1 - y0, .14), wm); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, -2.12); m.receiveShadow = true; const t = wt.clone(); t.needsUpdate = true; t.repeat.set((x1 - x0) / 0.8, (y1 - y0) / 0.8); m.material = new T.MeshToonMaterial({ map: t, gradientMap: grad }); root.add(m); };
    wallPart(-3.5, 1.45, 0, 2.9); wallPart(2.65, 3.5, 0, 2.9); wallPart(1.45, 2.65, 0, 1.05); wallPart(1.45, 2.65, 2.05, 2.9);
    const trim = bx(7.0, .12, .2, '#ff9a6b'); at(trim, 0, 2.92, -2.1); root.add(trim);
    // hatch frame & awning
    const fr = '#ffb547';
    [[2.05, 1.0, 1.32, .1], [2.05, 2.1, 1.32, .1]].forEach(([x, y, w, h]) => { const m = bx(w, h, .3, fr); at(m, x, y, -2.05); root.add(m); });
    [[1.42, 1.55], [2.68, 1.55]].forEach(([x, y]) => { const m = bx(.08, 1.1, .3, fr); at(m, x, y, -2.05); root.add(m); });
    for (let i = 0; i < 6; i++) { const a = bx(.22, .08, .5, i % 2 ? '#ffffff' : '#ff5a3c'); at(a, 1.49 + i * .22 + .1, 2.28, -1.92); a.rotation.x = .35; root.add(a); }
    // outside view behind the hatch
    const sky = new T.Mesh(new T.PlaneGeometry(3, 2.4), new T.MeshBasicMaterial({ map: canvasTex(256, 200, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9fdcff'); gr.addColorStop(.7, '#d9f3ff'); gr.addColorStop(.71, '#9ad97a'); gr.addColorStop(1, '#7cc35e'); g.fillStyle = gr; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; [[50, 40], [170, 60]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 14, 0, 7); g.arc(x + 16, y - 6, 18, 0, 7); g.arc(x + 34, y, 13, 0, 7); g.fill(); }); g.fillStyle = '#3f9a4a'; g.beginPath(); g.arc(210, 120, 30, 0, 7); g.fill(); g.fillStyle = '#7a4a2a'; g.fillRect(205, 130, 10, 20); }) }));
    at(sky, 2.05, 1.55, -3.3); root.add(sky);
    // pantry shelves
    for (const y of [1.2, 1.78]) { const s = rbox(1.85, .07, .42, .025, '#c98a52'); at(s, -2.38, y - .07, -1.85); root.add(s); }
    // hand-off shelf
    const hs = rbox(.92, .06, .44, .025, '#a0663a'); at(hs, ST.shelf, 1.08, -1.84); root.add(hs);
    parts.shelfSign = signMesh('رفّ التسليم', '#2bb6e8'); at(parts.shelfSign, ST.shelf, 1.42, -2.03); root.add(parts.shelfSign);
    const plant = new T.Group(); plant.add(at(cyl(.09, .14, '#ff8a5c'), 0, .07, 0)); for (let i = 0; i < 5; i++) { const l = sph(.07, '#4cbf4a'); l.scale.set(.05, .11, .03); l.position.set(Math.cos(i * 1.3) * .05, .2, Math.sin(i * 1.3) * .05); l.rotation.z = (i - 2) * .4; plant.add(l); } at(plant, ST.oven + .3, 1.5, -1.8); root.add(plant);
    // oven (back)
    const ov = new T.Group(); at(ov, ST.oven, 0, -1.78); root.add(ov);
    ov.add(at(rbox(1.05, .55, .6, .04, '#ffffff'), 0, 0, 0));
    ov.add(at(rbox(1.05, .95, .6, .06, '#ff6f4f'), 0, .55, 0));
    const door = new T.Group(); at(door, 0, .6, .31); ov.add(door);
    door.add(at(rbox(.92, .82, .05, .02, '#ff8d6e'), 0, 0, 0));
    const glass = new T.Mesh(new T.PlaneGeometry(.66, .42), new T.MeshBasicMaterial({ color: 0x3a2318 })); at(glass, 0, .44, .056); door.add(glass);
    door.add(at(cyl(.025, .62, '#d9d9d9', null, 10), 0, .74, .08)); door.children[door.children.length - 1].rotation.z = Math.PI / 2;
    for (let i = 0; i < 3; i++) ov.add(rx(at(cyl(.045, .03, '#3a2318', null, 14), -.25 + i * .25, 1.37, .31), Math.PI / 2));
    const ovLight = new T.PointLight(0xff8a2a, 0, 2.2); at(ovLight, 0, 1.0, .5); ov.add(ovLight);
    parts.oven = { g: ov, door, glass, light: ovLight, open: 0, glow: 0 };
    // front counter
    const cab = rbox(5.9, .82, .84, .06, '#7fd6c2'); at(cab, -.05, 0, .36); root.add(cab);
    const top = rbox(6.1, .1, .96, .04, '#fff7ee'); at(top, -.05, .82, .36); root.add(top);
    for (let i = 0; i < 5; i++) { const d = rbox(1.02, .6, .04, .03, '#9be3d2'); at(d, -2.38 + i * 1.16, .1, .79); root.add(d); const k = sph(.035, '#ffb547'); at(k, -2.38 + i * 1.16 + (i % 2 ? -.4 : .4), .46, .82); root.add(k); }
    // sink
    const sink = new T.Group(); at(sink, ST.sink, .92, .36); root.add(sink);
    sink.add(at(rbox(.72, .04, .56, .02, '#cfe0ea'), 0, -.02, 0));
    const basin = new T.Mesh(new T.PlaneGeometry(.58, .42), new T.MeshToonMaterial({ color: 0x8fb2c4, gradientMap: grad })); basin.rotation.x = -Math.PI / 2; at(basin, 0, .025, 0); sink.add(basin);
    const tap = new T.Group(); at(tap, 0, 0, -.3); sink.add(tap);
    tap.add(at(cyl(.03, .32, '#c9d6de', null, 10), 0, .16, 0));
    const spout = new T.Mesh(new T.TorusGeometry(.12, .028, 8, 16, Math.PI), mat('#c9d6de')); spout.rotation.y = Math.PI / 2; at(spout, 0, .32, .12); tap.add(spout);
    parts.sink = sink;
    // cutting board + knife
    const board = new T.Group(); at(board, ST.board, .92, .36); root.add(board);
    board.add(at(rbox(.7, .05, .44, .02, '#e0a96a'), 0, 0, 0));
    const knife = new T.Group(); knife.add(at(bx(.3, .012, .07, '#e9eef2'), .1, 0, 0)); knife.add(at(bx(.14, .03, .04, '#5a3a28'), -.12, 0, 0)); at(knife, .1, .065, .15); knife.rotation.y = .4; board.add(knife);
    parts.board = board; parts.knife = knife;
    // stove + pan / pot
    const stove = new T.Group(); at(stove, ST.stove, .92, .36); root.add(stove);
    stove.add(at(rbox(.82, .04, .6, .02, '#3a2c2a'), 0, 0, 0));
    const ring = new T.Mesh(new T.TorusGeometry(.17, .018, 8, 28), new T.MeshBasicMaterial({ color: 0x5a4a48 })); ring.rotation.x = Math.PI / 2; at(ring, 0, .045, 0); stove.add(ring);
    const flame = new T.Mesh(new T.TorusGeometry(.15, .03, 8, 28), new T.MeshBasicMaterial({ color: 0x4aa8ff, transparent: true, opacity: 0 })); flame.rotation.x = Math.PI / 2; at(flame, 0, .055, 0); stove.add(flame);
    const pan = new T.Group(); pan.add(at(cyl(.22, .05, '#4a4f58', null, 24), 0, .08, 0)); pan.add(at(cyl(.19, .012, '#2c2f35', null, 24), 0, .107, 0)); const hd = bx(.32, .03, .05, '#2c2f35'); at(hd, .36, .09, 0); pan.add(hd); stove.add(pan);
    const pot = new T.Group(); const potBody = new T.Mesh(new T.CylinderGeometry(.24, .22, .34, 28, 1, true), mat('#c7d2db', { side: T.DoubleSide })); at(potBody, 0, .22, 0); pot.add(potBody); pot.add(at(cyl(.22, .02, '#9fb0bc', null, 28), 0, .06, 0));
    const water = cyl(.225, .2, '#7cc8ff', { transparent: true, opacity: .85 }, 28); at(water, 0, .17, 0); pot.add(water);
    [-1, 1].forEach(s => { const h = new T.Mesh(new T.TorusGeometry(.05, .015, 6, 12), mat('#9fb0bc')); at(h, s * .27, .3, 0); h.rotation.y = Math.PI / 2; pot.add(h); });
    pot.visible = false; stove.add(pot);
    parts.stove = { g: stove, flame, pan, pot, water, heat: 0 };
    // service bell
    const bell = new T.Group(); bell.add(at(cyl(.1, .025, '#6a4a3a', null, 18), 0, .01, 0)); const bd = new T.Mesh(new T.SphereGeometry(.08, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat('#ffc94d')); at(bd, 0, .02, 0); bell.add(bd); bell.add(at(sph(.018, '#ffc94d'), 0, .1, 0));
    at(bell, ST.bell, .92, .5); root.add(bell); parts.bell = bell;
    // thermometer (pot levels) — a sprite label above the stove
    parts.thermo = labelSprite(); at(parts.thermo, ST.stove, 1.75, .3); parts.thermo.visible = false; root.add(parts.thermo);
    // ticket rail above the counter (decor)
    const rail = cyl(.02, 2.7, '#c9d6de', null, 8); rail.rotation.z = Math.PI / 2; at(rail, -1.85, 2.55, -2.0); root.add(rail);
    for (let i = 0; i < 4; i++) { const p = new T.Mesh(new T.PlaneGeometry(.32, .42), new T.MeshToonMaterial({ color: 0xfffdf8, gradientMap: grad, side: T.DoubleSide })); at(p, -2.9 + i * .68, 2.3, -2.02); p.rotation.z = (i % 2 ? .06 : -.05); root.add(p); const l = bx(.2, .02, .005, '#e2c7b0'); at(l, -2.9 + i * .68, 2.36, -2.01); root.add(l); const l2 = bx(.16, .02, .005, '#e2c7b0'); at(l2, -2.9 + i * .68, 2.3, -2.01); root.add(l2); }
    // pendant lamps
    for (const x of [-1.6, .5]) { const c = cyl(.006, .9, '#3a2318', null, 6); at(c, x, 3.3, -.2); root.add(c); const sh = new T.Mesh(new T.ConeGeometry(.22, .2, 20, 1, true), mat('#ffb547', { side: T.DoubleSide })); at(sh, x, 2.8, -.2); root.add(sh); const b = new T.Mesh(new T.SphereGeometry(.07, 12, 8), new T.MeshBasicMaterial({ color: 0xfff1c9 })); at(b, x, 2.72, -.2); root.add(b); }
  }
  function signMesh(text, col) {
    const tex = canvasTex(256, 64, (g, w, h) => { g.fillStyle = col; roundRect(g, 2, 2, w - 4, h - 4, 18); g.fill(); g.fillStyle = '#fff'; g.font = '700 30px "Baloo Bhaijaan 2", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(text, w / 2, h / 2 + 2); });
    return new T.Mesh(new T.PlaneGeometry(.8, .2), new T.MeshBasicMaterial({ map: tex, transparent: true }));
  }
  function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function labelSprite() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 96; const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace;
    const s = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthTest: false })); s.scale.set(.9, .34, 1); s.renderOrder = 10;
    s.userData.set = (txt, bg) => { const g = c.getContext('2d'); g.clearRect(0, 0, 256, 96); g.fillStyle = bg || '#3a2318'; roundRect(g, 6, 8, 244, 70, 30); g.fill(); g.beginPath(); g.moveTo(118, 76); g.lineTo(128, 92); g.lineTo(138, 76); g.fill(); g.fillStyle = '#fff'; g.font = '800 40px "Baloo Bhaijaan 2", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(txt, 128, 45); tex.needsUpdate = true; };
    return s;
  }

  /* ---------- food models ---------- */
  function tint(hex, k) { const c = new T.Color(hex); if (k > 0) c.lerp(new T.Color('#2a1408'), k); return '#' + c.getHexString(); }
  function itemMesh(it) {
    const g = new T.Group(); const burnt = it.f > 1 || it.b > 1; let h = .06;
    const bake = it.b ? .35 : 0, dark = burnt ? .75 : bake;
    switch (it.i) {
      case 'bread': { const m = rbox(.5, .085, .42, .035, tint('#f2c27a', dark)); g.add(m); const c = rbox(.42, .02, .34, .01, tint('#ffe7b8', dark)); at(c, 0, .07, 0); g.add(c); h = .09; break; }
      case 'cheese': { const m = rbox(.44, .045, .38, .015, tint('#ffd23f', it.b ? .15 : 0)); g.add(m); for (let k = 0; k < 3; k++) g.add(at(cyl(.035, .01, tint('#e8a800', dark), null, 10), -.12 + k * .11, .046, (k % 2 ? .07 : -.06))); h = .05; break; }
      case 'tomato':
        if (it.c) { for (let k = 0; k < 3; k++) { const d = cyl(.11, .03, tint('#ff4b3a', dark), null, 18); at(d, -.12 + k * .12, .015 + (k % 2) * .01, (k - 1) * .04); g.add(d); g.add(at(cyl(.07, .032, tint('#ff9a80', dark), null, 14), -.12 + k * .12, .017 + (k % 2) * .01, (k - 1) * .04)); } h = .045; }
        else { g.add(at(sph(.13, '#ff4b3a'), 0, .13, 0)); g.add(at(bx(.08, .02, .08, '#3dbb5a'), 0, .26, 0)); h = .26; }
        break;
      case 'lettuce':
        if (it.c) { for (let k = 0; k < 7; k++) { const s = bx(.16, .025, .07, k % 2 ? '#86d95e' : '#b6ec8a'); at(s, Math.cos(k * 2.1) * .12, .015 + k * .006, Math.sin(k * 2.1) * .1); s.rotation.y = k; g.add(s); } h = .06; }
        else { const l = sph(.2, '#86d95e'); l.scale.set(.2, .13, .2); at(l, 0, .1, 0); g.add(l); h = .2; }
        break;
      case 'cucumber':
        if (it.c) { for (let k = 0; k < 4; k++) { const d = cyl(.065, .025, '#3fae4a', null, 14); at(d, -.15 + k * .1, .015, (k % 2) * .05); g.add(d); g.add(at(cyl(.05, .027, '#cdf2b8', null, 12), -.15 + k * .1, .016, (k % 2) * .05)); } h = .035; }
        else { const c = cyl(.07, .42, '#3fae4a', null, 14); c.rotation.z = Math.PI / 2; at(c, 0, .07, 0); g.add(c); h = .14; }
        break;
      case 'potato':
        if (it.c) { const col = it.f ? tint('#ffcc4d', burnt ? .7 : 0) : '#fff0b8'; for (let k = 0; k < 9; k++) { const s = bx(.045, .045, .26, col); at(s, -.14 + (k % 5) * .07, .025 + Math.floor(k / 5) * .045, (k % 3 - 1) * .05); s.rotation.y = (k - 4) * .25; g.add(s); } h = .1; }
        else { const p = sph(.15, it.f ? tint('#d9a050', dark) : '#c9924f'); p.scale.set(.17, .12, .13); at(p, 0, .12, 0); g.add(p); h = .24; }
        break;
      case 'falafel': { const f = sph(.085, it.f ? tint('#9a5420', burnt ? .7 : 0) : '#a9b36a'); at(f, 0, .08, 0); g.add(f); h = .15; break; }
      case 'chicken': { const col = it.f ? tint('#d9862e', burnt ? .7 : 0) : '#ffb3a8'; const m = sph(.14, col); m.scale.set(.17, .11, .13); at(m, -.05, .1, 0); g.add(m); const b = cyl(.025, .2, '#fff6ea', null, 8); b.rotation.z = Math.PI / 2; at(b, .17, .08, 0); g.add(b); g.add(at(sph(.04, '#fff6ea'), .27, .08, 0)); h = .2; break; }
      case 'egg':
        if (it.f) { const w = cyl(.2, .02, tint('#ffffff', burnt ? .6 : 0), null, 20); w.scale.set(.2, .02, .17); at(w, 0, .01, 0); g.add(w); g.add(at(sph(.065, '#ffb020'), 0, .04, 0)); g.children[1].scale.y = .045; h = .05; }
        else { const e = sph(.1, it.k ? '#fff1d8' : '#fff4e0'); e.scale.set(.1, .13, .1); at(e, 0, .13, 0); g.add(e); h = .26; }
        break;
      case 'dough': { const d = cyl(.3, .06, tint('#f6dfb0', it.b ? (burnt ? .75 : .28) : 0), null, 26); at(d, 0, .03, 0); g.add(d); if (it.b) g.add(rx(at(new T.Mesh(new T.TorusGeometry(.29, .03, 8, 26), mat(tint('#d9963e', burnt ? .7 : 0))), 0, .055, 0), Math.PI / 2)); h = .065; break; }
      case 'zaatar': { const z = cyl(.25, .016, tint('#6d8f2c', it.b ? (burnt ? .7 : .2) : 0), null, 24); at(z, 0, .008, 0); g.add(z); for (let k = 0; k < 8; k++) g.add(at(sph(.012, '#fff3d6'), Math.cos(k * 2.4) * .16, .02, Math.sin(k * 2.4) * .15)); h = .02; break; }
      case 'chili': { const c = new T.Mesh(new T.ConeGeometry(.045, .26, 10), mat('#e8282a')); c.rotation.z = Math.PI / 2.4; at(c, 0, .05, 0); g.add(c); g.add(at(cyl(.015, .06, '#2e8b3a', null, 6), .13, .1, 0)); h = .06; break; }
      case 'tea': { for (let k = 0; k < 5; k++) { const l = sph(.06, '#4f9a3a'); l.scale.set(.06, .012, .035); at(l, Math.cos(k * 1.3) * .08, .01, Math.sin(k * 1.3) * .08); l.rotation.y = k; g.add(l); } h = .02; break; }
      case 'smeed':
        if (it.f) { const c = cyl(.075, .44, tint('#f7e6bf', burnt ? .6 : 0), null, 16); c.rotation.z = Math.PI / 2; at(c, 0, .075, 0); g.add(c); const c2 = cyl(.075, .44, tint('#f2dca8', burnt ? .6 : 0), null, 16); c2.rotation.z = Math.PI / 2; at(c2, 0, .075, .16); g.add(c2); h = .15; }
        else { const d = sph(.16, '#f3e1b0'); d.scale.set(.2, .1, .17); at(d, 0, .08, 0); g.add(d); h = .16; }
        break;
      case 'akkawi':
        if (it.f) { const m = cyl(.25, .03, '#fff3d0', null, 22); at(m, 0, .015, 0); g.add(m); h = .04; }
        else if (it.c) { for (let k = 0; k < 4; k++) g.add(at(rbox(.1, .08, .1, .015, '#fffaf0'), -.11 + (k % 2) * .2, .04, (k < 2 ? -.06 : .06))); h = .09; }
        else { g.add(at(rbox(.36, .12, .28, .025, '#fffaf0'), 0, .06, 0)); h = .13; }
        break;
      case 'ashta': { for (let k = 0; k < 4; k++) { const d = sph(.075, '#fffdf5'); d.scale.set(.075, .06, .075); at(d, Math.cos(k * 1.6) * .1, .045, Math.sin(k * 1.6) * .08); g.add(d); } h = .09; break; }
      case 'fustuq': { const n = it.c ? 14 : 5; for (let k = 0; k < n; k++) { const d = sph(it.c ? .022 : .045, k % 3 ? '#93c13e' : '#c4e27a'); at(d, Math.cos(k * 2.4) * (.04 + k * .011), .02, Math.sin(k * 2.4) * (.04 + k * .009)); g.add(d); } h = .04; break; }
      case 'qater': { const d = cyl(.27, .012, '#f0b13a', { transparent: true, opacity: .75 }, 24); at(d, 0, .006, 0); g.add(d); h = .02; break; }
      case 'ward': { for (let k = 0; k < 5; k++) { const d = sph(.035, k % 2 ? '#e8508a' : '#ff8fb8'); at(d, Math.cos(k * 1.3) * .09, .03, Math.sin(k * 1.3) * .07); g.add(d); } h = .05; break; }
      default: { const m = sph(.12, (FOOD.ING[it.i] || {}).col || '#ccc'); at(m, 0, .12, 0); g.add(m); h = .24; }
    }
    if (it.w && it.i !== 'bread') { /* glossy sparkle for washed food */ g.add(at(sph(.018, '#ffffff', { transparent: true, opacity: .9 }), .06, h * .8 + .02, .05)); }
    if (it.w && it.i === 'bread') { const s = sph(.2, '#7cc8ff', { transparent: true, opacity: .45 }); s.scale.set(.25, .02, .2); at(s, 0, h, 0); g.add(s); }
    if (it.c > 1) g.scale.y = .55;
    g.userData.h = h * (it.c > 1 ? .55 : 1);
    return g;
  }
  function plateMesh(kind) {
    const g = new T.Group();
    if (kind === 'bowl') {
      const b = new T.Mesh(new T.SphereGeometry(.3, 24, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat('#ff9ec4', { side: T.DoubleSide })); b.rotation.x = Math.PI; at(b, 0, .3, 0); g.add(b);
      g.add(rx(at(new T.Mesh(new T.TorusGeometry(.3, .022, 8, 28), mat('#ff7aa8')), 0, .3, 0), Math.PI / 2));
      const fill = cyl(.27, .02, '#fff3dc', null, 24); at(fill, 0, .05, 0); fill.visible = false; g.add(fill); g.userData.fill = fill;
    } else if (kind === 'drum') {
      g.add(at(cyl(.24, .22, '#ff5a3c', null, 24), 0, .11, 0)); g.add(at(cyl(.245, .02, '#fff4e6', null, 24), 0, .23, 0));
      for (let k = 0; k < 6; k++) { const s = bx(.01, .2, .01, '#ffd166'); const a = k / 6 * Math.PI * 2; at(s, Math.cos(a) * .245, .11, Math.sin(a) * .245); g.add(s); }
    } else {
      g.add(at(cyl(.32, .025, '#ffffff', null, 28), 0, .012, 0));
      g.add(rx(at(new T.Mesh(new T.TorusGeometry(.3, .02, 6, 28), mat('#ffe2cf')), 0, .03, 0), Math.PI / 2));
    }
    g.userData.kind = kind; g.userData.stack = new T.Group(); g.add(g.userData.stack);
    return g;
  }
  function bagMesh(i) {
    const g = new T.Group();
    if (i === 'milk') { g.add(at(bx(.14, .26, .14, '#ffffff'), 0, .13, 0)); g.add(at(bx(.145, .08, .145, '#7cb6ff'), 0, .12, 0)); g.add(at(cyl(.03, .05, '#5f86b0', null, 8), 0, .29, 0)); }
    else { g.add(at(rbox(.2, .26, .14, .03, i === 'sugar' ? '#fff8f0' : '#f5ecd8'), 0, 0, 0)); g.add(at(bx(.14, .06, .145, i === 'sugar' ? '#7cc8ff' : '#e0b05a'), 0, .14, 0)); }
    return g;
  }

  /* ---------- robot ---------- */
  function faceTex(r) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 160; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    r.face = { c, t, emote: '', blink: 0 }; drawFace(r, 'idle'); return t;
  }
  function drawFace(r, emote, blink) {
    const f = r.face; if (f.emote === emote && f.blink === !!blink) return; f.emote = emote; f.blink = !!blink;
    const g = f.c.getContext('2d'); g.clearRect(0, 0, 256, 160);
    g.fillStyle = '#20161f'; roundRect(g, 8, 8, 240, 144, 60); g.fill();
    const col = emote === 'sad' ? '#ff6b6b' : emote === 'wait' ? '#ffd166' : '#7ff5ff';
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 14; g.lineCap = 'round';
    const E = [[86, 74], [170, 74]];
    if (blink && emote !== 'happy') E.forEach(([x, y]) => { g.beginPath(); g.moveTo(x - 18, y); g.lineTo(x + 18, y); g.stroke(); });
    else if (emote === 'happy' || emote === 'win') E.forEach(([x, y]) => { g.beginPath(); g.arc(x, y + 10, 20, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); });
    else if (emote === 'sad') E.forEach(([x, y], k) => { g.beginPath(); g.moveTo(x - 16, y - 14); g.lineTo(x + 16, y + 14); g.moveTo(x + 16, y - 14); g.lineTo(x - 16, y + 14); g.stroke(); });
    else if (emote === 'focus') E.forEach(([x, y], k) => { g.beginPath(); g.moveTo(x - 18, y - (k ? -2 : 8)); g.lineTo(x + 18, y - (k ? 8 : -2)); g.stroke(); g.beginPath(); g.arc(x, y + 10, 10, 0, 7); g.fill(); });
    else if (emote === 'wait') { E.forEach(([x, y]) => { g.beginPath(); g.ellipse(x, y, 13, 17, 0, 0, 7); g.fill(); }); g.font = '900 34px sans-serif'; g.fillText('…', 112, 132); }
    else E.forEach(([x, y]) => { g.beginPath(); g.ellipse(x, y, 16, 21, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 6, y - 8, 5, 0, 7); g.fill(); g.fillStyle = col; });
    if (emote === 'win') { g.fillStyle = '#ff7aa8'; g.globalAlpha = .7; g.beginPath(); g.arc(50, 112, 16, 0, 7); g.arc(206, 112, 16, 0, 7); g.fill(); g.globalAlpha = 1; }
    if (emote === 'happy' || emote === 'win' || emote === 'idle') { g.strokeStyle = col; g.lineWidth = 8; g.beginPath(); g.arc(128, 104, 18, .2 * Math.PI, .8 * Math.PI); g.stroke(); }
    f.t.needsUpdate = true;
  }
  function makeRobot(i) {
    const col = RCOL[i % 3], r = { i, col, x: PLX[i] || 0, z: FRONT_Z, ry: 0, g: new T.Group(), anim: null, held: null, heldSig: '', emote: 'idle', blinkT: Math.random() * 3, bob: Math.random() * 6 };
    const g = r.g; scene.add(g); g.scale.setScalar(1.12);
    const base = cyl(.3, .1, '#3a2c38', null, 26); at(base, 0, .18, 0); g.add(base);
    const glow = new T.Mesh(new T.TorusGeometry(.27, .03, 8, 30), new T.MeshBasicMaterial({ color: new T.Color(col) })); glow.rotation.x = Math.PI / 2; at(glow, 0, .13, 0); g.add(glow);
    const up = new T.Group(); g.add(up); r.up = up;
    const body = rbox(.62, .62, .5, .16, '#fff8ef'); at(body, 0, .26, 0); up.add(body);
    const apron = rbox(.5, .44, .06, .03, col); at(apron, 0, .3, .23); up.add(apron);
    up.add(at(rbox(.18, .1, .03, .02, '#ffffff'), 0, .55, .265));
    const pack = rbox(.4, .36, .1, .04, col); at(pack, 0, .36, -.26); up.add(pack);
    [-.1, .1].forEach(x => up.add(at(sph(.035, '#fff3d6'), x, .6, -.31)));
    const bow = sph(.06, col); bow.scale.set(.1, .05, .04); at(bow, 0, .3, -.29); up.add(bow);
    const head = new T.Group(); at(head, 0, 1.08, 0); up.add(head); r.head = head;
    head.add(at(rbox(.68, .5, .52, .2, '#fff8ef'), 0, -.2, 0));
    head.add(at(rbox(.5, .3, .04, .1, '#f1e4d6'), 0, -.12, -.25));
    const face = new T.Mesh(new T.PlaneGeometry(.54, .34), new T.MeshBasicMaterial({ map: faceTex(r), transparent: true })); at(face, 0, .06, .265); head.add(face);
    // chef hat
    head.add(at(cyl(.24, .16, '#ffffff', null, 22), 0, .36, 0));
    [[-.13, .52, 0, .15], [.13, .52, 0, .15], [0, .56, .05, .16], [0, .52, -.1, .14]].forEach(([x, y, z, s]) => head.add(at(sph(s, '#ffffff'), x, y, z)));
    head.add(at(cyl(.245, .04, col, null, 22), 0, .3, 0));
    // arms
    r.arms = [-1, 1].map(s => {
      const sh = new T.Group(); at(sh, s * .36, .72, 0); up.add(sh);
      const a = cyl(.06, .34, '#e9ddd2', null, 10); at(a, 0, -.17, 0); sh.add(a);
      const hand = sph(.085, col); at(hand, 0, -.36, 0); sh.add(hand);
      const anchor = new T.Object3D(); at(anchor, 0, -.42, .05); sh.add(anchor);
      sh.rotation.x = -.35;
      return { sh, hand, anchor, s };
    });
    r.tool = new T.Group(); scene.add(r.tool);
    g.position.set(r.x, 0, r.z);
    return r;
  }

  /* ---------- level ---------- */
  let ingList = [];
  function load(L, S) {
    level = L;
    robots.forEach(r => { scene.remove(r.g); scene.remove(r.tool); if (r.held) scene.remove(r.held); });
    plates.forEach(p => root.remove(p)); customers.forEach(c => scene.remove(c.g)); Object.values(crates).forEach(c => root.remove(c.g));
    flyers.forEach(f => scene.remove(f.m)); flyers = []; fx.forEach(p => scene.remove(p.m)); fx = [];
    robots = []; plates = []; customers = []; crates = {};
    const n = L.robots || 1, kind = L.vessel === 'bowl' ? 'bowl' : L.vessel === 'beat' ? 'drum' : 'plate';
    for (let i = 0; i < n; i++) {
      robots.push(makeRobot(i));
      if (L.vessel !== 'pot') { const p = plateMesh(kind); at(p, PLX[i], .92, .4); root.add(p); plates.push(p); }
    }
    parts.stove.pan.visible = L.vessel !== 'pot'; parts.stove.pot.visible = L.vessel === 'pot'; parts.thermo.visible = L.vessel === 'pot';
    parts.shelfSign.visible = (L.tools || []).some(t => t === 'ps' || t === 'rv');
    // pantry crates for the ingredients this level can take
    ingList = [];
    (L.tools || []).forEach(t => { if (t.indexOf('t.') === 0) ingList.push(t.slice(2)); });
    ['bread', 'tomato', 'cheese', 'lettuce'].forEach(i => { if (ingList.length < 4 && ingList.indexOf(i) < 0) ingList.push(i); });
    ingList.slice(0, 10).forEach((ing, k) => {
      const row = k < 5 ? 0 : 1, x = -3.1 + (k % 5) * .36, y = row ? 1.78 : 1.2;
      const g = new T.Group(); at(g, x, y - .04, -1.82);
      g.add(at(rbox(.32, .14, .3, .03, '#e9b07a'), 0, 0, 0)); g.add(at(bx(.33, .03, .02, '#c98a52'), 0, .08, .15));
      const it = itemMesh(FOOD.item(ing)); it.scale.multiplyScalar(.62); at(it, 0, .12, 0); g.add(it);
      root.add(g); crates[ing] = { g, x };
    });
    // bowls: put the pour bags on the shelf
    if (L.vessel === 'bowl') ['flour', 'milk', 'sugar'].forEach((i, k) => { const b = bagMesh(i); at(b, -3.1 + k * .36, 1.78, -1.82); root.add(b); crates[i] = { g: b, x: -3.1 + k * .36 }; });
    sync(S, true);
  }
  // hard-sync visuals to the engine state (after reset / at the end of each tick)
  function sync(S, hard) {
    if (!level || !S) return;
    S.rs.forEach((sr, i) => {
      const r = robots[i]; if (!r) return;
      // held
      const sig = sr.held ? JSON.stringify(sr.held) : '';
      if (sig !== r.heldSig) { if (r.held) scene.remove(r.held); r.held = sr.held ? itemMesh(sr.held) : null; if (r.held) { r.held.scale.multiplyScalar(.8); scene.add(r.held); } r.heldSig = sig; r.hideHeld = false; }
      if (hard) { r.anim = null; r.x = PLX[i] || 0; r.z = FRONT_Z; r.ry = 0; setEmote(r, 'idle'); }
      // vessel
      if (level.vessel === 'pot') syncPot(sr.ves);
      else syncPlate(plates[i], sr.ves);
    });
    syncCustomers(S, hard);
    syncShelf(S);
  }
  function syncPlate(p, v) {
    if (!p) return; const st = p.userData.stack, sig = JSON.stringify(v);
    if (p.userData.sig === sig) return; p.userData.sig = sig;
    while (st.children.length) st.remove(st.children[0]);
    if (v.k === 'plate') { let y = .03; v.items.forEach(it => { const m = itemMesh(it); m.position.y = y; m.rotation.y = (st.children.length % 3 - 1) * .12; st.add(m); y += m.userData.h; }); }
    if (v.k === 'bowl') {
      const tot = Object.values(v.mix).reduce((a, b) => a + b, 0), f = p.userData.fill;
      f.visible = tot > 0; const hgt = clamp(tot / 24, 0.02, 1) * .24; f.scale.set(.18 + hgt * .45, Math.max(.01, hgt), .18 + hgt * .45); f.position.y = .06 + hgt / 2;
      f.material = mat(v.b ? '#e0a050' : v.st ? '#ffe2a8' : (v.mix.milk > (v.mix.flour || 0) ? '#fffaf0' : '#fff3dc'));
    }
  }
  function syncPot(v) {
    if (!v || v.k !== 'pot') return;
    const P = parts.stove, sig = JSON.stringify(v);
    if (P.sig === sig) return; P.sig = sig;
    const lv = clamp(v.water / 6, 0, 1); P.water.scale.set(.225, .02 + .26 * lv, .225); P.water.position.y = .07 + (.02 + .26 * lv) / 2;
    const c = new T.Color('#7cc8ff').lerp(new T.Color('#ff9a7a'), clamp((v.temp - 20) / 80, 0, 1)); P.water.material = mat('#' + c.getHexString(), { transparent: true, opacity: .85 });
    while (P.pot.children.length > 5) P.pot.remove(P.pot.children[P.pot.children.length - 1]);
    v.items.forEach((it, k) => { const m = itemMesh(it); m.scale.multiplyScalar(.7); at(m, -.06 + k * .1, .07 + .26 * lv - .05, 0); P.pot.add(m); });
    parts.thermo.userData.set(FOOD.AR(v.temp) + '°' + (v.temp >= v.bp ? ' يغلي' : ''), v.temp >= v.bp ? '#ff5a3c' : v.temp > 80 ? '#ff9a3d' : '#2b8fd6');
  }
  const CUSTC = ['#ffb3c7', '#9be3ff', '#ffe08a', '#b9f5a8', '#d6c4ff', '#ffc49b'];
  function makeCustomer(k) {
    const g = new T.Group(), col = CUSTC[k % CUSTC.length];
    const b = sph(.32, col); b.scale.set(.34, .4, .3); at(b, 0, .1, 0); g.add(b);
    [-1, 1].forEach(s => { g.add(at(sph(.055, '#ffffff'), s * .11, .2, .27)); g.add(at(sph(.03, '#2a1a20'), s * .11, .2, .31)); });
    const mouth = new T.Mesh(new T.TorusGeometry(.06, .015, 6, 12, Math.PI), mat('#2a1a20')); at(mouth, 0, .07, .3); mouth.rotation.z = Math.PI; g.add(mouth);
    if (k % 3 === 0) g.add(at(cyl(.2, .08, '#3a2318', null, 18), 0, .45, 0)); else if (k % 3 === 1) { const bw = sph(.07, '#ff5a3c'); bw.scale.set(.1, .06, .05); at(bw, .2, .42, 0); g.add(bw); }
    scene.add(g); return { g, k, x: 0, y: 0, tx: 0, ty: 0, hop: 0, mood: 0, gone: false };
  }
  function syncCustomers(S, hard) {
    const waiting = S.orders.filter(o => !o.served);
    // remove served
    customers.forEach(c => { if (!waiting.find(o => o.k === c.k) && !c.gone) { c.gone = true; c.hop = 1; c.mood = 1; } });
    waiting.slice(0, 3).forEach((o, j) => {
      let c = customers.find(c => c.k === o.k && !c.gone);
      if (!c) { c = makeCustomer(o.k); c.x = 3.6; c.y = 0; customers.push(c); }
      c.tx = [2.05, 1.6, 2.5][j]; c.ty = j ? -.08 : 0; c.tz = j ? -2.75 : -2.5; c.front = j === 0;
      if (hard) { c.x = c.tx; c.y = c.ty; }
    });
    customers.forEach(c => { if (!waiting.slice(0, 3).find(o => o.k === c.k) && !c.gone) { c.gone = true; c.hop = 0; } });
  }
  let shelfItems = [];
  function syncShelf(S) {
    const sig = JSON.stringify(S.shelf.map(x => x.item));
    if (sig === parts.shelfSig) return; parts.shelfSig = sig;
    shelfItems.forEach(m => root.remove(m)); shelfItems = [];
    S.shelf.forEach((x, k) => { const m = itemMesh(x.item); m.scale.multiplyScalar(.7); at(m, ST.shelf - .22 + k * .44, 1.13, -1.82); root.add(m); shelfItems.push(m); });
  }

  /* ---------- animation of one tick ---------- */
  function standFor(ev, r) {
    const a = ev.a, at = ev.at;
    if (a === 'take' || a === 'pour') { const c = crates[ev.node && ev.node.i]; return { x: c ? c.x : -2.6, z: BACK_Z, ry: Math.PI }; }
    if (a === 'pass' || a === 'recv') return { x: ST.shelf, z: BACK_Z, ry: Math.PI };
    if (a === 'bake') return { x: ST.oven, z: BACK_Z, ry: Math.PI };
    if (a === 'serve') return { x: ST.window, z: BACK_Z, ry: Math.PI };
    if (at === 'sink') return { x: ST.sink, z: FRONT_Z, ry: 0 };
    if (at === 'board') return { x: ST.board, z: FRONT_Z, ry: 0 };
    if (at === 'stove') return { x: ST.stove, z: FRONT_Z, ry: 0 };
    if (a === 'wait' && level && level.vessel === 'pot') return { x: ST.stove, z: FRONT_Z, ry: 0 };
    if (level && level.vessel === 'pot' && a === 'put') return { x: ST.stove, z: FRONT_Z, ry: 0 };
    return { x: PLX[r.i] || 0, z: FRONT_Z, ry: 0 };
  }
  // start animations for the events of the tick just computed (S = state after the tick)
  function play(S, evs, ms) {
    if (!level) return;
    const now = performance.now();
    for (const ev of evs) {
      const r = robots[ev.r];
      if (ev.a === 'fail') { if (r) setEmote(r, 'sad'); shake(.18); continue; }
      if (ev.a === 'win') { robots.forEach(r => setEmote(r, 'win')); confetti(); continue; }
      if (!r) continue;
      if (ev.a === 'done') { setEmote(r, 'happy'); continue; }
      if (ev.a === 'claim' || ev.a === 'cond') continue;
      const to = ev.a === 'block' ? Object.assign(standFor({ a: ev.node.t, at: ev.at, node: ev.node }, r), {}) : standFor(ev, r);
      if (ev.a === 'block') { r.anim = { k: 'block', t0: now, dur: ms, from: { x: r.x, z: r.z, ry: r.ry }, to: { x: lerp(r.x, to.x, .5), z: r.z, ry: r.ry } }; setEmote(r, 'wait'); continue; }
      const dur = ms * (ev.d || 1);
      r.anim = { k: ev.a, ev, t0: now, dur, mv: (Math.abs(to.x - r.x) + Math.abs(to.z - r.z) > .05 || Math.abs(to.ry - r.ry) > .1) ? Math.min(.45, 260 / dur * 1.6) : 0, from: { x: r.x, z: r.z, ry: r.ry }, to };
      setEmote(r, 'focus');
      startFx(r, ev, dur, now);
    }
  }
  function startFx(r, ev, dur, now) {
    const a = ev.a;
    if (a === 'put' && ev.item) { const tgt = level.vessel === 'pot' ? new T.Vector3(ST.stove, 1.2, .36) : plateTop(r.i); fly(itemMesh(ev.item), null, tgt, now + dur * .45, dur * .5, r); }
    if (a === 'bake') { parts.oven.until = now + dur; parts.oven.t0 = now; }
    if (a === 'serve') { const p = plates[r.i]; const ghost = plateMesh(level.vessel === 'bowl' ? 'bowl' : 'plate'); syncPlate(ghost, ev.got && ev.got.k === 'pot' ? { k: 'plate', items: ev.got.items } : ev.got || { k: 'plate', items: [] }); const from = p ? p.position.clone() : new T.Vector3(ST.stove, 1.05, .36); fly(ghost, from, new T.Vector3(ST.window, 1.25, -2.15), now + dur * .35, dur * .55, null, true); if (p) { p.userData.sig = null; p.userData.stack.clear(); p.scale.setScalar(.01); p.userData.pop = now + dur; } bellDing(); }
    if (a === 'pass' && ev.item) { fly(itemMesh(ev.item), null, new T.Vector3(ST.shelf, 1.15, -1.82), now + dur * .4, dur * .5, r); }
  }
  function plateTop(i) { const p = plates[i]; if (!p) return new T.Vector3(0, 1, .4); let y = .95; p.userData.stack.children.forEach(c => y += c.userData.h || .05); return new T.Vector3(p.position.x, y + .04, p.position.z); }
  function fly(m, from, to, t0, dur, r, remove) {
    if (!from) { from = new T.Vector3(); if (r) r.arms[1].anchor.getWorldPosition(from); }
    if (m.parent !== root) scene.add(m);
    m.position.copy(from); m.visible = false;
    flyers.push({ m, from: from.clone(), to: to.clone(), t0, dur, remove: true });
    if (r) r.hideHeld = true;
  }
  function bellDing() { const b = parts.bell; b.userData.ding = performance.now(); }

  /* ---------- particles ---------- */
  const DOT = new T.SphereGeometry(1, 8, 6);
  function puff(x, y, z, col, n, opt) {
    opt = opt || {};
    for (let k = 0; k < n; k++) {
      const m = new T.Mesh(opt.geo || DOT, new T.MeshBasicMaterial({ color: col, transparent: true, opacity: opt.op || .9 }));
      const s = (opt.s || .03) * (.6 + Math.random() * .8); m.scale.setScalar(s);
      m.position.set(x + (Math.random() - .5) * (opt.sp || .2), y, z + (Math.random() - .5) * (opt.sp || .2));
      scene.add(m);
      fx.push({ m, vx: (Math.random() - .5) * (opt.vx || .6), vy: (opt.vy || 1) * (.5 + Math.random()), vz: (Math.random() - .5) * (opt.vx || .6), g: opt.g != null ? opt.g : -2.5, life: opt.life || .8, t: 0, grow: opt.grow || 0, spin: opt.spin ? (Math.random() - .5) * 10 : 0 });
    }
  }
  const NOTE = {};
  function noteSprite(col) {
    if (!NOTE[col]) NOTE[col] = canvasTex(64, 64, (g) => { g.fillStyle = col; g.font = '900 52px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('♪', 32, 34); });
    const s = new T.Sprite(new T.SpriteMaterial({ map: NOTE[col], transparent: true, depthTest: false })); s.scale.set(.3, .3, 1); return s;
  }
  function note(x, y, z, col) { const s = noteSprite(col); s.position.set(x, y, z); scene.add(s); fx.push({ m: s, vx: (Math.random() - .5) * .4, vy: 1.1, vz: 0, g: 0, life: 1.1, t: 0, sprite: true }); }
  function confetti() {
    const cols = [0xff5a3c, 0xffb020, 0x22c39a, 0x3aa8ff, 0x8a62ff, 0xff5fa2];
    for (let k = 0; k < 70; k++) {
      const m = new T.Mesh(new T.PlaneGeometry(.07, .12), new T.MeshBasicMaterial({ color: cols[k % cols.length], side: T.DoubleSide, transparent: true }));
      m.position.set((Math.random() - .5) * 6, 3 + Math.random() * 1.5, -1 + Math.random() * 1.6); scene.add(m);
      fx.push({ m, vx: (Math.random() - .5) * 1.2, vy: -.4 - Math.random(), vz: 0, g: -.6, life: 3, t: 0, spin: 1, rx: Math.random() * 6, rz: Math.random() * 6 });
    }
  }
  let shakeA = 0;
  function shake(a) { shakeA = a; }
  function setEmote(r, e) { r.emote = e; }

  /* ---------- per-frame update ---------- */
  const tmp = new T.Vector3();
  function loop(t) {
    requestAnimationFrame(loop);
    if (!host || !R || document.hidden) return;
    const dt = Math.min(.05, (t - (lastT || t)) / 1000); lastT = t;
    const now = performance.now();
    robots.forEach(r => updRobot(r, now, dt));
    // flyers
    flyers = flyers.filter(f => {
      const k = (now - f.t0) / f.dur;
      if (k < 0) return true;
      f.m.visible = true;
      const e = ease(clamp(k, 0, 1));
      f.m.position.lerpVectors(f.from, f.to, e); f.m.position.y += Math.sin(e * Math.PI) * .5;
      if (k >= 1) { scene.remove(f.m); root.remove(f.m); return false; }
      return true;
    });
    // plates popping back after serving
    plates.forEach(p => { if (p.userData.pop) { const k = clamp((now - p.userData.pop) / 300, 0, 1); p.scale.setScalar(k < 1 ? .01 + 1.1 * ease(k) : 1); if (k >= 1) p.userData.pop = 0; } });
    // oven
    const O = parts.oven, baking = O.until && now < O.until;
    O.open = lerp(O.open, baking && (now - O.t0 < 300 || O.until - now < 300) ? 1 : 0, .2);
    O.door.rotation.x = O.open * 1.2;
    O.glow = lerp(O.glow, baking ? 1 : 0, .08); O.light.intensity = O.glow * 3.5;
    O.glass.material.color.setRGB(.23 + O.glow * .77, .14 + O.glow * .4, .09);
    if (baking && Math.random() < .15) puff(ST.oven + (Math.random() - .5) * .5, 1.55, -1.5, 0xffffff, 1, { s: .05, vy: .5, g: .3, life: 1.2, op: .5, grow: .08 });
    // stove flame
    const SV = parts.stove; SV.heat = lerp(SV.heat, SV.on && now < SV.on ? 1 : 0, .15); SV.flame.material.opacity = SV.heat * .9; SV.flame.scale.setScalar(1 + Math.sin(now / 60) * .06 * SV.heat);
    // bell
    const B = parts.bell; if (B.userData.ding) { const k = (now - B.userData.ding) / 400; B.scale.setScalar(1 + Math.sin(clamp(k, 0, 1) * Math.PI) * .3); if (k > 1) B.userData.ding = 0; }
    // customers
    customers = customers.filter(c => {
      if (c.gone) { c.x += dt * 2.2; c.hop = Math.max(0, c.hop - dt); if (c.x > 3.8) { scene.remove(c.g); return false; } }
      else { c.x = lerp(c.x, c.tx, .08); c.y = lerp(c.y, c.ty, .08); }
      const hop = c.mood ? Math.abs(Math.sin(now / 120)) * .25 * (c.hop > 0 ? 1 : .2) : Math.sin(now / 400 + c.k) * .02;
      c.g.position.set(c.x, 1.05 + c.y + hop, c.tz || -2.5);
      return true;
    });
    // particles
    fx = fx.filter(p => {
      p.t += dt; if (p.t >= p.life) { scene.remove(p.m); return false; }
      p.vy += p.g * dt; p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt;
      if (p.grow) p.m.scale.multiplyScalar(1 + p.grow);
      if (p.spin) { p.m.rotation.x += dt * 4; p.m.rotation.z += dt * 3; }
      if (p.m.material) p.m.material.opacity = Math.min(1, (p.life - p.t) / p.life * 1.5) * (p.sprite ? 1 : .9);
      return true;
    });
    updCam(now, dt);
    R.render(scene, cam);
  }
  function updRobot(r, now, dt) {
    r.bob += dt * 2.4;
    let pose = 'idle', k = 0, act = 0;
    const A = r.anim;
    if (A) {
      k = clamp((now - A.t0) / A.dur, 0, 1);
      const mv = A.mv || 0;
      if (k < mv || (!mv && A.k === 'block')) { const e = ease(mv ? k / mv : k); r.x = lerp(A.from.x, A.to.x, e); r.z = lerp(A.from.z, A.to.z, e); r.ry = lerp(A.from.ry, A.to.ry, e); pose = 'walk'; }
      else { r.x = A.to.x; r.z = A.to.z; r.ry = A.to.ry; act = mv < 1 ? (k - mv) / (1 - mv) : 1; pose = A.k; }
      if (k >= 1 && A.k !== 'block') { r.anim = null; if (r.emote === 'focus') r.emote = 'idle'; }
      else if (k >= 1) { r.anim = null; }
    }
    r.g.position.set(r.x, .2 + Math.sin(r.bob) * .025, r.z);
    r.g.rotation.y = r.ry;
    // arms
    const [L, Rr] = r.arms; let la = -.35, ra = -.35, lz = 0, rz = 0, head = 0;
    const sw = Math.sin(now / 70);
    switch (pose) {
      case 'walk': la = -.2 + sw * .2; ra = -.2 - sw * .2; break;
      case 'take': case 'recv': ra = -1.6 - Math.sin(act * Math.PI) * .7; break;
      case 'wash': la = ra = -1.1 + sw * .25; if (Math.random() < .5) puff(r.x, 1.25, .25, 0x7cc8ff, 1, { s: .025, vy: -.2, g: -4, life: .5, sp: .15 }); break;
      case 'chop': ra = -1.0 - Math.abs(Math.sin(act * Math.PI * 4)) * .7; la = -1.0; if (Math.random() < .3) puff(r.x, 1.0, .3, 0xffffff, 1, { s: .015, vy: .8, life: .3 }); break;
      case 'fry': ra = -1.15 + Math.sin(now / 50) * .15; la = -.6; SVon(now + 200); if (Math.random() < .4) puff(ST.stove + (Math.random() - .5) * .2, 1.1, .36, Math.random() < .5 ? 0xffb020 : 0xffffff, 1, { s: .018, vy: 1.2, life: .45, sp: .25 }); break;
      case 'put': ra = -1.3 - Math.sin(act * Math.PI) * .4; break;
      case 'bake': la = ra = -1.5 - Math.sin(act * Math.PI * 2) * .1; break;
      case 'serve': la = ra = -1.6 - Math.sin(act * Math.PI) * .5; break;
      case 'pour': ra = -1.4; rz = -Math.sin(act * Math.PI) * .9; if (act > .2 && act < .85 && Math.random() < .7) { const bowl = plates[r.i]; if (bowl) puff(bowl.position.x, 1.35, bowl.position.z, 0xfff6e6, 1, { s: .02, vy: -.5, g: -3, life: .4, sp: .06, vx: .05 }); } break;
      case 'stir': ra = -1.25; rz = Math.sin(now / 90) * .35; break;
      case 'heat': ra = -.9 + Math.sin(act * Math.PI) * .2; SVon(now + 250); if (Math.random() < .3) puff(ST.stove, 1.25, .36, 0xffffff, 1, { s: .05, vy: .6, g: .2, life: 1, op: .45, grow: .03 }); break;
      case 'wait': head = Math.sin(now / 200) * .2; la = -.5; ra = -.5; break;
      case 'pass': ra = -1.5 - Math.sin(act * Math.PI) * .5; break;
      case 'dm': la = ra = -1.0 - Math.abs(Math.sin(act * Math.PI * 2)) * .6; if (act > .4 && !r.noted) { r.noted = 1; note(r.x, 1.5, .3, '#ff5a3c'); ringFx(PLX[r.i], 1.15, .4, 0xff5a3c); } break;
      case 'tk': ra = -1.0 - Math.abs(Math.sin(act * Math.PI)) * .6; if (act > .4 && !r.noted) { r.noted = 1; note(ST.board, 1.4, .3, '#ffb020'); } break;
      case 'sh': ra = -1.2 + sw * .4; la = -1.2 - sw * .4; if (act > .3 && !r.noted) { r.noted = 1; note(r.x, 1.6, .2, '#22c39a'); } break;
      case 'rs': ra = -2.6; head = .1; break;
      case 'block': head = Math.sin(now / 150) * .15; break;
      default: la = -.35 + Math.sin(r.bob) * .05; ra = -.35 - Math.sin(r.bob) * .05;
        if (r.emote === 'win' || r.emote === 'happy') { ra = -2.6 + Math.sin(now / 120) * .3; }
    }
    if (pose !== 'dm' && pose !== 'tk' && pose !== 'sh') r.noted = 0;
    L.sh.rotation.x = lerp(L.sh.rotation.x, la, .3); Rr.sh.rotation.x = lerp(Rr.sh.rotation.x, ra, .3);
    L.sh.rotation.z = lerp(L.sh.rotation.z, lz, .3); Rr.sh.rotation.z = lerp(Rr.sh.rotation.z, rz, .3);
    r.head.rotation.y = lerp(r.head.rotation.y, head, .2);
    r.up.rotation.z = pose === 'walk' ? (r.anim ? Math.sign(r.anim.to.x - r.anim.from.x) * -.08 : 0) : 0;
    // held item follows the hand
    if (r.held) {
      r.held.visible = !r.hideHeld;
      Rr.anchor.getWorldPosition(tmp);
      if ((pose === 'chop' || pose === 'fry') && act > 0) {
        const sx = pose === 'chop' ? ST.board : ST.stove, sy = pose === 'chop' ? .97 : 1.04;
        const kk = act < .2 ? act / .2 : act > .85 ? (1 - act) / .15 : 1;
        tmp.set(lerp(tmp.x, sx, kk), lerp(tmp.y, sy, kk), lerp(tmp.z, .36, kk));
        if (pose === 'fry') tmp.y += Math.abs(Math.sin(now / 90)) * .06 * kk;
      }
      r.held.position.copy(tmp); r.held.position.y -= .05; r.held.rotation.y = r.ry;
    }
    // tool in hand (knife / whisk / bag)
    const tool = pose === 'chop' || pose === 'tk' ? 'knife' : pose === 'pour' ? 'bag:' + (r.anim && r.anim.ev && r.anim.ev.node && r.anim.ev.node.i) : pose === 'stir' || pose === 'sh' ? 'whisk' : '';
    if (tool !== r.toolK) {
      r.toolK = tool; r.tool.clear();
      if (tool === 'knife') { r.tool.add(at(bx(.26, .012, .06, '#e9eef2'), .13, 0, 0)); r.tool.add(at(bx(.1, .03, .04, '#5a3a28'), -.03, 0, 0)); }
      else if (tool === 'whisk') { r.tool.add(at(cyl(.015, .2, '#c9d6de', null, 6), 0, .1, 0)); const w = sph(.06, '#e9eef2'); w.scale.set(.05, .09, .05); at(w, 0, -.02, 0); r.tool.add(w); }
      else if (tool.indexOf('bag:') === 0) r.tool.add(bagMesh(tool.slice(4)));
      parts.knife.visible = !(tool === 'knife' && pose === 'chop');
    }
    if (tool) { Rr.anchor.getWorldPosition(tmp); r.tool.position.copy(tmp); r.tool.rotation.set(0, r.ry + (tool === 'knife' ? -Math.PI / 2 : 0), tool.indexOf('bag') === 0 ? Rr.sh.rotation.z * 1.6 + 1.2 * (pose === 'pour' ? 1 : 0) : 0); }
    // blink & face
    r.blinkT -= dt; let blink = false; if (r.blinkT < 0) { blink = true; if (r.blinkT < -.12) r.blinkT = 2 + Math.random() * 3; }
    drawFace(r, r.emote, blink);
  }
  function SVon(until) { parts.stove.on = until; }
  function ringFx(x, y, z, col) {
    const m = new T.Mesh(new T.TorusGeometry(.2, .015, 6, 30), new T.MeshBasicMaterial({ color: col, transparent: true }));
    m.rotation.x = Math.PI / 2; m.position.set(x, y, z); scene.add(m);
    fx.push({ m, vx: 0, vy: 0, vz: 0, g: 0, life: .5, t: 0, grow: .06 });
  }

  /* ---------- camera ---------- */
  function updCam(now, dt) {
    const portrait = W / H < 1.25;
    // fit: horizontal half-width that must be visible
    const half = mode === 'home' ? (portrait ? 2.7 : 3.8) : portrait ? (robots.length > 1 ? 3.45 : 2.75) : 3.55;
    const vfov = camS.fov * Math.PI / 180, hfov = 2 * Math.atan(Math.tan(vfov / 2) * cam.aspect);
    let dist = half / Math.tan(hfov / 2) * 1.06;
    dist = clamp(dist, 5.5, 22);
    let tx = 0;
    if (mode === 'play' && portrait && robots.length === 1) tx = clamp(robots[0].x * .5, -.8, .8);
    if (mode === 'home') { camS.orbit += dt * .12; }
    camS.tx = lerp(camS.tx, tx, .05);
    const ang = mode === 'home' ? Math.sin(camS.orbit) * .22 : 0;
    const ty = mode === 'home' ? 1.25 : 1.05, elev = .42;
    const cx = camS.tx + Math.sin(ang) * dist, cz = -.55 + Math.cos(ang) * dist * Math.cos(elev), cy = ty + dist * Math.sin(elev);
    cam.position.set(cx + (Math.random() - .5) * shakeA, cy + (Math.random() - .5) * shakeA, cz);
    shakeA *= .88;
    cam.lookAt(camS.tx, ty - .1, -.55);
  }
  function setMode(m) { mode = m; if (m === 'home') { robots.forEach(r => setEmote(r, 'happy')); } }
  // screen position (px, relative to host) of a robot's head — for speech bubbles
  function robotScreen(i) {
    const r = robots[i]; if (!r || !cam) return null;
    const v = new T.Vector3(r.x, 2.15, r.z).project(cam);
    return { x: (v.x + 1) / 2 * W, y: (1 - v.y) / 2 * H };
  }
  function idle() { robots.forEach(r => { r.anim = null; if (r.emote !== 'win') setEmote(r, 'idle'); }); }
  return { init, attach, resize, setPerf, load, sync, play, setMode, robotScreen, idle, confetti, shake, get ready() { return ready; }, get robots() { return robots; } };
})();
