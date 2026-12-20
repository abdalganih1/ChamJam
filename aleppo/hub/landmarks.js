// معالم حلب في عالم المحافظة: برج ساعة باب الفرج، بيمارستان أرغون، خان المأدبة — مبنية بالكود
import * as THREE from 'three';
import { pointedArch, lantern } from '../siege/src/gfx/env.js';
import * as T from '../siege/src/gfx/tex.js';

const std = o => new THREE.MeshStandardMaterial(o);
function stoneMats() {
  const a = T.ashlar(), b = T.ashlar({ key: 'ablaq', rows: 6, cols: 3, ablaq: true });
  return { stone: std({ map: a.map, normalMap: a.normalMap, roughness: .9, color: '#e2c9a8' }), ablaq: std({ map: b.map, normalMap: b.normalMap, roughness: .9 }), dark: std({ color: '#1a120c', roughness: 1 }), brass: std({ color: '#c99a3a', metalness: .85, roughness: .3 }) };
}
function archHole(w, h, depth, mat) { const m = new THREE.Mesh(new THREE.ExtrudeGeometry(pointedArch(w, h), { depth, bevelEnabled: false }), mat); return m; }
function clockFace(r) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#f4ead0'; x.beginPath(); x.arc(128, 128, 124, 0, 7); x.fill(); x.strokeStyle = '#3a2a18'; x.lineWidth = 8; x.stroke();
  x.fillStyle = '#2a1e12'; x.font = 'bold 30px serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  for (let k = 1; k <= 12; k++) { const a = k / 12 * Math.PI * 2 - Math.PI / 2; x.fillText(['١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩', '١٠', '١١', '١٢'][k - 1], 128 + Math.cos(a) * 96, 128 + Math.sin(a) * 96); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group();
  const face = new THREE.Mesh(new THREE.CircleGeometry(r, 40), std({ map: t, emissive: '#ffe2a0', emissiveMap: t, emissiveIntensity: .9, roughness: .6 })); g.add(face);
  const hm = std({ color: '#1a1208', metalness: .6, roughness: .4 });
  const hh = new THREE.Mesh(new THREE.BoxGeometry(r * .08, r * .5, .02), hm); hh.geometry.translate(0, r * .25, .02); g.add(hh);
  const mh = new THREE.Mesh(new THREE.BoxGeometry(r * .05, r * .78, .02), hm); mh.geometry.translate(0, r * .39, .03); g.add(mh);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, r * .06, 6, 40), std({ color: '#c99a3a', metalness: .8, roughness: .35 })); g.add(rim);
  g.userData.hands = { hh, mh }; return g;
}

// برج ساعة باب الفرج (1898): برج حجري مربع بطبقات، أربعة وجوه ساعة، شرفة ومظلة علوية
export function clockTower() {
  const M = stoneMats(), g = new THREE.Group(), faces = [];
  const base = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.2, 3.2), M.stone); base.position.y = .6; g.add(base);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(2.4, 7, 2.4), M.stone); shaft.position.y = 4.7; g.add(shaft);
  for (const y of [2.4, 5.2]) { const band = new THREE.Mesh(new THREE.BoxGeometry(2.6, .2, 2.6), M.ablaq); band.position.y = y; g.add(band); }
  for (let s = 0; s < 4; s++) {
    const ry = s * Math.PI / 2, dir = new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry));
    const door = archHole(1, 1.8, .05, M.dark); door.position.copy(dir.clone().multiplyScalar(1.62)).setY(.05); door.rotation.y = ry; g.add(door);
    for (const y of [3.2, 6.1]) { const w = archHole(.5, 1.1, .05, M.dark); w.position.copy(dir.clone().multiplyScalar(1.22)).setY(y); w.rotation.y = ry; g.add(w); }
    const f = clockFace(.85); f.position.copy(dir.clone().multiplyScalar(1.36)).setY(8.9); f.rotation.y = ry; g.add(f); faces.push(f);
  }
  const clockBox = new THREE.Mesh(new THREE.BoxGeometry(2.7, 2.3, 2.7), M.stone); clockBox.position.y = 8.9; g.add(clockBox);
  const corn = new THREE.Mesh(new THREE.BoxGeometry(3, .25, 3), M.ablaq); corn.position.y = 10.15; g.add(corn);
  for (let k = 0; k < 4; k++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 1.3, 8), M.stone); p.position.set(k % 2 ? 1.1 : -1.1, 10.9, k < 2 ? 1.1 : -1.1); g.add(p); }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.2, 4), std({ color: '#5a6a72', metalness: .4, roughness: .5 })); roof.position.y = 12.1; roof.rotation.y = Math.PI / 4; g.add(roof);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(.08, .8, 6), M.brass); fin.position.y = 13; g.add(fin);
  const l = lantern(2.2); l.position.y = 10.3; g.add(l);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData.tick = t => faces.forEach(f => { f.userData.hands.mh.rotation.z = -t * .5; f.userData.hands.hh.rotation.z = -t * .5 / 12; });
  return g;
}

