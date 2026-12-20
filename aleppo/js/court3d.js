// فناء بيمارستان أرغون الكاملي بحلب (2.5D): بركة ونافورة وإيوان أبلق وفوانيس، وأسلاك تُظهر التوالي والتوازي
const Court3D = (() => {
  let S = null, loads = [], wires = null, flow = [], darkness = 0, burnt = false, water = null, hemi, moon, fuseMat, sparks = null, sparkT = 0;
  const SPOTS = {
    L: [new THREE.Vector3(-2.6, 2.7, -2.2), new THREE.Vector3(0, 3.1, -2.4), new THREE.Vector3(2.6, 2.7, -2.2)],
    A: [new THREE.Vector3(-3.4, 0, 1.2)],
    F: [new THREE.Vector3(1.9, 0, .9)]
  };
  const BAT = new THREE.Vector3(-4.2, 0, 3.1);

  function build(canvas) {
    S = Kit.setup(canvas, '#0b0c14'); S.view = 9.6; S.minW = 10.5;
    S.cam.position.set(9, 7.5, 12); S.cam.lookAt(0, 1.2, -.6);
    moon = Kit.moonLight(S.scene, .6, [-8, 14, 10], 10);
    hemi = S.scene.children.find(o => o.isHemisphereLight);
    const ab = Kit.M({ map: Kit.ablaq([1, 1]) }), st = Kit.M({ map: Kit.stone([2, 2]) });
    // الأرضية والبركة
    S.add(new THREE.BoxGeometry(11, .2, 9), Kit.M({ map: Kit.tiles([6, 5]) }), 0, -.1, .3);
    S.add(new THREE.BoxGeometry(4.2, .35, 2.2), st, 0, .1, -.2);
    water = S.add(new THREE.BoxGeometry(3.8, .1, 1.8), new THREE.MeshStandardMaterial({ color: '#1f4e63', metalness: .3, roughness: .1, emissive: '#0a2a3a', emissiveIntensity: .4 }), 0, .26, -.2);
    S.add(new THREE.CylinderGeometry(.22, .3, .5, 12), st, 0, .5, -.2);
    // الإيوان الكبير بقوس مدبب من الأبلق وظلمة عميقة خلفه
    const iwan = Kit.archWall(11, 5.2, .6, 3.4, 4.2, ab); iwan.position.set(0, 0, -3.3); iwan.castShadow = iwan.receiveShadow = true; S.scene.add(iwan);
    S.add(new THREE.BoxGeometry(3.4, 4.3, 2), Kit.M({ color: '#16120e' }), 0, 2.1, -4.6);
    // مقرنصات مبسطة في رأس القوس
    for (let r = 0; r < 3; r++) for (let k = -2 + r; k <= 2 - r; k++) S.add(new THREE.BoxGeometry(.32, .22, .3), st, k * .38, 3.65 + r * .22, -3.55);
    // الجدار الجانبي برواق من الأقواس
    for (let i = 0; i < 3; i++) {
      const w = Kit.archWall(2.6, 3.4, .4, 1.6, 2.6, ab); w.rotation.y = Math.PI / 2; w.position.set(-5.3, 0, -1.9 + i * 2.6); w.castShadow = w.receiveShadow = true; S.scene.add(w);
    }
    S.add(new THREE.BoxGeometry(.4, 1.8, 7.8), st, -5.3, 4.3, .7);
    // ديوان ومخدة وعليها العود ومكبّر صوت نحاسي
    S.add(new THREE.BoxGeometry(1.8, .35, .9), Kit.M({ color: '#6b1f1f', roughness: 1 }), -3.4, .18, 1.2);
    // الأجزاء المتغيرة
    fuseMat = new THREE.MeshStandardMaterial({ color: '#cfe8ff', emissive: '#88ccff', emissiveIntensity: .4, transparent: true, opacity: .8 });
    const bat = S.add(new THREE.BoxGeometry(.9, .6, .55), Kit.M({ color: '#25303a', metalness: .4, roughness: .5 }), BAT.x, .3, BAT.z);
    S.add(new THREE.CylinderGeometry(.06, .06, .12, 10), Kit.M({ color: '#c0392b' }), BAT.x + .25, .66, BAT.z);
    S.add(new THREE.CylinderGeometry(.06, .06, .12, 10), Kit.M({ color: '#222' }), BAT.x - .25, .66, BAT.z);
    S.add(new THREE.CylinderGeometry(.07, .07, .32, 10), fuseMat, BAT.x, .66, BAT.z + .2).rotation.z = Math.PI / 2;
    const lbl = Kit.tex(128, 64, (x, w, h) => { x.fillStyle = '#25303a'; x.fillRect(0, 0, w, h); x.fillStyle = '#e9dcc1'; x.font = '700 34px Tajawal'; x.textAlign = 'center'; x.fillText('12V', w / 2, 44); });
    S.add(new THREE.PlaneGeometry(.6, .3), new THREE.MeshBasicMaterial({ map: lbl }), BAT.x, .32, BAT.z + .28);
    wires = new THREE.Group(); S.scene.add(wires);
    sparks = Kit.particles(80, '#ffd27a', .09); S.scene.add(sparks);
    const drops = Kit.particles(200, '#bfe8ff', .11); S.scene.add(drops); water.userData.drops = drops;
    // زهور من حزمة المشروع (Kenney Nature Kit) في زوايا الفناء
    [[-4.9, 4.1, 0], [-4.4, 4.3, 1], [4.9, 4.1, 2], [4.4, 4.3, 3]].forEach(([x, z, r]) => Kit.model(S.scene, r % 2 ? 'flower_redB' : 'flower_redA', { pos: [x, 0, z], h: .45, rotY: r }));
    return S;
  }
  function makeLoad(k) {
    const g = new THREE.Group();
    if (k === 'L') { const l = Kit.lantern(true); g.add(l); g.userData.set = l.userData.set; g.userData.port = new THREE.Vector3(0, 1.55, 0); }
    if (k === 'A') {
      const wood = Kit.M({ color: '#7a4a22', roughness: .5 }), brass = Kit.M({ color: '#c49a4c', metalness: .9, roughness: .3 });
      const body = new THREE.Mesh(new THREE.SphereGeometry(.42, 18, 12), wood); body.scale.set(1, .75, .55); body.position.set(0, .68, 0); body.rotation.z = .5; body.castShadow = true; g.add(body);
      const neck = new THREE.Mesh(new THREE.BoxGeometry(.1, .7, .06), wood); neck.position.set(-.42, 1.05, 0); neck.rotation.z = .5; g.add(neck);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(.3, .55, 18, 1, true), brass); horn.position.set(.65, .75, .2); horn.rotation.z = -Math.PI / 2; g.add(horn);
      const amp = new THREE.Mesh(new THREE.BoxGeometry(.3, .4, .3), Kit.M({ color: '#2a2a2a' })); amp.position.set(.3, .55, .2); g.add(amp);
      const led = new THREE.MeshStandardMaterial({ color: '#330', emissive: '#7cff9a', emissiveIntensity: 0 });
      const ledM = new THREE.Mesh(new THREE.SphereGeometry(.04, 8, 6), led); ledM.position.set(.3, .65, .36); g.add(ledM);
      const notes = Kit.particles(20, '#e9dcc1', .12); g.add(notes); g.userData.notes = notes;
      g.userData.set = v => { led.emissiveIntensity = v * 3; horn.scale.setScalar(1 + v * .05); };
      g.userData.port = new THREE.Vector3(.3, .4, .2);
    }
    if (k === 'F') {
      const pump = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .45, 14), Kit.M({ color: '#3d5866', metalness: .6, roughness: .4 })); pump.position.y = .23; pump.castShadow = true; g.add(pump);
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 1.7, 8), Kit.M({ color: '#777', metalness: .8 })); pipe.rotation.z = Math.PI / 2; pipe.position.set(-.9, .35, -.6); pipe.rotation.y = .5; g.add(pipe);
      g.userData.set = v => { g.userData.v = v; };
      g.userData.port = new THREE.Vector3(0, .1, .25);
    }
    return g;
  }
  function setRound(list) {
    loads.forEach(l => S.scene.remove(l.g));
    const used = { L: 0, A: 0, F: 0 };
    loads = list.map(k => {
      const spot = SPOTS[k][used[k]++ % SPOTS[k].length].clone();
      if (k === 'L' && used.L > 3) spot.x += .6;
      const g = makeLoad(k); g.position.copy(spot); S.scene.add(g);
      return { k, g, p: 0, ok: false };
    });
  }
  // مسار سلك على الأرض ثم صعوداً إلى الحمل
  function path(a, b, lane) {
    const y = .05 + lane * .015, pts = [new THREE.Vector3(a.x, y, a.z), new THREE.Vector3(a.x, y, b.z + lane * .12), new THREE.Vector3(b.x + lane * .12, y, b.z + lane * .12)];
    if (b.y > .3) { // يصعد السلك على الجدار ثم يمتد إلى سلسلة الفانوس
      const wz = -2.95 + lane * .02;
      pts.length = 1; pts.push(new THREE.Vector3(a.x, y, wz), new THREE.Vector3(b.x + lane * .1, y, wz), new THREE.Vector3(b.x + lane * .1, b.y, wz));
    }
    pts.push(b.clone());
    return pts;
  }
  function tube(pts, color) {
    const curve = new THREE.CurvePath();
    for (let i = 0; i < pts.length - 1; i++) curve.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, pts.length * 8, .03, 6, false), new THREE.MeshStandardMaterial({ color, roughness: .6 }));
    m.castShadow = true; wires.add(m); return curve;
  }
  function setWiring(assign) {
    while (wires.children.length) { const o = wires.children.pop(); o.geometry.dispose(); }
    flow = [];
    const plus = BAT.clone().add(new THREE.Vector3(.25, .7, 0)), minus = BAT.clone().add(new THREE.Vector3(-.25, .7, 0));
    const port = l => l.g.position.clone().add(l.g.userData.port);
    // التوازي: لكل حمل سلكان مستقلان من البطارية
    loads.forEach((l, i) => {
      if (assign[i] !== 'p') return;
      flow.push({ c: tube(path(plus, port(l), i), '#c0392b'), i });
      tube(path(minus, port(l), i + .5), '#1b1b1b');
    });
    // التوالي: سلسلة واحدة تمر بكل الأحمال ثم تعود
    const ser = loads.map((l, i) => assign[i] === 's' ? i : -1).filter(i => i >= 0);
    if (ser.length) {
      let prev = plus;
      ser.forEach((i, n) => { flow.push({ c: tube(path(prev, port(loads[i]), 6 + n), n ? '#d4793b' : '#c0392b'), i }); prev = port(loads[i]); });
      flow.push({ c: tube(path(prev, minus, 9), '#1b1b1b'), i: ser[ser.length - 1] });
    }
  }
  function update(assign, ev, prog, isBurnt) {
    setWiring(assign);
    loads.forEach((l, i) => { l.p = ev.res[i].P; l.ok = ev.res[i].ok; l.need = TYPES_P[l.k]; });
    darkness = prog; if (isBurnt && !burnt) sparkT = 1; burnt = isBurnt;
  }
  const TYPES_P = { L: 1.2, A: 2, F: 5 };
  let dots = null;
  let onFrame = null;
  function start(cb) {
    onFrame = cb || onFrame;
    S.resize();
    if (!dots) { dots = Kit.particles(120, '#ffe08a', .1); S.scene.add(dots); }
    let ft = 0;
    S.start((now, dt) => {
      const t = now / 1000; ft += dt;
      const L = burnt ? 0 : 1;
      hemi.intensity = .35 * (1 - darkness * .75); moon.intensity = .6 * (1 - darkness * .8);
      fuseMat.emissive.set(burnt ? '#ff3b1f' : '#88ccff'); fuseMat.emissiveIntensity = burnt ? 2 : .4;
      loads.forEach(l => {
        const v = L * Math.min(1, l.p / (l.need * 2)) * (l.ok ? 1 : .35);
        l.g.userData.set(v + (l.k === 'L' && v > 0 ? Math.sin(t * 9 + l.g.position.x) * .04 : 0));
        if (l.k === 'L') l.g.rotation.z = Math.sin(t * 1.3 + l.g.position.x) * .04;
        if (l.k === 'A' && l.g.userData.notes) {
          const n = l.g.userData.notes, pos = n.geometry.attributes.position, on = l.ok && L;
          n.userData.vel.forEach((p, i) => { if (p.life <= 0 && on && Math.random() < .03) { p.life = 1.5; pos.setXYZ(i, .65, .9, .2); p.v.set(Kit.rnd(.1, .4), Kit.rnd(.4, .7), 0); }
            if (p.life > 0) { p.life -= dt; pos.setXYZ(i, pos.getX(i) + p.v.x * dt, pos.getY(i) + p.v.y * dt, pos.getZ(i)); } else pos.setXYZ(i, 0, -50, 0); });
          pos.needsUpdate = true;
        }
      });
      // النافورة
      const f = loads.find(l => l.k === 'F'), drops = water.userData.drops, dp = drops.geometry.attributes.position;
      const strong = f && f.ok && L ? 1 : f && L ? Math.min(1, f.p / 5) * .5 : 0;
      drops.userData.vel.forEach((p, i) => {
        if (p.life <= 0 && strong > 0 && Math.random() < .25) { p.life = 1.2; dp.setXYZ(i, 0, .8, -.2); const a = Math.random() * 6.28; p.v.set(Math.cos(a) * .5, (2.4 + Math.random()) * strong, Math.sin(a) * .3); }
        if (p.life > 0) { p.life -= dt; p.v.y -= 6 * dt; dp.setXYZ(i, dp.getX(i) + p.v.x * dt, Math.max(.3, dp.getY(i) + p.v.y * dt), dp.getZ(i) + p.v.z * dt); if (dp.getY(i) <= .3) p.life = 0; } else dp.setXYZ(i, 0, -50, 0);
      });
      dp.needsUpdate = true;
      // نبضات التيار تجري في الأسلاك
      const pp = dots.geometry.attributes.position; let k = 0;
      if (!burnt) flow.forEach((fl, j) => { const speed = .25 + (loads[fl.i] ? Math.min(1.5, loads[fl.i].p / 6) : .3); for (let m = 0; m < 4 && k < 120; m++, k++) { const u = (ft * speed * .4 + m / 4 + j * .13) % 1, p = fl.c.getPointAt(u); pp.setXYZ(k, p.x, p.y + .03, p.z); } });
      for (; k < 120; k++) pp.setXYZ(k, 0, -50, 0);
      pp.needsUpdate = true;
      // شرر احتراق المصهر
      const sp = sparks.geometry.attributes.position;
      sparks.userData.vel.forEach((p, i) => {
        if (sparkT > 0 && p.life <= 0 && Math.random() < .5) { p.life = .7; sp.setXYZ(i, BAT.x, .75, BAT.z + .2); p.v.set(Kit.rnd(-1.5, 1.5), Kit.rnd(1, 3), Kit.rnd(-1.5, 1.5)); }
        if (p.life > 0) { p.life -= dt; p.v.y -= 7 * dt; sp.setXYZ(i, sp.getX(i) + p.v.x * dt, sp.getY(i) + p.v.y * dt, sp.getZ(i) + p.v.z * dt); } else sp.setXYZ(i, 0, -50, 0);
      });
      sp.needsUpdate = true; sparkT = Math.max(0, sparkT - dt);
      water.material.emissiveIntensity = .3 + Math.sin(t * 2) * .08;
      if (onFrame) onFrame(loads.map(l => S.toScreen(l.g.position.clone().add(new THREE.Vector3(0, l.k === 'L' ? 1.9 : 1.6, 0)))));
    });
  }
  return { init: c => S || build(c), setRound, update, start, stop: () => S && S.stop() };
})();
