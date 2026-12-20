// محاكاة الحصار: خطوة ثابتة 0.1 ث، حتمية، يستعملها اللعب والاختبار والذكاء الاصطناعي والإعادة
import { W, H, TICK, MAP, cellAt, idx, ix, iz, CORE, LANES, LANE_KEYS, laneMid, isTunnel, territory, buildable,
  DEV, BOT, CORE_DEF, BUILD_BUDGET, ARMY_BUDGET, ARMY_MAX, HOLD_WIN, CMD_MAX, CMD_REGEN, ACTS, PHASE_T, BASE_GEN, mirrorX, rng } from './rules.js';
import { astar, dijkstra, reachable } from './path.js';
import { runProgram, newBrain } from './program.js';

const N = W * H;
const dist = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);
const cheb = (ax, az, bx, bz) => Math.max(Math.abs(ax - bx), Math.abs(az - bz));
export const baseGenFor = team => (team === 0 ? { ...BASE_GEN } : { x: mirrorX(BASE_GEN.x), z: BASE_GEN.z });
export const ownExits = team => { // خلايا حدود الإقليم التي يدخل منها الخصم
  const x = team === 0 ? 7 : W - 8, out = [];
  for (let z = 0; z < H; z++) if (cellAt(x, z) === '.' && cellAt(team === 0 ? 8 : W - 9, z) !== '#') out.push(idx(x, z));
  return out;
};

// ---------- التحقق من خطة البناء (يطبّق على الطرفين) ----------
export function planCost(devs) { return devs.reduce((s, d) => s + (d.free ? 0 : DEV[d.k].cost), 0); }
export function blocksAt(devs) { const b = new Uint8Array(N); for (const d of devs) if (DEV[d.k].block || d.k === 'gate') b[idx(d.x, d.z)] = 1; return b; }
// لا يُسمح أبداً بسدّ كل الطرق إلى النواة الحقيقية (حتى مع إغلاق كل البوابات)
export function routeOpen(team, devs) {
  const blk = blocksAt(devs), core = CORE[team];
  const pass = i => { const c = MAP[iz(i)][ix(i)]; return c !== '#' && c !== 'o' && !blk[i]; };
  const zone = []; for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dz) continue; const x = core.x + dx, z = core.z + dz; if (pass(idx(x, z))) zone.push(idx(x, z)); }
  const from = []; for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) if (territory(x) === -1 && pass(idx(x, z))) from.push(idx(x, z));
  return zone.length > 0 && reachable(pass, from, zone);
}
export function canPlace(team, devs, k, x, z) {
  if (!buildable(team, x, z)) return { ok: false, why: 'خارج أرضك' };
  if (devs.some(d => d.x === x && d.z === z)) return { ok: false, why: 'المكان مشغول' };
  const left = BUILD_BUDGET - planCost(devs);
  if (DEV[k].cost > left) return { ok: false, why: 'الطاقة لا تكفي' };
  const next = [...devs, { k, x, z }];
  if ((DEV[k].block || k === 'gate') && !routeOpen(team, next)) return { ok: false, why: 'يسدّ كل الطرق إلى النواة' };
  return { ok: true };
}
export function defaultPlan(team) { const g = baseGenFor(team); return { devs: [{ k: 'gen', x: g.x, z: g.z, free: true, pri: 0 }], army: [], programs: {}, base: [] }; }

// ---------- شبكة الكهرباء: بحث في الرسم البياني ----------
const CONDUCT = { gen: 1, cable: 1, electric: 1, magnet: 1, detect: 1, gate: 1, decoy: 1 };
export function powerGrid(st, team) {
  const devs = st.devs.filter(d => d.team === team && d.hp > 0 && CONDUCT[d.k] && !(d.k === 'cable' && d.cut));
  const at = new Map(); devs.forEach(d => at.set(idx(d.x, d.z), d));
  const seen = new Set(), comps = [];
  for (const d of devs) {
    if (seen.has(d)) continue;
    const comp = [], q = [d]; seen.add(d);
    while (q.length) {
      const c = q.shift(); comp.push(c);
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = at.get(idx(c.x + dx, c.z + dz)); if (n && !seen.has(n)) { seen.add(n); q.push(n); } }
    }
    comps.push(comp);
  }
  const out = [];
  comps.forEach((comp, ci) => {
    const gens = comp.filter(d => d.k === 'gen' && !(d.off > 0));
    const cap = gens.length * -DEV.gen.pow;
    const loads = comp.filter(d => DEV[d.k].pow > 0).sort((a, b) => (a.pri ?? 1) - (b.pri ?? 1) || a.id - b.id);
    const demand = loads.reduce((s, d) => s + (d.off > 0 ? 0 : DEV[d.k].pow), 0);
    let used = 0;
    for (const d of loads) {
      d.comp = ci;
      if (d.off > 0) { d.pw = false; d.why = 'معطّل'; continue; }
      if (d.trip > 0) { d.pw = false; d.why = 'حماية من الحمل الزائد'; continue; }
      if (used + DEV[d.k].pow <= cap) { used += DEV[d.k].pow; d.pw = true; d.why = ''; }
      else { d.pw = false; d.why = cap ? 'حمل زائد' : 'غير موصول بمولّد'; }
    }
    comp.forEach(d => { d.comp = ci; if (d.k === 'gen' || d.k === 'cable') d.pw = cap > 0; });
    out.push({ ci, cap, demand, used, gens: gens.length, ids: comp.map(d => d.id), over: demand > cap });
  });
  // أجهزة بلا أي اتصال
  st.devs.filter(d => d.team === team && DEV[d.k].pow > 0 && d.hp > 0).forEach(d => { if (!devs.includes(d)) { d.pw = false; d.why = 'غير موصول بمولّد'; } });
  st.devs.filter(d => d.team === team && d.k === 'trap').forEach(d => { d.pw = true; });
  return out;
}

