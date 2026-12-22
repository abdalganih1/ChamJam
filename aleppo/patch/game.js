// رقعة الحرير — زيرو مزّق قماش خان الحرير وبعثر قطعه: اسحب كل قطعة لمكانها بالإطار حتى ترجع النقشة الحلبية.
// العلم: النقشة قطعة صغيرة بتتكرّر (تبليط)، والقطعة نفسها إذا دوّرتها بتعطي شكل جديد (تناظر دوراني).
// كل الرسم بالكود (Canvas): قماش منسوج + خيوط مطرّزة. ما في صور جاهزة ولا ذكاء اصطناعي.
import { fitCard, idleHint, firstVisible } from '../siege/src/ux.js';

const $ = s => document.querySelector(s);
const EMBED = window.parent !== window;
const SAVE_KEY = 'aleppo.patch';
const save = (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || { stars: [] }; } catch (e) { return { stars: [] }; } })();
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { } };

// ================= الصوت (مركّب بالكود) =================
let AC = null, master = null, soundOn = true;
function audio() { if (AC) return; try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = .7; master.connect(AC.destination); } catch (e) { } }
function tone(f, d, type = 'sine', v = .2, t0 = 0, slide = 0) {
  if (!AC || !soundOn) return; const t = AC.currentTime + t0, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + d);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g); g.connect(master); o.start(t); o.stop(t + d + .02);
}
function noise(d, v = .2, f = 2000, t0 = 0, q = 1) {
  if (!AC || !soundOn) return; const t = AC.currentTime + t0, n = Math.floor(AC.sampleRate * d), b = AC.createBuffer(1, n, AC.sampleRate), a = b.getChannelData(0);
  for (let i = 0; i < n; i++) a[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = b; fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q; g.gain.value = v;
  s.connect(fl); fl.connect(g); g.connect(master); s.start(t);
}
// نغمات من مقام الحجاز (ري): ري، مي♭، فا#، صول، لا
const HIJAZ = [293.7, 311.1, 370, 392, 440, 466.2, 554.4, 587.3];
const SFX = {
  pick() { noise(.06, .12, 3200, 0, 2); },
  drop() { noise(.05, .18, 900, 0, 1.5); },
  rot() { noise(.04, .14, 2400, 0, 3); tone(880, .05, 'triangle', .05); },
  bad() { tone(140, .22, 'square', .07, 0, .6); noise(.12, .15, 300); },
  lock(k) { const f = HIJAZ[k % HIJAZ.length]; tone(f, .5, 'triangle', .13); tone(f * 2, .35, 'sine', .05, .02); noise(.03, .1, 5000, 0, 4); },
  win() { [0, 2, 3, 4, 7].forEach((k, i) => { tone(HIJAZ[k], .7, 'triangle', .14, i * .11); tone(HIJAZ[k] * 2, .5, 'sine', .05, i * .11 + .02); }); },
  click() { tone(660, .05, 'triangle', .08); },
  zap() { tone(90, .5, 'sawtooth', .09, 0, 3); noise(.4, .2, 1400, 0, .7); tone(1200, .2, 'square', .04, .1, .3); },
  truck() { tone(70, 1.4, 'sawtooth', .07, 0, 1.6); noise(1.2, .12, 400, .05, .6); tone(440, .25, 'square', .05, .9); tone(440, .25, 'square', .05, 1.25); }
};
// تسجيلات حقيقية فوق الأصوات المركّبة (radaa-audio.js)؛ نغمات الحجاز بتضل
if (self.RADAA_SFX) RADAA_SFX.map(SFX, { pick: ['pick', { vol: .7 }], drop: ['drop', { vol: .8 }], rot: ['page', { vol: .8 }], bad: ['bad', { vol: .7 }], click: ['tap', { vol: .6 }], zap: ['spark', { vol: .7 }], truck: ['truck', { vol: .8, j: 0 }], lock: ['drop', { vol: .6, keep: 1 }] });

// ================= الألوان =================
const PALS = [
  { base: '#7a1424', gold: '#e8b84a', acc: '#3fc1b0', light: '#f6e2b0', dark: '#3d0710' }, // قرمزي وذهبي
  { base: '#efe0c0', gold: '#2b3a8c', acc: '#b8262f', light: '#ffffff', dark: '#b9a37a' }, // عاجي ونيلي
  { base: '#163452', gold: '#e8b84a', acc: '#d9677a', light: '#f6e2b0', dark: '#0a1a2c' }, // أزرق حلبي
  { base: '#1f4a3a', gold: '#e8c25a', acc: '#d8434a', light: '#fbecc4', dark: '#0e2a20' }, // أخضر وذهبي
  { base: '#6e1020', gold: '#f0c050', acc: '#46c8b8', light: '#fff0c8', dark: '#360610' }  // سجادة القلعة
];

// ================= القطع (Motifs) =================
// كل قطعة بتنرسم بإحداثيات 0..1 باتجاه 0، وبعدين بتندار r×90° مع عقارب الساعة.
// الخيوط بتلمس الحواف عند منتصفها أو زواياها بنفس المكان، فالنقشة بتكمل بين الجيران.
// sym: كم دورة بتعطي نفس الشكل (4 = ما بتفرق كيف تدوّرها، 1 = لازم اتجاه واحد)
const MOTIF = { C: { sym: 1 }, E: { sym: 1 }, S: { sym: 4 }, D: { sym: 4 }, A: { sym: 2 }, Q: { sym: 1 }, G: { sym: 1 } };
const weaveCache = {};
function weave(pal) { // نسيج سادة: خيوط سدى ولحمة متقاطعة
  if (weaveCache[pal.base]) return weaveCache[pal.base];
  const c = document.createElement('canvas'); c.width = c.height = 8; const x = c.getContext('2d');
  x.fillStyle = pal.base; x.fillRect(0, 0, 8, 8);
  for (let i = 0; i < 8; i += 2) for (let j = 0; j < 8; j += 2) { const up = ((i + j) / 2) % 2; x.fillStyle = up ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.12)'; x.fillRect(i, j, 2, 1); x.fillStyle = up ? 'rgba(0,0,0,.1)' : 'rgba(255,255,255,.05)'; x.fillRect(i, j + 1, 1, 1); }
  return (weaveCache[pal.base] = c);
}
function thread(x, S, path, col, w, hi = 'rgba(255,255,255,.45)', stitch = true) {
  x.save(); x.lineCap = 'round'; x.lineJoin = 'round';
  x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = w * S * 1.25; x.translate(0, S * .012); path(); x.stroke(); x.translate(0, -S * .012);
  x.strokeStyle = col; x.lineWidth = w * S; path(); x.stroke();
  x.strokeStyle = hi; x.lineWidth = w * S * .28; x.translate(-S * .006, -S * .006); path(); x.stroke(); x.translate(S * .006, S * .006);
  if (stitch) { x.setLineDash([S * .018, S * .03]); x.strokeStyle = 'rgba(0,0,0,.28)'; x.lineWidth = w * S * .9; path(); x.stroke(); x.setLineDash([]); }
  x.restore();
}
function drawMotif(x, S, m, pal, fake) {
  x.save(); x.fillStyle = x.createPattern(weave(pal), 'repeat'); x.fillRect(0, 0, S, S); x.restore();
  const P = (a, b) => [a * S, b * S], L = (pts) => () => { x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a * S, b * S) : x.moveTo(a * S, b * S)); };
  const fillPoly = (pts, col) => { x.beginPath(); pts.forEach(([a, b], i) => i ? x.lineTo(a * S, b * S) : x.moveTo(a * S, b * S)); x.closePath(); x.fillStyle = col; x.fill(); };
  const dot = (a, b, r, col) => { x.beginPath(); x.arc(a * S, b * S, r * S, 0, 7); x.fillStyle = col; x.fill(); };
  const star8 = (cx, cy, r, col, col2) => { const pts = []; for (let k = 0; k < 16; k++) { const ang = k * Math.PI / 8 - Math.PI / 2, rr = k % 2 ? r * .55 : r; pts.push([cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr]); } fillPoly(pts, col); x.strokeStyle = col2; x.lineWidth = S * .015; x.stroke(); };
  const g = pal.gold, a = pal.acc, li = pal.light;
  const band = (horiz) => { // شريط الحاشية: خطّين ذهب وبيناتهم متعرّج
    const lines = horiz ? [[[0, .1], [1, .1]], [[0, .3], [1, .3]]] : [[[.1, 0], [.1, 1]], [[.3, 0], [.3, 1]]];
    lines.forEach(l => thread(x, S, L(l), g, .035));
    const z = []; for (let k = 0; k <= 8; k++) { const t = k / 8, o = k % 2 ? .27 : .13; z.push(horiz ? [t, o] : [o, t]); }
    thread(x, S, L(z), a, .028, 'rgba(255,255,255,.35)', false);
  };
  if (m === 'C') {
    x.save(); x.beginPath(); x.rect(0, 0, S, S * .4); x.clip(); band(true); x.restore();
    x.save(); x.beginPath(); x.moveTo(0, S * .4); x.lineTo(S * .4, S * .4); x.lineTo(S * .4, S); x.lineTo(0, S); x.clip(); band(false); x.restore();
    fillPoly([[.04, .04], [.36, .04], [.36, .36], [.04, .36]], pal.dark); star8(.2, .2, .15, g, li); dot(.2, .2, .04, a);
    thread(x, S, L([[.3, .3], [.5, .5]]), g, .025); dot(.55, .55, .05, a); dot(.55, .55, .025, li);
  } else if (m === 'E') {
    band(true); thread(x, S, L([[.5, .3], [.5, 1]]), g, .035);
    fillPoly([[.5, .42], [.62, .56], [.5, .7], [.38, .56]], a); dot(.5, .56, .035, li);
    dot(.2, .55, .03, g); dot(.8, .55, .03, g);
  } else if (m === 'S') {
    [[[.5, 0], [.5, 1]], [[0, .5], [1, .5]]].forEach(l => thread(x, S, L(l), g, .035));
    star8(.5, .5, .3, a, li); star8(.5, .5, .17, g, pal.dark); dot(.5, .5, .05, li);
    [[.18, .18], [.82, .18], [.18, .82], [.82, .82]].forEach(([p, q]) => dot(p, q, .03, g));
  } else if (m === 'D') {
    thread(x, S, L([[.5, 0], [1, .5], [.5, 1], [0, .5], [.5, 0]]), g, .035);
    fillPoly([[.5, .2], [.8, .5], [.5, .8], [.2, .5]], a); fillPoly([[.5, .33], [.67, .5], [.5, .67], [.33, .5]], pal.dark); dot(.5, .5, .06, g);
    [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([p, q]) => dot(p, q, .07, li));
  } else if (m === 'A' || m === 'G') {
    const arc = (cx, cy, a0) => () => { x.beginPath(); x.arc(cx * S, cy * S, .5 * S, a0, a0 + Math.PI / 2); };
    thread(x, S, arc(0, 0, 0), g, .05); thread(x, S, arc(1, 1, Math.PI), g, .05);
    const inner = (cx, cy, a0) => () => { x.beginPath(); x.arc(cx * S, cy * S, .32 * S, a0, a0 + Math.PI / 2); };
    thread(x, S, inner(0, 0, 0), a, .025, undefined, false); thread(x, S, inner(1, 1, Math.PI), a, .025, undefined, false);
    dot(.08, .08, .06, li); dot(.92, .92, .06, li); dot(.5, .5, .05, a); dot(.5, .5, .025, li);
    if (fake) { // قطعة زيرو المزيّفة: خيط أحمر مقطوع بنص القوس
      x.save(); x.globalCompositeOperation = 'source-over'; x.fillStyle = x.createPattern(weave(pal), 'repeat');
      x.beginPath(); x.arc(.36 * S, .36 * S, .09 * S, 0, 7); x.fill(); x.restore();
      thread(x, S, L([[.27, .43], [.33, .37]]), '#ff2a2a', .04, 'rgba(255,200,200,.6)', false);
      thread(x, S, L([[.39, .31], [.45, .25]]), '#ff2a2a', .04, 'rgba(255,200,200,.6)', false);
      dot(.36, .36, .025, '#ff2a2a');
    }
  } else if (m === 'Q') { // ربع وردة: مركز الوردة بزاوية القطعة السفلية اليمنى
    const ring = (r, col, w) => thread(x, S, () => { x.beginPath(); x.arc(S, S, r * S, Math.PI, Math.PI * 1.5); }, col, w);
    x.beginPath(); x.moveTo(S, S); x.arc(S, S, .5 * S, Math.PI, Math.PI * 1.5); x.closePath(); x.fillStyle = pal.dark; x.fill();
    for (let k = 0; k < 4; k++) { const ang = Math.PI + (k + .5) * Math.PI / 8, cx = 1 + Math.cos(ang) * .62, cy = 1 + Math.sin(ang) * .62; dot(cx, cy, .065, a); dot(cx, cy, .03, li); }
    ring(.75, g, .035); ring(.5, g, .04); ring(.3, a, .03);
    for (let k = 0; k < 3; k++) { const ang = Math.PI + (k + 1) * Math.PI / 8; thread(x, S, L([[1 + Math.cos(ang) * .3, 1 + Math.sin(ang) * .3], [1 + Math.cos(ang) * .5, 1 + Math.sin(ang) * .5]]), g, .022, undefined, false); }
    dot(1, 1, .14, g);
    thread(x, S, L([[.5, 0], [.5, .44]]), g, .035); thread(x, S, L([[0, .5], [.44, .5]]), g, .035);
    dot(.16, .16, .05, a);
  }
  // حافة القطعة: خيوط مقصوصة رفيعة
  x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = Math.max(1, S * .012); x.strokeRect(0, 0, S, S);
}

