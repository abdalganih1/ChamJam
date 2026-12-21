// حصار العقول — قلعة حلب: منطق المراحل والواجهة
import * as THREE from 'three';
import { View } from './gfx/view.js';
import { cx, cz } from './gfx/env.js';
import { createMatch, step, canPlace, planCost, defaultPlan, act, launch, useTool, runAll, PRESETS, DEFAULT_PROGRAMS, powerGrid } from './sim/sim.js';
import { aiPlan, aiTick, AI_LEVELS } from './sim/ai.js';
import { astar } from './sim/path.js';
import { cellAt, laneMid } from './sim/rules.js';
import { W, H, TICK, DEV, BOT, BOT_KEYS, BUILD_BUDGET, ARMY_BUDGET, ARMY_MAX, HOLD_WIN, CMD_MAX, PHASE_T, TOOLS, ACTS, CORE, LANES } from './sim/rules.js';
import { Editor, CLS_ICON, CLS_N, LANE_N, blockLabel, newId } from './ui/blocks.js';
import { renderIcons } from './ui/icons.js';
import * as AU from './ui/audio.js';
import { fitCard, idleHint, firstVisible, visible } from './ux.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const Q = new URLSearchParams(location.search);
const EMBED = window.parent !== window;
const fmt = s => { s = Math.max(0, Math.ceil(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };

// ---------- الحالة ----------
const G = {
  phase: 'setup', level: Math.min(+(localStorage.getItem('siege.level') ?? 0), localStorage.getItem('siege.won0') === '1' ? 1 : 0), tools: JSON.parse(localStorage.getItem('siege.tools') || '["glove","analyzer"]'),
  plan: null, enemy: null, st: null, preview: null, tool: null, undo: [], timeLeft: 0, paused: false, speed: 1, acc: 0, seed: (Math.random() * 1e6) | 0,
  edTarget: 'shield', aim: null, slow: 0, killLog: [], rec: null, replay: null, icons: {}, testing: false
};
const view = new View($('#cv'), { low: Q.has('low') });
window.__siege = { G, view };

// ---------- أدوات صغيرة ----------
let toastT = 0;
function toast(msg, kind = '', ms = 1800) { const t = $('#toast'); t.textContent = msg; t.className = kind; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, ms); }
function banner(msg, cls = '') { const b = $('#banner'); b.hidden = true; void b.offsetWidth; b.textContent = msg; b.className = cls; b.hidden = false; clearTimeout(b._t); b._t = setTimeout(() => b.hidden = true, 1900); }
function img(key, fallback) { return G.icons[key] ? `<img src="${G.icons[key]}" alt="">` : `<div class="em">${fallback}</div>`; }
const DEV_EMOJI = { wall: '🧱', electric: '⚡', magnet: '🧲', detect: '📡', gate: '🚪', gen: '🔋', trap: '⚠️', decoy: '🎭', cable: '〰️' };
const DEV_SHORT = { wall: 'جدار', electric: 'كهربائي', magnet: 'مغناطيس', detect: 'كشف', gate: 'بوابة', gen: 'مولّد', trap: 'فخ', decoy: 'خدعة', cable: 'كابل' };
const TOOL_ICON = { glove: '🧤', swarm: '🫒', analyzer: '📶' };

// ---------- الإعداد ----------
// قاعدة المشروع: كل مهمة = مرحلتين بالضبط → ١ المبتدئ، ٢ المهندس (بتنفتح بعد ربح ١)
const STAGES = 2;
function setupScreen() {
  const open2 = localStorage.getItem('siege.won0') === '1';
  $('#levels').innerHTML = AI_LEVELS.slice(0, STAGES).map((l, i) => `<div class="ch${i === G.level ? ' on' : ''}${i && !open2 ? ' lock' : ''}" data-i="${i}"><div class="ico">${i && !open2 ? '🔒' : ['🤖', '🛠️'][i]}</div><b>${i + 1}. ${l.n}</b><small>${l.d}</small></div>`).join('');
  $('#tools').innerHTML = Object.entries(TOOLS).map(([k, t]) => `<div class="ch${G.tools.includes(k) ? ' on' : ''}" data-k="${k}"><div class="ico">${TOOL_ICON[k]}</div><b>${t.n}</b><small>${t.d}</small></div>`).join('');
  $$('#levels .ch').forEach(el => el.onclick = () => { if (+el.dataset.i && !open2) { toast('اربح المرحلة ١ أول', 'bad'); AU.sfx('bad'); return; } G.level = +el.dataset.i; localStorage.setItem('siege.level', G.level); AU.initAudio(); AU.sfx('click'); setupScreen(); });
  $$('#tools .ch').forEach(el => el.onclick = () => { const k = el.dataset.k; AU.initAudio(); if (G.tools.includes(k)) G.tools = G.tools.filter(x => x !== k); else { G.tools.push(k); if (G.tools.length > 2) G.tools.shift(); } AU.sfx('click'); localStorage.setItem('siege.tools', JSON.stringify(G.tools)); setupScreen(); });
  $('#bStart').classList.toggle('wait', G.tools.length !== 2);
  if (G.icons.r_shield) { $('#vsHero').src = G.icons.r_shield; $('#vsBot').src = G.icons.e_disruptor || G.icons.e_shield; }
}
$('#bStart').onclick = () => { if (G.tools.length !== 2) { toast('اختر أداتين', 'bad'); AU.sfx('bad'); return; } AU.initAudio(); startMatch(); };

function startMatch() {
  G.speed = 1;
  G.seed = (Math.random() * 1e6) | 0;
  G.plan = defaultPlan(0); G.plan.programs = {}; G.plan.army = []; G.plan.base = []; G.plan.lane = {}; G.plan.heldCls = {};
  for (const k of BOT_KEYS) G.plan.programs[k] = JSON.parse(JSON.stringify(DEFAULT_PROGRAMS[k]));
  G.enemy = aiPlan(1, G.level, G.seed);
  G.undo = []; G.st = null; G.replay = null; G.slow = 0; G.lanes = { N: [], M: [], S: [] }; G.lane = 'M';
  $('#setup').hidden = true; $('#end').hidden = true; $('#hud').hidden = false;
  view.cityLit = 0; view.nightT = 0; resetCores();
  enterBuild();
}

// ---------- المرحلة 1: البناء ----------
function enterBuild() {
  G.phase = 'build'; G.timeLeft = PHASE_T.build; G.tool = 'electric';
  showOnly(['#buildBar', '#buildSide', '#bConfirm']); $('#bConfirm').className = 'go'; $('#phaseName').textContent = 'البناء';
  view.showGrid(true); view.focus('own'); view.heroBase = 'think'; view.pose('think', 3);
  AU.music('build'); AU.sfx('phase'); banner('ابنِ دفاعك', 'tq');
  refreshPreview(); buildBar();
}
function buildBar() {
  const left = BUILD_BUDGET - planCost(G.plan.devs);
  $('#buildBar').innerHTML = ['electric', 'magnet', 'detect', 'wall', 'trap', 'gen', 'gate', 'decoy', 'cable'].map(k =>
    `<button class="tool${G.tool === k ? ' on' : ''}${DEV[k].cost > left ? ' off' : ''}" data-k="${k}" title="${DEV[k].n}">${k === 'cable' ? `<div class="em">〰️</div>` : img('d_' + k, DEV_EMOJI[k])}<span class="cost">${DEV[k].cost}</span><span class="nm">${DEV_SHORT[k]}</span></button>`).join('');
  $$('#buildBar .tool').forEach(b => b.onclick = () => { const k = b.dataset.k; G.tool = G.tool === k ? null : k; AU.sfx('click'); buildBar(); hideCtx(); if (G.tool) { const r = DEV[G.tool].rng; toast(DEV[G.tool].n + (r ? ` · مدى ${r}` : '') + (DEV[G.tool].pow > 0 ? ` · ${DEV[G.tool].pow}⚡` : DEV[G.tool].pow < 0 ? ` · +${-DEV[G.tool].pow}⚡` : '')); } });
  hud();
}
function refreshPreview() {
  // مباراة مؤقتة لعرض الشبكة الكهربائية والأجهزة كما ستعمل فعلاً
  const st = createMatch({ seed: 1, plans: [{ ...G.plan, army: [] }, defaultPlan(1)] });
  G.preview = st; view.st = st;
  view.syncDevices(st.devs.filter(d => d.team === 0).map(d => ({ ...d, id: 0 })), null);
  hud();
}
function pushUndo() { G.undo.push(JSON.stringify(G.plan.devs)); if (G.undo.length > 80) G.undo.shift(); }
function placeAt(cell) {
  if (!G.tool || !cell) return false;
  const k = G.tool, ex = G.plan.devs.find(d => d.x === cell.x && d.z === cell.z);
  if (ex) { if (k === 'cable' && ex.k === 'cable') return false; openCtx(ex, cell); return false; }
  const r = canPlace(0, G.plan.devs, k, cell.x, cell.z);
  view.preview(k, cell, r.ok);
  if (!r.ok) { toast(r.why, 'bad'); AU.sfx('bad'); setTimeout(() => view.preview(null), 700); return false; }
  pushUndo(); G.plan.devs.push({ k, x: cell.x, z: cell.z, pri: 1 });
  AU.sfx('place'); view.fx.sparks(new THREE.Vector3(cx(cell.x), .3, cz(cell.z)), '#5ff2e0', 10, 2);
  setTimeout(() => view.preview(null), 350);
  refreshPreview(); buildBar(); return true;
}
function openCtx(d, cell) {
  const m = $('#ctxMenu'); const s = view.toScreen(cx(d.x), 1.2, cz(d.z));
  m.style.left = s.x + 'px'; m.style.top = s.y + 'px'; m.hidden = false;
  const pri = d.pri ?? 1, pw = DEV[d.k].pow > 0;
  m.innerHTML = (d.free ? '' : `<button data-a="move">✥</button>`) + (pw ? `<button data-a="pri">${pri === 0 ? '⭐⭐' : pri === 1 ? '⭐' : '·'}</button>` : '') + (d.free ? `<button disabled>🔒</button>` : `<button data-a="del">🗑️</button>`);
  const pd = G.preview && G.preview.devs.find(x => x.team === 0 && x.x === d.x && x.z === d.z);
  if (pd && pw) toast(`${DEV[d.k].n}: ${pd.pw ? 'يعمل ⚡' : pd.why || 'بلا كهرباء'}`, pd.pw ? 'good' : 'bad');
  m.querySelectorAll('button[data-a]').forEach(b => b.onclick = e => {
    e.stopPropagation(); const a = b.dataset.a; pushUndo();
    if (a === 'del' || a === 'move') { G.plan.devs = G.plan.devs.filter(x => x !== d); AU.sfx('remove'); if (a === 'move') { G.tool = d.k; toast('اختر المكان الجديد'); } }
    if (a === 'pri') { d.pri = pri === 0 ? 2 : pri === 1 ? 0 : 1; AU.sfx('click'); toast(d.pri === 0 ? 'أولوية عالية للكهرباء' : d.pri === 1 ? 'أولوية عادية' : 'أولوية منخفضة'); }
    hideCtx(); refreshPreview(); buildBar();
  });
}
function hideCtx() { $('#ctxMenu').hidden = true; }
$('#bUndo').onclick = () => { if (!G.undo.length) return; G.plan.devs = JSON.parse(G.undo.pop()); AU.sfx('remove'); refreshPreview(); buildBar(); };
$('#bTest').onclick = () => {
  // اختبار الدفاع: هجوم الخصم الحقيقي على تخطيطك (دون جيشك)
  const st = createMatch({ seed: G.seed, plans: [{ ...G.plan, army: [], base: G.plan.base }, aiPlan(1, G.level, G.seed)] });
  runAll(st, s => aiTick(s, 1, G.level));
  const fell = st.res.winner === 1; AU.sfx(fell ? 'alarm' : 'cap');
  toast(fell ? `🧪 سقطت النواة عند ${Math.round(st.res.t)}ث` : `🧪 صمدت ${Math.round(st.res.t)}ث ✔`, fell ? 'bad' : 'good', 2600);
  view.pose(fell ? 'frustrated' : 'celebrate', 2);
};
let camI = 0; const camCycle = () => { const opts = G.phase === 'build' ? ['overview', 'own', 'enemy'] : ['overview', 'own', 'enemy', 'cinema']; camI = (camI + 1) % opts.length; view.focus(opts[camI]); AU.sfx('click'); };
$('#bCam').onclick = camCycle; $('#bCam2').onclick = camCycle;

// ---------- المرحلة 2: البرمجة ----------
// ---------- المرحلة 2: خطة الهجوم باليد (على طريقة «برج الحصار»): اختر ممراً وأضف الروبوتات ----------
const LANE_COL = { N: '#7fd8ff', M: '#ffd36a', S: '#c79bff' };
const LANE_ICON = { N: '⬆️', M: '➡️', S: '🕳️' };
const HAND_PROGRAMS = () => {
  const B = o => ({ id: newId(), ...o });
  return {
    shield: [B({ op: 'move', to: 'core' })],
    speed: [B({ op: 'move', to: 'core' })],
    engineer: [B({ op: 'if', c: { k: 'need_repair' }, then: [B({ op: 'repair' })], else: [] }), B({ op: 'move', to: 'core' })],
    scout: [B({ op: 'if', c: { k: 'trap_ahead' }, then: [B({ op: 'detect' })], else: [] }), B({ op: 'move', to: 'core' })],
    disruptor: [B({ op: 'if', c: { k: 'device_near', v: 2.5 }, then: [B({ op: 'pulse' })], else: [] }), B({ op: 'move', to: 'core' })]
  };
};
function enterProgram() {
  G.phase = 'program'; G.timeLeft = PHASE_T.program; G.tool = null; hideCtx(); view.preview(null); view.showGrid(false);
  if (!G.lanes) G.lanes = { N: [], M: [], S: [] }; G.lane = G.lane || 'M';
  showOnly(['#planPanel', '#bConfirm']); $('#bConfirm').className = 'go plan'; $('#phaseName').textContent = 'جهّز جيشك';
  // نرى حصن الخصم (فخاخه مخفيّة) والطرق الثلاث إليه
  const pv = createMatch({ seed: 1, plans: [{ ...G.plan, army: [] }, { ...G.enemy, army: [] }] }); G.preview = pv; view.st = pv;
  view.syncDevices(pv.devs.map(d => ({ ...d, id: 0 })), pv.know[0]);
  view.focus('overview'); view.heroBase = 'think'; view.pose('think', 3); AU.music('program'); AU.sfx('phase'); banner('جهّز جيشك', 'tq');
  drawRoads(); planUI();
}
function lanePath(L) {
  const st = G.preview, blocked = i => { const x = i % W, z = (i / W) | 0, c = cellAt(x, z); if (c === '#' || c === 'o') return Infinity; const d = st.devAt[i]; return d && d.hp > 0 && DEV[d.k].block && d.team === 1 ? Infinity : 1; };
  const m = laneMid(L), mid = (m.z) * W + Math.round(m.x), from = CORE[0].z * W + CORE[0].x + 1, to = CORE[1].z * W + CORE[1].x;
  const a = astar(blocked, from, mid).path || [], b = astar(blocked, mid, to, i => { const x = i % W, z = (i / W) | 0; return Math.max(Math.abs(x - CORE[1].x), Math.abs(z - CORE[1].z)) <= 1; }).path || [];
  return [...a, ...b.slice(1)];
}
let roads = null;
function drawRoads() {
  if (roads) view.scene.remove(roads); roads = new THREE.Group(); view.scene.add(roads);
  for (const L of ['N', 'M', 'S']) {
    const path = lanePath(L), on = L === G.lane, col = LANE_COL[L];
    const mat = new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: on ? .95 : .35, toneMapped: false, depthWrite: false });
    const geo = new THREE.SphereGeometry(on ? .11 : .08, 8, 6);
    path.forEach((i, k) => { if (k % 1) return; const d = new THREE.Mesh(geo, mat); d.position.set(cx(i % W), .12, cz((i / W) | 0)); d.userData.k = k; roads.add(d); });
    if (path.length) { const end = path[path.length - 1]; const cone = new THREE.Mesh(new THREE.ConeGeometry(.22, .5, 12), mat); cone.position.set(cx(end % W), .5, cz((end / W) | 0)); cone.rotation.x = Math.PI; roads.add(cone); }
    // علامة الممر مع عدد روبوتاته
    const m = laneMid(L), c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d');
    x.fillStyle = on ? col : 'rgba(9,18,38,.85)'; x.beginPath(); x.arc(64, 64, 56, 0, 7); x.fill(); x.lineWidth = 6; x.strokeStyle = col; x.stroke();
    x.fillStyle = on ? '#08101e' : '#fff'; x.font = 'bold 54px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(G.lanes[L].length), 64, 68);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, toneMapped: false })); sp.scale.set(1.3, 1.3, 1); sp.position.set(cx(m.x), 2, cz(m.z)); sp.renderOrder = 30; sp.userData.lane = L; roads.add(sp);
  }
}
function planCostNow() { return ['N', 'M', 'S'].reduce((s, L) => s + G.lanes[L].reduce((a, k) => a + BOT[k].cost, 0), 0); }
function planCount() { return G.lanes.N.length + G.lanes.M.length + G.lanes.S.length; }
function planUI() {
  const left = ARMY_BUDGET - planCostNow();
  $('#laneRow').innerHTML = ['N', 'M', 'S'].map(L => `<button class="lane${G.lane === L ? ' on' : ''}" data-l="${L}" style="--lc:${LANE_COL[L]}"><b>${LANE_ICON[L]} ${LANE_N[L]}</b><div class="q">${G.lanes[L].map((k, i) => `<i data-i="${i}">${G.icons['r_' + k] ? `<img src="${G.icons['r_' + k]}">` : CLS_ICON[k]}</i>`).join('') || '<em>—</em>'}</div></button>`).join('');
  $('#unitRow').innerHTML = BOT_KEYS.map(k => `<button class="unit${BOT[k].cost > left || planCount() >= ARMY_MAX ? ' off' : ''}" data-k="${k}" title="${BOT[k].n}">${img('r_' + k, CLS_ICON[k])}<b class="un">${CLS_N[k] || BOT[k].n}</b><span>💰${BOT[k].cost}</span></button>`).join('') + `<div class="gold">💰 ${left}<small>${planCount()}/${ARMY_MAX}</small></div>`;
  $$('#laneRow .lane').forEach(b => b.onclick = e => { const i = e.target.closest('i'); const L = b.dataset.l; if (i) { G.lanes[L].splice(+i.dataset.i, 1); AU.sfx('remove'); } else { G.lane = L; AU.sfx('click'); } drawRoads(); planUI(); });
  $$('#unitRow .unit').forEach(b => b.onclick = () => addUnit(b.dataset.k));
}
function addUnit(k) {
  if (planCount() >= ARMY_MAX) { toast('الحد ' + ARMY_MAX + ' روبوتات', 'bad'); AU.sfx('bad'); return; }
  if (ARMY_BUDGET - planCostNow() < BOT[k].cost) { toast('الميزانية لا تكفي', 'bad'); AU.sfx('bad'); return; }
  G.lanes[G.lane].push(k); AU.sfx('place'); drawRoads(); planUI();
  const m = laneMid(G.lane); view.fx.sparks(new THREE.Vector3(cx(m.x), 1.5, cz(m.z)), LANE_COL[G.lane], 12, 2);
}
function commitPlan() {
  G.plan.army = []; for (const L of ['N', 'M', 'S']) for (const k of G.lanes[L]) G.plan.army.push({ cls: k, lane: L });
  G.plan.programs = HAND_PROGRAMS();
  // أتمتة القلعة تلقائية: إن بنيتَ بوابة أو خدعة أو برجاً تعمل «الفخ المثالي» وحدها
  G.plan.base = basePreset('perfect');
  if (roads) { view.scene.remove(roads); roads = null; }
}
const editor = new Editor($('#editor'), { onChange: p => { if (G.edTarget === 'base') G.plan.base = p; else G.plan.programs[G.edTarget] = p; markPreset(); }, sfx: AU.sfx });
function devRefs() { const cnt = {}; return G.plan.devs.map(d => { cnt[d.k] = (cnt[d.k] || 0) + 1; return d.k + ':' + cnt[d.k]; }).filter(r => /^(gate|electric|magnet|decoy|trap|detect)/.test(r)); }
function armyCost() { return G.plan.army.reduce((s, a) => s + BOT[a.cls].cost, 0); }
function armyUI() {
  const counts = {}; G.plan.army.forEach(a => counts[a.cls] = (counts[a.cls] || 0) + 1);
  $('#army').innerHTML = BOT_KEYS.map(k => `<div class="sq${G.edTarget === k ? ' on' : ''}${counts[k] ? '' : ' empty'}" data-k="${k}"><span class="cost">${BOT[k].cost}</span>${img('r_' + k, CLS_ICON[k])}<div class="cnt"><button data-d="-1">−</button><span>${counts[k] || 0}</span><button data-d="1">+</button></div></div>`).join('')
    + `<div class="sq${G.edTarget === 'base' ? ' on' : ''}" data-k="base"><div class="em">🏰</div><div class="cnt"><span>القلعة</span></div></div>`;
  $('#armyLeft').innerHTML = `💰<br>${ARMY_BUDGET - armyCost()}<br><small>${G.plan.army.length}/${ARMY_MAX}</small>`;
  $$('#army .sq').forEach(el => el.onclick = e => {
    const k = el.dataset.k, d = e.target.closest('button')?.dataset.d;
    if (d && k !== 'base') {
      if (+d > 0) { if (G.plan.army.length >= ARMY_MAX) { toast('الحد ' + ARMY_MAX + ' روبوتات', 'bad'); AU.sfx('bad'); return; } if (armyCost() + BOT[k].cost > ARMY_BUDGET) { toast('الميزانية لا تكفي', 'bad'); AU.sfx('bad'); return; } G.plan.army.push({ cls: k, lane: G.plan.lane[k], held: G.plan.heldCls[k] }); AU.sfx('place'); }
      else { const i = G.plan.army.map(a => a.cls).lastIndexOf(k); if (i >= 0) { G.plan.army.splice(i, 1); AU.sfx('remove'); } }
    }
    if (G.edTarget !== k) { G.edTarget = k; loadEditor(); } armyUI();
  });
}
function loadEditor() {
  const k = G.edTarget, kind = k === 'base' ? 'base' : 'bot';
  editor.load(k === 'base' ? G.plan.base : G.plan.programs[k], kind, k, devRefs());
  // خيارات الفرقة: المسار والانتظار
  if (k === 'base') $('#squadOpts').innerHTML = '';
  else {
    const ln = G.plan.lane[k] || '', held = !!G.plan.heldCls[k];
    $('#squadOpts').innerHTML = `<button id="sqLane">🛤️ ${ln ? LANE_N[ln] : 'تلقائي'}</button><button id="sqHeld">${held ? '⏸ ينتظر' : '▶ ينطلق'}</button>`;
    $('#sqLane').onclick = () => { const o = ['', 'N', 'M', 'S']; G.plan.lane[k] = o[(o.indexOf(G.plan.lane[k] || '') + 1) % 4]; G.plan.army.forEach(a => { if (a.cls === k) a.lane = G.plan.lane[k] || null; }); AU.sfx('click'); loadEditor(); };
    $('#sqHeld').onclick = () => { G.plan.heldCls[k] = !G.plan.heldCls[k]; G.plan.army.forEach(a => { if (a.cls === k) a.held = G.plan.heldCls[k]; }); AU.sfx('click'); loadEditor(); };
  }
  const P = k === 'base' ? BASE_PRESETS : { direct: 'مباشر', safe: 'آمن', flank: 'التفاف', escort: 'مرافقة', guard: 'حراسة', ...(k === 'engineer' ? { fixer: 'مُصلح' } : {}), ...(k === 'disruptor' ? { disrupt: 'تعطيل' } : {}), ...(k === 'scout' ? { scout: 'استطلاع' } : {}), raid: 'غارة' };
  $('#presets').innerHTML = Object.entries(P).map(([pk, n]) => `<button data-p="${pk}">${n}</button>`).join('');
  $$('#presets button').forEach(b => b.onclick = () => { const pk = b.dataset.p; editor.setProg(k === 'base' ? basePreset(pk) : PRESETS[pk]()); AU.sfx('snap'); });
  markPreset();
}
const BASE_PRESETS = { perfect: 'الفخ المثالي', lure: 'استدراج', none: 'بلا أتمتة' };
function basePreset(k) {
  const refs = devRefs(), g = refs.find(r => r.startsWith('gate')), e = refs.find(r => r.startsWith('electric')) || refs.find(r => r.startsWith('magnet')), dc = refs.find(r => r.startsWith('decoy'));
  const B = o => ({ id: newId(), ...o });
  if (k === 'none') return [];
  if (k === 'lure') return dc ? [B({ op: 'when', c: { k: 'enemies_at', dev: dc, v: 2 }, body: [B({ op: 'wait', s: 3 }), B({ op: 'decoy_off', dev: dc })] })] : [];
  // الفخ المثالي: عندما يدخل ٣ أعداء الممر: أغلق البوابة، انتظر، شغّل البرج بقوة، أطفئ الخدعة، أطلق روبوتات السرعة عبر طريق بديل
  const body = [];
  if (g) body.push(B({ op: 'gate', dev: g, open: false })); body.push(B({ op: 'wait', s: 1 }));
  if (e) body.push(B({ op: 'device', dev: e })); if (dc) body.push(B({ op: 'decoy_off', dev: dc }));
  body.push(B({ op: 'route', cls: 'speed', lane: 'S' })); body.push(B({ op: 'launch', cls: 'speed' }));
  const sensor = g || e || dc;
  return [B({ op: 'when', c: sensor ? { k: 'enemies_at', dev: sensor, v: 3 } : { k: 'core_threat' }, body })];
}
function markPreset() { /* لا حاجة لمطابقة دقيقة: الإعدادات نقطة بداية فقط */ }
$('#eUndo').onclick = () => editor.undo(); $('#eRedo').onclick = () => editor.redo();
$('#eTest').onclick = () => {
  const st = createMatch({ seed: G.seed, plans: [JSON.parse(JSON.stringify(G.plan)), aiPlan(1, G.level, G.seed)], tools: [G.tools, []] });
  runAll(st, s => aiTick(s, 1, G.level));
  const w = st.res.winner; AU.sfx(w === 0 ? 'cap' : 'alarm');
  toast(w === 0 ? `🧪 فوز عند ${Math.round(st.res.t)}ث ✔` : w === 1 ? `🧪 خسارة عند ${Math.round(st.res.t)}ث` : '🧪 تعادل', w === 0 ? 'good' : 'bad', 2600);
  view.pose(w === 0 ? 'celebrate' : 'frustrated', 2);
};
addEventListener('keydown', e => { if (G.phase === 'program' && (e.key === 'Delete' || e.key === 'Backspace')) editor.deleteSel(); if ((e.ctrlKey || e.metaKey) && e.key === 'z') { if (G.phase === 'program') editor.undo(); else if (G.phase === 'build') $('#bUndo').click(); } });

