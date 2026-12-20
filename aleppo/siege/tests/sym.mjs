import { createMatch, step } from '../src/sim/sim.js';
import { aiPlan, aiTick } from '../src/sim/ai.js';
const a = +process.argv[2] || 2;
const st = createMatch({ seed: 1, plans: [aiPlan(0, a, 1), aiPlan(1, a, 1)] });
const u0 = st.units.filter(u => u.team === 0), u1 = st.units.filter(u => u.team === 1);
for (let k = 0; k < 900 && !st.over; k++) {
  aiTick(st, 0, a); aiTick(st, 1, a); step(st);
  for (let i = 0; i < u0.length; i++) { const A = u0[i], B = u1[i]; if (Math.abs(A.x - (23 - B.x)) > 0.01 || Math.abs(A.z - B.z) > 0.01 || Math.abs(A.hp - B.hp) > 0.01) { console.log('diverge t', st.t, A.cls, A.x.toFixed(2), A.z.toFixed(2), A.hp, A.intent, '|', (23 - B.x).toFixed(2), B.z.toFixed(2), B.hp, B.intent, st.ev.map(e=>e.e).join(',')); process.exit(); } }
}
console.log('no divergence', st.res);