// ================= المراحل =================
// code: حرف القطعة + اتجاهها. الحاشية: C زاوية (0 فوق يسار، 1 فوق يمين، 2 تحت يمين، 3 تحت يسار)، E طرف (0 فوق، 1 يمين، 2 تحت، 3 يسار)
function framed(w, h, inner) {
  const g = [];
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const t = j === 0, b = j === h - 1, l = i === 0, r = i === w - 1;
    g.push(t && l ? 'C0' : t && r ? 'C1' : b && r ? 'C2' : b && l ? 'C3' : t ? 'E0' : r ? 'E1' : b ? 'E2' : l ? 'E3' : inner(i - 1, j - 1));
  }
  return g;
}
// split: نسبة الخانات المقصوصة بالمايل (مثلثات). size: مساحة القطعة بأنصاف الخانات [أقل، أكتر]
// shake: زيرو بيهزّ الطاولة. par: ثواني الشاحنة لحماة
// قاعدة المشروع: كل مهمة = مرحلتين بالضبط → LEVELS = مخدّة الخان ثم طلبية حماة (الباقي محفوظ مو مستعمل)
const ALL_LEVELS = [
  { name: 'مخدّة الخان', w: 3, h: 3, rot: false, split: 1, size: [2, 3], par: 60, cells: framed(3, 3, () => 'S0'),
    story: 'زيرو اخترق ملف النقشة اللي وصل للنول عبر سيلك لينك، فطلع القماش ممزّق. طلبية حماة ناطرة: رجّع النقشة!',
    fact: '🧵 النقشة الحلبية بتبلّش من حاشية بتحوّط القماش، وبنصّها نجمة ثمانية: كل قطعة إلها مكان واحد بس' },
  { name: 'شال المعيّن', w: 3, h: 3, rot: false, split: 1, size: [2, 3], par: 60, cells: framed(3, 3, () => 'D0'),
    story: 'المقص المخترق صار يقصّ مايل: مثلثات وأشكال غريبة. شوف الخيوط وين بتكمل',
    fact: '🔄 الحاشية نفسها بتندار 90° عند كل زاوية: هاد اسمه «التناظر الدوراني»، ومنه بتطلع كل الزخارف الحلبية' },
  { name: 'زنّار المعيّنات', w: 4, h: 4, rot: false, split: 1, size: [2, 3], par: 120, cells: framed(4, 4, () => 'D0'),
    story: 'المعيّنات بتتكرّر: القطع المتشابهة بتركب بأي مكان متلها',
    fact: '🔺 مثلثين قائمين بيعملوا مربّع، وأربع مثلثات بيعملوا معيّن: هيك بيقصّ الخيّاط الحلبي القماش بدون هدر' },
  { name: 'وردة حلب', w: 4, h: 4, rot: false, split: 1, size: [2, 4], par: 150, fakes: 1, shake: true, cells: framed(4, 4, (i, j) => 'Q' + [0, 1, 3, 2][j * 2 + i]),
    story: 'زيرو صار يهزّ الطاولة كل شوي! القطعة اللي ما ثبّتّها بتطير. وانتبه: دسّ قطعة بخيط أحمر',
    fact: '🌸 ربع وردة واحد، دوّرته 4 مرات، طلعت وردة كاملة. هيك بيرسموا الزخرفة الإسلامية: قاعدة صغيرة بتنعاد' },
  { name: 'طلبية حماة', w: 4, h: 4, rot: false, split: 1, size: [2, 4], par: 170, fakes: 2, shake: true, cells: framed(4, 4, (i, j) => 'A' + ((i + j) % 2)),
    story: 'الشاحنة لحماة شغّلت موتورها. زيرو صار يهزّ الطاولة، ودسّ قطع بخيط أحمر: ركّبها قبل ما تمشي!',
    fact: '🐞 زيرو دسّ قطع فيها خيط أحمر مقطوع. العقل البشري بيكشف الغلط لأنو بيشوف النمط: هيك بيلاقي المبرمج الـ«bug»' }
];
const LEVELS = [ALL_LEVELS[0], ALL_LEVELS[4]];

