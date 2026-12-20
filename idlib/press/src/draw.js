/* ===== board renderer: blueprint workshop, brass gears, belts, machines ===== */
var STYLES = {
  b0: { a: '#fff1c6', b: '#f2b544', c: '#a8690c', e: '#4a2c04', hub: '#6b430a', hi: 'rgba(255,248,220,.55)' },
  b1: { a: '#eafcff', b: '#8fd3dc', c: '#3f7c88', e: '#123840', hub: '#23545c', hi: 'rgba(240,255,255,.6)' },
  lk: { a: '#e8edf2', b: '#9aa6b3', c: '#56616d', e: '#222a33', hub: '#3a444f', hi: 'rgba(255,255,255,.45)' },
  red: { a: '#ffd0c8', b: '#ff6b6b', c: '#a82a2a', e: '#4a0c0c', hub: '#701818', hi: 'rgba(255,230,230,.5)' }
};
var DEVC = { dial: '#4fd6c8', fan: '#5aa8ff', winch: '#ff7a59', mixer: '#ffd23f', clockM: '#a98bff', clockH: '#a98bff', piston: '#ff9d5c', wheel: '#3be2a0' };
var DEVN = { dial: 'العدّاد', fan: 'المروحة', winch: 'الرافعة', mixer: 'المضرب', clockM: 'عقرب الدقائق', clockH: 'عقرب الساعات', piston: 'المكبس', wheel: 'العجلة' };

function gearPath(c, T, rp, ro, rr) {
  var p = 2 * Math.PI / T; c.beginPath();
  for (var k = 0; k < T; k++) {
    var a = k * p, pts = [[rr, a - p / 2], [rr, a - p * 0.29], [ro, a - p * 0.12], [ro, a + p * 0.12], [rr, a + p * 0.29]];
    for (var i = 0; i < pts.length; i++) { var x = pts[i][0] * Math.cos(pts[i][1]), y = pts[i][0] * Math.sin(pts[i][1]); if (!k && !i) c.moveTo(x, y); else c.lineTo(x, y); }
  }
  c.closePath();
}
/* SVG path for lessons / logo */
function gearSvg(cx, cy, T, rp, ph) {
  ph = ph || 0; var m = 2 * rp / T, ro = rp + m, rr = rp - 1.25 * m, p = 2 * Math.PI / T, d = '';
  for (var k = 0; k < T; k++) { var a = ph + k * p; [[rr, a - p / 2], [rr, a - p * 0.29], [ro, a - p * 0.12], [ro, a + p * 0.12], [rr, a + p * 0.29]].forEach(function (q, i) { d += (k || i ? 'L' : 'M') + (cx + q[0] * Math.cos(q[1])).toFixed(1) + ' ' + (cy + q[0] * Math.sin(q[1])).toFixed(1); }); }
  return d + 'Z';
}

