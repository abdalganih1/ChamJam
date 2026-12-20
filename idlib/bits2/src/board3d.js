// ===== 3D circuit board =====
const Board = (function () {
  const B = {};
  let hallG = null, scene, cam, root, compG, wireG, fxG, decoG, skyM = null;
  let C = null, L = null, W = 12, H = 8, EX = 0, port = false;
  const meshes = {}; // comp id -> rec
  const wires = {};  // "dst:i" -> rec
  const view = { tx: 0, tz: 0, dist: 20, fit: 20, el: 52 * Math.PI / 180, pitch: 7 * Math.PI / 180, yaw: -4 * Math.PI / 180, fly: null };
  const ray = new THREE.Raycaster(), plane = new THREE.Plane(V3(0, 1, 0), 0), tmpV = V3(0, 0, 0);
  let time = 0, D = 0.11, sched = [], labelEls = {}, tagEls = {}, rect = { x: 0, y: 0, w: 1, h: 1 };
  let tempWire = null, ghost = null, selId = null, selWire = null, hoverPin = null, shake = 0;
  const parts = []; // particles
  let pts, ptsGeo;
  const geoCache = {};
  B.labelsOn = true;

  // ---------- geometry for gates
  function gateShape(t) {
    const s = new THREE.Shape(), P = Math.PI;
    const and = (bx, cx) => { s.moveTo(bx, -0.72); s.lineTo(cx, -0.72); s.absarc(cx, 0, 0.72, -P / 2, P / 2, false); s.lineTo(bx, 0.72); s.closePath(); };
    const or = (bx, fx) => { s.moveTo(bx, 0.72); s.quadraticCurveTo(bx + 0.9, 0.72, fx, 0); s.quadraticCurveTo(bx + 0.9, -0.72, bx, -0.72); s.quadraticCurveTo(bx + 0.36, 0, bx, 0.72); };
    switch (t) {
      case 'AND': and(-0.8, 0.06); break;
      case 'NAND': and(-0.86, -0.12); break;
      case 'OR': or(-0.8, 0.86); break;
      case 'NOR': or(-0.84, 0.58); break;
      case 'XOR': or(-0.62, 0.88); break;
      case 'XNOR': or(-0.66, 0.6); break;
      case 'NOT': s.moveTo(-0.72, 0.64); s.lineTo(0.5, 0); s.lineTo(-0.72, -0.64); s.closePath(); break;
    }
    return s;
  }
  function xorArc() { const s = new THREE.Shape(); s.moveTo(-0.95, 0.72); s.quadraticCurveTo(-0.59, 0, -0.95, -0.72); s.lineTo(-0.84, -0.72); s.quadraticCurveTo(-0.48, 0, -0.84, 0.72); s.closePath(); return s; }
  const BUB = { NAND: 0.73, NOR: 0.72, XNOR: 0.74, NOT: 0.64 };
  function gateGeo(t) {
    if (geoCache[t]) return geoCache[t];
    const geos = [extrudeFlat(gateShape(t), 0.3, 0.07)];
    if (t === 'XOR' || t === 'XNOR') geos.push(extrudeFlat(xorArc(), 0.3, 0.05));
    return (geoCache[t] = geos);
  }
  function labelTex(txt, col, sub) {
    return canvasTex(256, 112, (g, w, h) => {
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = '800 54px JetBrains Mono, monospace'; g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 14;
      g.fillText(txt, w / 2, sub ? 42 : h / 2 + 2);
      if (sub) { g.shadowBlur = 0; g.font = '600 30px LalezarLocal, CairoLocal, sans-serif'; g.fillStyle = 'rgba(250,244,235,.85)'; g.direction = 'rtl'; g.fillText(sub, w / 2, 90); }
    });
  }
  function gateBadge(t, col) {
    const AN = { NOT: 'ليس', AND: 'و', OR: 'أو', NAND: 'ليس-و', NOR: 'ليس-أو', XOR: 'أو الحصرية', XNOR: 'تطابق' };
    return canvasTex(256, 112, (g, w, h) => {
      g.fillStyle = 'rgba(10,14,24,.88)'; g.beginPath(); g.roundRect ? g.roundRect(6, 8, w - 12, h - 16, 26) : g.rect(6, 8, w - 12, h - 16); g.fill();
      g.strokeStyle = col; g.lineWidth = 5; g.stroke();
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl';
      g.font = '400 50px LalezarLocal, CairoLocal, sans-serif'; g.fillStyle = col; g.fillText(AN[t] || t, w / 2 + 36, h / 2 + 4);
      g.direction = 'ltr'; g.font = '800 26px JetBrains Mono, monospace'; g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText(t, 50, h / 2 + 2);
    });
  }
  function flatLabel(tex, w, h, y) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
    m.rotation.x = -Math.PI / 2; const hold = new THREE.Group(); hold.add(m); hold.position.y = y; hold.userData.flat = true; if (port) hold.rotation.y = Math.PI / 2; return hold;
  }
  function stdMat(col, ei) {
    const c = new THREE.Color(col);
    return new THREE.MeshStandardMaterial({ color: c.clone().lerp(new THREE.Color('#121928'), 0.72), metalness: 0.45, roughness: 0.28, emissive: c, emissiveIntensity: ei == null ? 0.08 : ei, envMapIntensity: 0.9 });
  }

  // ---------- coords
  const wx = x => x - W / 2, wz = z => z - H / 2;
  function pinPos(g, side, i) { // grid coords
    const [w, d] = BL.foot(g), [ni, no] = BL.pinCount(g);
    if (side === 'in') return { x: g.x, z: g.z + (i + 0.5) * d / ni };
    return { x: g.x + w, z: g.z + (i + 0.5) * d / no };
  }
  function pinW(g, side, i) { const p = pinPos(g, side, i); return V3(wx(p.x), 0.24, wz(p.z)); }
  B.pinW = pinW;

  // ---------- scene
  B.init = function () {
    scene = new THREE.Scene();
    scene.background = new THREE.Color('#101521');
    scene.fog = new THREE.Fog('#101521', 40, 110);
    scene.environment = R3.env;
    cam = new THREE.PerspectiveCamera(38, 1, 0.1, 300);
    scene.add(new THREE.HemisphereLight('#ecd7b2', '#1e2942', 0.42));
    const key = new THREE.DirectionalLight('#fff1dc', 0.9); key.position.set(-10, 16, -8); scene.add(key);
    const rim = new THREE.DirectionalLight('#d4793b', 0.7); rim.position.set(10, 6, -12); scene.add(rim);
    root = new THREE.Group(); scene.add(root);
    hallG = Hall.build(); scene.add(hallG);
    // floating bits backdrop
    const bitG = new THREE.Group(); scene.add(bitG); B._bits = bitG;
    const t0 = labelTex('0', '#faaa41'), t1 = labelTex('1', '#eb7f73');
    for (let i = 0; i < 26; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: i % 2 ? t1 : t0, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }));
      sp.scale.set(2.2, 1, 1); sp.position.set((Math.random() - 0.5) * 70, -6 - Math.random() * 14, (Math.random() - 0.5) * 60); sp.userData.v = 0.4 + Math.random() * 0.8; bitG.add(sp);
    }
    // distant skyline ring
    const wt = canvasTex(64, 128, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let y = 6; y < h - 4; y += 12) for (let x = 6; x < w - 4; x += 12) { const r = Math.random(); if (r < 0.5) { g.fillStyle = r < 0.15 ? '#faaa41' : r < 0.25 ? '#eb7f73' : '#ffcf8a'; g.globalAlpha = 0.5 + Math.random() * 0.5; g.fillRect(x, y, 6, 7); } } });
    wt.wrapS = wt.wrapT = THREE.RepeatWrapping;
    const sky = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#131a2a', emissive: '#ffffff', emissiveMap: wt, emissiveIntensity: 0.6, roughness: 0.8 }), 90);
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = V3(1, 1, 1);
    for (let i = 0; i < 90; i++) { const a = i / 90 * Math.PI * 2 + Math.random() * 0.05, r = 74 + Math.random() * 16, h = 6 + Math.random() * 18; sc.set(2.5 + Math.random() * 3, h, 2.5 + Math.random() * 3); q.setFromAxisAngle(V3(0, 1, 0), -a); mtx.compose(V3(Math.cos(a) * r, h / 2 - 30, Math.sin(a) * r), q, sc); sky.setMatrixAt(i, mtx); }
    scene.add(sky); skyM = sky; sky.visible = false; bitG.visible = false;
    // particles
    ptsGeo = new THREE.BufferGeometry(); const N = 260;
    ptsGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    ptsGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    pts = new THREE.Points(ptsGeo, new THREE.PointsMaterial({ size: 0.22, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: glowTex(), toneMapped: false }));
    pts.frustumCulled = false; scene.add(pts);
    for (let i = 0; i < N; i++) parts.push({ life: 0 });
  };

  // ---------- load level
  B.load = function (level, circuit, size) {
    L = level; C = circuit; W = size.W; H = size.H;
    EX = (L.outs.some(o => o.k === 'seg') || (L.nums && L.nums.length) || L.mystery) ? 4 : 0;
    root.clear(); for (const k in meshes) delete meshes[k]; for (const k in wires) delete wires[k];
    clearLabels(); selId = null; selWire = null; tempWire = null; ghost = null; sched = [];
    compG = new THREE.Group(); wireG = new THREE.Group(); fxG = new THREE.Group(); decoG = new THREE.Group();
    root.add(compG, wireG, fxG, decoG);
    buildSlab();
    buildDecor();
    B.sync(true);
    B.fit(true);
    view.fly = { t: 0 };
  };
  // room axes in board frame: U = room up, N = toward viewer, R = right
  function axes() { return port ? { U: V3(-1, 0, 0), N: V3(0, 1, 0), R: V3(0, 0, -1) } : { U: V3(0, 0, -1), N: V3(0, 1, 0), R: V3(1, 0, 0) }; }
  function placeHall() {
    if (!hallG) return;
    const pw = port ? H + 1.4 : W + EX + 1.4, ph = port ? W + EX + 1.4 : H + 1.4;
    Hall.fitPanel(pw, ph);
    hallG.rotation.set(-Math.PI / 2, port ? Math.PI / 2 : 0, 0, 'YXZ'); hallG.updateMatrix();
    // room point (0, yc, 0) sits on the board centre
    const c = V3(0, Hall.yc, 0).applyEuler(hallG.rotation);
    hallG.position.set(EX / 2 - c.x, -c.y, -c.z);
  }
  function buildSlab() {
    const cc = new THREE.Color(L.col || '#faad48');
    const SW = W + EX + 1.4, SH = H + 1.4;
    // limestone ashlar frame (Aleppo / Dead Cities stone)
    const st = canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = '#d6c4a0'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 1600; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(120,92,52,.16)' : 'rgba(255,250,235,.22)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      g.strokeStyle = 'rgba(95,70,40,.55)'; g.lineWidth = 3;
      for (let y = 0, r = 0; y <= h; y += 64, r++) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let x = (r % 2) * 64; x <= w; x += 128) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 64); g.stroke(); } }
    });
    st.wrapS = st.wrapT = THREE.RepeatWrapping; st.repeat.set(SW / 4, SH / 4);
    const slab = new THREE.Mesh(extrudeFlat(roundRectShape(SW, SH, 0.25), 0.32, 0.08), new THREE.MeshStandardMaterial({ map: st, color: '#8f8068', metalness: 0, roughness: 0.9, envMapIntensity: 0.15 }));
    slab.position.set(EX / 2, -0.56, 0); root.add(slab);
    // inner floor: dark basalt tiles with a brass stud on every grid point
    const gt = canvasTex(128, 128, (g) => {
      const bg = g.createLinearGradient(0, 0, 128, 128); bg.addColorStop(0, '#3a3129'); bg.addColorStop(1, '#2c251f'); g.fillStyle = bg; g.fillRect(0, 0, 128, 128);
      for (let i = 0; i < 90; i++) { g.fillStyle = Math.random() < .5 ? 'rgba(0,0,0,.18)' : 'rgba(255,235,200,.06)'; g.fillRect(Math.random() * 128, Math.random() * 128, 2, 2); }
      g.strokeStyle = 'rgba(214,196,160,.4)'; g.lineWidth = 4; g.strokeRect(0, 0, 128, 128);
      const r = g.createRadialGradient(62, 62, 0, 64, 64, 8); r.addColorStop(0, 'rgba(255,225,170,.95)'); r.addColorStop(.6, 'rgba(212,121,59,.8)'); r.addColorStop(1, 'rgba(212,121,59,0)');
      g.fillStyle = r; g.fillRect(52, 52, 24, 24);
    });
    gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(W + EX + 1, H + 1); gt.anisotropy = 8;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(W + EX + 1, H + 1), new THREE.MeshStandardMaterial({ map: gt, metalness: 0, roughness: 0.95, envMapIntensity: 0.2, emissive: '#ffffff', emissiveMap: gt, emissiveIntensity: 0.07 }));
    top.rotation.x = -Math.PI / 2; top.position.set(EX / 2, 0.0, 0); root.add(top);
    // warm lantern pool in the middle
    const spot = new THREE.Mesh(new THREE.PlaneGeometry((W + EX) * 1.1, H * 1.3), new THREE.MeshBasicMaterial({ map: glowTex(), color: '#ffb060', transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending }));
    spot.rotation.x = -Math.PI / 2; spot.position.set(EX / 2, 0.003, 0); root.add(spot);
    // rails for inputs / outputs
    const rail = (x0, x1, col) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, H + 0.6), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.03, depthWrite: false, blending: THREE.AdditiveBlending })); m.rotation.x = -Math.PI / 2; m.position.set(wx((x0 + x1) / 2), 0.005, 0); root.add(m); const e = new THREE.Mesh(new THREE.PlaneGeometry(0.04, H + 0.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(0.6), transparent: true, opacity: 0.5, depthWrite: false })); e.rotation.x = -Math.PI / 2; e.position.set(wx(col === '#faaa41' ? x1 : x0), 0.006, 0); root.add(e); };
    rail(-0.3, 2.3, '#faaa41'); rail(W - 2.3, W + 0.3 + EX, '#ffcf4a');
    // copper inlay rim
    const rimM = new THREE.MeshStandardMaterial({ color: '#d4793b', metalness: 0.8, roughness: 0.35 });
    const rimG = new THREE.Group(), t = 0.05;
    [[SW - 1.2, t, 0, -SH / 2 + 0.06], [SW - 1.2, t, 0, SH / 2 - 0.06]].forEach(([w, d, x, z]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), rimM); m.position.set(x + EX / 2, -0.12, z); rimG.add(m); });
    [[-SW / 2 + 0.06], [SW / 2 - 0.06]].forEach(([x]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(t, 0.04, SH - 1.2), rimM); m.position.set(x + EX / 2, -0.12, 0); rimG.add(m); });
    root.add(rimG);
    // underglow
    const ug = new THREE.Mesh(new THREE.PlaneGeometry(SW * 1.5, SH * 1.6), new THREE.MeshBasicMaterial({ map: glowTex(), color: '#d4793b', transparent: true, opacity: 0.06, depthWrite: false, blending: THREE.AdditiveBlending }));
    ug.rotation.x = -Math.PI / 2; ug.position.set(EX / 2, -1.2, 0); root.add(ug);
  }

  // ---------- decor (7-seg, numbers, mystery box)
  let deco = [];
  function numTex(v, col, bits) {
    return canvasTex(256, 160, (g, w, h) => drawNum(g, w, h, v, col, bits));
  }
  function drawNum(g, w, h, v, col, bits) {
    g.clearRect(0, 0, w, h); g.fillStyle = '#0a0e17'; g.fillRect(0, 0, w, h);
    g.strokeStyle = col; g.globalAlpha = .5; g.lineWidth = 4; g.strokeRect(4, 4, w - 8, h - 8); g.globalAlpha = 1;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.shadowColor = col; g.shadowBlur = 18;
    g.font = '800 88px JetBrains Mono, monospace'; g.fillText(String(v), w / 2, bits ? 66 : h / 2 + 4);
    if (bits) { g.shadowBlur = 0; g.font = '700 26px JetBrains Mono, monospace'; g.fillStyle = 'rgba(248,240,227,.7)'; g.fillText(v.toString(2).padStart(bits, '0').split('').join(' '), w / 2, 130); }
  }
  function buildDecor() {
    deco = [];
    const x0 = W + 0.6;
    if (L.outs.some(o => o.k === 'seg')) {
      const grp = new THREE.Group(); const segs = {};
      const base = new THREE.Mesh(extrudeFlat(roundRectShape(2.6, 4.2, 0.3), 0.16, 0.06), new THREE.MeshStandardMaterial({ color: '#0e131f', metalness: .4, roughness: .5 }));
      grp.add(base);
      const S = { a: [0, -1.5, 1, 0], b: [0.62, -0.78, 0, 1], c: [0.62, 0.78, 0, 1], d: [0, 1.5, 1, 0], e: [-0.62, 0.78, 0, 1], f: [-0.62, -0.78, 0, 1], g: [0, 0, 1, 0] };
      for (const k in S) {
        const [x, z, hz] = S[k]; const m = new THREE.Mesh(new THREE.BoxGeometry(hz ? 1.0 : 0.22, 0.12, hz ? 0.22 : 1.2), new THREE.MeshStandardMaterial({ color: '#2a0d10', emissive: '#ff4a3a', emissiveIntensity: 0.05 }));
        m.position.set(x, 0.32, z); grp.add(m); segs[k] = m;
      }
      grp.position.set(wx(x0 + 1.6), 0, 0); decoG.add(grp);
      deco.push({ k: 'seg', segs });
    }
    (L.nums || []).forEach(nd => {
      const zs = nd.ids.map(id => { const g = C.comps.find(c => c.t === 'OUT' && c.key === id); return g ? g.z + 1 : H / 2; });
      const z = zs.reduce((s, v) => s + v, 0) / zs.length;
      const tex = numTex(0, '#ffcf4a', nd.ids.length);
      const grp = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.5, 1.5), new THREE.MeshStandardMaterial({ color: '#0e131f', metalness: .5, roughness: .4 }));
      box.position.y = 0.25; grp.add(box);
      const scr = flatLabel(tex, 2.2, 1.375, 0.52); grp.add(scr);
      grp.position.set(wx(x0 + 1.6), 0, wz(z)); decoG.add(grp);
      deco.push({ k: 'num', nd, tex, last: -1 });
    });
    if (L.mystery) {
      const grp = new THREE.Group();
      const box = new THREE.Mesh(extrudeFlat(roundRectShape(2.2, 2.2, 0.25), 1.1, 0.12), new THREE.MeshStandardMaterial({ color: '#0f1421', metalness: .6, roughness: .25, emissive: '#ff843c', emissiveIntensity: .15 }));
      grp.add(box);
      const q = flatLabel(labelTex('?', '#f1e1c6'), 1.6, 0.7, 1.37); grp.add(q);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 16), new THREE.MeshStandardMaterial({ color: '#221a10', emissive: '#ffcf4a', emissiveIntensity: 0.05 }));
      lamp.position.set(0, 1.75, 0); grp.add(lamp);
      const z = (C.comps.find(c => c.t === 'OUT') || { z: H / 2 - 1 }).z + 1;
      grp.position.set(wx(x0 + 1.6), 0, wz(z)); decoG.add(grp);
      deco.push({ k: 'myst', lamp, grp });
    }
  }
  function updDecor() {
    for (const d of deco) {
      if (d.k === 'seg') {
        L.outs.forEach(o => { if (o.k !== 'seg') return; const g = C.comps.find(c => c.t === 'OUT' && c.key === o.id); const on = g && dispOut(g); const m = d.segs[o.seg]; m.material.emissiveIntensity = on ? 2.6 : 0.05; });
      } else if (d.k === 'num') {
        let v = 0; d.nd.ids.forEach(id => { const g = C.comps.find(c => c.t === 'OUT' && c.key === id); v = v * 2 + (g ? dispOut(g) : 0); });
        if (v !== d.last) { d.last = v; drawNum(d.tex._g, 256, 160, v, '#ffcf4a', d.nd.ids.length); d.tex.needsUpdate = true; }
      } else if (d.k === 'myst') {
        const ins = L.ins.map(i => { const g = C.comps.find(c => c.t === 'IN' && c.key === i.id); return g ? g.out[0] : 0; });
        const v = L.f.apply(null, ins)[0];
        d.lamp.material.emissiveIntensity = v ? 3 : 0.05;
        d.grp.rotation.y = Math.sin(time * 0.8) * 0.06;
      }
    }
  }

  // ---------- components
  function dispOut(g) { const r = meshes[g.id]; return r ? (g.t === 'OUT' ? r.dv : r.dout[0]) : 0; }
  function buildComp(g) {
    const grp = new THREE.Group(), [w, d] = BL.foot(g);
    grp.position.set(wx(g.x + w / 2), 0, wz(g.z + d / 2));
    const rec = { g, grp, mats: [], pins: [], dout: g.out.slice(), dv: g.v || 0, kind: g.t };
    if (BL.P[g.t] && BL.P[g.t].gate) {
      const col = g.zero ? new THREE.Color('#ff3b30') : PCOL[g.t]; const m = stdMat(col, g.zero ? 0.9 : 0.1);
      for (const geo of gateGeo(g.t)) { const me = new THREE.Mesh(geo, m); grp.add(me); const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 35), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.55 })); grp.add(e); rec.edge = e; }
      if (BUB[g.t] != null) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.055, 10, 24), m); b.rotation.x = Math.PI / 2; b.position.set(BUB[g.t], 0.25, 0); grp.add(b); }
      rec.mats.push(m);
      grp.add(flatLabel(gateBadge(g.t, col), 1.5, 0.66, 0.95)); /* readable name badge above the gate: Arabic name + English */
    } else if (g.t === 'IN') buildIn(g, grp, rec);
    else if (g.t === 'OUT') buildOut(g, grp, rec);
    else buildChip(g, grp, rec, w, d);
    // pins
    const [ni, no] = BL.pinCount(g);
    const pinGeo = geoCache.pin || (geoCache.pin = new THREE.SphereGeometry(0.1, 14, 10));
    const busGeo = geoCache.pinb || (geoCache.pinb = new THREE.CylinderGeometry(0.15, 0.15, 0.12, 6));
    for (let i = 0; i < ni; i++) {
      const p = pinW(g, 'in', i), bus = BL.inWidth(g, i) > 1;
      const m = new THREE.Mesh(bus ? busGeo : pinGeo, new THREE.MeshStandardMaterial({ color: '#2b3b5f', emissive: bus ? '#ffb68b' : '#faaa41', emissiveIntensity: 0.15, metalness: .5, roughness: .3 }));
      m.position.set(p.x - grp.position.x, 0.24, p.z - grp.position.z); grp.add(m); rec.pins.push({ side: 'in', i, m });
    }
    for (let i = 0; i < no; i++) {
      const p = pinW(g, 'out', i), bus = BL.outWidth(g, i) > 1;
      const m = new THREE.Mesh(bus ? busGeo : pinGeo, new THREE.MeshStandardMaterial({ color: '#2b3b5f', emissive: bus ? '#ffb68b' : '#faaa41', emissiveIntensity: 0.3, metalness: .5, roughness: .3 }));
      m.position.set(p.x - grp.position.x, 0.24, p.z - grp.position.z); m.scale.setScalar(1.15); grp.add(m); rec.pins.push({ side: 'out', i, m });
    }
    compG.add(grp); meshes[g.id] = rec;
    if (g.t === 'IN' || g.t === 'OUT') makeLabel(g);
    applyVis(rec, true);
    return rec;
  }
  function buildIn(g, grp, rec) {
    const sc = (g.d || 2) / 2;
    const base = new THREE.Mesh(extrudeFlat(roundRectShape(1.6, 1.6 * sc, 0.32 * sc), 0.14, 0.06), new THREE.MeshStandardMaterial({ color: '#1b253d', metalness: .6, roughness: .3, envMapIntensity: 1 }));
    grp.add(base);
    const kind = (L.ins.find(d => d.id === g.key) || {}).k || (g.w > 1 ? 'dial' : g.clk ? 'clk' : 'sw');
    rec.inKind = kind;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.58 * sc, 0.035, 8, 40), new THREE.MeshBasicMaterial({ color: '#faaa41', toneMapped: false })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.27; grp.add(ring); rec.ring = ring;
    if (kind === 'dial') {
      const tex = numTex(0, '#f1e1c6', 4); rec.tex = tex; rec.texCol = '#f1e1c6';
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.3, 0.95), new THREE.MeshStandardMaterial({ color: '#0e131f', metalness: .5, roughness: .4 })); box.position.y = 0.4; grp.add(box);
      grp.add(flatLabel(tex, 1.2, 0.75, 0.56)); ring.material.color.set('#ffb68b');
    } else {
      const capCol = kind === 'clk' ? '#ef998f' : '#faaa41';
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.42 * sc, 0.47 * sc, 0.24, 36), new THREE.MeshStandardMaterial({ color: '#212d49', emissive: capCol, emissiveIntensity: 0.1, metalness: .3, roughness: .25 }));
      cap.position.y = 0.3; grp.add(cap); rec.cap = cap; rec.mats.push(cap.material); ring.material.color.set(capCol);
      if (kind === 'clk') { const hand = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.3), new THREE.MeshBasicMaterial({ color: '#ffffff' })); hand.position.set(0, 0.44, -0.1); grp.add(hand); rec.hand = hand; }
    }
  }
  function buildOut(g, grp, rec) {
    const def = L.outs.find(d => d.id === g.key) || { k: g.w > 1 ? 'num' : 'lamp' };
    const k = def.k || 'lamp', col = COLS[def.c] || (k === 'seg' ? '#ff4a3a' : COLS.def), sc = (g.d || 2) / 2;
    rec.outKind = k; rec.col = col;
    const pad = new THREE.Mesh(extrudeFlat(roundRectShape(1.7, 1.7 * sc, 0.3 * sc), 0.08, 0.04), new THREE.MeshStandardMaterial({ color: '#182136', metalness: .5, roughness: .4 }));
    grp.add(pad);
    const em = (c, h) => new THREE.MeshStandardMaterial({ color: new THREE.Color(c).multiplyScalar(0.18), emissive: c, emissiveIntensity: 0.04, roughness: .3, metalness: .1 });
    if (k === 'num') {
      const tex = numTex(0, '#ffcf4a', 4); rec.tex = tex; rec.texCol = '#ffcf4a';
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.4, 1.0), new THREE.MeshStandardMaterial({ color: '#0e131f', metalness: .5, roughness: .4 })); box.position.y = 0.3; grp.add(box);
      grp.add(flatLabel(tex, 1.4, 0.875, 0.51));
    } else if (k === 'house') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.75, 1.0), new THREE.MeshStandardMaterial({ color: '#222e4b', metalness: .2, roughness: .6 })); body.position.y = 0.45; grp.add(body);
      const roofS = new THREE.Shape(); roofS.moveTo(-0.66, 0); roofS.lineTo(0, 0.5); roofS.lineTo(0.66, 0); roofS.closePath();
      const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(roofS, { depth: 1.1, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: '#2e3f66', metalness: .3, roughness: .5 }));
      roof.position.set(0, 0.82, -0.55); grp.add(roof);
      const wm = em(col); rec.mats.push(wm);
      [[-0.25, 0.5, 0.51], [0.25, 0.5, 0.51]].forEach(([x, y, z]) => { const w1 = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.26), wm); w1.position.set(x, y, z); grp.add(w1); });
      [[0.56, 0.5, 0]].forEach(([x, y, z]) => { const w1 = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.26), wm); w1.position.set(x, y, z); w1.rotation.y = Math.PI / 2; grp.add(w1); });
      [[-0.56, 0.5, 0]].forEach(([x, y, z]) => { const w1 = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.26), wm); w1.position.set(x, y, z); w1.rotation.y = -Math.PI / 2; grp.add(w1); });
      const tw = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.3), wm); tw.position.set(0, 0.84, 0); tw.rotation.x = -Math.PI / 2; grp.add(tw);
      addGlow(grp, rec, col, 0.9, 2.4);
    } else if (k === 'door') {
      const fm = new THREE.MeshStandardMaterial({ color: '#2d3d63', metalness: .7, roughness: .25 });
      [[-0.62, 0.55, 0, 0.14, 1.1, 0.5], [0.62, 0.55, 0, 0.14, 1.1, 0.5], [0, 1.16, 0, 1.38, 0.14, 0.5]].forEach(([x, y, z, a, b, c]) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), fm); m.position.set(x, y, z); grp.add(m); });
      const pm = new THREE.MeshStandardMaterial({ color: '#36476f', metalness: .5, roughness: .3, emissive: col, emissiveIntensity: 0.05 }); rec.mats.push(pm);
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.0, 0.12), pm), r = new THREE.Mesh(new THREE.BoxGeometry(0.54, 1.0, 0.12), pm);
      l.position.set(-0.27, 0.52, 0); r.position.set(0.27, 0.52, 0); grp.add(l, r); rec.doors = [l, r];
      const inner = new THREE.Mesh(new THREE.PlaneGeometry(1.08, 1.0), em(col)); inner.position.set(0, 0.52, -0.1); grp.add(inner); rec.mats.push(inner.material);
      addGlow(grp, rec, col, 0.6, 2);
    } else if (k === 'siren') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 0.3, 28), new THREE.MeshStandardMaterial({ color: '#253353', metalness: .6, roughness: .3 })); base.position.y = 0.2; grp.add(base);
      const dm = em('#ff3448'); rec.mats.push(dm); rec.col = '#ff3448';
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.42, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), dm); dome.position.y = 0.35; grp.add(dome);
      const beam = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.4, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#ff3448', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      beam.rotation.z = Math.PI / 2; beam.position.set(1.2, 0, 0); const bh = new THREE.Group(); bh.position.y = 0.55; bh.add(beam); grp.add(bh); rec.beam = bh; rec.beamM = beam.material;
      addGlow(grp, rec, '#ff3448', 0.7, 2.6);
    } else if (k === 'tl') {
      const hm = new THREE.MeshStandardMaterial({ color: '#161e31', metalness: .6, roughness: .35 });
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.8, 0.8), hm); box.position.y = 0.45; grp.add(box);
      const bm = em(col); rec.mats.push(bm);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 16), bm); bulb.position.y = 0.9; grp.add(bulb);
      const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 24, 1, true, 0, Math.PI), hm); visor.position.y = 1.0; grp.add(visor);
      addGlow(grp, rec, col, 0.9, 2.2);
    } else if (k === 'seg') {
      const bm = em(col); rec.mats.push(bm);
      const bar = new THREE.Mesh(extrudeFlat(roundRectShape(1.1, 0.34, 0.12), 0.12, 0.04), bm); bar.position.y = 0.1; grp.add(bar);
    } else { // lamp
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.9 * sc, 10), new THREE.MeshStandardMaterial({ color: '#3a4d79', metalness: .8, roughness: .25 })); pole.position.y = 0.45 * sc; grp.add(pole);
      const bm = em(col); rec.mats.push(bm);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.33 * sc, 28, 18), bm); bulb.position.y = 1.0 * sc; grp.add(bulb);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * sc, 0.3 * sc, 0.1, 20), new THREE.MeshStandardMaterial({ color: '#3a4d79', metalness: .8, roughness: .25 })); cap.position.y = 1.32 * sc; grp.add(cap);
      addGlow(grp, rec, col, 1.0 * sc, 2.6 * sc);
    }
  }
  function addGlow(grp, rec, col, y, s) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: col, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.scale.set(s, s, 1); sp.position.y = y; grp.add(sp); rec.glow = sp;
    const disc = new THREE.Mesh(new THREE.PlaneGeometry(s * 1.2, s * 1.2), new THREE.MeshBasicMaterial({ map: glowTex(), color: col, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    disc.rotation.x = -Math.PI / 2; disc.position.y = 0.09; grp.add(disc); rec.disc = disc;
  }
  function chipTex(g, w, d) {
    const p = BL.P[g.t], S = 96, col = PCOL[g.t] || '#a5b3d3';
    return canvasTex(Math.round(w * S), Math.round(d * S), (c, cw, ch) => {
      c.fillStyle = '#121929'; c.fillRect(0, 0, cw, ch);
      const gr = c.createLinearGradient(0, 0, 0, ch); gr.addColorStop(0, 'rgba(255,255,255,.06)'); gr.addColorStop(1, 'rgba(0,0,0,.2)'); c.fillStyle = gr; c.fillRect(0, 0, cw, ch);
      c.strokeStyle = col; c.globalAlpha = .7; c.lineWidth = 3; c.strokeRect(6, 6, cw - 12, ch - 12); c.globalAlpha = 1;
      const txt = (s, x, y, font, fill, al) => { c.save(); c.translate(x, y); if (port) c.rotate(-Math.PI / 2); c.font = font; c.fillStyle = fill; c.textAlign = al || 'center'; c.textBaseline = 'middle'; c.fillText(s, 0, 0); c.restore(); };
      const short = PSHORT[g.t] || g.t;
      c.shadowColor = col; c.shadowBlur = 12;
      txt(short, cw / 2, ch / 2 - (port ? 0 : 14), '800 ' + (short.length > 3 ? 30 : 38) + 'px JetBrains Mono, monospace', col);
      c.shadowBlur = 0; c.direction = 'rtl';
      if (!port) txt(PNAME[g.t] || '', cw / 2, ch / 2 + 24, '600 20px LalezarLocal, sans-serif', 'rgba(250,244,235,.8)');
      c.direction = 'ltr';
      const ni = p.ins.length, no = p.outs.length;
      p.ins.forEach(([n, bw], i) => txt(n, port ? 22 : 12, (i + 0.5) * ch / ni, '700 18px JetBrains Mono, monospace', bw > 1 ? '#f1e1c6' : 'rgba(240,224,195,.9)', port ? 'center' : 'left'));
      p.outs.forEach(([n, bw], i) => txt(n, port ? cw - 22 : cw - 12, (i + 0.5) * ch / no, '700 18px JetBrains Mono, monospace', bw > 1 ? '#f1e1c6' : 'rgba(255,230,170,.95)', port ? 'center' : 'right'));
      if (p.clk != null) { const y = (p.clk + 0.5) * ch / ni; c.strokeStyle = '#ef998f'; c.lineWidth = 3; c.beginPath(); c.moveTo(6, y - 10); c.lineTo(20, y); c.lineTo(6, y + 10); c.stroke(); }
    });
  }
  function buildChip(g, grp, rec, w, d) {
    const col = PCOL[g.t] || '#a5b3d3';
    if (g.t === 'ONE') {
      const m = stdMat('#ffffff', 0.9);
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.4, 24), m); b.position.y = 0.2; grp.add(b); rec.mats.push(m); rec.alwaysOn = true;
      grp.add(flatLabel(labelTex('1', '#ffffff'), 0.7, 0.3, 0.42)); return;
    }
    if (g.t === 'SPLIT' || g.t === 'JOIN') {
      const s = new THREE.Shape(), a = g.t === 'SPLIT' ? 1 : -1;
      s.moveTo(-0.4 * a, -0.7); s.lineTo(0.4 * a, -1.8); s.lineTo(0.4 * a, 1.8); s.lineTo(-0.4 * a, 0.7); s.closePath();
      const m = stdMat(col, 0.15); const me = new THREE.Mesh(extrudeFlat(s, 0.26, 0.05), m); grp.add(me); rec.mats.push(m);
      grp.add(new THREE.LineSegments(new THREE.EdgesGeometry(me.geometry, 35), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: .6 })));
      return;
    }
    const m = new THREE.MeshStandardMaterial({ color: '#192237', metalness: .55, roughness: .3, emissive: col, emissiveIntensity: 0.04, envMapIntensity: 1 });
    const body = new THREE.Mesh(extrudeFlat(roundRectShape(w - 0.24, d - 0.16, 0.18), 0.34, 0.06), m); grp.add(body); rec.mats.push(m);
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(body.geometry, 35), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: .5 })); grp.add(e);
    const tex = chipTex(g, w - 0.4, d - 0.32); rec.chipTex = tex;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.4, d - 0.32), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    top.rotation.x = -Math.PI / 2; top.position.y = 0.47; grp.add(top);
    // legs
    const legM = new THREE.MeshStandardMaterial({ color: '#f4e8d3', metalness: 1, roughness: .2 });
    const lg = geoCache.leg || (geoCache.leg = new THREE.BoxGeometry(0.1, 0.06, 0.18));
    for (let i = 0; i < Math.ceil(w * 2); i++) [-1, 1].forEach(sd => { const l = new THREE.Mesh(lg, legM); l.position.set(-w / 2 + 0.3 + i * 0.5, 0.1, sd * (d / 2 - 0.02)); if (l.position.x < w / 2 - 0.2) grp.add(l); });
  }
  function makeLabel(g) {
    const host = document.getElementById('labels');
    const el = document.createElement('div'); el.className = 'iol ' + (g.t === 'IN' ? 'in' : 'out') + (g.w > 1 ? ' bus' : '');
    const d = (g.t === 'IN' ? L.ins : L.outs).find(x => x.id === g.key) || { n: g.lbl || '' };
    el.innerHTML = (d.ic ? '<span>' + d.ic + '</span>' : '') + '<span class="n">' + (d.n || g.lbl || '') + '</span><span class="v">0</span>';
    host.appendChild(el); labelEls[g.id] = { el, v: el.querySelector('.v'), n: el.querySelector('.n'), last: null };
  }
  function clearLabels() { document.getElementById('labels').innerHTML = ''; labelEls = {}; tagEls = {}; }
  B.clearLabels = clearLabels;

  // ---------- wires
  function wireCurve(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z, dist = Math.hypot(dx, dz);
    const back = dx < 0.6;
    const k = back ? 1.4 + Math.abs(dx) * 0.25 : Math.max(0.5, dx * 0.45);
    const lift = back ? 0.9 + dist * 0.06 : 0.12 + Math.min(1.2, dist * 0.05);
    return new THREE.CubicBezierCurve3(a.clone(), V3(a.x + k, a.y + lift, a.z), V3(b.x - k, b.y + lift, b.z), b.clone());
  }
  const WSH = {
    vertexShader: 'varying vec2 vUv; varying vec3 vN; void main(){ vUv=uv; vN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec2 vUv; varying vec3 vN; uniform float uA,uB,uP,uT,uLen,uSel,uOK; uniform vec3 uCol,uOff;
      void main(){ float on = vUv.x <= uP ? uB : uA;
        float t = fract(vUv.x*uLen*0.45 - uT*1.5); float pulse = smoothstep(0.0,0.06,t)*(1.0-smoothstep(0.06,0.3,t));
        float rim = 0.45 + 0.55*clamp(vN.y*0.5+0.6,0.0,1.0);
        vec3 c = mix(uOff*rim, uCol*(0.85+2.2*pulse), on);
        float fr = (1.0-smoothstep(0.0,0.05,abs(vUv.x-uP)))*step(uP,0.995)*step(0.005,uP);
        c += uCol*fr*2.5*max(uA,uB);
        c = mix(c, vec3(1.0,0.35,0.45)*1.6, uSel*0.55);
        gl_FragColor = vec4(c*uOK,1.0); }`
  };
  function wireMat(bus) {
    return new THREE.ShaderMaterial({
      uniforms: { uA: { value: 0 }, uB: { value: 0 }, uP: { value: 1 }, uT: { value: 0 }, uLen: { value: 4 }, uSel: { value: 0 }, uOK: { value: 1 },
        uCol: { value: new THREE.Color(bus ? '#ebd5af' : '#faaa41').multiplyScalar(bus ? 1.05 : 1.7) }, uOff: { value: new THREE.Color(bus ? '#2f4069' : '#273658') } }, vertexShader: WSH.vertexShader, fragmentShader: WSH.fragmentShader
    });
  }
  function buildWire(dst, i) {
    const s = dst.ins[i]; if (!s) return;
    const src = C.byId[s.c]; if (!src) return;
    const a = pinW(src, 'out', s.o), b = pinW(dst, 'in', i);
    const bus = BL.outWidth(src, s.o) > 1;
    const curve = wireCurve(a, b), len = curve.getLength();
    const geo = new THREE.TubeGeometry(curve, Math.max(20, Math.round(len * 7)), bus ? 0.085 : 0.05, 7, false);
    const key = dst.id + ':' + i, old = wires[key];
    const mat = old ? old.mat : wireMat(bus);
    mat.uniforms.uLen.value = len;
    const mesh = new THREE.Mesh(geo, mat); wireG.add(mesh);
    if (old) { wireG.remove(old.mesh); old.mesh.geometry.dispose(); }
    const v = src.out[s.o];
    const rec = old || { dv: v, bus };
    Object.assign(rec, { key, mesh, mat, curve, len, src: src.id, o: s.o, dst: dst.id, i, bus, sig: src.x + ',' + src.z + ',' + dst.x + ',' + dst.z + ',' + s.o });
    if (!old) { rec.dv = v; mat.uniforms.uA.value = mat.uniforms.uB.value = bus ? +(v !== 0) : v; }
    rec.pts = curve.getPoints(24);
    wires[key] = rec;
    if (bus) { if (!tagEls[key]) { const el = document.createElement('div'); el.className = 'wtag'; document.getElementById('labels').appendChild(el); tagEls[key] = el; } }
    return rec;
  }
  function removeWire(key) { const r = wires[key]; if (!r) return; wireG.remove(r.mesh); r.mesh.geometry.dispose(); r.mat.dispose(); delete wires[key]; if (tagEls[key]) { tagEls[key].remove(); delete tagEls[key]; } }

  // ---------- sync scene with circuit
  B.sync = function (full) {
    // comps
    const alive = {};
    for (const g of C.comps) {
      alive[g.id] = 1; let r = meshes[g.id];
      if (r && (r.px !== g.x || r.pz !== g.z)) { const [w, d] = BL.foot(g); r.grp.position.set(wx(g.x + w / 2), 0, wz(g.z + d / 2)); r.px = g.x; r.pz = g.z; }
      if (!r) { r = buildComp(g); r.px = g.x; r.pz = g.z; }
    }
    for (const id in meshes) if (!alive[id]) { compG.remove(meshes[id].grp); if (labelEls[id]) { labelEls[id].el.remove(); delete labelEls[id]; } delete meshes[id]; }
    // wires
    const wl = {};
    for (const g of C.comps) g.ins.forEach((s, i) => {
      if (!s) return; const key = g.id + ':' + i; wl[key] = 1; const src = C.byId[s.c];
      const sig = src ? src.x + ',' + src.z + ',' + g.x + ',' + g.z + ',' + s.o : '';
      const r = wires[key];
      if (!r || r.sig !== sig || r.src !== s.c) buildWire(g, i);
    });
    for (const k in wires) if (!wl[k]) removeWire(k);
  };

  // ---------- value animation
  function depthMap() {
    const dep = {};
    for (const g of C.comps) dep[g.id] = (g.t === 'IN' || (BL.P[g.t] && (BL.P[g.t].clk != null || g.t === 'ONE' || g.t === 'ROM'))) ? 0 : 1;
    for (let it = 0; it < 12; it++) {
      let ch = false;
      for (const g of C.comps) {
        if (dep[g.id] === 0 && g.t !== 'ROM') continue;
        let d = 0; g.ins.forEach(s => { if (s && dep[s.c] != null) d = Math.max(d, dep[s.c] + 1); });
        d = Math.min(d, 30); if (g.t === 'ROM') d = Math.max(1, d);
        if (d > dep[g.id]) { dep[g.id] = d; ch = true; }
      }
      if (!ch) break;
    }
    return dep;
  }
  // schedule visuals toward current circuit values
  B.flow = function (step) {
    const dd = step == null ? D : step, dep = depthMap(), now = time; let maxT = 0;
    sched = sched.filter(s => s.t > now && false); // drop pending, re-plan from current displayed
    for (const g of C.comps) {
      const r = meshes[g.id]; if (!r) continue;
      const t = now + dep[g.id] * dd;
      if (g.t === 'OUT') { if (r.dv !== (g.v || 0)) sched.push({ t, f: () => { r.dv = g.v || 0; applyVis(r); } }); }
      else if (r.dout.some((v, j) => v !== g.out[j])) { const vals = g.out.slice(); sched.push({ t, f: () => { r.dout = vals; applyVis(r); } }); }
      maxT = Math.max(maxT, dep[g.id] * dd);
    }
    for (const k in wires) {
      const w = wires[k], src = C.byId[w.src]; if (!src) continue;
      const v = src.out[w.o]; if (v === w.dv) continue;
      const t = now + dep[w.src] * dd;
      sched.push({ t, f: () => startSweep(w, v, dd) });
    }
    return maxT + dd;
  };
  function startSweep(w, v, dur) {
    const u = w.mat.uniforms; const on = w.bus ? +(v !== 0) : v;
    u.uA.value = u.uP.value >= 1 ? u.uB.value : u.uA.value; u.uB.value = on; u.uP.value = 0; w.sw = { t0: time, dur: Math.max(0.05, dur) }; w.dv = v;
  }
  B.snap = function () { // instantly show current values
    sched = [];
    for (const g of C.comps) { const r = meshes[g.id]; if (!r) continue; r.dout = g.out.slice(); r.dv = g.v || 0; applyVis(r); }
    for (const k in wires) { const w = wires[k], src = C.byId[w.src]; if (!src) continue; const v = src.out[w.o]; w.dv = v; const on = w.bus ? +(v !== 0) : v; const u = w.mat.uniforms; u.uA.value = u.uB.value = on; u.uP.value = 1; w.sw = null; }
  };
  function applyVis(r, init) {
    const g = r.g;
    if (r.alwaysOn) return;
    if (g.t === 'IN') {
      const v = r.dout[0];
      if (r.cap) { r.cap.material.emissiveIntensity = v ? 2.2 : 0.1; r.cap.position.y = v ? 0.36 : 0.26; }
      if (r.ring) r.ring.material.color.multiplyScalar(1); if (r.ring) r.ring.visible = !!v || r.inKind === 'dial';
      if (r.tex) { drawNum(r.tex._g, 256, 160, v, r.texCol, 4); r.tex.needsUpdate = true; }
      if (r.pins[0]) r.pins[0].m.material.emissiveIntensity = v ? 2.5 : 0.3;
      return;
    }
    if (g.t === 'OUT') {
      const v = r.dv, on = r.g.w > 1 ? v !== 0 : !!v;
      r.mats.forEach(m => m.emissiveIntensity = on ? (r.outKind === 'seg' ? 2.8 : 3.2) : 0.04);
      if (r.glow) r.glow.material.opacity = on ? 0.9 : 0;
      if (r.disc) r.disc.material.opacity = on ? 0.55 : 0;
      if (r.tex) { drawNum(r.tex._g, 256, 160, v, r.texCol, 4); r.tex.needsUpdate = true; }
      if (r.beamM) r.beamM.opacity = on ? 0.28 : 0;
      if (r.pins[0]) r.pins[0].m.material.emissiveIntensity = on ? 2 : 0.15;
      if (!init && on && r.outKind !== 'seg') burst(r.grp.position.clone().setY(1.1), r.col || '#ffcf4a', 10, 2.2);
      return;
    }
    const p = BL.P[g.t];
    const any = r.dout.some(v => v);
    r.mats.forEach(m => m.emissiveIntensity = p.gate ? (any ? 0.55 : 0.07) : (any ? 0.35 : 0.04)); /* gates glow softly so their shape stays visible */
    if (r.edge) r.edge.material.opacity = any ? 1 : 0.45;
    r.pins.forEach(pp => { if (pp.side === 'out') { const v = r.dout[pp.i]; pp.m.material.emissiveIntensity = v ? 2.6 : 0.3; } });
  }

  // ---------- effects
  function burst(pos, col, n, sp) {
    const c = new THREE.Color(col).multiplyScalar(2);
    for (let k = 0; k < n; k++) {
      const p = parts.find(q => q.life <= 0); if (!p) return;
      const a = Math.random() * Math.PI * 2, u = Math.random() * 0.8 + 0.2;
      p.x = pos.x; p.y = pos.y; p.z = pos.z; p.vx = Math.cos(a) * u * sp; p.vz = Math.sin(a) * u * sp; p.vy = (Math.random() * 1.5 + 0.5) * sp * 0.6;
      p.life = p.max = 0.5 + Math.random() * 0.5; p.c = c;
    }
  }
  B.burst = burst;
  B.spark = function (g, side, i, col) { const p = pinW(g, side, i); burst(p, col || '#f0e0c3', 16, 2.5); };
  B.celebrate = function () {
    shake = 0.5;
    for (const g of C.comps) if (g.t === 'OUT') { const r = meshes[g.id]; if (r) burst(r.grp.position.clone().setY(1), r.col || '#ffcf4a', 34, 4.5); }
    for (let i = 0; i < 6; i++) burst(V3(wx(Math.random() * W), 0.5, wz(Math.random() * H)), ['#faaa41', '#eb7f73', '#ffcf4a', '#6dff8e'][i % 4], 20, 3.5);
  };

  // ---------- camera
  function camDir() { const a = axes(), f = view.fly, k = f ? 1 - easeF(f.t) : 0, p = view.pitch + k * 0.16, y = view.yaw + k * 0.35; return a.N.clone().multiplyScalar(Math.cos(p) * Math.cos(y)).add(a.U.clone().multiplyScalar(Math.sin(p))).add(a.R.clone().multiplyScalar(Math.cos(p) * Math.sin(y))); }
  function easeF(t) { t = Math.min(1, t); return 1 - Math.pow(1 - t, 3); }
  function placeCam(sh) {
    const f = view.fly, dm = f ? 1 + (1 - easeF(f.t)) * 2.4 : 1;
    const t = V3(view.tx, 0, view.tz), d = camDir().multiplyScalar(view.dist * dm);
    cam.position.copy(t).add(d);
    if (sh) cam.position.add(V3((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh));
    cam.up.copy(axes().U); cam.lookAt(t); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    if (scene.fog) { scene.fog.near = view.dist * dm + 30; scene.fog.far = view.dist * dm + 150; }
    if (skyM) { const k = Math.max(0, Math.min(1, (64 - view.dist) / 18)); skyM.visible = k > 0.02; skyM.material.emissiveIntensity = 0.42 * k; }
  }
  function corners() { const xs = [wx(-0.6), wx(W + EX + 0.6)], zs = [wz(-0.6), wz(H + 0.6)], out = []; xs.forEach(x => zs.forEach(z => { out.push(V3(x, 0, z)); out.push(V3(x, 1.3, z)); })); return out; }
  function projBox() { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of corners()) { const q = p.clone().project(cam); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } return { x0, x1, y0, y1 }; }
  B.setRect = function (r) { rect = r; rAnim = null; };
  let rAnim = null;
  B.animRect = function (r) { rAnim = { from: Object.assign({}, rect), to: r, t: 0 }; };
  B.fit = function (reorient) {
    if (!cam) return;
    const cw = rect.w, ch = rect.h, fw = R3.w, fh = R3.h;
    applyViewport();
    if (reorient) {
      const bw = W + EX + 1.4, bh = H + 1.4;
      const sl = Math.min(cw / bw, ch / (bh * 0.9)), sp = Math.min(cw / bh, ch / (bw * 0.9));
      const np = sp > sl * 1.12;
      if (np !== port) { port = np; refreshOrient(); }
      placeHall();
      const ar = (W + EX) / H;
    }
    const m = 10 + Math.min(cw, ch) * (cw > ch * 1.25 ? 0.1 : 0.05), nx0 = (rect.x + m) / fw * 2 - 1, nx1 = (rect.x + cw - m) / fw * 2 - 1, nyt = 1 - (rect.y + m) / fh * 2, nyb = 1 - (rect.y + ch - m) / fh * 2;
    const ncx = (nx0 + nx1) / 2, ncy = (nyt + nyb) / 2;
    view.tx = wx((W + EX) / 2); view.tz = 0;
    const fly = view.fly; view.fly = null;
    for (let k = 0; k < 4; k++) {
      let lo = 3, hi = 240;
      for (let it = 0; it < 26; it++) { view.dist = (lo + hi) / 2; placeCam(); const b = projBox(); if (b.x0 < nx0 || b.x1 > nx1 || b.y0 < nyb || b.y1 > nyt) lo = view.dist; else hi = view.dist; }
      view.dist = hi; placeCam();
      const b = projBox(), cx = (b.x0 + b.x1) / 2 - ncx, cy = (b.y0 + b.y1) / 2 - ncy;
      const hh = view.dist * Math.tan(cam.fov * Math.PI / 360), hw = hh * cam.aspect;
      const a = axes(); view.tx += a.R.x * cx * hw + a.U.x * cy * hh; view.tz += a.R.z * cx * hw + a.U.z * cy * hh;
    }
    view.fit = view.dist; view.ftx = view.tx; view.ftz = view.tz; view.fly = fly; placeCam();
  };
  function applyViewport() {
    const fw = R3.w, fh = R3.h; cam.fov = 38; cam.aspect = fw / Math.max(1, fh);
    const ox = (rect.x + rect.w / 2) - fw / 2, oy = (rect.y + rect.h / 2) - fh / 2;
    cam.setViewOffset(fw, fh, -ox, -oy, fw, fh); cam.updateProjectionMatrix();
  }
  function refreshOrient() {
    // rebuild flat labels and chip textures for new orientation
    root && root.traverse(o => { if (o.userData && o.userData.flat) o.rotation.y = port ? Math.PI / 2 : 0; });
    for (const id in meshes) { const r = meshes[id]; if (r.chipTex) { const [w, d] = BL.foot(r.g); const nt = chipTex(r.g, w - 0.4, d - 0.32); r.grp.traverse(o => { if (o.material && o.material.map === r.chipTex) { o.material.map = nt; o.material.needsUpdate = true; } }); r.chipTex.dispose(); r.chipTex = nt; } }
  }
  B.isPort = () => port;
  B.intro = function () { view.fly = { t: 0 }; placeCam(); };
  B.zoom = function (f, sx, sy) {
    const before = sx != null ? boardPt(sx, sy) : null;
    view.dist = Math.max(view.fit * 0.3, Math.min(view.fit * 1.5, view.dist / f)); placeCam();
    if (before) { const after = boardPt(sx, sy); if (after) { view.tx += before.wx - after.wx; view.tz += before.wz - after.wz; clampT(); placeCam(); } }
  };
  B.pan = function (sx0, sy0, sx1, sy1) { const a = boardPt(sx0, sy0), b = boardPt(sx1, sy1); if (!a || !b) return; view.tx += a.wx - b.wx; view.tz += a.wz - b.wz; clampT(); placeCam(); };
  function clampT() { const mx = (W + EX) / 2 + 1, mz = H / 2 + 1; view.tx = Math.max(wx(0) - 1, Math.min(wx(W + EX) + 1, view.tx)); view.tz = Math.max(-mz, Math.min(mz, view.tz)); }
  B.resetView = function () { view.dist = view.fit; view.tx = view.ftx; view.tz = view.ftz; placeCam(); };
  B.zoomed = () => Math.abs(view.dist - view.fit) > 0.05 * view.fit || Math.abs(view.tx - view.ftx) > 0.3 || Math.abs(view.tz - view.ftz) > 0.3;

  // ---------- picking
  function ndc(sx, sy) { return new THREE.Vector2(sx / R3.w * 2 - 1, -(sy / R3.h) * 2 + 1); }
  function boardPt(sx, sy, y) {
    ray.setFromCamera(ndc(sx, sy), cam); plane.constant = -(y || 0);
    const p = ray.ray.intersectPlane(plane, tmpV); if (!p) return null;
    return { wx: p.x, wz: p.z, x: p.x + W / 2, z: p.z + H / 2 };
  }
  B.boardPt = boardPt;
  function toScreen(v) { const q = v.clone().project(cam); return { x: (q.x + 1) / 2 * R3.w, y: (1 - q.y) / 2 * R3.h, z: q.z }; }
  B.toScreen = toScreen;
  B.pinScreen = (g, side, i) => toScreen(pinW(g, side, i));
  B.pickPin = function (sx, sy, rad, filt) {
    let best = null, bd = rad * rad;
    for (const g of C.comps) {
      const [ni, no] = BL.pinCount(g);
      const test = (side, i) => { if (filt && !filt(g, side, i)) return; const s = toScreen(pinW(g, side, i)); const d = (s.x - sx) ** 2 + (s.y - sy) ** 2; if (d < bd) { bd = d; best = { g, side, i, s }; } };
      for (let i = 0; i < ni; i++) test('in', i); for (let i = 0; i < no; i++) test('out', i);
    }
    return best;
  };
  B.pickComp = function (sx, sy, mg) {
    const p = boardPt(sx, sy, 0.3); if (!p) return null;
    let hit = null, hd = 1e9; const m = mg == null ? 0.05 : mg;
    for (const g of C.comps) { const [w, d] = BL.foot(g); if (p.x >= g.x - m && p.x <= g.x + w + m && p.z >= g.z - m && p.z <= g.z + d + m) { const dd = (p.x - g.x - w / 2) ** 2 + (p.z - g.z - d / 2) ** 2; if (dd < hd) { hd = dd; hit = g; } } }
    return hit;
  };
  B.pickWire = function (sx, sy, rad) {
    let best = null, bd = rad;
    for (const k in wires) {
      const w = wires[k]; let prev = null;
      for (const p of w.pts) { const s = toScreen(p); if (prev) { const d = segDist(sx, sy, prev, s); if (d < bd) { bd = d; best = w; } } prev = s; }
    }
    return best;
  };
  function segDist(px, py, a, b) { const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy; let t = l ? ((px - a.x) * dx + (py - a.y) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(px - a.x - t * dx, py - a.y - t * dy); }

  // ---------- temp wire / ghost / selection
  B.tempWire = function (from, toW, snapPin) {
    if (tempWire) { wireG.remove(tempWire); tempWire.geometry.dispose(); tempWire = null; }
    if (!from) return;
    let a = pinW(from.g, from.side, from.i), b = toW;
    if (snapPin) b = pinW(snapPin.g, snapPin.side, snapPin.i);
    if (from.side === 'in') { const t = a; a = b; b = t; }
    const curve = wireCurve(a, b);
    const bus = from.side === 'out' ? BL.outWidth(from.g, from.i) > 1 : BL.inWidth(from.g, from.i) > 1;
    tempWire = new THREE.Mesh(new THREE.TubeGeometry(curve, 30, bus ? 0.085 : 0.055, 6, false), new THREE.MeshBasicMaterial({ color: new THREE.Color(snapPin ? '#f0e0c3' : (bus ? '#ebd5af' : '#faaa41')).multiplyScalar(snapPin ? 2.2 : 1.3), toneMapped: false, transparent: true, opacity: 0.9 }));
    wireG.add(tempWire);
  };
  B.ghost = function (t, gx, gz, ok) {
    if (ghost && ghost.userData.t !== t) { fxG.remove(ghost); ghost = null; }
    if (!t) { if (ghost) { fxG.remove(ghost); ghost = null; } return; }
    if (!ghost) {
      const fake = { id: -1, t, x: 0, z: 0, ins: [], out: [] }; const [ni, no] = BL.pinCount(fake); fake.ins = new Array(ni).fill(null); fake.out = new Array(no).fill(0);
      const keep = meshes[-1]; const rec = buildCompTmp(fake); ghost = rec.grp; ghost.userData.t = t; compG.remove(ghost); fxG.add(ghost);
      ghost.traverse(o => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.6; } });
    }
    const fake = { t }; const [w, d] = BL.foot(fake);
    ghost.position.set(wx(gx + w / 2), 0.15, wz(gz + d / 2));
    ghost.traverse(o => { if (o.material && o.material.emissive) { o.material.emissive.set(ok ? '#faaa41' : '#ff3448'); o.material.emissiveIntensity = ok ? 0.5 : 1.2; } });
  };
  function buildCompTmp(fake) { const r = buildComp(fake); delete meshes[fake.id]; return r; }
  B.select = function (id) {
    if (selId != null && meshes[selId]) meshes[selId].grp.scale.setScalar(1);
    selId = id;
  };
  B.selectWire = function (key) { for (const k in wires) wires[k].mat.uniforms.uSel.value = 0; selWire = key; if (key && wires[key]) wires[key].mat.uniforms.uSel.value = 1; };
  B.hover = function (p) { hoverPin = p; };
  B.compScreen = function (g) { const [w, d] = BL.foot(g); return toScreen(V3(wx(g.x + w / 2), 1.0, wz(g.z + d / 2))); };
  B.wireMid = function (key) { const w = wires[key]; return w ? toScreen(w.curve.getPoint(0.5)) : null; };
  B.setLevelCol = function (c) { if (L) L.col = c; };

  // ---------- per-frame
  B.frame = function (dt) {
    time += dt;
    if (view.fly) { view.fly.t += dt / 2.2; if (view.fly.t >= 1) view.fly = null; placeCam(); }
    Hall.tick(time);
    // schedules
    if (sched.length) { const now = time; const due = sched.filter(s => s.t <= now); if (due.length) { sched = sched.filter(s => s.t > now); due.forEach(s => s.f()); } }
    for (const k in wires) {
      const w = wires[k], u = w.mat.uniforms; u.uT.value = time;
      if (w.sw) { const p = (time - w.sw.t0) / w.sw.dur; u.uP.value = Math.min(1, p); if (p >= 1) { u.uA.value = u.uB.value; w.sw = null; } }
    }
    // selection pulse & hover
    for (const id in meshes) {
      const r = meshes[id];
      const sel = +id === selId; const target = sel ? 1.06 + Math.sin(time * 6) * 0.02 : 1;
      r.grp.scale.setScalar(r.grp.scale.x + (target - r.grp.scale.x) * 0.3);
      if (r.beam && r.dv) r.beam.rotation.y += dt * 5;
      if (r.doors) { const open = r.dv ? 1 : 0; r.op = (r.op || 0) + (open - (r.op || 0)) * Math.min(1, dt * 8); r.doors[0].position.x = -0.27 - r.op * 0.42; r.doors[1].position.x = 0.27 + r.op * 0.42; }
      if (r.hand) r.hand.rotation.y = -time * 2;
      r.pins.forEach(pp => { const hv = hoverPin && hoverPin.g.id === +id && hoverPin.side === pp.side && hoverPin.i === pp.i; const s = hv ? 1.9 + Math.sin(time * 10) * 0.2 : (pp.side === 'out' ? 1.15 : 1); pp.m.scale.setScalar(s); });
    }
    if (rAnim) { rAnim.t = Math.min(1, rAnim.t + dt / 0.32); const e = rAnim.t * rAnim.t * (3 - 2 * rAnim.t), f = rAnim.from, g2 = rAnim.to; rect = { x: f.x + (g2.x - f.x) * e, y: f.y + (g2.y - f.y) * e, w: f.w + (g2.w - f.w) * e, h: f.h + (g2.h - f.h) * e }; B.fit(false); if (rAnim.t >= 1) rAnim = null; }
    updDecor();
    // particles
    const pos = ptsGeo.attributes.position.array, col = ptsGeo.attributes.color.array;
    parts.forEach((p, k) => {
      if (p.life > 0) { p.life -= dt; { const U = axes().U; p.vx -= U.x * 6 * dt; p.vz -= U.z * 6 * dt; } p.x += p.vx * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.z += p.vz * dt; const f = Math.max(0, p.life / p.max); pos[k * 3] = p.x; pos[k * 3 + 1] = p.y; pos[k * 3 + 2] = p.z; col[k * 3] = p.c.r * f; col[k * 3 + 1] = p.c.g * f; col[k * 3 + 2] = p.c.b * f; }
      else { col[k * 3] = col[k * 3 + 1] = col[k * 3 + 2] = 0; pos[k * 3 + 1] = -50; }
    });
    ptsGeo.attributes.position.needsUpdate = true; ptsGeo.attributes.color.needsUpdate = true;
    B._bits.children.forEach(s => { s.position.y += s.userData.v * dt; if (s.position.y > 14) s.position.y = -18; });
    if (shake > 0) { shake = Math.max(0, shake - dt); placeCam(shake * 0.5); }
    updLabels();
  };
  function spreadLabels(boxes) {
    // labels on the same row slide sideways apart; if there is no room, stack them
    const lim = q => Math.max(q.w / 2 + 4, Math.min(R3.w - q.w / 2 - 4, q.x));
    for (const up of [true, false]) {
      const row = boxes.filter(q => q.up === up).sort((a, b) => a.x - b.x);
      for (let it = 0; it < 6; it++) {
        let moved = false;
        for (let i = 0; i + 1 < row.length; i++) {
          const a = row[i], b = row[i + 1]; if (Math.abs(a.y - b.y) > (a.h + b.h) / 2) continue;
          const ov = (a.w + b.w) / 2 + 3 - (b.x - a.x); if (ov <= 0) continue;
          a.x -= ov / 2; b.x += ov / 2; a.x = lim(a); b.x = lim(b); moved = true;
        }
        if (!moved) break;
      }
      const placed = [];
      for (const q of row) {
        for (let it = 0; it < 4; it++) { const o = placed.find(o => Math.abs(o.x - q.x) < (o.w + q.w) / 2 - 2 && Math.abs(o.y - q.y) < (o.h + q.h) / 2 - 2); if (!o) break; q.y = up ? o.y - (o.h + q.h) / 2 - 2 : o.y + (o.h + q.h) / 2 + 2; }
        placed.push(q);
      }
    }
    for (const q of boxes) q.le.el.style.transform = `translate(${q.x}px,${q.y}px) translate(-50%,${q.up ? '-100%' : '0'})`;
  }
  function updLabels() {
    if (!B.labelsOn) return;
    const boxes = [];
    for (const id in labelEls) {
      const le = labelEls[id], r = meshes[id]; if (!r) continue;
      const g = r.g, [w, d] = BL.foot(g);
      let p;
      if (g.t === 'IN') p = port ? V3(wx(g.x - 0.15), 0, wz(g.z + d / 2)) : V3(wx(g.x + w / 2), 0, wz(g.z - 0.1));
      else p = port ? V3(wx(g.x + w + 0.2), 0, wz(g.z + d / 2)) : V3(wx(g.x + w / 2), 0, wz(g.z + d + 0.1));
      const s = toScreen(p);
      const up = g.t === 'IN';
      if (!le.w || le.wt !== le.el.textContent.length) { le.w = le.el.offsetWidth; le.wt = le.el.textContent.length; }
      const hw = le.w / 2 + 4, sx = le.w ? Math.max(hw, Math.min(R3.w - hw, s.x)) : s.x;
      if (!le.h) le.h = le.el.offsetHeight;
      boxes.push({ le, x: sx, y: s.y, w: le.w || 0, h: le.h || 0, up });
      const v = g.t === 'IN' ? r.dout[0] : r.dv;
      const txt = String(v);
      if (le.last !== txt) { le.last = txt; le.v.textContent = txt; le.v.classList.toggle('on', g.w > 1 ? true : !!v); }
    }
    spreadLabels(boxes);
    for (const k in tagEls) {
      const w = wires[k]; if (!w) continue; const s = toScreen(w.curve.getPoint(0.5)); const el = tagEls[k];
      el.style.transform = `translate(${s.x}px,${s.y}px) translate(-50%,-50%)`; const t = String(w.dv); if (el.textContent !== t) el.textContent = t;
    }
  }
  B.markOut = function (key, state) { // 'good' | 'bad' | null
    for (const id in labelEls) { const r = meshes[id]; if (r && r.g.t === 'OUT' && r.g.key === key) { labelEls[id].el.classList.toggle('good', state === 'good'); labelEls[id].el.classList.toggle('bad', state === 'bad'); } }
  };
  B.render = function () { R3.render(scene, cam); };
  B.resize = function () { if (!cam) return; B.fit(true); };
  B.scene = () => scene; B.cam = () => cam;
  B.dims = () => ({ W, H });
  return B;
})();