// بيمارستان أرغون الكاملي (1354): صحن مكشوف ببركة وسطى، إيوانات مقوسة، قبة صغيرة، ومصابيح العلاج بالموسيقى
export function bimaristan() {
  const M = stoneMats(), g = new THREE.Group(), W = 6;
  const floor = new THREE.Mesh(new THREE.BoxGeometry(W, .2, W), std({ color: '#cbb89a', roughness: .9 })); floor.position.y = .1; g.add(floor);
  for (let s = 0; s < 4; s++) {
    const ry = s * Math.PI / 2, wall = new THREE.Group(); wall.rotation.y = ry; g.add(wall);
    const sh = new THREE.Shape(); sh.moveTo(-W / 2, 0); sh.lineTo(W / 2, 0); sh.lineTo(W / 2, 2.2); sh.lineTo(-W / 2, 2.2);
    for (let k = -1; k <= 1; k++) { const a = pointedArch(k === 0 ? 1.4 : .9, k === 0 ? 1.9 : 1.4); sh.holes.push(new THREE.Path(a.getPoints(14).map(p => new THREE.Vector2(p.x + k * 1.8, p.y + .2)))); }
    const gm = new THREE.ExtrudeGeometry(sh, { depth: .4, bevelEnabled: false }); const m = new THREE.Mesh(gm, s % 2 ? M.ablaq : M.stone); m.position.z = W / 2 - .4; wall.add(m);
    const back = new THREE.Mesh(new THREE.BoxGeometry(W, 2.2, .3), M.dark); back.position.set(0, 1.1, W / 2 + .2); wall.add(back);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(W + .4, .2, 1), M.stone); lip.position.set(0, 2.3, W / 2 - .1); wall.add(lip);
  }
  const pool = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.1, .3, 8), M.stone); pool.position.y = .3; g.add(pool);
  const water = new THREE.Mesh(new THREE.CircleGeometry(.9, 8).rotateX(-Math.PI / 2), std({ color: '#3fa8c0', emissive: '#1a6a80', emissiveIntensity: .6, roughness: .1, metalness: .2 })); water.position.y = .46; g.add(water);
  const fount = new THREE.Mesh(new THREE.CylinderGeometry(.08, .12, .5, 8), M.stone); fount.position.y = .7; g.add(fount);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.2, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), std({ color: '#d8c4a0', roughness: .8 })); dome.position.set(0, 2.5, -W / 2 + .3); g.add(dome);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.3, .4, 24), M.ablaq); drum.position.set(0, 2.4, -W / 2 + .3); g.add(drum);
  const lamps = [];
  for (let k = 0; k < 6; k++) { const l = lantern(1.4); const a = k / 6 * Math.PI * 2; l.position.set(Math.cos(a) * 2.1, .2, Math.sin(a) * 2.1); g.add(l); lamps.push(l); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData.tick = t => { lamps.forEach((l, k) => { l.userData.glass.emissiveIntensity = 2 + Math.sin(t * 3 + k * 1.05) * 1.4; }); water.material.emissiveIntensity = .5 + Math.sin(t * 2) * .2; };
  return g;
}

