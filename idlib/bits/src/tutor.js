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
    { txt: 'اضغط <b>«تحقّق»</b> لنختبر الدارة في كل الحالات.', wait: 'win', point: () => rectOf('verify'), bub: 'mid' }
  ];
  const S2 = [
    { txt: 'الآن نحتاج <b>بوابة</b>! اسحب بوابة <b>«ليس»</b> من الصندوق إلى وسط اللوحة (أو المسها مرة واحدة).', wait: 'place', point: () => { const el = document.querySelector('.pt'); if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, bub: 'top' },
    { txt: 'وصّل <b>حسّاس الشمس</b> بمدخل البوابة (النقطة على يسارها).', wait: 'connect', cond: d => d.dst.t !== 'OUT', drag: () => { const a = inG(), b = gate(); return a && b && [Board.pinScreen(a, 'out', 0), Board.pinScreen(b, 'in', 0)]; }, bub: 'top' },
    { txt: 'ثم وصّل <b>مخرج البوابة</b> (يمينها) بالمصباح.', wait: 'connect', cond: d => d.dst.t === 'OUT', drag: () => { const a = gate(), b = outG(); return a && b && [Board.pinScreen(a, 'out', 0), Board.pinScreen(b, 'in', 0)]; }, bub: 'top' },
    { txt: 'جرّب: حين تكون الشمس <b class="on1">١</b> ينطفئ المصباح، وحين <b class="on0">٠</b> يضيء. هذه هي «ليس»! ثم اضغط <b>«تحقّق»</b>.', wait: 'win', point: () => rectOf('verify'), bub: 'mid' }
  ];
  T.maybeStart = function (L) {
    if (LS.get('tut', 0) >= 2) return;
    const lvl = LS.get('tut', 0);
    if (L.i === 0 && lvl === 0) start(S1);
    else if (L.i === 1 && lvl <= 1) start(S2);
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
    if (k >= steps.length) { const was = steps; T.end(); if (was === S2) setTimeout(() => UI.toast('🎓 انتهى الدرس! المس أي قطعة لتحديدها وحذفها، واسحب طرف أي سلك لتغييره.', 'good', 5200), 2600); return; }
    setTimeout(show, 350);
  };
  $('tNext').onclick = () => { SND.tap(); k++; show(); };
  $('tMin').onclick = () => { SND.tap(); $('tut').classList.add('min'); $('tChip').classList.remove('hide'); };
  $('tChip').onclick = () => { SND.tap(); $('tut').classList.remove('min'); $('tChip').classList.add('hide'); };
  $('tSkip').onclick = () => { SND.tap(); LS.set('tut', 2); T.end(true); };
  let lastPlace = '';
  function place(pts) {
    const bub = $('tBub'), h = bub.offsetHeight || 140, dock = document.querySelector('#play .dock');
    const dTop = dock && dock.offsetParent ? dock.getBoundingClientRect().top : innerHeight - 120;
    const topY = 112 + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-t')) || 0);
    const cand = [{ k: 'top', y0: topY, y1: topY + h }, { k: 'low', y0: dTop - h - 10, y1: dTop - 10 }, { k: 'mid', y0: innerHeight / 2 - h / 2, y1: innerHeight / 2 + h / 2 }];
    let best = cand[0], bs = 1e9;
    cand.forEach((c, i) => { let sc = i * 0.5; pts.forEach(p => { if (p && p.y > c.y0 - 40 && p.y < c.y1 + 40) sc += 10; }); if (sc < bs) { bs = sc; best = c; } });
    if (best.k === lastPlace) return; lastPlace = best.k;
    bub.style.bottom = 'auto'; bub.style.top = best.y0 + 'px';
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
