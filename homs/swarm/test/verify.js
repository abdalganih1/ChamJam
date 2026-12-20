// every level: reference solution wins (on all listed seeds), empty program loses, every `bad` loses
const SW = require('../src/engine.js');
const { CHAPTERS, LEVELS } = require('../src/levels.js');
const only = process.argv[2];
let fails = 0;
for (const L of LEVELS) {
  if (only && L.id !== only) continue;
  const sol = SW.parse(L.sol), blocks = SW.count(sol);
  const seeds = L.seeds || [L.seed || 7];
  const rs = seeds.map(s => SW.run(L, sol, { seed: s }));
  const ok = rs.every(W => W.win);
  const ts = rs.map(W => W.tick);
  const empty = SW.run(L, [], {});
  const bads = (L.bad || []).map(b => { const W = SW.run(L, SW.parse(b), {}); return W.win ? 'WIN!' : W.why; });
  const tools = new Set(L.tools);
  const used = new Set(); (function walk(l) { for (const b of l) { used.add(b.o); if (b.b) walk(b.b); if (b.e) walk(b.e); } })(sol);
  const missing = [...used].filter(o => !tools.has(o));
  const bad = !ok || empty.win || bads.includes('WIN!') || missing.length || blocks > L.parB || Math.max(...ts) > L.parT;
  if (bad) fails++;
  console.log(`${bad ? '✗' : '✓'} ${L.id.padEnd(4)} ${L.name.padEnd(18)} win:${rs.map(W => W.win ? 1 : 0).join('')} t:${ts.join(',')} (par ${L.parT}) b:${blocks} (par ${L.parB}) bots:${rs[0].total} empty:${empty.why} bad:[${bads.join(',')}]${missing.length ? ' MISSING TOOLS ' + missing : ''}${!ok ? ' why:' + rs.map(W => W.why + '/' + W.out + '/' + W.put).join(',') : ''}`);
}
console.log(fails ? fails + ' FAIL' : 'ALL OK', LEVELS.length, 'levels');
process.exit(fails ? 1 : 0);
