// الجامع الأموي: «لوحة بردى» — إعادة تركيب (فكرة المستخدم 2026-12-21 08:48: لوحة منقوشة بالجامع، زيرو مركّبها غلط، وأنا برتّبها)
// لوحة فسيفساء بروح لوحة بردى (نهر، شجر، قصور على أرض ذهبية) مرسومة إجرائياً، منصوبة بصحن الأموي قدّام الرواق.
// زيرو خربط ترتيب القطع (وبالمرحلة 2 قلب بعضها). المس قطعتين = تبديل، المس القطعة المختارة مرة تانية = لفّها 90°.
// القطعة الصح بتلمع ذهبي وبتثبت. المرحلة 3: زيرو كل شوي بيرجع يخربط قطعتين صحاح.
// المفهوم: الخربطة = تبديلة (Permutation)؛ أقل عدد تبديلات = عدد القطع − عدد الحلقات. وبالإنترنت الصورة بتوصل حزم مخربطة وبيرتّبها الحاسوب (TCP).
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { sfx, setMusic } from './audio.js';
import { h } from './ui.js';
import { zero, abilityBar } from './radaa.js';
import { buildCourtyard } from './parity.js';

const ORIGIN = new THREE.Vector3(3000, -600, -3000);
const STAGES = [
  { cols: 3, rows: 3, rot: false, zero: 0, seed: 11 },
  { cols: 4, rows: 3, rot: true, zero: 13, seed: 23 } // مرحلتين بكل مهمة (المستخدم 2026-12-21)
];
const PANEL = new THREE.Vector3(0, 9.5, -20); // مركز اللوحة بصحن الجامع
const BEST = 'chamjam.damascus.puzzle.best';

// مولّد أرقام ثابت حتى تكون كل لوحة نفسها بكل مرة
const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

