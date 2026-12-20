/* =====================================================================
   ROBOT ARM — servo arm, 2D side view (arm2) and 3D with turning base (arm3)
   Units cm. Shoulder sits 8 cm above the table. Elbow 180° = straight.
   ===================================================================== */
const ARM = { SH: 8, L1: 14, L2: 12, BS: 4, SPD: 200 };
const BCOL = { r: ['#ff5a6e', '#b8243a'], b: ['#4aa8ff', '#1f5fb0'], g: ['#4ef08a', '#1f9a52'], y: ['#ffd23f', '#c8961a'] };
const BNAME = { r: 'الأحمر', b: 'الأزرق', g: 'الأخضر' };

class ArmWorld {
  constructor(L, P) {
    this.L = L; this.P = P; this.kind = L.kind; this.d3 = L.kind === 'arm3';
    this.links = L.links || [ARM.L1, ARM.L2];
    this.cam = { yaw: -.35, pitch: .48, dist: 78 };
    this.targets = (L.targets || []).map(t => t.ang != null ? { ang: t.ang } : { p: this.fk(t.a.concat()), a: t.a });
    this.reset();
  }
  /* commanded pose lives in P.ang (array of servo angles) and P.grip */
  reset() {
    const L = this.L;
    this.cur = L.pose.slice(); if (!this.P.ang) this.P.ang = L.pose.slice();
    this.gripCur = this.P.grip = this.P.grip ?? 0;
    this.blocks = (L.blocks || []).map(b => this.d3 ? { x: b[0], y: ARM.BS / 2, z: b[1], c: b[2], vy: 0, held: false } : { x: b[0], y: ARM.BS / 2, z: 0, c: b[1], vy: 0, held: false });
    this.bins = (L.bins || []).map(b => this.d3 ? { x: b[0], z: b[1], c: b[2] } : { x: b[0], z: 0, c: b[1] });
    this.ti = 0; this.hold = 0; this.t = 0; this.state = 'idle'; this.msg = ''; this.bumps = 0; this.bumpT = 0; this.fx = []; this.held = null;
    this.play = null; this.started = false; this.stillT = 0;
    if (L.free) this.state = 'free';
    else if (!L.teach) this.state = 'run';
  }
  run() { // program playback
    this.reset(); this.P.ang = this.L.pose.slice(); this.P.grip = 0; this.cur = this.L.pose.slice(); this.gripCur = 0;
    this.state = 'play'; this.play = { i: 0, wait: 0 }; Sound.start();
  }
  get live() { return this.state === 'run' || this.state === 'play' || this.state === 'free'; }
  /* forward kinematics → tip [x,y,z] and joints */
  fk(a, all) {
    let yaw, s1, s2;
    if (this.d3) [yaw, s1, s2] = a; else { yaw = 0; s1 = a[0]; s2 = a[1] ?? 180; }
    const t1 = s1 * D2R, t2 = t1 + (s2 - 180) * D2R, L1 = this.links[0], L2 = this.links[1] || 0;
    const r1 = L1 * Math.cos(t1), y1 = ARM.SH + L1 * Math.sin(t1);
    const r2 = r1 + L2 * Math.cos(t2), y2 = y1 + L2 * Math.sin(t2);
    const cy = Math.cos(yaw * D2R), sy = Math.sin(yaw * D2R);
    const P0 = [0, ARM.SH, 0], P1 = this.d3 ? [r1 * cy, y1, r1 * sy] : [r1, y1, 0], P2 = this.d3 ? [r2 * cy, y2, r2 * sy] : [r2, y2, 0];
    if (all) return [P0, P1, P2, t2];
    return this.links.length > 1 ? P2 : P1;
  }
  collides(a) {
    const L = this.L, J = this.fk(a, true), segs = this.links.length > 1 ? [[J[0], J[1]], [J[1], J[2]]] : [[J[0], J[1]]];
    const boxes = (L.obst || []).map(o => this.d3 ? o : [o[0], o[1], -50, o[2], o[3], 100]);
    for (const [A, B] of segs) for (let k = 1; k <= 10; k++) {
      const t = k / 10, x = lerp(A[0], B[0], t), y = lerp(A[1], B[1], t), z = lerp(A[2], B[2], t);
      if (y < .8) return 'table';
      for (const o of boxes) if (x > o[0] - .8 && x < o[0] + o[3] + .8 && y > o[1] - .8 && y < o[1] + o[4] + .8 && z > o[2] - .8 && z < o[2] + o[5] + .8) return 'obst';
    }
    if (this.held) { const tip = J[this.links.length > 1 ? 2 : 1]; const by = tip[1] + this.held.oy; if (by - ARM.BS / 2 < 0) return 'table';
      for (const o of boxes) if (Math.abs(tip[0] - (o[0] + o[3] / 2)) < o[3] / 2 + 2 && by - 2 < o[1] + o[4] && Math.abs(tip[2] - (o[2] + o[5] / 2)) < o[5] / 2 + 2) return 'obst'; }
    return null;
  }
  tip() { return this.fk(this.cur); }
  step(dt) {
    if (this.started || this.state === 'play') this.t += dt;
    for (const p of this.fx) { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vy -= 40 * dt; p.l -= dt * 1.5; }
    this.fx = this.fx.filter(p => p.l > 0);
    this.bumpT = Math.max(0, this.bumpT - dt);
    const L = this.L, P = this.P;
    // playback drives the commanded pose
    if (this.state === 'play') this.playStep(dt);
    // servos move toward command at limited speed
    let moving = 0;
    const tgt = P.ang, n = this.cur.length;
    const nx = this.cur.slice();
    for (let i = 0; i < n; i++) { const d = tgt[i] - nx[i], m = ARM.SPD * dt; nx[i] += clamp(d, -m, m); moving = Math.max(moving, Math.abs(d) > .05 ? 1 : 0); }
    if (moving) {
      if (!this.collides(nx)) this.cur = nx;
      else { // try each joint alone so the arm slides along obstacles
        let any = false;
        for (let i = 0; i < n; i++) { const tr = this.cur.slice(); tr[i] = nx[i]; if (!this.collides(tr)) { this.cur = tr; any = true; } }
        if (!any || this.collides(nx)) this.bonk();
      }
    }
    Sound.setServo(moving ? .8 : 0);
    // gripper
    const gOld = this.gripCur; this.gripCur += clamp(P.grip - this.gripCur, -300 * dt, 300 * dt);
    const ghost = L.teach && this.state === 'idle';
    if (!ghost && L.grip) {
      if (gOld < 55 && this.gripCur >= 55 && !this.held) this.tryGrab();
      if (gOld >= 45 && this.gripCur < 45 && this.held) this.release();
    }
    // held block follows tip
    const tp = this.tip();
    if (this.held) { const b = this.held; b.x = tp[0]; b.y = tp[1] + b.oy; b.z = tp[2]; }
    // physics for free blocks
    for (const b of this.blocks) if (!b.held) {
      const sup = this.support(b);
      if (b.y - ARM.BS / 2 > sup + .01) { b.vy -= 500 * dt; b.y += b.vy * dt; if (b.y - ARM.BS / 2 <= sup) { b.y = sup + ARM.BS / 2; if (b.vy < -60) { Sound.tone(220, .07, 'triangle', .1); this.dust(b); } b.vy = 0; } }
      else { b.y = sup + ARM.BS / 2; b.vy = 0; }
    }
    if (this.state === 'run' || this.state === 'play') this.goals(dt, tp, moving);
  }
  support(b) {
    let s = 0;
    for (const o of this.blocks) if (o !== b && !o.held && o.y < b.y - .5 && Math.abs(o.x - b.x) < ARM.BS * .9 && Math.abs(o.z - b.z) < ARM.BS * .9) s = Math.max(s, o.y + ARM.BS / 2);
    for (const o of (this.L.obst || [])) { const box = this.d3 ? o : [o[0], o[1], -50, o[2], o[3], 100]; if (b.x > box[0] - 2 && b.x < box[0] + box[3] + 2 && b.z > box[2] - 2 && b.z < box[2] + box[5] + 2 && b.y > box[1] + box[4] - .5) s = Math.max(s, box[1] + box[4]); }
    return s;
  }
  tryGrab() {
    const tp = this.tip(); let best = null, bd = 3.2;
    for (const b of this.blocks) { const d = Math.hypot(b.x - tp[0], b.y - tp[1], b.z - tp[2]); if (d < bd) { bd = d; best = b; } }
    if (best) { const top = this.blocks.find(o => o !== best && Math.abs(o.x - best.x) < 3 && Math.abs(o.z - best.z) < 3 && o.y > best.y); if (top) best = top; best.held = true; best.oy = clamp(best.y - tp[1], -2.2, 0); this.held = best; Sound.grip(); }
    else Sound.tone(700, .05, 'square', .04);
  }
  release() { if (!this.held) return; this.held.held = false; this.held.vy = 0; this.held = null; Sound.tone(500, .06, 'triangle', .08); }
  bonk() { if (this.bumpT > 0) return; this.bumpT = .5; this.bumps++; Sound.bump(); const t = this.tip(); for (let i = 0; i < 10; i++) this.fx.push({ x: t[0], y: t[1], z: t[2], vx: (Math.random() - .5) * 30, vy: Math.random() * 20, vz: (Math.random() - .5) * 30, l: 1, c: '#ff5a5a' }); }
  dust(b) { for (let i = 0; i < 6; i++) this.fx.push({ x: b.x, y: .5, z: b.z, vx: (Math.random() - .5) * 18, vy: Math.random() * 6, vz: (Math.random() - .5) * 18, l: .6, c: '#cfe' }); }
  playStep(dt) {
    const pl = this.play, poses = this.P.poses || [], P = this.P;
    if (pl.i >= poses.length) { pl.wait += dt; if (pl.wait > 1.2) { const ok = this.placedAll(); ok ? this.win() : this.fail(poses.length ? 'انتهى البرنامج ولم تصل المكعّبات إلى مكانها. عدّل الوضعيات.' : 'سجّل وضعية واحدة على الأقل.'); } return; }
    const p = poses[pl.i]; P.ang = p.slice(0, this.cur.length); P.grip = p[p.length - 1];
    const close = this.cur.every((v, i) => Math.abs(v - P.ang[i]) < .1) && Math.abs(this.gripCur - P.grip) < 1;
    if (close) { pl.wait += dt; if (pl.wait > .35) { pl.i++; pl.wait = 0; Sound.tick(); } }
    else if (this.bumpT > .45) { /* stalled on obstacle: keep trying */ }
  }
  placedAll() {
    const L = this.L;
    if (L.pad != null) { const on = this.blocks.filter(b => !b.held && Math.abs(b.x - L.pad) < 3 && Math.abs(b.vy) < 1); return on.length === this.blocks.length; }
    return this.blocks.every(b => !b.held && Math.abs(b.vy) < 1 && b.y < ARM.BS && this.bins.some(n => n.c === b.c && Math.abs(b.x - n.x) < 3.4 && Math.abs(b.z - n.z) < 3.4));
  }
  goals(dt, tp, moving) {
    const L = this.L;
    if (L.free) return;
    if (this.targets.length) {
      const T = this.targets[this.ti]; if (!T) return;
      const ok = T.ang != null ? Math.abs(this.cur[0] - T.ang) <= 3 : Math.hypot(tp[0] - T.p[0], tp[1] - T.p[1], tp[2] - T.p[2]) <= 1.6;
      if (ok) { this.hold += dt; if ((this.hold * 4 | 0) !== ((this.hold - dt) * 4 | 0)) Sound.tick(); if (this.hold >= L.hold) { this.hold = 0; this.ti++; Sound.flag(); const p = T.p || this.fk([T.ang]); for (let i = 0; i < 14; i++) this.fx.push({ x: p[0], y: p[1], z: p[2], vx: (Math.random() - .5) * 40, vy: Math.random() * 30, vz: (Math.random() - .5) * 40, l: 1, c: '#ffe066' }); if (this.ti >= this.targets.length) this.win(); } }
      else this.hold = Math.max(0, this.hold - dt * 2);
      return;
    }
    if (this.state === 'run' && this.placedAll()) { this.stillT += dt; if (this.stillT > .5) this.win(); } else this.stillT = 0;
  }
  win() { if (this.state === 'win') return; this.state = 'win'; Sound.quiet(); }
  fail(m) { if (this.state === 'fail') return; this.state = 'fail'; this.msg = m; Sound.quiet(); Sound.fail(); }
  hud() {
    const tp = this.tip(), out = [];
    const names = this.d3 ? ['القاعدة', 'الكتف', 'الكوع'] : this.links.length > 1 ? ['الكتف', 'الكوع'] : ['السيرفو'];
    this.cur.forEach((v, i) => out.push([names[i], ar(Math.round(v)) + '°']));
    if (!(this.L.targets && this.L.targets[0] && this.L.targets[0].ang != null)) {
      out.push(['س', ar(tp[0], 1), 'hot']); out.push(['ص', ar(tp[1], 1), 'hot']); if (this.d3) out.push(['ع', ar(tp[2], 1), 'hot']);
    }
    return out;
  }
  targetText() { // for hidden targets
    return this.targets.map((t, i) => ({ done: i < this.ti, cur: i === this.ti, txt: t.p ? ['س', 'ص', 'ع'].slice(0, this.d3 ? 3 : 2).map((n, k) => n + ' ' + ar(Math.round(t.p[k]))).join(' • ') : ar(t.ang) + '°' }));
  }

