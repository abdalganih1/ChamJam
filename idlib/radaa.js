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
})();