// ---------- المرحلة 3: الحصار ----------
function enterSiege() {
  // التحقق قبل التشغيل
  for (const k of [...new Set(G.plan.army.map(a => a.cls)), 'base']) {
    if (k !== 'base' && !G.plan.programs[k]) continue;
    editor.load(k === 'base' ? G.plan.base : G.plan.programs[k], k === 'base' ? 'base' : 'bot', k, devRefs());
    if (editor.errs.length && G.timeLeft > 0) { G.edTarget = k; armyUI(); loadEditor(); toast('⚠️ ' + editor.errs[0].msg, 'bad', 2600); AU.sfx('bad'); return false; }
  }
  if (!G.plan.army.length) { toast('أضف روبوتاً واحداً على الأقل', 'bad'); AU.sfx('bad'); return false; }
  // على طريقة «برج الحصار»: جولتان. أولاً يهاجم زيرو حصنك، ثم يهاجم جيشك حصنه. الأسرع في إسقاط الراية يفوز.
  G.runs = []; G.alt = null; hideCtx(); view.preview(null); view.showGrid(false);
  startRun(0); return true;
}
function startRun(i) {
  const att = i === 0 ? 1 : 0, mine = JSON.parse(JSON.stringify(G.plan)), en = JSON.parse(JSON.stringify(G.enemy));
  if (att === 1) mine.army = []; else en.army = [];
  const run = { i, att, plans: [JSON.parse(JSON.stringify(mine)), JSON.parse(JSON.stringify(en))], log: [], stats: newStats(), seed: G.seed + i, tools: [G.tools, []] };
  G.runs[i] = run; G.run = run; G.planAtStart = run.plans[0]; G.log = run.log; G.stats = run.stats;
  G.st = createMatch({ seed: run.seed, plans: [mine, en], tools: run.tools });
  G.phase = 'siege'; G.timeLeft = PHASE_T.siege; G.flagFall = [0, 0];
  if (Q.has('ff')) { while (!G.st.over) { aiTick(G.st, 1, G.level); step(G.st); collect(G.st, run.stats); } }
  view.st = G.st; view.viewTeam = 0; view.blockName = u => { const id = (u.active || [])[u.active.length - 1]; const b = id && findBlock(G.st.plans[0].programs[u.cls] || [], id); return b ? '▶ ' + blockLabel(b) : (u.held ? '⏸' : ''); };
  // نعيد بناء مجسّمات الوحدات والأجهزة للجولة الجديدة
  view.syncUnits([], 1); view.syncDevices([], null);
  showOnly(['#siegeBar', '#siegeSide', '#capBars']); $('#phaseName').textContent = att === 1 ? '🛡 دفاعك' : '⚔ حصارك';
  $('#capBars .t0').hidden = att !== 0; $('#capBars .t1').hidden = att !== 1;
  view.focus(att === 1 ? 'own' : 'overview'); view.heroBase = att === 1 ? 'observe' : 'command'; view.pose(att === 1 ? 'surprise' : 'command', 2);
  AU.music('siege'); AU.sfx('phase'); banner(att === 1 ? 'زيرو يهاجم حصنك!' : 'أسقط رايتهم!', att === 1 ? 'red' : 'tq');
  G.acc = 0; G.killLog = []; G.aim = null; G.speed = G.speed || 1; $('#bSpeed').textContent = G.speed + '×'; $('#bSpeed').classList.toggle('fast', G.speed > 2);
  siegeBar();
}
function finishRun() {
  const st = G.st, r = G.run; r.st = st;
  r.fell = st.res.winner === r.att && st.res.how === 'capture'; r.t = r.fell ? st.res.t : null; r.dmg = Math.min(1, st.res.best[r.att] / HOLD_WIN);
  G.phase = 'between'; showOnly(['#capBars']); hidePick(); G.aim = null; aimTag();
  const mine = r.att === 0;
  if (r.fell) { G.flagFall[1 - r.att] = 1; AU.sfx(mine ? 'win' : 'lose'); banner(mine ? `سقطت رايتهم في ${Math.round(r.t)}ث!` : `سقطت رايتك في ${Math.round(r.t)}ث`, mine ? 'tq' : 'red'); view.pose(mine ? 'celebrate' : 'frustrated', 3); }
  else { AU.sfx(mine ? 'lose' : 'win'); banner(mine ? 'صمد حصنهم' : 'صمد حصنك!', mine ? 'red' : 'tq'); view.pose(mine ? 'frustrated' : 'celebrate', 3); }
  setTimeout(() => { if (G.phase !== 'between') return; if (r.i === 0) startRun(1); else endMatch(); }, 3000);
}
function findBlock(list, id) { for (const b of list) { if (b.id === id) return b; for (const s of ['then', 'else', 'body']) if (b[s]) { const r = findBlock(b[s], id); if (r) return r; } } return null; }
const ACT_ICON = { redirect: '🔀', trap: '💥', gate: '🚪', decoy: '🎭', repair: '🔧', power: '⚡', rule: '📝', reinf: '➕' };
const ACT_SHORT = { redirect: 'وجّه فرقة', trap: 'فجّر فخ', gate: 'سكّر بوابة', decoy: 'شغّل خدعة', repair: 'صلّح الكابل', power: 'طاقة لجهاز', rule: 'قاعدة', reinf: 'تعزيزات' };
const TOOL_SHORT = { glove: 'افتح بواباتهم', swarm: 'سرب يصلّح ويكشف', analyzer: 'اكشف الإشارات' };
// متى بيفيد كل زر؟ إذا صار وقته، بيضوي الزر لحاله لحتى يفهم اللاعب لشو هو
function needs() { const st = G.st, n = new Set(); if (!st) return n; const mine = st.devs.filter(d => d.team === 0);
  if (mine.some(d => (d.k === 'cable' && d.cut) || (d.k === 'gen' && d.hp > 0 && d.hp < d.mx))) { n.add('repair'); n.add('tool:swarm'); }
  const foes = st.units.filter(u => u.team !== 0 && !u.dead), near = (d, r) => foes.some(u => Math.hypot(u.x - d.x, u.z - d.z) <= r);
  if (mine.some(d => d.k === 'trap' && d.hp > 0 && near(d, 1.6))) n.add('trap'); if (mine.some(d => d.k === 'gate' && near(d, 2.2))) n.add('gate');
  if (G.run && G.run.att === 0 && st.units.some(u => u.team === 0 && !u.dead && u.held)) n.add('reinf');
  return n; }