  /* ================= drawing ================= */
  draw(g, V) { this.d3 ? this.draw3(g, V) : this.draw2(g, V); }
  draw2(g, V) {
    const L = this.L, s = V.s, ox = V.ox, oy = V.oy;
    const X = x => ox + x * s, Y = y => oy - y * s;
    // grid
    g.save();
    g.lineWidth = 1;
    for (let x = -30; x <= 30; x += 2) { g.strokeStyle = x % 10 ? 'rgba(255,181,71,.05)' : 'rgba(255,181,71,.16)'; line(g, X(x), Y(0), X(x), Y(34)); }
    for (let y = 0; y <= 34; y += 2) { g.strokeStyle = y % 10 ? 'rgba(255,181,71,.05)' : 'rgba(255,181,71,.16)'; line(g, X(-30), Y(y), X(30), Y(y)); }
    g.fillStyle = 'rgba(255,214,150,.45)'; g.font = `500 ${Math.max(9, s * .42)}px Readex Pro`;
    g.textAlign = 'right'; for (let y = 10; y <= 30; y += 10) g.fillText(ar(y), X(-30) - 4, Y(y) + 4);
    // table
    const tg = g.createLinearGradient(0, Y(0), 0, Y(-4)); tg.addColorStop(0, '#5a4636'); tg.addColorStop(1, '#2a1f18');
    g.fillStyle = tg; g.fillRect(X(-32), Y(0), 64 * s, 4 * s); g.fillStyle = '#7a5f48'; g.fillRect(X(-32), Y(0), 64 * s, .5 * s);
    g.fillStyle = 'rgba(255,224,180,.75)'; g.textAlign = 'center'; for (let x = -30; x <= 30; x += 10) g.fillText(ar(x), X(x), Y(0) + s * 2.6);
    g.fillStyle = 'rgba(255,224,180,.5)'; g.fillText('س ←', X(31), Y(0) - 4); g.fillText('ص', X(-31), Y(33));
    // reach circle
    const R = this.links.reduce((a, b) => a + b, 0);
    g.strokeStyle = 'rgba(255,181,71,.18)'; g.setLineDash([4, 6]); g.beginPath(); g.arc(X(0), Y(ARM.SH), R * s, Math.PI, 2 * Math.PI); g.stroke(); g.setLineDash([]);
    // protractor for single servo
    if (this.links.length === 1) {
      g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1;
      for (let a = 0; a <= 180; a += 10) { const r0 = (a % 30 ? 4.5 : 3.5) * s, r1 = 5.5 * s; const c = Math.cos(a * D2R), sn = Math.sin(a * D2R); line(g, X(0) + c * r0, Y(ARM.SH) - sn * r0, X(0) + c * r1, Y(ARM.SH) - sn * r1); if (a % 30 === 0) { g.fillStyle = 'rgba(255,255,255,.5)'; g.textAlign = 'center'; g.fillText(ar(a), X(0) + c * 7 * s, Y(ARM.SH) - sn * 7 * s + 4); } }
    }
    // obstacles
    for (const o of (L.obst || [])) { const gr = g.createLinearGradient(X(o[0]), 0, X(o[0] + o[2]), 0); gr.addColorStop(0, '#3a5a78'); gr.addColorStop(1, '#22384d'); g.fillStyle = gr; g.fillRect(X(o[0]), Y(o[1] + o[3]), o[2] * s, o[3] * s); g.strokeStyle = 'rgba(160,210,240,.5)'; g.strokeRect(X(o[0]), Y(o[1] + o[3]), o[2] * s, o[3] * s); }
    // bins / pad
    for (const b of this.bins) { const c = BCOL[b.c]; g.fillStyle = c[1] + '55'; g.fillRect(X(b.x - 4), Y(.6), 8 * s, .6 * s); g.strokeStyle = c[0]; g.lineWidth = Math.max(2, s * .35); g.beginPath(); g.moveTo(X(b.x - 4), Y(3)); g.lineTo(X(b.x - 4), Y(0)); g.lineTo(X(b.x + 4), Y(0)); g.lineTo(X(b.x + 4), Y(3)); g.stroke(); }
    if (L.pad != null) { g.fillStyle = '#ffd23f'; g.fillRect(X(L.pad - 3.5), Y(.5), 7 * s, .5 * s); g.fillStyle = 'rgba(255,210,63,.12)'; g.fillRect(X(L.pad - 3), Y(13), 6 * s, 12.5 * s); }
    // targets
    if (!L.hidden || this.state === 'win') this.targets.forEach((T, i) => {
      if (i < this.ti) return; const cur = i === this.ti;
      if (T.ang != null) { const a = T.ang * D2R, len = this.links[0]; g.strokeStyle = cur ? 'rgba(255,224,102,.6)' : 'rgba(255,255,255,.15)'; g.lineWidth = s * 2.2; g.lineCap = 'round'; line(g, X(0), Y(ARM.SH), X(Math.cos(a) * len), Y(ARM.SH + Math.sin(a) * len)); if (cur) this.ring(g, X(Math.cos(a) * len), Y(ARM.SH + Math.sin(a) * len), s * 2); return; }
      const [x, y] = T.p; const pu = 1 + Math.sin(performance.now() / 300) * .12;
      g.fillStyle = cur ? 'rgba(255,224,102,.25)' : 'rgba(255,255,255,.08)'; g.beginPath(); g.arc(X(x), Y(y), s * 1.8 * (cur ? pu : 1), 0, 7); g.fill();
      g.strokeStyle = cur ? '#ffe066' : 'rgba(255,255,255,.3)'; g.lineWidth = 2; g.stroke();
      g.fillStyle = cur ? '#ffe066' : 'rgba(255,255,255,.4)'; g.font = `700 ${Math.max(10, s * .5)}px Readex Pro`; g.textAlign = 'center'; g.fillText(ar(i + 1), X(x), Y(y) - s * 2.4);
      if (cur) this.ring(g, X(x), Y(y), s * 1.8);
    });
    // blocks
    for (const b of this.blocks) this.block2(g, X(b.x), Y(b.y), s, b.c);
    // arm
    const J = this.fk(this.cur, true), pts = this.links.length > 1 ? [J[0], J[1], J[2]] : [J[0], J[1]];
    // base
    g.fillStyle = '#2a3440'; rr(g, X(-4), Y(ARM.SH - 1), 8 * s, (ARM.SH - 1) * s, s * .8); g.fill(); g.fillStyle = '#3b4756'; g.fillRect(X(-5), Y(1), 10 * s, s);
    for (let i = 0; i < pts.length - 1; i++) {
      const A = pts[i], B = pts[i + 1];
      g.lineCap = 'round'; g.strokeStyle = '#1a222b'; g.lineWidth = s * 2.6; line(g, X(A[0]), Y(A[1]), X(B[0]), Y(B[1]));
      const gr = g.createLinearGradient(X(A[0]), Y(A[1]), X(B[0]), Y(B[1])); gr.addColorStop(0, '#dfe7ee'); gr.addColorStop(1, '#9fb0bf');
      g.strokeStyle = gr; g.lineWidth = s * 1.9; line(g, X(A[0]), Y(A[1]), X(B[0]), Y(B[1]));
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = s * .3; for (let k = .2; k < .9; k += .2) { g.beginPath(); g.arc(X(lerp(A[0], B[0], k)), Y(lerp(A[1], B[1], k)), s * .3, 0, 7); g.stroke(); }
    }
    // gripper at tip
    const tip = pts.at(-1), ta = this.links.length > 1 ? J[3] : this.cur[0] * D2R;
    if (L.grip) this.gripper2(g, X(tip[0]), Y(tip[1]), ta, s);
    else { g.fillStyle = '#ffb547'; g.beginPath(); g.arc(X(tip[0]), Y(tip[1]), s * .9, 0, 7); g.fill(); }
    // servos at joints
    for (let i = 0; i < pts.length - 1; i++) this.servo2(g, X(pts[i][0]), Y(pts[i][1]), s, i === 0 ? this.cur[0] : this.cur[1]);
    // held block drawn above gripper
    if (this.held) this.block2(g, X(this.held.x), Y(this.held.y), s, this.held.c);
    // fx
    for (const p of this.fx) { g.globalAlpha = Math.max(0, p.l); g.fillStyle = p.c; g.fillRect(X(p.x) - 2, Y(p.y) - 2, 4, 4); } g.globalAlpha = 1;
    // tip coords tag
    if (!(L.targets && L.targets[0] && L.targets[0].ang != null)) { g.fillStyle = 'rgba(8,16,26,.8)'; const tx = X(tip[0]) + 12, ty = Y(tip[1]) - 18; rr(g, tx - 2, ty - 12, 92, 17, 6); g.fill(); g.fillStyle = '#ffd890'; g.font = '600 11px Readex Pro'; g.textAlign = 'center'; g.fillText(`س ${ar(Math.round(tip[0]))}  •  ص ${ar(Math.round(tip[1]))}`, tx + 44, ty + 1); }
    if (this.bumpT > .3) { g.fillStyle = `rgba(255,60,60,${(this.bumpT - .3) * .6})`; g.fillRect(0, 0, V.w, V.h); }
    g.restore();
  }
  ring(g, x, y, r) { if (this.hold <= 0) return; g.strokeStyle = '#3ef0d0'; g.lineWidth = 4; g.beginPath(); g.arc(x, y, r + 5, -Math.PI / 2, -Math.PI / 2 + 6.283 * Math.min(1, this.hold / this.L.hold)); g.stroke(); }
  servo2(g, x, y, s, ang) {
    g.save(); g.translate(x, y);
    g.fillStyle = '#1f6fd0'; rr(g, -s * 1.6, -s * 1.1, s * 3.2, s * 2.2, s * .35); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; g.stroke();
    g.fillStyle = '#f2f5f8'; g.beginPath(); g.arc(0, 0, s * .75, 0, 7); g.fill();
    g.fillStyle = '#1f6fd0'; g.beginPath(); g.arc(0, 0, s * .28, 0, 7); g.fill();
    g.restore();
  }
  gripper2(g, x, y, a, s) {
    const open = 1 - this.gripCur / 90; g.save(); g.translate(x, y); g.rotate(-a);
    g.fillStyle = '#2b3642'; g.fillRect(-s * .4, -s * 1.4, s * 1.4, s * 2.8);
    g.fillStyle = '#ffb547';
    const gap = s * (.6 + open * 1.9);
    g.fillRect(s * .8, -gap - s * .55, s * 2.4, s * .55); g.fillRect(s * .8, gap, s * 2.4, s * .55);
    g.restore();
  }
  block2(g, x, y, s, c) {
    const h = ARM.BS * s / 2, col = BCOL[c];
    const gr = g.createLinearGradient(x - h, y - h, x + h, y + h); gr.addColorStop(0, col[0]); gr.addColorStop(1, col[1]);
    g.fillStyle = gr; rr(g, x - h, y - h, h * 2, h * 2, s * .4); g.fill(); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 1; g.stroke();
  }

