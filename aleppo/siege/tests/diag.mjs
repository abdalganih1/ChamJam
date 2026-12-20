import { createMatch, canPlace, defaultPlan, step, DEFAULT_PROGRAMS } from '../src/sim/sim.js';
import { aiPlan, aiTick } from '../src/sim/ai.js';
const lay = [['cable',5,4],['cable',6,4],['electric',6,5],['cable',4,5],['cable',4,6],['magnet',4,8],['cable',4,7],['detect',6,10],['trap',7,7],['trap',7,2],['gate',7,12],['decoy',5,11]];
function myPlan(){ const p=defaultPlan(0); for(const [k,x,z] of lay) if(canPlace(0,p.devs,k,x,z).ok) p.devs.push({k,x,z,pri:1}); p.army=[{cls:'shield'},{cls:'speed'},{cls:'speed'},{cls:'engineer'},{cls:'scout'},{cls:'disruptor'}]; p.programs=JSON.parse(JSON.stringify(DEFAULT_PROGRAMS)); p.base=[]; return p; }
const L=+process.argv[2]; const ep=aiPlan(1,L,13);
console.log('enemy devs',ep.devs.map(d=>d.k+'@'+d.x+','+d.z).join(' '));console.log('army',ep.army.map(a=>a.cls+(a.lane||'')).join(' '));
const st=createMatch({seed:13,plans:[myPlan(),ep],tools:[['glove','analyzer'],[]]});
while(!st.over){aiTick(st,1,L);step(st); if(st.tick%50===0){const a=t=>st.units.filter(u=>u.team===t&&!u.dead); console.log(st.t.toFixed(0),'mine',a(0).map(u=>u.cls[0]+Math.round(u.x)+','+Math.round(u.z)).join(' '),'| en',a(1).map(u=>u.cls[0]+Math.round(u.x)+','+Math.round(u.z)).join(' '),'hold',st.hold.map(h=>h.toFixed(1)).join('/'));}}
console.log(st.res);
