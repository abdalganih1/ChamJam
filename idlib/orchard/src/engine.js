/* «تيّار» — circuit engine (plain script: runs in the page and in node).
   Grid of nodes W×H, node index = y*W + x. Two-terminal parts sit on an edge between two
   adjacent nodes, one-terminal parts (rails, inputs, clocks, probes) on a node, logic chips on a
   2×3 node footprint (A=(x,y), B=(x,y+2), OUT=(x+1,y+1)).
   Simulation: modified nodal analysis every step (dt = 1/60 s), backward-Euler capacitors,
   piecewise-linear diodes/LEDs, zero-delay iterated logic, edge-triggered toggle flip-flops. */
var TYCore = (function () {
  'use strict';
  var VL = 5, VTH = 2.5, GW = 1e3, GOFF = 1e-9, GMIN = 1e-8;
  var LEDV = { red: 1.8, yellow: 2.0, green: 2.1, blue: 2.8, white: 3.0 };
  var EDGE = { wire: 1, res: 1, pot: 1, sw: 1, btn: 1, bulb: 1, led: 1, diode: 1, cap: 1, motor: 1, amm: 1, bat: 1, not: 1, tff: 1, sq: 1, ldr: 1 };
  var NODE = { gnd: 1, vcc: 1, inp: 1, clk: 1, probe: 1 };
  var GATE = { and: 1, or: 1, xor: 1, nand: 1, nor: 1, xnor: 1 };
  var DIRECTED = { bat: 1, led: 1, diode: 1, not: 1, tff: 1, sq: 1 };
  var COST = { wire: 1, res: 2, pot: 3, sw: 2, btn: 2, bulb: 3, led: 2, diode: 2, cap: 3, motor: 4, amm: 1, bat: 4, not: 3, tff: 5, sq: 4, ldr: 3,
    gnd: 1, vcc: 2, inp: 2, clk: 3, probe: 0, and: 4, or: 4, xor: 5, nand: 4, nor: 4, xnor: 5 };
  var E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];

  /* ---------- parsing the level language ----------
     "res 1,2 2,2 r220 #R1"   edge part (a b)           "w 0,0 0,3 3,3"  wire polyline
     "gnd 0,4"  node part      "and 2,1 #G"  chip (top-left anchor)
     options: v5 r2.2k c470(µF) p2(s) d.25 ph.5 on auto red/green/... max10k min100 seq0110 lo hi */
  function num(s) {
    var m = /^(-?\d*\.?\d+)([kKMmu]?)$/.exec(s); if (!m) return NaN;
    var v = parseFloat(m[1]), u = m[2];
    return u === 'k' || u === 'K' ? v * 1e3 : u === 'M' ? v * 1e6 : u === 'm' ? v * 1e-3 : u === 'u' ? v * 1e-6 : v;
  }
  function parse(str, W) {
    var t = String(str).trim().split(/\s+/), k = t[0], pts = [], o = {};
    for (var i = 1; i < t.length; i++) {
      var s = t[i], m;
      if ((m = /^(-?\d+),(-?\d+)$/.exec(s))) { pts.push([+m[1], +m[2]]); continue; }
      if (s[0] === '#') { o.id = s.slice(1); continue; }
      if (LEDV[s]) { o.col = s; continue; }
      if (s === 'on' || s === 'auto' || s === 'hi' || s === 'lo' || s === 'lock' || s === 'sin') { o[s] = 1; continue; }
      if ((m = /^seq([01]+)$/.exec(s))) { o.seq = m[1]; continue; }
      if ((m = /^(max|min|ph|v|r|c|p|d|n)(.+)$/.exec(s))) {
        var v = num(m[2]);
        if (m[1] === 'c') v = num(m[2]) * 1e-6;
        o[m[1]] = v; continue;
      }
    }
    var out = [];
    if (k === 'w' || k === 'wire') {
      for (var j = 0; j + 1 < pts.length; j++) {
        var p = pts[j], q = pts[j + 1], dx = Math.sign(q[0] - p[0]), dy = Math.sign(q[1] - p[1]);
        var x = p[0], y = p[1];
        while (x !== q[0] || y !== q[1]) {
          var nx = x + dx, ny = y + dy;
          out.push({ k: 'wire', a: y * W + x, b: ny * W + nx });
          x = nx; y = ny;
        }
      }
      if (o.id) out.forEach(function (c, i) { c.id = o.id + (i ? '.' + i : ''); });
      return out;
    }
    var c = { k: k };
    for (var key in o) c[key] = o[key];
    if (EDGE[k]) { c.a = pts[0][1] * W + pts[0][0]; c.b = pts[1][1] * W + pts[1][0]; }
    else if (NODE[k]) { c.a = pts[0][1] * W + pts[0][0]; }
    else if (GATE[k]) { var gx = pts[0][0], gy = pts[0][1]; c.x = gx; c.y = gy; c.a = gy * W + gx; c.b = (gy + 2) * W + gx; c.c = (gy + 1) * W + gx + 1; }
    else throw new Error('unknown part ' + k);
    out.push(c);
    return out;
  }
  function fmtR(r) { return r >= 1e6 ? +(r / 1e6).toFixed(2) + 'M' : r >= 1e3 ? +(r / 1e3).toFixed(2) + 'k' : String(+r.toFixed(1)); }
  function fmtC(c) { var u = c * 1e6; return u >= 1 ? String(+u.toFixed(1)) : String(+u.toFixed(3)); }
  /* a key that names a kind of part in the tray (kind + value) */
  function trayKey(c) {
    var k = c.k;
    if (k === 'res') return 'res:' + c.r;
    if (k === 'cap') return 'cap:' + c.c;
    if (k === 'led') return 'led:' + (c.col || 'red');
    if (k === 'bat') return 'bat:' + (c.v || 5);
    if (k === 'bulb') return 'bulb:' + (c.v || 5);
    if (k === 'pot') return 'pot:' + (c.max || 10000);
    return k;
  }
  function fromKey(key) {
    var p = key.split(':'), k = p[0], c = { k: k };
    if (k === 'res') c.r = +p[1];
    else if (k === 'cap') c.c = +p[1];
    else if (k === 'led') c.col = p[1];
    else if (k === 'bat' || k === 'bulb') c.v = +p[1];
    else if (k === 'pot') { c.max = +p[1]; c.r = c.max / 2; c.min = 0; }
    return c;
  }

  /* ---------- circuit (board + parts) ---------- */
  function Circuit(W, H) { this.W = W; this.H = H; this.parts = []; this.blocked = {}; this.ver = 0; this.uid = 0; }
  Circuit.prototype.ekey = function (a, b) { return a < b ? a + '-' + b : b + '-' + a; };
  Circuit.prototype.adj = function (a, b) {
    var W = this.W, ax = a % W, ay = (a / W) | 0, bx = b % W, by = (b / W) | 0;
    return Math.abs(ax - bx) + Math.abs(ay - by) === 1 && a >= 0 && b >= 0 && a < W * this.H && b < W * this.H;
  };
  Circuit.prototype.add = function (c) { if (!c.id) c.id = c.k + (++this.uid); this.parts.push(c); this.ver++; return c; };
  Circuit.prototype.remove = function (c) { var i = this.parts.indexOf(c); if (i >= 0) { this.parts.splice(i, 1); this.ver++; } };
  Circuit.prototype.byId = function (id) { for (var i = 0; i < this.parts.length; i++) if (this.parts[i].id === id) return this.parts[i]; return null; };
  Circuit.prototype.edgeAt = function (a, b) {
    var key = this.ekey(a, b);
    for (var i = 0; i < this.parts.length; i++) { var c = this.parts[i]; if (EDGE[c.k] && this.ekey(c.a, c.b) === key) return c; }
    return null;
  };
  Circuit.prototype.nodeAt = function (n, probe) {
    for (var i = 0; i < this.parts.length; i++) { var c = this.parts[i]; if (NODE[c.k] && c.a === n && (probe ? c.k === 'probe' : c.k !== 'probe')) return c; }
    return null;
  };
  Circuit.prototype.gateCover = function (n) { // the chip whose footprint contains node n
    var W = this.W, x = n % W, y = (n / W) | 0;
    for (var i = 0; i < this.parts.length; i++) { var c = this.parts[i]; if (GATE[c.k] && x >= c.x && x <= c.x + 1 && y >= c.y && y <= c.y + 2) return c; }
    return null;
  };
  Circuit.prototype.isPin = function (g, n) { return n === g.a || n === g.b || n === g.c; };
  Circuit.prototype.canEdge = function (a, b) {
    if (!this.adj(a, b) || this.blocked[a] || this.blocked[b] || this.edgeAt(a, b)) return false;
    var ga = this.gateCover(a), gb = this.gateCover(b);
    if (ga && !this.isPin(ga, a)) return false;
    if (gb && !this.isPin(gb, b)) return false;
    if (ga && ga === gb) return false;
    return true;
  };
  Circuit.prototype.canNode = function (n) {
    if (n < 0 || n >= this.W * this.H || this.blocked[n] || this.nodeAt(n)) return false;
    var g = this.gateCover(n); return !g;
  };
  Circuit.prototype.canGate = function (x, y) {
    if (x < 0 || y < 0 || x + 1 >= this.W || y + 2 >= this.H) return false;
    for (var yy = y; yy <= y + 2; yy++) for (var xx = x; xx <= x + 1; xx++) {
      var n = yy * this.W + xx; if (this.blocked[n] || this.gateCover(n)) return false;
      var pin = (xx === x && (yy === y || yy === y + 2)) || (xx === x + 1 && yy === y + 1);
      if (!pin && this.nodeAt(n)) return false;
    }
    for (var i = 0; i < this.parts.length; i++) { // no edge may run inside the footprint
      var c = this.parts[i]; if (!EDGE[c.k]) continue;
      var ins = function (m) { var mx = m % this.W, my = (m / this.W) | 0; return mx >= x && mx <= x + 1 && my >= y && my <= y + 2; }.bind(this);
      var pinN = function (m) { var mx = m % this.W, my = (m / this.W) | 0; return (mx === x && (my === y || my === y + 2)) || (mx === x + 1 && my === y + 1); }.bind(this);
      if ((ins(c.a) && !pinN(c.a)) || (ins(c.b) && !pinN(c.b)) || (ins(c.a) && ins(c.b))) return false;
    }
    return true;
  };
  Circuit.prototype.clone = function () {
    var c = new Circuit(this.W, this.H); c.blocked = Object.assign({}, this.blocked); c.uid = this.uid;
    c.parts = this.parts.map(function (p) { return Object.assign({}, p); }); return c;
  };

  /* ---------- time sources ---------- */
  function wave(c, t) { // 0/1 output of a timed thing (clock, auto switch, seq input)
    var p = c.p || 1;
    if (c.seq) { var i = Math.floor(t / p + 1e-9) % c.seq.length; return c.seq[i] === '1' ? 1 : 0; }
    var d = c.d == null ? 0.5 : c.d, f = ((t / p + (c.ph || 0)) % 1 + 1) % 1;
    var v = f < d ? 1 : 0; return c.lo ? 1 - v : v;
  }

  /* ---------- simulator ---------- */
  function Sim(circ, env) {
    this.c = circ; this.t = 0; this.dt = 1 / 60; this.S = {}; this.env = env || {};
    this.light = this.env.light == null ? 1 : this.env.light; // 0 dark … 1 bright (for LDRs)
    this.V = new Float64Array(circ.W * circ.H); this.hist = {}; this.histN = 600; this.short = null; this.over = null;
    this.ver = -1; this.lastEdge = -9; this.srcSig = '';
  }
  Sim.prototype.st = function (c) { var s = this.S[c.id]; if (!s) s = this.S[c.id] = { ia: 0, ib: 0, vc: 0, on: 0, out: 0, q: 0, pin: 0, bt: 0, burnt: 0, I: 0, Vd: 0, P: 0, br: 0, sh: 0, ang: 0, ph: 0, src: 0 }; return s; };
  Sim.prototype.reset = function () { this.t = 0; this.S = {}; this.hist = {}; this.short = null; this.over = null; this.lastEdge = -9; this.V.fill(0); };
  Sim.prototype.lightAt = function (t) {
    var L = this.env.lightCycle; if (!L) return this.light;
    return wave(L, t) ? 1 : 0.02;
  };
  Sim.prototype.map = function () {
    if (this.ver === this.c.ver && this.idx) return;
    var used = {}, list = [], P = this.c.parts, i, c;
    var useN = function (n) { if (n != null && !(n in used)) { used[n] = list.length; list.push(n); } };
    for (i = 0; i < P.length; i++) { c = P[i]; useN(c.a); if (c.b != null) useN(c.b); if (c.c != null) useN(c.c); }
    // ground: rails if any, else the minus side of the first battery / square source
    var hasG = P.some(function (p) { return p.k === 'gnd'; });
    this.autoG = -1;
    if (!hasG) for (i = 0; i < P.length; i++) if (P[i].k === 'bat' || P[i].k === 'sq') { this.autoG = P[i].a; break; }
    this.idx = used; this.list = list; this.ver = this.c.ver;
  };
  Sim.prototype.srcState = function (t) { // values of every independent source (also used for edge grace)
    var P = this.c.parts, sig = '';
    for (var i = 0; i < P.length; i++) {
      var c = P[i], s = this.st(c);
      if (c.k === 'clk') s.src = wave(c, t);
      else if (c.k === 'inp') s.src = c.seq || c.p ? wave(c, t) : (c.on ? 1 : 0);
      else if (c.k === 'sw' && c.auto) s.src = wave(c, t);
      else if (c.k === 'sw') s.src = c.on ? 1 : 0;
      else if (c.k === 'btn') s.src = c.on ? 1 : 0;
      else if (c.k === 'sq') { if (c.sin) continue; s.src = wave(c, t); }
      else continue;
      sig += s.src;
    }
    var L = this.lightAt(t); sig += L > 0.5 ? 'L' : 'D';
    if (sig !== this.srcSig) { if (this.srcSig) this.lastEdge = t; this.srcSig = sig; }
    this.curLight = L;
  };
  Sim.prototype.solveOnce = function () {
    var P = this.c.parts, n = this.list.length, idx = this.idx, dt = this.dt, self = this;
    var A = this.A && this.A.length === n * n ? this.A : (this.A = new Float64Array(n * n)), z = this.z && this.z.length === n ? this.z : (this.z = new Float64Array(n));
    A.fill(0); z.fill(0);
    var gi = this.autoG >= 0 ? idx[this.autoG] : -1;
    var I = function (node) { var j = idx[node]; return j === gi ? -1 : j; };
    var G = function (a, b, g) {
      if (a >= 0) A[a * n + a] += g; if (b >= 0) A[b * n + b] += g;
      if (a >= 0 && b >= 0) { A[a * n + b] -= g; A[b * n + a] -= g; }
    };
    var J = function (a, i) { if (a >= 0) z[a] += i; };
    for (var j = 0; j < n; j++) if (j !== gi) A[j * n + j] += GMIN;
    for (var q = 0; q < P.length; q++) {
      var c = P[q], s = this.st(c), a = I(c.a), b = c.b != null ? I(c.b) : -1, g;
      switch (c.k) {
        case 'wire': case 'amm': G(a, b, GW); break;
        case 'res': G(a, b, 1 / (c.r || 1000)); break;
        case 'pot': G(a, b, 1 / Math.max(1, c.r == null ? 5000 : c.r)); break;
        case 'ldr': G(a, b, 1 / this.ldrR()); break;
        case 'sw': case 'btn': G(a, b, s.burnt ? GOFF : (s.src ? GW : GOFF)); break;
        case 'bulb': G(a, b, s.burnt ? GOFF : 1 / bulbR(c)); break;
        case 'motor': G(a, b, 1 / 25); break;
        case 'led': case 'diode':
          if (s.burnt || !s.on) { G(a, b, GOFF); break; }
          var vf = c.k === 'led' ? LEDV[c.col || 'red'] : 0.7, ron = c.k === 'led' ? 15 : 1;
          g = 1 / ron; G(a, b, g); J(a, g * vf); J(b, -g * vf); break;
        case 'cap':
          g = (c.c || 1e-3) / dt; G(a, b, g + 1e-7); J(a, g * s.vc); J(b, -g * s.vc); break;
        case 'bat': case 'sq':
          var V = c.k === 'bat' ? (c.v || 5) : sqV(c, s, this.t);
          g = 10; G(a, b, g); J(b, g * V); J(a, -g * V); break;
        case 'gnd': G(a, -1, GW); break;
        case 'vcc': g = 10; G(a, -1, g); J(a, g * (c.v || 5)); break;
        case 'inp': case 'clk': g = 1 / 20; G(a, -1, g); J(a, g * VL * s.src); break;
        case 'not': case 'tff': g = 1 / 20; G(b, -1, g + 1e-6); J(b, g * VL * s.out); break;
        case 'probe': break;
        default:
          if (GATE[c.k]) { var cc = I(c.c); g = 1 / 20; G(cc, -1, g); J(cc, g * VL * s.out); }
      }
    }
    // gaussian elimination with partial pivoting (ground row stays at 0)
    if (gi >= 0) { for (j = 0; j < n; j++) { A[gi * n + j] = 0; A[j * n + gi] = 0; } A[gi * n + gi] = 1; z[gi] = 0; }
    var x = gauss(A, z, n);
    var Vv = this.V; for (j = 0; j < n; j++) Vv[this.list[j]] = x[j];
    return x;
  };
  Sim.prototype.ldrR = function () { var L = this.curLight == null ? this.light : this.curLight; return 1000 * Math.pow(100, 1 - Math.max(0, Math.min(1, L))); };
  function sqV(c, s, t) { return c.sin ? (c.v || 5) * Math.sin(2 * Math.PI * t / (c.p || 1)) : (s.src ? 1 : -1) * (c.v || 5); }
  function bulbR(c) { var v = c.v || 5; return v * v / 0.5; }
  function gauss(A, z, n) {
    var x = new Float64Array(n), i, j, k;
    for (k = 0; k < n; k++) {
      var p = k, mx = Math.abs(A[k * n + k]);
      for (i = k + 1; i < n; i++) { var v = Math.abs(A[i * n + k]); if (v > mx) { mx = v; p = i; } }
      if (mx < 1e-18) continue;
      if (p !== k) { for (j = k; j < n; j++) { var t = A[k * n + j]; A[k * n + j] = A[p * n + j]; A[p * n + j] = t; } var tz = z[k]; z[k] = z[p]; z[p] = tz; }
      var d = A[k * n + k];
      for (i = k + 1; i < n; i++) {
        var f = A[i * n + k] / d; if (f === 0) continue;
        for (j = k; j < n; j++) A[i * n + j] -= f * A[k * n + j];
        z[i] -= f * z[k];
      }
    }
    for (i = n - 1; i >= 0; i--) {
      var s = z[i]; for (j = i + 1; j < n; j++) s -= A[i * n + j] * x[j];
      x[i] = Math.abs(A[i * n + i]) < 1e-18 ? 0 : s / A[i * n + i];
    }
    return x;
  }
  function hys(v, prev) { return v > 3.3 ? 1 : v < 1.7 ? 0 : (prev ? 1 : 0); } // schmitt inputs
  function logic(k, a, b) {
    switch (k) {
      case 'and': return a && b; case 'or': return a || b; case 'xor': return a !== b;
      case 'nand': return !(a && b); case 'nor': return !(a || b); case 'xnor': return a === b;
    }
    return false;
  }
  Sim.prototype.step = function (dt) {
    if (dt) this.dt = dt;
    this.map();
    this.srcState(this.t);
    var P = this.c.parts, V = this.V, i, c, s, it, pass;
    for (pass = 0; pass < 3; pass++) {
      for (it = 0; it < 40; it++) {
        this.solveOnce();
        var ch = false;
        for (i = 0; i < P.length; i++) {
          c = P[i]; s = this.st(c);
          if (c.k === 'led' || c.k === 'diode') {
            if (s.burnt) continue;
            var vf = c.k === 'led' ? LEDV[c.col || 'red'] : 0.7, ron = c.k === 'led' ? 15 : 1, vd = V[c.a] - V[c.b];
            if (s.on && (vd - vf) / ron < -1e-9 && it < 30) { s.on = 0; ch = true; }
            else if (!s.on && vd > vf + 1e-6 && it < 30) { s.on = 1; ch = true; }
          } else if (c.k === 'not') {
            s.ia = hys(V[c.a], s.ia);
            var o = s.ia ? 0 : 1; if (o !== s.out) { s.out = o; ch = true; break; }
          } else if (c.k === 'tff') {
            if (s.out !== s.q) { s.out = s.q; ch = true; break; }
          } else if (GATE[c.k]) {
            s.ia = hys(V[c.a], s.ia); s.ib = hys(V[c.b], s.ib);
            var o2 = logic(c.k, s.ia, s.ib) ? 1 : 0; if (o2 !== s.out) { s.out = o2; ch = true; break; }
          }
        }
        if (!ch) break;
      }
      var tg = false; // flip-flops toggle on a rising edge of their input
      for (i = 0; i < P.length; i++) {
        c = P[i]; if (c.k !== 'tff') continue; s = this.st(c);
        var inn = s.ia = hys(V[c.a], s.ia);
        if (inn && !s.pin) { s.q = 1 - s.q; tg = true; }
        s.pin = inn;
      }
      if (!tg) break;
    }
    this.post();
    this.t += this.dt;
  };
  Sim.prototype.post = function () {
    var P = this.c.parts, V = this.V, dt = this.dt, short = null, over = null;
    for (var i = 0; i < P.length; i++) {
      var c = P[i], s = this.st(c), va = V[c.a], vb = c.b != null ? V[c.b] : 0, vd = va - vb, I = 0;
      switch (c.k) {
        case 'wire': case 'amm': I = vd * GW; break;
        case 'res': I = vd / (c.r || 1000); break;
        case 'pot': I = vd / Math.max(1, c.r == null ? 5000 : c.r); break;
        case 'ldr': I = vd / this.ldrR(); break;
        case 'sw': case 'btn': I = s.src ? vd * GW : 0; break;
        case 'bulb': I = s.burnt ? 0 : vd / bulbR(c); break;
        case 'motor': I = vd / 25; break;
        case 'led': case 'diode':
          if (s.on && !s.burnt) { var vf = c.k === 'led' ? LEDV[c.col || 'red'] : 0.7; I = (vd - vf) / (c.k === 'led' ? 15 : 1); }
          break;
        case 'cap': I = (c.c || 1e-3) / dt * (vd - s.vc); s.vc = vd; break;
        case 'bat': case 'sq': var Vs = c.k === 'bat' ? (c.v || 5) : sqV(c, s, this.t); I = 10 * (Vs - (vb - va)); vd = vb - va; break;
        case 'vcc': I = 10 * ((c.v || 5) - va); vd = va; break;
        case 'gnd': I = -va * GW; vd = va; break;
        case 'inp': case 'clk': I = (VL * s.src - va) / 20; vd = va; break;
        case 'not': case 'tff': I = (VL * s.out - vb) / 20; vd = vb; break;
        case 'probe': vd = va; break;
        default: if (GATE[c.k]) { I = (VL * s.out - V[c.c]) / 20; vd = V[c.c]; }
      }
      s.I = I; s.Vd = vd; s.P = Math.abs(vd * I);
      if (c.k === 'bulb') { var pr = s.P / 0.5; s.br = s.burnt ? 0 : pr; if (pr > 2.6) s.bt += dt; else s.bt = Math.max(0, s.bt - dt); if (s.bt > 0.35) s.burnt = 1; }
      else if (c.k === 'led') { s.br = s.burnt ? 0 : Math.max(0, I) / 0.02; if (I > 0.045) s.bt += dt; else s.bt = Math.max(0, s.bt - dt); if (s.bt > 0.35) { s.burnt = 1; s.on = 0; } }
      else if (c.k === 'diode') { if (Math.abs(I) > 1.5) s.bt += dt; else s.bt = 0; if (s.bt > 0.4) { s.burnt = 1; s.on = 0; } }
      else if (c.k === 'motor') { s.br = Math.abs(I) / 0.2; s.ang += I * dt * 60; }
      if (c.k === 'bat' || c.k === 'vcc' || c.k === 'sq') {
        if (Math.abs(I) > 3) s.sh += dt; else s.sh = Math.max(0, s.sh - dt * 2);
        if (s.sh > 0.2) short = c;
      } else if (c.k === 'inp' || c.k === 'clk' || c.k === 'not' || c.k === 'tff' || GATE[c.k]) {
        if (Math.abs(I) > 0.08) s.sh += dt; else s.sh = Math.max(0, s.sh - dt * 2);
        if (s.sh > 0.25) over = c;
      }
      if (c.k === 'probe') {
        var h = this.hist[c.id]; if (!h) h = this.hist[c.id] = { v: new Float32Array(this.histN), n: 0 };
        h.v[h.n % this.histN] = va; h.n++;
      }
    }
    this.short = short; this.over = over;
  };
  Sim.prototype.probeV = function (id) { var c = this.c.byId(id); return c ? this.V[c.a] : 0; };
  /* recent history of a probe: last `sec` seconds, oldest first */
  Sim.prototype.recent = function (id, sec) {
    var h = this.hist[id]; if (!h) return [];
    var m = Math.min(h.n, Math.round(sec / this.dt), this.histN), out = new Array(m);
    for (var i = 0; i < m; i++) out[i] = h.v[(h.n - m + i) % this.histN];
    return out;
  };
  Sim.prototype.lit = function (c) {
    var s = this.st(c);
    if (s.burnt) return false;
    if (c.k === 'bulb') return s.br >= 0.2;
    if (c.k === 'led') return s.I >= 0.002;
    if (c.k === 'motor') return Math.abs(s.I) >= 0.04;
    return false;
  };

  /* ---------- judging goals ----------
     goal kinds: lit {c,min}, dark {c}, v {p,v,tol}, i {c,i,tol}, dv {p,q,tol}, band {p,lo,hi},
     bright {c,lo,hi}, match {p,tol} (follow the reference circuit), avg {p,v,tol,win}, swing {p,lo,hi,win} */
  function findPart(circ, g, nth) { // goal target: by id, or the nth part of a kind (and colour)
    if (g.c) return circ.byId(g.c);
    var n = 0;
    for (var i = 0; i < circ.parts.length; i++) { var p = circ.parts[i]; if (p.k === g.k && (!g.col || (p.col || 'red') === g.col)) { if (n === (nth || 0)) return p; n++; } }
    return null;
  }
  function Judge(level, sim, ref) {
    this.L = level; this.sim = sim; this.ref = ref; this.hold = 0; this.done = false; this.m = []; this.ok = []; this.win = {};
    this.need = level.hold || 3;
  }
  Judge.prototype.step = function () {
    var L = this.L, sim = this.sim, ref = this.ref, goals = L.goals || [], all = true, sumM = 0, self = this;
    var grace = sim.t - sim.lastEdge < 0.22;
    for (var i = 0; i < goals.length; i++) {
      var g = goals[i], ok = false, m = 0, c, v, e;
      switch (g.t) {
        case 'lit':
          if (g.n) { var cnt = 0, tot = 0; for (var q = 0; q < g.n + 6; q++) { c = findPart(sim.c, g, q); if (!c) break; var sq2 = sim.st(c), th2 = g.min || 0.2; if (!sq2.burnt && sim.lit(c) && sq2.br >= th2) cnt++; tot++; } ok = cnt >= g.n; m = Math.min(1, cnt / g.n); break; }
          c = findPart(sim.c, g); if (c) { var s = sim.st(c); var thr = g.min || (c.k === 'bulb' ? 0.2 : c.k === 'led' ? 0.1 : 0.2); var br = c.k === 'motor' ? Math.abs(s.I) / 0.2 : s.br; ok = !s.burnt && br >= thr && sim.lit(c); m = s.burnt ? 0 : Math.min(1, br / thr); } break;
        case 'dark': c = findPart(sim.c, g); if (c) { ok = !sim.lit(c) && !sim.st(c).burnt; m = ok ? 1 : 0; } break;
        case 'bright': c = findPart(sim.c, g); if (c) { v = sim.st(c).br; ok = v >= g.lo && v <= g.hi && !sim.st(c).burnt; m = ok ? 1 : Math.max(0, 1 - Math.min(Math.abs(v - g.lo), Math.abs(v - g.hi)) / 0.6); } break;
        case 'v': v = sim.probeV(g.p); e = Math.abs(v - g.v); ok = e <= g.tol; m = ok ? 1 : Math.max(0, 1 - (e - g.tol) / (Math.abs(g.v) * 0.6 + 0.6)); break;
        case 'i': c = findPart(sim.c, g); v = c ? Math.abs(sim.st(c).I) : 0; e = Math.abs(v - g.i); ok = e <= g.tol; m = ok ? 1 : Math.max(0, 1 - (e - g.tol) / (g.i * 0.8)); break;
        case 'dband': v = sim.probeV(g.p) - sim.probeV(g.q); ok = v >= g.lo && v <= g.hi; m = ok ? 1 : Math.max(0, 1 - Math.min(Math.abs(v - g.lo), Math.abs(v - g.hi)) / 2.5); break;
        case 'dv': e = Math.abs(sim.probeV(g.p) - sim.probeV(g.q)); ok = e <= g.tol; m = ok ? 1 : Math.max(0, 1 - (e - g.tol) / 2); break;
        case 'band': v = sim.probeV(g.p); ok = v >= g.lo && v <= g.hi; m = ok ? 1 : Math.max(0, 1 - Math.min(Math.abs(v - g.lo), Math.abs(v - g.hi)) / 2.5); break;
        case 'avg': {
          var arr = sim.recent(g.p, g.win || 2), sum = 0; for (var j = 0; j < arr.length; j++) sum += arr[j];
          v = arr.length ? sum / arr.length : 0; e = Math.abs(v - g.v);
          ok = arr.length >= (g.win || 2) / sim.dt * 0.95 && e <= g.tol; m = Math.max(0, 1 - Math.max(0, e - g.tol) / 2.5) * (ok || e > g.tol ? 1 : 0.9); break;
        }
        case 'swing': {
          var a2 = sim.recent(g.p, g.win || 2), lo = 99, hi = -99; for (var k = 0; k < a2.length; k++) { lo = Math.min(lo, a2[k]); hi = Math.max(hi, a2[k]); }
          ok = a2.length >= (g.win || 2) / sim.dt * 0.95 && lo <= g.lo && hi >= g.hi; m = ok ? 1 : Math.max(0, Math.min(1, (hi - lo) / Math.max(0.1, g.hi - g.lo))) * 0.9; break;
        }
        case 'mlit': {
          c = findPart(sim.c, g); var rc = ref ? findPart(ref.c, g) : null;
          var want = rc ? ref.lit(rc) : false; ok = !!c && !sim.st(c).burnt && sim.lit(c) === want;
          var w2 = self.win[i] || (self.win[i] = { good: 0, buf: [] });
          var ok2 = ok || grace; w2.buf.push(ok2 ? 1 : 0); w2.good += ok2 ? 1 : 0; if (w2.buf.length > 150) w2.good -= w2.buf.shift();
          m = w2.good / w2.buf.length; ok = g.soft ? (w2.buf.length >= 120 && m >= 0.9) : ok2; break;
        }
        case 'per': { // average period of the last rising edges
          var a3 = sim.recent(g.p, 9), ed = [];
          for (var u = 1; u < a3.length; u++) if (a3[u - 1] <= VTH && a3[u] > VTH) ed.push(u * sim.dt);
          if (ed.length >= 3) { v = (ed[ed.length - 1] - ed[0]) / (ed.length - 1); e = Math.abs(v - g.v); ok = e <= g.tol; m = ok ? 1 : Math.max(0, 1 - (e - g.tol) / g.v); }
          else { ok = false; m = ed.length * 0.2; v = 0; }
          self.perV = self.perV || {}; self.perV[i] = v; break;
        }
        case 'match': {
          v = sim.probeV(g.p); var rv = ref ? ref.probeV(g.p) : 0;
          if (g.tol) ok = Math.abs(v - rv) <= g.tol; else ok = (v > VTH) === (rv > VTH) && (Math.abs(v - VL / 2) > 0.8);
          var w = self.win[i] || (self.win[i] = { n: 0, good: 0, buf: [] });
          var okk = ok || grace; w.buf.push(okk ? 1 : 0); w.good += okk ? 1 : 0; if (w.buf.length > 150) w.good -= w.buf.shift();
          m = w.good / w.buf.length; ok = g.soft ? (w.buf.length >= 120 && m >= 0.9) : okk; break;
        }
      }
      this.ok[i] = ok; this.m[i] = m; all = all && ok; sumM += m;
    }
    if (sim.short || sim.over) all = false;
    this.meter = goals.length ? (all ? 1 : Math.min(0.99, sumM / goals.length)) : 0;
    if (sim.short || sim.over) this.meter = Math.min(this.meter, 0.1);
    if (all) this.hold += sim.dt; else this.hold = 0;
    if (this.hold >= this.need) this.done = true;
    return all;
  };

  /* ---------- levels ---------- */
  function cycleOf(parts) { // longest repeating period of the timed sources
    var m = 0;
    parts.forEach(function (c) {
      if ((c.k === 'clk' || c.k === 'sq' || (c.k === 'sw' && c.auto) || (c.k === 'inp' && (c.p || c.seq)))) m = Math.max(m, (c.p || 1) * (c.seq ? c.seq.length : 1));
    });
    return m;
  }
  /* builds the playable pieces of a level description */
  function build(L) {
    var W = L.w, H = L.h, circ = new Circuit(W, H);
    (L.block || []).forEach(function (p) { circ.blocked[p[1] * W + p[0]] = 1; });
    var fixed = [], pre = [], sol = [];
    (L.fix || []).forEach(function (s) { parse(s, W).forEach(function (c) { c.fixed = 1; fixed.push(c); }); });
    (L.pre || []).forEach(function (s) { parse(s, W).forEach(function (c) { c.pre = 1; pre.push(c); }); });
    (L.sol || []).forEach(function (s) { parse(s, W).forEach(function (c) { sol.push(c); }); });
    fixed.forEach(function (c) { circ.add(c); });
    pre.forEach(function (c) { circ.add(c); });
    // tray: what the answer needs + decoys
    var tray = {}, order = [];
    var addT = function (c, n) { var key = trayKey(c); if (!(key in tray)) { tray[key] = 0; order.push(key); } tray[key] += n; };
    sol.forEach(function (c) { if (c.k !== 'wire') addT(c, 1); });
    (L.extra || []).forEach(function (s) { var k = s.split(' ')[0]; if (!/\d,\d/.test(s)) { var t = s.split(' '); t.splice(1, 0, GATE[k] ? '0,0' : NODE[k] ? '0,0' : '0,0 1,0'); s = t.join(' '); } parse(s, W).forEach(function (c) { addT(c, 1); }); });
    pre.forEach(function (c) { if (c.k !== 'wire') { /* a removable part returns to the tray */ } });
    var del = L.del || [];
    var wires = sol.filter(function (c) { return c.k === 'wire'; }).length;
    var par = sol.reduce(function (a, c) { return a + (COST[c.k] || 1); }, 0) + del.length * 0;
    var hold = L.hold || Math.max(3, cycleOf(fixed.concat(sol)) + 0.6);
    return { circ: circ, fixed: fixed, pre: pre, sol: sol, tray: tray, order: order, par: par, wires: wires, hold: hold, del: del,
      wireLimit: L.wl == null ? -1 : L.wl };
  }
  /* reference circuit = fixed + pre − del + answer (for the scope target and hints) */
  function refCircuit(L, B) {
    var c = new Circuit(L.w, L.h); c.blocked = Object.assign({}, B.circ.blocked);
    var del = {}; (B.del || []).forEach(function (id) { del[id] = 1; });
    B.fixed.concat(B.pre).forEach(function (p) { if (!del[p.id]) c.add(Object.assign({}, p)); });
    B.sol.forEach(function (p, i) { var q = Object.assign({}, p); q.id = q.id || ('s' + i); c.add(q); });
    (L.act || []).forEach(function (a) { applyAct(c, a); });
    return c;
  }
  function applyAct(c, a) { // "on S1" | "off S1" | "set P1 470"
    var t = a.split(' '), p = c.byId(t[1]); if (!p) return;
    if (t[0] === 'on') p.on = 1; else if (t[0] === 'off') p.on = 0; else if (t[0] === 'set') p.r = num(t[2]);
  }

  return { VL: VL, VTH: VTH, LEDV: LEDV, EDGE: EDGE, NODE: NODE, GATE: GATE, DIRECTED: DIRECTED, COST: COST, E12: E12,
    parse: parse, num: num, fmtR: fmtR, fmtC: fmtC, trayKey: trayKey, fromKey: fromKey, Circuit: Circuit, Sim: Sim, Judge: Judge,
    findPart: findPart, hys: hys, build: build, refCircuit: refCircuit, applyAct: applyAct, wave: wave, cycleOf: cycleOf, bulbR: bulbR };
})();
if (typeof module !== 'undefined') module.exports = TYCore;