// ---------- إنشاء مباراة ----------
export function createMatch({ seed = 1, plans, tools = [[], []], names = ['أنت', 'System Zero'] }) {
  const st = { seed, R: rng(seed), tick: 0, t: 0, devs: [], units: [], ev: [], log: [], over: false, res: null, uid: 1, did: 1,
    hold: [0, 0], best: [0, 0], total: [0, 0], cmd: [CMD_MAX / 2, CMD_MAX / 2], tools: tools.map(t => t.map(k => ({ k, left: k === 'analyzer' ? 1 : 2 }))),
    plans, names, grid: [null, null], know: [0, 1].map(() => ({ traps: new Set(), fake: new Set(), gens: new Set(), danger: new Float32Array(N), seenTrap: new Set() })),
    brains: [null, null], forced: [{}, {}], rec: [], devAt: new Array(N).fill(null), dirtyPow: true, firedTrap: new Set(), slowmo: 0 };
  plans.forEach((p, team) => {
    for (const d of p.devs) {
      const dev = { id: st.did++, team, k: d.k, x: d.x, z: d.z, hp: DEV[d.k].hp, mx: DEV[d.k].hp, pri: d.pri ?? 1, cd: 0, off: 0, trip: 0, pw: false, open: true, armed: true, rearm: 0, label: 0, rot: d.rot || 0, alive: true };
      st.devs.push(dev); st.devAt[idx(d.x, d.z)] = dev;
    }
    // ترقيم الأجهزة حسب النوع: بوابة ١، فخ ٢ ...
    const cnt = {}; st.devs.filter(d => d.team === team).forEach(d => { cnt[d.k] = (cnt[d.k] || 0) + 1; d.label = cnt[d.k]; });
    // الجيش يخرج من حول النواة
    const core = CORE[team], spots = [];
    for (let r = 1; r <= 3 && spots.length < 12; r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; const x = core.x + (team === 0 ? dx : -dx), z = core.z + dz;
      if (cellAt(x, z) !== '.' || st.devAt[idx(x, z)]) continue; spots.push({ x, z });
    }
    p.army.slice(0, ARMY_MAX).forEach((a, k) => {
      const s = spots[k % spots.length], B = BOT[a.cls];
      st.units.push({ id: st.uid++, team, cls: a.cls, x: s.x, z: s.z, px: s.x, pz: s.z, hp: B.hp, mx: B.hp, bat: 100, stun: 0, held: !!a.held, path: null, pk: 0, repath: 0,
        goal: null, lane: a.lane || null, passed: false, face: 'norm', faceT: 0, dead: false, pulseCd: 0, detectCd: 0, brain: newBrain(), intent: null, active: [], hitBy: 0, slow: 0, heading: team === 0 ? 0 : Math.PI, moving: false, target: null });
    });
    st.brains[team] = newBrain();
  });
  // أدوات تُطبّق من البداية
  st.tools.forEach((ts, team) => ts.forEach(t => { if (t.k === 'analyzer') { useTool(st, team, 'analyzer'); } }));
  powerAll(st);
  return st;
}
function powerAll(st) { st.grid = [powerGrid(st, 0), powerGrid(st, 1)]; st.dirtyPow = false; }

// ---------- المعرفة: ما يراه كل طرف (لا غش: الخصم لا يرى الفخاخ ولا يعرف الخدعة) ----------
export function believedCores(st, team) {
  const e = 1 - team, out = [{ x: CORE[e].x, z: CORE[e].z, real: true, dev: null }];
  for (const d of st.devs) if (d.team === e && d.k === 'decoy' && d.hp > 0 && d.alive && !st.know[team].fake.has(d.id)) out.push({ x: d.x, z: d.z, real: false, dev: d });
  return out;
}
export function knownTrap(st, team, d) { return d.k === 'trap' && (st.know[team].traps.has(d.id)); }
export function isVisibleTo(st, team, u) {
  if (!isTunnel(Math.round(u.x), Math.round(u.z))) return true;
  for (const d of st.devs) if (d.team === team && d.k === 'detect' && d.pw && d.hp > 0 && !(d.off > 0) && dist(d.x, d.z, u.x, u.z) <= DEV.detect.rng) return true;
  for (const v of st.units) if (v.team === team && !v.dead && dist(v.x, v.z, u.x, u.z) <= 1.6) return true;
  return false;
}

// كلفة الخلايا لروبوتات طرف معيّن حسب ما يعرفه فقط
export function costFn(st, team, opt = {}) {
  const K = st.know[team], caution = opt.caution ?? 1, memo = new Float32Array(N).fill(-1);
  const threat = new Float32Array(N);
  for (const d of st.devs) {
    if (d.team === team || d.hp <= 0) continue;
    if (d.k === 'electric' || d.k === 'magnet') {
      const r = DEV[d.k].rng, w = d.k === 'electric' ? 2.2 : 1.2;
      for (let z = Math.max(0, d.z - 3); z <= Math.min(H - 1, d.z + 3); z++) for (let x = Math.max(0, d.x - 3); x <= Math.min(W - 1, d.x + 3); x++) if (dist(x, z, d.x, d.z) <= r) threat[idx(x, z)] += w;
    }
  }
  return i => {
    if (memo[i] >= 0) return memo[i] === 1e9 ? Infinity : memo[i];
    const c = MAP[iz(i)][ix(i)]; let v;
    if (c === '#' || c === 'o') v = Infinity;
    else {
      const d = st.devAt[i];
      if (d && d.hp > 0 && DEV[d.k].block) v = Infinity;
      else if (d && d.k === 'gate' && d.hp > 0 && !d.open) v = d.team === team ? Infinity : (opt.bash ? 8 : Infinity);
      else {
        v = 1 + threat[i] * caution + K.danger[i] * (opt.memory ?? 0);
        if (d && d.k === 'trap' && d.team !== team && K.traps.has(d.id)) v += 25;
      }
    }
    memo[i] = v === Infinity ? 1e9 : v; return v;
  };
}

