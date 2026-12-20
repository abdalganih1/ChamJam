/* ===================== 3D view for the car worlds =====================
   The flat world is drawn into a texture, which is mapped onto a perspective
   ground plane (affine triangles); walls, cars, lamps and flags are extruded
   prisms sorted back to front. Modes: 0 = 2D top view, 1 = 3D orbit, 2 = chase. */
const View3D = {
  mode: +(store.get('view') ?? 1),
  orb: { yaw: 0, pitch: .92 },
  chaseYaw: null,
  tex: null, C: null,
  setMode(m) { this.mode = m; store.set('view', m); this.chaseYaw = null; },
  camera(sim, aw, ah, top) {
    const A = sim.arena, c = sim.car;
    if (this.mode === 2) {
      const want = -c.a; if (this.chaseYaw == null) this.chaseYaw = want;
      this.chaseYaw += wrapA(want - this.chaseYaw) * .08;
      const f = fwd(c.a), D = 230, pitch = .62, yaw = this.chaseYaw;
      this.C = { tx: c.x + f[0] * 45, ty: c.y + f[1] * 45, D, cy: Math.cos(yaw), sy: Math.sin(yaw), cp: Math.cos(pitch), sp: Math.sin(pitch), F: D * Math.min(aw, ah * 1.1) / 270, cx: aw / 2, cyS: top + ah * .52 };
    } else {
      const D = Math.max(A.w, A.h) * 2.2, pitch = this.orb.pitch, yaw = this.orb.yaw;
      this.C = { tx: A.w / 2, ty: A.h / 2, D, cy: Math.cos(yaw), sy: Math.sin(yaw), cp: Math.cos(pitch), sp: Math.sin(pitch), F: 1, cx: 0, cyS: 0 };
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const [x, y] of [[-14, -14], [A.w + 14, -14], [A.w + 14, A.h + 14], [-14, A.h + 14]]) for (const z of [0, 22]) { const p = this.P2(x, y, z); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
      const k = Math.min(aw / (x1 - x0), ah / (y1 - y0)) * .97;
      this.C.F = k; this.C.cx = aw / 2 - (x0 + x1) / 2 * k; this.C.cyS = top + ah / 2 - (y0 + y1) / 2 * k;
    }
  },
  render(g, sim, aw, ah, top) {
    const A = sim.arena, M = 30;
    this.camera(sim, aw, ah, top);
    // ---- texture of the flat world
    const ts = Math.min(2, 1500 / (A.w + 2 * M), 1500 / (A.h + 2 * M));
    if (!this.tex) this.tex = document.createElement('canvas');
    const T = this.tex, tw = Math.ceil((A.w + 2 * M) * ts), th = Math.ceil((A.h + 2 * M) * ts);
    if (T.width !== tw || T.height !== th) { T.width = tw; T.height = th; }
    const t = T.getContext('2d'); t.setTransform(1, 0, 0, 1, 0, 0);
    t.fillStyle = sim.L.table ? '#050a10' : sim.L.track ? '#c9d0d6' : '#08131d'; t.fillRect(0, 0, tw, th);
    sim.draw(t, { ox: M * ts, oy: M * ts, s: ts, flat: true });
    // ---- ground
    const nx = Math.min(20, Math.ceil((A.w + 2 * M) / 22)), ny = Math.min(20, Math.ceil((A.h + 2 * M) / 22));
    const gx = i => -M + (A.w + 2 * M) * i / nx, gy = j => -M + (A.h + 2 * M) * j / ny;
    const Pg = []; for (let j = 0; j <= ny; j++) { const row = []; for (let i = 0; i <= nx; i++) row.push(this.P2(gx(i), gy(j), 0)); Pg.push(row); }
    const W = aw, H = top + ah + 80;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const p00 = Pg[j][i], p10 = Pg[j][i + 1], p01 = Pg[j + 1][i], p11 = Pg[j + 1][i + 1];
      if (p00[2] < 8 || p10[2] < 8 || p01[2] < 8 || p11[2] < 8) continue;
      const xs = [p00[0], p10[0], p01[0], p11[0]], ys = [p00[1], p10[1], p01[1], p11[1]];
      if (Math.max(...xs) < 0 || Math.min(...xs) > W || Math.max(...ys) < 0 || Math.min(...ys) > H) continue;
      const u0 = i / nx * tw, u1 = (i + 1) / nx * tw, v0 = j / ny * th, v1 = (j + 1) / ny * th;
      texTri(g, T, p00, p10, p11, u0, v0, u1, v0, u1, v1);
      texTri(g, T, p00, p11, p01, u0, v0, u1, v1, u0, v1);
    }
    // ---- solid objects
    const items = [], cam = this.camPos();
    const dist = (x, y) => Math.hypot(x - cam[0], y - cam[1]);
    const near = r => { const x = clamp(cam[0], r[0], r[0] + r[2]), y = clamp(cam[1], r[1], r[1] + r[3]); return dist(x, y); };
    const mov = new Set(sim.movers.map(m => m.r));
    for (const r of [...sim.walls, ...sim.movers.map(m => m.r)]) {
      const m = mov.has(r);
      items.push({ d: near(r), f: () => prism(g, this, [[r[0], r[1]], [r[0] + r[2], r[1]], [r[0] + r[2], r[1] + r[3]], [r[0], r[1] + r[3]]], 0, m ? 14 : 20, m ? '#ffcf7a' : '#3d6a8c', m ? '#c98a2e' : '#24425a', m ? '#ffe2a8' : 'rgba(150,210,245,.5)') });
    }
    const c = sim.car;
    items.push({ d: dist(c.x, c.y), f: () => car3(g, this, c.x, c.y, c.a, sim, false) });
    if (sim.lead) items.push({ d: dist(sim.lead.x, sim.lead.y), f: () => car3(g, this, sim.lead.x, sim.lead.y, 0, sim, true) });
    const tp = performance.now() / 1000;
    for (const l of sim.lamps) items.push({ d: dist(l.x, l.y) - 1, f: () => lamp3(g, this, l, tp) });
    (sim.L.flags || []).forEach((f, i) => items.push({ d: dist(f[0], f[1]), f: () => flag3(g, this, f, sim.flagsDone[i]) }));
    items.sort((a, b) => b.d - a.d).forEach(it => it.f());
  },
  // projection that uses the screen centre stored in cyS
  P2(x, y, z) {
    const C = this.C, dx = x - C.tx, dy = y - C.ty, X = dx * C.cy - dy * C.sy, Y = dx * C.sy + dy * C.cy;
    const vy = Y - C.D * C.cp, vz = z - C.D * C.sp, d = -vy * C.cp - vz * C.sp, up = -vy * C.sp + vz * C.cp;
    const k = C.F / Math.max(d, .01);
    return [C.cx + X * k, C.cyS - up * k, d, k];
  },
  camPos() { const C = this.C; return [C.tx + C.D * C.cp * C.sy, C.ty + C.D * C.cp * C.cy, C.D * C.sp]; },
  toWorld(px, py) {
    const C = this.C; if (!C) return [0, 0];
    const a = (px - C.cx) / C.F, b = -(py - C.cyS) / C.F;
    const dy = -C.cp - b * C.sp, dz = -C.sp + b * C.cp;
    if (dz >= -1e-4) return [C.tx, C.ty];
    const t = -C.D * C.sp / dz, X = a * t, Y = C.D * C.cp + dy * t;
    return [C.tx + X * C.cy + Y * C.sy, C.ty - X * C.sy + Y * C.cy];
  }
};

