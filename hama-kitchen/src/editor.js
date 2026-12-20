/* =====================================================================
   «مطبخ الروبوت» — card editor. Tap a palette card to insert it at the
   green cursor, or drag it into place; tap a program card to select it
   (move ▲▼ / delete); long-press to drag it. Blocks (repeat / if / while)
   hold their own lists. One tab per robot + one per recipe.
   ===================================================================== */
const CONDS = { orders: 'هناك طلبات', '!orders': 'لا طلبات', veg: 'الطلب بلا قطر', '!veg': 'الطلب مع قطر', spicy: 'الطلب مع ورد', '!spicy': 'الطلب بلا ورد', big: 'الطلب عائلي',
  boil: 'الماء يغلي', '!boil': 'الماء لم يغلِ', hot: 'الماء أسخن من ٨٠°', '!hot': 'الماء ٨٠° أو أقل', held: 'اليد مشغولة', shelf: 'على الرفّ شيء' };
function condName(c) { if (CONDS[c]) return CONDS[c]; if (c.indexOf('is.') === 0) return 'الطلب ' + ((FOOD.D[c.slice(3)] || {}).n || c.slice(3)); return c; }
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const svgUse = (id, cls) => '<svg' + (cls ? ' class="' + cls + '"' : '') + '><use href="#' + id + '"/></svg>';

/* how a card looks: category, icon, words */
const Cards = {
  info(n, L) {
    const pot = L && L.vessel === 'pot';
    switch (n.t) {
      case 'take': return { k: 'take', ico: 'a-take', t: 'خذ', chip: FOOD.icon(n.i, 22) + FOOD.ING[n.i].n, pick: 'take' };
      case 'wash': return { k: 'prep', ico: 'a-wash', t: 'اغسل' };
      case 'chop': return { k: 'prep', ico: 'a-chop', t: 'قطّع' };
      case 'fry': return { k: 'prep', ico: 'a-fry', t: 'اطبخ على النار' };
      case 'heat': return { k: 'prep', ico: 'a-heat', t: 'سخّن القِدر' };
      case 'stir': return { k: 'prep', ico: 'a-stir', t: 'حرّك' };
      case 'wait': return { k: 'prep', ico: 'a-wait', t: 'انتظر' };
      case 'pour': return { k: 'prep', ico: 'a-pour', t: 'اسكب', chip: FOOD.frac(n.q) + ' ' + FOOD.ING[n.i].n, pick: 'pour' };
      case 'put': return { k: 'plate', ico: 'a-put', t: pot ? 'ضع في القِدر' : 'ضع على الطبق' };
      case 'bake': return { k: 'plate', ico: 'a-bake', t: 'اخبز في الفرن' };
      case 'serve': return { k: 'plate', ico: 'a-serve', t: 'قدّم للزبون' };
      case 'pass': return { k: 'team', ico: 'a-pass', t: 'مرّر إلى الرفّ' };
      case 'recv': return { k: 'team', ico: 'a-recv', t: 'استلم من الرفّ' };
      case 'dm': return { k: 'beat', ico: 'a-dm', t: 'دُم' };
      case 'tk': return { k: 'beat', ico: 'a-tk', t: 'تك' };
      case 'sh': return { k: 'beat', ico: 'a-sh', t: 'شش' };
      case 'rs': return { k: 'beat', ico: 'a-rs', t: 'صه' };
      case 'rep': return { k: 'rep', ico: 'a-rep', t: 'كرّر' };
      case 'if': return { k: 'if', ico: 'a-if', t: 'إذا', chip: condName(n.c), pick: 'cond' };
      case 'while': return { k: 'while', ico: 'a-while', t: 'طالما', chip: condName(n.c), pick: 'cond' };
      case 'call': return { k: 'fn', ico: 'a-fn', t: (L && L.fnames && L.fnames[n.f]) || ('وصفة ' + (n.f + 1)) };
    }
    return { k: 'prep', ico: 'a-wait', t: n.t };
  },
  // plain words (hints / solution text / print)
  words(list, L, depth) {
    depth = depth || 0; const pad = '    '.repeat(depth); let out = [];
    for (const n of list || []) {
      const c = Cards.info(n, L);
      if (n.t === 'rep') { out.push(pad + '🔁 كرّر ' + AR(n.n) + ' مرّات:'); out = out.concat(Cards.words(n.b, L, depth + 1)); }
      else if (n.t === 'if') { out.push(pad + '❓ إذا ' + condName(n.c) + ':'); out = out.concat(Cards.words(n.b, L, depth + 1)); if (n.e) { out.push(pad + '↪ وإلّا:'); out = out.concat(Cards.words(n.e, L, depth + 1)); } }
      else if (n.t === 'while') { out.push(pad + '♾ طالما ' + condName(n.c) + ':'); out = out.concat(Cards.words(n.b, L, depth + 1)); }
      else if (n.t === 'call') out.push(pad + '⭐ ' + c.t);
      else out.push(pad + '• ' + c.t + (n.t === 'take' ? ' ' + FOOD.ING[n.i].n : n.t === 'pour' ? ' ' + FOOD.frac(n.q) + ' ' + FOOD.ING[n.i].n : ''));
    }
    return out;
  },
  fromToken(tok, L) {
    if (tok === 'rep') return { t: 'rep', n: 2, b: [] };
    if (tok === 'if') { const cl = L.condList.filter(c => c !== 'orders' && c !== '!orders'); return { t: 'if', c: cl[0] || L.condList[0] || 'veg', b: [], e: [] }; }
    if (tok === 'while') { const cl = L.condList; return { t: 'while', c: cl.indexOf('orders') >= 0 ? 'orders' : (cl.find(c => c[0] === '!') || cl[0] || 'orders'), b: [] }; }
    if (/^F\d$/.test(tok)) return { t: 'call', f: +tok[1] };
    return KE.parse(tok)[0];
  },
};
const CAT_ORDER = ['take', 'pour', 'prep', 'plate', 'team', 'beat', 'rep', 'if', 'while', 'fn'];