// خان المأدبة الحلبية: فناء بمظلات، صواني كبيرة، قدور يتصاعد منها البخار
export function feastKhan() {
  const M = stoneMats(), g = new THREE.Group(), aw = T.awning();
  const floor = new THREE.Mesh(new THREE.BoxGeometry(7, .2, 5), std({ color: '#b8a080', roughness: .95 })); floor.position.y = .1; g.add(floor);
  const back = new THREE.Mesh(new THREE.BoxGeometry(7, 2.6, .5), M.ablaq); back.position.set(0, 1.3, -2.5); g.add(back);
  for (let k = -2; k <= 2; k++) { const a = archHole(.9, 1.6, .05, M.dark); a.position.set(k * 1.4, .2, -2.22); g.add(a); }
  for (const s of [-1, 1]) { const side = new THREE.Mesh(new THREE.BoxGeometry(.5, 2.2, 5), M.stone); side.position.set(s * 3.5, 1.1, 0); g.add(side); }
  for (let k = -1; k <= 1; k++) { const a = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.6), std({ map: aw, side: THREE.DoubleSide, roughness: .9 })); a.position.set(k * 2.2, 2.1, -1.4); a.rotation.x = -Math.PI / 2 + .5; g.add(a); }
  const brassM = std({ color: '#d0a040', metalness: .85, roughness: .3 }), food = ['#b0402a', '#d8b060', '#6a8a3a', '#8a3020'];
  const pots = [];
  for (let k = 0; k < 4; k++) {
    const tray = new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, .06, 24), brassM); tray.position.set(-2.4 + k * 1.6, .55, .6); g.add(tray);
    const st = new THREE.Mesh(new THREE.CylinderGeometry(.08, .2, .4, 8), M.stone); st.position.set(-2.4 + k * 1.6, .3, .6); g.add(st);
    for (let j = 0; j < 4; j++) { const d = new THREE.Mesh(new THREE.SphereGeometry(.16, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), std({ color: food[(k + j) % 4], roughness: .7 })); d.position.set(-2.4 + k * 1.6 + Math.cos(j * 1.57) * .35, .58, .6 + Math.sin(j * 1.57) * .35); g.add(d); }
  }
  for (let k = 0; k < 3; k++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.35, .3, .5, 16), std({ color: '#6a4a2a', metalness: .5, roughness: .4 })); p.position.set(-1.6 + k * 1.6, .45, -1.6); g.add(p); pots.push(p.position.clone().setY(.8)); const fire = new THREE.Mesh(new THREE.ConeGeometry(.2, .3, 8), std({ color: '#ff8a2a', emissive: '#ff6a10', emissiveIntensity: 3 })); fire.position.set(-1.6 + k * 1.6, .18, -1.6); g.add(fire); }
  for (const s of [-1, 1]) { const l = lantern(1.4); l.position.set(s * 3.2, 2.2, 1.6); g.add(l); }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.userData.steam = pots; return g;
}

