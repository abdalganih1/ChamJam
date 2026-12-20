// محرر البرمجة البصرية: كتل بأيقونات وكلمات قصيرة، سحب وإفلات، معاملات قابلة للتعديل، تراجع/إعادة، تحقق، وإبراز حيّ للكتلة المنفّذة
import { validate } from '../sim/program.js';
import { BOT, BOT_KEYS, LANES } from '../sim/rules.js';

let nid = 1; export const newId = () => 'b' + Date.now().toString(36) + (nid++);
const LANE_N = { N: 'شمال', M: 'وسط', S: 'نفق' };
const CLS_N = { shield: 'الدرع', speed: 'السرعة', engineer: 'المهندس', scout: 'الكشّاف', disruptor: 'المعطّل' };
export const CLS_ICON = { shield: '🛡️', speed: '⚡', engineer: '🔧', scout: '📡', disruptor: '🌀' };

// الشروط
export const CONDS = {
  trap_ahead: { i: '⚠️', n: 'فخ أمامي', who: 'bot' },
  enemy_near: { i: '👁️', n: 'عدو قريب', who: 'bot' },
  device_near: { i: '🗼', n: 'برج قريب', who: 'bot' },
  battery_lt: { i: '🔋', n: 'بطارية <', v: [20, 30, 50], suf: '%', who: 'bot' },
  hp_lt: { i: '❤️', n: 'صحة <', v: [30, 50, 70], suf: '%', who: 'bot' },
  need_repair: { i: '🔩', n: 'يوجد عطل', who: 'both' },
  gen_found: { i: '🔌', n: 'مولّد مكشوف', who: 'both' },
  core_threat: { i: '🚨', n: 'نواتي مهددة', who: 'both' },
  cp: { i: '🏁', n: 'عبرتُ الممر', who: 'bot' },
  enemies_at: { i: '👥', n: 'أعداء عند', dev: true, v: [2, 3, 4], pre: '≥', who: 'base' },
  trap_fired: { i: '💥', n: 'انطلق', dev: 'trap', who: 'base' },
  ally_at: { i: '🤝', n: 'حليف في', lane: true, who: 'both' },
  time_gt: { i: '⏱️', n: 'الوقت >', v: [20, 40, 60, 90], suf: 'ث', who: 'both' }
};
// الكتل
export const OPS = {
  if: { i: '❓', n: 'إذا', c: 1, kind: 'ctl', slots: ['then', 'else'] },
  when: { i: '⚡', n: 'عندما', c: 1, kind: 'ctl', slots: ['body'] },
  repeat: { i: '🔁', n: 'كرّر', kind: 'ctl', slots: ['body'], p: { n: [2, 3, 4, 5] } },
  wait: { i: '⏳', n: 'انتظر', kind: 'ctl', p: { s: [1, 2, 3, 5] } },
  move: { i: '➡️', n: 'تحرّك إلى', kind: 'bot', p: { to: ['core', 'home', 'gen', 'lane:N', 'lane:M', 'lane:S'] } },
  route: { i: '🔀', n: 'غيّر المسار', kind: 'both', p: { lane: ['N', 'M', 'S'] } },
  detect: { i: '📡', n: 'اكشف', kind: 'bot' },
  follow: { i: '👣', n: 'اتبع', kind: 'bot', p: { cls: ['shield', 'speed', 'engineer'] } },
  return: { i: '🔋', n: 'ارجع واشحن', kind: 'bot' },
  repair: { i: '🔧', n: 'أصلح', kind: 'bot' },
  pulse: { i: '🌀', n: 'نبضة تعطيل', kind: 'bot' },
  hold: { i: '✋', n: 'اثبت', kind: 'bot' },
  gate: { i: '🚪', n: 'البوابة', kind: 'base', dev: 'gate', p: { open: [false, true] } },
  device: { i: '⚡', n: 'شغّل بقوة', kind: 'base', dev: 'electric|magnet' },
  decoy_off: { i: '🎭', n: 'أطفئ الخدعة', kind: 'base', dev: 'decoy' },
  launch: { i: '🚀', n: 'أطلق', kind: 'base', p: { cls: ['speed', 'shield', 'engineer', 'scout', 'disruptor', ''] } }
};
const DEV_N = { gate: 'بوابة', electric: 'كهربائي', magnet: 'مغناطيس', decoy: 'خدعة', trap: 'فخ', detect: 'كشف' };
export function valText(k, v) {
  if (k === 'to') return v === 'core' ? '🎯 النواة' : v === 'home' ? '🏠 القاعدة' : v === 'gen' ? '🔌 المولّد' : '🛤️ ' + LANE_N[v.slice(5)];
  if (k === 'lane') return '🛤️ ' + LANE_N[v];
  if (k === 'cls') return v ? CLS_ICON[v] + ' ' + CLS_N[v] : 'الكل';
  if (k === 'open') return v ? 'افتح' : 'أغلق';
  if (k === 's') return v + 'ث';
  if (k === 'n') return '×' + v;
  if (k === 'dev') { if (!v) return '؟'; const [a, n] = v.split(':'); return DEV_N[a] + ' ' + n; }
  return String(v);
}
export function blockLabel(b) { const o = OPS[b.op]; if (!o) return ''; let s = o.n; if (b.c) s += ' ' + CONDS[b.c.k]?.n; return s; }