/* affine-textured triangle: screen points a,b,c ← texture (u,v) */
function texTri(g, img, a, b, c, u0, v0, u1, v1, u2, v2) {
  // grow the triangle a little to hide seams
  const mx = (a[0] + b[0] + c[0]) / 3, my = (a[1] + b[1] + c[1]) / 3, gr = p => { const dx = p[0] - mx, dy = p[1] - my, l = Math.hypot(dx, dy) || 1; return [p[0] + dx / l * .7, p[1] + dy / l * .7]; };
  const [x0, y0] = gr(a), [x1, y1] = gr(b), [x2, y2] = gr(c);
  const d = u0 * (v1 - v2) + u1 * (v2 - v0) + u2 * (v0 - v1); if (Math.abs(d) < 1e-6) return;
  const A = (x0 * (v1 - v2) + x1 * (v2 - v0) + x2 * (v0 - v1)) / d, B = (y0 * (v1 - v2) + y1 * (v2 - v0) + y2 * (v0 - v1)) / d;
  const Cc = (x0 * (u2 - u1) + x1 * (u0 - u2) + x2 * (u1 - u0)) / d, D = (y0 * (u2 - u1) + y1 * (u0 - u2) + y2 * (u1 - u0)) / d;
  const E = (x0 * (u1 * v2 - u2 * v1) + x1 * (u2 * v0 - u0 * v2) + x2 * (u0 * v1 - u1 * v0)) / d, F = (y0 * (u1 * v2 - u2 * v1) + y1 * (u2 * v0 - u0 * v2) + y2 * (u0 * v1 - u1 * v0)) / d;
  g.save(); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.lineTo(x2, y2); g.closePath(); g.clip();
  g.transform(A, B, Cc, D, E, F);
  const su = Math.max(0, Math.min(u0, u1, u2) - 2), sv = Math.max(0, Math.min(v0, v1, v2) - 2);
  const sw = Math.min(img.width - su, Math.max(u0, u1, u2) - su + 4), sh = Math.min(img.height - sv, Math.max(v0, v1, v2) - sv + 4);
  if (sw > 0 && sh > 0) g.drawImage(img, su, sv, sw, sh, su, sv, sw, sh);
  g.restore();
}
/* extruded polygon (base given clockwise in world xy, y down) */
function prism(g, V, base, z0, z1, top, side, edge) {
  const cam = V.camPos(), n = base.length;
  const lo = base.map(p => V.P2(p[0], p[1], z0)), hi = base.map(p => V.P2(p[0], p[1], z1));
  if (lo.some(p => p[2] < 6)) return;
  const cx = base.reduce((s, p) => s + p[0], 0) / n, cy = base.reduce((s, p) => s + p[1], 0) / n;
  const faces = [];
  for (let i = 0; i < n; i++) {
    const a = base[i], b = base[(i + 1) % n], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    let nx = b[1] - a[1], ny = -(b[0] - a[0]); if (nx * (mx - cx) + ny * (my - cy) < 0) { nx = -nx; ny = -ny; }
    if (nx * (cam[0] - mx) + ny * (cam[1] - my) <= 0) continue;
    const l = Math.hypot(nx, ny) || 1, lit = .62 + .3 * Math.max(0, (nx * -.45 + ny * -.9) / l);
    faces.push([[lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]], lit]);
  }
  for (const [q, lit] of faces) { g.fillStyle = shadeC(side, lit); g.beginPath(); q.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); }
  if (cam[2] > z1) { g.fillStyle = top; g.beginPath(); hi.forEach((p, k) => k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); if (edge) { g.strokeStyle = edge; g.lineWidth = 1; g.stroke(); } }
  return hi;
}
function shadeC(c, k) { if (c[0] !== '#') return c; return shade(c, k); }
/* local car frame → world (y- forward) */
function carPts(x, y, a, pts) { const ca = Math.cos(a), sa = Math.sin(a); return pts.map(([u, v]) => [x + u * ca - v * sa, y + u * sa + v * ca]); }
function rectL(x0, y0, x1, y1) { return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }
function car3(g, V, x, y, a, sim, leader) {
  const W = CAR.HW, H = CAR.HL, cam = V.camPos();
  const parts = [];
  // wheels first (sorted by distance), then chassis, then deck items
  const wheels = [[-W - 1.5, -H + 6], [-W - 1.5, H - 6], [W + 1.5, -H + 6], [W + 1.5, H - 6]].map(([u, v]) => { const w = carPts(x, y, a, [[u, v]])[0]; return { u, v, d: Math.hypot(w[0] - cam[0], w[1] - cam[1]) }; });
  const body = carPts(x, y, a, [[0, 0]])[0], bd = Math.hypot(body[0] - cam[0], body[1] - cam[1]);
  const wheel = w => prism(g, V, carPts(x, y, a, rectL(w.u - 3, w.v - 6, w.u + 3, w.v + 6)), 0, 8, '#2b3038', '#121519', '#ffd23f');
  wheels.filter(w => w.d > bd).forEach(wheel);
  const c1 = leader ? '#ff9f80' : '#3ef0d0', c2 = leader ? '#b5432a' : '#138e82';
  prism(g, V, carPts(x, y, a, rectL(-W + 1, -H, W - 1, H)), 3, 10, c1, c2, 'rgba(255,255,255,.55)');
  if (!leader) {
    prism(g, V, carPts(x, y, a, rectL(-7, -5, 7, 7)), 10, 11, '#1f6fb8', '#164f86');
    const bl = (performance.now() / 400 | 0) % 2; prism(g, V, carPts(x, y, a, rectL(-1.2, -4.2, .4, -2.6)), 11, 11.6, bl ? '#7dff6a' : '#245d20', '#1a3a18');
    prism(g, V, carPts(x, y, a, rectL(-6, 8, 6, 13)), 10, 13, '#2a2f36', '#1a1d22');
    const L = sim.L, k = sim.kind;
    if (k === 'us') {
      const [ox, oy, rot] = L.side ? [W - 1, -4, Math.PI / 2] : L.back ? [0, H, Math.PI] : [0, -H + 1, sim.car.eye || 0];
      const pts = rectL(-6.5, -2.5, 6.5, 1).map(([u, v]) => { const cr = Math.cos(rot), sr = Math.sin(rot); return [ox + u * cr - v * sr, oy + u * sr + v * cr]; });
      prism(g, V, carPts(x, y, a, pts), 10, 16, '#2b6cd6', '#1b3a6b');
      [-3.3, 3.3].forEach(u => { const cr = Math.cos(rot), sr = Math.sin(rot), lu = ox + u * cr - (-3) * sr, lv = oy + u * sr + (-3) * cr; const w = carPts(x, y, a, [[lu, lv]])[0], p = V.P2(w[0], w[1], 13); g.fillStyle = '#d7dee6'; g.beginPath(); g.arc(p[0], p[1], 2.4 * p[3], 0, 7); g.fill(); g.fillStyle = '#5b6570'; g.beginPath(); g.arc(p[0], p[1], 1.2 * p[3], 0, 7); g.fill(); });
    }
    if (k === 'ir' && sim.reading) {
      const lat = L.table ? 10 : 2.4;
      [-1, 1].forEach((s, i) => { const dark = sim.reading[i] < 450; prism(g, V, carPts(x, y, a, rectL(s * lat - 1.8, -H - 3, s * lat + 1.8, -H + 1)), 1, 4, dark ? '#ff3b6b' : '#0d2a18', '#0b2014'); });
    }
    if (k === 'ldr' && sim.reading) {
      [-1, 1].forEach((s, i) => { const v = sim.reading[i] / 1023; prism(g, V, carPts(x, y, a, rectL(s * 9 - 1, -H, s * 9 + 1, -H + 2)), 10, 14, '#a14a2a', '#6a2e18'); const w = carPts(x, y, a, [[s * 9, -H + 1]])[0], p = V.P2(w[0], w[1], 15.5); g.fillStyle = `rgba(255,224,102,${.2 + v * .6})`; g.beginPath(); g.arc(p[0], p[1], (3 + v * 4) * p[3], 0, 7); g.fill(); g.fillStyle = '#e7d7a8'; g.beginPath(); g.arc(p[0], p[1], 2.2 * p[3], 0, 7); g.fill(); });
    }
    // front arrow on the deck
    const f = carPts(x, y, a, [[0, -H + 2], [-3, -H + 6], [3, -H + 6]]).map(p => V.P2(p[0], p[1], 10.1));
    g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); f.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill();
  }
  wheels.filter(w => w.d <= bd).forEach(wheel);
}
function lamp3(g, V, l, tp) {
  prism(g, V, rectL(l.x - 1.5, l.y - 1.5, l.x + 1.5, l.y + 1.5), 0, 22, '#8b8f99', '#4a4e57');
  const p = V.P2(l.x, l.y, 26), r = 7 * p[3] * (l.p || 1);
  const gr = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * 5); gr.addColorStop(0, 'rgba(255,240,170,.75)'); gr.addColorStop(1, 'rgba(255,200,60,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(p[0], p[1], r * 5, 0, 7); g.fill();
  g.fillStyle = '#fff6cf'; g.beginPath(); g.arc(p[0], p[1], r * (1 + Math.sin(tp * 5) * .05), 0, 7); g.fill(); g.strokeStyle = '#ffcf4a'; g.lineWidth = 2; g.stroke();
  if (l.drag) { g.fillStyle = 'rgba(255,224,102,.95)'; g.font = '700 11px Readex Pro'; g.textAlign = 'center'; g.fillText('✋', p[0], p[1] - r - 6); }
}
function flag3(g, V, f, done) {
  const b = V.P2(f[0], f[1], 0), t = V.P2(f[0], f[1], 30), m = V.P2(f[0], f[1], 22);
  if (b[2] < 6) return;
  g.strokeStyle = '#dfeeee'; g.lineWidth = Math.max(1.2, 1.2 * b[3]); line(g, b[0], b[1], t[0], t[1]);
  const cam = V.camPos(), side = (cam[0] - f[0]) >= 0 ? 1 : -1;
  const tip = V.P2(f[0] + 14, f[1], 26);
  g.fillStyle = done ? '#3ef0d0' : '#ff6b8b'; g.beginPath(); g.moveTo(t[0], t[1]); g.lineTo(tip[0], tip[1]); g.lineTo(m[0], m[1]); g.closePath(); g.fill();
}
