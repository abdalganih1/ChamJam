/* ===== screens, sheets, map, guide, stats, background ===== */
var LV = LEVELS, CH = CHAPTERS;
var Prog = Object.assign({ s: {}, c: {}, hints: 0, burns: 0, shorts: 0, time: 0, wires: 0, parts: 0, plays: 0 }, store.get('prog', {}));
function saveProg() { store.set('prog', Prog); }
function totalStars() { var n = 0; for (var k in Prog.s) n += Prog.s[k]; return n; }
function solvedN() { return Object.keys(Prog.s).length; }
function hintsLeft() { return Math.max(0, 3 + Math.floor(totalStars() / 4) - Prog.hints); }
function chapLevels(ch) { return LV.filter(function (l) { return l.ch === ch; }); }
function unlocked(i) {
  if (true || Settings.open || i === 0) return true;
  var L = LV[i], P = LV[i - 1];
  if (Prog.s[P.id]) return true;
  if (P.ch !== L.ch) { var prev = chapLevels(P.ch), done = prev.filter(function (x) { return Prog.s[x.id]; }).length; return done >= Math.ceil(prev.length * 0.6); }
  return false;
}
function nextIdx() { for (var i = 0; i < LV.length; i++) if (!Prog.s[LV[i].id] && unlocked(i)) return i; return LV.length - 1; }
function showScreen(id) { $$('.screen').forEach(function (s) { s.classList.toggle('on', s.id === id); }); UI.cur = id; if (id === 'home') UI.paintHome(); if (id === 'map') UI.paintMap(); }
function openSheet(id) { $('#' + id).classList.add('on'); }
function closeSheets() { $$('.sheet').forEach(function (s) { s.classList.remove('on'); }); }
var toastT = 0;
function toast(t, ms) { var e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(function () { e.classList.remove('on'); }, ms || 2600); }
function banner(k, t, s, col, ms) { var b = $('#banner'); $('#bnK').textContent = k; $('#bnT').textContent = t; $('#bnT').style.color = col || '#4ff0ff'; $('#bnS').textContent = s || ''; b.classList.add('on'); setTimeout(function () { b.classList.remove('on'); }, ms || 2200); }
function starsHTML(n, sz) { var h = ''; for (var i = 0; i < 3; i++) h += '<i class="' + (i < n ? 'on' : '') + '"></i>'; return h; }

