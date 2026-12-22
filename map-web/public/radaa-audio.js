/* ردع الظلام — الصوت المشترك: مستويان للصوت (الأغاني، المؤثرات) لكل الصفحات + مكتبة مؤثرات واحدة.
 * يُحقن أول شيء في كل صفحة (قبل كود اللعبة)، فيمرّ كل WebAudio فيها عبر مستوى المؤثرات.
 *   RADAA_VOL.get('music'|'sfx'|'voice')  → 0..1     RADAA_VOL.set(k, v)     RADAA_VOL.on(fn)
 *   RADAA_SFX.play('tap', {vol, rate, pan})           أسماء المؤثرات: مجلد assets/audio/sfx
 */
(function () {
  if (window.RADAA_VOL) return;
  var me = document.currentScript, ROOT = new URL('.', (me && me.src) || location.href).href;
  var KEY = 'radaa.vol', DEF = { music: 0.8, sfx: 0.9, voice: 1 }, cur, subs = [], masters = [], duckK = 1, orig = null;
  function read() { try { cur = Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { cur = Object.assign({}, DEF); } }
  read();
  function muted() { return cur.off ? 0 : 1; }
  function applyAll() {
    masters = masters.filter(function (m) { return m.ctx.state !== 'closed'; });
    masters.forEach(function (m) { m.g.gain.setTargetAtTime(cur.sfx * muted(), m.ctx.currentTime, 0.05); });
    subs.forEach(function (f) { try { f(cur); } catch (e) {} });
  }
  window.RADAA_VOL = {
    get: function (k) { return k === 'off' ? !!cur.off : cur[k] * muted() * (k === 'music' ? duckK : 1); },
    raw: function (k) { return cur[k]; },
    set: function (k, v) { cur[k] = k === 'off' ? (v ? 1 : 0) : Math.max(0, Math.min(1, +v || 0)); try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch (e) {} applyAll(); },
    on: function (f) { subs.push(f); },
  };
  addEventListener('storage', function (e) { if (e.key === KEY) { read(); applyAll(); } });

  // كل ما يوصل على ctx.destination يمرّ عبر مستوى المؤثرات (إلا السياق المعلّم __radaaRaw، مثل الأغاني)
  if (window.AudioNode && window.AudioDestinationNode) {
    orig = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (dst) {
      if (dst instanceof AudioDestinationNode && !dst.context.__radaaRaw) {
        var c = dst.context;
        if (c.constructor && /Offline/.test(c.constructor.name)) return orig.apply(this, arguments);
        if (!c.__radaaMaster) { var g = c.createGain(); g.gain.value = cur.sfx * muted(); orig.call(g, dst); c.__radaaMaster = g; masters.push({ ctx: c, g: g }); }
        return orig.call(this, c.__radaaMaster);
      }
      return orig.apply(this, arguments);
    };
  }

  // ── مؤثرات مسجّلة حقيقية (assets/audio/sfx). الصفحة الأم (الخريطة) هي يلي بتشغّل، حتى ما ينعاد التحميل بكل لعبة وحتى يطلع الصوت فوراً
  var top = null;
  try { for (var w = window; w !== w.parent;) { w = w.parent; if (w.RADAA_SFX) top = w.RADAA_SFX; } } catch (e) {}
  var ctx = null, bufs = {}, wait = {}, queue = [], last = {};
  function ac() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } document.addEventListener('visibilitychange', function () { document.hidden ? ctx.suspend() : ctx.resume(); }); }
    if (ctx.state === 'suspended' && !document.hidden) ctx.resume(); return ctx;
  }
  function load(n) {
    if (bufs[n]) return Promise.resolve(bufs[n]); if (wait[n]) return wait[n];
    return (wait[n] = fetch(ROOT + 'assets/audio/sfx/' + n + '.mp3').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { return new Promise(function (ok, no) { ctx.decodeAudioData(b, ok, no); }); }).then(function (b) { delete wait[n]; return (bufs[n] = b); }).catch(function () { delete wait[n]; return null; }));
  }
  // {vol, rate, pan, loop, delay}. بترجع {stop(ثواني)}
  function play(n, o) {
    o = o || {}; var h = { stop: function (t) { h.off = 1; if (!h.g) return; t = t || 0.1; h.g.gain.setTargetAtTime(0, ctx.currentTime, t); h.s.stop(ctx.currentTime + t * 5); } };
    if (!cur.sfx || cur.off || !ac()) return h; var asked = ctx.currentTime;
    load(n).then(function (b) {
      if (!b || h.off || (!o.loop && ctx.currentTime - asked > 1.2)) return; // تأخّر تحميله كتير: السكوت أحسن من صوت بغير وقته
      var s = h.s = ctx.createBufferSource(), g = h.g = ctx.createGain(); s.buffer = b; s.playbackRate.value = o.rate || 1; s.loop = !!o.loop;
      g.gain.value = o.vol === undefined ? 0.7 : o.vol; s.connect(g);
      if (o.pan && ctx.createStereoPanner) { var p = ctx.createStereoPanner(); p.pan.value = o.pan; g.connect(p); p.connect(ctx.destination); } else g.connect(ctx.destination);
      s.start(ctx.currentTime + (o.delay || 0));
    });
    return h;
  }
  var SFX = top || {
    play: play, ctx: ac, has: function (n) { return !!bufs[n]; },
    load: function (list) { if (ctx) list.forEach(load); else queue = queue.concat(list); },
    unlock: function () { if (ac()) queue.splice(0).forEach(load); }
  };
  ['pointerdown', 'touchend', 'click', 'keydown'].forEach(function (ev) { addEventListener(ev, function () { SFX.unlock(); }, { capture: true, passive: true }); });
  var loops = []; addEventListener('pagehide', function () { loops.splice(0).forEach(function (h) { h.stop(0.05); }); });

  window.RADAA_SFX = {
    play: function (n, o) { var h = SFX.play(n, o); if (o && o.loop) loops.push(h); return h; }, has: SFX.has, load: SFX.load, unlock: SFX.unlock, ctx: SFX.ctx,
    // يحط تسجيلات حقيقية محل الأصوات المركّبة بجدول أصوات لعبة:  RADAA_SFX.map(SFX, {click:['tap',{vol:.5}], horn:'horn'}, () => !mute)
    // قبل ما يخلص تحميل التسجيل بيطلع الصوت القديم، فما في صمت. keep:1 = الاثنين سوا، gap = أقل وقت بين مرّتين (مللي ثانية)
    map: function (T, spec, ok) {
      Object.keys(spec).forEach(function (k) {
        var s = [].concat(spec[k]), n = s[0], o = s[1] || {}, old = T[k]; SFX.load([n]);
        T[k] = function () {
          if (ok && !ok()) return;
          if (o.gap) { var t = performance.now(); if (t - (last[k] || -1e9) < o.gap) return; last[k] = t; }
          var had = SFX.has(n);
          if (had) SFX.play(n, Object.assign({}, o, { rate: (o.rate || 1) * (1 + (Math.random() - 0.5) * (o.j === undefined ? 0.07 : o.j)) }));
          if ((!had || o.keep) && old) return old.apply(T, arguments);
        };
      });
      return T;
    },
    // نقرة خفيفة لكل الأزرار بالصفحات يلي ما عندها أصوات أزرار (عوالم المحافظات)
    ui: function (sel, vol) { SFX.load(['tap']); addEventListener('click', function (e) { if (e.target.closest && e.target.closest(sel || 'button,[role=button]')) SFX.play('tap', { vol: vol || 0.45 }); }, true); },
    // زغرودة وهتاف أول ما تتحرّر المحافظة، مرة وحدة لكل محافظة
    liberate: function (gov) {
      var K = 'radaa.zag'; try { var d = JSON.parse(localStorage.getItem(K) || '{}'); if (d[gov]) return; d[gov] = 1; localStorage.setItem(K, JSON.stringify(d)); } catch (e) {}
      SFX.play('zag', { vol: 0.5, delay: 0.3 }); SFX.play('crowd', { vol: 0.45, delay: 0.1 });
    }
  };

  // ── صوت زيرو: assets/audio/voice/index.json = {"الجملة": ["اسم الملف", مدّته بالثواني]}
  // load([جمل]) بتنزّلهن مسبقاً وبترجع Promise.
  // say(جملة) بترجع مدّة الكلام، أو 0 إذا الجملة مو مسجّلة أو صوته مسكّر (وبتطلع نغمته القديمة). الأغنية بتوطى وهو عم يحكي.
  // الصفحة الأم هي يلي بتحكي، متل المؤثرات. قائمة الجمل كلها: node tools/zero-lines.mjs
  var topV = null, lines = {}, vsubs = [], vb = {}, vw = {}, now = null, asked = 0;
  try { for (var v = window; v !== v.parent;) { v = v.parent; if (v.RADAA_VOICE) topV = v.RADAA_VOICE; } } catch (e) {}
  function duck(on) { duckK = on ? 0.35 : 1; subs.forEach(function (f) { try { f(cur); } catch (e) {} }); }
  function vload(t) {
    var l = lines[String(t || '').trim()]; if (!l || !ctx) return Promise.resolve(null); var n = l[0];
    if (vb[n]) return Promise.resolve(vb[n]);
    return vw[n] = vw[n] || fetch(ROOT + 'assets/audio/voice/' + n + '.mp3').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { return new Promise(function (ok, no) { ctx.decodeAudioData(b, ok, no); }); }).then(function (b) { return (vb[n] = b); }).catch(function () { delete vw[n]; return null; });
  }
  function hush() { asked++; if (now) { var h = now; now = null; h.g.gain.setTargetAtTime(0, ctx.currentTime, 0.04); try { h.s.stop(ctx.currentTime + 0.25); } catch (e) {} duck(false); } }
  var VOICE = topV || {
    ready: function (f) { Object.keys(lines).length ? f() : vsubs.push(f); },
    load: function (a) { return new Promise(function (ok) { var go = function () { ok(ac() ? Promise.all(a.map(vload)) : null); }; Object.keys(lines).length ? go() : vsubs.push(go); }); },
    say: function (t) {
      var l = lines[String(t).trim()]; if (!l || !cur.voice || cur.off || !ac()) return 0;
      hush(); var id = asked, t0 = performance.now();
      vload(t).then(function (b) {
        if (!b || id !== asked || ctx.state !== 'running' || performance.now() - t0 > 2500) return;
        var s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; g.gain.value = cur.voice; s.connect(g); (orig || g.connect).call(g, ctx.destination);
        now = { s: s, g: g }; duck(true); s.onended = function () { if (now && now.s === s) { now = null; duck(false); } }; s.start();
      });
      return l[1];
    },
    stop: hush
  };
  if (!topV) {
    subs.push(function () { if (now) now.g.gain.setTargetAtTime(cur.voice * muted(), ctx.currentTime, 0.05); });
    fetch(ROOT + 'assets/audio/voice/index.json').then(function (r) { return r.ok ? r.json() : {}; }).then(function (j) { lines = j || {}; if (Object.keys(lines).length) vsubs.splice(0).forEach(function (f) { f(); }); }).catch(function () {});
  } else addEventListener('pagehide', function () { topV.stop(); });
  window.RADAA_VOICE = VOICE;
})();
