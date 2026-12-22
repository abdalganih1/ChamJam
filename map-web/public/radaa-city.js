/* ردع الظلام — عدّة المدينة المشتركة لعوالم المحافظات (three.js يُمرَّر من العالم نفسه، أي نسخة 0.150+).
 * مدينة ليلية كاملة بعدد رسمات قليل: كل البيوت رسمة واحدة، شبابيكها وشرفاتها بالشيدر، والإنارة تنتشر مع التقدّم.
 *   const city = createCity(THREE, { seed, radius, roads:[{pts:[[x,z],...], w}], keep:[[x,z,r]], avoid:(x,z)=>bool,
 *                                    height:(x,z)=>y, old:(x,z)=>0..1, angle, tone:'#cbb58f', lite });
 *   scene.add(city.group);  city.setLit(0..1);  city.tick(dt);  city.mosque({...})   mergeStatic(THREE, group)
 */
export function mergeStatic(THREE, root, keep = () => false) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), by = new Map(), gone = [];
  root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || !o.visible || keep(o)) return; const k = o.material.uuid + (o.castShadow ? 1 : 0); if (!by.has(k)) by.set(k, []); by.get(k).push(o); });
  for (const list of by.values()) {
    if (list.length < 2) continue;
    const P = [], N = [], U = [], C = [], hasC = list.some((o) => o.geometry.attributes.color), nm = new THREE.Matrix3(), m = new THREE.Matrix4(), v = new THREE.Vector3();
    for (const o of list) {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, c = g.attributes.color; m.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(m); const flip = m.determinant() < 0;
      for (let i = 0; i < p.count; i++) { const j = flip ? i - (i % 3) + (2 - (i % 3)) : i; v.fromBufferAttribute(p, j).applyMatrix4(m); P.push(v.x, v.y, v.z); if (n) { v.fromBufferAttribute(n, j).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); } else N.push(0, 1, 0); U.push(u ? u.getX(j) : 0, u ? u.getY(j) : 0); if (hasC) C.push(c ? c.getX(j) : 1, c ? c.getY(j) : 1, c ? c.getZ(j) : 1); }
      gone.push(o);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); if (hasC) g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    const mesh = new THREE.Mesh(g, list[0].material); mesh.castShadow = list[0].castShadow; mesh.receiveShadow = true; root.add(mesh);
  }
  gone.forEach((o) => o.parent.remove(o)); return root;
}