const Ed = {
  L: null, progs: [], fns: [], tab: { k: 'r', i: 0 }, cur: null, sel: null, hist: [], onChange: null, els: new WeakMap(), slotEls: [], marks: [], running: false,
  load(L, progs, fns) {
    this.L = L; this.progs = progs; this.fns = fns; this.tab = { k: 'r', i: 0 }; this.sel = null; this.hist = [];
    this.cur = { list: this.progs[0], i: this.progs[0].length };
    this.renderTabs(); this.renderPal(); this.render();
  },
  list() { return this.tab.k === 'r' ? this.progs[this.tab.i] : this.fns[this.tab.i]; },
  count() { return KE.countAll(this.progs, this.fns); },
  snapshot() { return JSON.stringify({ p: this.progs.map(KE.str), f: this.fns.map(KE.str) }); },
  push() { this.hist.push(this.snapshot()); if (this.hist.length > 60) this.hist.shift(); },
  undo() {
    const s = this.hist.pop(); if (!s) return false;
    const o = JSON.parse(s);
    o.p.forEach((t, i) => { this.progs[i].length = 0; KE.parse(t).forEach(n => this.progs[i].push(n)); });
    o.f.forEach((t, i) => { this.fns[i].length = 0; KE.parse(t).forEach(n => this.fns[i].push(n)); });
    this.sel = null; this.cur = { list: this.list(), i: this.list().length };
    this.render(); this.changed(); return true;
  },
  changed() { this.renderTabs(); if (this.onChange) this.onChange(); },
  setTab(k, i) { this.tab = { k, i }; this.sel = null; const l = this.list(); this.cur = { list: l, i: l.length }; this.renderTabs(); this.render(); },

  /* ---------- tabs ---------- */
  renderTabs() {
    const L = this.L, el = $('#tabs'); let h = '';
    const multi = L.robots > 1;
    if (!multi && !L.nf) { el.classList.add('hide'); return; }
    el.classList.remove('hide');
    for (let r = 0; r < L.robots; r++) h += '<button data-k="r" data-i="' + r + '" style="--tc:var(--r' + r + ')" class="' + (this.tab.k === 'r' && this.tab.i === r ? 'on' : '') + '"><span class="dot"></span>' + (multi ? 'روبوت ' + AR(r + 1) : 'البرنامج') + ' <span class="cnt">' + AR(KE.count(this.progs[r])) + '</span></button>';
    for (let f = 0; f < L.nf; f++) h += '<button data-k="f" data-i="' + f + '" style="--tc:var(--k-fn)" class="' + (this.tab.k === 'f' && this.tab.i === f ? 'on' : '') + '">' + svgUse('a-fn', 'ico') + L.fnames[f] + ' <span class="cnt">' + AR(KE.count(this.fns[f])) + '</span></button>';
    el.innerHTML = h;
  },

  /* ---------- palette ---------- */
  renderPal() {
    const L = this.L, toks = L.tools.filter(t => t.indexOf('c:') !== 0);
    const cat = t => { const n = Cards.fromToken(t, L); return Cards.info(n, L).k; };
    toks.sort((a, b) => CAT_ORDER.indexOf(cat(a)) - CAT_ORDER.indexOf(cat(b)) || (a < b ? -1 : 1));
    $('#pal').innerHTML = toks.map(t => {
      const n = Cards.fromToken(t, L), c = Cards.info(n, L);
      let label = c.t;
      if (n.t === 'take') label = 'خذ ' + FOOD.ING[n.i].n;
      if (n.t === 'pour') label = 'اسكب ' + FOOD.frac(n.q) + ' ' + FOOD.ING[n.i].n;
      const ico = n.t === 'take' ? '<span class="ci" style="background:#fff;border:1.5px solid var(--kc)">' + FOOD.icon(n.i, 22) + '</span>' : '<span class="ci">' + svgUse(c.ico) + '</span>';
      return '<div class="card k-' + c.k + '" data-tok="' + t + '">' + ico + '<span>' + label + '</span></div>';
    }).join('');
  },

  /* ---------- program ---------- */
  render() {
    const box = $('#prog'), l = this.list(); this.slotEls = []; this.els = new WeakMap();
    box.innerHTML = '';
    if (!l.length && this.tab.k === 'r' && !this.progs.some(p => p.length)) {
      const e = document.createElement('div'); e.className = 'empty';
      e.innerHTML = this.L.robots > 1 ? 'برنامج هذا الروبوت فارغ.<br>اضغط بطاقة من الأسفل لإضافتها هنا.' : 'اضغط بطاقة من الأسفل لتضيفها هنا،<br>أو اسحبها إلى المكان الذي تريده.';
      box.appendChild(e);
    }
    if (this.tab.k === 'f' && !l.length) { const e = document.createElement('div'); e.className = 'empty'; e.innerHTML = 'اكتب هنا خطوات «' + this.L.fnames[this.tab.i] + '».<br>ثم استخدم بطاقتها ⭐ في البرنامج.'; box.appendChild(e); }
    const root = document.createElement('div'); root.className = 'list';
    this.renderList(l, root, 0);
    box.appendChild(root);
    $('#pCount').textContent = this.countText();
    $('#pCount').classList.toggle('over', !!(this.L.max && this.count() > this.L.max));
  },
  countText() { const n = this.count(), L = this.L; return 'البطاقات ' + AR(n) + (L.max ? ' / ' + AR(L.max) : ''); },
  renderList(list, parent, depth) {
    const gap = i => { const g = document.createElement('div'); g.className = 'gapz'; g.style.height = '0'; const s = { list, i, el: g }; this.slotEls.push(s); if (this.cur && this.cur.list === list && this.cur.i === i && !this.running) { g.className = 'cur'; } parent.appendChild(g); return g; };
    if (!list.length) {
      const ph = document.createElement('div'); ph.className = 'ph' + (this.cur && this.cur.list === list ? ' curph' : ''); ph.textContent = 'ضع البطاقات هنا';
      this.slotEls.push({ list, i: 0, el: ph }); ph.dataset.slot = this.slotEls.length - 1; parent.appendChild(ph); return;
    }
    list.forEach((n, i) => { gap(i); parent.appendChild(this.renderNode(n, list, depth)); });
    gap(list.length);
  },
  renderNode(n, list, depth) {
    const L = this.L, c = Cards.info(n, L);
    const card = document.createElement('div'); card.className = 'card k-' + c.k + (this.sel === n ? ' sel' : '');
    let h = '<span class="ci">' + svgUse(c.ico) + '</span><span>' + c.t + '</span>';
    if (n.t === 'rep') h += '<span class="stp"><button data-a="minus">−</button><b>' + AR(n.n) + '</b><button data-a="plus">+</button></span><span>مرّات</span>';
    else if (c.chip) h += '<span class="chipk" data-a="pick">' + c.chip + '</span>';
    if (n.t === 'rep' || n.t === 'while') h += '<span class="it"></span>';
    h += '<span class="tools"><button data-a="up" aria-label="أعلى">' + svgUse('i-up') + '</button><button data-a="down" aria-label="أسفل">' + svgUse('i-down') + '</button><button class="del" data-a="del" aria-label="احذف">' + svgUse('i-trash') + '</button></span>';
    card.innerHTML = h; this.els.set(n, card); card._n = n; card._list = list;
    if (n.t !== 'rep' && n.t !== 'if' && n.t !== 'while') return card;
    const blk = document.createElement('div'); blk.className = 'blk k-' + c.k; blk.appendChild(card);
    const body = document.createElement('div'); body.className = 'body'; this.renderList(n.b, body, depth + 1); blk.appendChild(body);
    if (n.t === 'if') {
      const el = document.createElement('div'); el.className = 'els'; el.textContent = 'وإلّا'; blk.appendChild(el);
      if (!n.e) n.e = [];
      const b2 = document.createElement('div'); b2.className = 'body'; this.renderList(n.e, b2, depth + 1); blk.appendChild(b2);
    }
    const cap = document.createElement('div'); cap.className = 'cap'; blk.appendChild(cap);
    return blk;
  },

  /* ---------- editing ---------- */
  insert(n, slot) {
    if (this.running) Game.stopRun();
    this.push();
    slot = slot || this.cur || { list: this.list(), i: this.list().length };
    slot.list.splice(slot.i, 0, n);
    this.sel = null;
    this.cur = (n.b) ? { list: n.b, i: 0 } : { list: slot.list, i: slot.i + 1 };
    Snd.place(); vib(8);
    this.render(); this.changed();
    const el = this.els.get(n); if (el) el.scrollIntoView({ block: 'nearest' });
  },
  parentOf(node, list) { list = list || this.list(); for (const n of list) { if (n === node) return list; for (const k of ['b', 'e']) if (n[k]) { const r = this.parentOf(node, n[k]); if (r) return r; } } return null; },
  slots(list, out) { out = out || []; for (let i = 0; i <= list.length; i++) { out.push({ list, i }); const n = list[i]; if (n && n.b) { this.slots(n.b, out); if (n.e) this.slots(n.e, out); } } return out; },
  move(node, dir) {
    const pl = this.parentOf(node); if (!pl) return;
    this.push();
    const k = pl.indexOf(node); pl.splice(k, 1);
    const S = this.slots(this.list()); const j = S.findIndex(s => s.list === pl && s.i === k);
    const t = S[j + dir];
    if (!t) { pl.splice(k, 0, node); this.hist.pop(); return; }
    t.list.splice(t.i, 0, node); this.cur = { list: t.list, i: t.i + 1 };
    Snd.tap(); this.render(); this.changed();
    const el = this.els.get(node); if (el) el.scrollIntoView({ block: 'nearest' });
  },
  del(node) {
    const pl = this.parentOf(node); if (!pl) return;
    this.push(); const k = pl.indexOf(node); pl.splice(k, 1); this.sel = null; this.cur = { list: pl, i: k };
    Snd.remove(); vib(10); this.render(); this.changed();
  },
  clear() { this.push(); const l = this.list(); l.length = 0; this.sel = null; this.cur = { list: l, i: 0 }; this.render(); this.changed(); },
  pick(n) {
    const L = this.L;
    if (n.t === 'if' || n.t === 'while') {
      openPicker('اختر الشرط', L.condList.map(c => ({ v: c, html: condName(c), on: c === n.c })), v => { this.push(); n.c = v; this.render(); this.changed(); });
    } else if (n.t === 'take') {
      const ings = L.tools.filter(t => t.indexOf('t.') === 0).map(t => t.slice(2));
      openPicker('ماذا يأخذ الروبوت؟', ings.map(i => ({ v: i, html: FOOD.icon(i, 28) + FOOD.ING[i].n, on: i === n.i })), v => { this.push(); n.i = v; this.render(); this.changed(); });
    } else if (n.t === 'pour') {
      const ps = L.tools.filter(t => t.indexOf('o.') === 0).map(t => KE.parse(t)[0]);
      openPicker('كم يسكب؟', ps.map(p => ({ v: p.i + '.' + p.q, html: FOOD.icon(p.i, 28) + FOOD.frac(p.q) + ' ' + FOOD.ING[p.i].n, on: p.i === n.i && p.q === n.q })), v => { this.push(); const [i, q] = v.split('.'); n.i = i; n.q = +q; this.render(); this.changed(); });
    }
  },

  /* ---------- run marks ---------- */
  clearMarks() { $$('#prog .card.run0,#prog .card.run1,#prog .card.run2,#prog .card.err').forEach(e => e.classList.remove('run0', 'run1', 'run2', 'err')); $$('#prog .it.on').forEach(e => e.classList.remove('on')); },
  showRun(S) {
    // follow the robot of the current tab (or robot 0 when viewing a recipe)
    const ri = this.tab.k === 'r' ? this.tab.i : 0, r = S.rs[ri];
    if (r && r.node && !r.done) {
      const inTab = this.where(r.node);
      if (inTab && (inTab.k !== this.tab.k || inTab.i !== this.tab.i) && (inTab.k === 'f' || this.tab.k === 'f')) { this.tab = { k: inTab.k, i: inTab.i }; this.renderTabs(); this.render(); }
    }
    this.clearMarks();
    S.rs.forEach((r, i) => {
      if (r.done || !r.node) return;
      const el = this.els.get(r.node); if (el) { el.classList.add('run' + i); if (i === ri) el.scrollIntoView({ block: 'nearest' }); }
      r.stack.forEach(f => { if ((f.k === 'rep' || f.k === 'while') && f.node) { const e = this.els.get(f.node); const it = e && e.querySelector('.it'); if (it) { it.textContent = f.k === 'rep' ? AR(f.it) + '/' + AR(f.node.n) : 'دورة ' + AR(f.it); it.classList.add('on'); } } });
    });
  },
  where(node) {
    for (let i = 0; i < this.progs.length; i++) if (this.parentOf(node, this.progs[i])) return { k: 'r', i };
    for (let i = 0; i < this.fns.length; i++) if (this.parentOf(node, this.fns[i])) return { k: 'f', i };
    return null;
  },
  showErr(node) {
    if (!node) return;
    const w = this.where(node); if (w && (w.k !== this.tab.k || w.i !== this.tab.i)) { this.tab = w; this.renderTabs(); this.render(); }
    const el = this.els.get(node); if (el) { el.classList.add('err'); el.scrollIntoView({ block: 'center' }); }
  },
};

