// خريطة المدير: كل ألعاب المحافظات الخمس كنقاط داخل المحافظة
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { loadRegistry, openGame, openWorld } from './games.js';

export const FIVE = ['SYR-ID', 'SYR-HL', 'SYR-HM', 'SYR-HI', 'SYR-DI'];
const SKILLC = { 'تروس': 0xffb347, 'دارات': 0x45c4ff, 'برمجة': 0xc58cff, 'موازنة': 0x3dff9a, 'نِسَب': 0xff6fae, 'منطق': 0x7dd3fc, 'قائمة': 0xffffff, 'مغامرة': 0xff4f6d };

export function createDirector(ctx) {
  const { scene, P, proj, TOP, DEPTH, flyTo, sfx, $, controls, tween, easeOut, loadGLB, fitHeight } = ctx;
  const RAISE = 3, LIFT = DEPTH * (RAISE - 1);
  const MODEL = { 'تروس': ['st/gear_single.glb', 0.3, 1], 'دارات': ['st/engine_generator.glb', 0.28], 'برمجة': ['st/minecart.glb', 0.22], 'موازنة': ['st/water_tank_tower.glb', 0.38], 'نِسَب': ['st/water_tank_tower.glb', 0.38], 'منطق': ['st/pipes_panel.glb', 0.3], 'مغامرة': ['st/ornate_standing_clock.glb', 0.38], 'كل': ['st/gears_cluster.glb', 0.3, 1], 'قائمة': ['st/gears_cluster.glb', 0.3, 1] };
  let dio = null; const ctlSave = { touches: { ...controls.touches }, mouse: { ...controls.mouseButtons }, minAz: controls.minAzimuthAngle, maxAz: controls.maxAzimuthAngle, minP: controls.minPolarAngle, maxP: controls.maxPolarAngle, minD: controls.minDistance };
  let reg = { games: [], stamp: {} }; let cur = null; const pins = [];
  const bar = document.createElement('div'); bar.id = 'dir-bar';
  bar.innerHTML = `<button class="btn small" id="dir-back" hidden>↩ كل المحافظات</button><button class="btn small primary" id="dir-world" hidden>🌐 ادخل العالم</button><div class="dir-title"><b>خريطة المدير</b><small id="dir-sub">اضغط على محافظة لترى ألعابها</small></div><a class="btn small" href="#" id="dir-campaign">🎮 الحملة</a>`;
  document.body.appendChild(bar);
  const DONE_KEY = 'radaa.dir.done'; let doneMap = {}; try { doneMap = JSON.parse(localStorage.getItem(DONE_KEY) || '{}'); } catch (e) {}
  $('#dir-back').onclick = () => overview();
  $('#dir-campaign').onclick = (e) => { e.preventDefault(); location.hash = ''; location.reload(); };

  function paint() {
    for (const p of Object.values(P)) {
      const on = FIVE.includes(p.iso); const u = p.mat.uniforms;
      u.uFrom.value = u.uTo.value = on ? 2 : 0; u.uMix.value = 1; u.uAvail.value = 0; u.uHack.value = 0;
      for (const b of p.borders) { b.material.color.set(on ? 0x22c070 : 0x1a1228); b.material.linewidth = on ? 2.6 : 1.2; }
      p.group.position.y = on ? 0.1 : 0;
      p.label.visible = on;
      p.ring.visible = p.core.visible = false;
      p.landmark.traverse((o) => { if (o.isMesh && o.userData.base) { o.material.color.copy(on ? o.userData.base.color : new THREE.Color(0x07060c)); } });
      if (on) {
        const n = reg.games.filter((g) => g.gov === p.iso).length;
        p.el.className = 'plabel green main'; p.el.style.pointerEvents = 'auto'; p.el.style.cursor = 'pointer'; p.el.onclick = (e) => { e.stopPropagation(); focus(p.iso); }; p.el.innerHTML = `<span class="st">${n}</span><span>${p.g.name}</span>`;
      }
    }
  }
  function buildPins() {
    const byGov = {};
    reg.games.forEach((g, i) => {
      const p = P[g.gov]; if (!p) return;
      const k = (byGov[g.gov] = (byGov[g.gov] || 0) + 1);
      let x, z;
      if (g.at) [x, z] = proj(...g.at); else { const a = k * 2.1; x = p.cx + Math.cos(a) * 0.5; z = p.cz + Math.sin(a) * 0.5; }
      const col = SKILLC[(g.skill || '').split(' ')[0]] ?? 0xffd36b;
      const grp = new THREE.Group(); grp.position.set(x, TOP + 0.1, z); scene.add(grp);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.45, 6), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.7 }));
      pole.position.y = 0.225; grp.add(pole);
      const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(1.8) }));
      head.position.y = 0.5; grp.add(head);
      const disc = new THREE.Mesh(new THREE.RingGeometry(0.05, 0.09, 32), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
      disc.rotation.x = -Math.PI / 2; disc.position.y = 0.005; grp.add(disc);
      const w = document.createElement('div'); const el = document.createElement('button'); el.className = 'pin'; w.appendChild(el);
      el.innerHTML = `<i style="background:#${new THREE.Color(col).getHexString()}">${k}</i><span><b></b><small></small></span><em class="ok"></em>`;
      const st = doneMap[g.path]; if (st) { el.classList.add('done'); el.querySelector('.ok').textContent = '★'.repeat(st); }
      el.querySelector('b').textContent = g.title; el.querySelector('small').textContent = g.skill || '';
      el.onclick = (e) => { e.stopPropagation(); open(g); };
      const lab = new CSS2DObject(w); lab.position.set(0, 0.5, 0); grp.add(lab); lab.visible = false;
      pins.push({ g, grp, head, disc, w: lab, el, phase: i });
    });
  }
  function open(g) {
    openGame(g, `${P[g.gov].g.name} · ${g.title}`, (stars) => {
      doneMap[g.path] = Math.max(doneMap[g.path] || 0, stars); try { localStorage.setItem(DONE_KEY, JSON.stringify(doneMap)); } catch (e) {}
      const pin = pins.find((p) => p.g === g);
      if (pin) { pin.el.classList.add('done'); pin.el.querySelector('.ok').textContent = '★'.repeat(doneMap[g.path]); ctx.celebrate && ctx.celebrate(pin.grp.position); }
    });
  }
  // ——— الدخول ثلاثي الأبعاد للمحافظة ———
  async function focus(iso) {
    if (!FIVE.includes(iso) || dio) return;
    cur = iso; const P0 = P[iso]; const gs = pins.filter((p) => p.g.gov === iso);
    dio = { iso, stations: [], extra: [], spin: [] };
    sfx('field', 0.6, 1.2);
    // باقي المحافظات تغوص وتعتم
    for (const p of Object.values(P)) {
      if (p.iso === iso) continue;
      const y0 = p.group.position.y, u = p.mat.uniforms;
      tween(1.2, (e) => { p.group.position.y = y0 - 0.5 * e; u.uDim.value = 0.85 * e; });
      p.label.visible = false;
    }
    for (const p of pins) { p.grp.visible = false; p.w.visible = false; }
    // المحافظة ترتفع كجزيرة
    const ly = P0.landmark.position.y;
    tween(1.4, (e) => {
      P0.mesh.scale.y = 1 + (RAISE - 1) * e;
      for (const b of P0.borders) b.position.y = LIFT * e;
      P0.landmark.position.y = ly + LIFT * e;
    }, null, easeOut);
    P0.label.visible = false;
    // المحطات
    let cx = P0.cx, cz = P0.cz;
    if (gs.length) { cx = gs.reduce((a, p) => a + p.grp.position.x, 0) / gs.length; cz = gs.reduce((a, p) => a + p.grp.position.z, 0) / gs.length; }
    let r = 0.6; for (const p of gs) r = Math.max(r, Math.hypot(p.grp.position.x - cx, p.grp.position.z - cz));
    const order = [...gs].sort((a, b) => (typeof a.g.mission === 'number' ? a.g.mission : 9) - (typeof b.g.mission === 'number' ? b.g.mission : 9));
    order.forEach((p, i) => makeStation(p, i));
    // مسار الرحلة بين المحطات بالترتيب
    const pts = order.filter((p) => typeof p.g.mission === 'number').map((p) => new THREE.Vector3(p.grp.position.x, TOP + 0.1 + LIFT + 0.06, p.grp.position.z));
    if (pts.length > 1) {
      const curve = new THREE.CatmullRomCurve3(pts);
      const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 120, 0.012, 6), new THREE.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
      scene.add(tube); dio.extra.push(tube);
      const spark = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 12), new THREE.MeshBasicMaterial({ color: 0xfff2c0 }));
      scene.add(spark); dio.extra.push(spark); dio.spark = { spark, curve };
      tween(1.2, (e) => { tube.material.opacity = 0.75 * e; });
    }
    // تحكّم ثلاثي الأبعاد: إصبع واحد يدوّر حول المحافظة
    controls.touches.ONE = 0; controls.mouseButtons.LEFT = 0; controls.mouseButtons.RIGHT = 2;
    controls.minAzimuthAngle = -Infinity; controls.maxAzimuthAngle = Infinity; controls.minPolarAngle = 0.3; controls.maxPolarAngle = 1.25; controls.minDistance = 1.6;
    controls.autoRotate = true; controls.autoRotateSpeed = 0.9;
    const stopAuto = () => { controls.autoRotate = false; controls.removeEventListener('start', stopAuto); };
    controls.addEventListener('start', stopAuto); dio.stopAuto = stopAuto;
    let sxx = 0, szz = 0, sxz = 0; for (const p of gs) { const dx = p.grp.position.x - cx, dz = p.grp.position.z - cz; sxx += dx * dx; szz += dz * dz; sxz += dx * dz; }
    const th = 0.5 * Math.atan2(2 * sxz, sxx - szz); let yaw = -th; if (Math.cos(yaw) < 0) yaw += Math.PI;
    ctx.setTargetY(LIFT + 0.15);
    await flyTo(cx, cz, Math.max(3.4, r * 3.4 + 2.2), 1.6, yaw, 0.9);
    $('#dir-back').hidden = false;
    const world = reg.worlds && reg.worlds[iso];
    $('#dir-world').hidden = !world;
    if (world) $('#dir-world').onclick = () => enterWorld(iso, world);
    const src = reg.sources?.find((s) => gs[0] && gs[0].g.path.startsWith(s.dir + '/'));
    const st = src && reg.stamp?.[src.dir];
    $('#dir-sub').textContent = `${P0.g.name}: ${gs.length} ${gs.length === 1 ? 'لعبة' : 'ألعاب'} · دوّر بإصبعك${st ? ' · تحديث ' + st.split('·')[1] : ''}`;
  }
  async function makeStation(p, i) {
    const g = p.g; const base = new THREE.Group();
    base.position.set(p.grp.position.x, TOP + 0.1 + LIFT, p.grp.position.z); base.scale.setScalar(0.001); scene.add(base); dio.stations.push(base);
    const col = new THREE.Color(SKILLC[(g.skill || '').split(' ')[0]] ?? 0xffd36b);
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, 0.06, 6), new THREE.MeshStandardMaterial({ color: 0x8a7a62, roughness: 0.9 }));
    plat.position.y = 0.03; base.add(plat);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.26, 6), new THREE.MeshBasicMaterial({ color: col.clone().multiplyScalar(1.6), side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.062; base.add(ring);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.06, 1.4, 12, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false }));
    beam.position.y = 0.75; base.add(beam);
    const lw = document.createElement('div'); const le = p.el.cloneNode(true); lw.appendChild(le); le.style.animationDelay = (i * 0.12 + 0.3) + 's';
    le.onclick = (e) => { e.stopPropagation(); open(g); };
    const lab = new CSS2DObject(lw); lab.position.set(0, 0.42, 0); base.add(lab); lw.className = 'st-label';
    if (doneMap[g.path]) { const flag = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 4), new THREE.MeshBasicMaterial({ color: 0x3dff9a })); flag.position.set(0.16, 0.12, 0); base.add(flag); }
    tween(0.7, (e) => { const k = e < 0.7 ? e / 0.7 * 1.15 : 1.15 - (e - 0.7) / 0.3 * 0.15; base.scale.setScalar(Math.max(0.001, k)); }, null, (x) => x);
    const key = Object.keys(MODEL).find((k) => (g.skill || '').startsWith(k)) || 'قائمة';
    const [f, h, spin] = MODEL[key];
    const m = await loadGLB(f); if (!m || !dio || !dio.stations.includes(base)) return;
    const w = fitHeight(m, h); w.position.y = 0.06; base.add(w);
    if (spin) { w.children[0].rotation.x = Math.PI / 2; dio.spin.push(w); }
    base.userData.game = g;
  }
  function enterWorld(iso, path) {
    const P0 = P[iso]; sfx('field', 0.8, 0.8);
    flyTo(P0.cx, P0.cz, 1.2, 1.1, 0.6, 1.1).then(() => {
      openWorld(path, `عالم ${P0.g.name}`, (d) => {
        const g = reg.games.find((x) => x.gov === iso && x.mission === (typeof d.mission === 'number' ? d.mission : -1));
        if (g) { doneMap[g.path] = Math.max(doneMap[g.path] || 0, +d.stars || 3); try { localStorage.setItem(DONE_KEY, JSON.stringify(doneMap)); } catch (e) {} }
      }, () => { const it = iso; exitDio(true).then(() => focus(it)); });
    });
  }
  function exitDio(quick) {
    if (!dio) return Promise.resolve();
    const d = dio; dio = null; const P0 = P[d.iso];
    controls.autoRotate = false; controls.removeEventListener('start', d.stopAuto);
    Object.assign(controls.touches, ctlSave.touches); Object.assign(controls.mouseButtons, ctlSave.mouse);
    controls.minAzimuthAngle = ctlSave.minAz; controls.maxAzimuthAngle = ctlSave.maxAz; controls.minPolarAngle = ctlSave.minP; controls.maxPolarAngle = ctlSave.maxP; controls.minDistance = ctlSave.minD;
    for (const st of d.stations) { st.traverse((o) => { if (o.isCSS2DObject) o.element.remove(); }); scene.remove(st); }
    for (const o of d.extra) scene.remove(o);
    const dur = quick ? 0.01 : 1;
    for (const p of Object.values(P)) {
      if (p.iso === d.iso) continue; const y0 = p.group.position.y, u = p.mat.uniforms, dm = u.uDim.value;
      tween(dur, (e) => { p.group.position.y = y0 + (0 - y0) * e; u.uDim.value = dm * (1 - e); });
    }
    const ly = P0.landmark.position.y;
    tween(dur, (e) => {
      P0.mesh.scale.y = RAISE - (RAISE - 1) * e;
      for (const b of P0.borders) b.position.y = LIFT * (1 - e);
      P0.landmark.position.y = ly - LIFT * e;
    });
    for (const p of pins) { p.grp.visible = true; p.w.visible = false; }
    return new Promise((r) => setTimeout(r, dur * 1000 + 30));
  }
  async function overview() {
    $('#dir-world').hidden = true; ctx.setTargetY(0);
    await exitDio();
    for (const p of Object.values(P)) if (FIVE.includes(p.iso)) p.group.position.y = 0.1;
    cur = null; for (const p of pins) p.w.visible = false;
    for (const p of Object.values(P)) p.label.visible = FIVE.includes(p.iso);
    $('#dir-back').hidden = true; $('#dir-sub').textContent = 'اضغط على محافظة لتدخلها';
    const [x, z] = proj(36.75, 34.8); flyTo(x, z, 15, 1.2);
  }
  return {
    async start() {
      document.body.classList.add('director');
      reg = await loadRegistry(); if (!reg.games.length) toastMissing();
      paint(); buildPins(); overview();
    },
    click(iso) { if (FIVE.includes(iso)) focus(iso); },
    tick(now) { if (dio) { for (const w of dio.spin) w.rotation.y = now * 0.8; if (dio.spark) { dio.spark.spark.position.copy(dio.spark.curve.getPoint((now * 0.12) % 1)); } } for (const p of pins) { p.head.position.y = 0.5 + Math.sin(now * 2 + p.phase) * 0.04; p.head.rotation.y = now; const s = 1 + 0.25 * Math.sin(now * 3 + p.phase); p.disc.scale.set(s, s, s); } },
  };
  function toastMissing() { $('#dir-sub').textContent = 'تعذّر تحميل قائمة الألعاب'; }
}