// ================= القصّ: خانات ومثلثات =================
// كل خانة يا مربّع كامل، يا مقصوصة بقطر (\ أو /) لمثلثين. القطعة = مجموعة وحدات متجاورة.
// الوحدة: { c: رقم الخانة، t: 'S' مربع | 'a'/'b' مثلث، poly: نقاط بوحدة الخانة، sides: الأضلاع المشتركة مع الخانات الجيران }
function makeUnits(L) {
  const U = [];
  for (let k = 0; k < L.w * L.h; k++) {
    const i = k % L.w, j = Math.floor(k / L.w);
    if (Math.random() >= L.split) { U.push({ c: k, t: 'S', poly: [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], sides: ['T', 'R', 'B', 'L'], area: 2 }); continue; }
    if (Math.random() < .5) { // قطر "\"
      U.push({ c: k, t: 'a', poly: [[i, j], [i + 1, j], [i + 1, j + 1]], sides: ['T', 'R'], area: 1 });
      U.push({ c: k, t: 'b', poly: [[i, j], [i + 1, j + 1], [i, j + 1]], sides: ['B', 'L'], area: 1 });
    } else { // قطر "/"
      U.push({ c: k, t: 'a', poly: [[i, j], [i + 1, j], [i, j + 1]], sides: ['T', 'L'], area: 1 });
      U.push({ c: k, t: 'b', poly: [[i + 1, j], [i + 1, j + 1], [i, j + 1]], sides: ['R', 'B'], area: 1 });
    }
  }
  U.forEach((u, n) => u.n = n);
  const opp = { T: 'B', B: 'T', L: 'R', R: 'L' }, step = { T: [0, -1], B: [0, 1], L: [-1, 0], R: [1, 0] };
  U.forEach(u => { u.nb = []; const i = u.c % L.w, j = Math.floor(u.c / L.w);
    U.forEach(v => { if (v !== u && v.c === u.c) u.nb.push(v.n); });
    u.sides.forEach(s => { const ii = i + step[s][0], jj = j + step[s][1]; if (ii < 0 || jj < 0 || ii >= L.w || jj >= L.h) return; const v = U.find(v => v.c === jj * L.w + ii && v.sides.includes(opp[s])); if (v) u.nb.push(v.n); }); });
  return U;
}
function makePieces(L, U) { // تجميع عشوائي: كل قطعة بتكبر لحد مساحتها، وما بتطلع أكبر من خانتين×خانتين
  const own = new Array(U.length).fill(-1), groups = [], order = shuffle(U.map(u => u.n));
  for (const s of order) {
    if (own[s] >= 0) continue; const g = [s]; own[s] = groups.length;
    const want = L.size[0] + Math.floor(Math.random() * (L.size[1] - L.size[0] + 1)); let area = U[s].area;
    for (let tries = 0; tries < 20 && area < want; tries++) {
      const cand = shuffle(g.flatMap(n => U[n].nb).filter(n => own[n] < 0));
      const ok = cand.find(n => { if (area + U[n].area > want) return false; if (g.length === 1 && U[g[0]].c === U[n].c && (area + U[n].area >= want)) return false; /* ممنوع قطعة = مربّع خانة */ const cs = [...g, n].map(m => U[m].c), is = cs.map(c => c % L.w), js = cs.map(c => Math.floor(c / L.w)); return Math.max(...is) - Math.min(...is) < 2 && Math.max(...js) - Math.min(...js) < 2; });
      if (ok == null) break; g.push(ok); own[ok] = groups.length; area += U[ok].area;
    }
    groups.push(g);
  }
  return groups;
}

