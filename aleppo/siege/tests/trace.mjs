import { createMatch, step } from '../src/sim/sim.js';
import { aiPlan, aiTick } from '../src/sim/ai.js';
const a = +process.argv[2] || 3, b = +process.argv[3] || 3, s = +process.argv[4] || 1;
const st = createMatch({ seed: s, plans: [aiPlan(0, a, s), aiPlan(1, b, s + 100)] });
const cnt = {};
while (!st.over) { aiTick(st, 0, a); aiTick(st, 1, b); step(st); st.ev.forEach(e => { const k = e.e + (e.team ?? ''); cnt[k] = (cnt[k] || 0) + 1; });
  if (st.tick % 20 === 0) console.log(st.t, st.units.map(u => `${u.team}${u.cls[0]}${u.dead ? 'x' : ''}(${u.x.toFixed(1)},${u.z.toFixed(1)}|${u.intent?.t}${u.lane||''}${u.passed?'+':''}|${Math.round(u.hp)})`).join(' '), 'hold', st.hold.map(h=>h.toFixed(1)).join('/')); }
console.log(JSON.stringify(st.res), cnt);
console.log(st.devs.map(d => `${d.team}${d.k}${d.label}:${d.pw ? 'on' : 'OFF(' + d.why + ')'}`).join(' '));
