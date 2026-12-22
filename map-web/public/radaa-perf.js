/* ردع الظلام — جودة تلقائية حسب قوة الجهاز (بدون أي إعدادات يدوية)
 * يُحمَّل قبل أي كود آخر في الخريطة وفي كل لعبة (collect.mjs يحقنه تلقائياً).
 * 1) يقدّر قوة الجهاز: الذاكرة، عدد الأنوية، نوع معالج الرسوميات.
 * 2) يراقب سرعة الإطارات الفعلية ويخفّض المستوى ويحفظه إذا كان الجهاز يتعب.
 * 3) يطبّق: دقة رسم أقل (devicePixelRatio)، بلا تنعيم حواف، بلا ظلال/توهج، بلا تغبيش CSS.
 * مستويات: 0 ضعيف جداً · 1 ضعيف · 2 متوسط · 3 قوي.  للاختبار فقط: ?q=0..3 أو ?q=auto */
(function () {
  if (self.RADAA_PERF) return;
  var KEY = 'radaa.perf.v1', VER = 1;
  var ls = {}; try { ls = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) {}
  if (ls.v !== VER) ls = { v: VER };
  var realDPR = self.devicePixelRatio || 1;
  var nav = navigator, ua = nav.userAgent || '';
  var mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (nav.maxTouchPoints > 1 && /Macintosh/.test(ua));

  function gpuInfo() {
    try {
      var c = document.createElement('canvas');
      var gl = c.getContext('webgl', { failIfMajorPerformanceCaveat: false }) || c.getContext('experimental-webgl');
      if (!gl) return { name: 'none', maxTex: 0 };
      var ext = gl.getExtension('WEBGL_debug_renderer_info');
      var name = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
      var r = { name: String(name || ''), maxTex: gl.getParameter(gl.MAX_TEXTURE_SIZE) || 0 };
      var lose = gl.getExtension('WEBGL_lose_context'); lose && lose.loseContext();
      return r;
    } catch (e) { return { name: '', maxTex: 0 }; }
  }

  function guess() {
    var mem = nav.deviceMemory || 0, cores = nav.hardwareConcurrency || 0;
    var g = gpuInfo(), n = g.name;
    if (n === 'none') return { tier: 0, why: 'no-webgl' };
    var score = 3, why = [];
    // معالجات رسوميات ضعيفة شائعة في أندرويد القديمة/الاقتصادية
    var veryWeak = /Mali-(4\d\d|T6\d\d|T7[0-5]\d)|Adreno \(TM\) [1-3]\d\d|Adreno \(TM\) 4[0-2]\d|PowerVR SGX|PowerVR Rogue G[EX]?6[12]|Vivante|GC\d{3,4}|VideoCore|Tegra 3|SwiftShader|llvmpipe|Software/i;
    var weak = /Mali-(T8\d\d|G31|G51|G52|G57|G68)|Adreno \(TM\) (4\d\d|5[0-1]\d|50\d|6[01]\d)|PowerVR|IMG BXM|Intel.*HD Graphics ?[2-5]\d{2,3}?\b|Intel.*(GMA|Atom)/i;
    if (veryWeak.test(n)) { score = 0; why.push('gpu0'); } else if (weak.test(n)) { score = 1; why.push('gpu1'); }
    if (mem) { if (mem <= 2) { score = Math.min(score, 0); why.push('mem' + mem); } else if (mem <= 3) { score = Math.min(score, 1); why.push('mem' + mem); } else if (mem <= 4 && mobile) { score = Math.min(score, 2); why.push('mem' + mem); } }
    if (cores) { if (cores <= 2) { score = Math.min(score, 0); why.push('cpu' + cores); } else if (cores <= 4) { score = Math.min(score, 1); why.push('cpu' + cores); } else if (cores <= 6 && mobile) { score = Math.min(score, 2); why.push('cpu' + cores); } }
    if (g.maxTex && g.maxTex <= 4096 && mobile) { score = Math.min(score, 1); why.push('tex' + g.maxTex); }
    // شاشة كثيفة جداً على موبايل غير قوي = بكسلات كثيرة لرسمها
    if (mobile && score === 3 && realDPR >= 3 && !(mem >= 8) && !/Apple/.test(n)) { score = 2; why.push('dpr' + realDPR); }
    return { tier: score, why: why.join(',') || 'ok', gpu: n };
  }

  var forced = null;
  try { var q = new URLSearchParams(location.search).get('q'); if (q === 'auto') { ls = { v: VER }; } else if (q != null && /^[0-3]$/.test(q)) forced = +q; } catch (e) {}
  if (forced == null) {
    try { var top = self.parent !== self && self.parent.RADAA_PERF; if (top && top.forced != null) forced = top.forced; } catch (e) {}
  }
  if (ls.base == null) { var gs = guess(); ls.base = gs.tier; ls.why = gs.why; ls.gpu = gs.gpu; ls.drop = 0; }
  var tier = forced != null ? forced : Math.max(0, ls.base - (ls.drop || 0));
  function save() { try { localStorage.setItem(KEY, JSON.stringify(ls)); } catch (e) {} }
  save();

  var DPR = [0.75, 1, Math.min(realDPR, 1.5), Math.min(realDPR, 2)];
  var P = self.RADAA_PERF = {
    tier: tier, forced: forced, realDPR: realDPR,
    get dpr() { return Math.min(realDPR, DPR[P.tier]); },
    get lite() { return P.tier <= 1; },
    get antialias() { return P.tier >= 2; },
    get shadows() { return P.tier >= 2; },
    get bloom() { return P.tier >= 2; },
    get fps() { return P.tier <= 0 ? 30 : 60; },
    get particles() { return [0.3, 0.5, 0.8, 1][P.tier]; },
    info: ls,
    get slowNet() { return slowNet(); },
  };

  // ── النت: ضعيف أو توفير بيانات → الملفات الخفيفة، والتحميل بالخلفية واحد واحد. للتجربة: ?net=slow أو ?net=fast
  // المتصفح بيخبّرنا (أندرويد)، وإلا منقيس لحالنا من الملفات الكبيرة يلي نزلت (آيفون) ومنحفظ السرعة للمرة الجاية
  var netForced = null, netKbps = 0;
  try { netForced = (/[?&]net=(slow|fast)/.exec(location.search) || [])[1] || (self.parent !== self && self.parent.RADAA_PERF && self.parent.RADAA_PERF.netForced) || null; netKbps = +localStorage.getItem('radaa.kbps') || 0; } catch (e) {}
  P.netForced = netForced;
  function slowNet() {
    if (netForced) return netForced === 'slow';
    var c = navigator.connection; if (c && (c.saveData || /2g|3g/.test(c.effectiveType || ''))) return true;
    return netKbps > 0 && netKbps < 1500;
  }
  // بترجع السرعة (كيلوبت/ثانية) من آخر الملفات يلي نزلت من النت، وبتحفظها
  P.measureNet = function () {
    try {
      var es = performance.getEntriesByType('resource').filter(function (e) { return e.transferSize > 40000 && e.requestStart > 0; }).map(function (e) { return [e.requestStart, e.responseEnd, e.transferSize]; }).sort(function (a, b) { return a[0] - b[0]; });
      if (!es.length) return netKbps;
      var bytes = 0, time = 0, end = -1; es.forEach(function (e) { bytes += e[2]; time += Math.max(0, e[1] - Math.max(e[0], end)); end = Math.max(end, e[1]); });
      if (bytes > 80000 && time > 0) { netKbps = Math.round(bytes * 8 / time); localStorage.setItem('radaa.kbps', netKbps); }
    } catch (e) {}
    return netKbps;
  };

  // ── ستارة الانتظار: لو الصفحة طوّلت لتجهز، بدل الشاشة السودا في ضو عم ينبض. بتختفي أول ما يشتغل كود اللعبة
  if (self.parent !== self && document.readyState === 'loading') {
    var veil = null, vt = setTimeout(function () {
      veil = document.createElement('div'); veil.id = 'radaa-wait'; veil.setAttribute('dir', 'rtl');
      veil.innerHTML = '<style>#radaa-wait{position:fixed;inset:0;z-index:2147483000;display:grid;place-content:center;justify-items:center;gap:16px;background:radial-gradient(circle at 50% 42%,#12203f,#05070f 70%);color:#f4ead2;font:700 17px Cairo,system-ui,sans-serif;text-align:center}#radaa-wait i{width:54px;height:54px;border-radius:50%;background:radial-gradient(circle,#ffe39a,#f0a324 45%,#f0a32400 72%);animation:rwp 1.1s ease-in-out infinite alternate}@keyframes rwp{from{transform:scale(.7);opacity:.55}to{transform:scale(1.15);opacity:1}}</style><i></i><span>لحظة، عم نجهّز المكان</span>';
      document.documentElement.appendChild(veil);
      vt = setTimeout(function () { var t = veil && veil.querySelector('span'); if (t) t.textContent = 'النت بطيء شوي، ضل معنا'; }, 7000);
    }, 450);
    document.addEventListener('DOMContentLoaded', function () { clearTimeout(vt); if (veil) veil.remove(); veil = null; });
  }

  // ── 1) دقة الرسم: كل الألعاب تحسب حجم اللوحة من devicePixelRatio
  try { Object.defineProperty(self, 'devicePixelRatio', { configurable: true, get: function () { return P.dpr; } }); } catch (e) {}

  // ── 2) سياق WebGL: بلا تنعيم حواف على الضعيف (أغلى شيء على معالجات Mali/Adreno القديمة)
  try {
    var orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, attrs) {
      if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') {
        attrs = Object.assign({}, attrs || {});
        if (!P.antialias) attrs.antialias = false;
        if (P.lite) { attrs.powerPreference = 'default'; attrs.preserveDrawingBuffer = !!attrs.preserveDrawingBuffer; }
      }
      return orig.call(this, type, attrs);
    };
  } catch (e) {}

  // ── 3) ظلال وتوهّج: collect.mjs يربط shadowMap.enabled وUnrealBloomPass بهذه الدالة
  self.__radaaShadows = function (v) { return v && P.shadows; };

  // ── 4) CSS: التغبيش الخلفي (backdrop-filter) يقتل أداء أندرويد الضعيف
  function css() {
    var root = document.documentElement; if (!root) return;
    root.classList.toggle('radaa-lite', P.lite);
    root.setAttribute('data-radaa-tier', P.tier);
    if (!document.getElementById('radaa-lite-css')) {
      var s = document.createElement('style'); s.id = 'radaa-lite-css';
      s.textContent = 'html.radaa-lite *,html.radaa-lite *::before,html.radaa-lite *::after{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}' +
        'html[data-radaa-tier="0"] *,html[data-radaa-tier="0"] *::before,html[data-radaa-tier="0"] *::after{text-shadow:none!important;filter:none!important}';
      (document.head || root).appendChild(s);
    }
  }
  css();

  // ── 5) التعلّم من الأداء الفعلي: إذا بقي الجهاز بطيئاً ننزل درجة ونحفظها
  if (forced == null && self.requestAnimationFrame) {
    var samples = [], last = 0, startAt = 0, lowStreak = 0, checks = 0;
    var raf = self.requestAnimationFrame.bind(self);
    function tick(t) {
      if (document.hidden) { last = 0; return raf(tick); }
      if (!startAt) startAt = t + 2500; // تجاهل ثواني التحميل الأولى
      if (last && t > startAt) { var d = t - last; if (d < 250) samples.push(d); }
      last = t;
      if (samples.length >= 90) {
        samples.sort(function (a, b) { return a - b; });
        var med = samples[samples.length >> 1]; samples = []; checks++;
        var slow = P.tier >= 3 ? med > 26 : med > 40; // قوي: أقل من ~38 إطار؛ غير ذلك: أقل من ~25
        lowStreak = slow ? lowStreak + 1 : 0;
        if (lowStreak >= 2 && P.tier > 0) {
          lowStreak = 0; ls.drop = (ls.drop || 0) + 1; save();
          P.tier = Math.max(0, ls.base - ls.drop); css();
          try { self.dispatchEvent(new CustomEvent('radaa:quality', { detail: P })); self.dispatchEvent(new Event('resize')); } catch (e) {}
        }
        if (checks > 12) return; // يكفي ~20 ثانية مراقبة لكل صفحة
      }
      raf(tick);
    }
    var go = function () { raf(tick); };
    if (document.readyState === 'complete') go(); else addEventListener('load', go);
  }
})();

