/* ===== «تروس» controller: screens, workshop board, simulation loop, progress ===== */
function DI(d) { return d ? '<svg class="ico dir"><use href="#i-' + (d > 0 ? 'cw' : 'ccw') + '"/></svg>' : ''; }
var Prog = Object.assign({ done: {}, best: {}, hints: 0, placed: 0, maxRpm: 0, maxKg: 0, runs: 0 }, store.get('prog', {}));
function saveProg() { store.set('prog', Prog); }
var CH = {}; CHAPTERS.forEach(function (c, i) { c.n = i + 1; CH[c.id] = c; });
LEVELS.forEach(function (L, i) { L.idx = i; });
function solvedCount() { return Object.keys(Prog.done).length; }
function starSum() { var n = 0; for (var k in Prog.done) n += Prog.done[k]; return n; }
function unlocked(L) { return true || L.idx === 0 || !!Prog.done[LEVELS[L.idx - 1].id] || !!Prog.done[L.id]; }
function nextLevel() { for (var i = 0; i < LEVELS.length; i++) if (!Prog.done[LEVELS[i].id]) return LEVELS[i]; return LEVELS[LEVELS.length - 1]; }
function floodBar(f) { // overflow meter for the jammed-gear rush (a bar inside the top bar, not a popup)
  var b = document.getElementById('flood'); if (f == null) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('div'); b.id = 'flood'; b.innerHTML = '<span>🫒 الحوض يمتلئ</span><i></i>'; b.style.cssText = 'position:fixed;left:50%;top:calc(58px + var(--safe-t));transform:translateX(-50%);z-index:30;width:min(60vw,320px);padding:4px 10px 8px;border-radius:12px;background:rgba(40,10,8,.85);border:1px solid #ff5a4a;color:#ffd9c8;font-size:13px;text-align:center;pointer-events:none';
    b.querySelector('i').style.cssText = 'display:block;height:6px;margin-top:4px;border-radius:4px;background:linear-gradient(90deg,#9bc53d,#ff3b30);width:0'; document.body.appendChild(b); }
  b.querySelector('i').style.width = Math.min(100, f * 100) + '%';
}
var WHY = {
  busy: 'هذا المحور مشغول في هذه الطبقة. المس الترس لتحذفه أو تستبدله.',
  layer: 'لا مكان لهذه القطعة على هذا المحور.',
  zero: 'زيرو قفل هذا المحور. ابحث عن طريق آخر للحركة.',
  blk: 'جسم المحرّك يمنع تركيب بكرة على محوره هنا.',
  edge: 'القطعة أكبر من المكان: ستخرج من حدود اللوحة.',
  wall: 'القطعة تصطدم بالجدار.',
  axle: 'القطعة كبيرة فتغطّي محوراً آخر.', axle2: 'قطعة على محور مجاور تغطّي هذا المحور.',
  overlap: 'البكرتان متداخلتان، لا مكان بينهما.'
};

var Toast = { t: 0, show: function (msg, bad, ms) { ms = Math.min(ms || 1800, 2200); var el = $('#toast'); el.innerHTML = msg; el.classList.toggle('bad', !!bad); el.classList.add('on'); clearTimeout(this.t); this.t = setTimeout(function () { el.classList.remove('on'); }, ms || 2600); } };
function banner(k, t, s) { $('#bnK').textContent = k; $('#bnT').textContent = t; $('#bnS').textContent = s || ''; var b = $('#banner'); b.classList.add('on'); setTimeout(function () { b.classList.remove('on'); }, 1500); }
function show(id) { $$('.screen').forEach(function (s) { s.classList.toggle('on', s.id === id); }); UI.cur = id; if (id === 'home') UI.home(); if (id === 'map') UI.map(); }
function sheet(id, on) { $('#' + id).classList.toggle('on', on !== false); if (on !== false) fitSheet(id); }
function fitSheet(id) { /* shrink a sheet's card so it always fits the screen: no scrolling, buttons always visible */
  var c = $('#' + id + ' .card'); if (!c) return; c.style.zoom = ''; c.style.maxHeight = 'none'; c.style.overflow = 'hidden';
  requestAnimationFrame(function () { var h = c.scrollHeight, a = innerHeight - 6; if (h > a) c.style.zoom = Math.max(0.45, a / h); });
}
addEventListener('resize', function () { $$('.sheet.on').forEach(function (s) { fitSheet(s.id); }); });

