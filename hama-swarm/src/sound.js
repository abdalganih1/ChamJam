/* «سرب» sounds — all synthesised with WebAudio */
const Sound = {
  ctx: null, on: true, master: null, last: {},
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain(); this.master.gain.value = .55;
      const comp = this.ctx.createDynamicsCompressor(); this.master.connect(comp); comp.connect(this.ctx.destination);
    } catch (e) { this.ctx = null; }
  },
  ok(key, gap) { if (!this.on || !this.ctx) return false; const t = performance.now(); if (key && this.last[key] && t - this.last[key] < (gap || 40)) return false; if (key) this.last[key] = t; return true; },
  tone(f, d, type, vol, slide, delay) {
    const c = this.ctx, t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol || .2, t + .01); g.gain.exponentialRampToValueAtTime(.0008, t + d);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + d + .05);
  },
  noise(d, vol, f, q, delay) {
    const c = this.ctx, t = c.currentTime + (delay || 0), n = Math.floor(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), a = b.getChannelData(0);
    for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = c.createBufferSource(); s.buffer = b; const fl = c.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f || 1200; fl.Q.value = q || 1;
    const g = c.createGain(); g.gain.value = vol || .2; s.connect(fl); fl.connect(g); g.connect(this.master); s.start(t);
  },
  click() { if (this.ok('click', 30)) this.tone(900, .05, 'triangle', .12, 1300); },
  place() { if (this.ok('place', 30)) { this.tone(520, .08, 'triangle', .16, 780); this.tone(1040, .06, 'sine', .07, 0, .03); } },
  remove() { if (this.ok('rm', 30)) this.tone(420, .1, 'triangle', .14, 210); },
  go() { if (this.ok()) { [392, 523, 659].forEach((f, i) => this.tone(f, .16, 'triangle', .12, 0, i * .05)); } },
  stop() { if (this.ok()) this.tone(500, .15, 'triangle', .12, 260); },
  tick() { if (this.ok('tick', 60)) this.tone(1800, .02, 'sine', .025); },
  pick() { if (this.ok('pick', 60)) { this.tone(1320, .12, 'sine', .1, 1760); this.tone(1980, .1, 'sine', .05, 0, .04); } },
  put() { if (this.ok('put', 50)) { this.tone(880, .09, 'square', .05); this.tone(1320, .18, 'triangle', .1, 0, .06); } },
  spray() { if (this.ok('spray', 70)) this.noise(.22, .12, 3200, .7); },
  steam() { if (this.ok('steam', 90)) this.noise(.4, .06, 1800, .5); },
  build() { if (this.ok('build', 60)) { this.tone(140, .2, 'sine', .3, 70); this.noise(.12, .12, 400, .8); } },
  exit() { if (this.ok('exit', 60)) { this.tone(600, .3, 'sine', .1, 1600); this.tone(900, .25, 'triangle', .05, 2200, .05); } },
  fall() { if (this.ok('fall', 80)) this.tone(700, .7, 'sine', .14, 80); },
  bump() { if (this.ok('bump', 120)) this.tone(160, .06, 'triangle', .08, 110); },
  door(open) { if (this.ok('door', 80)) this.tone(open ? 220 : 330, .3, 'sawtooth', .05, open ? 440 : 165); },
  halt() { if (this.ok('halt', 60)) this.tone(660, .12, 'triangle', .08, 990); },
  ignite() { if (this.ok('ign', 150)) this.noise(.3, .07, 600, .6); },
  burn() { if (this.ok('burn', 200)) this.tone(110, .5, 'sawtooth', .06, 60); },
  star(i) { if (this.ok()) this.tone([784, 988, 1175][i] || 1175, .25, 'triangle', .14, 0); },
  win() { if (this.ok()) { [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, .3, 'triangle', .12, 0, i * .09)); this.tone(262, .9, 'sine', .1, 0, .1); } },
  fail() { if (this.ok()) { [392, 330, 262].forEach((f, i) => this.tone(f, .28, 'triangle', .12, 0, i * .12)); } },
  pop() { if (this.ok('pop', 30)) this.tone(700, .07, 'sine', .12, 1400); },
  hint() { if (this.ok()) { this.tone(988, .12, 'sine', .1); this.tone(1319, .18, 'sine', .08, 0, .08); } }
};
function vibrate(p) { try { if (Settings.vib && navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
