import { createMatch, step } from '../src/sim/sim.js';
import { aiPlan, aiTick } from '../src/sim/ai.js';
const tally = {}; let tsum = 0, n = 0;
for (let a = 0; a < 4; a++) for (let s = 1; s <= 6; s++) {
  const st = createMatch({ seed: s, plans: [aiPlan(0, a, s), aiPlan(1, a, s)] });
  while (!st.over) { aiTick(st, 0, a); aiTick(st, 1, a); step(st); }
  tally[a] = tally[a] || [0, 0, 0]; tally[a][st.res.winner === -1 ? 2 : st.res.winner]++; tsum += st.res.t; n++;
}
console.log('mirror', tally, 'avg t', (tsum / n).toFixed(1));
