// برج ساعة باب الفرج من الخارج (مستوحى من صورة البرج الحقيقي) — مشهد البداية والفوز
const Tower = (() => {
  let T = null;
  function tex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }
  // حجر حلبي كلسي بمداميك
  const stone = (rep = 1) => {
    const t = tex(256, 256, (x, w, h) => {
      x.fillStyle = '#b7a283'; x.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 32) for (let i = -1; i < 4; i++) {
        const ox = i * 80 + ((y / 32) % 2 ? 40 : 0), v = 170 + Math.random() * 50;
        x.fillStyle = `rgb(${v},${v - 14},${v - 40})`; x.fillRect(ox + 2, y + 2, 76, 28);
        for (let k = 0; k < 30; k++) { x.fillStyle = `rgba(60,45,30,${Math.random() * .15})`; x.fillRect(ox + Math.random() * 76, y + Math.random() * 28, 2, 2); }
      }
    });
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep); return t;
  };
  const faceTex = () => tex(256, 256, (x, w) => {
    x.fillStyle = '#f1e6c9'; x.beginPath(); x.arc(w / 2, w / 2, w / 2 - 6, 0, 7); x.fill();
    x.strokeStyle = '#2a2116'; x.lineWidth = 10; x.stroke();
    x.lineWidth = 6; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; x.beginPath(); x.moveTo(w / 2 + Math.cos(a) * 96, w / 2 + Math.sin(a) * 96); x.lineTo(w / 2 + Math.cos(a) * 112, w / 2 + Math.sin(a) * 112); x.stroke(); }
  });

  function build(renderer) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0a0e1a');
    scene.fog = new THREE.Fog('#0a0e1a', 40, 80);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 120);
    cam.position.set(14, 9, 22); cam.lookAt(0, 6.2, 0);
    const S = new THREE.MeshStandardMaterial({ map: stone(1), roughness: .92 });
    const Sdark = new THREE.MeshStandardMaterial({ color: '#8a775a', roughness: .95 });
    const dark = new THREE.MeshStandardMaterial({ color: '#141210', roughness: 1 });
    const add = (geo, mat, x, y, z, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
    const tower = new THREE.Group(); scene.add(tower);

    // الأرض والرصيف
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: '#2a2a2e', roughness: 1 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
    add(new THREE.BoxGeometry(9, .35, 9), new THREE.MeshStandardMaterial({ color: '#cfc6b4', roughness: .9 }), 0, .17, 0);
    add(new THREE.BoxGeometry(8.2, .1, 8.2), new THREE.MeshStandardMaterial({ color: '#3f5a33', roughness: 1 }), 0, .38, 0);
    // سور منخفض بأعمدة حجرية وسياج حديدي
    for (let k = -4; k <= 4; k += 2) for (const [x, z] of [[k, 4.3], [4.3, k]]) add(new THREE.BoxGeometry(.4, .9, .4), new THREE.MeshStandardMaterial({ color: '#e5ddcc' }), x, .6, z);
    for (const [x, z, ry] of [[0, 4.3, 0], [4.3, 0, Math.PI / 2]]) add(new THREE.BoxGeometry(8.6, .5, .06), new THREE.MeshStandardMaterial({ color: '#1b1d1f', metalness: .6, roughness: .5 }), x, .6, z, ry);

    // القاعدة المائلة (هرم مقطوع مربع)
    const base = add(new THREE.CylinderGeometry(1.55, 2.05, 6.4, 4, 1), S, 0, 3.6, 0, Math.PI / 4);
    add(new THREE.BoxGeometry(3.2, .35, 3.2), Sdark, 0, .55, 0);
    // الكوة والباب أسفل القاعدة
    add(new THREE.BoxGeometry(1.1, 1.3, .2), dark, 0, 1.6, 1.98);
    add(new THREE.BoxGeometry(1.4, .2, .3), Sdark, 0, 2.35, 1.98);
    // زخرفة الدرع في منتصف القاعدة
    add(new THREE.CylinderGeometry(.28, .28, .1, 6), Sdark, 0, 4.3, 1.72).rotation.x = Math.PI / 2;
    // الكورنيش والمقرنصات تحت الشرفة
    add(new THREE.BoxGeometry(3.4, .35, 3.4), Sdark, 0, 6.95, 0);
    add(new THREE.CylinderGeometry(1.95, 1.6, .8, 4), S, 0, 7.5, 0, Math.PI / 4);
    // الشرفة والدرابزين
    add(new THREE.BoxGeometry(3.6, .25, 3.6), Sdark, 0, 7.95, 0);
    for (let i = -1.6; i <= 1.6; i += .4) for (const [x, z] of [[i, 1.7], [i, -1.7], [1.7, i], [-1.7, i]]) add(new THREE.BoxGeometry(.12, .45, .12), Sdark, x, 8.3, z);
    for (const [x, z, ry] of [[0, 1.7, 0], [0, -1.7, 0], [1.7, 0, Math.PI / 2], [-1.7, 0, Math.PI / 2]]) add(new THREE.BoxGeometry(3.5, .1, .16), Sdark, x, 8.55, z, ry);
    // الجذع العلوي مع فتحة الساعة الدائرية
    add(new THREE.BoxGeometry(2.1, 3, 2.1), S, 0, 9.6, 0);
    for (const [x, z] of [[1.05, 1.05], [-1.05, 1.05], [1.05, -1.05], [-1.05, -1.05]]) add(new THREE.BoxGeometry(.3, 3, .3), Sdark, x, 9.6, z);
    const faces = [];
    const fMat = new THREE.MeshStandardMaterial({ map: faceTex(), roughness: .7, emissive: '#000', emissiveIntensity: 1 });
    for (const [x, z, ry] of [[0, 1.07, 0], [1.07, 0, Math.PI / 2], [0, -1.07, Math.PI], [-1.07, 0, -Math.PI / 2]]) {
      const g = new THREE.Group(); g.position.set(x, 10.1, z); g.rotation.y = ry; scene.add(g);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(.62, .1, 10, 32), Sdark); g.add(ring);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(.56, 32), fMat); disc.position.z = .02; g.add(disc);
      const hm = new THREE.MeshStandardMaterial({ color: '#1a140c' });
      const mk = (l, w) => { const h = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(w, l, .03), hm); m.position.y = l / 2; h.add(m); h.position.z = .05; g.add(h); return h; };
      faces.push({ min: mk(.46, .05), hr: mk(.3, .08) });
    }
    // نافذة صغيرة تحت الساعة
    add(new THREE.BoxGeometry(.35, .5, .1), dark, 0, 8.9, 1.07);
    // الكورنيش العلوي والطبلة المثمنة والقبة
    add(new THREE.BoxGeometry(2.6, .3, 2.6), Sdark, 0, 11.2, 0);
    add(new THREE.CylinderGeometry(1.05, 1.15, 1.1, 8), S, 0, 11.9, 0, Math.PI / 8);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; add(new THREE.BoxGeometry(.22, .45, .05), dark, Math.sin(a) * 1.08, 11.9, Math.cos(a) * 1.08, a); }
    const dome = add(new THREE.SphereGeometry(1.05, 8, 8, 0, Math.PI * 2, 0, Math.PI / 2), S, 0, 12.45, 0, Math.PI / 8);
    dome.scale.y = 1.15;
    add(new THREE.CylinderGeometry(.06, .12, .9, 8), Sdark, 0, 14, 0);
    add(new THREE.SphereGeometry(.14, 10, 8), Sdark, 0, 14.5, 0);
    const vane = add(new THREE.BoxGeometry(.7, .14, .02), new THREE.MeshStandardMaterial({ color: '#222', metalness: .7 }), 0, 14.75, 0);

    // نخيل مثل الصورة
    function palm(x, z, h, lean) {
      const g = new THREE.Group(); g.position.set(x, .3, z); scene.add(g);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.14, .24, h, 8), new THREE.MeshStandardMaterial({ color: '#4b3b2a', roughness: 1 }));
      trunk.position.y = h / 2; trunk.rotation.z = lean; trunk.castShadow = true; g.add(trunk);
      const top = new THREE.Vector3(-Math.sin(lean) * h, h, 0);
      const fm = new THREE.MeshStandardMaterial({ color: '#233d26', roughness: .9, side: THREE.DoubleSide });
      for (let k = 0; k < 11; k++) {
        const f = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .5, 4, 1), fm);
        const pos = f.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) { const px = pos.getX(i) + 1.1; pos.setY(i, pos.getY(i) * (1 - px / 2.4) - px * px * .16); pos.setX(i, px); }
        f.geometry.computeVertexNormals();
        const p = new THREE.Group(); p.position.copy(top); p.rotation.y = k / 11 * Math.PI * 2; p.rotation.z = .25; p.add(f); f.castShadow = true; g.add(p);
      }
      return g;
    }
    // النخيل من حزمة المشروع (Kenney Nature Kit)، وتبقى النسخة المرسومة بالكود احتياطاً إن تعذّر التحميل
    if (THREE.GLTFLoader) [[-4.2, 2.2, 9, .4], [4.6, -2.5, 6.5, 1.3], [5.4, 3.5, 5, 2.2], [-3.6, -3.5, 5.5, 3]].forEach(([x, z, h, r]) => Kit.model(scene, 'tree_palm', { pos: [x, .3, z], h, rotY: r }));
    else { palm(-4.2, 2.2, 9, .06); palm(4.6, -2.5, 6.5, -.05); palm(5.4, 3.5, 5, .08); palm(-3.6, -3.5, 5.5, -.04); }

    // مبانٍ في الخلفية
    for (const [x, z, w, h] of [[-9, -8, 6, 6], [-1, -11, 7, 8], [8, -9, 6, 5], [-12, 2, 4, 7]]) {
      const b = add(new THREE.BoxGeometry(w, h, 4), new THREE.MeshStandardMaterial({ color: '#2a2722', roughness: 1 }), x, h / 2, z);
      b.userData.windows = [];
      for (let r = 1; r < h - .5; r += 1.4) for (let c = -w / 2 + .8; c < w / 2 - .4; c += 1.2) {
        const win = add(new THREE.PlaneGeometry(.45, .6), new THREE.MeshBasicMaterial({ color: '#111' }), x + c, r, z + 2.01);
        b.userData.windows.push(win);
      }
      (T_windows || (T_windows = [])).push(...b.userData.windows);
    }

    // نجوم
    const stars = new THREE.BufferGeometry(), pts = [];
    for (let i = 0; i < 300; i++) pts.push((Math.random() - .5) * 120, 20 + Math.random() * 40, -30 - Math.random() * 20);
    stars.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    scene.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: '#ffffff', size: .15 })));

    // الإضاءة: ليل وضوء قمر، ووهج أحمر لأن المحافظة "متاحة"
    const hemi = new THREE.HemisphereLight('#6b7fb0', '#141018', .35); scene.add(hemi);
    const moon = new THREE.DirectionalLight('#9fb6ff', .55); moon.position.set(-12, 22, 14); moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1024); Object.assign(moon.shadow.camera, { left: -14, right: 14, top: 18, bottom: -4, far: 70 }); scene.add(moon);
    const glow = new THREE.PointLight('#e2483c', 1.3, 14, 2); glow.position.set(2.5, 9, 3.5); scene.add(glow);
    const warm = new THREE.SpotLight('#ffcf8a', 0, 30, .5, .6, 1.2); warm.position.set(6, .6, 8); warm.target.position.set(0, 8, 0); scene.add(warm, warm.target);
    T = { scene, cam, faces, fMat, glow, warm, hemi, vane, lit: 0, target: 0, windows: T_windows, renderer };
    return T;
  }
  let T_windows = null;

  function resize(w, h) {
    if (!T) return;
    const viewH = 17.5, viewW = viewH * w / h;
    Object.assign(T.cam, { left: -viewW / 2, right: viewW / 2, top: viewH / 2, bottom: -viewH / 2 });
    T.cam.updateProjectionMatrix();
  }
  // يرسم المشهد؛ lit من 0 (مظلم ومتوقف) إلى 1 (مضيء والساعة تعمل)
  function render(renderer, now, dt) {
    T.lit += (T.target - T.lit) * Math.min(1, dt * 1.5);
    const L = T.lit;
    T.glow.color.set(L > .5 ? '#34c27a' : '#e2483c');
    T.glow.intensity = (1.3 + Math.sin(now / 300) * .25) * (L > .5 ? .8 : 1 - L);
    T.warm.intensity = L * 2.2;
    T.hemi.intensity = .35 + L * .35;
    T.fMat.emissive.setRGB(L * .55, L * .48, L * .3);
    const t = now / 1000;
    T.faces.forEach(f => {
      f.min.rotation.z = L > .5 ? -t * 2 : -.9;
      f.hr.rotation.z = L > .5 ? -t / 6 : -2.6;
    });
    T.vane.rotation.y = Math.sin(t * .4) * .6;
    T.windows.forEach((w, i) => w.material.color.set(L > .5 && (i * 7 % 5) < 3 ? '#ffcc77' : '#111'));
    renderer.render(T.scene, T.cam);
  }
  return {
    ensure(renderer) { if (!T) build(renderer); return T; }, resize, render,
    setLit(v, instant) { if (!T) return; T.target = v; if (instant) T.lit = v; }
  };
})();