/* ---------------- game ---------------- */
var Game = {
  L: null, S: null, hist: [], sel: null, layer: 0, tool: null, run: false, spd: 1, wm: 0, thM: 0, ang: {}, pang: {}, prpm: {},
  lift: [], ltime: [], hold: [], okPrev: [], done: false, flash: {}, valid: null, pick: null, beltFrom: null, ghosts: [], hintsUsed: 0, st: null, won: false, lastJam: false,
  load: function (L) {
    this.L0 = L; this.jamDone = false; this.jamK = null; this.flood = null; floodBar(null); this.flash = {};
    this.L = GE.prep(L); this.S = GE.fresh(L); this.hist = []; this.sel = null; this.layer = 0; this.tool = null; this.ghosts = []; this.hintsUsed = 0; this.won = false;
    this.ang = {}; this.thM = 0; this.wm = 0; this.pick = null; this.beltFrom = null; this.setRun(false, true);
    $('#gTitle').textContent = L.free ? L.name : toAr(L.id) + ' — ' + L.name;
    $('#gSub').textContent = L.free ? 'جرّب بلا حدود' : CH[L.ch].name;
    $('#gLesson').classList.toggle('hide', !!L.free); $('#gHint').classList.toggle('hide', !!L.free);
    $('#gHintN').textContent = toAr(3);
    this.tip(L.brief);
    show('game'); Draw.resize(L); this.buildTray(); this.buildGoals(); this.changed(true); this.idle = 0;
    if (!L.free && L.id === 1 && !store.get('tut')) setTimeout(function () { Tutor.start(); }, 500);
    else if (!L.free && !store.get('les.' + L.ch) && CH[L.ch]) setTimeout(function () { UI.lesson(L.ch); store.set('les.' + L.ch, 1); }, 350);
  },
  tip: function (t, stay) { $('#gTipT').innerHTML = t; $('#gTip').classList.remove('off'); clearTimeout(this._tipT); if (!stay) this._tipT = setTimeout(function () { $('#gTip').classList.add('off'); }, 5000); },
  snap: function () { this.hist.push(GE.clone(this.S)); if (this.hist.length > 80) this.hist.shift(); },
  /* everything that depends on the machine layout */
  changed: function (quiet) {
    var L = this.L; this.st = GE.steady(L, this.S); this.K = this.st.K;
    this.lift = L.outs.map(function () { return 0; }); this.ltime = L.outs.map(function () { return 0; }); this.hold = L.outs.map(function () { return 0; });
    this.okPrev = L.outs.map(function () { return false; }); this.done = false;
    if (this.st.jam && !quiet) {
      var j = this.K.jam, now = performance.now(); this.flash[j[0]] = now + 1600; this.flash[j[1]] = now + 1600;
      if (!this.lastJam) { Sound.jam(); Toast.show('⛔ الآلة مقفلة! حلقة مغلقة من التروس تطلب من ترس أن يدور في الاتجاهين معاً.', true, 3600); }
    }
    this.lastJam = this.st.jam;
    this.updValid(); this.updTray(); this.updInfo();
    this.autoRun();
  },
  /* gears stay still while you build; the motor starts by itself only when the layout is already a correct solution */
  autoRun: function () {
    var L = this.L; if (!L || L.free || this.won) return;
    var ok = !this.st.jam && this.jamK == null && GE.judge(L, this.S, this.st).rows.every(function (r) { return r.ok; });
    if (ok && !this.run) this.setRun(true, true); else if (!ok && this.run) this.setRun(false, true);
  },
  updValid: function () {
    var L = this.L, S = this.S, self = this; this.valid = null;
    if (!this.sel || this.tool) return; this.valid = {};
    L.pegs.forEach(function (p) {
      var layers = self.sel.t === 'p' ? [2] : (L.layers > 1 ? [self.layer, 1 - self.layer] : [0]);
      for (var i = 0; i < layers.length; i++) {
        if (!GE.check(L, S, p.i, layers[i], self.sel)) {
          var mesh = false; if (self.sel.t === 'g') { var T2 = GE.clone(S); T2.items[GE.key(p.i, layers[i])] = self.sel; mesh = GE.meshes(L, T2).some(function (m) { return Math.floor(m[0] / 3) === p.i || Math.floor(m[1] / 3) === p.i; }); }
          self.valid[p.i] = { l: layers[i], mesh: mesh }; return;
        }
      }
    });
  },
  setRun: function (on, silent) {
    if (on && this.jamK != null) { this.flash[this.jamK] = Infinity; Toast.show('الترس العالق لا يدور. بدّله أولاً.', true, 2000); return; }
    this.run = on; var b = $('#goBtn'); b.classList.toggle('on', on);
    b.innerHTML = on ? '<svg class="ico"><use href="#i-stop"/></svg><span>أوقف</span>' : '<svg class="ico"><use href="#i-play"/></svg><span>شغّل الآلة</span>';
    if (!on) { this.wm = 0; this.changedRun(); Sound.motor(0, 0); if (!silent) Sound.stop(); }
    else { Prog.runs++; saveProg(); if (!silent) Sound.start(); this.changedRun(); }
  },
  changedRun: function () { var L = this.L; this.lift = L.outs.map(function () { return 0; }); this.ltime = L.outs.map(function () { return 0; }); this.hold = L.outs.map(function () { return 0; }); this.okPrev = L.outs.map(function () { return false; }); this.done = false; },
  /* ---- tray ---- */
  buildTray: function () {
    var L = this.L, h = '', self = this;
    if (false) h += '<button class="tb tool lay" id="tLay"><svg class="ico" style="width:28px;height:28px;color:var(--teal)"><use href="#i-layers"/></svg><span class="nm" id="tLayN">خلفية</span></button>';
    if (L.free) h += '<button class="tb tool" data-tool="axle"><svg class="ico" style="width:28px;height:28px;color:var(--brass)"><use href="#i-plus"/></svg><span class="nm">محور</span></button>';
    if (L.belts) h += '<button class="tb tool" data-tool="belt"><svg class="ico" style="width:30px;height:30px;color:var(--sky)"><use href="#c-belt"/></svg><span class="nm">سير</span></button>';
    if (h) h += '<div class="sep"></div>';
    Object.keys(L.inv || {}).map(Number).sort(function (a, b) { return a - b; }).forEach(function (T) { h += '<button class="tb" data-g="' + T + '"><span class="n"></span><canvas width="88" height="88"></canvas><span class="nm">' + toAr(T) + ' سنّاً</span></button>'; });
    if (L.pul) { if (L.inv) h += '<div class="sep"></div>'; Object.keys(L.pul).map(Number).sort(function (a, b) { return a - b; }).forEach(function (r) { h += '<button class="tb" data-p="' + r + '"><span class="n"></span><canvas width="88" height="88"></canvas><span class="nm">بكرة ' + toAr(r) + '</span></button>'; }); }
    $('#tray').innerHTML = h;
    $$('#tray .tb').forEach(function (b) {
      var cv = $('canvas', b); if (cv) self.trayIcon(cv, b.dataset.g ? { t: 'g', T: +b.dataset.g } : { t: 'p', r: +b.dataset.p });
      b.onclick = function () {
        if (Drag.justDropped) { Drag.justDropped = false; return; }
        Sound.tap();
        if (b.id === 'tLay') { self.layer = 1 - self.layer; $('#tLayN').textContent = self.layer ? 'أمامية' : 'خلفية'; b.classList.toggle('sel', !!self.layer); self.updValid(); Toast.show(self.layer ? 'التروس الجديدة تُركّب في <b>الطبقة الأمامية</b>' : 'التروس الجديدة تُركّب في <b>الطبقة الخلفية</b>'); return; }
        if (b.dataset.tool) { var t = b.dataset.tool; self.tool = self.tool === t ? null : t; self.sel = null; self.beltFrom = null;
          if (self.tool === 'belt') Toast.show('المس بكرة ثم بكرة أخرى لتلفّ السير بينهما'); if (self.tool === 'axle') Toast.show('المس أي مكان فارغ في اللوحة لتضيف محوراً'); }
        else { var it = b.dataset.g ? { t: 'g', T: +b.dataset.g } : { t: 'p', r: +b.dataset.p };
          if (self.sel && self.sel.t === it.t && self.sel.T === it.T && self.sel.r === it.r) self.sel = null; else self.sel = it; self.tool = null; self.beltFrom = null; }
        self.pick = null; self.updInfo(); self.updValid(); self.updTray(); Tutor.event('tray', b);
      };
    });
  },
  trayIcon: function (cv, it) {
    var c = cv.getContext('2d'), s = 88; c.clearRect(0, 0, s, s); c.save(); c.translate(s / 2, s / 2);
    if (it.t === 'g') { var ro = 38, rp = ro * it.T / (it.T + 2), m = 2 * rp / it.T; gearPath(c, it.T, rp, rp + m, rp - 1.25 * m);
      var g = c.createLinearGradient(-ro, -ro, ro, ro); g.addColorStop(0, '#fff1c6'); g.addColorStop(0.45, '#f2b544'); g.addColorStop(1, '#a8690c'); c.fillStyle = g; c.fill(); c.strokeStyle = '#4a2c04'; c.lineWidth = 2; c.stroke();
      c.beginPath(); c.arc(0, 0, 7, 0, Math.PI * 2); c.fillStyle = '#6b430a'; c.fill(); c.beginPath(); c.arc(0, 0, 3, 0, Math.PI * 2); c.fillStyle = '#081320'; c.fill();
      // size cue: real relative size ring
      c.beginPath(); c.arc(0, 0, Math.min(36, 4 + it.T * 0.8), 0, Math.PI * 2); c.strokeStyle = 'rgba(8,19,32,.25)'; c.lineWidth = 1; c.stroke(); }
    else { var R = 14 + it.r * 4; c.beginPath(); c.arc(0, 0, R + 3, 0, Math.PI * 2); c.fillStyle = '#1b2632'; c.fill(); var g2 = c.createLinearGradient(-R, -R, R, R); g2.addColorStop(0, '#c9d6e2'); g2.addColorStop(1, '#3d4854');
      c.beginPath(); c.arc(0, 0, R - 1, 0, Math.PI * 2); c.fillStyle = g2; c.fill(); c.beginPath(); c.arc(0, 0, 6, 0, Math.PI * 2); c.fillStyle = '#081320'; c.fill(); }
    c.restore();
  },
  updTray: function () {
    var L = this.L, S = this.S, self = this;
    $$('#tray .tb').forEach(function (b) {
      if (b.dataset.tool) { b.classList.toggle('sel', self.tool === b.dataset.tool); return; }
      if (!b.dataset.g && !b.dataset.p) return;
      var it = b.dataset.g ? { t: 'g', T: +b.dataset.g } : { t: 'p', r: +b.dataset.p }, n = GE.invLeft(L, S, it);
      $('.n', b).textContent = n === Infinity ? '∞' : toAr(n); b.classList.toggle('out', n <= 0);
      b.classList.toggle('sel', !!self.sel && self.sel.t === it.t && (it.t === 'g' ? self.sel.T === it.T : self.sel.r === it.r));
    });
  },
  /* ---- goals strip ---- */
  buildGoals: function () {
    var L = this.L, h = '';
    L.outs.forEach(function (o, i) {
      h += '<div class="gl" id="gl' + i + '"><svg class="ck"><use href="#i-check"/></svg><div class="gi" style="color:' + DEVC[o.kind] + '"><svg><use href="#d-' + (o.kind.indexOf('clock') === 0 ? 'clock' : o.kind) + '"/></svg></div><div class="gt"><b>' + DEVN[o.kind] + '</b><span>' + Game.goalText(o) + '</span></div><div class="gv" id="gv' + i + '">—</div><div class="bar"></div></div>';
    });
    $('#goals').innerHTML = h;
  },
  goalText: function (o) {
    var g = o.goal, t = [];
    if (this.L.free) return o.kind === 'winch' ? 'صندوق ' + toAr(g.m) + ' كغ' : 'جرّب السرعات';
    if (o.kind === 'winch') { t.push('ارفع ' + toAr(g.m) + ' كغ'); if (g.t) t.push('≤ ' + toAr(g.t) + ' ث'); if (g.dir) t.push(DI(g.dir)); return t.join('، '); }
    if (g.rpm) t.push(Math.abs(g.rpm[1] - g.rpm[0]) <= 2.5 ? toAr(fmt((g.rpm[0] + g.rpm[1]) / 2)) + ' د/د' : toAr(g.rpm[0]) + '–' + toAr(g.rpm[1]) + ' د/د');
    if (g.min > 1) t.push('≥ ' + toAr(g.min) + ' د/د');
    if (g.dir) t.push((g.dir > 0 ? 'مع العقارب ' : 'عكسها ') + DI(g.dir));
    if (!t.length) t.push('يدور');
    return t.join('، ');
  },
  /* ---- input ---- */
  hit: function (px, py) {
    var L = this.L, S = this.S, u = Draw.toU(px, py), best = null, bd = 1e9;
    // front layer first: an item whose disc contains the point
    [1, 0, 2].forEach(function (l) {
      if (best) return;
      for (var k in S.items) { k = +k; if (k % 3 !== l) continue; var p = Math.floor(k / 3), P = L.pegs[p], d = Math.hypot(u[0] - P.x, u[1] - P.y);
        if (d < Math.max(1.3, GE.pitchR(S.items[k]) * (l === 0 && S.items[p * 3 + 1] ? 1 : 1)) && d < bd) { bd = d; best = { k: k, p: p }; } }
    });
    var peg = null, pd = 1e9; L.pegs.forEach(function (p) { var d = Math.hypot(u[0] - p.x, u[1] - p.y); if (d < pd) { pd = d; peg = p.i; } });
    var belt = -1; S.belts.forEach(function (b, i) { var A = L.pegs[b[0]], B = L.pegs[b[1]], d = segD(u, [A.x, A.y], [B.x, B.y]); if (d < 0.9) belt = i; });
    return { u: u, item: best, peg: pd < 1.6 ? peg : null, pegD: pd, belt: belt };
  },
  tap: function (px, py) {
    var L = this.L, S = this.S, h = this.hit(px, py), self = this;
    Sound.init();
    if (this.tool === 'axle') {
      var x = Math.round(h.u[0]), y = Math.round(h.u[1]);
      if (x < 1 || y < 1 || x > L.w - 1 || y > L.h - 1) return;
      if (L.pegs.some(function (p) { return Math.hypot(p.x - x, p.y - y) < 1.5; })) { Toast.show('قريب جداً من محور آخر', true); Sound.bad(); return; }
      for (var k in S.items) { if (Math.hypot(L.pegs[Math.floor(k / 3)].x - x, L.pegs[Math.floor(k / 3)].y - y) < GE.outerR(S.items[k]) + 0.3) { Toast.show('هناك ترس يغطّي هذا المكان', true); Sound.bad(); return; } }
      this.snap(); L.pegs.push({ i: L.pegs.length, x: x, y: y, k: 'p' }); Sound.place(8); Draw.burst(Draw.X(x), Draw.Y(y), 8, '#ffd23f', { v: 60 }); this.changed(); return;
    }
    if (this.tool === 'belt') {
      var pp = h.peg != null && S.items[GE.key(h.peg, 2)] ? h.peg : null;
      if (pp == null) { if (h.belt >= 0) { this.tool = null; this.updTray(); this.pickBelt(h.belt); } else Toast.show('المس <b>بكرة</b> مركّبة على محور', true); return; }
      if (this.beltFrom == null) { if (S.belts.some(function (b) { return b[0] === pp || b[1] === pp; })) { Toast.show('هذه البكرة عليها سير بالفعل', true); Sound.bad(); return; } this.beltFrom = pp; Sound.tap(); return; }
      if (pp === this.beltFrom) { this.beltFrom = null; return; }
      if (S.belts.some(function (b) { return b[0] === pp || b[1] === pp; })) { Toast.show('هذه البكرة عليها سير بالفعل', true); Sound.bad(); return; }
      if (S.belts.length >= L.belts) { Toast.show('لا سيور متبقّية', true); Sound.bad(); return; }
      this.snap(); S.belts.push([Math.min(this.beltFrom, pp), Math.max(this.beltFrom, pp), 0]); this.beltFrom = null; Sound.belt(); this.changed(); Tutor.event('belt');
      return;
    }
    if (this.sel) {
      if (h.peg == null) { if (h.item) { this.sel = null; this.updValid(); this.updTray(); this.pickItem(h.item.k); } return; }
      var v = this.valid && this.valid[h.peg];
      if (!v) {
        // explain why
        var layers = this.sel.t === 'p' ? [2] : (L.layers > 1 ? [this.layer, 1 - this.layer] : [0]), why = null;
        for (var i = 0; i < layers.length && !why; i++) why = GE.check(L, S, h.peg, layers[i], this.sel);
        if (GE.invLeft(L, S, this.sel) <= 0) { Toast.show('نفدت هذه القطعة من الصندوق', true); Sound.bad(); return; }
        if (why && why.why === 'busy' && h.item) { this.sel = null; this.updValid(); this.updTray(); this.pickItem(h.item.k); return; }
        this.explain(h.peg, why); return;
      }
      this.snap(); S.items[GE.key(h.peg, v.l)] = Object.assign({}, this.sel); Prog.placed++; saveProg();
      var P = L.pegs[h.peg]; Sound.place(this.sel.T || 16); if (v.mesh) setTimeout(function () { Sound.mesh(); }, 70);
      Draw.burst(Draw.X(P.x), Draw.Y(P.y), 12, v.l === 1 ? '#b9fff6' : '#ffd98a', { v: 90, g: 0, life: 0.45 });
      if (GE.invLeft(L, S, this.sel) <= 0) this.sel = null;
      this.changed(); Tutor.event('place', h.peg); return;
    }
    if (h.item) { this.pickItem(h.item.k); return; }
    if (h.belt >= 0) { this.pickBelt(h.belt); return; }
    if (h.peg != null && h.pegD < 1.2) { var o = L.outs.filter(function (o) { return o.p === h.peg; })[0]; (function(){})(L.pegs[h.peg].k === 'm' ? 'محور <b>المحرّك</b>: ' + toAr(L.motor.rpm) + ' دورة/دقيقة بلا حمل · عزم أقصى ' + toAr(L.motor.tq) + ' ن·سم. اختر ترساً من الصندوق ثم المسه.' : o ? 'محور <b>' + DEVN[o.kind] + '</b>: ' + this.goalText(o) : 'محور فارغ. اختر قطعة من الصندوق بالأسفل ثم المسه.'); return; }
    this.pick = null; this.updInfo();
  },
  explain: function (p, why) {
    var L = this.L, S = this.S, msg = WHY[why && why.why] || 'لا يمكن وضعها هنا.';
    if (why && why.why === 'teeth' && this.sel.t === 'g') {
      var o = S.items[GE.key(why.other, why.ol)], d = why.need, need = (d - GE.R(o.T)) * 4;
      msg = 'الأسنان تتصادم! المسافة بين المحورين <b>' + toAr(fmt(d)) + '</b> خانة، والترسان معاً يحتاجان <b>' + toAr(fmt(GE.R(this.sel.T) + GE.R(o.T))) + '</b>.';
      if (Math.abs(need - Math.round(need)) < 1e-6 && GE.SIZES.indexOf(Math.round(need)) >= 0) msg += ' ترس <b>' + toAr(Math.round(need)) + '</b> سنّاً يتعشّق هنا تماماً.';
      else msg += ' لا يتعشّق هنا أي ترس مع ترس ' + toAr(o.T) + '.';
      this.flash[GE.key(why.other, why.ol)] = performance.now() + 900;
    }
    Toast.show(msg, true, 3600); Sound.bad();
    var P = L.pegs[p]; Draw.burst(Draw.X(P.x), Draw.Y(P.y), 6, '#ff6b6b', { v: 50, g: 0, life: 0.4 });
  },
  pickItem: function (k) { this.pick = { k: k }; Sound.tap(); this.updInfo(); },
  pickBelt: function (i) { this.pick = { belt: i }; Sound.tap(); this.updInfo(); },
  updInfo: function () {
    var el = $('#info'), L = this.L, S = this.S, pk = this.pick, self = this;
    if (!pk || (pk.k != null && !S.items[pk.k]) || (pk.belt != null && !S.belts[pk.belt])) { el.classList.remove('on'); this.pick = null; return; }
    var h = '';
    if (pk.belt != null) {
      var b = S.belts[pk.belt];
      h = '<div class="it"><svg class="ico" style="color:var(--sky)"><use href="#c-belt"/></svg><b>سير ' + (b[2] ? 'متقاطع' : 'عادي') + '</b><button class="x" data-a="close"><svg class="ico"><use href="#i-x"/></svg></button></div>' +
        '<div class="id">' + (b[2] ? 'المتقاطع يعكس اتجاه الدوران.' : 'العادي يُدير البكرتين بالاتجاه نفسه.') + '</div>' +
        '<div class="ia"><button class="pri" data-a="cross"><svg class="ico"><use href="#i-swap"/></svg>' + (b[2] ? 'اجعله عادياً' : 'صلّبه') + '</button><button class="dan" data-a="del"><svg class="ico"><use href="#i-trash"/></svg>احذف</button></div>';
    } else {
      var k = pk.k, it = S.items[k], p = Math.floor(k / 3), l = k % 3, r = this.st.rpm[p], tq = this.st.tq[p], ratio = this.K.peg[p];
      var nm = it.t === 'g' ? 'ترس ' + toAr(it.T) + ' سنّاً' : 'بكرة قطرها ' + toAr(it.r * 2);
      var lay = it.t === 'p' ? 'طبقة السيور' : L.layers > 1 ? (l ? 'الطبقة الأمامية' : 'الطبقة الخلفية') : '';
      h = '<div class="it"><svg class="ico" style="color:var(--brass)"><use href="#c-mesh"/></svg><b>' + nm + '</b>' + (lay ? '<span style="font-size:12px;color:var(--mute)">' + lay + '</span>' : '') + '<button class="x" data-a="close"><svg class="ico"><use href="#i-x"/></svg></button></div>';
      if (ratio != null && !this.st.jam) h += '<div class="ir"><span>السرعة <b>' + fmt(Math.abs(r)) + '</b> د/د ' + DI(r > 0.01 ? 1 : r < -0.01 ? -1 : 0) + '</span><span>النسبة <b>' + (Math.abs(ratio) >= 1 ? '×' + fmt(Math.abs(ratio)) : '÷' + fmt(1 / Math.abs(ratio))) + '</b></span><span>أقصى عزم <b>' + fmt(tq) + '</b> ن·سم</span></div>';
      else h += '<div class="id">' + (this.st.jam ? 'الآلة مقفلة: احذف أحد تروس الحلقة.' : 'غير موصول بالمحرّك بعد، لذلك لا يدور.') + '</div>';
      if (it.lock) h += '<div class="id">قطعة مثبّتة في التصميم الأصلي.</div>';
      else {
        h += '<div class="ia">';
        if (it.t === 'g') {
          var sizes = Object.keys(L.inv).map(Number).sort(function (a, b) { return a - b; }), ix = sizes.indexOf(it.T);
          h += '<button data-a="smaller"' + (ix <= 0 ? ' disabled style="opacity:.4"' : '') + '><svg class="ico"><use href="#i-minus"/></svg>أصغر</button><button data-a="bigger"' + (ix >= sizes.length - 1 ? ' disabled style="opacity:.4"' : '') + '><svg class="ico"><use href="#i-plus"/></svg>أكبر</button>';
          if (L.layers > 1) h += '<button data-a="layer"><svg class="ico"><use href="#i-layers"/></svg>' + (l ? 'إلى الخلف' : 'إلى الأمام') + '</button>';
        }
        h += '<button class="dan" data-a="del"><svg class="ico"><use href="#i-trash"/></svg>احذف</button></div>';
      }
    }
    el.innerHTML = h; el.classList.add('on');
    $$('button', el).forEach(function (b) { b.onclick = function () { self.act(b.dataset.a); }; });
  },
  act: function (a) {
    var L = this.L, S = this.S, pk = this.pick;
    if (a === 'close') { this.pick = null; this.updInfo(); return; }
    if (pk.belt != null) {
      if (a === 'cross') { this.snap(); S.belts[pk.belt][2] = 1 - S.belts[pk.belt][2]; Sound.belt(); this.changed(); Tutor.event('cross'); }
      if (a === 'del') { this.snap(); S.belts.splice(pk.belt, 1); this.pick = null; Sound.remove(); this.changed(); }
      return;
    }
    var k = pk.k, it = S.items[k], p = Math.floor(k / 3), l = k % 3;
    if (a === 'del') { this.snap(); delete S.items[k]; S.belts = S.belts.filter(function (b) { return !(l === 2 && (b[0] === p || b[1] === p)); }); this.pick = null; Sound.remove(); this.changed(); return; }
    if (a === 'smaller' || a === 'bigger') {
      var sizes = Object.keys(L.inv).map(Number).sort(function (x, y) { return x - y; }), ix = sizes.indexOf(it.T), dir = a === 'bigger' ? 1 : -1;
      var T2 = GE.clone(S); delete T2.items[k];
      for (var j = ix + dir; j >= 0 && j < sizes.length; j += dir) {
        var cand = { t: 'g', T: sizes[j] };
        if (GE.invLeft(L, T2, cand) <= 0) continue; var w = GE.check(L, T2, p, l, cand);
        if (!w) { this.snap(); S.items[k] = cand; Sound.place(cand.T); this.changed(); return; }
      }
      Toast.show('لا يتّسع هنا ترس ' + (dir > 0 ? 'أكبر' : 'أصغر') + ' متاح', true); Sound.bad(); return;
    }
    if (a === 'layer') {
      var nl = 1 - l, T3 = GE.clone(S); delete T3.items[k]; var w2 = GE.check(L, T3, p, nl, it);
      if (w2) { this.explain(p, w2); return; }
      this.snap(); delete S.items[k]; S.items[GE.key(p, nl)] = it; this.pick = { k: GE.key(p, nl) }; Sound.place(it.T); this.changed();
    }
  },
  undo: function () { if (!this.hist.length) return; this.S = this.hist.pop(); this.pick = null; Sound.remove(); this.changed(); },
  reset: function () { if (!GE.countItems(this.S)) return; this.snap(); var S0 = GE.fresh(this.L); if (this.L.free) { this.L.pegs = this.L.pegs.slice(0, 3); } this.S = S0; this.pick = null; Sound.remove(); this.changed(); },
  hint: function () {
    var L = this.L, sol = SOLS[L.id]; if (!sol || L.free) return;
    if (this.hintsUsed >= 3) { this.tip(this.solText(), true); return; }
    this.hintsUsed++; Prog.hints++; saveProg(); $('#gHintN').textContent = toAr(3 - this.hintsUsed); Sound.hint();
    var n = sol.it.length, show = Math.max(1, Math.ceil(n * this.hintsUsed / 3)); this.ghosts = sol.it.slice(0, show);
    var t = this.hintsUsed === 1 ? this.ratioHint() : this.hintsUsed === 2 ? 'الأطياف الذهبية تُريك نصف الحلّ. ركّب التروس في الأماكن المضيئة.' : this.solText();
    this.tip(t, true);
  },
  ratioHint: function () {
    var L = this.L, o = L.outs[L.outs.length - 1], g = o.goal, m = L.motor.rpm, t = 'ابدأ بالترس المضيء على محور المحرّك. ';
    if (g.rpm) { var r = (g.rpm[0] + g.rpm[1]) / 2 / m; t += 'تحتاج نسبة ' + (r >= 1 ? '<b>×' + toAr(fmt(r)) + '</b> (تسريع: من كبير إلى صغير)' : '<b>÷' + toAr(fmt(1 / r)) + '</b> (تخفيض: من صغير إلى كبير)') + '.'; }
    else if (o.kind === 'winch') t += 'الصندوق ثقيل: خفّض السرعة لتكسب العزم.';
    else if (g.dir) t += 'انتبه لعدد التروس: الفردي يحافظ على اتجاه المحرّك والزوجي يعكسه.';
    return t;
  },
  solText: function () {
    var L = this.L, sol = SOLS[L.id];
    var parts = sol.it.map(function (q) { return (q[2] > 0 ? 'ترس ' + toAr(q[2]) : 'بكرة ' + toAr(-q[2])) + (L.layers > 1 && q[2] > 0 ? (q[1] ? ' أمامي' : ' خلفي') : ''); });
    var t = 'الحلّ كاملاً ظاهر بالأطياف (' + parts.join('، ') + ')';
    if (sol.b.length) t += ' ثم سير ' + (sol.b[0][2] ? 'متقاطع' : 'عادي') + ' بين البكرتين';
    return t + '.';
  },
  /* ---- simulation frame ---- */
  frame: function (dt) {
    if (this.jamK != null && this.S && !(this.S.items[this.jamK] && this.S.items[this.jamK].jam)) { delete this.flash[this.jamK]; this.jamK = null; this.autoRun(); }
    if (this.flood && !this.won) { var F = this.flood; F.t += dt; floodBar(F.t / F.max);
      if (Math.random() < dt * 5) { var OP = this.L.pegs[this.L.outs[0].p]; Draw.burst(Draw.X(OP.x) + (Math.random() - 0.5) * Draw.s * 2, Draw.Y(OP.y - 2.5), 1, Math.random() < 0.5 ? '#3c4618' : '#6b7a2a', { v: 10, up: -20, g: 260, life: 0.9, r: 5 }); }
      if (F.t >= F.max) { this.flood = null; floodBar(null); Toast.show('فاض الحوض! أعد المحاولة بسرعة أكبر.', true, 2200); this.load(this.L0 || this.L); return; } }
    var L = this.L; if (!L) return;
    var K = this.K, st = this.st, sp = this.spd, h = dt * sp, self = this;
    var target = this.run && !st.jam ? st.motorRpm : 0;
    this.wm += (target - this.wm) * (1 - Math.exp(-h / 0.28));
    if (Math.abs(this.wm) < 0.01 && !target) this.wm = 0;
    this.thM += this.wm / 60 * 2 * Math.PI * h;
    // ring angles following the drive tree so teeth stay interlocked
    var S = this.S, ang = this.ang;
    K.order.forEach(function (k) {
      var f = K.from[k];
      if (f == null) { ang[k] = self.thM; return; }
      var kind = K.fk[k], fp = Math.floor(f / 3), cp = Math.floor(k / 3);
      if (kind === 's') ang[k] = ang[f];
      else if (kind === 'g') { var A = L.pegs[fp], B = L.pegs[cp]; ang[k] = GE.meshAngle(ang[f], S.items[f].T, S.items[k].T, Math.atan2(B.y - A.y, B.x - A.x)); }
      else { var bl = S.belts.filter(function (b) { return (b[0] === fp && b[1] === cp) || (b[1] === fp && b[0] === cp); })[0]; ang[k] = ang[f] * (bl && bl[2] ? -1 : 1) * S.items[f].r / S.items[k].r; }
    });
    this.pang = {}; this.prpm = {};
    for (var k in S.items) { var p = Math.floor(k / 3); if (this.pang[p] == null) this.pang[p] = ang[k] || 0; }
    for (var pp in K.peg) this.prpm[pp] = this.wm * K.peg[pp];
    var stall = this.run && (st.stall || st.jam); this.stall = stall;
    // motor chip + sound
    var mot = $('#mot'); $('#motV').textContent = stall ? (st.jam ? 'مقفل' : 'متوقّف') : fmt(Math.abs(this.wm));
    mot.classList.toggle('stall', !!stall);
    var strain = this.run ? Math.min(1, st.load / L.motor.tq) : 0; Sound.motor(this.run ? (stall ? 8 : this.wm) : 0, stall ? 1 : strain);
    if (this.run) { var fastest = 0; for (var q in this.prpm) fastest = Math.max(fastest, Math.abs(this.prpm[q]) * 16 / 60); Sound.ticks(h, fastest / 3); }
    if (stall && Math.random() < dt * 6) { var MP = L.pegs[L.motorPeg]; Draw.burst(Draw.X(MP.x) + (Math.random() - 0.5) * Draw.s * 2, Draw.Y(MP.y), 1, 'rgba(200,210,220,.9)', { v: 20, up: 40, g: -30, life: 1.4, r: 4, smoke: 1 }); }
    // goals
    var settled = Math.abs(this.wm - target) <= Math.max(0.5, Math.abs(target) * 0.02);
    var all = L.outs.length > 0, j = GE.judge(L, S, st);
    L.outs.forEach(function (o, i) {
      var g = o.goal, r = self.prpm[o.p] || 0, ok = false, m = 0, val = '—', bad = false;
      if (o.kind === 'winch') {
        var dirOk = !g.dir || Math.sign(r) === g.dir, v = Math.abs(r) / 60 * 2 * Math.PI * (o.drum || 1);
        if (self.run && !stall) { if (dirOk) self.lift[i] += v * h; else self.lift[i] = Math.max(0, self.lift[i] - 12 * h); if (self.lift[i] > 0 && self.lift[i] < g.h) self.ltime[i] += h; }
        if (self.lift[i] >= g.h) {
          self.lift[i] = g.h;
          if (!self.okPrev[i] && g.t && self.ltime[i] > g.t + 0.05) { Toast.show('وصل الصندوق بعد <b>' + toAr(fmt(self.ltime[i])) + '</b> ث، والمطلوب ' + toAr(g.t) + ' ث أو أقل. جرّب نسبة أخرى.', true, 3400); Sound.thud(); self.lift[i] = 0; self.ltime[i] = 0; }
          else ok = true;
        }
        m = self.lift[i] / g.h;
        var tp = j.rows[i].val; val = self.run ? (stall ? 'ثقيل!' : !dirOk ? 'عكس!' : (self.ltime[i] ? toAr(fmt(self.ltime[i])) : '٠') + ' ث') : (st.rpm[o.p] != null && !st.stall ? '≈' + toAr(fmt(tp)) + ' ث' : '—');
        bad = self.run && (stall || !dirOk);
        if (ok && !self.okPrev[i]) Prog.maxKg = Math.max(Prog.maxKg, g.m);
      } else {
        var row = j.rows[i];
        ok = self.run && settled && row.ok && !L.free;
        self.hold[i] = ok ? self.hold[i] + h : 0;
        m = L.free ? Math.min(1, Math.abs(r) / 600) : Math.min(1, self.hold[i] / 0.6);
        val = self.run || st.rpm[o.p] != null ? toAr(fmt(Math.abs(self.run ? r : st.rpm[o.p] || 0))) + DI(r > 0.05 ? 1 : r < -0.05 ? -1 : 0) : '—';
        if (!self.run && st.rpm[o.p] != null && !st.stall && !st.jam) val = '≈' + toAr(fmt(Math.abs(st.rpm[o.p]))) + DI(st.rpm[o.p] > 0 ? 1 : -1);
        ok = ok && self.hold[i] >= 0.6;
        bad = self.run && settled && !row.ok && !L.free;
        if (self.run && settled) Prog.maxRpm = Math.max(Prog.maxRpm, Math.abs(r));
      }
      if (ok && !self.okPrev[i]) Sound.goalOk(i);
      self.okPrev[i] = ok; all = all && ok;
      var el = $('#gl' + i); if (el) { el.classList.toggle('ok', ok); el.classList.toggle('bad', !!bad && !ok); el.style.setProperty('--m', m); $('#gv' + i).innerHTML = val; }
    });
    if (all && L.zeroJam && !this.jamDone && this.run) { // زيرو jams the output gear; olives keep falling until it is swapped
      this.jamDone = true; var jk = GE.key(L.outs[0].p, 0); if (S.items[jk]) { S.items[jk].jam = 1; this.jamK = jk; this.flash[jk] = Infinity; }
      this.setRun(false); this.flood = { t: 0, max: 24 }; Sound.thud && Sound.thud();
      try { if (window.RADAA_ZERO) { RADAA_ZERO.glitch(); RADAA_ZERO.say('علّقتُ ترسك… والزيتون لا ينتظر!'); } } catch (e) {}
      this.tip('<b>زيرو</b> علّق ترس العجّانة! اسحبه أو اضغط عليه مطوّلاً، ركّب غيره قبل أن يفيض الحوض.', true); all = false;
    }
    if (all && !this.won && this.run && !L.free) { this.won = true; this.flood = null; floodBar(null); setTimeout(function () { self.win(); }, window.ROOM3D_OK ? 4300 : 700); }
    if (!L.free && !this.won) { this.idle = (this.idle || 0) + dt; if (this.idle > 5) this.nudge(); else Nudge.hide(); } else Nudge.hide();
    Draw.frame({ L: L, S: S, ang: ang, pang: this.pang, prpm: this.prpm, run: this.run, flash: this.flash, valid: this.valid, sel: this.sel, pick: this.pick, beltFrom: this.beltFrom, ghosts: this.ghosts, lift: this.lift, stall: stall, dt: dt });
  },
  /* after 5 s without a touch: a pulsing light on the next thing to do (tray part, then its axle) */
  nudge: function () {
    var L = this.L, S = this.S, sol = SOLS[L.id]; if (!sol || $('.sheet.on')) return Nudge.hide();
    var q = null; for (var i = 0; i < sol.it.length; i++) { var it = S.items[GE.key(sol.it[i][0], sol.it[i][1] || 0)]; if (!it || it.T !== sol.it[i][2]) { q = sol.it[i]; break; } }
    if (!q) return Nudge.hide();
    var P = L.pegs[q[0]], occ = S.items[GE.key(q[0], q[1] || 0)];
    if (occ || (this.sel && this.sel.T === q[2])) { var pt = Draw.scr(Draw.X(P.x), Draw.Y(P.y)); return Nudge.at(pt.x, pt.y, occ ? 1.6 : 1.2); }
    var b = $('#tray .tb[data-g="' + q[2] + '"]'); if (!b) return Nudge.hide(); var r = b.getBoundingClientRect(); Nudge.at(r.left + r.width / 2, r.top + r.height / 2, 1);
  },
  win: function () { Nudge.hide();
    var L = this.L, parts = GE.countItems(this.S), par = SOLS[L.id].par;
    var stars = parts <= par ? 3 : parts <= par + 2 ? 2 : 1; stars = Math.max(1, Math.min(stars, 3 - this.hintsUsed));
    var prev = Prog.done[L.id] || 0; Prog.done[L.id] = Math.max(prev, stars); Prog.best[L.id] = Math.min(Prog.best[L.id] || 99, parts); saveProg();
    Sound.win(); var cv = { width: Draw.W, height: Draw.H };
    for (var i = 0; i < 4; i++) Draw.burst(cv.width * (0.2 + i * 0.2), cv.height * 0.35, 18, ['#ffd23f', '#4fd6c8', '#ff7a59', '#a98bff'][i], { v: 220, up: 120, life: 1.2, r: 3 });
    var ws = $('#wStars'); ws.innerHTML = [0, 1, 2].map(function () { return '<svg><use href="#i-star"/></svg>'; }).join('');
    $$('svg', ws).forEach(function (s, k) { setTimeout(function () { s.classList.add(k < stars ? 'on' : 'off'); if (k < stars) Sound.star(k); }, 350 + k * 260); });
    $('#wT').textContent = stars === 3 ? 'تصميم مثالي!' : stars === 2 ? 'آلة تعمل!' : 'نجحت!';
    var sub = 'استخدمت <b>' + toAr(parts) + '</b> قطعة، وأقلّ عدد ممكن <b>' + toAr(par) + '</b>.';
    if (this.hintsUsed) sub += ' (التلميحات تحدّ من النجوم)'; else if (stars < 3) sub += ' حاول بقطع أقلّ لتنال ٣ نجوم.';
    $('#wSub').innerHTML = sub;
    var self = this; $('#wRow').innerHTML = L.outs.map(function (o, i) { var r = self.prpm[o.p] || 0; return '<span class="chip">' + DEVN[o.kind] + ' <b>' + (o.kind === 'winch' ? toAr(fmt(self.ltime[i])) + ' ث' : toAr(fmt(Math.abs(r))) + ' د/د') + '</b></span>'; }).join('');
    $('#wLearn').innerHTML = '<b>ماذا تعلّمت؟</b> ' + L.learn;
    $('#wNext').classList.remove('hide'); /* always a big green «التالي»: next level, or after the last level out to the next game / the map */
    $('#wNext').innerHTML = 'التالي <svg class="ico" style="transform:scaleX(-1)"><use href="#i-play"/></svg>';
    sheet('win');
  }
};
function segD(p, a, b) { var dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); }

