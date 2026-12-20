/* ===== storage, settings, synthesized sound ===== */
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
var store = {
  get: function (k, d) { try { var v = localStorage.getItem('idlib.orchard.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set: function (k, v) { try { localStorage.setItem('idlib.orchard.' + k, JSON.stringify(v)); } catch (e) {} },
  del: function (k) { try { localStorage.removeItem('idlib.orchard.' + k); } catch (e) {} }
};
var Settings = Object.assign({ snd: true, vib: true, perf: false, vals: true, open: false }, store.get('settings', {}));
function saveSettings() { store.set('settings', Settings); }
var AR = '٠١٢٣٤٥٦٧٨٩';
function toAr(n) { return String(n).replace(/\d/g, function (d) { return AR[d]; }); }
function vibrate(p) { try { if (Settings.vib && navigator.vibrate) navigator.vibrate(p); } catch (e) {} }

var Sound = {
  ctx: null, master: null, humG: null,
  init: function () {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      var C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      this.ctx = new C(); this.master = this.ctx.createGain(); this.master.gain.value = 0.55;
      var comp = this.ctx.createDynamicsCompressor(); this.master.connect(comp); comp.connect(this.ctx.destination);
      // a soft mains-like hum whose level follows how much is lit
      var o = this.ctx.createOscillator(), o2 = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter();
      o.type = 'sawtooth'; o.frequency.value = 100; o2.type = 'sine'; o2.frequency.value = 200;
      f.type = 'lowpass'; f.frequency.value = 320; this.humG = this.ctx.createGain(); this.humG.gain.value = 0;
      o.connect(f); o2.connect(f); f.connect(this.humG); this.humG.connect(this.master); o.start(); o2.start();
    } catch (e) { this.ctx = null; }
  },
  ok: function () { return Settings.snd && this.ctx && this.ctx.state === 'running'; },
  tone: function (f, d, type, v, o) {
    if (!this.ok()) return; o = o || {};
    var c = this.ctx, t = c.currentTime + (o.at || 0), g = c.createGain(), os = c.createOscillator();
    os.type = type || 'sine'; os.frequency.setValueAtTime(f, t); if (o.to) os.frequency.exponentialRampToValueAtTime(o.to, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v || 0.1, t + Math.min(0.015, d / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    os.connect(g); g.connect(this.master); os.start(t); os.stop(t + d + 0.02);
  },
  noise: function (d, freq, v, o) {
    if (!this.ok()) return; o = o || {};
    var c = this.ctx, t = c.currentTime + (o.at || 0), n = Math.floor(c.sampleRate * d), b = c.createBuffer(1, n, c.sampleRate), ch = b.getChannelData(0);
    for (var i = 0; i < n; i++) ch[i] = (Math.random() * 2 - 1) * (o.crackle ? (Math.random() < 0.08 ? 1 : 0.15) : 1);
    var s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = b; f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(freq, t); if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + d); f.Q.value = o.q || 1;
    g.gain.setValueAtTime(v || 0.1, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t);
  },
  hum: function (lv) { if (!this.humG || !this.ctx) return; var v = Settings.snd ? Math.min(0.05, lv * 0.018) : 0; this.humG.gain.setTargetAtTime(v, this.ctx.currentTime, 0.15); },
  click: function () { this.tone(1800, 0.03, 'square', 0.03); },
  tap: function () { this.tone(900, 0.05, 'triangle', 0.06); vibrate(6); },
  place: function () { this.noise(0.05, 3200, 0.07); this.tone(520, 0.07, 'triangle', 0.08, { to: 780 }); vibrate(10); },
  wire: function (i) { this.tone(620 + (i % 8) * 70, 0.045, 'triangle', 0.05); vibrate(4); },
  remove: function () { this.tone(500, 0.09, 'triangle', 0.07, { to: 240 }); this.noise(0.05, 1600, 0.04); vibrate(12); },
  flip: function () { this.tone(700, 0.05, 'square', 0.03); this.tone(1050, 0.06, 'square', 0.03, { at: 0.05 }); vibrate(8); },
  sw: function (on) { this.noise(0.03, on ? 4200 : 2600, 0.12, { q: 3 }); this.tone(on ? 180 : 140, 0.05, 'square', 0.05); vibrate(on ? 14 : 8); },
  spark: function () { this.noise(0.28, 3800, 0.16, { crackle: 1, q: 0.7 }); this.tone(90, 0.2, 'sawtooth', 0.05, { to: 60 }); vibrate([10, 20, 30]); },
  burn: function () { this.noise(0.08, 2200, 0.3, { type: 'highpass' }); this.tone(160, 0.35, 'sawtooth', 0.09, { to: 50 }); this.noise(0.6, 600, 0.08, { to: 150, at: 0.05 }); vibrate([40, 30, 60]); },
  goalOk: function (i) { this.tone(880 * Math.pow(1.122, i || 0), 0.12, 'sine', 0.07); this.tone(1320 * Math.pow(1.122, i || 0), 0.1, 'sine', 0.04, { at: 0.05 }); },
  tick: function (k) { this.tone(1200 + k * 120, 0.05, 'sine', 0.05); },
  win: function () {
    var n = [523, 659, 784, 1047, 1319]; for (var i = 0; i < n.length; i++) this.tone(n[i], 0.35, 'triangle', 0.09, { at: i * 0.09 });
    this.tone(1568, 0.6, 'sine', 0.05, { at: 0.5 }); this.noise(0.5, 6000, 0.04, { at: 0.45, type: 'highpass' });
    vibrate([20, 40, 20, 40, 70]);
  },
  star: function (i) { this.tone(1047 * Math.pow(1.26, i), 0.18, 'triangle', 0.08); this.noise(0.12, 7000, 0.03, { type: 'highpass' }); },
  hint: function () { this.tone(660, 0.12, 'sine', 0.07); this.tone(990, 0.16, 'sine', 0.06, { at: 0.08 }); },
  bad: function () { this.tone(200, 0.12, 'square', 0.04, { to: 150 }); vibrate(20); },
  boot: function () { this.tone(110, 0.6, 'sine', 0.06, { to: 440 }); this.noise(0.3, 5000, 0.03, { at: 0.25, type: 'highpass' }); }
};
