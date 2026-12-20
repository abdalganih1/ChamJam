// node test/verify.js — every level: reference solution passes, empty board fails, par == solution part count, parts allowed
const BL = require('../src/logic.js');
const { LEVELS } = require('../src/levels.js');
let bad = 0;
for (const L of LEVELS) {
  const msg = [];
  try {
    if (L.prog) {
      const C = BL.solCircuit(L), r = BL.runProg(C, L, L.progSol), r0 = BL.runProg(C, L, L.rom);
      if (!r.pass) msg.push('program solution FAILS got ' + r.seq.join(','));
      if (r0.pass) msg.push('start program passes');
      if (r.used !== L.par) msg.push('par ' + L.par + ' but program uses ' + r.used);
      if (L.rom.length !== L.romLen || L.progSol.length !== L.romLen) msg.push('rom length');
      console.log((msg.length ? '✗ ' : '✓ ') + String(L.i + 1).padStart(2) + ' ' + L.id.padEnd(9) + ' program: ' + r.seq.join(',') + ' used=' + r.used + (msg.length ? '  ' + msg.join('; ') : ''));
      if (msg.length) bad++;
      continue;
    }
    const B = BL.boardFor(L);
    const C = BL.makeLevelCircuit(L, B);
    const empty = BL.run(C, L);
    BL.placeSolution(C, L, B);
    const r = BL.run(C, L);
    const cnt = BL.countParts(C);
    if (!r.pass) msg.push('solution FAILS (' + r.fails + ' rows' + (r.osc ? ', osc' : '') + ')');
    if (empty.pass) msg.push('empty board passes');
    if (cnt.tot !== L.par) msg.push('par ' + L.par + ' but sol uses ' + cnt.tot);
    const allowed = new Set(L.pal.map(p => p.t));
    for (const t in cnt.n) { if (!allowed.has(t)) msg.push('part ' + t + ' not in palette'); const p = L.pal.find(q => q.t === t); if (p && p.max >= 0 && cnt.n[t] > p.max) msg.push('too many ' + t); }
    // overlap check of layout
    const g = C.comps;
    for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) {
      const [w1, d1] = BL.foot(g[i]), [w2, d2] = BL.foot(g[j]);
      if (g[i].x < g[j].x + w2 && g[j].x < g[i].x + w1 && g[i].z < g[j].z + d2 && g[j].z < g[i].z + d1) msg.push('overlap ' + g[i].t + '/' + g[j].t);
    }
    for (const c of g) { const [w, d] = BL.foot(c); if (c.x < 0 || c.z < 0 || c.x + w > B.W || c.z + d > B.H) msg.push('out of board ' + c.t + ' ' + c.x + ',' + c.z + ' board ' + B.W + 'x' + B.H); }
    console.log((msg.length ? '✗ ' : '✓ ') + String(L.i + 1).padStart(2) + ' ' + L.id.padEnd(9) + ' rows=' + BL.tests(L).length + ' board=' + B.W + 'x' + B.H + (msg.length ? '  ' + msg.join('; ') : ''));
  } catch (e) { msg.push(e.stack); console.log('✗ ' + L.id + ' ' + e.stack); }
  if (msg.length) bad++;
}
console.log(bad ? bad + ' levels with problems' : 'all ' + LEVELS.length + ' levels OK');
process.exit(bad ? 1 : 0);