/* تصرّف كلعبة مو كمتصفح (طلب المستخدم 21/12): بلا تحديد نص، بلا «ابحث عن» عند الضغط المطوّل،
 * بلا قائمة سياق، بلا تكبير بالنقر المزدوج أو بالقرص على مستوى الصفحة. حقول الكتابة مستثناة. */
(function () {
  if (self.RADAA_APPLIKE) return; self.RADAA_APPLIKE = 1;
  var d = document, ED = 'input,textarea,select,[contenteditable],[contenteditable] *';
  var css = '*{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;-webkit-tap-highlight-color:transparent}' +
    'input,textarea,select,[contenteditable],[contenteditable] *{-webkit-user-select:text;user-select:text;-webkit-touch-callout:default}' +
    'html,body{touch-action:manipulation;-webkit-text-size-adjust:100%;text-size-adjust:100%}';
  function style() { if (d.getElementById('radaa-applike')) return; var s = d.createElement('style'); s.id = 'radaa-applike'; s.textContent = css; (d.head || d.documentElement).appendChild(s); }
  function viewport(make) {
    var ms = d.querySelectorAll('meta[name=viewport]');
    if (!ms.length) { if (!make || !d.head) return; var n = d.createElement('meta'); n.name = 'viewport'; n.content = 'width=device-width,initial-scale=1'; d.head.appendChild(n); ms = [n]; }
    for (var i = 0; i < ms.length; i++) {
      var m = ms[i], c = m.content || '';
      if (/user-scalable\s*=\s*no/i.test(c) && /maximum-scale\s*=\s*1\b/i.test(c)) continue;
      c = c.replace(/\s*(maximum-scale|minimum-scale|user-scalable)\s*=\s*[^,]*,?/gi, '').replace(/,\s*$/, '');
      m.content = (c ? c + ',' : '') + 'maximum-scale=1,minimum-scale=1,user-scalable=no';
    }
  }
  function editable(t) { return t && t.closest && t.closest(ED); }
  style(); viewport(false);
  d.addEventListener('DOMContentLoaded', function () { style(); viewport(true); });
  d.addEventListener('contextmenu', function (e) { if (!editable(e.target)) e.preventDefault(); }, true);
  d.addEventListener('selectstart', function (e) { if (!editable(e.target)) e.preventDefault(); }, true);
  d.addEventListener('dblclick', function (e) { if (!editable(e.target)) e.preventDefault(); }, { passive: false });
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (n) { d.addEventListener(n, function (e) { e.preventDefault(); }, { passive: false }); });
})();
