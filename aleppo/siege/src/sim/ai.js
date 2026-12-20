// ذكاء System Zero: أربع شخصيات، يبني ويبرمج ويتدخل بنفس القواعد والميزانيات المتاحة للاعب، ولا يرى ما لم يكتشفه
import { W, H, idx, ix, iz, CORE, DEV, BOT, BUILD_BUDGET, ARMY_BUDGET, LANE_KEYS, laneMid, buildable, cellAt, territory, rng, MAP } from './rules.js';
import { dijkstra, astar } from './path.js';
import { canPlace, planCost, baseGenFor, ownExits, PRESETS, act, believedCores, routeOpen } from './sim.js';

export const AI_LEVELS = [
  { k: 'rookie', n: 'المبتدئ', d: 'طرق بسيطة وقصيرة، ويكاد لا يرى الفخاخ' },
  { k: 'engineer', n: 'المهندس', d: 'جيش متوازن، يحمي مولداته ويصلحها' },
  { k: 'deceiver', n: 'المخادع', d: 'نوى خدّاعة، يقسم قواته ويشتت انتباهك' },
  { k: 'commander', n: 'قائد System Zero', d: 'يتعلم من طرقه الفاشلة ويتجنب فخاخك المكشوفة' }
];
let bid = 1; const B = o => ({ id: 'z' + (bid++), ...o });

// الطرق التي سيسلكها المهاجم إلى نواتي (بحسب الجدران الحالية)
function predictedTraffic(team, devs) {
  const blk = new Set(devs.filter(d => DEV[d.k].block).map(d => idx(d.x, d.z)));
  const cost = i => { const c = MAP[iz(i)][ix(i)]; return c === '#' || c === 'o' || blk.has(i) ? Infinity : 1; };
  const core = CORE[team], heat = new Float32Array(W * H);
  const goal = []; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) if (dx || dz) goal.push(idx(core.x + dx, core.z + dz));
  for (const L of LANE_KEYS) {
    const m = laneMid(L), from = idx(Math.round(m.x), m.z);
    const r = astar(cost, from, idx(core.x, core.z), i => goal.includes(i));
    if (r.path) r.path.forEach((c, k) => { if (territory(ix(c)) === team) heat[c] += 1 + k / r.path.length; });
  }
  return heat;
}
function tryAdd(team, devs, k, x, z, extra = {}) { const ok = canPlace(team, devs, k, x, z); if (!ok.ok) return false; devs.push({ k, x, z, ...extra }); return true; }
function cells(team) { const out = []; for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (buildable(team, x, z)) out.push({ x, z }); return out; }
const free = (devs, x, z) => !devs.some(d => d.x === x && d.z === z);

