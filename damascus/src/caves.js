// أشكال أنفاق قاسيون: كل باب نافذ بيفتح على مكان جديد (طلب المستخدم 2026-12-22)
// كلشي مرسوم بالكود (بلا أي ملف بيتحمّل) وكل نوع زينة = InstancedMesh واحد، فالنت الضعيف والموبايل الضعيف ما بيتأثروا.
import * as THREE from 'three';
import * as TX from './textures.js';

export const PLACES = [
  { id: 'mine', name: 'باب المغارة', rock: 0x8a7a66, floor: 0x6b5d4d, arch: 0xc9b48e, archE: 0x2a1c0c, shape: 'round', dome: [1, 1, 1], lamp: 0xffb873, side: 0xffa050, fog: 0x0a0c14 },
  { id: 'river', name: 'النهر المخبّى', rock: 0x4a7486, floor: 0x3f5f68, arch: 0xa9d3d6, archE: 0x0c2a33, shape: 'round', dome: [1.12, 0.86, 1], lamp: 0x9fdcff, side: 0x2fb4ff, fog: 0x06202c },
  { id: 'crystal', name: 'مغارة البلّور', rock: 0x5c4a80, floor: 0x40355e, arch: 0xc8b2ff, archE: 0x24104a, shape: 'point', dome: [0.96, 1.2, 1], lamp: 0xd3b6ff, side: 0xff6fe0, fog: 0x140a28 },
  { id: 'hall', name: 'القاعة القديمة', rock: 0xc0a883, floor: 0xa8946f, arch: 0xf0dcae, archE: 0x3a2408, shape: 'square', dome: [1.05, 0.95, 1], lamp: 0xffd48f, side: 0xff8a2c, fog: 0x1c1208, tex: 'ablaq' },
  { id: 'roots', name: 'جذور الغوطة', rock: 0x4d6238, floor: 0x33472a, arch: 0x8f6d3c, archE: 0x14240a, shape: 'round', dome: [1, 1.06, 1], lamp: 0xc6ff9a, side: 0x4dff88, fog: 0x08180a },
  { id: 'core', name: 'قلب الجبل', rock: 0x34506a, floor: 0x22364a, arch: 0xd6ecff, archE: 0x0a3048, shape: 'square', dome: [1.05, 1.1, 1], lamp: 0xe4f6ff, side: 0x35d6ff, fog: 0x04121e }
];

const O = new THREE.Object3D();
// كل عناصر الزينة من نفس الشكل بنداء رسم واحد: list = [[x,y,z, sx,sy,sz, rx,ry,rz, color?], …]
function many(g, geo, mat, list) {
  if (!list.length) return null;
  const m = new THREE.InstancedMesh(geo, mat, list.length), c = new THREE.Color();
  list.forEach((a, i) => {
    O.position.set(a[0], a[1], a[2]); O.scale.set(a[3] ?? 1, a[4] ?? a[3] ?? 1, a[5] ?? a[3] ?? 1); O.rotation.set(a[6] || 0, a[7] || 0, a[8] || 0); O.updateMatrix();
    m.setMatrixAt(i, O.matrix); if (a[9] != null) m.setColorAt(i, c.set(a[9]));
  });
  g.add(m); return m;
}
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, flatShading: true, ...o });
const glow = (color, k = 1) => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: k, roughness: 0.4, flatShading: true });
const R = (a, b) => a + Math.random() * (b - a);
// أماكن الزينة عالجنبين: ما بتوقف قدام الأبواب ولا بطريق الكابل
const flank = (i, near = 14, far = 30) => { const s = i % 2 ? 1 : -1; return [s * R(near, far), R(-24, 20)]; };
const mat = {}, once = (k, f) => mat[k] || (mat[k] = f());

