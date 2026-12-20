// أدوات مشتركة: الحالة، الشاشات، النافذة، الصوت، المؤقت
const Game = (() => {
  const KEY = 'chamjam-aleppo-v1';
  const fresh = () => ({ done: 0, hasBrass: false, code: '', stars: 0, introSeen: false });
  let state = fresh();
  try { Object.assign(state, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {} };
  const reset = () => { const b = state.hasBrass; state = fresh(); state.hasBrass = b; state.introSeen = true; save(); };

  const $ = id => document.getElementById(id);
  let current = 'intro';
  const screenHooks = {};
  function show(id) {
    // داخل عالم حلب أو الخريطة الموحدة: الرجوع يكون إليهما لا إلى خريطة المهمات القديمة
    if (id === 'map' && window.__leaveMissions && window.__leaveMissions()) return;
    if (screenHooks[current] && screenHooks[current].leave) screenHooks[current].leave();
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id));
    current = id;
    window.scrollTo(0, 0);
    if (screenHooks[id] && screenHooks[id].enter) screenHooks[id].enter();
  }
  const on = (id, hooks) => { screenHooks[id] = hooks; };

  // نافذة
  let modalCb = null;
  function modal(title, html, btn = 'متابعة', cb = null) {
    $('modalTitle').textContent = title;
    $('modalBody').innerHTML = html;
    $('modalBtn').textContent = btn;
    modalCb = cb;
    $('modal').hidden = false;
    $('modalBtn').focus();
  }
  document.addEventListener('DOMContentLoaded', () => {
    $('modalBtn').addEventListener('click', () => {
      $('modal').hidden = true;
      const c = modalCb; modalCb = null; if (c) c();
    });
  });

  // صوت بسيط بـ WebAudio
  let ac = null;
  function audio() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function tone(freq, dur = .15, type = 'sine', vol = .15, when = 0) {
    const a = audio(); if (!a) return;
    const t = a.currentTime + when, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + .02);
  }
  function drum(kind) { // دُم أو تك
    if (kind === 'D') { tone(90, .22, 'sine', .45); tone(60, .25, 'triangle', .3); }
    else tone(520, .06, 'square', .08);
  }
  // لحن قصير على مقام الحجاز
  function melody(notes = [0, 1, 4, 5, 7, 5, 4, 1, 0], step = .22) {
    const hijaz = [293.7, 311.1, 370, 392, 440, 466.2, 523.3, 587.3];
    notes.forEach((n, i) => tone(hijaz[n % 8], step * 1.6, 'triangle', .12, i * step));
  }
  // أصوات حزمة المشروع (Kenney, CC0) في assets/audio، والمركّب الصوتي احتياطاً
  // إن تعذّر ملف الصوت (غير موجود أو محجوب) يُعزف البديل المركّب
  const SFX = {}, bad = {}, sfx = (name, vol = .6, alt = null) => {
    if (bad[name]) { if (alt) alt(); return; }
    try {
      const a = (SFX[name] = SFX[name] || new Audio('assets/audio/' + name + '.ogg')).cloneNode(); a.volume = vol;
      const fb = () => { if (!bad[name]) { bad[name] = 1; if (alt) alt(); } };
      a.onerror = fb; const p = a.play(); if (p) p.catch(e => { if (e && e.name !== 'NotAllowedError') fb(); });
    } catch (e) { if (alt) alt(); }
  };
  const fail = () => sfx('error_004', .6, () => { tone(180, .3, 'sawtooth', .12); tone(120, .5, 'sawtooth', .1, .15); });
  const ok = () => sfx('confirmation_002', .6, () => { tone(660, .1); tone(880, .15, 'sine', .15, .1); });

  // مؤقت يعتمد على الوقت الحقيقي
  function countdown(total, onTick, onEnd) {
    let left = total, last = performance.now(), raf = 0, paused = false, stopped = false;
    function loop(now) {
      if (stopped) return;
      const dt = (now - last) / 1000; last = now;
      if (!paused) { left -= dt; onTick(Math.max(0, left), total); if (left <= 0) { stopped = true; onEnd(); return; } }
      raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);
    return {
      stop() { stopped = true; cancelAnimationFrame(raf); },
      pause(p) { paused = p; last = performance.now(); },
      add(s) { left = Math.min(total, left + s); },
      get left() { return left; }
    };
  }
  function bar(el, frac) {
    el.style.width = (Math.max(0, Math.min(1, frac)) * 100) + '%';
    el.classList.toggle('low', frac < .25);
  }
  // لوحة رسم بدقة الشاشة
  function fitCanvas(cv) {
    const r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
    const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0);
    return { c, w: r.width, h: r.height };
  }
  function complete(n, title, html) {
    state.cleared = Array.from(new Set([...(state.cleared || []), n - 1]));
    if (state.done < n) state.done = n;
    save();
    sfx('sfx_success_chime_jingle', .7); setTimeout(melody, 900);
    // داخل خريطة اللعبة (iframe): الرجوع إليها مع النجوم، كما في ألعاب إدلب
    const embedded = window.parent && window.parent !== window;
    const stars = n === 4 ? (state.stars || 3) : 3;
    modal(title, html, embedded ? 'العودة إلى خريطة اللعبة' : 'العودة إلى الخريطة', () => {
      if (embedded) { try { window.parent.postMessage({ type: 'radaa:done', stars, game: 'aleppo', mission: n }, '*'); } catch (e) {} }
      show('map');
    });
  }

  return { get state() { return state; }, save, reset, $, show, on, modal, sfx, tone, drum, melody, fail, ok, countdown, bar, fitCanvas, complete };
})();
