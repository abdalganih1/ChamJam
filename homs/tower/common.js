// shared helpers: sound, stars storage, overlays, map integration
// copied from the logic-games thread (branch claude/project-thread-meish4, logic/common.js); governorate and back target changed for Homs
const R = (() => {
  let ac;
  const ctx = () => (ac ||= new (window.AudioContext || window.webkitAudioContext)());
  function tone(f, d = .12, type = 'sine', v = .15, slide = 0) {
    try {
      const c = ctx(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
      o.type = type; o.frequency.setValueAtTime(f, t);
      if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + d);
      g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + .02);
    } catch (e) {}
  }
  function noise(d = .3, v = .2) {
    try {
      const c = ctx(), b = c.createBuffer(1, c.sampleRate * d, c.sampleRate), a = b.getChannelData(0);
      for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / a.length);
      const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; g.gain.value = v;
      s.connect(g).connect(c.destination); s.start();
    } catch (e) {}
  }
  const sfx = {
    tap: () => tone(520, .06, 'triangle', .1),
    good: () => { tone(660, .1); setTimeout(() => tone(880, .14), 90); },
    win: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, .2, 'triangle', .14), i * 110)),
    bad: () => tone(200, .3, 'sawtooth', .12, -120),
    zap: () => { noise(.25, .25); tone(90, .3, 'square', .08, -40); },
    door: () => tone(140, .25, 'triangle', .14, 60),
    tick: () => tone(1200, .03, 'square', .04),
  };
  // تسجيلات حقيقية فوق الأصوات المركّبة (radaa-audio.js)
  if (self.RADAA_SFX) RADAA_SFX.map(sfx, { tap: ['light', { vol: .7 }], good: ['ok', { vol: .55 }], bad: ['bad', { vol: .7 }], zap: ['spark', { vol: .7 }], door: ['gate', { vol: .7 }], win: ['done', { vol: .6, keep: 1 }] });
  function save(key, lv, stars) {
    const d = JSON.parse(localStorage.getItem(key) || '{}');
    d[lv] = Math.max(d[lv] || 0, stars); localStorage.setItem(key, JSON.stringify(d));
  }
  const load = key => JSON.parse(localStorage.getItem(key) || '{}');
  function starsHTML(n) { return [0, 1, 2].map(i => `<span class="${i < n ? '' : 'off'}">★</span>`).join(''); }
  function overlay(id, html) {
    let o = document.getElementById(id);
    if (!o) { o = document.createElement('div'); o.id = id; o.className = 'overlay'; document.body.appendChild(o); }
    o.innerHTML = `<div class="card">${html}</div>`; o.classList.add('on'); return o;
  }
  function close(id) { const o = document.getElementById(id); if (o) o.classList.remove('on'); }
  let tt;
  function toast(msg, ms = 1400) {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), ms);
  }
  function shake(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
  const embedded = window.parent !== window;
  function done(game, stars) { if (embedded) parent.postMessage({ type: 'radaa:done', stars, mission: game, governorate: 'homs' }, '*'); }
  function back() {
    if (embedded) parent.postMessage({ type: 'radaa:back' }, '*');
    else location.href = '../world.html';
  }
  const rand = n => Math.floor(Math.random() * n);
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  return { sfx, save, load, starsHTML, overlay, close, toast, shake, done, back, rand, shuffle, wait };
})();