function siegeBar() {
  const st = G.st, cmd = st.cmd[0];
  $('#cmdPips').innerHTML = Array.from({ length: CMD_MAX }, (_, i) => `<i class="${i < Math.floor(cmd) ? 'on' : ''}"></i>`).join('');
  const has = k => G.plan.devs.some(d => d.k === k);
  const DEF = ['gate', 'trap', 'decoy', 'repair', 'power'], ATK = ['redirect', 'reinf'];
  const acts = Object.keys(ACTS).filter(k => (G.run.att === 1 ? DEF : ATK).includes(k)).filter(k => !(k === 'trap' && !has('trap')) && !(k === 'gate' && !has('gate')) && !(k === 'decoy' && !has('decoy')));
  const N0 = needs();
  $('#acts').innerHTML = acts.map(k => `<button class="act${ACTS[k].cost > cmd ? ' off' : ''}${G.aim === k ? ' on' : ''}${N0.has(k) && ACTS[k].cost <= cmd ? ' need' : ''}" data-k="${k}"><b class="c">⚡${ACTS[k].cost}</b><div class="em">${ACT_ICON[k]}</div><span>${ACT_SHORT[k]}</span></button>`).join('')
    + st.tools[0].filter(t => (G.run.att === 0 || t.k === 'swarm') && (t.k !== 'analyzer' || t.left > 0)).map(t => `<button class="act tool${t.left ? '' : ' off'}${G.aim === 'tool:' + t.k ? ' on' : ''}" ${N0.has('tool:' + t.k) && t.left ? ' need' : ''}" data-t="${t.k}"><b class="c u">×${t.left}</b><div class="em">${TOOL_ICON[t.k]}</div><span>${TOOL_SHORT[t.k] || TOOLS[t.k].n.split(' ')[0]}</span></button>`).join('');
  $$('#acts .act').forEach(b => b.onclick = () => b.dataset.t ? toolPress(b.dataset.t) : actPress(b.dataset.k));
  $('#bLaunch').hidden = G.run.att !== 0; $('#bLaunch').classList.toggle('wait', !st.units.some(u => u.team === 0 && u.held && !u.dead));
  G.barKey = barKey();
}
const barKey = () => G.st ? [...needs()].join() + '|' + Math.floor(G.st.cmd[0]) + '|' + G.aim + '|' + G.st.tools[0].map(t => t.left).join() + '|' + G.st.units.some(u => u.team === 0 && u.held && !u.dead) : '';
function actPress(k) {
  const st = G.st; if (st.cmd[0] < ACTS[k].cost) { toast('طاقة القيادة لا تكفي', 'bad'); AU.sfx('bad'); return; }
  hidePick();
  if (k === 'repair' || k === 'reinf') { if (doAct(k)) { AU.sfx('act'); toast(ACTS[k].n + ' ✔', 'good'); } else { toast('لا شيء لإصلاحه', 'bad'); AU.sfx('bad'); } siegeBar(); return; }
  if (k === 'redirect') return pickRedirect();
  if (k === 'rule') return openRule();
  G.aim = G.aim === k ? null : k; aimTag(); siegeBar(); AU.sfx('click');
}
function toolPress(k) {
  const t = G.st.tools[0].find(x => x.k === k); if (!t || !t.left) return;
  if (k === 'analyzer') { doTool(k); AU.sfx('scan'); toast('📶 كُشفت الإشارات', 'good'); siegeBar(); return; }
  G.aim = G.aim === 'tool:' + k ? null : 'tool:' + k; aimTag(); siegeBar(); AU.sfx('click');
}
function aimTag() {
  const m = { trap: '💥 اضغط على فخ', gate: '🚪 اضغط على بوابة', decoy: '🎭 اضغط على الخدعة', power: '⚡ اضغط على جهاز', 'tool:glove': '🧤 اختر نقطة عند الخصم', 'tool:swarm': '🫒 اختر ممراً' };
  $('#aimTag').hidden = !G.aim; $('#aimTag').textContent = m[G.aim] || '';
}
function pickRedirect() {
  const p = $('#pickMenu'); const classes = [...new Set(G.st.units.filter(u => u.team === 0 && !u.dead).map(u => u.cls))];
  let sel = classes[0];
  const draw = () => {
    p.innerHTML = `<div class="grp">${classes.map(c => `<button data-c="${c}" class="${c === sel ? 'on' : ''}">${CLS_ICON[c]}</button>`).join('')}</div><div class="grp"><span class="lbl">←</span>${['N', 'M', 'S'].map(l => `<button data-l="${l}">🛤️ ${LANE_N[l]}</button>`).join('')}</div><button data-x="1">✖</button>`;
    p.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { sel = b.dataset.c; AU.sfx('click'); draw(); });
    p.querySelectorAll('[data-l]').forEach(b => b.onclick = () => { if (doAct('redirect', { cls: sel, lane: b.dataset.l })) { AU.sfx('act'); toast(`${CLS_ICON[sel]} ← ${LANE_N[b.dataset.l]}`, 'good'); view.pose('command', 1.5); } hidePick(); siegeBar(); });
    p.querySelector('[data-x]').onclick = hidePick;
  };
  if (!classes.length) return; draw(); p.hidden = false;
}
function hidePick() { $('#pickMenu').hidden = true; }
// تعديل قاعدة أثناء المعركة: يتباطأ الزمن ويفتح محرر أتمتة القلعة
function openRule() {
  G.ruleOpen = true; G.ruleBefore = JSON.stringify(G.st.plans[0].base || []); G.speedBefore = G.speed; G.speed = .2;
  $('#progPanel').hidden = false; $('#army').parentElement.hidden = true; $('#squadOpts').innerHTML = '';
  G.edTarget = 'base'; editor.load(G.st.plans[0].base || [], 'base', 'base', devRefs());
  $('#presets').innerHTML = Object.entries(BASE_PRESETS).map(([pk, n]) => `<button data-p="${pk}">${n}</button>`).join('') + `<button id="ruleDone" class="on">✔</button>`;
  $$('#presets button[data-p]').forEach(b => b.onclick = () => editor.setProg(basePreset(b.dataset.p)));
  $('#ruleDone').onclick = closeRule; toast('📝 الزمن بطيء', '', 1400);
}
function closeRule() {
  const now = JSON.stringify(editor.prog); G.ruleOpen = false; G.speed = G.speedBefore || 1;
  $('#progPanel').hidden = true; $('#army').parentElement.hidden = false;
  if (now !== G.ruleBefore) {
    if (editor.errs.length) { toast('⚠️ ' + editor.errs[0].msg, 'bad'); AU.sfx('bad'); return; }
    if (act(G.st, 0, 'rule')) { G.log.push({ tick: G.st.tick, f: 'act', k: 'rule', a: {}, base: JSON.parse(now) }); G.st.plans[0].base = JSON.parse(now); G.st.brains[0] = { whens: {}, prev: {}, ifKey: null, ifFrame: null, ifDone: {}, seq: null }; AU.sfx('act'); toast('📝 القاعدة الجديدة تعمل', 'good'); }
    else toast('طاقة القيادة لا تكفي', 'bad');
  }
  siegeBar();
}
$('#bSpeed').onclick = () => { const L = [1, 2, 4, 8, 16]; G.speed = L[(L.indexOf(G.speed) + 1) % L.length] || 1; $('#bSpeed').textContent = G.speed + '×'; $('#bSpeed').classList.toggle('fast', G.speed > 2); AU.sfx('click'); };
$('#bLaunch').onclick = () => { if (G.phase !== 'siege') return; const n = doLaunch(); if (n) { AU.sfx('launch'); toast(`🚀 ${n}`, 'good'); view.pose('command', 1.5); } siegeBar(); };