// علامة المهمة: حلقة مضيئة ورقم ونجوم (رسومات ثلاثية الأبعاد تبقى ملتصقة بالمكان)
// خان الحرير: واجهة أبلق وبوابة مدبّبة كبيرة، قبة، وأقمشة حرير ملوّنة معلّقة في الصحن ونول خشبي
export function silkKhan() {
  const M = stoneMats(), g = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.BoxGeometry(7, .2, 6), std({ color: '#b39a78', roughness: .95 })); floor.position.y = .1; g.add(floor);
  const front = new THREE.Mesh(new THREE.BoxGeometry(7, 3.4, .6), M.ablaq); front.position.set(0, 1.7, 2.7); g.add(front);
  const gate = archHole(1.3, 2.5, .62, M.dark); gate.position.set(0, .2, 2.4); g.add(gate);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.9, .7), M.stone); frame.position.set(0, 1.95, 2.72); g.add(frame);
  const gate2 = archHole(1.3, 2.5, .72, M.dark); gate2.position.set(0, .2, 2.36); g.add(gate2);
  for (const s2 of [-1, 1]) { const side = new THREE.Mesh(new THREE.BoxGeometry(.6, 3, 6), M.stone); side.position.set(s2 * 3.2, 1.5, 0); g.add(side); }
  const back = new THREE.Mesh(new THREE.BoxGeometry(7, 3, .6), M.ablaq); back.position.set(0, 1.5, -2.7); g.add(back);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, .7, 20), M.stone); drum.position.set(0, 3.4, -1.6); g.add(drum);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.1, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), std({ color: '#d8c4a0', roughness: .8 })); dome.position.set(0, 3.75, -1.6); g.add(dome);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(.08, .6, 8), M.brass); fin.position.set(0, 5.1, -1.6); g.add(fin);
  // أقمشة حرير معلّقة على حبال في الصحن
  const cols = ['#c2185b', '#f9a825', '#00897b', '#7b1fa2', '#d84315', '#3949ab'];
  const cloths = [];
  cols.forEach((c, k) => { const cl = new THREE.Mesh(new THREE.PlaneGeometry(.8, 1.5, 1, 6), std({ color: c, roughness: .6, side: THREE.DoubleSide, emissive: c, emissiveIntensity: .15 })); cl.position.set(-2.2 + (k % 3) * 2.2 + (k > 2 ? 1.1 : 0), 2.1, k > 2 ? -.6 : .9); g.add(cl); cloths.push(cl); });
  for (const z of [.9, -.6]) { const rope = new THREE.Mesh(new THREE.CylinderGeometry(.025, .025, 6, 6), std({ color: '#e8d8b0' })); rope.rotation.z = Math.PI / 2; rope.position.set(0, 2.85, z); g.add(rope); }
  // نول صغير في الصحن
  const wood = std({ color: '#7a4a24', roughness: .8 });
  for (const x of [-.7, .7]) for (const z of [-1.9, -1.1]) { const p2 = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.1, .12), wood); p2.position.set(x, .75, z); g.add(p2); }
  const warp = new THREE.Mesh(new THREE.PlaneGeometry(1.3, .8), std({ color: '#0f7a5e', roughness: .8, side: THREE.DoubleSide })); warp.rotation.x = -Math.PI / 2 + .3; warp.position.set(0, 1.0, -1.5); g.add(warp);
  const l = lantern(1.1); l.position.set(0, 3.2, 3.1); g.add(l);
  g.userData.tick = t => cloths.forEach((c, k) => { c.rotation.y = Math.sin(t * 1.4 + k) * .25; c.rotation.x = Math.sin(t * 1.1 + k * 2) * .08; });
  return g;
}

export function marker(n, icon, color, stars) {
  const g = new THREE.Group();
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = 'rgba(9,18,38,.88)'; x.beginPath(); x.arc(128, 110, 92, 0, 7); x.fill(); x.lineWidth = 8; x.strokeStyle = color; x.stroke();
  x.font = '90px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(icon, 128, 104);
  x.font = 'bold 34px sans-serif'; x.fillStyle = '#e8c27a'; x.fillText('★'.repeat(stars) + '☆'.repeat(3 - stars), 128, 230);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, toneMapped: false })); sp.scale.set(3.2, 3.2, 1); sp.renderOrder = 20; g.add(sp);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.35, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .8, toneMapped: false, depthWrite: false }));
  g.add(ring); g.userData = { sp, ring, n };
  return g;
}
