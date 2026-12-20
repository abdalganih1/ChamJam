/* ===== the lab controller: levels, tray, input, simulation loop, goals, hints, win, free lab ===== */
var KNAME = { wire: 'سلك', res: 'مقاومة', pot: 'مقاومة متغيّرة', sw: 'مفتاح', btn: 'زر ضغط', bulb: 'مصباح', led: 'ليد', diode: 'ثنائي', cap: 'مكثّف', motor: 'محرّك', amm: 'أمّيتر',
  bat: 'بطارية', sq: 'مصدر متردّد', ldr: 'مقاومة ضوئية', not: 'عاكس', tff: 'قلّاب T', gnd: 'أرضي', vcc: 'مصدر جهد', inp: 'دخل', clk: 'ساعة', probe: 'مسبار',
  and: 'بوابة و', or: 'بوابة أو', xor: 'أو الحصرية', nand: 'نفي و', nor: 'نفي أو', xnor: 'نفي أو الحصرية', erase: 'ممحاة' };
var LEDN = { red: 'أحمر', yellow: 'أصفر', green: 'أخضر', blue: 'أزرق', white: 'أبيض' };
var KDESC = {
  wire: 'يصل نقطتين فيصبح لهما الجهد نفسه تقريباً.', res: 'تحدّ من التيار. الجهد عليها = التيار × المقاومة.', pot: 'مقاومة تغيّر قيمتها بالمنزلق.',
  sw: 'مغلق يمرّر التيار، ومفتوح يقطعه. المسه لتبدّله.', btn: 'يمرّر التيار ما دمت تضغطه فقط.', bulb: 'يسطع أكثر كلما زادت القدرة: P = V × I.',
  led: 'ثنائي يضيء باتجاه واحد فقط، ويحتاج مقاومة تحميه من الاحتراق.', diode: 'يمرّر التيار باتجاه السهم فقط، ويأخذ نحو 0.7 فولت.',
  cap: 'يخزّن الشحنة: يمتلئ ويفرغ مع الزمن (τ = R × C).', motor: 'يدور أسرع كلما زاد التيار المارّ فيه.', amm: 'يُركّب داخل الطريق ليقيس التيار.',
  bat: 'مصدر جهد ثابت. الطرف النحاسي هو الموجب (+).', sq: 'يعكس قطبيه كل نصف دور، مثل كهرباء البيت.', ldr: 'مقاومتها صغيرة في الضوء (1k) وكبيرة في الظلام (نحو 100k).',
  not: 'عاكس بعتبتين (شميت): فوق 3.3 فولت = 1، تحت 1.7 = 0، ويعطي العكس.', tff: 'يقلب خرجه مع كل صعود في دخله: يقسم الإيقاع على 2.',
  gnd: 'نقطة الصفر التي تُقاس منها كل الجهود.', vcc: 'يعطي جهداً ثابتاً بالنسبة للأرضي.', inp: 'إشارة منطقية: 1 = 5 فولت، 0 = صفر.', clk: 'تنبض وحدها بين 0 و1.',
  probe: 'يقيس الجهد في هذه النقطة ويرسمه على راسم الإشارة.', and: 'تعطي 1 فقط إذا كان الدخلان 1.', or: 'تعطي 1 إذا كان أحد الدخلين 1 على الأقل.',
  xor: 'تعطي 1 إذا اختلف الدخلان.', nand: 'عكس «و»: صفر فقط إذا كان الدخلان 1.', nor: 'عكس «أو»: واحد فقط إذا كان الدخلان صفراً.', xnor: 'تعطي 1 إذا تساوى الدخلان.'
};
var LAB_KEYS = ['res:1000', 'res:220', 'pot:10000', 'sw', 'btn', 'bulb:5', 'led:red', 'led:green', 'led:blue', 'diode', 'cap:0.001', 'motor', 'amm', 'bat:5', 'sq', 'ldr', 'not', 'tff', 'and', 'or', 'xor', 'nand', 'nor', 'gnd', 'vcc', 'inp', 'clk', 'probe'];
var RVALS = [10, 22, 47, 100, 220, 330, 470, 1000, 2200, 4700, 10000, 22000, 47000, 100000, 1000000];
var CVALS = [1e-5, 1e-4, 4.7e-4, 1e-3, 2.2e-3, 4.7e-3];

function keyName(key) {
  var c = TYCore.fromKey(key), n = KNAME[c.k] || c.k;
  if (c.k === 'res') return TYCore.fmtR(c.r) + 'Ω';
  if (c.k === 'cap') return TYCore.fmtC(c.c) + 'µF';
  if (c.k === 'led') return 'ليد ' + LEDN[c.col];
  if (c.k === 'bat') return 'بطارية ' + c.v + 'V';
  if (c.k === 'bulb') return c.v && c.v !== 5 ? 'مصباح ' + c.v + 'V' : 'مصباح';
  if (TYCore.GATE[c.k]) return c.k.toUpperCase();
  if (c.k === 'not') return 'عاكس';
  return n;
}
function partTitle(c) {
  var t = KNAME[c.k] || c.k;
  if (c.k === 'res') t += ' ' + TYCore.fmtR(c.r || 1000) + 'Ω';
  else if (c.k === 'pot') t += ' ' + TYCore.fmtR(c.r == null ? 5000 : c.r) + 'Ω';
  else if (c.k === 'cap') t += ' ' + TYCore.fmtC(c.c || 1e-3) + 'µF';
  else if (c.k === 'led') t += ' ' + LEDN[c.col || 'red'];
  else if (c.k === 'bat' || c.k === 'vcc') t += ' ' + (c.v || 5) + 'V';
  else if (TYCore.GATE[c.k]) t += ' (' + c.k.toUpperCase() + ')';
  if (c.id && c.fixed && !/^[a-z]+\d+$/.test(c.id)) t += ' · ' + c.id;
  return t;
}