// ---------- رسم لوحة بردى (نهر بردى، أشجار، قصور، على أرض ذهبية) ----------
function drawBarada(cols, rows, seed) {
  const S = 220, w = cols * S, hh = rows * S, R = rng(seed);
  const c = document.createElement('canvas'); c.width = w; c.height = hh; const g = c.getContext('2d');
  // أرض ذهبية تتغيّر درجتها عرضاً وطولاً (حتى كل قطعة إلها لون خاص)
  const gx = g.createLinearGradient(0, 0, w, 0); gx.addColorStop(0, '#e8a83c'); gx.addColorStop(0.5, '#e6c25a'); gx.addColorStop(1, '#c99a3e');
  g.fillStyle = gx; g.fillRect(0, 0, w, hh);
  const gy = g.createLinearGradient(0, 0, 0, hh); gy.addColorStop(0, 'rgba(255,240,200,.25)'); gy.addColorStop(1, 'rgba(90,50,10,.25)');
  g.fillStyle = gy; g.fillRect(0, 0, w, hh);
  for (let i = 0; i < w * hh / 90; i++) { g.fillStyle = `hsla(${38 + R() * 12},${55 + R() * 30}%,${42 + R() * 25}%,.45)`; g.fillRect(R() * w, R() * hh, 5, 5); }
  const PAL = [['#efe4c8', '#2d6f8c', '#163d56'], ['#f3dcc0', '#8c2d3a', '#4a1f2a'], ['#e4ecd8', '#2d8c5a', '#1f4f3a'], ['#f0d8a8', '#5a3d8c', '#2a1f56']];
  // قصور بقناطر وقباب ومآذن
  const palace = (x, y, bw, bh) => {
    const [wall, roof, arch] = PAL[(R() * PAL.length) | 0];
    g.fillStyle = wall; g.fillRect(x, y - bh, bw, bh);
    g.fillStyle = roof; g.fillRect(x - 6, y - bh - 10, bw + 12, 12);
    const n = Math.max(2, Math.round(bw / 30)), aw = bw / n;
    for (let j = 0; j < n; j++) { g.fillStyle = arch; g.beginPath(); const ax = x + j * aw + aw * 0.2, ww = aw * 0.6; g.moveTo(ax, y); g.lineTo(ax, y - bh * 0.5); g.arc(ax + ww / 2, y - bh * 0.5, ww / 2, Math.PI, 0); g.lineTo(ax + ww, y); g.fill(); }
    if (bh > 70) for (let j = 0; j < n; j++) { g.fillStyle = roof; g.fillRect(x + j * aw + aw * 0.35, y - bh * 0.85, aw * 0.3, bh * 0.15); }
    if (R() < 0.7) { g.fillStyle = wall; g.beginPath(); g.arc(x + bw / 2, y - bh - 10, bw * 0.22, Math.PI, 0); g.fill(); g.fillStyle = '#c9952e'; g.fillRect(x + bw / 2 - 2, y - bh - 10 - bw * 0.22 - 14, 4, 14); }
    if (R() < 0.5) { const mx = x + (R() < 0.5 ? 0 : bw - 14); g.fillStyle = wall; g.fillRect(mx, y - bh - 70, 14, 70); g.fillStyle = roof; g.fillRect(mx - 4, y - bh - 76, 22, 8); g.beginPath(); g.moveTo(mx - 2, y - bh - 76); g.lineTo(mx + 7, y - bh - 96); g.lineTo(mx + 16, y - bh - 76); g.fill(); }
  };
  const tree = (x, y, s) => {
    g.fillStyle = '#6b4a22'; g.fillRect(x - 4 * s, y - 70 * s, 8 * s, 70 * s);
    const kind = R();
    if (kind < 0.33) { g.fillStyle = '#17583a'; g.beginPath(); g.ellipse(x, y - 120 * s, 16 * s, 70 * s, 0, 0, 7); g.fill(); g.fillStyle = '#2f8f5f'; g.beginPath(); g.ellipse(x - 4 * s, y - 130 * s, 7 * s, 40 * s, 0, 0, 7); g.fill(); } // سروة
    else if (kind < 0.66) { for (let j = 0; j < 7; j++) { const a = -Math.PI / 2 + (j - 3) * 0.42; g.strokeStyle = j % 2 ? '#1f6b45' : '#2f8f5f'; g.lineWidth = 7 * s; g.beginPath(); g.moveTo(x, y - 70 * s); g.quadraticCurveTo(x + Math.cos(a) * 30 * s, y - 70 * s + Math.sin(a) * 40 * s, x + Math.cos(a) * 52 * s, y - 60 * s + Math.sin(a) * 30 * s); g.stroke(); } } // نخلة
    else { const cols2 = ['#1f6b45', '#2f8f5f', '#17583a']; for (let j = 0; j < 5; j++) { g.fillStyle = cols2[j % 3]; g.beginPath(); g.ellipse(x + (R() - 0.5) * 16 * s, y - 70 * s - j * 20 * s, (36 - j * 5) * s, 22 * s, 0, 0, 7); g.fill(); } if (R() < 0.6) { g.fillStyle = '#c0392b'; for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(x + (R() - 0.5) * 50 * s, y - 80 * s - R() * 70 * s, 4 * s, 0, 7); g.fill(); } } }
  };
  // شريط علوي: عريشة عنب متموّجة
  const top = hh * 0.11;
  g.fillStyle = '#1d3d2a'; g.fillRect(0, 0, w, top);
  g.strokeStyle = '#8fd07a'; g.lineWidth = 5; g.beginPath(); for (let xx = 0; xx <= w; xx += 8) g.lineTo(xx, top / 2 + Math.sin(xx / 40) * top * 0.3); g.stroke();
  for (let xx = 20; xx < w; xx += 40) { g.fillStyle = (xx / 40 | 0) % 3 ? '#4caf50' : '#8e2a5a'; g.beginPath(); g.arc(xx, top / 2 + Math.sin(xx / 40) * top * 0.3 + ((xx / 40 | 0) % 2 ? 10 : -10), 8, 0, 7); g.fill(); }
  // الضفة البعيدة (أصغر وأعلى) ثم الضفة القريبة
  const ground = hh * 0.78, far = hh * 0.46;
  for (const [gy2, k] of [[far, 0.6], [ground, 1]]) {
    let x = 10 + R() * 30;
    while (x < w - 30) {
      if (R() < 0.5) { const bw = (70 + R() * 80) * k, bh = (60 + R() * 80) * k; palace(x, gy2 - R() * 14, bw, bh); x += bw + 14 * k; }
      else { tree(x + 25 * k, gy2, (0.7 + R() * 0.6) * k); x += (55 + R() * 35) * k; }
    }
    if (k < 1) { g.fillStyle = '#9c7a3a'; g.fillRect(0, gy2, w, 8); }
  }
  // نهر بردى بالأسفل
  // لون النهر بيتغيّر على طوله، وفيه قوارب وأسماك وقصب حتى ما تتشابه قطعه
  const rv = g.createLinearGradient(0, 0, w, 0); rv.addColorStop(0, '#1d4f7a'); rv.addColorStop(0.5, '#2a7a96'); rv.addColorStop(1, '#1f5f6e');
  g.fillStyle = rv; g.fillRect(0, ground, w, hh - ground);
  g.strokeStyle = '#8fd0f0'; g.lineWidth = 4;
  for (let k = 0; k < 4; k++) { g.beginPath(); for (let xx = 0; xx <= w; xx += 10) g.lineTo(xx, ground + 18 + k * 18 + Math.sin(xx / (24 + k * 9) + k) * (4 + k)); g.stroke(); }
  for (let xx = 30 + R() * 40; xx < w - 30; xx += 70 + R() * 60) {
    const y = ground + 20 + R() * (hh - ground - 50), kind = R();
    if (kind < 0.35) { g.fillStyle = '#7a4a22'; g.beginPath(); g.moveTo(xx - 26, y); g.lineTo(xx + 26, y); g.lineTo(xx + 16, y + 10); g.lineTo(xx - 16, y + 10); g.fill(); g.fillStyle = '#f3e9d0'; g.beginPath(); g.moveTo(xx, y - 30); g.lineTo(xx, y - 2); g.lineTo(xx + 18, y - 4); g.fill(); }
    else if (kind < 0.7) { g.fillStyle = ['#f0a040', '#e05050', '#f0e070'][(R() * 3) | 0]; g.beginPath(); g.ellipse(xx, y, 12, 6, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(xx - 10, y); g.lineTo(xx - 20, y - 6); g.lineTo(xx - 20, y + 6); g.fill(); }
    else { g.strokeStyle = '#3f8f4a'; g.lineWidth = 3; for (let j = 0; j < 5; j++) { g.beginPath(); g.moveTo(xx + j * 6, ground + 4); g.lineTo(xx + j * 6 + (R() - 0.5) * 10, ground - 30 - R() * 20); g.stroke(); } }
  }
  // إطار
  g.strokeStyle = '#7a1f2a'; g.lineWidth = 14; g.strokeRect(7, 7, w - 14, hh - 14);
  g.strokeStyle = '#2d6f8c'; g.lineWidth = 5; g.strokeRect(18, 18, w - 36, hh - 36);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

export function startPuzzle(ctx) {
  const { E, W, hud, complete } = ctx;
  const saved = { hemi: W.hemi.intensity, moon: W.moonL.intensity, fog: E.scene.fog.density };
  W.hemi.intensity = 0.6; W.moonL.intensity = 0.35; E.scene.fog.density = 0.001;
  const root = new THREE.Group(); root.position.copy(ORIGIN); E.scene.add(root);
  root.add(new THREE.Mesh(new THREE.SphereGeometry(420, 24, 16), new THREE.MeshBasicMaterial({ color: 0x0a1226, side: THREE.BackSide, fog: false })));
  buildCourtyard(root);
  const W0 = v => root.localToWorld(v.clone());
  // لوحة واقفة على قاعدة رخام، وضو دافي عليها
  const brassM = new THREE.MeshStandardMaterial({ color: 0xb8892f, metalness: 0.85, roughness: 0.35 });
  const backM = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.9 });
  const panel = new THREE.Group(); panel.position.copy(PANEL); root.add(panel);
  const spot = new THREE.PointLight(0xffe2b0, 70, 60, 1.3); spot.position.set(0, 4, 14); panel.add(spot);
  const eye = new THREE.Group(); panel.add(eye);
  const eyeBall = new THREE.Mesh(new THREE.SphereGeometry(1.4, 20, 14), new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff1a1a, emissiveIntensity: 1.6 })); eye.add(eyeBall);
  const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.18, 8, 36), new THREE.MeshBasicMaterial({ color: 0xff3030 })); eye.add(eyeRing);

  let cfg, cs = 4, tiles = [], slots = [], frame = [], sel = null, tex = null;
  const S = { phase: 'brief', st: 0, moves: 0, par: 0, totMoves: 0, totPar: 0, clock: 0, zt: 0, hits: 0 };
  const handEl = h('div', {}, h('span', { class: 'gt-hand' }, '👆')); const hand = new CSS2DObject(handEl); hand.visible = false; panel.add(hand);
  const fx = [];
  const slotPos = i => new THREE.Vector3(-cfg.cols * cs / 2 + (i % cfg.cols + 0.5) * cs, cfg.rows * cs / 2 - (((i / cfg.cols) | 0) + 0.5) * cs, 0);

  function buildStage() {
    tiles.forEach(t => panel.remove(t.m)); frame.forEach(f => panel.remove(f)); tiles = []; frame = []; sel = null;
    cfg = STAGES[S.st]; cs = Math.min(22 / cfg.cols, 15 / cfg.rows);
    const Wd = cfg.cols * cs, Hd = cfg.rows * cs;
    const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); panel.add(m); frame.push(m); return m; };
    add(new THREE.BoxGeometry(Wd + 1.6, Hd + 1.6, 0.6), backM, 0, 0, -0.5);
    add(new THREE.BoxGeometry(Wd + 2.2, 0.6, 1), brassM, 0, Hd / 2 + 1, -0.2); add(new THREE.BoxGeometry(Wd + 2.2, 0.6, 1), brassM, 0, -Hd / 2 - 1, -0.2);
    add(new THREE.BoxGeometry(0.6, Hd + 2.2, 1), brassM, -Wd / 2 - 1, 0, -0.2); add(new THREE.BoxGeometry(0.6, Hd + 2.2, 1), brassM, Wd / 2 + 1, 0, -0.2);
    add(new THREE.BoxGeometry(Wd * 0.5, PANEL.y - Hd / 2 - 1, 2), new THREE.MeshStandardMaterial({ color: 0xe9e4d8, roughness: 0.5 }), 0, -(Hd / 2 + 1) - (PANEL.y - Hd / 2 - 1) / 2, -0.5);
    eye.position.set(Wd / 2 + 3.2, Hd / 2 + 0.5, 0.5); eye.visible = cfg.zero > 0;
    // قطع حقيقية من رسمة وحدة
    if (tex) tex.dispose();
    tex = drawBarada(cfg.cols, cfg.rows, cfg.seed);
    const n = cfg.cols * cfg.rows, R = rng(cfg.seed * 7 + 3);
    const geo = new THREE.BoxGeometry(cs * 0.97, cs * 0.97, 0.5);
    for (let i = 0; i < n; i++) {
      const t = tex.clone(); t.needsUpdate = true; t.repeat.set(1 / cfg.cols, 1 / cfg.rows); t.offset.set((i % cfg.cols) / cfg.cols, 1 - (((i / cfg.cols) | 0) + 1) / cfg.rows);
      const face = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, metalness: 0.15, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.08 });
      const m = new THREE.Mesh(geo, [brassM, brassM, brassM, brassM, face, backM]); panel.add(m);
      tiles.push({ m, face, home: i, slot: i, rot: 0, ok: false, lift: 0, flash: 0, red: 0 });
    }
    // خربطة زيرو: تبديلة عشوائية بلا قطع بمكانها (تقريباً)، ولفّات بالمرحلة 2 و 3
    let perm;
    do { perm = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [perm[i], perm[j]] = [perm[j], perm[i]]; } } while (perm.filter((p, i) => p === i).length > 1);
    tiles.forEach((t, i) => { t.slot = perm[i]; if (cfg.rot && R() < 0.5) t.rot = 1 + ((R() * 3) | 0); place(t, true); });
    buildSigs();
    try { $('ref').src = tex.image.toDataURL('image/jpeg', 0.7); } catch (e) {}
    S.moves = 0; S.par = parMoves(); S.zt = 0;
    tiles.forEach(t => check(t, true));
    hudUpd();
  }
  // أقل عدد حركات: (عدد القطع الغلط بمكانها − عدد الحلقات) تبديلات + لفّات القطع المقلوبة
  function parMoves() {
    const at = []; tiles.forEach(t => at[t.slot] = t.home);
    const seen = new Set(); let cyc = 0, mis = 0;
    for (let i = 0; i < at.length; i++) { if (at[i] === i || seen.has(i)) continue; let j = i; while (!seen.has(j)) { seen.add(j); j = at[j]; mis++; } cyc++; }
    return mis - cyc + tiles.reduce((a, t) => a + (cfg.rot ? (4 - t.rot) % 4 : 0), 0);
  }
  function place(t, now) { t.target = slotPos(t.slot); if (now) t.m.position.copy(t.target); }
  // بصمة كل خانة: صورة مصغّرة 10×10. القطعة صح إذا شكلها (مع لفّتها) مطابق لشكل الخانة اللي هي فيها،
  // فالقطع المتشابهة 100% بتنحسب صح بأي مكان منهن (ملاحظة المستخدم 2026-12-21 09:08).
  let sig = [];
  function buildSigs() {
    const n = 10, c = document.createElement('canvas'); c.width = cfg.cols * n; c.height = cfg.rows * n;
    const g = c.getContext('2d'); g.drawImage(tex.image, 0, 0, c.width, c.height);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    sig = [];
    for (let i = 0; i < cfg.cols * cfg.rows; i++) {
      const ox = (i % cfg.cols) * n, oy = ((i / cfg.cols) | 0) * n, a = [];
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = ((oy + y) * c.width + ox + x) * 4; a.push([d[k], d[k + 1], d[k + 2]]); }
      sig.push(a);
    }
  }
  const rotCW = (a, n = 10) => { const o = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) o[y * n + x] = a[(n - 1 - x) * n + y]; return o; };
  function same(t) {
    if (t.slot === t.home && t.rot === 0) return true;
    let a = sig[t.home]; for (let k = 0; k < t.rot; k++) a = rotCW(a);
    const b = sig[t.slot]; let diff = 0;
    for (let i = 0; i < a.length; i++) diff += Math.abs(a[i][0] - b[i][0]) + Math.abs(a[i][1] - b[i][1]) + Math.abs(a[i][2] - b[i][2]);
    return diff / (a.length * 3) < 7;
  }
  function check(t, quiet) {
    const ok = same(t);
    if (ok && !t.ok && !quiet) { t.flash = 1; sfx('ok', 0.35, 1.2 + Math.random() * 0.3); burst(t.m.position, 0xffd76a); }
    t.ok = ok;
  }
  function burst(p, color) {
    const m = new THREE.Mesh(new THREE.RingGeometry(cs * 0.3, cs * 0.45, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: false }));
    m.position.copy(p).setZ(0.6); panel.add(m); fx.push({ m, t: 0.6 });
  }

  // ---------- الواجهة ----------
  const ui = h('div', { class: 'hud pz-hud' },
    h('div', { class: 'hud-top' },
      h('div', { class: 'gt-meta' }, h('div', { class: 'gt-round', id: 'round' }, ''), h('div', { class: 'pz-moves', id: 'moves' }, '')),
      h('div', { class: 'pr-clock' }, h('b', { id: 'clock' }, '0.0'), h('small', { id: 'best' }, ''))),
    h('div', { class: 'pz-ref' }, h('img', { id: 'ref', alt: '' }), h('small', {}, 'الأصل')),
    h('div', { class: 'banner hidden', id: 'banner' }),
    h('div', { class: 'center-start', id: 'startBox' },
      h('div', { class: 'brief' },
        h('h2', {}, 'لوحة بردى'),
        h('p', {}, 'زيرو فكّ لوحة بردى بصحن الأموي ورجّع ركّبها غلط. رجّع كل قطعة لمكانها.'),
        h('div', { class: 'chips' }, h('span', {}, '👆 قطعة + قطعة = تبديل'), h('span', {}, '👆👆 نفس القطعة = لفّ'), h('span', {}, '✨ الصح بيلمع')),
        h('button', { class: 'cta', id: 'goBtn' }, '▶ يلا'))));
  hud.append(ui);
  const $ = id => ui.querySelector('#' + id);
  function banner(text, cls = '', dur = 1.6) { const b = $('banner'); b.className = 'banner ' + cls; b.textContent = text; clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.add('hidden'), dur * 1000); }
  const best = +localStorage.getItem(BEST) || 0;
  $('best').textContent = best ? `🏆 ${best.toFixed(1)}` : '';
  function hudUpd() {
    $('round').textContent = `${S.st + 1}/${STAGES.length} · ✨ ${tiles.filter(t => t.ok).length}/${tiles.length}`;
    $('moves').textContent = `🔄 ${S.moves} · 🎯 ${S.par}`;
  }

  function tap(t) {
    if (S.phase !== 'play' || t.ok) return;
    hideHand();
    if (!sel) { sel = t; t.lift = 1; sfx('click', 0.4, 1.2); return; }
    if (sel === t) {
      if (!cfg.rot) { sel = null; t.lift = 0; return; }
      t.rot = (t.rot + 1) % 4; S.moves++; sfx('click', 0.45, 0.9); check(t); if (t.ok) { t.lift = 0; sel = null; }
    } else {
      const a = sel, b = t; [a.slot, b.slot] = [b.slot, a.slot]; place(a); place(b); a.lift = 0; S.moves++; sel = null;
      sfx('drop', 0.35, 1.2); check(a); check(b);
    }
    hudUpd();
    if (tiles.every(x => x.ok)) stageDone();
  }
  function stageDone() {
    S.phase = 'between'; S.totMoves += S.moves; S.totPar += S.par; sfx('win'); E.shake(0.4); spot.intensity = 160;
    banner(S.st < STAGES.length - 1 ? `✨ رجعت اللوحة! ${S.moves <= S.par + 1 ? '★★★' : S.moves <= S.par * 1.6 ? '★★' : '★'}` : '✨ لوحة بردى رجعت متل ما كانت!', 'good', 2.2);
    setTimeout(() => { spot.intensity = 70; if (S.st < STAGES.length - 1) { S.st++; buildStage(); startStage(); } else finale(); }, 2600);
  }
  function startStage() {
    S.phase = 'play'; AB.recharge('logic_ctrl'); AB.recharge('citadel_stone');
    if (S.st === 0) { banner('زيرو ركّب القطع غلط! المس قطعتين لتبدّلهم', '', 3.4); setTimeout(showHand, 700); }
    if (S.st === 1) { banner('في قطع مقلوبة: المس القطعة المختارة مرة تانية لتلفّها… وزيرو رح يرجع يخربط', '', 4); setTimeout(() => zero.glitch(), 4200); }
  }
  // زيرو بالمرحلة 3: يبدّل قطعتين صحيحتين (يفكّهم) كل cfg.zero ثانية
  // أدوات الحقيبة (بالنقر فقط): المتحكّم المنطقي يرجّع قطعة غلط لمكانها، وحجر القلعة (بعد ما تنقره) يصدّ خربطة زيرو الجاية
  const AB = abilityBar(ui, {
    logic_ctrl: { charges: 1, ready: () => S.phase === 'play' && tiles.some(t => !t.ok), use: () => {
      if (S.phase !== 'play') return false;
      const t = tiles.find(x => !x.ok && x !== sel) || tiles.find(x => !x.ok); if (!t) return false;
      const u = tiles.find(x => x.slot === t.home);
      if (sel) { sel.lift = 0; sel = null; }
      if (u && u !== t) { [t.slot, u.slot] = [u.slot, t.slot]; place(u); check(u); }
      t.rot = 0; place(t); check(t); hideHand(); sfx('drop', 0.35, 1.2); banner('🤖 المتحكّم رجّع قطعة لمكانها', 'good', 1.4); hudUpd();
      if (tiles.every(x => x.ok)) stageDone();
    } },
    citadel_stone: { charges: 1, passive: true, ready: () => S.phase === 'play' && !!cfg.zero }
  });
  function zeroStrike() {
    if (AB.armed('citadel_stone')) { sfx('drop', 0.6, 0.6); banner('🪨 حجر القلعة صدّ زيرو', 'good', 1.2); return; }
    const ok = tiles.filter(t => t.ok && t !== sel);
    if (ok.length < 2) return;
    let a, b, tries = 0;
    do { a = ok[(Math.random() * ok.length) | 0]; do { b = ok[(Math.random() * ok.length) | 0]; } while (b === a); [a.slot, b.slot] = [b.slot, a.slot];
      if (!same(a) || !same(b)) break; [a.slot, b.slot] = [b.slot, a.slot]; } while (++tries < 30);
    if (tries >= 30) return;
    place(a); place(b); check(a, true); check(b, true); a.red = b.red = 1;
    S.par += 1; S.hits++; zero.glitch(); sfx('err', 0.4, 0.7); E.shake(0.3); hudUpd();
  }
  function finale() {
    S.phase = 'done'; setMusic('calm');
    const t = S.clock, rec = !best || t < best;
    if (rec) try { localStorage.setItem(BEST, t.toFixed(1)); } catch (e) {}
    banner(rec ? `🏆 رقم قياسي: ${t.toFixed(1)} ث` : `⏱ ${t.toFixed(1)} ث`, 'good', 3);
    eye.visible = false;
    const c = W0(PANEL);
    E.camTo([c.x + 18, c.y + 6, c.z + 46], [c.x, c.y + 2, c.z - 6], 3).then(() => {
      const r = S.totMoves / Math.max(1, S.totPar);
      const stars = r <= 1.25 ? 3 : r <= 1.8 ? 2 : 1;
      complete(stars,
        'رجّعت لوحة بردى. خربطة زيرو اسمها «تبديلة» (Permutation)، وأقل عدد تبديلات = عدد القطع الغلط ناقص عدد «الحلقات» فيها. هيك بيرتّب الحاسوب البيانات.',
        'بسيلك لينك الصورة بتنبعت «حزم» صغيرة وبتوصل مخربطة، والحاسوب بيرجّع ترتيبها بأرقامها (TCP). ولوحة بردى الحقيقية طولها حوالي 34 متر، من سنة 715 تقريباً.');
    });
  }

  // ---------- الإدخال ----------
  const canvas = E.renderer.domElement;
  const pd = e => {
    if (S.phase !== 'play') return;
    const hit = E.pick(e, tiles.map(t => t.m), false);
    if (hit) tap(tiles.find(t => t.m === hit.object));
  };
  canvas.addEventListener('pointerdown', pd);
  $('goBtn').onclick = () => { $('startBox').remove(); sfx('click'); setMusic('tense'); startStage(); };

  function showHand() {
    if (S.phase !== 'play') return false;
    // إذا في قطعة مختارة: الإيد على مكانها الصح، وإلا على أول قطعة غلط
    let p;
    if (sel) p = sel.slot === sel.home ? sel.m.position : tiles.find(t => t.slot === sel.home).m.position;
    else { const t = tiles.find(t => !t.ok); if (!t) return false; p = t.m.position; }
    hand.position.copy(p).setZ(1.5); hand.visible = true; handEl.style.display = ''; return true;
  }
  function hideHand() { hand.visible = false; handEl.style.display = 'none'; }

  function step(dt, time) {
    tiles.forEach(t => {
      const tg = t.target || t.m.position;
      t.m.position.x += (tg.x - t.m.position.x) * Math.min(1, dt * 10);
      t.m.position.y += (tg.y - t.m.position.y) * Math.min(1, dt * 10);
      t.m.position.z += ((t.lift ? 1.4 : 0) - t.m.position.z) * Math.min(1, dt * 12);
      const rz = -t.rot * Math.PI / 2; t.m.rotation.z += (rz - t.m.rotation.z) * Math.min(1, dt * 12);
      if (Math.abs(rz - t.m.rotation.z) < 0.001 && t.rot === 0) t.m.rotation.z = 0;
      t.flash = Math.max(0, t.flash - dt * 1.5); t.red = Math.max(0, t.red - dt * 1.2);
      const em = t.face.emissive; em.setRGB(1, 1 - t.red * 0.8, 1 - t.red * 0.8);
      t.face.emissiveIntensity = (t.ok ? 0.2 : 0.06) + t.flash * 0.6 + t.red * 0.6 + (sel === t ? 0.25 + Math.sin(time * 8) * 0.1 : 0);
    });
    // اللفّ بالتراكم: نخلي الزاوية ضمن [-2π, 0]
    tiles.forEach(t => { if (t.rot === 0 && t.m.rotation.z < -Math.PI * 1.75) t.m.rotation.z += Math.PI * 2; });
    for (let k = fx.length - 1; k >= 0; k--) { const f = fx[k]; f.t -= dt; f.m.material.opacity = Math.max(0, f.t * 1.6); f.m.scale.multiplyScalar(1 + dt * 2); if (f.t <= 0) { panel.remove(f.m); fx.splice(k, 1); } }
    if (hand.visible) hand.position.z = 1.5 + Math.sin(time * 5) * 0.3;
    eyeRing.rotation.z += dt * 1.5;
    if (S.phase === 'play') {
      S.clock += dt; $('clock').textContent = S.clock.toFixed(1);
      if (cfg.zero) { S.zt += dt; eyeBall.material.emissiveIntensity = 1.2 + (S.zt / cfg.zero) * 2.5; if (S.zt >= cfg.zero) { S.zt = 0; zeroStrike(); } }
    }
  }
  E.on(step);
  buildStage();

  function layoutCam() {
    const w = E.dom.clientWidth || innerWidth, hh = E.dom.clientHeight || innerHeight, asp = w / hh, P = asp < 1;
    const t = Math.tan(E.camera.fov * Math.PI / 360);
    const hw = P ? 12.3 : 15, hv = 11.8;
    const d = Math.max(hv / t, hw / (t * asp)) * (P ? 1.02 : 1.08);
    const c = W0(PANEL.clone().add(new THREE.Vector3(0, P ? -0.5 : 0.8, 0)));
    E.camTo([c.x, c.y + d * 0.18, c.z + d], [c.x, c.y, c.z], 1.6);
  }
  E.setFollow(null);
  E.camera.position.copy(W0(new THREE.Vector3(0, 30, 70)));
  layoutCam();
  const onOrient = () => { if (S.phase !== 'done') layoutCam(); };
  window.addEventListener('radaa:orient', onOrient);
  window.__mission = { S: () => S, tiles: () => tiles, tap, sel: () => sel, cfg: () => cfg, E };

  return {
    hint() { if (!showHand()) return null; return { off: hideHand }; },
    onReward() { return null; },
    stop() {
      E.off(step); AB.remove(); canvas.removeEventListener('pointerdown', pd); window.removeEventListener('radaa:orient', onOrient);
      handEl.remove(); E.scene.remove(root); if (tex) tex.dispose();
      W.hemi.intensity = saved.hemi; W.moonL.intensity = saved.moon; E.scene.fog.density = saved.fog;
      setMusic('calm');
    }
  };
}
