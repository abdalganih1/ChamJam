// صوت مولَّد بالكامل بالكود (WebAudio): لا ملفات خارجية.
// موسيقى تتكيّف مع المرحلة على مقام الحجاز: قانون (نقر سريع مرتعش)، عود (نقر منخفض)، دربكة (إيقاع المقسوم)، وتريات، وطبقة إلكترونية في الحصار.
let ac = null, master = null, musicBus = null, sfxBus = null, rev = null;
let on = true, musicOn = false /* أغنية حلب من الخريطة هي الموسيقى الوحيدة (طلب المستخدم)؛ المؤثرات باقية */, timer = null, step = 0, nextT = 0, mood = 'calm', intensity = 0;
const HIJAZ = [0, 1, 4, 5, 7, 8, 10, 12, 13, 16, 17, 19]; // ري: ري مي♭ فا# صول لا سي♭ دو
const BASE = 146.83; // D3
const hz = (deg, oct = 0) => BASE * Math.pow(2, (HIJAZ[((deg % 7) + 7) % 7] + 12 * (Math.floor(deg / 7) + oct)) / 12);

export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  master = ac.createGain(); master.gain.value = .8; master.connect(ac.destination);
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(master);
  musicBus = ac.createGain(); musicBus.gain.value = .38; musicBus.connect(comp);
  sfxBus = ac.createGain(); sfxBus.gain.value = .7; sfxBus.connect(comp);
  // صدى بسيط (قاعة حجرية)
  rev = ac.createConvolver(); const len = ac.sampleRate * 1.8, b = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
  rev.buffer = b; const rg = ac.createGain(); rg.gain.value = .25; rev.connect(rg); rg.connect(comp);
}
export function setSound(v) { on = v; if (master) master.gain.value = v ? .8 : 0; }
export function soundOn() { return on; }

function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function tone(f, t, { type = 'sine', a = .005, d = .3, v = .2, bus = sfxBus, to = null, filt = 0, wet = 0 } = {}) {
  if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + a + d);
  let n = o; if (filt) { const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = filt; o.connect(fl); n = fl; }
  n.connect(g); g.connect(bus); if (wet) { const w = ac.createGain(); w.gain.value = wet; g.connect(w); w.connect(rev); }
  env(g, t, a, v, d); o.start(t); o.stop(t + a + d + .05);
}
function noise(t, { d = .1, v = .2, hp = 2000, lp = 0, bus = sfxBus } = {}) {
  if (!ac) return; const len = Math.max(1, Math.floor(ac.sampleRate * (d + .05))), b = ac.createBuffer(1, len, ac.sampleRate), x = b.getChannelData(0);
  for (let i = 0; i < len; i++) x[i] = Math.random() * 2 - 1;
  const s = ac.createBufferSource(); s.buffer = b; const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; s.connect(f); let n = f;
  if (lp) { const f2 = ac.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = lp; f.connect(f2); n = f2; }
  const g = ac.createGain(); n.connect(g); g.connect(bus); env(g, t, .002, v, d); s.start(t); s.stop(t + d + .05);
}
// قانون: نقرة لامعة + ترعيد (تكرار سريع)
function qanun(f, t, v = .09, trem = 0) { for (let k = 0; k <= trem; k++) { tone(f, t + k * .055, { type: 'triangle', d: .35, v: v * (1 - k * .12), wet: .5 }); tone(f * 2, t + k * .055, { type: 'sine', d: .18, v: v * .3 }); } }
function oud(f, t, v = .12) { tone(f, t, { type: 'sawtooth', d: .5, v, filt: 900, wet: .3 }); tone(f / 2, t, { type: 'sine', d: .4, v: v * .5 }); }
function dum(t, v = .5) { tone(110, t, { type: 'sine', d: .28, v, to: 48, bus: musicBus }); }
function tak(t, v = .18) { noise(t, { d: .06, v, hp: 2500, bus: musicBus }); tone(620, t, { type: 'triangle', d: .04, v: v * .4, bus: musicBus }); }
function pad(f, t, d, v = .04) { for (const det of [-6, 6]) { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), fl = ac.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; fl.type = 'lowpass'; fl.frequency.value = 700; o.connect(fl); fl.connect(g); g.connect(musicBus); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + d * .3); g.gain.linearRampToValueAtTime(0.0001, t + d); o.start(t); o.stop(t + d + .1); } }

