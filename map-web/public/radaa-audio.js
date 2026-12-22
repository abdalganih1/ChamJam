/* ردع الظلام — الصوت المشترك: مستويان للصوت (الأغاني، المؤثرات) لكل الصفحات + مكتبة مؤثرات واحدة.
 * يُحقن أول شيء في كل صفحة (قبل كود اللعبة)، فيمرّ كل WebAudio فيها عبر مستوى المؤثرات.
 *   RADAA_VOL.get('music'|'sfx'|'voice')  → 0..1     RADAA_VOL.set(k, v)     RADAA_VOL.on(fn)
 *   RADAA_SFX.play('tap', {vol, rate, pan})           أسماء المؤثرات: مجلد assets/audio/sfx
 */
(function () {
  if (window.RADAA_VOL) return;
  var me = document.currentScript, ROOT = new URL('.', (me && me.src) || location.href).href;
  var KEY = 'radaa.vol', DEF = { music: 0.8, sfx: 0.9, voice: 1 }, cur, subs = [], masters = [];
  function read() { try { cur = Object.assign({}, DEF, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { cur = Object.assign({}, DEF); } }
  read();
  function muted() { return cur.off ? 0 : 1; }
  function applyAll() {
    masters = masters.filter(function (m) { return m.ctx.state !== 'closed'; });
    masters.forEach(function (m) { m.g.gain.setTargetAtTime(cur.sfx * muted(), m.ctx.currentTime, 0.05); });
    subs.forEach(function (f) { try { f(cur); } catch (e) {} });
  }
  window.RADAA_VOL = {
    get: function (k) { return k === 'off' ? !!cur.off : cur[k] * muted(); },
    raw: function (k) { return cur[k]; },
    set: function (k, v) { cur[k] = k === 'off' ? (v ? 1 : 0) : Math.max(0, Math.min(1, +v || 0)); try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch (e) {} applyAll(); },
    on: function (f) { subs.push(f); },
  };
  addEventListener('storage', function (e) { if (e.key === KEY) { read(); applyAll(); } });

  // كل ما يوصل على ctx.destination يمرّ عبر مستوى المؤثرات (إلا السياق المعلّم __radaaRaw، مثل الأغاني)
  if (window.AudioNode && window.AudioDestinationNode) {
    var orig = AudioNode.prototype.connect;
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

  // ── مؤثرات مسجّلة حقيقية، تُحمَّل عند أول لمسة
  var ctx = null, bufs = {}, wait = {};
  function ac() { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } } if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  function load(n) {
    if (bufs[n] || wait[n]) return wait[n] || Promise.resolve(bufs[n]);
    return (wait[n] = fetch(ROOT + 'assets/audio/sfx/' + n + '.mp3').then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (b) { return new Promise(function (ok, no) { ctx.decodeAudioData(b, ok, no); }); }).then(function (b) { delete wait[n]; return (bufs[n] = b); }).catch(function () { delete wait[n]; return null; }));
  }
  function play(n, o) {
    o = o || {}; if (!ac() || !cur.sfx || cur.off) return;
    load(n).then(function (b) {
      if (!b) return; var s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = o.rate || 1; s.loop = !!o.loop;
      g.gain.value = o.vol === undefined ? 0.7 : o.vol; s.connect(g);
      if (o.pan && ctx.createStereoPanner) { var p = ctx.createStereoPanner(); p.pan.value = o.pan; g.connect(p); p.connect(ctx.destination); } else g.connect(ctx.destination);
      s.start(); if (o.ref) o.ref({ stop: function (t) { g.gain.setTargetAtTime(0, ctx.currentTime, t || 0.1); s.stop(ctx.currentTime + (t || 0.1) * 5); }, gain: g, src: s });
    });
  }
  window.RADAA_SFX = { play: play, load: function (list) { if (ac()) list.forEach(load); }, ctx: ac };
})();
