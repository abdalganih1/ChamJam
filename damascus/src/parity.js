// الجامع الأموي: «لوحة بردى المزيّفة» (اختيار المستخدم 2026-12-21: زيرو عامل نسخة مزيفة + قيمة هندسية مع سيلك لينك)
// سيلك لينك تبعث صور فسيفساء الأموي كمربعات ذهبية (1) ولازوردية (0). زيرو يقلب مربعات بالطريق.
// لكل صف ولكل عمود «بت تحقق» (Parity) = قنديل: أخضر إذا الصف مطابق لبت التحقق، أحمر إذا انقلب فيه مربع.
// تقاطع الصف الأحمر والعمود الأحمر = المربع المزيّف. المرحلة 3: زيرو يقلب مربعين بنفس الصف فيخدع قناديل الصفوف،
// واللاعب يكشفهما بعينه من كسر التناظر (الإنسان يرى ما لا يراه بت التحقق) → لهيك اخترع هامنغ شيفرات أقوى.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { sfx, setMusic } from './audio.js';
import { h } from './ui.js';
import { zero } from './radaa.js';

const P5 = [
  ['..#..', '.###.', '#####', '#.#.#', '#####'],   // قبة
  ['..#..', '.###.', '#####', '..#..', '..#..'],   // شجرة
  ['#...#', '.#.#.', '..#..', '.#.#.', '#...#']    // نجمة
];
const P6 = [
  ['..##..', '..##..', '.####.', '..##..', '.####.', '######'], // مئذنة
  ['.####.', '##..##', '#....#', '#....#', '#....#', '######'], // قوس
  ['..##..', '.####.', '##..##', '##..##', '.####.', '..##..'], // قنديل
  ['..##..', '.####.', '######', '#.##.#', '#.##.#', '######'], // بيت
  ['.#..#.', '######', '..##..', '..##..', '..##..', '.####.'], // نخلة
  ['#....#', '.#..#.', '..##..', '..##..', '.#..#.', '#....#']  // نجمة
];
const STAGES = [
  { pics: [0, 1, 2], set: P5, flips: 1, time: 0 },
  { pics: [0, 1, 2, 3], set: P6, flips: 1, time: 9 },
  { pics: [3, 4, 5], set: P6, flips: 2, time: 0 }
];
const BOARD = 20, CENTER = new THREE.Vector3(1, 0.35, 2);

