// الجامع الأموي: «لوحة بردى المزيّفة» — سباق على كبل سيلك لينك داخل صحن الجامع الأموي
// (المستخدم 2026-12-21: أكبر، تسلية، منافسة للوقت، مفهومة أكثر، المشهد جوّا الجامع، مستوى عالي بس مو مستحيل)
// صور فسيفساء (مربعات ذهبية ولازوردية) بتمشي على الكبل عبر الصحن، أمام الرواق ولوحة بردى، باتجاه عين زيرو.
// لكل صف ولكل عمود قنديل «تحقق». زيرو يقلب مربعات بالطريق؛ القنديل الأحمر = صفه غلط. تقاطع الأحمرين = المزيّف.
//  المرحلة 1 «مجموع التحقق»: القنديل يحمل رقم = كم مربع ذهبي لازم يكون بصفّه (Checksum).
//  المرحلة 2 «بت التحقق»: زيرو بيسرق الأرقام، فسيلك لينك بتبعت بس «فردي/زوجي» (Parity)، والصور أسرع.
//  المرحلة 3 «خطأين»: صفّين وعمودين حمر = 4 احتمالات؛ يكشفها بعينه من تناظر الصورة أو «⟲ أعِد الإرسال» (+3 ثواني).
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { sfx, setMusic } from './audio.js';
import { h } from './ui.js';
import { zero } from './radaa.js';
import * as TX from './textures.js';