// g = مجموعة الغرفة. بيرجّع دالة تحريك (أو null)
export function decorate(id, g) {
  const spikes = (m, n, s = 1) => many(g, once('cone', () => new THREE.ConeGeometry(1, 1, 6)), m, Array.from({ length: n }, (_, i) => { const a = R(-1.3, 1.3), r = R(16, 46), L = R(6, 15) * s; return [Math.sin(a) * r, 44 - r * 0.32 - L / 2 + 3, -Math.cos(a) * r + 6, R(1, 2.2), L, R(1, 2.2), Math.PI]; }));

  if (id === 'mine') { // دعامات خشب وسكة عربة وفوانيس
    const wood = std(0x6b4526), box = once('box', () => new THREE.BoxGeometry(1, 1, 1));
    const L = []; [[-31, 2], [31, 2], [-25, -16], [25, -16]].forEach(([x, z]) => L.push([x, 12, z, 2, 24, 2])); L.push([0, 25, 2, 66, 2, 2.4], [0, 24.5, -16, 54, 2, 2.4]);
    for (let i = 0; i < 9; i++) L.push([-11, 0.25, 30 - i * 5.4, 7, 0.4, 1.2]);
    many(g, box, wood, L);
    many(g, box, std(0x9a8f80, { metalness: 0.6, roughness: 0.4 }), [[-13, 0.7, 8, 0.4, 0.5, 48], [-9, 0.7, 8, 0.4, 0.5, 48]]);
    many(g, box, std(0x7a4a2a), [[-11, 3, 6, 6, 4, 8]]);
    many(g, once('rk', () => new THREE.DodecahedronGeometry(1, 0)), std(0xffc36a, { emissive: 0x7a4a10, emissiveIntensity: 0.7 }), Array.from({ length: 9 }, () => [-11 + R(-2, 2), 5.2 + R(0, 1), 6 + R(-3, 3), R(0.7, 1.4)]));
    return null;
  }
  if (id === 'river') { // نهر بيقطع المغارة، جسر خشب، وصواعد
    const wm = new THREE.MeshStandardMaterial({ color: 0x1c8fc4, emissive: 0x0c5f94, emissiveIntensity: 0.9, roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.92 });
    const w = new THREE.Mesh(new THREE.PlaneGeometry(130, 20, 40, 6), wm); w.rotation.x = -Math.PI / 2; w.position.set(0, 0.35, 0); g.add(w);
    const base = w.geometry.attributes.position.array.slice();
    many(g, once('box', () => new THREE.BoxGeometry(1, 1, 1)), std(0x7a5632), Array.from({ length: 12 }, (_, i) => [0, 1.6 + Math.sin(i / 11 * Math.PI) * 1.4, 11 - i * 2, 9, 0.5, 1.5]));
    spikes(std(0x6fa0ac), 22);
    many(g, once('rk', () => new THREE.DodecahedronGeometry(1, 0)), std(0x6c98a2), Array.from({ length: 16 }, (_, i) => { const x = (i % 2 ? 1 : -1) * R(9, 40); return [x, 0.6, (i % 4 < 2 ? 11 : -11) + R(-1.5, 1.5), R(1.2, 3), R(1, 2), R(1.2, 3), R(0, 3), R(0, 3)]; }));
    let sk = 0;
    return t => { if (++sk % 2) return; const p = w.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.array[i * 3 + 2] = base[i * 3 + 2] + Math.sin(base[i * 3] * 0.35 + t * 2.2) * 0.28 + Math.cos(base[i * 3 + 1] * 0.8 + t * 1.6) * 0.2; p.needsUpdate = true; wm.emissiveIntensity = 0.8 + Math.sin(t * 1.4) * 0.2; };
  }
  if (id === 'crystal') { // عناقيد بلّور مضوّية من الأرض والسقف
    const oct = once('oct', () => new THREE.CylinderGeometry(0.15, 1, 1, 6)), ms = [glow(0xb46bff, 0.9), glow(0xff62d8, 0.8), glow(0x58c8ff, 0.8)];
    ms.forEach((m, k) => { const L = []; for (let c = 0; c < 5; c++) { const [x, z] = flank(c + k, 15, 32); for (let j = 0; j < 5; j++) { const h = R(3, 12); L.push([x + R(-2.6, 2.6), h / 2 - 0.4, z + R(-2.6, 2.6), R(0.6, 1.5), h, R(0.6, 1.5), R(-0.45, 0.45), R(0, 6), R(-0.45, 0.45)]); } }
      for (let c = 0; c < 9; c++) { const a = R(-1.2, 1.2), r = R(18, 40), h = R(4, 11); L.push([Math.sin(a) * r, 50 - r * 0.32 - h / 2, -Math.cos(a) * r + 6, R(0.7, 1.5), h, R(0.7, 1.5), Math.PI + R(-0.3, 0.3), 0, R(-0.3, 0.3)]); }
      many(g, oct, m, L); });
    return t => ms.forEach((m, k) => { m.emissiveIntensity = 0.75 + Math.sin(t * 1.7 + k * 2.1) * 0.35; });
  }
  if (id === 'hall') { // قاعة أثرية: أعمدة وتيجان ومشاعل وأرض رخام
    const cyl = once('cyl', () => new THREE.CylinderGeometry(1, 1.12, 1, 12)), box = once('box', () => new THREE.BoxGeometry(1, 1, 1)), st = std(0xa88e62);
    const cs = [[-20, 14], [20, 14], [-27, -4], [27, -4], [-33, -20], [33, -20]];
    many(g, cyl, st, cs.map(([x, z]) => [x, 13, z, 2, 26, 2]));
    many(g, box, st, cs.flatMap(([x, z]) => [[x, 0.9, z, 6, 1.8, 6], [x, 26.6, z, 6, 2, 6]]).concat([[0, 29, 14, 50, 3, 4], [0, 29, -20, 76, 3, 4]]));
    const fl = glow(0xffa030, 1.2), fm = many(g, once('cone', () => new THREE.ConeGeometry(1, 1, 6)), fl, cs.map(([x, z]) => [x * 0.86, 13.4, z + 1.6, 0.8, 2.6, 0.8]));
    many(g, box, std(0x4a2f18), cs.map(([x, z]) => [x * 0.88, 11.4, z + 1.2, 0.6, 2, 0.6]));
    return t => { fl.emissiveIntensity = 1.1 + Math.sin(t * 11) * 0.25 + Math.sin(t * 17) * 0.2; fm.position.y = Math.sin(t * 9) * 0.08; };
  }
  if (id === 'roots') { // جذور نازلة وفطر مضوّي ويراعات
    const rm = std(0x7a5630), pts = [];
    for (let k = 0; k < 7; k++) { const s = k % 2 ? 1 : -1, x = s * R(14, 34), z = R(-22, 14); const c = new THREE.CatmullRomCurve3([new THREE.Vector3(x * 0.5, 50, z - 6), new THREE.Vector3(x * 0.8, 34, z + R(-6, 6)), new THREE.Vector3(x + R(-5, 5), 16, z), new THREE.Vector3(x + R(-3, 3), -1, z + R(-5, 5))]); g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 18, R(0.6, 1.5), 5), rm)); }
    const caps = [], stems = []; for (let i = 0; i < 26; i++) { const [x, z] = flank(i, 9, 30), h = R(1, 5), w = R(0.8, 2.6); stems.push([x, h / 2, z, w * 0.25, h, w * 0.25]); caps.push([x, h, z, w, w * 0.6, w]); }
    many(g, once('cyl', () => new THREE.CylinderGeometry(1, 1.12, 1, 12)), std(0x93a37c), stems);
    const cm = glow(0x2fc878, 0.4); many(g, once('cap', () => new THREE.SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)), cm, caps);
    const pg = new THREE.BufferGeometry(); for (let i = 0; i < 50; i++) pts.push(R(-32, 32), R(3, 28), R(-28, 26)); pg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const fly = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xe8ff9a, size: 0.7, transparent: true, opacity: 0.9, depthWrite: false })); g.add(fly);
    return t => { cm.emissiveIntensity = 0.38 + Math.sin(t * 1.5) * 0.14; fly.position.set(Math.sin(t * 0.5) * 2, Math.sin(t * 0.8) * 1.4, Math.cos(t * 0.4) * 2); };
  }
  if (id === 'core') { // غرفة سيلك لينك: خزائن الشبكة، وحزم ليف مضوّية رايحة لفوق للأبراج
    const box = once('box', () => new THREE.BoxGeometry(1, 1, 1)), rk = std(0x1c2c3c, { metalness: 0.5, roughness: 0.45 });
    const cs = [[-20, 10], [20, 10], [-25, -3], [25, -3], [-30, -16], [30, -16]];
    many(g, box, rk, cs.map(([x, z]) => [x, 8, z, 7, 16, 6, 0, x < 0 ? 0.5 : -0.5]));
    const led = glow(0x3dffb0, 1.4), led2 = glow(0x35d6ff, 1.4), a = [], b = [];
    cs.forEach(([x, z]) => { const y0 = x < 0 ? 0.5 : -0.5; for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) { const lx = -2.1 + c * 1.4, lz = 3.1; (Math.random() < 0.5 ? a : b).push([x + lx * Math.cos(y0) + lz * Math.sin(y0), 2.6 + r * 2.2, z - lx * Math.sin(y0) + lz * Math.cos(y0), 0.7, 0.4, 0.2, 0, y0]); } });
    many(g, box, led, a); many(g, box, led2, b);
    const fm = glow(0x9fe8ff, 1.2);
    for (let k = 0; k < 8; k++) { const s = k % 2 ? 1 : -1, x = s * (16 + k * 2); const c = new THREE.CatmullRomCurve3([new THREE.Vector3(x, 16, 8 - k * 3), new THREE.Vector3(x * 0.8, 30, 0 - k * 2), new THREE.Vector3(x * 0.25, 40, -10), new THREE.Vector3(0, 60, -14)]); g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 20, 0.32, 5), fm)); }
    return t => { led.emissiveIntensity = 1 + (Math.sin(t * 7) > 0 ? 0.8 : 0); led2.emissiveIntensity = 1 + (Math.sin(t * 5 + 1) > 0 ? 0.8 : 0); fm.emissiveIntensity = 1.1 + Math.sin(t * 3) * 0.4; };
  }
  return null;
}

