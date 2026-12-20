// node test/verify.js [from] [to] — checks every level: answer fits the board, the answer solves it,
// the untouched board does not, and reports how long the answer took.
const T = require('../src/engine.js');
const { LEVELS } = require('../src/levels.js');
const from = +(process.argv[2] || 1), to = +(process.argv[3] || LEVELS.length);
let bad = 0;
function simulate(L, circ, sec) {
  const ref = new T.Sim(T.refCircuit(L, T.build(L)), { lightCycle: L.light });
  const sim = new T.Sim(circ, { lightCycle: L.light });
  const J = new T.Judge(Object.assign({}, L, { hold: T.build(L).hold }), sim, ref);
  for (let i = 0; i < sec * 60; i++) {
    // mirror manual inputs into the reference like the game does
    sim.c.parts.forEach(p => { if (p.fixed && (p.k === 'sw' || p.k === 'btn' || p.k === 'inp') && !p.auto) { const q = ref.c.byId(p.id); if (q) q.on = p.on; } });
    ref.step(); sim.step(); J.step();
    if (J.done) return { done: true, t: sim.t, sim, J };
  }
  return { done: false, t: sim.t, sim, J };
}
for (let n = from; n <= to; n++) {
  const L = LEVELS[n - 1]; if (!L) break;
  const B = T.build(L), msgs = [];
  // placement check: put the answer on the board like a player would
  const c = B.circ.clone();
  (B.del || []).forEach(id => { const p = c.byId(id); if (p) c.remove(p); else msgs.push('del? ' + id); });
  B.sol.forEach((p, i) => {
    const q = Object.assign({}, p); q.id = 's' + i;
    let ok;
    if (T.EDGE[q.k]) ok = c.canEdge(q.a, q.b); else if (T.NODE[q.k]) ok = c.canNode(q.a); else ok = c.canGate(q.x, q.y);
    if (!ok) msgs.push('cannot place ' + JSON.stringify(L.sol.find(s => true) && p.k) + ' #' + i + ' ' + (p.a % L.w) + ',' + ((p.a / L.w) | 0) + (p.b != null ? '>' + (p.b % L.w) + ',' + ((p.b / L.w) | 0) : ''));
    c.add(q);
  });
  (L.act || []).forEach(a => T.applyAct(c, a));
  const r = simulate(L, c, Math.max(40, B.hold * 6));
  if (!r.done) {
    const J = r.J, s = r.sim;
    msgs.push('NOT SOLVED: ' + (L.goals || []).map((g, i) => g.t + (g.c || g.p || g.k || '') + '=' + (J.ok[i] ? 'ok' : 'x') + '(' + (J.m[i] || 0).toFixed(2) + ')').join(' ') + (s.short ? ' SHORT' : '') + (s.over ? ' OVER:' + s.over.id : ''));
    (L.goals || []).forEach(g => {
      if (g.p) msgs.push('  V(' + g.p + ')=' + s.probeV(g.p).toFixed(3));
      const p = T.findPart(s.c, g); if (p) { const st = s.st(p); msgs.push('  ' + p.id + ' I=' + (st.I * 1000).toFixed(2) + 'mA br=' + st.br.toFixed(2) + (st.burnt ? ' BURNT' : '')); }
    });
  }
  // wrong answers that must fail
  (L.bad || []).forEach((alt, bi) => {
    const cb = B.circ.clone(); (B.del || []).forEach(id => { const p = cb.byId(id); if (p) cb.remove(p); });
    alt.forEach((s, i) => T.parse(s, L.w).forEach((p, j) => { p.id = 'b' + i + '_' + j; cb.add(p); }));
    (L.act || []).forEach(a => T.applyAct(cb, a));
    const rb = simulate(L, cb, Math.max(30, B.hold * 5));
    if (rb.done) msgs.push('WRONG ANSWER #' + bi + ' also solves it');
  });
  // the board as given (no answer, no actions) must not already be solved
  const c0 = B.circ.clone();
  const r0 = simulate(L, c0, 20);
  if (r0.done && !L.free) msgs.push('TRIVIAL: solved without doing anything');
  const tag = msgs.length ? '✗' : '✓';
  if (msgs.length) bad++;
  console.log(tag, String(n).padStart(3), (L.name || '').padEnd(22), r.done ? ('t=' + r.t.toFixed(1) + 's hold=' + B.hold.toFixed(1) + ' par=' + B.par) : '', msgs.length ? '\n   ' + msgs.join('\n   ') : '');
}
console.log(bad ? bad + ' level(s) with problems' : 'all good');
process.exit(bad ? 1 : 0);
