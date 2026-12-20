// عالم حلب: القلعة على تلّها والمدينة القديمة، والمهمات الخمس أماكن حقيقية تطير الكاميرا بينها
import * as THREE from 'three';
import { View } from '../siege/src/gfx/view.js';
import { clockTower, bimaristan, feastKhan, marker } from './landmarks.js';
import { initAudio, sfx, music, setSound, soundOn } from '../siege/src/ui/audio.js';

const $ = s => document.querySelector(s);
const EMBED = window.parent !== window;
const S = (() => { try { return JSON.parse(localStorage.getItem('chamjam-aleppo-v1') || '{}'); } catch (e) { return {}; } })();
const cleared = new Set(S.cleared || []);
const siegeStars = +(localStorage.getItem('siege.stars') || 0);
const starsOf = n => n === 5 ? siegeStars : cleared.has(n - 1) ? (n === 4 ? (S.stars || 3) : 3) : 0;

// الأماكن (إحداثيات العالم؛ أرض المدينة على ارتفاع −8 وساحة القلعة على 0)
const PLACES = [
  { n: 1, name: 'ساعة باب الفرج', icon: '🕰️', color: '#e8c27a', pos: [-30, -8, 18], make: clockTower, top: 15, cam: { dist: 24, pitch: .42, yaw: -.35 } },
  { n: 2, name: 'ليلة البيمارستان', icon: '🎶', color: '#7ffcf0', pos: [31, -8, 16], make: bimaristan, top: 6, cam: { dist: 20, pitch: .62, yaw: .45 } },
  { n: 3, name: 'المأدبة الحلبية', icon: '🍲', color: '#ffb36a', pos: [27, -8, -24], make: feastKhan, top: 6, cam: { dist: 20, pitch: .6, yaw: .9 } },
  { n: 4, name: 'التسلل إلى القلعة', icon: '🤖', color: '#9fd8ff', pos: [0, -2, 13], top: 7, cam: { dist: 26, pitch: .36, yaw: -.25 } },
  { n: 5, name: 'حصار العقول', icon: '⚔️', color: '#ff7a6a', pos: [0, 0, -1], top: 5, cam: { dist: 30, pitch: .78, yaw: 0 } }
];
const view = new View($('#cv'), { lim: { x: 60, z: 55, dist: 130 }, clear: PLACES.slice(0, 3).map(p => ({ x: p.pos[0], z: p.pos[2], r: 6 })) });
window.__hub = { view };
view.grid.visible = false; view.hero.visible = true;
const marks = [];
for (const p of PLACES) {
  if (p.make) { const g = p.make(); g.position.set(...p.pos); g.lookAt(0, p.pos[1], 0); view.scene.add(g); p.obj = g; }
  const m = marker(p.n, p.icon, p.color, starsOf(p.n)); m.position.set(p.pos[0], p.pos[1] + p.top, p.pos[2]); view.scene.add(m); p.mark = m; marks.push(m.userData.sp);
  m.userData.ring.position.y = -p.top + .08;
}
window.__hub.sel = i => select(PLACES[i]);
const done = PLACES.filter(p => starsOf(p.n) > 0).length;
$('#prog').textContent = done + '/5';
const nextN = (PLACES.find(p => !starsOf(p.n)) || PLACES[4]).n;

