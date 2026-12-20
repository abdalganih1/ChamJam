import { createMatch, step, routeOpen, planCost } from '../src/sim/sim.js';
import { aiPlan, aiTick, AI_LEVELS } from '../src/sim/ai.js';
import { MAP } from '../src/sim/rules.js';
const showPlan = (p, team) => { const g = MAP.map(r => [...r]); p.devs.forEach(d => g[d.z][d.x] = ({wall:'W',electric:'E',magnet:'M',detect:'D',gate:'G',gen:'P',trap:'t',decoy:'X',cable:'-'})[d.k]); return g.map(r => r.join('')).join('\n'); };
const res = {};
let t0 = Date.now(), ticks = 0;
for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (let s = 1; s <= 6; s++) {
  const p0 = aiPlan(0, a, s), p1 = aiPlan(1, b, s + 100);
  if (a === 3 && b === 2 && s === 1) { console.log(showPlan(p0)); console.log('cost', planCost(p0.devs), planCost(p1.devs), routeOpen(0, p0.devs), routeOpen(1, p1.devs)); console.log(showPlan(p1)); }
  const st = createMatch({ seed: s, plans: [p0, p1] });
  while (!st.over) { aiTick(st, 0, a); aiTick(st, 1, b); step(st); ticks++; }
  const k = a + 'v' + b; res[k] = res[k] || [0, 0, 0]; res[k][st.res.winner === -1 ? 2 : st.res.winner]++;
  if (s === 1) console.log(k, JSON.stringify(st.res));
}
console.log(res, 'ms/tick', ((Date.now() - t0) / ticks).toFixed(3));
