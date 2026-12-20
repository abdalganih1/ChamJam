/* ===== storage, settings, synthesized workshop sounds ===== */
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
var store = {
  get: function (k, d) { try { var v = localStorage.getItem('idlib.press2.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: function (k, v) { try { localStorage.setItem('idlib.press2.' + k, JSON.stringify(v)); } catch (e) {} },
  del: function (k) { try { localStorage.removeItem('idlib.press2.' + k); } catch (e) {} }
};
var Settings = Object.assign({ snd: true, vib: true, perf: false, vals: true, open: false }, store.get('settings', {}));
function saveSettings() { store.set('settings', Settings); }
var AR = '٠١٢٣٤٥٦٧٨٩';
function toAr(n) { return String(n).replace(/\d/g, function (d) { return AR[d]; }).replace(/\./g, '٫'); }
function fmt(v, d) { var x = Math.abs(v) >= 100 || d === 0 ? Math.round(v) : Math.round(v * 10) / 10; return String(x); }
function vibrate(p) { try { if (Settings.vib && navigator.vibrate) navigator.vibrate(p); } catch (e) {} }

var Sound = {
  ctx: null, master: null, motG: null, motO: null, motF: null, tickT: 0,
  init: function () {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      var C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      this.ctx = new C(); this.master = this.ctx.createGain(); this.master.gain.value = 0.55;
      var comp = this.ctx.createDynamicsCompressor(); this.master.connect(comp); comp.connect(this.ctx.destination);
      // electric motor whine: sawtooth + sub through a lowpass, pitch follows motor rpm
      var o = this.ctx.createOscillator(), o2 = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = 60; o2.type = 'square'; o2.frequency.value = 30;
      f.type = 'lowpass'; f.frequency.value = 400; f.Q.value = 4; g.gain.value = 0;
      var g2 = this.ctx.createGain(); g2.gain.value = 0.3; o2.connect(g2); g2.connect(f);
      o.connect(f); f.connect(g); g.connect(this.master); o.start(); o2.start();
      this.motG = g; this.motO = [o, o2]; this.motF = f;
    } catch (e) { this.ctx = null; }
  },
  ok: function () { return Settings.snd && this.ctx && this.ctx.state === 'running'; },
  tone: function (f, d, type, v, o) {
    if (!this.ok()) return; o = o || {};
    var c = this.ctx, t = c.currentTime + (o.at || 0), g = c.createGain(), os = c.createOscillator();
    os.type = type || 'sine'; os.frequency.setValueAtTime(f, t); if (o.to) os.frequency.exponentialRampToValueAtTime(o.to, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v || 0.1, t + Math.min(0.012, d / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    os.connect(g); g.connect(this.master); os.start(t); os.stop(t + d + 0.02);
  },
  noise: function (d, freq, v, o) {
    if (!this.ok()) return; o = o || {};
    var c = this.ctx, t = c.currentTime + (o.at || 0), n = Math.floor(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), ch = b.getChannelData(0);
    for (var i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, o.decay || 1);
    var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(freq, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + d); f.Q.value = o.q || 1;
    g.gain.setValueAtTime(v || 0.1, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t);
  },
  motor: function (rpm, strain) {
    if (!this.motG) return; var c = this.ctx, t = c.currentTime, a = Math.abs(rpm);
    var on = Settings.snd && a > 0.5;
    this.motG.gain.setTargetAtTime(on ? Math.min(0.045, 0.012 + a / 9000) * (1 + strain) : 0, t, 0.08);
    var f = 40 + Math.sqrt(a) * 9 - strain * 12;
    this.motO[0].frequency.setTargetAtTime(Math.max(30, f), t, 0.1); this.motO[1].frequency.setTargetAtTime(Math.max(15, f / 2), t, 0.1);
    this.motF.frequency.setTargetAtTime(250 + a * 2 + strain * 300, t, 0.1);
  },
  // gear-tooth ticks, rate follows the fastest gear
  ticks: function (dt, rate) {
    if (!this.ok() || rate < 0.2) return; this.tickT += dt * Math.min(rate, 14);
    if (this.tickT >= 1) { this.tickT = 0; this.noise(0.018, 3800 + Math.random() * 1200, 0.018, { q: 6 }); }
  },
  tap: function () { this.tone(900, 0.05, 'triangle', 0.05); vibrate(6); },
  place: function (T) { var f = 900 - (T || 16) * 12; this.noise(0.06, 2400, 0.12, { q: 2, decay: 3 }); this.tone(f, 0.09, 'triangle', 0.09, { to: f * 0.7 }); this.tone(f * 2.4, 0.04, 'square', 0.025, { at: 0.02 }); vibrate(12); },
  mesh: function () { this.tone(1400, 0.05, 'triangle', 0.05); this.tone(2100, 0.06, 'triangle', 0.04, { at: 0.05 }); },
  remove: function () { this.tone(480, 0.1, 'triangle', 0.07, { to: 220 }); this.noise(0.05, 1500, 0.05); vibrate(12); },
  bad: function () { this.tone(190, 0.14, 'square', 0.04, { to: 140 }); this.noise(0.08, 900, 0.06); vibrate([14, 30, 14]); },
  jam: function () { this.noise(0.25, 700, 0.2, { q: 0.8, decay: 2 }); this.tone(110, 0.3, 'sawtooth', 0.06, { to: 70 }); vibrate([40, 30, 40]); },
  start: function () { this.tone(220, 0.25, 'sawtooth', 0.03, { to: 520 }); this.noise(0.1, 3000, 0.05, { at: 0.02 }); vibrate(10); },
  stop: function () { this.tone(400, 0.25, 'sawtooth', 0.03, { to: 120 }); },
  belt: function () { this.noise(0.12, 1800, 0.09, { to: 600, q: 3 }); vibrate(8); },
  goalOk: function (i) { this.tone(880 * Math.pow(1.122, i || 0), 0.12, 'sine', 0.07); this.tone(1320 * Math.pow(1.122, i || 0), 0.1, 'sine', 0.04, { at: 0.05 }); },
  thud: function () { this.tone(90, 0.2, 'sine', 0.14, { to: 50 }); this.noise(0.1, 400, 0.1); vibrate(25); },
  win: function () {
    var n = [523, 659, 784, 1047, 1319]; for (var i = 0; i < n.length; i++) this.tone(n[i], 0.35, 'triangle', 0.09, { at: i * 0.09 });
    this.tone(1568, 0.6, 'sine', 0.05, { at: 0.5 }); this.noise(0.5, 6000, 0.04, { at: 0.45, type: 'highpass' });
    vibrate([20, 40, 20, 40, 70]);
  },
  star: function (i) { this.tone(1047 * Math.pow(1.26, i), 0.18, 'triangle', 0.08); this.noise(0.12, 7000, 0.03, { type: 'highpass' }); },
  hint: function () { this.tone(660, 0.12, 'sine', 0.07); this.tone(990, 0.16, 'sine', 0.06, { at: 0.08 }); }
};