var Draw = {
  cv: null, c: null, dpr: 1, W: 0, H: 0, s: 20, ox: 0, oy: 0, cache: {}, base: null, parts: [],
  init: function (cv) { this.cv = cv; this.c = cv.getContext('2d'); },
  resize: function (L) {
    var r = this.cv.getBoundingClientRect(); this.dpr = Math.min(1.5, window.devicePixelRatio || 1);
    this.W = Math.max(50, r.width); this.H = Math.max(50, r.height);
    this.cv.width = Math.round(this.W * this.dpr); this.cv.height = Math.round(this.H * this.dpr);
    if (L) { var pad = 14; this.s = Math.min((this.W - pad * 2) / L.w, (this.H - pad * 2) / L.h); this.ox = (this.W - L.w * this.s) / 2; this.oy = (this.H - L.h * this.s) / 2; }
    this.cache = {}; this.base = null;
  },
  X: function (x) { return this.ox + x * this.s; }, Y: function (y) { return this.oy + y * this.s; },
  toU: function (px, py) { return [(px - this.ox) / this.s, (py - this.oy) / this.s]; },
  /* cached sprites */
  gear: function (T, st) {
    var s = this.s, k = 'g' + T + st + s; if (this.cache[k]) return this.cache[k];
    var rp = GE.R(T) * s, m = 2 * rp / T, ro = rp + m, rr = rp - 1.25 * m, S = STYLES[st], d = this.dpr;
    var sz = Math.ceil((ro + 4) * 2 * d), cv = document.createElement('canvas'); cv.width = cv.height = sz;
    var c = cv.getContext('2d'); c.translate(sz / 2, sz / 2); c.scale(d, d);
    gearPath(c, T, rp, ro, rr);
    var g = c.createLinearGradient(-ro, -ro, ro, ro); g.addColorStop(0, S.a); g.addColorStop(0.45, S.b); g.addColorStop(1, S.c);
    c.fillStyle = g; c.fill(); c.lineWidth = Math.max(1, s * 0.07); c.strokeStyle = S.e; c.stroke();
    // inner bevel ring
    c.beginPath(); c.arc(0, 0, rr - s * 0.25, 0, Math.PI * 2); c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = Math.max(1, s * 0.12); c.stroke();
    c.beginPath(); c.arc(0, 0, rr - s * 0.42, 0, Math.PI * 2); c.strokeStyle = 'rgba(255,255,255,.18)'; c.lineWidth = Math.max(1, s * 0.06); c.stroke();
    // lightening holes on larger gears
    var holes = T >= 40 ? 6 : T >= 24 ? 5 : T >= 16 ? 4 : 0;
    if (holes) {
      var hr = (rr - s * 0.9) * 0.36, hd = (rr + s * 0.9) * 0.5;
      for (var i = 0; i < holes; i++) { var a = i * Math.PI * 2 / holes + 0.3; c.beginPath(); c.arc(Math.cos(a) * hd, Math.sin(a) * hd, hr, 0, Math.PI * 2);
        var hg = c.createRadialGradient(Math.cos(a) * hd, Math.sin(a) * hd, 0, Math.cos(a) * hd, Math.sin(a) * hd, hr); hg.addColorStop(0, '#07101b'); hg.addColorStop(1, '#0f2033');
        c.fillStyle = hg; c.fill(); c.strokeStyle = S.e; c.lineWidth = Math.max(1, s * 0.06); c.stroke(); }
    }
    // gloss
    var gl = c.createRadialGradient(-ro * 0.4, -ro * 0.5, 0, -ro * 0.4, -ro * 0.5, ro * 1.1); gl.addColorStop(0, S.hi); gl.addColorStop(1, 'rgba(255,255,255,0)');
    gearPath(c, T, rp, ro, rr); c.fillStyle = gl; c.fill();
    // hub
    var hr2 = Math.max(s * 0.7, Math.min(rr * 0.35, s * 1.1));
    c.beginPath(); c.arc(0, 0, hr2, 0, Math.PI * 2); c.fillStyle = S.hub; c.fill(); c.strokeStyle = S.e; c.lineWidth = Math.max(1, s * 0.06); c.stroke();
    c.beginPath(); c.arc(0, 0, hr2 * 0.45, 0, Math.PI * 2); c.fillStyle = '#081320'; c.fill();
    // index mark so slow rotation is visible
    c.beginPath(); c.arc(rr * 0.72, 0, Math.max(1.5, s * 0.16), 0, Math.PI * 2); c.fillStyle = S.e; c.fill();
    var o = { cv: cv, h: sz / 2 / d }; this.cache[k] = o; return o;
  },
  pulley: function (r, st) {
    var s = this.s, k = 'p' + r + st + s; if (this.cache[k]) return this.cache[k];
    var R = r * s, d = this.dpr, sz = Math.ceil((R + s * 0.6) * 2 * d), cv = document.createElement('canvas'); cv.width = cv.height = sz;
    var c = cv.getContext('2d'); c.translate(sz / 2, sz / 2); c.scale(d, d);
    c.beginPath(); c.arc(0, 0, R + s * 0.25, 0, Math.PI * 2); c.fillStyle = '#1b2632'; c.fill();
    var g = c.createLinearGradient(-R, -R, R, R); g.addColorStop(0, '#c9d6e2'); g.addColorStop(0.5, '#7e8d9c'); g.addColorStop(1, '#3d4854');
    c.beginPath(); c.arc(0, 0, R - s * 0.1, 0, Math.PI * 2); c.fillStyle = g; c.fill();
    c.beginPath(); c.arc(0, 0, R + s * 0.05, 0, Math.PI * 2); c.strokeStyle = '#0c131b'; c.lineWidth = s * 0.22; c.stroke();
    var n = r >= 4 ? 5 : 3; c.strokeStyle = '#3a4654'; c.lineWidth = Math.max(2, s * 0.35); c.lineCap = 'round';
    for (var i = 0; i < n; i++) { var a = i * Math.PI * 2 / n; c.beginPath(); c.moveTo(Math.cos(a) * s * 0.8, Math.sin(a) * s * 0.8); c.lineTo(Math.cos(a) * (R - s * 0.55), Math.sin(a) * (R - s * 0.55)); c.stroke(); }
    c.beginPath(); c.arc(0, 0, R - s * 0.55, 0, Math.PI * 2); c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1; c.stroke();
    c.beginPath(); c.arc(0, 0, s * 0.8, 0, Math.PI * 2); c.fillStyle = st === 'lk' ? '#56616d' : '#2a3542'; c.fill();
    c.beginPath(); c.arc(0, 0, s * 0.35, 0, Math.PI * 2); c.fillStyle = '#081320'; c.fill();
    c.beginPath(); c.arc(R * 0.62, 0, Math.max(1.5, s * 0.17), 0, Math.PI * 2); c.fillStyle = '#ffd23f'; c.fill();
    var o = { cv: cv, h: sz / 2 / d }; this.cache[k] = o; return o;
  },
  /* static layer: background, panel, grid, walls, sockets */
  buildBase: function (L) {
    var d = this.dpr, cv = document.createElement('canvas'); cv.width = this.cv.width; cv.height = this.cv.height;
    var c = cv.getContext('2d'); c.scale(d, d); var s = this.s, x0 = this.ox, y0 = this.oy, bw = L.w * s, bh = L.h * s;
    // panel
    c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 24; c.shadowOffsetY = 8;
    rr(c, x0 - 6, y0 - 6, bw + 12, bh + 12, 16); c.fillStyle = '#0d1d31'; c.fill(); c.restore();
    var g = c.createLinearGradient(0, y0, 0, y0 + bh); g.addColorStop(0, '#13304f'); g.addColorStop(1, '#0d2340');
    rr(c, x0 - 4, y0 - 4, bw + 8, bh + 8, 13); c.fillStyle = g; c.fill();
    c.save(); rr(c, x0 - 4, y0 - 4, bw + 8, bh + 8, 13); c.clip();
    // blueprint grid
    c.lineWidth = 1;
    for (var i = 0; i <= L.w; i++) { c.strokeStyle = i % 4 ? 'rgba(140,200,255,.06)' : 'rgba(140,200,255,.14)'; c.beginPath(); c.moveTo(x0 + i * s + 0.5, y0 - 4); c.lineTo(x0 + i * s + 0.5, y0 + bh + 4); c.stroke(); }
    for (i = 0; i <= L.h; i++) { c.strokeStyle = i % 4 ? 'rgba(140,200,255,.06)' : 'rgba(140,200,255,.14)'; c.beginPath(); c.moveTo(x0 - 4, y0 + i * s + 0.5); c.lineTo(x0 + bw + 4, y0 + i * s + 0.5); c.stroke(); }
    var vg = c.createRadialGradient(x0 + bw / 2, y0 + bh / 2, Math.min(bw, bh) * 0.2, x0 + bw / 2, y0 + bh / 2, Math.max(bw, bh) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.35)'); c.fillStyle = vg; c.fillRect(x0 - 4, y0 - 4, bw + 8, bh + 8);
    c.restore();
    // corner rivets
    [[x0 + 6, y0 + 6], [x0 + bw - 6, y0 + 6], [x0 + 6, y0 + bh - 6], [x0 + bw - 6, y0 + bh - 6]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 3, 0, Math.PI * 2); c.fillStyle = '#3a5674'; c.fill(); c.beginPath(); c.arc(p[0] - 0.8, p[1] - 0.8, 1.2, 0, Math.PI * 2); c.fillStyle = '#8fb0d0'; c.fill(); });
    // walls
    L.walls.forEach(function (w) {
      var X = x0 + w[0] * s, Y = y0 + w[1] * s, W = w[2] * s, H = w[3] * s;
      c.save(); rr(c, X, Y, W, H, 3); var wg = c.createLinearGradient(X, Y, X, Y + H); wg.addColorStop(0, '#5b6b7c'); wg.addColorStop(1, '#2b3846'); c.fillStyle = wg; c.fill(); c.clip();
      c.strokeStyle = 'rgba(255,200,80,.5)'; c.lineWidth = 3; for (var k = -H; k < W + H; k += 9) { c.beginPath(); c.moveTo(X + k, Y + H); c.lineTo(X + k + H, Y); c.stroke(); }
      c.restore(); rr(c, X, Y, W, H, 3); c.strokeStyle = '#1a232d'; c.lineWidth = 1.5; c.stroke();
    });
    this.base = cv;
  },
  socket: function (c, p, L, hi) {
    var s = this.s, X = this.X(p.x), Y = this.Y(p.y), r = Math.max(5, s * 0.55);
    if (p.k === 'm') {
      c.beginPath(); c.arc(X, Y, s * 1.9, 0, Math.PI * 2); var g = c.createRadialGradient(X, Y - s, 0, X, Y, s * 1.9); g.addColorStop(0, '#5a2a2a'); g.addColorStop(1, '#2a1416'); c.fillStyle = g; c.fill();
      c.strokeStyle = '#ff7a59'; c.lineWidth = 2; c.stroke();
      // direction arrow ring
      var dir = L.motor.dir; c.beginPath(); c.arc(X, Y, s * 1.45, -2.4, 0.9, dir < 0); c.strokeStyle = 'rgba(255,170,140,.8)'; c.lineWidth = Math.max(1.5, s * 0.14); c.stroke();
      var ea = dir > 0 ? 0.9 : -2.4 + 0; var ex = X + Math.cos(dir > 0 ? 0.9 : -2.4) * s * 1.45, ey = Y + Math.sin(dir > 0 ? 0.9 : -2.4) * s * 1.45;
      c.beginPath(); c.arc(ex, ey, Math.max(2, s * 0.22), 0, Math.PI * 2); c.fillStyle = '#ffb59c'; c.fill();
    } else if (p.k === 'o') {
      c.beginPath(); c.arc(X, Y, s * 1.6, 0, Math.PI * 2); c.fillStyle = 'rgba(79,214,200,.12)'; c.fill(); c.strokeStyle = 'rgba(79,214,200,.7)'; c.lineWidth = 1.6; c.setLineDash([4, 3]); c.stroke(); c.setLineDash([]);
    }
    c.beginPath(); c.arc(X, Y, r, 0, Math.PI * 2);
    var sg = c.createRadialGradient(X - r * 0.3, Y - r * 0.3, 0, X, Y, r); sg.addColorStop(0, p.k === 'p' ? '#c8d4e0' : '#ffe1a0'); sg.addColorStop(1, p.k === 'p' ? '#5c6b7a' : '#a8690c');
    c.fillStyle = sg; c.fill(); c.strokeStyle = '#0a1420'; c.lineWidth = 1.2; c.stroke();
    c.beginPath(); c.arc(X, Y, r * 0.42, 0, Math.PI * 2); c.fillStyle = '#081320'; c.fill();
    if (hi) { c.beginPath(); c.arc(X, Y, r + 4 + Math.sin(performance.now() / 180) * 2, 0, Math.PI * 2); c.strokeStyle = hi; c.lineWidth = 2.2; c.stroke(); }
  },
  label: function (c, x, y, t, col) {
    c.font = '600 ' + Math.max(10, Math.min(13, this.s * 0.6)) + 'px "IBM Plex Sans Arabic",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    var w = c.measureText(t).width + 12, h = Math.max(16, Math.min(20, this.s * 0.9));
    rr(c, x - w / 2, y - h / 2, w, h, h / 2); c.fillStyle = 'rgba(6,14,24,.82)'; c.fill(); c.strokeStyle = col; c.lineWidth = 1; c.stroke();
    c.fillStyle = col; c.fillText(t, x, y + 0.5);
  },
  belt: function (c, A, B, ra, rb, crossed, off, col) {
    var dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy), th = Math.atan2(dy, dx), b;
    c.lineWidth = Math.max(3, this.s * 0.38); c.strokeStyle = col || '#20262e'; c.lineJoin = 'round';
    c.beginPath();
    if (!crossed) {
      b = Math.acos(Math.max(-1, Math.min(1, (ra - rb) / d)));
      c.arc(A[0], A[1], ra, th + b, th + 2 * Math.PI - b);
      c.lineTo(B[0] + rb * Math.cos(th - b), B[1] + rb * Math.sin(th - b));
      c.arc(B[0], B[1], rb, th - b, th + b);
      c.closePath();
    } else {
      b = Math.acos(Math.max(-1, Math.min(1, (ra + rb) / d)));
      c.arc(A[0], A[1], ra, th + b, th + 2 * Math.PI - b);
      c.lineTo(B[0] + rb * Math.cos(th - b + Math.PI), B[1] + rb * Math.sin(th - b + Math.PI));
      c.arc(B[0], B[1], rb, th - b + Math.PI, th + b + Math.PI, false);
      c.closePath();
    }
    c.stroke();
    c.save(); c.setLineDash([this.s * 0.35, this.s * 0.55]); c.lineDashOffset = -off; c.strokeStyle = 'rgba(255,210,63,.55)'; c.lineWidth = Math.max(1, this.s * 0.1); c.stroke(); c.restore();
  },
  /* full frame */
  frame: function (G) {
    var c = this.c, L = G.L, s = this.s, d = this.dpr, self = this, now = performance.now();
    if (!this.base) this.buildBase(L);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); c.drawImage(this.base, 0, 0); c.setTransform(d, 0, 0, d, 0, 0);
    var S = G.S, items = S.items;
    // sockets (and preview highlights)
    L.pegs.forEach(function (p) { var hi = null; if (G.valid && G.valid[p.i]) hi = 'rgba(59,226,160,.9)'; if (G.beltFrom === p.i) hi = '#ffd23f'; self.socket(c, p, L, hi); });
    // ghost previews for the selected part
    if (G.valid) for (var pi in G.valid) {
      var v = G.valid[pi], P = L.pegs[pi]; if (!v || v.l == null) continue;
      c.save(); c.globalAlpha = 0.28 + 0.12 * Math.sin(now / 200); c.translate(this.X(P.x), this.Y(P.y));
      if (G.sel.t === 'g') { var rp = GE.R(G.sel.T) * s, m = 2 * rp / G.sel.T; gearPath(c, G.sel.T, rp, rp + m, rp - 1.25 * m); } else { c.beginPath(); c.arc(0, 0, G.sel.r * s, 0, Math.PI * 2); }
      c.setLineDash([5, 4]); c.strokeStyle = v.mesh ? '#3be2a0' : '#b9fff6'; c.lineWidth = 1.6; c.stroke(); c.restore();
    }
    // items by layer: 2 (pulleys, back), 0, 1
    var order = [2, 0, 1];
    order.forEach(function (layer) {
      for (var k in items) {
        k = +k; if (k % 3 !== layer) continue; var it = items[k], p = Math.floor(k / 3), P = L.pegs[p], X = self.X(P.x), Y = self.Y(P.y), a = G.ang[k] || 0;
        var st = it.lock ? 'lk' : layer === 1 ? 'b1' : 'b0'; if (G.flash[k] && now < G.flash[k]) st = 'red';
        var spr = it.t === 'g' ? self.gear(it.T, st) : self.pulley(it.r, st);
        c.save(); c.translate(X, Y);
        if (!Settings.perf) { var so = layer === 1 ? 6 : 3; c.beginPath(); c.arc(so * .3, so, (it.t === 'g' ? GE.outerR(it) : it.r) * s * .98, 0, Math.PI * 2); c.fillStyle = 'rgba(0,0,0,.32)'; c.fill(); }  /* cheap shadow: no shadowBlur (very slow on phones) */
        c.rotate(a); c.drawImage(spr.cv, -spr.h, -spr.h, spr.h * 2, spr.h * 2); c.restore();
        if (G.pick && G.pick.k === k) { c.beginPath(); c.arc(X, Y, GE.outerR(it) * s + 4, 0, Math.PI * 2); c.strokeStyle = '#ffd23f'; c.lineWidth = 2.5; c.setLineDash([6, 4]); c.lineDashOffset = -now / 40; c.stroke(); c.setLineDash([]); }
      }
      if (layer === 2) S.belts.forEach(function (b, bi) {
        var A = L.pegs[b[0]], B = L.pegs[b[1]], ia = items[GE.key(b[0], 2)], ib = items[GE.key(b[1], 2)]; if (!ia || !ib) return;
        var off = (G.ang[GE.key(b[0], 2)] || 0) * ia.r * s;
        self.belt(c, [self.X(A.x), self.Y(A.y)], [self.X(B.x), self.Y(B.y)], (ia.r + 0.05) * s, (ib.r + 0.05) * s, b[2], off, G.pick && G.pick.belt === bi ? '#6a5410' : null);
      });
    });
    // hint ghosts
    (G.ghosts || []).forEach(function (q) {
      var P = L.pegs[q[0]]; c.save(); c.translate(self.X(P.x), self.Y(P.y)); c.globalAlpha = 0.75;
      if (q[2] > 0) { var rp = GE.R(q[2]) * s, m = 2 * rp / q[2]; gearPath(c, q[2], rp, rp + m, rp - 1.25 * m); } else { c.beginPath(); c.arc(0, 0, -q[2] * s, 0, Math.PI * 2); }
      c.setLineDash([6, 4]); c.lineDashOffset = -now / 50; c.strokeStyle = '#ffd23f'; c.lineWidth = 2; c.stroke(); c.restore();
      self.label(c, self.X(P.x), self.Y(P.y), (q[2] > 0 ? toAr(q[2]) + ' سنّاً' : 'بكرة ' + toAr(-q[2])) + (L.layers > 1 && q[2] > 0 ? (q[1] ? ' · أمامية' : ' · خلفية') : ''), '#ffd23f');
    });
    // machines on output axles
    L.outs.forEach(function (o, i) { self.device(c, G, o, i); });
    // labels
    L.pegs.forEach(function (p) {
      if (p.k === 'p') return; var top = 1.9;
      for (var l = 0; l < 3; l++) { var it = items[GE.key(p.i, l)]; if (it) top = Math.max(top, GE.outerR(it) + 0.9); }
      var oo = L.outs.filter(function (o) { return o.p === p.i; });
      var name = p.k === 'm' ? 'المحرّك' : oo.length ? DEVN[oo[0].kind] : '';
      if (p.k === 'm' && oo.length) name = 'المحرّك + ' + DEVN[oo[0].kind];
      var y = self.Y(p.y - top); if (y < 12) y = self.Y(p.y + top);
      if (name) self.label(c, self.X(p.x), y, name, p.k === 'm' ? '#ffb59c' : DEVC[oo[0].kind]);
    });
    // live rpm numbers
    if (Settings.vals && G.run) {
      c.font = '700 ' + Math.max(10, Math.min(12, s * 0.55)) + 'px "JetBrains Mono",monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (var p2 in G.prpm) {
        var r = G.prpm[p2]; if (Math.abs(r) < 0.05) continue; var P2 = L.pegs[p2], mr = 0;
        for (var l2 = 0; l2 < 3; l2++) { var it2 = items[GE.key(+p2, l2)]; if (it2) mr = Math.max(mr, GE.outerR(it2)); }
        var tx = this.X(P2.x + mr * 0.7071 + 0.3), ty = this.Y(P2.y + mr * 0.7071 + 0.5), t = fmt(Math.abs(r));
        var w = c.measureText(t).width + 22; rr(c, tx - w / 2, ty - 8, w, 16, 8); c.fillStyle = 'rgba(4,10,18,.75)'; c.fill(); c.fillStyle = r > 0 ? '#b9fff6' : '#ffcfb8'; c.fillText(t, tx - 6, ty + 0.5);
        var ax = tx + w / 2 - 9; c.beginPath(); c.arc(ax, ty, 4, r > 0 ? -2.6 : -0.55, r > 0 ? 0.9 : 2.2, r < 0); c.strokeStyle = c.fillStyle; c.lineWidth = 1.5; c.stroke();
        var ea = r > 0 ? 0.9 : 2.2, ex = ax + 4 * Math.cos(ea), ey = ty + 4 * Math.sin(ea); c.beginPath(); c.arc(ex, ey, 1.8, 0, 7); c.fill();
      }
    }
    // stall smoke / particles
    this.particles(c, G.dt || 0.016);
  },
  device: function (c, G, o, i) {
    var L = G.L, s = this.s, P = L.pegs[o.p], X = this.X(P.x), Y = this.Y(P.y), a = G.pang[o.p] || 0, col = DEVC[o.kind], now = performance.now();
    c.save(); c.translate(X, Y);
    if (o.kind === 'fan' || o.kind === 'wheel') {
      var R = o.kind === 'fan' ? Math.max(2.6, this.maxR(G, o.p) + 0.6) * s : 5 * s;
      if (o.kind === 'fan') {
        c.rotate(a); c.globalAlpha = 0.78;
        for (var k = 0; k < 4; k++) { c.rotate(Math.PI / 2); c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(R * 0.3, -R * 0.45, R * 0.95, -R * 0.35, R, 0); c.bezierCurveTo(R * 0.8, R * 0.18, R * 0.35, R * 0.2, 0, 0);
          var g = c.createLinearGradient(0, 0, R, 0); g.addColorStop(0, 'rgba(90,168,255,.95)'); g.addColorStop(1, 'rgba(185,225,255,.75)'); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(10,30,60,.8)'; c.lineWidth = 1; c.stroke(); }
        c.globalAlpha = 1; c.beginPath(); c.arc(0, 0, s * 0.7, 0, Math.PI * 2); c.fillStyle = '#1d4a7a'; c.fill(); c.strokeStyle = '#b9e1ff'; c.stroke();
        var sp = Math.abs(G.prpm[o.p] || 0); if (sp > 150) { c.globalAlpha = Math.min(0.35, (sp - 150) / 800); c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.fillStyle = '#a8d4ff'; c.fill(); }
      } else {
        c.rotate(a); c.beginPath(); c.arc(0, 0, R, 0, Math.PI * 2); c.strokeStyle = '#1a1f26'; c.lineWidth = s * 0.7; c.stroke(); c.strokeStyle = '#3be2a0'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, R - s * 0.4, 0, Math.PI * 2); c.stroke();
        c.strokeStyle = 'rgba(220,230,240,.7)'; c.lineWidth = 1; for (k = 0; k < 16; k++) { var aa = k * Math.PI / 8; c.beginPath(); c.moveTo(Math.cos(aa) * s * 0.9, Math.sin(aa) * s * 0.9); c.lineTo(Math.cos(aa + 0.3) * (R - s * 0.4), Math.sin(aa + 0.3) * (R - s * 0.4)); c.stroke(); }
      }
    } else if (o.kind === 'winch') {
      var dr = s * 1.3, top = Y + dr, bottom = this.Y(L.h) - s * 0.2, prog = Math.min(1, (G.lift[i] || 0) / (o.goal.h || 30));
      var bx = s * 1.2, cy0 = bottom - s * 1.2, cy1 = top + s * 1.6, cy = cy0 + (cy1 - cy0) * prog - Y;
      if (G.stall && G.run) cy += Math.sin(now / 30) * 1.5;
      c.strokeStyle = '#d8c79a'; c.lineWidth = Math.max(1.5, s * 0.14); c.beginPath(); c.moveTo(dr * 0.95, 0); c.lineTo(bx, cy - s * 1.1); c.stroke();
      // crate
      var cw = s * 2.4; c.save(); c.translate(bx, cy);
      var cg = c.createLinearGradient(-cw / 2, -cw / 2, cw / 2, cw / 2); cg.addColorStop(0, '#c98a4a'); cg.addColorStop(1, '#7a4a20');
      rr(c, -cw / 2, -cw / 2, cw, cw, 3); c.fillStyle = cg; c.fill(); c.strokeStyle = '#3a2008'; c.lineWidth = 1.5; c.stroke();
      c.beginPath(); c.moveTo(-cw / 2 + 2, -cw / 2 + 2); c.lineTo(cw / 2 - 2, cw / 2 - 2); c.moveTo(cw / 2 - 2, -cw / 2 + 2); c.lineTo(-cw / 2 + 2, cw / 2 - 2); c.strokeStyle = 'rgba(58,32,8,.6)'; c.stroke();
      c.font = '700 ' + Math.max(9, s * 0.62) + 'px "JetBrains Mono",monospace'; c.fillStyle = '#fff3d6'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(o.goal.m + 'kg', 0, 0.5);
      c.restore();
      // target line
      c.setLineDash([3, 4]); c.strokeStyle = 'rgba(255,122,89,.6)'; c.lineWidth = 1; c.beginPath(); c.moveTo(bx - cw * 0.8, cy1 - Y); c.lineTo(bx + cw * 0.8, cy1 - Y); c.stroke(); c.setLineDash([]);
      // drum
      c.rotate(a); c.beginPath(); c.arc(0, 0, dr, 0, Math.PI * 2); var dg = c.createRadialGradient(-dr * 0.3, -dr * 0.3, 0, 0, 0, dr); dg.addColorStop(0, '#ffcfb8'); dg.addColorStop(1, '#a8452a'); c.fillStyle = dg; c.fill(); c.strokeStyle = '#3a1408'; c.lineWidth = 1.2; c.stroke();
      c.strokeStyle = 'rgba(216,199,154,.85)'; c.lineWidth = 1; for (k = -2; k <= 2; k++) { c.beginPath(); c.arc(0, 0, dr * (0.55 + k * 0.08), 0.2, 2.6); c.stroke(); }
      c.beginPath(); c.moveTo(0, 0); c.lineTo(dr * 0.8, 0); c.strokeStyle = '#3a1408'; c.lineWidth = 2; c.stroke();
    } else if (o.kind === 'mixer') {
      c.rotate(a); var mr = s * 2.2; c.strokeStyle = 'rgba(255,230,140,.9)'; c.lineWidth = Math.max(1.5, s * 0.14);
      for (k = 0; k < 3; k++) { c.save(); c.rotate(k * Math.PI / 3); c.beginPath(); c.ellipse(0, 0, mr, mr * 0.32, 0, 0, Math.PI * 2); c.stroke(); c.restore(); }
      c.beginPath(); c.arc(0, 0, s * 0.6, 0, Math.PI * 2); c.fillStyle = '#ffd23f'; c.fill();
    } else if (o.kind === 'clockM' || o.kind === 'clockH') {
      var len = (o.kind === 'clockM' ? Math.max(3, this.maxR(G, o.p) + 1.4) : Math.max(2.4, this.maxR(G, o.p) * 0.8)) * s;
      if (o.kind === 'clockH') { c.beginPath(); c.arc(0, 0, len + s * 0.9, 0, Math.PI * 2); c.fillStyle = 'rgba(240,235,255,.08)'; c.fill(); c.strokeStyle = 'rgba(169,139,255,.5)'; c.lineWidth = 1.5; c.stroke();
        for (k = 0; k < 12; k++) { var ta = k * Math.PI / 6; c.beginPath(); c.moveTo(Math.cos(ta) * (len + s * 0.4), Math.sin(ta) * (len + s * 0.4)); c.lineTo(Math.cos(ta) * (len + s * 0.85), Math.sin(ta) * (len + s * 0.85)); c.strokeStyle = '#d7ccff'; c.lineWidth = k % 3 ? 1 : 2.5; c.stroke(); } }
      c.rotate(a - Math.PI / 2); c.lineCap = 'round';
      c.beginPath(); c.moveTo(-s * 0.5, 0); c.lineTo(len, 0); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = (o.kind === 'clockH' ? 0.6 : 0.34) * s + 3; c.stroke();
      c.strokeStyle = o.kind === 'clockH' ? '#ece6ff' : '#c9b8ff'; c.lineWidth = (o.kind === 'clockH' ? 0.6 : 0.34) * s; c.stroke();
      c.beginPath(); c.arc(0, 0, s * 0.45, 0, Math.PI * 2); c.fillStyle = '#a98bff'; c.fill();
    } else if (o.kind === 'piston') {
      var cr = s * 1.5, rod = s * 5, px = Math.cos(a) * cr, py = Math.sin(a) * cr, sx = px + Math.sqrt(rod * rod - py * py);
      // cylinder
      c.fillStyle = '#26323f'; rr(c, cr + rod - s * 1.6, -s * 1.1, s * 4.6, s * 2.2, 4); c.fill(); c.strokeStyle = '#6c7c8c'; c.lineWidth = 1; c.stroke();
      // piston head
      var hg = c.createLinearGradient(0, -s, 0, s); hg.addColorStop(0, '#ffd2b0'); hg.addColorStop(1, '#c0602a');
      c.fillStyle = hg; rr(c, sx - s * 0.2, -s * 0.9, s * 1.4, s * 1.8, 3); c.fill(); c.strokeStyle = '#5a2408'; c.stroke();
      c.lineCap = 'round'; c.beginPath(); c.moveTo(px, py); c.lineTo(sx, 0); c.strokeStyle = '#cfd8e2'; c.lineWidth = Math.max(2, s * 0.32); c.stroke();
      c.beginPath(); c.moveTo(0, 0); c.lineTo(px, py); c.strokeStyle = '#ff9d5c'; c.lineWidth = Math.max(3, s * 0.45); c.stroke();
      c.beginPath(); c.arc(px, py, s * 0.3, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill();
    } else {
      // dial cap with pointer
      c.rotate(a); var cr2 = s * 1.05; c.beginPath(); c.arc(0, 0, cr2, 0, Math.PI * 2); c.fillStyle = 'rgba(6,30,34,.9)'; c.fill(); c.strokeStyle = col; c.lineWidth = 1.5; c.stroke();
      c.beginPath(); c.moveTo(-cr2 * 0.3, 0); c.lineTo(cr2 * 0.85, 0); c.strokeStyle = col; c.lineWidth = 2.5; c.lineCap = 'round'; c.stroke();
    }
    c.restore();
  },
  maxR: function (G, p) { var m = 0; for (var l = 0; l < 3; l++) { var it = G.S.items[GE.key(p, l)]; if (it) m = Math.max(m, GE.pitchR(it)); } return m; },
  burst: function (x, y, n, col, opt) {
    if (Settings.perf) n = Math.ceil(n / 3); opt = opt || {};
    for (var i = 0; i < n; i++) { var a = Math.random() * Math.PI * 2, v = (opt.v || 120) * (0.4 + Math.random());
      this.parts.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (opt.up || 0), t: 0, life: (opt.life || 0.6) * (0.6 + Math.random() * 0.6), col: col, r: (opt.r || 2.4) * (0.6 + Math.random()), g: opt.g == null ? 300 : opt.g, smoke: opt.smoke }); }
  },
  particles: function (c, dt) {
    for (var i = this.parts.length - 1; i >= 0; i--) {
      var p = this.parts[i]; p.t += dt; if (p.t > p.life) { this.parts.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt; var k = 1 - p.t / p.life;
      c.globalAlpha = p.smoke ? k * 0.35 : k; c.beginPath(); c.arc(p.x, p.y, p.smoke ? p.r * (1 + p.t * 3) : p.r, 0, Math.PI * 2); c.fillStyle = p.col; c.fill();
    }
    c.globalAlpha = 1;
  }
};
function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
