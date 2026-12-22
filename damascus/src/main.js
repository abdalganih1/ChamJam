import './style.css';
import * as THREE from 'three';
import { createEngine } from './engine.js';
import { buildWorld } from './world.js';
import { h } from './ui.js';
import * as ST from './state.js';
import { initAudio, sfx, toggleMute } from './audio.js';
import { startTunnels } from './tunnels.js';
import { startGates } from './binary.js'; // الأبواب السبعة = أبواب الأرقام
import { rewardArt } from './rewardArt.js';
import { startPuzzle } from './puzzle.js'; // الأموي = لوحة بردى (إعادة تركيب)
import { idleHint, fitCards } from './radaa.js';

const E = createEngine(document.getElementById('game'));
const W = buildWorld(E);
const UI = document.getElementById('ui');
const START = { tunnels: startTunnels, gates: startGates, umayyad: startPuzzle };
let mission = null, hubTick = null;

// ---------- شريط علوي ----------
const top = h('div', { class: 'topbar' },
  h('div', { class: 'brand' }, h('b', {}, 'ردع الظلام'), h('span', { id: 'status' })),
  h('div', { class: 'tb-btns' },
    h('button', { id: 'invBtn', title: 'الحقيبة' }, '🎒'),
    h('button', { id: 'muteBtn', title: 'الصوت' }, '🔊'),
    h('button', { id: 'mapBtn', class: 'hidden', title: 'الخريطة' }, '🗺️')));
const layer = h('div', { class: 'layer' });
const drawer = h('div', { class: 'drawer hidden' });
UI.append(layer, top, drawer);
const $ = id => UI.querySelector('#' + id);
$('muteBtn').onclick = () => { $('muteBtn').textContent = toggleMute() ? '🔇' : '🔊'; };
$('mapBtn').onclick = () => hub();
$('invBtn').onclick = () => toggleInv();
document.addEventListener('pointerdown', () => initAudio(), { once: true });
fitCards(UI);
// تلميح الجمود: زر ظاهر في بطاقة (ابدأ/التالي/الفوز) ← تلميح المهمة نفسها ← العلامة الحمراء في الخريطة
const visible = el => el && el.offsetParent !== null && !el.closest('.hidden');
idleHint(() => {
  const btn = [...UI.querySelectorAll('.story-card .cta, .center-start .cta')].find(visible);
  if (btn) return btn;
  if (mission) return mission.hint ? mission.hint() : null;
  const pin = UI.querySelector('.pin.open .pin-dot'); return visible(pin) ? pin : null;
});

function status() {
  const all = ST.allDone();
  $('status').innerHTML = `<i class="dot ${all ? 'g' : 'r'}"></i>دمشق · ${ST.MISSIONS.filter(m => ST.isDone(m.id)).length}/${ST.MISSIONS.length}`;
}

// ---------- الحقيبة ----------
function toggleInv(force) {
  const open = force != null ? force : drawer.classList.contains('hidden');
  drawer.classList.toggle('hidden', !open);
  if (!open) return;
  drawer.innerHTML = '';
  const out = h('div', { class: 'inv-msg hidden' });
  drawer.append(h('div', { class: 'drawer-head' }, h('b', {}, '🎒 حقيبة المكافآت'), h('button', { onclick: () => toggleInv(false) }, '✕')),
    out,
    h('div', { class: 'inv' }, ST.state.inventory.map(id => {
      const r = ST.REWARDS[id];
      return h('div', { class: 'item' }, h('b', {}, r.name), h('div', { class: 'desc' }, '«' + r.desc + '»'),
        mission ? h('button', {
          onclick: () => {
            const res = mission.onReward ? mission.onReward(id) : null;
            out.className = 'inv-msg ' + (res && res.ok ? 'ok' : 'bad');
            out.innerHTML = `<b>${r.name}:</b> ` + (res ? res.text : 'ما صار شي هون. يمكن تلزمك بمكان تاني.');
            sfx(res && res.ok ? 'ok' : 'err', 0.5);
          }
        }, 'استعملها هون') : null);
    })));
}

