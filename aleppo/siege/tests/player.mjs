import { createMatch, canPlace, defaultPlan, runAll, DEFAULT_PROGRAMS } from '../src/sim/sim.js';
import { aiPlan, aiTick } from '../src/sim/ai.js';
const lay = [['cable',5,4],['cable',6,4],['electric',6,5],['cable',4,5],['cable',4,6],['magnet',4,8],['cable',4,7],['detect',6,10],['trap',7,7],['trap',7,2],['gate',7,12],['decoy',5,11]];
function myPlan(){ const p=defaultPlan(0); for(const [k,x,z] of lay) if(canPlace(0,p.devs,k,x,z).ok) p.devs.push({k,x,z,pri:1}); p.army=[{cls:'shield'},{cls:'speed'},{cls:'speed'},{cls:'engineer'},{cls:'scout'},{cls:'disruptor'}]; p.programs=JSON.parse(JSON.stringify(DEFAULT_PROGRAMS)); p.base=[]; return p; }
for (let L=0;L<4;L++){ const r=[0,0,0]; let ts=0; for(let s=1;s<=8;s++){ const st=createMatch({seed:s*13,plans:[myPlan(),aiPlan(1,L,s*13)],tools:[['glove','analyzer'],[]]}); runAll(st,x=>aiTick(x,1,L)); r[st.res.winner===0?0:st.res.winner===1?1:2]++; ts+=st.res.t;} console.log('level',L,'win/lose/draw',r,'avg t',(ts/8).toFixed(0)); }