// ---------- أهداف الروبوت ----------
function coreGoal(st, u) {
  const cands = believedCores(st, u.team); let best = null, bc = Infinity;
  for (const c of cands) { const d = dist(u.x, u.z, c.x, c.z) + (c.real ? 0 : -0.5); if (d < bc) { bc = d; best = c; } }
  return best;
}
function zoneTest(cx, cz, r = 1) { return i => cheb(ix(i), iz(i), cx, cz) <= r && !(ix(i) === cx && iz(i) === cz); }
function nearestOwn(st, u, pred) { let b = null, bd = Infinity; for (const d of st.devs) if (d.team === u.team && pred(d)) { const dd = dist(u.x, u.z, d.x, d.z); if (dd < bd) { bd = dd; b = d; } } return b; }

// يحسب المسار إلى هدف النية الحالية
function planPath(st, u) {
  const I = u.intent; if (!I) { u.path = null; return; }
  const me = idx(Math.round(u.x), Math.round(u.z));
  const cf = costFn(st, u.team, { caution: st.plans[u.team].caution ?? 1, memory: st.plans[u.team].memory ?? 0, bash: true });
  let goalCell = null, test = null;
  const lane = st.forced[u.team][u.cls] || u.lane;
  if (I.t === 'core') {
    const c = coreGoal(st, u); u.target = c;
    if (lane && !u.passed) { const m = laneMid(lane); goalCell = idx(Math.round(m.x + (u.team === 0 ? 0.5 : -0.5)), m.z); }
    else { goalCell = idx(c.x, c.z); test = zoneTest(c.x, c.z, 1); }
  } else if (I.t === 'lane') { const m = laneMid(I.lane); goalCell = idx(Math.round(m.x + (u.team === 0 ? 0.5 : -0.5)), m.z); }
  else if (I.t === 'home') { const c = CORE[u.team]; goalCell = idx(c.x, c.z); test = zoneTest(c.x, c.z, 1); }
  else if (I.t === 'gen') {
    const g = [...st.devs].filter(d => d.team !== u.team && d.k === 'gen' && d.hp > 0 && st.know[u.team].gens.has(d.id)).sort((a, b) => dist(u.x, u.z, a.x, a.z) - dist(u.x, u.z, b.x, b.z))[0];
    if (!g) { I.done = true; return; } u.target = g; goalCell = idx(g.x, g.z); test = zoneTest(g.x, g.z, 1);
  } else if (I.t === 'charge') {
    const g = nearestOwn(st, u, d => d.k === 'gen' && d.hp > 0) || { x: CORE[u.team].x, z: CORE[u.team].z };
    goalCell = idx(g.x, g.z); test = zoneTest(g.x, g.z, 1);
  } else if (I.t === 'repair') {
    const d = nearestOwn(st, u, d => (d.hp < d.mx && d.hp > 0 && d.k !== 'trap') || (d.k === 'cable' && d.cut));
    if (!d) { I.done = true; return; } u.target = d; goalCell = idx(d.x, d.z); test = i => i === goalCell || zoneTest(d.x, d.z, 1)(i);
  } else if (I.t === 'follow') {
    const f = st.units.filter(v => v.team === u.team && !v.dead && v.cls === I.cls && v !== u).sort((a, b) => dist(u.x, u.z, a.x, a.z) - dist(u.x, u.z, b.x, b.z))[0];
    if (!f) { u.path = null; return; } u.target = f; if (dist(u.x, u.z, f.x, f.z) < 1.3) { u.path = null; return; }
    goalCell = idx(Math.round(f.x), Math.round(f.z)); test = i => dist(ix(i), iz(i), f.x, f.z) <= 1.2;
  } else { u.path = null; return; }
  const r = astar(cf, me, goalCell, test, u.team === 1);
  u.path = r.path; u.pk = 1; u.pathCost = r.cost; u.goalCell = goalCell;
}

// ---------- الأحداث العامة ----------
function emit(st, e) { st.ev.push(e); }
function hurt(st, u, amt, src) {
  if (u.dead) return;
  // روبوت الدرع يحمي من حوله
  let mul = 1;
  for (const v of st.units) if (v.team === u.team && !v.dead && v.cls === 'shield' && v !== u && dist(v.x, v.z, u.x, u.z) <= BOT.shield.auraR) { mul = 1 - BOT.shield.aura; break; }
  if (u.cls === 'shield') mul *= 0.8;
  u.hp -= amt * mul; u.hitBy = st.tick;
  if (u.hp <= 0) {
    u.hp = 0; u.dead = true; u.face = 'off';
    emit(st, { e: 'die', u: u.id, x: u.x, z: u.z, team: u.team, cls: u.cls });
    // ذاكرة القائد: هنا سقط روبوت
    const K = st.know[u.team], c = idx(Math.round(u.x), Math.round(u.z));
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) { const x = Math.round(u.x) + dx, z = Math.round(u.z) + dz; if (x >= 0 && z >= 0 && x < W && z < H) K.danger[idx(x, z)] += dx || dz ? 1.5 : 3; }
    void c;
  }
}
function hurtDev(st, d, amt) {
  if (d.hp <= 0) return; d.hp -= amt;
  if (d.hp <= 0) { d.hp = 0; d.alive = false; if (d.k !== 'cable') st.devAt[idx(d.x, d.z)] = d.k === 'gate' ? null : null; st.dirtyPow = true; emit(st, { e: 'break', d: d.id, x: d.x, z: d.z, k: d.k }); }
}

