// ===== Ebla archive hall (code-built): the circuit is a bronze-and-stone wall console =====
// Room-local frame: floor y=0, panel on the back wall facing +z, panel centre (0, Hall.yc, 0).
const Hall = (function () {
  const H = { yc: 9 };
  let g = null, niche = null;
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
    const brass = new THREE.MeshStandardMaterial({ color: '#c08a45', metalness: 0.85, roughness: 0.35 });
    // floor, back wall, side walls, ceiling
    const fm = new THREE.Mesh(new THREE.PlaneGeometry(110, 110), floorM); fm.rotation.x = -Math.PI / 2; fm.position.set(0, 0, 50); g.add(fm);
    box(110, 46, 2, stone(9, 4), 0, 23, -2.2);
    [-1, 1].forEach(s => { const w = box(2, 46, 110, stone(9, 4), s * 54, 23, 50); w.rotation.y = 0; });
    box(110, 2, 110, darkM, 0, 46, 50);
    for (let z = 2; z < 100; z += 9) box(108, 1.6, 1.4, woodM, 0, 44.4, z);
    // pillars + pointed arches along both sides (an Ebla palace colonnade)
    const pilM = stone(1, 6);
    [-1, 1].forEach(s => {
      for (let i = 0; i < 4; i++) {
        const z = 8 + i * 15, x = s * 34;
        box(3.4, 1.2, 3.4, pilM, x, 0.6, z); box(2.6, 30, 2.6, pilM, x, 15.6, z); box(3.4, 1.4, 3.4, pilM, x, 31.4, z);
        if (i < 3) { // arch between pillars
          const sh = new THREE.Shape(); sh.moveTo(-7.5, 0); sh.lineTo(-7.5, 2); sh.absarc(0, 2, 7.5, Math.PI, 0, true); sh.lineTo(7.5, 0); sh.lineTo(9, 0); sh.lineTo(9, 12); sh.lineTo(-9, 12); sh.lineTo(-9, 0); sh.closePath();
          const ag = new THREE.ExtrudeGeometry(sh, { depth: 2.2, bevelEnabled: false, curveSegments: 18 }); const a = new THREE.Mesh(ag, pilM);
          a.rotation.y = Math.PI / 2; a.position.set(x - 1.1, 32.1, z + 7.5); g.add(a);
        }
      }
    });
    // clay-tablet shelves (the Ebla archive): instanced tablets on wooden racks
    const tabG = new THREE.BoxGeometry(0.5, 1.3, 0.22), tabM = new THREE.MeshStandardMaterial({ color: '#b07a4f', roughness: 0.95 });
    const tabs = new THREE.InstancedMesh(tabG, tabM, 900); let n = 0; const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
    H._racks = [];
    [-1, 1].forEach(s => {
      const rack = new THREE.Group(); g.add(rack); H._racks.push(rack);
      box(0.6, 24, 3, woodM, -5.2, 12, 0, rack); box(0.6, 24, 3, woodM, 5.2, 12, 0, rack);
      for (let k = 0; k < 6; k++) {
        const y = 1.5 + k * 4; box(11, 0.35, 3, woodM, 0, y, 0, rack);
        for (let x = -4.7; x < 4.7 && n < 900; x += rnd(0.36, 0.6)) {
          if (Math.random() < 0.12) continue;
          e.set(rnd(-0.12, 0.12), rnd(-0.2, 0.2), rnd(-0.25, 0.25)); q.setFromEuler(e);
          mt.compose(new THREE.Vector3(x, y + 0.82, rnd(-0.6, 0.6)), q, new THREE.Vector3(1, rnd(0.8, 1.15), 1));
          tabs.setMatrixAt(n, mt); col.setHSL(0.07 + rnd(-0.02, 0.02), 0.45, rnd(0.32, 0.5)); tabs.setColorAt(n, col); n++;
        }
      }
      rack.userData.s = s;
    });
    tabs.count = n; tabs.userData.racks = true; H._tabs = tabs; g.add(tabs);
    // jars on the floor
    const jarM = new THREE.MeshStandardMaterial({ color: '#9c5a35', roughness: 0.9 });
    const prof = []; for (let i = 0; i <= 12; i++) { const t = i / 12; prof.push(new THREE.Vector2(0.15 + Math.sin(t * Math.PI) * 1.4 * (1 - t * 0.35) + (t > 0.9 ? 0.25 : 0), t * 4.2)); }
    const jarG = new THREE.LatheGeometry(prof, 18);
    H._jars = [[-1, 3, 0], [-1, 6.3, 1], [1, 3.5, 0.5]].map(([s, dz, k]) => { const j = new THREE.Mesh(jarG, jarM); j.scale.setScalar(k ? 0.8 : 1); j.userData.p = [s, dz]; g.add(j); return j; });
    // hanging brass lanterns (warm light, like the press hall)
    const lampG = new THREE.Group();
    const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.6, 1.8, 8, 1, true), new THREE.MeshStandardMaterial({ color: '#7a5528', metalness: 0.8, roughness: 0.4, side: THREE.DoubleSide, wireframe: true }));
    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffc477', toneMapped: false }));
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.8, 8), brass); cap.position.y = 1.3;
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 12, 4), brass); chain.position.y = 7.6;
    lampG.add(cage, glow, cap, chain);
    [-1, 1].forEach(s => { const L = lampG.clone(); const pl = new THREE.PointLight('#ffb46a', 55, 80, 1.3); L.add(pl); L.userData.s = s; g.add(L); lamps.push(L); });
    // conduits: two copper pipes from the panel down into the floor (the AI wired the archive)
    H._pipes = [-1, 1].map(s => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1, 10), new THREE.MeshStandardMaterial({ color: '#8a4a26', metalness: 0.6, roughness: 0.55, envMapIntensity: 0.3 })); p.userData.s = s; g.add(p); return p; });
    // stepped stone plinth under the panel
    H._plinth = box(1, 1, 1, stone(4, 0.5), 0, 0, 0);
    H._step = box(1, 1, 1, stone(4, 0.3), 0, 0, 0);
    // fill light on the console so it reads clearly
    const sp = new THREE.SpotLight('#ffe0b0', 18, 90, 0.6, 0.6, 1.1); sp.position.set(0, 26, 30); g.add(sp); g.add(sp.target); H._spot = sp;
    return g;
  };
  // fit the architecture around a panel of size pw x ph (room units)
  H.fitPanel = function (pw, ph) {
    const yc = Math.max(ph / 2 + 4.2, 9); H.yc = yc;
    if (niche) { g.remove(niche); niche.traverse(o => o.geometry && o.geometry.dispose()); }
    niche = new THREE.Group(); g.add(niche);
    // carved basalt frame + pointed arch recess around the console
    const fw = pw + 3.2, fh = ph + 3.2;
    const sh = new THREE.Shape(); sh.moveTo(-fw / 2 - 2.4, -fh / 2 - 1); sh.lineTo(fw / 2 + 2.4, -fh / 2 - 1); sh.lineTo(fw / 2 + 2.4, fh / 2 + fw * 0.42 + 2); sh.lineTo(-fw / 2 - 2.4, fh / 2 + fw * 0.42 + 2); sh.closePath();
    const hole = new THREE.Path(); hole.moveTo(-fw / 2, -fh / 2); hole.lineTo(fw / 2, -fh / 2); hole.lineTo(fw / 2, fh / 2);
    hole.quadraticCurveTo(fw / 2, fh / 2 + fw * 0.3, 0, fh / 2 + fw * 0.42); hole.quadraticCurveTo(-fw / 2, fh / 2 + fw * 0.3, -fw / 2, fh / 2); hole.closePath(); sh.holes.push(hole);
    const fr = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 1.2, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.2, bevelSegments: 2, curveSegments: 20 }), new THREE.MeshStandardMaterial({ color: '#3b342e', roughness: 0.7, metalness: 0.1 }));
    fr.position.set(0, yc, -1.4); niche.add(fr);
    const back = new THREE.Mesh(new THREE.ShapeGeometry((() => { const s = new THREE.Shape(); s.moveTo(-fw / 2, -fh / 2); s.lineTo(fw / 2, -fh / 2); s.lineTo(fw / 2, fh / 2); s.quadraticCurveTo(fw / 2, fh / 2 + fw * 0.3, 0, fh / 2 + fw * 0.42); s.quadraticCurveTo(-fw / 2, fh / 2 + fw * 0.3, -fw / 2, fh / 2); s.closePath(); return s; })(), 20), new THREE.MeshStandardMaterial({ color: '#241c16', roughness: 0.95 }));
    back.position.set(0, yc, -1.15); niche.add(back);
    // copper rosette in the arch head
    const ros = new THREE.Mesh(new THREE.TorusGeometry(Math.min(2.2, fw * 0.1), 0.18, 8, 32), new THREE.MeshStandardMaterial({ color: '#d4793b', metalness: 0.85, roughness: 0.3, emissive: '#d4793b', emissiveIntensity: 0.12 }));
    ros.position.set(0, yc + fh / 2 + fw * 0.2, -0.9); niche.add(ros);
    // racks, jars, lamps, pipes follow the panel size
    const side = fw / 2 + 2.4 + 7.5;
    H._racks.forEach((r, i) => { r.position.set(r.userData.s * side, 0, -0.4); });
    const mt = new THREE.Matrix4(), off = new THREE.Matrix4();
    if (!H._tabs.userData.base) { H._tabs.userData.base = []; for (let i = 0; i < H._tabs.count; i++) { H._tabs.getMatrixAt(i, mt); H._tabs.userData.base.push(mt.clone()); } }
    const half = H._tabs.count; H._tabs.userData.base.forEach((m, i) => { const s = i < half / 2 ? -1 : 1; off.makeTranslation(s * side, 0, -0.4); H._tabs.setMatrixAt(i, mt.multiplyMatrices(off, m)); });
    H._tabs.instanceMatrix.needsUpdate = true;
    H._jars.forEach(j => j.position.set(j.userData.p[0] * (side + 7.5), 0, j.userData.p[1]));
    lamps.forEach(L => L.position.set(L.userData.s * (fw / 2 + 4), Math.min(yc + fh / 2 + 4, 40), 6));
    H._pipes.forEach(p => { const x = p.userData.s * (pw / 2 - 1); p.position.set(x, (yc - ph / 2) / 2, 0.6); p.scale.y = yc - ph / 2; });
    H._plinth.scale.set(fw + 4.8, yc - fh / 2 - 1, 3); H._plinth.position.set(0, (yc - fh / 2 - 1) / 2, -0.6);
    H._step.scale.set(fw + 8, 0.8, 6); H._step.position.set(0, 0.4, 1.8);
    H._spot.target.position.set(0, yc, 0);
  };
  H.tick = function (t) { lamps.forEach((L, i) => { L.rotation.z = Math.sin(t * 0.9 + i) * 0.03; L.children[4].intensity = 55 + Math.sin(t * 7.3 + i * 2) * 1.5 + Math.sin(t * 13 + i); }); };
  return H;
})();