var UI = {
  cur: 'home',
  paintHome: function () {
    $('#hSolved').textContent = toAr(solvedN()); $('#hStars').textContent = toAr(totalStars());
    var i = nextIdx(), L = LV[i]; $('#hChap').textContent = toAr(L.ch);
    $('#hNext').textContent = (solvedN() ? 'المرحلة ' : 'ابدأ من ') + toAr(L.id) + ' · ' + L.name;
    $('#hPlay span').firstChild.textContent = solvedN() ? 'تابع التعلّم' : 'ابدأ التعلّم';
  },
  paintMap: function () {
    $('#mStars').textContent = toAr(totalStars());
    var cur = nextIdx(), h = '';
    CH.forEach(function (c) {
      var ls = chapLevels(c.id), done = ls.filter(function (l) { return Prog.s[l.id]; }).length, first = LV.indexOf(ls[0]), lock = !unlocked(first);
      h += '<div class="chap ' + (lock ? 'lock' : '') + '" style="--cc:' + c.col + '"><div class="ct"><div class="ci" style="color:' + c.col + '"><svg class="ico" style="width:26px;height:26px"><use href="#c-' + c.icon + '"/></svg></div>' +
        '<div><h3>' + toAr(c.id) + ' · ' + c.name + '</h3><div class="cs">' + c.sub + '</div></div><div class="cn"><b>' + toAr(done) + '/' + toAr(ls.length) + '</b>مرحلة</div></div>' +
        '<button class="lessonBtn" data-lesson="' + c.id + '"><svg class="ico"><use href="#i-book"/></svg>درس الفصل</button><div class="lvls">';
      ls.forEach(function (l) {
        var i = LV.indexOf(l), st = Prog.s[l.id] || 0, ok = unlocked(i);
        h += '<button class="lv ' + (st ? 'done ' : '') + (i === cur ? 'cur ' : '') + (ok ? '' : 'lock') + '" data-lv="' + i + '">' + toAr(l.id) + '<span class="st">' + starsHTML(st) + '</span></button>';
      });
      h += '</div></div>';
    });
    $('#chaps').innerHTML = h;
    $$('#chaps .lv').forEach(function (b) { b.onclick = function () { Sound.init(); Sound.tap(); Game.start(+b.dataset.lv); }; });
    $$('#chaps .lessonBtn').forEach(function (b) { b.onclick = function () { UI.lesson(+b.dataset.lesson); }; });
    var c = $('#chaps .lv.cur'); if (c) setTimeout(function () { c.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 60);
  },
  lesson: function (ch, L) {
    var c = CH[ch - 1];
    $('#lesT').firstChild.textContent = 'الفصل ' + toAr(ch) + ' · ' + c.name;
    $('#lesArt').innerHTML = LESSON_ART[ch] || '';
    var h = '';
    if (L) h += '<div class="ls" style="--cc:#ffd23f"><i>★</i><div><b>هذه المرحلة: ' + L.name + '</b><br>' + L.tip + '</div></div>';
    c.lesson.forEach(function (t, i) { h += '<div class="ls" style="--cc:' + c.col + '"><i>' + toAr(i + 1) + '</i><div>' + t + '</div></div>'; });
    $('#lesB').innerHTML = h; $('#lesS').style.setProperty('--cc', c.col); openSheet('lesS');
  },
  stats: function () {
    var t = Prog.time || 0, hh = Math.floor(t / 3600), mm = Math.floor(t / 60) % 60;
    var items = [[toAr(solvedN()) + '/٧', 'مرحلة محلولة'], [toAr(totalStars()), 'نجمة'], [toAr(Prog.parts || 0), 'قطعة ركّبتها'], [toAr(Prog.wires || 0), 'سلك مددته'],
      [toAr(Prog.burns || 0), 'قطعة احترقت'], [toAr(Prog.shorts || 0), 'تماس كهربائي'], [toAr(Prog.hints || 0), 'تلميح استخدمته'], [(hh ? toAr(hh) + ' س ' : '') + toAr(mm) + ' د', 'وقت في المختبر']];
    $('#stats').innerHTML = items.map(function (x) { return '<div class="stat"><b>' + x[0] + '</b><span>' + x[1] + '</span></div>'; }).join('');
    openSheet('statS');
  },
  settings: function () {
    $$('[data-set]').forEach(function (b) { b.classList.toggle('on', !!Settings[b.dataset.set]); });
    openSheet('setS');
  },
  guide: function (page) {
    var el = $('#gpages');
    if (!el.children.length) {
      el.innerHTML = GUIDE.map(function (g) { return '<div class="gp"><div class="art">' + g.art + '</div><h3>' + g.t + '</h3><p>' + g.p + '</p></div>'; }).join('');
      $('#gdots').innerHTML = GUIDE.map(function () { return '<i></i>'; }).join('');
      el.addEventListener('scroll', function () { var i = Math.round(Math.abs(el.scrollLeft) / el.clientWidth); $$('#gdots i').forEach(function (d, j) { d.classList.toggle('on', j === i); }); });
    }
    openSheet('helpS');
    setTimeout(function () { el.scrollLeft = 0; $$('#gdots i').forEach(function (d, j) { d.classList.toggle('on', j === 0); }); }, 30);
  }
};

/* illustrations (inline SVG) */
function svgWrap(inner, h) { return '<svg viewBox="0 0 320 ' + (h || 150) + '" xmlns="http://www.w3.org/2000/svg"><defs><radialGradient id="glB" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff1b8" stop-opacity=".95"/><stop offset=".45" stop-color="#ffc85a" stop-opacity=".5"/><stop offset="1" stop-color="#ffb43c" stop-opacity="0"/></radialGradient></defs>' + inner + '</svg>'; }
var W_ = 'stroke-linecap="round" stroke-linejoin="round" fill="none"';
var LESSON_ART = {
  1: svgWrap('<path d="M60 40h70M190 40h70v70H60V40" stroke="#ffd23f" stroke-width="5" ' + W_ + '/><rect x="44" y="62" width="32" height="44" rx="5" fill="#16202e" stroke="#02060c" stroke-width="3"/><rect x="44" y="62" width="32" height="10" rx="3" fill="#e8a25a"/><text x="60" y="94" fill="#ffd23f" font-family="JetBrains Mono" font-size="12" text-anchor="middle">5V</text><path d="M130 40l40-18" stroke="#c9d6e0" stroke-width="5" ' + W_ + '/><circle cx="130" cy="40" r="5" fill="#e8c27a"/><circle cx="190" cy="40" r="5" fill="#e8c27a"/><circle cx="260" cy="75" r="34" fill="url(#glB)"/><circle cx="260" cy="75" r="16" fill="#fff4c0" stroke="#02060c" stroke-width="3"/><g fill="#fff6c4"><circle cx="90" cy="40" r="3"/><circle cx="230" cy="40" r="3"/><circle cx="200" cy="110" r="3"/><circle cx="120" cy="110" r="3"/></g><text x="160" y="140" fill="#8fa7bb" font-size="13" text-anchor="middle" font-family="IBM Plex Sans Arabic" direction="rtl">المفتاح المفتوح يقطع الطريق</text>'),
  2: svgWrap('<text x="160" y="58" fill="#ffd23f" font-family="JetBrains Mono" font-size="40" text-anchor="middle" font-weight="700">V = I × R</text><rect x="70" y="86" width="180" height="26" rx="12" fill="#d9c79a" stroke="#02060c" stroke-width="3"/><rect x="104" y="86" width="10" height="26" fill="#e0261c"/><rect x="128" y="86" width="10" height="26" fill="#e0261c"/><rect x="152" y="86" width="10" height="26" fill="#7a3e12"/><rect x="210" y="86" width="10" height="26" fill="#d4a640"/><path d="M20 99h50M250 99h50" stroke="#2fe6a8" stroke-width="5" ' + W_ + '/><text x="160" y="140" fill="#8fa7bb" font-size="13" text-anchor="middle" font-family="IBM Plex Sans Arabic" direction="rtl">أحمر أحمر بنّي = 220 أوم</text>'),
  3: svgWrap('<path d="M20 75h100M200 75h100" stroke="#2fe6a8" stroke-width="5" ' + W_ + '/><path d="M120 45v60l70-30z" fill="#ff3b3b" stroke="#02060c" stroke-width="3"/><path d="M190 45v60" stroke="#02060c" stroke-width="6"/><circle cx="160" cy="75" r="60" fill="url(#glB)" opacity=".4"/><path d="M60 60l25 15-25 15" stroke="#fff6c4" stroke-width="4" ' + W_ + '/><text x="160" y="140" fill="#8fa7bb" font-size="13" text-anchor="middle" font-family="IBM Plex Sans Arabic" direction="rtl">يمرّ التيار باتجاه السهم فقط</text>'),
  4: svgWrap('<path d="M30 120h260M30 120V20" stroke="#2fe6a8" stroke-opacity=".4" stroke-width="2"/><path d="M30 120C70 50 110 30 170 24s100-4 120-4" stroke="#4ff0ff" stroke-width="4" ' + W_ + '/><path d="M80 120V58" stroke="#ffd23f" stroke-dasharray="4 4" stroke-width="2"/><text x="84" y="112" fill="#ffd23f" font-family="JetBrains Mono" font-size="13">τ = R×C</text><text x="200" y="60" fill="#8fa7bb" font-size="13" font-family="IBM Plex Sans Arabic" direction="rtl">63% بعد τ واحدة</text><text x="160" y="142" fill="#8fa7bb" font-size="13" text-anchor="middle" font-family="IBM Plex Sans Arabic" direction="rtl">المكثّف يمتلئ ببطء عبر المقاومة</text>'),
  5: svgWrap('<path d="M40 50h50M40 100h50M180 75h60" stroke="#2fe6a8" stroke-width="5" ' + W_ + '/><path d="M90 35h45a40 40 0 0 1 0 80H90z" fill="#173452" stroke="#2fe6a8" stroke-width="4"/><text x="128" y="81" fill="#c8ffe9" font-family="JetBrains Mono" font-size="16" text-anchor="middle" font-weight="700">AND</text><g font-family="JetBrains Mono" font-size="14" fill="#e8f6ff"><text x="26" y="55">1</text><text x="26" y="105">1</text><text x="248" y="80" fill="#2fe6a8">1</text></g><text x="160" y="142" fill="#8fa7bb" font-size="13" text-anchor="middle" font-family="IBM Plex Sans Arabic" direction="rtl">1 و 1 = 1، وأي صفر يجعلها 0</text>'),
  6: svgWrap('<path d="M20 50h30V20h30v30h30V20h30v30h30V20h30v30h30V20h30v30h20" stroke="#4ff0ff" stroke-width="3" ' + W_ + '/><path d="M20 120h30V90h60v30h60V90h60v30h50" stroke="#b48cff" stroke-width="3" ' + W_ + '/><text x="300" y="44" fill="#4ff0ff" font-family="JetBrains Mono" font-size="12" text-anchor="end">CLK</text><text x="300" y="114" fill="#b48cff" font-family="JetBrains Mono" font-size="12" text-anchor="end">÷2</text>', 140),
  7: svgWrap('<circle cx="70" cy="60" r="24" fill="#ffd23f"/><g stroke="#ffd23f" stroke-width="4" stroke-linecap="round"><path d="M70 20v-8M70 108v-8M30 60h-8M118 60h-8M42 32l-6-6M104 94l-6-6M42 88l-6 6M104 26l-6 6"/></g><path d="M250 40a28 28 0 1 0 22 44 22 22 0 1 1-22-44z" fill="#a98bff"/><circle cx="160" cy="70" r="20" fill="#d9663a" stroke="#02060c" stroke-width="3"/><path d="M146 62h28M146 70h28M146 78h28" stroke="#ffe1b0" stroke-width="2"/><text x="160" y="135" fill="#8fa7bb" font-size="13" text-anchor="middle" font-family="IBM Plex Sans Arabic" direction="rtl">المقاومة الضوئية: صغيرة نهاراً، كبيرة ليلاً</text>', 145)
};
var GUIDE = [
  { t: 'المختبر حيّ', p: 'كل دارة تبنيها تُحسب في الحال كما في الواقع: الألوان تُظهر الجهد (أزرق = 0، أخضر، ثم أصفر = 5 فولت)، والنقاط المضيئة هي التيار يجري في الأسلاك. كلما أسرعت النقاط كان التيار أكبر.',
    art: svgWrap('<path d="M30 40h260" stroke="#ffd23f" stroke-width="7" ' + W_ + '/><path d="M30 80h260" stroke="#2fe6a8" stroke-width="7" ' + W_ + '/><path d="M30 120h260" stroke="#3a5882" stroke-width="7" ' + W_ + '/><g fill="#fff6c4"><circle cx="60" cy="40" r="3"/><circle cx="100" cy="40" r="3"/><circle cx="140" cy="40" r="3"/><circle cx="180" cy="40" r="3"/><circle cx="220" cy="40" r="3"/><circle cx="80" cy="80" r="3"/><circle cx="160" cy="80" r="3"/><circle cx="240" cy="80" r="3"/></g><g font-family="JetBrains Mono" font-size="12" fill="#cfe0ee"><text x="296" y="44">5V</text><text x="296" y="84">3V</text><text x="296" y="124">0V</text></g>', 150) },
  { t: 'مدّ الأسلاك', p: 'اختر «سلك» من الصندوق، ثم اسحب إصبعك من نقطة نحاسية إلى أخرى. يمكنك المرور على عدة نقاط في سحبة واحدة. اللمس بين نقطتين يضع سلكاً قصيراً، ولمس سلك وضعته بالسلك يزيله.',
    art: svgWrap('<g fill="#c8843a"><circle cx="60" cy="50" r="7"/><circle cx="130" cy="50" r="7"/><circle cx="200" cy="50" r="7"/><circle cx="270" cy="50" r="7"/><circle cx="60" cy="110" r="7"/><circle cx="130" cy="110" r="7"/><circle cx="200" cy="110" r="7"/><circle cx="270" cy="110" r="7"/></g><path d="M60 50h140v60" stroke="#2fe6a8" stroke-width="7" ' + W_ + '/><path d="M200 110h55" stroke="#ffd23f" stroke-width="5" stroke-dasharray="2 10" ' + W_ + '/><path d="M246 98v-18a5 5 0 0 1 10 0v14l3-1a5 5 0 0 1 6 3v12c0 8-5 12-12 12h-2c-5 0-8-3-11-7l-5-8a4 4 0 0 1 6-4z" fill="#fff" stroke="#1a2230" stroke-width="2.5"/>', 150) },
  { t: 'ضع القطع', p: 'اختر قطعة من الصندوق ثم المس الفراغ بين نقطتين لتضعها. المس القطعة لترى قراءاتها (الجهد والتيار) ولتقلب اتجاهها أو تحذفها. الضغط المطوّل يحذف أيضاً، والممحاة تمسح ما مررت عليه.',
    art: svgWrap('<path d="M30 80h70M220 80h70" stroke="#2fe6a8" stroke-width="6" ' + W_ + '/><path d="M110 50v60l70-30z" fill="#3dff7a" stroke="#02060c" stroke-width="3"/><path d="M180 50v60" stroke="#02060c" stroke-width="6"/><rect x="96" y="124" width="58" height="22" rx="8" fill="rgba(255,255,255,.08)" stroke="#4ff0ff" stroke-opacity=".3"/><text x="125" y="139" fill="#e8f6ff" font-size="12" text-anchor="middle" font-family="IBM Plex Sans Arabic" direction="rtl">اقلب</text><rect x="166" y="124" width="58" height="22" rx="8" fill="rgba(255,255,255,.08)" stroke="#ff5a5a" stroke-opacity=".4"/><text x="195" y="139" fill="#ffb3b3" font-size="12" text-anchor="middle" font-family="IBM Plex Sans Arabic" direction="rtl">احذف</text>', 155) },
  { t: 'الهدف ثم الثبات', p: 'لكل مرحلة أهداف في الأعلى: مصباح يضيء، جهد معيّن، تيار معيّن، أو إشارة تطابق الخط المتقطّع. حين تتحقق كلها يصبح العدّاد 100% وتبدأ الحلقة الخضراء بالامتلاء: حافظ على الدارة مستقرة حتى تكتمل.',
    art: svgWrap('<circle cx="160" cy="75" r="50" fill="none" stroke="rgba(79,240,255,.15)" stroke-width="10"/><circle cx="160" cy="75" r="50" fill="none" stroke="#4ff0ff" stroke-width="10" stroke-linecap="round" stroke-dasharray="314" stroke-dashoffset="0" transform="rotate(-90 160 75)"/><circle cx="160" cy="75" r="38" fill="none" stroke="#2fe6a8" stroke-width="6" stroke-linecap="round" stroke-dasharray="239" stroke-dashoffset="90" transform="rotate(-90 160 75)"/><text x="160" y="82" fill="#2fe6a8" font-family="JetBrains Mono" font-size="22" text-anchor="middle" font-weight="700">100%</text>', 150) },
  { t: 'راسم الإشارة', p: 'في الأسفل شاشة ترسم جهد كل مسبار (الحلقات الملوّنة A و B و Q) خلال آخر 6 ثوانٍ. الخط المتقطّع هو ما يجب أن تصل إليه، والشريط الملوّن هو المدى المسموح.',
    art: svgWrap('<rect x="10" y="10" width="300" height="130" rx="14" fill="#03140f" stroke="rgba(47,230,168,.35)"/><path d="M30 110h40V40h60v70h60V40h60v70h40" stroke="#ffd23f" stroke-opacity=".6" stroke-width="2" stroke-dasharray="5 4" ' + W_ + '/><path d="M30 110h42c6 0 6-70 12-70h46c6 0 6 70 12 70h46c6 0 6-70 12-70h46c6 0 6 70 12 70h22" stroke="#4ff0ff" stroke-width="3" ' + W_ + '/>', 150) },
  { t: 'احذر!', p: 'سلك يصل طرفي البطارية مباشرة يصنع تماساً يطلق الشرر. والليد بلا مقاومة يحترق، والمصباح على جهد أعلى من قدرته يحترق أيضاً. القطع المحترقة تعود سليمة عند أي تعديل في الدارة، فلا تخف من التجربة.',
    art: svgWrap('<path d="M60 40h200v80H60z" stroke="#ff8a3c" stroke-width="5" ' + W_ + '/><g stroke="#fff6c4" stroke-width="3" stroke-linecap="round"><path d="M160 20l-8 14M172 24l2 14M148 28l-10 6M186 30l-12 8"/></g><circle cx="160" cy="40" r="18" fill="url(#glB)"/><circle cx="260" cy="80" r="14" fill="#2a2a2a" stroke="#02060c" stroke-width="3"/><circle cx="252" cy="60" r="8" fill="rgba(140,140,150,.5)"/><circle cx="262" cy="46" r="10" fill="rgba(140,140,150,.35)"/>', 150) }
];

/* ---------- animated background: copper traces with travelling pulses ---------- */
var BG = {
  cv: null, g: null, traces: [], pulses: [], w: 0, h: 0, dpr: 1, dim: 1,
  init: function () { this.cv = $('#bgc'); this.g = this.cv.getContext('2d'); this.resize(); },
  resize: function () {
    this.dpr = Math.min(2, window.devicePixelRatio || 1); this.w = innerWidth; this.h = innerHeight;
    this.cv.width = this.w * this.dpr; this.cv.height = this.h * this.dpr; this.traces = [];
    var step = 34, cols = Math.ceil(this.w / step) + 1, rows = Math.ceil(this.h / step) + 1, n = Math.round(cols * rows / 9);
    for (var i = 0; i < n; i++) {
      var x = (Math.random() * cols | 0) * step, y = (Math.random() * rows | 0) * step, pts = [[x, y]], dir = Math.random() < 0.5 ? 0 : 1, len = 3 + (Math.random() * 6 | 0);
      for (var j = 0; j < len; j++) { var d = (Math.random() < 0.5 ? -1 : 1) * step * (1 + (Math.random() * 3 | 0)); if (dir) y += d; else x += d; pts.push([x, y]); if (Math.random() < 0.5) dir = 1 - dir; }
      var L = 0; for (j = 1; j < pts.length; j++) L += Math.abs(pts[j][0] - pts[j - 1][0]) + Math.abs(pts[j][1] - pts[j - 1][1]);
      this.traces.push({ p: pts, L: L, c: Math.random() < 0.7 ? '#4ff0ff' : Math.random() < 0.5 ? '#ffd23f' : '#2fe6a8' });
    }
    this.pulses = this.traces.map(function (t) { return { t: t, d: Math.random() * t.L, v: 40 + Math.random() * 90 }; });
  },
  frame: function (dt) {
    var g = this.g; g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.fillStyle = '#04080f'; g.fillRect(0, 0, this.w, this.h);
    var rg = g.createRadialGradient(this.w / 2, this.h * 0.35, 20, this.w / 2, this.h * 0.35, Math.max(this.w, this.h) * 0.8);
    rg.addColorStop(0, 'rgba(20,60,90,.55)'); rg.addColorStop(1, 'rgba(4,8,15,0)'); g.fillStyle = rg; g.fillRect(0, 0, this.w, this.h);
    var a = this.dim;
    g.lineWidth = 2; g.lineCap = 'round'; g.lineJoin = 'round';
    for (var i = 0; i < this.traces.length; i++) {
      var t = this.traces[i]; g.strokeStyle = 'rgba(240,168,90,' + (0.07 * a) + ')'; g.beginPath(); g.moveTo(t.p[0][0], t.p[0][1]);
      for (var j = 1; j < t.p.length; j++) g.lineTo(t.p[j][0], t.p[j][1]); g.stroke();
      g.fillStyle = 'rgba(240,168,90,' + (0.14 * a) + ')'; g.beginPath(); g.arc(t.p[0][0], t.p[0][1], 3, 0, 7); g.arc(t.p[t.p.length - 1][0], t.p[t.p.length - 1][1], 3, 0, 7); g.fill();
    }
    if (Settings.perf && UI.cur === 'game') return;
    for (i = 0; i < this.pulses.length; i++) {
      var p = this.pulses[i]; p.d += p.v * dt; if (p.d > p.t.L + 60) p.d = -Math.random() * 200;
      var pos = this.at(p.t, p.d); if (!pos) continue;
      var gl = g.createRadialGradient(pos[0], pos[1], 0, pos[0], pos[1], 14); gl.addColorStop(0, hexA(p.t.c, 0.7 * a)); gl.addColorStop(1, hexA(p.t.c, 0));
      g.fillStyle = gl; g.beginPath(); g.arc(pos[0], pos[1], 14, 0, 7); g.fill();
    }
  },
  at: function (t, d) {
    if (d < 0 || d > t.L) return null;
    for (var j = 1; j < t.p.length; j++) { var a = t.p[j - 1], b = t.p[j], l = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]); if (d <= l) { var q = d / (l || 1); return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]; } d -= l; }
    return null;
  }
};
