/* =====================================================================
   «سرب» block editor — tap to place, tap to edit. The program is the
   same array the engine runs, so the editor can show, live, how many
   robots are executing each block.
   ===================================================================== */
const NAMES = { F: 'تقدّم', L: 'يسار', R: 'يمين', B: 'للخلف', W: 'انتظر', P: 'التقط', D: 'ضع', X: 'أطفئ', S: 'أشِر', T: 'اثبت', G: 'اقترب من', rep: 'كرّر', if: 'إذا', while: 'طالما' };
const KCLS = { F: 'k-mv', L: 'k-mv', R: 'k-mv', B: 'k-mv', W: 'k-st', T: 'k-st', P: 'k-act', D: 'k-act', X: 'k-act', S: 'k-act', G: 'k-go', rep: 'k-rep', if: 'k-if', while: 'k-while' };
const PAL_ORDER = ['F', 'L', 'R', 'B', 'W', '|', 'P', 'D', 'X', 'S', 'T', 'G', '|', 'rep', 'if', 'while'];
const THING = {
  free: { n: 'الطريق سالك', p: 'FRL', not: 'الطريق مسدود' }, wall: { n: 'جدار', p: 'FRL' }, gap: { n: 'حفرة', p: 'FRLN' }, bot: { n: 'يراعة', p: 'FRLN' },
  ore: { n: 'بلّورة', p: 'FRLN' }, fire: { n: 'نار', p: 'FRLN' }, base: { n: 'الخلية', p: 'FRL' }, depot: { n: 'مخزن حجارة', p: 'FRL' },
  plate: { n: 'منصّة', p: 'UFN' }, exit: { n: 'بوّابة', p: 'FU' }, spot: { n: 'نجمة', p: 'UFN' },
  carry: { n: 'أحمل شيئاً', not: 'لا أحمل شيئاً' }, rand: { n: 'عشوائياً', not: 'ليس عشوائياً' }, role: { n: 'لوني', icon: 'role' }, sig: { n: 'إشارة قريبة' }
};
const PLACE = { F: 'أمامي', R: 'يميني', L: 'يساري', U: 'تحتي', N: 'قريبة' };
const ROLE = ['كهرماني', 'سماوي'];
const TGT = { base: 'الخلية', ore: 'البلّورة', fire: 'النار', exit: 'البوّابة', plate: 'المنصّة', depot: 'المخزن', gap: 'الحفرة', spot: 'النجمة', sig: 'الإشارة' };
const TGT_ICON = { base: 'base', ore: 'ore', fire: 'fire', exit: 'exit', plate: 'plate', depot: 'depot', gap: 'gap', spot: 'spot', sig: 'sig' };

function condText(c) {
  if (!c) return '…';
  const T = THING[c.k] || { n: c.k };
  if (c.k === 'role') return (c.not ? 'لستُ ' : 'أنا ') + (ROLE[c.v | 0] || '');
  if (c.k === 'carry' || c.k === 'rand' || c.k === 'sig') return c.not ? (T.not || 'لا ' + T.n) : T.n;
  const pl = PLACE[c.p || 'F'];
  if (c.not) return (T.not ? T.not : 'لا ' + T.n) + ' ' + pl;
  return T.n + ' ' + pl;
}
const ico = (id) => `<svg><use href="#${id}"/></svg>`;
const opIcon = (o) => ico('k-' + o);
const condIcon = (c) => ico('s-' + (c ? c.k : 'free'));

