// المهمة 1: تلغراف الحجاز
// زيرو أسكت كل جهاز رقمي في 2034 (واللاعب يعيد التشغيل في 2044)، لكن تلغراف المحطة النحاسي (1908) لا يعرف شيئاً عن الرقميات.
// اللاعب يرسل ويستقبل بشيفرة مورس العربية: ضغطة قصيرة = نقطة، ضغطة طويلة = خط.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { sfx, setMusic, tone } from './audio.js';
import { h } from './ui.js';
import { zero, abilityBar } from './radaa.js';

// شيفرة مورس العربية (الجدول المعتمد): . نقطة  - خط
const MORSE = { 'ا': '.-', 'ب': '-...', 'ت': '-', 'ج': '.---', 'ح': '....', 'خ': '---', 'د': '-..', 'ر': '.-.', 'س': '...', 'ش': '----', 'ط': '..-', 'ع': '.-.-', 'ف': '..-.', 'ق': '--.-', 'ك': '-.-', 'ل': '.-..', 'م': '--', 'ن': '-.', 'و': '.--', 'ي': '..' };
const DASH_T = 0.22;                     // أطول من هذا = خط
const WORD1 = 'نور', WORD2 = 'سلام';
const POOL3 = ['ت', 'ا', 'ن', 'ي', 'م', 'ط', 'د', 'ر', 'س', 'ك'];
const WAVE3 = 7;                          // عدد نبضات زيرو في الجولة الثالثة

const DESK = new THREE.Vector3(200, 1.2, 141);
const POLE_Z = 164, POLE_X0 = 186, POLE_STEP = 34, POLES = 13;

function pills(code) { return code.split('').map(c => h('i', { class: c === '.' ? 'dot-s' : 'dash-s' })); }

