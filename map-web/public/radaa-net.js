/* ردع الظلام — عدّاد مجهول: أي لعبة انفتحت وأي وحدة انربحت. رقم عشوائي للجهاز، بلا اسم وبلا IP.
 * يشتغل على موقع اللعبة المنشور فقط (syria.md2.dev). */
(function () {
  if (window.RADAA_HIT) return;
  var LIVE = /(^|\.)syria\.md2\.dev$|(^|\.)radaa-syria\.pages\.dev$/.test(location.hostname) && !/[?&]qa\b/.test(location.search) && !localStorage.getItem('radaa.qa');
  if (/[?&]qa\b/.test(location.search)) try { localStorage.setItem('radaa.qa', '1'); } catch (e) {}
  function dev() { try { var d = localStorage.getItem('radaa.dev'); if (!d) { d = ''; var a = crypto.getRandomValues(new Uint8Array(12)); for (var i = 0; i < 12; i++) d += 'abcdefghijkmnpqrstuvwxyz23456789'[a[i] & 31]; localStorage.setItem('radaa.dev', d); } return d; } catch (e) { return ''; } }
  function send(o) { if (!LIVE) return; o.dev = dev(); if (!o.dev) return; var b = JSON.stringify(o); try { if (navigator.sendBeacon && navigator.sendBeacon('/api/hit', b)) return; } catch (e) {} try { fetch('/api/hit', { method: 'POST', body: b, keepalive: true }); } catch (e) {} }
  // {t0,id,n} للّعبة المفتوحة بـ sessionStorage: مشترك بين الخريطة والإطارات، فمنعرف المدة ومين طلع قبل ما يربح
  function cur() { try { return JSON.parse(sessionStorage.getItem('radaa.play') || 'null'); } catch (e) { return null; } }
  function put(v) { try { v ? sessionStorage.setItem('radaa.play', JSON.stringify(v)) : sessionStorage.removeItem('radaa.play'); } catch (e) {} }
  window.RADAA_HIT = {
    open: function () { send({ ev: 'open' }); },
    game: function (id, n) { put({ id: id, n: n, t0: Date.now() }); send({ ev: 'game', id: id, n: n }); addEventListener('pagehide', function () { var c = cur(); if (c && c.id === id && c.n === n) { put(null); send({ ev: 'back', id: id, n: n, sec: (Date.now() - c.t0) / 1000 }); } }); },
    win: function (id, n) { var c = cur(), s = c && c.id === id && c.n === n ? (Date.now() - c.t0) / 1000 : undefined; put(null); send({ ev: 'win', id: id, n: n, sec: s }); },
    free: function (iso) { send({ ev: 'free', id: iso }); }, end: function () { send({ ev: 'end' }); },
  };
})();
