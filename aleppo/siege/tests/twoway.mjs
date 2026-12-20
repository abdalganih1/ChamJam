import { createMatch, canPlace, defaultPlan, runAll, DEFAULT_PROGRAMS } from '../src/sim/sim.js';
import { aiPlan, aiTick } from '../src/sim/ai.js';
import { HOLD_WIN } from '../src/sim/rules.js';
const lay = [['cable',5,4],['cable',6,4],['electric',6,5],['cable',4,5],['cable',4,6],['magnet',4,8],['cable',4,7],['detect',6,10],['trap',7,7],['trap',7,2],['gate',7,12],['decoy',5,11]];
function myPlan(){ const p=defaultPlan(0); for(const [k,x,z] of lay) if(canPlace(0,p.devs,k,x,z).ok) p.devs.push({k,x,z,pri:1}); p.army=[{cls:'shield'},{cls:'speed'},{cls:'speed'},{cls:'engineer'},{cls:'scout'},{cls:'disruptor'}]; p.programs=JSON.parse(JSON.stringify(DEFAULT_PROGRAMS)); p.base=[]; return p; }
const run=(p0,p1,L,att)=>{const st=createMatch({seed:7,plans:[p0,p1],tools:[['glove','analyzer'],[]]}); runAll(st,x=>aiTick(x,1,L)); return st.res.winner===att&&st.res.how==='capture'?st.res.t:null;};
for (let L=0;L<4;L++){ const out=[]; for(let s=1;s<=6;s++){ const e=aiPlan(1,L,s*13), m=myPlan();
  const def=run({...m,army:[]},e,L,1), atk=run(m,{...e,army:[]},L,0); out.push(`${atk==null?'—':atk.toFixed(0)}/${def==null?'—':def.toFixed(0)}`);} console.log('L',L,'mine/theirs',out.join(' ')); }
