// Governorate music for the Syria map (radaa-map).
// The MAP page plays everything, so music never restarts when the player moves between pages inside a game,
// and songs are fetched ahead of time (loadSong, ordered by netload.js) so they start the instant they are needed.
//
// Rules (user, 2026-12-21):
//   governorate song  → its world story slide that names the governorate, its world map with pins,
//                       the mission-complete celebration, each game's start screens, every win card.
//   silent            → System Zero story slides, lose cards.
//   in-level          → an original game loop written note by note (no samples, no AI).
//
// Usage in map-web/src/main.js:
//   import { initGovMusic, loadSong, nextGovs } from './govmusic.js';
//   initGovMusic({ frame: $('#game-frame'), songsBase: 'assets/audio/gov/', onActive: (on) => setMusic(on ? null : 'calm') });
//   loadSong(iso, true);                       // from netload.js: current governorate, then the next one
//   volume + mute: window.RADAA_VOL (radaa-audio.js)

// user (2026-12-21 09:14): the governorate song plays through the WHOLE governorate (world, menus, levels, wins).
// Set WHOLE = false to return to the earlier rule set in want() (song on main screens + wins, game loop in levels).
const WHOLE = true;

export const ROUTE = ['SYR-ID', 'SYR-HL', 'SYR-HM', 'SYR-HI', 'SYR-DI'];
const SONGS = { 'SYR-ID': 'idlib-qawsar.mp3', 'SYR-HL': 'aleppo-ajjel.mp3', 'SYR-HM': 'hama-mely.mp3', 'SYR-HI': 'homs-janna.mp3', 'SYR-DI': 'damascus-rijal.mp3' };
// liberation songs (vocal), keyed by the governorate that was just liberated: played once when it turns green
const LIB = {
  'SYR-HL': 'lib-aleppo-ala-hama.mp3',   // Aleppo liberated → «ع حماة يلا ودوني» on the way to Hama
  'SYR-HM': 'lib-hama2.mp3',              // Hama liberated → the user's song-after-69s.ogg (4:27, first 69 s trimmed by the user); fades out when a game opens
  'SYR-DI': 'lib-final-sham.mp3',        // Damascus liberated = whole map green → final Damascus song with vocals (3:44)
};
const DIRS = { idlib: 'SYR-ID', aleppo: 'SYR-HL', hama: 'SYR-HM', homs: 'SYR-HI', damascus: 'SYR-DI' };

let base = 'assets/audio/gov/', frameEl = null, onActive = () => {}, muted = !!window.RADAA_VOL && window.RADAA_VOL.get('music') < 0.02, focusFn = () => null;
const blobs = {}, loading = {}, retryAt = {}; // iso → object URL of the fully downloaded song
let el = null, elIso = null, fadeT = 0, mode = 'none', gov = null, active = false;
let ac = null, out = null;

/** current governorate (if not done) and the next one on the route */
export function nextGovs(iso) { const i = ROUTE.indexOf(iso); return i < 0 ? [ROUTE[0]] : ROUTE.slice(i, i + 2); }

/** one song into memory + Cache Storage. key: 'SYR-ID' (governorate song) or 'lib:SYR-HL' (liberation song).
 *  weak internet gets the light copy (gov/lite, 56 kbps). bg = queued by netload.js, waits for the open game's own files */
export function loadSong(key, bg) {
  const f = key.startsWith('lib:') ? LIB[key.slice(4)] : SONGS[key]; if (!f || blobs[key]) return Promise.resolve();
  if (loading[key]) return loading[key];
  const full = new URL(base + f, location.href).href, lite = new URL(base + 'lite/' + f, location.href).href;
  const slow = !!(window.RADAA_PERF && window.RADAA_PERF.slowNet);
  return (loading[key] = (async () => {
    let r = null, c = null; const get = (u) => fetch(new Request(u, bg ? { headers: { 'x-bg': '1' } } : {}));
    const bad = (x) => !x || !x.ok || /html/.test(x.headers.get('content-type') || '');
    try { c = await caches.open('radaa-gov-audio-v1'); for (const u of slow ? [full, lite] : [full]) { r = await c.match(u, { ignoreVary: true }); if (r && bad(r)) { await c.delete(u); r = null; } if (r) break; } } catch (e) {}
    if (!r) {
      const u = slow ? lite : full; r = await get(u); if (bad(r)) throw new Error(u);
      const copy = r.clone(); if (c) c.put(u, copy).catch(() => {});
    }
    blobs[key] = URL.createObjectURL(await r.blob());
    if (gov === key && mode === 'tone') apply();
  })().finally(() => { delete loading[key]; }));
}
/** وقت الفيديو: أغنية التحرير (إذا شغّالة) بتوقف وبترجع من مكانها */
let held = false;
export function holdLiberation(on) { if (on) { held = libPlaying && !!el && !el.paused; if (held) el.pause(); } else if (held) { held = false; if (libPlaying) el.play().catch(() => {}); } }
export const libOf = (iso) => (LIB[iso] ? 'lib:' + iso : null);