/* ---------------- tutorial (level 1) ---------------- */
var Nudge = { el: null,
  at: function (x, y, k) { if (!this.el) { this.el = document.createElement('div'); this.el.id = 'nudge'; document.body.appendChild(this.el); } var e = this.el; e.style.left = x + 'px'; e.style.top = y + 'px'; e.style.setProperty('--k', k || 1); e.classList.add('on'); },
  hide: function () { if (this.el) this.el.classList.remove('on'); } };
['pointerdown', 'keydown'].forEach(function (ev) { addEventListener(ev, function () { if (window.Game) Game.idle = 0; Nudge.hide(); }, true); });
var Tutor = {
  step: -1, on: false,
  steps: [
    { at: function () { return $('#tray .tb[data-g="16"]'); }, say: 'هذا صندوق القطع. اختر <b>ترس ١٦ سنّاً</b>.', wait: 'tray' },
    { at: function () { return Tutor.peg(0); }, say: 'المس محور <b>المحرّك</b> لتركّب الترس عليه. الدائرة الخضراء تعني أن الترس يتّسع هنا.', wait: 'place' },
    { at: function () { return Tutor.peg(1); }, say: 'والآن المس محور <b>العجّانة</b>. حين يتعشّق الترسان تدور فوراً.', wait: 'place' }
  ],
  peg: function (i) { var P = Game.L.pegs[i]; return Draw.scr(Draw.X(P.x), Draw.Y(P.y)); },
  start: function () { this.on = true; this.step = -1; $('#tut').classList.remove('hide'); this.next(); },
  next: function () { this.step++; if (this.step >= this.steps.length) return this.end(); this.place(); },
  place: function () {
    var s = this.steps[this.step], t = s.at(); if (!t) return; var x, y;
    if (t.getBoundingClientRect) { var r = t.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; } else { x = t.x; y = t.y; }
    var hand = $('#tHand'), ring = $('#tRing'), bub = $('#tBub');
    hand.style.left = x + 'px'; hand.style.top = y + 'px'; ring.style.left = x + 'px'; ring.style.top = y + 'px';
    bub.innerHTML = s.say; var bw = Math.min(270, innerWidth - 24); bub.style.maxWidth = bw + 'px';
    var bx = Math.max(12, Math.min(innerWidth - bw - 12, x - bw / 2)), by = y > innerHeight * 0.55 ? y - 130 : y + 60;
    bub.style.left = bx + 'px'; bub.style.top = by + 'px';
  },
  event: function (type, a) {
    if (!this.on) return; var s = this.steps[this.step];
    if (s.wait === type) { if (type === 'place' && this.step === 1 && a !== 0) return; if (type === 'place' && this.step === 2 && a !== 1) return; this.next(); }
  },
  end: function () { this.on = false; $('#tut').classList.add('hide'); store.set('tut', 1); }
};