// ================= الحالة =================
let LV = 0, Lv = null, pal = null, pieces = [], units = [], mistakes = 0, hintsUsed = 0, won = false, lay = null, img = null, t0 = 0, zT = 0, zN = 0;
const boardEl = $('#board'), slotsEl = $('#slots'), piecesEl = $('#pieces');
const target = k => { const c = Lv.cells[k]; return { m: c[0], r: +c[1] }; };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// بصمة القطعة: شكلها + نقشة خاناتها. قطعتين بنفس البصمة بيمشوا مكان بعض (القطع المتكرّرة)
function sigOf(g, rot = 0) {
  const us = g.map(n => units[n]), i0 = Math.min(...us.map(u => u.c % Lv.w)), j0 = Math.min(...us.map(u => Math.floor(u.c / Lv.w)));
  return us.map(u => { const c = target(u.c), per = 4 / MOTIF[c.m].sym; return [u.c % Lv.w - i0, Math.floor(u.c / Lv.w) - j0, u.t + u.poly.map(([x, y]) => (x - (u.c % Lv.w)) + '' + (y - Math.floor(u.c / Lv.w))).join(''), c.m + ((c.r + rot) % per)].join(','); }).sort().join('|');
}
function loadLevel(i) {
  LV = i; Lv = LEVELS[i]; pal = PALS[i % PALS.length]; won = false; t0 = 0; mistakes = 0; hintsUsed = 0; zN = 0; boardEl.classList.remove('woven', 'zhit');
  piecesEl.innerHTML = ''; slotsEl.innerHTML = ''; slotsEl.style.gridTemplateColumns = `repeat(${Lv.w}, 1fr)`; slotsEl.style.gridTemplateRows = `repeat(${Lv.h}, 1fr)`;
  for (let k = 0; k < Lv.w * Lv.h; k++) { const d = document.createElement('div'); d.className = 'slot'; slotsEl.append(d); }
  units = makeUnits(Lv); const groups = makePieces(Lv, units);
  const list = groups.map(g => ({ g }));
  for (let z = 0; z < (Lv.fakes || 0); z++) { const src = list[Math.floor(Math.random() * groups.length)]; list.push({ g: src.g, fake: true }); }
  pieces = shuffle(list).map((p, id) => {
    const us = p.g.map(n => units[n]), xs = us.flatMap(u => u.poly.map(q => q[0])), ys = us.flatMap(u => u.poly.map(q => q[1]));
    const P = { ...p, id, i0: Math.min(...xs), j0: Math.min(...ys), bw: Math.max(...xs) - Math.min(...xs), bh: Math.max(...ys) - Math.min(...ys), rot: 0, tilt: (Math.random() - .5) * 16, locked: false, on: false, x: 0, y: 0 };
    P.sig = sigOf(P.g); P.single = P.g.length === 1 && units[P.g[0]].t === 'S';
    if (Lv.rot) P.rot = 1 + Math.floor(Math.random() * 3);
    if (Lv.rot && P.single && sigOf(P.g, P.rot) === P.sig) P.rot = (P.rot + 1) % 4; // ما تبلّش صحيحة صدفة
    const el = document.createElement('div'); el.className = 'pc' + (P.fake ? ' fake' : ''); const cv = document.createElement('canvas'); el.append(cv); piecesEl.append(el); P.el = el; P.cv = cv;
    return P;
  });
  $('#lvN').textContent = (i + 1) + '/' + LEVELS.length; layout(); drawTarget(); count(); truck(0);
  const z = Lv.fakes ? `<span class="chip z">🐞 ${Lv.fakes} قطع بخيط أحمر: لا تركّبها</span>` : '';
  card(`<h2>${Lv.name}</h2><div class="story">${Lv.story}</div>
    <canvas class="big" id="bigT"></canvas>
    <div class="chips"><span class="chip">👆 اسحب القطعة لمكانها</span>${Lv.rot ? '<span class="chip">🔄 كبسة = دوّرها</span>' : ''}${Lv.shake ? '<span class="chip z">⚡ زيرو بيهزّ الطاولة</span>' : ''}${z}<span class="chip">🚚 لحماة: ${Lv.par} ثانية</span></div>
    <button class="cta" id="ok">يلا</button>`);
  drawTarget($('#bigT'), 260);
  $('#ok').onclick = () => { audio(); SFX.click(); hideCover(); t0 = performance.now(); zT = performance.now() + 9000; if (Lv.shake && window.RADAA_ZERO) RADAA_ZERO.say('القطعة اللي ما بتثبّتها… بطيّرها.', 2200); };
}
// صورة النقشة كاملة (الهدف، ومنها بتنقصّ القطع)
function renderImage(cs) {
  const cv = document.createElement('canvas'); cv.width = cs * Lv.w; cv.height = cs * Lv.h; const x = cv.getContext('2d'), tmp = document.createElement('canvas'); tmp.width = tmp.height = cs;
  Lv.cells.forEach((c, k) => { drawMotif(tmp.getContext('2d'), cs, c[0], pal); x.save(); x.translate((k % Lv.w + .5) * cs, (Math.floor(k / Lv.w) + .5) * cs); x.rotate(+c[1] * Math.PI / 2); x.drawImage(tmp, -cs / 2, -cs / 2); x.restore(); });
  return cv;
}
function drawRef() { // صورة السجادة الأصلية باهتة على الإطار: مرجع كبير بمكانه
  let r = $('#ref'); if (!r) { r = document.createElement('canvas'); r.id = 'ref'; boardEl.insertBefore(r, $('#sheen')); }
  const src = img; r.width = src.width; r.height = src.height; r.getContext('2d').drawImage(src, 0, 0);
}
function drawTarget(cv = $('#tgt'), px) {
  const S = px || Math.round(cv.getBoundingClientRect().width || 40), d = Math.min(2, devicePixelRatio || 1), cs = Math.floor(S * d / Math.max(Lv.w, Lv.h)), src = renderImage(cs);
  cv.width = src.width; cv.height = src.height; if (px) cv.style.aspectRatio = Lv.w + '/' + Lv.h; cv.getContext('2d').drawImage(src, 0, 0);
}
function paintPiece(P) { // القطعة = جزء من الصورة مقصوص على شكلها، مع حافة قماش مقصوص
  const d = Math.min(2, devicePixelRatio || 1), cs = lay.cs * d, W = Math.round(P.bw * cs), H = Math.round(P.bh * cs);
  P.cv.width = W; P.cv.height = H; const x = P.cv.getContext('2d');
  const path = () => { x.beginPath(); P.g.forEach(n => { const u = units[n], cx = u.poly.reduce((a, q) => a + q[0], 0) / u.poly.length, cy = u.poly.reduce((a, q) => a + q[1], 0) / u.poly.length;
    u.poly.forEach(([px, py], k) => { const ex = px + (px - cx) * .02, ey = py + (py - cy) * .02, X = (ex - P.i0) * cs, Y = (ey - P.j0) * cs; k ? x.lineTo(X, Y) : x.moveTo(X, Y); }); x.closePath(); }); };
  x.save(); path(); x.clip(); x.drawImage(img, -P.i0 * cs, -P.j0 * cs, Lv.w * cs, Lv.h * cs);
  if (P.fake) { // خيط زيرو الأحمر: مقطوع بنص القطعة
    x.lineCap = 'round'; const cx = W / 2, cy = H / 2, r = Math.min(W, H) * .3;
    x.strokeStyle = 'rgba(0,0,0,.4)'; x.lineWidth = cs * .07; x.beginPath(); x.moveTo(cx - r, cy + r * .4); x.lineTo(cx - r * .15, cy - r * .1); x.moveTo(cx + r * .15, cy + r * .1); x.lineTo(cx + r, cy - r * .4); x.stroke();
    x.strokeStyle = '#ff2a2a'; x.lineWidth = cs * .05; x.stroke(); x.fillStyle = '#ff2a2a'; x.beginPath(); x.arc(cx, cy, cs * .035, 0, 7); x.fill();
  }
  x.restore();
  // الحافة الخارجية بس (الأضلاع اللي مو مشتركة جوّا القطعة)
  const cnt = new Map(), key = (a, b) => [a, b].map(q => q.join(',')).sort().join(';');
  P.g.forEach(n => { const p = units[n].poly; p.forEach((q, k) => { const kk = key(q, p[(k + 1) % p.length]); cnt.set(kk, (cnt.get(kk) || 0) + 1); }); });
  x.lineCap = 'round';
  for (const [kk, c] of cnt) { if (c > 1) continue; const [a, b] = kk.split(';').map(s => s.split(',').map(Number)); const A = [(a[0] - P.i0) * cs, (a[1] - P.j0) * cs], B = [(b[0] - P.i0) * cs, (b[1] - P.j0) * cs];
    x.strokeStyle = 'rgba(255,240,210,.55)'; x.lineWidth = Math.max(1, cs * .014); x.setLineDash([cs * .03, cs * .025]); x.beginPath(); x.moveTo(...A); x.lineTo(...B); x.stroke(); x.setLineDash([]); }
}