var Game = {
  L: null, idx: -1, mode: 'lvl', circ: null, sim: null, ref: null, refC: null, J: null, B: null,
  tray: {}, order: [], tool: 'wire', sel: null, undoS: [], hintsUsed: 0, solved: false, acc: 0, t0: 0,
  okPrev: [], shortPrev: null, overPrev: null, burnPrev: {}, holdTick: 0, uiT: 0, ttSeen: {}, probes: [], scopeMini: false,
  /* ---------- starting ---------- */
  start: function (i) {
    var L = LV[i]; if (!L) return;
    if (!unlocked(i)) { toast('أكمل المرحلة السابقة أولاً'); return; }
    this.mode = 'lvl'; this.idx = i; this.L = L;
    var B = this.B = TYCore.build(L);
    this.circ = B.circ.clone();
    this.refC = TYCore.refCircuit(L, B);
    this.tray = Object.assign({}, B.tray); this.order = B.order.slice();
    this.tool = this.order.length && L.ch > 1 ? this.order[0] : 'wire';
    if (!B.sol.some(function (c) { return c.k === 'wire'; }) && this.order.length) this.tool = this.order[0];
    if (!B.sol.length) this.tool = null;
    this.sel = null; this.undoS = []; this.hintsUsed = 0; this.solved = false; this.t0 = Date.now(); this.ttSeen = {};
    this.labels(); this.resetSim(true);
    showScreen('game'); closeSheets(); BG.dim = 0.45;
    $('#gTitle').textContent = L.name;
    $('#gSub').textContent = 'المرحلة ' + toAr(L.id) + ' · ' + CH[L.ch - 1].name;
    $('#gLesson').classList.remove('hide'); $('#gHint').classList.remove('hide');
    this.paintTray(); this.paintGoals(); this.paintInfo(); this.layout();
    this.tip(L.tip);
    Prog.plays = (Prog.plays || 0) + 1; store.set('last', i); saveProg();
    var chFirst = chapLevels(L.ch)[0] === L;
    if (chFirst && !Prog.s[L.id] && L.ch > 1) setTimeout(function () { banner('الفصل ' + toAr(L.ch), CH[L.ch - 1].name, CH[L.ch - 1].sub, CH[L.ch - 1].col, 2400); }, 300);
    this.hintOn = false; $('#hCard').classList.remove('on'); Draw.ghost = null; this.lastEdit = performance.now(); this.trouble = 0;
    Tutor.maybe(L);
  },
  lab: function () {
    this.mode = 'lab'; this.idx = -1;
    var wide = innerWidth >= 900 && innerWidth / innerHeight > 1.2, W = wide ? 11 : 7, H = wide ? 8 : 9;
    var L = this.L = { id: 0, ch: 0, name: 'المختبر الحرّ', w: W, h: H, goals: [], free: 1 };
    this.B = { circ: new TYCore.Circuit(W, H), sol: [], hold: 3 };
    this.circ = new TYCore.Circuit(W, H);
    var saved = store.get('lab', null);
    if (saved && saved.w === W && saved.h === H) { var self = this; saved.parts.forEach(function (p) { self.circ.add(Object.assign({}, p)); }); this.circ.uid = saved.uid || 100; }
    this.refC = null; this.tray = {}; this.order = LAB_KEYS.slice(); this.order.forEach(function (k) { Game.tray[k] = Infinity; });
    this.tool = 'wire'; this.sel = null; this.undoS = []; this.solved = false; this.labLight = 1;
    Draw.labels = {}; this.resetSim(true);
    showScreen('game'); closeSheets(); BG.dim = 0.45;
    $('#gTitle').textContent = 'المختبر الحرّ'; $('#gSub').textContent = 'جرّب أيّ دارة تخطر لك — تُحفظ تلقائياً';
    $('#gLesson').classList.add('hide'); $('#gHint').classList.add('hide'); this.hintOn = false; $('#hCard').classList.remove('on'); Draw.ghost = null;
    this.paintTray(); this.paintGoals(); this.paintInfo(); this.layout();
    this.tip('كل القطع بلا حدود. ضع مسباراً لترى الجهد على راسم الإشارة، والمس أي قطعة لتغيّر قيمتها.');
  },
  labels: function () { // fixed parts that goals name get a visible tag
    var lb = {}, L = this.L;
    (L.goals || []).forEach(function (g) { if (g.c) lb[g.c] = 1; });
    this.circ.parts.forEach(function (c) { if (c.fixed && (c.k === 'sw' || c.k === 'pot') && c.id && !/^[a-z]+\d+$/.test(c.id)) lb[c.id] = 1; });
    Draw.labels = lb;
  },
  env: function () { return this.mode === 'lab' ? { light: this.labLight } : { lightCycle: this.L.light }; },
  resetSim: function (hard) {
    this.sim = new TYCore.Sim(this.circ, this.env());
    this.ref = this.refC ? new TYCore.Sim(this.refC, this.env()) : null;
    this.J = new TYCore.Judge(Object.assign({}, this.L, { hold: this.B.hold }), this.sim, this.ref);
    this.okPrev = []; this.shortPrev = null; this.overPrev = null; this.burnPrev = {}; this.holdTick = 0; this.acc = 0; this.ttSeen = {};
    Draw.setCircuit(this.circ, this.sim, this.padTop());
    this.probes = this.circ.parts.filter(function (c) { return c.k === 'probe'; }).map(function (c, i) { return { id: c.id, col: PROBEC[i % PROBEC.length] }; });
    this.paintLegend();
  },
  padBot: function () { var e = $('#info'); if (innerWidth >= 900) return 0; return e.classList.contains('on') ? e.offsetHeight + 6 : this.mode === 'lvl' ? 52 : 0; },
  fitInfo: function () { var b = this.padBot(); if (Math.abs(b - (Draw.padBot || 0)) > 4) { Draw.padBot = b; Draw.layout(); } },
  padTop: function () { var h = $('#hCard'); if (h && h.classList.contains('on')) return h.offsetHeight + 12; var t = $('#gTip'); return t && !t.classList.contains('off') && innerWidth < 900 ? t.offsetHeight + 12 : 0; },
  layout: function () { Draw.resize(); Draw.padTop = this.padTop(); Draw.padBot = this.padBot(); Draw.layout(); Scope.resize(); },
  tip: function (t) { var e = $('#gTip'); $('#gTipT').textContent = t || ''; e.classList.toggle('off', !t); var self = this; setTimeout(function () { self.layout(); }, 20); },
  /* ---------- edits ---------- */
  snap: function () {
    this.undoS.push({ parts: this.circ.parts.map(function (p) { return Object.assign({}, p); }), tray: Object.assign({}, this.tray), uid: this.circ.uid });
    if (this.undoS.length > 120) this.undoS.shift(); $('#gUndo').disabled = false;
  },
  edited: function () {
    this.lastEdit = performance.now(); this.trouble = 0;
    this.circ.ver++; this.resetSim(); this.paintTray(); this.paintInfo();
    if (this.mode === 'lab') store.set('lab', { w: this.circ.W, h: this.circ.H, uid: this.circ.uid, parts: this.circ.parts.map(function (p) { var q = Object.assign({}, p); return q; }) });
    $('#gUndo').disabled = !this.undoS.length;
    Tutor.event('edit');
  },
  undo: function () {
    var s = this.undoS.pop(); if (!s) return;
    this.circ.parts = s.parts; this.tray = s.tray; this.circ.uid = s.uid; this.sel = null; Sound.remove(); this.edited();
  },
  resetLevel: function () {
    if (this.mode === 'lab') { if (!this.circ.parts.length) return; this.snap(); this.circ.parts = []; this.sel = null; this.edited(); toast('مُسح المختبر — يمكنك التراجع'); return; }
    var i = this.idx; this.start(i);
  },
  addPart: function (c, quiet) {
    c.own = 1; this.circ.add(c);
    if (c.k !== 'wire') { var key = TYCore.trayKey(c); if (this.tray[key] !== Infinity) this.tray[key]--; Prog.parts = (Prog.parts || 0) + 1; }
    else Prog.wires = (Prog.wires || 0) + 1;
    if (!quiet) { var bb = Draw.bbox(c); Draw.ring(bb[0] + bb[2] / 2, bb[1] + bb[3] / 2, '#ffd23f'); }
    return c;
  },
  removePart: function (c) {
    if (!c || !(c.own || c.pre)) return false;
    this.circ.remove(c);
    if (c.own && c.k !== 'wire') { var key = TYCore.trayKey(c); if (key in this.tray && this.tray[key] !== Infinity) this.tray[key]++; else if (this.mode === 'lvl') { this.tray[key] = (this.tray[key] || 0) + 1; if (this.order.indexOf(key) < 0) this.order.push(key); } }
    if (this.sel === c) this.sel = null;
    var bb = Draw.bbox(c); Draw.sparks(bb[0] + bb[2] / 2, bb[1] + bb[3] / 2, 6, '#9fb8cf');
    return true;
  },
  newPart: function (key, a, b) {
    var c = TYCore.fromKey(key), W = this.circ.W;
    if (TYCore.EDGE[c.k]) { c.a = a; c.b = b; }
    else if (TYCore.NODE[c.k]) { c.a = a; if (this.mode === 'lab') this.labDefaults(c); }
    else { var x = a % W, y = (a / W) | 0; c.x = x; c.y = y; c.a = a; c.b = (y + 2) * W + x; c.c = (y + 1) * W + x + 1; }
    if (this.mode === 'lab') this.labDefaults(c);
    return c;
  },
  labDefaults: function (c) {
    if (c.k === 'probe' || c.k === 'inp' || c.k === 'clk') {
      if (c.id) return;
      var used = {}; this.circ.parts.forEach(function (p) { used[p.id] = 1; });
      var names = c.k === 'probe' ? 'ABCDEF' : c.k === 'clk' ? ['K', 'K2', 'K3', 'K4'] : 'PQRSTUV';
      for (var i = 0; i < names.length; i++) if (!used[names[i]]) { c.id = names[i]; break; }
      if (c.k === 'clk') c.p = 1;
    }
    if (c.k === 'sq' && !c.p) c.p = 2;
  },
  /* ---------- input ---------- */
  bindInput: function () {
    var cv = $('#cv'), self = this, st = null;
    var pos = function (e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    cv.addEventListener('pointerdown', function (e) {
      Sound.init(); cv.setPointerCapture(e.pointerId);
      var p = pos(e), part = self.partAt(p[0], p[1]);
      st = { x: p[0], y: p[1], t: performance.now(), moved: false, part: part, path: null, erased: false, lp: 0 };
      if (part && part.k === 'btn' && !part.auto) { part.on = 1; Sound.sw(1); self.select(part); st.btn = part; return; }
      if (self.tool === 'wire') {
        var n = Draw.nodeAtPx(p[0], p[1], 0.45);
        if (n >= 0 && !self.circ.blocked[n]) { st.path = [n]; st.batch = false; Draw.path = [n]; Draw.pathEnd = p; }
      }
      if (self.tool === 'erase') { st.erase = true; self.eraseAt(p[0], p[1], st); }
      if (part && (part.own || part.pre)) st.lp = setTimeout(function () { if (!st || st.moved) return; self.snap(); if (self.removePart(part)) { Sound.remove(); vibrate([12, 30, 12]); self.edited(); } st.done = true; }, 520);
    });
    cv.addEventListener('pointermove', function (e) {
      if (!st) return; var p = pos(e);
      if (Math.hypot(p[0] - st.x, p[1] - st.y) > 9) { st.moved = true; clearTimeout(st.lp); }
      if (st.path) {
        Draw.pathEnd = p;
        var n = Draw.nodeAtPx(p[0], p[1], 0.4), last = st.path[st.path.length - 1];
        if (n >= 0 && n !== last && self.circ.adj(last, n)) {
          if (st.path.length > 1 && n === st.path[st.path.length - 2]) { // backtracking removes what this stroke laid
            var w = self.circ.edgeAt(last, n); if (w && w.k === 'wire' && w.stroke === st.t) { self.circ.remove(w); self.circ.ver++; self.tray.wire = self.tray.wire; Sound.wire(0); }
            st.path.pop(); Draw.path = st.path.slice(); return;
          }
          var ex = self.circ.edgeAt(last, n);
          if (!ex && self.circ.canEdge(last, n)) {
            if (!st.batch) { self.snap(); st.batch = true; }
            var c = self.addPart(self.newPart('wire', last, n), true); c.stroke = st.t; self.circ.ver++;
            Sound.wire(st.path.length); self.resetSim();
          } else if (!ex) { return; }
          st.path.push(n); Draw.path = st.path.slice();
        }
      }
      if (st.erase) self.eraseAt(p[0], p[1], st);
    });
    var end = function (e) {
      if (!st) return; clearTimeout(st.lp);
      var p = pos(e), s0 = st; st = null; Draw.path = null; Draw.pathEnd = null;
      if (s0.btn) { s0.btn.on = 0; Sound.sw(0); return; }
      if (s0.done) return;
      if (s0.batch) { self.edited(); Tutor.event('wire'); return; }
      if (s0.erase) { if (s0.erased) self.edited(); return; }
      if (!s0.moved) self.tap(p[0], p[1]);
    };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); var p = pos(e), part = self.partAt(p[0], p[1]); if (part && (part.own || part.pre)) { self.snap(); self.removePart(part); Sound.remove(); self.edited(); } });
    addEventListener('keydown', function (e) {
      if (UI.cur !== 'game') return;
      if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); self.undo(); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { if (self.sel && (self.sel.own || self.sel.pre)) { self.snap(); self.removePart(self.sel); self.edited(); } }
      else if (e.key === 'f' || e.key === 'F') { if (self.sel) self.flip(self.sel); }
      else if (e.key === 'Escape') { self.select(null); }
    });
  },
  eraseAt: function (x, y, st) {
    var part = this.partAt(x, y);
    if (part && (part.own || part.pre)) { if (!st.erased) this.snap(); st.erased = true; this.removePart(part); this.circ.ver++; Sound.remove(); this.resetSim(); }
  },
  partAt: function (x, y) {
    var P = this.circ.parts, s = Draw.s, best = null, bd = 1e9, i, c;
    for (i = P.length - 1; i >= 0; i--) {
      c = P[i];
      if (TYCore.NODE[c.k]) {
        var p = Draw.P(c.a), d = Math.hypot(x - p[0], y - p[1]);
        if (c.k !== 'probe' && c.k !== 'gnd') { var sd = Draw.side(c.a), tx = p[0] + sd[0] * s * 0.62, ty = p[1] + sd[1] * s * (sd[1] < 0 ? 0.42 : 0.5); d = Math.min(d, Math.hypot(x - tx, y - ty) * 0.8); }
        if (d < s * 0.36 && d < bd) { bd = d; best = c; }
      } else if (TYCore.GATE[c.k]) {
        var A = Draw.P(c.a); if (x > A[0] + s * 0.12 && x < A[0] + s * 0.9 && y > A[1] + s * 0.2 && y < A[1] + s * 1.8) { var d2 = s * 0.2; if (d2 < bd) { bd = d2; best = c; } }
      } else {
        var a = Draw.P(c.a), b = Draw.P(c.b), dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, t = ((x - a[0]) * dx + (y - a[1]) * dy) / L2;
        if (t < 0.12 || t > 0.88) continue;
        var px = a[0] + dx * t, py = a[1] + dy * t, d3 = Math.hypot(x - px, y - py) + (c.k === 'wire' ? s * 0.08 : 0);
        if (d3 < s * 0.3 && d3 < bd) { bd = d3; best = c; }
      }
    }
    return best;
  },
  tap: function (x, y) {
    var part = this.partAt(x, y), tool = this.tool;
    if (tool === 'erase') { if (part && (part.own || part.pre)) { this.snap(); this.removePart(part); Sound.remove(); this.edited(); } return; }
    if (part) {
      if (part.k === 'wire' && part.own && tool === 'wire') { this.snap(); this.removePart(part); Sound.remove(); this.edited(); return; }
      if (part.k === 'sw' && !part.auto) { part.on = part.on ? 0 : 1; Sound.sw(part.on); this.select(part); Tutor.event('toggle', part); return; }
      if (part.k === 'inp' && !part.p && !part.seq) { part.on = part.on ? 0 : 1; Sound.sw(part.on); this.select(part); return; }
      if (part.k !== 'wire' || !tool || tool === 'wire') {
        if (this.sel === part && part.own && TYCore.DIRECTED[part.k]) { this.flip(part); return; }
        Sound.tap(); this.select(part); return;
      }
    }
    var edge = Draw.edgeAtPx(x, y), node = Draw.nodeAtPx(x, y, 0.45);
    if (!tool) { this.select(null); return; }
    if (tool === 'wire') {
      if (edge && this.circ.canEdge(edge[0], edge[1])) { this.snap(); this.addPart(this.newPart('wire', edge[0], edge[1])); Sound.wire(0); this.edited(); Tutor.event('wire'); return; }
      this.select(null); return;
    }
    var proto = TYCore.fromKey(tool), k = proto.k;
    if ((this.tray[tool] || 0) <= 0) { toast('نفدت هذه القطعة — احذف واحدة لتعود إلى الصندوق'); Sound.bad(); return; }
    if (TYCore.EDGE[k]) {
      if (edge && this.circ.canEdge(edge[0], edge[1])) { this.snap(); var c = this.addPart(this.newPart(tool, edge[0], edge[1])); Sound.place(); this.select(c); this.edited(); Tutor.event('place', c); this.afterPlace(); return; }
      if (node >= 0) toast('ضع القطعة بين نقطتين متجاورتين');
      this.select(null); return;
    }
    if (TYCore.GATE[k]) {
      var W = this.circ.W, gx = Math.floor((x - Draw.ox) / Draw.s + 0.5), gy = Math.round((y - Draw.oy) / Draw.s - 1);
      var tries = [[gx, gy], [gx - 1, gy], [gx, gy + 1], [gx, gy - 1], [gx - 1, gy + 1], [gx - 1, gy - 1]];
      for (var i = 0; i < tries.length; i++) { var tx = tries[i][0], ty = tries[i][1]; if (this.circ.canGate(tx, ty)) { this.snap(); var g = this.addPart(this.newPart(tool, ty * W + tx)); Sound.place(); this.select(g); this.edited(); Tutor.event('place', g); this.afterPlace(); return; } }
      toast('لا مكان للشريحة هنا: تحتاج عمودين وثلاثة صفوف فارغة'); Sound.bad(); return;
    }
    if (TYCore.NODE[k]) {
      if (node >= 0 && (k === 'probe' ? !this.circ.nodeAt(node, true) : this.circ.canNode(node))) { this.snap(); var n = this.addPart(this.newPart(tool, node)); Sound.place(); this.select(n); this.edited(); return; }
      toast('ضع هذه القطعة على نقطة'); return;
    }
  },
  afterPlace: function () { if ((this.tray[this.tool] || 0) <= 0 && this.mode === 'lvl') { var nx = this.order.filter(function (k) { return Game.tray[k] > 0; })[0]; this.tool = nx || 'wire'; this.paintTray(); } },
  flip: function (c) {
    if (!c.own || !TYCore.DIRECTED[c.k]) return;
    this.snap(); var t = c.a; c.a = c.b; c.b = t; Sound.flip(); this.edited(); Tutor.event('flip', c);
  },
  select: function (c) { this.sel = c; Draw.sel = c; this.paintInfo(); },
  /* ---------- tray ---------- */
  paintTray: function () {
    var el = $('#tray'), self = this, h = '';
    var tools = [['wire', this.mode === 'lab' || this.B.sol.some(function (c) { return c.k === 'wire'; }) || this.L.ch > 1], ['erase', true]];
    tools.forEach(function (t) { if (t[1]) h += '<button class="tb tool ' + (self.tool === t[0] ? 'sel' : '') + '" data-k="' + t[0] + '"><canvas></canvas><span class="nm">' + KNAME[t[0]] + '</span>' + (t[0] === 'wire' ? '<span class="n">∞</span>' : '') + '</button>'; });
    var keys = this.order.filter(function (k) { return k in self.tray; });
    if (keys.length) h += '<span class="sep"></span>';
    keys.forEach(function (k) { var n = self.tray[k]; h += '<button class="tb ' + (self.tool === k ? 'sel ' : '') + (n <= 0 ? 'out' : '') + '" data-k="' + k + '"><canvas></canvas><span class="nm">' + keyName(k) + '</span><span class="n">' + (n === Infinity ? '∞' : toAr(n)) + '</span></button>'; });
    el.innerHTML = h;
    $$('.tb', el).forEach(function (b) {
      Draw.icon($('canvas', b), b.dataset.k);
      b.onclick = function () { Sound.init(); Sound.click(); self.tool = self.tool === b.dataset.k && b.dataset.k !== 'wire' ? 'wire' : b.dataset.k; self.paintTray(); self.slots(); Tutor.event('tool', b.dataset.k); };
    });
    this.slots();
  },
  slots: function () { // show where the chosen part can go
    var k = this.tool, c = this.circ, out = [];
    if (k && k !== 'wire' && k !== 'erase') {
      var proto = TYCore.fromKey(k);
      if (TYCore.EDGE[proto.k] && (this.tray[k] || 0) > 0) {
        for (var n = 0; n < c.W * c.H; n++) { if (n % c.W < c.W - 1 && c.canEdge(n, n + 1)) out.push([n, n + 1]); if (n + c.W < c.W * c.H && c.canEdge(n, n + c.W)) out.push([n, n + c.W]); }
        if (out.length > 60) out = [];
      }
    }
    Draw.slots = out.length ? out : null;
  },
  /* ---------- goals & HUD ---------- */
  goalText: function (g) {
    var c = g.c ? this.circ.byId(g.c) : null, nm = c ? (KNAME[c.k] + (Draw.labels[g.c] && /\d/.test(g.c) ? ' ' + g.c : '')) : g.k ? (g.k === 'led' && g.col ? 'الليد ال' + LEDN[g.col] : KNAME[g.k]) : '';
    switch (g.t) {
      case 'lit': return g.n ? 'أضئ ' + toAr(g.n) + ' ' + (g.k === 'bulb' ? 'مصابيح' : 'ليدات') + (g.min >= 0.8 ? ' بسطوع كامل' : '') : 'أضئ ' + nm + (g.min >= 0.8 ? ' بسطوع كامل' : '');
      case 'dark': return 'أطفئ ' + nm;
      case 'bright': return 'إضاءة ' + nm + ' بين ' + toAr(Math.round(g.lo * 100)) + '% و' + toAr(Math.round(g.hi * 100)) + '%';
      case 'v': return 'الجهد عند ' + g.p + ' = ' + g.v + 'V';
      case 'i': return 'التيار في ' + (g.c || 'الأمّيتر') + ' = ' + +(g.i * 1000).toFixed(1) + 'mA';
      case 'dv': return 'جهد ' + g.p + ' = جهد ' + g.q;
      case 'dband': return 'بين ' + g.p + ' و' + g.q + ': ' + g.lo + '–' + g.hi + 'V';
      case 'band': return g.p + ' بين ' + g.lo + ' و' + g.hi + 'V';
      case 'avg': return 'متوسط ' + g.p + ' = ' + g.v + 'V';
      case 'swing': return g.p + ' يتأرجح بين 0 و5';
      case 'per': return 'دور ' + g.p + ' ≈ ' + g.v + ' ث';
      case 'match': return g.tol ? 'منحنى ' + g.p + ' يطابق الهدف' : g.p + ' يطابق الجدول';
      case 'mlit': return nm + ' يعمل في وقته';
    }
    return '';
  },
  goalVal: function (g, i) {
    var sim = this.sim, c;
    switch (g.t) {
      case 'v': case 'band': case 'avg': case 'swing': case 'match': return fmtV(sim.probeV(g.p));
      case 'dv': return fmtV(sim.probeV(g.p) - sim.probeV(g.q));
      case 'dband': return fmtV(sim.probeV(g.p) - sim.probeV(g.q));
      case 'i': c = TYCore.findPart(this.circ, g); return c ? fmtI(sim.st(c).I) : '—';
      case 'bright': c = TYCore.findPart(this.circ, g); return c ? toAr(Math.round(Math.min(9.99, sim.st(c).br) * 100)) + '%' : '—';
      case 'per': var v = this.J.perV && this.J.perV[i]; return v ? v.toFixed(1) + 's' : '—';
      case 'lit': c = TYCore.findPart(this.circ, g); return c && sim.st(c).burnt ? 'احترق!' : '';
    }
    return '';
  },
  paintGoals: function () {
    var L = this.L, self = this, h = '';
    if (this.mode === 'lab') { $('#gls').innerHTML = '<div class="gl"><span>' + (this.circ.parts.length ? 'مختبر حرّ: لا أهداف، جرّب ما تشاء' : 'ابدأ بمصدر: بطارية أو مصدر جهد مع أرضي') + '</span></div>' + this.labLightHTML(); $('#meter').classList.add('hide'); this.bindLabLight(); return; }
    $('#meter').classList.remove('hide');
    (L.goals || []).forEach(function (g, i) {
      h += '<div class="gl" data-g="' + i + '"><svg class="gi"><use href="#' + self.goalIcon(g) + '"/></svg><span>' + self.goalText(g) + '</span><span class="gv"></span><i class="bar"></i></div>';
    });
    if (L.tt) h += this.ttHTML();
    if (L.light) h += '<div class="gl" id="sunInd"><svg class="gi" viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="#ffd23f"/></svg><span id="sunT">نهار</span></div>';
    $('#gls').innerHTML = h;
  },
  labLightHTML: function () { return '<button class="gl" id="labSun" style="cursor:pointer"><svg class="gi" viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" fill="' + (this.labLight > 0.5 ? '#ffd23f' : '#a98bff') + '"/></svg><span>' + (this.labLight > 0.5 ? 'نهار' : 'ليل') + ' (المس للتبديل)</span></button>'; },
  bindLabLight: function () { var b = $('#labSun'), self = this; if (b) b.onclick = function () { self.labLight = self.labLight > 0.5 ? 0.02 : 1; self.sim.light = self.labLight; self.paintGoals(); Sound.click(); }; },
  goalIcon: function (g) { return { lit: 'i-hint', dark: 'i-hint', bright: 'i-hint', mlit: 'i-hint', v: 'i-scope', band: 'i-scope', avg: 'i-scope', swing: 'i-scope', match: 'i-scope', per: 'i-scope', dv: 'i-scope', dband: 'i-scope', i: 'c-ohm' }[g.t] || 'i-star'; },
  ttHTML: function () {
    var L = this.L, ins = L.ins || [], outs = typeof L.tt === 'string' ? { Q: L.tt } : L.tt, on = Object.keys(outs), n = ins.length, h = '<div class="tt" style="grid-template-columns:repeat(' + (n + on.length + 1) + ',auto)"><div class="h">';
    ins.forEach(function (x) { h += '<span>' + x + '</span>'; }); on.forEach(function (x) { h += '<span>' + x + '</span>'; }); h += '<span></span></div>';
    for (var r = 0; r < (1 << n); r++) {
      h += '<div data-r="' + r + '">'; for (var j = 0; j < n; j++) h += '<span>' + ((r >> (n - 1 - j)) & 1) + '</span>';
      on.forEach(function (x) { h += '<span class="o">' + outs[x][r] + '</span>'; }); h += '<span class="ck" data-ck="' + r + '"></span></div>';
    }
    return h + '</div>';
  },
  paintLegend: function () {
    $('#scLg').innerHTML = this.probes.map(function (p) { return '<span style="--c:' + p.col + '"><i></i>' + p.id + ' <b data-pv="' + p.id + '">0.00V</b></span>'; }).join('');
    $('#scope').classList.toggle('hide', !this.probes.length && this.mode !== 'lab');
  },
  hud: function () {
    var J = this.J, L = this.L, self = this, sim = this.sim;
    if (this.mode === 'lvl') {
      $$('#gls .gl[data-g]').forEach(function (el) {
        var i = +el.dataset.g, g = L.goals[i]; el.classList.toggle('ok', !!J.ok[i]); el.style.setProperty('--m', (J.m[i] || 0).toFixed(3));
        var v = self.goalVal(g, i); var gv = $('.gv', el); if (gv.textContent !== v) gv.textContent = v;
      });
      var m = J.meter || 0, hp = Math.min(1, J.hold / J.need);
      $('#mArc').style.strokeDashoffset = (182.2 * (1 - m)).toFixed(1); $('#hArc').style.strokeDashoffset = (138.2 * (1 - hp)).toFixed(1);
      $('#mPct').textContent = toAr(Math.round(m * 100)) + '%';
      $('#mHold').textContent = J.hold > 0 ? 'ثبّت ' + toAr(Math.max(0, Math.ceil(J.need - J.hold))) + ' ث' : sim.short ? 'تماس!' : sim.over ? 'تصارع!' : 'الهدف';
      $('#meter').classList.toggle('full', m >= 1);
      if (L.tt) this.ttTick();
      if (L.light) { var day = sim.curLight > 0.5; $('#sunT').textContent = day ? 'نهار' : 'ليل'; $('#sunInd circle').setAttribute('fill', day ? '#ffd23f' : '#a98bff'); }
    }
    this.probes.forEach(function (p) { var e = $('[data-pv="' + p.id + '"]'); if (e) e.textContent = fmtV(sim.probeV(p.id)); });
    if (this.sel) this.paintReadings();
  },
  ttTick: function () {
    var L = this.L, ins = L.ins || [], ref = this.ref, r = 0, n = ins.length;
    ins.forEach(function (id, j) { var c = ref.c.byId(id); if (c && ref.st(c).src) r |= 1 << (n - 1 - j); });
    var allOk = this.J.ok.every(Boolean) && this.sim.t - this.sim.lastEdge > 0.25;
    if (allOk) this.ttSeen[r] = 1;
    $$('#gls .tt [data-r]').forEach(function (row) { row.classList.toggle('on', +row.dataset.r === r); });
    var seen = this.ttSeen; $$('#gls .tt [data-ck]').forEach(function (e) { var v = seen[+e.dataset.ck] ? '✓' : ''; if (e.textContent !== v) e.textContent = v; });
  },
  /* ---------- the info strip ---------- */
  paintInfo: function () {
    var c = this.sel, el = $('#info');
    if (!c || this.circ.parts.indexOf(c) < 0) { el.classList.remove('on'); this.sel = null; Draw.sel = null; this.fitInfo(); return; }
    var acts = '', own = c.own, st = this.sim.st(c);
    if (c.k === 'sw' && !c.auto) acts += '<button class="pri" data-a="tog">' + (c.on ? 'افتح المفتاح' : 'أغلق المفتاح') + '</button>';
    if (own && TYCore.DIRECTED[c.k]) acts += '<button data-a="flip"><svg class="ico"><use href="#i-flip"/></svg>اقلب</button>';
    if (st.burnt && !own) acts += '<button class="pri" data-a="fix"><svg class="ico"><use href="#i-wrench"/></svg>استبدل</button>';
    if (own || c.pre) acts += '<button class="dan" data-a="del"><svg class="ico"><use href="#i-trash"/></svg>احذف</button>';
    var slider = '';
    if (c.k === 'pot' && !c.lock) slider = this.sliderHTML('pot', c);
    else if (this.mode === 'lab' && own) {
      if (c.k === 'res') slider = this.sliderHTML('res', c);
      else if (c.k === 'cap') slider = this.sliderHTML('cap', c);
      else if (c.k === 'led') acts += '<button data-a="col">اللون: ' + LEDN[c.col || 'red'] + '</button>';
      else if (c.k === 'bat' || c.k === 'vcc') slider = this.sliderHTML('volt', c);
      else if (c.k === 'clk' || c.k === 'sq') slider = this.sliderHTML('per', c);
      else if (TYCore.GATE[c.k]) acts += '<button data-a="gate">غيّر النوع</button>';
      else if (c.k === 'inp') acts += '<button class="pri" data-a="itog">' + (c.on ? 'اجعله 0' : 'اجعله 1') + '</button>';
    }
    el.innerHTML = '<div class="it"><b>' + partTitle(c) + '</b><button class="x" data-a="close" aria-label="إغلاق"><svg class="ico"><use href="#i-x"/></svg></button></div>' +
      '<div class="id">' + (KDESC[c.k] || '') + (st.burnt ? ' <b style="color:#ff8a8a">احترقت! التيار أو الجهد كان أكبر مما تحتمل.</b>' : '') + '</div><div class="ir" id="infoR"></div>' + slider + (acts ? '<div class="ia">' + acts + '</div>' : '');
    el.classList.add('on'); this.paintReadings(); this.fitInfo();
    var self = this;
    $$('[data-a]', el).forEach(function (b) { b.onclick = function () { self.infoAct(b.dataset.a, c); }; });
    var sl = $('input[type=range]', el); if (sl) sl.oninput = function () { self.sliderSet(sl.dataset.kind, c, +sl.value); };
  },
  sliderHTML: function (kind, c) {
    var v = 0, max = 100, txt = '';
    if (kind === 'pot') { var mx = c.max || 10000, mn = c.min || 0; v = Math.round(Math.sqrt(((c.r == null ? 5000 : c.r) - mn) / (mx - mn)) * 1000); max = 1000; txt = TYCore.fmtR(c.r == null ? 5000 : c.r) + 'Ω'; }
    if (kind === 'res') { v = Math.max(0, RVALS.indexOf(c.r)); max = RVALS.length - 1; txt = TYCore.fmtR(c.r) + 'Ω'; }
    if (kind === 'cap') { v = Math.max(0, CVALS.indexOf(c.c)); max = CVALS.length - 1; txt = TYCore.fmtC(c.c) + 'µF'; }
    if (kind === 'volt') { v = c.v || 5; max = 12; txt = (c.v || 5) + 'V'; }
    if (kind === 'per') { var ps = [0.1, 0.2, 0.5, 1, 2, 4]; v = Math.max(0, ps.indexOf(c.p || 1)); max = 5; txt = (c.p || 1) + 's'; }
    return '<div class="slider"><input type="range" min="' + (kind === 'volt' ? 1 : 0) + '" max="' + max + '" step="1" value="' + v + '" data-kind="' + kind + '"><span class="mono" id="slV">' + txt + '</span></div>';
  },
  sliderSet: function (kind, c, v) {
    var txt = '';
    if (kind === 'pot') { var mx = c.max || 10000, mn = c.min || 0, q = v / 1000, r = mn + (mx - mn) * q * q; r = r > 100 ? Math.round(r / 10) * 10 : Math.round(r); c.r = r; txt = TYCore.fmtR(r) + 'Ω'; this.potMoved = true; }
    else {
      if (kind === 'res') { c.r = RVALS[v]; txt = TYCore.fmtR(c.r) + 'Ω'; }
      if (kind === 'cap') { c.c = CVALS[v]; txt = TYCore.fmtC(c.c) + 'µF'; }
      if (kind === 'volt') { c.v = v; txt = v + 'V'; }
      if (kind === 'per') { c.p = [0.1, 0.2, 0.5, 1, 2, 4][v]; txt = c.p + 's'; }
      if (this.mode === 'lab') { this.circ.ver++; store.set('lab', { w: this.circ.W, h: this.circ.H, uid: this.circ.uid, parts: this.circ.parts }); }
    }
    $('#slV').textContent = txt; $('.it b', $('#info')).textContent = partTitle(c);
    Sound.tone(300 + v % 40 * 20, 0.02, 'square', 0.02);
  },
  infoAct: function (a, c) {
    if (a === 'close') { this.select(null); return; }
    if (a === 'tog') { c.on = c.on ? 0 : 1; Sound.sw(c.on); this.paintInfo(); Tutor.event('toggle', c); return; }
    if (a === 'itog') { c.on = c.on ? 0 : 1; Sound.sw(c.on); this.paintInfo(); return; }
    if (a === 'flip') { this.flip(c); return; }
    if (a === 'del') { this.snap(); this.removePart(c); Sound.remove(); this.edited(); return; }
    if (a === 'fix') { var st = this.sim.st(c); st.burnt = 0; st.bt = 0; Sound.place(); this.paintInfo(); toast('استُبدلت القطعة — أصلح سبب الاحتراق أولاً!'); return; }
    if (a === 'col') { var cols = ['red', 'yellow', 'green', 'blue', 'white']; c.col = cols[(cols.indexOf(c.col || 'red') + 1) % cols.length]; this.edited(); return; }
    if (a === 'gate') { var gs = ['and', 'or', 'xor', 'nand', 'nor', 'xnor']; c.k = gs[(gs.indexOf(c.k) + 1) % gs.length]; this.edited(); return; }
  },
  paintReadings: function () {
    var c = this.sel, st = this.sim.st(c), r = [], el = $('#infoR'); if (!el) return;
    if (TYCore.EDGE[c.k]) {
      if (c.k !== 'wire') r.push('V ' + fmtV(st.Vd));
      r.push('I ' + fmtI(st.I));
      if (c.k === 'bulb' || c.k === 'res' || c.k === 'led' || c.k === 'motor') r.push('P ' + (st.P * 1000).toFixed(st.P < 0.1 ? 1 : 0) + 'mW');
      if (c.k === 'bulb' || c.k === 'led') r.push('☀ ' + Math.round(Math.min(9.99, st.br) * 100) + '%');
      if (c.k === 'cap') r.push('Q ' + fmtV(st.vc));
      if (c.k === 'ldr') r.push('R ' + TYCore.fmtR(this.sim.ldrR()) + 'Ω');
      if (c.k === 'not' || c.k === 'tff') r.push('OUT ' + st.out);
    } else if (TYCore.GATE[c.k]) { r.push('A ' + (st.ia ? 1 : 0)); r.push('B ' + (st.ib ? 1 : 0)); r.push('OUT ' + st.out); }
    else r.push('V ' + fmtV(this.sim.V[c.a]));
    var h = r.map(function (x) { return '<span>' + x + '</span>'; }).join('');
    if (el.innerHTML !== h) el.innerHTML = h;
  },
  /* ---------- the loop ---------- */
  step: function (dt) {
    if (!this.sim) return;
    this.acc += Math.min(0.1, dt);
    var n = 0;
    while (this.acc >= 1 / 60 && n < 4) {
      this.acc -= 1 / 60; n++;
      if (this.ref) { // the reference follows the player's hands on the board's own switches and inputs
        var self = this; this.circ.parts.forEach(function (p) { if (p.fixed && (p.k === 'sw' || p.k === 'btn' || p.k === 'inp') && !p.auto && !p.p && !p.seq) { var q = self.ref.c.byId(p.id); if (q) q.on = p.on; } });
        this.ref.step();
      }
      this.sim.step();
      if (this.mode === 'lvl' && !this.solved) this.J.step();
    }
    if (this.mode === 'lvl') Prog.time = (Prog.time || 0) + dt;
    this.events();
    Draw.night += ((this.sim.curLight != null && this.sim.curLight < 0.5 ? 1 : 0) - Draw.night) * Math.min(1, dt * 3);
    this.uiT += dt; if (this.uiT > 0.08) { this.uiT = 0; this.hud(); }
    // the hum follows what glows
    var lit = 0; this.circ.parts.forEach(function (p) { if (p.k === 'bulb' || p.k === 'led' || p.k === 'motor') lit += Math.min(1, Game.sim.st(p).br); }); Sound.hum(lit);
    if (this.mode === 'lvl' && !this.solved && this.J.done) this.win();
  },
  events: function () {
    var sim = this.sim, J = this.J, self = this;
    // shorts and fights between outputs
    if (sim.short && !this.shortPrev) { var p = Draw.bbox(sim.short); Draw.sparks(p[0] + p[2] / 2, p[1] + p[3] / 2, 26); Draw.shake = 9; Sound.spark(); Game.trouble = 1; Prog.shorts = (Prog.shorts || 0) + 1; toast('⚡ تماس كهربائي! سلك يصل طرفي المصدر مباشرة فيمرّ تيار هائل بلا فائدة.', 3200); }
    if (sim.short && Math.random() < 0.08) { var p2 = Draw.bbox(sim.short); Draw.sparks(p2[0] + p2[2] / 2, p2[1] + p2[3] / 2, 5); }
    this.shortPrev = sim.short;
    if (sim.over && !this.overPrev) { Sound.bad(); toast('مخرجان منطقيان موصولان معاً يتصارعان: أحدهما يدفع 5 فولت والآخر 0.', 3200); }
    this.overPrev = sim.over;
    this.circ.parts.forEach(function (c) {
      if (!(c.k === 'bulb' || c.k === 'led' || c.k === 'diode')) return;
      var b = sim.st(c).burnt;
      if (b && !self.burnPrev[c.id]) {
        var bb = Draw.bbox(c); Draw.smoke(bb[0] + bb[2] / 2, bb[1] + bb[3] / 2, 9); Draw.sparks(bb[0] + bb[2] / 2, bb[1] + bb[3] / 2, 14, '#ffb43c'); Draw.shake = 6; Sound.burn(); Game.trouble = 1; Prog.burns = (Prog.burns || 0) + 1;
        toast(c.k === 'led' ? '💥 احترق الليد! التيار تجاوز 40 مللي أمبير — ضع مقاومة في طريقه.' : c.k === 'bulb' ? '💥 احترق المصباح! الجهد عليه أكبر مما صُنع له.' : '💥 احترق الثنائي من تيار هائل.', 3400);
        if (self.sel === c) self.paintInfo();
      }
      self.burnPrev[c.id] = b;
    });
    if (this.mode !== 'lvl' || this.solved) return;
    (this.L.goals || []).forEach(function (g, i) {
      if (J.ok[i] && !self.okPrev[i] && sim.t > 0.3) { Sound.goalOk(i); var c = TYCore.findPart(self.circ, g) || (g.p && self.circ.byId(g.p)); if (c) { var bb = Draw.bbox(c); Draw.ring(bb[0] + bb[2] / 2, bb[1] + bb[3] / 2); } }
      self.okPrev[i] = J.ok[i];
    });
    var ht = Math.floor(J.hold); if (ht > this.holdTick) Sound.tick(ht); this.holdTick = ht;
  },
  /* ---------- hints ---------- */
  hint: function () {
    if (this.mode !== 'lvl' || this.solved) return;
    if (hintsLeft() <= 0) { toast('لا تلميحات متبقية — اجمع النجوم لتحصل على المزيد (تلميح لكل ٤ نجوم)'); Sound.bad(); return; }
    var B = this.B, c = this.circ, self = this;
    // 1. parts the answer removes
    for (var d = 0; d < (B.del || []).length; d++) { var pd = c.byId(B.del[d]); if (pd) { this.useHint(); this.snap(); this.removePart(pd); this.edited(); toast('هذا السلك كان يصنع التماس — أزلته لك'); return; } }
    // 2. the next missing piece of the answer
    for (var i = 0; i < B.sol.length; i++) {
      var s = B.sol[i];
      if (this.hasPart(s)) continue;
      var key = TYCore.trayKey(s);
      // whatever sits in its place goes back first
      var blocker = TYCore.EDGE[s.k] ? c.edgeAt(s.a, s.b) : null;
      this.useHint(); this.snap();
      if (blocker && (blocker.own || blocker.pre)) this.removePart(blocker);
      if (TYCore.GATE[s.k]) { var self2 = this; c.parts.filter(function (p) { return p.own && (TYCore.GATE[p.k] ? Math.abs(p.x - s.x) < 2 && Math.abs(p.y - s.y) < 3 : TYCore.EDGE[p.k] && (self2.inFoot(p.a, s) || self2.inFoot(p.b, s))); }).forEach(function (p) { if (!(p.k === 'wire' && (self2.isPin(p.a, s) || self2.isPin(p.b, s)) && !(self2.inFoot(p.a, s) && !self2.isPin(p.a, s)) && !(self2.inFoot(p.b, s) && !self2.isPin(p.b, s)))) self2.removePart(p); }); }
      if (key !== 'wire' && s.k !== 'wire' && (this.tray[key] || 0) <= 0) { var mis = c.parts.filter(function (p) { return p.own && TYCore.trayKey(p) === key && !self.matchesSol(p); })[0]; if (mis) this.removePart(mis); }
      if (s.k !== 'wire' && (this.tray[key] || 0) <= 0) { toast('لم أجد قطعة متاحة — جرّب «من جديد»'); this.undoS.pop(); return; }
      var np = Object.assign({}, s); delete np.id;
      if (TYCore.EDGE[s.k] ? !c.canEdge(s.a, s.b) : TYCore.GATE[s.k] ? !c.canGate(s.x, s.y) : !c.canNode(s.a)) { toast('أزل القطع التي تسدّ الطريق ثم جرّب التلميح مجدداً'); this.undoS.pop(); return; }
      var placed = this.addPart(np); placed.hinted = 1;
      Draw.ghost = null; Sound.hint(); this.select(placed); this.edited();
      toast('ضعتُ لك: ' + keyName(TYCore.trayKey(placed)) + (TYCore.DIRECTED[s.k] ? ' — لاحظ اتجاهه' : ''));
      return;
    }
    // 3. taps and slider moves
    var acts = this.L.act || [];
    for (var a = 0; a < acts.length; a++) {
      var t = acts[a].split(' '), p = c.byId(t[1]); if (!p) continue;
      if (t[0] === 'on' && !p.on) { this.useHint(); this.select(p); toast(p.k === 'btn' ? 'اضغط الزر ' + t[1] : 'أغلق المفتاح ' + t[1] + ' — المسه'); Sound.hint(); return; }
      if (t[0] === 'set' && Math.abs((p.r || 0) - TYCore.num(t[2])) > TYCore.num(t[2]) * 0.03) { this.useHint(); p.r = TYCore.num(t[2]); this.select(p); toast('ضبطتُ ' + t[1] + ' على ' + TYCore.fmtR(p.r) + 'Ω — هذه القيمة تعطي الهدف'); Sound.hint(); return; }
    }
    toast('الدارة مطابقة للحل! انتظر حتى يثبت العدّاد، أو أعد ترتيب ما وضعته.');
  },
  /* ---------- visible step-by-step hints ---------- */
  nextStep: function () {
    var B = this.B, c = this.circ, self = this, E = TYCore.EDGE, D = TYCore.DIRECTED;
    for (var d = 0; d < (B.del || []).length; d++) { var pd = c.byId(B.del[d]); if (pd) return { t: 'del', part: pd, say: (pd.k === 'wire' ? 'هذا السلك المضيء يصنع طريقاً مختصراً يتجاوز بقية الدارة.' : 'هذه القطعة المضيئة تفسد الدارة.') + ' المسها ثم اضغط «احذف».' }; }
    for (var i = 0; i < B.sol.length; i++) {
      var s = B.sol[i]; if (this.hasPart(s)) continue;
      var key = TYCore.trayKey(s), name = keyName(key), why = KDESC[s.k] || '';
      if (E[s.k]) {
        var e = c.edgeAt(s.a, s.b);
        if (e && e.k === s.k && D[s.k] && e.a !== s.a && TYCore.trayKey(e) === key) return { t: 'flip', part: e, say: '«' + name + '» في مكانه الصحيح لكنه مقلوب. المسه ثم اضغط «اقلب».', why: why };
        if (e && (e.own || e.pre)) return { t: 'swap', part: e, sol: s, say: 'في هذا المكان «' + keyName(TYCore.trayKey(e)) + '» والمطلوب «' + name + '». احذف الموجود وضع «' + name + '» مكانه.', why: why };
      }
      if (key !== 'wire' && (this.tray[key] || 0) <= 0) {
        var mis = c.parts.filter(function (p) { return p.own && TYCore.trayKey(p) === key && !self.matchesSol(p); })[0];
        if (mis) return { t: 'move', part: mis, sol: s, say: 'وضعت «' + name + '» في مكان غير مناسب. احذفه من هنا وضعه في المكان المضيء.', why: why };
      }
      var say = s.k === 'wire' ? 'مدّ سلكاً بين النقطتين المضيئتين: اسحب إصبعك من واحدة إلى الأخرى.'
        : E[s.k] ? 'اختر «' + name + '» من الصندوق، ثم المس الفراغ المضيء بين النقطتين لتضعه.' + (D[s.k] ? ' انتبه لاتجاهه كما في الصورة المضيئة.' : '')
        : TYCore.GATE[s.k] ? 'اختر «' + name + '» من الصندوق وضعها في المكان المضيء: المدخلان على اليسار والمخرج على اليمين.'
        : 'ضع «' + name + '» على النقطة المضيئة.';
      return { t: 'place', sol: s, key: key, say: say, why: why };
    }
    var acts = this.L.act || [];
    for (var a = 0; a < acts.length; a++) {
      var t = acts[a].split(' '), p = c.byId(t[1]); if (!p) continue;
      if (t[0] === 'on' && !p.on) return { t: 'act', part: p, say: p.k === 'btn' ? 'اضغط الزر ' + t[1] + ' واستمر بالضغط.' : 'كل القطع في مكانها. المس المفتاح ' + t[1] + ' لتغلقه.' };
      if (t[0] === 'set' && Math.abs((p.r || 0) - TYCore.num(t[2])) > TYCore.num(t[2]) * 0.03) return { t: 'set', part: p, say: 'المس ' + t[1] + ' وحرّك المنزلق حتى ' + TYCore.fmtR(TYCore.num(t[2])) + 'Ω تقريباً.', why: KDESC[p.k] };
    }
    if (!this.J.ok.every(Boolean)) {
      var ex = c.parts.filter(function (p) { return p.own && !self.matchesSol(p); })[0];
      if (ex) return { t: 'extra', part: ex, say: 'كل قطع الحل في مكانها، لكن هذه القطعة زائدة وقد تفسد النتيجة. جرّب حذفها.' };
    }
    return { t: 'done', say: 'الدارة صحيحة! انتظر قليلاً حتى يمتلئ العدّاد ويثبت.' };
  },
  hintCount: function () {
    var B = this.B, n = (B.del || []).length + B.sol.length + (this.L.act || []).length, left = 0, c = this.circ, self = this;
    (B.del || []).forEach(function (id) { if (c.byId(id)) left++; });
    B.sol.forEach(function (s) { if (!self.hasPart(s)) left++; });
    (this.L.act || []).forEach(function (a) { var t = a.split(' '), p = c.byId(t[1]); if (p && t[0] === 'on' && !p.on) left++; if (p && t[0] === 'set' && Math.abs((p.r || 0) - TYCore.num(t[2])) > TYCore.num(t[2]) * 0.03) left++; });
    return [Math.min(n, n - left + 1), n];
  },
  hintSig: function (st) { return st.t + ':' + (st.part ? st.part.id : '') + ':' + (st.sol ? TYCore.trayKey(st.sol) + st.sol.a + '-' + st.sol.b : ''); },
  showHint: function (quiet) {
    if (this.mode !== 'lvl' || this.solved) return;
    var st = this.hs = this.nextStep(), self = this; this.hintOn = true; this.hsig = this.hintSig(st);
    $('#hT').textContent = st.say; $('#hW').textContent = st.why || '';
    var k = this.hintCount(); $('#hStep').textContent = st.t === 'done' ? '' : '· الخطوة ' + toAr(k[0]) + ' من ' + toAr(k[1]);
    Draw.ghost = st.sol ? Object.assign({}, st.sol, { own: 1, id: 'ghost' }) : null;
    if (st.t === 'place' && st.key !== 'wire' && (this.tray[st.key] || 0) > 0 && this.tool !== st.key) { this.tool = st.key; this.paintTray(); }
    if (st.part) this.select(st.part); else if (this.sel) this.select(null);
    var lbl = { place: 'ضعها لي', swap: 'بدّلها لي', move: 'انقلها لي', del: 'احذفها لي', extra: 'احذفها لي', flip: 'اقلبه لي', act: 'افعلها لي', set: 'اضبطه لي' }[st.t];
    var left = hintsLeft(), btn = $('#hDo');
    btn.classList.toggle('hide', !lbl || (st.t === 'act' && st.part.k === 'btn'));
    btn.disabled = left <= 0;
    btn.firstChild.textContent = left <= 0 ? 'نفدت التلميحات ' : lbl + ' ';
    $('#gHintN').textContent = toAr(Math.max(0, left));
    $('#hN').classList.toggle('hide', btn.classList.contains('hide'));
    $('#hCard').classList.add('on'); $('#gTip').classList.add('off');
    var at = st.sol ? function () { return TYCore.GATE[st.sol.k] ? Tutor.node(st.sol.x + 0.5, st.sol.y + 1) : Tutor.part(st.sol); } : st.part ? function () { return Tutor.part(st.part); } : null;
    if (at && !quiet) Tutor.point(at);
    if (!quiet) { Sound.hint(); }
    setTimeout(function () { self.layout(); }, 20);
  },
  closeHint: function () {
    this.hintOn = false; $('#hCard').classList.remove('on'); Draw.ghost = null;
    if (Tutor.kind === '__hint') Tutor.stop();
    var self = this; setTimeout(function () { self.layout(); }, 20);
  },
  doHint: function () {
    var st = this.hs, self = this; if (!st || hintsLeft() <= 0) return;
    if (st.t === 'flip') { this.useHint(); this.flip(st.part); }
    else if (st.t === 'act') { this.useHint(); st.part.on = 1; Sound.sw(1); this.select(st.part); }
    else if (st.t === 'extra') { this.useHint(); this.snap(); this.removePart(st.part); this.edited(); }
    else this.hint();
    setTimeout(function () { if (self.hintOn && !self.solved) self.showHint(true); }, 250);
  },
  hintTick: function () {
    if (this.mode !== 'lvl' || this.solved) return;
    var now = performance.now();
    if (this.hintOn && now - (this.hT || 0) > 400) { this.hT = now; var st = this.nextStep(); if (this.hintSig(st) !== this.hsig) this.showHint(false); }
    var idle = now - (this.lastEdit || now) > 30000;
    $('#gHint').classList.toggle('pulse', !this.hintOn && (idle || !!this.trouble));
  },
  inFoot: function (n, g) { var W = this.circ.W, x = n % W, y = (n / W) | 0; return x >= g.x && x <= g.x + 1 && y >= g.y && y <= g.y + 2; },
  isPin: function (n, g) { return n === g.a || n === g.b || n === g.c; },
  useHint: function () { this.hintsUsed++; Prog.hints = (Prog.hints || 0) + 1; saveProg(); $('#gHintN').textContent = toAr(hintsLeft()); vibrate(15); },
  hasPart: function (s) {
    var c = this.circ;
    if (TYCore.EDGE[s.k]) { var e = c.edgeAt(s.a, s.b); if (!e || e.k !== s.k) return false; if (TYCore.DIRECTED[s.k] && e.a !== s.a) return false; return TYCore.trayKey(e) === TYCore.trayKey(s); }
    if (TYCore.GATE[s.k]) return c.parts.some(function (p) { return p.k === s.k && p.x === s.x && p.y === s.y; });
    return c.parts.some(function (p) { return p.k === s.k && p.a === s.a; });
  },
  matchesSol: function (p) { return this.B.sol.some(function (s) { return TYCore.trayKey(s) === TYCore.trayKey(p) && (TYCore.GATE[s.k] ? s.x === p.x && s.y === p.y : s.a === p.a && s.b === p.b); }); },
  /* ---------- winning ---------- */
  win: function () {
    this.solved = true; Tutor.finish(); Tutor.stop(); this.closeHint();
    var L = this.L, cost = 0; this.circ.parts.forEach(function (p) { if (p.own) cost += TYCore.COST[p.k] || 1; });
    var par = this.B.par, stars = cost <= par ? 3 : cost <= Math.ceil(par * 1.5) + 2 ? 2 : 1;
    if (this.hintsUsed) stars = Math.min(stars, this.hintsUsed > 1 ? 1 : 2);
    var prev = Prog.s[L.id] || 0, first = !prev;
    Prog.s[L.id] = Math.max(prev, stars); Prog.c[L.id] = Prog.c[L.id] == null ? cost : Math.min(Prog.c[L.id], cost); saveProg();
    Sound.win(); vibrate([20, 40, 20, 40, 70]);
    var w = Draw.w, h = Draw.h; for (var i = 0; i < 4; i++) setTimeout(function () { Draw.sparks(w * (0.2 + Math.random() * 0.6), h * (0.25 + Math.random() * 0.4), 22, Math.random() < 0.5 ? '#4ff0ff' : '#ffd23f'); }, i * 160);
    var self = this;
    setTimeout(function () {
      var sh = ''; for (var k = 0; k < 3; k++) sh += '<svg class="' + (k < stars ? '' : 'off') + '"><use href="#i-star"/></svg>';
      $('#wStars').innerHTML = sh;
      $$('#wStars svg').forEach(function (s, k) { if (k < stars) setTimeout(function () { s.classList.add('on'); Sound.star(k); }, 250 + k * 260); });
      $('#wT').textContent = L.final ? 'أنهيت المختبر كله!' : stars === 3 ? 'دارة مثالية!' : stars === 2 ? 'أحسنت!' : 'نجحت!';
      $('#wSub').textContent = L.final ? 'من أول شرارة إلى منارة تعمل وحدها — صرت تفكّر كمهندس إلكترونيات.' : (par ? (cost <= par ? 'استخدمت أقل كلفة ممكنة.' : 'جرّب حلاً أبسط بقطع أقل لتنال ٣ نجوم.') : 'فهمت كيف تعمل هذه الدارة.') + (self.hintsUsed ? ' (استخدمت ' + toAr(self.hintsUsed) + ' تلميح)' : '');
      $('#wRow').innerHTML = (par ? '<span class="chip">الكلفة <b>' + toAr(cost) + '</b></span><span class="chip">الأفضل <b>' + toAr(par) + '</b></span>' : '') + '<span class="chip">الزمن <b>' + toAr(Math.max(1, Math.round((Date.now() - self.t0) / 1000))) + '</b> ث</span>';
      $('#wLearn').innerHTML = '<b>ما تعلّمته:</b> ' + L.tip;
      var nx = self.idx + 1; $('#wNext').classList.toggle('hide', nx >= LV.length);
      openSheet('win');
      if (first && LV[nx] && LV[nx].ch !== L.ch) setTimeout(function () { toast('فُتح فصل جديد: ' + CH[LV[nx].ch - 1].name + ' ✦', 3000); }, 1400);
    }, 650);
  },
  /* ---------- frame ---------- */
  frame: function (dt) {
    if (UI.cur !== 'game') return;
    this.step(dt); this.hintTick();
    Draw.frame(dt);
    var tg = [];
    if (this.mode === 'lvl') (this.L.goals || []).forEach(function (g) {
      var p = Game.probes.filter(function (x) { return x.id === g.p; })[0], col = p ? p.col : '#ffd23f';
      if (g.t === 'v' || g.t === 'avg') tg.push({ band: [g.v - g.tol, g.v + g.tol], col: col });
      else if (g.t === 'band') tg.push({ band: [g.lo, g.hi], col: col });
      else if (g.t === 'match') tg.push({ ref: 1, id: g.p, col: col });
    });
    if (!this.scopeMini && this.probes.length) Scope.frame(this.sim, this.ref, this.probes, tg);
  }
};

