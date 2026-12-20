// خريطة المدير: كل ألعاب المحافظات الخمس كنقاط داخل المحافظة
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';

export const FIVE = ['SYR-ID', 'SYR-HL', 'SYR-HM', 'SYR-HI', 'SYR-DI'];
const SKILLC = { 'تروس': 0xffb347, 'دارات': 0x45c4ff, 'برمجة': 0xc58cff, 'موازنة': 0x3dff9a, 'نِسَب': 0xff6fae, 'منطق': 0x7dd3fc, 'قائمة': 0xffffff, 'مغامرة': 0xff4f6d };

export function createDirector(ctx) {
  const { scene, P, proj, TOP, flyTo, sfx, $ } = ctx;
  let reg = { games: [], stamp: {} }; let cur = null; const pins = [];
  const bar = document.createElement('div'); bar.id = 'dir-bar';
  bar.innerHTML = `<button class="btn small" id="dir-back" hidden>↩ كل المحافظات</button><div class="dir-title"><b>خريطة المدير</b><small id="dir-sub">اضغط على محافظة لترى ألعابها</small></div><a class="btn small" href="#" id="dir-campaign">🎮 الحملة</a>`;
  document.body.appendChild(bar);
  const ov = document.createElement('section'); ov.id = 'game'; ov.className = 'overlay';
  ov.innerHTML = `<div class="game-top"><button class="btn small" id="game-close">✕ رجوع للخريطة</button><b id="game-title"></b><a class="btn small ghost" id="game-new" target="_blank" rel="noopener">فتح بصفحة مستقلة ↗</a></div><iframe id="game-frame" allow="autoplay; fullscreen" title="لعبة"></iframe>`;
  document.body.appendChild(ov);
  $('#game-close').onclick = () => { ov.classList.remove('show'); $('#game-frame').src = 'about:blank'; sfx('click', 0.4); };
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
        p.el.className = 'plabel green main'; p.el.innerHTML = `<span class="st">${n}</span><span>${p.g.name}</span>`;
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
      el.innerHTML = `<i style="background:#${new THREE.Color(col).getHexString()}">${k}</i><span><b></b><small></small></span>`;
      el.querySelector('b').textContent = g.title; el.querySelector('small').textContent = g.skill || '';
      el.onclick = (e) => { e.stopPropagation(); open(g); };
      const lab = new CSS2DObject(w); lab.position.set(0, 0.5, 0); grp.add(lab); lab.visible = false;
      pins.push({ g, grp, head, disc, w: lab, phase: i });
    });
  }
  function open(g) {
    const url = 'games/' + g.path.replace(/index\.html$/, '').replace(/\.html$/, '');
    $('#game-title').textContent = `${P[g.gov].g.name} · ${g.title}`;
    $('#game-new').href = url; $('#game-frame').src = url; ov.classList.add('show'); sfx('ok', 0.5);
  }
  function focus(iso) {
    if (!FIVE.includes(iso)) return;
    cur = iso; const gs = pins.filter((p) => p.g.gov === iso);
    let cx = P[iso].cx, cz = P[iso].cz;
    if (gs.length) { cx = gs.reduce((a, p) => a + p.grp.position.x, 0) / gs.length; cz = gs.reduce((a, p) => a + p.grp.position.z, 0) / gs.length; }
    let r = 0.6; for (const p of gs) r = Math.max(r, Math.hypot(p.grp.position.x - cx, p.grp.position.z - cz));
    flyTo(cx, cz - 0.3, Math.max(4.4, r * 4 + 2.6), 1.2);
    for (const p of pins) p.w.visible = p.g.gov === iso;
    for (const p of Object.values(P)) p.label.visible = false;
    $('#dir-back').hidden = false;
    const src = reg.sources?.find((s) => gs[0] && gs[0].g.path.startsWith(s.dir + '/'));
    const st = src && reg.stamp?.[src.dir];
    $('#dir-sub').textContent = `${P[iso].g.name}: ${gs.length} ${gs.length === 1 ? 'لعبة' : 'ألعاب'}${st ? ' · آخر تحديث ' + st.split('·')[1] : ''}`;
    sfx('click', 0.5);
  }
  function overview() {
    cur = null; for (const p of pins) p.w.visible = false;
    for (const p of Object.values(P)) p.label.visible = FIVE.includes(p.iso);
    $('#dir-back').hidden = true; $('#dir-sub').textContent = 'اضغط على محافظة لترى ألعابها';
    const [x, z] = proj(36.75, 34.8); flyTo(x, z, 15, 1.2);
  }
  return {
    async start() {
      document.body.classList.add('director');
      try { reg = await (await fetch('games.json', { cache: 'no-store' })).json(); } catch (e) { reg = { games: [] }; toastMissing(); }
      paint(); buildPins(); overview();
    },
    click(iso) { if (FIVE.includes(iso)) focus(iso); },
    tick(now) { for (const p of pins) { p.head.position.y = 0.5 + Math.sin(now * 2 + p.phase) * 0.04; p.head.rotation.y = now; const s = 1 + 0.25 * Math.sin(now * 3 + p.phase); p.disc.scale.set(s, s, s); } },
  };
  function toastMissing() { $('#dir-sub').textContent = 'تعذّر تحميل قائمة الألعاب'; }
}