// ================= التخطيط =================
const P0 = () => innerHeight > innerWidth;
function layout() {
  const W = innerWidth, H = innerHeight, h = parseFloat(getComputedStyle($('.plate')).height) || 46;
  // الحدود من مكان الأزرار الحقيقي (جوّا الخريطة في هامش آمن فوق للجزيرة/الكاميرا)
  const tb = $('#trkBar').getBoundingClientRect(), tg = $('#tgtBox').getBoundingClientRect(), bl = $('.bl').getBoundingClientRect();
  const top = Math.max(h + 30, tb.bottom + 8, P0() ? tg.bottom + 6 : 0), bot = Math.max(h + 22, H - bl.top + 8), side = 10, P = H > W;
  const A = { x0: side + (EMBED ? 46 : 0), y0: top, x1: W - side, y1: H - bot };
  const aw = A.x1 - A.x0, ah = A.y1 - A.y0, ratio = Lv.w / Lv.h;
  let bw, bh;
  if (P) { bw = Math.min(aw, ah * .55 * ratio); bh = bw / ratio; } else { bh = Math.min(ah, aw * .5 / ratio); bw = bh * ratio; }
  const fr = Math.max(8, Math.round(Math.min(bw, bh) * .035)); boardEl.style.setProperty('--fr', fr + 'px');
  const bx = A.x0 + (aw - bw) / 2, by = P ? A.y0 : A.y0 + (ah - bh) / 2;
  Object.assign(boardEl.style, { left: bx + 'px', top: by + 'px', width: bw + 'px', height: bh + 'px' });
  const cs = (bw - 2 * fr) / Lv.w;
  const rects = P ? [{ x0: A.x0, y0: by + bh + 8, x1: A.x1, y1: A.y1 }] : [{ x0: A.x0, y0: A.y0, x1: bx - 8, y1: A.y1 }, { x0: bx + bw + 8, y0: A.y0, x1: A.x1, y1: A.y1 }];
  // حجم القطع بالطاولة: أكبر حجم بيوسع كل القطع (مسموح تتداخل شوي متل القماش المبعثر)
  const n = pieces.length, md = Math.max(1, ...pieces.map(p => Math.max(p.bw, p.bh) * .95)); let s = 1, cells = [];
  for (; s > .3; s *= .94) { cells = []; const g = cs * s * md; rects.forEach(R => { const nx = Math.floor((R.x1 - R.x0) / g), ny = Math.floor((R.y1 - R.y0) / g); const ox = R.x0 + ((R.x1 - R.x0) - nx * g) / 2, oy = R.y0 + ((R.y1 - R.y0) - ny * g) / 2; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) cells.push([ox + (i + .5) * g, oy + (j + .5) * g]); }); if (cells.length >= n) break; }
  if (!cells.length) cells = [[(A.x0 + A.x1) / 2, A.y1 - 40]];
  const order = cells.map((c, k) => k).sort((a, b) => ((a * 7919) % 97) - ((b * 7919) % 97));
  const rescale = lay && Math.abs(lay.cs - cs) > .5;
  lay = { cs, s, bx: bx + fr, by: by + fr, cells, order, A };
  img = renderImage(Math.round(cs * Math.min(2, devicePixelRatio || 1))); drawRef();
  pieces.forEach((p, k) => { if (!p.on && !p.locked) { const c = cells[order[k % cells.length]]; p.x = c[0]; p.y = c[1]; } paintPiece(p); place(p); });
}
// مركز القطعة الصحيح على الإطار
const homeOf = p => [lay.bx + (p.i0 + p.bw / 2) * lay.cs, lay.by + (p.j0 + p.bh / 2) * lay.cs];
function place(p) { // p.x,p.y = مركز القطعة على الشاشة
  const big = p.on || p.locked || p.drag, sc = big ? 1 : lay.s, w = p.bw * lay.cs, h = p.bh * lay.cs;
  let x = p.x, y = p.y; if (p.locked) [x, y] = homeOf(p);
  p.el.style.width = w + 'px'; p.el.style.height = h + 'px';
  p.el.style.transform = `translate(${x - w / 2}px, ${y - h / 2}px) rotate(${p.rot * 90 + (big ? 0 : p.tilt)}deg) scale(${sc})`;
}
// القطعة لمّا نلمسها: هل الإصبع على قماشها فعلاً (مش على الفراغ حوالين المثلث)؟
function hitPiece(p, X, Y) {
  const big = p.on || p.locked || p.drag, sc = big ? 1 : lay.s, ang = -(p.rot * 90 + (big ? 0 : p.tilt)) * Math.PI / 180;
  let dx = (X - p.x) / sc, dy = (Y - p.y) / sc; [dx, dy] = [dx * Math.cos(ang) - dy * Math.sin(ang), dx * Math.sin(ang) + dy * Math.cos(ang)];
  const u = p.i0 + p.bw / 2 + dx / lay.cs, v = p.j0 + p.bh / 2 + dy / lay.cs, pad = .12;
  return p.g.some(n => { const poly = units[n].poly, cx = poly.reduce((a, q) => a + q[0], 0) / poly.length, cy = poly.reduce((a, q) => a + q[1], 0) / poly.length;
    const uu = cx + (u - cx) / (1 + pad), vv = cy + (v - cy) / (1 + pad); let inside = false;
    for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) { const [xa, ya] = poly[a], [xb, yb] = poly[b]; if ((ya > vv) !== (yb > vv) && uu < (xb - xa) * (vv - ya) / (yb - ya) + xa) inside = !inside; } return inside; });
}