// أفضل خلية لبرج حسب تغطية خلايا العبور المتوقعة
function bestTowerSpot(team, devs, k, heat, R, extraScore = () => 0) {
  const r = DEV[k].rng || 2; let best = null, bv = -Infinity;
  for (const c of cells(team)) {
    if (!free(devs, c.x, c.z) || heat[idx(c.x, c.z)] > 0.01 && k !== 'wall') { /* لا نضع البرج على الطريق نفسه */ if (!free(devs, c.x, c.z)) continue; }
    let v = 0;
    for (let z = Math.max(0, c.z - 3); z <= Math.min(H - 1, c.z + 3); z++) for (let x = Math.max(0, c.x - 3); x <= Math.min(W - 1, c.x + 3); x++) if (Math.hypot(x - c.x, z - c.z) <= r) v += heat[idx(x, z)];
    if (heat[idx(c.x, c.z)] > 0) v *= 0.55;
    v += extraScore(c) + R() * 0.8;
    if (v > bv && canPlace(team, devs, k, c.x, c.z).ok) { bv = v; best = c; }
  }
  return best;
}
// يمد كابلاً بأقصر طريق من الجهاز إلى أقرب نقطة موصولة بمولّد
function connect(team, devs, dev) {
  const conduct = new Set(devs.filter(d => d.k !== 'wall' && d.k !== 'trap').map(d => idx(d.x, d.z)));
  const powered = new Set(); const gens = devs.filter(d => d.k === 'gen');
  // البحث عن مكونات موصولة بالمولدات
  const q = gens.map(g => idx(g.x, g.z)); q.forEach(c => powered.add(c));
  while (q.length) { const c = q.shift(); for (const n of [c + 1, c - 1, c + W, c - W]) if (conduct.has(n) && !powered.has(n)) { powered.add(n); q.push(n); } }
  const start = idx(dev.x, dev.z); if (powered.has(start)) return true;
  const cost = i => { if (powered.has(i)) return 1; const x = ix(i), z = iz(i); if (!buildable(team, x, z)) return Infinity; if (!free(devs, x, z)) return conduct.has(i) ? 0.2 : Infinity; return 1; };
  // A* بأربعة اتجاهات فقط للكابلات
  const N = W * H, g = new Float64Array(N).fill(Infinity), came = new Int32Array(N).fill(-1); g[start] = 0; const open = [start];
  let hit = -1;
  while (open.length) {
    open.sort((a, b) => g[a] - g[b]); const c = open.shift();
    if (powered.has(c) && c !== start) { hit = c; break; }
    for (const n of [c + 1, c - 1, c + W, c - W]) { if (n < 0 || n >= N || (Math.abs(ix(n) - ix(c)) > 1)) continue; const cn = cost(n); if (cn === Infinity) continue; if (g[c] + cn < g[n]) { g[n] = g[c] + cn; came[n] = c; open.push(n); } }
  }
  if (hit < 0) return false;
  const path = []; for (let p = came[hit]; p !== -1 && p !== start; p = came[p]) path.push(p);
  const need = path.filter(c => free(devs, ix(c), iz(c))).length;
  if (planCost(devs) + need * DEV.cable.cost > BUILD_BUDGET) return false;
  for (const c of path) if (free(devs, ix(c), iz(c))) devs.push({ k: 'cable', x: ix(c), z: iz(c) });
  return true;
}
function placeTower(team, devs, k, heat, R, extra) {
  const c = bestTowerSpot(team, devs, k, heat, R, extra); if (!c) return null;
  const before = devs.length; devs.push({ k, x: c.x, z: c.z });
  if (!connect(team, devs, devs[before])) { devs.length = before; return null; }
  return devs[before];
}

