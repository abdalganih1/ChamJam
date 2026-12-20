/* Radaa al-Zalam: link an Idlib mission page to the unified Syria map.
   <script src="../radaa.js" data-mission="0" data-key="idlib.press.prog" data-field="done" data-n="3" data-ids="1,2,3"></script>
   - Embedded and opened straight from the map: the back link ("../index.html") posts radaa:back.
   - Opened from the Idlib 3D world: the back link returns to the world (which has its own map button).
   - When every level of the mission has stars, posts radaa:done once (shared with the world via idlib.reported). */
(function () {
  var s = document.currentScript, d = s.dataset, mission = +d.mission, n = +d.n, ids = d.ids ? d.ids.split(',') : null;
  var EMB = window.parent !== window;
  function get(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch (e) { return {}; } }
  function post(m) { if (EMB) try { m.governorate = 'idlib'; parent.postMessage(m, '*'); } catch (e) {} }
  function fromWorld() {
    try { var r = document.referrer.split(/[?#]/)[0]; if (!r) return false;
      return r === new URL('../index.html', location.href).href || r === new URL('../', location.href).href; } catch (e) { return false; } }
  /* Opened straight from the map: the map floats its "✕ رجوع للخريطة" button over our top-left corner,
     so push every top bar below it (the games pad their bars with --safe-t). */
  try { if (EMB && parent === top && !fromWorld()) {
    document.documentElement.classList.add('rd-map');
    document.documentElement.style.setProperty('--safe-t', 'calc(env(safe-area-inset-top,0px) + 44px)');
  } } catch (e) {}
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href="../index.html"],a[href="../"]');
    if (!a || !EMB || fromWorld()) return;
    e.preventDefault(); e.stopPropagation(); post({ type: 'radaa:back' });
  }, true);
  function check() {
    var p = get(d.key), o = d.field ? (p[d.field] || {}) : p, v = [];
    for (var k in o) if ((!ids || ids.indexOf(String(k)) >= 0) && o[k] > 0) v.push(o[k]);
    if (v.length < n) return;
    var rep = get('idlib.reported'); if (rep[mission]) return;
    rep[mission] = 1; try { localStorage.setItem('idlib.reported', JSON.stringify(rep)); } catch (e) {}
    var avg = Math.round(v.reduce(function (a, b) { return a + b; }, 0) / v.length);
    post({ type: 'radaa:done', mission: mission, stars: Math.max(1, Math.min(3, avg)) });
  }
  setInterval(check, 1500); addEventListener('load', check);

  /* ---- phone screens: never scroll ----
     1) landscape is allowed (user asked: never force portrait).
     2) any panel that would need scrolling is shrunk (CSS zoom) until it fits. */
  var css = document.createElement('style');
  css.textContent = '#rdRot{position:fixed;inset:0;z-index:99999;display:none;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:#050a14;color:#f4ead2;font:600 17px/1.5 Tajawal,Cairo,system-ui,sans-serif;text-align:center}' +
    '#rdRot svg{width:84px;height:84px;animation:rdR 2.2s ease-in-out infinite}@keyframes rdR{0%,25%{transform:rotate(-90deg)}60%,100%{transform:rotate(0)}}' +
        'html,body{overscroll-behavior:none}';
  document.head.appendChild(css);
  function addRot() {
    if (document.getElementById('rdRot')) return;
    var r = document.createElement('div'); r.id = 'rdRot';
    r.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="#f2b544" stroke-width="1.6" stroke-linecap="round"><rect x="7" y="2.5" width="10" height="19" rx="2.2"/><path d="M11 18.5h2"/></svg><div>دوّر الموبايل بالطول</div>';
    document.body.appendChild(r);
  }
  var CAND = [], scanned = 0;
  function scan() {
    CAND = []; var all = document.body.getElementsByTagName('*');
    for (var i = 0; i < all.length; i++) { var e = all[i]; if (e.id === 'rdRot' || e instanceof SVGElement) continue;
      var oy = getComputedStyle(e).overflowY; if (oy === 'auto' || oy === 'scroll') CAND.push(e); }
    scanned = Date.now();
  }
  function fitAll() {
    if (Date.now() - scanned > 1500) scan();
    var de = document.scrollingElement; if (de && de.scrollHeight > innerHeight + 1) { document.documentElement.style.overflow = 'hidden'; }
    for (var i = 0; i < CAND.length; i++) {
      var e = CAND[i], z = parseFloat(e.style.zoom) || 1;
      for (var k = 0; k < 4; k++) {
        var sh = e.scrollHeight, ch = e.clientHeight;
        if (!ch) break;
        if (sh > ch + 1) z = Math.max(.6, z * ch / sh * .99);
        else if (z < 1 && sh < ch * .96) z = Math.min(1, z * 1.04); else break;
        if (String(z) !== e.style.zoom) e.style.zoom = z;
      }
    }
  }
  var t, t2; function soon() { clearTimeout(t); clearTimeout(t2); t = setTimeout(fitAll, 60); t2 = setTimeout(fitAll, 450); }
  function boot() { fitAll(); new MutationObserver(soon).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'open'] }); }
  addEventListener('resize', soon); addEventListener('orientationchange', soon);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();