// ================= السحب والتدوير =================
let dragging = null, zTop = 10;
piecesEl.addEventListener('pointerdown', e => {
  if (won || !$('#cover').hidden || dragging) return; audio();
  const p = pieces.filter(q => !q.locked).sort((a, b) => (+b.el.style.zIndex || 0) - (+a.el.style.zIndex || 0)).find(q => hitPiece(q, e.clientX, e.clientY)); if (!p) return;
  e.preventDefault(); piecesEl.setPointerCapture(e.pointerId); dragging = p; p.el.style.zIndex = ++zTop;
  p.t0 = performance.now(); p.sx = e.clientX; p.sy = e.clientY; p.ox = p.x - e.clientX; p.oy = p.y - e.clientY; p.moved = false; poke();
});
piecesEl.addEventListener('pointermove', e => {
  const p = dragging; if (!p) return;
  if (!p.moved && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 8) { p.moved = true; p.drag = true; p.on = false; p.el.classList.add('drag'); SFX.pick(); }
  if (p.moved) { const lift = e.pointerType === 'touch' ? lay.cs * .3 : 0; p.x = e.clientX + p.ox; p.y = e.clientY + p.oy - lift; p.el.style.transition = 'width .2s, height .2s'; place(p); }
});
const up = e => {
  const p = dragging; if (!p) return; dragging = null; p.el.style.transition = '';
  if (!p.moved) { if (Lv.rot && performance.now() - p.t0 < 500) rotate(p); return; }
  p.drag = false; p.el.classList.remove('drag'); drop(p);
};
piecesEl.addEventListener('pointerup', up); piecesEl.addEventListener('pointercancel', up);
// وين بتثبت القطعة: مكانها، أو مكان أي قطعة إلها نفس البصمة (القطع المتكرّرة)
function homes(p) {
  const out = []; if (p.fake) return out; const rs = p.single ? [p.rot] : p.rot % 4 === 0 ? [0] : [];
  if (!rs.length) return out;
  const s = p.single ? sigOf(p.g, p.rot) : p.sig;
  pieces.forEach(q => { if (q.fake || q.locked) return; if (q === p ? s === p.sig : q.sig === s) out.push(q); });
  return out;
}
function onBoard(x, y) { return x > lay.bx - lay.cs * .2 && y > lay.by - lay.cs * .2 && x < lay.bx + lay.cs * (Lv.w + .2) && y < lay.by + lay.cs * (Lv.h + .2); }
function drop(p) {
  const near = homes(p).map(q => [q, Math.hypot(p.x - homeOf(q)[0], p.y - homeOf(q)[1])]).filter(([, d]) => d < lay.cs * .55).sort((a, b) => a[1] - b[1])[0];
  if (near) { const q = near[0]; if (q !== p) { [p.i0, q.i0] = [q.i0, p.i0]; [p.j0, q.j0] = [q.j0, p.j0]; [p.g, q.g] = [q.g, p.g]; if (p.single) { p.rot = 0; } } lockPiece(p); return; }
  if (p.fake && onBoard(p.x, p.y)) { mistakes++; SFX.bad(); bump(p); toast('🐞 خيط أحمر! هي قطعة مزيّفة من زيرو', 'bad'); toTable(p); return; }
  if (onBoard(p.x, p.y)) { // مو بمحلها: بتهتز وبترجع عالطاولة (ما في قطع ضايعة فوق الإطار)
    mistakes++; SFX.bad(); toast('مو هون… قارن مع الرسمة الباهتة تحتها', 'bad'); toTable(p); bump(p); return;
  }
  SFX.drop(); p.on = false; clamp(p); place(p);
}
function bump(p) { p.el.classList.remove('bad'); void p.el.offsetWidth; p.el.classList.add('bad'); }
function clamp(p) { const A = lay.A, r = Math.max(p.bw, p.bh) * lay.cs * (p.on ? 1 : lay.s) / 2 * .6; p.x = Math.max(A.x0 + r, Math.min(A.x1 - r, p.x)); p.y = Math.max(A.y0 + r, Math.min(A.y1 - r, p.y)); }
function toTable(p) { p.on = false; const c = lay.cells[lay.order[p.id % lay.cells.length]]; p.x = c[0]; p.y = c[1]; place(p); }
function rotate(p) { p.rot = (p.rot + 1) % 4; SFX.rot(); place(p); if (p.on) { const near = homes(p).find(q => Math.hypot(p.x - homeOf(q)[0], p.y - homeOf(q)[1]) < lay.cs * .38); if (near) drop(p); } }
let lockN = 0;
function lockPiece(p) {
  if (p.single) p.rot = 0; // المربّع المتكرّر: بنصفّي اتجاهه حسب خانته (الشكل نفسه)
  p.locked = true; p.on = true; p.el.classList.add('lock'); p.el.style.zIndex = 1; SFX.lock(lockN++); paintPiece(p); place(p); count();
  if (pieces.filter(q => !q.fake).every(q => q.locked)) win();
}
function count() { const real = pieces.filter(q => !q.fake), n = real.filter(q => q.locked).length; $('#cnt b').textContent = n + '/' + real.length; }