// مستوى «الأغاني» من الإعدادات. الآيفون ما بيسمح بتغيير صوت <audio>، فهنيك: صفر = صامت، وغيره = عادي
const vol = () => (window.RADAA_VOL ? window.RADAA_VOL.get('music') : 1);
if (window.RADAA_VOL) window.RADAA_VOL.on(() => {
  muted = vol() < 0.02;
  if (libPlaying && el) { el.volume = 0.9 * vol(); el.muted = muted; } else { apply(); if (el && !el.paused && mode === 'tone' && !muted) fadeTo(0.75 * vol(), 120); }
  if (out) out.gain.value = 0.9 * vol();
});
export const currentGov = () => gov;
/** 'lib' وقت أغنية التحرير، 'tone' وقت أغنية المحافظة، وإلا null */
export const songPlaying = () => (libPlaying ? 'lib' : el && !el.paused ? 'tone' : null);
const taps = [];
/** fn بتنّده جوّا كل لمسة حقيقية (بالخريطة أو بأي لعبة مفتوحة) */
export const onGesture = (fn) => taps.push(fn);

export function initGovMusic(o) {
  base = o.songsBase || base; frameEl = o.frame; onActive = o.onActive || onActive; if (o.focus) focusFn = o.focus;
  setInterval(tick, 250);
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); if (el) document.hidden ? el.pause() : (mode === 'tone' && !muted && el.play().catch(() => {})); });
}

