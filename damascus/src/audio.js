// صوت بسيط عبر WebAudio: مؤثرات + موسيقى بمزج ناعم
const FILES = {
  click: 'click_002.ogg', ok: 'confirmation_002.ogg', drop: 'drop_002.ogg', err: 'error_004.ogg',
  field: 'forceField_001.ogg', boom: 'explosionCrunch_000.ogg', zap: 'laserRetro_002.ogg', glitch: 'computerNoise_001.ogg',
  win: 'sfx_success_chime_jingle.ogg', calm: 'music_calm_main_desert.ogg', tense: 'music_tense_drum_loop.ogg',
};
let ctx, master, buffers = {}, music = {}, muted = false;

export async function initAudio() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)();
  master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
  // جوّا الخريطة: يلي إله تسجيل بالمكتبة المشتركة (REC) ما منّزل نسخته القديمة، والموسيقى بتجي من الخريطة
  const shared = window.RADAA_SFX && window.parent !== window;
  await Promise.all(Object.entries(FILES).filter(([k]) => !(shared && (REC[k] || k === 'calm' || k === 'tense'))).map(async ([k, f]) => {
    try {
      const r = await fetch('assets/audio/' + f);
      buffers[k] = await ctx.decodeAudioData(await r.arrayBuffer());
    } catch (e) { /* متصفح لا يدعم ogg */ }
  }));
  for (const k of ['calm', 'tense']) {
    if (!buffers[k]) continue;
    const src = ctx.createBufferSource(); src.buffer = buffers[k]; src.loop = true;
    const g = ctx.createGain(); g.gain.value = 0; src.connect(g); g.connect(master); src.start();
    music[k] = g;
  }
  setMusic('calm');
}

// بديل مركّب إذا لم تتوفر ملفات الصوت
const SYN = { click: [520, 0.05, 'triangle'], ok: [880, 0.25, 'sine'], drop: [300, 0.12, 'sine'], err: [140, 0.35, 'sawtooth'], field: [200, 0.5, 'sine'], boom: [60, 0.6, 'sawtooth'], zap: [1200, 0.06, 'square'], glitch: [90, 0.3, 'square'], win: [660, 0.6, 'sine'] };
function synth(name, vol, rate) {
  const d = SYN[name]; if (!d || !ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = d[2]; o.frequency.value = d[0] * rate;
  g.gain.setValueAtTime(vol * 0.15, ctx.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + d[1]);
  o.connect(g); g.connect(master); o.start(); o.stop(ctx.currentTime + d[1]);
}
// تسجيلات اللعبة المشتركة (radaa-audio.js) إذا جاهزة، وإلا ملفات Kenney
const REC = { click: ['tap', 1], ok: ['ok', 1], drop: ['drop', 1.1], err: ['bad', 1], boom: ['boom', 1.2], zap: ['spark', .9], glitch: ['glitch', .7] };
if (window.RADAA_SFX) window.RADAA_SFX.load(Object.values(REC).map((r) => r[0]));
export function sfx(name, vol = 0.6, rate = 1) {
  if (muted) return;
  const r = REC[name]; if (r && window.RADAA_SFX && window.RADAA_SFX.has(r[0])) { window.RADAA_SFX.play(r[0], { vol: Math.min(1, vol * r[1]), rate }); return; }
  if (!ctx) return;
  if (!buffers[name]) return synth(name, vol, rate);
  const s = ctx.createBufferSource(); s.buffer = buffers[name]; s.playbackRate.value = rate;
  const g = ctx.createGain(); g.gain.value = vol; s.connect(g); g.connect(master); s.start();
}

export function setMusic(which) {
  if (!ctx) return;
  const t = ctx.currentTime;
  for (const [k, g] of Object.entries(music)) {
    g.gain.cancelScheduledValues(t);
    g.gain.setTargetAtTime(k === which ? (k === 'calm' ? 0.32 : 0.45) : 0, t, 0.6);
  }
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.1);
  return muted;
}

// نغمة التلغراف المستمرة (طنين الجهاز) أثناء الضغط
let toneOsc = null, toneGain = null;
export function tone(on) {
  if (!ctx) return;
  if (!toneOsc) {
    toneOsc = ctx.createOscillator(); toneOsc.type = 'sine'; toneOsc.frequency.value = 680;
    toneGain = ctx.createGain(); toneGain.gain.value = 0; toneOsc.connect(toneGain); toneGain.connect(master); toneOsc.start();
  }
  toneGain.gain.setTargetAtTime(on && !muted ? 0.16 : 0, ctx.currentTime, 0.008);
}