// ---------- أفعال الأجهزة (مشتركة بين البرنامج والتدخل اليدوي) ----------
export function setGate(st, d, open) { if (!d || d.k !== 'gate' || d.hp <= 0) return false; if (!d.pw) return false; if (d.open === open) return true; if (!open) { const occ = st.units.some(v => !v.dead && Math.round(v.x) === d.x && Math.round(v.z) === d.z); if (occ) return false; } d.open = open; emit(st, { e: 'gate', d: d.id, open }); return true; }
export function overcharge(st, d) {
  if (!d || d.hp <= 0 || !d.pw || d.off > 0) return false;
  if (d.k === 'electric') { const hits = st.units.filter(v => v.team !== d.team && !v.dead && dist(v.x, v.z, d.x, d.z) <= DEV.electric.rng + 0.4); hits.forEach(v => { hurt(st, v, 22, d); v.stun = Math.max(v.stun, 2.2); v.face = 'shock'; v.faceT = 2.5; }); emit(st, { e: 'surge', d: d.id, x: d.x, z: d.z, n: hits.length, hits: hits.map(v => v.id) }); d.cd = 25; return true; }
  if (d.k === 'magnet') { d.surge = 12; emit(st, { e: 'msurge', d: d.id }); return true; }
  if (d.k === 'detect') { st.units.filter(v => v.team !== d.team).forEach(v => { if (dist(v.x, v.z, d.x, d.z) < 5) v.revealed = 40; }); emit(st, { e: 'ping', d: d.id, x: d.x, z: d.z }); return true; }
  return false;
}
export function decoyOff(st, d) { if (!d || d.k !== 'decoy' || !d.alive) return false; d.alive = false; d.hp = 0; st.devAt[idx(d.x, d.z)] = null; st.dirtyPow = true; st.know[1 - d.team].fake.add(d.id); emit(st, { e: 'decoyoff', d: d.id, x: d.x, z: d.z }); return true; }
export function fireTrap(st, d, victim = null) {
  if (!d || d.k !== 'trap' || !d.armed || d.hp <= 0) return false;
  d.armed = false; d.rearm = DEV.trap.rearm; (st.pendingFired = st.pendingFired || []).push(d.id);
  const hit = victim ? [victim] : st.units.filter(v => v.team !== d.team && !v.dead && dist(v.x, v.z, d.x, d.z) <= 0.9);
  hit.forEach(v => { hurt(st, v, DEV.trap.dmg, d); v.stun = Math.max(v.stun, DEV.trap.stun); v.face = 'dizzy'; v.faceT = 3; });
  st.know[1 - d.team].traps.add(d.id);
  emit(st, { e: 'trap', d: d.id, x: d.x, z: d.z, n: hit.length });
  return true;
}
export function launch(st, team, cls) { let n = 0; st.units.forEach(u => { if (u.team === team && !u.dead && u.held && (!cls || u.cls === cls)) { u.held = false; n++; } }); if (n) emit(st, { e: 'launch', team, cls, n }); return n; }

// ---------- الأدوات ----------
export function useTool(st, team, k, at) {
  const t = st.tools[team].find(x => x.k === k); if (!t || t.left <= 0) return false; t.left--;
  if (k === 'analyzer') { st.devs.filter(d => d.team !== team && d.k === 'decoy').forEach(d => st.know[team].fake.add(d.id)); st.devs.filter(d => d.team !== team && d.k === 'gen').forEach(d => st.know[team].gens.add(d.id)); emit(st, { e: 'tool', team, k }); return true; }
  if (k === 'glove') {
    const p = at || { x: CORE[1 - team].x, z: CORE[1 - team].z };
    st.devs.filter(d => d.team !== team && dist(d.x, d.z, p.x, p.z) <= 3.2).forEach(d => { if (d.k === 'gate') { d.open = true; d.lock = 60; } if (DEV[d.k].pow > 0) { d.off = Math.max(d.off, 60); st.dirtyPow = true; } });
    emit(st, { e: 'tool', team, k, x: p.x, z: p.z }); return true;
  }
  if (k === 'swarm') {
    st.devs.filter(d => d.team === team).forEach(d => { if (d.k === 'cable') d.cut = false; if (d.hp > 0) d.hp = d.mx; d.off = 0; });
    const p = at || { x: 11.5, z: 12 };
    st.devs.filter(d => d.team !== team && d.k === 'trap' && Math.abs(d.z - p.z) <= 2).forEach(d => st.know[team].traps.add(d.id));
    st.dirtyPow = true; emit(st, { e: 'tool', team, k, x: p.x, z: p.z }); return true;
  }
  return false;
}

// ---------- تدخلات طاقة القيادة ----------
export function act(st, team, k, a = {}) {
  const A = ACTS[k]; if (!A || st.over || st.cmd[team] < A.cost) return false;
  let ok = false; const D = a.d ? st.devs.find(d => d.id === a.d && d.team === team) : null;
  if (k === 'redirect') { st.forced[team][a.cls] = a.lane; st.units.forEach(u => { if (u.team === team && u.cls === a.cls) { u.passed = false; u.repath = 0; } }); ok = true; }
  else if (k === 'trap') { if (D && D.k === 'trap' && D.hp > 0) { D.armed = true; ok = fireTrap(st, D); } }
  else if (k === 'gate') ok = setGate(st, D, a.open);
  else if (k === 'decoy') { if (D && D.k === 'decoy' && D.alive) { st.units.forEach(u => { if (u.team !== team && !u.dead && dist(u.x, u.z, D.x, D.z) < 6) { u.lure = D.id; u.lureT = 50; u.repath = 0; } }); ok = true; emit(st, { e: 'lure', d: D.id }); } }
  else if (k === 'repair') { st.devs.forEach(d => { if (d.team === team && d.k === 'cable' && d.cut) { d.cut = false; ok = true; } if (d.team === team && d.k === 'gen' && d.hp > 0 && d.hp < d.mx) { d.hp = Math.min(d.mx, d.hp + 80); ok = true; } }); st.dirtyPow = true; }
  else if (k === 'power') { if (D) { D.pri = D.pri === 0 ? 2 : 0; st.dirtyPow = true; ok = true; } }
  else if (k === 'rule') ok = true;
  else if (k === 'reinf') { const left = ARMY_BUDGET - st.plans[team].army.reduce((s, x) => s + BOT[x.cls].cost, 0); if (left >= BOT.speed.cost && st.units.filter(u => u.team === team && !u.dead).length < ARMY_MAX + 2) { spawn(st, team, 'speed'); st.plans[team].army.push({ cls: 'speed' }); ok = true; } }
  if (ok) { st.cmd[team] -= A.cost; emit(st, { e: 'act', team, k }); }
  return ok;
}
function spawn(st, team, cls) { const c = CORE[team], x = c.x + (team === 0 ? 1 : -1), z = c.z + 1, B = BOT[cls]; const u = { id: st.uid++, team, cls, x, z, px: x, pz: z, hp: B.hp, mx: B.hp, bat: 100, stun: 0, held: false, path: null, pk: 0, repath: 0, goal: null, lane: null, passed: false, face: 'happy', faceT: 1, dead: false, pulseCd: 0, detectCd: 0, brain: newBrain(), intent: null, active: [], hitBy: 0, slow: 0, heading: 0, moving: false, target: null }; st.units.push(u); emit(st, { e: 'spawn', u: u.id }); return u; }

