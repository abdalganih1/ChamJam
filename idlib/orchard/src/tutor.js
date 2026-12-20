/* ===== interactive tutorial: a hand, a ring and a bubble that point at things ===== */
var Tutor = {
  done: store.get('tut', {}), on: false, kind: null, step: 0, t0: 0, steps: null, drag: null, fin: 0,
  maybe: function (L) {
    this.stop();
    if (!L.tut || this.done[L.tut] || !this.PLANS[L.tut]) return;
    this.kind = L.tut; this.steps = this.PLANS[L.tut]; this.on = true; this.go(0);
    $('#tut').classList.remove('hide');
    $('#gTip').classList.add('off'); setTimeout(function () { Game.layout(); }, 40);
  },
  point: function (at) { // a hand that points where a hint says, without a bubble
    this.stop(); this.kind = '__hint'; this.steps = [{ say: '', at: at, auto: 6 }]; this.on = true; this.go(0);
    $('#tBub').style.opacity = 0; $('#tut').classList.remove('hide');
  },
  stop: function () { this.on = false; this.kind = null; this.steps = null; this.fin = 0; var t = $('#tut'); if (t) t.classList.add('hide'); },
  finish: function () {
    if (!this.kind) return;
    if (this.kind === '__hint') { this.stop(); return; }
    this.done[this.kind] = 1; store.set('tut', this.done);
    var self = this; this.on = false; this.fin = performance.now();
    $('#tHand').style.opacity = 0; $('#tRing').style.display = 'none';
    setTimeout(function () { if (!self.on) self.stop(); }, 2600);
  },
  go: function (i) {
    this.step = i; this.t0 = performance.now(); var s = this.steps[i]; if (!s) { this.finish(); return; }
    $('#tBub').textContent = s.say; $('#tBub').style.opacity = 1; $('#tHand').style.opacity = 1; $('#tRing').style.display = '';
    $('#tHand').classList.toggle('tap', !s.drag);
  },
  next: function () { this.go(this.step + 1); },
  event: function (name, part) {
    if (!this.on || !this.steps) return;
    var s = this.steps[this.step];
    if (s.on && s.on(name, part)) this.next();
    if (this.kind === 'first' && this.step > 0) { var S = Game.circ.byId('S'); if (S && !S.on) this.go(0); }
  },
  /* screen helpers */
  cvRect: function () { return Draw.cv.getBoundingClientRect(); },
  node: function (x, y) { var r = this.cvRect(), p = Draw.P(y * Game.circ.W + x); return [r.left + p[0], r.top + p[1]]; },
  part: function (id) {
    var c = typeof id === 'string' ? Game.circ.byId(id) : id; if (!c) return null;
    var r = this.cvRect(), a = Draw.P(c.a), b = c.b != null && TYCore.EDGE[c.k] ? Draw.P(c.b) : a;
    return [r.left + (a[0] + b[0]) / 2, r.top + (a[1] + b[1]) / 2];
  },
  el: function (sel) { var e = typeof sel === 'string' ? $(sel) : sel; if (!e || !e.offsetParent) return null; var r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r]; },
  trayBtn: function (pre) { var b = $$('#tray .tb').filter(function (b) { return b.dataset.k.indexOf(pre) === 0; })[0]; return this.el(b); },
  solEdge: function (k) {
    var s = (Game.B.sol || []).filter(function (p) { return p.k === k; })[0]; if (!s) return null;
    return this.part(s);
  },
  ownOf: function (k) { return Game.circ.parts.filter(function (p) { return p.own && p.k === k; })[0]; },
  frame: function () {
    if (!this.steps || !$('#game').classList.contains('on')) { if (this.steps && this.on) $('#tut').classList.add('hide'); return; }
    $('#tut').classList.remove('hide');
    if (!this.on) { if (performance.now() - this.fin > 2400) this.stop(); return; }
    var s = this.steps[this.step]; if (!s) return;
    var el = (performance.now() - this.t0) / 1000;
    if (s.auto && el > s.auto) { this.next(); return; }
    if (s.when && s.when()) { this.next(); return; }
    var p = s.at(), hand = $('#tHand'), ring = $('#tRing'), bub = $('#tBub');
    if (!p) { hand.style.opacity = 0; ring.style.display = 'none'; return; }
    if (s.drag) { // animate a finger dragging from p to q
      var q = s.to(), k = (el % 1.8) / 1.8, e = k < 0.15 ? 0 : k > 0.8 ? 1 : (k - 0.15) / 0.65; e = e * e * (3 - 2 * e);
      var x = p[0] + (q[0] - p[0]) * e, y = p[1] + (q[1] - p[1]) * e;
      hand.style.transition = 'opacity .3s'; hand.style.left = x + 'px'; hand.style.top = y + 'px'; hand.style.opacity = k > 0.9 ? 0.3 : 1;
      ring.style.left = p[0] + 'px'; ring.style.top = p[1] + 'px';
    } else {
      hand.style.transition = ''; hand.style.left = p[0] + 'px'; hand.style.top = p[1] + 'px';
      ring.style.left = p[0] + 'px'; ring.style.top = p[1] + 'px';
    }
    // bubble: above the point if there is room, else below; kept on screen
    var bw = bub.offsetWidth || 220, bh = bub.offsetHeight || 60, W = innerWidth, H = innerHeight;
    var bx = Math.max(10, Math.min(W - bw - 10, p[0] - bw / 2)), by = p[1] - bh - 46;
    if (s.below || by < 70) by = p[1] + 58;
    if (by + bh > H - 8) by = p[1] - bh - 46;
    bub.style.left = bx + 'px'; bub.style.top = Math.max(8, by) + 'px';
  }
};