/* ---------------- screens ---------------- */
var UI = {
  cur: 'home',
  logo: function () {
    var a = gearSvg(78, 82, 16, 46, 0), cx2 = 78 + Math.cos(-0.5) * 74, cy2 = 82 + Math.sin(-0.5) * 74;
    var ph = GE.meshAngle(0, 16, 10, -0.5), b = gearSvg(0, 0, 10, 28.75, ph);
    var cx3 = 78 + Math.cos(2.2) * 62, cy3 = 82 + Math.sin(2.2) * 62, ph3 = GE.meshAngle(0, 16, 6, 2.2), c3 = gearSvg(0, 0, 6, 17.25, ph3);
    $('#logo').innerHTML = '<defs><linearGradient id="lgB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1c6"/><stop offset=".5" stop-color="#f2b544"/><stop offset="1" stop-color="#9a5e0a"/></linearGradient><linearGradient id="lgT" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe0c4"/><stop offset=".5" stop-color="#d4793b"/><stop offset="1" stop-color="#7a3412"/></linearGradient></defs>' +
      '<g style="transform-origin:78px 82px;animation:spin 16s linear infinite"><path d="' + a + '" fill="url(#lgB)" stroke="#4a2c04" stroke-width="2"/><circle cx="78" cy="82" r="30" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="3"/>' + [0, 1, 2, 3].map(function (i) { var t = i * Math.PI / 2 + 0.4; return '<circle cx="' + (78 + Math.cos(t) * 19).toFixed(1) + '" cy="' + (82 + Math.sin(t) * 19).toFixed(1) + '" r="7" fill="#0c1a2c" stroke="#4a2c04" stroke-width="1.5"/>'; }).join('') + '<circle cx="78" cy="82" r="9" fill="#6b430a"/><circle cx="78" cy="82" r="4" fill="#081320"/></g>' +
      '<g transform="translate(' + cx2.toFixed(1) + ' ' + cy2.toFixed(1) + ')"><g style="animation:spinr 10s linear infinite"><path d="' + b + '" fill="url(#lgT)" stroke="#123840" stroke-width="2"/><circle r="7" fill="#23545c"/><circle r="3" fill="#081320"/></g></g>' +
      '<g transform="translate(' + cx3.toFixed(1) + ' ' + cy3.toFixed(1) + ')"><g style="animation:spinr 6s linear infinite"><path d="' + c3 + '" fill="url(#lgB)" stroke="#4a2c04" stroke-width="2"/><circle r="4.5" fill="#6b430a"/><circle r="2" fill="#081320"/></g></g>';
  },
  home: function () {
    var n = solvedCount(), nx = nextLevel();
    $('#hSolved').textContent = toAr(n); $('#hStars').textContent = toAr(starSum()); $('#hChap').textContent = toAr(CH[nx.ch].n);
    $('#hNext').textContent = (n >= LEVELS.length ? 'أكملت كل المراحل — ' : 'المرحلة ' + toAr(nx.id) + ' — ') + nx.name;
  },
  map: function () {
    var h = '', cur = nextLevel();
    CHAPTERS.forEach(function (c) {
      var ls = LEVELS.filter(function (L) { return L.ch === c.id; }), done = ls.filter(function (L) { return Prog.done[L.id]; }).length, lock = !unlocked(ls[0]);
      h += '<div class="chap' + (lock ? ' lock' : '') + '" style="--cc:' + c.color + '"><div class="ct"><div class="ci"><svg class="ico" style="width:26px;height:26px"><use href="#' + c.icon + '"/></svg></div><div><h3>' + toAr(c.n) + '. ' + c.name + '</h3><div class="cs">' + c.sub + '</div></div><div class="cn"><b>' + toAr(done) + '/' + toAr(ls.length) + '</b>مرحلة</div></div><div class="lvls">';
      ls.forEach(function (L) { var st = Prog.done[L.id] || 0, u = unlocked(L);
        h += '<button class="lv' + (st ? ' done' : '') + (L === cur && !st ? ' cur' : '') + (u ? '' : ' lock') + '" data-l="' + L.id + '">' + toAr(L.id) + '<span class="st"><i class="' + (st > 0 ? 'on' : '') + '"></i><i class="' + (st > 1 ? 'on' : '') + '"></i><i class="' + (st > 2 ? 'on' : '') + '"></i></span></button>'; });
      h += '</div><button class="lessonBtn" data-les="' + c.id + '"><svg class="ico"><use href="#i-book"/></svg>درس الفصل</button></div>';
    });
    $('#chaps').innerHTML = h; $('#mStars').textContent = toAr(starSum());
    $$('#chaps .lv').forEach(function (b) { b.onclick = function () { Sound.init(); Sound.tap(); Game.load(LEVELS.find(function (L) { return L.id === +b.dataset.l; })); }; });
    $$('#chaps .lessonBtn').forEach(function (b) { b.onclick = function () { Sound.tap(); UI.lesson(b.dataset.les); }; });
  },
  art: function (id) {
    var W = 360, H = 170, s = '<svg viewBox="0 0 ' + W + ' ' + H + '"><defs><linearGradient id="aB" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1c6"/><stop offset=".5" stop-color="#f2b544"/><stop offset="1" stop-color="#9a5e0a"/></linearGradient><linearGradient id="aT" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eafcff"/><stop offset=".5" stop-color="#8fd3dc"/><stop offset="1" stop-color="#2f6a75"/></linearGradient><marker id="ah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L10 5L0 10z" fill="#4fd6c8"/></marker></defs>';
    var grid = ''; for (var x = 0; x <= W; x += 20) grid += '<path d="M' + x + ' 0V' + H + '" stroke="rgba(140,200,255,.07)"/>'; for (var y = 0; y <= H; y += 20) grid += '<path d="M0 ' + y + 'H' + W + '" stroke="rgba(140,200,255,.07)"/>';
    s += grid;
    function G(cx, cy, T, rp, ph, f) { return '<path d="' + gearSvg(cx, cy, T, rp, ph || 0) + '" fill="url(#' + (f || 'aB') + ')" stroke="#3a2204" stroke-width="1.5"/><circle cx="' + cx + '" cy="' + cy + '" r="' + Math.max(4, rp * 0.18) + '" fill="#081320"/>'; }
    function arc(cx, cy, r, cw) { var a0 = -2.2, a1 = -0.9; if (!cw) { var t = a0; a0 = a1; a1 = t; } return '<path d="M' + (cx + r * Math.cos(a0)).toFixed(1) + ' ' + (cy + r * Math.sin(a0)).toFixed(1) + 'A' + r + ' ' + r + ' 0 0 ' + (cw ? 1 : 0) + ' ' + (cx + r * Math.cos(a1)).toFixed(1) + ' ' + (cy + r * Math.sin(a1)).toFixed(1) + '" fill="none" stroke="#4fd6c8" stroke-width="3" marker-end="url(#ah)"/>'; }
    function T(x, y, t, c) { return '<text x="' + x + '" y="' + y + '" fill="' + (c || '#f0c69a') + '" font-family=CairoLocal font-size="13" font-weight="600" text-anchor="middle">' + t + '</text>'; }
    if (id === 'mesh') { s += G(120, 95, 16, 48, 0) + G(120 + 48 + 30, 95, 10, 30, GE.meshAngle(0, 16, 10, 0), 'aT') + arc(120, 95, 62, true) + arc(198, 95, 42, false) + T(120, 165, 'مع العقارب') + T(198, 160, 'عكسها', '#b9fff6') + T(300, 60, 'المسافة =', '#93a6ba') + T(300, 80, 'نصف قطر + نصف قطر', '#93a6ba'); }
    else if (id === 'ratio') { s += G(110, 92, 16, 52, 0) + G(110 + 52 + 26, 92, 8, 26, GE.meshAngle(0, 16, 8, 0), 'aT') + T(110, 20, '١٦ سنّاً · دورة واحدة') + T(190, 140, '٨ أسنان · دورتان', '#b9fff6') + T(300, 92, '١٦ ÷ ٨ = ×٢', '#4fd6c8'); }
    else if (id === 'torque') { s += G(70, 70, 8, 24, 0, 'aT') + G(70 + 24 + 72, 70, 24, 72, GE.meshAngle(0, 8, 24, 0)) + '<path d="M232 70V130" stroke="#d8c79a" stroke-width="2.5"/><rect x="214" y="128" width="36" height="32" rx="4" fill="#a8622a" stroke="#3a2008" stroke-width="2"/>' + T(70, 120, 'سريع ضعيف', '#b9fff6') + T(300, 40, 'بطيء ×٣ عزم') + T(300, 60, 'يرفع الثقل', '#93a6ba'); }
    else if (id === 'compound') { s += G(70, 85, 8, 26, 0, 'aT') + G(70 + 26 + 78, 85, 24, 78, GE.meshAngle(0, 8, 24, 0)) + G(174, 85, 8, 26, 0.2, 'aT') + G(174 + 26 + 0, 85 + 0, 1, 0) + T(174, 160, 'ترسان على محور واحد') + T(300, 70, '١:٣ × ١:٣', '#4fd6c8') + T(300, 92, '= ١:٩', '#4fd6c8'); }
    else if (id === 'belt') { s += '<circle cx="80" cy="85" r="44" fill="url(#aT)" stroke="#1b2632" stroke-width="6"/><circle cx="270" cy="85" r="24" fill="url(#aT)" stroke="#1b2632" stroke-width="6"/><path d="M76 41L268 61M76 129L268 109" stroke="#20262e" stroke-width="7"/><path d="M76 41L268 61M76 129L268 109" stroke="#ffd23f" stroke-width="1.5" stroke-dasharray="6 8"/>' + arc(80, 85, 58, true) + arc(270, 85, 36, true) + T(80, 162, 'قطر كبير') + T(270, 140, 'أسرع ×٢', '#b9fff6') + T(175, 22, 'السير: نفس الاتجاه', '#93a6ba'); }
    else { s += G(90, 85, 24, 60, 0) + G(90 + 60 + 20, 85, 8, 20, GE.meshAngle(0, 24, 8, 0), 'aT') + '<circle cx="280" cy="85" r="56" fill="rgba(240,235,255,.06)" stroke="#a98bff" stroke-width="2"/><path d="M280 85V42M280 85l26 14" stroke="#ece6ff" stroke-width="5" stroke-linecap="round"/><circle cx="280" cy="85" r="5" fill="#a98bff"/>' + T(280, 164, 'العقرب أبطأ ١٢ مرة', '#d7ccff'); }
    return s + '</svg>';
  },
  lesson: function (id) {
    var c = CH[id]; if (!c) return; var el = $('#lesS .card'); el.style.setProperty('--cc', c.color);
    $('#lesT').innerHTML = '<svg class="ico" style="color:' + c.color + '"><use href="#' + c.icon + '"/></svg>' + c.name;
    $('#lesArt').innerHTML = this.art(id);
    $('#lesB').innerHTML = c.lesson.map(function (t, i) { return '<div class="ls"><i>' + toAr(i + 1) + '</i><div>' + t + '</div></div>'; }).join('');
    sheet('lesS');
  },
  guide: function () {
    var pages = [
      ['الورشة', 'في كل مرحلة <b>محرّك</b> يدور وآلة تنتظر الحركة: عدّاد أو مروحة أو رافعة. مهمّتك أن تنقل الدوران إليها بالسرعة والاتجاه والقوة المطلوبة.', 'mesh'],
      ['ركّب ترساً', 'اختر ترساً من <b>صندوق القطع</b> بالأسفل، فتضيء المحاور التي يتّسع فيها بحلقة خضراء. المس المحور لتركّبه. المس أي ترس مركّب لترى سرعته وعزمه أو لتبدّله.', 'ratio'],
      ['التعشيق', 'يتعشّق ترسان فقط إذا كانت المسافة بين محوريهما تساوي <b>مجموع نصفي قطريهما</b>. نصف قطر الترس بالخانات = عدد أسنانه ÷ ٤.', 'mesh'],
      ['يدور وحده', 'حين يصير ترتيب التروس صحيحاً يدور المحرّك وحده وتفوز.', 'torque'],
      ['النجوم', 'ثلاث نجوم لمن يبني الآلة بأقل عدد من القطع. التلميح يُريك أطياف الحلّ لكنه يحدّ من النجوم.', 'compound']
    ];
    $('#gpages').innerHTML = pages.map(function (p) { return '<div class="gp"><div class="art">' + UI.art(p[2]) + '</div><h3>' + p[0] + '</h3><p>' + p[1] + '</p></div>'; }).join('');
    $('#gdots').innerHTML = pages.map(function (_, i) { return '<i class="' + (i ? '' : 'on') + '"></i>'; }).join('');
    var gp = $('#gpages'); gp.scrollLeft = 0; gp.onscroll = function () { var i = Math.round(Math.abs(gp.scrollLeft) / gp.clientWidth); $$('#gdots i').forEach(function (d, k) { d.classList.toggle('on', k === i); }); };
    sheet('helpS');
  },
  stats: function () {
    var rows = [[toAr(solvedCount()) + '/' + toAr(LEVELS.length), 'مراحل محلولة'], [toAr(starSum()), 'نجوم'], [toAr(Prog.placed), 'قطعة ركّبتها'], [toAr(Prog.runs), 'تشغيل للآلات'], [toAr(fmt(Prog.maxRpm)), 'أسرع دوران (د/د)'], [toAr(Prog.maxKg) + ' كغ', 'أثقل صندوق رفعته'], [toAr(LEVELS.filter(function (L) { return Prog.done[L.id] === 3; }).length), 'تصاميم مثالية'], [toAr(Prog.hints), 'تلميحات']];
    $('#stats').innerHTML = rows.map(function (r) { return '<div class="stat"><b>' + r[0] + '</b><span>' + r[1] + '</span></div>'; }).join('');
    sheet('statS');
  },
  settings: function () { $$('[data-set]').forEach(function (b) { b.classList.toggle('on', !!Settings[b.dataset.set]); }); sheet('setS'); }
};

