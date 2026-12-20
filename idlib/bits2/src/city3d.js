// ===== 3D city (home screen + level map) =====
const City = (function () {
  const Cy = {};
  let scene, cam, island, time = 0, rect = { x: 0, y: 0, w: 1, h: 1 };
  const view = { ang: 0.35, el: 0.52, dist: 38, tAng: null, spin: 0.045, drag: 0, tx: 0, tz: 0, ttx: 0, ttz: 0 };
  const dist = [];    // per chapter {pos, buildings:[{mesh, mat, lit, t}], landmark}
  let pulses = [], flags = [], pts, ptsGeo, parts = [], cpuRings = [], clockTex = null, beam = null, tls = [];
  let rng = 7;
  const rnd = () => { rng = (rng * 16807) % 2147483647; return (rng - 1) / 2147483646; };
  const POS = [[0, 9.2], [8.8, 3.0], [5.4, -7.6], [-5.4, -7.6], [-8.8, 3.0]];

  function winTex(seed, col) {
    rng = seed;
    return canvasTex(64, 128, (g, w, h) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      for (let y = 6; y < h - 4; y += 12) for (let x = 6; x < w - 4; x += 12) { const r = rnd(); if (r < 0.62) { g.fillStyle = r < 0.12 ? '#ffffff' : (r < 0.4 ? col : '#ffd890'); g.globalAlpha = 0.55 + rnd() * 0.45; g.fillRect(x, y, 6, 7); } }
      g.globalAlpha = 1;
    });
  }
  Cy.init = function () {
    scene = new THREE.Scene();
    scene.background = new THREE.Color('#090c13');
    scene.fog = new THREE.Fog('#090c13', 55, 120);
    scene.environment = R3.env;
    cam = new THREE.PerspectiveCamera(36, 1, 0.1, 400);
    scene.add(new THREE.HemisphereLight('#e9d0a5', '#141b2c', 0.55));
    const moon = new THREE.DirectionalLight('#f4e8d3', 1.1); moon.position.set(-14, 26, 12); scene.add(moon);
    const rim = new THREE.DirectionalLight('#eb7f73', 0.5); rim.position.set(16, 8, -16); scene.add(rim);
    // stars
    const sg = new THREE.BufferGeometry(), sp = [];
    rng = 3;
    for (let i = 0; i < 900; i++) { const a = rnd() * Math.PI * 2, e = rnd() * 1.3 + 0.05, r = 150; sp.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r - 10, Math.sin(a) * Math.cos(e) * r); }
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: '#f5ebd9', size: 0.7, sizeAttenuation: true, transparent: true, opacity: 0.8, fog: false })));
    island = new THREE.Group(); scene.add(island);
    buildIsland();
    CHAPTERS.forEach((c, i) => buildDistrict(i));
    buildFillers();
    // particles
    ptsGeo = new THREE.BufferGeometry(); const N = 220;
    ptsGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    ptsGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    pts = new THREE.Points(ptsGeo, new THREE.PointsMaterial({ size: 0.5, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, map: glowTex(), toneMapped: false }));
    pts.frustumCulled = false; scene.add(pts);
    for (let i = 0; i < N; i++) parts.push({ life: 0 });
  };
  function buildIsland() {
    const R = 16;
    // top with circuit traces
    const tt = canvasTex(1024, 1024, (g, w, h) => {
      g.fillStyle = '#121929'; g.fillRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2, sc = w / (R * 2);
      g.strokeStyle = 'rgba(130,150,195,.18)'; g.lineWidth = 2;
      for (let r = 3; r < R; r += 2.2) { g.beginPath(); g.arc(cx, cy, r * sc, 0, 7); g.stroke(); }
      rng = 11; g.strokeStyle = 'rgba(250,170,65,.16)'; g.lineWidth = 3;
      for (let i = 0; i < 70; i++) { const a = rnd() * 7, r0 = 3 + rnd() * 10; let x = cx + Math.cos(a) * r0 * sc, y = cy + Math.sin(a) * r0 * sc; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { if (rnd() < .5) x += (rnd() - .5) * 120; else y += (rnd() - .5) * 120; g.lineTo(x, y); } g.stroke(); g.fillStyle = 'rgba(250,170,65,.35)'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
      // roads to districts
      g.strokeStyle = 'rgba(164,178,211,.35)'; g.lineWidth = 16;
      POS.forEach(([x, z]) => { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + x * sc, cy + z * sc); g.stroke(); });
      g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 2; g.setLineDash([14, 14]);
      POS.forEach(([x, z]) => { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + x * sc, cy + z * sc); g.stroke(); });
    });
    const top = new THREE.Mesh(new THREE.CircleGeometry(R, 96), new THREE.MeshStandardMaterial({ map: tt, metalness: 0.35, roughness: 0.55, emissive: '#ffffff', emissiveMap: tt, emissiveIntensity: 0.55 }));
    top.rotation.x = -Math.PI / 2; island.add(top);
    const side = new THREE.Mesh(new THREE.CylinderGeometry(R, R * 0.96, 1.4, 96, 1, true), new THREE.MeshStandardMaterial({ color: '#1b243b', metalness: 0.6, roughness: 0.35, side: THREE.DoubleSide }));
    side.position.y = -0.7; island.add(side);
    // underside crystal
    const under = new THREE.Mesh(new THREE.ConeGeometry(R * 0.96, 11, 9, 3), new THREE.MeshStandardMaterial({ color: '#161e30', metalness: 0.4, roughness: 0.5, flatShading: true, emissive: '#232f4d', emissiveIntensity: 0.4 }));
    under.rotation.x = Math.PI; under.position.y = -6.9; island.add(under);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.09, 8, 160), new THREE.MeshBasicMaterial({ color: new THREE.Color('#faaa41').multiplyScalar(1.6), toneMapped: false }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.02; island.add(ring);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(R * 0.97, 0.05, 8, 160), new THREE.MeshBasicMaterial({ color: new THREE.Color('#eb7f73').multiplyScalar(1.4), toneMapped: false }));
    ring2.rotation.x = Math.PI / 2; ring2.position.y = -1.4; island.add(ring2);
    const ug = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshBasicMaterial({ map: glowTex(), color: '#7a8fbf', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending }));
    ug.rotation.x = -Math.PI / 2; ug.position.y = -9; island.add(ug);
  }
  let filler = null;
  function buildFillers() {
    const wt = winTex(77, '#ecd7b2'); wt.wrapS = wt.wrapT = THREE.RepeatWrapping; wt.repeat.set(1, 2);
    const mat = new THREE.MeshStandardMaterial({ color: '#171f33', metalness: .5, roughness: .45, emissive: '#ffffff', emissiveMap: wt, emissiveIntensity: 0.18 });
    const spots = []; rng = 999;
    const centers = POS.concat([[0, 0]]);
    for (let tries = 0; tries < 2500 && spots.length < 110; tries++) {
      const a = rnd() * Math.PI * 2, r = 3.6 + Math.sqrt(rnd()) * 11.4, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (centers.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < 4.5)) continue;
      if (POS.some(([px, pz]) => { const L = Math.hypot(px, pz), t = Math.max(0, Math.min(1, (x * px + z * pz) / (L * L))); return Math.hypot(x - px * t, z - pz * t) < 1.0; })) continue;
      if (spots.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < 1.05)) continue;
      spots.push([x, z]);
    }
    filler = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, spots.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = V3(1, 1, 1);
    spots.forEach(([x, z], i) => { const edge = Math.hypot(x, z) / 15; const h = (0.5 + rnd() * 1.8) * (1.3 - edge * 0.7); sc.set(0.55 + rnd() * 0.35, h, 0.55 + rnd() * 0.35); q.setFromAxisAngle(V3(0, 1, 0), rnd() * 3); m.compose(V3(x, h / 2, z), q, sc); filler.setMatrixAt(i, m); });
    island.add(filler);
  }
  function plaza(col, r) {
    const g = new THREE.Group();
    const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.25, 48), new THREE.MeshStandardMaterial({ color: '#192238', metalness: .5, roughness: .4 }));
    p.position.y = 0.12; g.add(p);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.06, 8, 80), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(0.4), toneMapped: false }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.26; g.add(ring); g.userData.ring = ring;
    return g;
  }
  function buildDistrict(ci) {
    const ch = CHAPTERS[ci], n = CH_LEVELS[ci].length, col = ch.col;
    const core = ci === 5;
    const [px, pz] = core ? [0, 0] : POS[ci];
    const grp = new THREE.Group(); grp.position.set(px, 0, pz); island.add(grp);
    const pl = plaza(col, core ? 3.4 : 3.9); grp.add(pl);
    const d = { ci, grp, pos: V3(px, 0, pz), b: [], ring: pl.userData.ring, col, lm: [] };
    rng = 100 + ci * 31;
    const wt = winTex(200 + ci, col);
    for (let i = 0; i < n; i++) {
      let a, r;
      if (core) { a = i / n * Math.PI * 2 + 0.4; r = 2.4; }
      else { a = (i / n) * Math.PI * 2 + rnd() * 0.3; r = 2.0 + (i % 2) * 1.05; }
      const w = 0.7 + rnd() * 0.5, h = core ? 1.6 + rnd() * 1.2 : 0.9 + rnd() * 2.8, dd = 0.7 + rnd() * 0.5;
      const tex = wt.clone(); tex.needsUpdate = true; tex.repeat.set(Math.max(1, Math.round(w * 1.5)) / 1.5, h / 2.2); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      const mat = new THREE.MeshStandardMaterial({ color: '#1a243a', metalness: 0.5, roughness: 0.4, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.0, envMapIntensity: 0.7 });
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), mat);
      m.position.set(Math.cos(a) * r, h / 2 + 0.25, Math.sin(a) * r); m.rotation.y = rnd() * Math.PI;
      grp.add(m);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, 0.12, dd * 0.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(0.25), toneMapped: false }));
      cap.position.y = h / 2 + 0.06; m.add(cap);
      d.b.push({ m, mat, cap, h, lit: 0, tgt: 0 });
    }
    // landmarks
    const em = (c, i) => new THREE.MeshStandardMaterial({ color: new THREE.Color(c).multiplyScalar(0.2), emissive: c, emissiveIntensity: i == null ? 0.05 : i });
    if (ci === 0) {
      for (let k = 0; k < 4; k++) {
        const a = k / 4 * Math.PI * 2 + Math.PI / 4, r = 3.5;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.3, 8), new THREE.MeshStandardMaterial({ color: '#4a5f90', metalness: .8 })); pole.position.set(Math.cos(a) * r, 0.9, Math.sin(a) * r); grp.add(pole);
        const bm = em('#ffcf4a'); const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 10), bm); bulb.position.set(Math.cos(a) * r, 1.6, Math.sin(a) * r); grp.add(bulb); d.lm.push(bm);
      }
    } else if (ci === 1) {
      const geo = extrudeFlat((() => { const s = new THREE.Shape(); s.moveTo(-0.86, -0.72); s.lineTo(-0.12, -0.72); s.absarc(-0.12, 0, 0.72, -Math.PI / 2, Math.PI / 2, false); s.lineTo(-0.86, 0.72); s.closePath(); return s; })(), 0.3, 0.08);
      const m = em('#ffb68b'); const statue = new THREE.Mesh(geo, m); statue.scale.setScalar(1.5); statue.rotation.x = Math.PI / 2; statue.position.set(0, 2.0, 0); grp.add(statue); d.lm.push(m);
      const bub = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.08, 10, 24), m); bub.position.set(1.1, 2.0, 0.3); grp.add(bub);
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.7, 0.8, 6), new THREE.MeshStandardMaterial({ color: '#222e4b', metalness: .6 })); ped.position.y = 0.6; grp.add(ped);
      d.statue = statue;
    } else if (ci === 2) {
      for (let k = 0; k < 4; k++) {
        const a = k / 4 * Math.PI * 2, r = 1.2;
        const g2 = new THREE.Group(); g2.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); grp.add(g2);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.4, 8), new THREE.MeshStandardMaterial({ color: '#4a5f90', metalness: .8 })); pole.position.y = 0.95; g2.add(pole);
        const box = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.6, 0.22), new THREE.MeshStandardMaterial({ color: '#151d2f' })); box.position.y = 1.85; g2.add(box);
        const ms = ['#ff3448', '#ffc93a', '#3dff7a'].map((c, j) => { const mm = em(c); const b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), mm); b.position.set(0.12, 2.05 - j * 0.19, 0); g2.add(b); return mm; });
        g2.rotation.y = -a; tls.push({ ms, k });
      }
    } else if (ci === 3) {
      const m = new THREE.MeshStandardMaterial({ color: '#1d2841', metalness: .6, roughness: .3, emissive: '#ffcf4a', emissiveMap: wt, emissiveIntensity: 0 });
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.75, 5.2, 6), m); tw.position.y = 2.85; grp.add(tw); d.tower = m;
      const pm = em('#ffcf4a'); const plus1 = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 0.22), pm), plus2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.9, 0.22), pm);
      plus1.position.y = plus2.position.y = 6.1; grp.add(plus1, plus2); d.lm.push(pm); d.plus = [plus1, plus2];
    } else if (ci === 4) {
      const tw = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.6, 1.2), new THREE.MeshStandardMaterial({ color: '#1b253d', metalness: .5, roughness: .35 })); tw.position.y = 2.55; grp.add(tw);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.95, 1.4, 4), new THREE.MeshStandardMaterial({ color: '#263353', metalness: .5 })); roof.position.y = 5.55; roof.rotation.y = Math.PI / 4; grp.add(roof);
      clockTex = canvasTex(256, 256, (g) => drawClock(g, 0, false));
      const face = new THREE.MeshBasicMaterial({ map: clockTex, toneMapped: false });
      [[0, 0.61, 0], [Math.PI / 2, 0, 0.61], [Math.PI, -0.61, 0], [-Math.PI / 2, 0, -0.61]].forEach(([ry, x, z], k) => { const f = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.05), face); f.position.set(z, 4.1, x); f.rotation.y = ry; grp.add(f); });
      d.clock = true;
    } else if (ci === 5) {
      const base = new THREE.Mesh(extrudeFlat(roundRectShape(2.6, 2.6, 0.3), 0.6, 0.1), new THREE.MeshStandardMaterial({ color: '#182136', metalness: .7, roughness: .25 }));
      base.position.y = 0.25; grp.add(base);
      const legM = new THREE.MeshStandardMaterial({ color: '#f4e8d3', metalness: 1, roughness: .2 });
      for (let k = 0; k < 5; k++) [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([sx, sz]) => { const l = new THREE.Mesh(new THREE.BoxGeometry(sx ? 0.35 : 0.12, 0.08, sz ? 0.35 : 0.12), legM); l.position.set(sx ? sx * 1.42 : -1 + k * 0.5, 0.5, sz ? sz * 1.42 : -1 + k * 0.5); grp.add(l); });
      const sm = new THREE.MeshStandardMaterial({ color: '#283658', metalness: .8, roughness: .2, emissive: '#fcc782', emissiveIntensity: 0.05 });
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.7, 7, 8), sm); spire.position.y = 4.6; grp.add(spire); d.lm.push(sm);
      for (let k = 0; k < 4; k++) {
        const rm = new THREE.MeshBasicMaterial({ color: '#2b3b5f', toneMapped: false });
        const r = new THREE.Mesh(new THREE.TorusGeometry(0.9 - k * 0.13, 0.07, 8, 48), rm); r.rotation.x = Math.PI / 2; r.position.y = 2.2 + k * 1.3; grp.add(r); cpuRings.push(r);
      }
      beam = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.6, 60, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#ecd7b2', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      beam.position.y = 38; grp.add(beam);
    }
    // district glow
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), new THREE.MeshBasicMaterial({ map: glowTex(), color: col, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
    gl.rotation.x = -Math.PI / 2; gl.position.y = 0.3; grp.add(gl); d.glow = gl;
    dist[ci] = d;
    // street pulses (core -> district)
    if (!core) for (let k = 0; k < 3; k++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: col, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      s.scale.set(0.9, 0.9, 1); scene.add(s); pulses.push({ s, ci, t: k / 3 });
    }
  }
  function drawClock(g, n, on) {
    g.fillStyle = '#0a0d15'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = on ? '#ef998f' : '#2a385a'; g.lineWidth = 10; g.strokeRect(10, 10, 236, 236);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 120px JetBrains Mono, monospace';
    g.fillStyle = on ? '#ecd7b2' : '#232f4d'; g.shadowColor = '#eb7f73'; g.shadowBlur = on ? 24 : 0; g.fillText(on ? String(n).padStart(2, '0') : '--', 128, 136); g.shadowBlur = 0;
  }
  // progress: array of solved flags per LEVELS index
  Cy.update = function (solved, animate) {
    flags = solved.slice();
    if (filler) filler.material.emissiveIntensity = 0.16 + 0.9 * (solved.filter(Boolean).length / solved.length);
    CHAPTERS.forEach((c, ci) => {
      const d = dist[ci], lv = CH_LEVELS[ci];
      let cnt = 0;
      lv.forEach((L, k) => { const on = solved[L.i] ? 1 : 0; cnt += on; d.b[k].tgt = on; if (!animate) d.b[k].lit = on; });
      d.frac = cnt / lv.length; d.done = cnt === lv.length;
      d.ring.material.color.set(c.col).multiplyScalar(cnt ? 1.6 : 0.35);
    });
  };
  Cy.isDone = ci => dist[ci] && dist[ci].done;
  Cy.flash = function (ci, k) {
    const d = dist[ci]; if (!d) return; const b = d.b[k]; if (!b) return;
    b.lit = 0; b.tgt = 1; b.flash = 1.4;
    const p = new THREE.Vector3(); b.m.getWorldPosition(p);
    for (let i = 0; i < 46; i++) spawn(p.clone().add(V3(0, b.h / 2, 0)), d.col, 5);
    view.tAng = Math.atan2(d.pos.x, d.pos.z);
  };
  function spawn(pos, col, sp) {
    const q = parts.find(x => x.life <= 0); if (!q) return;
    const a = Math.random() * 7, u = Math.random() * 0.7 + 0.3;
    q.x = pos.x; q.y = pos.y; q.z = pos.z; q.vx = Math.cos(a) * u * sp; q.vz = Math.sin(a) * u * sp; q.vy = (Math.random() + 0.6) * sp; q.life = q.max = 0.8 + Math.random() * 0.7; q.c = new THREE.Color(col).multiplyScalar(2);
  }
  Cy.setRect = r => { rect = r; };
  Cy.frame = function (dt) {
    time += dt;
    if (view.tAng != null) { let da = view.tAng - view.ang; da = Math.atan2(Math.sin(da), Math.cos(da)); view.ang += da * Math.min(1, dt * 2.5); if (Math.abs(da) < 0.01) view.tAng = null; }
    else if (!view.drag) view.ang += view.spin * dt;
    // buildings
    dist.forEach((d, ci) => {
      d.b.forEach(b => {
        b.lit += (b.tgt - b.lit) * Math.min(1, dt * 3);
        const fl = b.flash ? (b.flash -= dt, Math.max(0, b.flash)) : 0;
        b.mat.emissiveIntensity = 0.07 + b.lit * 1.25 + fl * 1.5;
        b.cap.material.color.set(d.col).multiplyScalar(0.25 + b.lit * 1.6 + fl);
      });
      const f = d.frac || 0;
      d.glow.material.opacity = 0.05 + f * 0.25 + (d.done ? Math.sin(time * 2) * 0.05 : 0);
      d.lm.forEach(m => m.emissiveIntensity = d.done ? 2.2 + Math.sin(time * 3) * 0.3 : f * 1.2);
      if (d.statue) d.statue.rotation.z = Math.sin(time * 0.6) * 0.15;
      if (d.tower) d.tower.emissiveIntensity = f * 1.4;
      if (d.plus && d.done) d.plus.forEach(p => p.rotation.y = time);
    });
    // traffic lights cycle when signals district started
    const d2 = dist[2]; const tlOn = d2 && d2.frac > 0;
    const ph = Math.floor(time / 1.2) % 4;
    tls.forEach(t => { const p = (ph + t.k) % 4; const on = [p === 0 || p === 3, p === 2, p === 1]; t.ms.forEach((m, j) => m.emissiveIntensity = tlOn && on[j] ? 3 : 0.05); });
    // clock
    if (clockTex) { const d4 = dist[4]; const on = d4 && d4.frac > 0; const n = Math.floor(time) % 60; if (clockTex._n !== n || clockTex._on !== on) { clockTex._n = n; clockTex._on = on; drawClock(clockTex._g, n, on); clockTex.needsUpdate = true; } }
    // cpu rings show program output 1,3,7,15
    const d5 = dist[5]; const cpuOn = d5 && d5.done; const seq = [1, 3, 7, 15]; const v = seq[Math.floor(time / 0.7) % 4];
    cpuRings.forEach((r, k) => r.material.color.set(cpuOn ? ((v >> k) & 1 ? '#f2e4cc' : '#2b3b5f') : (d5 && d5.frac > (k + 1) / 5 ? '#657db5' : '#2b3b5f')).multiplyScalar(cpuOn && ((v >> k) & 1) ? 2.2 : 1));
    if (beam) beam.material.opacity = cpuOn ? 0.18 + Math.sin(time * 2) * 0.05 : 0;
    // street pulses
    pulses.forEach(p => {
      const d = dist[p.ci]; const on = d && d.frac > 0;
      p.t = (p.t + dt * 0.18) % 1; const [x, z] = POS[p.ci];
      p.s.position.set(x * p.t, 0.35, z * p.t); p.s.position.applyMatrix4(island.matrixWorld);
      p.s.material.opacity = on ? Math.sin(p.t * Math.PI) * 0.9 : 0;
    });
    // particles
    const pos = ptsGeo.attributes.position.array, cl = ptsGeo.attributes.color.array;
    parts.forEach((q, k) => {
      if (q.life > 0) { q.life -= dt; q.vy -= 5 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const f = Math.max(0, q.life / q.max); pos[k * 3] = q.x; pos[k * 3 + 1] = q.y; pos[k * 3 + 2] = q.z; cl[k * 3] = q.c.r * f; cl[k * 3 + 1] = q.c.g * f; cl[k * 3 + 2] = q.c.b * f; }
      else { cl[k * 3] = cl[k * 3 + 1] = cl[k * 3 + 2] = 0; pos[k * 3 + 1] = -99; }
    });
    ptsGeo.attributes.position.needsUpdate = true; ptsGeo.attributes.color.needsUpdate = true;
    island.position.y = Math.sin(time * 0.5) * 0.25;
    placeCam();
  };
  function placeCam() {
    const fw = R3.w, fh = R3.h; cam.aspect = fw / Math.max(1, fh);
    const ox = (rect.x + rect.w / 2) - fw / 2, oy = (rect.y + rect.h / 2) - fh / 2;
    cam.setViewOffset(fw, fh, -ox, -oy, fw, fh);
    // fit island (radius ~17) in rect
    const fitH = rect.h / fh, fitW = rect.w / fw;
    const tanV = Math.tan(cam.fov * Math.PI / 360);
    const needV = 15.5 / (tanV * fitH), needH = 18.5 / (tanV * cam.aspect * fitW);
    const dd = Math.max(needV, needH) * view.zoomK();
    const e = view.el, a = view.ang;
    cam.position.set(Math.sin(a) * Math.cos(e) * dd, Math.sin(e) * dd + 1.5, Math.cos(a) * Math.cos(e) * dd);
    cam.lookAt(0, 1.6, 0); cam.updateProjectionMatrix();
  }
  view.zoomK = () => (R3.w < R3.h ? 0.7 : 0.82);
  Cy.drag = function (dx) { view.ang -= dx * 0.006; view.tAng = null; };
  Cy.setDragging = v => { view.drag = v; };
  Cy.focus = ci => { const d = dist[ci]; if (d && ci !== 5) view.tAng = Math.atan2(d.pos.x, d.pos.z); };
  Cy.labelPos = function (ci) {
    const d = dist[ci]; if (!d) return null;
    const p = d.pos.clone(); p.y = ci === 5 ? 7.6 : 4.4; p.applyMatrix4(island.matrixWorld);
    const q = p.project(cam); return { x: (q.x + 1) / 2 * R3.w, y: (1 - q.y) / 2 * R3.h, vis: q.z < 1 };
  };
  Cy.render = function () { R3.render(scene, cam); };
  return Cy;
})();
