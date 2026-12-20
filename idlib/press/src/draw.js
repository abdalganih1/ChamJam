/* ===== board renderer: blueprint workshop, brass gears, belts, machines ===== */
var STYLES = {
  b0: { a: '#fff1c6', b: '#f2b544', c: '#a8690c', e: '#4a2c04', hub: '#6b430a', hi: 'rgba(255,248,220,.55)' },
  b1: { a: '#ffe0c4', b: '#d4793b', c: '#8a3f16', e: '#3a1806', hub: '#5c2a10', hi: 'rgba(255,236,215,.55)' },
  lk: { a: '#e8edf2', b: '#9aa6b3', c: '#56616d', e: '#222a33', hub: '#3a444f', hi: 'rgba(255,255,255,.45)' },
  red: { a: '#ffd0c8', b: '#ff6b6b', c: '#a82a2a', e: '#4a0c0c', hub: '#701818', hi: 'rgba(255,230,230,.5)' }
};
var DEVC = { dial: '#34c27a', fan: '#5aa8ff', winch: '#ff7a59', mixer: '#ffd23f', clockM: '#a98bff', clockH: '#a98bff', piston: '#ff9d5c', wheel: '#34c27a' };
var DEVN = { dial: 'العدّاد', fan: 'المروحة', winch: 'الرافعة', mixer: 'العجّانة', clockM: 'عقرب الدقائق', clockH: 'عقرب الساعات', piston: 'المكبس', wheel: 'العجلة' };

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
    var r = { width: this.cv.clientWidth, height: this.cv.clientHeight }; this.dpr = Math.min(1.5, window.devicePixelRatio || 1);
    this.W = Math.max(50, r.width); this.H = Math.max(50, r.height);
    this.cv.width = Math.round(this.W * this.dpr); this.cv.height = Math.round(this.H * this.dpr);
    if (L) { var pad = 14; this.s = Math.min((this.W - pad * 2) / L.w, (this.H - pad * 2) / L.h); this.ox = (this.W - L.w * this.s) / 2; this.oy = (this.H - L.h * this.s) / 2; }
    this.cache = {}; this.base = null;
  },
  /* screen <-> canvas-local mapping. H is a homography (canvas px -> stage px) set when the board is shown on the
     tilted 3D machine table (the canvas is CSS-warped onto it); null = flat. */
  HM: null, HMi: null,
  rect: function () { return this.cv.parentNode.getBoundingClientRect(); },
  scr: function (x, y) { var r = this.rect(), H = this.HM; if (!H) return { x: r.left + x, y: r.top + y }; var w = H[6] * x + H[7] * y + H[8]; return { x: r.left + (H[0] * x + H[1] * y + H[2]) / w, y: r.top + (H[3] * x + H[4] * y + H[5]) / w }; },
  loc: function (cx, cy) { var r = this.rect(), x = cx - r.left, y = cy - r.top, H = this.HMi; if (!H) return { x: x, y: y }; var w = H[6] * x + H[7] * y + H[8]; return { x: (H[0] * x + H[1] * y + H[2]) / w, y: (H[3] * x + H[4] * y + H[5]) / w }; },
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
        var hg = c.createRadialGradient(Math.cos(a) * hd, Math.sin(a) * hd, 0, Math.cos(a) * hd, Math.sin(a) * hd, hr); hg.addColorStop(0, '#140c06'); hg.addColorStop(1, '#2a1a0e');
        c.fillStyle = hg; c.fill(); c.strokeStyle = S.e; c.lineWidth = Math.max(1, s * 0.06); c.stroke(); }
    }
    // gloss
    var gl = c.createRadialGradient(-ro * 0.4, -ro * 0.5, 0, -ro * 0.4, -ro * 0.5, ro * 1.1); gl.addColorStop(0, S.hi); gl.addColorStop(1, 'rgba(255,255,255,0)');
    gearPath(c, T, rp, ro, rr); c.fillStyle = gl; c.fill();
    // hub
    var hr2 = Math.max(s * 0.7, Math.min(rr * 0.35, s * 1.1));
    c.beginPath(); c.arc(0, 0, hr2, 0, Math.PI * 2); c.fillStyle = S.hub; c.fill(); c.strokeStyle = S.e; c.lineWidth = Math.max(1, s * 0.06); c.stroke();
    c.beginPath(); c.arc(0, 0, hr2 * 0.45, 0, Math.PI * 2); c.fillStyle = '#1a120a'; c.fill();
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
    c.beginPath(); c.arc(0, 0, s * 0.35, 0, Math.PI * 2); c.fillStyle = '#1a120a'; c.fill();
    c.beginPath(); c.arc(R * 0.62, 0, Math.max(1.5, s * 0.17), 0, Math.PI * 2); c.fillStyle = '#ffd23f'; c.fill();
    var o = { cv: cv, h: sz / 2 / d }; this.cache[k] = o; return o;
  },
  /* static layer: background, panel, grid, walls, sockets */
  buildBase: function (L) {
    var d = this.dpr, cv = document.createElement('canvas'); cv.width = this.cv.width; cv.height = this.cv.height;
    var c = cv.getContext('2d'); c.scale(d, d); var s = this.s, x0 = this.ox, y0 = this.oy, bw = L.w * s, bh = L.h * s;
    this.scene(c, this.W, this.H, x0, y0, bw, bh);
    // walls
    L.walls.forEach(function (w) {
      var X = x0 + w[0] * s, Y = y0 + w[1] * s, W = w[2] * s, H = w[3] * s;
      c.save(); rr(c, X, Y, W, H, 3); var wg = c.createLinearGradient(X, Y, X, Y + H); wg.addColorStop(0, '#d9c8a4'); wg.addColorStop(1, '#a8916a'); c.fillStyle = wg; c.fill(); c.clip();
      c.strokeStyle = 'rgba(90,66,36,.5)'; c.lineWidth = 1; var bk = Math.max(8, s * 1.6); for (var ry = Y, rI = 0; ry < Y + H; ry += bk * 0.6, rI++) { c.beginPath(); c.moveTo(X, ry + 0.5); c.lineTo(X + W, ry + 0.5); c.stroke(); for (var k = X + (rI % 2) * bk / 2; k < X + W; k += bk) { c.beginPath(); c.moveTo(k + 0.5, ry); c.lineTo(k + 0.5, ry + bk * 0.6); c.stroke(); } }
      c.restore(); rr(c, X, Y, W, H, 3); c.strokeStyle = '#5a4224'; c.lineWidth = 1.5; c.stroke();
    });
    this.base = cv;
  },
  /* ---- the room: inside an old Idlib olive press (stone vault, millstone, jars, straw mats, lantern) ---- */
  scene: function (c, W, H, x0, y0, bw, bh) {
    if (window.ROOM3D_BOARD) return;
    var u = Math.max(10, Math.min(W, H) / 22);
    if (!window.ROOM3D_OK) {
    var seed = 11; function R() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    var fy = H * 0.8; // floor line
    // back wall: limestone ashlar
    var wg = c.createLinearGradient(0, 0, 0, fy); wg.addColorStop(0, '#5e5040'); wg.addColorStop(0.55, '#8a7558'); wg.addColorStop(1, '#6e5c44');
    c.fillStyle = wg; c.fillRect(0, 0, W, fy);
    var bhh = Math.max(16, Math.min(28, W / 16)), blw = bhh * 2.3;
    for (var ry = 0, r = 0; ry < fy; ry += bhh, r++) {
      for (var rx = -((r % 2) * blw / 2) - R() * 6; rx < W; rx += blw) {
        var tone = 0.85 + R() * 0.3; c.fillStyle = 'rgba(' + Math.round(150 * tone) + ',' + Math.round(126 * tone) + ',' + Math.round(92 * tone) + ',.35)';
        c.fillRect(rx + 1.5, ry + 1.5, blw - 3, bhh - 3);
      }
      c.fillStyle = 'rgba(40,28,16,.45)'; c.fillRect(0, ry, W, 1.5);
      for (rx = -((r % 2) * blw / 2); rx < W; rx += blw) c.fillRect(rx, ry, 1.5, bhh);
    }
    // big pointed vault arch in the back wall
    var ax = W / 2, aw = Math.min(W * 0.78, bw * 1.05), atop = Math.max(8, H * 0.06);
    c.beginPath(); c.moveTo(ax - aw / 2, fy); c.lineTo(ax - aw / 2, atop + aw * 0.45);
    c.quadraticCurveTo(ax - aw / 2, atop, ax, atop - aw * 0.05); c.quadraticCurveTo(ax + aw / 2, atop, ax + aw / 2, atop + aw * 0.45); c.lineTo(ax + aw / 2, fy); c.closePath();
    var ag = c.createLinearGradient(0, atop, 0, fy); ag.addColorStop(0, '#2a2018'); ag.addColorStop(1, '#3d3024'); c.fillStyle = ag; c.fill();
    c.lineWidth = Math.max(6, bhh * 0.5); c.strokeStyle = '#a8916a'; c.stroke(); c.lineWidth = 1.5; c.strokeStyle = 'rgba(40,28,16,.6)'; c.stroke();
    // voussoir joints on the arch
    for (var k = 0; k <= 14; k++) { var t = k / 14, px = ax + (t - 0.5) * aw, py = atop + aw * 0.45 - Math.sin(t * Math.PI) * aw * 0.47; if (t > 0.08 && t < 0.92) { c.beginPath(); c.moveTo(px, py); c.lineTo(px + (px - ax) * 0.04, py - bhh * 0.45); c.strokeStyle = 'rgba(40,28,16,.5)'; c.stroke(); } }
    // small barred window up in the arch, moonlight
    var wx = ax, wy = atop + aw * 0.16, ww = Math.max(14, aw * 0.08);
    c.fillStyle = '#1c2a44'; c.beginPath(); c.moveTo(wx - ww / 2, wy + ww * 1.4); c.lineTo(wx - ww / 2, wy + ww * 0.4); c.arc(wx, wy + ww * 0.4, ww / 2, Math.PI, 0); c.lineTo(wx + ww / 2, wy + ww * 1.4); c.closePath(); c.fill();
    c.strokeStyle = '#2a2018'; c.lineWidth = 2; c.beginPath(); c.moveTo(wx, wy - ww * 0.1); c.lineTo(wx, wy + ww * 1.4); c.stroke();
    var mg = c.createLinearGradient(wx, wy, wx + aw * 0.25, fy); mg.addColorStop(0, 'rgba(150,180,230,.10)'); mg.addColorStop(1, 'rgba(150,180,230,0)');
    c.fillStyle = mg; c.beginPath(); c.moveTo(wx - ww / 2, wy + ww); c.lineTo(wx + ww / 2, wy + ww); c.lineTo(wx + aw * 0.32, fy); c.lineTo(wx - aw * 0.05, fy); c.closePath(); c.fill();
    // wooden beams across the vault
    c.fillStyle = '#3a2616'; c.fillRect(0, atop * 0.3, W, Math.max(6, bhh * 0.45)); c.fillStyle = 'rgba(255,200,140,.08)'; c.fillRect(0, atop * 0.3, W, 2);
    // floor: stone flags
    var fg = c.createLinearGradient(0, fy, 0, H); fg.addColorStop(0, '#4a3c2c'); fg.addColorStop(1, '#2a2118'); c.fillStyle = fg; c.fillRect(0, fy, W, H - fy);
    c.strokeStyle = 'rgba(20,14,8,.5)'; c.lineWidth = 1;
    for (var fl = 0; fl < 4; fl++) { var yy = fy + (H - fy) * (fl / 4) * (0.6 + fl * 0.15); c.beginPath(); c.moveTo(0, yy); c.lineTo(W, yy); c.stroke(); }
    for (k = -6; k <= 6; k++) { c.beginPath(); c.moveTo(W / 2 + k * W * 0.09, fy); c.lineTo(W / 2 + k * W * 0.2, H); c.stroke(); }
    // ---- props ----
    var u = Math.max(10, Math.min(W, H) / 22);
    // left: basalt millstone (vertical wheel) in its round stone basin
    var mx = Math.max(u * 3.2, x0 * 0.5 + u * 1.6), my = fy + (H - fy) * 0.35;
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(mx, my + u * 1.3, u * 3.6, u * 0.9, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#9a8566'; c.beginPath(); c.ellipse(mx, my + u * 0.6, u * 3.4, u * 1.1, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#3e4a24'; c.beginPath(); c.ellipse(mx, my + u * 0.5, u * 2.9, u * 0.8, 0, 0, Math.PI * 2); c.fill(); // olive paste
    c.fillStyle = 'rgba(160,180,60,.25)'; c.beginPath(); c.ellipse(mx - u * 0.6, my + u * 0.35, u * 1.2, u * 0.3, 0, 0, Math.PI * 2); c.fill();
    var sg = c.createLinearGradient(mx - u * 0.9, 0, mx + u * 0.9, 0); sg.addColorStop(0, '#1e1e20'); sg.addColorStop(0.5, '#4a4a4e'); sg.addColorStop(1, '#18181a');
    c.fillStyle = sg; c.beginPath(); c.ellipse(mx, my - u * 1.4, u * 0.85, u * 2.2, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.12)'; c.lineWidth = 1; c.stroke();
    c.fillStyle = '#5a3a1e'; c.fillRect(mx - u * 3.6, my - u * 1.6, u * 7.2, u * 0.35); // beam through the stone
    c.fillStyle = '#2a2a2c'; c.beginPath(); c.arc(mx, my - u * 1.43, u * 0.28, 0, Math.PI * 2); c.fill();
    // stacked straw mats (شوامي) with oil stains, centre-left
    var sx = W * 0.5 - u * 3.5, sy = fy + (H - fy) * 0.55;
    for (k = 0; k < 7; k++) { var my2 = sy - k * u * 0.38; c.fillStyle = k % 2 ? '#8a6a34' : '#a07c3e'; c.beginPath(); c.ellipse(sx, my2, u * 1.6, u * 0.42, 0, 0, Math.PI * 2); c.fill(); c.strokeStyle = 'rgba(40,24,8,.55)'; c.stroke(); }
    c.fillStyle = 'rgba(60,70,10,.45)'; c.beginPath(); c.ellipse(sx, sy - u * 2.3, u * 1.1, u * 0.25, 0, 0, Math.PI * 2); c.fill();
    // right: clay oil jars
    function jar(jx, jy, js) {
      c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(jx, jy + js * 0.05, js * 0.55, js * 0.14, 0, 0, Math.PI * 2); c.fill();
      var jg = c.createLinearGradient(jx - js * 0.5, 0, jx + js * 0.5, 0); jg.addColorStop(0, '#7a3e1e'); jg.addColorStop(0.4, '#c0703c'); jg.addColorStop(1, '#5a2a12');
      c.fillStyle = jg; c.beginPath(); c.moveTo(jx - js * 0.18, jy); c.bezierCurveTo(jx - js * 0.62, jy - js * 0.2, jx - js * 0.6, jy - js * 0.85, jx - js * 0.16, jy - js * 0.95);
      c.lineTo(jx - js * 0.16, jy - js * 1.08); c.lineTo(jx + js * 0.16, jy - js * 1.08); c.lineTo(jx + js * 0.16, jy - js * 0.95);
      c.bezierCurveTo(jx + js * 0.6, jy - js * 0.85, jx + js * 0.62, jy - js * 0.2, jx + js * 0.18, jy); c.closePath(); c.fill();
      c.fillStyle = '#4a2410'; c.beginPath(); c.ellipse(jx, jy - js * 1.08, js * 0.17, js * 0.05, 0, 0, Math.PI * 2); c.fill();
      c.strokeStyle = 'rgba(255,220,180,.18)'; c.beginPath(); c.moveTo(jx - js * 0.45, jy - js * 0.55); c.quadraticCurveTo(jx, jy - js * 0.62, jx + js * 0.45, jy - js * 0.55); c.stroke();
    }
    var jx0 = W - Math.max(u * 3, (W - x0 - bw) * 0.5 + u);
    jar(jx0, fy + (H - fy) * 0.75, u * 3.2); jar(jx0 - u * 2.6, fy + (H - fy) * 0.62, u * 2.4); jar(jx0 + u * 1.6, fy + (H - fy) * 0.5, u * 1.9);
    // olive sacks + basket of olives
    function sack(qx, qy, qs) { c.fillStyle = '#8c7650'; c.beginPath(); c.moveTo(qx - qs * 0.5, qy); c.quadraticCurveTo(qx - qs * 0.6, qy - qs * 0.8, qx - qs * 0.15, qy - qs); c.lineTo(qx + qs * 0.15, qy - qs); c.quadraticCurveTo(qx + qs * 0.6, qy - qs * 0.8, qx + qs * 0.5, qy); c.closePath(); c.fill(); c.strokeStyle = 'rgba(50,34,14,.5)'; c.stroke(); c.fillStyle = '#5a4628'; c.fillRect(qx - qs * 0.18, qy - qs * 1.02, qs * 0.36, qs * 0.1); }
    sack(W * 0.5 + u * 2.2, fy + (H - fy) * 0.8, u * 2.4); sack(W * 0.5 + u * 4, fy + (H - fy) * 0.72, u * 2);
    var bx = W * 0.5 + u * 0.2, by = fy + (H - fy) * 0.92; c.fillStyle = '#6a4a22'; c.beginPath(); c.ellipse(bx, by, u * 1.3, u * 0.4, 0, 0, Math.PI); c.lineTo(bx - u * 1.3, by); c.fill();
    for (k = 0; k < 16; k++) { c.fillStyle = R() < 0.5 ? '#2e3a14' : '#4a5a1c'; c.beginPath(); c.arc(bx + (R() - 0.5) * u * 2.1, by - R() * u * 0.35, u * 0.17, 0, Math.PI * 2); c.fill(); }
    // hanging oil lantern (warm light source)
    var lx = W * 0.18, ly = Math.max(atop + u * 2, H * 0.14);
    c.strokeStyle = '#1a1208'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(lx, 0); c.lineTo(lx, ly - u * 0.6); c.stroke();
    var lg = c.createRadialGradient(lx, ly, 0, lx, ly, Math.max(W, H) * 0.6); lg.addColorStop(0, 'rgba(255,190,100,.35)'); lg.addColorStop(0.25, 'rgba(255,160,70,.12)'); lg.addColorStop(1, 'rgba(255,160,70,0)');
    c.fillStyle = lg; c.fillRect(0, 0, W, H);
    c.fillStyle = '#2a1a0c'; c.fillRect(lx - u * 0.45, ly - u * 0.7, u * 0.9, u * 0.2); c.fillRect(lx - u * 0.45, ly + u * 0.5, u * 0.9, u * 0.2);
    var fl2 = c.createRadialGradient(lx, ly, 0, lx, ly, u * 0.7); fl2.addColorStop(0, '#fff2c0'); fl2.addColorStop(0.5, '#ffb050'); fl2.addColorStop(1, 'rgba(255,140,40,.2)');
    c.fillStyle = fl2; c.fillRect(lx - u * 0.38, ly - u * 0.5, u * 0.76, u * 1.0);
    // gloom toward the corners
    var vg = c.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.3, W / 2, H * 0.5, Math.max(W, H) * 0.8); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.5)'); c.fillStyle = vg; c.fillRect(0, 0, W, H);
    }
    // the machine: gears mounted on a wooden frame bolted to the wall (board area slightly darker for contrast)
    c.fillStyle = window.ROOM3D_OK ? 'rgba(24,15,8,.5)' : 'rgba(20,12,6,.38)'; c.fillRect(x0, y0, bw, bh);
    var bt = Math.max(6, u * 0.55);
    function beam(X, Y, Wd, Ht) { var g = c.createLinearGradient(X, Y, X + (Wd < Ht ? Wd : 0), Y + (Wd < Ht ? 0 : Ht)); g.addColorStop(0, '#6a4626'); g.addColorStop(0.5, '#4a301a'); g.addColorStop(1, '#2e1c0e'); c.fillStyle = g; c.fillRect(X, Y, Wd, Ht); c.strokeStyle = 'rgba(15,8,3,.7)'; c.lineWidth = 1; c.strokeRect(X + 0.5, Y + 0.5, Wd - 1, Ht - 1); }
    c.save(); c.shadowColor = 'rgba(0,0,0,.5)'; c.shadowBlur = 10; c.shadowOffsetY = 4;
    beam(x0 - bt, y0 - bt, bw + bt * 2, bt); beam(x0 - bt, y0 + bh, bw + bt * 2, bt); beam(x0 - bt, y0, bt, bh); beam(x0 + bw, y0, bt, bh);
    c.restore();
    [[x0 - bt / 2, y0 - bt / 2], [x0 + bw + bt / 2, y0 - bt / 2], [x0 - bt / 2, y0 + bh + bt / 2], [x0 + bw + bt / 2, y0 + bh + bt / 2]].forEach(function (q) { c.beginPath(); c.arc(q[0], q[1], bt * 0.32, 0, Math.PI * 2); c.fillStyle = '#1e1a16'; c.fill(); c.beginPath(); c.arc(q[0] - 1, q[1] - 1, bt * 0.12, 0, Math.PI * 2); c.fillStyle = '#8a8070'; c.fill(); });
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
      c.beginPath(); c.arc(X, Y, s * 1.6, 0, Math.PI * 2); c.fillStyle = 'rgba(52,194,122,.14)'; c.fill(); c.strokeStyle = 'rgba(120,230,160,.8)'; c.lineWidth = 1.6; c.setLineDash([4, 3]); c.stroke(); c.setLineDash([]);
    }
    c.beginPath(); c.arc(X, Y, r, 0, Math.PI * 2);
    var sg = c.createRadialGradient(X - r * 0.3, Y - r * 0.3, 0, X, Y, r); sg.addColorStop(0, p.k === 'p' ? '#c8d4e0' : '#ffe1a0'); sg.addColorStop(1, p.k === 'p' ? '#5c6b7a' : '#a8690c');
    c.fillStyle = sg; c.fill(); c.strokeStyle = '#0a1420'; c.lineWidth = 1.2; c.stroke();
    c.beginPath(); c.arc(X, Y, r * 0.42, 0, Math.PI * 2); c.fillStyle = '#1a120a'; c.fill();
    if (hi) { c.beginPath(); c.arc(X, Y, r + 4 + Math.sin(performance.now() / 180) * 2, 0, Math.PI * 2); c.strokeStyle = hi; c.lineWidth = 2.2; c.stroke(); }
  },
  label: function (c, x, y, t, col) {
    c.font = '600 ' + Math.max(10, Math.min(13, this.s * 0.6)) + 'px CairoLocal,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    var w = c.measureText(t).width + 12, h = Math.max(16, Math.min(20, this.s * 0.9));
    rr(c, x - w / 2, y - h / 2, w, h, h / 2); c.fillStyle = 'rgba(26,18,10,.85)'; c.fill(); c.strokeStyle = col; c.lineWidth = 1; c.stroke();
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
    this.lastG = G; var B3 = !!window.ROOM3D_BOARD;
    var c = this.c, L = G.L, s = this.s, d = this.dpr, self = this, now = performance.now();
    if (!this.base) this.buildBase(L);
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, this.cv.width, this.cv.height); c.drawImage(this.base, 0, 0); c.setTransform(d, 0, 0, d, 0, 0);
    var S = G.S, items = S.items;
    // sockets (and preview highlights)
    L.pegs.forEach(function (p) { var hi = null; if (G.valid && G.valid[p.i]) hi = 'rgba(59,226,160,.9)'; if (G.beltFrom === p.i) hi = '#ffd23f'; if (B3) { if (hi) { var X0 = self.X(p.x), Y0 = self.Y(p.y), r0 = Math.max(5, s * 0.55); c.beginPath(); c.arc(X0, Y0, r0 + 4 + Math.sin(now / 180) * 2, 0, Math.PI * 2); c.strokeStyle = hi; c.lineWidth = 2.5; c.stroke(); } } else self.socket(c, p, L, hi); });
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
        if (B3) { if (G.pick && G.pick.k === k) { c.beginPath(); c.arc(X, Y, GE.outerR(it) * s + 4, 0, Math.PI * 2); c.strokeStyle = '#ffd23f'; c.lineWidth = 2.5; c.setLineDash([6, 4]); c.lineDashOffset = -now / 40; c.stroke(); c.setLineDash([]); } continue; }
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
    if (!B3) L.outs.forEach(function (o, i) { self.device(c, G, o, i); });
    // labels
    L.pegs.forEach(function (p) {
      if (p.k === 'p') return; var top = 1.9;
      for (var l = 0; l < 3; l++) { var it = items[GE.key(p.i, l)]; if (it) top = Math.max(top, GE.outerR(it) + 0.9); }
      var oo = L.outs.filter(function (o) { return o.p === p.i; });
      var name = p.k === 'm' ? 'المحرّك' : oo.length ? DEVN[oo[0].kind] : '';
      if (p.k === 'm' && oo.length) name = 'المحرّك + ' + DEVN[oo[0].kind];
      var y = self.Y(p.y - top); if (y < 12 || (B3 && p.k === 'o' && self.Y(p.y + top) < self.H - 10)) y = self.Y(p.y + top);
      if (name) self.label(c, self.X(p.x), y, name, p.k === 'm' ? '#ffb59c' : DEVC[oo[0].kind]);
    });
    // live rpm numbers
    if (Settings.vals && G.run) {
      c.font = '700 ' + Math.max(10, Math.min(12, s * 0.55)) + 'px "JetBrains Mono",monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (var p2 in G.prpm) {
        var r = G.prpm[p2]; if (Math.abs(r) < 0.05) continue; var P2 = L.pegs[p2], mr = 0;
        for (var l2 = 0; l2 < 3; l2++) { var it2 = items[GE.key(+p2, l2)]; if (it2) mr = Math.max(mr, GE.outerR(it2)); }
        /* the chip goes on the side of the gear that is farthest from every other gear (never on top of a meshing neighbour) */
        var bd = [0.7071, 0.7071], bs = -1e9;
        [[0.7071, 0.7071], [-0.7071, 0.7071], [1, 0], [-1, 0], [0.7071, -0.7071], [-0.7071, -0.7071]].forEach(function (d, di) {
          var cx = P2.x + d[0] * (mr + 1.1), cy = P2.y + d[1] * (mr + 0.9), sc = -di * 0.01;
          if (cx < 0.8 || cx > L.w - 0.8 || cy < 0.5 || cy > L.h - 0.5) sc -= 50;
          var md = 1e9; for (var k3 in items) { var pq = Math.floor(k3 / 3); if (pq === +p2) continue; var Q = L.pegs[pq]; md = Math.min(md, Math.hypot(cx - Q.x, cy - Q.y) - GE.outerR(items[k3])); }
          sc += Math.min(md, 3); if (sc > bs) { bs = sc; bd = d; } });
        var tx = this.X(P2.x + bd[0] * (mr + 1.1)), ty = this.Y(P2.y + bd[1] * (mr + 0.9)), t = fmt(Math.abs(r));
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
      var mr = s * 0.9, bR = mr * 1.18; /* small hub on top of the gear so the gear stays visible */
      c.beginPath(); c.arc(0, 0, bR + s * 0.35, 0, Math.PI * 2); c.fillStyle = '#a8916a'; c.fill(); c.strokeStyle = '#5a4224'; c.lineWidth = 1.5; c.stroke();
      var pg = c.createRadialGradient(-bR * 0.3, -bR * 0.3, 0, 0, 0, bR); pg.addColorStop(0, '#6a7a2a'); pg.addColorStop(1, '#2e3612');
      c.beginPath(); c.arc(0, 0, bR, 0, Math.PI * 2); c.fillStyle = pg; c.fill();
      c.save(); c.rotate(a * 0.5); c.strokeStyle = 'rgba(200,210,90,.28)'; c.lineWidth = Math.max(1, s * 0.12); for (k = 0; k < 3; k++) { c.beginPath(); c.arc(0, 0, bR * (0.35 + k * 0.2), k, k + 2.2); c.stroke(); } c.restore();
      c.rotate(a); c.strokeStyle = '#c89a5a'; c.lineWidth = Math.max(2, s * 0.22);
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
