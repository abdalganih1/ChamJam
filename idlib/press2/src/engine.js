/* ===== «تروس» mechanics engine (pure, runs in browser and node) =====
   Units: board positions in half-units (u). A gear with T teeth has pitch radius T/4 u
   (module 0.5 u), so two gears mesh when their centre distance equals (T1+T2)/4.
   Pulleys have radius r u and sit on layer 2; gears sit on layer 0 (back) or 1 (front).
   Speeds are signed rpm, + = clockwise on screen. */
var GE = (function () {
  var SIZES = [8, 12, 16, 20, 24, 32, 40];
  var PSIZES = [2, 3, 4, 6];
  var ADD = 0.5, EPS = 1e-6, ETA_G = 0.97, ETA_B = 0.95;
  function R(T) { return T / 4; }
  function outerR(it) { return it.t === 'g' ? R(it.T) + ADD : it.r + 0.35; }
  function pitchR(it) { return it.t === 'g' ? R(it.T) : it.r; }
  function key(p, l) { return p * 3 + l; }
  function dist(a, b) { var dx = a[0] - b[0], dy = a[1] - b[1]; return Math.sqrt(dx * dx + dy * dy); }

  /* level normalisation: pegs [x,y,kind] -> {x,y,k} */
  function prep(L) {
    if (L._p) return L;
    L.pegs = L.pegs.map(function (p, i) { return { i: i, x: p[0], y: p[1], k: p[2] || 'p' }; });
    L.motorPeg = L.pegs.findIndex(function (p) { return p.k === 'm'; });
    L.motor = Object.assign({ rpm: 60, tq: 20, dir: 1 }, L.motor || {});
    L.outs = (L.outs || []).map(function (o) { return Object.assign({ kind: 'dial', goal: {} }, o); });
    L.layers = L.layers || 1;
    L.walls = L.walls || [];
    L.pre = L.pre || [];
    L.belts = L.belts || 0;
    L._p = true; return L;
  }
  /* new empty state with the fixed (pre-placed) items */
  function fresh(L) {
    prep(L);
    var S = { items: {}, belts: [] };
    L.pre.forEach(function (q) { S.items[key(q[0], q[1])] = q[2] > 0 ? { t: 'g', T: q[2], lock: 1 } : { t: 'p', r: -q[2], lock: 1 }; });
    return S;
  }
  function clone(S) { var it = {}; for (var k in S.items) it[k] = Object.assign({}, S.items[k]); return { items: it, belts: S.belts.map(function (b) { return b.slice(); }) }; }
  function invLeft(L, S, it) {
    var used = 0, k, x;
    for (k in S.items) { x = S.items[k]; if (x.lock) continue; if (x.t === it.t && (it.t === 'g' ? x.T === it.T : x.r === it.r)) used++; }
    var inv = it.t === 'g' ? L.inv : L.pul;
    if (!inv) return 0;
    var n = inv[it.t === 'g' ? it.T : it.r];
    if (n == null) return 0;
    if (n < 0) return Infinity;
    return n - used;
  }
  function pegPos(L, p) { var q = L.pegs[p]; return [q.x, q.y]; }

  /* can item go on (peg,layer)? returns null or a reason {why, other} */
  function check(L, S, p, l, it) {
    var P = pegPos(L, p), ro = outerR(it), i, q, k, x;
    if (L.pegs[p].k === 'z') return { why: 'zero' };
    if (S.items[key(p, l)]) return { why: 'busy' };
    if (L.blk && L.blk.some(function (b) { return b[0] === p && b[1] === l; })) return { why: 'blk' };
    if (it.t === 'p' && l !== 2) return { why: 'layer' };
    if (it.t === 'g' && l > L.layers - 1) return { why: 'layer' };
    if (P[0] - ro < -0.01 || P[1] - ro < -0.01 || P[0] + ro > L.w + 0.01 || P[1] + ro > L.h + 0.01) return { why: 'edge' };
    for (i = 0; i < L.walls.length; i++) {
      var w = L.walls[i], cx = Math.max(w[0], Math.min(P[0], w[0] + w[2])), cy = Math.max(w[1], Math.min(P[1], w[1] + w[3]));
      if ((cx - P[0]) * (cx - P[0]) + (cy - P[1]) * (cy - P[1]) < ro * ro - 0.01) return { why: 'wall', wall: i };
    }
    for (i = 0; i < L.pegs.length; i++) {
      if (i === p) continue; q = L.pegs[i];
      if (dist(P, [q.x, q.y]) < ro + 0.3) return { why: 'axle', other: i };
    }
    // the other way round: an existing item covering this axle
    for (k in S.items) {
      var op = Math.floor(k / 3); if (op === p) continue; x = S.items[k];
      if (dist(P, pegPos(L, op)) < outerR(x) + 0.3) return { why: 'axle2', other: op, ol: k % 3 };
    }
    for (k in S.items) {
      var opg = Math.floor(k / 3), ol = k % 3; if (ol !== l || opg === p) continue; x = S.items[k];
      var d = dist(P, pegPos(L, opg));
      if (it.t === 'g' && x.t === 'g') {
        if (Math.abs(d - R(it.T) - R(x.T)) < EPS) continue; // meshes
        if (d < ro + outerR(x) - 0.05) return { why: 'teeth', other: opg, ol: ol, need: d };
      } else if (d < ro + outerR(x)) return { why: 'overlap', other: opg, ol: ol };
    }
    return null;
  }
  function meshes(L, S) {
    var out = [], ks = Object.keys(S.items).map(Number), i, j;
    for (i = 0; i < ks.length; i++) for (j = i + 1; j < ks.length; j++) {
      var a = ks[i], b = ks[j], la = a % 3, lb = b % 3, pa = Math.floor(a / 3), pb = Math.floor(b / 3);
      if (la !== lb || pa === pb) continue; var A = S.items[a], B = S.items[b];
      if (A.t !== 'g' || B.t !== 'g') continue;
      if (Math.abs(dist(pegPos(L, pa), pegPos(L, pb)) - R(A.T) - R(B.T)) < EPS) out.push([a, b]);
    }
    return out;
  }
  /* kinematics: ratio of every peg to the motor (signed), jam detection */
  function kin(L, S) {
    prep(L);
    var adj = {}, k, ms = meshes(L, S);
    function add(a, b, f, kind) { (adj[a] = adj[a] || []).push([b, f, kind]); }
    var items = S.items, byPeg = {};
    for (k in items) { var p = Math.floor(k / 3); (byPeg[p] = byPeg[p] || []).push(+k); }
    for (p in byPeg) { var arr = byPeg[p]; for (var i = 1; i < arr.length; i++) { add(arr[0], arr[i], 1, 's'); add(arr[i], arr[0], 1, 's'); } }
    ms.forEach(function (m) { var A = items[m[0]], B = items[m[1]]; add(m[0], m[1], -A.T / B.T, 'g'); add(m[1], m[0], -B.T / A.T, 'g'); });
    S.belts.forEach(function (b) {
      var ka = key(b[0], 2), kb = key(b[1], 2), A = items[ka], B = items[kb]; if (!A || !B) return;
      var s = b[2] ? -1 : 1; add(ka, kb, s * A.r / B.r, 'b'); add(kb, ka, s * B.r / A.r, 'b');
    });
    var ratio = {}, eta = {}, from = {}, fk = {}, order = [], jam = null, q = [];
    var mp = L.motorPeg; (byPeg[mp] || []).forEach(function (r) { ratio[r] = 1; eta[r] = 1; q.push(r); order.push(r); });
    while (q.length) {
      var a = q.shift();
      (adj[a] || []).forEach(function (e) {
        var b = e[0], v = ratio[a] * e[1];
        if (ratio[b] == null) { ratio[b] = v; eta[b] = eta[a] * (e[2] === 'g' ? ETA_G : e[2] === 'b' ? ETA_B : 1); from[b] = a; fk[b] = e[2]; q.push(b); order.push(b); }
        else if (Math.abs(ratio[b] - v) > 1e-9 * Math.max(1, Math.abs(v))) jam = jam || [a, b];
      });
    }
    var peg = {}, pe = {};
    for (k in ratio) { var pp = Math.floor(k / 3); if (peg[pp] == null) { peg[pp] = ratio[k]; pe[pp] = eta[k]; } }
    return { ring: ratio, peg: peg, eta: pe, jam: jam, from: from, fk: fk, order: order, meshes: ms };
  }
  function loadOf(o) {
    var g = o.goal || {};
    if (o.kind === 'winch') return (g.m || 1) * 9.8 * (o.drum || 1); // N·cm, drum radius cm
    return o.load || 0;
  }
  /* steady-state physics: motor speed under load, every peg's rpm and torque */
  function steady(L, S) {
    var K = kin(L, S), M = L.motor, need = 0;
    var res = { K: K, jam: !!K.jam, stall: false, motorRpm: 0, rpm: {}, tq: {}, load: 0 };
    if (K.jam) { res.stall = true; return res; }
    L.outs.forEach(function (o) { var r = K.peg[o.p]; if (r == null) return; need += loadOf(o) * Math.abs(r) / (K.eta[o.p] || 1); });
    res.load = need;
    var f = 1 - need / M.tq;
    if (f <= 0.02) { res.stall = true; f = 0; }
    var wm = M.rpm * f * M.dir;
    res.motorRpm = wm;
    var tm = need; // torque at motor shaft
    for (var p in K.peg) { res.rpm[p] = wm * K.peg[p]; res.tq[p] = Math.abs(K.peg[p]) > 1e-9 ? M.tq / Math.abs(K.peg[p]) * K.eta[p] : 0; } // max torque the axle can deliver
    res.motorTq = tm;
    return res;
  }
  /* evaluate goals on a steady state */
  function judge(L, S, st) {
    st = st || steady(L, S);
    var all = true, rows = L.outs.map(function (o) {
      var g = o.goal, r = st.rpm[o.p], ok = true, val = r == null ? 0 : r, msg = '';
      if (r == null || st.stall) ok = false;
      else if (o.kind === 'winch') {
        var v = Math.abs(r) / 60 * 2 * Math.PI * (o.drum || 1); // cm/s
        var t = (g.h || 60) / Math.max(v, 1e-9);
        if (g.dir && Math.sign(r) !== g.dir) ok = false;
        if (g.t && t > g.t) ok = false;
        if (v < 0.05) ok = false;
        val = t;
      } else {
        if (g.dir && Math.sign(r) !== g.dir) ok = false;
        if (g.rpm && (Math.abs(r) < g.rpm[0] - 1e-6 || Math.abs(r) > g.rpm[1] + 1e-6)) ok = false;
        if (g.min && Math.abs(r) < g.min - 1e-6) ok = false;
        if (Math.abs(r) < 1e-6) ok = false;
      }
      all = all && ok; return { o: o, ok: ok, val: val };
    });
    return { pass: all && !st.jam, rows: rows, st: st };
  }
  function countItems(S) { var n = 0; for (var k in S.items) if (!S.items[k].lock) n++; return n + S.belts.length; }

  /* ---------- gear meshing phase (visual) ---------- */
  // child angle so a tooth of the parent sits in a gap of the child along the line of centres
  function meshAngle(thP, Tp, Tc, alpha) { return alpha + Math.PI - (-(alpha - thP) * Tp + Math.PI) / Tc; }

  return { SIZES: SIZES, PSIZES: PSIZES, R: R, ADD: ADD, outerR: outerR, pitchR: pitchR, key: key, dist: dist, prep: prep, fresh: fresh, clone: clone,
    invLeft: invLeft, check: check, kin: kin, steady: steady, judge: judge, meshes: meshes, countItems: countItems, loadOf: loadOf, meshAngle: meshAngle, pegPos: pegPos };
})();
if (typeof module !== 'undefined') module.exports = GE;
