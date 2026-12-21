// الجامع الأموي: «لوحة بردى المزيّفة» — سباق على كبل سيلك لينك (المستخدم 2026-12-21: أكبر، تسلية، منافسة للوقت)
// صور فسيفساء (مربعات ذهبية 1 ولازوردية 0) بتمشي على الكبل عبر صحن الأموي باتجاه عين زيرو، وكل صورة أسرع من اللي قبلها.
// لكل صف ولكل عمود «بت تحقق» (Parity) = قنديل. زيرو يقلب مربعات بالطريق؛ قنديل أحمر = الصف/العمود فيه مربع مقلوب.
//  المرحلة 1 «المستقبِل»: مربع واحد مقلوب → تقاطع الأحمرين، بسرعة قبل ما توصل الصورة لزيرو.
//  المرحلة 2 «المرسِل»: اللاعب يضوّي قناديل التحقق بنفسه (عدد الذهبي فردي = قنديل مضوّي)، ثم ترسل وتُهاجَم.
//  المرحلة 3 «خطأين»: صفّين وعمودين حمر = 4 احتمالات؛ يكشفها بعينه من تناظر الصورة أو «⟲ أعِد الإرسال» (+3 ثواني).
// الهدف: أسرع وقت (رقم قياسي محفوظ)، 3 قلوب لكل مرحلة.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { sfx, setMusic } from './audio.js';
import { h } from './ui.js';
import { zero } from './radaa.js';

const PICS = {
  4: [['.##.', '####', '#..#', '####'], ['#..#', '.##.', '.##.', '#..#'], ['.##.', '#..#', '#..#', '.##.'], ['#..#', '####', '.##.', '.##.'], ['####', '#..#', '#..#', '####']],
  5: [['..#..', '.###.', '#####', '#.#.#', '#####'], ['..#..', '.###.', '#####', '..#..', '..#..'], ['#...#', '.#.#.', '..#..', '.#.#.', '#...#'], ['.###.', '#...#', '#...#', '#...#', '#####'], ['#.#.#', '.###.', '#####', '.###.', '#.#.#']],
  // صور المرسِل: غير متناظرة حتى يطلع فيها صفوف وأعمدة فردية
  s: [['#...', '##..', '###.', '####'], ['.#..', '###.', '.#..', '.#.#'], ['##..', '#...', '.###', '..#.'], ['#....', '.#...', '..###', '...#.', '...#.']],
  6: [['..##..', '..##..', '.####.', '..##..', '.####.', '######'], ['.####.', '##..##', '#....#', '#....#', '#....#', '######'], ['..##..', '.####.', '##..##', '##..##', '.####.', '..##..'], ['..##..', '.####.', '######', '#.##.#', '#.##.#', '######']]
};
// كل صورة: [المقاس، رقمها]. dur = ثواني الرحلة من البداية لعين زيرو
const STAGES = [
  { mode: 'recv', list: [[4, 0], [4, 1], [5, 0], [5, 1], [5, 2]], dur: [12, 10.5, 10, 8.5, 7.5], par: 3.5 },
  { mode: 'send', list: [['s', 0], ['s', 1], ['s', 2], ['s', 3]], dur: [10, 9, 8, 8], par: 9 },
  { mode: 'double', list: [[5, 4], [6, 0], [6, 2], [6, 3]], dur: [14, 13, 12, 11], par: 7 }
];
const C0 = new THREE.Vector3(1, 0.35, 2), HALF = 15; // منتصف المسار + نصف طوله
const BEST = 'chamjam.damascus.parity.best';