  /* ---------- 3D ---------- */
  proj(p, V) {
    const c = this.cam, T = [0, 7, 7];
    let x = p[0] - T[0], y = p[1] - T[1], z = p[2] - T[2];
    const cy = Math.cos(c.yaw), sy = Math.sin(c.yaw); [x, z] = [x * cy - z * sy, x * sy + z * cy];
    const cp = Math.cos(c.pitch), sp = Math.sin(c.pitch); [y, z] = [y * cp - z * sp, y * sp + z * cp];
    const d = c.dist - z, f = V.f / Math.max(5, d);
    return [V.cx + x * f, V.cy - y * f, d, f];
  }
  draw3(g, V) {
    const L = this.L; V.cx = V.ox; V.cy = V.oy; V.f = V.s * 70;
    const P = p => this.proj(p, V);
    g.save();
    // floor grid
    g.lineWidth = 1;
    for (let x = -30; x <= 30; x += 5) { const a = P([x, 0, -14]), b = P([x, 0, 30]); g.strokeStyle = x % 10 ? 'rgba(255,122,89,.07)' : 'rgba(255,122,89,.2)'; line(g, a[0], a[1], b[0], b[1]); }
    for (let z = -14; z <= 30; z += 5) { const a = P([-30, 0, z]), b = P([30, 0, z]); g.strokeStyle = (z + 14) % 10 ? 'rgba(255,122,89,.07)' : 'rgba(255,122,89,.2)'; line(g, a[0], a[1], b[0], b[1]); }
    // axes
    const O = P([0, 0, 0]);
    const ax = (v, col, t) => { const e = P(v); g.strokeStyle = col; g.lineWidth = 2; line(g, O[0], O[1], e[0], e[1]); g.fillStyle = col; g.font = '700 12px Readex Pro'; g.textAlign = 'center'; g.fillText(t, e[0], e[1] - 4); };
    ax([28, 0, 0], 'rgba(255,90,110,.75)', 'س'); ax([0, 26, 0], 'rgba(78,240,138,.75)', 'ص'); ax([0, 0, 28], 'rgba(74,168,255,.8)', 'ع');
    // reach disk
    g.strokeStyle = 'rgba(255,181,71,.2)'; g.setLineDash([3, 6]); g.beginPath(); for (let k = 0; k <= 40; k++) { const a = k / 40 * Math.PI, q = P([Math.cos(a) * 26, 0, Math.sin(a) * 26]); k ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } g.stroke(); g.setLineDash([]);
    // bins
    for (const b of this.bins) { const c = BCOL[b.c]; const q = [[-4.5, -4.5], [4.5, -4.5], [4.5, 4.5], [-4.5, 4.5]].map(([dx, dz]) => P([b.x + dx, .05, b.z + dz])); g.fillStyle = c[1] + '66'; g.beginPath(); q.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill(); g.strokeStyle = c[0]; g.lineWidth = 2.5; g.stroke(); }
    // shadows
    const J = this.fk(this.cur, true);
    g.fillStyle = 'rgba(0,0,0,.35)';
    const shad = (p, r) => { const q = P([p[0], 0, p[2]]); g.beginPath(); g.ellipse(q[0], q[1], r * q[3], r * q[3] * .45, 0, 0, 7); g.fill(); };
    for (const b of this.blocks) shad([b.x, 0, b.z], 2.8);
    g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 6; g.lineCap = 'round'; const s0 = P([J[0][0], 0, J[0][2]]), s1 = P([J[1][0], 0, J[1][2]]), s2 = P([J[2][0], 0, J[2][2]]); g.beginPath(); g.moveTo(s0[0], s0[1]); g.lineTo(s1[0], s1[1]); g.lineTo(s2[0], s2[1]); g.stroke();
    shad(J[2], 1.6);
    // drawables sorted by depth
    const items = [];
    for (const o of (L.obst || [])) items.push({ d: P([o[0] + o[3] / 2, o[1] + o[4] / 2, o[2] + o[5] / 2])[2], f: () => this.cube(g, V, [o[0], o[1], o[2]], [o[3], o[4], o[5]], ['#3a5a78', '#22384d'], .5) });
    for (const b of this.blocks) items.push({ d: P([b.x, b.y, b.z])[2], f: () => this.cube(g, V, [b.x - 2, b.y - 2, b.z - 2], [4, 4, 4], BCOL[b.c]) });
    if (!L.hidden || this.state === 'win') this.targets.forEach((T, i) => { if (i < this.ti) return; const q = P(T.p); items.push({ d: q[2], f: () => {
      const cur = i === this.ti, base = P([T.p[0], 0, T.p[2]]);
      g.strokeStyle = cur ? 'rgba(255,224,102,.5)' : 'rgba(255,255,255,.15)'; g.lineWidth = 1.2; g.setLineDash([3, 3]); line(g, q[0], q[1], base[0], base[1]); g.setLineDash([]);
      g.fillStyle = cur ? 'rgba(255,224,102,.35)' : 'rgba(255,255,255,.12)'; g.beginPath(); g.ellipse(base[0], base[1], 1.4 * base[3], .6 * base[3], 0, 0, 7); g.fill();
      const r = 1.6 * q[3], gr = g.createRadialGradient(q[0] - r * .3, q[1] - r * .3, r * .1, q[0], q[1], r); gr.addColorStop(0, cur ? '#fff6c2' : '#fff'); gr.addColorStop(1, cur ? 'rgba(255,200,40,.75)' : 'rgba(200,200,220,.3)');
      g.fillStyle = gr; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill();
      if (cur) { this.ring(g, q[0], q[1], r); g.fillStyle = '#ffe066'; g.font = '700 12px Readex Pro'; g.textAlign = 'center'; g.fillText(ar(i + 1), q[0], q[1] - r - 6); }
    } }); });
    // arm segments
    const tipP = J[2];
    items.push({ d: P(J[0])[2] + .5, f: () => this.base3(g, V) });
    [[J[0], J[1]], [J[1], J[2]]].forEach(([A, B], i) => items.push({ d: P([(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2])[2] - .1, f: () => {
      const a = P(A), b = P(B); g.lineCap = 'round';
      g.strokeStyle = '#1a222b'; g.lineWidth = 2.5 * (a[3] + b[3]) / 2; line(g, a[0], a[1], b[0], b[1]);
      const gr = g.createLinearGradient(a[0], a[1], b[0], b[1]); gr.addColorStop(0, '#e8eef4'); gr.addColorStop(1, '#a2b3c3');
      g.strokeStyle = gr; g.lineWidth = 1.8 * (a[3] + b[3]) / 2; line(g, a[0], a[1], b[0], b[1]);
      g.fillStyle = '#1f6fd0'; g.beginPath(); g.arc(a[0], a[1], 1.5 * a[3], 0, 7); g.fill(); g.fillStyle = '#f2f5f8'; g.beginPath(); g.arc(a[0], a[1], .7 * a[3], 0, 7); g.fill();
    } }));
    items.push({ d: P(tipP)[2] - .2, f: () => { const q = P(tipP); if (L.grip) { const open = 1 - this.gripCur / 90; g.fillStyle = '#ffb547'; const w = (.6 + open * 1.6) * q[3]; g.fillRect(q[0] - w - .5 * q[3], q[1] - .4 * q[3], .5 * q[3], 2.4 * q[3]); g.fillRect(q[0] + w, q[1] - .4 * q[3], .5 * q[3], 2.4 * q[3]); g.fillStyle = '#2b3642'; g.fillRect(q[0] - w - .5 * q[3], q[1] - 1 * q[3], 2 * w + q[3], .7 * q[3]); } else { g.fillStyle = '#ffb547'; g.beginPath(); g.arc(q[0], q[1], .9 * q[3], 0, 7); g.fill(); } } });
    items.sort((a, b) => b.d - a.d).forEach(it => it.f());
    for (const p of this.fx) { const q = P([p.x, p.y, p.z]); g.globalAlpha = Math.max(0, p.l); g.fillStyle = p.c; g.fillRect(q[0] - 2, q[1] - 2, 4, 4); } g.globalAlpha = 1;
    // coordinate guides: drop line to the floor + its projections on the axes
    { const t = tipP, fl = P([t[0], 0, t[2]]), tq = P(t), ax1 = P([t[0], 0, 0]), ax2 = P([0, 0, t[2]]);
      g.setLineDash([4, 4]); g.lineWidth = 1.6;
      g.strokeStyle = 'rgba(78,240,138,.75)'; line(g, tq[0], tq[1], fl[0], fl[1]);
      g.strokeStyle = 'rgba(74,168,255,.6)'; line(g, fl[0], fl[1], ax1[0], ax1[1]);
      g.strokeStyle = 'rgba(255,90,110,.6)'; line(g, fl[0], fl[1], ax2[0], ax2[1]); g.setLineDash([]);
      g.fillStyle = 'rgba(78,240,138,.9)'; g.beginPath(); g.arc(fl[0], fl[1], 3, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,90,110,.95)'; g.beginPath(); g.arc(ax1[0], ax1[1], 3, 0, 7); g.fill();
      g.fillStyle = 'rgba(74,168,255,.95)'; g.beginPath(); g.arc(ax2[0], ax2[1], 3, 0, 7); g.fill(); }
    // tip label
    const q = P(tipP); g.fillStyle = 'rgba(8,16,26,.8)'; rr(g, q[0] + 12, q[1] - 30, 130, 18, 6); g.fill(); g.fillStyle = '#ffc6b0'; g.font = '600 11px Readex Pro'; g.textAlign = 'center'; g.fillText(`س ${ar(Math.round(tipP[0]))} • ص ${ar(Math.round(tipP[1]))} • ع ${ar(Math.round(tipP[2]))}`, q[0] + 77, q[1] - 17);
    if (this.bumpT > .3) { g.fillStyle = `rgba(255,60,60,${(this.bumpT - .3) * .6})`; g.fillRect(0, 0, V.w, V.h); }
    g.restore();
  }
  base3(g, V) {
    const P = p => this.proj(p, V);
    const ring = (y, r) => { const pts = []; for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283; pts.push(P([Math.cos(a) * r, y, Math.sin(a) * r])); } return pts; };
    const lo = ring(0, 5), hi = ring(ARM.SH - 2, 4);
    g.fillStyle = '#2a3440'; g.beginPath(); lo.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill();
    for (let k = 0; k < 24; k++) { const a = lo[k], b = lo[(k + 1) % 24], c = hi[(k + 1) % 24], d = hi[k]; g.fillStyle = `hsl(210,14%,${18 + 10 * Math.abs(Math.cos(k / 24 * 6.283 + this.cam.yaw))}%)`; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.lineTo(d[0], d[1]); g.fill(); }
    g.fillStyle = '#3b4756'; g.beginPath(); hi.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); g.fill();
    // yaw pointer
    const yaw = this.cur[0] * D2R, tp = P([Math.cos(yaw) * 4, ARM.SH - 2, Math.sin(yaw) * 4]), c0 = P([0, ARM.SH - 2, 0]);
    g.strokeStyle = '#ff7a59'; g.lineWidth = 3; line(g, c0[0], c0[1], tp[0], tp[1]);
  }
  cube(g, V, o, sz, col, alpha = 1) {
    const P = p => this.proj(p, V);
    const C = []; for (let i = 0; i < 8; i++) C.push([o[0] + (i & 1 ? sz[0] : 0), o[1] + (i & 2 ? sz[1] : 0), o[2] + (i & 4 ? sz[2] : 0)]);
    const Q = C.map(P);
    const faces = [[0, 1, 3, 2, [0, 0, -1]], [4, 5, 7, 6, [0, 0, 1]], [0, 1, 5, 4, [0, -1, 0]], [2, 3, 7, 6, [0, 1, 0]], [0, 2, 6, 4, [-1, 0, 0]], [1, 3, 7, 5, [1, 0, 0]]];
    const cam = this.camPos();
    const ctr = [o[0] + sz[0] / 2, o[1] + sz[1] / 2, o[2] + sz[2] / 2];
    for (const f of faces) {
      const n = f[4], fc = [ctr[0] + n[0] * sz[0] / 2, ctr[1] + n[1] * sz[1] / 2, ctr[2] + n[2] * sz[2] / 2];
      if ((cam[0] - fc[0]) * n[0] + (cam[1] - fc[1]) * n[1] + (cam[2] - fc[2]) * n[2] <= 0) continue;
      const light = n[1] > 0 ? 1 : n[0] !== 0 ? .78 : .62;
      g.fillStyle = shade(col[0], light); g.globalAlpha = alpha === 1 ? 1 : .92;
      g.beginPath(); [0, 1, 2, 3].forEach((k, i) => { const p = Q[f[k]]; i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 1; g.stroke(); g.globalAlpha = 1;
    }
  }
  camPos() { const c = this.cam, T = [0, 7, 7], cp = Math.cos(c.pitch); return [T[0] + c.dist * cp * Math.sin(c.yaw), T[1] + c.dist * Math.sin(c.pitch), T[2] + c.dist * cp * Math.cos(c.yaw)]; }
}
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; return `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`; }