export function aiPlan(team, level, seed = 7) {
  // يُبنى دائماً للطرف الأيسر ثم يُعكس: نفس الذكاء لأي طرف
  if (team === 1) { const p = aiPlan(0, level, seed); p.devs = p.devs.map(d => ({ ...d, x: W - 1 - d.x })); return p; }
  const R = rng(seed * 31 + level * 7 + 3), L = AI_LEVELS[level].k;
  const g = baseGenFor(team), devs = [{ k: 'gen', x: g.x, z: g.z, free: true, pri: 0 }];
  const core = CORE[team], dir = team === 0 ? 1 : -1;
  let heat = predictedTraffic(team, devs);
  if (L === 'rookie') {
    // برج قرب المولد (موصول صدفة) وآخر قرب النواة بلا كابل، وجدران متفرقة
    for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) if (tryAdd(team, devs, 'electric', g.x + dx, g.z + dz)) break;
    tryAdd(team, devs, 'electric', core.x + dir * 2, core.z + 1) || tryAdd(team, devs, 'electric', core.x + dir * 2, core.z - 2);
    for (let k = 0; k < 6; k++) { const x = core.x + dir * (2 + Math.floor(R() * 4)), z = 1 + Math.floor(R() * 13); tryAdd(team, devs, 'wall', x, z); }
  } else {
    // جدران تقود المهاجم إلى «ممر قتل» أمام النواة
    const wallLine = core.x + dir * 3;
    let walls = L === 'engineer' ? 2 : 1; const rows = [1, 2, 3, 4, 5, 9, 10, 11, 12, 13].sort(() => R() - .5);
    for (const z of rows) { if (walls <= 0) break; if (tryAdd(team, devs, 'wall', wallLine, z)) walls--; }
    heat = predictedTraffic(team, devs);
    // برجان كهربائيان يطوّقان النواة من الشمال والجنوب: لا مدخل بلا تغطية
    for (const sz of [-2, 2]) { const ok = tryAdd(team, devs, 'electric', core.x, core.z + sz) || tryAdd(team, devs, 'electric', core.x + dir * 1, core.z + sz) || tryAdd(team, devs, 'electric', core.x + dir * 2, core.z + sz); if (ok) connect(team, devs, devs[devs.length - 1]); }
    if (L === 'engineer') {
      // مولد احتياطي موصول (لا نقطة فشل وحيدة)
      const spot = cells(team).filter(c => free(devs, c.x, c.z) && Math.abs(c.x - core.x) <= 2 && Math.abs(c.z - core.z) >= 2 && heat[idx(c.x, c.z)] === 0).sort(() => R() - .5)[0];
      if (spot && tryAdd(team, devs, 'gen', spot.x, spot.z)) connect(team, devs, devs[devs.length - 1]);
    }
    heat = predictedTraffic(team, devs);
    if (L === 'engineer') placeTower(team, devs, 'electric', heat, R);
    if (L !== 'deceiver') placeTower(team, devs, 'magnet', heat, R);
    // برج كشف يغطي مخرج النفق (القائد يؤجله حتى يكمل فخاخه)
    if (L !== 'commander') placeTower(team, devs, 'detect', heat, R, c => (Math.abs(c.z - 12) < 2 ? 4 : 0));
    // فخاخ على أكثر الخلايا عبوراً (القائد يضعها حيث يجذب المغناطيس)
    const hot = cells(team).filter(c => free(devs, c.x, c.z) && heat[idx(c.x, c.z)] > 0).sort((a, b) => heat[idx(b.x, b.z)] - heat[idx(a.x, a.z)]);
    let traps = L === 'commander' ? 2 : L === 'deceiver' ? 3 : 1;
    for (const c of hot) { if (traps <= 0) break; if (Math.abs(c.x - core.x) < 2 && Math.abs(c.z - core.z) < 2) continue; if (tryAdd(team, devs, 'trap', c.x, c.z)) traps--; }
    if (L === 'deceiver' || L === 'commander') {
      // نواة خدّاعة في جيب شمالي ببوابة: الفخ المثالي على طريقة الخصم
      const dx = core.x + dir * 2, dz = 2;
      if (tryAdd(team, devs, 'decoy', dx, dz)) { connect(team, devs, devs[devs.length - 1]); const gx = core.x + dir * 4, gz = 2; if (tryAdd(team, devs, 'gate', gx, gz)) connect(team, devs, devs[devs.length - 1]); }
    }
  }
  // ما تبقى: جدران حماية حول المولدات
  for (const d of devs.filter(x => x.k === 'gen')) for (const [dx, dz] of [[dir, 0], [0, 1], [0, -1]]) if (planCost(devs) + DEV.wall.cost <= BUILD_BUDGET && R() < 0.5) tryAdd(team, devs, 'wall', d.x + dx, d.z + dz);
  // الجيش والبرامج
  const armies = {
    rookie: [['speed'], ['speed'], ['speed'], ['speed'], ['speed'], ['shield']],
    engineer: [['shield'], ['engineer'], ['speed'], ['speed'], ['scout'], ['disruptor']],
    deceiver: [['scout', 'N'], ['speed', 'N'], ['speed', 'N'], ['shield', 'M'], ['engineer', 'M'], ['disruptor', 'S'], ['speed', 'S']],
    commander: [['shield', 'M'], ['engineer', 'M'], ['disruptor', 'M'], ['scout', 'S'], ['speed', 'S'], ['speed', 'N'], ['speed', 'N']]
  }[L];
  let left = ARMY_BUDGET; const army = [];
  for (const [cls, lane] of armies) { if (BOT[cls].cost > left) continue; left -= BOT[cls].cost; army.push({ cls, lane: lane || null }); }
  const programs = L === 'rookie' ? { speed: PRESETS.direct(), shield: PRESETS.direct() } :
    { shield: PRESETS.direct(), speed: PRESETS.safe(), engineer: PRESETS.fixer(), scout: PRESETS.scout(), disruptor: PRESETS.disrupt() };
  if (L === 'commander') programs.speed = [B({ op: 'if', c: { k: 'gen_found' }, then: [B({ op: 'move', to: 'gen' })], else: [] }), ...PRESETS.safe()];
  // أتمتة القلعة: المخادع والقائد يغلقان الجيب على من يدخله
  const base = [];
  const gate = devs.find(d => d.k === 'gate');
  if (gate) {
    const lbl = 1, el = devs.filter(d => d.k === 'electric').length ? 1 : 0;
    base.push(B({ op: 'when', c: { k: 'enemies_at', dev: 'decoy:1', v: L === 'commander' ? 2 : 1, r: 2.2 }, body: [B({ op: 'gate', dev: 'gate:' + lbl, open: false }), B({ op: 'wait', s: 6 }), B({ op: 'gate', dev: 'gate:' + lbl, open: true })] }));
    void el;
  }
  return { devs, army, programs, base, caution: L === 'rookie' ? 0.15 : L === 'commander' ? 1.5 : 1, memory: L === 'commander' ? 1.6 : 0, level };
}