export function makeBlock(op, devRefs) {
  const o = OPS[op], b = { id: newId(), op };
  if (o.p) for (const [k, vals] of Object.entries(o.p)) b[k] = vals[0];
  if (o.dev) b.dev = devRefs.find(r => o.dev.split('|').includes(r.split(':')[0])) || null;
  if (o.c) b.c = { k: 'always' };
  for (const s of o.slots || []) b[s] = [];
  if (op === 'if' || op === 'when') b.c = defaultCond(devRefs);
  return b;
}
let condKind = 'bot';
function defaultCond(devRefs) { if (condKind === 'base') { const g = devRefs.find(r => r.startsWith('gate') || r.startsWith('decoy') || r.startsWith('electric')); return g ? { k: 'enemies_at', dev: g, v: 3 } : { k: 'core_threat' }; } return { k: 'trap_ahead' }; }

// --------- المحرر ---------
export class Editor {
  constructor(root, { onChange, sfx }) {
    this.root = root; this.onChange = onChange; this.sfx = sfx || (() => {});
    this.prog = []; this.kind = 'bot'; this.cls = 'shield'; this.devRefs = []; this.undoS = []; this.redoS = []; this.errs = []; this.live = new Set(); this.sel = null; this.maxBlocks = 12;
    root.innerHTML = `<div class="ed-pal"></div><div class="ed-main"><div class="ed-prog"></div><div class="ed-trash" title="احذف">🗑️</div></div>`;
    this.pal = root.querySelector('.ed-pal'); this.area = root.querySelector('.ed-prog'); this.trash = root.querySelector('.ed-trash');
    this.drag = null;
    root.addEventListener('pointermove', e => this.dragMove(e)); addEventListener('pointerup', e => this.dragEnd(e)); addEventListener('pointercancel', e => this.dragEnd(e, true));
  }
  load(prog, kind, cls, devRefs) {
    this.prog = JSON.parse(JSON.stringify(prog || [])); this.kind = kind; this.cls = cls; this.devRefs = devRefs; condKind = kind; this.undoS = []; this.redoS = []; this.sel = null; this.render();
  }
  count(list = this.prog) { let n = 0; for (const b of list) { n++; for (const s of OPS[b.op]?.slots || []) n += this.count(b[s] || []); } return n; }
  push() { this.undoS.push(JSON.stringify(this.prog)); if (this.undoS.length > 60) this.undoS.shift(); this.redoS = []; }
  undo() { if (!this.undoS.length) return; this.redoS.push(JSON.stringify(this.prog)); this.prog = JSON.parse(this.undoS.pop()); this.changed(); }
  redo() { if (!this.redoS.length) return; this.undoS.push(JSON.stringify(this.prog)); this.prog = JSON.parse(this.redoS.pop()); this.changed(); }
  setProg(p) { this.push(); this.prog = JSON.parse(JSON.stringify(p)); this.changed(); }
  changed() { this.render(); this.onChange && this.onChange(this.prog); }
  find(id, list = this.prog, parent = null, key = null) { for (let i = 0; i < list.length; i++) { const b = list[i]; if (b.id === id) return { b, list, i, parent, key }; for (const s of OPS[b.op]?.slots || []) { const r = this.find(id, b[s] || [], b, s); if (r) return r; } } return null; }
  listOf(pid, key) { if (pid === 'root') return this.prog; const r = this.find(pid); return r ? r.b[key] : null; }
  palette() {
    const ops = Object.entries(OPS).filter(([k, o]) => o.kind === 'ctl' || o.kind === 'both' || o.kind === this.kind)
      .filter(([k]) => !(k === 'pulse' && this.cls !== 'disruptor') && !(k === 'repair' && this.kind === 'bot' && this.cls !== 'engineer') && !(k === 'detect' && this.kind === 'bot' && !['scout', 'speed', 'shield', 'engineer', 'disruptor'].includes(this.cls)));
    this.pal.innerHTML = ops.map(([k, o]) => `<div class="pb k-${o.kind}" data-op="${k}"><b>${o.i}</b><span>${o.n}</span></div>`).join('');
    this.pal.querySelectorAll('.pb').forEach(el => el.addEventListener('pointerdown', e => { e.preventDefault(); this.dragStart(e, { op: el.dataset.op }, el); }));
  }
  render() {
    this.palette();
    const dv = this.devRefs; this.errs = validate(this.prog, this.kind === 'base' ? 'base' : 'bot', dv.map(r => { const [k, n] = r.split(':'); return { k, label: +n }; }));
    const errIds = new Map(this.errs.map(e => [e.id, e.msg]));
    const total = this.count(); const rows = Math.max(4, total + this.emptySlots(this.prog) + 1);
    this.area.style.setProperty('--rows', rows);
    const html = (list, pid, key, depth) => {
      let h = `<div class="lst" data-pid="${pid}" data-key="${key}">`;
      if (!list.length) h += `<div class="ph" data-pid="${pid}" data-key="${key}">${depth ? (key === 'else' ? 'وإلا…' : 'ضع الأوامر هنا') : 'اسحب كتلة إلى هنا'}</div>`;
      for (const b of list) {
        const o = OPS[b.op]; if (!o) continue;
        const err = errIds.get(b.id), live = this.live.has(b.id);
        h += `<div class="blk k-${o.kind}${err ? ' err' : ''}${live ? ' live' : ''}${this.sel === b.id ? ' sel' : ''}" data-id="${b.id}"><div class="row"><i class="grip">⋮⋮</i><b>${o.i}</b><span>${o.n}</span>`;
        if (b.c) { const C = CONDS[b.c.k]; h += `<em class="chip cond" data-f="c">${C ? C.i + ' ' + C.n : '؟'}</em>`; if (C?.dev) h += `<em class="chip" data-f="c.dev">${valText('dev', b.c.dev)}</em>`; if (C?.v) h += `<em class="chip" data-f="c.v">${C.pre || ''}${b.c.v ?? C.v[0]}${C.suf || ''}</em>`; if (C?.lane) h += `<em class="chip" data-f="c.lane">${valText('lane', b.c.lane || 'M')}</em>`; }
        if (o.dev) h += `<em class="chip" data-f="dev">${valText('dev', b.dev)}</em>`;
        if (o.p) for (const k of Object.keys(o.p)) { if (b.op === 'route' && k === 'lane' && this.kind === 'base') { h += `<em class="chip" data-f="cls">${valText('cls', b.cls || 'speed')}</em>`; } h += `<em class="chip" data-f="${k}">${valText(k, b[k])}</em>`; }
        if (err) h += `<em class="emsg">${err}</em>`;
        h += `</div>`;
        for (const s of o.slots || []) { if (s === 'else') h += `<div class="elselbl">وإلا</div>`; h += html(b[s] || [], b.id, s, depth + 1); }
        h += `</div>`;
      }
      return h + '</div>';
    };
    this.area.innerHTML = html(this.prog, 'root', 'root', 0);
    this.area.querySelectorAll('.blk').forEach(el => {
      const row = el.querySelector(':scope > .row');
      row.addEventListener('pointerdown', e => { if (e.target.closest('.chip')) return; e.preventDefault(); e.stopPropagation(); this.dragStart(e, { move: el.dataset.id }, row); });
    });
    this.area.querySelectorAll('.chip').forEach(ch => ch.addEventListener('click', e => { e.stopPropagation(); this.cycle(ch.closest('.blk').dataset.id, ch.dataset.f); }));
    this.fit();
  }
  emptySlots(list) { let n = 0; for (const b of list) for (const s of OPS[b.op]?.slots || []) { if (!(b[s] || []).length) n++; n += this.emptySlots(b[s] || []); if (s === 'else') n += .6; } return n; }
  // يملأ الارتفاع المتاح بلا تمرير: ارتفاع السطر يتقلص مع زيادة الكتل
  fit() {
    const h = this.area.clientHeight || 200, lines = this.area.querySelectorAll('.row, .ph, .elselbl').length || 1;
    const rh = Math.max(20, Math.min(40, Math.floor((h - 8) / (lines + .3)) - 3));
    this.area.style.setProperty('--rh', rh + 'px');
  }
  cycle(id, f) {
    const r = this.find(id); if (!r) return; const b = r.b, o = OPS[b.op]; this.push();
    const next = (arr, v) => arr[(arr.indexOf(v) + 1) % arr.length];
    if (f === 'c') { const keys = Object.keys(CONDS).filter(k => CONDS[k].who === 'both' || CONDS[k].who === (this.kind === 'base' ? 'base' : 'bot')); const k = next(keys, b.c.k); const C = CONDS[k]; b.c = { k }; if (C.v) b.c.v = C.v[0]; if (C.dev) b.c.dev = this.devRefs.find(x => C.dev === true ? /^(gate|decoy|electric|magnet|detect|trap)/.test(x) : x.startsWith(C.dev)) || null; if (C.lane) b.c.lane = 'M'; }
    else if (f === 'c.v') b.c.v = next(CONDS[b.c.k].v, b.c.v);
    else if (f === 'c.lane') b.c.lane = next(['N', 'M', 'S'], b.c.lane || 'M');
    else if (f === 'c.dev') { const C = CONDS[b.c.k]; const opts = this.devRefs.filter(x => C.dev === true ? /^(gate|decoy|electric|magnet|detect|trap)/.test(x) : x.startsWith(C.dev)); b.c.dev = opts.length ? next(opts, b.c.dev) : null; }
    else if (f === 'dev') { const opts = this.devRefs.filter(x => o.dev.split('|').includes(x.split(':')[0])); b.dev = opts.length ? next(opts, b.dev) : null; }
    else if (f === 'cls' && b.op === 'route') b.cls = next(BOT_KEYS, b.cls || 'speed');
    else if (o.p && o.p[f]) b[f] = next(o.p[f], b[f]);
    this.sfx('click'); this.changed();
  }
  // ---- السحب والإفلات ----
  dragStart(e, what, srcEl) {
    const r = srcEl.getBoundingClientRect();
    this.drag = { what, x0: e.clientX, y0: e.clientY, started: false, srcEl, w: r.width, pid: e.pointerId };
  }
  dragMove(e) {
    const d = this.drag; if (!d) return;
    if (!d.started) { if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6) return; d.started = true; const g = d.ghost = d.srcEl.cloneNode(true); g.classList.add('ghost'); g.style.width = Math.min(d.w, 220) + 'px'; document.body.appendChild(g); if (d.what.move) { const el = this.area.querySelector(`[data-id="${d.what.move}"]`); el && el.classList.add('dragging'); } this.root.classList.add('dragging-on'); }
    d.ghost.style.transform = `translate(${e.clientX - 20}px, ${e.clientY - 16}px)`;
    this.area.querySelectorAll('.drop-b,.drop-a,.drop-in').forEach(x => x.classList.remove('drop-b', 'drop-a', 'drop-in'));
    this.trash.classList.toggle('hot', this.overTrash(e));
    const t = this.target(e); d.t = t; if (t) t.el.classList.add(t.cls);
  }
  overTrash(e) { const r = this.trash.getBoundingClientRect(); return e.clientX >= r.left - 10 && e.clientX <= r.right + 10 && e.clientY >= r.top - 10 && e.clientY <= r.bottom + 10; }
  target(e) {
    const el = document.elementFromPoint(e.clientX, e.clientY); if (!el || !this.area.contains(el)) return null;
    const ph = el.closest('.ph'); if (ph) return { el: ph, cls: 'drop-in', pid: ph.dataset.pid, key: ph.dataset.key, at: 0 };
    const row = el.closest('.row'); if (row) { const blk = row.parentElement, id = blk.dataset.id, f = this.find(id); if (!f) return null; const r = row.getBoundingClientRect(), after = e.clientY > r.top + r.height / 2; const lst = blk.parentElement; return { el: row, cls: after ? 'drop-a' : 'drop-b', pid: lst.dataset.pid, key: lst.dataset.key, at: f.i + (after ? 1 : 0) }; }
    // في الفراغ أسفل البرنامج: إلحاق بالجذر
    return { el: this.area.querySelector('.lst'), cls: 'drop-in', pid: 'root', key: 'root', at: this.prog.length };
  }
  dragEnd(e, cancel) {
    const d = this.drag; if (!d) return; this.drag = null; this.root.classList.remove('dragging-on'); this.trash.classList.remove('hot');
    if (d.ghost) d.ghost.remove();
    if (!d.started) { // نقرة: إضافة سريعة أو تحديد
      if (d.what.op) this.insert(d.what, 'root', 'root', this.prog.length);
      else if (d.what.move) { this.sel = this.sel === d.what.move ? null : d.what.move; this.render(); }
      return;
    }
    if (cancel) return this.render();
    if (d.what.move && this.overTrash(e)) { const f = this.find(d.what.move); if (f) { this.push(); f.list.splice(f.i, 1); this.sfx('remove'); this.changed(); } return; }
    const t = d.t; if (!t) return this.render();
    this.insert(d.what, t.pid, t.key, t.at);
  }
  insert(what, pid, key, at) {
    if (what.op && this.count() >= this.maxBlocks) { this.flash('الحد ' + this.maxBlocks + ' كتلة'); this.sfx('bad'); return; }
    const list = this.listOf(pid, key); if (!list) return;
    this.push();
    let b;
    if (what.op) b = makeBlock(what.op, this.devRefs);
    else { const f = this.find(what.move); if (!f) return; if (pid !== 'root' && (pid === what.move || this.find(pid, [f.b]))) { this.undoS.pop(); return this.render(); } b = f.b; if (f.list === list && f.i < at) at--; f.list.splice(f.i, 1); }
    list.splice(Math.min(at, list.length), 0, b); this.sfx('snap'); this.changed();
  }
  deleteSel() { if (!this.sel) return; const f = this.find(this.sel); if (!f) return; this.push(); f.list.splice(f.i, 1); this.sel = null; this.sfx('remove'); this.changed(); }
  flash(msg) { const m = document.createElement('div'); m.className = 'ed-flash'; m.textContent = msg; this.root.appendChild(m); setTimeout(() => m.remove(), 1600); }
  setLive(ids) { const s = new Set(ids || []); let same = s.size === this.live.size; if (same) for (const x of s) if (!this.live.has(x)) { same = false; break; } if (same) return; this.live = s; this.area.querySelectorAll('.blk').forEach(el => el.classList.toggle('live', s.has(el.dataset.id))); }
}
export { CLS_N, LANE_N };
