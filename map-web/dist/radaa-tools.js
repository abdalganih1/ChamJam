/* ردع الظلام — حقيبة الأدوات المشتركة (خطة المسابقة)
 * تحقنه الخريطة في كل صفحة لعبة بعد radaa-zero.js.
 * كل لعبة تعطي أداة (games.json gives) والأداة تنفع في ألعاب لاحقة.
 * إذا كانت اللعبة قد طبّقت أدوات (games.json uses غير فارغة) ومع اللاعب أداة واحدة على الأقل،
 * الأدوات تشتغل تلقائياً: كل أداة مع اللاعب وموجودة بـ uses للّعبة، وتظهر شارة صغيرة باسمها (لا شاشة اختيار).
 * الأداة الخاطئة لا تفعل شيئاً، ولا تضيع أبداً.
 *
 * واجهة للألعاب:
 *   RADAA_TOOLS.ready            Promise تنتهي بعد الاختيار (أو فوراً إذا لا شاشة)
 *   RADAA_TOOLS.has('olive_gear') هل اختار اللاعب هذه الأداة لهذه اللعبة؟
 *   RADAA_TOOLS.chosen()         قائمة ids المختارة
 *   RADAA_TOOLS.info(id)         { n, d, g } اسم الأداة ووصفها ولعبتها
 */
(function () {
  if (window.RADAA_TOOLS) return;
  var chosen = [], reg = null, game = null, resolveReady;
  var ready = new Promise(function (r) { resolveReady = r; });
  var api = {
    ready: ready,
    has: function (id) { return chosen.indexOf(id) >= 0; },
    chosen: function () { return chosen.slice(); },
    info: function (id) { return (reg && reg.tools && reg.tools[id]) || null; },
  };
  window.RADAA_TOOLS = api;
  var gp = window.RADAA_GAME || Promise.resolve(null), rp = window.RADAA_REG || Promise.resolve(null);
  function key() { return 'radaa.loadout.' + game.gov + '.' + game.mission; }
  function owned() {
    var S; try { S = JSON.parse(localStorage.getItem('radaa.map.v1')) || {}; } catch (e) { S = {}; }
    var names = (S.tools || []).map(function (t) { return t.n; }), out = [];
    for (var id in reg.tools) if (names.indexOf(reg.tools[id].n) >= 0 && id !== game.gives) out.push(id);
    return out;
  }
  var css = '.rt-ov{position:fixed;inset:0;z-index:2147483001;display:grid;place-items:center;background:rgba(4,6,14,.88);font-family:Cairo,Tahoma,sans-serif;direction:rtl;color:#e8ecff}'
    + '.rt-w{width:min(640px,94vw);max-height:96vh;display:flex;flex-direction:column;align-items:center;gap:10px;padding:10px;text-align:center}'
    + '.rt-w h2{margin:0;font-size:clamp(18px,3.6vw,26px);color:#ffd36b}'
    + '.rt-g{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;overflow:hidden}'
    + '.rt-c{width:clamp(110px,22vw,140px);padding:8px;border-radius:14px;border:2px solid #4a3a1a;background:linear-gradient(160deg,#2b2210,#120d04);cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;transition:transform .15s,border-color .15s}'
    + '.rt-c b{font-size:13px;color:#ffd36b;line-height:1.3}.rt-c small{font-size:11.5px;color:#d9ccb0;line-height:1.4}'
    + '.rt-c i{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;background:radial-gradient(circle at 30% 30%,#ffe9a6,#a86b10);color:#2a1600;font:900 17px Cairo;font-style:normal}'
    + '.rt-c.on{border-color:#3dff9a;transform:translateY(-3px);box-shadow:0 0 18px rgba(61,255,154,.35)}'
    + '.rt-b{min-height:44px;padding:6px 28px;border-radius:14px;border:0;background:#3dff9a;color:#04210f;font:900 17px Cairo;cursor:pointer}'
    + '.rt-n{font-size:13px;color:#9aa6cc}'
    + '@media (max-height:430px){.rt-c{width:118px;padding:5px}.rt-c small{display:none}.rt-w{gap:6px}.rt-b{min-height:38px}}';
  function chip(ids) {
    var st = document.createElement('style');
    st.textContent = '.rt-chip{position:fixed;top:calc(8px + env(safe-area-inset-top,0px));left:50%;transform:translate(-50%,-150%);z-index:2147482998;display:flex;gap:6px;align-items:center;padding:5px 12px;border-radius:999px;background:rgba(20,14,4,.9);border:1px solid #a8823a;color:#ffd36b;font:800 13px Cairo,Tahoma,sans-serif;direction:rtl;pointer-events:none;transition:transform .4s,opacity .4s;opacity:0}.rt-chip.on{transform:translate(-50%,0);opacity:1}';
    document.head.appendChild(st);
    var c = document.createElement('div'); c.className = 'rt-chip';
    c.textContent = '🎒 ' + ids.map(function (id) { return reg.tools[id].n; }).join(' · ');
    document.body.appendChild(c);
    setTimeout(function () { c.classList.add('on'); }, 600);
    setTimeout(function () { c.classList.remove('on'); setTimeout(function () { c.remove(); }, 500); }, 4200);
  }
  function show(ids) {
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    var ov = document.createElement('div'); ov.className = 'rt-ov';
    var pick = [];
    ov.innerHTML = '<div class="rt-w"><h2>🎒 خذ أداتين من حقيبتك</h2><div class="rt-g"></div><div class="rt-n">أداة واحدة منها قد تنفعك هنا… أو لا شيء.</div><button class="rt-b">ابدأ</button></div>';
    var grid = ov.querySelector('.rt-g');
    ids.forEach(function (id) {
      var t = reg.tools[id], c = document.createElement('button'); c.className = 'rt-c'; c.type = 'button';
      c.innerHTML = '<i></i><b></b><small></small>';
      c.querySelector('i').textContent = t.n.replace(/^ال/, '').trim()[0];
      c.querySelector('b').textContent = t.n; c.querySelector('small').textContent = t.d;
      c.onclick = function () {
        var k = pick.indexOf(id);
        if (k >= 0) pick.splice(k, 1); else { pick.push(id); if (pick.length > 2) pick.shift(); }
        grid.querySelectorAll('.rt-c').forEach(function (x, i) { x.classList.toggle('on', pick.indexOf(ids[i]) >= 0); });
      };
      grid.appendChild(c);
    });
    ov.querySelector('.rt-b').onclick = function () {
      chosen = pick.slice();
      try { sessionStorage.setItem(key(), JSON.stringify(chosen)); } catch (e) {}
      ov.remove(); resolveReady(chosen);
    };
    document.body.appendChild(ov);
  }
  Promise.all([gp, rp]).then(function (r) {
    game = r[0]; reg = r[1];
    if (!game || !reg || !reg.tools || !(game.uses && game.uses.length)) return resolveReady([]);
    try { chosen = JSON.parse(sessionStorage.getItem(key()) || 'null'); } catch (e) { chosen = null; }
    if (chosen) return resolveReady(chosen);
    chosen = [];
    // تلقائي (طلب المستخدم 21:19): بلا شاشة اختيار. كل أداة مع اللاعب وبتنفع بهاللعبة بتشتغل لحالها، مع شارة صغيرة
    var ids = owned().filter(function (id) { return game.uses.indexOf(id) >= 0; });
    chosen = ids;
    try { sessionStorage.setItem(key(), JSON.stringify(chosen)); } catch (e) {}
    resolveReady(chosen);
    if (ids.length) { if (document.body) chip(ids); else document.addEventListener('DOMContentLoaded', function () { chip(ids); }); }
  });
})();
