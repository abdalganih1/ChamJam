// المهمة 1: ساعة باب الفرج — غرفة الآلية داخل البرج (2.5D، three.js)
// الترتيب الهندسي كما في ساعات الأبراج: الثقل يدير أسطوانة الآلة ← الرقّاص والميزان ينظّمان السرعة
// ← قضيب نقل الحركة يصعد إلى صندوق تروس مخروطية ← محور الدقائق يخترق القرص
// ← خلف القرص "طقم العقارب": ترس المدفع (على محور الدقائق) ← عجلة الدقائق على مسمار ثابت
// ← ترس صغير على المسمار نفسه ← عجلة الساعات على أنبوب متحد المركز مع محور الدقائق.
// لأن عجلة الساعات تعود إلى مركز القرص، يجب أن تكون مسافة المحورين واحدة للزوجين: مجموع الأسنان = 40.
{
  const G = Game, $ = G.$;
  const SUM = 40, MOD = .1;
  const NAMES = ['ترس المدفع', 'عجلة الدقائق', 'ترس الدقائق', 'عجلة الساعات'];
  const STAGES = [
    { fixed: [10, null, null, null], use: [0, 1], target: 3, inv: [20, 30, 40], time: 120,
      brief: 'ترس المدفع (10 أسنان) يدور مع محور الدقائق. اختر عجلة الدقائق: يجب أن تدور أبطأ بـ3 مرات، وأن تصل إلى المسمار الثابت. المسافة بين المحورين تتسع لـ40 سنّاً بالضبط (مجموع أسنان الترسين).' },
    { fixed: [10, 30, null, null], use: [0, 1, 2, 3], target: 12, inv: [8, 10, 12, 28, 30, 32], time: 120,
      brief: 'الزوج الأول يعطي 3. عقرب الساعات يحتاج 12، إذن الزوج الثاني يجب أن يعطي 4 (لأن 3 × 4 = 12). اختر ترس الدقائق وعجلة الساعات، ومجموعهما أيضاً 40 لأن عجلة الساعات تعود إلى مركز القرص.' },
    { fixed: [null, null, null, null], use: [0, 1, 2, 3], target: 12, inv: [8, 10, 12, 28, 30, 32, 36], time: 140,
      brief: 'الوجه الشمالي للبرج: طقم العقارب مفكوك بالكامل. ركّب الترسات الأربعة بحيث تكون النسبة 12 وكل زوج مجموعه 40.' },
    { fixed: [10, 30, 8, null], use: [0, 1, 2, 3], target: 12, inv: [], time: 140, cut: true,
      brief: 'طَق! عجلة الساعات تشققت ولا يوجد بديل في الصندوق. احسب عدد أسنانها المطلوب واقطع واحدة جديدة على مخرطة التروس، أو استعمل قطعة من حقيبتك.' }
  ];
  let mode = 'out', stage = 0, pick = [], sel = 1, timer = null, three = null, running = false, extra = [];

  const inv = () => {
    const st = STAGES[stage], a = st.inv.map(t => ({ t }));
    if (st.cut && G.state.hasBrass) a.push({ t: 32, brass: true });
    return a.concat(extra);
  };
  const teeth = i => STAGES[stage].fixed[i] != null ? STAGES[stage].fixed[i] : (pick[i] != null ? inv()[pick[i]].t : null);
  function check() {
    const u = STAGES[stage].use, t = u.map(teeth);
    if (t.some(x => x == null)) return { err: 'empty' };
    const pairs = [[t[0], t[1]]]; if (u.length > 2) pairs.push([t[2], t[3]]);
    const bad = pairs.findIndex(([a, b]) => a + b !== SUM);
    const ratio = pairs.reduce((r, [a, b]) => r * b / a, 1);
    return { bad, ratio, pairs };
  }
  const fmt = r => (Math.round(r * 100) / 100).toString();

  // ---------- واجهة بلا شرح: صينية تروس بأحجامها، وهدف مرسوم ----------
  function gearSvg(t, color) {
    const r = 10 + t * .9, ro = r + 4, ri = r - 3, sz = (ro + 2) * 2, c = sz / 2; let d = '';
    for (let i = 0; i < t; i++) { const a = i * 2 * Math.PI / t, w = Math.PI / t;
      [[ri, a - w * .56], [ro, a - w * .26], [ro, a + w * .26], [ri, a + w * .56]].forEach(([rr, aa], k) => d += (i + k ? 'L' : 'M') + (c + rr * Math.cos(aa)).toFixed(1) + ' ' + (c + rr * Math.sin(aa)).toFixed(1)); }
    return `<svg width="${sz}" height="${sz}" viewBox="0 0 ${sz} ${sz}"><path d="${d}Z" fill="${color}" stroke="#00000055"/><circle cx="${c}" cy="${c}" r="${Math.max(3, r * .22)}" fill="#1a1510"/></svg>`;
  }
  function ui() {
    const st = STAGES[stage], items = inv();
    $('m1Steps').innerHTML = STAGES.map((_, i) => `<button data-s="${i}" aria-label="المرحلة ${i + 1}"><i class="${i < stage ? 'done' : i === stage ? 'cur' : ''}"></i></button>`).join('');
    $('m1Steps').querySelectorAll('button').forEach(b => b.onclick = () => { if (!running) setup(+b.dataset.s); });
    $('m1Inv').innerHTML = items.map((g, i) => `<button class="gchip ${pick.includes(i) ? 'used' : ''}" data-i="${i}" aria-label="${g.t} سنّاً">${gearSvg(g.t, g.brass ? '#e3ad3f' : g.cut ? '#d7c39a' : g.t <= 12 ? '#b3b8bc' : '#c9a050')}${g.t}</button>`).join('');
    $('m1Cut').hidden = !st.cut; $('m1Inv').hidden = !items.length;
    if (st.cut) $('m1CutGear').innerHTML = gearSvg(cutN, '#d7c39a') + cutN;
    $('m1Inv').querySelectorAll('.gchip').forEach(b => b.onclick = () => {
      const k = +b.dataset.i, at = pick.indexOf(k);
      if (at >= 0) return selectSlot(at); // ترس مركّب: اضغطه لتفكّه
      place(k);
    });
  }
  let cutN = 20, hudT0 = 0, solved = false;
  function selectSlot(i) {
    if (running) return;
    if (pick[i] != null) { pick[i] = null; G.tone(200, .06, 'triangle', .08); }
    sel = i; ui(); build(); evaluateLive();
  }
  function place(k) {
    if (running) return;
    const st = STAGES[stage];
    const free = st.use.find(i => st.fixed[i] == null && pick[i] == null);
    if (free == null) return;
    pick[free] = k; sel = free; G.tone(260 + inv()[k].t * 5, .09, 'triangle', .1);
    const nxt = st.use.find(i => st.fixed[i] == null && pick[i] == null); if (nxt != null) sel = nxt;
    ui(); build(); evaluateLive();
  }
  // يقيّم بعد كل حركة: لا زر تشغيل
  function evaluateLive() {
    const c = check(), st = STAGES[stage]; hudT0 = performance.now();
    if (c.err) return;
    if (c.bad >= 0) { G.fail(); say('✕', 'bad'); return; }
    if (Math.abs(c.ratio - st.target) < 1e-9) { running = true; setTimeout(win, 3000); }
  }
  function say(t, kind = '') {
    const el = $('m1Say'); el.textContent = t; el.className = 'speech on ' + kind;
    clearTimeout(say.t); say.t = setTimeout(() => el.classList.remove('on'), 1800);
  }
  // ساعة الهدف الصغيرة: العقرب البرتقالي يجب أن يقف على الخط الأخضر بعد دورة كاملة للعقرب الأسود
  function drawGoal(now) {
    const st = STAGES[stage], c = check(), p = ((now - hudT0) % 3000) / 3000;
    const ok = !c.err && c.bad < 0, jam = !c.err && c.bad >= 0;
    const ga = 360 / st.target, ha = ok ? p * 360 / c.ratio : 0, ma = p * 360;
    const pt = (a, r) => [50 + Math.sin(a * Math.PI / 180) * r, 50 - Math.cos(a * Math.PI / 180) * r].map(v => v.toFixed(1)).join(' ');
    const big = ga > 180 ? 1 : 0, hit = ok && Math.abs(c.ratio - st.target) < 1e-9;
    $('m1Goal').innerHTML = `<circle cx="50" cy="50" r="44" fill="#efe4c8"/>
      <path d="M50 50 L50 6 A44 44 0 ${big} 1 ${pt(ga, 44)} Z" fill="#34c27a" opacity=".28"/>
      <line x1="50" y1="50" x2="${pt(ga, 44).split(' ')[0]}" y2="${pt(ga, 44).split(' ')[1]}" stroke="#1f9a5a" stroke-width="4"/>
      <line x1="50" y1="50" x2="${pt(ma, 38).split(' ')[0]}" y2="${pt(ma, 38).split(' ')[1]}" stroke="#2a2116" stroke-width="2.5"/>
      <line x1="50" y1="50" x2="${pt(ha, 28).split(' ')[0]}" y2="${pt(ha, 28).split(' ')[1]}" stroke="${jam ? '#e2483c' : '#d4793b'}" stroke-width="6" stroke-linecap="round"/>
      <circle cx="50" cy="50" r="4" fill="#2a2116"/>
      ${jam ? '<text x="50" y="74" text-anchor="middle" font-size="26" fill="#e2483c" font-weight="800">✕</text>' : ''}
      ${hit ? '<circle cx="50" cy="50" r="46" fill="none" stroke="#34c27a" stroke-width="5"/>' : ''}
      <text x="50" y="108" text-anchor="middle" font-size="14" font-weight="800" fill="#e9dcc1" direction="ltr" unicode-bidi="bidi-override">÷ ${st.target}</text>`;
  }

  // ---------- مواد وأشكال ----------
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }
  const stoneTex = (rep) => {
    const t = canvasTex(512, 512, (x, w, h) => {
      x.fillStyle = '#7d6a4d'; x.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 64) for (let i = -1; i < 4; i++) {
        const ox = i * 160 + ((y / 64) % 2 ? 80 : 0), v = 150 + Math.random() * 45;
        x.fillStyle = `rgb(${v},${v - 16},${v - 45})`; x.fillRect(ox + 3, y + 3, 154, 58);
        for (let k = 0; k < 40; k++) { x.fillStyle = `rgba(40,30,20,${Math.random() * .18})`; x.fillRect(ox + Math.random() * 154, y + Math.random() * 58, 3, 3); }
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); return t;
  };
  const woodTex = () => {
    const t = canvasTex(512, 512, (x, w) => {
      for (let i = 0; i < 8; i++) { const v = 70 + Math.random() * 25; x.fillStyle = `rgb(${v + 20},${v},${v - 20})`; x.fillRect(0, i * 64, w, 62); for (let k = 0; k < 14; k++) { x.strokeStyle = `rgba(30,18,8,${.1 + Math.random() * .2})`; x.beginPath(); x.moveTo(0, i * 64 + Math.random() * 60); x.bezierCurveTo(w / 3, i * 64 + Math.random() * 60, w * 2 / 3, i * 64 + Math.random() * 60, w, i * 64 + Math.random() * 60); x.stroke(); } }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); return t;
  };
  // القرص من الخلف: زجاج حليبي يضيئه القمر، والأرقام معكوسة لأننا نراها من الداخل
  const dialBackTex = () => canvasTex(512, 512, (x, s) => {
    x.translate(s, 0); x.scale(-1, 1);
    const g = x.createRadialGradient(s / 2, s / 2, 20, s / 2, s / 2, s / 2); g.addColorStop(0, '#f4ecd6'); g.addColorStop(1, '#cfc2a0');
    x.fillStyle = g; x.beginPath(); x.arc(s / 2, s / 2, s / 2 - 2, 0, 7); x.fill();
    x.fillStyle = 'rgba(40,30,20,.45)'; x.font = '700 50px "Reem Kufi", serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    ['١٢', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩', '١٠', '١١'].forEach((n, i) => { const a = i * Math.PI / 6 - Math.PI / 2; x.fillText(n, s / 2 + Math.cos(a) * (s / 2 - 48), s / 2 + Math.sin(a) * (s / 2 - 46)); });
    x.strokeStyle = 'rgba(40,30,20,.35)'; x.lineWidth = 4; x.beginPath(); x.arc(s / 2, s / 2, s / 2 - 90, 0, 7); x.stroke();
  });
  function gearGeometry(t, M, depth = .16) {
    const r = t * M / 2, ro = r + M * .95, ri = r - M * 1.2, sh = new THREE.Shape();
    for (let i = 0; i < t; i++) {
      const a = i * 2 * Math.PI / t, d = Math.PI / t;
      [[ri, a - d * .56], [ro, a - d * .26], [ro, a + d * .26], [ri, a + d * .56]].forEach(([rr, aa], k) => (i === 0 && k === 0 ? sh.moveTo : sh.lineTo).call(sh, rr * Math.cos(aa), rr * Math.sin(aa)));
    }
    const hub = new THREE.Path(); hub.absarc(0, 0, Math.max(.05, M * .7), 0, Math.PI * 2, true); sh.holes.push(hub);
    if (t >= 24) { // أذرع العجلة
      const n = t >= 32 ? 6 : 4, rIn = M * 2.2 + .05, rOut = ri - M * 1.1;
      for (let k = 0; k < n; k++) {
        const a0 = k * 2 * Math.PI / n + .22, a1 = (k + 1) * 2 * Math.PI / n - .22, h = new THREE.Path();
        h.absarc(0, 0, rOut, a0, a1, false); h.absarc(0, 0, rIn, a1, a0, true); sh.holes.push(h);
      }
    }
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: .015, bevelSize: .012, bevelSegments: 1, curveSegments: 12 });
    g.translate(0, 0, -depth / 2); return g;
  }
  const brassMat = (c = '#c8a052', rough = .32) => new THREE.MeshStandardMaterial({ color: c, metalness: .9, roughness: rough });
  let ironMat, steelMat;

  // ---------- بناء الغرفة ----------
  let C, DIR;
  function init3d() {
    if (three) return;
    ironMat = new THREE.MeshStandardMaterial({ color: '#2b2d30', metalness: .7, roughness: .5 });
    steelMat = new THREE.MeshStandardMaterial({ color: '#9da3a8', metalness: .95, roughness: .25 });
    C = new THREE.Vector3(0, 3.4, -2.4); DIR = new THREE.Vector3(.8, .6, 0);
    const cv = $('m1Cv');
    const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#0c0a0d');
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 100);
    cam.position.set(8, 6.5, 14); cam.lookAt(.4, 1.6, -1);
    const add = (geo, mat, x, y, z, parent = scene) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };

    // الجدار الخلفي وفيه فتحة القرص، وجدار جانبي يغلق الزاوية
    const wallShape = new THREE.Shape(); wallShape.moveTo(-7, -4); wallShape.lineTo(7, -4); wallShape.lineTo(7, 8); wallShape.lineTo(-7, 8); wallShape.lineTo(-7, -4);
    const hole = new THREE.Path(); hole.absarc(C.x, C.y, 2.75, 0, Math.PI * 2, true); wallShape.holes.push(hole);
    const wallGeo = new THREE.ShapeGeometry(wallShape, 48);
    const uv = wallGeo.attributes.uv, wp = wallGeo.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (wp.getX(i) + 7) / 14, (wp.getY(i) + 4) / 12);
    const wall = add(wallGeo, new THREE.MeshStandardMaterial({ map: stoneTex([2.2, 2]), roughness: .95 }), 0, 0, -2.7); wall.castShadow = false;
    add(new THREE.PlaneGeometry(9, 12), new THREE.MeshStandardMaterial({ map: stoneTex([1.4, 2]), roughness: 1 }), -6, 2, 1.8).rotation.y = Math.PI / 2;
    // إطار القرص والزجاج الحليبي يضيئه القمر من الخارج
    add(new THREE.TorusGeometry(2.72, .14, 12, 72), ironMat, C.x, C.y, -2.62);
    add(new THREE.CircleGeometry(2.66, 72), new THREE.MeshStandardMaterial({ map: dialBackTex(), emissive: '#d9cfae', emissiveIntensity: .32, roughness: .6 }), C.x, C.y, -2.66);
    // ظلّا العقربين الخارجيين على الزجاج
    const shadowMat = new THREE.MeshBasicMaterial({ color: '#1a140c', transparent: true, opacity: .55 });
    const mkShadow = (len, w) => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.PlaneGeometry(w, len), shadowMat); m.position.y = len / 2 - .2; g.add(m); g.position.set(C.x, C.y, -2.64); scene.add(g); return g; };
    const minShadow = mkShadow(2.1, .1), hrShadow = mkShadow(1.4, .2);
    // المسمار الثابت لعجلة الدقائق على كتيفة حديدية مثبتة بإطار القرص
    const stud = C.clone().add(DIR.clone().multiplyScalar(SUM * MOD / 2));
    const arm = add(new THREE.BoxGeometry(.14, 2.2, .08), ironMat, stud.x + .5, stud.y + .85, -2.56); arm.rotation.z = -.55;
    add(new THREE.CylinderGeometry(.05, .05, .9, 12), steelMat, stud.x, stud.y, -2.1).rotation.x = Math.PI / 2;
    // محور الدقائق يمر من مركز القرص إلى صندوق التروس المخروطية
    add(new THREE.CylinderGeometry(.06, .06, 1.9, 16), steelMat, C.x, C.y, -1.7).rotation.x = Math.PI / 2;
    add(new THREE.BoxGeometry(.45, .45, .45), ironMat, C.x, C.y, -.55);
    const bev1 = add(new THREE.ConeGeometry(.32, .25, 20, 1, true), brassMat(), C.x, C.y, -.95); bev1.rotation.x = -Math.PI / 2;
    // قضيب نقل الحركة ينزل إلى الآلة
    const rod = add(new THREE.CylinderGeometry(.05, .05, C.y + 1.4, 12), steelMat, C.x, (C.y - 1.4) / 2, -.55);
    // أرضية خشبية
    add(new THREE.PlaneGeometry(14, 9), new THREE.MeshStandardMaterial({ map: woodTex(), roughness: .9 }), 0, -3.2, 1.8).rotation.x = -Math.PI / 2;
    // الآلة: إطار حديدي مسطح مع أسطوانة الثقل وعجلة كبرى وعجلة الميزان
    const mv = new THREE.Group(); mv.position.set(.2, -2.2, .1); scene.add(mv);
    add(new THREE.BoxGeometry(4.2, .16, .16), ironMat, 0, 0, -.55, mv); add(new THREE.BoxGeometry(4.2, .16, .16), ironMat, 0, 0, .55, mv);
    [-2, 2].forEach(x => add(new THREE.BoxGeometry(.16, .16, 1.26), ironMat, x, 0, 0, mv));
    [-2, 2].forEach(x => [-.55, .55].forEach(z => add(new THREE.BoxGeometry(.18, 1, .18), ironMat, x, -.55, z, mv)));
    [-1.3, -.1, 1.1].forEach(x => [-.55, .55].forEach(z => add(new THREE.BoxGeometry(.1, .9, .1), ironMat, x, .5, z, mv)));
    const barrel = add(new THREE.CylinderGeometry(.42, .42, .8, 28), new THREE.MeshStandardMaterial({ color: '#4b3a28', roughness: .8 }), -1.3, .75, 0, mv); barrel.rotation.x = Math.PI / 2;
    const great = add(gearGeometry(48, .06, .08), brassMat('#b98f45'), -1.3, .75, .45, mv);
    const second = add(gearGeometry(12, .06, .1), steelMat, -.1, .75, .45, mv);
    const secWheel = add(gearGeometry(36, .06, .08), brassMat('#c8a052'), -.1, .75, -.42, mv);
    const escPin = add(gearGeometry(10, .06, .1), steelMat, 1.1, .75, -.42, mv);
    const escape = add(gearGeometry(30, .045, .06), brassMat('#d6b062', .25), 1.1, .75, .3, mv);
    const bev2 = add(new THREE.ConeGeometry(.3, .22, 20, 1, true), brassMat(), -.2, 1.45, -.65, mv);
    // المرساة والرقّاص الطويل
    const anchor = new THREE.Group(); anchor.position.set(1.1, 1.45, .3); mv.add(anchor);
    add(new THREE.BoxGeometry(1.1, .08, .06), steelMat, 0, 0, 0, anchor);
    [-.5, .5].forEach(x => add(new THREE.BoxGeometry(.06, .45, .06), steelMat, x, -.22, 0, anchor));
    const pend = new THREE.Group(); pend.position.set(1.1, 1.6, .7); mv.add(pend);
    add(new THREE.CylinderGeometry(.03, .03, 4.6, 8), steelMat, 0, -2.3, 0, pend);
    add(new THREE.CylinderGeometry(.42, .42, .2, 32), brassMat('#c49a4c', .2), 0, -4.55, 0, pend).rotation.x = Math.PI / 2;
    // الثقل والكابل عبر بكرة في السقف
    add(new THREE.CylinderGeometry(.25, .25, .12, 24), ironMat, -3.6, 6.2, .1).rotation.x = Math.PI / 2;
    const weight = add(new THREE.CylinderGeometry(.42, .5, 1.3, 24), new THREE.MeshStandardMaterial({ color: '#3a3b40', metalness: .8, roughness: .35 }), -3.85, 0, .1);
    const cableUp = add(new THREE.CylinderGeometry(.025, .025, 1, 6), steelMat, 0, 0, .1);
    const cableDown = add(new THREE.CylinderGeometry(.025, .025, 1, 6), steelMat, -3.85, 0, .1);

    // الإضاءة
    scene.add(new THREE.HemisphereLight('#ffe7c7', '#140f18', .38));
    const moon = new THREE.DirectionalLight('#b9c9ff', .55); moon.position.set(1, 5, -12); scene.add(moon);
    const key = new THREE.DirectionalLight('#ffe2b8', .75); key.position.set(6, 10, 9); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -10, right: 10, top: 10, bottom: -8 }); scene.add(key);
    const lamp = new THREE.PointLight('#ff9a3c', 1.1, 14, 2); lamp.position.set(3.6, 5.2, 1.5); scene.add(lamp);
    add(new THREE.SphereGeometry(.18, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffc46b' }), 3.6, 5.2, 1.5);
    add(new THREE.CylinderGeometry(.01, .01, 2.5, 4), ironMat, 3.6, 6.5, 1.5);

    const work = new THREE.Group(); scene.add(work);
    three = { renderer, scene, cam, work, minShadow, hrShadow, weight, cableUp, cableDown, lamp, pend, anchor, rod, bev1, bev2, barrel, great, second, secWheel, escPin, escape, stud, gears: [], t: 0, last: performance.now(), raf: 0, ray: new THREE.Raycaster() };
    cv.addEventListener('pointerdown', e => {
      if (mode !== 'in' || running) return;
      const r = cv.getBoundingClientRect(), v = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
      three.ray.setFromCamera(v, cam);
      const hit = three.ray.intersectObjects(work.children, true).find(h => h.object.userData.slot != null);
      if (hit && STAGES[stage].fixed[hit.object.userData.slot] == null) selectSlot(hit.object.userData.slot);
    });
    resize();
  }
  function resize() {
    if (!three) return;
    const cv = $('m1Cv'), w = cv.clientWidth, h = cv.clientHeight;
    three.renderer.setSize(w, h, false);
    Tower.resize(w, h);
    const ow = Math.max(13.2 * w / h, 12.5), oh = ow * h / w;
    Object.assign(three.cam, { left: -ow / 2, right: ow / 2, top: oh / 2, bottom: -oh / 2 });
    three.cam.updateProjectionMatrix();
  }

  // ---------- طقم العقارب حسب اختيار اللاعب ----------
  function build() {
    if (!three) return;
    const grp = three.work;
    while (grp.children.length) { const o = grp.children.pop(); o.traverse(m => { if (m.geometry) m.geometry.dispose(); }); }
    const st = STAGES[stage], items = inv();
    three.gears = [];
    const zPlane = [-2.35, -2.35, -2.08, -2.08];
    const t = [0, 1, 2, 3].map(teeth);
    const d1 = t[0] && t[1] ? (t[0] + t[1]) * MOD / 2 : SUM * MOD / 2;
    const s = C.clone().add(DIR.clone().multiplyScalar(d1));
    const pos = [C, s, s, C];
    st.use.forEach(i => {
      const tt = t[i], p = pos[i];
      const wrong = (i === 1 && tt && t[0] && t[0] + tt !== SUM) || ((i === 2 || i === 3) && t[2] && t[3] && t[2] + t[3] !== SUM);
      let mesh;
      if (tt) {
        const k = pick[i] != null ? items[pick[i]] : {};
        mesh = new THREE.Mesh(gearGeometry(tt, MOD, i % 3 === 0 ? .12 : .1), new THREE.MeshStandardMaterial({
          color: wrong ? '#c0503f' : k.brass ? '#e3ad3f' : k.cut ? '#d7c39a' : (i % 3 === 0 ? '#b3b8bc' : '#c9a050'),
          metalness: .88, roughness: k.brass ? .2 : .32, emissive: wrong ? '#3a0a05' : '#000000' }));
        mesh.castShadow = mesh.receiveShadow = true;
      } else {
        const r = (i % 3 === 0 ? 10 : 30) * MOD / 2, col = i === sel ? '#d4793b' : '#e9dcc1';
        mesh = new THREE.Mesh(new THREE.TorusGeometry(r, .035, 8, 48), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .85 }));
        const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .15 }));
        disc.userData.slot = i; mesh.add(disc); mesh.userData.pulse = i === sel;
      }
      mesh.userData.slot = i; mesh.position.set(p.x, p.y, zPlane[i]); grp.add(mesh);
      three.gears.push({ mesh, i, t: tt || 20, empty: !tt });
    });
    if (st.use.includes(3)) { const pipe = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, .5, 16), brassMat()); pipe.rotation.x = Math.PI / 2; pipe.position.set(C.x, C.y, -2.25); grp.add(pipe); }
    if (t[0] && t[1] && t[0] + t[1] !== SUM) { // خط أحمر: العجلة لا تصل إلى المسمار
      const a = three.stud, g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(a.x, a.y, -2.2), new THREE.Vector3(s.x, s.y, -2.2)]);
      grp.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: '#ff5a4a' })));
    }
  }
  function speeds() {
    const t = [0, 1, 2, 3].map(teeth), w = [1, 0, 0, 0];
    if (t[0] && t[1]) w[1] = -t[0] / t[1];
    w[2] = w[1];
    if (t[2] && t[3]) w[3] = -w[2] * t[2] / t[3];
    return w;
  }
  function frame(now) {
    if (!three) return;
    const dt = Math.min(.05, (now - three.last) / 1000); three.last = now;
    if (mode === 'out') { Tower.render(three.renderer, now, dt); three.raf = requestAnimationFrame(frame); return; }
    three.t += dt * (running ? 2 * Math.PI / 2.4 : .35);
    const w = speeds(), th = three.t;
    three.gears.forEach(g => {
      if (g.empty) { if (g.mesh.userData.pulse) g.mesh.scale.setScalar(1 + Math.sin(now / 180) * .06); return; }
      g.mesh.rotation.z = th * w[g.i] + (g.i % 2 ? Math.PI / g.t : 0);
    });
    // من داخل البرج يظهر ظل العقرب وهو يدور بعكس اتجاه عقارب الساعة
    three.minShadow.rotation.z = th;
    const c = check();
    three.hrShadow.rotation.z = (!c.err && c.bad < 0) ? th * Math.abs(STAGES[stage].use.length > 2 ? w[3] : w[1]) + .9 : .9;
    three.rod.rotation.y = th; three.bev1.rotation.y = th; three.bev2.rotation.y = th;
    three.barrel.rotation.y = -th / 8; three.great.rotation.z = -th / 8; three.second.rotation.z = th / 2; three.secWheel.rotation.z = th / 2;
    three.escPin.rotation.z = -th * 1.8; three.escape.rotation.z = -Math.floor(now / 1000) * (2 * Math.PI / 30);
    const swing = Math.sin(now / 1000 * Math.PI) * .12; // ضربة كل ثانية
    three.pend.rotation.z = swing; three.anchor.rotation.z = swing * .8;
    three.lamp.intensity = 1.05 + Math.sin(now / 90) * .06 + Math.random() * .05;
    drawGoal(now);
    three.renderer.render(three.scene, three.cam);
    three.raf = requestAnimationFrame(frame);
  }
  function setWeight(frac) {
    if (!three) return;
    const top = 6.2, y = -2.6 + 7.6 * frac;
    three.weight.position.y = y;
    three.cableDown.scale.y = Math.max(.01, top - y - .65); three.cableDown.position.y = (top + y + .65) / 2;
    const a = new THREE.Vector3(-1.1, -1.45, .1), b = new THREE.Vector3(-3.35, 6.2, .1);
    three.cableUp.position.copy(a.clone().add(b).multiplyScalar(.5)); three.cableUp.scale.y = a.distanceTo(b);
    three.cableUp.rotation.z = Math.atan2(-(b.x - a.x), b.y - a.y);
  }

  // ---------- منطق المراحل ----------
  function setup(s) {
    stage = s; pick = []; extra = []; running = false; hudT0 = performance.now(); cutN = 20;
    const st = STAGES[s]; sel = st.use.find(i => st.fixed[i] == null); if (sel == null) sel = -1;
    ui(); build();
    if (timer) timer.stop();
    timer = G.countdown(st.time, (l, t) => { G.bar($('m1Weight'), l / t); setWeight(l / t); }, () => {
      G.fail();
      G.modal('وصل الثقل إلى الأرض', '<p>توقفت الآلة قبل أن تُضبط العقارب. لا بأس، جرّب هذه المرحلة مرة أخرى.</p>', 'أعد المحاولة', () => setup(stage));
    });
    if (st.cut) { G.tone(140, .4, 'sawtooth', .2); say('طَق!', 'bad'); }
  }
  function cutGear() {
    if (running) return;
    extra.push({ t: cutN, cut: true }); G.tone(900, .5, 'sawtooth', .05); G.tone(1100, .4, 'sawtooth', .04, .15);
    ui(); place(inv().length - 1);
  }
  function win() {
    timer.stop();
    [0, .45, .9].forEach(d => G.tone(523, .7, 'sine', .22, d));
    say('✓', 'good');
    setTimeout(() => {
      if (stage < STAGES.length - 1) return setup(stage + 1);
      const brass = pick.some(k => k != null && inv()[k].brass);
      outside('دنغ... دنغ... عادت ساعة باب الفرج تدق!', false);
      Tower.setLit(1);
      [0, .9, 1.8, 2.7].forEach(d => G.tone(392, 1.2, 'sine', .25, d));
      setTimeout(() => G.complete(1, 'بوابات السوق تُفتح', `${brass ? '<p>العجلة النحاسية من إيبلا وفّرت عليك قطع ترس جديد!</p>' : ''}
        <div class="reward"><b>مكافأة: ${window.ALEPPO_REWARDS[0].vague}</b></div>`), 4200);
    }, 1400);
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
      outside('ساعة باب الفرج متوقفة منذ ليلة System Zero.', true);
      cancelAnimationFrame(three.raf); three.last = performance.now(); three.raf = requestAnimationFrame(frame);
    },
    leave() { if (timer) timer.stop(); if (three) cancelAnimationFrame(three.raf); }
  });
  document.addEventListener('DOMContentLoaded', () => {
    $('m1Enter').addEventListener('click', () => { G.tone(330, .3, 'triangle', .15); inside(); });
    $('m1CutBtn').addEventListener('click', cutGear);
    $('m1CutMinus').addEventListener('click', () => { cutN = Math.max(6, cutN - 1); ui(); });
    $('m1CutPlus').addEventListener('click', () => { cutN = Math.min(60, cutN + 1); ui(); });
    window.addEventListener('resize', () => { if ($('m1').classList.contains('on')) resize(); });
  });
}
