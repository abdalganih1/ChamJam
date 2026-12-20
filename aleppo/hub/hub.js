// عالم حلب: القلعة على تلّها والمدينة القديمة، والمهمات الخمس أماكن حقيقية تطير الكاميرا بينها
import * as THREE from 'three';
import { View } from '../siege/src/gfx/view.js';
import { clockTower, bimaristan, feastKhan, silkKhan, marker } from './landmarks.js';
import { initAudio, sfx, music, setSound, soundOn } from '../siege/src/ui/audio.js';

const $ = s => document.querySelector(s);
const EMBED = window.parent !== window;
const S = (() => { try { return JSON.parse(localStorage.getItem('chamjam-aleppo-v1') || '{}'); } catch (e) { return {}; } })();
const cleared = new Set(S.cleared || []);
const siegeStars = +(localStorage.getItem('siege.stars') || 0);
const textileStars = +(localStorage.getItem('aleppo.textile.stars') || 0);
const starsOf = n => n === 5 ? siegeStars : n === 6 ? textileStars : cleared.has(n - 1) ? (n === 4 ? (S.stars || 3) : 3) : 0;

// الأماكن (إحداثيات العالم؛ أرض المدينة على ارتفاع −8 وساحة القلعة على 0)
const PLACES = [
  { n: 1, name: 'ساعة باب الفرج', icon: '🕰️', color: '#e8c27a', pos: [-30, -8, 18], make: clockTower, top: 15, cam: { dist: 24, pitch: .42, yaw: -.35 } },
  { n: 2, name: 'ليلة البيمارستان', icon: '🎶', color: '#7ffcf0', pos: [31, -8, 16], make: bimaristan, top: 6, cam: { dist: 20, pitch: .62, yaw: .45 } },
  { n: 3, name: 'المأدبة الحلبية', icon: '🍲', color: '#ffb36a', pos: [27, -8, -24], make: feastKhan, top: 6, cam: { dist: 20, pitch: .6, yaw: .9 } },
  { n: 4, name: 'التسلل إلى القلعة', icon: '🤖', color: '#9fd8ff', pos: [-8, -8, 22], top: 7, cam: { dist: 24, pitch: .4, yaw: -.45 } },
  { n: 6, name: 'خربطها يا خياط', icon: '🧵', color: '#f2b632', pos: [-30, -8, -22], make: silkKhan, top: 6, cam: { dist: 20, pitch: .55, yaw: -.8 } },
  { n: 5, name: 'حصار العقول', icon: '⚔️', color: '#ff7a6a', pos: [0, 0, -1], top: 5, cam: { dist: 30, pitch: .78, yaw: 0 } }
];
const view = new View($('#cv'), { lim: { x: 60, z: 55, dist: 130 }, clear: PLACES.filter(p => p.make).map(p => ({ x: p.pos[0], z: p.pos[2], r: 6 })) });
window.__hub = { view };
view.grid.visible = false; view.hero.visible = true;
const marks = [];
for (const p of PLACES) {
  if (p.make) { const g = p.make(); g.position.set(...p.pos); g.lookAt(0, p.pos[1], 0); view.scene.add(g); p.obj = g; }
  const m = marker(p.n, p.icon, p.color, starsOf(p.n)); m.position.set(p.pos[0], p.pos[1] + p.top, p.pos[2]); view.scene.add(m); p.mark = m; marks.push(m.userData.sp);
  m.userData.ring.position.y = -p.top + .08;
}
const done = PLACES.filter(p => starsOf(p.n) > 0).length;
const allDone = done === PLACES.length;
$('#status').innerHTML = `<i class="dot ${allDone ? 'g' : 'r'}"></i>حلب · ${done}/${PLACES.length}`;
for (const p of PLACES) p.mark.userData.sp.visible = false; // الدبابيس صارت HTML مثل عالم دمشق
const layer = $('#layer');
const h = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const pinPt = p => new THREE.Vector3(p.pos[0], p.pos[1] + p.top, p.pos[2]);