const PICS = {
  4: [['.##.', '####', '#..#', '####'], ['#..#', '.##.', '.##.', '#..#'], ['.##.', '#..#', '#..#', '.##.'], ['#..#', '####', '.##.', '.##.']],
  5: [['..#..', '.###.', '#####', '#.#.#', '#####'], ['..#..', '.###.', '#####', '..#..', '..#..'], ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'], ['.###.', '#...#', '#...#', '#...#', '#####'], ['#.#.#', '.###.', '#####', '.###.', '#.#.#']],
  6: [['..##..', '..##..', '.####.', '..##..', '.####.', '######'], ['.####.', '##..##', '#....#', '#....#', '#....#', '######'], ['..##..', '.####.', '##..##', '##..##', '.####.', '..##..'], ['..##..', '.####.', '######', '#.##.#', '#.##.#', '######']]
};
// كل صورة: [المقاس، رقمها]. dur = ثواني الرحلة من البداية لعين زيرو
const STAGES = [
  { mode: 'count', list: [[4, 0], [5, 0], [5, 1]], dur: [12, 10, 9], par: 4 },
  { mode: 'parity', list: [[5, 2], [5, 3], [5, 4], [6, 2], [6, 3]], dur: [9, 8.5, 8, 8, 7.5], par: 4 },
  { mode: 'double', list: [[5, 4], [6, 0], [6, 1], [6, 3]], dur: [13, 12, 11, 10], par: 7 }
];
const ORIGIN = new THREE.Vector3(3000, -600, -3000);
const C0 = new THREE.Vector3(0, 0.35, 4), HALF = 12; // منتصف المسار + نصف طوله
const BEST = 'chamjam.damascus.parity.best';

function tileTex(base, dot, edge) {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  const n = 8, q = S / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = dot; g.globalAlpha = 0.25 + Math.random() * 0.4; g.fillRect(x * q + 1.5, y * q + 1.5, q - 3, q - 3); }
  g.globalAlpha = 1; g.strokeStyle = edge; g.lineWidth = 5; g.strokeRect(2.5, 2.5, S - 5, S - 5);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------- صحن الجامع الأموي (مجسّم إجرائي) ----------
export function buildCourtyard(root) {
  const add = (p, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); p.add(m); return m; };
  const marbleM = new THREE.MeshStandardMaterial({ map: TX.marble([8, 5]), roughness: 0.55 });
  const stoneM = new THREE.MeshStandardMaterial({ map: TX.ablaq([6, 1]), color: 0xe6d8bc, roughness: 0.8 });
  const colM = new THREE.MeshStandardMaterial({ color: 0xe8e0cc, roughness: 0.5 });
  const mos = TX.mosaic([6, 1]);
  const goldM = new THREE.MeshStandardMaterial({ map: mos, emissive: 0xffc04a, emissiveMap: mos, emissiveIntensity: 0.25, roughness: 0.6, metalness: 0.1 });
  const roofM = new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 0.9 });
  const domeM = new THREE.MeshStandardMaterial({ color: 0x6f8aa0, roughness: 0.45, metalness: 0.3 });
  const lampM = new THREE.MeshBasicMaterial({ color: 0xffd890 });
  add(root, new THREE.BoxGeometry(150, 1, 100), marbleM, 0, -0.5, 0);
  // رواق: أعمدة بقناطر، وفوقها طابق قناطر صغيرة (قنطرتين فوق كل قنطرة، طراز الأموي)، وخلفه جدار
  function riwaq(len, bay, rotY, x, z, mosaic) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY; root.add(g);
    const n = Math.round(len / bay);
    for (let i = 0; i <= n; i++) {
      const px = -len / 2 + i * bay;
      add(g, new THREE.CylinderGeometry(0.75, 0.85, 9, 14), colM, px, 4.5, 0);
      add(g, new THREE.BoxGeometry(2, 0.6, 2), stoneM, px, 9.3, 0);
      if (i < n) {
        add(g, new THREE.TorusGeometry(bay / 2 - 0.3, 0.55, 6, 18, Math.PI), stoneM, px + bay / 2, 9.6, 0);
        add(g, new THREE.SphereGeometry(0.45, 10, 8), lampM, px + bay / 2, 7.6, 0.6); // قنديل معلّق
        for (const k of [0.25, 0.75]) add(g, new THREE.TorusGeometry(bay / 4 - 0.35, 0.3, 5, 14, Math.PI), stoneM, px + bay * k, 13.4, 0);
        add(g, new THREE.BoxGeometry(0.5, 3.8, 0.6), stoneM, px + bay / 2, 15.2, 0);
      }
    }
    add(g, new THREE.BoxGeometry(len + 1, 1.3, 1.4), stoneM, 0, 12, 0);
    add(g, new THREE.BoxGeometry(len + 2, 1.2, 9), roofM, 0, 17.4, -3.5);
    // الجدار الخلفي: فسيفساء ذهبية (لوحة بردى على الرواق الغربي)
    add(g, new THREE.BoxGeometry(len + 2, 17, 0.8), mosaic ? goldM : stoneM, 0, 8.5, -7.5);
  }
  riwaq(120, 8, 0, 0, -32, true);
  riwaq(64, 8, Math.PI / 2, -62, 0, false);
  riwaq(64, 8, -Math.PI / 2, 62, 0, false);
  // قبة الخزنة: مثمّنة على ثمانية أعمدة، مكسوّة فسيفساء
  const kh = new THREE.Group(); kh.position.set(-40, 0, 14); root.add(kh);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; add(kh, new THREE.CylinderGeometry(0.45, 0.5, 6, 10), colM, Math.cos(a) * 3.2, 3, Math.sin(a) * 3.2); }
  add(kh, new THREE.CylinderGeometry(3.8, 3.8, 4.2, 8), goldM, 0, 8.1, 0);
  add(kh, new THREE.SphereGeometry(3.4, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), domeM, 0, 10.2, 0);
  // قبة الوضوء
  const fo = new THREE.Group(); fo.position.set(40, 0, 16); root.add(fo);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; add(fo, new THREE.CylinderGeometry(0.35, 0.4, 4, 8), colM, Math.cos(a) * 2.6, 2, Math.sin(a) * 2.6); }
  add(fo, new THREE.SphereGeometry(3, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), domeM, 0, 4, 0);
  add(fo, new THREE.CylinderGeometry(2.2, 2.2, 0.8, 16), new THREE.MeshStandardMaterial({ color: 0x3a8ab0, emissive: 0x1d6fa0, emissiveIntensity: 0.5 }), 0, 0.4, 0);
  // مئذنة العروس خلف الرواق
  const mn = new THREE.Group(); mn.position.set(0, 0, -46); root.add(mn);
  add(mn, new THREE.BoxGeometry(6, 30, 6), stoneM, 0, 15, 0);
  add(mn, new THREE.BoxGeometry(7.2, 1, 7.2), stoneM, 0, 30.5, 0);
  add(mn, new THREE.CylinderGeometry(2, 2.4, 8, 8), stoneM, 0, 35, 0);
  add(mn, new THREE.ConeGeometry(2.4, 5, 8), domeM, 0, 41.5, 0);
  const warm = new THREE.PointLight(0xffc880, 40, 120, 1.5); warm.position.set(0, 26, -18); root.add(warm);
  const fill = new THREE.PointLight(0xa8c0ff, 0, 160, 1.2); fill.position.set(0, 40, 50); root.add(fill);
}

