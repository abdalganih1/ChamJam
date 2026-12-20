/* =====================================================================
   «مطبخ الروبوت» — synthesized kitchen sounds (WebAudio, no files)
   ===================================================================== */
const Snd = (function () {
  let ac = null, out = null, on = true, noiseBuf = null;
  function ctx() {
    if (!ac) {
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
      out = ac.createGain(); out.gain.value = .55; out.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 1.2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function tone(f, t, dur, type, vol, f2, delay) {
    const a = ctx(); if (!a || !on) return; const t0 = a.currentTime + (delay || 0);
    const o = a.createOscillator(), g = a.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f, t0);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol || .2, t0 + Math.min(.02, dur / 4)); g.gain.exponentialRampToValueAtTime(.0008, t0 + dur);
    o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + dur + .05);
  }
  function noise(dur, freq, q, vol, type, delay, sweep) {
    const a = ctx(); if (!a || !on) return; const t0 = a.currentTime + (delay || 0);
    const s = a.createBufferSource(); s.buffer = noiseBuf; const f = a.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.setValueAtTime(freq, t0); f.Q.value = q || 1;
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t0 + dur);
    const g = a.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol || .2, t0 + .01); g.gain.exponentialRampToValueAtTime(.0008, t0 + dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(t0, Math.random() * .5); s.stop(t0 + dur + .05);
  }
  const S = {
    tap() { tone(880, 0, .06, 'triangle', .12); },
    place() { tone(520, 0, .08, 'triangle', .22, 380); noise(.05, 2400, 2, .06); },
    remove() { noise(.14, 1800, 1, .12, 'bandpass', 0, 500); },
    pick() { tone(660, 0, .07, 'sine', .14, 990); },
    run() { tone(523, 0, .1, 'triangle', .18); tone(784, 0, .16, 'triangle', .18, null, .08); },
    take() { tone(420, 0, .09, 'sine', .2, 760); },
    wash() { noise(.38, 1400, .7, .16, 'bandpass', 0, 2600); for (let i = 0; i < 3; i++) tone(1200 + Math.random() * 900, 0, .05, 'sine', .07, 2200, .05 + i * .08); },
    chop() { for (let i = 0; i < 3; i++) { noise(.04, 3200, 3, .22, 'bandpass', i * .11); tone(240, 0, .04, 'square', .05, 120, i * .11); } },
    fry() { noise(.7, 5200, .5, .14, 'highpass'); for (let i = 0; i < 6; i++) noise(.03, 7000, 4, .1, 'bandpass', Math.random() * .6); },
    put() { tone(300, 0, .1, 'sine', .25, 180); noise(.05, 900, 1.5, .08); },
    bake() { tone(110, 0, .9, 'sawtooth', .04, 140); noise(.9, 400, .6, .05, 'lowpass'); tone(1568, 0, .25, 'sine', .12, null, .95); tone(2093, 0, .35, 'sine', .1, null, 1.05); },
    serve() { tone(1760, 0, .7, 'sine', .16); tone(2637, 0, .5, 'sine', .07); tone(880, 0, .12, 'triangle', .1, 1320, .08); },
    pour() { noise(.32, 900, 2, .12, 'bandpass', 0, 500); },
    stir() { noise(.3, 2600, 1.2, .1, 'bandpass', 0, 1800); },
    heat() { noise(.35, 300, .5, .12, 'lowpass'); tone(90, 0, .3, 'sine', .08, 120); },
    boil() { for (let i = 0; i < 5; i++) tone(400 + Math.random() * 500, 0, .06, 'sine', .07, 900, i * .07); },
    wait() { tone(1320, 0, .05, 'sine', .07); tone(990, 0, .05, 'sine', .06, null, .3); },
    pass() { tone(600, 0, .12, 'triangle', .14, 900); },
    recv() { tone(900, 0, .12, 'triangle', .14, 600); },
    dm() { tone(150, 0, .35, 'sine', .55, 55); noise(.06, 600, 1, .12, 'lowpass'); },
    tk() { tone(1700, 0, .05, 'square', .07, 900); noise(.05, 3500, 4, .25); },
    sh() { noise(.18, 6500, .8, .22, 'highpass'); },
    rs() { },
    block() { tone(330, 0, .09, 'triangle', .07, 300); },
    claim() { tone(1046, 0, .06, 'sine', .07); },
    happy() { [784, 988, 1175].forEach((f, i) => tone(f, 0, .14, 'triangle', .13, null, i * .07)); },
    wrong() { tone(330, 0, .22, 'sawtooth', .1, 220); tone(262, 0, .35, 'sawtooth', .1, 160, .2); },
    win() { [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => { tone(f, 0, .22, 'triangle', .16, null, i * .1); tone(f / 2, 0, .2, 'sine', .08, null, i * .1); }); },
    star(i) { tone(988 * Math.pow(1.26, i), 0, .3, 'sine', .18); tone(1976 * Math.pow(1.26, i), 0, .25, 'sine', .06); },
    ding() { tone(1568, 0, .4, 'sine', .14); },
    unlock() { [659, 880, 1318].forEach((f, i) => tone(f, 0, .18, 'sine', .14, null, i * .08)); },
  };
  return Object.assign(S, { ctx, set on(v) { on = v; }, get on() { return on; } });
})();