// ───────── what the open page wants ─────────
function shownFrame() { return frameEl && getComputedStyle(frameEl).display !== 'none' && frameEl.style.visibility !== 'hidden' && frameEl.getAttribute('src') && frameEl.getAttribute('src') !== 'about:blank'; }
function innerDoc() { // the game page, even inside a world's own iframe (Homs)
  let d = frameEl.contentDocument; if (!d) return null;
  const inner = d.getElementById('frame'), ifr = d.getElementById('ifr'), ov = d.getElementById('ov');
  if (inner && inner.tagName === 'IFRAME' && inner.style.display === 'block') { try { if (inner.contentDocument) d = inner.contentDocument; } catch (e) {} }  // Homs world
  else if (ifr && ov && ov.style.display === 'block') { try { if (ifr.contentDocument && ifr.contentDocument.body) d = ifr.contentDocument; } catch (e) {} } // Hama world
  return d;
}
function govOf(doc) { const m = /\/games\/(\w+)\//.exec(doc.location.pathname) || /\/(idlib|aleppo|hama|homs|damascus)\//.exec(doc.location.pathname); return m ? DIRS[m[1]] || null : null; }
function want(d) {
  const $ = (id) => d.getElementById(id), on = (id) => { const e = $(id); return !!e && (e.classList.contains('on') || e.classList.contains('show')); }, shown = (id) => { const e = $(id); return !!e && !e.classList.contains('hidden'); };
  const txt = (id) => (($(id) || {}).textContent || '').trim();
  // Aleppo: world hub (story card / pins)
  if (d.querySelector('script[src*="hub/hub.js"]')) { const st = d.querySelector('.story-card .story-title'); if (st) return st.textContent.trim() === 'حلب' ? 'tone' : 'none'; return 'tone'; }
  // Aleppo siege: setup screen / end screen (it plays its own synth music in the match)
  if ($('setup') && $('endTitle')) { if (!$('end').hidden) return /تحرير/.test(txt('endTitle')) ? 'tone' : 'none'; return $('setup').hidden ? 'none' : 'tone'; }
  // Aleppo loom / souk / bridge: one #cover card for level intro, level menu and result
  if ($('cover') && $('card')) {
    if ($('cover').hidden) return 'game';
    const h2 = ((d.querySelector('#card h2') || {}).textContent || '').trim();
    if (/خربان|الآلة أسرع|انهار/.test(h2)) return 'none';
    if (/مثالي|انتسجت|غلب الآلة|قد الآلة|مهندس حلبي|عبرت العربة/.test(h2) || d.querySelector('#card .lvgrid, #card .story')) return 'tone';
    return 'game';
  }
  // win / lose cards
  if (on('win') && !($('win').querySelector('h1') && $('win').querySelector('h1').classList.contains('hidden'))) return 'tone';
  if (on('mResult')) return 'tone';
  if (on('end')) return $('eT') ? (/^أثبت/.test(txt('eT')) ? 'tone' : 'none') : 'tone';
  if (on('result')) return /انطفأت/.test(txt('rT')) ? 'none' : 'tone';
  if (on('glow') && $('crowd')) return 'tone';
  // Idlib world
  if ($('story') && $('sT')) { if (shown('story')) return txt('sT') === 'إدلب' ? 'tone' : 'none'; return 'tone'; }
  // Hama world: story card #intro (.hide when closed), pins / final card otherwise
  if ($('ifr') && $('intro')) { if (!$('intro').classList.contains('hide')) return txt('sT') === 'حماة' ? 'tone' : 'none'; return 'tone'; }
  if (on('arEnd')) return 'tone';
  // Homs world (story card built on the fly; pins otherwise)
  if ($('frame') && $('frame').tagName === 'IFRAME') { const big = d.querySelector('.story .big'); if (big) return big.textContent.trim() === 'حمص' ? 'tone' : 'none'; return 'tone'; }
  // start screens
  if (on('home') || on('map') || on('start') || on('intro') || on('menu')) return 'tone';
  return 'game';
}

function hushOwnMusic(win) { // games/worlds may loop their own ambient track (e.g. music_calm_*): keep it quiet
  try {
    if (!win || win.__govHush) return; const P = win.HTMLMediaElement.prototype, orig = P.play;
    P.play = function () { if (gov && SONGS[gov] && this.loop && /music_/i.test(this.currentSrc || this.src || '')) { return Promise.resolve(); } return orig.apply(this, arguments); };
    // pages that load their ambient loop with fetch + decodeAudioData (Damascus): hand them an empty file instead
    const of = win.fetch; if (of) win.fetch = function (u) { try { const s = String(u && u.url || u); if (gov && SONGS[gov] && /music_[^/]*\.(ogg|mp3)/i.test(s)) return Promise.resolve(new win.Response(new win.ArrayBuffer(0))); } catch (e) {} return of.apply(this, arguments); };
    win.__govHush = true;
    ['pointerdown', 'touchend', 'click'].forEach((ev) => win.addEventListener(ev, gesture, { capture: true, passive: true }));
  } catch (e) {}
}
function hushAll() {
  try { const w = frameEl.contentWindow; hushOwnMusic(w); const d = w.document; ['frame', 'ifr'].forEach((id) => { const f = d.getElementById(id); if (f && f.tagName === 'IFRAME') hushOwnMusic(f.contentWindow); }); } catch (e) {}
}
let libPlaying = false, libStop = null, libHref = null;
const frameHref = () => { try { if (!shownFrame()) return null; const d = innerDoc(); return d && d.body && govOf(d) ? d.location.href : null; } catch (e) { return null; } };
/** call when a governorate turns green: plays its liberation song once (map's own music should stay quiet: onActive(true) while it plays) */
export function playLiberation(iso) {
  const f = LIB[iso]; if (!f) return Promise.resolve(false);
  return new Promise((res) => {
    const go = () => {
      const src = blobs['lib:' + iso]; if (!src || muted) return res(false);
      if (!el) mkEl();
      libPlaying = true; clearInterval(fadeT); onActive(true); if (Loop.running()) Loop.stop();
      el.pause(); el.loop = false; el.src = src; elIso = null; el.currentTime = 0; el.volume = 0.9 * vol();
      const end = () => { if (!libPlaying) return; el.removeEventListener('ended', end); el.loop = true; libPlaying = false; libStop = null; mode = 'none'; gov = null; active = false; onActive(false); res(true); };
      el.addEventListener('ended', end);
      libHref = frameHref(); libStop = () => { libStop = null; fadeTo(0, 900); setTimeout(end, 950); };
      el.play().catch(end);
    };
    if (blobs['lib:' + iso]) go(); else { loadSong('lib:' + iso).catch(() => {}); let n = 0; const w = setInterval(() => { if (blobs['lib:' + iso] || ++n > 40) { clearInterval(w); go(); } }, 100); }
  });
}
function tick() {
  // a long liberation song keeps playing on the map, but yields as soon as the player opens a game/world
  if (libPlaying) { if (libStop) { const h = frameHref(); if (h && h !== libHref) libStop(); } return; }
  let w = 'none', g = null;
  if (shownFrame()) { try { hushAll(); const d = innerDoc(); if (d && d.body) { g = govOf(d); if (g && SONGS[g]) w = WHOLE ? 'tone' : want(d); } } catch (e) {} }
  // zoomed into a governorate on the map itself (island view, no game open): its song plays there too
  if (!g) { try { const f = focusFn(); if (f && SONGS[f]) { g = f; w = 'tone'; } } catch (e) {} }
  if (g && SONGS[g] && !blobs[g] && !loading[g] && !(retryAt[g] > Date.now())) { retryAt[g] = Date.now() + 5000; loadSong(g).catch(() => {}); }
  const act = w !== 'none' || (g && SONGS[g]);
  if (act !== active) { active = !!act; onActive(active); }
  if (w !== mode || g !== gov) { mode = w; gov = g; apply(); }
}

// ───────── playback ─────────
function fadeTo(v, ms) {
  clearInterval(fadeT); const a = el, st = a.volume, t0 = performance.now();
  fadeT = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / ms); a.volume = Math.max(0, Math.min(1, st + (v - st) * k)); if (k >= 1) { clearInterval(fadeT); if (v === 0) a.pause(); } }, 30);
}
function toneOn() {
  const src = blobs[gov]; if (!src) return; // still downloading: loadSong() calls apply() when it arrives
  if (!el) mkEl();
  if (elIso !== gov) { el.pause(); el.src = src; el.volume = 0; elIso = gov; }
  if (el.paused) { if (el.volume < 0.05) el.currentTime = 0; el.play().catch(() => {}); }
  fadeTo(0.75 * vol(), 250);
}
function toneOff() { if (el && !el.paused) fadeTo(0, 400); }
function mkEl() { el = new Audio(); el.loop = true; el.volume = 0; el.setAttribute('playsinline', ''); el.preload = 'auto'; }
let unlocked = false;
function gesture() { // runs inside a real tap (map page or any game page): unlock media + audio context, then start what is wanted
  taps.forEach((f) => f());
  if (!el) mkEl();
  if (!unlocked) {
    const any = blobs[gov] || Object.values(blobs)[0];
    if (any && !(mode === 'tone' && !muted && blobs[gov])) { // silent play/pause inside the tap primes the element (iOS) for later programmatic play
      unlocked = true;
      if (!el.src) { el.src = any; elIso = Object.keys(blobs).find((k) => blobs[k] === any); }
      el.muted = true; const pr = el.play(); const done = () => { if (!libPlaying && !(mode === 'tone' && !muted)) el.pause(); el.muted = false; };
      if (pr && pr.then) pr.then(done, done); else done();
    } else if (mode === 'tone' && !muted && blobs[gov]) unlocked = true; // apply() below plays it inside this tap
  }
  ensureCtx(); apply();
}
['pointerdown', 'touchend', 'click', 'keydown'].forEach((ev) => addEventListener(ev, gesture, { capture: true, passive: true }));
function ensureCtx() {
  if (!ac) {
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' }); ac.__radaaRaw = true;
      const lim = ac.createDynamicsCompressor(); lim.threshold.value = -10; lim.knee.value = 8; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.25;
      out = ac.createGain(); out.gain.value = 0.9 * vol(); out.connect(lim); lim.connect(ac.destination);
    } catch (e) { return false; }
  }
  if (ac.state !== 'running') ac.resume();
  return true;
}
function apply() {
  if (libPlaying) return;
  const m = muted ? 'none' : mode;
  if (m === 'tone') toneOn(); else toneOff();
  if (m === 'game') { if (ensureCtx()) { if (!Loop.running()) Loop.start(ac, out); Loop.duck(false); } }
  else if (Loop.running()) { if (m === 'tone') Loop.duck(true); else Loop.stop(); }
}

