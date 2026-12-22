// ===== synthesized sounds (WebAudio) =====
const SND = (function () {
  let ac = null, master = null, on = true;
  function ctx() {
    if (!ac) {
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination); } catch (e) { ac = null; }
    }
    if (ac && ac.state === 'suspended') ac.resume();
    return ac;
  }
  function tone(f, d, type, vol, slide, delay) {
    if (!on) return; const a = ctx(); if (!a) return;
    const t = a.currentTime + (delay || 0), o = a.createOscillator(), g = a.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + d + 0.02);
  }
  function noise(d, vol, hp, delay) {
    if (!on) return; const a = ctx(); if (!a) return;
    const t = a.currentTime + (delay || 0), n = Math.floor(a.sampleRate * d), buf = a.createBuffer(1, n, a.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = buf; f.type = 'highpass'; f.frequency.value = hp || 2000; g.gain.value = vol || 0.15;
    s.connect(f); f.connect(g); g.connect(master); s.start(t);
  }
  const S = {
    set on(v) { on = v; }, get on() { return on; },
    unlock() { ctx(); },
    tap() { tone(880, 0.05, 'triangle', 0.08); },
    on1() { tone(520, 0.09, 'square', 0.06, 1040); tone(1560, 0.06, 'sine', 0.05, 0, 0.04); },
    off0() { tone(600, 0.1, 'square', 0.05, 260); },
    place() { tone(180, 0.12, 'sine', 0.25, 90); noise(0.05, 0.08, 3000); },
    pick() { tone(400, 0.06, 'triangle', 0.08, 700); },
    zap() { noise(0.09, 0.12, 4000); tone(1200, 0.12, 'sawtooth', 0.05, 2400); tone(2400, 0.08, 'sine', 0.05, 0, 0.05); },
    cut() { tone(700, 0.14, 'sawtooth', 0.05, 160); },
    del() { tone(300, 0.18, 'triangle', 0.12, 80); noise(0.12, 0.05, 800); },
    bad() { tone(160, 0.22, 'square', 0.08, 110); },
    tick(i) { tone(660 + i * 40, 0.07, 'triangle', 0.08); },
    rowOk(i) { tone(740 + i * 55, 0.1, 'sine', 0.12); tone(1480 + i * 110, 0.08, 'sine', 0.04, 0, 0.03); },
    rowBad() { tone(220, 0.25, 'sawtooth', 0.07, 140); },
    win() { [523, 659, 784, 1046, 1318].forEach((f, i) => { tone(f, 0.35, 'triangle', 0.13, 0, i * 0.09); tone(f * 2, 0.25, 'sine', 0.04, 0, i * 0.09 + 0.02); }); noise(0.6, 0.04, 6000, 0.45); },
    star(i) { tone(988 + i * 330, 0.3, 'sine', 0.14); tone(1976 + i * 660, 0.2, 'sine', 0.05, 0, 0.05); },
    unlockS() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.5, 'sine', 0.1, 0, i * 0.07)); },
    clock() { tone(1800, 0.03, 'square', 0.05); tone(1200, 0.04, 'square', 0.04, 0, 0.06); },
    light() { [880, 1108, 1318, 1760].forEach((f, i) => tone(f, 0.6, 'sine', 0.06, 0, i * 0.12)); },
    whoosh() { noise(0.4, 0.06, 900); tone(200, 0.4, 'sine', 0.05, 600); }
  };
  // تسجيلات حقيقية فوق الأصوات المركّبة (radaa-audio.js)؛ سلّم النغمات بيضل
  if (self.RADAA_SFX) RADAA_SFX.map(S, { tap: ['tap', { vol: 0.55 }], on1: ['light', { vol: 0.75 }], off0: ['light', { vol: 0.6, rate: 0.85 }], place: ['drop', { vol: 0.75 }], pick: ['pick', { vol: 0.6 }], zap: ['zap', { vol: 0.5 }], cut: ['rip', { vol: 0.35, rate: 1.5 }], del: ['pick', { vol: 0.6, rate: 0.8 }], bad: ['bad', { vol: 0.7 }], rowBad: ['bad', { vol: 0.6 }], win: ['done', { vol: 0.55, keep: 1 }] }, () => on);
  return S;
})();
function vib(p) { try { if (Game && Game.set && Game.set.vib && navigator.vibrate) navigator.vibrate(p); } catch (e) { } }