function aimAt(cell) {
  const st = G.st, a = G.aim; if (!a || !cell) return;
  if (a.startsWith('tool:')) { const k = a.slice(5); if (doTool(k, { x: cell.x, z: cell.z })) { AU.sfx(k === 'glove' ? 'pulse' : 'scan'); toast(TOOL_ICON[k] + ' ✔', 'good'); } G.aim = null; aimTag(); siegeBar(); return; }
  const want = { trap: 'trap', gate: 'gate', decoy: 'decoy', power: null }[a];
  let best = null, bd = 1.6;
  for (const d of st.devs) { if (d.team !== 0 || d.hp <= 0) continue; if (want && d.k !== want) continue; if (!want && !(DEV[d.k].pow > 0)) continue; const dd = Math.hypot(d.x - cell.x, d.z - cell.z); if (dd < bd) { bd = dd; best = d; } }
  if (!best) { toast('لا يوجد جهاز هنا', 'bad'); AU.sfx('bad'); return; }
  const ok = doAct(a, { d: best.id, open: a === 'gate' ? !best.open : undefined });
  if (ok) { AU.sfx(a === 'gate' ? 'gate' : a === 'trap' ? 'trap' : 'act'); if (a === 'power') toast(best.pri === 0 ? '⚡ أولوية عالية' : '⚡ أولوية عادية', 'good'); }
  else { toast('لا يمكن الآن', 'bad'); AU.sfx('bad'); }
  G.aim = null; aimTag(); siegeBar();
}

