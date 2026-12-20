// الدخول ثلاثي الأبعاد للمحافظة — مشترك بين خريطة اللاعب وخريطة المدير
// المحافظة ترتفع كجزيرة، الباقي يغوص ويعتم، المهام محطات بنماذج من مواردنا، ومسار رحلة بالترتيب.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

export const SKILLC = { 'تروس': 0xffb347, 'دارات': 0x45c4ff, 'برمجة': 0xc58cff, 'موازنة': 0x3dff9a, 'نِسَب': 0xff6fae, 'منطق': 0x7dd3fc, 'قائمة': 0xffffff, 'مغامرة': 0xff4f6d, 'كل': 0xffd36b };
const MODEL = { 'تروس': ['st/gear_single.glb', 0.3, 1], 'دارات': ['st/engine_generator.glb', 0.28], 'برمجة': ['st/minecart.glb', 0.22], 'موازنة': ['st/water_tank_tower.glb', 0.38], 'نِسَب': ['st/water_tank_tower.glb', 0.38], 'منطق': ['st/pipes_panel.glb', 0.3], 'مغامرة': ['st/ornate_standing_clock.glb', 0.38], 'كل': ['st/gears_cluster.glb', 0.3, 1], 'قائمة': ['st/gears_cluster.glb', 0.3, 1] };
export const skillColor = (skill) => SKILLC[(skill || '').split(' ')[0]] ?? 0xffd36b;

