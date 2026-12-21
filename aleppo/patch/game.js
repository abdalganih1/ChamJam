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
  click() { tone(660, .05, 'triangle', .08); }
};

// ================= الألوان =================
const PALS = [
  { base: '#7a1424', gold: '#e8b84a', acc: '#3fc1b0', light: '#f6e2b0', dark: '#3d0710' }, // قرمزي وذهبي
  { base: '#efe0c0', gold: '#2b3a8c', acc: '#b8262f', light: '#ffffff', dark: '#b9a37a' }, // عاجي ونيلي
  { base: '#163452', gold: '#e8b84a', acc: '#d9677a', light: '#f6e2b0', dark: '#0a1a2c' }, // أزرق حلبي
  { base: '#1f4a3a', gold: '#e8c25a', acc: '#d8434a', light: '#fbecc4', dark: '#0e2a20' }, // أخضر وذهبي
  { base: '#6e1020', gold: '#f0c050', acc: '#46c8b8', light: '#fff0c8', dark: '#360610' }  // سجادة القلعة
];

// ================= القطع (Motifs) =================
// كل قطعة بتنرسم بإحداثيات ٠..١ باتجاه ٠، وبعدين بتندار r×90° مع عقارب الساعة.
// الخيوط بتلمس الحواف عند منتصفها أو زواياها بنفس المكان، فالنقشة بتكمل بين الجيران.
// sym: كم دورة بتعطي نفس الشكل (٤ = ما بتفرق كيف تدوّرها، ١ = لازم اتجاه واحد)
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
function paintPiece(cv, m, pal, size, fake) {
  const d = Math.min(2, devicePixelRatio || 1), S = Math.round(size * d);
  if (cv.width !== S) { cv.width = cv.height = S; }
  drawMotif(cv.getContext('2d'), S, m, pal, fake);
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
const LEVELS = [
  { name: 'مخدّة الخان', w: 3, h: 3, rot: false, cells: framed(3, 3, () => 'S0'),
    fact: '🧵 النقشة الحلبية بتبلّش من حاشية بتحوّط القماش، وبنصّها نجمة ثمانية: كل قطعة إلها مكان واحد بس' },
  { name: 'شال الأقواس', w: 3, h: 3, rot: true, cells: Array.from({ length: 9 }, (_, k) => 'A' + ((k % 3 + Math.floor(k / 3)) % 2)),
    fact: '🔄 كل القطع متل بعض! بس لما تدوّر القطعة ٩٠° بتعطي شكل جديد. هاد اسمه «التناظر الدوراني»' },
  { name: 'زنّار المعيّنات', w: 4, h: 4, rot: true, cells: framed(4, 4, () => 'D0'),
    fact: '🧩 المعيّنات المتطابقة بتركب بأي مكان وبأي اتجاه: قطعة وحدة بتتكرّر بتعبّي الدنيا. الرياضيين بيسمّوها «تبليط»' },
  { name: 'وردة حلب', w: 4, h: 4, rot: true, cells: framed(4, 4, (i, j) => 'Q' + [0, 1, 3, 2][j * 2 + i]),
    fact: '🌸 ربع وردة واحد، دوّرته ٤ مرات، طلعت وردة كاملة. هيك بيرسموا الزخرفة الإسلامية: قاعدة صغيرة بتنعاد' },
  { name: 'سجادة القلعة', w: 4, h: 4, rot: true, fakes: 3, cells: framed(4, 4, (i, j) => 'A' + ((i + j) % 2)),
    fact: '🐞 زيرو دسّ قطع فيها خيط أحمر مقطوع. العقل البشري بيكشف الغلط لأنو بيشوف النمط: هيك بيلاقي المبرمج الـ«bug»' }
];

// ================= الحالة =================
let LV = 0, Lv = null, pal = null, pieces = [], slots = [], mistakes = 0, hintsUsed = 0, won = false, lay = null;
const boardEl = $('#board'), slotsEl = $('#slots'), piecesEl = $('#pieces');
const target = k => { const c = Lv.cells[k]; return { m: c[0], r: +c[1] }; };
const fits = (p, k) => p.m === target(k).m && (Lv.rot || rightRot(p, k)); // بدون تدوير: القطعة لازم تكون باتجاهها الصح
const rightRot = (p, k) => { const t = target(k), per = 4 / MOTIF[p.m].sym; return ((p.r - t.r) % per + per) % per === 0; }; // sym4: أي اتجاه، sym2: كل نص دورة، sym1: اتجاه واحد
const occupant = k => pieces.find(p => p.cell === k);
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

function loadLevel(i) {
  LV = i; Lv = LEVELS[i]; pal = PALS[i % PALS.length]; won = false; mistakes = 0; hintsUsed = 0; boardEl.classList.remove('woven');
  piecesEl.innerHTML = ''; slotsEl.innerHTML = ''; slotsEl.style.gridTemplateColumns = `repeat(${Lv.w}, 1fr)`; slotsEl.style.gridTemplateRows = `repeat(${Lv.h}, 1fr)`;
  slots = Lv.cells.map(() => { const d = document.createElement('div'); d.className = 'slot'; slotsEl.append(d); return d; });
  // القطع: وحدة لكل خانة (باتجاه عشوائي إذا في تدوير) + قطع زيرو
  const list = Lv.cells.map(c => ({ m: c[0], r: Lv.rot ? Math.floor(Math.random() * 4) : +c[1] }));
  if (Lv.rot) list.forEach((p, k) => { if (rightRot(p, k) && Math.random() < .8) p.r = (p.r + 1 + Math.floor(Math.random() * (4 / MOTIF[p.m].sym > 1 ? 4 / MOTIF[p.m].sym - 1 : 0))) % 4; });
  for (let z = 0; z < (Lv.fakes || 0); z++) list.push({ m: 'G', r: Math.floor(Math.random() * 4), fake: true });
  pieces = shuffle(list).map((p, id) => { const el = document.createElement('div'); el.className = 'pc'; const cv = document.createElement('canvas'); el.append(cv); piecesEl.append(el);
    const P = { ...p, id, el, cv, cell: -1, slot: id, tilt: (Math.random() - .5) * 18, locked: false, x: 0, y: 0 }; bindDrag(P); return P; });
  $('#lvN').textContent = (i + 1) + '/' + LEVELS.length; layout(); drawTarget(); count();
  const z = Lv.fakes ? `<span class="chip z">🐞 ${Lv.fakes} قطع مزيّفة من زيرو: لا تركّبها</span>` : '';
  card(`<h2>${Lv.name}</h2>${i === 0 ? '<div class="story">زيرو مزّق قماش خان الحرير وبعثر قطعه. ركّب القطع بالإطار لترجع النقشة متل ما كانت</div>' : ''}
    <canvas class="big" id="bigT"></canvas>
    <div class="chips"><span class="chip">👆 اسحب القطعة لمكانها</span>${Lv.rot ? '<span class="chip">🔄 كبسة = دوّرها</span>' : ''}${z}</div>
    <button class="cta" id="ok">يلا</button>`);
  drawTarget($('#bigT'), 300);
  if (Lv.fakes && window.RADAA_ZERO) RADAA_ZERO.say('دسّيت بين القطع خيط أحمر… بتلاقيه؟', 2400);
  $('#ok').onclick = () => { audio(); SFX.click(); hideCover(); };
}
// صورة الهدف: النقشة كاملة
function drawTarget(cv = $('#tgt'), px) {
  const S = px || Math.round(cv.getBoundingClientRect().width || 40), d = Math.min(2, devicePixelRatio || 1), cs = Math.floor(S * d / Math.max(Lv.w, Lv.h));
  cv.width = cs * Lv.w; cv.height = cs * Lv.h; if (px) { cv.style.aspectRatio = Lv.w + '/' + Lv.h; }
  const x = cv.getContext('2d'), tmp = document.createElement('canvas'); tmp.width = tmp.height = cs;
  Lv.cells.forEach((c, k) => { drawMotif(tmp.getContext('2d'), cs, c[0], pal); x.save(); x.translate((k % Lv.w + .5) * cs, (Math.floor(k / Lv.w) + .5) * cs); x.rotate(+c[1] * Math.PI / 2); x.drawImage(tmp, -cs / 2, -cs / 2); x.restore(); });
}

// ================= التخطيط =================
function layout() {
  const W = innerWidth, H = innerHeight, h = parseFloat(getComputedStyle($('.plate')).height) || 46;
  const sl = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sal')) || 0;
  const top = h + 18, bot = h + 22, side = 10, P = H > W;
  const A = { x0: side + (EMBED ? 46 : 0), y0: top, x1: W - side, y1: H - bot };
  const aw = A.x1 - A.x0, ah = A.y1 - A.y0, ratio = Lv.w / Lv.h;
  let bw, bh; // الإطار
  if (P) { bw = Math.min(aw, ah * .55 * ratio); bh = bw / ratio; } else { bh = Math.min(ah, aw * .5 / ratio); bw = bh * ratio; }
  const fr = Math.max(8, Math.round(Math.min(bw, bh) * .04)); boardEl.style.setProperty('--fr', fr + 'px');
  const bx = A.x0 + (aw - bw) / 2, by = P ? A.y0 : A.y0 + (ah - bh) / 2;
  Object.assign(boardEl.style, { left: bx + 'px', top: by + 'px', width: bw + 'px', height: bh + 'px' });
  const cs = (bw - 2 * fr) / Lv.w;
  // مناطق القطع المبعثرة حول الإطار
  const rects = P ? [{ x0: A.x0, y0: by + bh + 10, x1: A.x1, y1: A.y1 }] : [{ x0: A.x0, y0: A.y0, x1: bx - 10, y1: A.y1 }, { x0: bx + bw + 10, y0: A.y0, x1: A.x1, y1: A.y1 }];
  const n = pieces.length; let ts = cs, cells = [];
  for (; ts > cs * .4; ts *= .94) { cells = []; const g = ts * 1.12; rects.forEach(R => { const nx = Math.floor((R.x1 - R.x0) / g), ny = Math.floor((R.y1 - R.y0) / g); const ox = R.x0 + ((R.x1 - R.x0) - nx * g) / 2, oy = R.y0 + ((R.y1 - R.y0) - ny * g) / 2; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) cells.push([ox + i * g + (g - ts) / 2, oy + j * g + (g - ts) / 2]); }); if (cells.length >= n) break; }
  if (!cells.length) cells = [[A.x0, A.y1 - ts]];
  // ترتيب ثابت للخانات بس مبعثر
  const order = cells.map((c, k) => k).sort((a, b) => ((a * 7919) % 97) - ((b * 7919) % 97));
  lay = { cs, ts, bx: bx + fr, by: by + fr, cells, order, A };
  pieces.forEach(p => { const c = cells[order[p.slot % cells.length]], j = ((p.id * 37) % 11) / 11 - .5; p.x = c[0] + j * ts * .1; p.y = c[1] - j * ts * .08; place(p, true); });
}
function cellXY(k) { return [lay.bx + (k % Lv.w) * lay.cs, lay.by + Math.floor(k / Lv.w) * lay.cs]; }
function place(p, repaint) {
  const on = p.cell >= 0, size = on || p.drag ? lay.cs : lay.ts; let x, y;
  if (p.drag) { x = p.dx - size / 2; y = p.dy - size / 2; } else if (on) [x, y] = cellXY(p.cell); else { x = p.x; y = p.y; }
  p.el.style.width = p.el.style.height = size + 'px';
  p.el.style.transform = `translate(${x}px, ${y}px) rotate(${on || p.drag ? 0 : p.tilt}deg)`;
  p.cv.style.transform = `rotate(${p.r * 90}deg)`; p.el.classList.toggle('on', on);
  if (repaint || p.painted !== Math.round(lay.cs)) { paintPiece(p.cv, p.m, pal, lay.cs, p.fake); p.painted = Math.round(lay.cs); }
}