// ---------- سياق تنفيذ البرامج ----------
function ctxFor(st, team) {
  return {
    st, team, TICK,
    devByRef(ref) { if (!ref) return null; const [k, n] = ref.split(':'); return st.devs.find(d => d.team === team && d.k === k && d.label === +n) || null; },
    enemiesNear(d, r = 2.4) { return d ? st.units.filter(v => v.team !== team && !v.dead && dist(v.x, v.z, d.x, d.z) <= r).length : 0; },
    trapFired(d) { return d ? st.firedTrap.has(d.id) : false; },
    allyAt(cls, lane) { const m = laneMid(lane || 'M'); return st.units.some(v => v.team === team && !v.dead && (!cls || v.cls === cls) && dist(v.x, v.z, m.x, m.z) <= 1.6); },
    coreThreat() { const c = CORE[team]; return st.units.some(v => v.team !== team && !v.dead && cheb(v.x, v.z, c.x, c.z) <= 2.5); },
    setGate: (d, o) => setGate(st, d, o), overcharge: d => overcharge(st, d), decoyOff: d => decoyOff(st, d),
    launch: cls => launch(st, team, cls), route: (cls, lane) => { st.forced[team][cls] = lane; st.units.forEach(u => { if (u.team === team && u.cls === cls) { u.passed = false; u.repath = 0; } }); },
    trapAhead(u) {
      const K = st.know[team]; const near = (x, z, r) => st.devs.some(d => d.team !== team && d.k === 'trap' && d.armed && K.traps.has(d.id) && dist(d.x, d.z, x, z) <= r);
      if (near(u.x, u.z, 2)) return true;
      if (u.path) for (let k = u.pk; k < Math.min(u.path.length, u.pk + 6); k++) if (near(ix(u.path[k]), iz(u.path[k]), 0.5)) return true;
      return false;
    },
    enemyNear(u, r) { return st.units.some(v => v.team !== team && !v.dead && dist(v.x, v.z, u.x, u.z) <= r && isVisibleTo(st, team, v)); },
    deviceNear(u, r) { return st.devs.some(d => d.team !== team && d.hp > 0 && DEV[d.k].pow !== 0 && d.k !== 'cable' && !(d.off > 0) && dist(d.x, d.z, u.x, u.z) <= r); },
    genFound() { return st.devs.some(d => d.team !== team && d.k === 'gen' && d.hp > 0 && st.know[team].gens.has(d.id)); },
    pulse(u) { return doPulse(st, u); }, detect(u) { return doDetect(st, u); },
    cpReached(u) { return u.passed; }, inZone(u) { const c = coreGoal(st, u); return c && cheb(u.x, u.z, c.x, c.z) <= 1.5; }
  };
}
function doPulse(st, u) {
  if (u.cls !== 'disruptor' || u.pulseCd > 0 || u.bat < 15) return false;
  u.pulseCd = BOT.disruptor.pulseCd; u.bat -= 20;
  const r = BOT.disruptor.pulseR, hit = [];
  st.devs.forEach(d => {
    if (d.team === u.team || d.hp <= 0 || dist(d.x, d.z, u.x, u.z) > r) return;
    if (DEV[d.k].pow > 0) { d.off = Math.max(d.off, BOT.disruptor.off); hit.push(d.id); }
    if (d.k === 'gen') { hurtDev(st, d, 45); d.off = Math.max(d.off, 30); hit.push(d.id); }
    if (d.k === 'cable' && dist(d.x, d.z, u.x, u.z) <= 1.3) { d.cut = true; hit.push(d.id); }
    if (d.k === 'gate' && !d.open) d.open = true;
  });
  st.dirtyPow = true; emit(st, { e: 'pulse', u: u.id, x: u.x, z: u.z, hit }); return true;
}
function doDetect(st, u) {
  if (u.detectCd > 0) return false; u.detectCd = 80;
  st.devs.forEach(d => { if (d.team !== u.team && d.k === 'trap' && dist(d.x, d.z, u.x, u.z) <= 4.5) st.know[u.team].traps.add(d.id); });
  emit(st, { e: 'scan', u: u.id, x: u.x, z: u.z }); return true;
}