// ---------- حالة الإضاءة في الخريطة ----------
function applyHubLighting() {
  const d = ST.isDone;
  E.bloom.strength = 0.42; E.bloom.threshold = 0.86;
  W.setLit('hejaz', ST.allDone() ? 1 : 0.1); W.setGates(d('gates')); W.setTunnel(d('tunnels'));
  W.setLit('umayyad', d('umayyad') ? 1 : 0.1); // لوحة بردى تضيء الأموي
  W.umayyad.beam.material.opacity = d('umayyad') ? 0.45 : 0;
  W.setLit('mountain', ST.allDone() ? 1.05 : ST.state.done.length * 0.15);
  W.setLit('city', ST.allDone() ? 1.05 : ST.state.done.length * 0.3);
  W.setLit('sky', ST.allDone() ? 0.75 : 0);
}

// ---------- الخريطة (هب) ----------
const SPOTS = { umayyad: () => new THREE.Vector3(0, 72, -60), gates: () => W.gatePin.clone(), tunnels: () => W.tunnelPin.clone() };

// نختار مسافة الكاميرا بحيث تقع العلامات الثلاث داخل الشاشة مهما كان حجمها أو اتجاهها
function hubCamera(cardH = 140) {
  const { THREE, camera, dom } = E;
  const w = dom.clientWidth || innerWidth, hh = dom.clientHeight || innerHeight, portrait = w < hh;
  const pts = ST.MISSIONS.map(m => SPOTS[m.id]());
  const look = new THREE.Vector3(); pts.forEach(p => look.add(p)); look.divideScalar(pts.length); look.y = 20;
  const dirs = portrait ? [[15, 260, 760]] : [[30, 150, 500]];
  const cam = camera.clone(); cam.clearViewOffset(); cam.aspect = w / hh; cam.fov = portrait ? 68 : w / hh > 1.9 ? 58 : 50; cam.updateProjectionMatrix();
  // المساحة المتاحة بين الشريط العلوي وبطاقة الأسفل (بإحداثيات NDC من -1 إلى 1)
  const yTop = 1 - 2 * (72 / hh), yBot = -1 + 2 * (Math.max(hh <= 560 ? 90 : 140, cardH + 64) / hh), xMax = 1 - 2 * ((ST.allDone() && hh <= 560 && w > hh ? 72 + w * 0.14 : 72) / w);
  const bbox = () => { cam.updateMatrixWorld(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9, behind = false;
    pts.forEach(p => { const q = p.clone().project(cam); if (q.z > 1) behind = true; x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); });
    return { x0, x1, y0, y1, behind }; };
  let best = null;
  for (const dv of dirs) {
    const dir = new THREE.Vector3(...dv).normalize();
    for (let d = 440; d <= 2400; d += 30) {
      const lk = look.clone(), pos = lk.clone().addScaledVector(dir, d);
      cam.position.copy(pos); cam.lookAt(lk);
      const bb = bbox();
      const fits = !bb.behind && (bb.x1 - bb.x0) <= 2 * xMax && (bb.y1 - bb.y0) <= (yTop - yBot);
      if (fits || d + 30 > 2400) {
        // نحرّك الكاميرا والهدف معاً حتى تتوسط العلامات المساحة المتاحة
        const halfH = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * d, halfW = halfH * cam.aspect;
        const right = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
        for (let k = 0; k < 4; k++) {
          const b2 = bbox();
          const dx = (b2.x0 + b2.x1) / 2, dy = (b2.y0 + b2.y1) / 2 - (yTop + yBot) / 2;
          const sh = right.clone().multiplyScalar(dx * halfW).addScaledVector(up, dy * halfH);
          pos.add(sh); lk.add(sh); cam.position.copy(pos); cam.lookAt(lk);
        }
        if (!best || d < best.d) best = { d, pos, lk };
        break;
      }
    }
  }
  const pos = best.pos, lookAt = best.lk;
  return [pos.toArray(), lookAt.toArray()];
}

// بالعرض القصير: البطاقة عالجنب، فمنزيح المشهد عنها
function sideShift(k) { const w = E.dom.clientWidth, hh = E.dom.clientHeight; if (k && w > hh && hh <= 560) E.camera.setViewOffset(w, hh, w * k, 0, w, hh); else E.camera.clearViewOffset(); }

