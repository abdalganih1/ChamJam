// ===== Ebla archive hall: the circuit is a bronze-and-stone wall console =====
// Walls, floor and ceiling are drawn here; the console frame, colonnade, tablet racks, jars, lanterns and conduits
// are Blender models built by code (../models/08_ebla.gltf.json, see ../glbkit.js), fitted to each level's panel size.
// Room-local frame: floor y=0, panel on the back wall facing +z, panel centre (0, Hall.yc, 0).
const Hall = (function () {
  const H = { yc: 9 };
  let g = null;
  const lamps = [];
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function ashlar(w, h, base, joint, rows) {
    return canvasTex(w, h, (c) => {
      c.fillStyle = base; c.fillRect(0, 0, w, h);
      const rh = h / rows;
      for (let r = 0; r < rows; r++) {
        let x = (r % 2) * -rh * 0.9;
        while (x < w) {
          const bw = rh * rnd(1.3, 2.4);
          const l = rnd(-14, 14); c.fillStyle = `rgba(${l > 0 ? 255 : 60},${l > 0 ? 240 : 40},${l > 0 ? 210 : 20},${Math.abs(l) / 100})`;
          c.fillRect(x, r * rh, bw, rh);
          c.strokeStyle = joint; c.lineWidth = 3; c.strokeRect(x, r * rh, bw, rh);
          x += bw;
        }
      }
      for (let i = 0; i < w * h / 40; i++) { c.fillStyle = Math.random() < .5 ? 'rgba(90,64,34,.14)' : 'rgba(255,250,235,.12)'; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    });
  }
  function flags() {
    return canvasTex(256, 256, (c) => {
      c.fillStyle = '#4a4036'; c.fillRect(0, 0, 256, 256);
      const cells = [[0, 0, 128, 96], [128, 0, 128, 96], [0, 96, 80, 160], [80, 96, 176, 80], [80, 176, 100, 80], [180, 176, 76, 80]];
      cells.forEach(([x, y, w, h]) => { const l = rnd(-18, 18); c.fillStyle = `rgb(${120 + l},${104 + l},${84 + l})`; c.fillRect(x + 3, y + 3, w - 6, h - 6); });
      for (let i = 0; i < 1800; i++) { c.fillStyle = Math.random() < .5 ? 'rgba(0,0,0,.12)' : 'rgba(255,240,210,.07)'; c.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
    });
  }
  function woodTex() {
    return canvasTex(64, 256, (c) => {
      c.fillStyle = '#5b3a22'; c.fillRect(0, 0, 64, 256);
      for (let i = 0; i < 40; i++) { c.strokeStyle = `rgba(${Math.random() < .5 ? '30,16,6' : '140,96,60'},.35)`; c.lineWidth = rnd(1, 3); c.beginPath(); const x = rnd(0, 64); c.moveTo(x, 0); c.bezierCurveTo(x + rnd(-6, 6), 80, x + rnd(-6, 6), 170, x + rnd(-4, 4), 256); c.stroke(); }
    });
  }
  function box(w, h, d, m, x, y, z, par) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); (par || g).add(o); return o; }

  H.build = function () {
    g = new THREE.Group();
    const stoneT = ashlar(512, 512, '#cdb68e', 'rgba(88,64,36,.55)', 8); stoneT.wrapS = stoneT.wrapT = THREE.RepeatWrapping;
    const stone = (rx, ry) => { const t = stoneT.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return new THREE.MeshStandardMaterial({ map: t, color: '#b9a582', roughness: 0.92, metalness: 0, envMapIntensity: 0.25 }); };
    const fl = flags(); fl.wrapS = fl.wrapT = THREE.RepeatWrapping; fl.repeat.set(14, 14);
    const floorM = new THREE.MeshStandardMaterial({ map: fl, roughness: 0.85, envMapIntensity: 0.3 });
    const wood = woodTex(); wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
    const woodM = new THREE.MeshStandardMaterial({ map: wood, color: '#a07858', roughness: 0.75, envMapIntensity: 0.3 });
    const darkM = new THREE.MeshStandardMaterial({ color: '#2b211a', roughness: 0.9 });
    // floor, back wall, side walls, ceiling
    const fm = new THREE.Mesh(new THREE.PlaneGeometry(110, 110), floorM); fm.rotation.x = -Math.PI / 2; fm.position.set(0, 0, 50); g.add(fm);
    box(110, 46, 2, stone(9, 4), 0, 23, -2.2);
    [-1, 1].forEach(s => { const w = box(2, 46, 110, stone(9, 4), s * 54, 23, 50); w.rotation.y = 0; });
    box(110, 2, 110, darkM, 0, 46, 50);
    for (let z = 2; z < 100; z += 9) box(108, 1.6, 1.4, woodM, 0, 44.4, z);
    // colonnade, tablet racks, jars, lanterns, conduits, carved console frame: Blender models (loaded below)
    H._racks = []; H._jars = []; H._pipes = []; H._frame = null;
    loadModel('08_ebla').then(m => { if (!m) return; H._m = m;
      const col = new THREE.Group(); [-1, 1].forEach(s => { for (let i = 0; i < 3; i++) { const b = piece(m, 'Colonnade_Bay'); b.position.set(s * 34, 0, 8 + i * 15); col.add(b); } }); g.add(bake(col));
      const rack = bake(piece(m, 'Tablet_Rack')); [-1, 1].forEach(s => { const r = rack.clone(); r.userData.s = s; g.add(r); H._racks.push(r); });
      [[-1, 3, 0], [-1, 6.3, 1], [1, 3.5, 0.5]].forEach(([s, dz, k]) => { const j = piece(m, 'Ebla_Jar'); j.scale.setScalar(k ? 0.8 : 1); j.userData.p = [s, dz]; g.add(j); H._jars.push(j); });
      [-1, 1].forEach(s => { const L = piece(m, 'Ebla_Lantern'); const pl = new THREE.PointLight('#ffb46a', 55, 80, 1.3); L.add(pl); L.userData.pl = pl; L.userData.s = s; g.add(L); lamps.push(L); });
      const cd = find(m, 'Conduit'); [-1, 1].forEach(s => { const p = new THREE.Group(), k = cd.clone(true); k.position.x += 9; p.add(k); p.userData.s = s; g.add(p); H._pipes.push(p); });
      const fr = new THREE.Group(); ['Console_Frame', 'Console_Back'].forEach(n => { const k = piece(m, n); if (n === 'Console_Back') { k.position.z = 0.3; k.traverse(o => { if (o.material) { o.material = o.material.clone(); o.material.side = THREE.DoubleSide; o.material.color.multiplyScalar(0.35); } }); } fr.add(k); }); fr.userData.ros = piece(m, 'Console_Rosette'); g.add(fr, fr.userData.ros); H._frame = fr;
      H._plinth = piece(m, 'Console_Plinth'); H._step = piece(m, 'Console_Step'); g.add(H._plinth, H._step);
      if (H._pw) H.fitPanel(H._pw, H._ph);
    });
    // fill light on the console so it reads clearly
    const sp = new THREE.SpotLight('#ffe0b0', 18, 90, 0.6, 0.6, 1.1); sp.position.set(0, 26, 30); g.add(sp); g.add(sp.target); H._spot = sp;
    return g;
  };
  // fit the architecture around a panel of size pw x ph (room units)
  H.fitPanel = function (pw, ph) {
    const yc = Math.max(ph / 2 + 4.2, 9); H.yc = yc;
    H._pw = pw; H._ph = ph;
    const fw = pw + 3.2, fh = ph + 3.2;
    if (H._frame) { // the Blender frame was built around a 20 x 14 panel: stretch it to this one
      H._frame.position.set(0, yc, -1.4); H._frame.scale.set((fw + 4.8) / 28, fh / 17.2, 1);
      H._frame.userData.ros.position.set(0, yc + fh / 2 + fw * 0.2, -0.9);
      H._plinth.position.set(0, 0, 0); H._plinth.scale.set((fw + 4.8) / 28, Math.max(0.1, yc - fh / 2 - 1) / 1.6, 1);
      H._step.scale.set((fw + 8) / 31.2, 1, 1);
    }
    // racks, jars, lamps, pipes follow the panel size
    const side = fw / 2 + 2.4 + 7.5;
    H._racks.forEach((r, i) => { r.position.set(r.userData.s * side, 0, -0.4); });
    H._jars.forEach(j => j.position.set(j.userData.p[0] * (side + 7.5), 0, j.userData.p[1]));
    lamps.forEach(L => L.position.set(L.userData.s * (fw / 2 + 4), Math.min(yc + fh / 2 + 4, 40), 6));
    H._pipes.forEach(p => { p.position.set(p.userData.s * (pw / 2 - 1), 0, 0); p.scale.set(-p.userData.s, (yc - ph / 2) / 4.2, 1); });
    H._spot.target.position.set(0, yc, 0);
  };
  H.tick = function (t) { lamps.forEach((L, i) => { L.rotation.z = Math.sin(t * 0.9 + i) * 0.03; L.userData.pl.intensity = 55 + Math.sin(t * 7.3 + i * 2) * 1.5 + Math.sin(t * 13 + i); }); };
  return H;
})();