// إيقاع المقسوم على 8 نبضات: د ت - ت د - ت -
const MAQSUM = ['D', 'T', '', 'T', 'D', '', 'T', ''];
const MELO = [[0, 1, 2, 1, 0, -1, 0, null], [2, 3, 4, 3, 2, 1, 2, null], [4, 5, 4, 3, 2, 3, 1, 0], [0, null, 2, 1, 0, null, -3, null]];
function tick() {
  if (!ac || !musicOn) return;
  const bpm = mood === 'siege' ? 124 : mood === 'build' ? 100 : mood === 'program' ? 92 : 80, spb = 60 / bpm / 2;
  while (nextT < ac.currentTime + .25) {
    const s = step % 8, bar = Math.floor(step / 8), t = nextT;
    if (mood !== 'calm' && mood !== 'win') { const h = MAQSUM[s]; if (h === 'D') dum(t, mood === 'siege' ? .55 : .4); if (h === 'T') tak(t, mood === 'siege' ? .2 : .13); if (mood === 'siege' && s % 2 === 1 && intensity > .4) tak(t + spb / 2, .07); }
    const phr = MELO[bar % 4], deg = phr[s];
    if (deg != null && (mood !== 'siege' || s % 2 === 0 || intensity > .6)) {
      if (mood === 'program' || mood === 'calm') oud(hz(deg, 0), t, .09); else qanun(hz(deg, 1), t, .07, s === 0 ? 2 : 0);
    }
    if (s === 0) { pad(hz(bar % 4 === 2 ? 3 : 0, -1), t, spb * 8, mood === 'siege' ? .05 : .035); if (mood === 'siege') pad(hz(4, -1), t, spb * 8, .025); }
    if (mood === 'siege' && intensity > .3) tone(hz(0, -1), t, { type: 'square', d: .08, v: .025 * intensity, filt: 500, bus: musicBus }); // نبض إلكتروني
    if (mood === 'win' && s % 2 === 0) qanun(hz(MELO[2][s], 1), t, .08, 1);
    step++; nextT += spb;
  }
}
export function music(m) { mood = m; if (!ac) return; if (!timer) { nextT = ac.currentTime + .1; timer = setInterval(tick, 80); } }
export function setIntensity(v) { intensity = v; }
export function setMusic(v) { musicOn = v; if (musicBus) musicBus.gain.value = v ? .38 : 0; }

