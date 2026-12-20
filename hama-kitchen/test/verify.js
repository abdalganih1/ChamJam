// node test/verify.js [id] — every level: reference solves all shifts within limits; start/empty programs fail
const { KE, LEVELS, prepLevel, FOOD } = require('./load');
const only = process.argv[2];
let bad = 0;
const P = x => (Array.isArray(x) ? x : [x]).map(KE.parse);
for (const L of LEVELS) {
  if (only && L.id !== only) continue;
  prepLevel(L);
  const errs = [];
  const ref = KE.runAll(L, L.solP, L.fsolP);
  if (!ref.ok) errs.push('sol fails shift ' + ref.fail + ': ' + JSON.stringify(ref.err && { code: ref.err.code, tick: ref.err.tick, r: ref.err.r, want: ref.err.want && FOOD.explain(ref.err.want, ref.err.got) }));
  if (L.max && L.parC > L.max) errs.push('sol cards ' + L.parC + ' > max ' + L.max);
  const empty = KE.runAll(L, L.solP.map(() => []), L.fsolP.map(() => []));
  if (empty.ok) errs.push('empty program wins');
  if (L.start) { const st = KE.runAll(L, P(L.start), (L.fstart || L.fsol || []).map(KE.parse)); if (st.ok) errs.push('start program already wins'); else L._startErr = st.err.code; }
  // string round trip
  for (const p of L.solP) if (KE.str(KE.parse(KE.str(p))) !== KE.str(p)) errs.push('str roundtrip');
  for (const b of (L.bad || [])) { const r = KE.runAll(L, P(b), L.fsolP); if (r.ok) errs.push('bad program wins: ' + b); }
  const sh = L.shifts.length;
  console.log((errs.length ? '✗ ' : '✓ ') + L.id.padEnd(3), L.n.padEnd(18), 'cards', String(L.parC).padStart(2), 'max', String(L.max || '-').padStart(2), 'ticks', String(L.parT).padStart(3), 'shifts', sh, L.start ? 'start→' + L._startErr : '', errs.join(' | '));
  if (errs.length) bad++;
}
console.log(bad ? bad + ' level(s) FAILED' : 'all levels OK');
process.exit(bad ? 1 : 0);