const Editor = {
  prog: [], cur: null, sel: null, undoS: [], L: null, locked: false, heat: null, runNode: null,
  set(prog, L) { this.prog = prog; this.L = L; this.cur = { list: prog, idx: prog.length }; this.sel = null; this.undoS = []; this.render(); this.palette(); },
  snapshot() { this.undoS.push(JSON.stringify(this.prog)); if (this.undoS.length > 60) this.undoS.shift(); },
  undo() {
    if (!this.undoS.length) { toast('لا يوجد ما تتراجع عنه'); return; }
    const p = JSON.parse(this.undoS.pop()); this.prog.length = 0; p.forEach(n => this.prog.push(n));
    this.cur = { list: this.prog, idx: this.prog.length }; this.sel = null; this.changed();
  },
  clear() { if (!this.prog.length) return; this.snapshot(); this.prog.length = 0; this.cur = { list: this.prog, idx: 0 }; this.sel = null; this.changed(); },
  changed() { this.render(); this.palette(); Game.onEdit(); },
  count() { return SW.count(this.prog); },
  allowed(op) { return !this.L || this.L.tools.indexOf(op) >= 0; },

  /* ---------- palette & edit bar ---------- */
  palette() {
    const pal = $('#pal'), ed = $('#edit');
    if (this.sel) { pal.classList.add('hide'); ed.classList.remove('hide'); this.editBar(); return; }
    pal.classList.remove('hide'); ed.classList.add('hide');
    let h = '', lastSep = true;
    for (const op of PAL_ORDER) {
      if (op === '|') { if (!lastSep) h += '<i class="sep"></i>'; lastSep = true; continue; }
      if (!this.allowed(op)) continue;
      h += `<button class="blk ${KCLS[op]}" data-op="${op}">${opIcon(op)}<span>${NAMES[op]}</span></button>`; lastSep = false;
    }
    pal.innerHTML = h;
  },
  editBar() {
    const s = this.sel.node, ed = $('#edit'); let h = '';
    h += `<button data-e="done"><svg class="ico"><use href="#i-check"/></svg>تمّ</button>`;
    if (s.o === 'rep') h += `<button data-e="minus"><svg class="ico"><use href="#i-minus"/></svg></button><button class="nb" disabled>${s.n}</button><button data-e="plus"><svg class="ico"><use href="#i-plus"/></svg></button>`;
    if (s.o === 'if' || s.o === 'while') h += `<button data-e="cond">${condIcon(s.c).replace('<svg>', '<svg class="ico">')}الشرط</button>`;
    if (s.o === 'if') h += `<button data-e="else" class="${s.e ? 'on' : ''}">وإلا ${s.e ? '✓' : '✗'}</button>`;
    if (s.o === 'G') h += `<button data-e="tgt">${ico('s-' + TGT_ICON[s.t]).replace('<svg>', '<svg class="ico">')}الهدف</button>`;
    if (s.b) h += `<button data-e="inside"><svg class="ico"><use href="#i-down"/></svg>أضف داخلها</button>`;
    h += `<button data-e="up"><svg class="ico"><use href="#i-up"/></svg></button><button data-e="down"><svg class="ico"><use href="#i-down"/></svg></button>`;
    h += `<button data-e="copy"><svg class="ico"><use href="#i-copy"/></svg>نسخ</button>`;
    h += `<button data-e="del" class="dan"><svg class="ico"><use href="#i-trash"/></svg>حذف</button>`;
    ed.innerHTML = h;
  },
  onPal(op) {
    if (this.locked) { Game.stopIfRunning(); }
    if (!this.allowed(op)) return;
    if (this.count() >= SW.MAXB) { toast('البرنامج طويل جداً — اختصره بحلقة أو شرط', 1, 'bad'); return; }
    this.snapshot();
    let n;
    if (op === 'rep') n = { o: 'rep', n: 3, b: [] };
    else if (op === 'if') n = { o: 'if', c: this.defCond(), b: [], e: [] };
    else if (op === 'while') n = { o: 'while', c: this.defCond(), b: [] };
    else if (op === 'G') n = { o: 'G', t: (this.L && this.L.tgts[0]) || 'base' };
    else n = { o: op };
    const c = this.cur; c.list.splice(c.idx, 0, n);
    if (n.b) this.cur = { list: n.b, idx: 0 }; else this.cur = { list: c.list, idx: c.idx + 1 };
    Sound.place(); vibrate(6);
    this.changed();
    Tutor.ev('insert', op);
    this.flash(n);
    if (n.c && this.L && (this.L.conds.length > 1 || this.placesFor(n.c.k).length > 1)) setTimeout(() => Picker.cond(n), 150);
    else if (op === 'G' && this.L && this.L.tgts.length > 1) setTimeout(() => Picker.target(n), 150);
  },
  defCond() { const k = (this.L && this.L.conds[0]) || 'free'; const c = { k }; const pl = this.placesFor(k); if (pl.length) c.p = pl[0]; if (k === 'role') c.v = 1; return c; },
  placesFor(k) { const T = THING[k]; return T && T.p ? T.p.split('') : []; },
  flash(n) { requestAnimationFrame(() => { const el = this.map.get(n); if (el) { el.animate([{ transform: 'scale(.6)', opacity: .3 }, { transform: 'scale(1.08)' }, { transform: 'scale(1)', opacity: 1 }], { duration: 260, easing: 'ease-out' }); } }); },
  onEdit(act) {
    const S = this.sel; if (!S) return;
    const n = S.node, list = S.list, i = list.indexOf(n);
    switch (act) {
      case 'done': this.sel = null; break;
      case 'del': this.snapshot(); list.splice(i, 1); this.cur = { list, idx: i }; this.sel = null; Sound.remove(); break;
      case 'up': if (i > 0) { this.snapshot(); list.splice(i, 1); list.splice(i - 1, 0, n); } break;
      case 'down': if (i < list.length - 1) { this.snapshot(); list.splice(i, 1); list.splice(i + 1, 0, n); } break;
      case 'minus': this.snapshot(); n.n = Math.max(2, n.n - 1); break;
      case 'plus': this.snapshot(); n.n = Math.min(9, n.n + 1); break;
      case 'else': this.snapshot(); if (n.e) { delete n.e; } else n.e = []; break;
      case 'cond': Picker.cond(n); return;
      case 'tgt': Picker.target(n); return;
      case 'inside': this.cur = { list: n.b, idx: n.b.length }; this.sel = null; break;
      case 'copy': if (this.count() + SW.count([n]) > SW.MAXB) { toast('البرنامج طويل جداً', 1, 'bad'); return; } this.snapshot(); list.splice(i + 1, 0, JSON.parse(JSON.stringify(n))); Sound.place(); break;
    }
    Sound.click(); this.changed();
  },
  select(node, list) {
    if (this.locked) Game.stopIfRunning();
    if (this.sel && this.sel.node === node) { this.sel = null; }
    else { this.sel = { node, list }; this.cur = { list, idx: list.indexOf(node) + 1 }; }
    Sound.click(); this.render(); this.palette();
    Tutor.ev('select');
  },
  setCursor(list, idx) { if (this.locked) Game.stopIfRunning(); this.sel = null; this.cur = { list, idx }; Sound.click(); this.render(); this.palette(); Tutor.ev('cursor'); },

  /* ---------- program view ---------- */
  render() {
    const body = $('#pbody'); this.map = new Map(); this.lmap = new Map();
    const wrap = document.createElement('div'); wrap.className = 'forever';
    const root = this.listEl(this.prog, 'اختر كتلة من الأسفل لتبدأ برنامج السرب');
    wrap.appendChild(root);
    const fl = document.createElement('div'); fl.className = 'fl'; fl.innerHTML = '<svg><use href="#i-loop"/></svg>ثم يعود كل روبوت إلى أول البرنامج من جديد';
    if (this.prog.length) wrap.appendChild(fl);
    const st = body.scrollTop; body.innerHTML = ''; body.appendChild(wrap); body.scrollTop = st;
    const n = this.count(), c = $('#pCnt'); c.textContent = AR(n) + ' / ' + (this.L ? AR(this.L.parB) : '—'); c.classList.toggle('full', this.L && n <= this.L.parB && n > 0);
    const ce = body.querySelector('.cur'); if (ce) { const r = ce.getBoundingClientRect(), br = body.getBoundingClientRect(); if (r.bottom > br.bottom - 4 || r.top < br.top + 4) ce.scrollIntoView({ block: 'nearest' }); }
    this.paintHeat();
  },
  listEl(list, ph) {
    const el = document.createElement('div'); el.className = 'list' + (list.length ? '' : ' empty'); el.dataset.ph = ph || 'ضع الكتل هنا'; this.lmap.set(list, el);
    el.addEventListener('click', e => { if (e.target === el) this.setCursor(list, list.length); });
    const cur = () => { const c = document.createElement('div'); c.className = 'cur'; return c; };
    list.forEach((n, i) => {
      if (this.cur && this.cur.list === list && this.cur.idx === i && !this.sel) el.appendChild(cur());
      el.appendChild(this.nodeEl(n, list));
    });
    if (this.cur && this.cur.list === list && this.cur.idx === list.length && !this.sel) el.appendChild(cur());
    return el;
  },
  chip(n) {
    const b = document.createElement('button'); b.className = 'blk ' + KCLS[n.o];
    let h = opIcon(n.o) + '<span>' + NAMES[n.o] + '</span>';
    if (n.o === 'G') h += `<span class="opt">${ico('s-' + TGT_ICON[n.t])}${TGT[n.t]}</span>`;
    if (n.o === 'rep') h += `<span class="opt mono">${n.n}</span><span>مرّات</span>`;
    if (n.o === 'if' || n.o === 'while') h += `<span class="opt">${condIcon(n.c)}${condText(n.c)}</span>`;
    b.innerHTML = h;
    return b;
  },
  nodeEl(n, list) {
    if (!n.b) {
      const row = document.createElement('div'); row.className = 'row';
      const b = this.chip(n); if (this.sel && this.sel.node === n) b.classList.add('sel');
      b.addEventListener('click', e => { e.stopPropagation(); this.select(n, list); });
      const opt = b.querySelector('.opt'); if (opt && n.o === 'G') opt.addEventListener('click', e => { e.stopPropagation(); if (this.locked) Game.stopIfRunning(); Picker.target(n); });
      row.appendChild(b); this.map.set(n, b);
      return row;
    }
    const box = document.createElement('div'); box.className = 'box x-' + n.o + (this.sel && this.sel.node === n ? ' sel' : '');
    const bh = document.createElement('div'); bh.className = 'bh'; const b = this.chip(n); bh.appendChild(b); box.appendChild(bh);
    b.addEventListener('click', e => { e.stopPropagation(); this.select(n, list); });
    const opt = b.querySelector('.opt'); if (opt && n.c) opt.addEventListener('click', e => { e.stopPropagation(); if (this.locked) Game.stopIfRunning(); Picker.cond(n); });
    this.map.set(n, b);
    box.appendChild(this.listEl(n.b, n.o === 'rep' ? 'ما يتكرّر' : n.o === 'while' ? 'ما يتكرّر طالما الشرط صحيح' : 'إذا كان الشرط صحيحاً'));
    if (n.o === 'if' && n.e) {
      const els = document.createElement('div'); els.className = 'els'; els.textContent = 'وإلا'; box.appendChild(els);
      els.addEventListener('click', e => { e.stopPropagation(); this.setCursor(n.e, n.e.length); });
      box.appendChild(this.listEl(n.e, 'إذا لم يكن الشرط صحيحاً'));
    }
    return box;
  },
  /* live: how many robots run each block, and which one the followed robot is on */
  paintHeat() {
    if (!this.map) return;
    for (const [n, el] of this.map) { const h = el.querySelector('.heat'); if (h) h.remove(); el.classList.remove('run'); }
    if (!this.heat) return;
    for (const [n, k] of this.heat) { const el = this.map.get(n); if (!el) continue; const s = document.createElement('span'); s.className = 'heat'; s.textContent = '×' + AR(k); el.appendChild(s); }
    if (this.runNode) { const el = this.map.get(this.runNode); if (el) el.classList.add('run'); }
  },
  setHeat(W, followId, team) {
    if (!W) { this.heat = null; this.runNode = null; this.paintHeat(); return; }
    const m = new Map();
    for (const r of W.bots) if (r.alive && !r.out && r.at && (team == null || r.team === team)) m.set(r.at, (m.get(r.at) || 0) + 1);
    this.heat = m; const f = followId >= 0 ? W.bots[followId] : null, prev = this.runNode; this.runNode = f && f.alive && !f.out ? f.at : null;
    this.paintHeat();
    if (this.runNode && this.runNode !== prev) { const el = this.map && this.map.get(this.runNode); if (el) try { el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) {} }
  }
};