function hub() {
  if (updatePending) { location.reload(); return; }
  ST.syncFromMap();
  stopMission(); status(); applyHubLighting();
  $('mapBtn').classList.add('hidden');
  layer.innerHTML = '';
  // المهمة التالية: تلمع وعليها سهم، والكاميرا تقترب منها ثم تعرض الكل
  const nextId = (ST.MISSIONS.find(m => !ST.isDone(m.id) && ST.isOpen(m.id)) || {}).id;
  const pins = ST.MISSIONS.map((m, i) => {
    const st = ST.isDone(m.id) ? 'done' : ST.isOpen(m.id) ? 'open' : 'locked';
    const pin = h('button', { class: 'pin ' + st + (m.id === nextId ? ' next' : ''), onclick: () => st === 'locked' ? toast(`🔒 ${m.place} مسكّرة. الألعاب بالترتيب: ابدأ بالعلامة الحمرا.`) : openMission(m.id) },
      h('span', { class: 'pin-dot' }, st === 'done' ? '✓' : st === 'locked' ? '🔒' : String(i + 1)),
      h('span', { class: 'pin-lbl' }, m.place, ST.starsOf(m.id) ? h('em', {}, ' ' + '★'.repeat(ST.starsOf(m.id))) : null));
    layer.append(pin); return [pin, SPOTS[m.id]()];
  });
  const card = ST.allDone()
    // شاشة التحرير متل حلب (المستخدم 2026-12-21): العالم كله بعلامات ✓، وتحته بطاقة صغيرة: سطر + «التالي» + «العب من جديد»
    ? h('div', { class: 'hub-card good lib' }, h('h3', {}, '🟢 دمشق خضرا'), h('p', {}, 'عقلك رجّع الضو لسوريا كلها'),
      h('div', { class: 'lib-btns' },
        h('button', { class: 'cta green', onclick: () => { sfx('click'); if (EMBED) backToMap(); else location.href = '../../'; } }, 'التالي'),
        // المستخدم 2026-12-21: دايماً زر يرجعني ألعب بنفس المدينة
        h('button', { class: 'cta ghost replay', onclick: () => { card.remove(); sfx('click'); toast('↺ اختار أي علامة وارجع العبها'); } }, '↺ العب دمشق من جديد')))
    : h('div', { class: 'hub-card' }, h('p', {}, 'ابدأ بالعلامة الحمرا'));
  layer.append(card);
  if (ST.allDone() && window.RADAA_SFX) window.RADAA_SFX.liberate('damascus');
  sideShift(ST.allDone() ? -0.12 : 0);
  // الكاميرا بعد ما تنوجد البطاقة، بارتفاعها الحقيقي (مراجعة اللمس DI-02)
  const [cp, cl] = hubCamera(ST.allDone() && innerHeight <= 560 && innerWidth > innerHeight ? 0 : card.offsetHeight);
  const nx = ST.MISSIONS.find(m => !ST.isDone(m.id) && ST.isOpen(m.id));
  if (nx) {
    const p = SPOTS[nx.id](), v = new THREE.Vector3(...cp).sub(new THREE.Vector3(...cl)).multiplyScalar(0.45);
    E.camTo(p.clone().add(v).toArray(), p.toArray(), 1.6).then(() => E.camTo(cp, cl, 1.4));
  } else E.camTo(cp, cl, 2.5);
  let flipT = 0;
  hubTick = dt => {
    pins.forEach(([el, p]) => { const s = E.project(p); el.style.transform = `translate(${s.x}px, ${s.y}px)`; el.style.display = s.behind ? 'none' : ''; });
    // إذا اسمين علامتين تراكبوا، اسم التانية بيطلع فوق نقطتها (مراجعة اللمس: ما في اسم يغطّي اسم)
    if ((flipT += dt || 0.016) < 0.3) return; flipT = 0;
    pins.forEach(([el]) => el.classList.remove('flip'));
    const X = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const L = pins.map(([el]) => el.querySelector('.pin-lbl').getBoundingClientRect());
    const D = pins.map(([el]) => el.querySelector('.pin-dot').getBoundingClientRect());
    // الاسم ما لازم يغطّي اسم تاني ولا نقطة علامة تانية (وإلا اللمس بيفتح مهمة غلط)
    for (let i = 0; i < L.length; i++) for (let j = 0; j < L.length; j++) if (j !== i && ((j < i && X(L[i], L[j])) || X(L[i], D[j]))) { pins[i][0].classList.add('flip'); break; }
  };
  E.on(hubTick);
}
function toast(t) { const el = h('div', { class: 'toast' }, t); layer.append(el); setTimeout(() => el.remove(), 2600); }