/* ---------------- background: drifting blueprint gears ---------------- */
var BG = {
  cv: null, c: null, g: [],
  init: function () {
    this.cv = $('#bgc'); this.c = this.cv.getContext('2d'); this.resize();
    for (var i = 0; i < 9; i++) this.g.push({ x: Math.random(), y: Math.random(), T: [8, 12, 16, 24, 32][i % 5], r: 20 + Math.random() * 60, a: Math.random() * 6, v: (Math.random() - 0.5) * 0.25 });
  },
  resize: function () { var d = 1; this.cv.width = innerWidth * d; this.cv.height = innerHeight * d; this.d = d; this.drawn = false; },
  arches: function (c, W, H) {
    // stars + silhouette of an old stone arcade (Aleppo look)
    var rnd = 7; function R() { rnd = (rnd * 16807) % 2147483647; return rnd / 2147483647; }
    for (var i = 0; i < 60; i++) { c.fillStyle = 'rgba(243,236,223,' + (0.15 + R() * 0.35) + ')'; c.fillRect(R() * W, R() * H * 0.55, 1.4, 1.4); }
    var base = H * 0.86, aw = Math.max(70, W / 5), ah = aw * 0.9;
    c.fillStyle = '#0b0f18';
    c.beginPath(); c.moveTo(0, H); c.lineTo(0, base - ah - aw * 0.25);
    for (var x = 0; x < W + aw; x += aw) { c.lineTo(x, base - ah - aw * 0.25); }
    c.lineTo(W, H); c.closePath(); c.fill();
    c.fillStyle = '#1a2133';
    for (x = aw * 0.18; x < W; x += aw) { var w = aw * 0.64; c.beginPath(); c.moveTo(x, base); c.lineTo(x, base - ah + w / 2); c.quadraticCurveTo(x, base - ah - w * 0.15, x + w / 2, base - ah - w * 0.3); c.quadraticCurveTo(x + w, base - ah - w * 0.15, x + w, base - ah + w / 2); c.lineTo(x + w, base); c.closePath(); c.fill(); }
    c.fillStyle = '#0b0f18'; c.fillRect(0, base, W, H - base);
    var lg = c.createRadialGradient(W / 2, base, 0, W / 2, base, W * 0.7); lg.addColorStop(0, 'rgba(212,121,59,.16)'); lg.addColorStop(1, 'rgba(212,121,59,0)'); c.fillStyle = lg; c.fillRect(0, 0, W, H);
  },
  frame: function (dt) {
    if (UI.cur === 'game' && this.drawn) return; this.drawn = UI.cur === 'game';
    var c = this.c, d = this.d, W = innerWidth, H = innerHeight; c.setTransform(d, 0, 0, d, 0, 0);
    var g = c.createRadialGradient(W / 2, H * 0.3, 0, W / 2, H * 0.4, Math.max(W, H)); g.addColorStop(0, '#1f2840'); g.addColorStop(1, '#101521'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    BG.arches(c, W, H);
    if (UI.cur === 'game') return;
    c.lineWidth = 1.2;
    this.g.forEach(function (q) { q.a += q.v * dt * (Settings.perf ? 0 : 1); c.save(); c.translate(q.x * W, q.y * H); c.rotate(q.a); var m = 2 * q.r / q.T; gearPath(c, q.T, q.r, q.r + m, q.r - 1.25 * m); c.strokeStyle = 'rgba(233,220,193,.07)'; c.stroke(); c.beginPath(); c.arc(0, 0, q.r * 0.2, 0, Math.PI * 2); c.stroke(); c.restore(); });
  }
};

/* ---------------- wiring ---------------- */
(function () {
  Draw.init($('#cv')); BG.init(); UI.logo();
  $('#hPlay').onclick = function () { Sound.init(); Sound.tap(); Game.load(nextLevel()); };
  $('#hMap').onclick = function () { Sound.init(); Sound.tap(); show('map'); };
  $('#hHelp').onclick = function () { Sound.init(); UI.guide(); };
  $('#hStats').onclick = function () { UI.stats(); };
  $('#hSet').onclick = function () { UI.settings(); };
  $$('[data-go]').forEach(function (b) { b.onclick = function () { Sound.tap(); show(b.dataset.go); }; });
  $$('[data-close]').forEach(function (b) { b.onclick = function () { b.closest('.sheet').classList.remove('on'); }; });
  $$('.sheet').forEach(function (s) { s.addEventListener('click', function (e) { if (e.target === s && s.id !== 'win') s.classList.remove('on'); }); });
  $$('[data-set]').forEach(function (b) { b.onclick = function () { var k = b.dataset.set; Settings[k] = !Settings[k]; saveSettings(); b.classList.toggle('on', Settings[k]); Sound.tap(); if (k === 'perf') Draw.cache = {}; }; });
  $('#sTut').onclick = function () { store.del('tut'); Toast.show('سيظهر الدرس التعليمي في المرحلة الأولى'); };
  $('#sWipe').onclick = function () { if (!confirm('مسح كل التقدّم؟')) return; Prog = { done: {}, best: {}, hints: 0, placed: 0, maxRpm: 0, maxKg: 0, runs: 0 }; saveProg(); store.del('tut'); CHAPTERS.forEach(function (c) { store.del('les.' + c.id); }); Toast.show('بدأت من جديد'); UI.home(); };
  $('#gBack').onclick = function () { Sound.tap(); Game.setRun(false, true); Tutor.end(); show(Game.L && Game.L.free ? 'home' : 'map'); };
  $('#gLesson').onclick = function () { UI.lesson(Game.L.ch); };
  $('#gHint').onclick = function () { Game.hint(); };
  $('#gUndo').onclick = function () { Game.undo(); };
  $('#gReset').onclick = function () { Game.reset(); };
  $('#gTipX').onclick = function () { $('#gTip').classList.add('off'); };
  $('#goBtn').onclick = function () { Sound.init(); Game.setRun(!Game.run); Tutor.event('run'); };
  $$('#spd button').forEach(function (b) { b.onclick = function () { Game.spd = +b.dataset.s; $$('#spd button').forEach(function (x) { x.classList.toggle('on', x === b); }); Sound.tap(); }; });
  $('#wNext').onclick = function () { sheet('win', false); if (Game.L.idx < LEVELS.length - 1) Game.load(LEVELS[Game.L.idx + 1]); else { Game.setRun(false, true); var a = document.querySelector('a.hub[href="../index.html"]'); if (a) a.click(); else location.href = '../index.html'; } };
  $('#wAgain').onclick = function () { sheet('win', false); Game.won = false; Game.setRun(false, true); };
  $('#wMap').onclick = function () { sheet('win', false); Game.setRun(false, true); show('map'); };
  // board input: tap, long-press to delete
  var cv = $('#cv'), press = null;
  /* ---- drag & drop: pull a gear from the tray onto an axle, or move a placed gear (drop off the board to remove it) ---- */
  var Drag = { on: false, src: null, it: null, k: null, sx: 0, sy: 0, justDropped: false, lift: 0 };
  window.Drag = Drag;
  function dragShow(it, x, y) { var g = $('#dragG'); Game.trayIcon($('canvas', g), it); g.classList.add('on'); dragMove(x, y); }
  /* magnet: the nearest valid axle to the finger (or to the lifted ghost) within a generous radius */
  function nearPeg(x, y) {
    var L = Game.L; if (!L || !Game.valid) return null;
    var a0 = Draw.scr(Draw.X(0), Draw.Y(L.h / 2)), a1 = Draw.scr(Draw.X(1), Draw.Y(L.h / 2)), unit = Math.hypot(a1.x - a0.x, a1.y - a0.y) || 20, lim = Math.max(56, unit * 2.8), best = null, bd = 1e9;
    L.pegs.forEach(function (p) { if (!Game.valid[p.i]) return; var q = Draw.scr(Draw.X(p.x), Draw.Y(p.y)), px = q.x, py = q.y;
      var d = Math.min(Math.hypot(px - x, py - y), Math.hypot(px - x, py - (y - Drag.lift))); if (d < lim && d < bd) { bd = d; best = { p: p, x: px, y: py }; } });
    return best;
  }
  function dragMove(x, y) { var g = $('#dragG'), n = nearPeg(x, y); Drag.near = n;
    if (n) { g.style.transform = 'translate(' + n.x + 'px,' + n.y + 'px) scale(1.18)'; g.classList.add('snap'); if (Drag.lastNear !== n.p.i) { Drag.lastNear = n.p.i; Sound.tap && Sound.tap(); try { navigator.vibrate && navigator.vibrate(6); } catch (e) {} } }
    else { g.style.transform = 'translate(' + x + 'px,' + (y - Drag.lift) + 'px) scale(1.1)'; g.classList.remove('snap'); Drag.lastNear = null; } }
  function dragEnd(x, y) {
    var n = nearPeg(x, y); if (n) { x = n.x; y = n.y; } else y -= Drag.lift;
    $('#dragG').classList.remove('snap'); Drag.lastNear = null;
    var g = $('#dragG'); g.classList.remove('on'); var lc = Draw.loc(x, y), inside = lc.x >= 0 && lc.x <= Draw.W && lc.y >= 0 && lc.y <= Draw.H;
    var S = Game.S, it = Drag.it, prevSel = Game.sel;
    if (Drag.src === 'board') {
      if (!inside) { Sound.remove(); Game.pick = null; Game.changed(); }
      else { var n0 = Object.keys(S.items).length; Game.sel = it; Game.updValid(); Game.tap(lc.x, lc.y);
        if (Object.keys(S.items).length === n0) { S.items[Drag.k] = it; } Game.sel = null; Game.changed(); }
    } else if (inside) { Game.sel = it; Game.updValid(); Game.tap(lc.x, lc.y); Game.sel = null; Game.updValid(); Game.updTray(); }
    Drag.on = false; Drag.src = null; Drag.it = null;
  }
  $('#tray').addEventListener('pointerdown', function (e) {
    var b = e.target.closest('.tb[data-g]'); if (!b || Game.run) return; var it = { t: 'g', T: +b.dataset.g };
    if (GE.invLeft(Game.L, Game.S, it) <= 0) return;
    Drag.src = 'tray'; Drag.it = it; Drag.sx = e.clientX; Drag.sy = e.clientY; Drag.on = false;
    e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch (er) {}
  });
  addEventListener('pointermove', function (e) {
    if (!Drag.src) return;
    if (!Drag.on && Math.hypot(e.clientX - Drag.sx, e.clientY - Drag.sy) > 6) {
      Drag.on = true; Drag.lift = e.pointerType === 'touch' ? 28 : 0; Sound.init(); Sound.tap();
      if (Drag.src === 'board') { Game.snap(); delete Game.S.items[Drag.k]; Game.pick = null; Game.updInfo(); }
      Game.sel = Drag.it; Game.updValid(); dragShow(Drag.it, e.clientX, e.clientY);
    }
    if (Drag.on) { e.preventDefault(); dragMove(e.clientX, e.clientY); }
  }, { passive: false });
  addEventListener('pointerup', function (e) { if (!Drag.src) return; if (Drag.on) { Drag.justDropped = Drag.src === 'tray'; dragEnd(e.clientX, e.clientY); setTimeout(function () { Drag.justDropped = false; }, 50); } else { Drag.src = null; } });
  addEventListener('pointercancel', function () { if (Drag.on) { $('#dragG').classList.remove('on'); if (Drag.src === 'board') Game.S.items[Drag.k] = Drag.it; Game.sel = null; Game.updValid(); Game.changed(); } Drag.on = false; Drag.src = null; });

  cv.addEventListener('pointerdown', function (e) {
    var lc = Draw.loc(e.clientX, e.clientY), x = lc.x, y = lc.y; press = { x: x, y: y, t: performance.now(), done: false };
    var h = Game.hit(x, y);
    if (h.item && !Game.sel && !Game.tool && !Game.run && !Game.S.items[h.item.k].lock && Game.S.items[h.item.k].t === 'g') { Drag.src = 'board'; Drag.k = h.item.k; Drag.it = Object.assign({}, Game.S.items[h.item.k]); Drag.sx = e.clientX; Drag.sy = e.clientY; Drag.on = false; }
    if (h.item && !Game.sel && !Game.tool && !Game.S.items[h.item.k].lock) press.lp = setTimeout(function () { if (!press) return; press.done = true; Game.snap(); var k = h.item.k; delete Game.S.items[k]; Game.S.belts = Game.S.belts.filter(function (b) { return !(k % 3 === 2 && (b[0] === h.item.p || b[1] === h.item.p)); }); Game.pick = null; Sound.remove(); Game.changed(); }, 520);
  });
  cv.addEventListener('pointermove', function (e) { if (!press) return; var lc = Draw.loc(e.clientX, e.clientY); if (Math.hypot(lc.x - press.x, lc.y - press.y) > 12) { clearTimeout(press.lp); press.moved = true; } });
  cv.addEventListener('pointerup', function () { if (!press) return; clearTimeout(press.lp); if (!press.done && !press.moved && !Drag.on) Game.tap(press.x, press.y); press = null; });
  cv.addEventListener('pointercancel', function () { if (press) clearTimeout(press.lp); press = null; });
  addEventListener('resize', function () { BG.resize(); if (Game.L && UI.cur === 'game') { Draw.resize(Game.L); if (Tutor.on) Tutor.place(); } });
  addEventListener('keydown', function (e) { if (UI.cur !== 'game') return; if (e.key === ' ') { e.preventDefault(); $('#goBtn').click(); } if ((e.ctrlKey || e.metaKey) && e.key === 'z') Game.undo(); if (e.key === 'Escape') { Game.sel = null; Game.tool = null; Game.pick = null; Game.updValid(); Game.updTray(); Game.updInfo(); } });
  var last = performance.now();
  function loop(t) { var dt = Math.max(0, Math.min(0.05, (t - last) / 1000)); last = t; BG.frame(dt); if (UI.cur === 'game') Game.frame(dt); requestAnimationFrame(loop); }
  requestAnimationFrame(loop);
  show('home');
  setTimeout(function () { $('#boot').classList.add('off'); }, 700);
  if (/[?&]dbg=1/.test(location.search)) Object.assign(window, { Game: Game, Draw: Draw, GE: GE, LEVELS: LEVELS, SOLS: SOLS, Prog: Prog, Tutor: Tutor, UI: UI, Settings: Settings });
})();