export function startParity(ctx) {
  const { E, W, hud, complete } = ctx;
  const saved = { hemi: W.hemi.intensity, moon: W.moonL.intensity, fog: E.scene.fog.density };
  W.hemi.intensity = 0.45; W.moonL.intensity = 0.35; E.scene.fog.density = 0.0012;
  const root = new THREE.Group(); root.position.copy(ORIGIN); E.scene.add(root);
  root.add(new THREE.Mesh(new THREE.SphereGeometry(420, 24, 16), new THREE.MeshBasicMaterial({ color: 0x0a1226, side: THREE.BackSide, fog: false })));
  buildCourtyard(root);
  const portrait = () => (E.dom.clientWidth || innerWidth) < (E.dom.clientHeight || innerHeight);
  const axis = () => portrait() ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(1, 0, 0);
  const W0 = v => root.localToWorld(v.clone());

  // ---------- المسار: كبل ضوئي + عين زيرو ----------
  const cable = new THREE.Mesh(new THREE.BoxGeometry(1, 0.25, 1), new THREE.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0.85 })); root.add(cable);
  const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); root.add(pulse);
  const eye = new THREE.Group(); root.add(eye);
  const eyeBall = new THREE.Mesh(new THREE.SphereGeometry(2.4, 24, 16), new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff1a1a, emissiveIntensity: 1.4 })); eye.add(eyeBall);
  const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.3, 8, 40), new THREE.MeshBasicMaterial({ color: 0xff3030 })); eye.add(eyeRing);
  const eyeL = new THREE.PointLight(0xff2020, 8, 30, 1.6); eye.add(eyeL);
  const glow = new THREE.PointLight(0xffd89a, 0, 60, 1.2); root.add(glow);
  function layoutTrack() {
    const a = axis(), P = portrait(), len = HALF * 2 + 4.5;
    const s = C0.clone().addScaledVector(a, -HALF), e = C0.clone().addScaledVector(a, HALF + 4.5);
    cable.scale.set(P ? 0.5 : len, 1, P ? len : 0.5);
    cable.position.copy(s.clone().add(e).multiplyScalar(0.5)).setY(0.3);
    eye.position.copy(e).setY(4);
  }

  // ---------- اللوحة (تتحرك على المسار) ----------
  const bd = new THREE.Group(); root.add(bd);
  const frameM = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.8 }), rimM = new THREE.MeshStandardMaterial({ color: 0xb8892f, metalness: 0.9, roughness: 0.3 });
  const goldT = tileTex('#c99a2e', '#ffe08a', '#7a5414'), lapisT = tileTex('#0f2650', '#3f6fc0', '#07142c');
  const goldM = new THREE.MeshStandardMaterial({ map: goldT, emissive: 0xffc04a, emissiveMap: goldT, emissiveIntensity: 0.35, metalness: 0.5, roughness: 0.35 });
  const lapisM = new THREE.MeshStandardMaterial({ map: lapisT, emissive: 0x2a58b0, emissiveMap: lapisT, emissiveIntensity: 0.15, roughness: 0.5 });
  const lampOk = new THREE.MeshStandardMaterial({ color: 0x1b5e35, emissive: 0x2fd870, emissiveIntensity: 0.6 });
  const lampBad = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff1a1a, emissiveIntensity: 2.6 });
  const candM = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
  let N = 4, B = 10, cs = 2.5, tiles = [], rowL = [], colL = [], tags = [], cands = [], frame = null, rim = null;
  const handEl = h('div', {}, h('span', { class: 'gt-hand' }, '👆')); const hand = new CSS2DObject(handEl); hand.visible = false; bd.add(hand);
  const fx = [];

  function buildBoard(n) {
    [...tiles.map(t => t.m), ...rowL, ...colL, frame, rim].forEach(o => o && bd.remove(o));
    tags.forEach(t => { t.el.remove(); bd.remove(t.o); });
    N = n; cs = n <= 4 ? 3 : n === 5 ? 2.6 : 2.25; B = cs * N; tiles = []; rowL = []; colL = []; tags = [];
    frame = new THREE.Mesh(new THREE.BoxGeometry(B + 5, 0.5, B + 5), frameM); frame.position.set(1.3, 0.25, 1.3); bd.add(frame);
    rim = new THREE.Mesh(new THREE.BoxGeometry(B + 0.6, 0.55, B + 0.6), rimM); rim.position.set(0, 0.3, 0); bd.add(rim);
    const geo = new THREE.BoxGeometry(cs * 0.9, 0.4, cs * 0.9), lg = new THREE.SphereGeometry(Math.min(0.8, cs * 0.32), 18, 12);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const m = new THREE.Mesh(geo, lapisM); m.position.set(-B / 2 + (x + 0.5) * cs, 0.75, -B / 2 + (y + 0.5) * cs); bd.add(m); tiles.push({ m, x, y, flip: 0 });
    }
    for (let i = 0; i < 2 * N; i++) {
      const row = i < N, k = row ? i : i - N;
      const L = new THREE.Mesh(lg, lampOk); L.position.set(row ? B / 2 + 1.2 : -B / 2 + (k + 0.5) * cs, 1.1, row ? -B / 2 + (k + 0.5) * cs : B / 2 + 1.2); bd.add(L); (row ? rowL : colL).push(L);
      const el = h('div', { class: 'pr-tag' }, ''); const o = new CSS2DObject(el);
      o.position.set(row ? B / 2 + 2.9 : L.position.x, 1.1, row ? L.position.z : B / 2 + 2.7); bd.add(o); tags.push({ el, o });
    }
  }
  const idx = (x, y) => y * N + x;
  const cnt = (arr, i, row) => { let s = 0; for (let k = 0; k < N; k++) s += arr[row ? idx(k, i) : idx(i, k)]; return s; };

  // ---------- الواجهة ----------
  const ui = h('div', { class: 'hud pr-hud' },
    h('div', { class: 'hud-top' },
      h('div', { class: 'gt-meta' }, h('div', { class: 'gt-round', id: 'round' }, ''), h('div', { class: 'bn-hearts', id: 'hearts' }, '')),
      h('div', { class: 'pr-clock' }, h('b', { id: 'clock' }, '0.0'), h('small', { id: 'best' }, ''), h('i', { id: 'combo' }, ''))),
    h('button', { class: 'pr-resend hidden', id: 'resend' }, '⟲ أعِد الإرسال'),
    h('div', { class: 'banner hidden', id: 'banner' }),
    h('div', { class: 'center-start', id: 'startBox' },
      h('div', { class: 'brief' },
        h('h2', {}, 'لوحة بردى المزيّفة'),
        h('p', {}, 'صور سيلك لينك ماشية بصحن الأموي لعين زيرو، وزيرو بيقلب مربعات. كل قنديل بيعرف كم مربع ذهبي لازم يكون بصفّه.'),
        h('div', { class: 'chips' }, h('span', {}, '🔴 = الصف غلط'), h('span', {}, '🔴 صف × 🔴 عمود = المزيّف'), h('span', {}, '⏱ قبل ما توصل لزيرو')),
        h('button', { class: 'cta', id: 'goBtn' }, '▶ يلا'))));
  hud.append(ui);
  const $ = id => ui.querySelector('#' + id);
  function banner(text, cls = '', dur = 1.6) { const b = $('banner'); b.className = 'banner ' + cls; b.textContent = text; clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.add('hidden'), dur * 1000); }
  const best = +localStorage.getItem(BEST) || 0;
  $('best').textContent = best ? `🏆 ${best.toFixed(1)}` : '';

  const S = { phase: 'brief', st: 0, pi: 0, hearts: 3, lost: 0, wrong: 0, resend: 0, clock: 0, p: 0, combo: 0, maxCombo: 0, hitT: 0 };
  let pic = [], cur = [];
  const cfg = () => STAGES[S.st];

  function hudUpd() {
    $('round').textContent = `${S.st + 1}/3 · 🖼 ${S.pi + 1}/${cfg().list.length}`;
    $('hearts').textContent = '❤'.repeat(S.hearts) + '🖤'.repeat(3 - S.hearts);
    $('combo').textContent = S.combo >= 2 ? `🔥x${S.combo}` : '';
  }
  function paint(i, anim) { tiles[i].m.material = cur[i] ? goldM : lapisM; if (anim) tiles[i].flip = 1; }
  // القناديل: أخضر = الصف مطابق لقنديله، أحمر = لا. اللافتة: الرقم المطلوب (مرحلة 1) أو فردي/زوجي (بعدها)
  function lamps() {
    cands.forEach(m => bd.remove(m)); cands = [];
    const rr = [], cc = [], count = cfg().mode === 'count';
    for (let i = 0; i < 2 * N; i++) {
      const row = i < N, k = row ? i : i - N, want = cnt(pic, k, row), have = cnt(cur, k, row);
      const bad = count ? want !== have : (want & 1) !== (have & 1);
      (row ? rowL : colL)[k].material = bad ? lampBad : lampOk; if (bad) (row ? rr : cc).push(k);
      const el = tags[i].el; el.classList.toggle('bad', bad);
      el.innerHTML = count ? (bad ? `<s>${have}</s> ${want}` : `${want}`) : (want & 1 ? 'ف' : 'ز');
    }
    // أكثر من صف أحمر أو عمود أحمر = احتمالات: نعلّم التقاطعات بإطار أصفر
    if (rr.length > 1 || cc.length > 1) rr.forEach(y => cc.forEach(x => {
      const m = new THREE.Mesh(new THREE.RingGeometry(cs * 0.36, cs * 0.5, 4, 1, Math.PI / 4), candM); m.rotation.x = -Math.PI / 2; m.position.copy(tiles[idx(x, y)].m.position).setY(1.05); bd.add(m); cands.push(m);
    }));
    $('resend').classList.toggle('hidden', !(S.phase === 'play' && cfg().mode === 'double' && cands.length > 0));
    return cur.every((v, i) => v === pic[i]);
  }
  const wrongTiles = () => cur.map((v, i) => v !== pic[i] ? i : -1).filter(i => i >= 0);
  function placeBoard() { bd.position.copy(C0).addScaledVector(axis(), -HALF + S.p * HALF * 2).setY(C0.y); }

  function nextPic() {
    const [n, k] = cfg().list[S.pi];
    if (n !== N) buildBoard(n);
    pic = PICS[n][k].join('').split('').map(ch => ch === '#' ? 1 : 0); cur = pic.slice();
    tiles.forEach((t, i) => { paint(i, false); t.m.position.y = 5 + (t.x + t.y) * 0.6; });
    S.p = 0; placeBoard(); hideHand(); S.phase = 'go'; lamps(); setTimeout(sabotage, 800);
    hudUpd(); sfx('drop', 0.3, 1.3);
  }
  function sabotage(forceOne) {
    if (S.phase !== 'go') return;
    let picks;
    if (cfg().mode !== 'double' || forceOne === true) picks = [(Math.random() * N * N) | 0];
    else { let a, b; do { a = (Math.random() * N * N) | 0; b = (Math.random() * N * N) | 0; } while (a % N === b % N || ((a / N) | 0) === ((b / N) | 0)); picks = [a, b]; }
    picks.forEach(i => { cur[i] ^= 1; paint(i, true); burst(tiles[i].m.position, 0xff3030); });
    zero.glitch(); sfx('err', 0.35, 0.7); E.shake(0.25);
    S.phase = 'play'; S.hitT = 0; lamps();
    if (S.st === 0 && S.pi === 0) { banner('زيرو قلب مربع! الصف الأحمر × العمود الأحمر = هون', '', 3.6); showHand(); }
    if (S.st === 1 && S.pi === 0) banner('زيرو سرق الأرقام! بقي بس ف = فردي، ز = زوجي', 'bad', 3.6);
    if (S.st === 2 && S.pi === 0 && forceOne !== true) banner('خطأين! 4 احتمالات صفرا: شوف التناظر أو ⟲', 'bad', 4.4);
  }
  function burst(p, color) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.5, 1, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.copy(p).setY(1.2); bd.add(m); fx.push({ m, t: 0.6 });
  }
  function showHand() {
    if (S.phase !== 'play') return false;
    const w = wrongTiles(); if (!w.length) return false;
    hand.position.copy(tiles[w[0]].m.position).setY(2.4); hand.visible = true; handEl.style.display = ''; return true;
  }
  function hideHand() { hand.visible = false; handEl.style.display = 'none'; }

  function tapTile(i) {
    if (S.phase !== 'play') return;
    const was = cur[i] !== pic[i];
    cur[i] ^= 1; paint(i, true); hideHand();
    if (was) { sfx('click', 0.5, 1.3); burst(tiles[i].m.position, 0x3dff8a); } else { S.wrong++; S.combo = 0; sfx('click', 0.5, 0.7); }
    if (lamps()) picDone();
  }
  function picDone() {
    S.phase = 'sent'; sfx('ok'); glow.position.copy(bd.position).setY(10); glow.intensity = 12;
    if (S.hitT < 2.5) { S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo); } else S.combo = 0;
    tiles.forEach((t, i) => { t.m.position.y = 0.75 + (cur[i] ? 1.4 : 0.4); });
    banner(S.combo >= 2 ? `⚡ سريع! 🔥x${S.combo}` : '✓ وصلت سليمة', 'good', 1.1);
    hudUpd();
    setTimeout(() => { glow.intensity = 0; S.pi++; if (S.pi >= cfg().list.length) stageDone(); else nextPic(); }, 1000);
  }
  function stageDone() {
    sfx('win'); E.shake(0.5);
    if (S.st < 2) { S.st++; S.pi = 0; S.hearts = 3; S.phase = 'between'; banner(['✨ المرحلة 2: أسرع، وبلا أرقام', '✨ المرحلة 3: زيرو بيقلب مربعين'][S.st - 1], 'good', 2); setTimeout(nextPic, 2000); }
    else finale();
  }
  function reachEye() {
    S.phase = 'sent'; S.hearts--; S.lost++; S.combo = 0; sfx('err'); E.shake(0.7); zero.glitch(); eyeL.intensity = 40;
    $('resend').classList.add('hidden'); hudUpd();
    if (S.hearts <= 0) { banner('💔 زيرو أخد 3 صور… نعيد المرحلة', 'bad', 2); setTimeout(() => { eyeL.intensity = 8; S.pi = 0; S.hearts = 3; nextPic(); }, 2100); }
    else { banner('💔 الصورة المزيّفة وصلت لزيرو', 'bad', 1.5); setTimeout(() => { eyeL.intensity = 8; S.pi++; if (S.pi >= cfg().list.length) stageDone(); else nextPic(); }, 1500); }
  }
  function resend() {
    if (S.phase !== 'play') return;
    S.resend++; S.clock += 3; sfx('drop', 0.4, 0.8); banner('⟲ +3 ثواني: رجعت الصورة من جديد', '', 1.4);
    cur = pic.slice(); tiles.forEach((t, i) => paint(i, true)); S.p = 0; placeBoard(); S.phase = 'go'; lamps();
    setTimeout(() => sabotage(true), 600);
  }
  $('resend').onclick = resend;
  function finale() {
    S.phase = 'done'; setMusic('calm'); $('resend').classList.add('hidden');
    const t = S.clock, rec = !best || t < best;
    if (rec) try { localStorage.setItem(BEST, t.toFixed(1)); } catch (e) {}
    let k = 0;
    const tick = dt => { k = Math.min(1, k + dt * 0.5); eyeBall.scale.setScalar(Math.max(0.01, 1 - k)); eyeRing.scale.setScalar(Math.max(0.01, 1 - k)); eyeL.intensity = 8 * (1 - k); if (k >= 1) E.off(tick); };
    E.on(tick);
    banner(rec ? `🏆 رقم قياسي: ${t.toFixed(1)} ث` : `⏱ ${t.toFixed(1)} ث`, 'good', 3);
    const c = W0(new THREE.Vector3(0, 8, -20));
    E.camTo([c.x, c.y + 14, c.z + 70], [c.x, c.y, c.z], 3).then(() => {
      const parT = STAGES.reduce((a, s) => a + s.list.length * s.par, 0);
      const stars = S.lost === 0 && t <= parT * 1.3 ? 3 : S.lost <= 2 && t <= parT * 2 ? 2 : 1;
      complete(stars,
        `خلّصت بـ ${t.toFixed(1)} ثانية${rec ? ' 🏆' : ''}. أرقام القناديل اسمها «مجموع تحقق» (Checksum)، و«فردي/زوجي» اسمه «بت تحقق» (Parity): هيك بتكشف شبكات الألياف الأخطاء وبتصلّحها.`,
        'خطأين بيتكشفوا بس ما بيتحدّدوا، فالشبكة بتطلب «أعِد الإرسال». لهيك اخترع ريتشارد هامنغ سنة 1950 شيفرات أذكى.');
    });
  }

  // ---------- الإدخال: المربع تحت اللمسة ----------
  const canvas = E.renderer.domElement;
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const pd = e => {
    if (S.phase !== 'play') return;
    const wy = bd.localToWorld(new THREE.Vector3(0, 0.95, 0)).y; plane.constant = -wy;
    const w = E.rayPlane(e, plane); if (!w) return;
    const l = bd.worldToLocal(w.clone());
    const x = Math.floor((l.x + B / 2) / cs), y = Math.floor((l.z + B / 2) / cs);
    if (x >= 0 && y >= 0 && x < N && y < N) tapTile(idx(x, y));
  };
  canvas.addEventListener('pointerdown', pd);
  $('goBtn').onclick = () => { $('startBox').remove(); sfx('click'); setMusic('tense'); nextPic(); };

  function step(dt, time) {
    tiles.forEach(t => {
      t.m.position.y += (0.75 - t.m.position.y) * Math.min(1, dt * 7);
      if (t.flip > 0) { t.flip = Math.max(0, t.flip - dt * 4); t.m.rotation.x = t.flip * Math.PI; } else t.m.rotation.x = 0;
    });
    for (let k = fx.length - 1; k >= 0; k--) { const f = fx[k]; f.t -= dt; f.m.material.opacity = Math.max(0, f.t * 1.6); f.m.scale.multiplyScalar(1 + dt * 2.5); if (f.t <= 0) { bd.remove(f.m); fx.splice(k, 1); } }
    const pl = 1 + Math.sin(time * 7) * 0.18;
    rowL.concat(colL).forEach(l => l.scale.setScalar(l.material === lampBad ? pl : 1));
    candM.opacity = 0.55 + Math.sin(time * 8) * 0.35;
    if (hand.visible) hand.position.y = 2.4 + Math.sin(time * 5) * 0.3;
    eye.lookAt(E.camera.position); eyeRing.rotation.z += dt * 1.5; eyeBall.material.emissiveIntensity = 1.2 + S.p * 2 + Math.sin(time * 6) * 0.3;
    pulse.position.copy(C0).addScaledVector(axis(), -HALF + ((time * 0.6) % 1) * (HALF * 2 + 4.5)).setY(0.6);
    if (S.phase !== 'brief' && S.phase !== 'done' && S.phase !== 'between') { S.clock += dt; $('clock').textContent = S.clock.toFixed(1); }
    if (S.phase === 'go' || S.phase === 'play') {
      S.hitT += dt;
      S.p += dt / cfg().dur[S.pi];
      placeBoard();
      if (S.p >= 1) reachEye();
    }
  }
  E.on(step);
  buildBoard(4); layoutTrack(); placeBoard();

  // الكاميرا: من قدّام الصحن بزاوية، المسار كله ضمن الشاشة والرواق ولوحة بردى خلفه
  function layoutCam() {
    const w = E.dom.clientWidth || innerWidth, hh = E.dom.clientHeight || innerHeight, asp = w / hh, P = asp < 1;
    const t = Math.tan(E.camera.fov * Math.PI / 360);
    const c = W0(C0.clone().addScaledVector(axis(), P ? -2 : 0.5).add(new THREE.Vector3(0, 0, P ? 0 : -3)));
    const along = HALF + (P ? 11 : 10), across = 10;
    const d = P ? Math.max(along / t, across / (t * asp)) * 1.1 : Math.max(across / t, along / (t * asp)) * 1.4;
    const dir = P ? new THREE.Vector3(0, 0.8, 0.6).normalize() : new THREE.Vector3(0, 0.5, 0.87).normalize();
    // الهدف أعلى شوي من اللوح حتى يبان الرواق ولوحة بردى فوق
    const up = P ? 7 : 3.5;
    E.camTo([c.x + dir.x * d, c.y + dir.y * d + up, c.z + dir.z * d], [c.x, c.y + up, c.z - (P ? 4 : 3)], 1.6);
  }
  E.setFollow(null);
  E.camera.position.copy(W0(new THREE.Vector3(0, 60, 90)));
  layoutCam();
  const onOrient = () => { layoutTrack(); placeBoard(); if (S.phase !== 'done') layoutCam(); };
  window.addEventListener('radaa:orient', onOrient);
  window.__mission = { S: () => S, pic: () => pic, cur: () => cur, wrongTiles, tapTile, resend, N: () => N, E, tiles: () => tiles };

  return {
    hint() { if (!showHand()) return null; return { off: hideHand }; },
    onReward() { return null; },
    stop() {
      E.off(step); canvas.removeEventListener('pointerdown', pd); window.removeEventListener('radaa:orient', onOrient);
      handEl.remove(); tags.forEach(t => t.el.remove()); E.scene.remove(root);
      W.hemi.intensity = saved.hemi; W.moonL.intensity = saved.moon; E.scene.fog.density = saved.fog;
      setMusic('calm');
    }
  };
}
