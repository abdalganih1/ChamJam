const GE = require('../src/engine.js'); const { LEVELS } = require('../src/levels.js'); const { solve, solList } = require('./solve.js');
const only = process.argv[2] ? process.argv[2].split(',').map(Number) : null;
for (const L of LEVELS) { if (only && !only.includes(L.id)) continue;
  const t = Date.now(); const r = solve(L, 8);
  if (!r) { console.log(L.id, L.name, 'UNSOLVED', Date.now() - t + 'ms'); continue; }
  const j = GE.judge(L, r.sol); const s = solList(L, r.sol);
  console.log(L.id, 'par', r.par, JSON.stringify(s.items), JSON.stringify(s.belts), j.rows.map(x => x.val.toFixed(2)).join(' '), (Date.now() - t) + 'ms');
}