/* ---------- boot ---------- */
(function boot() {
  BG.init(); Draw.init($('#cv')); Scope.init($('#sc')); Game.bindInput();
  var go = function (id) { Sound.init(); Sound.tap(); showScreen(id); BG.dim = 1; };
  $('#hPlay').onclick = function () { Sound.init(); Sound.tap(); Game.start(nextIdx()); };
  $('#hMap').onclick = function () { go('map'); };
  $('#hLab').onclick = function () { Sound.init(); Sound.tap(); Game.lab(); };
  $('#hHelp').onclick = function () { Sound.init(); UI.guide(); };
  $('#hSet').onclick = function () { Sound.init(); UI.settings(); };
  $('#hStats').onclick = function () { Sound.init(); UI.stats(); };
  $$('[data-go]').forEach(function (b) { b.onclick = function () { go(b.dataset.go); }; });
  $$('[data-close]').forEach(function (b) { b.onclick = function () { closeSheets(); }; });
  $$('.sheet').forEach(function (s) { s.addEventListener('click', function (e) { if (e.target === s && s.id !== 'win') closeSheets(); }); });
  $$('[data-set]').forEach(function (b) { b.onclick = function () { var k = b.dataset.set; Settings[k] = !Settings[k]; saveSettings(); b.classList.toggle('on', Settings[k]); Sound.click(); if (k === 'snd' && Settings.snd) Sound.init(); if (UI.cur === 'map') UI.paintMap(); }; });
  $('#sTut').onclick = function () { store.del('tut'); Tutor.done = {}; toast('سيظهر الدرس التعليمي من جديد'); };
  $('#sWipe').onclick = function () { if (!confirm('هل تريد مسح كل التقدّم؟')) return; Prog = { s: {}, c: {}, hints: 0, burns: 0, shorts: 0, time: 0, wires: 0, parts: 0 }; saveProg(); store.del('tut'); store.del('lab'); Tutor.done = {}; closeSheets(); showScreen('home'); toast('مُسح التقدّم'); };
  $('#gBack').onclick = function () { Sound.tap(); Tutor.stop(); Sound.hum(0); showScreen(Game.mode === 'lab' ? 'home' : 'map'); BG.dim = 1; };
  $('#gUndo').onclick = function () { Game.undo(); };
  $('#gReset').onclick = function () { Sound.tap(); Game.resetLevel(); };
  $('#gHint').onclick = function () { Sound.init(); Game.showHint(); };
  $('#hX').onclick = function () { Sound.tap(); Game.closeHint(); };
  $('#hDo').onclick = function () { Sound.init(); Game.doHint(); };
  $('#hIdea').onclick = function () { Sound.tap(); $('#gLesson').click(); };
  $('#gLesson').onclick = function () { Sound.tap(); UI.lesson(Game.L.ch, Game.L); };
  $('#gTipX').onclick = function () { $('#gTip').classList.add('off'); setTimeout(function () { Game.layout(); }, 320); };
  $('#scTg').onclick = function () { Game.scopeMini = !Game.scopeMini; $('#scope').classList.toggle('mini', Game.scopeMini); setTimeout(function () { Game.layout(); }, 30); };
  $('#wNext').onclick = function () { closeSheets(); Game.start(Game.idx + 1); };
  $('#wAgain').onclick = function () { closeSheets(); Game.start(Game.idx); };
  $('#wMap').onclick = function () { closeSheets(); showScreen('map'); BG.dim = 1; };
  addEventListener('resize', function () { BG.resize(); if (UI.cur === 'game') Game.layout(); });
  $('#gHintN').textContent = toAr(hintsLeft());
  var last = 0;
  var loop = function (ts) {
    var dt = last ? Math.min(0.1, (ts - last) / 1000) : 0.016; last = ts;
    BG.frame(dt); Game.frame(dt); Tutor.frame();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  var ready = function () { $('#boot').classList.add('off'); showScreen('home'); };
  if (document.fonts && document.fonts.ready) Promise.race([document.fonts.ready, new Promise(function (r) { setTimeout(r, 1800); })]).then(function () { setTimeout(ready, 500); });
  else setTimeout(ready, 700);
  if (/[?&]dbg=1/.test(location.search)) Object.assign(window, { Game: Game, Draw: Draw, TYCore: TYCore, LEVELS: LEVELS, CHAPTERS: CHAPTERS, Prog: Prog, Settings: Settings, Tutor: Tutor, UI: UI, Scope: Scope });
  document.addEventListener('visibilitychange', function () { if (document.hidden) Sound.hum(0); });
})();