// ───────── in-level loop: maqam Hijaz on D, 104 BPM, 16 bars (darbuka maqsum, bass, oud-like pluck, ney-like lead) ─────────
const Loop = (() => {
  const BPM = 104, E = 60 / BPM / 2, hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  const OST = { D: [62, 63, 66, 67, 69, 67, 66, 63], C: [60, 67, 64, 67, 72, 67, 64, 67], Bb: [58, 65, 62, 65, 70, 65, 62, 65], A: [57, 64, 61, 64, 69, 64, 61, 64], G: [55, 62, 58, 62, 67, 62, 58, 62] };
  const BASS = { D: 38, C: 36, Bb: 34, A: 33, G: 31 };
  const CH = ['D', 'D', 'C', 'D', 'D', 'G', 'Bb', 'A', 'D', 'D', 'C', 'D', 'Bb', 'A', 'G', 'A'];
  const LEAD = [[8, 0, 2, 74], [8, 2, 2, 72], [8, 4, 2, 70], [8, 6, 2, 69], [9, 0, 2, 70], [9, 2, 2, 69], [9, 4, 2, 67], [9, 6, 2, 66], [10, 0, 2, 67], [10, 2, 2, 66], [10, 4, 2, 63], [10, 6, 2, 62], [11, 0, 6, 62],
    [12, 0, 2, 66], [12, 2, 2, 67], [12, 4, 2, 69], [12, 6, 2, 70], [13, 0, 2, 72], [13, 2, 2, 70], [13, 4, 2, 69], [13, 6, 2, 67], [14, 0, 2, 69], [14, 2, 2, 67], [14, 4, 2, 66], [14, 6, 2, 63], [15, 0, 4, 62], [15, 4, 2, 61], [15, 6, 2, 62]];
  const MAQ = [[0, 1], [1, 0], [3, 0], [4, 1], [6, 0]];
  let c, bus, duckG, timer = 0, next = 0, bar = 0, running = false;
  const env = (g, t, a, peak, dec) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0005, t + dec); };
  function pluck(t, m, v) {
    const o = c.createOscillator(), o2 = c.createOscillator(), g2 = c.createGain(), f = c.createBiquadFilter(), g = c.createGain();
    o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = hz(m); o2.frequency.value = hz(m) * 2; g2.gain.value = 0.3;
    f.type = 'lowpass'; f.frequency.value = 2200; f.Q.value = 0.5;
    env(g, t, 0.005, v, 0.42); o.connect(f); o2.connect(g2); g2.connect(f); f.connect(g); g.connect(bus); o.start(t); o2.start(t); o.stop(t + 0.45); o2.stop(t + 0.45);
  }
  function bass(t, m, len) { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = hz(m); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g); g.connect(bus); o.start(t); o.stop(t + len + 0.05); }
  function drum(t, dum) {
    const o = c.createOscillator(), g = c.createGain(); o.type = 'sine';
    if (dum) { o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.15); env(g, t, 0.004, 0.28, 0.22); }
    else { o.type = 'triangle'; o.frequency.setValueAtTime(620, t); o.frequency.exponentialRampToValueAtTime(420, t + 0.03); env(g, t, 0.003, 0.07, 0.06); }
    o.connect(g); g.connect(bus); o.start(t); o.stop(t + 0.26);
  }
  function ney(t, m, len) {
    const o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), g = c.createGain(); o.type = 'sine'; o.frequency.value = hz(m);
    lfo.frequency.value = 5; lg.gain.value = hz(m) * 0.004; lfo.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.08, t + 0.1); g.gain.setValueAtTime(0.08, t + len * 0.75); g.gain.linearRampToValueAtTime(0, t + len);
    o.connect(g); g.connect(bus); o.start(t); lfo.start(t); o.stop(t + len + 0.05); lfo.stop(t + len + 0.05);
  }
  function schedBar(t, b) {
    const ch = CH[b];
    OST[ch].forEach((m, i) => pluck(t + i * E, m + 12, i % 2 ? 0.05 : 0.075));
    bass(t, BASS[ch], E * 3); bass(t + E * 3, BASS[ch], E * 2); bass(t + E * 6, BASS[ch] + 7, E * 2);
    MAQ.forEach((s) => drum(t + s[0] * E, s[1]));
    LEAD.forEach((n) => { if (n[0] === b) ney(t + n[1] * E, n[3], n[2] * E); });
  }
  function tick() { if (!running) return; while (next < c.currentTime + 0.6) { schedBar(next, bar); next += 8 * E; bar = (bar + 1) % 16; } }
  return {
    start(ctx, dest) { if (running) return; c = ctx; bus = c.createGain(); bus.gain.value = 0; duckG = c.createGain(); bus.connect(duckG); duckG.connect(dest); bus.gain.setValueAtTime(0, c.currentTime); bus.gain.linearRampToValueAtTime(0.7, c.currentTime + 1.2); running = true; next = c.currentTime + 0.1; bar = 0; tick(); timer = setInterval(tick, 200); },
    stop() { if (!running) return; running = false; clearInterval(timer); const b = bus; b.gain.setTargetAtTime(0, c.currentTime, 0.2); setTimeout(() => b.disconnect(), 1500); },
    duck(d) { if (!running) return; duckG.gain.cancelScheduledValues(c.currentTime); duckG.gain.setTargetAtTime(d ? 0 : 1, c.currentTime, d ? 0.15 : 0.6); },
    running: () => running,
  };
})();

// test hook
if (typeof window !== 'undefined') window.__govMusic = { state: () => ({ lib: libPlaying, mode, gov, active, song: !!(el && !el.paused), loop: Loop.running(), loaded: Object.keys(blobs) }) };