// ---------- سجل أوامر اللاعب (لإعادة بناء أي لحظة بدقة لأن المحاكاة حتمية) ----------
function doAct(k, a = {}) { const t = G.st.tick, ok = act(G.st, 0, k, a); if (ok) G.log.push({ tick: t, f: 'act', k, a: JSON.parse(JSON.stringify(a)) }); return ok; }
function doTool(k, at) { const t = G.st.tick, ok = useTool(G.st, 0, k, at); if (ok) G.log.push({ tick: t, f: 'tool', k, a: at || null }); return ok; }
function doLaunch() { const t = G.st.tick, n = launch(G.st, 0); if (n) G.log.push({ tick: t, f: 'launch' }); return n; }
function applyLog(st, e) {
  if (e.f === 'act') { if (e.k === 'rule') { st.plans[0].base = JSON.parse(JSON.stringify(e.base)); st.brains[0] = { whens: {}, prev: {}, ifKey: null, ifFrame: null, ifDone: {}, seq: null }; } act(st, 0, e.k, e.a); }
  if (e.f === 'tool') useTool(st, 0, e.k, e.a || undefined);
  if (e.f === 'launch') launch(st, 0);
}
// الإحصاءات التعليمية: تُجمع كل نبضة (وتُحسب بالطريقة نفسها للمحاكاة البديلة)
function newStats() { return { on: 0, off: 0, used: 0, cap: 0, traps: 0, fooled: 0, rules: new Set(), lanes: new Set(), perfect: 0, trips: 0, marks: [], dec: [] }; }
function collect(st, S) {
  for (const d of st.devs) if (d.team === 0 && DEV[d.k].pow > 0 && d.hp > 0) { if (d.pw) S.on++; else S.off++; }
  (st.grid[0] || []).forEach(c => { S.used += Math.min(c.demand, c.cap); S.cap += c.cap; });
  for (const e of st.ev) {
    if (e.e === 'trap') { const d = st.devs.find(x => x.id === e.d); if (d && d.team === 0) { S.traps++; S.marks.push({ t: st.t, k: '💥' }); } }
    if (e.e === 'fake') { const d = st.devs.find(x => x.id === e.d); if (d && d.team === 0) { S.fooled++; S.marks.push({ t: st.t, k: '🎭' }); } }
    if (e.e === 'trip' && e.team === 0) { S.trips++; S.marks.push({ t: st.t, k: '⚡' }); }
    if (e.e === 'die') { const u = st.units.find(v => v.id === e.u); if (u) S.marks.push({ t: st.t, k: u.team === 0 ? '🔩' : '✖' }); }
    if (e.e === 'capstart') S.marks.push({ t: st.t, k: e.team === 0 ? '🎯' : '⚠️' });
  }
  (st.baseAgent ? st.baseAgent[0].active : []).forEach(id => S.rules.add(id));
  for (const u of st.units) if (u.team === 0 && !u.dead) { (u.active || []).forEach(id => S.rules.add(id)); if (u.lane) S.lanes.add(u.lane); else { const zz = Math.round(u.z); if (u.x > 9 && u.x < 14) S.lanes.add(zz <= 4 ? 'N' : zz >= 10 ? 'S' : 'M'); } }
  if (st.tick % 5 === 0) S.dec.push({ t: st.t, u: st.units.filter(u => u.team === 0).map(u => [u.id, decisionText(st, u)]) });
}
function decisionText(st, u) {
  if (u.dead) return '🔩 خرج من المعركة'; if (u.held) return '⏸ ينتظر أمر الإطلاق'; if (u.stun > 0) return '😵 مصعوق';
  const id = (u.active || [])[u.active.length - 1], b = id && findBlock(st.plans[0].programs[u.cls] || [], id);
  const it = u.intent ? { core: '🎯 نحو النواة', home: '🏠 يحرس القاعدة', charge: '🔋 يعود للشحن', repair: '🔧 يصلح', follow: '👣 يتبع', gen: '🔌 نحو المولّد', lane: '🛤️ نحو الممر', wait: '⏳ ينتظر', hold: '✋ ثابت' }[u.intent.t] || '' : '';
  return (b ? '▶ ' + blockLabel(b) + ' · ' : '') + it + (u.bat < 30 ? ' · 🔋' + Math.round(u.bat) + '%' : '');
}
// إعادة بناء المباراة حتى نبضة معينة، ثم (اختيارياً) تعديل البرامج ومتابعة المحاكاة حتى النهاية
function resimulate(untilTick, patch) {
  const R0 = G.run, st = createMatch({ seed: R0.seed, plans: JSON.parse(JSON.stringify(R0.plans)), tools: R0.tools });
  const S = newStats(); let li = 0; const log = G.log;
  while (!st.over) {
    if (st.tick === untilTick && patch) { patch(st); }
    while (li < log.length && log[li].tick === st.tick) { if (!patch || log[li].tick < untilTick) applyLog(st, log[li]); li++; }
    aiTick(st, 1, G.level); step(st); collect(st, S);
  }
  return { st, S };
}

// ---------- الأحداث والمؤثرات ----------
function onEvents(evs) {
  const st = G.st;
  for (const e of evs) {
    if (e.e === 'zap') AU.sfx('zap');
    if (e.e === 'surge') AU.sfx('surge');
    if (e.e === 'msurge' || e.e === 'pull') AU.sfx('magnet');
    if (e.e === 'trap') { AU.sfx('trap'); G.killLog.push({ t: st.t, k: 'trap', team: devTeam(e.d) }); }
    if (e.e === 'gate') AU.sfx('gate');
    if (e.e === 'pulse') AU.sfx('pulse');
    if (e.e === 'scan') AU.sfx('scan');
    if (e.e === 'launch' && e.team === 0) AU.sfx('launch');
    if (e.e === 'die') { AU.sfx('die'); const u = st.units.find(v => v.id === e.u); if (u) G.killLog.push({ t: st.t, k: 'die', team: u.team, x: u.x, z: u.z }); }
    if (e.e === 'capstart') { AU.sfx(e.team === 0 ? 'cap' : 'alarm'); if (e.team === 1) { view.pose('surprise', 2); toast('⚠️ نواتك تحت السيطرة!', 'bad'); view.focus('close', { x: cx(CORE[0].x), z: cz(CORE[0].z) }); } else { toast('🎯 جيشك يسيطر على النواة!', 'good'); view.focus('close', { x: cx(CORE[1].x), z: cz(CORE[1].z) }); } }
    if (e.e === 'capstop') { if (e.team === 1) view.focus('overview'); }
    if ((e.e === 'fake' || e.e === 'decoyoff')) { AU.sfx('boing'); const d = st.devs.find(x => x.id === e.d); if (d && d.team === 0) { view.pose('laugh', 2); } }
  }
  // الفخ المثالي: سقوط روبوتين أو أكثر من الخصم خلال ثانيتين بعد فخ/برج من صنعنا
  G.killLog = G.killLog.filter(k => st.t - k.t < 2.5);
  const kills = G.killLog.filter(k => k.k === 'die' && k.team === 1);
  if (kills.length >= 2 && st.t - (G.lastPerfect || -99) > 8) {
    G.lastPerfect = st.t; G.slow = 1.8; G.stats.perfect++; G.stats.marks.push({ t: st.t, k: '🌟' }); AU.sfx('laugh'); view.pose('laugh', 3);
    const p = kills[kills.length - 1]; view.focus('close', { x: cx(p.x), z: cz(p.z) }); setTimeout(() => G.phase === 'siege' && view.focus('overview'), 2600);
    banner('الفخ المثالي!', 'tq'); kills.forEach(k => view.fx.nuts(new THREE.Vector3(cx(k.x), .6, cz(k.z)), 18));
  }
}
function devTeam(id) { const d = G.st.devs.find(x => x.id === id); return d ? d.team : -1; }

