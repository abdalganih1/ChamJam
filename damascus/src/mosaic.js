// المهمة 2: نجمة الفسيفساء الضوئية (صحن الجامع الأموي)
// لوح فسيفساء ذهبي فوق رخام الصحن. كل بلاطة عليها قطعة من زخرفة هندسية (شريط ذهبي).
// اللاعب يدوّر البلاطات حتى تتصل الخطوط كلها، فيجري الضوء من قلب النجمة في الشبكة.
// الأنماط متناظرة حول المحورين مثل الزخارف الإسلامية، وتتشكل من الزوايا المشطوفة نجوم ومثمّنات.
import * as THREE from 'three';
import { sfx, setMusic } from './audio.js';
import { h } from './ui.js';

const U = 1, R = 2, D = 4, L = 8;
const DIRS = [[U, 0, -1, D], [R, 1, 0, L], [D, 0, 1, U], [L, -1, 0, R]];
const rot = m => ((m << 1) | (m >> 3)) & 15;      // دوران 90° مع عقارب الساعة
const STAGES = [4, 5, 6];
const BOARD = 26, CENTER = new THREE.Vector3(1, 0.35, 2); // بإحداثيات مجموعة الجامع

// ---------- رسم القطع ----------
const texCache = {};
function pieceTex(mask, lit) {
  const key = mask + (lit ? 'L' : 'D');
  if (texCache[key]) return texCache[key];
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  // أرضية لازوردية مع حافة رفيعة وتنقيط فسيفسائي
  g.fillStyle = lit ? '#0d2a5a' : '#16233f'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${lit ? '90,140,220' : '60,80,120'},${0.08 + Math.random() * 0.12})`; g.fillRect(Math.random() * S, Math.random() * S, 6, 6); }
  g.strokeStyle = lit ? 'rgba(246,210,122,.35)' : 'rgba(255,255,255,.08)'; g.lineWidth = 4; g.strokeRect(2, 2, S - 4, S - 4);
  const M = S / 2, pts = { [U]: [M, 0], [R]: [S, M], [D]: [M, S], [L]: [0, M] };
  const on = [U, R, D, L].filter(d => mask & d);
  const gold = lit ? '#ffd76a' : '#c39a52', core = lit ? '#fff4c8' : '#ecd9a6';
  const band = (path) => { // شريط ذهبي مزدوج (أسلوب الضفائر)
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = gold; g.lineWidth = 30; path(); g.stroke();
    g.strokeStyle = lit ? '#0d2a5a' : '#16233f'; g.lineWidth = 14; path(); g.stroke();
    g.strokeStyle = core; g.lineWidth = 5; path(); g.stroke();
  };
  if (lit) { g.shadowColor = '#ffcc55'; g.shadowBlur = 24; }
  const adj = on.length === 2 && ((mask & U && mask & R) || (mask & R && mask & D) || (mask & D && mask & L) || (mask & L && mask & U));
  if (adj) {
    // زاوية مشطوفة 45°: من منتصف حافة إلى منتصف الحافة المجاورة عبر خط مائل قصير
    const [a, b] = on; const pa = pts[a], pb = pts[b];
    const k = 0.42;
    band(() => { g.beginPath(); g.moveTo(...pa); g.lineTo(pa[0] + (M - pa[0]) * k * 2, pa[1] + (M - pa[1]) * k * 2); g.lineTo(pb[0] + (M - pb[0]) * k * 2, pb[1] + (M - pb[1]) * k * 2); g.lineTo(...pb); });
  } else {
    on.forEach(d => band(() => { g.beginPath(); g.moveTo(...pts[d]); g.lineTo(M, M); }));
    if (on.length === 1) {
      // رأس نجمي (معيّن) في نهاية الخط
      band(() => { g.beginPath(); g.moveTo(M, M - 34); g.lineTo(M + 34, M); g.lineTo(M, M + 34); g.lineTo(M - 34, M); g.closePath(); });
    }
    if (on.length >= 3) {
      // نجمة ثمانية: مربعان متداخلان
      const r = on.length === 4 ? 58 : 44;
      band(() => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + Math.PI / 8, rr = i % 2 ? r * 0.62 : r; } g.rect(M - r * 0.7, M - r * 0.7, r * 1.4, r * 1.4); });
      g.save(); g.translate(M, M); g.rotate(Math.PI / 4); g.translate(-M, -M);
      band(() => { g.beginPath(); g.rect(M - r * 0.7, M - r * 0.7, r * 1.4, r * 1.4); });
      g.restore();
    }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return (texCache[key] = t);
}

// ---------- توليد نمط متناظر متصل ----------
function generate(N) {
  const mask = new Array(N * N).fill(0);
  const idx = (x, y) => y * N + x;
  const addEdge = (x, y, d) => {
    const [bit, dx, dy, back] = DIRS.find(q => q[0] === d);
    const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) return;
    mask[idx(x, y)] |= bit; mask[idx(nx, ny)] |= back;
  };
  // كل حافة تُضاف مع صورها الأربع (تناظر حول المحورين)
  const mirrorD = (d, fx, fy) => (fx && (d === R || d === L) ? (d === R ? L : R) : fy && (d === U || d === D) ? (d === U ? D : U) : d);
  const addSym = (x, y, d) => {
    for (const [fx, fy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) addEdge(fx ? N - 1 - x : x, fy ? N - 1 - y : y, mirrorD(d, fx, fy));
  };
  const H = Math.ceil(N / 2);
  for (let y = 0; y < H; y++) for (let x = 0; x < H; x++) { if (Math.random() < 0.5) addSym(x, y, R); if (Math.random() < 0.5) addSym(x, y, D); }
  // لا بلاطة فارغة
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (!mask[idx(x, y)]) addSym(x, y, x < N - 1 ? R : L);
  // وصل المكوّنات حتى يصير النمط قطعة واحدة
  for (let guard = 0; guard < 200; guard++) {
    const comp = new Array(N * N).fill(-1); let cc = 0;
    for (let s = 0; s < N * N; s++) if (comp[s] < 0) { const st = [s]; comp[s] = cc; while (st.length) { const c = st.pop(), x = c % N, y = (c / N) | 0; for (const [bit, dx, dy] of DIRS) if (mask[c] & bit) { const n = idx(x + dx, y + dy); if (comp[n] < 0) { comp[n] = cc; st.push(n); } } } cc++; }
    if (cc <= 1) break;
    const cand = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { if (x < N - 1 && comp[idx(x, y)] !== comp[idx(x + 1, y)]) cand.push([x, y, R]); if (y < N - 1 && comp[idx(x, y)] !== comp[idx(x, y + 1)]) cand.push([x, y, D]); }
    const [x, y, d] = cand[(Math.random() * cand.length) | 0]; addSym(x, y, d);
  }
  return mask;
}

export function startMosaic(ctx) {
  const { E, W, hud, complete } = ctx;
  const U3 = W.umayyad; const G = U3.group;
  W.setLit('umayyad', 0.12);
  U3.bride.visible = false;
  const root = new THREE.Group(); G.add(root);
  // إطار اللوح: رخام أبيض وحافة نحاسية
  const frame = new THREE.Mesh(new THREE.BoxGeometry(BOARD + 3, 0.5, BOARD + 3), new THREE.MeshStandardMaterial({ color: 0xd9cfbb, roughness: 0.45 }));
  frame.position.copy(CENTER).setY(0.25); root.add(frame);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(BOARD + 1.2, 0.55, BOARD + 1.2), new THREE.MeshStandardMaterial({ color: 0xb8892f, metalness: 0.9, roughness: 0.3 }));
  rim.position.copy(CENTER).setY(0.3); root.add(rim);
  const glow = new THREE.PointLight(0xffc860, 0, 60, 1.4); glow.position.copy(CENTER).setY(10); root.add(glow);
  // قنديل في قلب النجمة (مصدر الضوء)
  const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), new THREE.MeshBasicMaterial({ color: 0xfff0b0 }));
  root.add(lantern);

  // حلقة تلمّح لأول بلاطة تُدار (في المرحلة الأولى فقط)
  const hint = new THREE.Mesh(new THREE.RingGeometry(1, 1.25, 32), new THREE.MeshBasicMaterial({ color: 0x9fd3ff, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
  hint.rotation.x = -Math.PI / 2; hint.visible = false; root.add(hint);
  let hintOn = true;
  function placeHint() {
    if (!hintOn || stage > 0) { hint.visible = false; return; }
    const t = tiles.find(tl => !tl.lit && tiles.some(o => o.lit && Math.abs(o.x - tl.x) + Math.abs(o.y - tl.y) === 1) && tl.m !== sol[tiles.indexOf(tl)]) || tiles.find((tl, i) => tl.m !== sol[i]);
    if (!t) { hint.visible = false; return; }
    hint.visible = true; hint.position.set(t.g.position.x, 0.75, t.g.position.z); hint.scale.setScalar(BOARD / N * 0.42);
  }
  let N = 4, tiles = [], sol = [], stage = 0, moves = 0, minMoves = 0, totalMoves = 0, totalMin = 0, phase = 'ready';
  const tileGeo = new THREE.PlaneGeometry(1, 1);
  function buildStage() {
    tiles.forEach(t => root.remove(t.g)); tiles = [];
    N = STAGES[stage]; sol = generate(N);
    const cs = BOARD / N;
    for (let i = 0; i < N * N; i++) {
      const x = i % N, y = (i / N) | 0;
      let m = sol[i], r = (Math.random() * 4) | 0;
      // نتجنب أن تبدأ البلاطة محلولة إذا كان شكلها غير متناظر
      for (let k = 0; k < r; k++) m = rot(m);
      if (m === sol[i] && rot(sol[i]) !== sol[i]) { m = rot(m); }
      const g = new THREE.Group(); g.position.set(CENTER.x - BOARD / 2 + (x + 0.5) * cs, 0.62, CENTER.z - BOARD / 2 + (y + 0.5) * cs);
      const mat = new THREE.MeshStandardMaterial({ map: pieceTex(sol[i], false), roughness: 0.35, metalness: 0.2, emissive: 0xffffff, emissiveIntensity: 0.25 });
      mat.emissiveMap = mat.map;
      const mesh = new THREE.Mesh(tileGeo, mat); mesh.rotation.x = -Math.PI / 2; mesh.scale.setScalar(cs * 0.96); g.add(mesh);
      // نرسم القطعة بشكلها الأصلي ثم ندوّر المجموعة بعدد خطوات الفرق
      let steps = 0, t = sol[i]; while (t !== m && steps < 4) { t = rot(t); steps++; }
      g.rotation.y = -steps * Math.PI / 2;
      root.add(g);
      tiles.push({ g, mesh, mat, x, y, m, steps, target: g.rotation.y, lit: false });
    }
    minMoves = tiles.reduce((a, t, i) => { let k = 0, mm = t.m; while (mm !== sol[i] && k < 4) { mm = rot(mm); k++; } return a + k; }, 0);
    moves = 0;
    lantern.position.copy(CENTER).setY(1.6);
    evaluate(); hudUpd(); placeHint();
  }
  // ---------- الضوء ----------
  function evaluate() {
    const idx = (x, y) => y * N + x;
    const lit = new Array(N * N).fill(false);
    const c0 = (N - 1) / 2, starts = [];
    for (const x of [Math.floor(c0), Math.ceil(c0)]) for (const y of [Math.floor(c0), Math.ceil(c0)]) starts.push(idx(x, y));
    const st = [...new Set(starts)]; st.forEach(s => lit[s] = true);
    while (st.length) {
      const c = st.pop(), x = c % N, y = (c / N) | 0;
      for (const [bit, dx, dy, back] of DIRS) {
        if (!(tiles[c].m & bit)) continue;
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const n = idx(nx, ny); if (!(tiles[n].m & back) || lit[n]) continue;
        lit[n] = true; st.push(n);
      }
    }
    let ok = true;
    tiles.forEach((t, i) => {
      for (const [bit, dx, dy, back] of DIRS) {
        if (!(t.m & bit)) continue;
        const nx = t.x + dx, ny = t.y + dy;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N || !(tiles[ny * N + nx].m & back)) ok = false;
      }
      if (lit[i] !== t.lit) { t.lit = lit[i]; t.mat.map = pieceTex(sol[i], t.lit); t.mat.emissiveMap = t.mat.map; t.mat.emissiveIntensity = t.lit ? 0.9 : 0.25; t.mat.needsUpdate = true; }
    });
    const n = lit.filter(Boolean).length;
    S.frac = n / (N * N);
    return ok && n === N * N;
  }

  // ---------- الواجهة ----------
  const S = { frac: 0 };
  const ui = h('div', { class: 'hud ms-hud' },
    h('div', { class: 'hud-top' },
      h('div', { class: 'gt-round', id: 'stage' }, ''),
      h('div', { class: 'bar-box' }, h('div', { class: 'bar-lbl' }, '✨ نور النجمة'), h('div', { class: 'prog' }, h('i', { id: 'lightB', class: 'gold' }))),
      h('div', { class: 'gt-round', id: 'moves' }, '')),
    h('div', { class: 'banner hidden', id: 'banner' }),
    h('div', { class: 'goal-chip' }, '👆 دوّر البلاطات · وصّل كل الخطوط'),
    h('div', { class: 'center-start', id: 'startBox' },
      h('div', { class: 'brief' },
        h('h2', {}, 'نجمة الفسيفساء'),
        h('p', {}, 'زيرو كسّر نجمة الفسيفساء الذهبية بصحن الأموي. دوّر البلاطات حتى يتصل كل شريط ذهبي، فيجري الضوء من قلب النجمة.'),
        h('div', { class: 'chips' }, h('span', {}, '👆 اضغط = دوران'), h('span', {}, '✨ الضوء من النص'), h('span', {}, '⭐ بلا أطراف سائبة')),
        h('button', { class: 'cta', id: 'goBtn' }, '▶ ابدأ'))));
  hud.append(ui);
  const $ = id => ui.querySelector('#' + id);
  function banner(text, cls = '', dur = 1.6) { const b = $('banner'); b.className = 'banner ' + cls; b.textContent = text; clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.add('hidden'), dur * 1000); }
  function hudUpd() {
    $('stage').textContent = `المرحلة ${stage + 1}/3`;
    $('moves').textContent = `🔄 ${moves}`;
    $('lightB').style.width = (S.frac * 100) + '%';
  }

  function tap(t) {
    if (phase !== 'play') return;
    t.m = rot(t.m); t.target -= Math.PI / 2; moves++;
    sfx('click', 0.5, 0.9 + Math.random() * 0.2);
    const before = S.frac;
    const won = evaluate(); hudUpd();
    if (S.frac > before) { sfx('drop', 0.3, 1.6); if (stage === 0 && moves > 0) hintOn = false; }
    placeHint();
    if (won) stageWin();
  }
  function stageWin() {
    phase = 'win'; totalMoves += moves; totalMin += minMoves;
    sfx('ok'); glow.intensity = 260;
    if (stage < STAGES.length - 1) {
      banner(`✨ اكتملت النجمة ${stage + 1}`, 'good', 1.8);
      setTimeout(() => { stage++; glow.intensity = 0; buildStage(); phase = 'play'; banner(`${STAGES[stage]}×${STAGES[stage]}`, '', 1.2); }, 2200);
    } else finale();
  }
  function finale() {
    phase = 'done'; setMusic('calm'); sfx('win');
    banner('عادت فسيفساء الأموي تلمع!', 'good', 3);
    let k = 0;
    const tick = dt => { k = Math.min(1, k + dt * 0.35); W.setLit('umayyad', 0.12 + k * 0.88); U3.beam.material.opacity = k * 0.5; glow.intensity = 260 + k * 200; if (k >= 1) E.off(tick); };
    E.on(tick);
    E.camTo([40, 40, 50], [66, 60, -92], 3.5).then(() => {
      const r = totalMoves / Math.max(1, totalMin);
      const stars = r <= 1.4 ? 3 : r <= 2.2 ? 2 : 1;
      complete(stars, 'اكتملت النجمة الثمانية، وصار ضوء سيلك لينك يتوزع في دمشق القديمة.');
    });
  }
  const canvas = E.renderer.domElement;
  const onDown = e => { if (phase !== 'play') return; const hit = E.pick(e, tiles.map(t => t.mesh), false); if (hit) tap(tiles.find(t => t.mesh === hit.object)); };
  canvas.addEventListener('pointerdown', onDown);
  $('goBtn').onclick = () => { $('startBox').remove(); sfx('click'); setMusic('tense'); phase = 'play'; };

  function step(dt, t) {
    tiles.forEach(tl => { tl.g.rotation.y += (tl.target - tl.g.rotation.y) * Math.min(1, dt * 14); });
    if (hint.visible) { hint.material.opacity = 0.5 + Math.sin(t * 6) * 0.4; }
    lantern.rotation.y += dt * 1.5; lantern.position.y = 1.6 + Math.sin(t * 2) * 0.2;
  }
  E.on(step);
  buildStage();
  const portrait = innerWidth < innerHeight;
  E.setFollow(null);
  const camFit = () => { const P = innerWidth < innerHeight; E.camTo(P ? [1, 50, -34] : [1, 31, -40], P ? [1, 0, -57.6] : [1, 0, -57.2], 2.2); };
  camFit();
  const onOrient = () => { if (phase !== 'done') camFit(); };
  window.addEventListener('radaa:orient', onOrient);
  window.__mission = { tiles: () => tiles, sol: () => sol, tap, phase: () => phase, solveStage: () => { tiles.forEach((t, i) => { while (t.m !== sol[i]) tap(t); }); } };

  return {
    onReward(id) {
      if (id === 'noria') {
        if (phase !== 'play') return { ok: false, text: 'ابدأ أولاً.' };
        const wrong = tiles.map((t, i) => [t, i]).filter(([t, i]) => t.m !== sol[i]).slice(0, 3);
        wrong.forEach(([t, i]) => { while (t.m !== sol[i]) { t.m = rot(t.m); t.target -= Math.PI / 2; } });
        if (evaluate()) stageWin(); hudUpd();
        return { ok: true, text: 'مخطط الناعورة يعرف الدوران: أدار ثلاث بلاطات إلى مكانها.' };
      }
      return null;
    },
    stop() {
      E.off(step); canvas.removeEventListener('pointerdown', onDown); window.removeEventListener('radaa:orient', onOrient);
      G.remove(root); U3.beam.material.opacity = 0; U3.bride.visible = true; setMusic('calm');
    }
  };
}
