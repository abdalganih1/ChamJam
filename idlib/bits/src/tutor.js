// ===== interactive guided tutorial (stage 1: place a gate, wire it in, wire it out) =====
const Tutor = (function () {
  const T = { on: false };
  let steps = [], k = 0, t = 0, hand = null;
  const comp = (pred) => Game.C && Game.C.comps.find(pred);
  const inG = () => comp(g => g.t === 'IN'), outG = () => comp(g => g.t === 'OUT'), gate = () => comp(g => g.t !== 'IN' && g.t !== 'OUT');
  const rectOf = id => { const r = $(id).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const tile = t => { const el = document.querySelector('#pal .pt[data-t="' + t + '"]') || document.querySelector('#pal .pt'); if (!el || !el.offsetParent) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const src = id => comp(g => g.t === 'IN' && g.key === id), wired = id => { const g = gate(), s = src(id); return !!(g && s && g.ins.some(q => q && q.c === s.id)); };
  const lit = () => { const o = outG(), g = gate(); return !!(o && g && o.ins[0] && o.ins[0].c === g.id); };
  const toGate = id => () => { const a = src(id), b = gate(); if (!a || !b) return null; const i = Math.max(0, b.ins.findIndex(q => !q)); return [Board.pinScreen(a, 'out', 0), Board.pinScreen(b, 'in', i)]; };
  const fromGate = () => { const a = gate(), b = outG(); return a && b && [Board.pinScreen(a, 'out', 0), Board.pinScreen(b, 'in', 0)]; };
  // place the part: the hand carries it from the box to the middle of the board
  const carry = t => () => { const a = tile(t), r = $('boardArea').getBoundingClientRect(); return a && [a, { x: r.left + r.width / 2, y: r.top + r.height / 2 }]; };
  /* each step has a «done» test on the circuit itself, so it always points at what is really missing (also after a delete or an undo) */
  const NIGHT = [
    { txt: '<b class="stp">1</b> بوابة <b>«ليس»</b> بتقلب الإشارة. حطها عاللوحة: <b>اسحبها</b> من الصندوق، أو المسها بس.', done: () => !!gate(), drag: carry('NOT') },
    { txt: '<b class="stp">2</b> كبل الدخل: حط إصبعك عـ<b>حسّاس الشمس</b> واسحب <b>للبوابة</b>.', done: () => wired('s'), drag: toGate('s') },
    { txt: '<b class="stp">3</b> كبل الخرج: حط إصبعك عـ<b>البوابة</b> واسحب <b>للمصباح</b>.', done: lit, drag: fromGate },
    { txt: 'زبطت! في شمس <b class="on1">1</b> بينطفي المصباح، وبالليل <b class="on0">0</b> بيضوي.', done: () => false }
  ];
  // stage 2: no guide text, only the hand after a few idle seconds
  const DOOR = [
    { done: () => !!gate(), drag: carry('AND') }, { done: () => wired('k'), drag: toGate('k') }, { done: () => wired('p'), drag: toGate('p') }, { done: lit, drag: fromGate }, { done: () => false }
  ];
  let quiet = false, lastTouch = 0;
  addEventListener('pointerdown', () => { lastTouch = performance.now(); }, true);
  T.maybeStart = function (L) { if (L.i === 0) start(NIGHT); else if (L.id === 'door') start(DOOR, true); };
  function start(s, q) { steps = s; k = -1; quiet = !!q; lastTouch = performance.now(); T.on = true; $('tut').classList.remove('hide', 'min'); $('tut').classList.toggle('quiet', quiet); $('tChip').classList.add('hide'); pick(); }
  function pick() { let n = steps.findIndex(s => !s.done()); if (n < 0) n = steps.length - 1; if (n !== k) { k = n; show(); } }
  function show() {
    const s = steps[k]; if (!s) return T.end();
    $('tTxt').innerHTML = s.txt || ''; $('tNext').classList.add('hide');
    t = 0; place([]);
  }
  T.end = function () { if (!T.on) return; T.on = false; $('tut').classList.add('hide'); $('tChip').classList.add('hide'); };
  T.ev = function (ev) { if (T.on && ev === 'win') T.end(); };
  $('tMin').onclick = () => { SND.tap(); $('tut').classList.add('min'); $('tChip').classList.remove('hide'); };
  $('tChip').onclick = () => { SND.tap(); $('tut').classList.remove('min'); $('tChip').classList.add('hide'); };
  $('tSkip').onclick = () => { SND.tap(); T.end(); };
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
    box(el('tt'), 3); box(el('btools'), 3); box(el('pal'), 3); if (getComputedStyle($('pGoal')).visibility !== 'hidden') box(el('pGoal'), 2);
    (Game.C ? Game.C.comps : []).forEach(g => { const q = Board.compScreen(g); if (q) avoid.push([q.x - 34, q.y - 34, q.x + 34, q.y + 34, 4]); });
    pts.forEach(q => { if (q) avoid.push([q.x - 36, q.y - 36, q.x + 36, q.y + 36, 10]); });
    const score = y => avoid.reduce((sc, r) => sc + (r[0] < x1 && r[2] > x0 && r[1] < y + h && r[3] > y ? r[4] : 0), y / innerHeight * .5);
    const hud = document.querySelector('#play .hud'), lo = Math.max((hud && hud.offsetParent ? hud.getBoundingClientRect().bottom : A.top) + 4, 4), hi = Math.max(lo, Math.min(A.bottom, innerHeight) - h - 4);
    let best = lo, bs = score(lo); for (let y = lo + 6; y <= hi; y += 6) { const sc = score(y); if (sc < bs) { bs = sc; best = y; } }
    if (cur != null && score(cur) <= bs + .3) return; cur = best;
    bub.style.bottom = 'auto'; bub.style.top = Math.round(best) + 'px';
  }
  T.frame = function (dt) {
    if (!T.on) return; if (Game.scr !== 'play') return T.end(); t += dt; pick();
    if (quiet && (performance.now() - lastTouch < 4000 || Game.running || UI.anyOpen())) { $('tHand').classList.add('hide'); $('tRing').classList.add('hide'); t = 0; return; }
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