// ================= زيرو والشاحنة =================
// الشاحنة لحماة: شريط بيمشي مع الوقت (ما في خسارة، بس النجوم بتقلّ). زيرو بيهزّ الطاولة: القطع اللي ع الإطار ومش مثبّتة بتطير لبرّا
function truck(f) { $('#trk').style.setProperty('--f', Math.min(1, f)); $('#trkBar').classList.toggle('late', f >= 1); }
function tick() {
  requestAnimationFrame(tick); if (!Lv || won || !$('#cover').hidden || !t0) return;
  const now = performance.now(); truck((now - t0) / 1000 / Lv.par);
  if (Lv.shake && now > zT) { zT = now + 20000; zapp(); }
}
function zapp() {
  const loose = pieces.filter(q => q.on && !q.locked && !q.drag);
  boardEl.classList.remove('zhit'); void boardEl.offsetWidth; boardEl.classList.add('zhit'); SFX.zap();
  if (window.RADAA_ZERO && RADAA_ZERO.glitch) try { RADAA_ZERO.glitch(); } catch (e) { }
  if (loose.length) loose.forEach(q => toTable(q));
  else if (Lv.rot) { const t = pieces.filter(q => !q.on && !q.locked && !q.drag); if (t.length) { const q = t[Math.floor(Math.random() * t.length)]; q.rot = (q.rot + 1) % 4; place(q); } }
  zN++;
}

// ================= الفوز =================
function win() {
  won = true; boardEl.classList.add('woven'); setTimeout(SFX.win, 250);
  pieces.filter(q => q.fake).forEach(q => { q.el.style.transition = 'opacity .6s'; q.el.style.opacity = '.2'; });
  const secs = (performance.now() - t0) / 1000, late = secs > Lv.par, last = LV === LEVELS.length - 1;
  const st = Math.max(1, 3 - (late ? 1 : 0) - (mistakes + hintsUsed > 3 ? 1 : 0));
  save.stars[LV] = Math.max(save.stars[LV] || 0, st); persist(); if (last) notifyDone();
  if (last) setTimeout(() => { $('#truckGo').hidden = false; SFX.truck(); }, 900);
  setTimeout(() => {
    card(`<h2>${last ? '🚚 الطلبية طالعة لحماة!' : st === 3 ? 'إيد حلبية!' : 'رجعت النقشة!'}</h2><div class="stars">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</div>
      <div class="chips"><span class="chip">⏱️ ${Math.round(secs)} ث${late ? ' (الشاحنة استنّت)' : ''}</span><span class="chip">❌ ${mistakes} غلط</span>${hintsUsed ? `<span class="chip">💡 ${hintsUsed}</span>` : ''}</div>
      <div class="fact">${Lv.fact}</div>
      ${last ? '<div class="reward"><small>🎁 مكافأة</small><b>بطاقة الجاكار المثقّبة</b><span>«ثقوبها تحفظ ما يتكرّر.»</span></div>' : ''}
      <div class="btns"><button class="cta alt" id="again">↺ من جديد</button><button class="cta next" id="${last ? 'map' : 'next'}">التالي</button></div>`);
    $('#truckGo').hidden = true;
    $('#again').onclick = () => { SFX.click(); loadLevel(LV); };
    if ($('#next')) $('#next').onclick = () => { SFX.click(); loadLevel(LV + 1); };
    if ($('#map')) $('#map').onclick = () => goBack(true);
  }, last ? 3600 : 2300);
}
function notifyDone() { const tot = Math.max(1, Math.round(save.stars.slice(0, LEVELS.length).reduce((a, b) => a + (b || 0), 0) / LEVELS.length)); localStorage.setItem('aleppo.patch.stars', String(tot)); if (EMBED) try { parent.postMessage({ type: 'radaa:done', stars: tot, game: 'aleppo', mission: 6, governorate: 'aleppo' }, '*'); } catch (e) { } }
function aleppoAllDone() { try { const pv = JSON.parse(localStorage.getItem('radaa.map.v1')).prov['SYR-HL'], a = (pv.m || []).slice(); for (const i in (pv.ex || {})) a[+i] = 1; return [0, 1, 2].every(i => a[i] != null); } catch (e) { return false; } }
function goBack(final) { if (!EMBED || (sessionStorage.getItem('aleppo.fromWorld') && !(final && aleppoAllDone()))) { location.href = '../index.html'; return; } try { parent.postMessage({ type: 'radaa:back', game: 'aleppo', governorate: 'aleppo' }, '*'); } catch (e) { } }

// ================= التلميح =================
// 💡: كل كبسة = قطعة وحدة بتروح لمكانها (بتبلّش بالقطع اللي جنب المثبّتة)
function nextPiece() {
  const free = pieces.filter(q => !q.fake && !q.locked); if (!free.length) return null;
  const lockedCells = new Set(pieces.filter(q => q.locked).flatMap(q => q.g.map(n => units[n].c)));
  const score = q => q.g.some(n => { const c = units[n].c; return [c - 1, c + 1, c - Lv.w, c + Lv.w].some(k => lockedCells.has(k)); }) ? 0 : (q.g.some(n => target(units[n].c).m === 'C') ? 1 : 2);
  return free.sort((a, b) => score(a) - score(b))[0];
}
function hint() {
  if (won || !$('#cover').hidden) return; audio(); hintsUsed++;
  const p = nextPiece(); if (!p) return; p.rot = 0; p.el.style.zIndex = ++zTop; lockPiece(p);
  toast(units[p.g[0]] && target(units[p.g[0]].c).m === 'C' ? '📐 الزوايا أول: حاشيتها من جهتين' : '✨ شوف كيف الخيوط كمّلت مع جيرانها', 'good');
}
let pulsed = null;
function poke() { if (pulsed) { pulsed.forEach(e => e.classList.remove('pulse', 'glow')); pulsed = null; } $('#ghost').hidden = true; }
idleHint(() => {
  if (!$('#cover').hidden) return firstVisible('#card .cta:not(.alt)') || firstVisible('#card .cta');
  if (won) return null;
  const p = nextPiece(); if (!p) return $('#hint');
  return () => { poke(); p.el.classList.add('pulse'); pulsed = [p.el]; const g = $('#ghost'), [x, y] = homeOf(p); g.hidden = false; Object.assign(g.style, { left: (x - p.bw * lay.cs / 2) + 'px', top: (y - p.bh * lay.cs / 2) + 'px', width: p.bw * lay.cs + 'px', height: p.bh * lay.cs + 'px' }); setTimeout(poke, 2500); };
});