// ---------- النهاية ----------
function better(m, t) { // 0: أنا، 1: الخصم، -1: تعادل (نفس قاعدة «برج الحصار»)
  if (m.t != null && t.t != null) return Math.abs(m.t - t.t) < .05 ? -1 : m.t < t.t ? 0 : 1;
  if (m.t != null) return 0; if (t.t != null) return 1;
  return Math.abs(m.dmg - t.dmg) < .005 ? -1 : m.dmg > t.dmg ? 0 : 1;
}
function endMatch() {
  const theirs = G.runs[0], mine = G.runs[1], b = better(mine, theirs), win = b === 0;
  G.st = mine.st; G.run = mine; G.stats = mine.stats; G.log = mine.log; G.planAtStart = mine.plans[0];
  const st = G.st;
  G.phase = 'end'; showOnly(['#capBars']); AU.music(win ? 'win' : 'calm'); AU.sfx(win ? 'win' : 'lose');
  const stars = win ? 1 + (theirs.t == null ? 1 : 0) + (mine.t != null && mine.t < 60 ? 1 : 0) : 0;
  if (win) {
    // تسلسل النصر: يزول الفساد، تنطفئ روبوتات الخصم، تتحول النواة الحمراء إلى زمرد، تضيء القلعة والمدينة، ترتفع الكاميرا ويحتفل المخترع
    st.units.forEach(u => { if (u.team === 1) { u.face = 'off'; u.moving = false; } });
    emeraldCore(); view.nightT = 1; G.cityTarget = 1; view.focus('victory'); view.heroBase = 'celebrate'; view.pose('celebrate', 6);
    for (let k = 0; k < 6; k++) setTimeout(() => view.fx.ring({ x: cx(CORE[1].x), z: cz(CORE[1].z) }, '#2fe0a0', 3 + k * 2, 1.4), k * 260);
    try { const best = +(localStorage.getItem('siege.stars') || 0); localStorage.setItem('siege.stars', Math.max(best, stars)); localStorage.setItem('aleppo.chip.strategy', '1'); } catch (e) { }
  } else { view.heroBase = 'frustrated'; view.pose('frustrated', 4); view.focus('overview'); }
  const why = win ? (mine.t != null && theirs.t != null ? 'أسقطتَ رايتهم أسرع منهم' : mine.t != null ? 'أسقطتَ رايتهم وصمد حصنك' : 'صمد الحصنان، لكنك اقتربت من رايتهم أكثر')
    : b === 1 ? (mine.t != null && theirs.t != null ? 'أسقطوا رايتك أسرع منك' : theirs.t != null ? 'أسقطوا رايتك وصمد حصنهم' : 'صمد الحصنان، لكنهم اقتربوا من رايتك أكثر') : 'حصاران متكافئان تماماً!';
  const card = (h, r, w) => `<div class="rc${w ? ' win' : ''}"><small>${h}</small><b>${r.t != null ? Math.round(r.t) + 'ث' : Math.round(r.dmg * 100) + '٪'}</b><small>${r.t != null ? 'سقطت الراية' : 'صمد الحصن'}</small></div>`;
  setTimeout(() => {
    const stage1 = win && G.level === 0; G.stage1Won = stage1;
    if (stage1) try { localStorage.setItem('siege.won0', '1'); } catch (e) { }
    if (win && !stage1 && EMBED) parent.postMessage({ type: 'radaa:done', stars, game: 'aleppo', mission: 5, governorate: 'aleppo' }, '*');
    $('#endTitle').textContent = stage1 ? 'ربحت المرحلة ١!' : win ?'تم تحرير نواة قلعة حلب' : b === 1 ? 'هزيمة… جرّب خطة أخرى' : 'تعادل!';
    $('#endWhy').textContent = why;
    $('#endRes').innerHTML = card('⚔ حصارك', mine, win) + card('🛡 حصار ' + AI_LEVELS[G.level].n, theirs, b === 1);
    $('#endStars').textContent = win ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : '';
    $('#reward').hidden = !win || stage1;
    $('#bMap').textContent = stage1 ? 'التالي: المرحلة ٢' : win ? 'التالي' : '↩ رجوع'; $('#bMap').className = win ? 'cta next' : 'sec'; // الأخضر للفوز فقط
    $('#endStats').innerHTML = statsHTML2(theirs, mine);
    $('#end').hidden = false;
  }, win ? 3800 : 1800);
}
function statsHTML2(d, a) {
  const D = statsOf(d.st, d.stats), A = statsOf(a.st, a.stats), badges = [];
  if (D.perfect || A.perfect) badges.push('🌟 الفخ المثالي'); if (D.fooled) badges.push('🎭 سيد الخداع'); if (D.res >= 90) badges.push('🔌 شبكة صامدة'); if (A.saved === A.total && A.total) badges.push('🛡️ لا خسائر'); if (A.lanes >= 3) badges.push('🧭 مستكشف الطرق'); if (A.rules + D.rules >= 8) badges.push('🧠 قائد ذكي'); if (d.t == null) badges.push('🏰 حصن منيع');
  return `<span title="فخاخ ناجحة في دفاعك">💥 ${D.traps}</span><span title="صمود شبكتك">🔌 ${D.res}%</span><span title="ثواني أجهزة بلا كهرباء">⛔ ${D.noPow}ث</span><span title="كفاءة الطاقة">⚡ ${D.eff}%</span><span title="روبوتات نجت في حصارك">🤖 ${A.saved}/${A.total}</span><span title="قرارات ذكية للروبوتات">🧩 ${A.rules + D.rules}</span><span title="طرق جرّبها جيشك">🧭 ${A.lanes}/3</span>` + (badges.length ? '<div style="width:100%"></div>' + badges.map(x => `<span style="border-color:#5ff2e0;color:#bffcf4">${x}</span>`).join('') : '');
}
function resetCores() { view.cores.forEach(c => c.traverse(o => { if (o.isMesh && o.userData.orig) { o.material = o.userData.orig; } })); }
function emeraldCore() {
  view.cores[1].traverse(o => { if (o.isMesh && o.material && o.material.emissive) { o.userData.orig = o.userData.orig || o.material; const m = o.material.clone(); if (m.emissive.getHSL({}).s > .3 || m.emissiveIntensity > .5) { m.emissive.set('#2fe0a0'); m.color.set('#1fbf88'); } o.material = m; } });
  const L = view.cores[1].children.find(o => o.isPointLight); if (L) L.color.set('#2fe0a0');
}
$('#bAgain').onclick = () => { $('#end').hidden = true; $('#replayBar').hidden = true; $('#setup').hidden = false; $('#hud').hidden = true; showOnly([]); G.phase = 'setup'; view.nightT = 0; G.cityTarget = 0; G.flagFall = [0, 0]; resetCores(); AU.music('calm'); setupScreen(); view.focus('cinema'); };
// من عالم حلب: «التالي» بيرجّع للعالم والعلامة الجاية بتلمع؛ بس لما تخلص الألعاب الأربعة بيرجع للخريطة
// كل ألعاب حلب الأربعة انحسبت؟ (حفظ الخريطة: m بالترتيب + ex اللي انربح جوّا العالم)
function aleppoAllDone() { try { const pv = JSON.parse(localStorage.getItem('radaa.map.v1')).prov['SYR-HL'], a = (pv.m || []).slice(); for (const i in (pv.ex || {})) a[+i] = 1; return [0, 1, 2].every(i => a[i] != null); } catch (e) { return false; } }
const backMap = final => { if (!EMBED || (sessionStorage.getItem('aleppo.fromWorld') === '1' && !(final && aleppoAllDone()))) location.href = '../index.html'; else parent.postMessage({ type: 'radaa:back', game: 'aleppo', governorate: 'aleppo' }, '*'); };
$('#bMap').onclick = () => { if (G.stage1Won) { G.stage1Won = false; G.level = 1; localStorage.setItem('siege.level', '1'); $('#bAgain').onclick(); } else backMap(true); }; $('#bExit').onclick = () => backMap(false);
// إعادة العرض: من لقطات المحاكاة المسجّلة
$('#bReplay').onclick = () => openReplay(1); $('#bReplay0').onclick = () => openReplay(0);
function openReplay(i) { const R0 = G.runs[i]; G.run = R0; G.st = R0.st; G.stats = R0.stats; G.log = R0.log; G.planAtStart = R0.plans[0]; view.st = G.st; view.syncDevices(G.st.devs, G.st.know[0]); const st = G.st; if (!st || !st.rec.length) return; $('#end').hidden = true; $('#replayBar').hidden = false; G.replay = { i: 0, play: true, acc: 0 }; $('#rSeek').max = st.rec.length - 1; $('#rPlay').textContent = '⏸'; replayMarks(); view.focus('overview'); toast('🔍 اضغط على روبوت لترى قراره', '', 2600); }
$('#rPlay').onclick = () => { G.replay.play = !G.replay.play; $('#rPlay').textContent = G.replay.play ? '⏸' : '▶'; };
$('#rBack').onclick = () => { G.replay.i = Math.max(0, G.replay.i - 20); };
$('#rSeek').oninput = e => { G.replay.i = +e.target.value; };
$('#rClose').onclick = () => { G.replay = null; $('#replayBar').hidden = true; $('#end').hidden = false; };
function replayFrame(dt) {
  const st = G.st, R = G.replay; if (R.play) { R.acc += dt; while (R.acc > TICK * 5) { R.acc -= TICK * 5; if (R.i < st.rec.length - 1) R.i++; } }
  const f = st.rec[Math.min(R.i, st.rec.length - 1)], byId = new Map(st.units.map(u => [u.id, u]));
  const units = f.u.map(a => { const u = byId.get(a[0]); return u ? { ...u, x: a[1], z: a[2], px: a[1], pz: a[2], hp: a[3], dead: !!a[4], stun: a[5] ? 1 : 0, face: a[6], heading: a[7], moving: true } : null; }).filter(Boolean);
  view.syncUnits(units, 1); $('#rSeek').value = R.i; $('#rTime').textContent = Math.round(f.t) + 'ث';
  $('#capBars .t0 i').style.width = (f.hold[0] / HOLD_WIN * 100) + '%'; $('#capBars .t1 i').style.width = (f.hold[1] / HOLD_WIN * 100) + '%';
}

