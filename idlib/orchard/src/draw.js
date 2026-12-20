/* ===== the board renderer: grid, parts, flowing current, glow, particles, the scope ===== */
var BANDS = ['#111', '#7a3e12', '#e0261c', '#f07a14', '#f4d21a', '#26a83a', '#2a5ae0', '#8a3ad8', '#8a8a8a', '#f4f4f4'];
var LEDC = { red: '#ff3b3b', yellow: '#ffd23f', green: '#3dff7a', blue: '#3b8cff', white: '#f2f6ff' };
var PROBEC = ['#4ff0ff', '#ff5ad8', '#b4ff3c', '#ffb43c', '#9a8bff', '#ff6a6a'];
var VSTOPS = [[-5, [176, 96, 255]], [-0.4, [120, 80, 200]], [0, [58, 88, 130]], [0.4, [40, 120, 200]], [1.5, [47, 184, 255]], [3, [47, 230, 168]], [5, [255, 210, 63]], [7.5, [255, 138, 60]], [10, [255, 74, 74]]];
function vrgb(v) {
  if (v <= VSTOPS[0][0]) return VSTOPS[0][1];
  for (var i = 1; i < VSTOPS.length; i++) if (v <= VSTOPS[i][0]) {
    var a = VSTOPS[i - 1], b = VSTOPS[i], t = (v - a[0]) / (b[0] - a[0]);
    return [a[1][0] + (b[1][0] - a[1][0]) * t, a[1][1] + (b[1][1] - a[1][1]) * t, a[1][2] + (b[1][2] - a[1][2]) * t];
  }
  return VSTOPS[VSTOPS.length - 1][1];
}
function vcol(v, a) { var c = vrgb(v); return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a == null ? 1 : a) + ')'; }
function bandsOf(r) { // 4-band colour code
  var e = Math.floor(Math.log10(r) + 1e-9) - 1, m = Math.round(r / Math.pow(10, e));
  if (m >= 100) { m = Math.round(m / 10); e++; }
  return [BANDS[(m / 10) | 0], BANDS[m % 10], BANDS[Math.max(0, Math.min(9, e))] || '#111', '#d4a640'];
}
function fmtV(v) { return (Math.abs(v) < 0.005 ? '0.00' : v.toFixed(Math.abs(v) >= 10 ? 1 : 2)) + 'V'; }
function fmtI(i) { var a = Math.abs(i); return a >= 1 ? a.toFixed(2) + 'A' : a >= 0.001 ? (a * 1000).toFixed(a >= 0.1 ? 0 : 1) + 'mA' : a >= 1e-6 ? (a * 1e6).toFixed(0) + 'µA' : '0mA'; }
function fmtR(r) { return TYCore.fmtR(r) + 'Ω'; }

