// المهمة: أنفاق قاسيون (مسألة مونتي هول داخل الجبل)
// آخر قطعة من ألياف سيلك لينك تمرّ في قلب قاسيون إلى أبراج البث. عند كل مفرق عدة أنفاق،
// نفق واحد فقط نافذ. يختار اللاعب نفقاً، فيسدّ زيرو (وهو يعرف الجواب) كل الأنفاق المسدودة إلا واحداً،
// ثم يسأل: تبقى على نفقك أم تغيّر؟ التغيير يربح باحتمال (n-1)/n.
import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { sfx, setMusic } from './audio.js';
import { h } from './ui.js';
import { zero, abilityBar } from './radaa.js';
import * as TX from './textures.js';
import { PLACES, decorate, placeTex, holeShape, frame } from './caves.js';

// مرحلتين، عدد الأنفاق يزداد: 3 ثم 6. لكل مرحلة 3 مفارق وبكرة جديدة (كل محاولة تستهلك طولاً)
const STAGES = [{ n: 3, j: 3, spool: 6 }, { n: 6, j: 3, spool: 4 }]; // مرحلتين بكل مهمة (المستخدم 2026-12-21)
const TOTAL = STAGES.reduce((a, s) => a + s.j, 0);
const CAVE = new THREE.Vector3(3000, -600, 3000); // الكهف معزول بعيداً عن المدينة

const rnd = n => (Math.random() * n) | 0;