Tutor.PLANS = (function () {
  var T = Tutor;
  function onToggleS(n, p) { return n === 'toggle' && p && p.id === 'S' && p.on; }
  return {
    first: [
      { say: 'هذا مفتاح مفتوح: الدارة مقطوعة والمصباح مطفأ. المسه لتغلقه.', at: function () { return T.part('S'); }, on: onToggleS },
      { say: 'انظر إلى راسم الإشارة: الخط قفز من 0 إلى 5 فولت لحظة أغلقت المفتاح.', at: function () { return T.el('#scope'); }, auto: 4.5 },
      { say: 'العدّاد يمتلئ ما دامت كل الأهداف محقّقة. اترك المفتاح مغلقاً 5 ثوانٍ حتى يصل 100%.', at: function () { return T.el('#meter'); }, auto: 6 }
    ],
    wire: [
      { say: 'اسحب إصبعك من هذه النقطة إلى تلك لتمدّ سلكاً.', drag: 1, at: function () { return T.node(1, 0); }, to: function () { return T.node(3, 0); }, on: function (n) { return n === 'wire' || n === 'edit'; } },
      { say: 'ممتاز! أغلقت الدارة فأضاء المصباح. للحذف: المس الممحاة أو اضغط مطوّلاً على سلك.', at: function () { return T.el('#tray .tb[data-k="erase"]') || T.el('#tray'); }, auto: 4 }
    ],
    part: [
      { say: 'هذا صندوق القطع. اختر المصباح.', at: function () { return T.trayBtn('bulb'); }, when: function () { return String(Game.tool).indexOf('bulb') === 0; } },
      { say: 'الخطوط المضيئة أماكن مسموحة. المس الفراغ بين النقطتين لتضع المصباح.', at: function () { return T.solEdge('bulb'); }, on: function (n) { return n === 'place'; } }
    ],
    flip: [
      { say: 'اختر الليد من الصندوق.', at: function () { return T.trayBtn('led'); }, when: function () { return String(Game.tool).indexOf('led') === 0; } },
      { say: 'ضعه في الفراغ الباقي.', at: function () { return T.solEdge('led'); }, on: function (n) { return n === 'place'; } },
      { say: 'الليد يمرّر التيار باتجاه السهم فقط. إن بقي مطفأً اضغط «اقلب».', at: function () { return T.el('#info [data-a="flip"]') || T.part(T.ownOf('led')); },
        when: function () { var l = T.ownOf('led'); return l && Game.sim.st(l).br > 0.3; }, on: function (n) { return n === 'flip'; } },
      { say: 'هكذا! السهم يشير من الموجب إلى السالب.', at: function () { return T.part(T.ownOf('led')); }, auto: 3 }
    ],
    scope: [
      { say: 'أغلق المفتاح لتبدأ شحن المكثّف.', at: function () { return T.part('S'); }, on: onToggleS },
      { say: 'لاحظ المنحنى: يصعد سريعاً ثم يبطؤ كلما امتلأ المكثّف. ليس قفزة كالمصباح.', at: function () { return T.el('#scope'); }, auto: 6 }
    ],
    logic: [
      { say: 'جدول الحقيقة: لكل قيمة للدخل A ما يجب أن يكون عليه Q. الخانة الخضراء تعني أنها تحقّقت.', at: function () { return T.el('#gls .tt') || T.el('#gls'); }, auto: 5, below: 1 },
      { say: 'اختر العاكس «ليس» من الصندوق وضعه بين A وQ، ثم صِل الأسلاك.', at: function () { return T.trayBtn('not'); }, when: function () { return Game.tool === 'not'; } },
      { say: 'المس هنا لتضع البوابة.', at: function () { return T.node(1, 1); }, on: function (n) { return n === 'place'; } }
    ],
    light: [
      { say: 'هذا مؤشّر الشمس: النهار والليل يتبدّلان. المقاومة الضوئية تتغيّر معهما.', at: function () { return T.el('#sunInd'); }, auto: 5, below: 1 },
      { say: 'ضع المقاومة الضوئية في الأعلى والمقاومة الثابتة تحتها، فيعلو A نهاراً.', at: function () { return T.trayBtn('ldr'); }, when: function () { return Game.tool === 'ldr'; } },
      { say: 'ضعها هنا.', at: function () { return T.solEdge('ldr'); }, on: function (n) { return n === 'place'; } }
    ]
  };
})();
