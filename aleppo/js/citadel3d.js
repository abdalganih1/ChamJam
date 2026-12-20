// قلعة حلب من الداخل (2.5D): ممرات حجرية، ليزر، حارس آلي، روبوت اللاعب، وقلب System Zero
const Citadel3D = (() => {
  let S = null, pathG = null, robot, guard, lasers = [], door, core, coreLight, target = null, cur = null, doorOpen = 0, alarm = 0;
  const W = (x, y) => new THREE.Vector3(x - 5, 0, y - 5);

  function build(canvas, sim) {
    S = Kit.setup(canvas, '#07080d'); S.view = 13.2; S.minW = 13.2;
    S.cam.position.set(4.5, 16, 9.5); S.cam.lookAt(0, 0, .3);
    Kit.moonLight(S.scene, .45, [-6, 16, 8], 9);
    const floorMat = Kit.M({ map: Kit.stone([1, 1], [120, 108, 90]), roughness: .95 });
    const wallMat = Kit.M({ map: Kit.stone([1, 1], [190, 172, 140]) });
    const capMat = Kit.M({ map: Kit.ablaq([1, 1]) });
    const n = sim.MAP.length;
    S.add(new THREE.BoxGeometry(n + 2, .4, n + 2), Kit.M({ color: '#2a241c' }), 0, -.45, 0);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const c = sim.cell(x, y), p = W(x, y);
      if (c === '#') {
        const h = .62 + ((x * 7 + y * 3) % 3) * .05;
        S.add(new THREE.BoxGeometry(1, h, 1), wallMat, p.x, h / 2 - .25, p.z);
        // شرفات على قمم الجدران الخارجية
        if ((x === 0 || y === 0 || x === n - 1 || y === n - 1) && (x + y) % 2 === 0) S.add(new THREE.BoxGeometry(.4, .3, .4), wallMat, p.x, h - .1, p.z);
      } else {
        S.add(new THREE.BoxGeometry(.98, .1, .98), c === 'G' ? Kit.M({ color: '#3a2a24' }) : floorMat, p.x, -.25, p.z);
      }
    }
    // مشاعل على الجدران
    [[3, 8], [7, 8], [3, 6], [8, 3], [2, 2], [7, 2]].forEach(([x, y]) => {
      const p = W(x, y); const l = new THREE.PointLight('#ff9a3c', .9, 3.5, 2); l.position.set(p.x, 1.2, p.z); S.scene.add(l);
      S.add(new THREE.SphereGeometry(.08, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffb35c' }), p.x, 1.15, p.z); l.userData.flick = Math.random() * 6; lasers.push({ torch: l });
    });
    lasers = lasers.filter(Boolean);
    // الليزر: شعاع أحمر يقطع الممر
    sim.lasers.forEach(L => {
      const p = W(L.x, L.y), g = new THREE.Group(); g.position.copy(p); S.scene.add(g);
      const em = new THREE.MeshBasicMaterial({ color: '#ff2a1f', transparent: true, opacity: .9 });
      [.15, .45, .75].forEach(h => { const b = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 1, 6), em); b.rotation.x = Math.PI / 2; b.position.y = h - .2; g.add(b); });
      [-.5, .5].forEach(z => { const e = new THREE.Mesh(new THREE.BoxGeometry(.18, .9, .1), Kit.M({ color: '#222', metalness: .6 })); e.position.set(0, .2, z); g.add(e); });
      const light = new THREE.PointLight('#ff2a1f', 1, 2.5, 2); light.position.y = .4; g.add(light);
      lasers.push({ L, em, light });
    });
    // الباب الحديدي بنقوش (يُفتح بالرمز)
    sim.MAP.forEach((row, y) => [...row].forEach((c, x) => {
      if (c === 'D') { const p = W(x, y); door = new THREE.Group(); door.position.set(p.x - .5, -.2, p.z); S.scene.add(door);
        const d = new THREE.Mesh(new THREE.BoxGeometry(.1, .8, .95), Kit.M({ color: '#5a3d22', roughness: .7 })); d.position.set(0, .55, 0); d.castShadow = true; door.add(d);
        [.15, .4, .65].forEach(h => { const s = new THREE.Mesh(new THREE.BoxGeometry(.12, .06, .95), Kit.M({ color: '#2a2a2a', metalness: .8 })); s.position.set(0, h, 0); door.add(s); }); }
      if (c === 'T') { const p = W(x, y);
        S.add(new THREE.CylinderGeometry(.35, .42, .35, 8), capMat, p.x, -.05, p.z);
        core = S.add(new THREE.IcosahedronGeometry(.28, 0), new THREE.MeshStandardMaterial({ color: '#400', emissive: '#ff2a1f', emissiveIntensity: 1.4, metalness: .3, roughness: .2 }), p.x, .55, p.z);
        coreLight = new THREE.PointLight('#ff2a1f', 1.6, 4, 2); coreLight.position.set(p.x, .8, p.z); S.scene.add(coreLight); }
      if (c === 'S') { const p = W(x, y); S.add(new THREE.RingGeometry(.3, .42, 24), new THREE.MeshBasicMaterial({ color: '#34c27a' }), p.x, -.19, p.z).rotation.x = -Math.PI / 2; }
    }));
    // الحارس الآلي
    guard = new THREE.Group(); S.scene.add(guard);
    const gb = new THREE.Mesh(new THREE.CylinderGeometry(.22, .28, .55, 12), Kit.M({ color: '#5b1d1a', metalness: .6, roughness: .4 })); gb.position.y = .1; guard.add(gb);
    const gh = new THREE.Mesh(new THREE.SphereGeometry(.2, 14, 10), Kit.M({ color: '#2b2b2b', metalness: .8 })); gh.position.y = .5; guard.add(gh);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), new THREE.MeshBasicMaterial({ color: '#ff3b30' })); eye.position.set(0, .52, .17); guard.add(eye);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(.6, 1.4, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#ff3b30', transparent: true, opacity: .12, side: THREE.DoubleSide, depthWrite: false }));
    cone.rotation.x = Math.PI / 2; cone.position.set(0, .3, .85); guard.add(cone);
    // روبوت اللاعب: عربة بعجلات وهوائي
    robot = new THREE.Group(); S.scene.add(robot);
    const rb = new THREE.Mesh(new THREE.BoxGeometry(.5, .28, .55), Kit.M({ color: '#2f8f5b', metalness: .5, roughness: .35 })); rb.position.y = .05; rb.castShadow = true; robot.add(rb);
    const top = new THREE.Mesh(new THREE.BoxGeometry(.32, .18, .3), Kit.M({ color: '#e9dcc1', metalness: .3 })); top.position.set(0, .28, -.05); robot.add(top);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, .08, 12), new THREE.MeshBasicMaterial({ color: '#7cffb2' })); lens.rotation.x = Math.PI / 2; lens.position.set(0, .28, .14); robot.add(lens);
    [[-.28, .18], [.28, .18], [-.28, -.18], [.28, -.18]].forEach(([x, z]) => { const w = new THREE.Mesh(new THREE.CylinderGeometry(.1, .1, .08, 12), Kit.M({ color: '#111' })); w.rotation.z = Math.PI / 2; w.position.set(x, -.08, z); robot.add(w); });
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(.01, .01, .35, 4), Kit.M({ color: '#ccc' })); ant.position.set(.12, .5, -.12); robot.add(ant);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(.035, 8, 6), new THREE.MeshBasicMaterial({ color: '#7cffb2' })); tip.position.set(.12, .68, -.12); robot.add(tip);
    robot.userData.body = rb;
    // أبراج زوايا القلعة من حزمة المشروع (Kenney Castle Kit) بلون حجر حلبي
    [[0, 0], [n - 1, 0], [0, n - 1], [n - 1, n - 1]].forEach(([x, y], k) => { const p = W(x, y);
      Kit.model(S.scene, 'castle/tower-hexagon-base', { pos: [p.x, -.25, p.z], scale: 1.15, rotY: k, tint: '#f0dcb8' });
      Kit.model(S.scene, 'castle/tower-hexagon-top', { pos: [p.x, -.25 + 1.31 * 1.15, p.z], scale: 1.15, rotY: k, tint: '#f0dcb8' }); });
    return S;
  }
  // اتجاهات المحاكاة: 0 شرق، 1 جنوب، 2 غرب، 3 شمال ← زاوية الدوران حول Y
  const yaw = d => [Math.PI / 2, 0, -Math.PI / 2, Math.PI][d];
  function show(frame, sim, open) {
    target = { x: frame.x, y: frame.y, a: yaw(frame.d), t: frame.t, fail: frame.fail, win: frame.win };
    if (!cur) cur = { ...target };
    doorOpen = open ? 1 : 0;
    if (frame.fail) alarm = 1.5;
  }
  function start(sim) {
    S.resize();
    S.start((now, dt) => {
      const t = now / 1000;
      if (target && cur) {
        const k = Math.min(1, dt * 9);
        cur.x += (target.x - cur.x) * k; cur.y += (target.y - cur.y) * k;
        let da = target.a - cur.a; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; cur.a += da * k;
        const p = W(cur.x, cur.y); robot.position.set(p.x, -.05 + Math.abs(Math.sin(t * 12)) * .02, p.z); robot.rotation.y = cur.a;
        robot.userData.body.material.color.set(target.fail ? '#b8332a' : '#2f8f5b');
        // الحارس والليزر حسب نبضة البرنامج
        const g = sim.guardAt(target.t), gp = W(g.x, g.y), gn = sim.guardAt(target.t + 1);
        guard.position.x += (gp.x - guard.position.x) * k; guard.position.z += (gp.z - guard.position.z) * k; guard.position.y = -.05;
        guard.rotation.y = gn.y > g.y ? 0 : Math.PI;
        lasers.forEach(l => {
          if (l.torch) { l.torch.intensity = .8 + Math.sin(t * 11 + l.torch.userData.flick) * .12 + Math.random() * .06; return; }
          const on = sim.laserOn(l.L, target.t); l.em.opacity += ((on ? .95 : .08) - l.em.opacity) * k; l.light.intensity = on ? 1.1 : .05;
        });
      }
      if (door) door.rotation.y += ((doorOpen ? -Math.PI / 2 : 0) - door.rotation.y) * Math.min(1, dt * 4);
      if (core) { core.rotation.y += dt * 1.2; core.rotation.x += dt * .5; coreLight.intensity = 1.4 + Math.sin(t * 4) * .4; }
      if (alarm > 0) { alarm -= dt; S.scene.background.setRGB(.25 * Math.abs(Math.sin(t * 10)) * Math.min(1, alarm), .02, .03); } else S.scene.background.set('#07080d');
    });
  }
  // المسار المتوقع: نقاط مضيئة على البلاط، وعلامة حمراء حيث سيفشل الروبوت
  function setPath(frames, result) {
    if (!S) return;
    if (pathG) S.scene.remove(pathG);
    pathG = new THREE.Group(); S.scene.add(pathG);
    const seen = new Set(), ok = new THREE.MeshBasicMaterial({ color: '#7cffb2', transparent: true, opacity: .9 });
    frames.slice(1).forEach((f, k) => {
      const key = f.x + ',' + f.y; if (seen.has(key) || f.fail) return; seen.add(key);
      const p = W(f.x, f.y), d = new THREE.Mesh(new THREE.CircleGeometry(.17, 16), ok); d.rotation.x = -Math.PI / 2; d.position.set(p.x, -.18, p.z); pathG.add(d);
    });
    const last = frames[frames.length - 1];
    if (!last || frames.length < 2) return;
    const p = W(last.x, last.y);
    if (result === 'win') { const r = new THREE.Mesh(new THREE.RingGeometry(.3, .42, 24), new THREE.MeshBasicMaterial({ color: '#ffd27a' })); r.rotation.x = -Math.PI / 2; r.position.set(p.x, -.17, p.z); pathG.add(r); return; }
    const red = new THREE.MeshBasicMaterial({ color: result === 'short' ? '#ffb35c' : '#ff3b30' });
    let q = p;
    if (last.fail === 'wall' || last.fail === 'door') { const [dx, dy] = CitadelSim.DIRS[last.d]; q = W(last.x + dx * .5, last.y + dy * .5); }
    if (result === 'short') { const r = new THREE.Mesh(new THREE.RingGeometry(.18, .26, 20), red); r.rotation.x = -Math.PI / 2; r.position.set(q.x, -.17, q.z); pathG.add(r); return; }
    [1, -1].forEach(sg => { const b = new THREE.Mesh(new THREE.BoxGeometry(.6, .05, .12), red); b.rotation.y = sg * Math.PI / 4; b.position.set(q.x, .02, q.z); pathG.add(b); });
  }
  return { init: (c, sim) => S || build(c, sim), show, start, setPath, stop: () => S && S.stop(), reset() { cur = null; } };
})();