function mosaicTex(base, dot, edge) {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  const n = 8, q = S / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = dot; g.globalAlpha = 0.25 + Math.random() * 0.4; g.fillRect(x * q + 1.5, y * q + 1.5, q - 3, q - 3); }
  g.globalAlpha = 1; g.strokeStyle = edge; g.lineWidth = 5; g.strokeRect(2.5, 2.5, S - 5, S - 5);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function startParity(ctx) {
  const { E, W, hud, complete } = ctx;
  const U3 = W.umayyad, G = U3.group;
  W.setLit('umayyad', 0.15);
  if (U3.bride) U3.bride.visible = false;
  const root = new THREE.Group(); G.add(root);
  const portrait = () => (E.dom.clientWidth || innerWidth) < (E.dom.clientHeight || innerHeight);
  const axis = () => portrait() ? new THREE.Vector3(0, 0, -1) : new THREE.Vector3(1, 0, 0);

  // ---------- المسار: كبل ضوئي + بوابة الإرسال + عين زيرو ----------
  const cable = new THREE.Mesh(new THREE.BoxGeometry(1, 0.25, 1), new THREE.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0.8 })); root.add(cable);
  const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.6, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); root.add(pulse);
  const gate = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.35, 10, 32), new THREE.MeshStandardMaterial({ color: 0xb8892f, metalness: 0.9, roughness: 0.3, emissive: 0x7a5414, emissiveIntensity: 0.6 })); root.add(gate);
  const eye = new THREE.Group(); root.add(eye);
  const eyeBall = new THREE.Mesh(new THREE.SphereGeometry(2.4, 24, 16), new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff1a1a, emissiveIntensity: 1.4 })); eye.add(eyeBall);
  const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.3, 8, 40), new THREE.MeshBasicMaterial({ color: 0xff3030 })); eyeRing.rotation.x = Math.PI / 2; eye.add(eyeRing);
  const eyeL = new THREE.PointLight(0xff2020, 30, 40, 1.4); eye.add(eyeL);
  const glow = new THREE.PointLight(0xffd89a, 0, 60, 1.2); root.add(glow);
  function layoutTrack() {
    const a = axis(), P = portrait(), len = HALF * 2 + 4.5;
    const s = C0.clone().addScaledVector(a, -HALF), e = C0.clone().addScaledVector(a, HALF + 4.5);
    cable.scale.set(P ? 0.5 : len, 1, P ? len : 0.5);
    cable.position.copy(s.clone().add(e).multiplyScalar(0.5)).setY(0.3);
    gate.position.copy(s).setY(0.32); gate.rotation.set(-Math.PI / 2, 0, 0); gate.scale.setScalar(2.6);
    eye.position.copy(e).setY(3.2);
  }

  // ---------- اللوحة (تتحرك على المسار) ----------
  const bd = new THREE.Group(); root.add(bd);
  const frameM = new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.8 }), rimM = new THREE.MeshStandardMaterial({ color: 0xb8892f, metalness: 0.9, roughness: 0.3 });
  const goldT = mosaicTex('#c99a2e', '#ffe08a', '#7a5414'), lapisT = mosaicTex('#0f2650', '#3f6fc0', '#07142c');
  const goldM = new THREE.MeshStandardMaterial({ map: goldT, emissive: 0xffc04a, emissiveMap: goldT, emissiveIntensity: 0.3, metalness: 0.5, roughness: 0.35 });
  const lapisM = new THREE.MeshStandardMaterial({ map: lapisT, emissive: 0x2a58b0, emissiveMap: lapisT, emissiveIntensity: 0.12, roughness: 0.5 });
  const lampOk = new THREE.MeshStandardMaterial({ color: 0x1b5e35, emissive: 0x2fd870, emissiveIntensity: 0.55 });
  const lampBad = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff1a1a, emissiveIntensity: 2.6 });
  const lampOn = new THREE.MeshStandardMaterial({ color: 0xffd76a, emissive: 0xffc04a, emissiveIntensity: 1.6 });
  const lampOff = new THREE.MeshStandardMaterial({ color: 0x3a3a44, emissive: 0x000000, roughness: 0.6 });
  const candM = new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
  let N = 4, B = 10, cs = 2.5, tiles = [], rowL = [], colL = [], cands = [], frame = null, rim = null;
  const handEl = h('div', {}, h('span', { class: 'gt-hand' }, '👆')); const hand = new CSS2DObject(handEl); hand.visible = false; bd.add(hand);
  const fx = [];

  function buildBoard(n) {
    [...tiles.map(t => t.m), ...rowL, ...colL, frame, rim].forEach(o => o && bd.remove(o));
    N = n; cs = n <= 4 ? 2.6 : n === 5 ? 2.3 : 2.05; B = cs * N; tiles = []; rowL = []; colL = [];
    frame = new THREE.Mesh(new THREE.BoxGeometry(B + 4.6, 0.5, B + 4.6), frameM); frame.position.set(1.15, 0.25, 1.15); bd.add(frame);
    rim = new THREE.Mesh(new THREE.BoxGeometry(B + 0.6, 0.55, B + 0.6), rimM); rim.position.set(0, 0.3, 0); bd.add(rim);
    const geo = new THREE.BoxGeometry(cs * 0.9, 0.4, cs * 0.9), lg = new THREE.SphereGeometry(Math.min(0.85, cs * 0.34), 18, 12);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const m = new THREE.Mesh(geo, lapisM); m.position.set(-B / 2 + (x + 0.5) * cs, 0.75, -B / 2 + (y + 0.5) * cs); bd.add(m); tiles.push({ m, x, y, flip: 0 });
    }
    for (let i = 0; i < N; i++) {
      const r = new THREE.Mesh(lg, lampOk); r.position.set(B / 2 + 1.4, 1.1, -B / 2 + (i + 0.5) * cs); bd.add(r); rowL.push(r);
      const c = new THREE.Mesh(lg, lampOk); c.position.set(-B / 2 + (i + 0.5) * cs, 1.1, B / 2 + 1.4); bd.add(c); colL.push(c);
    }
  }
  const idx = (x, y) => y * N + x;
  const par = (arr, i, row) => { let s = 0; for (let k = 0; k < N; k++) s += arr[row ? idx(k, i) : idx(i, k)]; return s & 1; };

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
        h('p', {}, 'صور سيلك لينك ماشية على الكبل لعين زيرو، وزيرو عم يقلب مربعات. صلّحها قبل ما توصل!'),
        h('div', { class: 'chips' }, h('span', {}, '🔴 صف × 🔴 عمود'), h('span', {}, '⏱ ضد الوقت'), h('span', {}, '👁 لا توصل لزيرو')),
        h('button', { class: 'cta', id: 'goBtn' }, '▶ يلا'))));
  hud.append(ui);
  const $ = id => ui.querySelector('#' + id);
  function banner(text, cls = '', dur = 1.6) { const b = $('banner'); b.className = 'banner ' + cls; b.textContent = text; clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.add('hidden'), dur * 1000); }
  const best = +localStorage.getItem(BEST) || 0;
  $('best').textContent = best ? `🏆 ${best.toFixed(1)}` : '';

  const S = { phase: 'brief', st: 0, pi: 0, hearts: 3, lost: 0, wrong: 0, resend: 0, clock: 0, p: 0, combo: 0, maxCombo: 0, hitT: 0 };
  let pic = [], cur = [], lampBits = [], lampMode = 'check';
  const cfg = () => STAGES[S.st];

  function hudUpd() {
    $('round').textContent = `${S.st + 1}/3 · 🖼 ${S.pi + 1}/${cfg().list.length}`;
    $('hearts').textContent = '❤'.repeat(S.hearts) + '🖤'.repeat(3 - S.hearts);
    $('combo').textContent = S.combo >= 2 ? `🔥x${S.combo}` : '';
  }
  function paint(i, anim) { tiles[i].m.material = cur[i] ? goldM : lapisM; if (anim) tiles[i].flip = 1; }
  // قناديل: وضع «تحقق» أخضر/أحمر، أو وضع «مرسِل» ذهبي (1) / رمادي (0)
  function lamps() {
    cands.forEach(m => bd.remove(m)); cands = [];
    if (lampMode === 'send') {
      for (let i = 0; i < N; i++) { rowL[i].material = lampBits[i] ? lampOn : lampOff; colL[i].material = lampBits[N + i] ? lampOn : lampOff; }
      $('resend').classList.add('hidden');
      return false;
    }
    const rr = [], cc = [];
    for (let i = 0; i < N; i++) {
      const r = par(cur, i, true) !== par(pic, i, true), c = par(cur, i, false) !== par(pic, i, false);
      rowL[i].material = r ? lampBad : lampOk; colL[i].material = c ? lampBad : lampOk; if (r) rr.push(i); if (c) cc.push(i);
    }
    // أكثر من صف أحمر أو عمود أحمر = احتمالات: نعلّم التقاطعات بإطار أصفر
    if (rr.length > 1 || cc.length > 1) rr.forEach(y => cc.forEach(x => {
      const m = new THREE.Mesh(new THREE.RingGeometry(cs * 0.36, cs * 0.5, 4, 1, Math.PI / 4), candM); m.rotation.x = -Math.PI / 2; m.position.copy(tiles[idx(x, y)].m.position).setY(1.05); bd.add(m); cands.push(m);
    }));
    $('resend').classList.toggle('hidden', !(S.phase === 'play' && cfg().mode === 'double' && cands.length > 0));
    return cur.every((v, i) => v === pic[i]);
  }
  const wrongTiles = () => cur.map((v, i) => v !== pic[i] ? i : -1).filter(i => i >= 0);
  const needLamp = () => { for (let i = 0; i < 2 * N; i++) { const want = i < N ? par(pic, i, true) : par(pic, i - N, false); if (!!lampBits[i] !== !!want) return i; } return -1; };
  function placeBoard() { bd.position.copy(C0).addScaledVector(axis(), -HALF + S.p * HALF * 2).setY(C0.y); }

  function nextPic() {
    const [key, k] = cfg().list[S.pi], rows = PICS[key][k], n = rows.length;
    if (n !== N) buildBoard(n);
    pic = rows.join('').split('').map(ch => ch === '#' ? 1 : 0); cur = pic.slice();
    tiles.forEach((t, i) => { paint(i, false); t.m.position.y = 5 + (t.x + t.y) * 0.6; });
    S.p = 0; placeBoard(); hideHand();
    if (cfg().mode === 'send') {
      lampMode = 'send'; lampBits = new Array(2 * N).fill(0); S.phase = 'compose'; lamps();
      if (S.pi === 0) { banner('انت المرسِل: صف أو عمود فيه عدد فردي من الذهبي؟ ضوّي قنديله', '', 4.5); setTimeout(showHand, 600); }
      if (needLamp() < 0) setTimeout(send, 400);
    } else { lampMode = 'check'; S.phase = 'go'; lamps(); setTimeout(sabotage, 700); }
    hudUpd(); sfx('drop', 0.3, 1.3);
  }
  function send() {
    lampMode = 'check'; sfx('ok', 0.5, 1.3); banner('📤 انبعتت مع قناديل التحقق', 'good', 1.2);
    S.phase = 'go'; lamps(); setTimeout(sabotage, 700);
  }
  function sabotage(forceOne) {
    if (S.phase !== 'go') return;
    let picks;
    if (cfg().mode !== 'double' || forceOne === true) picks = [(Math.random() * N * N) | 0];
    else { let a, b; do { a = (Math.random() * N * N) | 0; b = (Math.random() * N * N) | 0; } while (a % N === b % N || ((a / N) | 0) === ((b / N) | 0)); picks = [a, b]; }
    picks.forEach(i => { cur[i] ^= 1; paint(i, true); burst(tiles[i].m.position, 0xff3030); });
    zero.glitch(); sfx('err', 0.35, 0.7); E.shake(0.25);
    S.phase = 'play'; S.hitT = 0; lamps();
    if (S.st === 0 && S.pi === 0) { banner('🔴 صف × 🔴 عمود = المربع المزيّف', '', 3.2); showHand(); }
    if (S.st === 2 && S.pi === 0 && forceOne !== true) banner('خطأين! 4 احتمالات صفرا: شوف التناظر أو ⟲', 'bad', 4.4);
  }
  function burst(p, color) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.5, 1, 24), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.copy(p).setY(1.2); bd.add(m); fx.push({ m, t: 0.6 });
  }
  function showHand() {
    let p = null;
    if (S.phase === 'compose') { const i = needLamp(); if (i >= 0) p = (i < N ? rowL[i] : colL[i - N]).position; }
    else if (S.phase === 'play') { const w = wrongTiles(); if (w.length) p = tiles[w[0]].m.position; }
    if (!p) return false;
    hand.position.copy(p).setY(2.4); hand.visible = true; handEl.style.display = ''; return true;
  }
  function hideHand() { hand.visible = false; handEl.style.display = 'none'; }

  function tapTile(i) {
    if (S.phase !== 'play') return;
    const was = cur[i] !== pic[i];
    cur[i] ^= 1; paint(i, true); hideHand();
    if (was) { sfx('click', 0.5, 1.3); burst(tiles[i].m.position, 0x3dff8a); } else { S.wrong++; S.combo = 0; sfx('click', 0.5, 0.7); }
    if (lamps()) picDone();
  }
  function tapLamp(i) {
    if (S.phase !== 'compose' || i < 0 || i >= 2 * N) return;
    lampBits[i] ^= 1; hideHand(); sfx('click', 0.45, lampBits[i] ? 1.4 : 0.9);
    const want = i < N ? par(pic, i, true) : par(pic, i - N, false);
    if (!!lampBits[i] !== !!want) S.wrong++;
    lamps();
    if (needLamp() < 0) send();
  }
  function picDone() {
    S.phase = 'sent'; sfx('ok'); glow.position.copy(bd.position).setY(10); glow.intensity = 40;
    if (S.hitT < 2.5) { S.combo++; S.maxCombo = Math.max(S.maxCombo, S.combo); } else S.combo = 0;
    tiles.forEach((t, i) => { t.m.position.y = 0.75 + (cur[i] ? 1.4 : 0.4); });
    banner(S.combo >= 2 ? `⚡ سريع! 🔥x${S.combo}` : '✓ وصلت سليمة', 'good', 1.1);
    hudUpd();
    setTimeout(() => { glow.intensity = 0; S.pi++; if (S.pi >= cfg().list.length) stageDone(); else nextPic(); }, 1000);
  }
  function stageDone() {
    sfx('win'); E.shake(0.5);
    if (S.st < 2) { S.st++; S.pi = 0; S.hearts = 3; S.phase = 'between'; banner(['✨ المرحلة 2: انت المرسِل', '✨ المرحلة 3: زيرو بيقلب مربعين'][S.st - 1], 'good', 2); setTimeout(nextPic, 2000); }
    else finale();
  }
  function reachEye() {
    S.phase = 'sent'; S.hearts--; S.lost++; S.combo = 0; sfx('err'); E.shake(0.7); zero.glitch(); eyeL.intensity = 160;
    $('resend').classList.add('hidden'); hudUpd();
    if (S.hearts <= 0) { banner('💔 زيرو أخد 3 صور… نعيد المرحلة', 'bad', 2); setTimeout(() => { eyeL.intensity = 30; S.pi = 0; S.hearts = 3; nextPic(); }, 2100); }
    else { banner('💔 الصورة المزيّفة وصلت لزيرو', 'bad', 1.5); setTimeout(() => { eyeL.intensity = 30; S.pi++; if (S.pi >= cfg().list.length) stageDone(); else nextPic(); }, 1500); }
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
    const tick = dt => { k = Math.min(1, k + dt * 0.4); W.setLit('umayyad', 0.15 + k * 0.85); if (U3.beam) U3.beam.material.opacity = k * 0.5; eyeBall.scale.setScalar(Math.max(0.01, 1 - k)); eyeRing.scale.setScalar(Math.max(0.01, 1 - k)); eyeL.intensity = 30 * (1 - k); if (k >= 1) E.off(tick); };
    E.on(tick);
    banner(rec ? `🏆 رقم قياسي: ${t.toFixed(1)} ث` : `⏱ ${t.toFixed(1)} ث`, 'good', 3);
    const c = G.localToWorld(C0.clone());
    E.camTo([c.x + 40, c.y + 45, c.z + 60], [c.x, c.y + 10, c.z - 20], 3).then(() => {
      const parT = STAGES.reduce((a, s) => a + s.list.length * s.par, 0);
      const stars = S.lost === 0 && t <= parT * 1.3 ? 3 : S.lost <= 2 && t <= parT * 2 ? 2 : 1;
      complete(stars,
        `خلّصت السباق بـ ${t.toFixed(1)} ثانية${rec ? ' 🏆' : ''}. كل صف وعمود كان معه «بت تحقق» (Parity): هيك بتكشف شبكات الألياف والذواكر الأخطاء، وخطأ واحد بينصلّح من تقاطع صف وعمود.`,
        'خطأين بيتكشفوا بس ما بيتحدّدوا، فالشبكة بتطلب «أعِد الإرسال». لهيك اخترع ريتشارد هامنغ سنة 1950 شيفرات أذكى.');
    });
  }

  // ---------- الإدخال: أقرب مربع/قنديل لمكان اللمسة ----------
  const canvas = E.renderer.domElement;
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const pd = e => {
    if (S.phase !== 'play' && S.phase !== 'compose') return;
    const wy = bd.localToWorld(new THREE.Vector3(0, 0.95, 0)).y; plane.constant = -wy;
    const w = E.rayPlane(e, plane); if (!w) return;
    const l = bd.worldToLocal(w.clone());
    if (S.phase === 'compose') {
      let bi = -1, bdist = 9;
      [...rowL, ...colL].forEach((m, i) => { const d = Math.hypot(m.position.x - l.x, m.position.z - l.z); if (d < bdist) { bdist = d; bi = i; } });
      if (bi >= 0 && bdist < cs * 0.75) tapLamp(bi);
      return;
    }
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
    eyeRing.rotation.z += dt * 1.5; eyeBall.material.emissiveIntensity = 1.2 + S.p * 2 + Math.sin(time * 6) * 0.3;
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

  // الكاميرا: من فوق مع ميل خفيف، وكل المسار ضمن الشاشة
  function layoutCam() {
    const w = E.dom.clientWidth || innerWidth, hh = E.dom.clientHeight || innerHeight, asp = w / hh, P = asp < 1;
    const c = G.localToWorld(C0.clone().addScaledVector(axis(), P ? -1 : 0.3));
    const t = Math.tan(E.camera.fov * Math.PI / 360);
    const along = HALF + (P ? 12 : 11), across = 10;
    const d = P ? Math.max(along / t, across / (t * asp)) * 1.05 : Math.max(across / t, along / (t * asp)) * 1.08;
    const tilt = P ? 0.18 : 0.35;
    E.camTo([c.x, c.y + d, c.z + d * tilt], [c.x, c.y, c.z + (P ? 1 : 1.5)], 1.6);
  }
  E.setFollow(null);
  layoutCam();
  const onOrient = () => { layoutTrack(); placeBoard(); if (S.phase !== 'done') layoutCam(); };
  window.addEventListener('radaa:orient', onOrient);
  window.__mission = { S: () => S, pic: () => pic, cur: () => cur, wrongTiles, tapTile, tapLamp, needLamp, resend, N: () => N, E, bd: () => bd, tiles: () => tiles };

  return {
    hint() {
      if (S.phase !== 'play' && S.phase !== 'compose') return null;
      if (!showHand()) return null;
      return { off: hideHand };
    },
    onReward() { return null; },
    stop() {
      E.off(step); canvas.removeEventListener('pointerdown', pd); window.removeEventListener('radaa:orient', onOrient);
      handEl.remove(); G.remove(root); if (U3.beam) U3.beam.material.opacity = 0; if (U3.bride) U3.bride.visible = true; setMusic('calm');
    }
  };
}