// ---------- خطوة المحاكاة ----------
export function step(st) {
  if (st.over) return;
  st.ev = []; st.tick++; st.t = +(st.tick * TICK).toFixed(2); st.firedTrap = new Set(st.pendingFired || []); st.pendingFired = [];
  if (st.tick % (CMD_REGEN / TICK) === 0) st.cmd = st.cmd.map(c => Math.min(CMD_MAX, c + 1));
  // مؤقتات الأجهزة
  for (const d of st.devs) {
    if (d.off > 0) { d.off--; if (d.off === 0) st.dirtyPow = true; }
    if (d.trip > 0) { d.trip--; if (d.trip === 0) st.dirtyPow = true; }
    if (d.cd > 0) d.cd--; if (d.surge > 0) d.surge--; if (d.lock > 0) d.lock--;
    if (d.k === 'trap' && !d.armed && d.hp > 0) { d.rearm--; if (d.rearm <= 0) d.armed = true; }
  }
  if (st.dirtyPow) {
    const before = st.devs.map(d => d.pw);
    powerAll(st);
    // الحمل الزائد يفصل الشبكة لحظياً ثم تعود الأجهزة حسب الأولوية
    for (const team of [0, 1]) for (const c of st.grid[team]) {
      const key = c.ids.join(','); st.overKey = st.overKey || [{}, {}];
      if (c.over && !st.overKey[team][key]) { st.overKey[team][key] = 1; st.devs.forEach(d => { if (c.ids.includes(d.id) && DEV[d.k].pow > 0) d.trip = 20; }); emit(st, { e: 'trip', team, ids: c.ids }); powerAll(st); }
      if (!c.over) delete st.overKey[team][key];
    }
    st.devs.forEach((d, k) => { if (before[k] !== d.pw && DEV[d.k].pow > 0) emit(st, { e: d.pw ? 'pwon' : 'pwoff', d: d.id }); });
  }
  // برامج القواعد (الأتمتة الدفاعية)
  st.baseAgent = st.baseAgent || [{ kind: 'base', active: [] }, { kind: 'base', active: [] }];
  for (const team of [0, 1]) { const ctx = ctxFor(st, team); runProgram(st.plans[team].base || [], st.brains[team], st.baseAgent[team], ctx); }
  // الروبوتات: الدماغ ثم الحركة
  for (const u of st.units) {
    if (u.dead) continue;
    if (u.stun > 0) u.stun = Math.max(0, u.stun - TICK);
    if (u.faceT > 0) { u.faceT -= TICK; if (u.faceT <= 0) u.face = 'norm'; }
    if (u.pulseCd > 0) u.pulseCd--; if (u.detectCd > 0) u.detectCd--; if (u.revealed > 0) u.revealed--; if (u.lureT > 0) u.lureT--; else u.lure = null;
    const ctx = ctxFor(st, u.team);
    if (u.held) { u.intent = { t: 'hold' }; u.active = []; }
    else {
      const prog = (st.plans[u.team].programs || {})[u.cls] || DEFAULT_PROGRAMS[u.cls];
      const prev = u.intent && JSON.stringify({ t: u.intent.t, lane: u.intent.lane, cls: u.intent.cls });
      runProgram(prog, u.brain, u, ctx);
      const now = u.intent && JSON.stringify({ t: u.intent.t, lane: u.intent.lane, cls: u.intent.cls });
      if (now !== prev) u.repath = 0;
    }
    // الإغراء بالخدعة يغلب البرنامج
    if (u.lure) { const d = st.devs.find(x => x.id === u.lure); if (d && d.alive) u.intent = { t: 'core' }; }
  }
  // الاشتباك يُحسب من مواقع بداية النبضة للطرفين معاً (عدالة التحديث المتزامن)
  for (const u of st.units) if (!u.dead) u.fighting = st.units.some(v => v.team !== u.team && !v.dead && dist(v.x, v.z, u.x, u.z) < 0.95);
  for (const u of st.units) if (!u.dead) moveUnit(st, u);
  // التفاف: فصل الروبوتات المتلاصقة
  const live = st.units.filter(u => !u.dead);
  for (let a = 0; a < live.length; a++) for (let b = a + 1; b < live.length; b++) {
    const A = live[a], B = live[b]; if (A.team !== B.team) continue; const dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz);
    if (d > 0.001 && d < 0.55) { const p = (0.55 - d) / 2, nx = dx / d * p, nz = dz / d * p; nudge(st, A, -nx, -nz); nudge(st, B, nx, nz); }
  }
  // الأبراج
  for (const d of st.devs) {
    if (d.hp <= 0 || !d.pw || d.off > 0) continue;
    if (d.k === 'electric' && d.cd <= 0) {
      let best = null, bv = Infinity; const ec = CORE[d.team];
      for (const v of live) { if (v.team === d.team || v.dead || dist(v.x, v.z, d.x, d.z) > DEV.electric.rng) continue; if (!isVisibleTo(st, d.team, v) && !(v.revealed > 0)) continue; const val = dist(v.x, v.z, ec.x, ec.z); if (val < bv) { bv = val; best = v; } }
      if (best) { hurt(st, best, DEV.electric.dmg, d); best.stun = Math.max(best.stun, DEV.electric.stun); if (best.face === 'norm') { best.face = 'shock'; best.faceT = 1; } d.cd = DEV.electric.cd; emit(st, { e: 'zap', d: d.id, u: best.id, x: best.x, z: best.z }); }
    }
    if (d.k === 'magnet') {
      const P = DEV.magnet, r = P.rng + (d.surge > 0 ? 1.2 : 0), k = (d.surge > 0 ? 2.4 : 1) * P.pull;
      for (const v of live) { if (v.team === d.team || v.dead) continue; const dd = dist(v.x, v.z, d.x, d.z); if (dd > r || dd < 0.75) continue; const m = BOT[v.cls].mag * k * TICK; nudge(st, v, (d.x - v.x) / dd * m, (d.z - v.z) / dd * m); v.slow = 3; v.pulled = d.id; }
    }
  }
  // قوس النواة الدفاعي: يصيب أقرب مهاجمَين
  st.coreCd = st.coreCd || [0, 0];
  for (const team of [0, 1]) {
    if (st.coreCd[team] > 0) { st.coreCd[team]--; continue; }
    const c = CORE[team], tg = live.filter(v => v.team !== team && !v.dead && dist(v.x, v.z, c.x, c.z) <= CORE_DEF.rng).sort((a, b) => dist(a.x, a.z, c.x, c.z) - dist(b.x, b.z, c.x, c.z)).slice(0, CORE_DEF.chain);
    if (tg.length) { tg.forEach(v => hurt(st, v, CORE_DEF.dmg, null)); st.coreCd[team] = CORE_DEF.cd; emit(st, { e: 'corezap', team, us: tg.map(v => v.id) }); }
  }
  // قتال قريب بين الروبوتات
  const blows = [];
  for (const u of live) {
    if (u.dead || u.stun > 0) continue;
    let tgt = null, td = 1.05;
    for (const v of live) if (v.team !== u.team && !v.dead) { const dd = dist(u.x, u.z, v.x, v.z); if (dd < td - 1e-9) { td = dd; tgt = v; } }
    if (tgt) { blows.push([tgt, BOT[u.cls].dps * TICK, u]); u.fight = tgt.id; if (st.tick % 4 === u.id % 4) emit(st, { e: 'hit', u: u.id, v: tgt.id, x: tgt.x, z: tgt.z }); } else u.fight = 0;
  }
  for (const [v, a, u] of blows) hurt(st, v, a, u);
  for (const u of live) {
    if (u.dead) continue;
    // المهندس يصلح من حوله
    if (u.cls === 'engineer') for (const v of live) if (v.team === u.team && v !== u && v.hp < v.mx && dist(u.x, u.z, v.x, v.z) <= BOT.engineer.repR) { v.hp = Math.min(v.mx, v.hp + BOT.engineer.rep * TICK); if (st.tick % 8 === 0) emit(st, { e: 'heal', u: u.id, v: v.id }); }
    // الكشّاف يرى الفخاخ
    if (u.cls === 'scout') st.devs.forEach(d => { if (d.team !== u.team && d.k === 'trap' && dist(d.x, d.z, u.x, u.z) <= BOT.scout.see && !st.know[u.team].traps.has(d.id)) { st.know[u.team].traps.add(d.id); emit(st, { e: 'spot', u: u.id, d: d.id, x: d.x, z: d.z }); } });
    // اكتشاف مولدات الخصم
    st.devs.forEach(d => { if (d.team !== u.team && d.k === 'gen' && dist(d.x, d.z, u.x, u.z) <= 5 && !st.know[u.team].gens.has(d.id)) { st.know[u.team].gens.add(d.id); emit(st, { e: 'genfound', team: u.team, d: d.id }); } });
  }
  // السيطرة على النواة
  for (const team of [0, 1]) {
    const e = 1 - team, c = CORE[e];
    const att = live.filter(u => u.team === team && !u.dead && u.stun <= 0 && cheb(u.x, u.z, c.x, c.z) <= 1.6).length;
    const def = live.filter(u => u.team === e && !u.dead && cheb(u.x, u.z, c.x, c.z) <= 1.6).length;
    if (att > 0 && def === 0) { st.hold[team] += TICK; st.total[team] += TICK; st.best[team] = Math.max(st.best[team], st.hold[team]); if (Math.abs(st.hold[team] - TICK) < 1e-6) emit(st, { e: 'capstart', team }); }
    else { if (st.hold[team] > 0) emit(st, { e: 'capstop', team, contested: def > 0 }); st.hold[team] = 0; }
  }
  // نهاية المباراة
  const won = [0, 1].filter(t => st.hold[t] >= HOLD_WIN - 1e-6);
  if (won.length) finish(st, won.length === 2 ? -1 : won[0], 'capture');
  else if (st.t >= PHASE_T.siege - 1e-6) finish(st, tieBreak(st), 'time');
  else if ([0, 1].some(t => !st.units.some(u => u.team === t && !u.dead))) { const alive = [0, 1].map(t => st.units.some(u => u.team === t && !u.dead)); if (!alive[0] && !alive[1]) finish(st, tieBreak(st), 'wiped'); }
  if (st.tick % 5 === 0) record(st);
}
// كسر التعادل: أطول سيطرة متصلة، ثم مجموع زمن السيطرة، ثم قيمة الروبوتات الباقية
export function tieBreak(st) {
  const v = t => st.units.filter(u => u.team === t && !u.dead).reduce((s, u) => s + BOT[u.cls].cost * u.hp / u.mx, 0);
  const keys = [st.best, st.total, [v(0), v(1)]];
  for (const k of keys) if (Math.abs(k[0] - k[1]) > 0.05) return k[0] > k[1] ? 0 : 1;
  return -1;
}
function finish(st, winner, how) {
  st.over = true;
  const alive = t => st.units.filter(u => u.team === t && !u.dead).length;
  st.res = { winner, how, t: st.t, best: [...st.best], total: [...st.total], alive: [alive(0), alive(1)] };
  emit(st, { e: 'end', winner, how }); record(st);
}
function record(st) {
  st.rec.push({ t: st.t, hold: [...st.hold], u: st.units.map(u => [u.id, +u.x.toFixed(2), +u.z.toFixed(2), Math.round(u.hp), u.dead ? 1 : 0, u.stun > 0 ? 1 : 0, u.face, +u.heading.toFixed(2)]),
    d: st.devs.map(d => [d.id, Math.round(d.hp), d.pw ? 1 : 0, d.open ? 1 : 0, d.armed ? 1 : 0, d.off > 0 ? 1 : 0, d.cut ? 1 : 0, d.alive ? 1 : 0]) });
}
function passable(st, x, z, team) { const xi = Math.round(x), zi = Math.round(z); const c = cellAt(xi, zi); if (c === '#' || c === 'o') return false; const d = st.devAt[idx(xi, zi)]; if (d && d.hp > 0 && DEV[d.k].block) return false; if (d && d.k === 'gate' && d.hp > 0 && !d.open) return false; void team; return true; }
function nudge(st, u, dx, dz) { const nx = u.x + dx, nz = u.z + dz; if (passable(st, nx, nz, u.team)) { u.x = nx; u.z = nz; } else if (passable(st, nx, u.z, u.team)) u.x = nx; else if (passable(st, u.x, nz, u.team)) u.z = nz; }

