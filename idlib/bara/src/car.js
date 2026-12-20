/* =====================================================================
   CAR WORLD — differential-drive robot car: timed programs (seq),
   ultrasonic rules (us), IR line/edge following (ir), light sensors (ldr)
   ===================================================================== */
const CAR = { W: 24, HL: 15, HW: 12, V: 30 };
const IRV = 40, LDRV = 40;
const CMD = {
  F: { n: 'أمام', ic: 'M12 19V5M6 11l6-6 6 6' },
  B: { n: 'خلف', ic: 'M12 5v14M6 13l6 6 6-6' },
  R: { n: 'يمين', ic: 'M6 19v-6a5 5 0 0 1 5-5h7M14 4l4 4-4 4' },
  L: { n: 'يسار', ic: 'M18 19v-6a5 5 0 0 0-5-5H6M10 4 6 8l4 4' },
  S: { n: 'توقّف', ic: 'M7 7h10v10H7z' }
};
const ACT = {
  F: 'أمام', l: 'يسار خفيف', r: 'يمين خفيف', L: 'يسار حادّ', R: 'يمين حادّ', S: 'توقّف', B: 'خلف', U: 'ارجع وانعطف', M: 'آخر حركة', C: 'عُدّ', W: 'انتظر', X: 'انظر واختر'
};
const fwd = a => [Math.sin(a), -Math.cos(a)];

class CarWorld {
  constructor(L, P) { this.L = L; this.P = P; this.kind = L.kind; this.prep(); this.reset(); }
  prep() {
    const L = this.L;
    this.walls = (L.walls || []).map(r => r.slice());
    if (L.track) {
      this.track = L.track; let len = 0; this.cum = [0];
      for (let i = 1; i < this.track.length; i++) { len += Math.hypot(this.track[i][0] - this.track[i - 1][0], this.track[i][1] - this.track[i - 1][1]); this.cum.push(len); }
      if (L.closed) len += Math.hypot(this.track[0][0] - this.track.at(-1)[0], this.track[0][1] - this.track.at(-1)[1]);
      this.tlen = len;
      // gap flags per point
      this.gap = this.track.map((p, i) => (L.gaps || []).some(([f, w]) => Math.abs(this.cum[i] - f * len) < w / 2));
      // spatial hash of segments (20 cm cells, 30 cm reach) for fast queries
      this.grid = new Map(); const T = this.track, n = T.length, segs = L.closed ? n : n - 1, G = 20, R = 30;
      for (let i = 0; i < segs; i++) { const a = T[i], b = T[(i + 1) % n];
        for (let gx = Math.floor((Math.min(a[0], b[0]) - R) / G); gx <= Math.floor((Math.max(a[0], b[0]) + R) / G); gx++)
          for (let gy = Math.floor((Math.min(a[1], b[1]) - R) / G); gy <= Math.floor((Math.max(a[1], b[1]) + R) / G); gy++) { const k = gx * 4096 + gy; let c = this.grid.get(k); if (!c) this.grid.set(k, c = []); c.push(i); } }
      let mx = 1e9, my = 1e9, Mx = -1e9, My = -1e9; for (const [x, y] of this.track) { mx = Math.min(mx, x); my = Math.min(my, y); Mx = Math.max(Mx, x); My = Math.max(My, y); }
      this.arena = { w: Math.max(300, Mx + 40), h: Math.max(300, My + 40) };
    } else if (L.table) this.arena = { w: L.table[0] * 2 + L.table[2], h: L.table[1] * 2 + L.table[3] };
    else this.arena = L.arena;
  }
  reset() {
    const L = this.L;
    let sx, sy, sa;
    if (L.track) {
      const i = L.start || 0, p = this.track[i], q = this.track[i + 4];
      const d = [q[0] - p[0], q[1] - p[1]], a = Math.atan2(d[0], -d[1]), f = fwd(a);
      sx = p[0] - f[0] * (CAR.HL + 3); sy = p[1] - f[1] * (CAR.HL + 3); sa = a;
    } else { [sx, sy] = L.start; sa = (L.start[2] || 0) * D2R; }
    this.car = { x: sx, y: sy, a: sa, vL: 0, vR: 0, wl: 0, wr: 0, eye: 0 };
    this.t = 0; this.state = 'idle'; this.msg = ''; this.trail = [[sx, sy]]; this.fx = [];
    this.flagsDone = (L.flags || []).map(() => false);
    this.stDone = (L.stations || []).map(() => 0);
    this.bi = 0; this.bt = 0; this.endT = 0; this.ev = [];
    this.reading = null; this.rTimer = 0; this.man = null; this.latched = false; this.stopT = 0;
    this.count = 0; this.wasX = false; this.last = 'F'; this.lostT = 0; this.prog = 0; this.lap = 0; this.qpass = [false, false, false, false];
    this.inBand = 0; this.bandT = 0; this.ringT = 0; this.minGap = 1e9;
    this.movers = (L.movers || []).map(m => ({ r: m.r.slice(), ax: m.ax, min: m.min, max: m.max, v: m.v, p: m.pause || 0, pt: 0 }));
    this.lamps = (L.lamps || []).map(l => ({ x: l[0], y: l[1], p: l[2], drag: l[3] === 'drag' }));
    if (L.leader) this.lead = { x: sx, y: sy - 80, v: 0 };
    if (this.kind === 'seq') this.buildProgram();
    this.sense(true);
  }
  buildProgram() {
    const P = this.P, rep = this.L.loop ? (P.loop || 1) : 1;
    this.blocks = []; for (let k = 0; k < rep; k++) for (const b of P.prog) this.blocks.push(b);
  }
  run() { this.reset(); this.state = 'run'; }
  get speed() { return (this.car.vL + this.car.vR) / 2; }

