const GE = require('../src/engine.js'); const { LEVELS } = require('../src/levels.js');
// node test/try.js id "p,l,T;p,l,T" "a,b,c"
const L = LEVELS.find(l => l.id == process.argv[2]); GE.prep(L); const S = GE.fresh(L);
for (const s of process.argv[3].split(';')) { const [p, l, T] = s.split(',').map(Number); const it = T > 0 ? { t: 'g', T } : { t: 'p', r: -T };
  const c = GE.check(L, S, p, l, it); console.log(s, c ? JSON.stringify(c) : 'ok', 'left', GE.invLeft(L, S, it)); if (!c) S.items[GE.key(p, l)] = it; }
if (process.argv[4]) for (const b of process.argv[4].split(';')) S.belts.push(b.split(',').map(Number));
const j = GE.judge(L, S); console.log(JSON.stringify(j.rows.map(r => [r.ok, r.val])), 'stall', j.st.stall, 'motor', j.st.motorRpm.toFixed(1), 'load', j.st.load.toFixed(1));