function stopMission() {
  if (hubTick) { E.off(hubTick); hubTick = null; }
  if (mission) { mission.stop(); mission = null; }
  toggleInv(false);
}

function openMission(id) {
  stopMission(); E.camera.clearViewOffset(); E.bloom.strength = 0.95; E.bloom.threshold = 0.72; layer.innerHTML = ''; sfx('click');
  if (!EMBED) $('mapBtn').classList.remove('hidden'); // داخل خريطة سوريا يكفي ↩ سوريا
  const m = ST.MISSIONS.find(x => x.id === id);
  const hud = h('div', { class: 'mission-layer' });
  layer.append(hud);
  mission = START[id]({
    E, W, hud,
    complete(stars, text, fact) {
      const first = ST.complete(id, stars); status();
      const r = ST.REWARDS[m.reward];
      const box = h('div', { class: 'win-card' },
        h('div', { class: 'win-title' }, 'خلّصت اللعبة'),
        h('div', { class: 'stars' }, '★'.repeat(stars) + '☆'.repeat(3 - stars)),
        h('p', { class: 'win-text' }, text),
        fact ? h('p', { class: 'win-fact' }, fact) : null,
        first ? (() => { const art = h('div', { class: 'reward-art' }); art.innerHTML = rewardArt(m.reward); return h('div', { class: 'reward has-art' }, art, h('div', { class: 'reward-txt' }, h('small', {}, '🎁 مكافأة جديدة'), h('b', {}, r.name), h('span', {}, '«' + r.desc + '»'))); })() : null,
        h('button', { class: 'cta green', onclick: () => deepLink && EMBED && !ST.allDone() ? backToMap() : hub() }, deepLink && EMBED && !ST.allDone() ? 'ارجع لخريطة سوريا' : ST.allDone() ? 'شوف دمشق' : 'على خريطة دمشق'));
      // تكامل مع خريطة اللعبة الأساسية: نبلغ الصفحة الأم بانتهاء المهمة
      notifyDone(id, stars);
      hud.append(h('div', { class: 'center-start' }, box));
    }
  });
}


// ---------- تحديث تلقائي: إذا نزلت نسخة جديدة نعيد التحميل وحدنا ----------
// نقرأ الصفحة نفسها بلا كاش ونقارن اسم ملف السكربت المبني (يتغير مع كل بناء).
let updatePending = false;
const myScript = (document.querySelector('script[type="module"][src]') || {}).src || '';
async function checkUpdate() {
  if (!/assets\/index-/.test(myScript)) return; // وضع التطوير
  try {
    const r = await fetch(location.href.split('#')[0], { cache: 'no-store' });
    if (!r.ok) return;
    const m = (await r.text()).match(/assets\/index-[\w-]+\.js/);
    if (m && !myScript.includes(m[0])) { updatePending = true; if (!mission) location.reload(); }
  } catch (e) {}
}
setInterval(checkUpdate, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkUpdate(); });