// المؤثرات
// تسجيلات حقيقية فوق الأصوات المركّبة (radaa-audio.js)؛ يلي مانو هون بيضل مركّب
const REC = { place: ['drop', .8], bad: ['bad', .7], remove: ['pick', .6], click: ['tap', .55], snap: ['switch', .6], zap: ['zap', .45], surge: ['spark', .75], trap: ['crash', .7], gate: ['gate', .85], die: ['glitch', .4], laugh: ['laugh', .6] };
if (globalThis.RADAA_SFX) RADAA_SFX.load(Object.values(REC).map(r => r[0]));
const recT = {};
export function sfx(k) {
  if (on && REC[k] && globalThis.RADAA_SFX && RADAA_SFX.has(REC[k][0])) {
    const now = performance.now(); if (now - (recT[k] || 0) < 60) return; recT[k] = now;
    return void RADAA_SFX.play(REC[k][0], { vol: REC[k][1], rate: .96 + Math.random() * .08 });
  }
  if (!ac || !on) return; const t = ac.currentTime;
  switch (k) {
    case 'place': tone(320, t, { type: 'triangle', d: .08, v: .25 }); noise(t, { d: .05, v: .15, hp: 800, lp: 3000 }); tone(180, t + .03, { type: 'sine', d: .12, v: .2 }); break;
    case 'bad': tone(180, t, { type: 'square', d: .12, v: .1, filt: 900 }); tone(140, t + .1, { type: 'square', d: .16, v: .1, filt: 900 }); break;
    case 'remove': tone(500, t, { type: 'triangle', d: .1, v: .15, to: 200 }); break;
    case 'click': tone(900, t, { type: 'sine', d: .03, v: .12 }); break;
    case 'snap': tone(660, t, { type: 'triangle', d: .05, v: .16 }); tone(990, t + .04, { type: 'sine', d: .06, v: .1 }); break;
    case 'zap': noise(t, { d: .12, v: .18, hp: 3000 }); tone(1400, t, { type: 'sawtooth', d: .1, v: .05, to: 300, filt: 4000 }); break;
    case 'surge': noise(t, { d: .4, v: .3, hp: 1200 }); tone(80, t, { type: 'sawtooth', d: .5, v: .15, to: 40, filt: 600 }); break;
    case 'magnet': tone(90, t, { type: 'sine', d: .6, v: .2, to: 140 }); tone(91.5, t, { type: 'sine', d: .6, v: .15, to: 141 }); break;
    case 'trap': tone(70, t, { type: 'square', d: .25, v: .25, to: 40, filt: 700 }); noise(t, { d: .2, v: .3, hp: 400, lp: 3000 }); for (let k = 0; k < 4; k++) tone(2000 + k * 300, t + .05 + k * .05, { type: 'triangle', d: .05, v: .05 }); break;
    case 'gate': tone(110, t, { type: 'sawtooth', d: .4, v: .1, filt: 400 }); for (let k = 0; k < 5; k++) noise(t + k * .07, { d: .03, v: .12, hp: 1500 }); tone(70, t + .38, { type: 'sine', d: .2, v: .3 }); break;
    case 'die': for (let k = 0; k < 6; k++) tone(800 + Math.random() * 1600, t + k * .04, { type: 'triangle', d: .06, v: .06 }); tone(300, t, { type: 'square', d: .3, v: .08, to: 60, filt: 1200 }); break;
    case 'pulse': tone(200, t, { type: 'sine', d: .5, v: .25, to: 1200 }); noise(t + .1, { d: .3, v: .1, hp: 5000 }); break;
    case 'scan': tone(1200, t, { type: 'sine', d: .25, v: .06, to: 2400 }); tone(1800, t + .15, { type: 'sine', d: .2, v: .05 }); break;
    case 'launch': tone(300, t, { type: 'sawtooth', d: .35, v: .08, to: 900, filt: 2000 }); break;
    case 'cap': tone(hz(0, 1), t, { type: 'triangle', d: .3, v: .12 }); tone(hz(2, 1), t + .1, { type: 'triangle', d: .3, v: .12 }); break;
    case 'alarm': tone(880, t, { type: 'square', d: .12, v: .07, filt: 2000 }); tone(660, t + .15, { type: 'square', d: .12, v: .07, filt: 2000 }); break;
    case 'phase': qanun(hz(0, 1), t, .1, 3); dum(t, .5); break;
    case 'act': tone(520, t, { type: 'triangle', d: .1, v: .15 }); tone(780, t + .06, { type: 'triangle', d: .12, v: .12 }); break;
    case 'win': [0, 2, 4, 7, 9, 11].forEach((d, k) => qanun(hz(d, 1), t + k * .12, .1, 1)); dum(t, .6); dum(t + .72, .6); break;
    case 'lose': [4, 3, 1, 0].forEach((d, k) => oud(hz(d, 0), t + k * .25, .12)); break;
    case 'laugh': for (let k = 0; k < 4; k++) tone(500 + (k % 2) * 120, t + k * .09, { type: 'square', d: .06, v: .05, filt: 1600 }); break;
    case 'boing': tone(160, t, { type: 'sine', d: .35, v: .25, to: 520 }); break;
  }
}