  /* ---------- sensing ---------- */
  rayDist(ox, oy, a, extra) {
    const [dx, dy] = fwd(a); let best = 400;
    const A = this.arena;
    const rs = [...this.walls, ...this.movers.map(m => m.r), [-50, -50, A.w + 100, 50], [-50, A.h, A.w + 100, 50], [-50, -50, 50, A.h + 100], [A.w, -50, 50, A.h + 100]];
    if (extra) rs.push(...extra);
    for (const r of rs) { const t = rayRect(ox, oy, dx, dy, r); if (t < best) best = t; }
    return best;
  }
  sonar(off, dir) {
    const c = this.car, f = fwd(c.a), rt = [Math.cos(c.a), Math.sin(c.a)];
    const ox = c.x + f[0] * off[0] + rt[0] * off[1], oy = c.y + f[1] * off[0] + rt[1] * off[1];
    const extra = this.lead ? [[this.lead.x - CAR.HW, this.lead.y - CAR.HL, CAR.HW * 2, CAR.HL * 2]] : null;
    let m = 400; for (const da of [-10, -5, 0, 5, 10]) m = Math.min(m, this.rayDist(ox, oy, c.a + dir + da * D2R, extra) / Math.cos(da * D2R * .5));
    return { x: ox, y: oy, d: m };
  }
  lineDist(x, y) {
    let best = 99, bi = 0; const T = this.track, n = T.length, cell = this.grid.get(Math.floor(x / 20) * 4096 + Math.floor(y / 20)) || [];
    for (const i of cell) { const j = (i + 1) % n; if (this.gap[i] && this.gap[j]) continue; const d = segDist(x, y, T[i][0], T[i][1], T[j][0], T[j][1]); if (d < best) { best = d; bi = i; } }
    if (this.L.cross) for (const cy of this.L.cross) { if (Math.abs(y - cy) < 6) { const tx = this.trackXAt(cy); if (Math.abs(x - tx) < 22) best = Math.min(best, Math.abs(y - cy)); } }
    return [best, bi];
  }
  trackXAt(y) { const T = this.track; for (let i = 0; i < T.length - 1; i++) if ((T[i][1] - y) * (T[i + 1][1] - y) <= 0) { const t = (y - T[i][1]) / (T[i + 1][1] - T[i][1] || 1); return lerp(T[i][0], T[i + 1][0], t); } return T[0][0]; }
  nearestIdx(x, y) {
    let best = 1e9, bi = 0; const T = this.track, cell = this.grid.get(Math.floor(x / 20) * 4096 + Math.floor(y / 20));
    if (cell) for (const i of cell) { const p = T[i], d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < best) { best = d; bi = i; } }
    else T.forEach((p, i) => { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < best) { best = d; bi = i; } });
    return [Math.sqrt(best), bi];
  }
  irPoints() {
    const c = this.car, f = fwd(c.a), rt = [Math.cos(c.a), Math.sin(c.a)];
    const lat = this.L.table ? 10 : 2.4, fo = this.L.table ? CAR.HL + 1 : CAR.HL - 3;
    return [-1, 1].map(s => [c.x + f[0] * fo + rt[0] * lat * s, c.y + f[1] * fo + rt[1] * lat * s]);
  }
  irRead([x, y]) {
    if (this.L.table) { const T = this.L.table; const on = x > T[0] && x < T[0] + T[2] && y > T[1] && y < T[1] + T[3]; return on ? 880 + Math.random() * 20 : 15 + Math.random() * 10; }
    const [d] = this.lineDist(x, y); const k = clamp((d - 1.5) / 0.9, 0, 1);
    return lerp(90, 900, k) + (Math.random() - .5) * 30;
  }
  ldrPoints() {
    const c = this.car, f = fwd(c.a), rt = [Math.cos(c.a), Math.sin(c.a)];
    return [-1, 1].map(s => ({ x: c.x + f[0] * (CAR.HL - 1) + rt[0] * 9 * s, y: c.y + f[1] * (CAR.HL - 1) + rt[1] * 9 * s, a: c.a + s * 25 * D2R }));
  }
  ldrRead(p) {
    let v = 30;
    for (const l of this.lamps) {
      const dx = l.x - p.x, dy = l.y - p.y, d = Math.hypot(dx, dy), [fx, fy] = fwd(p.a);
      const cs = d > 1 ? (dx * fx + dy * fy) / d : 1;
      v += 1000 * l.p * (.08 + .92 * Math.max(0, cs) ** 1.5) / (1 + (d / 100) ** 2);
    }
    return clamp(v, 0, 1023);
  }
  sense(force) {
    const L = this.L, k = this.kind;
    if (k === 'us') {
      if (L.side) this.reading = this.sonar([CAR.HL - 2, CAR.HW - 2], Math.PI / 4);
      else if (L.back) this.reading = this.sonar([-CAR.HL, 0], Math.PI);
      else this.reading = this.sonar([CAR.HL, 0], this.car.eye);
      this.reading.d += (Math.random() - .5) * .6;
    } else if (k === 'ir') this.reading = this.irPoints().map(p => this.irRead(p));
    else if (k === 'ldr') { const raw = this.ldrPoints().map(p => this.ldrRead(p)); if (!this.reading || force) this.reading = raw; else { const a = Math.min(1, (this._ldt || 1 / 240) / .22); this.reading = this.reading.map((v, i) => v + (raw[i] - v) * a); } }
  }

  /* ---------- controllers: set target wheel speeds ---------- */
  ctrl(dt) {
    const L = this.L, P = this.P, k = this.kind, c = this.car;
    if (k === 'us') {
      this.rTimer -= dt; if (this.rTimer <= 0) { this.rTimer = 1 / 15; this.sense(); if (L.back) this.beepRate(); }
      const d = this.reading.d, V = CAR.V * (P.speed || 191) / 255 * 1.33;
      if (L.leader) { const v = clamp((P.kp || 0) * (d - (P.want || 50)), 0, 45); return [v, v, 260]; }
      if (L.side) { const turn = clamp((P.kp || 0) * (d - P.want), -V, V); return [V + turn, V - turn, 400]; }
      if (this.man) return this.maneuver(dt, V);
      const act = P.act || 'S';
      if (L.back) { if (d < P.th) this.latched = true; return this.latched ? [0, 0, 150] : [-V, -V, 150]; }
      if (act === 'S') { if (d < P.th) this.latched = true; return this.latched ? [0, 0, 150] : [V, V, 150]; }
      if (act === 'W') return d < P.th ? [0, 0, 220] : [V, V, 150];
      if (d < P.th) {
        if (act === 'X') this.man = { ph: 'brake', t: 0 };
        else this.man = { ph: 'brake', t: 0, dir: act === 'R' ? 1 : -1, ang: (P.ang || 90) * D2R };
        return this.maneuver(dt, V);
      }
      return [V, V, 200];
    }
    if (k === 'ir') {
      const [rl, rr] = this.reading, th = 450;
      const bl = rl < th, br = rr < th, V = IRV * (P.speed || 128) / 255;
      if (this.man) return this.maneuver(dt, V);
      if (L.manual) { const s = P.steer || 0; return s < 0 ? [V * .15, V, 600] : s > 0 ? [V, V * .15, 600] : [V, V, 600]; }
      const idx = (bl ? 1 : 0) + (br ? 2 : 0);
      let a = P.tb[idx];
      if (a === 'C') { if (idx === 3 && !this.wasX && this.t - (this.lastX || -9) > .35) { this.count++; this.ev.push(['count', this.count]); Sound.flag(); if (this.count >= (P.n || 1)) this.latched = true; } a = 'F'; }
      this.wasX = idx === 3; if (idx === 3) this.lastX = this.t;
      if (this.latched) return [0, 0, 200];
      if (a === 'M') a = this.last; else if (a !== 'U') this.last = a;
      if (a === 'U') { this.man = { ph: 'back', t: 0 }; return this.maneuver(dt, V); }
      this.act = a;
      return this.wheels(a, V);
    }
    if (k === 'ldr') {
      const [sl, sr] = this.reading.map(v => v / 1023), g = P.gain, b = P.base || 0, V = LDRV, w = P.wire;
      let vl, vr;
      if (w === 'SE') { vl = b + g * sl; vr = b + g * sr; }
      else if (w === 'XE') { vl = b + g * sr; vr = b + g * sl; }
      else if (w === 'SI') { vl = 1 - g * sl; vr = 1 - g * sr; }
      else { vl = 1 - g * sr; vr = 1 - g * sl; }
      return [clamp(vl, 0, 1) * V, clamp(vr, 0, 1) * V, 300];
    }
    return [0, 0, 1000];
  }
  wheels(a, V) {
    switch (a) {
      case 'F': return [V, V, 600]; case 'l': return [V * .5, V, 600]; case 'r': return [V, V * .5, 600];
      case 'L': return [-V * .55, V * .75, 600]; case 'R': return [V * .75, -V * .55, 600];
      case 'B': return [-V * .7, -V * .7, 600]; default: return [0, 0, 600];
    }
  }
  maneuver(dt, V) {
    const m = this.man; m.t += dt; const turnV = CAR.W * Math.PI / 4;
    if (this.kind === 'ir') { // back up then pivot right
      if (m.ph === 'back') { if (m.t > .45) { m.ph = 'turn'; m.t = 0; } return [-V * .8, -V * .8, 900]; }
      if (m.t > .6) this.man = null; return [V * .8, -V * .8, 900];
    }
    if (m.ph === 'brake') { if (Math.abs(this.speed) < .5 && m.t > .15) { m.ph = m.dir ? 'turn' : 'lookR'; m.t = 0; m.a0 = this.car.a; } return [0, 0, 220]; }
    if (m.ph === 'lookR' || m.ph === 'lookL') {
      const tgt = m.ph === 'lookR' ? Math.PI / 2 : -Math.PI / 2; this.car.eye = lerp(this.car.eye, tgt, Math.min(1, dt * 9));
      if (m.t > .55) { this.sense(); if (m.ph === 'lookR') { m.dR = this.reading.d; m.ph = 'lookL'; m.t = 0; } else { m.dL = this.reading.d; m.ph = 'turn'; m.t = 0; m.dir = m.dR >= m.dL ? 1 : -1; m.ang = Math.PI / 2; m.a0 = this.car.a; this.ev.push(['look', m.dR, m.dL]); } }
      return [0, 0, 400];
    }
    if (m.ph === 'turn') {
      this.car.eye = lerp(this.car.eye, 0, Math.min(1, dt * 8));
      const done = Math.abs(wrapA(this.car.a - m.a0));
      if (done >= m.ang - .01) { this.man = null; this.car.eye = 0; this.car.a = m.a0 + m.dir * m.ang; this.car.vL = this.car.vR = 0; this.rTimer = 0; return [0, 0, 400]; }
      const sp = turnV * Math.min(1, (m.ang - done) * 4 + .3);
      return [sp * m.dir, -sp * m.dir, 2000];
    }
    return [0, 0, 300];
  }
  beepRate() {
    const d = this.reading.d; this.bp = (this.bp || 0) + 1 / 15;
    const per = d < 12 ? .07 : d < 25 ? .15 : d < 45 ? .3 : .6;
    if (d < 70 && this.bp >= per) { this.bp = 0; Sound.beep(); }
  }

  /* ---------- seq program: exact kinematics ---------- */
  seqStep(dt) {
    const c = this.car;
    while (dt > 1e-9) {
      if (this.bi >= this.blocks.length) { c.vL = c.vR = 0; this.endT += dt; this.t += dt; return; }
      const b = this.blocks[this.bi], left = b[1] - this.bt, h = Math.min(dt, left);
      const s = (b[2] || 255) / 255, V = CAR.V * s, Vt = CAR.W * Math.PI / 4 * s;
      const w = { F: [V, V], B: [-V, -V], R: [Vt, -Vt], L: [-Vt, Vt], S: [0, 0] }[b[0]];
      c.vL = w[0]; c.vR = w[1];
      this.integrate(h); this.bt += h; this.t += h; dt -= h;
      if (b[0] === 'S') this.seqStations(h);
      if (this.checkAll()) return;
      if (this.bt >= b[1] - 1e-9) { this.bi++; this.bt = 0; }
    }
  }
  integrate(h) {
    const c = this.car, v = (c.vL + c.vR) / 2, w = (c.vL - c.vR) / CAR.W;
    const [fx, fy] = fwd(c.a + w * h / 2); c.x += fx * v * h; c.y += fy * v * h; c.a += w * h;
    c.wl += c.vL * h; c.wr += c.vR * h;
  }
  collide() {
    const c = this.car, A = this.arena;
    const rs = [...this.walls, ...this.movers.map(m => m.r)];
    if (this.lead) rs.push([this.lead.x - CAR.HW, this.lead.y - CAR.HL, CAR.HW * 2, CAR.HL * 2]);
    if (!this.L.table && !this.L.track) rs.push([-50, -50, A.w + 100, 50], [-50, A.h, A.w + 100, 50], [-50, -50, 50, A.h + 100], [A.w, -50, 50, A.h + 100]);
    for (const r of rs) if (obbHitsRect(c.x, c.y, CAR.HW, CAR.HL, c.a, r)) return r;
    return null;
  }
  inZone(z, x = this.car.x, y = this.car.y) { return Math.abs(x - z[0]) <= z[2] / 2 && Math.abs(y - z[1]) <= z[3] / 2; }

  /* returns true when the run ended */
  checkAll() {
    const L = this.L, c = this.car;
    // flags & stations
    (L.flags || []).forEach((f, i) => { if (!this.flagsDone[i] && Math.hypot(c.x - f[0], c.y - f[1]) < 24) { this.flagsDone[i] = true; Sound.flag(); this.burst(f[0], f[1], '#3ef0d0'); } });
    return this.hitCheck();
  }
  hitCheck() {
    const L = this.L;
    if (this.kind === 'ldr' && !L.wallFail) return false;
    const hit = this.collide();
    if (hit) { this.fail('اصطدم الروبوت بجدار!', 'bump'); return true; }
    if (L.slow && this.inZone([L.slow[0] + L.slow[2] / 2, L.slow[1] + L.slow[3] / 2, L.slow[2] - 2, L.slow[3] - 2]) && Math.abs(this.speed) > CAR.V * L.slow[4] / 255 + .3) { this.fail('تجاوزت السرعة في منطقة المدرسة! خفّف إلى ١٢٨ أو أقل.'); return true; }
    return false;
  }
  fail(m, how) { if (this.state !== 'run') return; this.state = 'fail'; this.msg = m; Sound.quiet(); if (how === 'bump') { Sound.bump(); this.burst(this.car.x, this.car.y, '#ff5a5a', 22); this.shake = 1; } else Sound.fail(); }
  win(m) { if (this.state !== 'run') return; this.state = 'win'; this.msg = m || ''; Sound.quiet(); this.burst(this.car.x, this.car.y, '#ffe066', 40); }
  burst(x, y, col, n = 16) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 20 + Math.random() * 90; this.fx.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: 1, col }); } }

  step(dt) {
    for (const p of this.fx) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= .94; p.vy *= .94; p.l -= dt * 1.4; }
    this.fx = this.fx.filter(p => p.l > 0);
    if (this.shake) this.shake = Math.max(0, this.shake - dt * 3);
    if (this.state !== 'run') { if (this.kind === 'ldr' || this.kind === 'ir') this.sense(); return; }
    const L = this.L, c = this.car;
    const tr = this.trail.at(-1); if (Math.hypot(c.x - tr[0], c.y - tr[1]) > 4) { this.trail.push([c.x, c.y]); if (this.trail.length > 900) this.trail.shift(); }
    if (this.kind === 'seq') { this.seqStep(dt); this.seqEnd(); Sound.setMotor(Math.max(Math.abs(c.vL), Math.abs(c.vR)) / CAR.V); return; }
    const sub = 4, h = dt / sub;
    for (let i = 0; i < sub && this.state === 'run'; i++) {
      this.t += h;
      for (const m of this.movers) { if (m.pt > 0) { m.pt -= h; continue; } const k = m.ax === 'x' ? 0 : 1; m.r[k] += m.v * h; if (m.r[k] > m.max) { m.r[k] = m.max; m.v = -Math.abs(m.v); m.pt = m.p; } if (m.r[k] < m.min) { m.r[k] = m.min; m.v = Math.abs(m.v); m.pt = m.p; } }
      if (this.lead) this.leadStep(h);
      if (this.kind === 'ir' || this.kind === 'ldr') { this._ldt = h; this.sense(); }
      const [tl, tr2, acc] = this.ctrl(h);
      c.vL += clamp(tl - c.vL, -acc * h, acc * h); c.vR += clamp(tr2 - c.vR, -acc * h, acc * h);
      const ox = c.x, oy = c.y;
      this.integrate(h);
      if (this.kind === 'ldr' && !L.wallFail && this.collide()) { c.x = ox; c.y = oy; }
      if (this.hitCheck()) break;
      this.goals(h);
    }
    Sound.setMotor(Math.max(Math.abs(c.vL), Math.abs(c.vR)) / 40);
    if (this.state === 'run' && L.tlim && this.t >= L.tlim) this.timeout();
  }
  leadStep(h) {
    const prof = [[3, 15], [7, 30], [9, 0], [14, 20], [16, 0], [22, 30], [25, 8], [99, 24]];
    const tv = prof.find(p => this.t < p[0])[1];
    const l = this.lead; l.v += clamp(tv - l.v, -60 * h, 60 * h); l.y -= l.v * h;
    const gap = (this.car.y - CAR.HL) - (l.y + CAR.HL);
    this.minGap = Math.min(this.minGap, gap); this.bandT += h; if (gap >= this.L.follow[0] && gap <= this.L.follow[1]) this.inBand += h;
    this.gapNow = gap;
  }
  seqStations(dt) {
    const L = this.L, c = this.car;
    (L.stations || []).forEach((s, i) => {
      if (this.stDone[i] >= s[2]) return;
      if (Math.hypot(c.x - s[0], c.y - s[1]) < 22 && Math.abs(c.vL) + Math.abs(c.vR) < .01) { this.stDone[i] += dt + 1e-9; if (this.stDone[i] >= s[2]) { Sound.flag(); this.burst(s[0], s[1], '#ffe066'); } }
    });
  }
  seqEnd() {
    if (this.state !== 'run' || this.endT < .35) return;
    const L = this.L, c = this.car;
    if (L.free) { this.state = 'idle'; Sound.quiet(); return; }
    const z = L.zone, inz = this.inZone(z);
    const fl = this.flagsDone.every(Boolean), st = (L.stations || []).every((s, i) => this.stDone[i] >= s[2]);
    const hd = L.head == null || Math.abs(wrapA(c.a - L.head * D2R)) < 20 * D2R;
    if (inz && fl && st && hd) return this.win();
    const d = Math.round(Math.hypot(c.x - z[0], c.y - z[1]));
    if (!st) return this.fail('لم تقف عند كل محطة المدّة المطلوبة. أضف «توقّف» وأنت فوق المحطة.');
    if (!fl) return this.fail('فاتتك راية أو أكثر. مُرّ فوق كل الرايات.');
    if (!inz) return this.fail(`انتهى البرنامج والسيارة على بُعد ${ar(d)} سم من الهدف. عدّل الأزمنة وجرّب مرّة أخرى.`);
    return this.fail('السيارة في المكان الصحيح لكن اتجاهها خاطئ. يجب أن تكون واجهتها للأعلى.');
  }
  goals(h) {
    const L = this.L, c = this.car;
    if (L.free) return;
    if (this.kind === 'us') {
      if (L.stopAt) {
        if (Math.abs(this.speed) < .2 && this.latched) this.stopT += h; else this.stopT = 0;
        if (this.stopT > .6) {
          const d = L.back ? this.rayDist(c.x - fwd(c.a)[0] * CAR.HL, c.y - fwd(c.a)[1] * CAR.HL, c.a + Math.PI) : this.rayDist(c.x + fwd(c.a)[0] * CAR.HL, c.y + fwd(c.a)[1] * CAR.HL, c.a);
          this.final = d;
          if (Math.abs(d - L.stopAt[0]) <= L.stopAt[1]) this.win(); else this.fail(`توقّف على بُعد ${ar(d, 1)} سم، والمطلوب ${ar(L.stopAt[0])} سم. ${d > L.stopAt[0] ? 'قلّل المسافة' : 'زِد المسافة (السيارة تحتاج مسافة لتتوقّف)'}.`);
        }
      } else if (L.leader) { /* evaluated at timeout */ }
      else if (this.inZone(L.zone)) this.win();
      if (L.side && this.reading.d > L.band[1] && this.t > 1) { this.lostT += h; if (this.lostT > .6) this.fail('ابتعد الروبوت كثيراً وفقد الجدار. زِد المعامل kp.'); } else this.lostT = 0;
    }
    if (this.kind === 'ir') {
      if (L.survive) { const T = L.table; if (!(c.x > T[0] && c.x < T[0] + T[2] && c.y > T[1] && c.y < T[1] + T[3])) { this.fail('سقط الروبوت عن الطاولة!', 'bump'); } return; }
      const sp = this.irPoints(), mx = (sp[0][0] + sp[1][0]) / 2, my = (sp[0][1] + sp[1][1]) / 2;
      const [d, idx] = this.nearestIdx(mx, my);
      if (d > 16) { this.lostT += h; if (this.lostT > 1.2) return this.fail(L.manual ? 'خرجت عن الخط!' : 'فقد الروبوت الخط! غيّر أفعال الجدول.'); } else this.lostT = 0;
      if (L.cross) {
        if (this.latched && Math.abs(this.speed) < .3) {
          const ty = L.cross[L.target - 1];
          if (Math.abs(my - ty) < 9) return this.win(); return this.fail(`وقف الروبوت عند التقاطع رقم ${ar(this.count)}، والمطلوب ${ar(L.target)}.`);
        }
        if (my < 30) return this.fail('وصل الروبوت إلى نهاية الخط ولم يتوقّف. اجعله يعدّ التقاطعات.');
        return;
      }
      if (this.pIdx == null || ((idx - this.pIdx + this.track.length) % this.track.length) > 6 && ((idx - this.pIdx + this.track.length) % this.track.length) < this.track.length / 2) { this.pIdx = idx; this.pT = this.t; }
      if (this.t - this.pT > 10) return this.fail('الروبوت يدور في مكانه ولا يتقدّم على الخط.');
      const f = this.cum[idx] / this.tlen, q = Math.floor(f * 4);
      if (q >= 1 && q <= 3 && this.qpass[q - 1]) this.qpass[q] = true;
      if (q === 1) this.qpass[0] = true;
      if (q === 0 && f > .02 && this.qpass[3]) { this.lap = 1; this.win(); }
      this.prog = Math.max(this.prog, this.qpass.filter(Boolean).length / 4);
    }
    if (this.kind === 'ldr') {
      for (const l of this.lamps) {
        const d = Math.hypot(c.x - l.x, c.y - l.y);
        if (L.hitLamp && d < 24) return this.win('وصل إلى المصباح!');
        if (!L.hitLamp && !l.drag && d < 22) return this.fail(L.ring ? 'اصطدم الروبوت بالمصباح! كان يجب أن يهدأ قبله.' : 'لمس الروبوت المصباح! كان يجب أن يهرب منه.');
        if (L.ring) { if (d < L.ring[1] && Math.abs(this.speed) < 4) { this.ringT += h; if (this.ringT > L.ring[2]) return this.win(); } else this.ringT = Math.max(0, this.ringT - h * 2); }
      }
      if (L.escape && Math.hypot(c.x - this.lamps[0].x, c.y - this.lamps[0].y) > L.escape) return this.win('هرب إلى الظلّ!');
      if (L.zone && this.inZone(L.zone)) this.win();
    }
  }
  timeout() {
    const L = this.L;
    if (L.free) return;
    if (L.survive) return this.win('نجا ٢٥ ثانية!');
    if (L.leader) { const f = this.inBand / Math.max(1, this.bandT); this.score = f; return f >= L.follow[2] ? this.win() : this.fail(`بقيت داخل المسافة الآمنة ${ar(Math.round(f * 100))}٪ من الوقت فقط، والمطلوب ٧٠٪.`); }
    if (this.kind === 'us' && L.stopAt) return this.fail('لم يتوقّف الروبوت في الوقت. اجعل المسافة أكبر.');
    if (this.kind === 'us' && this.latched) return this.fail('توقّف الروبوت أمام الجدار ولم يجد طريقه. اختر فعلاً آخر.');
    return this.fail(this.kind === 'ir' ? 'انتهى الوقت قبل إكمال الدورة.' : 'انتهى الوقت قبل الوصول.');
  }

  /* ---------- readouts for HUD ---------- */
  hud() {
    const L = this.L, c = this.car, out = [];
    out.push(['الزمن', ar(this.t, 1) + ' ث']);
    if (this.kind === 'seq') { out.push(['السرعة', ar(Math.round(Math.abs(this.speed))) + ' سم/ث']); out.push(['الاتجاه', ar(Math.round(((c.a * R2D) % 360 + 360) % 360)) + '°']); }
    if (this.kind === 'us') {
      const d = this.reading ? this.reading.d : 0;
      out.push([L.side ? 'الحسّاس الجانبي' : L.back ? 'الحسّاس الخلفي' : 'المسافة', d > 300 ? 'لا صدى' : ar(Math.round(d)) + ' سم', 'hot']);
      if (L.leader) out.push(['داخل المسافة', ar(Math.round(this.inBand / Math.max(1, this.bandT) * 100)) + '٪']);
      else out.push(['السرعة', ar(Math.round(Math.abs(this.speed))) + ' سم/ث']);
    }
    if (this.kind === 'ir' && this.reading) {
      out.push(['يسار', ar(Math.round(this.reading[0])), this.reading[0] < 450 ? 'dark' : 'lite']);
      out.push(['يمين', ar(Math.round(this.reading[1])), this.reading[1] < 450 ? 'dark' : 'lite']);
      if (L.cross) out.push(['العدّاد', ar(this.count), 'hot']);
    }
    if (this.kind === 'ldr' && this.reading) { out.push(['ضوء يسار', ar(Math.round(this.reading[0])), 'sun']); out.push(['ضوء يمين', ar(Math.round(this.reading[1])), 'sun']); }
    return out;
  }

  /* ---------- drawing ---------- */
  draw(g, V) {
    const L = this.L, A = this.arena, s = V.s, flat = !!V.flat;
    g.save(); g.translate(V.ox + (this.shake ? (Math.random() - .5) * 8 * this.shake : 0), V.oy); g.scale(s, s);
    const blind = L.blind && this.state !== 'win' && this.state !== 'fail';
    // floor
    if (L.track) {
      g.fillStyle = '#e8ecef'; rr(g, -14, -14, A.w + 28, A.h + 28, 14); g.fill();
      g.strokeStyle = 'rgba(30,60,80,.07)'; g.lineWidth = 1 / s; for (let x = 0; x < A.w; x += 20) line(g, x, -10, x, A.h + 10); for (let y = 0; y < A.h; y += 20) line(g, -10, y, A.w + 10, y);
      if (!blind) {
        g.strokeStyle = '#111418'; g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round';
        const T = this.track; g.beginPath(); let pen = false;
        for (let i = 0; i <= T.length; i++) { if (i === T.length && !L.closed) break; const p = T[i % T.length]; if (this.gap[i % T.length]) { pen = false; continue; } if (!pen) { g.moveTo(p[0], p[1]); pen = true; } else g.lineTo(p[0], p[1]); }
        g.stroke();
        if (L.cross) L.cross.forEach((cy, i) => { const tx = this.trackXAt(cy); g.lineWidth = 3; line(g, tx - 20, cy, tx + 20, cy); g.fillStyle = i === L.target - 1 ? '#ff9f1c' : '#5a6b7a'; g.font = '700 10px Readex Pro'; g.textAlign = 'center'; g.fillText(ar(i + 1), tx + 32, cy + 4); if (i === L.target - 1) { g.strokeStyle = 'rgba(255,159,28,.6)'; g.lineWidth = 1.5; g.setLineDash([3, 3]); g.strokeRect(tx - 26, cy - 9, 52, 18); g.setLineDash([]); g.strokeStyle = '#111418'; } });
        // start marker
        const p0 = this.track[L.start || 0]; g.fillStyle = 'rgba(62,240,208,.9)'; g.beginPath(); g.arc(p0[0], p0[1], 3, 0, 7); g.fill();
      }
    } else if (L.table) {
      const T = L.table;
      g.fillStyle = '#050a10'; g.fillRect(-20, -20, A.w + 40, A.h + 40);
      g.fillStyle = 'rgba(0,0,0,.6)'; rr(g, T[0] + 6, T[1] + 10, T[2], T[3], 8); g.fill();
      const gr = g.createLinearGradient(T[0], T[1], T[0] + T[2], T[1] + T[3]); gr.addColorStop(0, '#f3efe6'); gr.addColorStop(1, '#ddd5c4');
      g.fillStyle = gr; rr(g, T[0], T[1], T[2], T[3], 8); g.fill();
      g.strokeStyle = '#b9ae98'; g.lineWidth = 2; g.stroke();
    } else {
      g.fillStyle = '#0c1a26'; rr(g, -10, -10, A.w + 20, A.h + 20, 12); g.fill();
      g.lineWidth = 1 / s;
      for (let x = 0; x <= A.w; x += 10) { g.strokeStyle = x % 50 ? 'rgba(110,190,230,.06)' : 'rgba(110,190,230,.16)'; line(g, x, 0, x, A.h); }
      for (let y = 0; y <= A.h; y += 10) { g.strokeStyle = y % 50 ? 'rgba(110,190,230,.06)' : 'rgba(110,190,230,.16)'; line(g, 0, y, A.w, y); }
      g.strokeStyle = 'rgba(62,240,208,.45)'; g.lineWidth = 2; rr(g, 0, 0, A.w, A.h, 4); g.stroke();
      // ruler ticks
      g.fillStyle = 'rgba(160,210,235,.35)'; g.font = '500 8px Readex Pro'; g.textAlign = 'center';
      for (let y = 50; y < A.h; y += 50) g.fillText(ar(y), -5, A.h - y + 3);
    }
    // slow zone
    if (L.slow) { const z = L.slow; g.fillStyle = 'rgba(255,150,40,.14)'; g.fillRect(z[0], z[1], z[2], z[3]); g.save(); g.beginPath(); g.rect(z[0], z[1], z[2], z[3]); g.clip(); g.strokeStyle = 'rgba(255,150,40,.3)'; g.lineWidth = 4; for (let k = -z[3]; k < z[2]; k += 18) line(g, z[0] + k, z[1] + z[3], z[0] + k + z[3], z[1]); g.restore(); g.fillStyle = '#ffb547'; g.font = '700 13px Readex Pro'; g.fillText('١٢٨ كحدّ أقصى', z[0] + z[2] / 2, z[1] + z[3] / 2 + 5); }
    // goal zone
    const tp = performance.now() / 1000;
    if (L.zone) { const z = L.zone, pu = .55 + .25 * Math.sin(tp * 3); g.fillStyle = `rgba(62,240,208,${.1 + pu * .12})`; g.fillRect(z[0] - z[2] / 2, z[1] - z[3] / 2, z[2], z[3]); g.strokeStyle = `rgba(62,240,208,${pu + .2})`; g.lineWidth = 2; g.setLineDash([6, 4]); g.lineDashOffset = -tp * 12; g.strokeRect(z[0] - z[2] / 2, z[1] - z[3] / 2, z[2], z[3]); g.setLineDash([]);
      if (L.head != null) { g.fillStyle = 'rgba(62,240,208,.8)'; const [fx, fy] = fwd(L.head * D2R); g.beginPath(); g.moveTo(z[0] + fx * 14, z[1] + fy * 14); g.lineTo(z[0] - fy * 7, z[1] + fx * 7); g.lineTo(z[0] + fy * 7, z[1] - fx * 7); g.fill(); }
      if (z[3] < 30) { g.fillStyle = '#3ef0d0'; for (let x = z[0] - z[2] / 2; x < z[0] + z[2] / 2; x += 10) { g.fillStyle = ((x / 10) | 0) % 2 ? '#e9fffb' : '#0c1a26'; g.fillRect(x, z[1] - 3, 10, 3); g.fillStyle = ((x / 10) | 0) % 2 ? '#0c1a26' : '#e9fffb'; g.fillRect(x, z[1], 10, 3); } }
    }
    (L.stations || []).forEach((st, i) => { const done = this.stDone[i] >= st[2]; g.fillStyle = done ? 'rgba(255,224,102,.35)' : 'rgba(255,224,102,.12)'; g.beginPath(); g.arc(st[0], st[1], 22, 0, 7); g.fill(); g.strokeStyle = '#ffe066'; g.lineWidth = 2; g.setLineDash([4, 4]); g.stroke(); g.setLineDash([]); const f = Math.min(1, this.stDone[i] / st[2]); if (f > 0) { g.lineWidth = 4; g.beginPath(); g.arc(st[0], st[1], 22, -Math.PI / 2, -Math.PI / 2 + f * 6.283); g.stroke(); } g.fillStyle = '#ffe066'; g.font = '700 10px Readex Pro'; g.textAlign = 'center'; g.fillText(done ? '✓' : ar(st[2]) + 'ث', st[0], st[1] + 4); });
    (L.flags || []).forEach((f, i) => { const d = this.flagsDone[i]; if (flat) { g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(f[0], f[1], 24, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(f[0] + 6, f[1] + 2, 8, 3, .3, 0, 7); g.fill(); return; } g.strokeStyle = '#cfe'; g.lineWidth = 1.6; line(g, f[0], f[1] + 10, f[0], f[1] - 14); g.fillStyle = d ? '#3ef0d0' : '#ff6b8b'; g.beginPath(); g.moveTo(f[0], f[1] - 14); g.lineTo(f[0] + 14, f[1] - 9); g.lineTo(f[0], f[1] - 4); g.fill(); g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(f[0], f[1], 24, 0, 7); g.fill(); });
    // trail
    if (this.trail.length > 1 && !blind) { g.strokeStyle = L.track || L.table ? 'rgba(62,140,255,.45)' : 'rgba(62,240,208,.35)'; g.lineWidth = 1.6; g.setLineDash([3, 4]); g.beginPath(); this.trail.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.lineTo(this.car.x, this.car.y); g.stroke(); g.setLineDash([]); }
    // walls & movers
    for (const r of [...this.walls, ...this.movers.map(m => m.r)]) { if (flat) { g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(r[0] + 3, r[1] + 5, r[2] + 2, r[3] + 2); } else drawBlock(g, r, this.movers.some(m => m.r === r)); }
    // ultrasonic beam
    if (this.kind === 'us' && this.reading) this.drawSonar(g);
    if (this.lead && !flat) drawCar(g, this.lead.x, this.lead.y, 0, { body: '#ff7a59', wl: -this.lead.y, wr: -this.lead.y, leader: true });
    // lamps glow
    for (const l of this.lamps) drawLamp(g, l, tp, flat);
    // car
    const c = this.car;
    const opt = { wl: c.wl, wr: c.wr, kind: this.kind, eye: c.eye, side: L.side, back: L.back, table: !!L.table, ir: this.kind === 'ir' ? this.reading : null, ldr: this.kind === 'ldr' ? this.reading : null };
    if (flat) { const sh = (x, y, a) => { g.save(); g.translate(x + 3, y + 4); g.rotate(a); g.fillStyle = 'rgba(0,0,0,.42)'; rr(g, -CAR.HW - 4, -CAR.HL - 1, CAR.HW * 2 + 8, CAR.HL * 2 + 2, 6); g.fill(); g.restore(); }; sh(c.x, c.y, c.a); if (this.lead) sh(this.lead.x, this.lead.y, 0);
      if (this.kind === 'ir' && this.reading) this.irPoints().forEach((p, i) => { if (this.reading[i] < 450) { g.fillStyle = 'rgba(255,59,107,.5)'; g.beginPath(); g.arc(p[0], p[1], 3.5, 0, 7); g.fill(); } }); }
    else drawCar(g, c.x, c.y, c.a, opt);
    if (L.ring) { const l = this.lamps[0]; g.strokeStyle = 'rgba(255,224,102,.55)'; g.lineWidth = 2; g.setLineDash([5, 5]); g.beginPath(); g.arc(l.x, l.y, L.ring[1], 0, 7); g.stroke(); g.setLineDash([]); if (this.ringT > 0) { g.strokeStyle = '#ffe066'; g.lineWidth = 4; g.beginPath(); g.arc(l.x, l.y, L.ring[1], -1.57, -1.57 + 6.283 * this.ringT / L.ring[2]); g.stroke(); } }
    // particles
    for (const p of this.fx) { g.globalAlpha = Math.max(0, p.l); g.fillStyle = p.col; g.fillRect(p.x - 1.5, p.y - 1.5, 3, 3); }
    g.globalAlpha = 1;
    // darkness for light stages
    if (L.dark || this.kind === 'ldr') this.drawDark(g, A);
    if (L.escape) { const l = this.lamps[0]; g.strokeStyle = 'rgba(255,224,102,.7)'; g.lineWidth = 2; g.setLineDash([8, 6]); g.beginPath(); g.arc(l.x, l.y, L.escape, 0, 7); g.stroke(); g.setLineDash([]); g.fillStyle = 'rgba(255,224,102,.8)'; g.font = '600 12px Readex Pro'; g.textAlign = 'center'; g.fillText('الظلّ ← خارج الدائرة', l.x + L.escape * .62, l.y - L.escape * .8); }
    g.restore();
  }
  drawSonar(g) {
    const L = this.L, c = this.car, r = this.reading, dir = L.side ? Math.PI / 4 : L.back ? Math.PI : c.eye;
    const a = c.a + dir, d = Math.min(r.d, 300), half = 12 * D2R;
    const gr = g.createRadialGradient(r.x, r.y, 2, r.x, r.y, Math.max(10, d));
    gr.addColorStop(0, 'rgba(106,168,255,.42)'); gr.addColorStop(1, 'rgba(106,168,255,.06)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(r.x, r.y);
    const p = t => { const [fx, fy] = fwd(t); return [r.x + fx * d, r.y + fy * d]; };
    g.lineTo(...p(a - half)); g.arc(r.x, r.y, d, a - half - Math.PI / 2, a + half - Math.PI / 2); g.closePath(); g.fill();
    // moving wave rings
    const tp = performance.now() / 1000;
    g.strokeStyle = 'rgba(180,215,255,.5)'; g.lineWidth = 1.2;
    for (let k = 0; k < 3; k++) { const rr2 = ((tp * 160 + k * d / 3) % Math.max(10, d)); g.beginPath(); g.arc(r.x, r.y, rr2, a - half - Math.PI / 2, a + half - Math.PI / 2); g.stroke(); }
    if (L.th && this.P.th && !L.side && !L.leader) { // threshold arc
      const th = this.P.th; g.strokeStyle = 'rgba(255,181,71,.85)'; g.lineWidth = 2; g.setLineDash([4, 3]); g.beginPath(); g.arc(r.x, r.y, th, a - half * 1.6 - Math.PI / 2, a + half * 1.6 - Math.PI / 2); g.stroke(); g.setLineDash([]);
    }
    if (L.side && this.P.want) { g.strokeStyle = 'rgba(255,181,71,.6)'; g.lineWidth = 1.5; g.setLineDash([4, 3]); const [fx, fy] = fwd(a); g.beginPath(); g.arc(r.x + fx * this.P.want, r.y + fy * this.P.want, 3, 0, 7); g.stroke(); g.setLineDash([]); }
  }
  drawDark(g, A) {
    if (!this._dk) { this._dk = document.createElement('canvas'); }
    const cv = this._dk, sc = 1; cv.width = Math.ceil(A.w + 20); cv.height = Math.ceil(A.h + 20);
    const d = cv.getContext('2d');
    d.fillStyle = 'rgba(2,4,14,.62)'; d.fillRect(0, 0, cv.width, cv.height);
    d.globalCompositeOperation = 'destination-out';
    for (const l of this.lamps) { const gr = d.createRadialGradient(l.x + 10, l.y + 10, 0, l.x + 10, l.y + 10, 240 * l.p); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.35, 'rgba(0,0,0,.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = gr; d.fillRect(0, 0, cv.width, cv.height); }
    d.globalCompositeOperation = 'source-over';
    g.drawImage(cv, -10, -10, cv.width * sc, cv.height * sc);
  }
}

/* ---------- shared drawing helpers ---------- */
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function line(g, a, b, c, d) { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }
function drawBlock(g, r, mov) {
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(r[0] + 4, r[1] + 6, r[2], r[3]);
  const gr = g.createLinearGradient(r[0], r[1], r[0], r[1] + r[3]);
  if (mov) { gr.addColorStop(0, '#ffcf7a'); gr.addColorStop(1, '#d88a2c'); } else { gr.addColorStop(0, '#2b4a63'); gr.addColorStop(1, '#1b3247'); }
  g.fillStyle = gr; g.fillRect(r[0], r[1], r[2], r[3]);
  g.strokeStyle = mov ? '#ffe2a8' : 'rgba(140,200,240,.45)'; g.lineWidth = 1.2; g.strokeRect(r[0] + .6, r[1] + .6, r[2] - 1.2, r[3] - 1.2);
  if (mov) { g.strokeStyle = 'rgba(120,70,10,.6)'; line(g, r[0] + 4, r[1] + 4, r[0] + r[2] - 4, r[1] + r[3] - 4); line(g, r[0] + r[2] - 4, r[1] + 4, r[0] + 4, r[1] + r[3] - 4); }
  else if (r[2] > 14 && r[3] > 14) { g.strokeStyle = 'rgba(140,200,240,.08)'; g.lineWidth = 1; for (let k = 8; k < r[2] + r[3]; k += 10) { g.beginPath(); g.moveTo(r[0] + Math.min(k, r[2]), r[1] + Math.max(0, k - r[2])); g.lineTo(r[0] + Math.max(0, k - r[3]), r[1] + Math.min(k, r[3])); g.stroke(); } }
}
function drawLamp(g, l, tp, flat) {
  const gr = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, 70 * l.p);
  gr.addColorStop(0, 'rgba(255,240,170,.9)'); gr.addColorStop(.25, 'rgba(255,214,90,.35)'); gr.addColorStop(1, 'rgba(255,200,60,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(l.x, l.y, 70 * l.p, 0, 7); g.fill();
  if (flat) { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(l.x + 3, l.y + 4, 6, 0, 7); g.fill(); } else { g.fillStyle = '#fff6cf'; g.beginPath(); g.arc(l.x, l.y, 8 + Math.sin(tp * 5) * .6, 0, 7); g.fill();
  g.strokeStyle = '#ffcf4a'; g.lineWidth = 2; g.stroke(); }
  if (l.drag) { g.strokeStyle = 'rgba(255,224,102,.7)'; g.lineWidth = 1.5; g.setLineDash([3, 4]); g.beginPath(); g.arc(l.x, l.y, 16 + Math.sin(tp * 4) * 2, 0, 7); g.stroke(); g.setLineDash([]); }
}
/* the robot car, drawn in its own frame: y- is forward */
function drawCar(g, x, y, a, o = {}) {
  g.save(); g.translate(x, y); g.rotate(a);
  const W = CAR.HW, H = CAR.HL;
  g.fillStyle = 'rgba(0,0,0,.4)'; rr(g, -W - 3, -H + 2, W * 2 + 8, H * 2 + 4, 6); g.fill();
  // wheels with moving treads
  const wheel = (wx, wy, trav) => {
    g.fillStyle = '#15181c'; rr(g, wx - 3, wy - 6, 6, 12, 2); g.fill();
    g.strokeStyle = '#3c434c'; g.lineWidth = .9; const off = ((-trav % 3) + 3) % 3;
    for (let k = -6 + off; k < 6; k += 3) line(g, wx - 3, wy + k, wx + 3, wy + k);
    g.fillStyle = '#ffd23f'; g.fillRect(wx + (wx < 0 ? 3 : -5.5), wy - 3.5, 2.5, 7);
  };
  wheel(-W - 1.5, -H + 6, o.wl || 0); wheel(-W - 1.5, H - 6, o.wl || 0); wheel(W + 1.5, -H + 6, o.wr || 0); wheel(W + 1.5, H - 6, o.wr || 0);
  // chassis
  const gr = g.createLinearGradient(-W, -H, W, H);
  if (o.leader) { gr.addColorStop(0, '#ff9f80'); gr.addColorStop(1, '#c4462a'); } else { gr.addColorStop(0, 'rgba(62,240,208,.92)'); gr.addColorStop(1, 'rgba(20,140,130,.95)'); }
  g.fillStyle = gr; rr(g, -W + 1, -H, W * 2 - 2, H * 2, 5); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = .8; g.stroke();
  // arduino board
  g.fillStyle = '#1f6fb8'; rr(g, -7, -5, 14, 12, 1.5); g.fill();
  g.fillStyle = '#e7eef5'; g.fillRect(-6, -4.5, 2.2, 3.2); g.fillStyle = '#111'; for (let k = 0; k < 6; k++) g.fillRect(-5 + k * 2, 5.2, 1.1, 1.1);
  g.fillStyle = '#c9d3dc'; g.fillRect(2, -3, 3.5, 3.5);
  const blink = (performance.now() / 400 | 0) % 2; g.fillStyle = blink ? '#7dff6a' : '#245d20'; g.fillRect(-1, -4, 1.4, 1.4);
  // battery
  g.fillStyle = '#2a2f36'; rr(g, -6, 8, 12, 5, 1); g.fill(); g.fillStyle = '#ff6b4a'; g.fillRect(-6, 8, 2, 5);
  // sensors
  if (o.kind === 'us') {
    const mount = (mx, my, rot) => { g.save(); g.translate(mx, my); g.rotate(rot); g.fillStyle = '#1b3a6b'; rr(g, -6.5, -2.5, 13, 3.5, .8); g.fill(); g.fillStyle = '#d7dee6'; g.beginPath(); g.arc(-3.3, -2.6, 2.3, 0, 7); g.arc(3.3, -2.6, 2.3, 0, 7); g.fill(); g.fillStyle = '#5b6570'; g.beginPath(); g.arc(-3.3, -2.6, 1.2, 0, 7); g.arc(3.3, -2.6, 1.2, 0, 7); g.fill(); g.restore(); };
    if (o.side) mount(W - 1, -4, Math.PI / 2); else if (o.back) mount(0, H, Math.PI); else { g.fillStyle = '#2b6cd6'; g.fillRect(-2.5, -H + 1, 5, 4); mount(0, -H + 1, o.eye || 0); }
  }
  if (o.kind === 'ir' && o.ir) {
    const lat = o.table ? 10 : 2.4;
    [-1, 1].forEach((s, i) => { const dark = o.ir[i] < 450; g.fillStyle = '#0d2a18'; g.fillRect(s * lat - 1.8, -H - 3, 3.6, 4.5); g.fillStyle = dark ? '#ff3b6b' : '#5a1a26'; g.beginPath(); g.arc(s * lat, -H - 1.5, 1.2, 0, 7); g.fill(); if (dark) { g.fillStyle = 'rgba(255,59,107,.35)'; g.beginPath(); g.arc(s * lat, -H - 1.5, 4, 0, 7); g.fill(); } });
  }
  if (o.kind === 'ldr' && o.ldr) {
    [-1, 1].forEach((s, i) => { const v = o.ldr[i] / 1023; g.fillStyle = `rgba(255,224,102,${.15 + v * .6})`; g.beginPath(); g.arc(s * 9, -H + 1, 3 + v * 4, 0, 7); g.fill(); g.fillStyle = '#e7d7a8'; g.beginPath(); g.arc(s * 9, -H + 1, 2.4, 0, 7); g.fill(); g.strokeStyle = '#a14a2a'; g.lineWidth = .6; g.beginPath(); g.moveTo(s * 9 - 1.4, -H); g.lineTo(s * 9 - .5, -H + 2); g.lineTo(s * 9 + .5, -H); g.lineTo(s * 9 + 1.4, -H + 2); g.stroke(); });
  }
  // front marker
  g.fillStyle = 'rgba(255,255,255,.8)'; g.beginPath(); g.moveTo(0, -H + (o.kind === 'us' && !o.side && !o.back ? 6.5 : 2)); g.lineTo(-2.5, -H + (o.kind === 'us' && !o.side && !o.back ? 10 : 5.5)); g.lineTo(2.5, -H + (o.kind === 'us' && !o.side && !o.back ? 10 : 5.5)); g.fill();
  g.restore();
}