function buildScene() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a2f1c, roughness: 0.7 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a1a10, roughness: 0.8 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd4a53a, metalness: 1, roughness: 0.28 });
  const black = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.4 });
  const copper = new THREE.MeshStandardMaterial({ color: 0xb8633a, metalness: 0.9, roughness: 0.35 });
  const add = (p, geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; p.add(m); return m; };

  // طاولة التلغراف على رصيف المحطة
  const desk = new THREE.Group(); desk.position.copy(DESK); desk.rotation.y = Math.PI / 2 + 0.25; g.add(desk);
  add(desk, new THREE.BoxGeometry(6, 0.35, 3.2), wood, 0, 3, 0);
  [[-2.7, -1.3], [2.7, -1.3], [-2.7, 1.3], [2.7, 1.3]].forEach(([x, z]) => add(desk, new THREE.BoxGeometry(0.3, 3, 0.3), dark, x, 1.5, z));
  // المفتاح: قاعدة خشبية + ذراع نحاسي على محور + مقبض أسود
  add(desk, new THREE.BoxGeometry(1.6, 0.18, 0.8), dark, -0.8, 3.27, 0.5);
  const lever = new THREE.Group(); lever.position.set(-1.35, 3.5, 0.5); desk.add(lever);
  add(lever, new THREE.BoxGeometry(1.35, 0.1, 0.16), brass, 0.62, 0, 0);
  add(lever, new THREE.CylinderGeometry(0.2, 0.2, 0.16, 18), black, 1.25, 0.12, 0);
  add(desk, new THREE.CylinderGeometry(0.07, 0.07, 0.3, 10), brass, -1.35, 3.45, 0.5);
  add(desk, new THREE.CylinderGeometry(0.06, 0.06, 0.12, 10), brass, -0.1, 3.4, 0.5);
  // جهاز الطنين (Sounder): ملفان نحاسيان + قضيب
  add(desk, new THREE.BoxGeometry(1.4, 0.16, 0.9), dark, 1.3, 3.25, -0.4);
  [-0.25, 0.25].forEach(dz => add(desk, new THREE.CylinderGeometry(0.2, 0.2, 0.55, 14), copper, 1.1, 3.6, -0.4 + dz));
  const bar = add(desk, new THREE.BoxGeometry(1.1, 0.08, 0.14), brass, 1.4, 3.98, -0.4);
  // مصباح الإشارة
  const bulbM = new THREE.MeshStandardMaterial({ color: 0x332200, emissive: 0xffc04a, emissiveIntensity: 0.1 });
  add(desk, new THREE.CylinderGeometry(0.05, 0.05, 0.9, 8), brass, 2.4, 3.6, 0.9);
  const bulb = add(desk, new THREE.SphereGeometry(0.22, 14, 10), bulbM, 2.4, 4.1, 0.9);
  const bulbL = new THREE.PointLight(0xffc04a, 0, 18, 1.6); bulbL.position.set(2.4, 4.3, 0.9); desk.add(bulbL);
  // فانوس الرصيف فوق الطاولة
  const lantern = new THREE.PointLight(0xffb060, 140, 40, 1.6); lantern.position.set(0, 9, 0); desk.add(lantern);
  add(desk, new THREE.CylinderGeometry(0.08, 0.08, 6, 8), dark, 3.2, 6, -1.4);
  add(desk, new THREE.BoxGeometry(0.6, 0.8, 0.6), new THREE.MeshStandardMaterial({ color: 0x221100, emissive: 0xffb060, emissiveIntensity: 2 }), 3.2, 9.2, -1.4);
  // ورقة الشريط
  add(desk, new THREE.BoxGeometry(1.2, 0.02, 0.5), new THREE.MeshStandardMaterial({ color: 0xe9dcc0 }), 0.6, 3.19, 1.1);

  // أعمدة التلغراف على طول خط الحجاز
  const poleM = new THREE.MeshStandardMaterial({ color: 0x3b2a1c, roughness: 0.9 });
  const insM = [];
  const tops = [];
  for (let i = 0; i < POLES; i++) {
    const x = POLE_X0 - i * POLE_STEP;
    add(g, new THREE.CylinderGeometry(0.28, 0.36, 15, 8), poleM, x, 7.5, POLE_Z);
    add(g, new THREE.BoxGeometry(0.3, 0.3, 3.4), poleM, x, 14, POLE_Z);
    const m = new THREE.MeshStandardMaterial({ color: 0x1d4a3a, emissive: 0x2ecc71, emissiveIntensity: 0.4, transparent: true, opacity: 0.9 });
    insM.push(m);
    add(g, new THREE.CylinderGeometry(0.16, 0.22, 0.5, 10), m, x, 14.4, POLE_Z - 1.2);
    tops.push(new THREE.Vector3(x, 14.4, POLE_Z - 1.2));
  }
  // السلك: من المفتاح إلى أول عمود ثم بين الأعمدة مع ارتخاء
  const pts = [DESK.clone().add(new THREE.Vector3(0, 3.4, 0)), DESK.clone().add(new THREE.Vector3(-3, 9, 10)), tops[0]];
  for (let i = 1; i < tops.length; i++) {
    const a = tops[i - 1], b = tops[i];
    for (let k = 1; k <= 4; k++) { const t = k / 4; const p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * 1.2; pts.push(p); }
  }
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const wireM = new THREE.MeshStandardMaterial({ color: 0x9a6a3a, metalness: 0.8, roughness: 0.4, emissive: 0xffa040, emissiveIntensity: 0.25 });
  add(g, new THREE.TubeGeometry(curve, 600, 0.09, 5, false), wireM, 0, 0, 0);

  // درعا في آخر الخط: منارة صغيرة تخضرّ عند وصول الرسالة
  const far = tops[tops.length - 1].clone().add(new THREE.Vector3(-14, 2, 0));
  const beaconM = new THREE.MeshBasicMaterial({ color: 0x553322 });
  const beacon = add(g, new THREE.SphereGeometry(1.6, 18, 12), beaconM, far.x, far.y, far.z);
  // طائرة زيرو (تظهر في الجولة الثالثة)
  const zero = new THREE.Group(); zero.position.copy(far).add(new THREE.Vector3(6, 6, 0)); zero.visible = false; g.add(zero);
  const zM = new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2a1a, emissiveIntensity: 1.6, flatShading: true });
  add(zero, new THREE.OctahedronGeometry(2.4, 0), zM, 0, 0, 0);
  const ring = add(zero, new THREE.TorusGeometry(3.6, 0.15, 6, 32), new THREE.MeshBasicMaterial({ color: 0xff3b30 }), 0, 0, 0);

  return { g, lever, bar, bulb, bulbM, bulbL, insM, tops, curve, wireM, beacon, beaconM, zero, ring, far };
}