export const placeTex = P => (P.tex === 'ablaq' ? TX.ablaq([10, 5]) : null);
// فتحة الباب وإطاره حسب المكان: قوس، أو مثلث مدبّب، أو مستطيل
export function holeShape(kind, w, h) {
  const s = new THREE.Shape(); s.moveTo(-w, 0);
  if (kind === 'round') { s.lineTo(-w, h); s.absarc(0, h, w, Math.PI, 0, true); s.lineTo(w, 0); }
  else if (kind === 'point') { s.lineTo(-w, h - 1); s.lineTo(0, h + w * 1.35); s.lineTo(w, h - 1); s.lineTo(w, 0); }
  else { s.lineTo(-w, h + 3.4); s.lineTo(w, h + 3.4); s.lineTo(w, 0); }
  s.lineTo(-w, 0); return s;
}
export function frame(kind, m, archM) {
  const box = (x, y, sx, sy, sz, rz = 0) => { const b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), archM); b.position.set(x, y, 0); b.rotation.z = rz; m.add(b); };
  if (kind === 'round') { const a = new THREE.Mesh(new THREE.TorusGeometry(5.4, 1.1, 6, 16, Math.PI), archM); a.position.y = 6; m.add(a); [-5.4, 5.4].forEach(x => box(x, 3, 2.2, 6, 2.2)); }
  else if (kind === 'point') { [-1, 1].forEach(s => { box(s * 5.4, 2.6, 2, 5.2, 2.2); box(s * 2.75, 8.4, 2, 8.6, 2.2, s * 0.62); }); }
  else { [-1, 1].forEach(s => { box(s * 5.5, 4.8, 2.4, 9.6, 2.4); box(s * 5.5, 0.6, 3.4, 1.2, 3.2); }); box(0, 10.4, 15, 2, 3); }
}
