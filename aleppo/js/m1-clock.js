// المهمة 1: ساعة باب الفرج — مشهد 2.5D بـ three.js وصعوبة متدرجة
{
  const G = Game, $ = G.$;
  const LET = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'];
  // كل مرحلة: خانات (رقم ثابت أو null للاختيار)، الهدف، التروس المتاحة
  const STAGES = [
    { slots: [10, null], target: 3, inv: [15, 20, 30, 40], time: 100,
      brief: 'ترس المحرّك صغير (10 أسنان). اختر الترس الذي يجعل العقرب يدور أبطأ بـ3 مرات.' },
    { slots: [10, null], target: 4, inv: [20, 30, 40, 50], time: 100,
      brief: 'أحسنت! الآن الوجه الثاني من البرج يحتاج دوراناً أبطأ بـ4 مرات.' },
    { slots: [10, null, 10, null], target: 12, inv: [20, 30, 40, 60], time: 120,
      brief: 'عقرب الساعات يحتاج أبطأ بـ12 مرة. فكّر: وجدتَ 3 ووجدتَ 4... و3 × 4 = 12! ركّب زوجين.' },
    { slots: [10, null, 10, null, 10, null], optional: [5], target: 12, inv: [15, 16, 20, 25, 30], time: 140, twist: true,
      brief: 'طَق! انكسر الترسان 40 و60 في الوجه الشمالي. استعمل ثلاثة أزواج من التروس الباقية، أو ابحث في حقيبتك عن قطعة تفيد (الخانة الأخيرة اختيارية).' }
  ];
  let mode = 'out', stage = 0, pick = [], sel = 1, timer = null, three = null, running = false;

  const inv = () => {
    const a = STAGES[stage].inv.map(t => ({ t, brass: false }));
    if (STAGES[stage].twist && G.state.hasBrass) a.push({ t: 48, brass: true });
    return a;
  };
  const teethAt = i => STAGES[stage].slots[i] != null ? STAGES[stage].slots[i] : (pick[i] != null ? inv()[pick[i]].t : null);
  function ratio() {
    const st = STAGES[stage]; let r = 1;
    for (let i = 0; i < st.slots.length; i += 2) {
      const a = teethAt(i), b = teethAt(i + 1);
      if (b == null) { if ((st.optional || []).includes(i + 1)) continue; return null; }
      r *= b / a;
    }
    return r;
  }
  const fmt = r => (Math.round(r * 100) / 100).toString();

  // ---------- واجهة HTML ----------
  function ui() {
    const st = STAGES[stage], items = inv();
    $('m1Steps').innerHTML = STAGES.map((_, i) => `<i class="${i < stage ? 'done' : i === stage ? 'cur' : ''}"></i>`).join('');
    $('m1Brief').textContent = st.brief;
    $('m1Slots').innerHTML = st.slots.map((f, i) => f != null
      ? `<div class="slot fixed">${f}<small>${LET[i]} · ${i ? 'على نفس المحور' : 'المحرّك'}</small></div>`
      : `<button class="slot ${i === sel ? 'sel' : ''} ${pick[i] != null ? 'filled' : ''}" data-i="${i}">${pick[i] != null ? items[pick[i]].t : '؟'}<small>${LET[i]}${(st.optional || []).includes(i) ? ' · اختياري' : ''}</small></button>`).join('');
    $('m1Inv').innerHTML = items.map((g, i) =>
      `<button class="chip ${g.brass ? 'brass' : ''}" data-i="${i}" ${pick.includes(i) ? 'disabled' : ''}>${g.t}<small>${g.brass ? 'إيبلا' : 'سنّاً'}</small></button>`).join('');
    $('m1Slots').querySelectorAll('button.slot').forEach(b => b.onclick = () => selectSlot(+b.dataset.i));
    $('m1Inv').querySelectorAll('.chip').forEach(b => b.onclick = () => place(+b.dataset.i));
  }
  function selectSlot(i) {
    if (running) return;
    if (sel === i && pick[i] != null) pick[i] = null;
    sel = i; ui(); build();
  }
  function place(k) {
    if (running) return;
    pick[sel] = k; G.tone(260 + inv()[k].t * 5, .09, 'triangle', .1);
    const st = STAGES[stage];
    const free = i => st.slots[i] == null && pick[i] == null;
    let nxt = st.slots.findIndex((f, i) => free(i) && !(st.optional || []).includes(i));
    if (nxt < 0) nxt = st.slots.findIndex((f, i) => free(i));
    if (nxt >= 0) sel = nxt;
    ui(); build();
  }
  function say(t, kind = '') {
    const el = $('m1Say'); el.textContent = t; el.className = 'speech on ' + kind;
    clearTimeout(say.t); say.t = setTimeout(() => el.classList.remove('on'), 3800);
  }

  // ---------- المشهد ثلاثي الأبعاد ----------
  function stoneTexture(w, h, base, line, window_) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    x.fillStyle = base; x.fillRect(0, 0, w, h);
    const bh = 48, bw = 110;
    for (let y = 0; y < h; y += bh) for (let i = -1; i < w / bw + 1; i++) {
      const ox = i * bw + ((y / bh) % 2 ? bw / 2 : 0);
      const v = 200 + Math.floor(Math.random() * 40);
      x.fillStyle = `rgba(${v},${v - 18},${v - 50},${.08 + Math.random() * .1})`;
      x.fillRect(ox + 2, y + 2, bw - 4, bh - 4);
      x.strokeStyle = line; x.lineWidth = 3; x.strokeRect(ox, y, bw, bh);
    }
    if (window_) { // نافذة مقوّسة يدخل منها ضوء القمر
      x.fillStyle = '#16233a'; x.beginPath();
      const wx = w * .84, wy = h * .2, ww = 120, wh = 220;
      x.moveTo(wx - ww / 2, wy + wh); x.lineTo(wx - ww / 2, wy + ww / 2); x.arc(wx, wy + ww / 2, ww / 2, Math.PI, 0); x.lineTo(wx + ww / 2, wy + wh); x.fill();
      x.fillStyle = '#e9f1ff'; x.beginPath(); x.arc(wx + 18, wy + 70, 16, 0, 7); x.fill();
      x.strokeStyle = '#3a3226'; x.lineWidth = 6; x.beginPath(); x.moveTo(wx, wy); x.lineTo(wx, wy + wh); x.moveTo(wx - ww / 2, wy + 130); x.lineTo(wx + ww / 2, wy + 130); x.stroke();
    }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }
  function faceTexture() {
    const s = 512, c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d');
    x.fillStyle = '#efe4c8'; x.beginPath(); x.arc(s / 2, s / 2, s / 2 - 4, 0, 7); x.fill();
    x.strokeStyle = '#2a2116'; x.lineWidth = 14; x.stroke();
    x.lineWidth = 3; x.beginPath(); x.arc(s / 2, s / 2, s / 2 - 70, 0, 7); x.stroke();
    x.fillStyle = '#2a2116'; x.font = '700 46px "Reem Kufi", serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const nums = ['١٢', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩', '١٠', '١١'];
    nums.forEach((n, i) => { const a = i * Math.PI / 6 - Math.PI / 2; x.fillText(n, s / 2 + Math.cos(a) * (s / 2 - 40), s / 2 + Math.sin(a) * (s / 2 - 38)); });
    for (let i = 0; i < 60; i++) { const a = i * Math.PI / 30; const r1 = s / 2 - 72, r2 = r1 - (i % 5 ? 8 : 18); x.lineWidth = i % 5 ? 2 : 5; x.beginPath(); x.moveTo(s / 2 + Math.cos(a) * r1, s / 2 + Math.sin(a) * r1); x.lineTo(s / 2 + Math.cos(a) * r2, s / 2 + Math.sin(a) * r2); x.stroke(); }
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }
  function gearGeometry(teeth, M) {
    const r = teeth * M / 2, ro = r + M * .9, ri = r - M * 1.1, sh = new THREE.Shape();
    for (let i = 0; i < teeth; i++) {
      const a = i * 2 * Math.PI / teeth, d = Math.PI / teeth;
      const p = [[ri, a - d * .55], [ro, a - d * .28], [ro, a + d * .28], [ri, a + d * .55]];
      p.forEach(([rr, aa], k) => (i === 0 && k === 0 ? sh.moveTo : sh.lineTo).call(sh, rr * Math.cos(aa), rr * Math.sin(aa)));
    }
    const hub = new THREE.Path(); hub.absarc(0, 0, Math.max(.12, M * 1.2), 0, Math.PI * 2, true); sh.holes.push(hub);
    if (teeth >= 20) { // فتحات تخفيف بين الأذرع
      const n = teeth >= 40 ? 6 : 5, hr = (ri - M * 2.4) * .38, hd = (ri + M * 2.4) / 2;
      for (let k = 0; k < n; k++) { const a = k * 2 * Math.PI / n, h = new THREE.Path(); h.absarc(hd * Math.cos(a), hd * Math.sin(a), hr, 0, Math.PI * 2, true); sh.holes.push(h); }
    }
    const g = new THREE.ExtrudeGeometry(sh, { depth: .28, bevelEnabled: true, bevelThickness: .04, bevelSize: .03, bevelSegments: 2, curveSegments: 10 });
    g.translate(0, 0, -.14); return g;
  }

  function init3d() {
    if (three) return;
    const cv = $('m1Cv');
    const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#0d0b10');
    scene.fog = new THREE.Fog('#0d0b10', 30, 60);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 100);
    cam.position.set(7, 5, 16); cam.lookAt(.6, .2, 0);

    // الجدار والأرض
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(26, 16), new THREE.MeshStandardMaterial({ map: stoneTexture(1024, 640, '#8c7553', '#4a3b28', true), roughness: .95 }));
    wall.position.set(1, 1.5, -1.6); wall.receiveShadow = true; scene.add(wall);
    const side = new THREE.Mesh(new THREE.PlaneGeometry(14, 16), new THREE.MeshStandardMaterial({ map: stoneTexture(640, 640, '#6f5c40', '#3b2f20'), roughness: 1 }));
    side.rotation.y = Math.PI / 2; side.position.set(-11, 1.5, 5.4); side.receiveShadow = true; scene.add(side);
    const floorTex = stoneTexture(512, 512, '#4a3d2b', '#2a2016'); floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(3, 2);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 14), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 1 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(1, -4.6, 5.4); floor.receiveShadow = true; scene.add(floor);
    // عارضة خشبية تحمل التروس
    const beam = new THREE.Mesh(new THREE.BoxGeometry(16, .5, .5), new THREE.MeshStandardMaterial({ color: '#5a3d22', roughness: .8 }));
    beam.position.set(1.5, -1.3, -1.2); beam.castShadow = beam.receiveShadow = true; scene.add(beam);

    // وجه الساعة
    const face = new THREE.Group(); face.position.set(4.2, 3.3, -1.45); scene.add(face);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, .2, 64), [
      new THREE.MeshStandardMaterial({ color: '#3a2c1a', metalness: .4, roughness: .6 }),
      new THREE.MeshStandardMaterial({ map: faceTexture(), roughness: .7 }),
      new THREE.MeshStandardMaterial({ color: '#3a2c1a' })]);
    disc.rotation.x = Math.PI / 2; disc.castShadow = true; face.add(disc);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.15, .12, 12, 64), new THREE.MeshStandardMaterial({ color: '#b98a3e', metalness: .9, roughness: .3 }));
    ring.position.z = .1; face.add(ring);
    const handMat = new THREE.MeshStandardMaterial({ color: '#1c150d', metalness: .5, roughness: .4 });
    const mkHand = (len, w, z, mat = handMat) => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(w, len, .06), mat); m.position.y = len / 2 - .15; m.castShadow = true; g.add(m); g.position.z = z; face.add(g); return g; };
    const minute = mkHand(1.65, .09, .16), hour = mkHand(1.1, .16, .22, new THREE.MeshStandardMaterial({ color: '#d4793b', metalness: .6, roughness: .35 }));
    const ghost = mkHand(1.1, .16, .19, new THREE.MeshBasicMaterial({ color: '#34c27a', transparent: true, opacity: .35 }));
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, .3, 16), new THREE.MeshStandardMaterial({ color: '#b98a3e', metalness: .9, roughness: .3 }));
    pin.rotation.x = Math.PI / 2; pin.position.z = .2; face.add(pin);

    // ثقل الرقّاص والسلسلة
    const weight = new THREE.Mesh(new THREE.CylinderGeometry(.45, .55, 1.3, 24), new THREE.MeshStandardMaterial({ color: '#3d3d44', metalness: .8, roughness: .35 }));
    weight.castShadow = true; scene.add(weight);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1, 6), new THREE.MeshStandardMaterial({ color: '#888', metalness: .9, roughness: .3 }));
    scene.add(chain);

    // الإضاءة
    scene.add(new THREE.HemisphereLight('#ffe2b8', '#1a1420', .45));
    const key = new THREE.DirectionalLight('#ffe7c4', .9); key.position.set(-6, 10, 10); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -14, right: 14, top: 12, bottom: -12 }); scene.add(key);
    const lamp = new THREE.PointLight('#ff9a3c', 1.2, 16, 2); lamp.position.set(-2, 2.5, 2.5); scene.add(lamp);
    const lampGlobe = new THREE.Mesh(new THREE.SphereGeometry(.22, 16, 12), new THREE.MeshBasicMaterial({ color: '#ffc46b' })); lampGlobe.position.copy(lamp.position); scene.add(lampGlobe);
    const moon = new THREE.DirectionalLight('#8fb4ff', .35); moon.position.set(10, 6, 4); scene.add(moon);

    const gearsGroup = new THREE.Group(); scene.add(gearsGroup);
    three = { renderer, scene, cam, gearsGroup, minute, hour, ghost, weight, chain, lamp, gears: [], t: 0, speed: .4, spin: 0, last: performance.now(), raf: 0, ray: new THREE.Raycaster() };
    cv.addEventListener('pointerdown', e => {
      if (mode !== 'in') return;
      const r = cv.getBoundingClientRect(), v = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
      three.ray.setFromCamera(v, cam);
      const hit = three.ray.intersectObjects(gearsGroup.children, true).find(h => h.object.userData.slot != null);
      if (hit && STAGES[stage].slots[hit.object.userData.slot] == null) selectSlot(hit.object.userData.slot);
    });
    resize();
  }
  function resize() {
    if (!three) return;
    const cv = $('m1Cv'), w = cv.clientWidth, h = cv.clientHeight;
    three.renderer.setSize(w, h, false);
    Tower.resize(w, h);
    const viewW = 19, viewH = viewW * h / w;
    Object.assign(three.cam, { left: -viewW / 2, right: viewW / 2, top: viewH / 2, bottom: -viewH / 2 });
    three.cam.updateProjectionMatrix();
  }

  // بناء التروس حسب اختيارات اللاعب
  const MOD = .2;
  function build() {
    if (!three) return;
    const grp = three.gearsGroup;
    while (grp.children.length) { const o = grp.children.pop(); o.traverse(m => { if (m.geometry) m.geometry.dispose(); }); }
    const st = STAGES[stage], items = inv();
    // تكبير/تصغير الوحدة لتتسع كل السلسلة
    const ts = st.slots.map((_, i) => teethAt(i) || 22);
    const xs = []; let xx = 0;
    ts.forEach((t, i) => { if (i > 0 && i % 2 === 1) xx += (ts[i - 1] + t) / 2 + .2; xs.push(xx); });
    const extent = Math.max(...ts.map((t, i) => xs[i] + t / 2)) + ts[0] / 2;
    const M = Math.min(MOD, 13.2 / extent);
    const y = -1.3; three.gears = [];
    st.slots.forEach((_, i) => {
      const t = teethAt(i), tt = t || 22, r = tt * M / 2;
      const x = -6.2 + (ts[0] / 2 + xs[i]) * M;
      const z = .1 + Math.floor(i / 2) * .36;
      let mesh;
      if (t) {
        const brass = pick[i] != null && items[pick[i]].brass, fixed = st.slots[i] != null;
        mesh = new THREE.Mesh(gearGeometry(t, M), new THREE.MeshStandardMaterial({
          color: brass ? '#e0aa3e' : fixed ? '#9aa0a6' : (i % 4 === 1 ? '#c79a55' : '#b07a45'), metalness: .85, roughness: brass ? .22 : .38,
          emissive: brass ? '#5a3a00' : '#000', emissiveIntensity: .4 }));
        mesh.castShadow = mesh.receiveShadow = true;
      } else {
        mesh = new THREE.Mesh(new THREE.TorusGeometry(r, .07, 8, 48), new THREE.MeshBasicMaterial({ color: i === sel ? '#d4793b' : '#e9dcc1', transparent: true, opacity: .55 }));
        const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshBasicMaterial({ color: i === sel ? '#d4793b' : '#e9dcc1', transparent: true, opacity: .12 }));
        disc.userData.slot = i; mesh.add(disc);
      }
      mesh.userData.slot = i;
      mesh.position.set(x, y, z); grp.add(mesh);
      // محور
      const ax = new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .9, 12), new THREE.MeshStandardMaterial({ color: '#555', metalness: .9, roughness: .3 }));
      ax.rotation.x = Math.PI / 2; ax.position.set(x, y, -.3); grp.add(ax);
      if (i === sel && !t) { mesh.userData.pulse = true; }
      three.gears.push({ mesh, t: tt, i, empty: !t });
    });
    // سرعات نسبية
    let w = 1; three.gears.forEach((g, i) => {
      if (i === 0) g.w = 1; else if (i % 2 === 1) g.w = -three.gears[i - 1].w * three.gears[i - 1].t / g.t; else g.w = three.gears[i - 1].w;
      g.phase = i % 2 ? Math.PI / g.t : 0;
    });
    const r = ratio();
    three.ghost.rotation.z = -2 * Math.PI / st.target;
  }
  function frame(now) {
    if (!three) return;
    const dt = Math.min(.05, (now - three.last) / 1000); three.last = now;
    if (mode === 'out') { Tower.render(three.renderer, now, dt); three.raf = requestAnimationFrame(frame); return; }
    const sp = running ? 2 * Math.PI / 2.2 : .25;
    three.t += dt * sp;
    three.gears.forEach(g => {
      if (g.empty) { g.mesh.rotation.z += dt * .6; if (g.mesh.userData.pulse) g.mesh.scale.setScalar(1 + Math.sin(now / 200) * .05); }
      else g.mesh.rotation.z = three.t * g.w * 1 + g.phase;
    });
    // العقارب: الدقائق مع المحرّك، والساعات بحسب النسبة
    three.minute.rotation.z = -three.spin * 2 * Math.PI;
    const r = ratio();
    three.hour.rotation.z = r ? -three.spin * 2 * Math.PI / r : 0;
    if (running) three.spin = Math.min(1, three.spin + dt / 2.2);
    three.ghost.visible = true;
    three.lamp.intensity = 1.1 + Math.sin(now / 90) * .08 + Math.random() * .05;
    three.renderer.render(three.scene, three.cam);
    three.raf = requestAnimationFrame(frame);
  }
  function setWeight(frac) {
    if (!three) return;
    const topY = 6.2, y = -3.8 + 9 * frac;
    three.weight.position.set(-7.9, y, .6);
    three.chain.scale.y = Math.max(.01, topY - y - .65); three.chain.position.set(-7.9, (topY + y + .65) / 2, .6);
  }

  // ---------- منطق المراحل ----------
  function setup(s) {
    stage = s; pick = []; running = false; if (three) three.spin = 0;
    const st = STAGES[s]; sel = st.slots.findIndex(f => f == null);
    ui(); build();
    if (timer) timer.stop();
    timer = G.countdown(st.time, (l, t) => { G.bar($('m1Weight'), l / t); setWeight(l / t); }, () => {
      G.fail();
      G.modal('وصل الثقل إلى الأرض', '<p>توقفت الساعة قبل أن تضبطها. لا بأس، جرّب هذه المرحلة مرة أخرى.</p>', 'أعد المحاولة', () => setup(stage));
    });
    if (st.twist) { G.tone(140, .4, 'sawtooth', .2); say(G.state.hasBrass ? 'انكسر ترسان! لكن في حقيبتك قطعة نحاسية لامعة...' : 'انكسر ترسان! فكّر في ثلاثة أزواج.', 'bad'); }
  }
  function run() {
    if (running) return;
    const r = ratio(), st = STAGES[stage];
    if (r == null) { say('ركّب ترساً في كل خانة أولاً.', 'bad'); G.fail(); return; }
    running = true; three.spin = 0;
    G.tone(220, 1.6, 'sine', .06);
    const good = Math.abs(r - st.target) < 1e-9;
    setTimeout(() => {
      running = false;
      if (!good) {
        G.fail();
        say(r < st.target ? `العقرب يدور أبطأ بـ${fmt(r)} مرات فقط. نحتاج ${st.target}: اختر ترساً أكبر.` : `العقرب صار أبطأ بـ${fmt(r)} مرات، وهذا أكثر من اللازم. نحتاج ${st.target}: اختر ترساً أصغر.`, 'bad');
        setTimeout(() => { if (!running && three) three.spin = 0; }, 1500);
        return;
      }
      timer.stop();
      [0, .45, .9].forEach(d => G.tone(523, .7, 'sine', .22, d));
      say(`دنغ! دنغ! العقرب يدور أبطأ بـ${st.target} مرات بالضبط.`, 'good');
      setTimeout(() => {
        if (stage < STAGES.length - 1) return setup(stage + 1);
        const brass = pick.some(k => k != null && inv()[k].brass);
        outside('دنغ... دنغ... عادت ساعة باب الفرج تدق، وأضاءت الساحة من حولها!', false);
        Tower.setLit(1);
        [0, .9, 1.8, 2.7].forEach(d => G.tone(392, 1.2, 'sine', .25, d));
        setTimeout(() => G.complete(1, 'بوابات السوق تُفتح', `<p>دقّت ساعة باب الفرج بأوجهها الأربعة، وانفتحت بوابات السوق القديم.</p>${brass ? '<p>القطعة النحاسية من إدلب وفّرت عليك زوجاً كاملاً من التروس!</p>' : ''}
          <div class="reward"><b>مكافأة: ${window.ALEPPO_REWARDS[0].vague}</b><small>أين ستفيدك؟ لن تعرف إلا بالتجربة.</small></div>`), 4200);
      }, 1800);
    }, 2300);
  }

  function outside(text, withBtn) {
    mode = 'out'; $('m1').classList.add('out');
    $('m1Out').hidden = false; $('m1OutText').textContent = text; $('m1Enter').hidden = !withBtn;
    Tower.ensure(three.renderer); resize();
  }
  function inside() {
    mode = 'in'; $('m1').classList.remove('out'); $('m1Out').hidden = true;
    resize(); setup(0);
  }
  G.on('m1', {
    enter() {
      if (!window.THREE) { $('m1Brief').textContent = 'تعذّر تحميل محرك الرسوم ثلاثية الأبعاد.'; return; }
      init3d(); Tower.ensure(three.renderer); Tower.setLit(0, true);
      outside('منذ ليلة System Zero توقفت ساعة باب الفرج، وأُقفلت معها بوابات السوق القديم. الآلية في داخل البرج.', true);
      cancelAnimationFrame(three.raf); three.last = performance.now(); three.raf = requestAnimationFrame(frame);
    },
    leave() { if (timer) timer.stop(); if (three) cancelAnimationFrame(three.raf); }
  });
  document.addEventListener('DOMContentLoaded', () => {
    $('m1Run').addEventListener('click', run);
    $('m1Enter').addEventListener('click', () => { G.tone(330, .3, 'triangle', .15); inside(); });
    $('m1Clear').addEventListener('click', () => { if (running) return; pick = []; sel = STAGES[stage].slots.findIndex(f => f == null); ui(); build(); });
    window.addEventListener('resize', () => { if ($('m1').classList.contains('on')) resize(); });
  });
}