// الكاميرا: نختار المسافة بحيث تقع العلامات الخمس بين الشريط العلوي والبطاقة السفلية، مهما كان حجم الشاشة واتجاهها
function fitCam() {
  const r = view.canvas.getBoundingClientRect(), w = r.width || innerWidth, hh = r.height || innerHeight, P = hh > w;
  const cam = view.cam.clone(); cam.aspect = w / hh; cam.fov = P ? 54 : 40; cam.updateProjectionMatrix();
  const yaw = P ? -1.45 : 0, pitch = P ? .95 : .7, pts = PLACES.map(pinPt);
  const top = (hh < 560 ? 56 : 80) + 30, bot = (hh < 560 ? 60 : 96) + 10, side = 64;
  const yTop = 1 - 2 * top / hh, yBot = -1 + 2 * bot / hh, xMax = 1 - 2 * side / w;
  const c = { tx: 0, tz: 0, ty: -6, dist: 60, yaw, pitch };
  const place = () => { const y = Math.sin(pitch) * c.dist, hz = Math.cos(pitch) * c.dist; cam.position.set(c.tx + Math.sin(yaw) * hz, y + c.ty + .8, c.tz + Math.cos(yaw) * hz); cam.lookAt(c.tx, c.ty, c.tz); cam.updateMatrixWorld(); };
  const bb = () => { place(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; pts.forEach(p => { const q = p.clone().project(cam); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }); return { x0, x1, y0, y1 }; };
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw)), fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  for (c.dist = 40; c.dist < 400; c.dist += 4) {
    for (let k = 0; k < 6; k++) { // توسيط العلامات في المساحة المتاحة
      const b = bb(), halfH = Math.tan(cam.fov * Math.PI / 360) * c.dist, halfW = halfH * cam.aspect;
      const dx = (b.x0 + b.x1) / 2, dy = (b.y0 + b.y1) / 2 - (yTop + yBot) / 2;
      c.tx += right.x * dx * halfW + fwd.x * dy * halfH / Math.sin(pitch); c.tz += right.z * dx * halfW + fwd.z * dy * halfH / Math.sin(pitch);
    }
    const b = bb(); if (b.x1 - b.x0 <= 2 * xMax && b.y1 - b.y0 <= yTop - yBot) break;
  }
  return c;
}
function overview() { Object.assign(view.camT, fitCam()); view.lim.dist = Math.max(130, view.camT.dist * 1.2); view.scene.fog.near = Math.max(90, view.camT.dist * .9); view.scene.fog.far = Math.max(360, view.camT.dist * 3.2); }
view.scene.fog.near = 90; view.scene.fog.far = 360;

// الخريطة: دبابيس مرقّمة (أحمر = متاحة، أخضر = منجزة) وبطاقة سفلية
let pins = [], leaving = false;
function hub() {
  layer.innerHTML = ''; overview();
  pins = PLACES.map(p => {
    const s = starsOf(p.n), st = s ? 'done' : 'open';
    const pin = h('button', 'pin ' + st, `<span class="pin-dot">${s ? '✓' : p.n}</span><span class="pin-lbl">${p.name}${s ? ' <em>' + '★'.repeat(s) + '</em>' : ''}</span>`);
    pin.onclick = () => enter(p); layer.append(pin); return [pin, pinPt(p)];
  });
  layer.append(allDone ? h('div', 'hub-card good', '<h3>🟢 حلب خضراء</h3><p>عقلك حرّر القلعة كلها</p>') : h('div', 'hub-card', '<p>اختر أي علامة حمراء وابدأ</p>'));
}
function enter(p) {
  if (leaving) return; leaving = true; initAudio(); sfx('phase');
  sessionStorage.setItem('aleppo.fromWorld', '1');
  const go = p.n === 5 ? 'siege/index.html' : p.n === 6 ? 'textile/index.html' : 'missions.html#m' + p.n;
  Object.assign(view.camT, { tx: p.pos[0], tz: p.pos[2], ty: p.pos[1] + p.top * .45, dist: p.cam.dist * (view.portrait ? 1.3 : .9), pitch: p.cam.pitch, yaw: p.cam.yaw });
  layer.querySelectorAll('.pin').forEach(e => e.style.opacity = e === pins[PLACES.indexOf(p)][0] ? 1 : 0);
  setTimeout(() => { location.href = go; }, 1100);
}
addEventListener('pageshow', e => { if (e.persisted) { leaving = false; hub(); } });
function projectPins() {
  const r = view.canvas.getBoundingClientRect();
  for (const [el, p] of pins) { const q = p.clone().project(view.cam); el.style.transform = `translate(${(q.x + 1) / 2 * r.width}px, ${(1 - q.y) / 2 * r.height}px)`; el.style.display = q.z > 1 ? 'none' : ''; }
}