function moveUnit(st, u) {
  u.px = u.x; u.pz = u.z; u.moving = false;
  const I = u.intent; if (!I || I.t === 'hold' || I.t === 'wait') { idleCharge(st, u); return; }
  if (u.stun > 0) return;
  // اشتباك: يتوقف ليقاتل من يلامسه من الخصم
  if (u.fighting) return;
  // نقطة التفتيش في منتصف الممر
  const lane = st.forced[u.team][u.cls] || u.lane;
  if (lane && !u.passed) { const m = laneMid(lane); if (Math.abs(u.x - m.x) < 1.2 && Math.abs(u.z - m.z) < 1.6) { u.passed = true; u.repath = 0; emit(st, { e: 'cp', u: u.id, lane }); } }
  if (I.t === 'core') { const c = coreGoal(st, u); if (c && cheb(u.x, u.z, c.x, c.z) <= 1.2 && (!lane || u.passed)) { if (!c.real && c.dev) { st.know[u.team].fake.add(c.dev.id); u.face = 'shock'; u.faceT = 2; emit(st, { e: 'fake', u: u.id, d: c.dev.id, x: c.x, z: c.z }); u.repath = 0; u.lure = null; } else { idleCharge(st, u); return; } } }
  if (I.t === 'gen' && u.target && u.target.hp > 0 && cheb(u.x, u.z, u.target.x, u.target.z) <= 1.2) { hurtDev(st, u.target, BOT[u.cls].dps * 1.5 * TICK); if (st.tick % 6 === 0) emit(st, { e: 'bash', u: u.id, d: u.target.id }); return; }
  if (I.t === 'repair' && u.target && dist(u.x, u.z, u.target.x, u.target.z) <= 1.5) { const d = u.target; if (d.k === 'cable' && d.cut) { d.cut = false; st.dirtyPow = true; emit(st, { e: 'fix', u: u.id, d: d.id }); } else { d.hp = Math.min(d.mx, d.hp + 25 * TICK); if (d.hp >= d.mx) st.dirtyPow = true; } if (st.tick % 8 === 0) emit(st, { e: 'fixing', u: u.id, d: d.id }); return; }
  if (I.t === 'charge') { const g = nearestOwn(st, u, d => d.k === 'gen' && d.hp > 0); const c = g || CORE[u.team]; if (cheb(u.x, u.z, c.x, c.z) <= 1.3) { idleCharge(st, u, true); return; } }
  if (I.t === 'home') { const c = CORE[u.team]; if (cheb(u.x, u.z, c.x, c.z) <= 1.3) { idleCharge(st, u); return; } }
  if (u.repath-- <= 0 || !u.path || u.pk >= u.path.length) { planPath(st, u); u.repath = 20; }
  if (!u.path || u.pk >= u.path.length) return;
  let ni = u.path[u.pk], tx = ix(ni), tz = iz(ni);
  // بوابة مغلقة أمامه: يحاول اختراقها إن لم يجد طريقاً آخر
  const gd = st.devAt[ni];
  if (gd && gd.k === 'gate' && gd.hp > 0 && !gd.open && gd.team !== u.team) {
    if (dist(u.x, u.z, tx, tz) < 1.05) { hurtDev(st, gd, BOT[u.cls].dps * TICK); if (gd.hp <= 0) st.dirtyPow = true; if (st.tick % 5 === 0) emit(st, { e: 'bash', u: u.id, d: gd.id }); u.face = u.face === 'norm' ? 'angry' : u.face; return; }
  }
  if (!passable(st, tx, tz, u.team) && !(gd && gd.k === 'gate')) { u.repath = 0; return; }
  const B = BOT[u.cls]; let spd = B.spd * (u.bat <= 0 ? 0.35 : 1) * (u.slow > 0 ? 0.6 : 1);
  if (u.slow > 0) u.slow--;
  const dx = tx - u.x, dz = tz - u.z, d = Math.hypot(dx, dz), stp = spd * TICK;
  if (d <= stp) { u.x = tx; u.z = tz; u.pk++; checkTrap(st, u); }
  else { u.x += dx / d * stp; u.z += dz / d * stp; if (d < 0.5) checkTrap(st, u); }
  u.heading = Math.atan2(dx, dz); u.moving = true;
  u.bat = Math.max(0, u.bat - (u.cls === 'scout' ? 0.06 : 0.08));
}
function idleCharge(st, u, force = false) {
  const g = nearestOwn(st, u, d => d.k === 'gen' && d.hp > 0 && d.pw);
  const c = CORE[u.team];
  if (force || (g && cheb(u.x, u.z, g.x, g.z) <= 1.5) || cheb(u.x, u.z, c.x, c.z) <= 1.5) u.bat = Math.min(100, u.bat + 1.2);
}
function checkTrap(st, u) {
  const d = st.devAt[idx(Math.round(u.x), Math.round(u.z))];
  if (d && d.k === 'trap' && d.team !== u.team && d.armed && d.hp > 0) { fireTrap(st, d, null); }
}

