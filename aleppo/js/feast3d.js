// سفرة حلب (2.5D): فناء بيت حلبي ليلاً، قِدر نحاسي على النار، سفرة وضيوف، وعربة تقديم تميل فعلياً
const Feast3D = (() => {
  let S = null, plank, trays = {}, potFill, fire, fireLight, bottle, pourStream, guests = [], cheer = 0, net = 0, tilt = 0, steam;
  const TRAY_W = [6, 4, 3, 2];
  const POS = [-3, -2, -1, 1, 2, 3];
  function dish(i) {
    const g = new THREE.Group();
    const copper = Kit.M({ color: '#b86b3a', metalness: .85, roughness: .3 });
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(.42, .38, .06, 24), copper); tray.castShadow = true; g.add(tray);
    if (i === 0) { // كباب الكرز: أسياخ ولحم وحبات كرز
      for (let k = -1; k <= 1; k++) {
        const sk = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .8, 4), Kit.M({ color: '#ccc', metalness: .9 })); sk.rotation.z = Math.PI / 2; sk.position.set(0, .1, k * .18); g.add(sk);
        for (let j = -2; j <= 2; j++) { const m = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), Kit.M({ color: '#5a2a18' })); m.scale.x = 1.3; m.position.set(j * .13, .1, k * .18); g.add(m); }
      }
      for (let k = 0; k < 14; k++) { const c = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6), Kit.M({ color: '#8e0f1b', roughness: .3 })); c.position.set(Kit.rnd(-.3, .3), .08, Kit.rnd(-.3, .3)); g.add(c); }
    }
    if (i === 1) for (let k = 0; k < 9; k++) { // كبة مقلية بشكلها البيضوي
      const kb = new THREE.Mesh(new THREE.SphereGeometry(.07, 12, 8), Kit.M({ color: '#7a4518', roughness: .6 })); kb.scale.set(1, 1, 1.7);
      kb.position.set(Kit.rnd(-.25, .25), .09 + (k > 5 ? .08 : 0), Kit.rnd(-.22, .22)); kb.rotation.y = Kit.rnd(0, 3); g.add(kb);
    }
    if (i === 2) for (let k = 0; k < 10; k++) { // حلويات بالفستق الحلبي
      const sw = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .05, 12), Kit.M({ color: '#d9a650' })); sw.position.set(Kit.rnd(-.26, .26), .07, Kit.rnd(-.26, .26)); g.add(sw);
      const pi = new THREE.Mesh(new THREE.SphereGeometry(.03, 8, 6), Kit.M({ color: '#6aa33a' })); pi.position.copy(sw.position); pi.position.y += .04; g.add(pi);
    }
    if (i === 3) { // محمّرة في صحن مع زيت زيتون وجوز
      const bowl = new THREE.Mesh(new THREE.SphereGeometry(.22, 16, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), Kit.M({ color: '#e9dcc1' })); bowl.position.y = .22; g.add(bowl);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .04, 16), Kit.M({ color: '#b5301f', roughness: .5 })); m.position.y = .14; g.add(m);
      for (let k = 0; k < 4; k++) { const w = new THREE.Mesh(new THREE.SphereGeometry(.03, 6, 5), Kit.M({ color: '#a87a44' })); w.position.set(Kit.rnd(-.1, .1), .17, Kit.rnd(-.1, .1)); g.add(w); }
    }
    return g;
  }
  function build(canvas) {
    S = Kit.setup(canvas, '#0b0c14'); S.view = 8.6; S.minW = 9.8;
    S.cam.position.set(7, 7, 11); S.cam.lookAt(0, .8, 0);
    Kit.moonLight(S.scene, .5, [-8, 14, 9], 9);
    const st = Kit.M({ map: Kit.stone([2, 1]) }), ab = Kit.M({ map: Kit.ablaq([1, 1]) });
    S.add(new THREE.BoxGeometry(11, .2, 8), Kit.M({ map: Kit.tiles([7, 5], '#d6c7a3', '#2f5d55') }), 0, -.1, 0);
    // واجهة البيت: قوس الإيوان ونوافذ مشبكة
    const iw = Kit.archWall(11, 4, .5, 2.6, 3.2, ab); iw.position.set(0, 0, -3.3); iw.castShadow = iw.receiveShadow = true; S.scene.add(iw);
    S.add(new THREE.BoxGeometry(2.6, 3.3, 1.5), Kit.M({ color: '#2a1d12' }), 0, 1.6, -4.3);
    [-3.6, 3.6].forEach(x => { S.add(new THREE.BoxGeometry(1, 1.3, .1), Kit.M({ color: '#3b2a1a' }), x, 2, -3.02); S.add(new THREE.PlaneGeometry(.8, 1.1), new THREE.MeshStandardMaterial({ color: '#2a1a0a', emissive: '#ffb35c', emissiveIntensity: .7 }), x, 2, -2.96); });
    const side = Kit.archWall(8, 3.6, .4, 1.8, 2.6, st); side.rotation.y = Math.PI / 2; side.position.set(-5.3, 0, .6); side.castShadow = side.receiveShadow = true; S.scene.add(side);
    // ليمونة في الفناء (رمز البيت الحلبي)
    S.add(new THREE.CylinderGeometry(.5, .55, .5, 16), st, -4, .25, 2.3);
    S.add(new THREE.CylinderGeometry(.06, .09, 1.2, 8), Kit.M({ color: '#4b3a2a' }), -4, .9, 2.3);
    const leaves = S.add(new THREE.SphereGeometry(.75, 14, 10), Kit.M({ color: '#2f5a2b', roughness: .9 }), -4, 1.8, 2.3); leaves.scale.y = .8;
    for (let k = 0; k < 10; k++) S.add(new THREE.SphereGeometry(.06, 8, 6), Kit.M({ color: '#f2d33a', emissive: '#3a3000' }), -4 + Kit.rnd(-.6, .6), 1.8 + Kit.rnd(-.4, .4), 2.3 + Kit.rnd(-.6, .6));
    // التنّور والقدر النحاسي
    S.add(new THREE.CylinderGeometry(.75, .9, 1, 16), Kit.M({ color: '#8c5a34', roughness: 1 }), 3.6, .5, -1.6);
    fire = S.add(new THREE.ConeGeometry(.35, .6, 10), new THREE.MeshBasicMaterial({ color: '#ff8a2a', transparent: true, opacity: .85 }), 3.6, 1.2, -1.6);
    fireLight = new THREE.PointLight('#ff7a2a', 1.6, 6, 2); fireLight.position.set(3.6, 1.6, -1); S.scene.add(fireLight);
    const pot = S.add(new THREE.CylinderGeometry(.6, .5, .6, 24, 1, true), Kit.M({ color: '#b86b3a', metalness: .9, roughness: .28, side: THREE.DoubleSide }), 3.6, 1.35, -1.6);
    potFill = S.add(new THREE.CylinderGeometry(.56, .56, .04, 24), Kit.M({ color: '#5a2a18', roughness: .4 }), 3.6, 1.1, -1.6);
    steam = Kit.particles(60, '#e8e8f0', .14); steam.material.opacity = .35; S.scene.add(steam);
    // زجاجة دبس الرمان
    bottle = new THREE.Group(); bottle.position.set(2.5, 1.2, -1.2); S.scene.add(bottle);
    const bt = new THREE.Mesh(new THREE.CylinderGeometry(.14, .16, .45, 14), new THREE.MeshStandardMaterial({ color: '#4a0b14', roughness: .15, metalness: .2, transparent: true, opacity: .9 })); bottle.add(bt);
    const nk = new THREE.Mesh(new THREE.CylinderGeometry(.05, .06, .18, 10), bt.material); nk.position.y = .3; bottle.add(nk);
    bottle.visible = false;
    pourStream = S.add(new THREE.CylinderGeometry(.025, .025, .6, 6), new THREE.MeshBasicMaterial({ color: '#5a0f1a' }), 3.1, 1.35, -1.45); pourStream.visible = false;
    // السفرة والضيوف
    S.add(new THREE.BoxGeometry(4.2, .12, 1), Kit.M({ map: Kit.wood([2, 1]) }), -.4, .45, -1.9);
    [-2.1, 1.3].forEach(x => S.add(new THREE.BoxGeometry(.1, .45, .8), Kit.M({ color: '#3a2a1a' }), x, .22, -1.9));
    S.add(new THREE.BoxGeometry(4.6, .2, .6), Kit.M({ color: '#7a1f22', roughness: 1 }), -.4, .1, -2.75);
    const colors = ['#2f4f6f', '#6b3a5a', '#3f6b4a', '#7a5a2a', '#4a4a6a'];
    for (let k = 0; k < 5; k++) {
      const g = new THREE.Group(); g.position.set(-2.2 + k * .9, .2, -2.75); S.scene.add(g);
      const b = new THREE.Mesh(new THREE.CylinderGeometry(.18, .26, .6, 12), Kit.M({ color: colors[k] })); b.position.y = .3; b.castShadow = true; g.add(b);
      const h = new THREE.Mesh(new THREE.SphereGeometry(.15, 12, 10), Kit.M({ color: '#c99a76' })); h.position.y = .75; g.add(h);
      if (k % 2) { const hat = new THREE.Mesh(new THREE.CylinderGeometry(.13, .15, .1, 12), Kit.M({ color: '#eee' })); hat.position.y = .86; g.add(hat); }
      guests.push(g);
    }
    // عربة التقديم: لوح على محور (رافعة)
    const cart = new THREE.Group(); cart.position.set(-.2, 0, 1.6); S.scene.add(cart);
    const ful = new THREE.Mesh(new THREE.CylinderGeometry(.01, .35, .7, 3), Kit.M({ color: '#d4793b', metalness: .5, roughness: .4 })); ful.position.y = .35; ful.rotation.y = Math.PI / 6; ful.castShadow = true; cart.add(ful);
    plank = new THREE.Group(); plank.position.y = .72; cart.add(plank);
    const pl = new THREE.Mesh(new THREE.BoxGeometry(5.2, .1, .9), Kit.M({ map: Kit.wood([3, 1]) })); pl.castShadow = pl.receiveShadow = true; plank.add(pl);
    POS.forEach(d => {
      const mk = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .02, 10), new THREE.MeshBasicMaterial({ color: '#e9dcc1' })); mk.position.set(d * .8, .06, .38); plank.add(mk);
      const lbl = Kit.tex(64, 64, (x, w) => { x.fillStyle = '#e9dcc1'; x.font = '700 40px Tajawal'; x.textAlign = 'center'; x.fillText(Math.abs(d), w / 2, 46); });
      const t = new THREE.Mesh(new THREE.PlaneGeometry(.26, .26), new THREE.MeshBasicMaterial({ map: lbl, transparent: true })); t.rotation.x = -Math.PI / 2; t.position.set(d * .8, .06, .45 + .05); plank.add(t);
    });
    // فوانيس فوق الفناء
    for (let k = 0; k < 4; k++) { const l = Kit.lantern(true); l.position.set(-2.5 + k * 1.8, 2.8, .2); l.userData.set(.8); l.children.forEach(c => { if (c.isPointLight) c.distance = 4; }); S.scene.add(l); }
    // زهور من حزمة المشروع (Kenney Nature Kit) حول حوض الليمونة وفي الزاوية
    [[-4.8, 3.3, 0], [-3.2, 3.3, 1], [4.7, 3.2, 2], [4.9, 2.5, 3]].forEach(([x, z, r]) => Kit.model(S.scene, r % 2 ? 'flower_redB' : 'flower_redA', { pos: [x, 0, z], h: .45, rotY: r }));
    return S;
  }
  function setTrays(placed) {
    Object.values(trays).forEach(t => plank.remove(t)); trays = {}; net = 0;
    Object.entries(placed).forEach(([d, i]) => { const g = dish(i); g.position.set(+d * .8, .1, 0); plank.add(g); trays[d] = g; net += TRAY_W[i] * +d; });
  }
  function setFill(frac) { potFill.position.y = 1.1 + frac * .25; }
  function setStep(n) { bottle.visible = n === 1; pourStream.visible = false; }
  function pour() { pourStream.visible = true; bottle.rotation.z = -1.9; setTimeout(() => { pourStream.visible = false; bottle.rotation.z = 0; }, 1400); }
  function celebrate() { cheer = 2; }
  function start() {
    S.resize();
    S.start((now, dt) => {
      const t = now / 1000;
      tilt += (-Math.max(-.25, Math.min(.25, net * .02)) - tilt) * Math.min(1, dt * 5);
      plank.rotation.z = tilt;
      fire.scale.set(1 + Math.sin(t * 13) * .1, 1 + Math.sin(t * 9) * .15, 1); fireLight.intensity = 1.5 + Math.sin(t * 17) * .2 + Math.random() * .15;
      const sp = steam.geometry.attributes.position;
      steam.userData.vel.forEach((p, i) => { if (p.life <= 0 && Math.random() < .05) { p.life = 2; sp.setXYZ(i, 3.6 + Kit.rnd(-.3, .3), 1.5, -1.6 + Kit.rnd(-.3, .3)); p.v.set(Kit.rnd(-.1, .1), Kit.rnd(.3, .6), 0); }
        if (p.life > 0) { p.life -= dt; sp.setXYZ(i, sp.getX(i) + p.v.x * dt, sp.getY(i) + p.v.y * dt, sp.getZ(i)); } else sp.setXYZ(i, 0, -50, 0); });
      sp.needsUpdate = true;
      guests.forEach((g, k) => { g.position.y = .2 + (cheer > 0 ? Math.abs(Math.sin(t * 8 + k)) * .25 : Math.sin(t * 1.5 + k) * .01); });
      cheer = Math.max(0, cheer - dt);
      if (bottle.visible) bottle.position.y = 1.2 + Math.sin(t * 2) * .03;
    });
  }
  return { init: c => S || build(c), setTrays, setFill, setStep, pour, celebrate, start, stop: () => S && S.stop() };
})();