// الكاميرا
function overview() { const P = view.portrait; Object.assign(view.camT, P ? { tx: 0, tz: -3, ty: -6, dist: 128, pitch: .92, yaw: -Math.PI / 2 } : { tx: 0, tz: 4, ty: -5, dist: 78, pitch: .66, yaw: 0 }); }
view.scene.fog.near = 90; view.scene.fog.far = 330;
let sel = null;
function select(p) {
  sel = p; const P = view.portrait;
  Object.assign(view.camT, { tx: p.pos[0], tz: p.pos[2], ty: p.pos[1] + p.top * .45, dist: p.cam.dist * (P ? 1.45 : 1), pitch: p.cam.pitch, yaw: p.cam.yaw + (P ? -Math.PI / 2 : 0) });
  $('#cIc').textContent = p.icon; $('#cName').textContent = p.n + '. ' + p.name; const s = starsOf(p.n); $('#cStars').textContent = '★'.repeat(s) + '☆'.repeat(3 - s);
  $('#card').hidden = false; $('#hint').hidden = true; sfx('click');
}
function unselect() { sel = null; $('#card').hidden = true; $('#hint').hidden = false; overview(); }
$('#prev').onclick = () => select(PLACES[((sel ? sel.n - 1 : 0) + PLACES.length - 1) % PLACES.length]);
$('#next').onclick = () => select(PLACES[((sel ? sel.n - 1 : -1) + 1) % PLACES.length]);
$('#enter').onclick = () => {
  if (!sel) return; initAudio(); sfx('phase');
  sessionStorage.setItem('aleppo.fromWorld', '1');
  const go = sel.n === 5 ? 'siege/index.html' : 'missions.html#m' + sel.n;
  Object.assign(view.camT, { dist: view.camT.dist * .45 }); setTimeout(() => { location.href = go; }, 450);
};
$('#syria').hidden = !EMBED;
$('#syria').onclick = () => { try { parent.postMessage({ type: 'radaa:back', game: 'aleppo', governorate: 'aleppo' }, '*'); } catch (e) { } };
$('#snd').onclick = () => { initAudio(); setSound(!soundOn()); $('#snd').textContent = soundOn() ? '🔊' : '🔇'; };

// النقر: على العلامة أو على المبنى
const ray = new THREE.Raycaster();
view.onTap = e => {
  initAudio(); music('calm');
  const r = view.canvas.getBoundingClientRect(), v = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(v, view.cam);
  const objs = PLACES.flatMap(p => [p.mark.userData.sp, ...(p.obj ? [p.obj] : [])]);
  const hit = ray.intersectObjects(objs, true)[0];
  if (hit) { const p = PLACES.find(p => p.mark.userData.sp === hit.object || (p.obj && isChild(hit.object, p.obj))); if (p) { if (sel === p) $('#enter').click(); else select(p); return; } }
  // أقرب مكان إلى نقطة النقر على الأرض
  const pt = new THREE.Vector3(); let best = null, bd = 9;
  for (const p of PLACES) { const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -p.pos[1]); if (ray.ray.intersectPlane(pl, pt)) { const d = Math.hypot(pt.x - p.pos[0], pt.z - p.pos[2]); if (d < bd) { bd = d; best = p; } } }
  if (best) select(best); else if (sel) unselect();
};
const isChild = (o, root) => { while (o) { if (o === root) return true; o = o.parent; } return false; };

// الحلقة
let last = performance.now(), t = 0;
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
  for (const p of PLACES) {
    if (p.obj && p.obj.userData.tick) p.obj.userData.tick(t);
    const s = 1 + Math.sin(t * 3 + p.n) * .06 + (sel === p ? .25 : 0) + (p.n === nextN && !sel ? Math.sin(t * 6) * .08 : 0);
    const ms = sel ? 3.2 : 5.5; p.mark.userData.sp.scale.set(ms * s, ms * s, 1); p.mark.userData.sp.position.y = Math.sin(t * 2 + p.n) * .25;
    p.mark.userData.ring.material.opacity = .45 + Math.sin(t * 4 + p.n) * .3; p.mark.userData.ring.scale.setScalar(1 + (t * .8 + p.n * .2) % 1 * .6);
    if (p.obj && p.obj.userData.steam && Math.random() < .25) { const q = p.obj.userData.steam[(Math.random() * 3) | 0].clone(); p.obj.localToWorld(q); view.fx.steam(q); }
  }
  if (!sel && !dragging) view.camT.yaw += dt * .025 * (view.portrait ? 0 : 1) * Math.sin(t * .1);
  view.frame(dt);
  requestAnimationFrame(loop);
}
let dragging = false; view.canvas.addEventListener('pointerdown', () => dragging = true); addEventListener('pointerup', () => dragging = false);
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { const P = view.portrait; view.resize(); if (P !== view.portrait) sel ? select(sel) : overview(); }, 120); });
overview(); view.camS = { ...view.camT, dist: view.camT.dist * 1.6, pitch: 1.1 };
$('#loading').hidden = true; $('#hint').hidden = false;
requestAnimationFrame(loop);
window.ready = true;
// تحديث ذاتي للرابط
setInterval(async () => { try { const r = await fetch('siege/version.txt?' + Date.now(), { cache: 'no-store' }); const v = (await r.text()).trim(); if (!window.__ver) window.__ver = v; else if (v !== window.__ver) location.reload(); } catch (e) { } }, 60000);