// ---------- البرامج الافتراضية (قوالب جاهزة للمبتدئين) ----------
let bid = 1000; const B = (o) => ({ id: 'p' + (bid++), ...o });
export const PRESETS = {
  direct:  () => [B({ op: 'if', c: { k: 'battery_lt', v: 20 }, then: [B({ op: 'return' })], else: [] }), B({ op: 'move', to: 'core' })],
  safe:    () => [B({ op: 'if', c: { k: 'trap_ahead' }, then: [B({ op: 'detect' }), B({ op: 'route', lane: 'N' })], else: [] }), B({ op: 'if', c: { k: 'battery_lt', v: 30 }, then: [B({ op: 'return' })], else: [] }), B({ op: 'move', to: 'core' })],
  guard:   () => [B({ op: 'if', c: { k: 'core_threat' }, then: [B({ op: 'move', to: 'home' })], else: [B({ op: 'move', to: 'home' })] })],
  flank:   () => [B({ op: 'route', lane: 'S' }), B({ op: 'move', to: 'core' })],
  escort:  () => [B({ op: 'follow', cls: 'shield' })],
  disrupt: () => [B({ op: 'if', c: { k: 'device_near', v: 2.5 }, then: [B({ op: 'pulse' })], else: [] }), B({ op: 'move', to: 'core' })],
  fixer:   () => [B({ op: 'if', c: { k: 'need_repair' }, then: [B({ op: 'repair' })], else: [B({ op: 'follow', cls: 'shield' })] })],
  scout:   () => [B({ op: 'if', c: { k: 'trap_ahead' }, then: [B({ op: 'detect' })], else: [] }), B({ op: 'move', to: 'core' })],
  raid:    () => [B({ op: 'if', c: { k: 'gen_found' }, then: [B({ op: 'move', to: 'gen' })], else: [B({ op: 'move', to: 'core' })] })]
};
export const DEFAULT_PROGRAMS = { shield: PRESETS.direct(), speed: PRESETS.safe(), engineer: PRESETS.fixer(), scout: PRESETS.scout(), disruptor: PRESETS.disrupt() };

// تشغيل كامل بلا رسم (للاختبار والذكاء الاصطناعي)
export function runAll(st, onTick) { while (!st.over) { if (onTick) onTick(st); step(st); } return st.res; }
export { LANES, LANE_KEYS, dist, cheb };
