/* ردع الظلام — حقيبة الأدوات المشتركة
 * تحقنه الخريطة في كل صفحة لعبة بعد radaa-zero.js.
 * كل لعبة تعطي أداة (games.json gives) والأداة تنفع في ألعاب لاحقة.
 *
 * قاعدة المستخدم (2026-12-21 07:53): الأداة لا تشتغل لحالها أبداً.
 * اللاعب يرى زراً صغيراً لكل أداة يملكها وتنفع في هذه اللعبة فقط، وهو الذي ينقر عليه ليستعملها.
 * لا شاشة اختيار، ولا قائمة بكل الأدوات.
 *
 * واجهة للألعاب:
 *   RADAA_TOOLS.owns('olive_gear')      هل الأداة في حقيبة اللاعب؟ (متزامن)
 *   RADAA_TOOLS.has(id)                 نفس owns (للتوافق مع الكود القديم: لا تطبّق أثراً بسببها، اعرض زراً)
 *   RADAA_TOOLS.button(id, opts)        يرسم زر الأداة إذا كان اللاعب يملكها، وإلا يرجع null
 *       opts.use()    يُنفَّذ عند النقر. يرجع false إذا اللحظة غير مناسبة (الشحنة لا تضيع)
 *       opts.ready()  اختياري: هل تنفع الآن؟ (الزر يخفت إذا لا)
 *       opts.show()   اختياري: هل يظهر الزر الآن؟ (مثلاً لا يظهر فوق بطاقة البداية أو الفوز)
 *       opts.charges  عدد مرات الاستعمال (افتراضي 1)
 *       opts.parent   عنصر توضع فيه الأزرار (افتراضي: عمود صغير ثابت أسفل يسار الشاشة)
 *       opts.pos      { left, right, top, bottom } لمكان العمود الافتراضي
 *     يرجع { el, left(), recharge(n), refresh(), remove() }
 *   RADAA_TOOLS.info(id)                { n, i } اسم الأداة وأيقونتها
 *   RADAA_TOOLS.ready                   Promise جاهزة فوراً (للتوافق)
 * للتجربة: ?tools=all أو ?tools=olive_gear,ebla_tablet في رابط الصفحة.
 */