// ================= السحب والتدوير =================
let dragging = null;
function bindDrag(p) {
  p.el.addEventListener('pointerdown', e => {
    if (won || p.locked || !$('#cover').hidden || dragging) return; audio(); e.preventDefault(); p.el.setPointerCapture(e.pointerId);
    dragging = p; p.t0 = performance.now(); p.sx = e.clientX; p.sy = e.clientY; p.moved = false; p.from = p.cell; poke();
  });
  p.el.addEventListener('pointermove', e => {
    if (dragging !== p) return;
    if (!p.moved && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 8) { p.moved = true; p.drag = true; p.el.classList.add('drag'); p.el.style.transition = 'width .2s, height .2s'; SFX.pick(); if (p.cell >= 0) { p.cell = -1; count(); } }
    if (p.moved) { p.dx = e.clientX; p.dy = e.clientY - (e.pointerType === 'touch' ? lay.cs * .35 : 0); place(p); glowCell(cellAt(p.dx, p.dy, p)); }
  });
  const up = e => {
    if (dragging !== p) return; dragging = null; p.el.style.transition = ''; glowCell(-1);
    if (!p.moved) { if (Lv.rot && performance.now() - p.t0 < 500) rotate(p); return; }
    p.drag = false; p.el.classList.remove('drag'); drop(p, cellAt(p.dx, p.dy, p));
  };
  p.el.addEventListener('pointerup', up); p.el.addEventListener('pointercancel', up);
}
function cellAt(x, y) { const i = Math.floor((x - lay.bx) / lay.cs), j = Math.floor((y - lay.by) / lay.cs); return i >= 0 && j >= 0 && i < Lv.w && j < Lv.h ? j * Lv.w + i : -1; }
let glowK = -1; function glowCell(k) { if (k === glowK) return; if (glowK >= 0) slots[glowK].classList.remove('glow'); glowK = k; if (k >= 0) slots[k].classList.add('glow'); }
function toTray(p, x, y) { // القطعة بتضل وين ما تركتها (جوّا الشاشة)
  const ts = lay.ts; p.cell = -1; p.x = Math.max(lay.A.x0, Math.min(lay.A.x1 - ts, x - ts / 2)); p.y = Math.max(lay.A.y0, Math.min(lay.A.y1 - ts, y - ts / 2));
  const bx0 = lay.bx - 4, by0 = lay.by - 4, bx1 = lay.bx + lay.cs * Lv.w + 4, by1 = lay.by + lay.cs * Lv.h + 4; // ما تغطّي الإطار
  if (p.x + ts > bx0 && p.x < bx1 && p.y + ts > by0 && p.y < by1) { const c = lay.cells[lay.order[p.slot % lay.cells.length]]; p.x = c[0]; p.y = c[1]; }
}
function drop(p, k) {
  if (k < 0) { toTray(p, p.dx, p.dy); SFX.drop(); place(p); count(); return; }
  const o = occupant(k);
  if (!fits(p, k) || (o && o.locked)) { // ما بتركب هون: بترجع مكانها
    if (!(o && o.locked)) { mistakes++; SFX.bad(); p.el.classList.remove('bad'); void p.el.offsetWidth; p.el.classList.add('bad'); toast(p.fake ? '🐞 خيط أحمر! هي قطعة مزيّفة من زيرو' : 'مو هون… شوف الصورة فوق', 'bad'); }
    if (p.from >= 0 && !occupant(p.from)) p.cell = p.from; else toTray(p, p.dx, p.dy + lay.ts);
    place(p); count(); return;
  }
  if (o) { if (p.from >= 0 && fits(o, p.from)) o.cell = p.from; else { toTray(o, ...center(o)); const c = lay.cells[lay.order[o.slot % lay.cells.length]]; o.x = c[0]; o.y = c[1]; } place(o); }
  p.cell = k; SFX.drop(); place(p); check(p); count();
}
const center = o => { const [x, y] = cellXY(o.cell >= 0 ? o.cell : 0); return [x + lay.cs / 2, y + lay.cs / 2]; };
function rotate(p) { p.r = (p.r + 1) % 4; SFX.rot(); place(p); if (p.cell >= 0) check(p); }
let lockN = 0;
function check(p) {
  if (p.cell < 0 || !rightRot(p, p.cell)) return;
  p.locked = true; p.el.classList.add('lock'); SFX.lock(lockN++); count();
  if (pieces.filter(q => !q.fake).every(q => q.locked)) win();
}
function count() { const n = pieces.filter(q => q.locked).length; $('#cnt b').textContent = n + '/' + Lv.cells.length; }