// القصة (أول دخول فقط): نفس قصة اللعبة
function story() {
  view.camS = { tx: -40, tz: 60, ty: 10, dist: 150, pitch: .25, yaw: -.6 };
  Object.assign(view.camT, { tx: 0, tz: 0, ty: -2, dist: 60, pitch: .35, yaw: .2 });
  const lines = [
    ['2034', 'في ليلة واحدة توقف كل شيء رقمي في سوريا.'],
    ['System Zero', 'فيروس صنعه ذكاء اصطناعي خارق، ومن يومها نسي البشر كيف يفكّرون.'],
    ['حلب', 'عقلك آخر عقل بشري يعمل. حلّ ألغاز حلب وحرّر قلعتها.']
  ];
  let i = 0;
  const card = h('div', 'story-card'), title = h('div', 'story-title'), text = h('p'), next = h('button', 'cta', 'التالي'), skip = h('button', 'skip', 'تخطَّ');
  card.append(title, text, next, skip); layer.append(card);
  const show = () => { title.textContent = lines[i][0]; text.textContent = lines[i][1]; next.textContent = i < lines.length - 1 ? 'التالي' : 'شغّل عقلك'; card.classList.remove('in'); void card.offsetWidth; card.classList.add('in'); };
  const go = () => { localStorage.setItem('aleppo.seenStory', '1'); hub(); };
  next.onclick = () => { initAudio(); sfx('click'); if (++i >= lines.length) go(); else show(); };
  skip.onclick = go; show();
}

$('#syria').hidden = !EMBED;
$('#syria').onclick = () => { try { parent.postMessage({ type: 'radaa:back', game: 'aleppo', governorate: 'aleppo' }, '*'); } catch (e) { } };
$('#snd').onclick = () => { initAudio(); setSound(!soundOn()); $('#snd').textContent = soundOn() ? '🔊' : '🔇'; };

// النقر على المبنى نفسه يدخل المهمة أيضاً
const ray = new THREE.Raycaster();
view.onTap = e => {
  initAudio(); music('calm'); if (!pins.length) return;
  const r = view.canvas.getBoundingClientRect(), v = new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(v, view.cam);
  const hit = ray.intersectObjects(PLACES.filter(p => p.obj).map(p => p.obj), true)[0];
  if (hit) { const p = PLACES.find(p => p.obj && isChild(hit.object, p.obj)); if (p) enter(p); }
};
const isChild = (o, root) => { while (o) { if (o === root) return true; o = o.parent; } return false; };

// الحلقة
let last = performance.now(), t = 0;
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
  for (const p of PLACES) {
    if (p.obj && p.obj.userData.tick) p.obj.userData.tick(t);
        p.mark.userData.ring.material.opacity = .45 + Math.sin(t * 4 + p.n) * .3; p.mark.userData.ring.scale.setScalar(1 + (t * .8 + p.n * .2) % 1 * .6);
    if (p.obj && p.obj.userData.steam && Math.random() < .25) { const q = p.obj.userData.steam[(Math.random() * 3) | 0].clone(); p.obj.localToWorld(q); view.fx.steam(q); }
  }
  view.frame(dt); projectPins();
  requestAnimationFrame(loop);
}
let dragging = false; view.canvas.addEventListener('pointerdown', () => dragging = true); addEventListener('pointerup', () => dragging = false);
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { const P = view.portrait; view.resize(); if (pins.length && !leaving) overview(); }, 120); });
if (localStorage.getItem('aleppo.seenStory')) { hub(); view.camS = { ...view.camT, dist: view.camT.dist * 1.6, pitch: 1.1 }; } else story();
$('#loading').hidden = true;
window.__hub.hub = hub;
requestAnimationFrame(loop);
window.ready = true;
// تحديث ذاتي للرابط
setInterval(async () => { try { const r = await fetch('siege/version.txt?' + Date.now(), { cache: 'no-store' }); const v = (await r.text()).trim(); if (!window.__ver) window.__ver = v; else if (v !== window.__ver) location.reload(); } catch (e) { } }, 60000);
