// صوت بسيط عبر WebAudio: مؤثرات + موسيقى بمزج ناعم
import { whenHave } from './netload.js';
export const CALM = 'assets/audio/music_calm_main_desert.mp3';
const FILES = {
  click: 'click_002.ogg', ok: 'confirmation_002.ogg', drop: 'drop_002.ogg', err: 'error_004.ogg',
  field: 'forceField_001.ogg', boom: 'explosionCrunch_000.ogg', zap: 'laserRetro_002.ogg', glitch: 'computerNoise_001.ogg',
  win: 'sfx_success_chime_jingle.ogg', tense: 'music_tense_drum_loop.ogg',
};
let ctx, master, buffers = {}, music = {}, want = null;
const V = (k) => (window.RADAA_VOL ? window.RADAA_VOL.get(k) : 1);

export async function initAudio() {
  if (ctx) return;
  ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.__radaaRaw = true; // الموسيقى والمؤثرات لكل وحدة مستوى، فمنضبطهن هون
  master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
  // الموسيقى الطويلة (98 ثانية) تُبثّ من عنصر <audio> بدل فكّها كاملة في الذاكرة (~35MB على الأجهزة الضعيفة)
  try {
    const el = new Audio(); el.loop = true; el.preload = 'none'; el.crossOrigin = 'anonymous';
    const g = ctx.createGain(); g.gain.value = 0; ctx.createMediaElementSource(el).connect(g); g.connect(master);
    music.calm = g;
    // ما بتزاحم الخريطة والألعاب: بتبلّش لما يوصل دورها بالخلفية (netload.js)
    whenHave(CALM).then(() => { el.src = CALM; el.play().catch(() => document.addEventListener('pointerdown', () => el.play().catch(() => {}), { once: true })); });
  } catch (e) {}
  // يلي إله تسجيل بالمكتبة المشتركة (REC) ما منّزل نسخته القديمة كمان
  await Promise.all(Object.entries(FILES).filter(([k]) => k !== 'tense' && !(REC[k] && window.RADAA_SFX)).map(async ([k, f]) => {
    try {
      const r = await fetch('assets/audio/' + f);
      buffers[k] = await ctx.decodeAudioData(await r.arrayBuffer());
    } catch (e) { /* متصفح لا يدعم ogg */ }
  }));
  setMusic('calm');
}

async function loadTense() { // بس لما يهجم زيرو
  if (music.tense !== undefined) return; music.tense = null;
  try {
    const b = await ctx.decodeAudioData(await (await fetch('assets/audio/' + FILES.tense)).arrayBuffer()), src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = b; src.loop = true; g.gain.value = 0; src.connect(g); g.connect(master); src.start(); music.tense = g; setMusic(want);
  } catch (e) { delete music.tense; }
}

// تسجيلات اللعبة المشتركة (radaa-audio.js) إذا جاهزة، وإلا ملفات Kenney
const REC = { click: ['tap', 1], ok: ['ok', 1], drop: ['drop', 1.1], err: ['bad', 1], boom: ['boom', 1.2], zap: ['spark', .9], glitch: ['glitch', .7] };
if (window.RADAA_SFX) { window.RADAA_SFX.load(Object.values(REC).map((r) => r[0])); whenHave('assets/audio/sfx/crowd.mp3').then(() => window.RADAA_SFX.load(['zag', 'crowd'])); }
export function sfx(name, vol = 0.6, rate = 1) {
  const r = REC[name]; if (r && window.RADAA_SFX && window.RADAA_SFX.has(r[0])) { window.RADAA_SFX.play(r[0], { vol: Math.min(1, vol * r[1]), rate }); return; }
  if (!ctx || !buffers[name] || !V('sfx')) return;
  const s = ctx.createBufferSource(); s.buffer = buffers[name]; s.playbackRate.value = rate;
  const g = ctx.createGain(); g.gain.value = vol * V('sfx'); s.connect(g); g.connect(master); s.start();
}

let held = false;
/** وقت الفيديو: موسيقى الخريطة بتسكت، وبترجع بعده */
export function holdMusic(on) { held = on; setMusic(want); }
export function setMusic(which) {
  want = which; if (!ctx) return; if (which === 'tense') loadTense();
  const t = ctx.currentTime;
  for (const [k, g] of Object.entries(music)) {
    if (!g) continue;
    g.gain.cancelScheduledValues(t);
    g.gain.setTargetAtTime(k === which && !held ? (k === 'calm' ? 0.32 : 0.45) * V('music') : 0, t, 0.6);
  }
}
if (window.RADAA_VOL) window.RADAA_VOL.on(() => setMusic(want));