// ================= الفوز =================
function win() {
  won = true; boardEl.classList.add('woven'); setTimeout(SFX.win, 250);
  pieces.filter(q => q.fake).forEach(q => { q.el.style.transition = 'opacity .6s'; q.el.style.opacity = '.25'; });
  const st = mistakes + hintsUsed <= 1 ? 3 : mistakes + hintsUsed <= 4 ? 2 : 1, last = LV === LEVELS.length - 1;
  save.stars[LV] = Math.max(save.stars[LV] || 0, st); persist(); if (last) notifyDone();
  setTimeout(() => {
    card(`<h2>${st === 3 ? 'إيد حلبية!' : 'رجعت النقشة!'}</h2><div class="stars">${'★'.repeat(st)}${'☆'.repeat(3 - st)}</div>
      <div class="chips"><span class="chip">❌ ${mistakes} غلط</span>${hintsUsed ? `<span class="chip">💡 ${hintsUsed}</span>` : ''}</div>
      <div class="fact">${Lv.fact}</div>
      ${last ? '<div class="reward"><small>🎁 مكافأة</small><b>بطاقة الجاكار المثقّبة</b><span>«ثقوبها تحفظ ما يتكرّر.»</span></div>' : ''}
      <div class="btns"><button class="cta alt" id="again">↺ من جديد</button><button class="cta next" id="${last ? 'map' : 'next'}">التالي</button></div>`);
    $('#again').onclick = () => { SFX.click(); loadLevel(LV); };
    if ($('#next')) $('#next').onclick = () => { SFX.click(); loadLevel(LV + 1); };
    if ($('#map')) $('#map').onclick = () => goBack(true);
  }, 2300);
}
function notifyDone() { const tot = Math.max(1, Math.round(save.stars.reduce((a, b) => a + (b || 0), 0) / LEVELS.length)); localStorage.setItem('aleppo.patch.stars', String(tot)); if (EMBED) try { parent.postMessage({ type: 'radaa:done', stars: tot, game: 'aleppo', mission: 6, governorate: 'aleppo' }, '*'); } catch (e) { } }
function aleppoAllDone() { try { const pv = JSON.parse(localStorage.getItem('radaa.map.v1')).prov['SYR-HL'], a = (pv.m || []).slice(); for (const i in (pv.ex || {})) a[+i] = 1; return [0, 1, 2, 3].every(i => a[i] != null); } catch (e) { return false; } }
function goBack(final) { if (!EMBED || (sessionStorage.getItem('aleppo.fromWorld') && !(final && aleppoAllDone()))) { location.href = '../index.html'; return; } try { parent.postMessage({ type: 'radaa:back', game: 'aleppo', governorate: 'aleppo' }, '*'); } catch (e) { } }