var Draw = {
  cv: null, ctx: null, dpr: 1, w: 0, h: 0, s: 60, ox: 0, oy: 0, circ: null, sim: null, bg: null, t: 0,
  sel: null, ghost: null, path: null, fx: [], shake: 0, anim: {}, labels: {}, slots: null, hoverN: -1, night: 0,
  init: function (cv) { this.cv = cv; this.ctx = cv.getContext('2d'); },
  resize: function () {
    var r = this.cv.getBoundingClientRect(); this.dpr = Math.min(2.5, window.devicePixelRatio || 1);
    this.w = r.width; this.h = r.height; this.cv.width = Math.round(r.width * this.dpr); this.cv.height = Math.round(r.height * this.dpr);
    this.layout();
  },
  setCircuit: function (circ, sim, padTop) { this.circ = circ; this.sim = sim; this.padTop = padTop || 0; this.anim = {}; this.fx = []; this.layout(); },
  layout: function () {
    var c = this.circ; if (!c || !this.w) return;
    var top = this.padTop || 0, bot = this.padBot || 0;
    var aw = this.w - 24, ah = this.h - top - bot - 20;
    this.s = Math.max(30, Math.min(96, Math.min(aw / (c.W - 1 + 2.3), ah / (c.H - 1 + 1.3))));
    this.ox = (this.w - (c.W - 1) * this.s) / 2; this.oy = top + 10 + (ah - (c.H - 1) * this.s) / 2;
    this.bg = null;
  },
  P: function (n) { var W = this.circ.W; return [this.ox + (n % W) * this.s, this.oy + ((n / W) | 0) * this.s]; },
  nodeAtPx: function (x, y, rad) {
    var c = this.circ, s = this.s, gx = Math.round((x - this.ox) / s), gy = Math.round((y - this.oy) / s);
    if (gx < 0 || gy < 0 || gx >= c.W || gy >= c.H) return -1;
    var dx = x - (this.ox + gx * s), dy = y - (this.oy + gy * s);
    return dx * dx + dy * dy <= Math.pow(s * (rad || 0.42), 2) ? gy * c.W + gx : -1;
  },
  edgeAtPx: function (x, y) { // nearest edge whose middle part is under the finger
    var c = this.circ, s = this.s, fx = (x - this.ox) / s, fy = (y - this.oy) / s, best = null, bd = 0.34;
    var cx = Math.floor(fx), cy = Math.floor(fy);
    for (var yy = cy - 1; yy <= cy + 1; yy++) for (var xx = cx - 1; xx <= cx + 1; xx++) {
      [[1, 0], [0, 1]].forEach(function (d) {
        var x2 = xx + d[0], y2 = yy + d[1];
        if (xx < 0 || yy < 0 || x2 >= c.W || y2 >= c.H) return;
        var t = d[0] ? fx - xx : fy - yy, off = d[0] ? Math.abs(fy - yy) : Math.abs(fx - xx);
        if (t < 0.12 || t > 0.88) return;
        if (off < bd) { bd = off; best = [yy * c.W + xx, y2 * c.W + x2]; }
      });
    }
    return best;
  },
  /* ---------- background (cached) ---------- */
  paintBg: function () {
    var c = this.circ, dpr = this.dpr, bg = document.createElement('canvas'); bg.width = this.cv.width; bg.height = this.cv.height;
    var g = bg.getContext('2d'); g.scale(dpr, dpr);
    var s = this.s, x0 = this.ox - s * 0.62, y0 = this.oy - s * 0.62, bw = (c.W - 1) * s + s * 1.24, bh = (c.H - 1) * s + s * 1.24;
    // board slab
    g.save(); rr(g, x0, y0, bw, bh, Math.min(26, s * 0.4));
    var gr = g.createLinearGradient(0, y0, 0, y0 + bh); gr.addColorStop(0, '#0b1d2e'); gr.addColorStop(1, '#071321'); g.fillStyle = gr; g.fill();
    g.strokeStyle = 'rgba(79,240,255,.22)'; g.lineWidth = 1.2; g.stroke(); g.clip();
    // blueprint grid
    g.strokeStyle = 'rgba(79,240,255,.045)'; g.lineWidth = 1; g.beginPath();
    for (var gx = x0; gx < x0 + bw; gx += s / 4) { g.moveTo(gx, y0); g.lineTo(gx, y0 + bh); }
    for (var gy = y0; gy < y0 + bh; gy += s / 4) { g.moveTo(x0, gy); g.lineTo(x0 + bw, gy); }
    g.stroke();
    g.strokeStyle = 'rgba(79,240,255,.08)'; g.beginPath();
    for (var x = 0; x < c.W; x++) { g.moveTo(this.ox + x * s, y0); g.lineTo(this.ox + x * s, y0 + bh); }
    for (var y = 0; y < c.H; y++) { g.moveTo(x0, this.oy + y * s); g.lineTo(x0 + bw, this.oy + y * s); }
    g.stroke();
    var vg = g.createRadialGradient(this.ox + (c.W - 1) * s / 2, this.oy + (c.H - 1) * s / 2, s, this.ox + (c.W - 1) * s / 2, this.oy + (c.H - 1) * s / 2, Math.max(bw, bh) * 0.75);
    vg.addColorStop(0, 'rgba(79,240,255,.05)'); vg.addColorStop(1, 'rgba(0,0,0,.35)'); g.fillStyle = vg; g.fillRect(x0, y0, bw, bh);
    g.restore();
    // pads
    for (var n = 0; n < c.W * c.H; n++) {
      var p = this.P(n), r = Math.max(3.2, s * 0.075);
      if (c.blocked[n]) {
        var cr = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], s * 0.34); cr.addColorStop(0, 'rgba(255,60,60,.32)'); cr.addColorStop(1, 'rgba(255,60,60,0)');
        g.fillStyle = cr; g.beginPath(); g.arc(p[0], p[1], s * 0.34, 0, 7); g.fill();
        g.strokeStyle = 'rgba(255,110,110,.75)'; g.lineWidth = 2.2; g.lineCap = 'round'; var k = s * 0.13;
        g.beginPath(); g.moveTo(p[0] - k, p[1] - k); g.lineTo(p[0] + k, p[1] + k); g.moveTo(p[0] + k, p[1] - k); g.lineTo(p[0] - k, p[1] + k); g.stroke();
        continue;
      }
      g.fillStyle = '#3a2a18'; g.beginPath(); g.arc(p[0], p[1], r + 2.2, 0, 7); g.fill();
      var pg = g.createRadialGradient(p[0] - r * 0.4, p[1] - r * 0.4, 0, p[0], p[1], r + 1.5); pg.addColorStop(0, '#ffd49a'); pg.addColorStop(0.6, '#c8843a'); pg.addColorStop(1, '#7a4a1c');
      g.fillStyle = pg; g.beginPath(); g.arc(p[0], p[1], r + 1.2, 0, 7); g.fill();
      g.fillStyle = '#081420'; g.beginPath(); g.arc(p[0], p[1], r * 0.45, 0, 7); g.fill();
    }
    this.bg = bg;
  },
  /* ---------- per-frame ---------- */
  frame: function (dt) {
    var g = this.ctx, c = this.circ; if (!c || !this.w) return;
    this.t += dt;
    if (!this.bg) this.paintBg();
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.cv.width, this.cv.height);
    var sh = this.shake > 0.2 ? this.shake : 0; this.shake *= Math.pow(0.02, dt);
    g.setTransform(this.dpr, 0, 0, this.dpr, sh ? (Math.random() - 0.5) * sh * this.dpr : 0, sh ? (Math.random() - 0.5) * sh * this.dpr : 0);
    g.drawImage(this.bg, 0, 0, this.w, this.h);
    if (this.night > 0.01) { g.fillStyle = 'rgba(6,8,40,' + (this.night * 0.42) + ')'; g.fillRect(0, 0, this.w, this.h); }
    var sim = this.sim, P = c.parts, i;
    this.slots && this.drawSlots(g);
    // wires first, then parts, then chips, then node parts, then overlays
    for (i = 0; i < P.length; i++) if (P[i].k === 'wire') this.drawEdge(g, P[i], dt);
    for (i = 0; i < P.length; i++) if (P[i].k !== 'wire' && TYCore.EDGE[P[i].k]) this.drawEdge(g, P[i], dt);
    for (i = 0; i < P.length; i++) if (TYCore.GATE[P[i].k]) this.drawGate(g, P[i]);
    for (i = 0; i < P.length; i++) if (TYCore.NODE[P[i].k] && P[i].k !== 'probe') this.drawNode(g, P[i]);
    for (i = 0; i < P.length; i++) if (P[i].k === 'probe') this.drawNode(g, P[i]);
    if (this.ghost) this.drawGhost(g, this.ghost);
    if (this.path && this.path.length > 1) this.drawPath(g);
    if (this.sel) this.drawSel(g, this.sel);
    if (Settings.vals) this.drawVals(g);
    this.drawLabels(g);
    this.drawFx(g, dt);
  },
  drawSlots: function (g) {
    var c = this.circ, s = this.s, sl = this.slots, pulse = 0.5 + 0.5 * Math.sin(this.t * 4);
    g.fillStyle = 'rgba(255,210,63,' + (0.16 + 0.18 * pulse) + ')';
    for (var i = 0; i < sl.length; i++) {
      var a = this.P(sl[i][0]), b = sl[i][1] != null ? this.P(sl[i][1]) : a;
      var mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      g.beginPath(); g.arc(mx, my, Math.max(2.5, s * 0.05), 0, 7); g.fill();
    }
  },
  ang: function (c) { var A = this.P(c.a), B = this.P(c.b); return Math.atan2(B[1] - A[1], B[0] - A[0]); },
  st: function (c) { return this.sim ? this.sim.st(c) : { I: 0, Vd: 0, br: 0, vc: 0, src: 0, out: 0, burnt: 0, ang: 0 }; },
  V: function (n) { return this.sim ? this.sim.V[n] || 0 : 0; },
  lead: function (g, x1, x2, v, w) { g.strokeStyle = '#02060c'; g.lineWidth = w + 3.2; g.beginPath(); g.moveTo(x1, 0); g.lineTo(x2, 0); g.stroke(); g.strokeStyle = vcol(v); g.lineWidth = w; g.beginPath(); g.moveTo(x1, 0); g.lineTo(x2, 0); g.stroke(); },
  dots: function (g, c, L, x1, x2, I, dt, col) {
    var a = this.anim[c.id] || (this.anim[c.id] = { ph: Math.random() * 20, sw: 0, br: 0 });
    var mag = Math.abs(I); if (mag < 2e-5) return;
    var spd = Math.min(150, 26 * Math.log10(1 + mag * 20000)) * (I > 0 ? 1 : -1);
    a.ph = (a.ph + spd * dt) % 1e6;
    var gap = Math.max(12, this.s * 0.26), off = ((a.ph % gap) + gap) % gap, r = Math.max(1.6, this.s * 0.036);
    g.fillStyle = col || '#fff6c4';
    for (var x = x1 + off; x < x2; x += gap) { g.beginPath(); g.arc(x, 0, r, 0, 7); g.fill(); }
  },
  drawEdge: function (g, c, dt) {
    var A = this.P(c.a), B = this.P(c.b), L = this.s, k = L / 60, st = this.st(c), va = this.V(c.a), vb = this.V(c.b), lw = Math.max(3, L * 0.075);
    g.save(); g.translate(A[0], A[1]); g.rotate(Math.atan2(B[1] - A[1], B[0] - A[0])); g.lineCap = 'round'; g.lineJoin = 'round';
    var perf = Settings.perf;
    if (c.k === 'wire' || c.k === 'amm') {
      if (c.k === 'wire') {
        g.strokeStyle = '#02060c'; g.lineWidth = lw + 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(L, 0); g.stroke();
        var gr = g.createLinearGradient(0, 0, L, 0); gr.addColorStop(0, vcol(va)); gr.addColorStop(1, vcol(vb));
        g.strokeStyle = gr; g.lineWidth = lw; g.beginPath(); g.moveTo(0, 0); g.lineTo(L, 0); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.22)'; g.lineWidth = Math.max(1, lw * 0.28); g.beginPath(); g.moveTo(2, -lw * 0.18); g.lineTo(L - 2, -lw * 0.18); g.stroke();
        this.dots(g, c, L, 0, L, st.I, dt);
      } else {
        this.lead(g, 0, L, va, lw); this.dots(g, c, L, 0, L, st.I, dt);
        var r = 13 * k; g.fillStyle = '#e9f2f8'; g.strokeStyle = '#02060c'; g.lineWidth = 3; g.beginPath(); g.arc(L / 2, 0, r, 0, 7); g.fill(); g.stroke();
        g.strokeStyle = '#7d8c99'; g.lineWidth = 1.2; g.beginPath(); g.arc(L / 2, 0, r * 0.72, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
        var na = Math.PI * 1.15 + Math.min(1, Math.log10(1 + Math.abs(st.I) * 2000) / 3) * Math.PI * 0.7;
        g.save(); g.translate(L / 2, 0); g.rotate(-this.ang(c));
        g.strokeStyle = '#e0261c'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, r * 0.25); g.lineTo(Math.cos(na) * r * 0.75, Math.sin(na) * r * 0.75 + r * 0.25); g.stroke();
        g.fillStyle = '#16232e'; g.font = '700 ' + (9 * k + 2) + 'px JetBrains Mono'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('A', 0, r * 0.45);
        g.restore();
      }
      g.restore(); return;
    }
    var b1 = L * 0.24, b2 = L * 0.76;
    if (c.k === 'res' || c.k === 'pot' || c.k === 'ldr') {
      this.lead(g, 0, b1 + 2, va, lw * 0.75); this.lead(g, b2 - 2, L, vb, lw * 0.75); this.dots(g, c, L, 0, L, st.I, dt);
      if (c.k === 'ldr') {
        var R = 12 * k; g.fillStyle = '#d9663a'; g.strokeStyle = '#02060c'; g.lineWidth = 2.6; g.beginPath(); g.arc(L / 2, 0, R, 0, 7); g.fill(); g.stroke();
        g.strokeStyle = '#ffe1b0'; g.lineWidth = 1.6; g.beginPath();
        for (var zz = -3; zz <= 3; zz++) { var yy = zz * R * 0.22; g.moveTo(L / 2 - R * 0.62, yy); g.lineTo(L / 2 + R * 0.62, yy); }
        g.stroke();
        var lt = this.sim ? this.sim.curLight : 1;
        if (lt > 0.5) { g.strokeStyle = 'rgba(255,230,120,' + (0.5 + 0.4 * Math.sin(this.t * 6)) + ')'; g.lineWidth = 2; for (var q = -1; q <= 1; q += 2) { g.beginPath(); g.moveTo(L / 2 + q * R * 0.6, -R * 1.9); g.lineTo(L / 2 + q * R * 0.25, -R * 1.25); g.stroke(); } }
        g.restore(); return;
      }
      var hh = 7.5 * k + 2.5;
      rr(g, b1, -hh, b2 - b1, hh * 2, hh * 0.9); g.fillStyle = c.k === 'pot' ? '#3a7fd0' : '#d9c79a'; g.fill(); g.strokeStyle = '#02060c'; g.lineWidth = 2.4; g.stroke();
      g.fillStyle = 'rgba(255,255,255,.25)'; rr(g, b1 + 3, -hh + 2, b2 - b1 - 6, hh * 0.55, hh * 0.4); g.fill();
      if (c.k === 'res') {
        var bd = bandsOf(c.r || 1000), bw = (b2 - b1) / 9;
        for (var bi = 0; bi < 4; bi++) { g.fillStyle = bd[bi]; g.fillRect(b1 + bw * (1.4 + bi * (bi === 3 ? 1.9 : 1.5)), -hh + 1.2, bw * 0.75, hh * 2 - 2.4); }
      } else {
        g.strokeStyle = '#ffd23f'; g.lineWidth = 2.2; g.beginPath(); g.moveTo(b1 + 2, hh + 5 * k); g.lineTo(b2 - 4, -hh - 5 * k); g.stroke();
        g.fillStyle = '#ffd23f'; g.beginPath(); g.moveTo(b2 - 1, -hh - 8 * k); g.lineTo(b2 - 9 * k, -hh - 5 * k); g.lineTo(b2 - 4 * k, -hh); g.fill();
      }
      g.restore(); return;
    }
    if (c.k === 'sw' || c.k === 'btn') {
      var on = st.src ? 1 : 0, an = this.anim[c.id] || (this.anim[c.id] = { ph: 0, sw: on, br: 0 });
      an.sw += (on - an.sw) * Math.min(1, dt * 18);
      var p1 = L * 0.3, p2 = L * 0.7;
      this.lead(g, 0, p1, va, lw * 0.85); this.lead(g, p2, L, vb, lw * 0.85);
      if (on) this.dots(g, c, L, 0, L, st.I, dt);
      if (c.k === 'sw') {
        var aa = -(1 - an.sw) * 0.55;
        g.strokeStyle = '#02060c'; g.lineWidth = lw + 3.5; g.beginPath(); g.moveTo(p1, 0); g.lineTo(p1 + Math.cos(aa) * (p2 - p1), Math.sin(aa) * (p2 - p1)); g.stroke();
        g.strokeStyle = on ? vcol(va) : '#c9d6e0'; g.lineWidth = lw; g.beginPath(); g.moveTo(p1, 0); g.lineTo(p1 + Math.cos(aa) * (p2 - p1), Math.sin(aa) * (p2 - p1)); g.stroke();
      } else {
        var dy = -(1 - an.sw) * 9 * k - 3 * k;
        g.strokeStyle = '#02060c'; g.lineWidth = lw + 3; g.beginPath(); g.moveTo(p1 - 2, dy); g.lineTo(p2 + 2, dy); g.stroke();
        g.strokeStyle = on ? vcol(va) : '#c9d6e0'; g.lineWidth = lw; g.beginPath(); g.moveTo(p1 - 2, dy); g.lineTo(p2 + 2, dy); g.stroke();
        g.fillStyle = '#ff5a8a'; g.strokeStyle = '#02060c'; g.lineWidth = 2; rr(g, L / 2 - 7 * k, dy - 11 * k, 14 * k, 8 * k, 3 * k); g.fill(); g.stroke();
        g.strokeStyle = '#c9d6e0'; g.lineWidth = 2; g.beginPath(); g.moveTo(L / 2, dy - 3 * k); g.lineTo(L / 2, dy); g.stroke();
      }
      [p1, p2].forEach(function (px) { g.fillStyle = '#02060c'; g.beginPath(); g.arc(px, 0, lw * 0.95, 0, 7); g.fill(); g.fillStyle = '#e8c27a'; g.beginPath(); g.arc(px, 0, lw * 0.55, 0, 7); g.fill(); });
      if (c.auto) { // a tiny clock badge
        g.save(); g.translate(L / 2, 12 * k + 4); g.rotate(-this.ang(c));
        g.fillStyle = 'rgba(6,14,24,.9)'; g.strokeStyle = '#4ff0ff'; g.lineWidth = 1.4; g.beginPath(); g.arc(0, 0, 6.5 * k + 2, 0, 7); g.fill(); g.stroke();
        var ca = this.t * 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(ca) * 4.5 * k, Math.sin(ca) * 4.5 * k); g.stroke(); g.restore();
      }
      g.restore(); return;
    }
    if (c.k === 'bulb') {
      var an2 = this.anim[c.id] || (this.anim[c.id] = { ph: 0, sw: 0, br: 0 }); an2.br += (Math.min(1.6, st.br) - an2.br) * Math.min(1, dt * 14);
      var rb = 13 * k + 2, br = an2.br;
      this.lead(g, 0, L / 2 - rb * 0.55, va, lw * 0.8); this.lead(g, L / 2 + rb * 0.55, L, vb, lw * 0.8); this.dots(g, c, L, 0, L / 2 - rb, st.I, dt); this.dots(g, c, L, L / 2 + rb, L, st.I, dt);
      if (br > 0.02 && !st.burnt) {
        var rg = rb * (1.2 + 2.6 * Math.min(1.3, br)), gl = g.createRadialGradient(L / 2, 0, rb * 0.2, L / 2, 0, rg);
        gl.addColorStop(0, 'rgba(255,240,190,' + Math.min(0.95, br) + ')'); gl.addColorStop(0.35, 'rgba(255,200,90,' + Math.min(0.6, br * 0.55) + ')'); gl.addColorStop(1, 'rgba(255,170,60,0)');
        g.fillStyle = gl; g.beginPath(); g.arc(L / 2, 0, rg, 0, 7); g.fill();
      }
      var gg = g.createRadialGradient(L / 2 - rb * 0.3, -rb * 0.35, 1, L / 2, 0, rb);
      if (st.burnt) { gg.addColorStop(0, '#5a5a5a'); gg.addColorStop(1, '#1a1a1a'); }
      else { gg.addColorStop(0, 'rgba(255,255,255,' + (0.35 + 0.6 * Math.min(1, br)) + ')'); gg.addColorStop(1, 'rgba(' + (120 + 135 * Math.min(1, br)) + ',' + (150 + 90 * Math.min(1, br)) + ',' + (170 - 80 * Math.min(1, br)) + ',.55)'); }
      g.fillStyle = gg; g.strokeStyle = '#02060c'; g.lineWidth = 2.4; g.beginPath(); g.arc(L / 2, 0, rb, 0, 7); g.fill(); g.stroke();
      g.strokeStyle = st.burnt ? '#333' : br > 0.05 ? '#fff6d8' : '#7c6a52'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(L / 2 - rb * 0.55, 0);
      for (var f = 0; f <= 6; f++) g.lineTo(L / 2 - rb * 0.4 + f * rb * 0.133, (f % 2 ? -1 : 1) * rb * 0.28 - rb * 0.05);
      g.lineTo(L / 2 + rb * 0.55, 0); g.stroke();
      if (st.burnt) { g.strokeStyle = '#ddd'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(L / 2 - rb * 0.6, -rb * 0.5); g.lineTo(L / 2 - rb * 0.1, -rb * 0.1); g.lineTo(L / 2 - rb * 0.25, rb * 0.3); g.stroke(); }
      g.restore(); return;
    }
    if (c.k === 'led') {
      var col = LEDC[c.col || 'red'], rl = 9.5 * k + 2, bl = st.burnt ? 0 : Math.min(1.5, st.br);
      this.lead(g, 0, L / 2 - rl * 0.6, va, lw * 0.75); this.lead(g, L / 2 + rl * 0.6, L, vb, lw * 0.75); this.dots(g, c, L, 0, L / 2 - rl, st.I, dt); this.dots(g, c, L, L / 2 + rl, L, st.I, dt);
      if (bl > 0.02) {
        var rg2 = rl * (1.4 + 3 * Math.min(1.2, bl)), gl2 = g.createRadialGradient(L / 2, 0, rl * 0.3, L / 2, 0, rg2);
        gl2.addColorStop(0, hexA(col, Math.min(0.95, 0.3 + bl * 0.6))); gl2.addColorStop(0.4, hexA(col, Math.min(0.5, bl * 0.4))); gl2.addColorStop(1, hexA(col, 0));
        g.fillStyle = gl2; g.beginPath(); g.arc(L / 2, 0, rg2, 0, 7); g.fill();
      }
      var lg = g.createRadialGradient(L / 2 - rl * 0.35, -rl * 0.35, 1, L / 2, 0, rl);
      lg.addColorStop(0, st.burnt ? '#666' : bl > 0.05 ? '#ffffff' : hexA(col, 0.75)); lg.addColorStop(1, st.burnt ? '#222' : hexA(col, bl > 0.05 ? 1 : 0.5));
      g.fillStyle = lg; g.strokeStyle = '#02060c'; g.lineWidth = 2.4; g.beginPath(); g.arc(L / 2, 0, rl, 0, 7); g.fill(); g.stroke();
      // symbol: triangle pointing to the cathode
      g.fillStyle = 'rgba(2,6,12,.65)'; g.beginPath(); g.moveTo(L / 2 - rl * 0.42, -rl * 0.45); g.lineTo(L / 2 + rl * 0.38, 0); g.lineTo(L / 2 - rl * 0.42, rl * 0.45); g.fill();
      g.fillRect(L / 2 + rl * 0.38, -rl * 0.45, 2, rl * 0.9);
      g.restore(); return;
    }
    if (c.k === 'diode') {
      this.lead(g, 0, L * 0.3, va, lw * 0.75); this.lead(g, L * 0.7, L, vb, lw * 0.75); this.dots(g, c, L, 0, L, st.I, dt);
      var dh = 6.5 * k + 2.5; rr(g, L * 0.3, -dh, L * 0.4, dh * 2, 3); g.fillStyle = st.burnt ? '#3a2a2a' : '#1d232b'; g.fill(); g.strokeStyle = '#02060c'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#c9d6e0'; g.fillRect(L * 0.6, -dh + 1, L * 0.05, dh * 2 - 2);
      g.fillStyle = '#7d8c99'; g.beginPath(); g.moveTo(L * 0.38, -dh * 0.5); g.lineTo(L * 0.54, 0); g.lineTo(L * 0.38, dh * 0.5); g.fill();
      g.restore(); return;
    }
    if (c.k === 'cap') {
      var p1c = L * 0.44, p2c = L * 0.56, ph = 13 * k + 3;
      this.lead(g, 0, p1c, va, lw * 0.8); this.lead(g, p2c, L, vb, lw * 0.8);
      this.dots(g, c, L, 0, p1c, st.I, dt); this.dots(g, c, L, p2c, L, st.I, dt);
      var q = Math.min(1, Math.abs(st.vc) / 5);
      if (q > 0.02) { var cg = g.createLinearGradient(p1c, 0, p2c, 0); cg.addColorStop(0, vcol(5 * q, 0.15 + 0.6 * q)); cg.addColorStop(1, vcol(5 * q, 0.15 + 0.6 * q)); g.fillStyle = cg; g.fillRect(p1c, -ph * q, p2c - p1c, ph * 2 * q); }
      g.fillStyle = '#02060c'; g.fillRect(p1c - 3.5, -ph - 1.5, 5.5, ph * 2 + 3); g.fillRect(p2c - 2, -ph - 1.5, 5.5, ph * 2 + 3);
      g.fillStyle = vcol(va); g.fillRect(p1c - 2.2, -ph, 3, ph * 2); g.fillStyle = vcol(vb); g.fillRect(p2c - 0.8, -ph, 3, ph * 2);
      g.restore(); return;
    }
    if (c.k === 'motor') {
      var rm = 14 * k + 2;
      this.lead(g, 0, L / 2 - rm, va, lw * 0.8); this.lead(g, L / 2 + rm, L, vb, lw * 0.8); this.dots(g, c, L, 0, L / 2 - rm, st.I, dt); this.dots(g, c, L, L / 2 + rm, L, st.I, dt);
      var mg = g.createRadialGradient(L / 2 - rm * 0.3, -rm * 0.3, 1, L / 2, 0, rm); mg.addColorStop(0, '#9fb2c4'); mg.addColorStop(1, '#3a4a5a');
      g.fillStyle = mg; g.strokeStyle = '#02060c'; g.lineWidth = 2.6; g.beginPath(); g.arc(L / 2, 0, rm, 0, 7); g.fill(); g.stroke();
      g.save(); g.translate(L / 2, 0); g.rotate(st.ang || 0);
      for (var bl2 = 0; bl2 < 3; bl2++) { g.rotate(Math.PI * 2 / 3); g.fillStyle = 'rgba(79,240,255,.75)'; g.beginPath(); g.ellipse(rm * 0.45, 0, rm * 0.42, rm * 0.16, 0.4, 0, 7); g.fill(); }
      g.restore();
      g.fillStyle = '#0b1622'; g.beginPath(); g.arc(L / 2, 0, rm * 0.22, 0, 7); g.fill();
      g.restore(); return;
    }
    if (c.k === 'bat') {
      this.lead(g, 0, L * 0.2, va, lw * 0.85); this.lead(g, L * 0.8, L, vb, lw * 0.85); this.dots(g, c, L, 0, L, st.I, dt);
      var hb = 10 * k + 3; rr(g, L * 0.2, -hb, L * 0.56, hb * 2, 5);
      var bgd = g.createLinearGradient(0, -hb, 0, hb); bgd.addColorStop(0, '#2a3a52'); bgd.addColorStop(0.5, '#16202e'); bgd.addColorStop(1, '#0b121c');
      g.fillStyle = bgd; g.fill(); g.strokeStyle = '#02060c'; g.lineWidth = 2.4; g.stroke();
      rr(g, L * 0.62, -hb, L * 0.14, hb * 2, 4); var cu = g.createLinearGradient(0, -hb, 0, hb); cu.addColorStop(0, '#ffd49a'); cu.addColorStop(1, '#b0702a'); g.fillStyle = cu; g.fill();
      g.fillStyle = '#c9a060'; g.fillRect(L * 0.76, -hb * 0.45, L * 0.05, hb * 0.9);
      g.save(); g.translate(L * 0.69, 0); g.rotate(-this.ang(c)); g.fillStyle = '#231a00'; g.font = '800 ' + (11 * k + 3) + 'px JetBrains Mono'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('+', 0, 0.5); g.restore();
      g.save(); g.translate(L * 0.41, 0); g.rotate(-this.ang(c)); g.fillStyle = '#ffd23f'; g.font = '700 ' + (8.5 * k + 3) + 'px JetBrains Mono'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((c.v || 5) + 'V', 0, 0.5); g.restore();
      g.restore(); return;
    }
    if (c.k === 'sq') {
      var rq = 14 * k + 2;
      this.lead(g, 0, L / 2 - rq, va, lw * 0.85); this.lead(g, L / 2 + rq, L, vb, lw * 0.85); this.dots(g, c, L, 0, L / 2 - rq, st.I, dt); this.dots(g, c, L, L / 2 + rq, L, st.I, dt);
      var pos = c.sin ? Math.sin(2 * Math.PI * (this.sim ? this.sim.t : 0) / (c.p || 1)) : (st.src ? 1 : -1);
      g.fillStyle = '#0c1a2a'; g.strokeStyle = pos > 0 ? '#ffd23f' : '#a98bff'; g.lineWidth = 3; g.beginPath(); g.arc(L / 2, 0, rq, 0, 7); g.fill(); g.stroke();
      g.save(); g.translate(L / 2, 0); g.rotate(-this.ang(c)); g.strokeStyle = '#e8f6ff'; g.lineWidth = 2; g.beginPath();
      if (c.sin) { for (var sx = -rq * 0.6; sx <= rq * 0.6; sx += 1) { var sy = -Math.sin(sx / (rq * 0.6) * Math.PI) * rq * 0.35; sx === -rq * 0.6 ? g.moveTo(sx, sy) : g.lineTo(sx, sy); } }
      else { g.moveTo(-rq * 0.6, rq * 0.3); g.lineTo(-rq * 0.6, -rq * 0.3); g.lineTo(0, -rq * 0.3); g.lineTo(0, rq * 0.3); g.lineTo(rq * 0.6, rq * 0.3); g.lineTo(rq * 0.6, -rq * 0.3); }
      g.stroke(); g.restore();
      g.restore(); return;
    }
    if (c.k === 'not' || c.k === 'tff') {
      var outv = st.out ? 5 : 0;
      this.lead(g, 0, L * 0.3, va, lw * 0.75); this.lead(g, L * 0.7, L, vb, lw * 0.75); this.dots(g, c, L, L * 0.7, L, st.I, dt);
      var th = 11 * k + 3;
      if (c.k === 'not') {
        g.fillStyle = '#10233a'; g.strokeStyle = st.out ? '#2fe6a8' : '#4f6a86'; g.lineWidth = 2.4;
        g.beginPath(); g.moveTo(L * 0.3, -th); g.lineTo(L * 0.62, 0); g.lineTo(L * 0.3, th); g.closePath(); g.fill(); g.stroke();
        g.beginPath(); g.arc(L * 0.655, 0, 4 * k + 1.5, 0, 7); g.fill(); g.stroke();
        // schmitt glyph
        g.strokeStyle = 'rgba(184,251,255,.8)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(L * 0.34, th * 0.25); g.lineTo(L * 0.42, th * 0.25); g.lineTo(L * 0.42, -th * 0.25); g.lineTo(L * 0.48, -th * 0.25); g.moveTo(L * 0.38, th * 0.25); g.lineTo(L * 0.38, -th * 0.25); g.stroke();
      } else {
        rr(g, L * 0.28, -th, L * 0.44, th * 2, 5); g.fillStyle = '#16203a'; g.fill(); g.strokeStyle = st.out ? '#2fe6a8' : '#7a6cff'; g.lineWidth = 2.4; g.stroke();
        g.strokeStyle = '#b8a8ff'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(L * 0.28, -th * 0.35); g.lineTo(L * 0.36, 0); g.lineTo(L * 0.28, th * 0.35); g.stroke();
        g.save(); g.translate(L * 0.52, 0); g.rotate(-this.ang(c)); g.fillStyle = '#e8e2ff'; g.font = '800 ' + (11 * k + 3) + 'px JetBrains Mono'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('T', 0, 0.5); g.restore();
      }
      if (st.out && !perf) { g.fillStyle = 'rgba(47,230,168,.9)'; g.beginPath(); g.arc(L * 0.8, -th * 0.9, 2.8, 0, 7); g.fill(); }
      g.restore(); return;
    }
    g.restore();
  },
  drawGate: function (g, c) {
    var s = this.s, k = s / 60, A = this.P(c.a), Bp = this.P(c.b), O = this.P(c.c), st = this.st(c), x = A[0], y = A[1];
    var bx1 = x + s * 0.22, bx2 = x + s * 0.8, by1 = y + s * 0.3, by2 = y + s * 1.7, cy = y + s, lw = Math.max(2.5, s * 0.06);
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    // leads
    var ld = function (pts, v) { g.strokeStyle = '#02060c'; g.lineWidth = lw + 3; g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.stroke(); g.strokeStyle = vcol(v); g.lineWidth = lw; g.stroke(); };
    ld([[x, y], [x + s * 0.12, y], [x + s * 0.12, y + s * 0.62], [bx1 + 4, y + s * 0.62]], this.V(c.a));
    ld([[Bp[0], Bp[1]], [x + s * 0.12, Bp[1]], [x + s * 0.12, y + s * 1.38], [bx1 + 4, y + s * 1.38]], this.V(c.b));
    ld([[bx2 - 4, cy], [O[0], O[1]]], this.V(c.c));
    var on = st.out, kd = c.k, neg = kd === 'nand' || kd === 'nor' || kd === 'xnor', orish = kd === 'or' || kd === 'nor' || kd === 'xor' || kd === 'xnor';
    var ex = neg ? bx2 - 7 * k - 3 : bx2;
    g.beginPath();
    if (!orish) { g.moveTo(bx1, by1); g.lineTo((bx1 + ex) / 2, by1); g.arc((bx1 + ex) / 2, cy, (by2 - by1) / 2, -Math.PI / 2, Math.PI / 2); g.lineTo(bx1, by2); g.closePath(); }
    else {
      g.moveTo(bx1, by1); g.quadraticCurveTo(bx1 + (ex - bx1) * 0.7, by1, ex, cy); g.quadraticCurveTo(bx1 + (ex - bx1) * 0.7, by2, bx1, by2);
      g.quadraticCurveTo(bx1 + (ex - bx1) * 0.28, cy, bx1, by1); g.closePath();
    }
    var bgr = g.createLinearGradient(0, by1, 0, by2); bgr.addColorStop(0, '#173452'); bgr.addColorStop(1, '#0b1a2c');
    if (on && !Settings.perf) { g.save(); g.shadowColor = 'rgba(47,230,168,.8)'; g.shadowBlur = 14; g.fillStyle = bgr; g.fill(); g.restore(); }
    g.fillStyle = bgr; g.fill(); g.strokeStyle = on ? '#2fe6a8' : '#5a7a9a'; g.lineWidth = 2.6; g.stroke();
    if (kd === 'xor' || kd === 'xnor') { g.beginPath(); g.moveTo(bx1 - 6 * k, by1); g.quadraticCurveTo(bx1 + (ex - bx1) * 0.28 - 6 * k, cy, bx1 - 6 * k, by2); g.stroke(); }
    if (neg) { g.beginPath(); g.arc(ex + 4 * k + 1.5, cy, 4 * k + 1.5, 0, 7); g.fillStyle = '#0b1a2c'; g.fill(); g.stroke(); }
    g.fillStyle = on ? '#c8ffe9' : '#9fb8cf'; g.font = '700 ' + Math.max(9, 10.5 * k) + 'px JetBrains Mono'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(kd.toUpperCase(), (bx1 + ex) / 2 - (orish ? 0 : 3 * k), cy + 0.5);
    // output indicator
    g.fillStyle = on ? '#2fe6a8' : '#24384c'; g.beginPath(); g.arc(bx1 + 7 * k, by1 + 8 * k, 3 * k + 0.8, 0, 7); g.fill();
    g.restore();
  },
  pill: function (g, x, y, w, h, fill, stroke) { rr(g, x - w / 2, y - h / 2, w, h, h / 2); g.fillStyle = fill; g.fill(); g.strokeStyle = stroke; g.lineWidth = 1.6; g.stroke(); },
  side: function (n) { // which way node tags go
    var W = this.circ.W, x = n % W, y = (n / W) | 0;
    if (x === 0) return [-1, 0]; if (x === W - 1) return [1, 0]; if (y === 0) return [0, -1]; if (y === this.circ.H - 1) return [0, 1];
    return [0, -1];
  },
  drawNode: function (g, c) {
    var p = this.P(c.a), s = this.s, k = s / 60, v = this.V(c.a), st = this.st(c), sd = this.side(c.a);
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    var font = function (px, w) { return (w || 700) + ' ' + px + 'px JetBrains Mono'; };
    if (c.k === 'gnd') {
      var dy = s * 0.2, w0 = s * 0.3;
      g.strokeStyle = '#02060c'; g.lineWidth = 6; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0], p[1] + dy); g.stroke();
      g.strokeStyle = '#7d93a8'; g.lineWidth = 3; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0], p[1] + dy); g.stroke();
      for (var i = 0; i < 3; i++) { var ww = w0 * (1 - i * 0.32); g.strokeStyle = '#9fb2c4'; g.lineWidth = 3; g.beginPath(); g.moveTo(p[0] - ww / 2, p[1] + dy + i * 5.5 * k + 1); g.lineTo(p[0] + ww / 2, p[1] + dy + i * 5.5 * k + 1); g.stroke(); }
      g.restore(); return;
    }
    if (c.k === 'probe') {
      var pi = this.probeIdx(c), col = PROBEC[pi % PROBEC.length], hi = v > 2.5;
      var rp = s * 0.17;
      if (!Settings.perf) { var gl = g.createRadialGradient(p[0], p[1], rp * 0.5, p[0], p[1], rp * 2.4); gl.addColorStop(0, hexA(col, hi ? 0.35 : 0.12)); gl.addColorStop(1, hexA(col, 0)); g.fillStyle = gl; g.beginPath(); g.arc(p[0], p[1], rp * 2.4, 0, 7); g.fill(); }
      g.strokeStyle = col; g.lineWidth = 2.4; g.setLineDash([4, 3]); g.lineDashOffset = -this.t * 10; g.beginPath(); g.arc(p[0], p[1], rp, 0, 7); g.stroke(); g.setLineDash([]);
      var dir = this.probeDir(c), tx = p[0] + dir[0] * s * 0.42, ty = p[1] + dir[1] * s * 0.38;
      this.pill(g, tx, ty, Math.max(20, 15 * k + 8), Math.max(16, 13 * k + 4), 'rgba(4,10,18,.92)', col);
      g.fillStyle = col; g.font = font(Math.max(10, 10 * k + 1)); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(c.id, tx, ty + 0.5);
      g.restore(); return;
    }
    var dx = sd[0], dyy = sd[1], len = s * 0.34, tx2 = p[0] + dx * len, ty2 = p[1] + dyy * len;
    if (dx === 0 && dyy === -1) { ty2 = p[1] - s * 0.3; }
    var lead = function (col) { g.strokeStyle = '#02060c'; g.lineWidth = 6; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(tx2, ty2); g.stroke(); g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(tx2, ty2); g.stroke(); };
    var pw = Math.max(34, 30 * k + 6), ph = Math.max(18, 17 * k + 3), cx = tx2 + dx * pw * 0.42, cy = ty2 + dyy * ph * 0.4;
    if (c.k === 'vcc') {
      lead(vcol(c.v || 5));
      this.pill(g, cx, cy, pw, ph, 'rgba(48,34,4,.95)', '#ffd23f');
      g.fillStyle = '#ffe58a'; g.font = font(Math.max(10, 9.5 * k + 1.5)); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('+' + (c.v || 5) + 'V', cx, cy + 0.5);
    } else if (c.k === 'inp' || c.k === 'clk') {
      var on = st.src, auto = c.k === 'clk' || c.p || c.seq;
      lead(vcol(on ? 5 : 0));
      if (on && !Settings.perf) { var gl3 = g.createRadialGradient(cx, cy, 2, cx, cy, pw * 0.8); gl3.addColorStop(0, 'rgba(47,230,168,.35)'); gl3.addColorStop(1, 'rgba(47,230,168,0)'); g.fillStyle = gl3; g.beginPath(); g.arc(cx, cy, pw * 0.8, 0, 7); g.fill(); }
      this.pill(g, cx, cy, pw + 6, ph + 2, on ? 'rgba(10,52,40,.96)' : 'rgba(8,16,28,.96)', on ? '#2fe6a8' : '#4f6a86');
      g.textAlign = 'center'; g.textBaseline = 'middle';
      if (c.k === 'clk') {
        g.strokeStyle = on ? '#c8ffe9' : '#9fb8cf'; g.lineWidth = 1.8; var wx = cx - pw * 0.36, wy = cy, a = ph * 0.22;
        g.beginPath(); g.moveTo(wx, wy + a); g.lineTo(wx + 4, wy + a); g.lineTo(wx + 4, wy - a); g.lineTo(wx + 8, wy - a); g.lineTo(wx + 8, wy + a); g.lineTo(wx + 12, wy + a); g.stroke();
        g.fillStyle = on ? '#c8ffe9' : '#9fb8cf'; g.font = font(Math.max(9, 9 * k + 1)); g.fillText(c.id, cx + pw * 0.2, cy + 0.5);
      } else {
        g.fillStyle = on ? '#c8ffe9' : '#9fb8cf'; g.font = font(Math.max(10, 10 * k + 1)); g.fillText(c.id + '=' + (on ? 1 : 0), cx, cy + 0.5);
        if (!auto) { g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(cx + (pw + 6) / 2 - 3, cy - (ph + 2) / 2 + 3, 3, 0, 7); g.fill(); }
      }
    }
    g.restore();
  },
  probeIdx: function (c) { var n = 0, P = this.circ.parts; for (var i = 0; i < P.length; i++) { if (P[i] === c) return n; if (P[i].k === 'probe') n++; } return 0; },
  probeDir: function (c) {
    var W = this.circ.W, H = this.circ.H, x = c.a % W, y = (c.a / W) | 0;
    var cand = [[0.75, -0.75], [-0.75, -0.75], [0.75, 0.75], [-0.75, 0.75]], best = cand[0], bs = -1e9;
    for (var i = 0; i < 4; i++) { var d = cand[i], nx = x + d[0], ny = y + d[1]; var sc = (nx >= -0.4 && nx <= W - 0.6 ? 1 : 0) + (ny >= -0.4 && ny <= H - 0.6 ? 1 : 0) - i * 0.01; if (sc > bs) { bs = sc; best = d; } }
    return best;
  },
  drawGhost: function (g, gh) {
    g.save(); g.globalAlpha = 0.42 + 0.25 * Math.sin(this.t * 6);
    var sim = this.sim; this.sim = null;
    if (TYCore.EDGE[gh.k]) this.drawEdge(g, gh, 0); else if (TYCore.GATE[gh.k]) this.drawGate(g, gh); else this.drawNode(g, gh);
    this.sim = sim; g.restore();
    var bb = this.bbox(gh); g.save(); g.strokeStyle = '#ffd23f'; g.lineWidth = 2; g.setLineDash([6, 5]); g.lineDashOffset = -this.t * 20; rr(g, bb[0], bb[1], bb[2], bb[3], 12); g.stroke(); g.restore();
  },
  bbox: function (c) {
    var s = this.s;
    if (TYCore.GATE[c.k]) { var A = this.P(c.a); return [A[0] - s * 0.15, A[1] - s * 0.15, s * 1.3, s * 2.3]; }
    if (TYCore.EDGE[c.k]) { var a = this.P(c.a), b = this.P(c.b), x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]), h = a[1] === b[1]; return h ? [x + s * 0.1, y - s * 0.3, s * 0.8, s * 0.6] : [x - s * 0.3, y + s * 0.1, s * 0.6, s * 0.8]; }
    var p = this.P(c.a); return [p[0] - s * 0.3, p[1] - s * 0.3, s * 0.6, s * 0.6];
  },
  drawSel: function (g, c) {
    if (this.circ.parts.indexOf(c) < 0) return;
    var bb = this.bbox(c); g.save(); g.strokeStyle = 'rgba(255,210,63,.9)'; g.lineWidth = 2.2; g.setLineDash([5, 4]); g.lineDashOffset = -this.t * 16; rr(g, bb[0], bb[1], bb[2], bb[3], 10); g.stroke(); g.restore();
  },
  drawPath: function (g) {
    var p = this.path; g.save(); g.strokeStyle = 'rgba(255,210,63,.5)'; g.lineWidth = this.s * 0.1; g.lineCap = 'round'; g.lineJoin = 'round'; g.setLineDash([2, this.s * 0.16]);
    g.beginPath(); var a = this.P(p[0]); g.moveTo(a[0], a[1]); for (var i = 1; i < p.length; i++) { var b = this.P(p[i]); g.lineTo(b[0], b[1]); } g.stroke(); g.restore();
    if (this.pathEnd) { g.fillStyle = 'rgba(255,210,63,.3)'; g.beginPath(); g.arc(this.pathEnd[0], this.pathEnd[1], this.s * 0.22, 0, 7); g.fill(); }
  },
  drawVals: function (g) { // live readings next to probes, meters and chosen parts
    var P = this.circ.parts, s = this.s, k = s / 60;
    g.save(); g.font = '600 ' + Math.max(9, 9 * k + 1) + 'px JetBrains Mono'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (var i = 0; i < P.length; i++) {
      var c = P[i], txt = null, x, y;
      if (c.k === 'probe') { var p = this.P(c.a), d = this.probeDir(c); x = p[0] + d[0] * s * 0.42; y = p[1] + d[1] * s * 0.38 + (d[1] < 0 ? -1 : 1) * (Math.max(16, 13 * k + 4) * 0.5 + 8); txt = fmtV(this.V(c.a)); g.fillStyle = PROBEC[this.probeIdx(c) % PROBEC.length]; }
      else if (c.k === 'amm') { var a = this.P(c.a), b = this.P(c.b); var hz = a[1] === b[1]; x = (a[0] + b[0]) / 2 + (hz ? 0 : s * 0.42); y = (a[1] + b[1]) / 2 + (hz ? -s * 0.36 : 0); txt = fmtI(this.st(c).I); g.fillStyle = '#ffe58a'; }
      else continue;
      var w = g.measureText(txt).width + 8; g.save(); g.fillStyle = 'rgba(2,8,14,.8)'; rr(g, x - w / 2, y - 8, w, 16, 6); g.fill(); g.restore();
      g.fillText(txt, x, y + 0.5);
    }
    g.restore();
  },
  drawLabels: function (g) { // ids of fixed parts that goals talk about
    var lb = this.labels; if (!lb) return;
    var s = this.s, k = s / 60; g.save(); g.font = '700 ' + Math.max(9, 9 * k + 1) + 'px JetBrains Mono'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (var id in lb) {
      var c = this.circ.byId(id); if (!c || !TYCore.EDGE[c.k]) continue;
      var a = this.P(c.a), b = this.P(c.b), hz = a[1] === b[1], x = (a[0] + b[0]) / 2 + (hz ? 0 : -s * 0.42), y = (a[1] + b[1]) / 2 + (hz ? s * 0.36 : 0);
      var w = g.measureText(id).width + 8; g.fillStyle = 'rgba(2,8,14,.75)'; rr(g, x - w / 2, y - 8, w, 16, 6); g.fill();
      g.fillStyle = lb[id] === 2 ? '#9dffd9' : '#cfe0ee'; g.fillText(id, x, y + 0.5);
    }
    g.restore();
  },
  /* ---------- particles ---------- */
  sparks: function (x, y, n, col) {
    if (Settings.perf) n = Math.ceil(n / 3);
    for (var i = 0; i < n; i++) { var a = Math.random() * 6.28, v = 60 + Math.random() * 260; this.fx.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, l: 0.3 + Math.random() * 0.5, m: 0.8, c: col || (Math.random() < 0.5 ? '#fff6c4' : '#ffd23f'), r: 1.2 + Math.random() * 1.8, t: 'sp' }); }
  },
  smoke: function (x, y, n) {
    for (var i = 0; i < (Settings.perf ? 3 : n); i++) this.fx.push({ x: x + (Math.random() - 0.5) * 10, y: y, vx: (Math.random() - 0.5) * 20, vy: -20 - Math.random() * 30, l: 1.2 + Math.random(), m: 2.2, c: 'rgba(120,120,130,', r: 5 + Math.random() * 6, t: 'sm' });
  },
  ring: function (x, y, col) { this.fx.push({ x: x, y: y, vx: 0, vy: 0, l: 0.6, m: 0.6, c: col || '#2fe6a8', r: 6, t: 'rg' }); },
  drawFx: function (g, dt) {
    var F = this.fx; if (!F.length) return;
    for (var i = F.length - 1; i >= 0; i--) {
      var f = F[i]; f.l -= dt; if (f.l <= 0) { F.splice(i, 1); continue; }
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.t === 'sp') { f.vy += 420 * dt; g.strokeStyle = f.c; g.lineWidth = f.r; g.lineCap = 'round'; g.beginPath(); g.moveTo(f.x, f.y); g.lineTo(f.x - f.vx * 0.025, f.y - f.vy * 0.025); g.stroke(); }
      else if (f.t === 'sm') { f.r += dt * 14; g.fillStyle = f.c + (0.35 * f.l / f.m) + ')'; g.beginPath(); g.arc(f.x, f.y, f.r, 0, 7); g.fill(); }
      else if (f.t === 'rg') { var q = 1 - f.l / f.m; g.strokeStyle = hexA(f.c, 1 - q); g.lineWidth = 3 * (1 - q) + 0.5; g.beginPath(); g.arc(f.x, f.y, f.r + q * this.s * 0.9, 0, 7); g.stroke(); }
    }
  },
  /* ---------- tray icons ---------- */
  icon: function (cvs, key) {
    var dpr = Math.min(2.5, window.devicePixelRatio || 1), w = 52, h = 38; cvs.width = w * dpr; cvs.height = h * dpr;
    var g = cvs.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    var save = { circ: this.circ, sim: this.sim, s: this.s, ox: this.ox, oy: this.oy, anim: this.anim, t: this.t };
    if (key === 'wire') { g.lineCap = 'round'; g.strokeStyle = '#02060c'; g.lineWidth = 8; g.beginPath(); g.moveTo(6, 28); g.lineTo(20, 12); g.lineTo(46, 12); g.stroke(); g.strokeStyle = '#2fe6a8'; g.lineWidth = 4.5; g.stroke(); g.fillStyle = '#fff6c4'; [14, 26, 38].forEach(function (x, i) { g.beginPath(); g.arc(i ? x : 12, i ? 12 : 21, 1.8, 0, 7); g.fill(); }); return; }
    if (key === 'erase') { g.save(); g.translate(26, 19); g.rotate(-0.6); rr(g, -14, -7, 28, 14, 4); g.fillStyle = '#ff5a8a'; g.fill(); g.fillStyle = '#e8f6ff'; rr(g, 2, -7, 12, 14, 3); g.fill(); g.strokeStyle = '#02060c'; g.lineWidth = 2; rr(g, -14, -7, 28, 14, 4); g.stroke(); g.restore(); return; }
    var c = TYCore.fromKey(key), fake = new TYCore.Circuit(3, 3);
    this.circ = fake; this.sim = null; this.anim = {}; this.t = 0;
    if (TYCore.GATE[c.k]) { this.s = 15; this.ox = 18; this.oy = 4; c.a = 0; c.b = 6; c.c = 4; c.x = 0; c.y = 0; fake.parts = [c]; this.drawGate(g, c); }
    else if (TYCore.NODE[c.k]) { this.s = 40; this.ox = 26; this.oy = c.k === 'gnd' ? 10 : 24; c.a = 4; fake.parts = [c]; fake.W = 3; this.drawNode(g, c); }
    else { this.s = 46; this.ox = 3; this.oy = 19; c.a = 0; c.b = 1; c.id = 'ic'; fake.parts = [c]; this.drawEdge(g, c, 0); }
    Object.assign(this, save);
  }
};
function rr(g, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function hexA(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }

/* ===== the oscilloscope ===== */
var Scope = {
  cv: null, g: null, w: 0, h: 0, dpr: 1, win: 6,
  init: function (cv) { this.cv = cv; this.g = cv.getContext('2d'); },
  resize: function () { var r = this.cv.getBoundingClientRect(); this.dpr = Math.min(2, window.devicePixelRatio || 1); this.w = r.width; this.h = r.height; this.cv.width = Math.round(r.width * this.dpr); this.cv.height = Math.round(r.height * this.dpr); },
  frame: function (sim, ref, probes, targets) {
    var g = this.g; if (!g || !this.w) return;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0); g.clearRect(0, 0, this.w, this.h);
    var W = this.w, H = this.h, top = 20, bot = 6, l = 30, r = 8;
    var lo = 0, hi = 5.5;
    probes.forEach(function (p) { var a = sim.recent(p.id, 6); for (var i = 0; i < a.length; i += 6) { if (a[i] > hi) hi = Math.min(12, Math.ceil(a[i] + 0.5)); if (a[i] < lo) lo = Math.max(-6, Math.floor(a[i] - 0.5)); } });
    var Y = function (v) { return top + (H - top - bot) * (1 - (v - lo) / (hi - lo)); };
    // grid
    g.strokeStyle = 'rgba(47,230,168,.10)'; g.lineWidth = 1; g.beginPath();
    for (var i = 0; i <= 12; i++) { var x = l + (W - l - r) * i / 12; g.moveTo(x, top); g.lineTo(x, H - bot); }
    var step = hi - lo > 8 ? 2.5 : 1;
    for (var v = Math.ceil(lo); v <= hi; v += step) { g.moveTo(l, Y(v)); g.lineTo(W - r, Y(v)); }
    g.stroke();
    g.strokeStyle = 'rgba(47,230,168,.28)'; g.beginPath(); g.moveTo(l, Y(0)); g.lineTo(W - r, Y(0)); g.stroke();
    g.fillStyle = 'rgba(160,255,220,.55)'; g.font = '500 10px JetBrains Mono'; g.textAlign = 'right'; g.textBaseline = 'middle';
    [lo, 0, 2.5, 5, hi].filter(function (v, i, a) { return v >= lo && v <= hi && a.indexOf(v) === i && Math.abs(Y(v) - Y(hi)) > 9 || v === hi; }).forEach(function (v) { g.fillText(v + 'V', l - 4, Y(v)); });
    var N = Math.round(this.win / sim.dt), self = this;
    // targets: bands and reference traces
    (targets || []).forEach(function (t) {
      if (t.band) { g.fillStyle = hexA(t.col, 0.12); g.fillRect(l, Y(t.band[1]), W - l - r, Y(t.band[0]) - Y(t.band[1])); g.strokeStyle = hexA(t.col, 0.45); g.setLineDash([4, 4]); g.beginPath(); g.moveTo(l, Y(t.band[0])); g.lineTo(W - r, Y(t.band[0])); g.moveTo(l, Y(t.band[1])); g.lineTo(W - r, Y(t.band[1])); g.stroke(); g.setLineDash([]); }
      if (t.ref && ref) { var a = ref.recent(t.id, self.win); self.trace(g, a, N, l, W - r, Y, hexA(t.col, 0.55), 2, [5, 4]); }
    });
    probes.forEach(function (p) {
      var a = sim.recent(p.id, self.win);
      if (!Settings.perf) self.trace(g, a, N, l, W - r, Y, hexA(p.col, 0.18), 6);
      self.trace(g, a, N, l, W - r, Y, p.col, 2);
      if (a.length) { var yy = Y(a[a.length - 1]); g.fillStyle = p.col; g.beginPath(); g.arc(W - r, yy, 3, 0, 7); g.fill(); }
    });
  },
  trace: function (g, a, N, x0, x1, Y, col, w, dash) {
    if (a.length < 2) return; g.strokeStyle = col; g.lineWidth = w; g.lineJoin = 'round'; if (dash) g.setLineDash(dash);
    g.beginPath(); var off = N - a.length;
    for (var i = 0; i < a.length; i++) { var x = x0 + (x1 - x0) * (i + off) / (N - 1), y = Y(a[i]); i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke(); if (dash) g.setLineDash([]);
  }
};
