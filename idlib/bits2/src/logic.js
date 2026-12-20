// ===== «مدينة البتّات» — logic engine (BL) =====
// Values are integers: 1-bit pins hold 0/1, bus pins hold 0..15.
// Simulation: Gauss-Seidel settle (deterministic, handles feedback loops like latches),
// then synchronous rising-edge processing for clocked parts (all sample together).
const BL = (function () {
  const P = {};
  function def(id, o) {
    o.id = id;
    o.ins = (o.ins || []).map(x => typeof x === 'string' ? [x, 1] : x);
    o.outs = (o.outs || []).map(x => typeof x === 'string' ? [x, 1] : x);
    if (!o.fw) {
      const n = Math.max(o.ins.length, o.outs.length);
      o.fw = o.gate ? 2 : 3; o.fd = o.gate ? 2 : Math.max(2, n);
    }
    P[id] = o;
  }
  const b = v => v ? 1 : 0;
  // --- basic gates
  def('NOT', { gate: 1, ins: ['A'], outs: ['Y'], f: a => [a[0] ^ 1] });
  def('AND', { gate: 1, ins: ['A', 'B'], outs: ['Y'], f: a => [a[0] & a[1]] });
  def('OR', { gate: 1, ins: ['A', 'B'], outs: ['Y'], f: a => [a[0] | a[1]] });
  def('NAND', { gate: 1, ins: ['A', 'B'], outs: ['Y'], f: a => [(a[0] & a[1]) ^ 1] });
  def('NOR', { gate: 1, ins: ['A', 'B'], outs: ['Y'], f: a => [(a[0] | a[1]) ^ 1] });
  def('XOR', { gate: 1, ins: ['A', 'B'], outs: ['Y'], f: a => [a[0] ^ a[1]] });
  def('XNOR', { gate: 1, ins: ['A', 'B'], outs: ['Y'], f: a => [(a[0] ^ a[1]) ^ 1] });
  def('ONE', { ins: [], outs: ['1'], fw: 1, fd: 1, free: 1, f: () => [1] });
  // --- combinational chips
  def('HA', { ins: ['A', 'B'], outs: ['S', 'C'], f: a => [a[0] ^ a[1], a[0] & a[1]] });
  def('FA', { ins: ['A', 'B', 'Cin'], outs: ['S', 'Cout'], f: a => { const s = a[0] + a[1] + a[2]; return [s & 1, s >> 1]; } });
  def('MUX', { ins: ['A', 'B', 'S'], outs: ['Y'], f: a => [a[2] ? a[1] : a[0]] });
  def('DEC', { ins: ['A1', 'A0'], outs: ['Y0', 'Y1', 'Y2', 'Y3'], f: a => { const v = a[0] * 2 + a[1]; return [0, 1, 2, 3].map(i => b(i === v)); } });
  def('SPLIT', { ins: [['X', 4]], outs: ['b3', 'b2', 'b1', 'b0'], fw: 1, fd: 4, f: a => [a[0] >> 3 & 1, a[0] >> 2 & 1, a[0] >> 1 & 1, a[0] & 1] });
  def('JOIN', { ins: ['b3', 'b2', 'b1', 'b0'], outs: [['X', 4]], fw: 1, fd: 4, f: a => [a[0] << 3 | a[1] << 2 | a[2] << 1 | a[3]] });
  def('ADD4', { ins: [['A', 4], ['B', 4], 'Cin'], outs: [['S', 4], 'C'], f: a => { const s = a[0] + a[1] + a[2]; return [s & 15, s >> 4 & 1]; } });
  def('SUB4', { ins: [['A', 4], ['B', 4]], outs: [['A−B', 4]], f: a => [(a[0] - a[1]) & 15] });
  def('INC4', { ins: [['A', 4]], outs: [['A+1', 4]], f: a => [(a[0] + 1) & 15] });
  def('AND4', { ins: [['A', 4], ['B', 4]], outs: [['Y', 4]], f: a => [a[0] & a[1]] });
  def('OR4', { ins: [['A', 4], ['B', 4]], outs: [['Y', 4]], f: a => [a[0] | a[1]] });
  def('MUX4', { ins: [['A', 4], ['B', 4], 'S'], outs: [['Y', 4]], f: a => [a[2] ? a[1] : a[0]] });
  def('ALU', { ins: [['A', 4], ['B', 4], 'O1', 'O0'], outs: [['Y', 4]], fd: 4, f: a => { const o = a[2] * 2 + a[3]; return [[(a[0] + a[1]) & 15, (a[0] - a[1]) & 15, a[0] & a[1], a[0] | a[1]][o]]; } });
  def('CTRL', { ins: ['OP1', 'OP0'], outs: ['LDA', 'SEL', 'OUT', 'JMP'], f: a => { const o = a[0] * 2 + a[1]; return [b(o < 2), b(o === 1), b(o === 2), b(o === 3)]; } });
  def('ROM', { ins: [['ADR', 4]], outs: ['OP1', 'OP0', ['N', 4]], f: (a, g) => { const w = (g.prog && g.prog[a[0]]) || [0, 0]; return [w[0] >> 1 & 1, w[0] & 1, w[1] & 15]; } });
  // --- memory (state in g.st)
  def('DLAT', { ins: ['D', 'E'], outs: ['Q'], f: (a, g) => { if (a[1]) g.st = a[0]; return [g.st]; } });
  def('DFF', { ins: ['D', 'CLK'], outs: ['Q'], clk: 1, next: a => a[0], f: (a, g) => [g.st] });
  def('CNT2', { ins: ['CLK'], outs: ['Q1', 'Q0'], clk: 0, next: (a, g) => (g.st + 1) & 3, f: (a, g) => [g.st >> 1, g.st & 1] });
  def('DFF4', { ins: [['D', 4], 'CLK'], outs: [['Q', 4]], clk: 1, next: a => a[0], f: (a, g) => [g.st] });
  def('REG4', { ins: [['D', 4], 'LD', 'CLK'], outs: [['Q', 4]], clk: 2, next: (a, g) => a[1] ? a[0] : g.st, f: (a, g) => [g.st] });
  def('PC', { ins: [['ADR', 4], 'JMP', 'CLK'], outs: [['PC', 4]], clk: 2, next: (a, g) => a[1] ? a[0] : (g.st + 1) & 15, f: (a, g) => [g.st] });

  // ---- circuit helpers -------------------------------------------------
  // comp: {id, t, x, z, w(IN/OUT width), ins:[{c,o}|null], out:[], st, pc, key(level io id), prog}
  function pinCount(g) {
    if (g.t === 'IN') return [0, 1];
    if (g.t === 'OUT') return [1, 0];
    const p = P[g.t]; return [p.ins.length, p.outs.length];
  }
  function inWidth(g, i) { if (g.t === 'OUT') return g.w || 1; return P[g.t].ins[i][1]; }
  function outWidth(g, o) { if (g.t === 'IN') return g.w || 1; return P[g.t].outs[o][1]; }
  function foot(g) { // footprint in grid cells
    if (g.t === 'IN' || g.t === 'OUT') return [2, g.d || 2];
    const p = P[g.t]; return [p.fw, p.fd];
  }
  function mk(C, t, x, z, extra) {
    const g = Object.assign({ id: C.nid++, t, x, z, st: 0, pc: 0 }, extra || {});
    const [ni, no] = pinCount(g);
    g.ins = new Array(ni).fill(null); g.out = new Array(no).fill(0);
    C.comps.push(g); C.byId[g.id] = g; return g;
  }
  function newCircuit() { return { comps: [], byId: {}, nid: 1 }; }
  function inVal(C, g, i) { const s = g.ins[i]; if (!s) return 0; const h = C.byId[s.c]; return h ? h.out[s.o] : 0; }
  function settle(C) {
    const L = C.comps;
    for (let it = 0; it < 80; it++) {
      let ch = false;
      for (let k = 0; k < L.length; k++) {
        const g = L[k];
        if (g.t === 'IN') continue;
        if (g.t === 'OUT') { const v = inVal(C, g, 0); if (g.v !== v) { g.v = v; ch = true; } continue; }
        const p = P[g.t], a = new Array(g.ins.length);
        for (let i = 0; i < a.length; i++) a[i] = inVal(C, g, i);
        const o = p.f(a, g);
        for (let j = 0; j < o.length; j++) if (g.out[j] !== o[j]) { g.out[j] = o[j]; ch = true; }
      }
      if (!ch) return true;
    }
    return false;
  }
  function step(C) {
    let ok = settle(C);
    for (let k = 0; k < 10; k++) {
      const upd = [];
      for (const g of C.comps) {
        const p = P[g.t]; if (!p || p.clk == null) continue;
        const clk = inVal(C, g, p.clk);
        if (clk && !g.pc) {
          const a = g.ins.map((_, i) => inVal(C, g, i));
          upd.push([g, p.next(a, g)]);
        }
        g.pc = clk;
      }
      if (!upd.length) break;
      let ch = false;
      for (const [g, s] of upd) if (g.st !== s) { g.st = s; ch = true; }
      if (!ch) break;
      ok = settle(C) && ok;
    }
    return ok;
  }
  function reset(C) { for (const g of C.comps) { g.st = 0; g.pc = 0; g.out.fill(0); g.v = 0; } }
  function clone(C) { return JSON.parse(JSON.stringify(C)); }
  function relink(C) { C.byId = {}; for (const g of C.comps) C.byId[g.id] = g; return C; }

  // ---- levels: tests -------------------------------------------------
  function ioComps(C, L) {
    const ins = L.ins.map(d => C.comps.find(g => g.t === 'IN' && g.key === d.id));
    const outs = L.outs.map(d => C.comps.find(g => g.t === 'OUT' && g.key === d.id));
    return { ins, outs };
  }
  function combos(L) { // all input combinations (first input = MSB)
    const ws = L.ins.map(d => d.w || 1), tot = ws.reduce((s, w) => s + w, 0), rows = [];
    for (let n = 0; n < (1 << tot); n++) {
      let r = n, v = []; for (let i = ws.length - 1; i >= 0; i--) { v[i] = r & ((1 << ws[i]) - 1); r >>= ws[i]; }
      rows.push(v);
    }
    return rows;
  }
  // rows: [{in:[..], p:bool(pulse clk), out:[..]|null}]
  function tests(L) {
    if (L._tests) return L._tests;
    let rows;
    if (L.seq) {
      const st = { s: 0 }; rows = [];
      if (L.model) L.model(st, null);
      for (const r of L.seq) { const row = { in: r.slice ? r.slice() : r.in, p: !!L.pulse }; row.out = L.model(st, row.in); rows.push(row); }
    } else {
      rows = combos(L).map(v => ({ in: v, out: L.f.apply(null, v) }));
    }
    L._tests = rows; return rows;
  }
  // which rows to show in the table (all if small)
  function shownRows(L) {
    const T = tests(L);
    if (L.show) return L.show.map(i => T[i]);
    if (T.length <= 16) return T;
    const out = [], st = T.length / 12; for (let i = 0; i < 12; i++) out.push(T[Math.floor(i * st + (i * 7) % Math.max(1, Math.floor(st)))]);
    return out;
  }
  function applyRow(C, io, L, row) {
    const clkI = L.ins.findIndex(d => d.k === 'clk');
    row.in.forEach((v, i) => { if (io.ins[i]) io.ins[i].out[0] = v; });
    if (row.p && clkI >= 0) {
      const c = io.ins[clkI]; c.out[0] = 0; let ok = step(C); c.out[0] = 1; ok = step(C) && ok; return ok;
    }
    return step(C);
  }
  function readOuts(C, io) { return io.outs.map(g => g ? (settle(C), g.v || 0) : 0); }
  function run(C0, L) { // headless full check; returns {pass, fails, osc, results}
    const C = relink(clone(C0)); reset(C);
    const io = ioComps(C, L), T = tests(L); let fails = 0, osc = false; const res = [];
    for (const row of T) {
      const ok = applyRow(C, io, L, row); if (!ok) osc = true;
      const got = io.outs.map(g => g ? g.v || 0 : 0);
      const good = row.out.every((e, i) => e == null || e === got[i]);
      if (!good) fails++; res.push({ got, ok: good });
    }
    return { pass: fails === 0 && !osc, fails, osc, results: res };
  }
  // program levels: run the CPU with a ROM program, record the sequence of output changes
  function runProg(C0, L, prog, maxPulses) {
    const C = relink(clone(C0)); reset(C);
    C.comps.forEach(g => { if (g.t === 'ROM') g.prog = prog; });
    const io = ioComps(C, L), clk = io.ins[0], out = io.outs[0], pcG = C.comps.find(g => g.t === 'PC');
    const seq = [], used = new Set(); let last = 0, osc = false;
    settle(C);
    for (let k = 0; k < (maxPulses || 90) && seq.length < L.target.length; k++) {
      used.add(pcG ? pcG.st : k);
      clk.out[0] = 0; if (!step(C)) osc = true; clk.out[0] = 1; if (!step(C)) osc = true;
      const v = out ? out.v || 0 : 0; if (v !== last) seq.push(v); last = v;
    }
    const pass = !osc && seq.length >= L.target.length && L.target.every((t, i) => seq[i] === t);
    return { seq, used: used.size, pass };
  }
  function countParts(C) {
    const n = {}; let tot = 0;
    for (const g of C.comps) { if (g.t === 'IN' || g.t === 'OUT') continue; n[g.t] = (n[g.t] || 0) + 1; if (!P[g.t].free) tot++; }
    return { n, tot };
  }

  // ---- reference solution DSL -> circuit, + auto layout ---------------
  // "n=NOT a; g=AND n b; y=g; z=fa.1"
  function parseSol(L) {
    const gates = [], outs = {};
    const ioIds = new Set(L.ins.map(d => d.id)), outIds = new Set(L.outs.map(d => d.id));
    for (let line of L.sol.split(';')) {
      line = line.trim(); if (!line) continue;
      const m = line.match(/^(\w+)\s*=\s*(.+)$/); if (!m) throw new Error('bad sol ' + line);
      const lhs = m[1], rhs = m[2].trim().split(/\s+/);
      if (outIds.has(lhs) && rhs.length === 1 && !P[rhs[0]]) { outs[lhs] = rhs[0]; continue; }
      if (!P[rhs[0]]) throw new Error('unknown part ' + rhs[0] + ' in ' + L.id);
      gates.push({ id: lhs, t: rhs[0], args: rhs.slice(1) });
    }
    return { gates, outs, ioIds };
  }
  function ref(tok) { const [a, b] = tok.split('.'); return { n: a, o: b ? +b : 0 }; }
  function layout(L) {
    const S = parseSol(L), gm = {}; S.gates.forEach(g => gm[g.id] = g);
    // depth (longest path from inputs), ignoring back edges
    const depth = {}, vis = {};
    function dep(id) {
      if (S.ioIds.has(id) || !gm[id]) return 0;
      if (depth[id] != null) return depth[id];
      if (vis[id]) return 0; vis[id] = 1;
      let d = 0; for (const a of gm[id].args) { if (a === '-') continue; d = Math.max(d, dep(ref(a).n)); }
      vis[id] = 0; return (depth[id] = d + 1);
    }
    S.gates.forEach(g => dep(g.id));
    const cols = []; S.gates.forEach(g => { const d = depth[g.id] || 1; (cols[d] = cols[d] || []).push(g); });
    const pos = {}, zc = {};
    const insW = L.ins.map(d => 2);
    // inputs
    let z = 1; L.ins.forEach((d, i) => { pos[d.id] = { x: 0, z }; zc[d.id] = z + 1; z += 3; });
    let x = 4, maxZ = z;
    for (let d = 1; d < cols.length; d++) {
      const col = cols[d]; if (!col) continue;
      col.forEach(g => {
        const zs = g.args.filter(a => a !== '-').map(a => zc[ref(a).n]).filter(v => v != null);
        g._bz = zs.length ? zs.reduce((s, v) => s + v, 0) / zs.length : 0;
      });
      col.sort((p, q) => p._bz - q._bz);
      let w = 0, zz = 1;
      col.forEach(g => {
        const p = P[g.t]; w = Math.max(w, p.fw);
        const want = Math.round(g._bz - p.fd / 2);
        const gz = Math.max(zz, want); pos[g.id] = { x, z: gz }; zc[g.id] = gz + p.fd / 2; zz = gz + p.fd + 1;
      });
      maxZ = Math.max(maxZ, zz);
      x += w + 2;
    }
    const ox = x + 1;
    const os = L.compact ? 2 : 3;
    z = 1; L.outs.forEach(d => { const src = S.outs[d.id]; let want = src && !L.compact ? zc[ref(src).n] - 1 : z; want = Math.max(z, Math.round(want || z)); pos[d.id] = { x: ox, z: want }; z = want + os; });
    maxZ = Math.max(maxZ, z);
    return { S, pos, W: ox + 2, H: maxZ + 0 };
  }
  function boardFor(L) { // board size + io positions (spaced evenly, independent of solution)
    const lay = layout(L);
    const ioH = Math.max(L.ins.length * 3, L.outs.length * (L.compact ? 2 : 3)) + 1;
    const H = Math.max(lay.H, ioH, 6) + 1;
    const W = Math.max(lay.W + 3, 10);
    const io = {};
    const spread = (list, x, dd) => { const n = list.length, gap = (H - n * dd) / (n + 1); list.forEach((d, i) => io[d.id] = { x, z: Math.round(gap + i * (dd + gap)) }); };
    spread(L.ins, 0, 2); spread(L.outs, W - 2, L.compact ? 1 : 2);
    return { W, H, io, lay };
  }
  function makeLevelCircuit(L, B) {
    const C = newCircuit();
    L.ins.forEach(d => mk(C, 'IN', B.io[d.id].x, B.io[d.id].z, { key: d.id, w: d.w || 1, fixed: 1 }));
    L.outs.forEach(d => mk(C, 'OUT', B.io[d.id].x, B.io[d.id].z, Object.assign({ key: d.id, w: d.w || 1, fixed: 1 }, L.compact ? { d: 1 } : null)));
    return C;
  }
  // place the reference solution into circuit C (removing other parts). Layout shifted into board.
  function placeSolution(C, L, B) {
    C.comps = C.comps.filter(g => g.t === 'IN' || g.t === 'OUT'); relink(C);
    C.comps.forEach(g => g.ins.fill(null));
    const lay = B.lay, S = lay.S, idOf = {};
    L.ins.forEach(d => idOf[d.id] = C.comps.find(g => g.t === 'IN' && g.key === d.id).id);
    const dx = Math.max(0, Math.floor((B.W - lay.W) / 2)) , dz = Math.max(0, Math.floor((B.H - lay.H) / 2));
    S.gates.forEach(sg => { const p = lay.pos[sg.id]; const g = mk(C, sg.t, p.x + dx, p.z + dz, sg.t === 'ROM' ? { prog: L.rom } : null); idOf[sg.id] = g.id; });
    S.gates.forEach(sg => {
      const g = C.byId[idOf[sg.id]];
      sg.args.forEach((a, i) => { if (a === '-') return; const r = ref(a); g.ins[i] = { c: idOf[r.n], o: r.o }; });
    });
    L.outs.forEach(d => { const src = S.outs[d.id]; if (!src) return; const r = ref(src); const g = C.comps.find(h => h.t === 'OUT' && h.key === d.id); g.ins[0] = { c: idOf[r.n], o: r.o }; });
    C.lastIdOf = idOf; return C;
  }
  function solCircuit(L) { const B = boardFor(L); const C = makeLevelCircuit(L, B); placeSolution(C, L, B); return C; }

  return { P, runProg, mk, newCircuit, settle, step, reset, clone, relink, inVal, foot, pinCount, inWidth, outWidth, tests, shownRows, combos, applyRow, readOuts, ioComps, run, countParts, parseSol, layout, boardFor, makeLevelCircuit, placeSolution, solCircuit };
})();
if (typeof module !== 'undefined') module.exports = BL;