export function createCity(THREE, o) {
  let s = o.seed || 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + rnd() * (b - a), pick = (a) => a[Math.floor(rnd() * a.length)];
  const R = o.radius || 340, Hh = o.height || (() => 0), keep = o.keep || [], avoid = o.avoid || (() => false), oldAt = o.old || (() => 0), lite = !!o.lite, roads = o.roads || [];
  const group = new THREE.Group(), U = { uLit: { value: 0 }, uTime: { value: 0 } }, C = (c) => new THREE.Color(c);
  const clear = (x, z, m = 0) => !keep.some((k) => Math.hypot(x - k[0], z - k[1]) < k[2] + m) && !avoid(x, z, m);
  // مسافة نقطة عن أقرب شارع رئيسي
  const segs = []; roads.forEach((r) => { for (let i = 0; i < r.pts.length - 1; i++) segs.push([...r.pts[i], ...r.pts[i + 1], r.w]); });
  const roadD = (x, z) => { let d = 1e9; for (const [ax, az, bx, bz, w] of segs) { const vx = bx - ax, vz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz))); d = Math.min(d, Math.hypot(x - ax - vx * t, z - az - vz * t) - w / 2); } return d; };

  // ───── تقسيم الحارات: شبكة شوارع مايلة، وكل بلوك محاطة ببيوت لازقة ببعضها
  const ang = o.angle || 0.18, ca = Math.cos(ang), sa = Math.sin(ang), W = (u, v) => [u * ca - v * sa, u * sa + v * ca];
  const B = [], blocks = [], lamps = [], step = o.block || 38;
  for (let gu = -R; gu < R; gu += step) for (let gv = -R; gv < R; gv += step) {
    const old = oldAt(...W(gu + step / 2, gv + step / 2)), st = old > .5 ? 4.5 : 8, a = step - st, [cx, cz] = W(gu + step / 2, gv + step / 2); if (Math.hypot(cx, cz) > R) continue;
    blocks.push([gu + st / 2, gv + st / 2, a, old]);
    if (rnd() < .5) lamps.push(W(gu, gv + rr(6, step - 6))); if (rnd() < .5) lamps.push(W(gu + rr(6, step - 6), gv));
    const park = old < .5 && rnd() < .05; if (park) { blocks[blocks.length - 1].park = 1; continue; }
    for (let side = 0; side < 4; side++) for (let t = 0; t < a - 3;) {
      const w = Math.min(old > .5 ? rr(5, 8.5) : rr(8, 14), a - t), d = old > .5 ? rr(6, 9) : rr(8.5, 11.5), p = t + w / 2; t += w + (rnd() < .22 ? rr(1.5, 4) : .12); if (w < 4.5) continue;
      if ((side === 1 || side === 3) && (p < d || p > a - d)) continue;
      const lu = side === 0 || side === 2 ? p : side === 1 ? a - d / 2 : d / 2, lv = side === 0 ? d / 2 : side === 2 ? a - d / 2 : p, [x, z] = W(gu + st / 2 + lu, gv + st / 2 + lv), dist = Math.hypot(x, z);
      if (dist > R * (0.86 + .12 * Math.sin(Math.atan2(z, x) * 5)) || !clear(x, z, 7) || roadD(x, z) < d * .62 + 2.2) continue;
      if (rnd() < (dist / R) ** 3 * .75) continue;
      const near = roadD(x, z) < 16, k = 1 - dist / R; let fl = old > .5 ? pick([1, 2, 2, 2, 3]) : Math.round(rr(1.6, 3 + 3.8 * k + (near ? 1.4 : 0))); if (old < .5 && rnd() < .035 + (near ? .05 : 0)) fl += Math.round(rr(2, 5));
      B.push({ x, z, y: Hh(x, z), w, d, h: fl * 3 + .7, fl, old, near, rot: -ang + [0, -Math.PI / 2, Math.PI, Math.PI / 2][side], sw: side % 2, dist: dist / R });
    }
  }
  if (lite && B.length > 1100) B.length = 1100;
  (o.extra || []).forEach((e) => { if (lite && rnd() < .5) return; const y = Hh(e.x, e.z + e.d / 2), y2 = Hh(e.x, e.z - e.d / 2); B.push({ x: e.x, z: e.z, y: Math.min(y, y2), w: e.w, d: e.d, h: e.fl * 3 + .7 + Math.abs(y - y2), fl: e.fl, old: e.old || 0, near: 0, rot: e.rot || 0, sw: 0, dist: e.dist }); }); // بيوت بمكان محدد (سفح جبل مثلاً)

  // ───── كل البيوت برسمة واحدة: الشبابيك والطوابق والمحلات بالشيدر
  const bg = new THREE.BoxGeometry(1, 1, 1); bg.translate(0, .5, 0);
  const mk = (n) => new Float32Array(n), dim = mk(B.length * 3), inf = mk(B.length * 3);
  const bm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .92 });
  bm.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'attribute vec3 aDim;attribute vec3 aInf;varying vec3 vL;varying vec3 vNo;varying vec3 vDm;varying vec3 vIf;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position*aDim;vL=transformed;vNo=normal;vDm=aDim;vIf=aInf;');
    sh.fragmentShader = `uniform float uLit;uniform float uTime;varying vec3 vL;varying vec3 vNo;varying vec3 vDm;varying vec3 vIf;vec3 rEm;
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
` + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
{ rEm=vec3(0.);float sd=vIf.x,old=vIf.y,dst=vIf.z,rv=smoothstep(dst-.12,dst+.1,uLit*1.25);
 if(abs(vNo.y)<.5){ bool xs=abs(vNo.x)>.5;float wd=xs?vDm.z:vDm.x,u=xs?vL.z:vL.x,face=xs?sign(vNo.x)*2.:sign(vNo.z);
  float n=max(1.,floor(wd/mix(2.7,2.2,old))),fu=(u/wd+.5)*n,fv=vL.y/3.;vec2 id=vec2(floor(fu),floor(fv)),f=vec2(fract(fu),fract(fv));
  vec2 fw=max(fwidth(vec2(fu,fv)),1e-4);float aa=clamp(1.6-max(fw.x,fw.y)*1.7,0.,1.);
  float gnd=step(fv,1.),top=step(vDm.y-.75,vL.y);float hw=mix(.27,.2,old),y0=.26,y1=mix(.78,.84,old);
  if(gnd>.5&&old<.5){hw=.42;y0=.03;y1=.76;}
  float arch=old>.5?max(0.,1.-pow(abs(f.x-.5)/hw,2.))*.16-.16:0.;
  float wx=smoothstep(hw+fw.x,hw-fw.x,abs(f.x-.5)),wy=smoothstep(y0-fw.y,y0+fw.y,f.y)*smoothstep(y1+arch+fw.y,y1+arch-fw.y,f.y);float win=wx*wy*(1.-top);
  float r1=h21(id+sd*91.7+face*17.3),r2=h21(id.yx+sd*37.1+face*5.1),r3=h21(vec2(sd*13.,id.y+face));
  float on=step(r1,mix(.05,gnd>.5?.62:.5,rv));float avg=mix(.05,.5,rv)*.42*(1.-top);
  vec3 lc=mix(vec3(1.,.62,.26),vec3(1.,.84,.6),r2);lc=mix(lc,vec3(.5,.72,1.),step(.93,r2));if(gnd>.5)lc=mix(lc,vec3(1.,.9,.75),.4);
  float br=(.45+.9*r2)*(.72+.28*smoothstep(y0,y1,f.y));
  // درابزين البلكون وخط الطابق
  float slab=smoothstep(.05+fw.y,.05,f.y)*(1.-gnd)*step(.5,fv);float balc=(old<.5&&r3<.55&&gnd<.5)?smoothstep(.30+fw.y,.30-fw.y,f.y)*step(.5,fract(sd*7.+id.x*.5)*2.):0.;
  vec3 wall=diffuseColor.rgb*(.9+.2*h21(floor(vec2(u*1.3,vL.y*2.))+sd)*aa);wall*=1.-.35*slab*aa;wall*=mix(1.,.72,balc*aa);if(gnd>.5)wall*=.82;if(top>.5)wall*=1.12;
  wall*=.62+.38*smoothstep(0.,5.,vL.y);
  vec3 glass=vec3(.035,.045,.07);diffuseColor.rgb=mix(wall,glass,win*aa);
  rEm=lc*mix(avg*.95,win*on*br*(1.-balc*.55),aa)*mix(.6,1.7,rv);
  rEm+=diffuseColor.rgb*vec3(1.,.6,.28)*exp(-vL.y*.3)*1.1*rv;
 } else { diffuseColor.rgb*=.5;vec2 e=vDm.xz*.5-abs(vL.xz);float ed=min(e.x,e.y);diffuseColor.rgb*=mix(1.55,1.,smoothstep(.25,.4,ed)); } }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=rEm;');
  };
  const im = new THREE.InstancedMesh(bg, bm, B.length), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
  const tones = (o.tones || ['#d8c7a4', '#cbb58f', '#bfae93', '#d9d2c4', '#b9a68a', '#c9bda8']).map(C), oldT = (o.oldTones || ['#c9ad7e', '#b99b6f', '#d2bb90', '#a88f6c']).map(C);
  B.forEach((b, i) => { M4.compose(V.set(b.x, b.y - 1, b.z), Q.setFromAxisAngle(UP, b.rot), ONE); im.setMatrixAt(i, M4); dim.set([b.w, b.h + 1, b.d], i * 3); inf.set([rnd(), b.old > .5 ? 1 : 0, b.dist], i * 3); im.setColorAt(i, pick(b.old > .5 ? oldT : tones).clone().multiplyScalar(rr(.78, 1.05))); });
  bg.setAttribute('aDim', new THREE.InstancedBufferAttribute(dim, 3)); bg.setAttribute('aInf', new THREE.InstancedBufferAttribute(inf, 3)); im.castShadow = !lite; im.receiveShadow = true; im.frustumCulled = false;
  if (im.castShadow) { const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); dm.onBeforeCompile = (sh) => { sh.vertexShader = 'attribute vec3 aDim;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed=position*aDim;'); }; im.customDepthMaterial = dm; }
  group.add(im);

  // ───── تفاصيل السطوح والشرفات: خزانات مي، صحون، بلاكين
  const inst = (geo, mat, list, shadow) => { if (!list.length) return null; const m = new THREE.InstancedMesh(geo, mat, list.length), e = new THREE.Euler(); list.forEach((l, i) => { M4.compose(V.set(l[0], l[1], l[2]), Q.setFromEuler(e.set(l[7] || 0, l[3] || 0, l[8] || 0, 'YXZ')), new THREE.Vector3(l[4] || 1, l[5] || 1, l[6] || 1)); m.setMatrixAt(i, M4); if (l.c) m.setColorAt(i, l.c); }); m.castShadow = !!shadow && !lite; m.receiveShadow = true; m.frustumCulled = false; group.add(m); return m; };
  const tanks = [], dishes = [], stairs = [], balcs = [], loc = (b, u, v) => { const c = Math.cos(b.rot), n = Math.sin(b.rot); return [b.x + u * c + v * n, b.z - u * n + v * c]; };
  const tankC = ['#b9c2c9', '#c8d0d6', '#2c2f36', '#a9432f', '#3b6ea5'].map(C);
  B.forEach((b) => {
    const y = b.y + b.h; if (lite && rnd() < .6) return;
    for (let k = 0; k < (b.old > .5 ? 1 : 2); k++) if (rnd() < .8) { const [x, z] = loc(b, rr(-.34, .34) * b.w, rr(-.32, .32) * b.d), t = [x, y + 1.05, z, rnd() * 3, 1, 1, 1]; t.c = pick(tankC); tanks.push(t); }
    if (rnd() < .5) { const [x, z] = loc(b, rr(-.36, .36) * b.w, rr(-.2, .36) * b.d); dishes.push([x, y + 1, z, .6 + rr(-.3, .3), 1, 1, 1, -.7]); }
    if (b.fl > 2 && rnd() < .7) { const [x, z] = loc(b, rr(-.25, .25) * b.w, -.18 * b.d); const t = [x, y + 1.1, z, b.rot, 3, 2.4, 3]; t.c = pick(tones); stairs.push(t); }
    if (b.old < .5 && b.fl > 2 && rnd() < .75) { const bw = Math.min(b.w * .5, 5), side = rnd() < .5 ? -1 : 1, off = (b.w / 2 - bw / 2 - .5) * side; for (let f = 1; f < b.fl; f++) { const [x, z] = loc(b, off, -(b.d / 2 + .55)); balcs.push([x, b.y + f * 3 + .45, z, b.rot, bw, .95, 1.1]); } }
  });
  inst(new THREE.CylinderGeometry(.62, .62, 1.5, 8), new THREE.MeshStandardMaterial({ roughness: .5, metalness: .3 }), tanks);
  { const g = new THREE.SphereGeometry(.75, 8, 4, 0, Math.PI * 2, 0, .9); g.rotateX(-Math.PI / 2); inst(g, new THREE.MeshStandardMaterial({ color: 0xdde2e8, roughness: .6, side: THREE.DoubleSide }), dishes); }
  inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: .9 }), stairs);
  inst(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0xa89c86, roughness: .9 }), balcs, true);

  // ───── الأرض: شوارع وأرصفة وضو لمبات مرسومين مرة وحدة على قماش
  const G = o.ground || R * 1.12, N = lite ? 1024 : 2048, px = (v) => (v + G) / (2 * G) * N, sc = N / (2 * G);
  const cv = () => { const c = document.createElement('canvas'); c.width = c.height = N; return c; }, c1 = cv(), c2 = cv(), g1 = c1.getContext('2d'), g2 = c2.getContext('2d');
  g1.fillStyle = o.soil || '#4d4635'; g1.fillRect(0, 0, N, N);
  const fields = o.fields || ['#4a4a2e', '#55492f', '#3f4a2c', '#5b5138', '#46402c'];
  for (let i = 0; i < 700; i++) { const x = rr(-G, G), z = rr(-G, G), w = rr(16, 46), d = rr(12, 34); g1.save(); g1.translate(px(x), px(z)); g1.rotate(ang + (rnd() < .3 ? .5 : 0)); g1.globalAlpha = .55; g1.fillStyle = pick(fields); g1.fillRect(-w * sc / 2, -d * sc / 2, w * sc, d * sc); g1.globalAlpha = .18; g1.strokeStyle = '#1c1a10'; g1.lineWidth = 1; for (let k = -w / 2; k < w / 2; k += 2.6) { g1.beginPath(); g1.moveTo(k * sc, -d * sc / 2); g1.lineTo(k * sc, d * sc / 2); g1.stroke(); } g1.restore(); }
  const cityPath = (g, k) => { g.beginPath(); for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI * 2, r = R * (0.9 + .12 * Math.sin(a * 5)) * k; g[i ? 'lineTo' : 'moveTo'](px(Math.cos(a) * r), px(Math.sin(a) * r)); } g.closePath(); };
  g1.save(); g1.filter = `blur(${10 * sc}px)`; g1.fillStyle = '#35332f'; cityPath(g1, .97); g1.fill(); g1.restore();
  const isLot = (x, z) => clear(x, z, -2);
  blocks.forEach((b) => { const [x, z] = W(b[0] + b[2] / 2, b[1] + b[2] / 2); if (Math.hypot(x, z) > R * .97) return; g1.save(); g1.translate(px(x), px(z)); g1.rotate(ang); const a = b[2] * sc; g1.fillStyle = '#8b8069'; g1.fillRect(-a / 2, -a / 2, a, a); g1.fillStyle = b.park ? '#3c5230' : b[3] > .5 ? '#6f6047' : '#6a6353'; const e = 1.4 * sc; g1.fillRect(-a / 2 + e, -a / 2 + e, a - 2 * e, a - 2 * e); g1.restore(); });
  const line = (g, r, w, c, dash) => { g.strokeStyle = c; g.lineWidth = w * sc; g.lineJoin = g.lineCap = 'round'; g.setLineDash(dash ? dash.map((d) => d * sc) : []); g.beginPath(); r.pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](px(p[0]), px(p[1]))); g.stroke(); g.setLineDash([]); };
  roads.forEach((r) => line(g1, r, r.w + 4.4, '#91866f')); roads.forEach((r) => line(g1, r, r.w, '#2a2a2e')); roads.forEach((r) => { if (r.w > 8) { line(g1, r, .28, '#c8c2ac', [3, 3.4]); } });
  (o.paint || (() => {}))(g1, px, sc);
  for (let i = 0; i < 9000; i++) { g1.fillStyle = rnd() < .5 ? 'rgba(0,0,0,.09)' : 'rgba(255,240,210,.05)'; g1.fillRect(rnd() * N, rnd() * N, rr(1, 4), rr(1, 4)); }
  // عواميد الإنارة على الشوارع الرئيسية (الجهتين بالتناوب) وبالحارات
  const poles = []; const along = (r, stp, fn) => { let acc = 0, k = 0; for (let i = 0; i < r.pts.length - 1; i++) { const [ax, az] = r.pts[i], [bx, bz] = r.pts[i + 1], L = Math.hypot(bx - ax, bz - az); for (; acc < L; acc += stp) { fn(ax + (bx - ax) * acc / L, az + (bz - az) * acc / L, (bx - ax) / L, (bz - az) / L, k++); } acc -= L; } };
  roads.forEach((r) => along(r, 15, (x, z, dx, dz, k) => { const s2 = k % 2 ? 1 : -1, q = r.w / 2 + 1.1, X = x - dz * q * s2, Z = z + dx * q * s2; if (Math.hypot(X, Z) < G * .97 && clear(X, Z, -6)) poles.push([X, Z, Math.atan2(dz * s2, -dx * s2) , 1]); }));
  lamps.forEach(([x, z]) => { if (Math.hypot(x, z) < R * .9 && clear(x, z, 0) && roadD(x, z) > 3) poles.push([x, z, rnd() * 6, .62]); });
  g2.fillStyle = '#000'; g2.fillRect(0, 0, N, N); g2.globalCompositeOperation = 'lighter';
  poles.forEach(([x, z, , k]) => { const r = (k === 1 ? 13 : 9) * sc, g = g2.createRadialGradient(px(x), px(z), 0, px(x), px(z), r); g.addColorStop(0, `rgba(255,168,84,${.8 * k})`); g.addColorStop(.35, `rgba(255,140,60,${.3 * k})`); g.addColorStop(1, 'rgba(255,120,40,0)'); g2.fillStyle = g; g2.fillRect(px(x) - r, px(z) - r, r * 2, r * 2); });
  const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const far = o.far || G * 2.4, seg = lite ? 90 : 150, tg = new THREE.PlaneGeometry(2 * G, 2 * G, seg, seg); tg.rotateX(-Math.PI / 2); { const p = tg.attributes.position, uv = tg.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, Hh(x, z)); uv.setXY(i, (x + G) / (2 * G), 1 - (z + G) / (2 * G)); } tg.computeVertexNormals(); }
  const gm = new THREE.MeshStandardMaterial({ map: tex(c1), emissiveMap: tex(c2), emissive: 0xffffff, emissiveIntensity: .1, roughness: .95 }); const ground = new THREE.Mesh(tg, gm); ground.receiveShadow = true; group.add(ground);
  // الأطراف البعيدة: سهل وتلال بتكمّل للأفق
  { const rg = new THREE.RingGeometry(G * .985, far, 72, 10); rg.rotateX(-Math.PI / 2); const p = rg.attributes.position, cols = [], a = C(o.soil || '#4d4635'), b = C(o.farTone || '#39456b'), c = C(0); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), k = (r - G) / (far - G); const inG = Math.max(Math.abs(x), Math.abs(z)) < G; p.setY(i, inG ? -6 : o.farHeight ? o.farHeight(x, z, k) : Hh(x, z) + (o.hills === undefined ? 60 : o.hills) * k * (0.35 + .65 * Math.abs(Math.sin(Math.atan2(z, x) * 4 + 1.3) * Math.sin(Math.atan2(z, x) * 9))) - .6); c.lerpColors(a, b, Math.min(1, k * 1.3)); cols.push(c.r, c.g, c.b); } rg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); rg.computeVertexNormals(); const m = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true })); group.add(m); }
  const pg = new THREE.CylinderGeometry(.1, .16, 6.4, 5); pg.translate(0, 3.2, 0); inst(pg, new THREE.MeshStandardMaterial({ color: 0x3a3d44, roughness: .6, metalness: .4 }), poles.map(([x, z, r, k]) => [x, Hh(x, z), z, r, 1, k === 1 ? 1 : .75, 1]));
  // هالة اللمبة: نقاط مضيئة
  const dot = document.createElement('canvas'); dot.width = dot.height = 64; { const g = dot.getContext('2d'), k = g.createRadialGradient(32, 32, 0, 32, 32, 32); k.addColorStop(0, 'rgba(255,255,255,1)'); k.addColorStop(.18, 'rgba(255,255,255,.75)'); k.addColorStop(.45, 'rgba(255,255,255,.18)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(0, 0, 64, 64); } const dotT = new THREE.CanvasTexture(dot);
  const points = (arr, col, size) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const m = new THREE.PointsMaterial({ map: dotT, size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: !!col, color: col ? 0xffffff : 0xffb868, opacity: 1 }), p = new THREE.Points(g, m); p.frustumCulled = false; group.add(p); return p; };
  const halo = points(poles.flatMap(([x, z, , k]) => [x, Hh(x, z) + (k === 1 ? 6.4 : 4.8), z]), null, 5.2);

  // ───── سيارات: ضو أبيض قدّام وأحمر ورا، ماشية على الشوارع الرئيسية
  const lanes = roads.filter((r) => r.w > 7).map((r) => { let L = 0; const at = [0]; for (let i = 1; i < r.pts.length; i++) at.push(L += Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1])); return { r, at, L }; });
  const NC = lanes.length ? (lite ? 40 : o.cars === undefined ? 110 : o.cars) : 0, cars = []; for (let i = 0; i < NC; i++) { const l = lanes[i % lanes.length]; cars.push({ l, d: rnd() * l.L, v: rr(9, 17), dir: i % 4 < 2 ? 1 : -1, t: rnd() }); }
  const cg = new THREE.BoxGeometry(1.9, 1.25, 4.2); const carM = NC ? new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ roughness: .35, metalness: .4 }), NC) : null; const carC = ['#f2f2f0', '#ffcc33', '#ffcc33', '#1f2430', '#8a1f22', '#6f7d8c'].map(C);
  let carP = null; if (NC) { cars.forEach((c, i) => carM.setColorAt(i, pick(carC))); carM.frustumCulled = false; group.add(carM); const col = []; cars.forEach(() => col.push(1, .95, .8, 1, .12, .08)); carP = points(new Array(NC * 6).fill(0), col, 4.4); }
  const onLane = (l, d) => { let i = 1; while (i < l.at.length - 1 && l.at[i] < d) i++; const k = (d - l.at[i - 1]) / (l.at[i] - l.at[i - 1] || 1), a = l.r.pts[i - 1], b = l.r.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], n = Math.hypot(dx, dz) || 1; return [a[0] + dx * k, a[1] + dz * k, dx / n, dz / n]; };
  function moveCars(dt) { if (!NC) return; const p = carP.geometry.attributes.position; cars.forEach((c, i) => { c.d = (c.d + c.v * dt * (0.25 + .75 * Math.min(1, U.uLit.value * 1.4))) % c.l.L; const [x, z, dx, dz] = onLane(c.l, c.dir > 0 ? c.d : c.l.L - c.d), fx = dx * c.dir, fz = dz * c.dir, q = c.l.r.w * .24, X = x - fz * q, Z = z + fx * q, y = Hh(X, Z) + .2, vis = c.t < .25 + U.uLit.value ? 1 : 0; M4.compose(V.set(X, vis ? y + .75 : -50, Z), Q.setFromAxisAngle(UP, Math.atan2(fx, fz)), ONE); carM.setMatrixAt(i, M4); p.setXYZ(i * 2, X + fx * 2.3, vis ? y + .8 : -50, Z + fz * 2.3); p.setXYZ(i * 2 + 1, X - fx * 2.3, vis ? y + .8 : -50, Z - fz * 2.3); }); p.needsUpdate = true; carM.instanceMatrix.needsUpdate = true; }

  // ───── شجر: مدوّر وسرو ونخل، كل نوع رسمة
  const vc = (g, c) => { const k = C(c), n = g.attributes.position.count, a = mk(n * 3); for (let i = 0; i < n; i++) { const j = .85 + .3 * ((i * 7919) % 13) / 13; a.set([k.r * j, k.g * j, k.b * j], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const join = (l) => { const P = [], Nn = [], Co = []; l.forEach((g) => { g = g.index ? g.toNonIndexed() : g; P.push(...g.attributes.position.array); Nn.push(...g.attributes.normal.array); Co.push(...g.attributes.color.array); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(Co, 3)); return g; };
  const T = (g, x, y, z) => (g.translate(x, y, z), g), trunk = (h, r) => T(vc(new THREE.CylinderGeometry(r * .7, r, h, 5), '#4a3522'), 0, h / 2, 0), ico = (r) => new THREE.IcosahedronGeometry(r, 1);
  const tm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true });
  const round = join([trunk(2.4, .28), T(vc(ico(1.7), '#3c5a2e'), 0, 3.6, 0), T(vc(ico(1.2), '#47693a'), .9, 4.5, .3), T(vc(ico(1.1), '#34502a'), -.8, 4.2, -.5)]);
  const cyp = join([trunk(1, .22), T(vc(new THREE.ConeGeometry(.95, 7.5, 7), '#24402a'), 0, 4.4, 0)]);
  const palm = (() => { const l = [T(vc(new THREE.CylinderGeometry(.2, .32, 7, 6), '#6b5233'), 0, 3.5, 0)]; for (let i = 0; i < 9; i++) { const f = new THREE.ConeGeometry(.34, 3.6, 3); f.scale(1, 1, .3); f.rotateZ(-Math.PI / 2 - .35); f.translate(1.7, -.3, 0); f.rotateY(i / 9 * Math.PI * 2); f.translate(0, 7.1, 0); l.push(vc(f, i % 2 ? '#3f6136' : '#4c7040')); } return join(l); })();
  const tr = [[], [], []], put = (x, z, k, sz) => tr[k].push([x, Hh(x, z), z, rnd() * 6, sz, sz * rr(.85, 1.2), sz]);
  roads.forEach((r) => along(r, 9, (x, z, dx, dz, k) => { if (rnd() < .45) return; const s2 = k % 2 ? 1 : -1, q = r.w / 2 + 2.4, X = x - dz * q * s2, Z = z + dx * q * s2; if (Math.hypot(X, Z) < R && clear(X, Z, -4) && roadD(X, Z) > 1.5) put(X, Z, r.palm ? 2 : rnd() < .2 ? 1 : 0, rr(.8, 1.15)); }));
  blocks.forEach((b) => { const n = b.park ? 16 : 1; for (let i = 0; i < n; i++) { const [x, z] = W(b[0] + (b.park ? rr(3, b[2] - 3) : b[2] / 2 + rr(-4, 4)), b[1] + (b.park ? rr(3, b[2] - 3) : b[2] / 2 + rr(-4, 4))); if (Math.hypot(x, z) < R * .95 && clear(x, z, 0) && roadD(x, z) > 3) put(x, z, rnd() < .3 ? 1 : 0, rr(.8, 1.3)); } });
  for (let i = 0; i < (o.trees === undefined ? 260 : o.trees); i++) { const a = rnd() * 6.283, r = R * rr(.92, 1.1), x = Math.cos(a) * r, z = Math.sin(a) * r; if (clear(x, z, 2) && roadD(x, z) > 3) put(x, z, rnd() < .35 ? 1 : 0, rr(.9, 1.5)); }
  (o.treeSpots || []).forEach(([x, z, k, sz]) => put(x, z, k, sz || 1));
  [round, cyp, palm].forEach((g, i) => inst(g, tm, lite ? tr[i].filter((_, j) => j % 2) : tr[i], true));

  // ───── جامع: قبب ومآذن بحجر أبيض/أسود أو كلسي، والشبابيك والفوانيس بتضوي مع المدينة
  const glowM = new THREE.MeshStandardMaterial({ color: 0x241a10, emissive: 0xffb766, emissiveIntensity: .15 }), greenM = new THREE.MeshStandardMaterial({ color: 0x0c2414, emissive: 0x3dff8a, emissiveIntensity: .4 });
  const band = (a, b, n) => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'); for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? a : b; g.fillRect(0, i * 256 / n, 64, 256 / n + 1); g.fillStyle = 'rgba(0,0,0,.14)'; for (let x = (i % 2) * 8; x < 64; x += 16) g.fillRect(x, i * 256 / n, 1, 256 / n); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  function mosque({ x, z, rot = 0, s: k = 1, a = '#d9cdb4', b = '#c4b494', dome = '#aeb6bd', domes = 'big', minarets = [[-13, -11, 34]], w = 30, d = 24, h = 9, y }) {
    const g = new THREE.Group(), wall = new THREE.MeshStandardMaterial({ map: band(a, b, 16), roughness: .85 }), dm = new THREE.MeshStandardMaterial({ color: dome, roughness: .42, metalness: .35 }), plain = new THREE.MeshStandardMaterial({ color: a, roughness: .85 });
    const add = (geo, m, X, Y, Z) => { const q = new THREE.Mesh(geo, m); q.position.set(X, Y, Z); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
    const Dome = (X, Y, Z, r) => { add(new THREE.CylinderGeometry(r * 1.02, r * 1.02, r * .55, 20), wall, X, Y + r * .27, Z); add(new THREE.SphereGeometry(r, 22, 12, 0, 6.283, 0, Math.PI / 2), dm, X, Y + r * .55, Z).scale.y = 1.08; add(new THREE.CylinderGeometry(.08, .12, r * .5, 5), dm, X, Y + r * 1.85, Z); for (let i = 0; i < 8; i++) { const an = i / 8 * 6.283; const p = add(new THREE.PlaneGeometry(r * .2, r * .32), glowM, X + Math.cos(an) * r * 1.03, Y + r * .28, Z + Math.sin(an) * r * 1.03); p.rotation.y = Math.PI / 2 - an; } };
    add(new THREE.BoxGeometry(w, h, d), wall, 0, h / 2, 0); add(new THREE.BoxGeometry(w + 1, .7, d + 1), plain, 0, h + .3, 0);
    if (domes === 'nine') { Dome(0, h + .6, 0, w * .2); for (const [X, Z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) Dome(X * w * .33, h + .6, Z * d * .3, w * .085); for (const [X, Z] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) Dome(X * w * .36, h + .6, Z * d * .36, w * .07); } else Dome(0, h + .6, 0, w * .24);
    for (let i = 0; i < 7; i++) for (const f of [-1, 1]) { const X = (i - 3) * w / 7.6; add(new THREE.PlaneGeometry(1.5, 3.4), glowM, X, h * .48, f * (d / 2 + .04)).rotation.y = f > 0 ? 0 : Math.PI; }
    // رواق أمامي بقناطر
    for (let i = 0; i <= 8; i++) add(new THREE.CylinderGeometry(.32, .36, 4.6, 8), plain, (i - 4) * w / 8.6, 2.3, d / 2 + 4); add(new THREE.BoxGeometry(w + .6, 1.1, 4.8), wall, 0, 5.1, d / 2 + 2.3);
    for (const [X, Z, mh] of minarets) { const r = 1.25; add(new THREE.BoxGeometry(r * 2.8, mh * .24, r * 2.8), wall, X, mh * .12, Z); add(new THREE.CylinderGeometry(r, r * 1.12, mh * .5, 12), wall, X, mh * .49, Z); add(new THREE.CylinderGeometry(r * 1.9, r * 1.1, .9, 14), plain, X, mh * .74, Z); add(new THREE.CylinderGeometry(r * .72, r * .8, mh * .15, 12), wall, X, mh * .82, Z); add(new THREE.CylinderGeometry(r * 1.35, r * .8, .7, 12), plain, X, mh * .9, Z); add(new THREE.ConeGeometry(r * .8, mh * .1, 12), dm, X, mh * .96, Z); add(new THREE.CylinderGeometry(r * 1.75, r * 1.75, .3, 14), greenM, X, mh * .765, Z); add(new THREE.SphereGeometry(.42, 8, 6), greenM, X, mh * 1.02, Z); }
    g.position.set(x, y === undefined ? Hh(x, z) : y, z); g.rotation.y = rot; g.scale.setScalar(k); mergeStatic(THREE, g); group.add(g); return g;
  }

  function setLit(v) { U.uLit.value = v; const k = Math.min(1, v * 1.15); gm.emissiveIntensity = .15 + 1.7 * k; halo.material.opacity = .12 + .88 * k; glowM.emissiveIntensity = .25 + 1.6 * k; greenM.emissiveIntensity = .5 + 2 * k; if (carP) carP.material.opacity = .5 + .5 * k; }
  setLit(0); moveCars(0);
  return { group, setLit, get lit() { return U.uLit.value; }, tick(dt) { U.uTime.value += dt; moveCars(Math.min(.05, dt)); }, mosque, buildings: B.length, roadD, ground, sun: null, dotT, glowM, greenM };
}