// ================= التلميح =================
// 💡: كل كبسة خطوة: بيدوّر قطعة مركّبة غلط، أو بيركّب قطعة بمكانها الصحيح
function hint() {
  if (won || !$('#cover').hidden) return; audio(); hintsUsed++;
  const wrong = pieces.find(p => p.cell >= 0 && !p.locked);
  if (wrong) { while (!rightRot(wrong, wrong.cell)) wrong.r = (wrong.r + 1) % 4; SFX.rot(); place(wrong); check(wrong); toast('🔄 دوّرتها: شوف كيف الخيوط وصلت مع جيرانها', 'good'); return; }
  const k = Lv.cells.findIndex((c, k) => !occupant(k)); if (k < 0) return;
  const p = pieces.find(q => !q.fake && q.cell < 0 && fits(q, k)); if (!p) return;
  p.cell = k; if (Lv.rot) while (!rightRot(p, k)) p.r = (p.r + 1) % 4; SFX.drop(); place(p); check(p);
  toast(p.m === 'C' ? '📐 الزوايا أول: حاشيتها من جهتين' : p.m === 'E' ? '➖ طرف الحاشية: الشريط لبرّا والخيط لجوّا' : '✨ هي مكانها: الخيوط بتكمل مع الجيران', 'good');
}
let pulsed = null;
function poke() { if (pulsed) { pulsed.forEach(e => e.classList.remove('pulse', 'glow')); pulsed = null; } }
idleHint(() => {
  if (!$('#cover').hidden) return firstVisible('#card .cta:not(.alt)') || firstVisible('#card .cta');
  if (won) return null;
  const wrong = pieces.find(p => p.cell >= 0 && !p.locked); if (wrong) return () => { poke(); wrong.el.classList.add('pulse'); pulsed = [wrong.el]; setTimeout(poke, 2500); };
  const k = Lv.cells.findIndex((c, k) => !occupant(k)); const p = k >= 0 && pieces.find(q => !q.fake && q.cell < 0 && fits(q, k));
  if (!p) return $('#hint');
  return () => { poke(); p.el.classList.add('pulse'); slots[k].classList.add('glow'); pulsed = [p.el, slots[k]]; setTimeout(poke, 2500); };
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
$('#tgtBox').onclick = () => { audio(); SFX.click(); card(`<h2>${Lv.name}</h2><canvas class="big" id="bigT"></canvas><button class="cta" id="cl">رجوع للتركيب</button>`); drawTarget($('#bigT'), 300); $('#cl').onclick = () => hideCover(); };
addEventListener('resize', () => { clearTimeout(window.__rz); window.__rz = setTimeout(() => { if (!Lv) return; layout(); drawTarget(); }, 120); });

loadLevel(Math.min(LEVELS.length - 1, save.stars.filter(Boolean).length));
window.ready = true;
window.__patch = { load: loadLevel, pieces: () => pieces.map(p => ({ id: p.id, m: p.m, r: p.r, cell: p.cell, locked: p.locked, fake: !!p.fake })), lay: () => lay, solveOne: () => { hint(); hintsUsed--; }, start: hideCover, st: () => ({ won, mistakes, hintsUsed }), target: k => target(k) };
setInterval(async () => { try { const r = await fetch('../siege/version.txt?' + Date.now(), { cache: 'no-store' }); const v = (await r.text()).trim(); if (!window.__ver) window.__ver = v; else if (v !== window.__ver && !dragging) location.reload(); } catch (e) { } }, 60000);