export function createIsland(ctx) {
  const { scene, P, TOP, DEPTH, flyTo, sfx, controls, tween, easeOut, loadGLB, fitHeight } = ctx;
  const RAISE = 3, LIFT = DEPTH * (RAISE - 1);
  const ctlSave = { touches: { ...controls.touches }, mouse: { ...controls.mouseButtons }, minAz: controls.minAzimuthAngle, maxAz: controls.maxAzimuthAngle, minP: controls.minPolarAngle, maxP: controls.maxPolarAngle, minD: controls.minDistance };
  let dio = null;

  // شريط موحّد: رجوع، دخول العالم، اسم المحافظة، وزر إضافي حسب الخريطة
  const bar = document.createElement('div'); bar.id = 'isl-bar'; if (ctx.barBottom) bar.classList.add('bottom');
  bar.innerHTML = `<button class="btn small" id="isl-back" hidden>${ctx.backLabel || '↩ الكل'}</button><button class="btn small primary" id="isl-world" hidden>🌐 العالم</button><div class="isl-title"><b id="isl-sub"></b></div>`;
  if (ctx.barExtra) bar.appendChild(ctx.barExtra);
  document.body.appendChild(bar);
  const $b = (s) => bar.querySelector(s);
  $b('#isl-back').onclick = () => ctx.onBack && ctx.onBack();
  const setTitle = (t) => { $b('#isl-sub').textContent = t || ''; bar.classList.toggle('has-title', !!t); };
  const setVisible = (v) => bar.classList.toggle('show', v);

  function pinEl(st) {
    const el = document.createElement('button'); el.className = 'pin' + (st.state === 'done' ? ' done' : st.state === 'lock' ? ' lock' : st.state === 'cur' ? ' cur' : '');
    const col = '#' + new THREE.Color(st.color ?? skillColor(st.skill)).getHexString();
    el.innerHTML = `<i style="background:${col}">${st.state === 'lock' ? '🔒' : st.num}</i><span><b></b><small></small></span><em class="ok"></em>`;
    el.querySelector('b').textContent = st.title; el.querySelector('small').textContent = st.sub || '';
    if (st.stars) el.querySelector('.ok').textContent = '★'.repeat(st.stars);
    // اللعب الجماعي: مين داخل هالمحطة هلأ
    if (st.who && st.who.length) { const w = document.createElement('span'); w.className = 'who'; for (const p of st.who) { const i = document.createElement('i'); i.style.background = p.color; i.textContent = (p.name || '؟')[0]; i.title = p.name; w.appendChild(i); } el.appendChild(w); }
    el.onclick = (e) => { e.stopPropagation(); st.onClick && st.onClick(st); };
    return el;
  }

  async function makeStation(st, i) {
    const base = new THREE.Group();
    base.position.set(st.x, TOP + 0.1 + LIFT, st.z); base.scale.setScalar(0.001); scene.add(base); dio.stations.push(base);
    const lock = st.state === 'lock';
    const col = new THREE.Color(lock ? 0x55506a : (st.color ?? skillColor(st.skill)));
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, 0.06, 6), new THREE.MeshStandardMaterial({ color: lock ? 0x3a3546 : 0x8a7a62, roughness: 0.9 }));
    plat.position.y = 0.03; base.add(plat);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.26, 6), new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(lock ? 0.8 : 1.6), side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.062; base.add(ring);
    if (!lock) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.06, st.state === 'cur' ? 2.2 : 1.4, 12, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: st.state === 'cur' ? 0.32 : 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
      beam.position.y = st.state === 'cur' ? 1.1 : 0.75; base.add(beam);
    }
    if (st.state === 'cur') dio.pulse.push(ring);
    const lw = document.createElement('div'); lw.className = 'st-label'; const le = pinEl(st); lw.appendChild(le); le.style.animationDelay = (i * 0.12 + 0.3) + 's';
    const lab = new CSS2DObject(lw); lab.position.set(0, 0.42, 0); base.add(lab); lab.visible = !!dio.ready; dio.labels.push(lab);
    if (st.state === 'done') { const flag = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 4), new THREE.MeshBasicMaterial({ color: 0x3dff9a })); flag.position.set(0.16, 0.12, 0); base.add(flag); }
    tween(0.7, (e) => { const k = e < 0.7 ? e / 0.7 * 1.15 : 1.15 - (e - 0.7) / 0.3 * 0.15; base.scale.setScalar(Math.max(0.001, k)); }, null, (x) => x);
    const key = Object.keys(MODEL).find((k) => (st.skill || '').startsWith(k)) || 'قائمة';
    const [f, h, spin] = MODEL[key];
    const d = dio; const m = await loadGLB(f); if (!m || !dio || dio !== d || !d.stations.includes(base)) return;
    const w = fitHeight(m, h); w.position.y = 0.06; base.add(w);
    if (lock) w.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color && o.material.color.multiplyScalar(0.25); } });
    if (spin) { w.children[0].rotation.x = Math.PI / 2; if (!lock) d.spin.push(w); }
    base.userData.st = st;
  }

  // محطات متلاصقة (محافظة صغيرة متل دمشق): منوزّعها على حلقة حتى تنقرأ
  function spread(stations) {
    if (stations.length < 2) return stations;
    let md = Infinity; for (let i = 0; i < stations.length; i++) for (let j = i + 1; j < stations.length; j++) md = Math.min(md, Math.hypot(stations[i].x - stations[j].x, stations[i].z - stations[j].z));
    if (md >= 0.4) return stations;
    const cx = stations.reduce((a, q) => a + q.x, 0) / stations.length, cz = stations.reduce((a, q) => a + q.z, 0) / stations.length;
    const r = Math.max(0.55, stations.length * 0.13);
    return stations.map((q, i) => { const a = -Math.PI / 2 + (i / stations.length) * Math.PI * 2; return { ...q, x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r }; });
  }
  function buildStations(stations) {
    for (const s of dio.stations) { s.traverse((o) => { if (o.isCSS2DObject) o.element.remove(); }); scene.remove(s); }
    for (const o of dio.extra) scene.remove(o);
    dio.stations = []; dio.extra = []; dio.spin = []; dio.pulse = []; dio.labels = []; dio.spark = null;
    stations.forEach((s, i) => makeStation(s, i));
    const path = stations.filter((s) => s.path !== false);
    const pts = path.map((s) => new THREE.Vector3(s.x, TOP + 0.1 + LIFT + 0.06, s.z));
    if (pts.length > 1) {
      const curve = new THREE.CatmullRomCurve3(pts);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 120, 0.012, 6), new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      scene.add(tube); dio.extra.push(tube);
      // الجزء المنجز من الرحلة أخضر
      const doneN = path.filter((s) => s.state === 'done').length;
      if (doneN > 0 && doneN < path.length) {
        const sub = new THREE.CatmullRomCurve3(curve.getPoints(120).slice(0, Math.max(2, Math.round(120 * doneN / (path.length - 1)) + 1)));
        const t2 = new THREE.Mesh(new THREE.TubeGeometry(sub, 80, 0.016, 6), new THREE.MeshBasicMaterial({ color: 0x3dff9a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
        scene.add(t2); dio.extra.push(t2);
      }
      const spark = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 12), new THREE.MeshBasicMaterial({ color: 0xfff2c0 }));
      scene.add(spark); dio.extra.push(spark); dio.spark = { spark, curve };
      tween(1.2, (e) => { tube.material.opacity = 0.75 * e; });
    }
  }

  // iso, stations: [{x,z,num,title,sub,skill,color,state:'done'|'cur'|'lock'|'open',stars,onClick,path}]
  async function enter(iso, stations, opts = {}) {
    if (dio) return;
    const P0 = P[iso];
    dio = { iso, stations: [], extra: [], spin: [], pulse: [], labels: [], opts };
    sfx('field', 0.6, 1.2);
    for (const p of Object.values(P)) {
      if (p.iso === iso) continue;
      const y0 = p.group.position.y, u = p.mat.uniforms;
      p._y0 = y0;
      tween(1.2, (e) => { p.group.position.y = y0 - 0.5 * e; u.uDim.value = 0.85 * e; });
      p.label.visible = false; if (p.pillar) { p._pil = p.pillar.visible; p.pillar.visible = false; }
    }
    const ly = P0.landmark.position.y; dio.ly = ly;
    tween(1.4, (e) => {
      P0.mesh.scale.y = 1 + (RAISE - 1) * e;
      for (const b of P0.borders) b.position.y = LIFT * e;
      P0.landmark.position.y = ly + LIFT * e;
    }, null, easeOut);
    P0.label.visible = false; if (P0.pillar) { P0._pil = P0.pillar.visible; P0.pillar.visible = false; }
    stations = spread(stations);
    buildStations(stations);
    let cx = P0.cx, cz = P0.cz;
    if (stations.length) { cx = stations.reduce((a, s) => a + s.x, 0) / stations.length; cz = stations.reduce((a, s) => a + s.z, 0) / stations.length; }
    let r = 0.6; for (const s of stations) r = Math.max(r, Math.hypot(s.x - cx, s.z - cz));
    controls.touches.ONE = 0; controls.mouseButtons.LEFT = 0; controls.mouseButtons.RIGHT = 2;
    controls.minAzimuthAngle = -Infinity; controls.maxAzimuthAngle = Infinity; controls.minPolarAngle = 0.3; controls.maxPolarAngle = 1.25; controls.minDistance = 1.6;
    const curSt = stations.find((s) => s.state === 'cur');
    // إذا في لعبة جاية: ما في دوران تلقائي، الكاميرا بتركّز عليها (طلب المستخدم)
    controls.autoRotate = !curSt; controls.autoRotateSpeed = 0.9;
    const stopAuto = () => { controls.autoRotate = false; controls.removeEventListener('start', stopAuto); };
    controls.addEventListener('start', stopAuto); dio.stopAuto = stopAuto;
    let sxx = 0, szz = 0, sxz = 0; for (const s of stations) { const dx = s.x - cx, dz = s.z - cz; sxx += dx * dx; szz += dz * dz; sxz += dx * dz; }
    const th = 0.5 * Math.atan2(2 * sxz, sxx - szz); let yaw = -th; if (Math.cos(yaw) < 0) yaw += Math.PI;
    dio.view = { cx, cz, dist: Math.max(3.4, r * 3.4 + 2.2), yaw };
    ctx.setTargetY(LIFT + 0.15);
    $b('#isl-back').hidden = false;
    $b('#isl-world').hidden = !opts.onWorld;
    if (opts.onWorld) $b('#isl-world').onclick = () => opts.onWorld();
    setTitle(opts.title || P0.g.name); setVisible(true);
    const me = dio; await flyTo(cx, cz, dio.view.dist, 1.6, yaw, 0.9);
    if (dio === me) { dio.ready = true; for (const l of dio.labels) l.visible = true; }
    if (dio === me && curSt && stations.length > 1) {
      // انزلاق لطيف نحو اللعبة التالية وتقريب بسيط، بدون ما تطلع باقي المحطات من الشاشة
      const fx = cx + (curSt.x - cx) * 0.45, fz = cz + (curSt.z - cz) * 0.45;
      await flyTo(fx, fz, dio.view.dist * 0.85, 0.9, yaw, 0.85);
    }
  }
  function refresh(stations) { if (dio) { buildStations(spread(stations)); for (const l of dio.labels) l.visible = !!dio.ready; } }
  // تحديث شارات اللاعبين فقط بدون إعادة بناء المحطات
  function updateWho(lists) {
    if (!dio) return;
    dio.labels.forEach((l, i) => { const pin = l.element.firstChild; if (!pin) return; const old = pin.querySelector('.who'); if (old) old.remove(); const who = lists[i] || []; if (!who.length) return; const w = document.createElement('span'); w.className = 'who'; for (const p of who) { const e = document.createElement('i'); e.style.background = p.color; e.textContent = (p.name || '؟')[0]; e.title = p.name; w.appendChild(e); } pin.appendChild(w); });
  }
  function stationPos(i) { const s = dio && dio.stations[i]; return s ? s.position.clone() : null; }
  function exit(quick) {
    if (!dio) return Promise.resolve();
    const d = dio; dio = null; const P0 = P[d.iso];
    controls.autoRotate = false; controls.removeEventListener('start', d.stopAuto);
    Object.assign(controls.touches, ctlSave.touches); Object.assign(controls.mouseButtons, ctlSave.mouse);
    controls.minAzimuthAngle = ctlSave.minAz; controls.maxAzimuthAngle = ctlSave.maxAz; controls.minPolarAngle = ctlSave.minP; controls.maxPolarAngle = ctlSave.maxP; controls.minDistance = ctlSave.minD;
    for (const st of d.stations) { st.traverse((o) => { if (o.isCSS2DObject) o.element.remove(); }); scene.remove(st); }
    for (const o of d.extra) scene.remove(o);
    const dur = quick ? 0.01 : 1;
    for (const p of Object.values(P)) {
      if (p.pillar && p._pil !== undefined) { p.pillar.visible = p._pil; delete p._pil; }
      if (p.iso === d.iso) continue; const y0 = p.group.position.y, y1 = p._y0 ?? 0, u = p.mat.uniforms, dm = u.uDim.value;
      tween(dur, (e) => { p.group.position.y = y0 + (y1 - y0) * e; u.uDim.value = dm * (1 - e); });
    }
    const ly = P0.landmark.position.y;
    tween(dur, (e) => {
      P0.mesh.scale.y = RAISE - (RAISE - 1) * e;
      for (const b of P0.borders) b.position.y = LIFT * (1 - e);
      P0.landmark.position.y = ly - LIFT * e;
    });
    ctx.setTargetY(0);
    $b('#isl-back').hidden = true; $b('#isl-world').hidden = true;
    return new Promise((r) => setTimeout(r, dur * 1000 + 30));
  }
  // أسماء المحطات المتراكبة: بتصغر لدائرة الرقم بس (الحالية بتضل كاملة)
  let lastDeclutter = 0;
  function declutter(t) {
    if (!dio || !dio.ready || t - lastDeclutter < 0.4) return; lastDeclutter = t;
    const els = dio.labels.map((l) => l.element.firstChild).filter(Boolean);
    els.forEach((e) => e.classList.remove('mini'));
    const order = [...els].sort((a, b) => (b.classList.contains('cur') ? 1 : 0) - (a.classList.contains('cur') ? 1 : 0));
    const kept = [];
    for (const e of order) {
      const r = e.getBoundingClientRect();
      if (kept.some((k) => r.left < k.right && k.left < r.right && r.top < k.bottom && k.top < r.bottom)) { e.classList.add('mini'); kept.push(e.getBoundingClientRect()); }
      else kept.push(r);
    }
  }
  function tick(now) {
    if (!dio) return;
    declutter(now);
    for (const w of dio.spin) w.rotation.y = now * 0.8;
    for (const r of dio.pulse) { const s = 1 + 0.18 * Math.sin(now * 5); r.scale.set(s, s, s); }
    if (dio.spark) dio.spark.spark.position.copy(dio.spark.curve.getPoint((now * 0.12) % 1));
  }
  // إيماءات: تصغير بإصبعين داخل المحافظة = رجوع لسوريا، تكبير على محافظة من الخريطة = دخولها
  let gest = null, busy = false; 
  controls.addEventListener('start', () => { if (!gest || gest.until) gest = { d0: gest && gest.until && performance.now() < gest.until ? gest.d0 : controls.getDistance() }; });
  controls.addEventListener('end', () => { if (gest) gest.until = performance.now() + 600; });
  controls.addEventListener('change', () => {
    if (!gest || busy || (gest.until && performance.now() > gest.until)) return;
    // فقط قرص بإصبعين أو عجلة الماوس، وما في رحلة كاميرا شغّالة (الضغط على محافظة بيقرّب الكاميرا لحاله)
    if (!(maxTouches >= 2 || performance.now() - lastWheel < 700)) return;
    if (dio && !dio.ready) return;
    const d = controls.getDistance();
    if (dio) {
      if (dio.view && d > dio.view.dist * 1.45 && ctx.onBack) { busy = true; gest = null; Promise.resolve(ctx.onBack()).finally(() => { busy = false; }); }
    } else if (ctx.onZoomIn && ctx.camera && d < 9.5 && d < gest.d0 - 0.4) {
      // المحافظة الأقرب لمكان الإصبعين (أو لوسط الشاشة)
      const W = innerWidth, H = innerHeight; const pts = [...touches.values()];
      const mx = pts.length ? pts.reduce((a, q) => a + q[0], 0) / pts.length : (lastMid ? lastMid[0] : W / 2);
      const my = pts.length ? pts.reduce((a, q) => a + q[1], 0) / pts.length : (lastMid ? lastMid[1] : H / 2);
      let best = null, bd = Math.min(W, H) * 0.45; const v = new THREE.Vector3();
      for (const p of Object.values(P)) {
        if (ctx.canEnter && !ctx.canEnter(p.iso)) continue;
        v.set(p.cx, TOP, p.cz).project(ctx.camera); const sx = (v.x + 1) / 2 * W, sy = (1 - v.y) / 2 * H;
        const dd = Math.hypot(sx - mx, sy - my); if (dd < bd) { bd = dd; best = p.iso; }
      }
      if (best) { busy = true; gest = null; Promise.resolve(ctx.onZoomIn(best)).finally(() => { busy = false; }); }
    }
  });
  const touches = new Map(); let lastMid = null, maxTouches = 0, lastWheel = -1e9;
  const cvs = ctx.canvas || document.querySelector('#gl');
  cvs.addEventListener('pointerdown', (e) => { if (!touches.size) maxTouches = 0; touches.set(e.pointerId, [e.clientX, e.clientY]); maxTouches = Math.max(maxTouches, touches.size); });
  cvs.addEventListener('pointermove', (e) => { if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size > 1) { const q = [...touches.values()]; lastMid = [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2]; } });
  const up = (e) => { touches.delete(e.pointerId); }; cvs.addEventListener('pointerup', up); cvs.addEventListener('pointercancel', up);
  addEventListener('wheel', (e) => { lastMid = [e.clientX, e.clientY]; lastWheel = performance.now(); }, { passive: true });
  return { enter, exit, refresh, updateWho, tick, stationPos, setTitle, setVisible, bar, get active() { return dio ? dio.iso : null; }, LIFT };
}
