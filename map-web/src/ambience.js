// جوّ المكان: صوت خلفية واطي تحت الأغنية، حسب المحافظة المفتوحة (صراصير بإدلب، سوق بحلب، ناعورة بحماة، محطة بحمص، نافورة بدمشق)
// وعلى خريطة سوريا هوا ليل خفيف. الملفات assets/audio/amb، كل واحد فيه تلاشي ثانيتين بأوله وآخره فبيركب على حاله بلا قطع.
import { currentGov, onGesture, songPlaying } from './govmusic.js';
import { have } from './netload.js';

export const ambFile = (iso) => 'assets/audio/amb/' + (NAME[iso] || 'map') + '.mp3';

const NAME = { 'SYR-ID': 'idlib', 'SYR-HL': 'aleppo', 'SYR-HM': 'hama', 'SYR-HI': 'homs', 'SYR-DI': 'damascus' };
const LEVEL = { map: 0.55, world: 0.95, mission: 0.4 }, OVERLAP = 2;
const V = () => (window.RADAA_VOL ? window.RADAA_VOL.get('sfx') : 1);
let ctx = null, cur = null, frame = null, level = 0;
const bufs = {}, wait = {};
let hushed = false;
/** وقت الفيديو: الجوّ بيسكت */
export const hushAmbience = (on) => { hushed = on; tick(); };

function load(n) {
  return wait[n] || (wait[n] = fetch('assets/audio/amb/' + n + '.mp3').then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
    .then((b) => ctx.decodeAudioData(b)).then((b) => (bufs[n] = b)).catch(() => { delete wait[n]; }));
}
function start(n) {
  const g = ctx.createGain(); g.gain.value = 0; g.connect(ctx.destination);
  const L = { n, g, next: ctx.currentTime + 0.05, src: [] };
  L.pump = () => { while (L.next < ctx.currentTime + 4) { const s = ctx.createBufferSource(); s.buffer = bufs[n]; s.connect(g); s.start(L.next); L.src = L.src.slice(-1).concat(s); L.next += bufs[n].duration - OVERLAP; } };
  L.stop = () => { g.gain.setTargetAtTime(0, ctx.currentTime, 0.7); setTimeout(() => { L.src.forEach((s) => { try { s.stop(); } catch (e) {} }); g.disconnect(); }, 4000); };
  L.pump(); return L;
}
function place() {
  const gov = currentGov(); let p = '';
  try { if (frame && getComputedStyle(frame).display !== 'none' && frame.contentWindow) p = frame.contentWindow.location.pathname; } catch (e) {}
  let inWorld = /\/games\/(idlib|hama)\/(index\.html)?$|\/homs\/world(\.html)?$|\/aleppo\/(index\.html)?$|\/damascus\/dist\/(index\.html)?$/.test(p);
  // مهمة مفتوحة جوّا العالم نفسه: حمص #frame، حماة #ov، دمشق زر «للخريطة» بيبيّن بس جوّا المهمة
  if (inWorld) try {
    const d = frame.contentDocument, f = d.getElementById('frame'), o = d.getElementById('ov'), b = d.getElementById('mapBtn');
    if ((f && f.tagName === 'IFRAME' && f.style.display === 'block') || (o && o.style.display === 'block') || (b && !b.classList.contains('hidden'))) inWorld = false;
  } catch (e) {}
  return { n: NAME[gov] || 'map', v: !gov || !p || p === 'blank' ? LEVEL.map : inWorld ? LEVEL.world : LEVEL.mission };
}
function tick() {
  if (!ctx || ctx.state !== 'running') return;
  const w = place(), v = hushed || songPlaying() === 'lib' ? 0 : w.v * V();
  if (!cur || cur.n !== w.n) {
    if (!bufs[w.n]) { if (have('assets/audio/amb/' + w.n + '.mp3') || !(window.RADAA_PERF && window.RADAA_PERF.slowNet)) load(w.n); return; } // النت الضعيف: منستنى دوره بـ netload.js
    if (cur) cur.stop(); cur = start(w.n); level = -1;
  }
  cur.pump();
  if (Math.abs(v - level) > 0.005) { level = v; cur.g.gain.setTargetAtTime(v, ctx.currentTime, 0.8); }
}
export function initAmbience(o) {
  frame = o.frame;
  onGesture(() => {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' }); ctx.__radaaRaw = true; } catch (e) { return; } }
    if (ctx.state !== 'running' && !document.hidden) ctx.resume();
  });
  document.addEventListener('visibilitychange', () => { if (ctx) document.hidden ? ctx.suspend() : ctx.resume(); });
  if (window.RADAA_VOL) window.RADAA_VOL.on(tick);
  setInterval(tick, 700);
}
if (typeof window !== 'undefined') window.__amb = () => ({ n: cur && cur.n, level, state: ctx && ctx.state });