function statsOf(st, S) {
  const mine = st.units.filter(u => u.team === 0), saved = mine.filter(u => !u.dead).length;
  const eff = S.cap ? Math.round(S.used / S.cap * 100) : 0, res = S.on + S.off ? Math.round(S.on / (S.on + S.off) * 100) : 100, noPow = Math.round(S.off * TICK);
  return { saved, total: mine.length, eff, res, noPow, traps: S.traps, rules: S.rules.size, lanes: S.lanes.size, fooled: S.fooled, perfect: S.perfect, kills: st.units.filter(u => u.team === 1 && u.dead).length };
}
function statsHTML(st, S) {
  const x = statsOf(st, S), badges = [];
  if (x.perfect) badges.push('🌟 الفخ المثالي'); if (x.fooled) badges.push('🎭 سيد الخداع'); if (x.res >= 90) badges.push('🔌 شبكة صامدة'); if (x.saved === x.total && x.total) badges.push('🛡️ لا خسائر'); if (x.lanes >= 3) badges.push('🧭 مستكشف الطرق'); if (x.rules >= 8) badges.push('🧠 قائد ذكي');
  return `<span title="كفاءة الطاقة">⚡ ${x.eff}%</span><span title="فخاخ ناجحة">💥 ${x.traps}</span><span title="روبوتات نجت">🤖 ${x.saved}/${x.total}</span><span title="قرارات ذكية">🧩 ${x.rules}</span><span title="طرق مستخدمة">🧭 ${x.lanes}/3</span><span title="صمود الشبكة">🔌 ${x.res}%</span><span title="ثواني أجهزة بلا كهرباء">⛔ ${x.noPow}ث</span>` + (badges.length ? `<div style="width:100%"></div>` + badges.map(b => `<span style="border-color:#5ff2e0;color:#bffcf4">${b}</span>`).join('') : '');
}
// ---------- إعادة العرض والتعلّم ----------
function replayMarks() {
  const st = G.st, T = st.t || 1;
  $('#rMarks').innerHTML = G.stats.marks.filter((m, i, a) => i === a.findIndex(o => o.k === m.k && Math.abs(o.t - m.t) < 1.5)).slice(0, 60).map(m => `<i style="left:${m.t / T * 100}%">${m.k}</i>`).join('');
}
function replayInspect(e) {
  const cell = view.pick(e); if (!cell) return; const st = G.st, f = st.rec[Math.min(G.replay.i, st.rec.length - 1)];
  let best = null, bd = 1.5; f.u.forEach(a => { const d = Math.hypot(a[1] - cell.x, a[2] - cell.z); if (d < bd) { bd = d; best = a; } }); if (!best) return;
  const u = st.units.find(v => v.id === best[0]); if (!u) return;
  if (u.team === 1) { toast(`${CLS_ICON[u.cls]} خصم · ❤️${best[3]}`, 'bad', 2200); return; }
  const dec = G.stats.dec.reduce((p, d) => d.t <= f.t + 1e-6 ? d : p, G.stats.dec[0]); const row = dec && dec.u.find(r => r[0] === u.id);
  toast(`${CLS_ICON[u.cls]} ${CLS_N[u.cls]} · ❤️${best[3]} · ${row ? row[1] : ''}`, 'good', 3200); AU.sfx('click');
}
// تعديل قرار عند نقطة محفوظة ومحاكاة النتيجة البديلة
if ($('#rAlt')) $('#rAlt').onclick = () => {
  const st = G.st, f = st.rec[Math.min(G.replay.i, st.rec.length - 1)]; G.replay.play = false; $('#rPlay').textContent = '▶';
  G.altTick = Math.round(f.t / TICK); G.altPlan = JSON.parse(JSON.stringify(G.planAtStart)); G.altOpen = true;
  $('#progPanel').hidden = false; $('#army').parentElement.hidden = true;
  const classes = [...new Set(G.altPlan.army.map(a => a.cls))]; G.edTarget = classes[0] || 'base';
  const draw = () => {
    $('#squadOpts').innerHTML = classes.map(c => `<button data-c="${c}" class="${G.edTarget === c ? 'on' : ''}">${CLS_ICON[c]}</button>`).join('') + `<button data-c="base" class="${G.edTarget === 'base' ? 'on' : ''}">🏰</button>`;
    $$('#squadOpts button').forEach(b => b.onclick = () => { G.edTarget = b.dataset.c; draw(); });
    $('#presets').innerHTML = `<span style="color:#e8c27a;font-size:.85em">⏪ ${Math.round(f.t)}ث</span><button id="altRun" class="on">▶ جرّب البديل</button><button id="altX">✖</button>`;
    $('#altRun').onclick = runAlt; $('#altX').onclick = closeAlt;
    const k = G.edTarget; editor.load(k === 'base' ? G.altPlan.base : (G.altPlan.programs[k] || DEFAULT_PROGRAMS[k]), k === 'base' ? 'base' : 'bot', k, devRefs());
  };
  editor.onChange = p => { if (G.altOpen) { if (G.edTarget === 'base') G.altPlan.base = p; else G.altPlan.programs[G.edTarget] = p; } else if (G.edTarget === 'base') G.plan.base = p; else G.plan.programs[G.edTarget] = p; };
  draw(); $('#replayBar').hidden = true;
};
function closeAlt() { G.altOpen = false; $('#progPanel').hidden = true; $('#army').parentElement.hidden = false; $('#replayBar').hidden = false; }
function runAlt() {
  if (editor.errs.length) { toast('⚠️ ' + editor.errs[0].msg, 'bad'); AU.sfx('bad'); return; }
  const alt = G.altPlan, T = G.altTick;
  const { st: s2, S: S2 } = resimulate(T, st => { st.plans[0].programs = JSON.parse(JSON.stringify(alt.programs)); st.plans[0].base = JSON.parse(JSON.stringify(alt.base)); st.brains[0] = { whens: {}, prev: {}, ifKey: null, ifFrame: null, ifDone: {}, seq: null }; st.units.forEach(u => { if (u.team === 0) u.brain = { whens: {}, prev: {}, ifKey: null, ifFrame: null, ifDone: {}, seq: null }; }); });
  const o = G.st.res, a = s2.res, att = G.run.att, name = r => (r.winner === att && r.how === 'capture') ? `🏳️ سقطت الراية ${Math.round(r.t)}` : '🏰 صمد الحصن';
  const x0 = statsOf(G.st, G.stats), x1 = statsOf(s2, S2);
  closeAlt(); G.replay = null; $('#replayBar').hidden = true; $('#end').hidden = false;
  $('#endStats').innerHTML = `<div style="width:100%;color:#e8c27a">⏪ من ${Math.round(T * TICK)}ث</div><span>الأصل: ${name(o)}</span><span style="border-color:#5ff2e0">البديل: ${name(a)}</span><div style="width:100%"></div><span>🤖 ${x0.saved} → ${x1.saved}</span><span>💥 ${x0.traps} → ${x1.traps}</span><span>🧩 ${x0.rules} → ${x1.rules}</span><span>⚡ ${x0.eff}% → ${x1.eff}%</span>`;
  AU.sfx((a.winner === 0) === (att === 0) ? 'cap' : 'alarm');
}

// ---------- رايتا الحصنين: تنزل مع تقدّم السيطرة وتسقط عند الاستيلاء ----------
const flags = [0, 1].map(t => {
  const g = new THREE.Group(); g.position.set(cx(CORE[t].x) + (t ? -.55 : .55), 0, cz(CORE[t].z) - .55);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.035, .045, 2.4, 8), new THREE.MeshStandardMaterial({ color: '#c99a3a', metalness: .85, roughness: .3 })); pole.position.y = 1.2; g.add(pole);
  const top = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), pole.material); top.position.y = 2.42; g.add(top);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(.7, .45, 8, 4), new THREE.MeshStandardMaterial({ color: t ? '#b0201a' : '#14a89a', emissive: t ? '#600' : '#064', emissiveIntensity: .6, side: THREE.DoubleSide, roughness: .7 }));
  cloth.position.set(t ? -.36 : .36, 2.1, 0); g.add(cloth); g.userData = { cloth, fall: 0 }; view.scene.add(g); return g;
});
function updateFlags(dt) {
  const st = G.st; view.flagT = (view.flagT || 0) + dt;
  flags.forEach((f, t) => {
    const c = f.userData.cloth, p = c.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i) + .35; p.setZ(i, Math.sin(view.flagT * 5 + x * 8 + t) * .05 * x * 2); } p.needsUpdate = true;
    const att = 1 - t, prog = st && (G.phase === 'siege' || G.phase === 'between') && G.run && G.run.att === att ? Math.min(1, st.hold[att] / HOLD_WIN) : 0;
    c.position.y += ((2.1 - prog * 1.6) - c.position.y) * Math.min(1, dt * 6);
    const fall = G.flagFall && G.flagFall[t] ? 1 : 0; f.userData.fall += (fall - f.userData.fall) * Math.min(1, dt * 2.5);
    f.rotation.z = (t ? -1 : 1) * f.userData.fall * 1.45;
  });
}

// ---------- الإيقاف ----------
$('#bPause').onclick = () => { if (G.phase === 'setup' || G.phase === 'end') return; G.paused = true; $('#pause').hidden = false; AU.sfx('click'); };
$('#bResume').onclick = () => { G.paused = false; $('#pause').hidden = true; };
$('#bRestart').onclick = () => { G.paused = false; $('#pause').hidden = true; startMatch(); };
$('#bSound').onclick = () => { AU.initAudio(); const v = !AU.soundOn(); AU.setSound(v); $('#bSound').textContent = v ? '🔊' : '🔇'; };
const ENG_N = ['', '⚡ الشبكة الكهربائية', '🧭 الخوارزميات: المسارات والتكلفة', '🧩 تنفيذ البرامج'];
$('#bEng').onclick = () => { const m = (view.engMode + 1) % 4; view.setEng(m); $('#engTag').hidden = !m; $('#engTag').textContent = ENG_N[m]; AU.sfx('click'); };

// ---------- تأكيد المرحلة ----------
$('#bConfirm').onclick = () => { AU.initAudio(); if (G.phase === 'build') enterProgram(); else if (G.phase === 'program') { if (!planCount()) { toast('أضف روبوتاً واحداً على الأقل', 'bad'); AU.sfx('bad'); return; } commitPlan(); enterSiege(); } };

// ---------- الإدخال على المشهد ----------
view.onTap = e => {
  if (G.replay) { replayInspect(e); return; }
  const cell = view.pick(e);
  if (G.phase === 'build') { hideCtx(); if (!cell) return; if (G.tool) placeAt(cell); else { const ex = G.plan.devs.find(d => d.x === cell.x && d.z === cell.z); if (ex) openCtx(ex, cell); } }
  else if (G.phase === 'program' && cell) { let best = 'M', bd = 99; for (const L of ['N', 'M', 'S']) { const d = Math.abs(laneMid(L).z - cell.z); if (d < bd) { bd = d; best = L; } } if (G.lane !== best) { G.lane = best; AU.sfx('click'); drawRoads(); planUI(); } }
  else if (G.phase === 'siege' && G.aim) aimAt(cell);
};
view.onHover = e => {
  if (G.phase !== 'build' || !G.tool || e.pointerType === 'touch') return;
  const cell = view.pick(e); if (!cell) { view.preview(null); return; }
  if (G.paint) { if (!G.plan.devs.some(d => d.x === cell.x && d.z === cell.z) && canPlace(0, G.plan.devs, 'cable', cell.x, cell.z).ok) { pushUndo(); G.plan.devs.push({ k: 'cable', x: cell.x, z: cell.z }); AU.sfx('click'); refreshPreview(); buildBar(); } return; }
  view.preview(G.tool, cell, canPlace(0, G.plan.devs, G.tool, cell.x, cell.z).ok);
};
// رسم الكابلات بالسحب
const cv = $('#cv');
cv.addEventListener('pointerdown', e => { if (G.phase === 'build' && G.tool === 'cable') { G.paint = true; view.dragLock = true; const c = view.pick(e); if (c) placeAt(c); } });
cv.addEventListener('pointermove', e => { if (G.paint && e.pointerType === 'touch') { const cell = view.pick(e); if (cell && !G.plan.devs.some(d => d.x === cell.x && d.z === cell.z) && canPlace(0, G.plan.devs, 'cable', cell.x, cell.z).ok) { pushUndo(); G.plan.devs.push({ k: 'cable', x: cell.x, z: cell.z }); AU.sfx('click'); refreshPreview(); buildBar(); } } });
addEventListener('pointerup', () => { G.paint = false; view.dragLock = false; });