// التدخل التكتيكي أثناء المعركة (بنفس طاقة القيادة)
export function aiTick(st, team, level) {
  if (st.tick % 10 !== 0 || st.over) return;
  const L = AI_LEVELS[level].k; if (L === 'rookie') return;
  const mine = st.devs.filter(d => d.team === team);
  if (mine.some(d => (d.k === 'cable' && d.cut) || (d.k === 'gen' && d.hp > 0 && d.hp < d.mx * 0.5))) act(st, team, 'repair');
  if (L === 'deceiver' || L === 'commander') {
    const dec = mine.find(d => d.k === 'decoy' && d.alive);
    if (dec && st.units.some(u => u.team !== team && !u.dead && Math.hypot(u.x - dec.x, u.z - dec.z) < 5) && st.cmd[team] >= 4) act(st, team, 'decoy', { d: dec.id });
    // فجّر فخاً حين يقف عليه أكثر من روبوت
    for (const t of mine.filter(d => d.k === 'trap' && d.armed)) if (st.units.filter(u => u.team !== team && !u.dead && Math.hypot(u.x - t.x, u.z - t.z) < 1.1).length >= 2) act(st, team, 'trap', { d: t.id });
  }
  if (L === 'commander' && st.tick % 50 === 0) {
    // يقارن كلفة الممرات بخوارزمية Dijkstra على معرفته الحالية ويغيّر طريق الفرقة الأضعف
    const knowCost = i => { const c = MAP[iz(i)][ix(i)]; if (c === '#' || c === 'o') return Infinity; const d = st.devAt[i]; if (d && d.hp > 0 && DEV[d.k].block) return Infinity; return 1 + st.know[team].danger[i] * 1.5; };
    const e = CORE[1 - team], field = dijkstra(knowCost, [idx(e.x, e.z)]);
    const best = LANE_KEYS.map(k => { const m = laneMid(k); return [k, field[idx(Math.round(m.x), m.z)]]; }).sort((a, b) => a[1] - b[1])[0][0];
    for (const cls of ['speed', 'shield']) if ((st.forced[team][cls] || null) !== best && st.cmd[team] >= 4) { act(st, team, 'redirect', { cls, lane: best }); break; }
  }
  if (st.t > 80 && st.cmd[team] >= 6) act(st, team, 'reinf');
  void believedCores; void routeOpen; void cellAt;
}