/* ---------- pointer handling: tap, drag & drop ---------- */
const Drag = {
  st: null,
  init() {
    const pal = $('#pal'), prog = $('#prog');
    pal.addEventListener('pointerdown', e => { const c = e.target.closest('.card'); if (!c) return; this.st = { src: 'pal', tok: c.dataset.tok, el: c, x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now() }; });
    prog.addEventListener('pointerdown', e => {
      if (e.target.closest('button,.chipk')) return;
      const c = e.target.closest('.card'); if (!c || !c._n) return;
      const st = this.st = { src: 'prog', node: c._n, el: c, x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now() };
      st.lp = setTimeout(() => { if (this.st === st && !st.drag) this.begin(e.clientX, e.clientY); }, 330);
    });
    window.addEventListener('pointermove', e => {
      const st = this.st; if (!st || e.pointerId !== st.id) return;
      const dx = e.clientX - st.x, dy = e.clientY - st.y, d = Math.hypot(dx, dy);
      if (!st.drag) {
        if (st.src === 'pal' && d > 8 && (Math.abs(dy) > Math.abs(dx) * .9 || e.pointerType === 'mouse')) this.begin(e.clientX, e.clientY);
        else if (d > 9) { clearTimeout(st.lp); if (st.src === 'prog' && e.pointerType === 'mouse' && d > 9) this.begin(e.clientX, e.clientY); else if (st.src !== 'pal' || Math.abs(dx) > Math.abs(dy)) st.cancel = true; }
        return;
      }
      e.preventDefault(); this.moveTo(e.clientX, e.clientY);
    }, { passive: false });
    // touch: once a drag (or a long-press on a program card) is live, keep the browser from scrolling,
    // otherwise it takes the gesture over and fires pointercancel mid-drag
    document.addEventListener('touchmove', e => { const st = this.st; if (st && (st.drag || (st.src === 'pal' && !st.cancel))) { if (e.cancelable) e.preventDefault(); } }, { passive: false });
    window.addEventListener('pointerup', e => this.end(e));
    window.addEventListener('pointercancel', e => { if (this.st && this.st.drag) this.finish(null); this.st = null; });
    // taps
    pal.addEventListener('click', e => { const c = e.target.closest('.card'); if (!c || this.justDragged) return; const n = Cards.fromToken(c.dataset.tok, Ed.L); Ed.insert(n); Tutor.ev('insert'); });
    prog.addEventListener('click', e => {
      if (this.justDragged) return;
      const b = e.target.closest('button[data-a],.chipk'); const c = e.target.closest('.card');
      if (b && c && c._n) {
        const a = b.dataset.a, n = c._n;
        if (a === 'plus' || a === 'minus') { Ed.push(); n.n = Math.max(1, Math.min(20, n.n + (a === 'plus' ? 1 : -1))); Snd.tap(); Ed.render(); Ed.changed(); return; }
        if (a === 'up') return Ed.move(n, -1);
        if (a === 'down') return Ed.move(n, 1);
        if (a === 'del') return Ed.del(n);
        if (a === 'pick') return Ed.pick(n);
      }
      const ph = e.target.closest('.ph');
      if (ph) { const s = Ed.slotEls[+ph.dataset.slot]; if (s) { Ed.cur = { list: s.list, i: s.i }; Ed.sel = null; Snd.tap(); Ed.render(); } return; }
      if (c && c._n) {
        if (Ed.sel === c._n) { Ed.sel = null; } else { Ed.sel = c._n; const pl = c._list; Ed.cur = c._n.b ? { list: c._n.b, i: c._n.b.length } : { list: pl, i: pl.indexOf(c._n) + 1 }; }
        Snd.tap(); Ed.render(); return;
      }
      // background → cursor at end
      Ed.sel = null; const l = Ed.list(); Ed.cur = { list: l, i: l.length }; Ed.render();
    });
  },
  begin(x, y) {
    const st = this.st; if (!st || st.cancel) return;
    st.drag = true;
    const g = st.el.cloneNode(true); g.classList.add('drag'); g.classList.remove('sel'); g.style.width = Math.min(st.el.offsetWidth, 260) + 'px';
    document.body.appendChild(g); st.g = g;
    if (st.src === 'prog') st.el.classList.add('ghost');
    vib(12); Snd.pick();
    this.moveTo(x, y);
  },
  moveTo(x, y) {
    const st = this.st; st.g.style.left = x + 'px'; st.g.style.top = y + 'px';
    const box = $('#progBox').getBoundingClientRect(), dl = $('#drop');
    const inside = x > box.left - 20 && x < box.right + 20 && y > box.top - 30 && y < box.bottom + 20;
    st.slot = null;
    if (inside) {
      const prog = $('#prog'); const pr = prog.getBoundingClientRect();
      if (y < pr.top + 30) prog.scrollTop -= 8; else if (y > pr.bottom - 30) prog.scrollTop += 8;
      let best = null, bd = 1e9;
      for (const s of Ed.slotEls) {
        if (st.node && (s.list === st.node.b || s.list === st.node.e || this.inside(s.list, st.node))) continue;
        const r = s.el.getBoundingClientRect(); if (!r.width && s.el.style.display === 'none') continue;
        const cy = r.height ? r.top + r.height / 2 : r.top, dx = x < r.left ? r.left - x : x > r.right ? x - r.right : 0, d = Math.abs(y - cy) * (r.width < 8 ? .8 : 1) + (r.width < 8 ? dx * .6 : Math.abs(Math.min(0, x - r.left)) * .2);
        if (d < bd) { bd = d; best = { s, r }; }
      }
      if (best) {
        st.slot = best.s; const r = best.r;
        dl.style.display = 'block';
        if (r.width < 8 && r.height > 8) { dl.style.top = (r.top - box.top) + 'px'; dl.style.height = r.height + 'px'; dl.style.width = '5px'; dl.style.left = (r.left - box.left - 2) + 'px'; dl.style.right = 'auto'; }
        else { dl.style.height = ''; dl.style.width = ''; dl.style.top = (r.top - box.top + (r.height ? r.height / 2 : -3)) + 'px'; dl.style.right = (box.right - r.right) + 'px'; dl.style.left = Math.max(8, r.left - box.left + 20) + 'px'; }
      }
    }
    if (!st.slot) dl.style.display = 'none';
    st.g.style.opacity = inside ? '.95' : '.6';
  },
  inside(list, node) { // is list somewhere inside node?
    const walk = n => { if (!n) return false; for (const k of ['b', 'e']) if (n[k]) { if (n[k] === list) return true; if (n[k].some(walk)) return true; } return false; };
    return walk(node);
  },
  end(e) {
    const st = this.st; if (!st || e.pointerId !== st.id) return;
    clearTimeout(st.lp);
    if (st.drag) { this.finish(st.slot); this.justDragged = true; setTimeout(() => this.justDragged = false, 60); }
    this.st = null;
  },
  finish(slot) {
    const st = this.st; $('#drop').style.display = 'none';
    if (st.g) st.g.remove();
    if (st.src === 'prog') st.el.classList.remove('ghost');
    if (!slot) {
      if (st.src === 'prog') { const pal = $('#pal').getBoundingClientRect(); const g = st.g && st.g.getBoundingClientRect(); if (g && g.top > pal.top - 20) Ed.del(st.node); }
      return;
    }
    if (st.src === 'pal') { Ed.insert(Cards.fromToken(st.tok, Ed.L), { list: slot.list, i: slot.i }); Tutor.ev('insert'); return; }
    // move existing node
    const pl = Ed.parentOf(st.node); if (!pl) return;
    Ed.push();
    let i = slot.i; const k = pl.indexOf(st.node);
    pl.splice(k, 1); if (slot.list === pl && i > k) i--;
    slot.list.splice(i, 0, st.node); Ed.sel = null; Ed.cur = { list: slot.list, i: i + 1 };
    Snd.place(); Ed.render(); Ed.changed();
  },
};