(function () {
  if (window.RADAA_TOOLS) return;
  var T = {
    olive_gear: { n: 'ترس الزيتون', i: '⚙️' },
    ebla_tablet: { n: 'لوح إيبلا المنطقي', i: '📜' },
    citadel_stone: { n: 'حجر القلعة', i: '🪨' },
    jacquard_card: { n: 'بطاقة الجاكار المثقّبة', i: '🎴' },
    souk_algo: { n: 'خوارزمية السوق', i: '🧭' },
    silent_step: { n: 'خطوة السلورة الصامتة', i: '👣' },
    fireflies: { n: 'يراعات العاصي', i: '✨' },
    logic_ctrl: { n: 'المتحكّم المنطقي', i: '🤖' },
    lie_detector: { n: 'كاشف الكذب', i: '🔍' },
    light_spool: { n: 'بكرة الضوء', i: '🧵' },
    ring7: { n: 'خاتم الأبواب السبعة', i: '💍' },
    barada_tile: { n: 'قطعة بردى الذهبية', i: '🟨' }
  };
  function fake() {
    var q = '';
    try { q = new URLSearchParams(location.search).get('tools') || ''; } catch (e) {}
    if (!q) try { q = new URLSearchParams(parent.location.search).get('tools') || ''; } catch (e) {}
    return q.split(',').filter(Boolean);
  }
  function owns(id) {
    if (!T[id]) return false;
    var f = fake(); if (f.indexOf('all') >= 0 || f.indexOf(id) >= 0) return true;
    try {
      var S = JSON.parse(localStorage.getItem('radaa.map.v1')) || {};
      return (S.tools || []).some(function (t) { return t && t.n === T[id].n; });
    } catch (e) { return false; }
  }
  var css = '.rt-col{position:fixed;z-index:2147482990;display:flex;flex-direction:column;gap:8px;pointer-events:none;direction:rtl}'
    + '.rt-btn{pointer-events:auto;position:relative;width:54px;height:54px;border-radius:50%;border:2px solid #d8a640;background:radial-gradient(circle at 35% 30%,#4a3510,#1a1104 70%);box-shadow:0 3px 10px rgba(0,0,0,.55),inset 0 0 0 2px rgba(255,211,107,.12);color:#ffd36b;font:22px/1 sans-serif;display:grid;place-items:center;cursor:pointer;padding:0;touch-action:manipulation;-webkit-tap-highlight-color:transparent;transition:transform .12s,opacity .25s,filter .25s}'
    + '.rt-btn:active{transform:scale(.9)}'
    + '.rt-btn .rt-k{position:absolute;top:-4px;inset-inline-end:-4px;min-width:18px;height:18px;border-radius:9px;background:#3dff9a;color:#04210f;font:900 11px/18px Cairo,Tahoma,sans-serif;text-align:center;padding:0 3px}'
    + '.rt-btn .rt-l{position:absolute;top:100%;left:50%;transform:translateX(-50%);margin-top:1px;white-space:nowrap;font:800 10px/1.2 Cairo,Tahoma,sans-serif;color:#ffe2a0;text-shadow:0 1px 2px #000,0 0 3px #000;pointer-events:none}'
    + '.rt-btn.dim{opacity:.45;filter:grayscale(.6)}'
    + '.rt-btn.empty{opacity:.3;filter:grayscale(1);pointer-events:none}'
    + '.rt-btn.empty .rt-k{background:#666;color:#222}'
    + '.rt-btn.glow{animation:rtg 1.3s ease-in-out infinite}'
    + '.rt-btn.fire{animation:rtf .7s ease-out}'
    + '.rt-btn.no{animation:rtn .35s}'
    + '@keyframes rtg{50%{box-shadow:0 0 0 7px rgba(255,211,107,.28),0 0 22px rgba(255,211,107,.7)}}'
    + '@keyframes rtf{0%{box-shadow:0 0 0 0 rgba(61,255,154,.9)}100%{box-shadow:0 0 0 22px rgba(61,255,154,0)}}'
    + '@keyframes rtn{25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}'
    + '@media (max-height:430px){.rt-btn{width:46px;height:46px;font-size:19px}.rt-col{gap:14px}}';
  var styled = false, col = null;
  function style() { if (styled) return; styled = true; var s = document.createElement('style'); s.textContent = css; document.head.appendChild(s); }
  function column(pos) {
    if (col && col.isConnected) return col;
    col = document.createElement('div'); col.className = 'rt-col';
    pos = pos || {};
    var d = { left: 'calc(12px + env(safe-area-inset-left,0px))', bottom: 'calc(14px + env(safe-area-inset-bottom,0px))' };
    if (pos.right != null || pos.left != null) delete d.left;
    if (pos.top != null || pos.bottom != null) delete d.bottom;
    for (var k in d) col.style[k] = d[k];
    for (var p in pos) col.style[p] = typeof pos[p] === 'number' ? pos[p] + 'px' : pos[p];
    document.body.appendChild(col);
    return col;
  }
  var all = [];
  function button(id, o) {
    o = o || {};
    if (!owns(id) || !document.body) return null;
    style();
    var t = T[id], left = o.charges == null ? 1 : o.charges, seenReady = false, glowT = 0;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'rt-btn'; b.title = t.n; b.setAttribute('aria-label', t.n);
    b.innerHTML = '<span class="rt-i"></span><span class="rt-k"></span><span class="rt-l"></span>';
    b.querySelector('.rt-i').textContent = t.i;
    b.querySelector('.rt-l').textContent = t.n.split(' ').slice(0, 2).join(' ');
    (o.parent || column(o.pos)).appendChild(b);
    function isReady() { try { return !o.ready || !!o.ready(); } catch (e) { return false; } }
    function refresh() {
      if (!b.isConnected) return;
      var vis = true; try { vis = !o.show || !!o.show(); } catch (e) {}
      b.style.display = vis ? '' : 'none';
      var r = vis && isReady();
      b.querySelector('.rt-k').textContent = left;
      b.classList.toggle('empty', left <= 0);
      b.classList.toggle('dim', left > 0 && !r);
      // أول مرة تصير الأداة مفيدة: تلمع لثوانٍ حتى ينتبه اللاعب (بدون أي نافذة)
      if (left > 0 && r && !seenReady) { seenReady = true; b.classList.add('glow'); clearTimeout(glowT); glowT = setTimeout(function () { b.classList.remove('glow'); }, 4500); }
      if (!r) seenReady = false;
    }
    b.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (left <= 0) return;
      b.classList.remove('glow');
      var ok = false;
      if (isReady()) { try { ok = o.use() !== false; } catch (err) { ok = false; } }
      if (ok) { left--; b.classList.remove('fire'); void b.offsetWidth; b.classList.add('fire'); }
      else { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); }
      refresh();
    });
    ['pointerdown', 'touchstart', 'mousedown'].forEach(function (ev) { b.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true }); });
    var iv = setInterval(refresh, 300); refresh();
    var h = {
      el: b,
      left: function () { return left; },
      recharge: function (n) { left = n == null ? (o.charges == null ? 1 : o.charges) : n; seenReady = false; refresh(); },
      refresh: refresh,
      remove: function () { clearInterval(iv); b.remove(); var i = all.indexOf(h); if (i >= 0) all.splice(i, 1); }
    };
    all.push(h);
    return h;
  }
  window.RADAA_TOOLS = {
    ready: Promise.resolve([]),
    owns: owns,
    has: owns,
    chosen: function () { return Object.keys(T).filter(owns); },
    info: function (id) { return T[id] || null; },
    button: button,
    clear: function () { all.slice().forEach(function (h) { h.remove(); }); }
  };
})();
