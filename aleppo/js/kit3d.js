// أدوات مشتركة لمشاهد 2.5D: محرّك، كاميرا متعامدة، خامات حلبية، عناصر معمارية
const Kit = (() => {
  const rnd = (a, b) => a + Math.random() * (b - a);
  function tex(w, h, draw, rep) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
    if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
    t.anisotropy = 4; return t;
  }
  // حجر حلبي كلسي بمداميك
  const stone = (rep = [1, 1], base = [196, 180, 150]) => tex(256, 256, (x, w, h) => {
    x.fillStyle = `rgb(${base[0] - 60},${base[1] - 60},${base[2] - 60})`; x.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) for (let i = -1; i < 4; i++) {
      const ox = i * 80 + ((y / 32) % 2 ? 40 : 0), v = rnd(-22, 14);
      x.fillStyle = `rgb(${base[0] + v},${base[1] + v},${base[2] + v})`; x.fillRect(ox + 2, y + 2, 76, 28);
      for (let k = 0; k < 24; k++) { x.fillStyle = `rgba(60,45,30,${rnd(0, .16)})`; x.fillRect(ox + rnd(0, 76), y + rnd(0, 28), 2, 2); }
    }
  }, rep);
  // الأبلق: مداميك متناوبة بين الحجر الأسود والأبيض كما في العمارة المملوكية
  const ablaq = (rep = [1, 1]) => tex(256, 256, (x, w, h) => {
    for (let y = 0; y < h; y += 32) {
      const dark = (y / 32) % 3 === 2;
      for (let i = -1; i < 4; i++) {
        const ox = i * 80 + (dark ? 40 : 0), v = rnd(-12, 12);
        x.fillStyle = dark ? `rgb(${88 + v},${80 + v},${72 + v})` : `rgb(${206 + v},${190 + v},${160 + v})`;
        x.fillRect(ox, y, 80, 32); x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 2; x.strokeRect(ox, y, 80, 32);
      }
    }
  }, rep);
  const wood = (rep = [1, 1]) => tex(256, 256, (x, w, h) => {
    for (let i = 0; i < 8; i++) { const v = rnd(70, 95); x.fillStyle = `rgb(${v + 22},${v},${v - 22})`; x.fillRect(0, i * 32, w, 31); for (let k = 0; k < 8; k++) { x.strokeStyle = `rgba(30,18,8,${rnd(.1, .3)})`; x.beginPath(); x.moveTo(0, i * 32 + rnd(0, 30)); x.bezierCurveTo(w / 3, i * 32 + rnd(0, 30), w * 2 / 3, i * 32 + rnd(0, 30), w, i * 32 + rnd(0, 30)); x.stroke(); } }
  }, rep);
  // بلاط أرضي بنقشة هندسية
  const tiles = (rep = [4, 4], a = '#c9b791', b = '#8d3b2a') => tex(128, 128, (x, w) => {
    x.fillStyle = a; x.fillRect(0, 0, w, w); x.fillStyle = b;
    x.beginPath(); x.moveTo(w / 2, 8); x.lineTo(w - 8, w / 2); x.lineTo(w / 2, w - 8); x.lineTo(8, w / 2); x.fill();
    x.fillStyle = a; x.beginPath(); x.arc(w / 2, w / 2, w / 6, 0, 7); x.fill();
    x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 3; x.strokeRect(0, 0, w, w);
  }, rep);
  const M = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: .85 }, o));

  function setup(canvas, bg = '#0b0d14') {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    const scene = new THREE.Scene(); scene.background = new THREE.Color(bg);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 200);
    const S = { renderer, scene, cam, canvas, view: 12, raf: 0, last: 0, tick: null };
    S.resize = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
      renderer.setSize(w, h, false);
      let vh = S.view, vw = vh * w / h; if (vw < S.minW) { vw = S.minW; vh = vw * h / w; }
      Object.assign(cam, { left: -vw / 2, right: vw / 2, top: vh / 2, bottom: -vh / 2 }); cam.updateProjectionMatrix();
    };
    S.minW = 0;
    S.start = (tick) => {
      S.tick = tick; cancelAnimationFrame(S.raf); S.last = performance.now();
      const loop = now => { const dt = Math.min(.05, (now - S.last) / 1000); S.last = now; if (S.tick) S.tick(now, dt); renderer.render(scene, cam); S.raf = requestAnimationFrame(loop); };
      S.resize(); S.raf = requestAnimationFrame(loop);
    };
    S.stop = () => cancelAnimationFrame(S.raf);
    S.add = (geo, mat, x = 0, y = 0, z = 0, parent = scene) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
    S.pick = (e, objs) => {
      const r = canvas.getBoundingClientRect(), v = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
      const ray = new THREE.Raycaster(); ray.setFromCamera(v, cam); return ray.intersectObjects(objs, true)[0];
    };
    S.toScreen = (v3) => { const p = v3.clone().project(cam); return { x: (p.x + 1) / 2 * canvas.clientWidth, y: (1 - p.y) / 2 * canvas.clientHeight }; };
    window.addEventListener('resize', () => S.resize());
    return S;
  }
  function moonLight(scene, i = .5, pos = [-10, 18, 12], size = 14) {
    scene.add(new THREE.HemisphereLight('#7f8fc0', '#1a1418', .35));
    const d = new THREE.DirectionalLight('#b8c8ff', i); d.position.set(...pos); d.castShadow = true;
    d.shadow.mapSize.set(1024, 1024); Object.assign(d.shadow.camera, { left: -size, right: size, top: size, bottom: -size, far: 80 }); d.shadow.bias = -.0005;
    scene.add(d); return d;
  }
  // جدار بفتحة قوس مدبّب (مملوكي)
  function archWall(w, h, d, aw, ah, mat) {
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.lineTo(-w / 2, 0);
    const hole = new THREE.Path(), spring = ah - aw * .62;
    hole.moveTo(-aw / 2, 0); hole.lineTo(-aw / 2, spring);
    hole.quadraticCurveTo(-aw / 2, ah - aw * .12, 0, ah); hole.quadraticCurveTo(aw / 2, ah - aw * .12, aw / 2, spring);
    hole.lineTo(aw / 2, 0); hole.lineTo(-aw / 2, 0); s.holes.push(hole);
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 16 });
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
    g.translate(0, 0, -d / 2); return new THREE.Mesh(g, mat);
  }
  function dome(r, mat, seg = 24, ribs = false) {
    const g = new THREE.SphereGeometry(r, seg, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const m = new THREE.Mesh(g, mat); m.castShadow = true;
    if (ribs) m.scale.y = 1.1;
    return m;
  }
  // فانوس نحاسي بزجاج يتوهج (glow من 0 إلى 1)
  function lantern(withLight = true) {
    const g = new THREE.Group();
    const brass = M({ color: '#b9893f', metalness: .9, roughness: .35 });
    const glass = new THREE.MeshStandardMaterial({ color: '#3a2a12', emissive: '#ffb347', emissiveIntensity: 0, roughness: .3, transparent: true, opacity: .92 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(.18, .14, .42, 8), glass); g.add(body);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(.22, .22, 8), brass); cap.position.y = .32; g.add(cap);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(.16, .2, .08, 8), brass); base.position.y = -.25; g.add(base);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, 1.2, 4), brass); chain.position.y = 1; g.add(chain);
    let light = null; if (withLight) { light = new THREE.PointLight('#ffae4a', 0, 5, 2); g.add(light); }
    g.userData.set = v => { glass.emissiveIntensity = v * 2.2; if (light) light.intensity = v * 1.6; };
    return g;
  }
  // جزيئات بسيطة (ماء، شرر)
  function particles(n, color, size) {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) vel.push(new THREE.Vector3(), 0);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: size * 45, sizeAttenuation: false, transparent: true, opacity: .9, depthWrite: false }));
    pts.frustumCulled = false;
    pts.userData = { vel: Array.from({ length: n }, () => ({ v: new THREE.Vector3(), life: 0 })) };
    return pts;
  }
  function gear(t, mod, depth = .16) {
    const r = t * mod / 2, ro = r + mod * .95, ri = r - mod * 1.2, sh = new THREE.Shape();
    for (let i = 0; i < t; i++) {
      const a = i * 2 * Math.PI / t, d = Math.PI / t;
      [[ri, a - d * .56], [ro, a - d * .26], [ro, a + d * .26], [ri, a + d * .56]].forEach(([rr, aa], k) => (i === 0 && k === 0 ? sh.moveTo : sh.lineTo).call(sh, rr * Math.cos(aa), rr * Math.sin(aa)));
    }
    const hub = new THREE.Path(); hub.absarc(0, 0, Math.max(.04, mod * .7), 0, Math.PI * 2, true); sh.holes.push(hub);
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 8 }); g.translate(0, 0, -depth / 2); return g;
  }
  // نماذج حزمة المشروع (Kenney / Quaternius، CC0) من assets/models، موثقة في ASSETS_SOURCES.md
  // التعديل الوحيد عند التحميل: مواد Nature Kit غير المضاءة (unlit) تتحول إلى مواد قياسية لتتفاعل مع ضوء الليل والظلال
  const cache = {};
  function load(name) {
    if (!cache[name]) cache[name] = new Promise(res => {
      if (!THREE.GLTFLoader) return res(null);
      new THREE.GLTFLoader().load('assets/models/' + name + '.gltf.json', g => {
        g.scene.traverse(o => {
          if (!o.isMesh) return;
          o.castShadow = o.receiveShadow = true;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          const conv = mats.map(m => m.isMeshBasicMaterial ? new THREE.MeshStandardMaterial({ color: m.color, map: m.map, roughness: .9, metalness: 0, side: m.side }) : m);
          o.material = Array.isArray(o.material) ? conv : conv[0];
        });
        res(g.scene);
      }, undefined, () => res(null));
    });
    return cache[name];
  }
  // يضع نسخة بارتفاع محدد (h) أو بمقياس (scale) في المكان المطلوب
  function model(parent, name, { pos = [0, 0, 0], h = null, scale = 1, rotY = 0, tint = null } = {}) {
    const holder = new THREE.Group(); holder.position.set(...pos); holder.rotation.y = rotY; parent.add(holder);
    load(name).then(src => {
      if (!src) return;
      const m = src.clone(true);
      let k = scale;
      if (h) { const b = new THREE.Box3().setFromObject(m); k = h / Math.max(.001, b.max.y - b.min.y); }
      m.scale.setScalar(k);
      if (tint) m.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.multiply(new THREE.Color(tint)); } });
      holder.add(m);
    });
    return holder;
  }
  return { load, model, tex, stone, ablaq, wood, tiles, M, setup, moonLight, archWall, dome, lantern, particles, gear, rnd };
})();
