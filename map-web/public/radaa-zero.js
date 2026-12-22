/* ردع الظلام — زيرو المشترك (خطة المسابقة)
 * تحقنه الخريطة في كل صفحة لعبة (optimize-games.mjs) بعد radaa-perf.js.
 * زيرو واحد بشكل واحد في كل الألعاب: عين حمراء نابضة + جملة قصيرة + نغمة.
 * يتعرّف على اللعبة من games.json (path + hash)، فيقول جملتها عند البداية،
 * ثم جملة من «ذاكرته» عن اللاعب (نجوم اللعبة السابقة، المدن المحرّرة، الأداة التي اختارها).
 *
 * واجهة للألعاب (اختيارية):
 *   RADAA_ZERO.say('نص', ms)   عين زيرو مع جملة
 *   RADAA_ZERO.glitch()        ومضة حمراء وتشويش لثانية (لحظة تخريب)
 *   RADAA_ZERO.memory()        { lit, prevStars, tools:[أسماء], loadout:[ids] }
 *   RADAA_GAME                 Promise → مدخل اللعبة من games.json أو null
 */
(function () {
  if (window.RADAA_ZERO) return;
  var me = document.currentScript;
  var ROOT = new URL('.', (me && me.src) || location.href).href;
  var SAVE = 'radaa.map.v1';
  var CHAIN = ['SYR-ID', 'SYR-HL', 'SYR-HM', 'SYR-HI', 'SYR-DI'];
  var reg = null, game = null, shownFor = {};

  function norm(p) { return decodeURIComponent(p).replace(/\/index(\.html)?$/, '').replace(/\.html$/, '').replace(/\/$/, ''); }
  function findGame() {
    if (!reg || !reg.games) return null;
    var rel = location.href.split('#')[0].split('?')[0];
    if (rel.indexOf(ROOT + 'games/') !== 0) return null;
    rel = norm(rel.slice((ROOT + 'games/').length));
    for (var i = 0; i < reg.games.length; i++) {
      var g = reg.games[i], parts = g.path.split('#');
      if (norm(parts[0]) !== rel) continue;
      if (parts[1] ? location.hash === '#' + parts[1] : true) return g;
    }
    return null;
  }
  var gameP = fetch(ROOT + 'games.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) { reg = j; return (game = findGame()); }).catch(function () { return null; });
  window.RADAA_GAME = gameP;
  window.RADAA_REG = gameP.then(function () { return reg; });

  function state() { try { return JSON.parse(localStorage.getItem(SAVE)) || null; } catch (e) { return null; } }
  function loadoutKey(g) { return 'radaa.loadout.' + (g ? g.gov + '.' + g.mission : ''); }
  function memory() {
    var S = state() || { prov: {}, tools: [] }, out = { lit: 0, prevStars: null, tools: (S.tools || []).map(function (t) { return t.n; }), loadout: [] };
    CHAIN.forEach(function (k) { if (S.prov[k] && S.prov[k].st === 2) out.lit++; });
    if (game) {
      try { out.loadout = JSON.parse(sessionStorage.getItem(loadoutKey(game)) || '[]'); } catch (e) {}
      // اللعبة السابقة في الحملة
      var list = (reg.games || []).filter(function (g) { return typeof g.mission === 'number' && CHAIN.indexOf(g.gov) >= 0; })
        .sort(function (a, b) { return CHAIN.indexOf(a.gov) - CHAIN.indexOf(b.gov) || a.mission - b.mission; });
      var i = list.indexOf(game);
      if (i > 0) { var p = list[i - 1], pv = S.prov[p.gov]; if (pv && pv.m && pv.m[p.mission] !== undefined) out.prevStars = { n: pv.m[p.mission], title: p.title }; }
    }
    return out;
  }

  // ── الصوت: نغمة زيرو القصيرة (تُصنع بالكود)
  var ac = null;
  function tone() {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      var t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'square'; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.35);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.06, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.42);
    } catch (e) {}
  }

  // ── الواجهة
  var css = '.rz-bub{position:fixed;left:50%;top:max(10px,env(safe-area-inset-top));transform:translate(-50%,-140%);z-index:2147483000;display:flex;align-items:center;gap:10px;width:max-content;max-width:min(520px,94vw);padding:8px 14px 8px 10px;border-radius:16px;background:rgba(20,4,10,.9);border:1px solid rgba(255,59,78,.55);box-shadow:0 0 24px rgba(255,42,68,.35);color:#ffd0d6;font:600 15px/1.5 Cairo,Tahoma,sans-serif;direction:rtl;pointer-events:none;transition:transform .45s cubic-bezier(.2,.9,.3,1.2),opacity .4s;opacity:0}'
    + '.rz-bub.on{transform:translate(-50%,0);opacity:1}'
    + '.rz-bub b{color:#ff5a6e;font-weight:900;margin-inline-end:4px}'
    + '.rz-eye{flex:none;width:28px;height:28px;border-radius:50%;background:radial-gradient(circle,#fff 0 12%,#ff2a44 14% 46%,#5a0010 50% 64%,transparent 66%);box-shadow:0 0 14px #ff2a44;animation:rzp 1.4s ease-in-out infinite}'
    + '@keyframes rzp{50%{transform:scale(.8);box-shadow:0 0 4px #ff2a44}}'
    + '.rz-gl{position:fixed;inset:0;z-index:2147482999;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(255,30,60,.16) 0 2px,transparent 2px 5px),rgba(255,0,40,.12);mix-blend-mode:screen;animation:rzg .7s steps(6) forwards}'
    + '@keyframes rzg{0%{opacity:1;transform:translateX(-6px)}30%{transform:translateX(5px)}60%{opacity:.8;transform:translateX(-3px)}100%{opacity:0;transform:none}}'
    + '@media (max-height:430px){.rz-bub{font-size:13px;padding:5px 12px 5px 8px}.rz-eye{width:22px;height:22px}}';
  var bub = null, hideT = 0, waitT = 0, queue = [], busy = false;
  function ensure() {
    if (bub || !document.body) return;
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    bub = document.createElement('div'); bub.className = 'rz-bub'; bub.setAttribute('aria-live', 'polite');
    bub.innerHTML = '<i class="rz-eye"></i><span><b>زيرو:</b><span class="rz-t"></span></span>';
    document.body.appendChild(bub);
  }
  // إذا في عنوان بطاقة أو زر مكان الفقاعة (أعلى الشاشة)، زيرو بيستنى لتتسكّر حتى ما يغطّيه.
  // وإذا كان يلي مكانها شارة صغيرة ثابتة باللعبة (متل «1/2»)، بعد 3 ثواني بيطلع تحتها
  var since = 0;
  function topBusy() {
    var hs = document.querySelectorAll('h1,h2,h3,button'), mid = innerWidth / 2, low = 0, card = false;
    for (var i = 0; i < hs.length; i++) {
      var r = hs[i].getBoundingClientRect(); if (!(r.width && r.top < 66 && r.bottom > 4 && r.left < mid + 160 && r.right > mid - 160)) continue;
      var e = document.elementFromPoint(Math.max(1, Math.min(innerWidth - 1, (r.left + r.right) / 2)), Math.max(1, (r.top + r.bottom) / 2));
      if (e && (hs[i] === e || hs[i].contains(e) || e.contains(hs[i]))) { low = Math.max(low, r.bottom); if (hs[i].tagName !== 'BUTTON' || r.height > 60) card = true; }
    }
    if (!low) { since = 0; bub && (bub.style.top = ''); return false; }
    since = since || performance.now();
    if (card || performance.now() - since < 3000) return true;
    ensure(); if (bub) bub.style.top = Math.round(low + 8) + 'px'; return false;
  }
  function canLoad() { return !!(window.RADAA_VOICE && RADAA_VOICE.load); } // نسخة قديمة مخزّنة من radaa-audio.js لحظة التحديث ما فيها load
  function next() {
    if (busy || !queue.length) return; busy = true;
    if (topBusy()) { busy = false; clearTimeout(waitT); waitT = setTimeout(next, 500); return; }
    var it = queue.shift(), V = window.RADAA_VOICE; ensure(); if (!bub) { busy = false; return; }
    // الفقاعة بتستنى تسجيل الجملة (ثانية ونص بالكتير) حتى تطلع الكتابة مع الصوت
    Promise.race([canLoad() ? V.load([it.t]) : 0, new Promise(function (ok) { setTimeout(ok, 1500); })]).then(function () {
      bub.querySelector('.rz-t').textContent = it.t; var sec = V ? V.say(it.t) : 0; if (!sec) tone();
      requestAnimationFrame(function () { bub.classList.add('on'); });
      clearTimeout(hideT); hideT = setTimeout(function () { bub.classList.remove('on'); setTimeout(function () { busy = false; next(); }, 500); }, Math.max(it.ms, sec * 1000 + 700));
    });
  }
  function say(t, ms) { if (!t) return; if (canLoad()) RADAA_VOICE.load([t]); queue.push({ t: String(t), ms: ms || Math.min(6000, 2400 + String(t).length * 45) }); next(); }
  function glitch() { if (!document.body) return; var g = document.createElement('div'); g.className = 'rz-gl'; ensure(); document.body.appendChild(g); tone(); setTimeout(function () { g.remove(); }, 800); }
  window.RADAA_ZERO = { say: say, glitch: glitch, memory: memory };

  // ── جملة الذاكرة
  function memLine() {
    var m = memory();
    var tools = (reg && reg.tools) || {};
    if (m.loadout && m.loadout.length) { var t = tools[m.loadout[0]]; if (t) return 'أحضرت «' + t.n + '»؟ سنرى إن كنت تعرف استعمالها.'; }
    if (m.prevStars && m.prevStars.n > 0 && m.prevStars.n < 3) return 'في «' + m.prevStars.title + '» أخذت ' + (m.prevStars.n === 1 ? 'نجمة واحدة' : 'نجمتين') + ' من ثلاث. هنا ستأخذ أقل.';
    if (m.lit >= 1) return 'حرّرت ' + ['', 'مدينة واحدة', 'مدينتين', 'ثلاث مدن', 'أربع مدن', 'كل المدن'][Math.min(5, m.lit)] + '… لكنني أتعلّم منك.';
    return '';
  }
  function intro() {
    game = findGame();
    if (!game || !game.zero) return;
    var key = game.gov + '.' + game.mission;
    if (shownFor[key]) return; shownFor[key] = 1;
    if (window.RADAA_HIT) RADAA_HIT.game(game.gov, game.mission);
    if (canLoad()) RADAA_VOICE.load([game.zero[0], memLine()]);
    var go = function () { setTimeout(function () { glitch(); say(game.zero[0]); var ml = memLine(); if (ml) say(ml); }, 1200); };
    // إذا كانت للّعبة شاشة «خذ أداتين»، زيرو يتكلّم بعد اختيار الأدوات
    if (window.RADAA_TOOLS && window.RADAA_TOOLS.ready) window.RADAA_TOOLS.ready.then(go); else go();
  }
  gameP.then(function () { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', intro); else intro(); });
  addEventListener('hashchange', function () { if (reg) intro(); });
})();