function mosaicTex(base, dot, glow) {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, S, S);
  const n = 8, q = S / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const k = 0.75 + Math.random() * 0.5;
    g.fillStyle = dot; g.globalAlpha = 0.25 + Math.random() * 0.35 * k;
    g.fillRect(x * q + 1.5, y * q + 1.5, q - 3, q - 3);
  }
  g.globalAlpha = 1; g.strokeStyle = glow; g.lineWidth = 5; g.strokeRect(2.5, 2.5, S - 5, S - 5);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function startParity(ctx) {
  const { E, W, hud, complete } = ctx;
  const U3 = W.umayyad, G = U3.group;
  W.setLit('umayyad', 0.15);
  if (U3.bride) U3.bride.visible = false;
  const root = new THREE.Group(); G.add(root);
  const C = CENTER;
  // إطار رخامي ونحاسي
  const frame = new THREE.Mesh(new THREE.BoxGeometry(BOARD + 7, 0.5, BOARD + 7), new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 0.8 }));
  frame.position.set(C.x + 1.5, 0.25, C.z + 1.5); root.add(frame);
  const rim = new THREE.Mesh(new THREE.BoxGeometry(BOARD + 1, 0.55, BOARD + 1), new THREE.MeshStandardMaterial({ color: 0xb8892f, metalness: 0.9, roughness: 0.3 }));
  rim.position.set(C.x, 0.3, C.z); root.add(rim);
  const glow = new THREE.PointLight(0xffd89a, 0, 70, 1.2); glow.position.set(C.x, 16, C.z + 4); root.add(glow);
  const redL = new THREE.PointLight(0xff3030, 0, 40, 1.4); redL.position.set(C.x, 8, C.z); root.add(redL);

  const goldT = mosaicTex('#c99a2e', '#ffe08a', '#7a5414'), lapisT = mosaicTex('#0f2650', '#3f6fc0', '#07142c');
  const goldM = new THREE.MeshStandardMaterial({ map: goldT, emissive: 0xffc04a, emissiveMap: goldT, emissiveIntensity: 0.3, metalness: 0.5, roughness: 0.35 });
  const lapisM = new THREE.MeshStandardMaterial({ map: lapisT, emissive: 0x2a58b0, emissiveMap: lapisT, emissiveIntensity: 0.12, roughness: 0.5 });
  const lampOk = new THREE.MeshStandardMaterial({ color: 0x1b5e35, emissive: 0x2fd870, emissiveIntensity: 0.55 });
  const lampBad = new THREE.MeshStandardMaterial({ color: 0xff2020, emissive: 0xff1a1a, emissiveIntensity: 2.6 });
  const lampGeo = new THREE.SphereGeometry(0.85, 20, 14);
  const fx = [];

  let N = 5, tiles = [], rowL = [], colL = [], pic = [], cur = [], cs = 4;
  const handEl = h('div', {}, h('span', { class: 'gt-hand' }, '👆')); const hand = new CSS2DObject(handEl); hand.visible = false; root.add(hand);

  // ---------- الواجهة ----------
  const ui = h('div', { class: 'hud pr-hud' },
    h('div', { class: 'hud-top' },
      h('div', { class: 'gt-meta' }, h('div', { class: 'gt-round', id: 'round' }, ''), h('div', { class: 'bn-hearts', id: 'hearts' }, '')),
      h('div', { class: 'pr-eye hidden', id: 'eye' }, h('span', {}, '👁'), h('div', { class: 'prog' }, h('i', { id: 'eyeB' }))),
      h('div', { class: 'pr-seal hidden', id: 'seal' }, '🔏')),
    h('div', { class: 'banner hidden', id: 'banner' }),
    h('div', { class: 'center-start', id: 'startBox' },
      h('div', { class: 'brief' },
        h('h2', {}, 'لوحة بردى المزيّفة'),
        h('p', {}, 'زيرو عم يزوّر صور سيلك لينك. لكل صف ولكل عمود قنديل: أخضر = سليم، أحمر = في مربع مقلوب.'),
        h('div', { class: 'chips' }, h('span', {}, '👆 المس المزيّف'), h('span', {}, '🔴 صف × 🔴 عمود = هون')),
        h('button', { class: 'cta', id: 'goBtn' }, '▶ يلا'))));
  hud.append(ui);
  const $ = id => ui.querySelector('#' + id);
  function banner(text, cls = '', dur = 1.6) { const b = $('banner'); b.className = 'banner ' + cls; b.textContent = text; clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.add('hidden'), dur * 1000); }

  const S = { phase: 'brief', st: 0, pi: 0, hearts: 3, lost: 0, wrong: 0, eye: 0, first: true };
  const cfg = () => STAGES[S.st];
  const pos = (x, y) => new THREE.Vector3(C.x - BOARD / 2 + (x + 0.5) * cs, 0.75, C.z - BOARD / 2 + (y + 0.5) * cs);

  function buildBoard(n) {
    tiles.forEach(t => root.remove(t.m)); rowL.forEach(l => root.remove(l)); colL.forEach(l => root.remove(l));
    N = n; cs = BOARD / N; tiles = []; rowL = []; colL = [];
    const geo = new THREE.BoxGeometry(cs * 0.9, 0.4, cs * 0.9);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const m = new THREE.Mesh(geo, lapisM); m.position.copy(pos(x, y)); root.add(m);
      tiles.push({ m, x, y, flip: 0 });
    }
    for (let i = 0; i < N; i++) {
      const r = new THREE.Mesh(lampGeo, lampOk); r.position.set(C.x + BOARD / 2 + 2.2, 1.2, pos(0, i).z); root.add(r); rowL.push(r);
      const c = new THREE.Mesh(lampGeo, lampOk); c.position.set(pos(i, 0).x, 1.2, C.z + BOARD / 2 + 2.2); root.add(c); colL.push(c);
    }
  }
  const idx = (x, y) => y * N + x;
  const par = (arr, i, row) => { let s = 0; for (let k = 0; k < N; k++) s += arr[row ? idx(k, i) : idx(i, k)]; return s & 1; };
  function paint(i, anim) { const t = tiles[i]; t.m.material = cur[i] ? goldM : lapisM; if (anim) t.flip = 1; }
  function lamps() {
    let bad = 0;
    for (let i = 0; i < N; i++) {
      const r = par(cur, i, true) !== par(pic, i, true), c = par(cur, i, false) !== par(pic, i, false);
      rowL[i].material = r ? lampBad : lampOk; colL[i].material = c ? lampBad : lampOk; bad += r + c;
    }
    const exact = cur.every((v, i) => v === pic[i]);
    $('seal').classList.toggle('ok', exact);
    redL.intensity = exact ? 0 : 8;
    return exact;
  }
  const wrongTiles = () => cur.map((v, i) => v !== pic[i] ? i : -1).filter(i => i >= 0);

  function hudUpd() {
    $('round').textContent = `${S.st + 1}/3 · 🖼 ${S.pi + 1}/${cfg().pics.length}`;
    $('hearts').textContent = cfg().time ? '❤'.repeat(S.hearts) + '🖤'.repeat(3 - S.hearts) : '';
    $('eye').classList.toggle('hidden', !cfg().time);
    $('seal').classList.toggle('hidden', cfg().flips < 2);
  }

  // صورة جديدة تصل سليمة، ثم زيرو يقلب مربعات أمام عين اللاعب
  function nextPic() {
    const c = cfg(); if (N !== c.set[0].length) buildBoard(c.set[0].length);
    pic = c.set[c.pics[S.pi]].join('').split('').map(ch => ch === '#' ? 1 : 0);
    cur = pic.slice();
    tiles.forEach((t, i) => { paint(i, false); t.m.position.y = 6 + (t.x + t.y) * 0.8; });
    lamps(); hudUpd(); S.phase = 'arrive'; S.eye = 0; $('eyeB').style.width = '0%';
    sfx('drop', 0.3, 1.3);
    setTimeout(sabotage, 900);
  }
  function sabotage() {
    if (S.phase !== 'arrive') return;
    const c = cfg(); let picks;
    if (c.flips === 1) picks = [(Math.random() * N * N) | 0];
    else {
      // مربعين بنفس الصف، وما واحد صورة المرآة للتاني (حتى ينكسر التناظر بشكل واضح)
      const y = 1 + ((Math.random() * (N - 2)) | 0); let a, b;
      do { a = (Math.random() * N) | 0; b = (Math.random() * N) | 0; } while (a === b || b === N - 1 - a);
      picks = [idx(a, y), idx(b, y)];
    }
    picks.forEach(i => { cur[i] ^= 1; paint(i, true); burst(tiles[i].m.position, 0xff3030); });
    zero.glitch(); sfx('err', 0.35, 0.7); E.shake(0.3);
    lamps(); S.phase = 'play';
    if (S.st === 0 && S.pi === 0) { banner('🔴 صف × 🔴 عمود = المربع المزيّف', '', 3.4); showHand(); }
    if (S.st === 1 && S.pi === 0) banner('⏱ صلّحها قبل ما تمتلي عين زيرو', '', 2.4);
    if (S.st === 2 && S.pi === 0) banner('زيرو قلب مربعين بنفس الصف! قناديل الصفوف ما انتبهت… شوف التناظر بعينك', 'bad', 4.2);
  }
  function burst(p, color) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.6, 1.2, 28), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, side: THREE.DoubleSide, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.copy(p).setY(1.2); root.add(m); fx.push({ m, t: 0.7 });
  }
  function showHand() {
    const w = wrongTiles()[0]; if (w == null) return false;
    hand.position.copy(tiles[w].m.position).setY(2.5); hand.visible = true; handEl.style.display = ''; return true;
  }
  function hideHand() { hand.visible = false; handEl.style.display = 'none'; }

  function tap(i) {
    if (S.phase !== 'play') return;
    const wasWrong = cur[i] !== pic[i];
    cur[i] ^= 1; paint(i, true); hideHand();
    if (wasWrong) { sfx('click', 0.5, 1.3); burst(tiles[i].m.position, 0x3dff8a); }
    else { S.wrong++; sfx('click', 0.5, 0.7); }
    if (lamps()) picDone();
  }
  function picDone() {
    S.phase = 'sent'; sfx('ok'); glow.intensity = 40;
    tiles.forEach(t => { t.m.position.y = 0.75 + (cur[tiles.indexOf(t)] ? 1.4 : 0.4); });
    banner(S.st === 2 ? '✓ عينك كشفت اللي فات على القناديل' : '✓ وصلت الصورة سليمة', 'good', 1.3);
    setTimeout(() => {
      glow.intensity = 0; S.pi++;
      if (S.pi >= cfg().pics.length) stageDone(); else nextPic();
    }, 1300);
  }
  function stageDone() {
    sfx('win'); E.shake(0.5);
    if (S.st < 2) { S.st++; S.pi = 0; S.hearts = 3; banner(['✨ المرحلة 2: صور ورا بعض', '✨ المرحلة 3: زيرو صار أذكى'][S.st - 1], 'good', 2); setTimeout(nextPic, 2100); }
    else finale();
  }
  function lose() {
    S.phase = 'sent'; S.hearts--; S.lost++; sfx('err'); E.shake(0.6); zero.glitch();
    tiles.forEach((t, i) => { if (cur[i] !== pic[i]) burst(t.m.position, 0xff3030); });
    if (S.hearts <= 0) { banner('💔 وصلت 3 صور مزيّفة… نعيد المرحلة', 'bad', 2); setTimeout(() => { S.pi = 0; S.hearts = 3; nextPic(); }, 2100); }
    else { banner('💔 الصورة المزيّفة وصلت لزيرو', 'bad', 1.6); setTimeout(() => { S.pi++; if (S.pi >= cfg().pics.length) stageDone(); else nextPic(); }, 1700); }
  }
  function finale() {
    S.phase = 'done'; setMusic('calm');
    let k = 0;
    const tick = dt => { k = Math.min(1, k + dt * 0.4); W.setLit('umayyad', 0.15 + k * 0.85); if (U3.beam) U3.beam.material.opacity = k * 0.5; if (k >= 1) E.off(tick); };
    E.on(tick);
    const c = G.localToWorld(C.clone());
    E.camTo([c.x + 40, c.y + 45, c.z + 60], [c.x, c.y + 10, c.z - 20], 3).then(() => {
      const score = S.wrong + S.lost * 2;
      const stars = score <= 2 ? 3 : score <= 6 ? 2 : 1;
      complete(stars,
        'صلّحت صور سيلك لينك. كل صف وعمود كان معه «بت تحقق» (Parity) بيقول إذا عدد الذهبي زوجي، وهيك بتكشف الشبكات والذواكر الأخطاء وبتصلّحها.',
        'لما زيرو قلب مربعين بنفس الصف، بت التحقق ما انتبه وعينك انتبهت. لهيك اخترع ريتشارد هامنغ سنة 1950 شيفرات أقوى بتلقط هيك أخطاء.');
    });
  }

  // ---------- الإدخال ----------
  const canvas = E.renderer.domElement;
  const pd = e => {
    if (S.phase !== 'play') return;
    const hit = E.pick(e, tiles.map(t => t.m), false);
    if (hit) tap(tiles.findIndex(t => t.m === hit.object));
  };
  canvas.addEventListener('pointerdown', pd);
  $('goBtn').onclick = () => { $('startBox').remove(); sfx('click'); setMusic('tense'); nextPic(); };

  function step(dt, time) {
    tiles.forEach(t => {
      t.m.position.y += (0.75 - t.m.position.y) * Math.min(1, dt * 7);
      if (t.flip > 0) { t.flip = Math.max(0, t.flip - dt * 4); t.m.rotation.x = t.flip * Math.PI; } else t.m.rotation.x = 0;
    });
    for (let k = fx.length - 1; k >= 0; k--) { const f = fx[k]; f.t -= dt; f.m.material.opacity = Math.max(0, f.t * 1.4); f.m.scale.multiplyScalar(1 + dt * 2.5); if (f.t <= 0) { root.remove(f.m); fx.splice(k, 1); } }
    const pulse = 1 + Math.sin(time * 7) * 0.18;
    rowL.concat(colL).forEach(l => l.scale.setScalar(l.material === lampBad ? pulse : 1));
    if (hand.visible) hand.position.y = 2.5 + Math.sin(time * 5) * 0.3;
    if (S.phase === 'play' && cfg().time) {
      S.eye += dt / cfg().time; $('eyeB').style.width = Math.min(100, S.eye * 100) + '%';
      if (S.eye >= 1) lose();
    }
  }
  E.on(step);
  buildBoard(5);

  // الكاميرا: من فوق اللوح مع ميل، والمسافة على قد الشاشة
  function layoutCam() {
    const w = E.dom.clientWidth || innerWidth, hh = E.dom.clientHeight || innerHeight, asp = w / hh;
    const c = G.localToWorld(new THREE.Vector3(C.x + 1.4, C.y, C.z + 1.6));
    const half = BOARD / 2 + 4.2, t = Math.tan(E.camera.fov * Math.PI / 360);
    let d = half / t * 1.12; if (asp < 1) d = d / asp * 1.02;
    const tilt = asp < 1 ? 0.28 : 0.5;
    E.camTo([c.x, c.y + d, c.z + d * tilt], [c.x, c.y, c.z + (asp < 1 ? 0 : 1.2)], 1.6);
  }
  E.setFollow(null);
  layoutCam();
  const onOrient = () => { if (S.phase !== 'done') layoutCam(); };
  window.addEventListener('radaa:orient', onOrient);
  window.__mission = { S: () => S, pic: () => pic, cur: () => cur, wrongTiles, tap, N: () => N };

  return {
    hint() {
      if (S.phase !== 'play') return null;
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