export function startTelegraph(ctx) {
  const { E, W, hud, complete } = ctx;
  const T = buildScene(); E.scene.add(T.g);
  W.setLit('hejaz', 0.06);
  const pulseGeo = new THREE.SphereGeometry(0.75, 14, 10);
  const pulses = [];                        // {mesh, u, dir, speed, kind, code, label}
  function spawnPulse(kind, u, dir, speed, code) {
    const color = kind === 'zero' ? 0xff3b30 : kind === 'in' ? 0x9fd3ff : 0x7dffb0;
    const mesh = new THREE.Mesh(pulseGeo, new THREE.MeshBasicMaterial({ color }));
    mesh.scale.setScalar(kind === 'zero' ? 1.5 : 1.1);
    E.scene.add(mesh);
    const p = { mesh, u, dir, speed, kind, code, label: null };
    if (code) {
      const el = h('div', { class: 'tg-tag' }, h('b', {}, code.ch), h('span', { class: 'code' }, pills(code.c)));
      p.label = new CSS2DObject(el); p.label.position.set(0, 3.2, 0); mesh.add(p.label); p.el = el;
    }
    pulses.push(p); return p;
  }
  function killPulse(p) { E.scene.remove(p.mesh); if (p.label) { p.label.element.remove(); p.mesh.remove(p.label); } pulses.splice(pulses.indexOf(p), 1); }

  // ---------- الواجهة ----------
  const ui = h('div', { class: 'hud tg-hud' },
    h('div', { class: 'hud-top' },
      h('div', { class: 'bar-box' }, h('div', { class: 'tg-round', id: 'round' }, ''), h('div', { class: 'prog' }, h('i', { id: 'progBar', class: 'gold' }))),
      h('div', { id: 'hearts', class: 'hearts hidden' }, '❤❤❤')),
    h('div', { class: 'tg-word', id: 'word' }),
    h('div', { class: 'banner hidden', id: 'banner' }),
    h('div', { class: 'tg-keywrap' },
      h('div', { class: 'tg-entry', id: 'entry' }),
      h('button', { class: 'tg-key', id: 'key', html: '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" class="ring-bg"/><circle cx="50" cy="50" r="44" class="ring-fg" id="ringFg"/></svg><span id="keyLbl">●</span>' }),
      h('div', { class: 'tg-legend' }, h('span', {}, 'قصيرة ', h('i', { class: 'dot-s' })), h('span', {}, 'طويلة ', h('i', { class: 'dash-s' })))),
    h('div', { class: 'center-start', id: 'startBox' },
      h('div', { class: 'brief' },
        h('h2', {}, 'تلغراف الحجاز'),
        h('p', {}, 'زيرو أسكت كل جهاز رقمي. بقي تلغراف المحطة النحاسي من 1908. كلّم المحطات بالنقطة والخط.'),
        h('div', { class: 'chips' }, h('span', {}, '👆 قصيرة = ●'), h('span', {}, '✊ طويلة = ▬'), h('span', {}, '🔴 أوقف نبضات زيرو')),
        h('button', { class: 'cta', id: 'goBtn' }, '▶ ابدأ'))));
  hud.append(ui);
  const $ = id => ui.querySelector('#' + id);

  let S = { round: 0, state: 'ready', entry: '', letter: 0, hearts: 3, sent: 0, killed: 0, spawned: 0, spawnT: 0, slow: 1, play: null, holdT: 0, holding: false, flash: 0, jacq: false, auto: 0 };
  // أدوات الحقيبة: بطاقة الجاكار تكرّر الكلمة وحدها (الجولة 2)، والمتحكّم المنطقي يردّ على نبضات زيرو (الجولة 3)
  const AB = abilityBar(ui, {
    jacquard_card: { charges: 1, ready: () => S.round === 1 && S.state !== 'done', use: () => {
      if (S.round !== 1) return false;
      S.jacq = true; banner('🎴 البطاقة تحفظ ما تسمعه وتعيده', 'good', 1.8);
      if (S.state === 'run' && !S.play) autoRepeat();
    } },
    logic_ctrl: { charges: 1, ready: () => S.round === 2 && S.state === 'run', use: () => {
      if (S.round !== 2 || S.state !== 'run') return false;
      S.auto = 3; banner('🤖 المتحكّم سيردّ على 3 نبضات', 'good', 1.8);
    } }
  });
  function autoRepeat() {
    if (S.round !== 1 || S.state !== 'run') return;
    const code = MORSE[[...WORD2][S.letter]]; if (!code) return;
    S.state = 'wait'; S.entry = code; setEntry();
    setTimeout(() => { S.entry = ''; setEntry(); S.state = 'run'; fire(); }, 450);
  }

  function banner(text, cls = '', dur = 1.6) {
    const b = $('banner'); b.className = 'banner ' + cls; b.textContent = text;
    clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.add('hidden'), dur * 1000);
  }
  function showWord(word, hideFrom = 99) {
    const w = $('word'); w.innerHTML = '';
    [...word].forEach((ch, i) => w.append(h('div', { class: 'tg-letter' + (i < S.letter ? ' ok' : i === S.letter ? ' cur' : '') },
      h('b', {}, ch), h('span', { class: 'code' }, i >= hideFrom && i >= S.letter ? h('em', {}, '؟') : pills(MORSE[ch])))));
  }
  function setEntry() { const e = $('entry'); e.innerHTML = ''; e.append(...pills(S.entry)); }

  // ---------- الجولات ----------
  const ROUNDS = ['1/3 · أرسل «نور» إلى درعا', '2/3 · اسمع رسالة عمّان وكرّرها', '3/3 · أوقف نبضات زيرو الحمراء'];
  function startRound(r) {
    S.round = r; S.letter = 0; S.entry = ''; setEntry();
    $('round').textContent = ROUNDS[r];
    $('hearts').classList.toggle('hidden', r !== 2);
    if (r === 0) { showWord(WORD1); banner('أرسل كل حرف بالمفتاح', '', 2); }
    if (r === 1) { S.letter = 0; incoming(); }
    if (r === 2) {
      $('word').innerHTML = ''; S.hearts = 3; S.killed = 0; S.spawned = 0; S.spawnT = 1.5;
      T.zero.visible = true; setMusic('tense'); sfx('glitch', 0.6);
      zero.hit('سلككم النحاسي؟ رح عبّيه فيروسات.');
      banner('زيرو يرسل فيروسات على السلك! أرسل شيفرتها قبل أن تصل', 'bad', 2.6);
    }
    updateProg(); AB.refresh();
  }
  // الجولة 2: نبضة زرقاء تأتي من عمّان ثم يعزف الجهاز الحرف
  function incoming() {
    S.state = 'listen'; showWord(WORD2, 0);
    spawnPulse('in', 1, -1, 0.5, null).onArrive = () => playLetter();
  }
  function playLetter() {
    const code = MORSE[[...WORD2][S.letter]];
    const seq = []; let t = 0.25;
    for (const c of code) { const d = c === '.' ? 0.14 : 0.42; seq.push([t, d]); t += d + 0.16; }
    S.play = { seq, t: 0, end: t + 0.1 };
    showWord(WORD2, S.letter + 1);
  }
  function updateProg() {
    let f = 0;
    if (S.round === 0) f = S.letter / WORD1.length / 3;
    if (S.round === 1) f = (1 + S.letter / WORD2.length) / 3;
    if (S.round === 2) f = (2 + S.killed / WAVE3) / 3;
    $('progBar').style.width = (f * 100) + '%';
  }

  // ---------- المفتاح ----------
  function keyDown() {
    if (S.state !== 'run' || S.holding) return;
    S.holding = true; S.holdT = 0; tone(true); $('key').classList.add('on');
  }
  function keyUp() {
    if (!S.holding) return;
    S.holding = false; tone(false); $('key').classList.remove('on');
    const sym = S.holdT >= DASH_T ? '-' : '.';
    $('ringFg').style.strokeDashoffset = 276; $('keyLbl').textContent = '●';
    input(sym);
  }
  function target() {
    if (S.round === 0) return MORSE[[...WORD1][S.letter]];
    if (S.round === 1) return MORSE[[...WORD2][S.letter]];
    const front = pulses.filter(p => p.kind === 'zero' && !p.dead).sort((a, b) => a.u - b.u)[0];
    return front ? front.code.c : null;
  }
  function input(sym) {
    const tgt = target(); if (!tgt) return;
    S.entry += sym; setEntry();
    if (!tgt.startsWith(S.entry)) {
      sfx('err', 0.35); E.shake(0.25); $('entry').classList.add('bad');
      setTimeout(() => { $('entry').classList.remove('bad'); S.entry = ''; setEntry(); }, 350);
      return;
    }
    if (S.entry === tgt) { S.entry = ''; setTimeout(setEntry, 200); fire(); }
  }
  function fire() {
    sfx('zap', 0.5, 1.2);
    if (S.round === 0) {
      const p = spawnPulse('out', 0, 1, 0.55, null);
      const done = S.letter + 1 >= WORD1.length;
      p.onArrive = () => { if (done) roundWin(0); };
      S.letter++; showWord(WORD1); updateProg();
      if (done) S.state = 'wait';
    } else if (S.round === 1) {
      spawnPulse('out', 0, 1, 0.9, null);
      S.letter++; updateProg();
      if (S.letter >= WORD2.length) { showWord(WORD2); S.state = 'wait'; setTimeout(() => roundWin(1), 900); }
      else { S.state = 'wait'; setTimeout(() => { S.state = 'listen'; playLetter(); }, 700); }
    } else {
      const front = pulses.filter(p => p.kind === 'zero' && !p.dead).sort((a, b) => a.u - b.u)[0];
      if (!front) return;
      front.dead = true; front.el.classList.add('locked');
      const p = spawnPulse('out', 0, 1, 1.4, null); p.hunt = front;
    }
  }
  function roundWin(r) {
    S.state = 'wait';
    if (r === 0) {
      sfx('ok'); banner('درعا استلمت «نور» ✓', 'good', 2);
      T.beaconM.color.set(0x2ecc71);
      setTimeout(() => startRound(1), 2200);
    } else if (r === 1) {
      sfx('ok'); banner('«سلام» من عمّان ✓ الخط حيّ', 'good', 2);
      setTimeout(() => { S.state = 'run'; startRound(2); }, 2200);
    }
  }
  function checkEnd() { if (S.state === 'run' && S.spawned >= WAVE3 && !pulses.some(q => q.kind === 'zero')) win(); }
  function lose() {
    S.state = 'wait'; sfx('boom', 0.5); E.shake(1);
    banner('وصلت الفيروسات للمحطة! نعيد الجولة', 'bad', 2.2); zero.say('قلتلك. النحاس ما بيقدر عليّ.');
    if (AB) AB.recharge('logic_ctrl');
    [...pulses].forEach(killPulse);
    setTimeout(() => { S.state = 'run'; startRound(2); }, 2400);
  }
  function win() {
    S.state = 'done'; setMusic('calm'); sfx('win');
    T.zero.visible = false; [...pulses].forEach(killPulse);
    $('word').innerHTML = ''; ui.querySelector('.tg-keywrap').classList.add('hidden');
    banner('الخط نظيف! المحطة تعود للحياة', 'good', 3);
    let k = 0; const tick = (dt) => { k = Math.min(1, k + dt * 0.5); W.setLit('hejaz', 0.06 + k * 0.94); T.insM.forEach(m => m.emissiveIntensity = 0.05 + k * 2); T.wireM.emissive.set(0x2ecc71); T.wireM.emissiveIntensity = 0.25 + k * 0.5; if (k >= 1) E.off(tick); };
    E.on(tick);
    E.setFollow(null);
    E.camTo([260, 30, 205], [245, 12, 118], 3).then(() => {
      const stars = S.hearts >= 3 ? 3 : S.hearts === 2 ? 2 : 1;
      complete(stars, 'التلغراف أوصل دمشق بدرعا وعمّان، وأضاءت محطة الحجاز.');
    });
  }

  const key = $('key');
  key.addEventListener('pointerdown', e => { e.preventDefault(); key.setPointerCapture && key.setPointerCapture(e.pointerId); keyDown(); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => key.addEventListener(ev, e => { e.preventDefault(); keyUp(); }));
  key.addEventListener('contextmenu', e => e.preventDefault());
  const onKey = e => {
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    if (e.type === 'keydown' && !e.repeat) keyDown(); else if (e.type === 'keyup') keyUp();
  };
  window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);
  $('goBtn').onclick = () => { $('startBox').remove(); sfx('click'); S.state = 'run'; startRound(0); };

  // ---------- الحلقة ----------
  const tmp = new THREE.Vector3();
  function step(dt, t) {
    if ((S.abT = (S.abT || 0) + dt) > 0.3) { S.abT = 0; AB.refresh(); }
    // مؤشر الضغط: الحلقة تمتلئ، وعند العتبة يصير خطاً
    if (S.holding) {
      S.holdT += dt;
      const f = Math.min(1, S.holdT / DASH_T);
      $('ringFg').style.strokeDashoffset = 276 - 276 * f;
      $('keyLbl').textContent = S.holdT >= DASH_T ? '▬' : '●';
    }
    const pressed = S.holding || (S.play && S.play.on);
    T.lever.rotation.z = pressed ? -0.12 : 0;
    T.bar.position.y = pressed ? 3.9 : 3.98;
    T.bulbM.emissiveIntensity = pressed ? 3 : 0.1; T.bulbL.intensity = pressed ? 30 : 0;

    // عزف حرف الجولة الثانية
    if (S.play) {
      S.play.t += dt;
      const on = S.play.seq.some(([a, d]) => S.play.t >= a && S.play.t < a + d);
      if (on !== !!S.play.on) { S.play.on = on; tone(on); }
      if (S.play.t >= S.play.end) { tone(false); S.play = null; S.state = 'run'; showWord(WORD2, S.letter + 1); if (S.jacq) autoRepeat(); }
    }

    // الجولة الثالثة: نبضات زيرو تزحف نحو المحطة
    if (S.round === 2 && S.state === 'run') {
      S.spawnT -= dt;
      const alive = pulses.filter(p => p.kind === 'zero' && !p.dead).length;
      if (S.spawned < WAVE3 && S.spawnT <= 0 && alive < 3) {
        const ch = POOL3[(Math.random() * POOL3.length) | 0];
        const speed = (0.045 + S.spawned * 0.006) * S.slow;
        spawnPulse('zero', 1, -1, speed, { ch, c: MORSE[ch] });
        S.spawned++; S.spawnT = Math.max(2.2, 4.2 - S.spawned * 0.3);
        sfx('glitch', 0.3, 1.4);
      }
      T.ring.rotation.x += dt * 2; T.zero.rotation.y += dt;
      T.zero.position.y = T.far.y + 6 + Math.sin(t * 3) * 0.8;
    }

    // تحريك النبضات على السلك
    for (const p of [...pulses]) {
      if (p.kind === 'zero' && S.state !== 'run') continue;
      p.u += p.dir * p.speed * dt;
      if (p.hunt) {
        if (!pulses.includes(p.hunt)) { killPulse(p); continue; }
        if (p.u >= p.hunt.u) {
          sfx('boom', 0.35, 1.6); killPulse(p.hunt); killPulse(p);
          S.killed++; updateProg(); banner('✓', 'good', 0.5);
          checkEnd();
          continue;
        }
      }
      if (p.u <= 0 && p.dir < 0) {
        if (p.kind === 'zero') {
          if (p.dead) continue;
          killPulse(p); S.hearts--; sfx('err', 0.6); E.shake(0.8); W.setLit('hejaz', 0.0); zero.glitch();
          setTimeout(() => S.state !== 'done' && W.setLit('hejaz', 0.06), 200);
          $('hearts').textContent = '❤'.repeat(Math.max(0, S.hearts)) + '♡'.repeat(3 - Math.max(0, S.hearts));
          S.entry = ''; setEntry();
          if (S.hearts <= 0) lose(); else checkEnd();
        } else { const f = p.onArrive; killPulse(p); f && f(); }
        continue;
      }
      if (p.u >= 1 && p.dir > 0) {
        const f = p.onArrive; killPulse(p); f && f();
        continue;
      }
      T.curve.getPointAt(Math.min(1, Math.max(0, p.u)), tmp);
      p.mesh.position.copy(tmp);
      // الإشارة تضيء العوازل التي تمر بها
      if (p.kind !== 'zero') {
        const i = Math.round(p.u * (T.tops.length - 1));
        if (T.insM[i]) T.insM[i].emissiveIntensity = 2.5;
      }
    }
    if (S.state !== 'done') T.insM.forEach(m => m.emissiveIntensity = Math.max(0.4, m.emissiveIntensity - dt * 2));
    // تمييز النبضة الأمامية (هي الهدف الحالي)
    if (S.round === 2) {
      const front = pulses.filter(p => p.kind === 'zero' && !p.dead).sort((a, b) => a.u - b.u)[0];
      pulses.forEach(p => p.el && p.el.classList.toggle('front', p === front));
      if (S.auto > 0 && S.state === 'run' && front && front.u < 0.8) { S.auto--; S.entry = ''; setEntry(); fire(); if (!S.auto) AB.refresh(); }
    }
    T.beacon.scale.setScalar(1 + Math.sin(t * 4) * 0.08);
  }
  E.on(step);
  window.__mission = { S: () => S, input, target, MORSE };

  // كاميرا خلف طاولة التلغراف تنظر على طول الخط
  const camFor = () => {
    const portrait = innerWidth < innerHeight;
    return portrait ? [[224, 15, 150], [140, 6, 153]] : [[224, 10, 147], [140, 7, 162]];
  };
  E.setFollow(() => { const [p, l] = camFor(); return [new THREE.Vector3(...p), new THREE.Vector3(...l), 3]; });
  E.camera.position.set(260, 40, 200);

  return {
    hint() { return S.state === 'run' && !S.holding && !S.play ? $('key') : null; },
    onReward(id) {
      if (id === 'noria') {
        if (S.slow < 1) return { ok: true, text: 'المخطط يبطّئ نبضات زيرو أصلاً.' };
        S.slow = 0.65; pulses.forEach(p => { if (p.kind === 'zero') p.speed *= 0.65; });
        return { ok: true, text: 'مخطط الناعورة يبطّئ نبضات زيرو على السلك.' };
      }
      return null;
    },
    stop() {
      E.off(step); E.setFollow(null); tone(false); AB.remove();
      window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey);
      [...pulses].forEach(killPulse); E.scene.remove(T.g);
      setMusic('calm');
    }
  };
}
