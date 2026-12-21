// خريطة المدير: كل ألعاب المحافظات الخمس كنقاط داخل المحافظة
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { loadRegistry, openGame, openWorld } from './games.js';
import { createIsland, SKILLC } from './island.js';

export const FIVE = ['SYR-ID', 'SYR-HL', 'SYR-HM', 'SYR-HI', 'SYR-DI'];

export function createDirector(ctx) {
  const { scene, P, proj, TOP, DEPTH, flyTo, sfx, $, controls, tween, easeOut, loadGLB, fitHeight } = ctx;
  let reg = { games: [], stamp: {} }; let cur = null; const pins = [];
  const camp = document.createElement('a'); camp.className = 'btn small'; camp.href = '#'; camp.id = 'dir-campaign'; camp.textContent = '🎮 الحملة';
  camp.onclick = (e) => { e.preventDefault(); location.hash = ''; location.reload(); };
  const isl = createIsland({ ...ctx, barExtra: camp, onBack: () => overview(), canEnter: (iso) => FIVE.includes(iso), onZoomIn: (iso) => focus(iso) });
  const DONE_KEY = 'radaa.dir.done'; let doneMap = {}; try { doneMap = JSON.parse(localStorage.getItem(DONE_KEY) || '{}'); } catch (e) {}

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
    const replay = !!doneMap[g.path];
    openGame(g, `${P[g.gov].g.name} · ${g.title}`, (stars) => {
      doneMap[g.path] = Math.max(doneMap[g.path] || 0, stars); try { localStorage.setItem(DONE_KEY, JSON.stringify(doneMap)); } catch (e) {}
      const pin = pins.find((p) => p.g === g);
      if (isl.active === g.gov) isl.refresh(stationsFor(g.gov));
      if (pin) { pin.el.classList.add('done'); pin.el.querySelector('.ok').textContent = '★'.repeat(doneMap[g.path]); ctx.celebrate && ctx.celebrate(pin.grp.position); }
    }, { replay });
  }
  // ——— الدخول ثلاثي الأبعاد للمحافظة (نفس كود خريطة اللاعب) ———
  function stationsFor(iso) {
    const gs = pins.filter((p) => p.g.gov === iso);
    const order = [...gs].sort((a, b) => (typeof a.g.mission === 'number' ? a.g.mission : 9) - (typeof b.g.mission === 'number' ? b.g.mission : 9));
    return order.map((p, i) => ({ x: p.grp.position.x, z: p.grp.position.z, num: i + 1, title: p.g.title, sub: p.g.skill || '', skill: p.g.skill, state: doneMap[p.g.path] ? 'done' : 'open', stars: doneMap[p.g.path] || 0, path: typeof p.g.mission === 'number', onClick: () => open(p.g) }));
  }
  // طلب المستخدم (21/12 09:50): الضغط على المحافظة بيفوّت على عالمها مباشرة
  let entering = false;
  function focus(iso) {
    if (!FIVE.includes(iso) || isl.active || entering) return;
    const world = reg.worlds && reg.worlds[iso];
    if (world) { entering = true; return enterWorld(iso, world); }
    return focusIsland(iso);
  }
  async function focusIsland(iso) {
    if (!FIVE.includes(iso) || isl.active) return;
    cur = iso; const P0 = P[iso];
    for (const p of pins) { p.grp.visible = false; p.w.visible = false; }
    const world = reg.worlds && reg.worlds[iso];
    const st = stationsFor(iso);
    await isl.enter(iso, st, { title: `${P0.g.name} · ${st.length}`, onWorld: world ? () => enterWorld(iso, world) : null });
  }
  function enterWorld(iso, path) {
    const P0 = P[iso]; sfx('field', 0.8, 0.8);
    flyTo(P0.cx, P0.cz, 1.2, 1.1, 0.6, 1.1).then(() => {
      openWorld(path, `عالم ${P0.g.name}`, (d) => {
        const g = reg.games.find((x) => x.gov === iso && x.mid !== undefined && x.mid === d.mission) || reg.games.find((x) => x.gov === iso && x.mission === d.mission);
        if (g) { doneMap[g.path] = Math.max(doneMap[g.path] || 0, +d.stars || 3); try { localStorage.setItem(DONE_KEY, JSON.stringify(doneMap)); } catch (e) {} }
      }, () => { entering = false; if (isl.active) isl.exit(true).then(() => overview()); else overview(); });
    });
  }
  async function overview() {
    await isl.exit();
    for (const p of pins) p.grp.visible = true;
    for (const p of Object.values(P)) if (FIVE.includes(p.iso)) p.group.position.y = 0.1;
    cur = null; for (const p of pins) p.w.visible = false;
    for (const p of Object.values(P)) p.label.visible = FIVE.includes(p.iso);
    isl.setTitle('خريطة المدير');
    const [x, z] = proj(36.75, 34.8); flyTo(x, z, innerHeight > innerWidth ? 26 : 15, 1.2);
  }
  return {
    async start() {
      document.body.classList.add('director'); isl.setVisible(true); isl.setTitle('خريطة المدير');
      reg = await loadRegistry(); if (!reg.games.length) toastMissing();
      paint(); buildPins(); overview();
    },
    click(iso) { if (FIVE.includes(iso)) focus(iso); },
    tick(now) { isl.tick(now); for (const p of pins) { p.head.position.y = 0.5 + Math.sin(now * 2 + p.phase) * 0.04; p.head.rotation.y = now; const s = 1 + 0.25 * Math.sin(now * 3 + p.phase); p.disc.scale.set(s, s, s); } },
  };
  function toastMissing() { isl.setTitle('⚠ لا ألعاب'); }
}