// ================= الواجهة =================
let toastT = 0; function toast(tx, cls = '') { const el = $('#toast'); el.textContent = tx; el.className = cls; el.hidden = false; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; clearTimeout(toastT); toastT = setTimeout(() => el.hidden = true, 2200); }
function hideCover() { $('#cover').hidden = true; }
function card(html) { $('#card').innerHTML = html; $('#cover').hidden = false; fitCard($('#card')); }
function levelMenu() { card(`<h2>رقعة الحرير</h2><div class="lvgrid">${LEVELS.map((l, i) => `<button data-i="${i}">${i + 1}<small>${'★'.repeat(save.stars[i] || 0) || '·'}</small></button>`).join('')}</div><button class="cta alt" id="cl">✕</button>`);
  document.querySelectorAll('.lvgrid button').forEach(b => b.onclick = () => { SFX.click(); loadLevel(+b.dataset.i); }); $('#cl').onclick = () => hideCover(); }
$('#hint').onclick = () => { SFX.click(); hint(); };
$('#lvl').onclick = () => { audio(); SFX.click(); levelMenu(); };
$('#back').onclick = () => goBack();
$('#snd').onclick = () => { audio(); soundOn = !soundOn; $('#snd').textContent = soundOn ? '🔊' : '🔇'; };
$('#tgtBox').onclick = () => { audio(); SFX.click(); const pause = performance.now(); card(`<h2>${Lv.name}</h2><canvas class="big" id="bigT"></canvas><button class="cta" id="cl">رجوع للتركيب</button>`); drawTarget($('#bigT'), 300); $('#cl').onclick = () => { hideCover(); const d = performance.now() - pause; t0 += d; zT += d; }; };
addEventListener('resize', () => { clearTimeout(window.__rz); window.__rz = setTimeout(() => { if (!Lv) return; layout(); drawTarget(); }, 120); });

loadLevel(Math.min(LEVELS.length - 1, save.stars.filter(Boolean).length));
requestAnimationFrame(tick);
window.ready = true;
function grabPoint(p) { // نقطة على قماش القطعة (للتجربة)
  const big = p.on || p.locked || p.drag, sc = big ? 1 : lay.s, ang = (p.rot * 90 + (big ? 0 : p.tilt)) * Math.PI / 180, poly = units[p.g[0]].poly;
  const u = poly.reduce((a, q) => a + q[0], 0) / poly.length, v = poly.reduce((a, q) => a + q[1], 0) / poly.length;
  let dx = (u - p.i0 - p.bw / 2) * lay.cs * sc, dy = (v - p.j0 - p.bh / 2) * lay.cs * sc; return [p.x + dx * Math.cos(ang) - dy * Math.sin(ang), p.y + dx * Math.sin(ang) + dy * Math.cos(ang)]; }
window.__patch = { grab: id => grabPoint(pieces.find(p => p.id === id)),  load: loadLevel, pieces: () => pieces.map(p => ({ id: p.id, n: p.g.length, rot: p.rot, on: p.on, locked: p.locked, fake: !!p.fake, home: homeOf(p), x: p.x, y: p.y, single: p.single })), lay: () => lay, solveOne: () => { hint(); hintsUsed--; }, start: () => { $('#ok') ? $('#ok').click() : hideCover(); }, st: () => ({ won, mistakes, hintsUsed, zN }), zap: zapp };
setInterval(async () => { try { const r = await fetch('../siege/version.txt?' + Date.now(), { cache: 'no-store' }); const v = (await r.text()).trim(); if (!window.__ver) window.__ver = v; else if (v !== window.__ver && !dragging && !won) location.reload(); } catch (e) { } }, 60000);

// ================= أدوات الحقيبة (بالنقر فقط) =================
// ترس الزيتون «صغير يدير كبيراً… فيُبطئ ما يركض»: نقرة = الشاحنة بتستنّى 20 ثانية زيادة (وهزّة زيرو بتتأخّر معها)
// لوح إيبلا «يعرف متى تكون الجملة صادقة»: نقرة = القطع المزيّفة بتبهت فتعرف الصادقة
const toolLv = {};
function patchTools() {
  const RT = window.RADAA_TOOLS; if (!RT || !RT.button) return;
  const pos = { left: 'max(10px, env(safe-area-inset-left))', bottom: 'calc(max(10px, env(safe-area-inset-bottom)) + var(--h, 52px) + 22px)' };
  const live = () => !!Lv && !won && $('#cover').hidden && !!t0;
  const gear = RT.button('olive_gear', {
    pos, show: () => $('#cover').hidden, ready: () => live() && toolLv.gear !== LV,
    use: () => {
      if (!live() || toolLv.gear === LV) return false;
      toolLv.gear = LV; t0 += 20000; zT += 20000; truck((performance.now() - t0) / 1000 / Lv.par);
      SFX.rot(); toast('⚙️ الترس بطّأ الشاحنة: +20 ثانية', 'good');
    }
  });
  const tab = RT.button('ebla_tablet', {
    pos, show: () => $('#cover').hidden, ready: () => live() && toolLv.tab !== LV && pieces.some(q => q.fake && !q.exposed),
    use: () => {
      const f = pieces.filter(q => q.fake && !q.exposed); if (!live() || !f.length || toolLv.tab === LV) return false;
      toolLv.tab = LV; f.forEach(q => { q.exposed = true; q.el.style.transition = 'opacity .5s, filter .5s'; q.el.style.opacity = '.25'; q.el.style.filter = 'grayscale(1)'; });
      SFX.rot(); toast('📜 هدول مزيّفين: ما إلهن مكان', 'good');
    }
  });
  setInterval(() => { if (gear && toolLv.gear !== LV && gear.left() <= 0) gear.recharge(1); if (tab && toolLv.tab !== LV && tab.left() <= 0) tab.recharge(1); }, 400);
}
if (document.readyState === 'complete') patchTools(); else addEventListener('load', patchTools);