/* ---------- condition / target picker ---------- */
const Picker = {
  node: null, mode: '', c: null,
  cond(n) {
    this.node = n; this.mode = 'cond'; this.c = Object.assign({}, n.c);
    $('#pkT').firstChild.textContent = n.o === 'while' ? 'طالما…' : 'إذا…';
    this.draw(); sheet('pick', true);
  },
  target(n) { this.node = n; this.mode = 'tgt'; this.t = n.t; $('#pkT').firstChild.textContent = 'اقترب من…'; this.draw(); sheet('pick', true); },
  draw() {
    const L = Editor.L || {}; let h = '';
    if (this.mode === 'cond') {
      const c = this.c, conds = L.conds || [];
      h += '<h4>ماذا يتحسّس الروبوت؟</h4><div class="pkg">';
      for (const k of conds) h += `<button data-k="${k}" class="${c.k === k ? 'on' : ''}">${ico('s-' + (THING[k].icon || k))}${THING[k].n}</button>`;
      h += '</div>';
      const pl = Editor.placesFor(c.k);
      if (pl.length) { h += '<h4>أين؟</h4><div class="pkp">'; for (const p of pl) h += `<button data-p="${p}" class="${(c.p || 'F') === p ? 'on' : ''}">${PLACE[p]}</button>`; h += '</div>'; }
      if (c.k === 'role') { h += '<h4>أيّ لون؟</h4><div class="pkp">'; ROLE.forEach((r, i) => { h += `<button data-v="${i}" class="${(c.v | 0) === i ? 'on' : ''}" style="color:${i ? '#45e6ff' : '#ffb547'}">● ${r}</button>`; }); h += '</div>'; }
      h += `<h4>عكس الشرط</h4><div class="pkp"><button data-not="0" class="${c.not ? '' : 'on'}">كما هو</button><button data-not="1" class="${c.not ? 'on' : ''}">«ليس»</button></div>`;
      $('#pkPrev').textContent = (this.node.o === 'while' ? 'طالما ' : 'إذا ') + condText(c);
    } else {
      h += '<h4>نحو أيّ منارة؟</h4><div class="pkg">';
      for (const t of (L.tgts || [])) h += `<button data-t="${t}" class="${this.t === t ? 'on' : ''}">${ico('s-' + TGT_ICON[t])}${TGT[t]}</button>`;
      h += '</div><p style="font-size:12.5px;color:var(--mute);line-height:1.7;margin-top:10px">الروبوت يخطو خطوة واحدة نحو أقرب هدف من هذا النوع، ملتفّاً حول الجدران. البلّورة تُرى من ٥ خطوات والنار من ٥؛ الخلية والبوّابة والمنصّة والمخزن تُرى من أي مكان.</p>';
      $('#pkPrev').textContent = 'اقترب من ' + TGT[this.t];
    }
    $('#pkBody').innerHTML = h;
  },
  tap(el) {
    if (this.mode === 'cond') {
      const c = this.c;
      if (el.dataset.k) { c.k = el.dataset.k; const pl = Editor.placesFor(c.k); if (pl.length) { if (pl.indexOf(c.p) < 0) c.p = pl[0]; } else delete c.p; if (c.k === 'role' && c.v == null) c.v = 1; if (c.k !== 'role') delete c.v; }
      if (el.dataset.p) c.p = el.dataset.p;
      if (el.dataset.v) c.v = +el.dataset.v;
      if (el.dataset.not) { if (el.dataset.not === '1') c.not = 1; else delete c.not; }
    } else if (el.dataset.t) this.t = el.dataset.t;
    Sound.click(); this.draw();
  },
  ok() {
    Editor.snapshot();
    if (this.mode === 'cond') this.node.c = this.c; else this.node.t = this.t;
    sheet('pick', false); Editor.changed(); Tutor.ev('pick');
  }
};