// ---------- التكامل مع خريطة اللعبة ----------
// الرابط #m1 / #m2 / #m3 يفتح مهمة معيّنة مباشرة. عند الانتهاء نرسل للصفحة الأم:
// parent.postMessage({ type: 'radaa:done', stars, mission, governorate: 'damascus' }, '*')
const HASH_MAP = { m2: 'umayyad', m4: 'tunnels', m5: 'gates' };
let deepLink = HASH_MAP[(location.hash || '').slice(1)] || null;
// الصفحة مضمّنة داخل خريطة اللعبة (iframe)، مع رابط مهمة أو بدونه
const EMBED = window.parent !== window;
function notifyDone(id, stars) {
  if (!EMBED) return;
  // في وضع المهمة الواحدة نرسل بعد كل مهمة، وإلا بعد إنهاء مهام دمشق الثلاث
  {
    const st = stars;
    try { window.parent.postMessage({ type: 'radaa:done', stars: Math.max(1, Math.min(3, st)), mission: id, governorate: 'damascus' }, '*'); } catch (e) {}
  }
}
function backToMap() {
  if (EMBED) { try { window.parent.postMessage({ type: 'radaa:back', governorate: 'damascus' }, '*'); } catch (e) {} }
  else hub();
}
if (EMBED) {
  const b = h('button', { id: 'syriaBtn', title: 'خريطة سوريا', onclick: () => { stopMission(); backToMap(); } }, '↩ سوريا');
  UI.querySelector('.tb-btns').append(b);
}

// ---------- القصة ----------
function story() {
  stopMission(); layer.innerHTML = ''; applyHubLighting();
  E.camera.position.set(-330, 190, 520); E.target.set(0, 40, -200);
  E.camTo([40, 88, 300], [6, 62, -200], 6); sideShift(0.2); // البطاقة عاليمين والأموي وقاسيون عاليسار
  // المستخدم 2026-12-21: القصة العامة (2034/2044) ما تنعاد بكل محافظة. مقدمة الخريطة بتحكيها؛ إذا انشافت (radaa.introSeen)
  // منحكي بس فصل دمشق، الفصل الأخير.
  let introSeen = false; try { introSeen = localStorage.getItem('radaa.introSeen') === '1'; } catch (e) {}
  const general = [
    ['2034', 'زيرو، فيروس عمله ذكاء اصطناعي، طفّى «سيلك لينك» وكل جهاز.'],
    ['2044', 'عشر سنين والآلات عم تفكّر عن الناس، والناس نسيت كيف بتفكّر. إلا إنت: عقل بشري لسا شغّال.']
  ];
  const lines = [
    ...(introSeen ? [] : general),
    ['دمشق', 'آخر محطة. من إدلب لحمص رجع الضو، وخيط سيلك لينك صار ناطرك هون ليكمل.'],
    ['قاسيون', 'زيرو مستخبّي بقلب الجبل وحاسس إنك جاي. لوحة بردى بالأموي، الأبواب السبعة، وآخر شي الأنفاق.']
  ];
  if (!introSeen) try { localStorage.setItem('radaa.introSeen', '1'); } catch (e) {}
  let i = 0;
  const title = h('div', { class: 'story-title' }), text = h('p', {}), next = h('button', { class: 'cta' }, 'التالي');
  const card = h('div', { class: 'story-card' }, title, text, next, h('button', { class: 'skip', onclick: go }, 'تخطّى'));
  layer.append(card);
  function show() { title.textContent = lines[i][0]; text.textContent = lines[i][1]; next.textContent = i < lines.length - 1 ? 'التالي' : 'شغّل عقلك'; card.classList.remove('in'); void card.offsetWidth; card.classList.add('in'); }
  function go() { ST.state.seenStory = true; ST.save(); hub(); }
  next.onclick = () => { sfx('click'); if (++i >= lines.length) go(); else show(); };
  show();
}

status();
if (deepLink) { ST.state.seenStory = true; applyHubLighting(); openMission(deepLink); }
else ST.state.seenStory ? hub() : story();
// وضع الفريق كمان: الخريطة بتعيد كتابة radaa.map.v1 لما يربح زميل، فمنعيد رسم خريطة دمشق
window.addEventListener('storage', e => { if (e.key === 'radaa.map.v1' && !mission && hubTick) { ST.syncFromMap(); hub(); } });
window.addEventListener('radaa:orient', () => { if (!mission && hubTick) hub(); });
window.addEventListener('hashchange', () => { const m = HASH_MAP[location.hash.slice(1)]; if (m) { deepLink = m; openMission(m); } });
// زر إعادة البدء المخفي في الحقيبة
window.__radaa = { reset: () => { ST.reset(); location.reload(); }, E, W, ST };