// ---------- الواجهة العامة ----------
const PANELS = ['#buildBar', '#buildSide', '#bConfirm', '#progPanel', '#planPanel', '#siegeBar', '#siegeSide', '#capBars', '#pickMenu', '#aimTag', '#ctxMenu'];
function showOnly(list) { PANELS.forEach(s => $(s).hidden = !list.includes(s)); }
function hud() {
  const P = G.phase === 'siege' || G.phase === 'end' ? G.st : G.preview;
  const left = BUILD_BUDGET - planCost(G.plan ? G.plan.devs : []);
  $('#sEnergy span').textContent = G.phase === 'siege' ? Math.floor(G.st.cmd[0]) + '/' + CMD_MAX : left;
  $('#sEnergy b').textContent = G.phase === 'siege' ? '🎛️' : '⚡'; { const lb = G.phase === 'siege' ? 'أوامر' : 'رصيد<i class="lw"> البناء</i>', el = $('#sEnergy small'); if (el.innerHTML !== lb) el.innerHTML = lb; }
  if (P && P.grid && P.grid[0]) { let cap = 0, used = 0, over = false; P.grid[0].forEach(c => { cap += c.cap; used += c.used; over = over || c.over; }); const dem = P.grid[0].reduce((s, c) => s + c.demand, 0); $('#sPower span').textContent = dem + '/' + cap; $('#sPower').classList.toggle('bad', over); }
}
function timerUI() { $('#timer').textContent = fmt(G.timeLeft); $('#timer').classList.toggle('low', G.timeLeft <= 10 && G.phase !== 'end'); }

// ---------- الحلقة ----------
let last = performance.now();
function loop(now) {
  let dt = Math.min(.05, (now - last) / 1000); last = now;
  if (!G.paused) {
    if (G.phase === 'build' || G.phase === 'program') {
      const before = Math.ceil(G.timeLeft); G.timeLeft -= dt; if (Math.ceil(G.timeLeft) !== before && G.timeLeft <= 5 && G.timeLeft > 0) AU.sfx('click');
      if (G.timeLeft <= 0) { if (G.phase === 'build') enterProgram(); else { if (!planCount()) { G.lanes.M = ['shield', 'speed', 'speed']; } commitPlan(); if (!enterSiege()) { G.timeLeft = 0; forceSiege(); } } }
    }
    if (G.phase === 'siege' && G.st) {
      let k = G.speed; if (G.slow > 0) { G.slow -= dt; k *= .25; } view.slow = k;
      G.acc += dt * k;
      while (G.acc >= TICK && !G.st.over) {
        G.acc -= TICK; aiTick(G.st, 1, G.level); step(G.st); collect(G.st, G.stats); view.onEvents(G.st.ev, G.st); onEvents(G.st.ev);
      }
      G.timeLeft = PHASE_T.siege - G.st.t;
      view.syncDevices(G.st.devs, G.st.know[0]); view.syncUnits(G.st.units, G.acc / TICK);
      $('#capBars .t0 i').style.width = (G.st.hold[0] / HOLD_WIN * 100) + '%'; $('#capBars .t1 i').style.width = (G.st.hold[1] / HOLD_WIN * 100) + '%';
      if (barKey() !== G.barKey) siegeBar();
      AU.setIntensity(Math.min(1, (G.st.hold[0] + G.st.hold[1]) / 3 + G.st.t / 240));
      if (G.ruleOpen) editor.setLive(G.st.baseAgent ? G.st.baseAgent[0].active : []);
      hud();
      if (G.st.over) finishRun();
    }
    if ((G.phase === 'end' || G.phase === 'between') && G.st) { if (G.replay) replayFrame(dt); else view.syncUnits(G.st.units, 1); view.syncDevices(G.st.devs, G.st.know[0]); }
  }
  updateFlags(dt);
  view.cityLit = (view.cityLit || 0) + ((G.cityTarget || 0) - (view.cityLit || 0)) * Math.min(1, dt * .6);
  timerUI();
  view.frame(G.paused ? 0 : dt * (G.phase === 'siege' && G.slow > 0 ? .4 : 1));
  requestAnimationFrame(loop);
}
function forceSiege() { // انتهى الوقت وفي البرنامج أخطاء: نشغّل البرامج الافتراضية للفرق الخاطئة
  for (const k of BOT_KEYS) { editor.load(G.plan.programs[k], 'bot', k, devRefs()); if (editor.errs.length) G.plan.programs[k] = JSON.parse(JSON.stringify(DEFAULT_PROGRAMS[k])); }
  editor.load(G.plan.base, 'base', 'base', devRefs()); if (editor.errs.length) G.plan.base = [];
  if (!G.plan.army.length) G.plan.army = [{ cls: 'shield' }, { cls: 'speed' }];
  enterSiege();
}

// ---------- الإقلاع ----------
async function boot() {
  try { G.icons = renderIcons(96); } catch (e) { G.icons = {}; }
  setupScreen(); view.focus('cinema'); view.camS = { ...view.camT, dist: view.camT.dist * 1.3 };
  $('#loading').hidden = true; AU.music('calm');
  requestAnimationFrame(loop);
  // اختصارات للاختبار الآلي: ?auto=build|program|siege
  const auto = Q.get('auto');
  if (auto) { startMatch(); if (auto === 'program' || auto === 'siege') { autoBuild(); enterProgram(); G.lanes = { N: ['scout', 'speed'], M: ['shield', 'engineer', 'disruptor'], S: ['speed'] }; drawRoads(); planUI(); } if (auto === 'siege') { commitPlan(); enterSiege(); } if (Q.get('t')) { const until = +Q.get('t'); while (G.st && G.st.t < until && !G.st.over) { aiTick(G.st, 1, G.level); step(G.st); collect(G.st, G.stats); } } }
  window.ready = true;
}
function autoBuild() { // تخطيط معقول لاختبار الواجهة آلياً
  for (const [k, x, z] of [['cable', 5, 4], ['cable', 6, 4], ['electric', 6, 5], ['cable', 4, 5], ['cable', 4, 6], ['magnet', 4, 8], ['cable', 4, 7], ['detect', 6, 10], ['trap', 7, 7], ['trap', 7, 2], ['gate', 7, 12], ['decoy', 5, 11]]) if (canPlace(0, G.plan.devs, k, x, z).ok) G.plan.devs.push({ k, x, z, pri: 1 });
  refreshPreview();
}
let rz = 0; addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { const P = view.portrait; view.resize(); if (P !== view.portrait) view.focus(G.phase === 'build' ? 'own' : 'overview'); editor.fit(); }, 120); });
boot();

// تحديث ذاتي: إن نُشرت نسخة أحدث يُعاد التحميل بين المباريات
setInterval(async () => {
  try { const r = await fetch('./version.txt?' + Date.now(), { cache: 'no-store' }); if (!r.ok) return; const v = (await r.text()).trim(); if (!window.__ver) window.__ver = v; else if (v !== window.__ver && (G.phase === 'setup' || G.phase === 'end')) location.reload(); } catch (e) { }
}, 60000);

// ===== سهولة الاستخدام: البطاقات تنعرض كاملة بأي شاشة، وضو بينبض بعد ٥ ثواني وقوف =====
document.querySelectorAll('.screen .card').forEach(c => fitCard(c));
idleHint(() => {
  if (G.paused) return $('#bResume');
  if (visible($('#end'))) return firstVisible('#end .next') || firstVisible('#end .cta');
  if (G.phase === 'setup') return $('#setup').hidden ? null : $('#bStart');
  if (G.phase === 'build') { if ((G.plan.devs || []).length < 2) { if (!G.buildTip) { G.buildTip = 1; toast('👆 اكبس ع أرض حصنك لتحط القطعة', 'info', 2600); } return null; } return visible($('#bConfirm')) ? $('#bConfirm') : null; }
  if (G.phase === 'siege') return firstVisible('#acts .act.need');
  if (G.phase === 'program') return planCount() ? (visible($('#bConfirm')) ? $('#bConfirm') : null) : firstVisible('#unitRow button');
  return null;
});

// ===== أداة الحقيبة من إدلب (بالنقر فقط، طلب المستخدم 21/12) =====
// ترس الزيتون «صغير يدير كبيراً… فيُبطئ ما يركض»: وقت البناء/البرمجة = +20 ثانية، وبالحصار = المعركة كلها بطيئة 6 ثواني لتلحق تأمر
let gearUsed = false;
function siegeTools() {
  const RT = window.RADAA_TOOLS; if (!RT || !RT.button) return;
  const live = () => !G.paused && (G.phase === 'build' || G.phase === 'program' || G.phase === 'siege');
  const b = RT.button('olive_gear', {
    pos: { left: 'max(10px, env(safe-area-inset-left))', top: 'calc(max(8px, env(safe-area-inset-top)) + 96px)' },
    show: () => G.phase === 'build' || G.phase === 'program' || G.phase === 'siege' || G.phase === 'between',
    ready: () => live() && !gearUsed,
    use: () => {
      if (!live() || gearUsed) return false;
      gearUsed = true; AU.sfx('click');
      if (G.phase === 'siege') { G.slow = 6; toast('⚙️ ترس الزيتون بطّأ المعركة', 'good', 1800); }
      else { G.timeLeft += 20; toast('⚙️ +20 ثانية', 'good', 1800); }
    }
  });
  // شحنة جديدة بكل مباراة
  if (b) setInterval(() => { if (G.phase === 'setup' && gearUsed) { gearUsed = false; b.recharge(1); } }, 500);
}
if (document.readyState === 'complete') siegeTools(); else addEventListener('load', siegeTools);