export function startTunnels(ctx) {
  const { E, W, hud, complete } = ctx;
  const saved = { hemi: W.hemi.intensity, moon: W.moonL.intensity, fog: E.scene.fog.density, fogC: E.scene.fog.color.clone() };
  W.hemi.intensity = 0.22; W.moonL.intensity = 0; E.scene.fog.density = 0.004;

  const root = new THREE.Group(); root.position.copy(CAVE); E.scene.add(root);
  const stoneTex = TX.stone([4, 3]);
  const rockM = new THREE.MeshStandardMaterial({ map: stoneTex, color: 0x8a7a66, roughness: 1, flatShading: true, side: THREE.BackSide });
  const floorM = new THREE.MeshStandardMaterial({ map: TX.stone([6, 6]), color: 0x6b5d4d, roughness: 1 });
  const archM = new THREE.MeshStandardMaterial({ color: 0xc9b48e, emissive: 0x2a1c0c, emissiveIntensity: 0.6, roughness: 0.9, flatShading: true });
  const voidM = new THREE.MeshBasicMaterial({ color: 0x020203 });
  const cableM = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xdff4ff, emissiveIntensity: 0.9 });
  const sealM = new THREE.MeshStandardMaterial({ color: 0x3a2a22, roughness: 1, flatShading: true, emissive: 0xff2a1a, emissiveIntensity: 0.0 });

  // ---------- الكهف ----------
  let chamber = null;
  const plainTex = stoneTex, floorTex = floorM.map;
  // المكان الحالي = كم مفرق عبر اللاعب، فكل باب نافذ بيوصل لشكل جديد
  const place = k => PLACES[Math.min(PLACES.length - 1, Math.max(0, k))];
  function buildChamber(n) {
    dropChamber();
    const P = place(S.done);
    rockM.color.set(P.rock); rockM.map = placeTex(P) || plainTex; rockM.needsUpdate = true; floorM.color.set(P.floor); floorM.map = floorTex; archM.color.set(P.arch); archM.emissive.set(P.archE);
    E.scene.fog.color.set(P.fog);
    const g = new THREE.Group(); chamber = g; root.add(g);
    // قبة صخرية غير منتظمة
    const dome = new THREE.IcosahedronGeometry(60, 3);
    const p = dome.attributes.position;
    for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); const k = 1 + (Math.sin(v.x * 0.21) * Math.cos(v.z * 0.17) + Math.sin(v.y * 0.3)) * 0.06; v.multiplyScalar(k); if (v.y < 0) v.y *= 0.15; p.setXYZ(i, v.x, v.y, v.z); }
    dome.scale(...P.dome); dome.computeVertexNormals();
    g.add(new THREE.Mesh(dome, rockM));
    const floor = new THREE.Mesh(new THREE.CircleGeometry(62, 40), floorM); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.05; g.add(floor);
    // ضوء خافت دافئ من مصباح الحفّار + ضوء الكابل
    const lamp = new THREE.PointLight(P.lamp, 420, 110, 1.4); lamp.position.set(0, 20, 18); g.add(lamp);
    // مصابيح عمال صغيرة على الجدار
    [-30, 30].forEach(x => { const L = new THREE.PointLight(P.side, 160, 56, 1.5); L.position.set(x, 10, -10); g.add(L); const b = new THREE.Mesh(new THREE.SphereGeometry(0.6, 10, 8), new THREE.MeshBasicMaterial({ color: P.side })); b.position.copy(L.position); g.add(b); });
    // الأنفاق على الجدار البعيد: صف واحد حتى 5، وصفّان فوق 5
    const rows = n > 5 ? 2 : 1, per = Math.ceil(n / rows);
    const mouths = [];
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / per), c = i % per, cnt = Math.min(per, n - r * per);
      const portrait = innerWidth < innerHeight;
      const span = Math.min(portrait ? 1.1 : 1.9, (portrait ? 0.28 : 0.42) * (cnt - 1) + 0.0001);
      const a = cnt === 1 ? 0 : -span / 2 + span * c / (cnt - 1);
      const R = 44 - r * 2;
      const m = new THREE.Group();
      m.position.set(Math.sin(a) * R, r * 15, -Math.cos(a) * R + 6); m.lookAt(0, r * 15, 30);
      const s = rows === 2 ? 0.72 : n > 3 ? 0.85 : 1;
      m.scale.setScalar(s);
      // فتحة: قوس حجري + عمق مظلم + أرضية
      frame(P.shape, m, archM);
      const hole = new THREE.Mesh(new THREE.ShapeGeometry(holeShape(P.shape, 4.5, 6)), voidM); hole.position.z = -0.3; m.add(hole);
      // ضوء الفجر في آخر النفق (يظهر للنفق النافذ عند الكشف)
      const glowM = new THREE.MeshBasicMaterial({ color: S.done + 1 < TOTAL ? place(S.done + 1).lamp : 0xbfe4ff, // نور المكان الجاي بيلمع من الباب النافذ
         transparent: true, opacity: 0 });
      const glow = new THREE.Mesh(new THREE.ShapeGeometry(holeShape(P.shape, 4.5, 6)), glowM); glow.position.z = -0.2; m.add(glow);
      // صخور السدّ (تسقط عندما يسدّ زيرو النفق)
      const seal = new THREE.Group(); seal.visible = false; m.add(seal);
      for (let k = 0; k < 9; k++) { const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6 + Math.random() * 1.2, 0), sealM); rk.position.set(-3.5 + (k % 3) * 3.5 + Math.random(), 1.5 + Math.floor(k / 3) * 3, 0.5); rk.userData.y = rk.position.y; seal.add(rk); }
      // رقم + علامة فوق الفتحة
      const tag = h('div', { class: 'tn-tag', onclick: () => choose(i) }, h('b', {}, String(i + 1)), h('span', { class: 'tn-mark' }));
      const tagO = new CSS2DObject(tag); tagO.position.set(0, 13.5, 0); m.add(tagO);
      g.add(m);
      mouths.push({ m, hole, glow, glowM, seal, tag, tagO, i });
    }
    // بكرة الكابل والكابل على الأرض نحو الكهف
    const spool = new THREE.Group(); spool.position.set(14, 0, 44); g.add(spool);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 3, 24), new THREE.MeshStandardMaterial({ color: 0x5a3a20, roughness: 0.7 })); drum.rotation.z = Math.PI / 2; drum.position.y = 3.2; spool.add(drum);
    const wound = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 3.1, 24), cableM); wound.rotation.z = Math.PI / 2; wound.position.y = 3.2; spool.add(wound);
    [-1.6, 1.6].forEach(x => { const s = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.5, 3), new THREE.MeshStandardMaterial({ color: 0x3a2a1a })); s.position.set(x, 2.2, 0); spool.add(s); });
    const back = new THREE.CatmullRomCurve3([new THREE.Vector3(14, 0.3, 90), new THREE.Vector3(14, 0.3, 56), new THREE.Vector3(14, 3.2, 45)]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(back, 30, 0.25, 6), cableM));
    return { mouths, spool, wound, tick: decorate(P.id, g) };
  }
  function dropChamber() { if (!chamber) return; chamber.traverse(o => { if (o.isCSS2DObject) o.element.remove(); }); root.remove(chamber); chamber = null; lead = null; }
  let lead = null; // الكابل الممدود من البكرة إلى فتحة النفق
  function setLead(to, k) {
    if (lead) { chamber.remove(lead); lead.geometry.dispose(); lead = null; }
    if (!to) return;
    const a = new THREE.Vector3(14, 3.2, 42), b = to.clone();
    const mid = a.clone().lerp(b, 0.5); mid.y = 0.4;
    const end = a.clone().lerp(b, k);
    const c = new THREE.QuadraticBezierCurve3(a, mid.lerp(end, 0.3), end);
    lead = new THREE.Mesh(new THREE.TubeGeometry(c, 40, 0.25, 6), cableM); chamber.add(lead);
  }

  // ---------- الواجهة ----------
  const ui = h('div', { class: 'hud tn-hud' },
    h('div', { class: 'hud-top' },
      h('div', { class: 'bar-box' }, h('div', { class: 'bar-lbl', id: 'depth' }, ''), h('div', { class: 'prog' }, h('i', { id: 'progBar', class: 'gold' }))),
      h('div', { class: 'tn-spool', id: 'spool' })),
    h('div', { class: 'tn-stats' },
      h('div', {}, h('span', {}, '🔒 بقيت'), h('b', { id: 'stayW' }, '0'), h('div', { class: 'prog' }, h('i', { id: 'stayB' }))),
      h('div', {}, h('span', {}, '🔄 غيّرت'), h('b', { id: 'swapW' }, '0'), h('div', { class: 'prog' }, h('i', { id: 'swapB', class: 'gold' })))),
    h('div', { class: 'tn-say hidden', id: 'say' }),
    h('div', { class: 'tn-choice hidden', id: 'choice' },
      h('button', { class: 'cta ghost', id: 'stayBtn' }, '🔒 بضل'),
      h('button', { class: 'cta', id: 'swapBtn' }, '🔄 بغيّر')),
    h('div', { class: 'tn-fade', id: 'fade' }),
    h('div', { class: 'tn-place hidden', id: 'place' }),
    h('div', { class: 'banner hidden', id: 'banner' }),
    h('div', { class: 'center-start', id: 'startBox' },
      h('div', { class: 'brief' },
        h('h2', {}, 'أنفاق قاسيون'),
        h('p', {}, '🎭 حكواتي مقهى النوفرة بيحكيلك: ليف سيلك لينك لازم يعبر قلب الجبل. بكل مفرق في نفق واحد نافذ، وزيرو بيعرف أيّا.'),
        h('div', { class: 'chips' }, h('span', {}, '👆 اختار نفق'), h('span', {}, '🪨 زيرو بيسدّ الباقي'), h('span', {}, '🤔 بتضل ولا بتغيّر؟')),
        h('button', { class: 'cta', id: 'goBtn' }, '▶ يلا'))));
  hud.append(ui);
  const $ = id => ui.querySelector('#' + id);
  const say = t => { const s = $('say'); s.textContent = t || ''; s.classList.toggle('hidden', !t); };
  function banner(text, cls = '', dur = 1.5) { const b = $('banner'); b.className = 'banner ' + cls; b.textContent = text; clearTimeout(banner.t); banner.t = setTimeout(() => b.classList.add('hidden'), dur * 1000); }

  let S = { st: 0, j: 0, done: 0, left: 0, spool: STAGES[0].spool, phase: 'ready', stay: [0, 0], swap: [0, 0], showP: false };
  let C = null, prize = 0, mine = -1, other = -1, charged = 0; // charged = المرحلة التي شُحنت لها الأدوات
  const blocked = new Set(); // أنفاق كشفتها اليراعات
  let sign = null;           // لافتة الحكواتي عند المفرق: { swap, true }
  // أدوات الحقيبة: اليراعات تكشف نفقاً مسدوداً قبل اختيارك (نفس حركة زيرو)، وكاشف الكذب يجعل لافتة الحكواتي صادقة
  const AB = abilityBar(ui, {
    fireflies: { charges: 1, ready: () => S.phase === 'pick' && C && STAGES[S.st].n - blocked.size > 3, use: () => {
      if (S.phase !== 'pick' || !C) return false;
      const cand = C.mouths.map(m => m.i).filter(k => k !== prize && !blocked.has(k));
      if (cand.length < 2 || STAGES[S.st].n - blocked.size <= 3) return false; // مع 3 أنفاق تبقى مسألة مونتي هول كما هي
      const k = cand[rnd(cand.length)]; blocked.add(k); sealMouth(k);
      C.mouths[k].tag.querySelector('.tn-mark').textContent = '✨';
      banner('✨ اليراعات رجعت: هاد مسدود', 'good', 1.6);
    } },
    lie_detector: { charges: 1, ready: () => S.st > 0 && S.phase === 'decide' && sign && !sign.checked, use: () => {
      if (S.st === 0 || S.phase !== 'decide' || !sign || sign.checked) return false;
      sign = { swap: other === prize, checked: true }; showSign();
    } }
  });
  function showSign() {
    say((sign.checked ? '🔍 صادق: ' : '🎭 الحكواتي: ') + (sign.swap ? '«غيّر!»' : '«خليك بنفقك!»') + (sign.checked ? '' : ' (يمكن يكذب)'));
  }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let alive = true;

  function hudUpd() {
    const G = STAGES[S.st];
    $('depth').textContent = `المرحلة ${S.st + 1}/${STAGES.length} · مفرق ${Math.min(S.j + 1, G.j)}/${G.j} · 🗼`;
    $('progBar').style.width = (S.done / TOTAL * 100) + '%';
    $('spool').innerHTML = ''; for (let i = 0; i < G.spool; i++) $('spool').append(h('i', { class: i < S.spool ? 'on' : '' }));
    $('stayW').textContent = `${S.stay[0]}/${S.stay[1]}`; $('swapW').textContent = `${S.swap[0]}/${S.swap[1]}`;
    $('stayB').style.width = (S.stay[1] ? S.stay[0] / S.stay[1] * 100 : 0) + '%';
    $('swapB').style.width = (S.swap[1] ? S.swap[0] / S.swap[1] * 100 : 0) + '%';
  }
  function camForChamber(n) {
    const portrait = innerWidth < innerHeight;
    const up = n > 5 ? 9 : 5;
    const d = portrait ? (n > 5 ? 80 : n > 3 ? 70 : 58) : (n > 5 ? 52 : 46);
    return [CAVE.clone().add(new THREE.Vector3(0, 12 + up, d)), CAVE.clone().add(new THREE.Vector3(0, 5 + up, -20))];
  }
  function newJunction() {
    const n = STAGES[S.st].n;
    C = buildChamber(n); setLead(null); blocked.clear(); sign = null;
    prize = rnd(n); mine = -1; other = -1;
    const [p, l] = camForChamber(n);
    E.setFollow(null); E.camera.position.copy(p).add(new THREE.Vector3(0, 0, 25)); E.camTo(p.toArray(), l.toArray(), 1.2);
    C.mouths.forEach(mo => { mo.tag.className = 'tn-tag pick'; });
    S.phase = 'pick'; hudUpd();
    say(S.j === 0 ? `المرحلة ${S.st + 1}: ${n} أنفاق` : 'اختار نفق');
    arrive();
    if (S.j === 0 && charged !== S.st) { charged = S.st; AB.recharge('fireflies'); AB.recharge('lie_detector'); if (S.st > 0) zero.glitch(); }
    AB.refresh();
  }
  // اسم المكان الجديد بيطلع لحظة الوصول (مو لما يرجع اللاعب لنفس المفرق بعد نفق مسدود)
  let seen = -1;
  function arrive() {
    const f = $('fade'); f.classList.remove('on');
    if (seen === S.done) return; seen = S.done;
    const el = $('place'); el.innerHTML = ''; el.append(h('small', {}, `${S.done + 1}/${TOTAL}`), h('b', {}, place(S.done).name)); el.style.setProperty('--pc', '#' + new THREE.Color(place(S.done).lamp).getHexString());
    el.classList.remove('hidden'); clearTimeout(arrive.t); arrive.t = setTimeout(() => el.classList.add('hidden'), 2400);
  }
  function onPick(e) {
    if (S.phase !== 'pick') return;
    // القوس كله قابل للمس (مش بس الفتحة)
    const hit = E.pick(e, C.mouths.map(mo => mo.m), true);
    if (!hit) return;
    const mo = C.mouths.find(x => { let o = hit.object; while (o) { if (o === x.m) return true; o = o.parent; } return false; });
    if (mo) choose(mo.i);
  }
  async function choose(i) {
    if (S.phase !== 'pick' || blocked.has(i)) return;
    S.phase = 'zero'; mine = i; sfx('click'); AB.refresh();
    C.mouths.forEach(mo => { mo.tag.className = 'tn-tag' + (mo.i === i ? ' mine' : ''); mo.tag.querySelector('.tn-mark').textContent = mo.i === i ? '🫵' : ''; });
    setLead(C.mouths[i].m.position.clone().setY(0.3), 0.85);
    await wait(450); if (!alive) return;
    const others = C.mouths.map(m => m.i).filter(k => k !== mine && !blocked.has(k));
    other = mine === prize ? others[rnd(others.length)] : prize;
    const seal = others.filter(k => k !== other).sort(() => Math.random() - 0.5);
    say('😏 زيرو: دعني أساعدك…'); if (window.RADAA_VOICE) RADAA_VOICE.say('دعني أساعدك…');
    for (const k of seal) { await wait(STAGES[S.st].n > 5 ? 170 : 420); if (!alive) return; sealMouth(k); }
    await wait(350); if (!alive) return;
    C.mouths[other].tag.className = 'tn-tag other';
    if (S.showP) { const n = STAGES[S.st].n; C.mouths[mine].tag.querySelector('.tn-mark').textContent = '🫵 1/' + n; C.mouths[other].tag.querySelector('.tn-mark').textContent = (n - 1) + '/' + n; }
    // لافتة الحكواتي: نصف المرات تصدق ونصفها تكذب (إلا مع كاشف الكذب)
    const truth = Math.random() < 0.5; sign = { swap: truth ? other === prize : other !== prize, checked: false };
    showSign();
    $('choice').classList.remove('hidden');
    S.phase = 'decide'; AB.refresh();
  }
  const falling = [];
  function sealMouth(k) {
    const mo = C.mouths[k]; mo.seal.visible = true; sfx('drop', 0.5, 0.7); E.shake(0.15);
    mo.seal.children.forEach((rk, j) => { rk.position.y = rk.userData.y + 12 + j; falling.push({ rk, y: rk.userData.y, v: 0 }); });
    sealM.emissiveIntensity = 0.6;
    mo.tag.className = 'tn-tag sealed'; mo.tag.querySelector('.tn-mark').textContent = '';
  }
  async function decide(swap) {
    if (S.phase !== 'decide') return;
    S.phase = 'reveal'; $('choice').classList.add('hidden'); say(''); sfx('click'); AB.refresh();
    if (swap) {
      C.mouths[mine].tag.className = 'tn-tag'; C.mouths[mine].tag.querySelector('.tn-mark').textContent = '';
      [mine, other] = [other, mine];
      C.mouths[mine].tag.className = 'tn-tag mine'; C.mouths[mine].tag.querySelector('.tn-mark').textContent = '🫵';
    }
    // نمدّ الكابل إلى داخل النفق المختار
    const target = C.mouths[mine].m.position.clone().setY(0.3);
    for (let k = 0; k <= 10; k++) { setLead(target, 0.85 + k * 0.015); await wait(30); }
    if (!alive) return;
    const win = mine === prize;
    (swap ? S.swap : S.stay)[1]++; if (win) (swap ? S.swap : S.stay)[0]++;
    S.spool--;
    // الكشف: النفق النافذ يضيء بنور الفجر، والمسدود ينهار عليه الكابل
    C.mouths[prize].glowM.opacity = 0.9;
    const other2 = swap ? other : other;
    if (!win) C.mouths[mine].seal.visible = true;
    hudUpd();
    if (win) {
      sfx('ok'); banner('🌬️ نفق نافذ! الكابل ماشي', 'good', 1.4);
      await wait(900); if (!alive) return;
      const mp = C.mouths[mine].m.getWorldPosition(new THREE.Vector3());
      const fade = $('fade'); fade.style.background = '#' + (S.done + 1 < TOTAL ? new THREE.Color(place(S.done + 1).lamp) : new THREE.Color(0xbfe4ff)).getHexString(); setTimeout(() => { if (alive) fade.classList.add('on'); }, 620);
      await E.camTo(mp.clone().add(new THREE.Vector3(0, 6, 4)).toArray(), mp.clone().add(new THREE.Vector3(0, 6, -40)).toArray(), 1.0);
      if (!alive) return;
      S.j++; S.done++;
      if (S.j >= STAGES[S.st].j) {
        S.left += S.spool; S.st++; S.j = 0;
        if (S.st >= STAGES.length) { setTimeout(() => alive && $('fade').classList.remove('on'), 300); return finish(); }
        S.spool = STAGES[S.st].spool;
        banner(`✓ المرحلة ${S.st} · بكرة جديدة`, 'good', 1.6);
      }
    } else {
      sfx('err', 0.6); E.shake(0.5); banner('🪨 مسدود! راح منك طول كابل', 'bad', 1.4); zero.glitch();
      await wait(1500); if (!alive) return;
    }
    const need = STAGES[S.st].j - S.j;
    if (S.spool < need) return fail();
    newJunction();
  }
  function fail() {
    S.phase = 'over'; sfx('boom', 0.4); zero.say('بدّلت؟ أم خفت؟ أرقامك تفضحك.');
    const box = h('div', { class: 'center-start' }, h('div', { class: 'brief' },
      h('h2', {}, 'خلص الكابل 🧵'),
      h('p', {}, `بقيت: ${S.stay[0]} من ${S.stay[1]} · غيّرت: ${S.swap[0]} من ${S.swap[1]}`),
      h('p', {}, 'قارن الرقمين... مين بيربح أكتر؟'),
      h('button', { class: 'cta', onclick: () => { box.remove(); S.done -= S.j; S.j = 0; seen = -1; S.spool = STAGES[S.st].spool; newJunction(); } }, '↻ عيد المرحلة')));
    ui.append(box);
  }
  async function finish() {
    S.phase = 'done'; setMusic('calm'); sfx('win');
    ui.querySelector('.tn-stats').classList.add('hidden'); say(''); $('choice').classList.add('hidden'); ui.querySelector('.hud-top').style.visibility = 'hidden';
    banner('الكابل طلع من قلب الجبل!', 'good', 2.5);
    // نعود إلى الخارج: الضوء يصعد على الكابل إلى برج قاسيون
    W.hemi.intensity = saved.hemi; W.moonL.intensity = saved.moon; E.scene.fog.density = saved.fog; E.scene.fog.color.copy(saved.fogC);
    dropChamber(); root.visible = false;
    const T = W.towerTop;
    const base = new THREE.Vector3(T.x - 60, W.H(T.x - 60, T.z + 140), T.z + 140);
    const path = new THREE.CatmullRomCurve3([base, new THREE.Vector3(T.x - 30, W.H(T.x - 30, T.z + 70) + 2, T.z + 70), new THREE.Vector3(T.x, T.y - 62 + 3, T.z + 6), T.clone().add(new THREE.Vector3(0, -20, 2))]);
    const glowLine = new THREE.Mesh(new THREE.TubeGeometry(path, 80, 0.8, 6), cableM); glowLine.geometry.setDrawRange(0, 0); E.scene.add(glowLine);
    outside.push(glowLine);
    E.camTo([T.x + 120, T.y + 30, T.z + 260], [T.x - 20, T.y - 50, T.z + 40], 2.2);
    const total = glowLine.geometry.index.count; let k = 0;
    const grow = dt => { k = Math.min(1, k + dt * 0.4); glowLine.geometry.setDrawRange(0, Math.floor(total * k)); if (k >= 1) E.off(grow); };
    E.on(grow);
    await wait(3200); if (!alive) return;
    // الفوز: الكاميرا تطلع لقمة قاسيون، منارة نور تشتعل فوق البرج، والجبل والمدينة والسما بيضووا (طلب المستخدم 2026-12-21)
    E.camTo([T.x + 60, T.y + 22, T.z + 110], [T.x, T.y - 10, T.z], 2.2);
    await wait(2300); if (!alive) return;
    const beacon = new THREE.Group(); beacon.position.copy(T); E.scene.add(beacon); outside.push(beacon);
    const add = m => (beacon.add(m), m);
    const coreM = new THREE.MeshBasicMaterial({ color: 0xfff1b0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const core = add(new THREE.Mesh(new THREE.SphereGeometry(3.2, 24, 16), coreM));
    const haloM = new THREE.MeshBasicMaterial({ color: 0x9fffc8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const halo = add(new THREE.Mesh(new THREE.SphereGeometry(9, 24, 16), haloM));
    const beamM = new THREE.MeshBasicMaterial({ color: 0xbfffe0, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const beam = add(new THREE.Mesh(new THREE.CylinderGeometry(2.4, 5, 400, 24, 1, true), beamM)); beam.position.y = 200;
    const ringM = new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const ring = add(new THREE.Mesh(new THREE.RingGeometry(0.8, 1.6, 48), ringM)); ring.rotation.x = -Math.PI / 2;
    const pl = add(new THREE.PointLight(0xfff0c0, 0, 700, 1.2));
    sfx('win'); E.shake && E.shake(0.6);
    const lit0 = { m: W.lit.mountain || 0, c: W.lit.city || 0, s: W.lit.sky || 0 };
    let f = 0;
    const burn = (dt, t) => {
      if (!alive) { E.off(burn); return; }
      f += dt;
      const u = Math.min(1, f / 2.6), e = 1 - Math.pow(1 - u, 3);
      coreM.opacity = Math.min(0.9, f * 2); core.scale.setScalar(1 + Math.sin(t * 6) * 0.08);
      haloM.opacity = 0.18 * Math.min(1, f) * (0.8 + Math.sin(t * 3) * 0.2);
      beamM.opacity = 0.3 * e; pl.intensity = 420 * e;
      const r = (f % 1.6) / 1.6; ring.scale.setScalar(1 + r * 120); ringM.opacity = (1 - r) * 0.45 * Math.min(1, f);
      W.setLit('mountain', lit0.m + (1.05 - lit0.m) * e);
      W.setLit('city', lit0.c + (1.05 - lit0.c) * e);
      W.setLit('sky', lit0.s + (0.45 - lit0.s) * e);
    };
    E.on(burn); outside.push({ isFx: true, off: () => E.off(burn) });
    banner('✨ قاسيون ضوّى… ودمشق رجعت تشوف', 'good', 3);
    await wait(1600); if (!alive) return;
    // نرجع لورا لنشوف المدينة كلها عم تضوي تحت المنارة
    E.camTo([T.x - 120, T.y + 30, 240], [T.x, T.y - 40, T.z], 3);
    await wait(4400); if (!alive) return;
    const stars = S.left >= 4 ? 3 : S.left >= 2 ? 2 : 1;
    const pc = a => Math.round(a[0] / a[1] * 100) + '%';
    const nums = (S.stay[1] ? `لما ضلّيت ربحت ${pc(S.stay)}` : 'ما جرّبت تضل ولا مرة') + '، ' + (S.swap[1] ? `ولما غيّرت ربحت ${pc(S.swap)}` : 'وما جرّبت تغيّر ولا مرة');
    complete(stars, `ألياف سيلك لينك عبرت قلب قاسيون. أرقامك: ${nums}.`, '📐 مع 3 أنفاق: إذا ضلّيت بتربح 1 من 3، وإذا غيّرت 2 من 3\nومع 6 أنفاق: إذا غيّرت بتربح 5 من 6');
  }
  const outside = [];

  $('stayBtn').onclick = () => decide(false);
  $('swapBtn').onclick = () => decide(true);
  $('goBtn').onclick = () => { $('startBox').remove(); sfx('click'); setMusic('tense'); newJunction(); };
  const canvas = E.renderer.domElement;
  canvas.addEventListener('pointerdown', onPick);

  function step(dt, t) {
    for (let i = falling.length - 1; i >= 0; i--) {
      const f = falling[i]; f.v += 60 * dt; f.rk.position.y -= f.v * dt;
      if (f.rk.position.y <= f.y) { f.rk.position.y = f.y; falling.splice(i, 1); }
    }
    sealM.emissiveIntensity = Math.max(0.15, sealM.emissiveIntensity - dt * 0.5);
    if (C && C.wound) C.wound.scale.set(1, 0.4 + 0.6 * S.spool / STAGES[Math.min(S.st, STAGES.length - 1)].spool, 0.4 + 0.6 * S.spool / STAGES[Math.min(S.st, STAGES.length - 1)].spool);
    if (C && C.tick) C.tick(t);
    if (C) C.mouths.forEach(mo => { if (mo.glowM.opacity > 0) mo.glowM.opacity = 0.75 + Math.sin(t * 3) * 0.15; });
  }
  E.on(step);
  window.__mission = { S: () => S, choose, decide, finish, prize: () => prize, other: () => other, mine: () => mine };

  return {
    hint() {
      if (S.phase === 'pick' && C) { const mo = C.mouths.find(m => !blocked.has(m.i)); return mo ? mo.tag : null; }
      if (S.phase === 'decide') return $('choice');
      return null;
    },
    onReward(id) {
      if (id === 'circkey') {
        if (S.showP) return { ok: true, text: 'المفتاح يكشف الاحتمالات أصلاً.' };
        S.showP = true; return { ok: true, text: 'مفتاح الدارة يكتب فوق النفقين احتمال أن يحمل كلٌّ منهما الكابل.' };
      }
      if (id === 'navchip') return { ok: false, text: 'الشريحة لا تعمل تحت الصخر: هنا ليست أرضاً مفتوحة.' };
      return null;
    },
    stop() {
      alive = false; AB.remove();
      E.off(step); canvas.removeEventListener('pointerdown', onPick); dropChamber();
      E.scene.remove(root); outside.forEach(o => o.isFx ? o.off() : E.scene.remove(o));
      W.hemi.intensity = saved.hemi; W.moonL.intensity = saved.moon; E.scene.fog.density = saved.fog; E.scene.fog.color.copy(saved.fogC);
      setMusic('calm');
    }
  };
}
