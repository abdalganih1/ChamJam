// ===== interactive guided tutorial (first two levels) =====
const Tutor = (function () {
  const T = { on: false };
  let steps = [], k = 0, t = 0, hand = null;
  const comp = (pred) => Game.C && Game.C.comps.find(pred);
  const inG = () => comp(g => g.t === 'IN'), outG = () => comp(g => g.t === 'OUT'), gate = () => comp(g => g.t !== 'IN' && g.t !== 'OUT');
  const rectOf = id => { const r = $(id).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const S1 = [
    { txt: 'أهلاً! أنا <b>بِتّو</b> 🤖. هذه لوحة الدارة: على اليسار <b>مفتاح</b>، وعلى اليمين <b>مصباح الشارع</b>. هيا نضيئه!', next: 1, bub: 'top' },
    { txt: 'المس <b>المفتاح</b> لتشغيله.', wait: 'toggle', point: () => { const g = inG(); return g && Board.compScreen(g); }, bub: 'top' },
    { txt: 'المفتاح صار <b class="on1">١</b>… لكن المصباح لم يضئ لأنه غير موصول! <b>اسحب</b> من النقطة المضيئة بجانب المفتاح إلى النقطة بجانب المصباح.', wait: 'connect', drag: () => { const a = inG(), b = outG(); return a && b && [Board.pinScreen(a, 'out', 0), Board.pinScreen(b, 'in', 0)]; }, bub: 'top' },
    { txt: 'رائع! الآن <b>بدّل المفتاح</b> عدّة مرات وراقب الإشارة تسري في السلك ⚡', wait: 'toggle', point: () => { const g = inG(); return g && Board.compScreen(g); }, bub: 'top' },
    { txt: 'هنا <b>جدول الحقيقة</b>: كل الحالات التي يجب أن تنجح فيها دارتك. النقطة الخضراء تعني أن هذا السطر يعمل الآن.', next: 1, point: () => rectOf(innerWidth >= 900 ? 'ttB' : 'ttBtn'), bub: 'mid' },
    { txt: 'رائع! الدارة تُختبر وحدها في كل الحالات…', wait: 'win', bub: 'mid' }
  ];
  const S2 = [
    { txt: 'نحتاج <b>بوابة</b>! اسحب بوابة <b>«ليس»</b> من الصندوق إلى وسط اللوحة (أو المسها مرة واحدة).', wait: 'place', point: () => { const el = document.querySelector('.pt'); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, bub: 'top' },
    { txt: 'وصّل <b>حسّاس الشمس</b> بمدخل البوابة (النقطة على يسارها).', wait: 'connect', cond: d => d.dst.t !== 'OUT', drag: () => { const a = inG(), b = gate(); return a && b && [Board.pinScreen(a, 'out', 0), Board.pinScreen(b, 'in', 0)]; }, bub: 'top' },
    { txt: 'ثم وصّل <b>مخرج البوابة</b> (يمينها) بالمصباح.', wait: 'connect', cond: d => d.dst.t === 'OUT', drag: () => { const a = gate(), b = outG(); return a && b && [Board.pinScreen(a, 'out', 0), Board.pinScreen(b, 'in', 0)]; }, bub: 'top' },
    { txt: 'جرّب: حين تكون الشمس <b class="on1">١</b> ينطفئ المصباح، وحين <b class="on0">٠</b> يضيء. هذه هي «ليس»!', wait: 'win', bub: 'mid' }
  ];
  T.maybeStart = function (L) {
    if (LS.get('tut', 0) >= 2) return;
    const lvl = LS.get('tut', 0);
    if (L.i === 0) start(S2); // the first stage is now «ليس»: one guided pass through placing a gate and two wires
  };
  function start(s) { steps = s; k = 0; T.on = true; $('tut').classList.remove('hide', 'min'); $('tChip').classList.add('hide'); show(); }
  function show() {
    const s = steps[k]; if (!s) return T.end();
    $('tTxt').innerHTML = s.txt; $('tNext').classList.toggle('hide', !s.next);
    t = 0; place([]);
  }
  T.end = function (silent) {
    if (!T.on) return; T.on = false; $('tut').classList.add('hide'); $('tChip').classList.add('hide');
    if (!silent && steps === S1) LS.set('tut', Math.max(1, LS.get('tut', 0)));
    if (!silent && steps === S2) LS.set('tut', 2);
  };
  T.ev = function (ev, d) {
    if (!T.on) return; const s = steps[k]; if (!s || s.wait !== ev) return;
    if (s.cond && !s.cond(d)) return;
    k++;
    if (k >= steps.length) { const was = steps; T.end();  return; }
    setTimeout(show, 350);
  };
  $('tNext').onclick = () => { SND.tap(); k++; show(); };
  $('tMin').onclick = () => { SND.tap(); $('tut').classList.add('min'); $('tChip').classList.remove('hide'); };
  $('tChip').onclick = () => { SND.tap(); $('tut').classList.remove('min'); $('tChip').classList.add('hide'); };
  $('tSkip').onclick = () => { SND.tap(); LS.set('tut', 2); T.end(true); };
  /* the guide sits over the board only, never over the truth table, the palette, the undo/delete column, the goal line or the circuit parts;
     it slides to the free band of the board that hides the fewest things the current step points at */
  let cur = null;
  function place(pts) {
    const bub = $('tBub'), ba = $('boardArea'); if (!ba || !ba.offsetParent) return;
    const A = ba.getBoundingClientRect(), land = innerWidth > innerHeight, br = Game.boardRect ? Game.boardRect() : { x: A.left, w: A.width };
    const bt = document.getElementById('btools'), btR = bt && bt.offsetWidth ? bt.getBoundingClientRect().right + 6 : 8; // portrait: keep the undo/delete column free
    const w = Math.round(Math.min(420, land ? br.w - 16 : innerWidth - 8 - btR)), cx = Math.round(land ? br.x + br.w / 2 : (btR + innerWidth - 8) / 2);
    if (bub.style.width !== w + 'px') { bub.style.width = w + 'px'; cur = null; }
    if (bub.style.left !== cx + 'px') { bub.style.left = cx + 'px'; cur = null; }
    const h = bub.offsetHeight || 120, x0 = cx - w / 2, x1 = cx + w / 2, avoid = [];
    const box = (r, k) => { if (r && r.width && r.height) avoid.push([r.left, r.top, r.right, r.bottom, k]); };
    const el = id => { const e = document.getElementById(id); return e && e.offsetParent ? e.getBoundingClientRect() : null; };
    box(el('tt'), 3); box(el('btools'), 3); box(el('pal'), 3); box(el('pGoal'), 2);
    (Game.C ? Game.C.comps : []).forEach(g => { const q = Board.compScreen(g); if (q) avoid.push([q.x - 34, q.y - 34, q.x + 34, q.y + 34, 4]); });
    pts.forEach(q => { if (q) avoid.push([q.x - 36, q.y - 36, q.x + 36, q.y + 36, 10]); });
    const score = y => avoid.reduce((sc, r) => sc + (r[0] < x1 && r[2] > x0 && r[1] < y + h && r[3] > y ? r[4] : 0), y / innerHeight * .5);
    const hud = document.querySelector('#play .hud'), lo = Math.max((hud && hud.offsetParent ? hud.getBoundingClientRect().bottom : A.top) + 4, 4), hi = Math.max(lo, Math.min(A.bottom, innerHeight) - h - 4);
    let best = lo, bs = score(lo); for (let y = lo + 6; y <= hi; y += 6) { const sc = score(y); if (sc < bs) { bs = sc; best = y; } }
    if (cur != null && score(cur) <= bs + .3) return; cur = best;
    bub.style.bottom = 'auto'; bub.style.top = Math.round(best) + 'px';
  }
  T.frame = function (dt) {
    if (!T.on) return; t += dt;
    { const s = steps[k]; const pts = []; if (s && s.drag) { const pr = s.drag(); if (pr) pts.push(pr[0], pr[1]); } if (s && s.point) { const q = s.point(); if (q) pts.push(q); } place(pts); }
    const s = steps[k], h = $('tHand'), ring = $('tRing');
    let p = null;
    if (s && s.drag) { const pr = s.drag(); if (pr) { const f = (t % 1.8) / 1.8, e = f < 0.15 ? 0 : f > 0.8 ? 1 : (f - 0.15) / 0.65; const ee = e * e * (3 - 2 * e); p = { x: pr[0].x + (pr[1].x - pr[0].x) * ee, y: pr[0].y + (pr[1].y - pr[0].y) * ee }; ring.style.transform = `translate(${pr[0].x}px,${pr[0].y}px)`; ring.classList.remove('hide'); } }
    else if (s && s.point) { const q = s.point(); if (q) { p = { x: q.x, y: q.y + Math.sin(t * 5) * 5 }; ring.style.transform = `translate(${q.x}px,${q.y}px)`; ring.classList.remove('hide'); } }
    if (p) { h.classList.remove('hide'); h.style.transform = `translate(${p.x - 12}px,${p.y - 4}px)`; } else { h.classList.add('hide'); ring.classList.add('hide'); }
    if (!s || (!s.drag && !s.point)) ring.classList.add('hide');
  };
  return T;
})();
