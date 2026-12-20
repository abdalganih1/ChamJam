/* =====================================================================
   «ورشة الروبوت» — core: storage, settings, helpers, synthesised sound
   ===================================================================== */
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const store = {
  get(k, d) { try { const v = localStorage.getItem('idlib.bara.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('idlib.bara.' + k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem('idlib.bara.' + k); } catch (e) {} }
};
const Settings = Object.assign({ sfx: true, music: true, vib: true, q: 1, code: true }, store.get('settings', {}));
if (!store.get('settings')) { const weak = (navigator.hardwareConcurrency || 4) <= 4 && /Android/.test(navigator.userAgent); Settings.q = weak ? 0 : 1; }
const saveSettings = () => store.set('settings', Settings);
const vibrate = p => { try { if (Settings.vib && navigator.vibrate) navigator.vibrate(p); } catch (e) {} };

const AR = '٠١٢٣٤٥٦٧٨٩';
/* Arabic-Indic digits for display; keeps the decimal point as "٫" */
const ar = (n, d) => { let s = typeof n === 'number' ? (d != null ? n.toFixed(d) : String(n)) : String(n); if (/^-0(\.0+)?$/.test(s)) s = s.slice(1); s = s.replace(/[0-9]/g, c => AR[c]).replace(/\.(?=[٠-٩])/g, '٫'); return s[0] === '-' ? '\u2066−' + s.slice(1) + '\u2069' : s; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const D2R = Math.PI / 180, R2D = 180 / Math.PI;
const wrapA = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

/* geometry */
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = clamp(t, 0, 1);
  const x = ax + t * dx - px, y = ay + t * dy - py; return Math.sqrt(x * x + y * y);
}
/* ray (ox,oy)+t(dx,dy) vs axis-aligned rect [x,y,w,h]; returns t or Infinity */
function rayRect(ox, oy, dx, dy, r) {
  let t0 = -Infinity, t1 = Infinity;
  if (Math.abs(dx) < 1e-9) { if (ox < r[0] || ox > r[0] + r[2]) return Infinity; } else { let a = (r[0] - ox) / dx, b = (r[0] + r[2] - ox) / dx; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); }
  if (Math.abs(dy) < 1e-9) { if (oy < r[1] || oy > r[1] + r[3]) return Infinity; } else { let a = (r[1] - oy) / dy, b = (r[1] + r[3] - oy) / dy; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); }
  if (t1 < t0 || t1 < 0) return Infinity; return t0 >= 0 ? t0 : 0;
}
/* oriented box (cx,cy,hw,hh,a) vs axis-aligned rect, SAT */
function obbHitsRect(cx, cy, hw, hh, a, r) {
  const c = Math.cos(a), s = Math.sin(a);
  const ux = [c, s], uy = [-s, c];
  const rx = r[0] + r[2] / 2, ry = r[1] + r[3] / 2, rw = r[2] / 2, rh = r[3] / 2;
  const tx = rx - cx, ty = ry - cy;
  const axes = [[1, 0], [0, 1], ux, uy];
  for (const [ax, ay] of axes) {
    const pA = hw * Math.abs(ux[0] * ax + ux[1] * ay) + hh * Math.abs(uy[0] * ax + uy[1] * ay);
    const pB = rw * Math.abs(ax) + rh * Math.abs(ay);
    if (Math.abs(tx * ax + ty * ay) > pA + pB) return false;
  }
  return true;
}

/* ---------------- SOUND ---------------- */
const Sound = {
  ctx: null, out: null, nb: null, motor: null, servo: null,
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const c = this.ctx;
    this.out = c.createGain(); this.out.gain.value = .7;
    const comp = c.createDynamicsCompressor(); this.out.connect(comp); comp.connect(c.destination);
    this.nb = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // continuous motor hum + servo whine, gain-controlled
    const mk = (type, f) => { const o = c.createOscillator(); o.type = type; o.frequency.value = f; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; const g = c.createGain(); g.gain.value = 0; o.connect(lp); lp.connect(g); g.connect(this.out); o.start(); return { o, g, lp }; };
    this.motor = mk('sawtooth', 70); this.servo = mk('square', 420); this.servo.lp.frequency.value = 1800;
    if (Settings.music) this.music(true);
  },
  tone(f, dur = .2, type = 'sine', vol = .2, opt = {}) {
    if (!this.ctx || !Settings.sfx) return;
    const c = this.ctx, t = c.currentTime + (opt.at || 0), o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (opt.to) o.frequency.exponentialRampToValueAtTime(opt.to, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + (opt.a || .005)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(this.out); o.start(t); o.stop(t + dur + .05);
  },
  noise(dur = .2, f = 1200, vol = .2, opt = {}) {
    if (!this.ctx || !Settings.sfx) return;
    const c = this.ctx, t = c.currentTime + (opt.at || 0), s = c.createBufferSource(); s.buffer = this.nb;
    const fl = c.createBiquadFilter(); fl.type = opt.type || 'bandpass'; fl.frequency.setValueAtTime(f, t); if (opt.to) fl.frequency.exponentialRampToValueAtTime(opt.to, t + dur); fl.Q.value = opt.q || 1;
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(this.out); s.start(t, Math.random() * .5); s.stop(t + dur + .05);
  },
  setMotor(v) { if (!this.motor) return; const c = this.ctx, on = Settings.sfx ? Math.min(1, Math.abs(v)) : 0; this.motor.g.gain.setTargetAtTime(on * .07, c.currentTime, .05); this.motor.o.frequency.setTargetAtTime(55 + on * 75, c.currentTime, .08); },
  setServo(v) { if (!this.servo) return; const c = this.ctx, on = Settings.sfx ? Math.min(1, v) : 0; this.servo.g.gain.setTargetAtTime(on * .028, c.currentTime, .03); this.servo.o.frequency.setTargetAtTime(380 + on * 260, c.currentTime, .05); },
  quiet() { this.setMotor(0); this.setServo(0); },
  click() { this.tone(1500, .04, 'square', .05); },
  tap() { this.tone(880, .05, 'triangle', .1); },
  add() { this.tone(660, .07, 'triangle', .12); this.tone(990, .08, 'triangle', .1, { at: .05 }); vibrate(8); },
  del() { this.tone(500, .09, 'triangle', .1, { to: 260 }); vibrate(10); },
  start() { [523, 659, 784].forEach((f, i) => this.tone(f, .12, 'square', .06, { at: i * .06 })); vibrate(15); },
  ping() { this.tone(2400, .05, 'sine', .07); this.tone(2400, .05, 'sine', .03, { at: .09 }); },
  beep() { this.tone(1800, .06, 'square', .05); },
  bump() { this.noise(.18, 260, .5, { type: 'lowpass' }); this.tone(90, .2, 'sine', .3, { to: 50 }); vibrate([30, 20, 40]); },
  grip() { this.noise(.06, 3000, .12); this.tone(300, .08, 'square', .05); vibrate(12); },
  flag() { this.tone(1046, .12, 'sine', .14); this.tone(1568, .18, 'sine', .1, { at: .07 }); vibrate(10); },
  tick() { this.tone(1200, .03, 'sine', .05); },
  fail() { [392, 330, 262].forEach((f, i) => this.tone(f, .22, 'triangle', .13, { at: i * .12 })); vibrate([40, 40, 60]); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, .3, 'triangle', .12, { at: i * .08 })); this.tone(2093, .6, 'sine', .06, { at: .45 }); vibrate([20, 40, 20, 40, 60]); },
  star(i) { this.tone(880 * Math.pow(1.26, i), .28, 'sine', .14); this.tone(1760 * Math.pow(1.26, i), .2, 'sine', .05, { at: .03 }); },
  /* a calm lab loop: soft arpeggio of electric-piano-ish tones */
  music(on) {
    if (!this.ctx) return;
    clearInterval(this._mi); if (!on) return;
    const prog = [[57, 64, 69, 72], [53, 60, 65, 69], [55, 62, 67, 71], [52, 59, 64, 67]];
    let step = 0;
    this._mi = setInterval(() => {
      if (!Settings.music || document.hidden) return;
      const ch = prog[(step >> 3) % 4], n = ch[[0, 2, 1, 3, 2, 1, 3, 2][step % 8]];
      const f = 440 * Math.pow(2, (n - 69) / 12);
      const c = this.ctx, t = c.currentTime, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o2.type = 'triangle'; o.frequency.value = f; o2.frequency.value = f * 2.001;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.035, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + 1.1);
      const g2 = c.createGain(); g2.gain.value = .25; o2.connect(g2); g2.connect(g); o.connect(g); g.connect(this.out);
      o.start(t); o2.start(t); o.stop(t + 1.2); o2.stop(t + 1.2);
      if (step % 8 === 0) { const b = c.createOscillator(), bg = c.createGain(); b.type = 'sine'; b.frequency.value = 440 * Math.pow(2, (ch[0] - 12 - 69) / 12); bg.gain.setValueAtTime(.05, t); bg.gain.exponentialRampToValueAtTime(.0001, t + 2.2); b.connect(bg); bg.connect(this.out); b.start(t); b.stop(t + 2.3); }
      step++;
    }, 300);
  }
};
