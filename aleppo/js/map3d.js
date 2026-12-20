// خريطة حلب: مجسّم ليلي للمدينة القديمة فيه المعالم الأربعة
const Map3D = (() => {
  let S = null, marks = [], onPick = null, blocks = [], route = null;
  const STONE = () => Kit.M({ map: Kit.stone([1, 1]), roughness: .9 });

  function clockTower(S) {
    const g = new THREE.Group(), st = STONE(), dk = Kit.M({ color: '#8a775a' });
    S.add(new THREE.CylinderGeometry(.42, .56, 1.9, 4), st, 0, .95, 0, g).rotation.y = Math.PI / 4;
    S.add(new THREE.BoxGeometry(.95, .1, .95), dk, 0, 1.95, 0, g);
    S.add(new THREE.BoxGeometry(.6, .9, .6), st, 0, 2.45, 0, g);
    const face = Kit.M({ color: '#f1e6c9', emissive: '#ffe9b0', emissiveIntensity: 0 });
    [[0, .31], [.31, 0]].forEach(([x, z]) => { const f = S.add(new THREE.CircleGeometry(.17, 20), face, x, 2.5, z, g); f.rotation.y = x ? Math.PI / 2 : 0; });
    S.add(new THREE.CylinderGeometry(.3, .33, .3, 8), st, 0, 3.05, 0, g);
    S.add(new THREE.SphereGeometry(.3, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), st, 0, 3.2, 0, g);
    g.userData.glow = [face];
    return g;
  }
  function bimaristan(S) {
    const g = new THREE.Group(), ab = Kit.M({ map: Kit.ablaq([1, .5]) }), st = STONE();
    S.add(new THREE.BoxGeometry(3, 1.1, 2.6), st, 0, .55, 0, g);
    const front = Kit.archWall(1.4, 1.5, .3, .8, 1.25, ab); front.position.set(0, 0, 1.36); front.castShadow = true; g.add(front);
    S.add(new THREE.CylinderGeometry(.75, .8, .4, 16), st, 0, 1.3, 0, g);
    S.add(new THREE.SphereGeometry(.75, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), st, 0, 1.5, 0, g).scale.y = 1.1;
    [-1, 1].forEach(x => S.add(new THREE.SphereGeometry(.35, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), st, x, 1.1, -.6, g));
    const win = Kit.M({ color: '#1a1208', emissive: '#ffb347', emissiveIntensity: 0 });
    const w = S.add(new THREE.PlaneGeometry(.6, .9), win, 0, .45, 1.2, g);
    g.userData.glow = [win];
    return g;
  }
  function feastHouse(S) {
    const g = new THREE.Group(), st = STONE();
    S.add(new THREE.BoxGeometry(3, 1.2, .8), st, 0, .6, -1.1, g);
    S.add(new THREE.BoxGeometry(.8, 1, 2.2), st, -1.1, .5, .2, g);
    S.add(new THREE.BoxGeometry(.8, .8, 2.2), st, 1.1, .4, .2, g);
    S.add(new THREE.BoxGeometry(1.4, .04, 1.4), Kit.M({ map: Kit.tiles([3, 3]) }), 0, .03, .2, g);
    S.add(new THREE.CylinderGeometry(.22, .26, .2, 12), Kit.M({ color: '#6f8f9a' }), 0, .12, .2, g);
    // سفرة طويلة
    S.add(new THREE.BoxGeometry(1, .08, .35), Kit.M({ map: Kit.wood() }), .1, .32, .75, g);
    const win = Kit.M({ color: '#1a1208', emissive: '#ffb347', emissiveIntensity: 0 });
    [-.8, 0, .8].forEach(x => S.add(new THREE.PlaneGeometry(.3, .45), win, x, .7, -.69, g));
    // خيط فوانيس فوق الفناء
    const bulbs = Kit.M({ color: '#553', emissive: '#ffcc66', emissiveIntensity: 0 });
    for (let i = 0; i < 7; i++) S.add(new THREE.SphereGeometry(.05, 8, 6), bulbs, -.9 + i * .3, 1 - Math.sin(i / 6 * Math.PI) * .25, .2, g);
    g.userData.glow = [win, bulbs];
    return g;
  }
  function citadel(S) {
    const g = new THREE.Group(), st = STONE(), dk = Kit.M({ map: Kit.stone([2, 1], [170, 152, 120]) });
    // التلّ والمنحدر الحجري (الغلاسيه)
    const mound = S.add(new THREE.CylinderGeometry(2.6, 3.8, 1.6, 28), Kit.M({ map: Kit.stone([6, 1], [180, 160, 125]), roughness: .95 }), 0, .8, 0, g);
    mound.scale.z = .72;
    // الأسوار والأبراج على قمة التل
    const N = 16;
    for (let i = 0; i < N; i++) {
      const a = i / N * Math.PI * 2, x = Math.cos(a) * 2.45, z = Math.sin(a) * 2.45 * .72;
      const tw = S.add(new THREE.BoxGeometry(.45, .75, .45), dk, x, 1.95, z, g); tw.rotation.y = -a;
      const nx = Math.cos(a + Math.PI / N) * 2.4, nz = Math.sin(a + Math.PI / N) * 2.4 * .72;
      const wl = S.add(new THREE.BoxGeometry(.95, .45, .16), st, nx, 1.8, nz, g); wl.rotation.y = -(a + Math.PI / N) + Math.PI / 2;
    }
    // المسجد ومبانٍ داخلية
    S.add(new THREE.BoxGeometry(1, .6, .8), st, -.4, 1.9, -.2, g);
    S.add(new THREE.CylinderGeometry(.12, .14, 1.2, 8), st, -.9, 2.2, -.4, g);
    S.add(new THREE.BoxGeometry(1.2, .9, .9), st, .7, 2.05, .1, g);
    // برج المدخل الكبير والجسر المقنطر
    S.add(new THREE.BoxGeometry(1.2, 1.6, .9), dk, 0, 1.7, 2.05, g);
    S.add(new THREE.BoxGeometry(.9, .9, .7), dk, 0, .45, 4.1, g);
    const br = S.add(new THREE.BoxGeometry(.6, .12, 2.3), st, 0, 1.15, 3.2, g); br.rotation.x = .38;
    [2.7, 3.3, 3.8].forEach((z, i) => S.add(new THREE.BoxGeometry(.5, 1.1 - i * .3, .18), st, 0, (1.1 - i * .3) / 2, z, g));
    const win = Kit.M({ color: '#1a1208', emissive: '#ffb347', emissiveIntensity: 0 });
    S.add(new THREE.PlaneGeometry(.35, .5), win, 0, 1.6, 2.51, g);
    g.userData.glow = [win];
    return g;
  }

  function init(canvas, pick) {
    if (S) return S;
    onPick = pick;
    S = Kit.setup(canvas, '#070a12'); S.view = 21; S.minW = 21;
    S.scene.fog = new THREE.Fog('#070a12', 30, 48);
    S.cam.position.set(16, 17, 18); S.cam.lookAt(0, 0, 0);
    const moon = Kit.moonLight(S.scene, .55, [-12, 20, 8], 15);
    // الأرض والأزقة
    const ground = S.add(new THREE.PlaneGeometry(160, 160), Kit.M({ color: '#1c1a18', roughness: 1 }), 0, 0, 0); ground.rotation.x = -Math.PI / 2;
    // كتل البيوت الحلبية حول المعالم
    const spots = [[5.2, 3.8], [-5, 3.2], [-4.2, -4], [4.6, -4.2]];
    const houseMat = [Kit.M({ map: Kit.stone([1, 1], [175, 160, 132]) }), Kit.M({ map: Kit.stone([1, 1], [160, 146, 120]) })];
    const winMat = Kit.M({ color: '#141008', emissive: '#ffbe6a', emissiveIntensity: 0 });
    for (let x = -10; x <= 10; x += 1.25) for (let z = -9; z <= 9; z += 1.25) {
      if (spots.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < (sx > 0 && sz < 0 ? 4.6 : 2.7))) continue;
      if (Math.abs(x - z * .1) < .5 || Math.abs(z + x * .15) < .45) continue; // شارعان رئيسيان
      if (Math.random() < .12) { if (Math.random() < .6) Kit.model(S.scene, ['tree_palm', 'tree_fat', 'tree_cone'][Math.floor(Math.random() * 3)], { pos: [x, 0, z], h: Kit.rnd(.9, 1.5), rotY: Kit.rnd(0, 6) }); continue; }
      const h = Kit.rnd(.4, 1.2), w = Kit.rnd(.8, 1.1), d = Kit.rnd(.8, 1.1);
      const b = S.add(new THREE.BoxGeometry(w, h, d), houseMat[Math.random() < .5 ? 0 : 1], x + Kit.rnd(-.12, .12), h / 2, z + Kit.rnd(-.12, .12));
      const near = spots.map(([sx, sz], i) => ({ i, d: Math.hypot(x - sx, z - sz) })).sort((a, c) => a.d - c.d)[0].i;
      if (Math.random() < .55) {
        const wm = winMat.clone(); const wnd = S.add(new THREE.PlaneGeometry(.18, .22), wm, b.position.x + Kit.rnd(-.25, .25), h * .6, b.position.z + d / 2 + .01);
        wnd.castShadow = false; blocks.push({ m: wm, near, ph: Math.random() * 6 });
      }
    }
    // المعالم
    const builders = [clockTower, bimaristan, feastHouse, citadel];
    builders.forEach((fn, i) => {
      const g = fn(S); g.position.set(spots[i][0], 0, spots[i][1]); S.scene.add(g);
      const ring = new THREE.Mesh(new THREE.RingGeometry(i === 3 ? 4.1 : 1.9, i === 3 ? 4.35 : 2.1, 48), new THREE.MeshBasicMaterial({ color: '#e2483c', transparent: true, opacity: .8, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(spots[i][0], .03, spots[i][1]); S.scene.add(ring);
      const light = new THREE.PointLight('#ffb35c', 0, i === 3 ? 9 : 6, 2); light.position.set(spots[i][0] + 1, i === 3 ? 3.5 : 2.4, spots[i][1] + 1.5); S.scene.add(light);
      g.traverse(o => { o.userData.mission = i; });
      marks.push({ g, ring, light, i, status: 'open', lit: 0 });
    });
    // طريق المهمات المضيء
    const pts = spots.map(([x, z]) => new THREE.Vector3(x, .06, z));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    route = S.add(new THREE.TubeGeometry(curve, 80, .06, 6, false), new THREE.MeshBasicMaterial({ color: '#e9dcc1', transparent: true, opacity: .35 }));
    // نجوم
    const sg = new THREE.BufferGeometry(), sp = [];
    for (let i = 0; i < 260; i++) sp.push(Kit.rnd(-40, 40), Kit.rnd(8, 30), Kit.rnd(-40, -10));
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    S.scene.add(new THREE.Points(sg, new THREE.PointsMaterial({ color: '#fff', size: .12 })));
    canvas.addEventListener('pointerup', e => {
      const hit = S.pick(e, marks.map(m => m.g));
      if (hit && onPick) onPick(hit.object.userData.mission);
    });
    return S;
  }
  function update(statuses) {
    marks.forEach((m, i) => { m.status = statuses[i]; m.ring.material.color.set(m.status === 'done' ? '#34c27a' : '#e2483c'); });
  }
  function start(labelsEl, names) {
    labelsEl.innerHTML = names.map((n, i) => `<button class="mlabel" data-i="${i}"><b>${i + 1}</b>${n}</button>`).join('');
    labelsEl.querySelectorAll('.mlabel').forEach(b => b.onclick = () => onPick && onPick(+b.dataset.i));
    const labels = [...labelsEl.children];
    S.start((now, dt) => {
      const t = now / 1000;
      marks.forEach((m, i) => {
        const target = m.status === 'done' ? 1 : 0; m.lit += (target - m.lit) * Math.min(1, dt * 2);
        m.light.intensity = m.lit * 2.2;
        m.g.userData.glow.forEach(g => g.emissiveIntensity = m.lit * 1.6);
        m.ring.material.opacity = m.status === 'done' ? .75 : .45 + Math.sin(t * 3 + i) * .35;
        const top = m.g.position.clone(); top.y = i === 3 ? 3.2 : 3.4;
        const p = S.toScreen(top), lw = labels[i].offsetWidth, cw = S.canvas.clientWidth;
        const x = Math.max(lw / 2 + 4, Math.min(cw - lw / 2 - 4, p.x)), y = Math.max(40, p.y);
        labels[i].style.transform = `translate(${x}px, ${y}px) translate(-50%,-100%)`;
        labels[i].classList.toggle('done', m.status === 'done');
      });
      blocks.forEach(b => { b.m.emissiveIntensity = marks[b.near].lit * (.8 + Math.sin(t * 2 + b.ph) * .2); });
      S.cam.position.x = 16 + Math.sin(t * .12) * .3; S.cam.lookAt(0, 0, 0);
    });
  }
  return { init, update, start, stop: () => S && S.stop() };
})();
