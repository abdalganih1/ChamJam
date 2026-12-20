/* =====================================================================
   «مطبخ الروبوت» — kitchen engine (KE). Deterministic, node-testable.
   Programs are card lists; each robot runs its own list (+ shared recipe
   functions). Control cards are free, every action card costs ticks.
   Shared stations (sink, board, stove, oven) hold one robot at a time,
   the hand-off shelf blocks when empty/full — so several robots can wait,
   bump into each other or deadlock, like a real kitchen.
   ===================================================================== */
const KE = (function () {
  const DUR = { take: 1, wash: 1, chop: 1, fry: 2, put: 1, bake: 3, serve: 1, pour: 1, stir: 1, heat: 1, wait: 1, pass: 1, recv: 1, dm: 1, tk: 1, sh: 1, rs: 1 };
  const AT = { take: 'pantry', wash: 'sink', chop: 'board', fry: 'stove', put: 'plate', bake: 'oven', serve: 'window', pour: 'plate', stir: 'plate', heat: 'stove', wait: 'plate', pass: 'shelf', recv: 'shelf', dm: 'plate', tk: 'board', sh: 'plate', rs: 'plate' };
  const EXCL = { sink: 1, board: 1, stove: 1, oven: 1 };
  const TOK = { w: 'wash', c: 'chop', f: 'fry', p: 'put', b: 'bake', s: 'serve', st: 'stir', h: 'heat', z: 'wait', ps: 'pass', rv: 'recv', dm: 'dm', tk: 'tk', sh: 'sh', rs: 'rs' };
  const REV = {}; for (const k in TOK) REV[TOK[k]] = k;
  const BEAT = { dm: 1, tk: 1, sh: 1, rs: 1 };
  const TICKET = { orders: 1, veg: 1, spicy: 1, big: 1 };
  const MAXN = 80, ROOM = 20;

  /* ---------- text notation  (tests, levels, storage, share links) ----------
     t.bread  w c f p b s st h z ps rv dm tk sh rs  o.flour.2   3{..}  ?veg{..}:{..}  @orders{..}  F0  */
  function parse(src) {
    const T = String(src || '').match(/\d+\{|\?!?[a-z_.0-9]+\{|@!?[a-z_.0-9]+\{|\}:\{|\}|F\d|[a-z]+(?:\.[a-z0-9_]+)*/g) || [];
    let i = 0;
    function seq() { const out = []; while (i < T.length && T[i] !== '}' && T[i] !== '}:{') { const n = node(); if (n) out.push(n); } return out; }
    function node() {
      const t = T[i++]; let m;
      if ((m = /^(\d+)\{$/.exec(t))) { const b = seq(); i++; return { t: 'rep', n: Math.max(1, Math.min(20, +m[1])), b }; }
      if ((m = /^\?(!?[a-z_.0-9]+)\{$/.exec(t))) { const b = seq(); let e = null; if (T[i] === '}:{') { i++; e = seq(); } i++; return { t: 'if', c: m[1], b, e }; }
      if ((m = /^@(!?[a-z_.0-9]+)\{$/.exec(t))) { const b = seq(); i++; return { t: 'while', c: m[1], b }; }
      if ((m = /^F(\d)$/.exec(t))) return { t: 'call', f: +m[1] };
      const p = t.split('.');
      if (p[0] === 't' && p[1]) return { t: 'take', i: p[1] };
      if (p[0] === 'o' && p[1]) return { t: 'pour', i: p[1], q: Math.max(1, Math.min(8, +p[2] || 2)) };
      if (TOK[p[0]]) return { t: TOK[p[0]] };
      return null;
    }
    return seq();
  }
  function str(list) {
    return (list || []).map(n => {
      if (n.t === 'rep') return n.n + '{' + str(n.b) + '}';
      if (n.t === 'if') return '?' + n.c + '{' + str(n.b) + '}' + (n.e ? ':{' + str(n.e) + '}' : '');
      if (n.t === 'while') return '@' + n.c + '{' + str(n.b) + '}';
      if (n.t === 'call') return 'F' + n.f;
      if (n.t === 'take') return 't.' + n.i;
      if (n.t === 'pour') return 'o.' + n.i + '.' + n.q;
      return REV[n.t] || '';
    }).join(' ');
  }
  function count(list) { let n = 0; for (const b of list || []) { n++; if (b.b) n += count(b.b); if (b.e) n += count(b.e); } return n; }
  function countAll(progs, fns) { let n = 0; for (const p of progs || []) n += count(p); for (const f of fns || []) n += count(f); return n; }
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  // every token used (palette derivation, tests)
  function tokens(list, out) {
    out = out || new Set();
    for (const n of list || []) {
      if (n.t === 'rep') { out.add('rep'); tokens(n.b, out); }
      else if (n.t === 'if') { out.add('if'); out.add('c:' + n.c); tokens(n.b, out); tokens(n.e, out); }
      else if (n.t === 'while') { out.add('while'); out.add('c:' + n.c); tokens(n.b, out); }
      else if (n.t === 'call') out.add('F' + n.f);
      else out.add(str([n]));
    }
    return out;
  }

  /* ---------- world ---------- */
  function vessel(L, sh) {
    const k = L.vessel || 'plate';
    if (k === 'bowl') return { k, mix: {}, st: 0, b: 0 };
    if (k === 'pot') return { k, temp: sh.temp != null ? sh.temp : ROOM, bp: sh.bp || 100, water: 6, items: [], boiled: false };
    if (k === 'beat') return { k, seq: [] };
    return { k: 'plate', items: [] };
  }
  const empty = v => v.k === 'bowl' ? !Object.keys(v.mix).some(k => v.mix[k]) && !v.st : v.k === 'beat' ? true : !v.items.length;
  function make(L, si, progs, fns) {
    const sh = (L.shifts || [{ orders: L.orders || [] }])[si || 0];
    const S = { L, si: si || 0, sh, tick: 0, rs: [], orders: [], occ: {}, shelf: [], cap: L.shelf || 2, ev: [], end: false, ok: false, err: null,
      fns: fns || [], served: 0, maxT: L.maxT || 400, beat: L.beat ? L.beat.split(' ') : null, log: [] };
    (sh.orders || []).forEach((d, k) => S.orders.push({ k, d, dish: FOOD.D[d], served: false, by: -1 }));
    const n = L.robots || 1;
    for (let r = 0; r < n; r++) S.rs.push({ i: r, stack: [{ list: (progs && progs[r]) || [], i: 0, k: 'main' }], pend: null, until: 0, held: null, ves: vessel(L, sh), ticket: -1, at: 'home', waitT: 0, done: false, beat: [], node: null, acted: 0, waited: false });
    return S;
  }
  function fail(S, r, code, info) { if (S.end) return; S.end = true; S.ok = false; S.err = Object.assign({ code, r: r ? r.i : -1, node: r ? (r.pend || r.node) : null, tick: S.tick }, info || {}); S.ev.push({ r: r ? r.i : -1, a: 'fail', code }); }

  function claim(S, r) {
    if (r.ticket >= 0) return;
    const o = S.orders.find(o => !o.served && o.by < 0);
    if (o) { o.by = r.i; r.ticket = o.k; S.ev.push({ r: r.i, a: 'claim', k: o.k }); }
  }
  function cond(S, r, c) {
    const neg = c[0] === '!'; if (neg) c = c.slice(1);
    let v = false;
    if (TICKET[c] || c.indexOf('is.') === 0) {
      claim(S, r);
      const o = r.ticket >= 0 ? S.orders[r.ticket] : null;
      if (c === 'orders') v = !!o;
      else if (!o) v = false;
      else if (c.indexOf('is.') === 0) v = o.d === c.slice(3);
      else v = !!o.dish[c];
    } else if (c === 'boil') v = r.ves.k === 'pot' && r.ves.temp >= r.ves.bp;
    else if (c === 'hot') v = r.ves.k === 'pot' && r.ves.temp > 80;
    else if (c === 'held') v = !!r.held;
    else if (c === 'shelf') v = S.shelf.some(x => x.from !== r.i);
    return neg ? !v : v;
  }

  // walk the program until the next action card (control cards cost no time)
  function fetch(S, r) {
    let ops = 0;
    for (;;) {
      if (++ops > 500) { fail(S, r, 'spin'); return null; }
      const f = r.stack[r.stack.length - 1];
      if (!f) return null;
      if (f.i >= f.list.length) {
        if (f.k === 'rep' && --f.left > 0) { f.i = 0; f.it = (f.it || 1) + 1; continue; }
        if (f.k === 'while') { if (cond(S, r, f.node.c)) { f.i = 0; f.it = (f.it || 1) + 1; continue; } }
        r.stack.pop(); continue;
      }
      const n = f.list[f.i++];
      if (n.t === 'rep') { if (n.n > 0 && n.b.length) r.stack.push({ list: n.b, i: 0, k: 'rep', left: n.n, it: 1, node: n }); continue; }
      if (n.t === 'if') { const ok = cond(S, r, n.c); S.ev.push({ r: r.i, a: 'cond', node: n, v: ok }); r.stack.push({ list: ok ? n.b : (n.e || []), i: 0, k: 'blk', node: n }); continue; }
      if (n.t === 'while') { if (cond(S, r, n.c)) r.stack.push({ list: n.b, i: 0, k: 'while', it: 1, node: n }); continue; }
      if (n.t === 'call') {
        const body = S.fns[n.f]; if (!body) continue;
        if (r.stack.filter(x => x.k === 'call').length >= 12) { r.node = n; fail(S, r, 'deep'); return null; }
        r.stack.push({ list: body, i: 0, k: 'call', node: n }); continue;
      }
      return n;
    }
  }

  // try to start one action; returns 'wait' when blocked
  function exec(S, r, n) {
    const a = n.t, at = AT[a], d = DUR[a] || 1, v = r.ves;
    if (EXCL[at]) { const o = S.occ[at]; if (o && o.until >= S.tick && o.by !== r.i) return 'wait'; }
    let ex = null;
    if (a === 'pass') { if (!r.held) return fail(S, r, 'empty'); if (S.shelf.length >= S.cap) return 'wait'; }
    if (a === 'recv') { if (r.held) return fail(S, r, 'full'); if (!S.shelf.some(x => x.from !== r.i)) return 'wait'; }
    switch (a) {
      case 'take': if (r.held) return fail(S, r, 'full', { want: n.i }); r.held = FOOD.item(n.i); break;
      case 'wash': if (!r.held) return fail(S, r, 'empty'); r.held.w++; break;
      case 'chop': if (!r.held) return fail(S, r, 'empty'); r.held.c++; break;
      case 'fry': if (!r.held) return fail(S, r, 'empty'); r.held.f++; break;
      case 'put':
        if (!r.held) return fail(S, r, 'empty');
        if (v.k === 'bowl') return fail(S, r, 'bowlPut');
        v.items.push(r.held); ex = { item: r.held }; r.held = null; break;
      case 'bake':
        if (empty(v)) return fail(S, r, 'bakeEmpty');
        if (v.k === 'plate') v.items.forEach(it => it.b++); else if (v.k === 'bowl') v.b++; else return fail(S, r, 'noOven');
        break;
      case 'serve': {
        if (v.k === 'beat') return fail(S, r, 'noOven');
        if (empty(v)) return fail(S, r, 'serveEmpty');
        let o = r.ticket >= 0 ? S.orders[r.ticket] : null;
        if (!o) o = S.orders.find(o => !o.served && o.by < 0 && FOOD.match(o.dish.want, v)) || S.orders.find(o => !o.served && o.by < 0);
        if (!o) return fail(S, r, 'noOrder', { got: clone(v) });
        if (!FOOD.match(o.dish.want, v)) return fail(S, r, 'wrong', { k: o.k, want: o.dish.want, got: clone(v) });
        o.served = true; o.by = r.i; o.t = S.tick; S.served++; r.ticket = -1; ex = { k: o.k, got: clone(v) }; r.ves = vessel(S.L, S.sh);
        break;
      }
      case 'pour': if (v.k !== 'bowl') return fail(S, r, 'noBowl'); v.mix[n.i] = (v.mix[n.i] || 0) + n.q; break;
      case 'stir': if (v.k !== 'bowl') return fail(S, r, 'noBowl'); v.st++; break;
      case 'heat':
        if (v.k !== 'pot') return fail(S, r, 'noPot');
        if (v.temp < v.bp) { v.temp = Math.min(v.bp, v.temp + 20); if (v.temp >= v.bp) v.boiled = true; }
        else { v.boiled = true; v.items.forEach(it => it.k++); v.water--; ex = { boil: 1 }; if (v.water <= 0) return fail(S, r, 'dry'); }
        break;
      case 'wait': if (v.k === 'pot') v.temp = Math.max(ROOM, v.temp - 10); break;
      case 'pass': S.shelf.push({ item: r.held, from: r.i }); ex = { item: r.held }; r.held = null; break;
      case 'recv': { const j = S.shelf.findIndex(x => x.from !== r.i); r.held = S.shelf.splice(j, 1)[0].item; break; }
      default:
        if (BEAT[a]) {
          if (!S.beat) return fail(S, r, 'noBeat');
          r.beat.push(a); const j = r.beat.length - 1;
          if (S.beat[j] !== a) return fail(S, r, 'beat', { j, want: S.beat[j] || null });
        }
    }
    if (EXCL[at]) S.occ[at] = { by: r.i, until: S.tick + d - 1 };
    r.until = S.tick + d - 1; r.at = at; r.acted++;
    S.ev.push(Object.assign({ r: r.i, a, node: n, at, d }, ex || {}));
    return 'ok';
  }

  function step(S) {
    if (S.end) return S;
    S.ev = []; S.tick++;
    const live = S.rs.filter(r => !r.done).sort((a, b) => (b.waitT - a.waitT) || (a.i - b.i));
    let moved = false, busy = false;
    for (const r of live) {
      r.waited = false;
      if (r.until >= S.tick) { busy = true; continue; }
      if (!r.pend) {
        r.pend = fetch(S, r); if (S.end) return S;
        if (!r.pend) { r.done = true; r.node = null; S.ev.push({ r: r.i, a: 'done' }); moved = true; continue; }
      }
      r.node = r.pend;
      const res = exec(S, r, r.pend); if (S.end) return S;
      if (res === 'wait') { r.waitT++; r.waited = true; S.ev.push({ r: r.i, a: 'block', node: r.pend, at: AT[r.pend.t] }); }
      else { r.waitT = 0; r.pend = null; moved = true; }
    }
    if (S.rs.every(r => r.done)) {
      if (S.beat) { const bad = S.rs.find(r => r.beat.length < S.beat.length); if (bad) { fail(S, bad, 'beatShort', { j: bad.beat.length }); return S; } }
      else if (S.served < S.orders.length) { fail(S, null, 'unserved', { left: S.orders.length - S.served }); return S; }
      S.end = true; S.ok = true; S.time = Math.max.apply(null, S.rs.map(r => r.until)); S.ev.push({ r: -1, a: 'win' }); return S;
    }
    if (!moved && !busy && live.length && live.every(r => r.done || r.waited)) { fail(S, live.find(r => r.waited), 'deadlock'); return S; }
    if (S.tick >= S.maxT) fail(S, S.rs.find(r => !r.done), 'timeout');
    return S;
  }
  function run(L, si, progs, fns) {
    const S = make(L, si, progs, fns);
    while (!S.end) step(S);
    return S;
  }
  // every shift must pass; time = sum of ticks over shifts
  function runAll(L, progs, fns) {
    const out = { ok: true, ticks: 0, shifts: [] };
    const n = (L.shifts || [1]).length;
    for (let si = 0; si < n; si++) {
      const S = run(L, si, progs, fns);
      out.shifts.push({ ok: S.ok, ticks: S.ok ? S.time : S.tick, err: S.err, served: S.served });
      out.ticks += S.ok ? S.time : S.tick;
      if (!S.ok) { out.ok = false; out.fail = si; out.err = S.err; break; }
    }
    return out;
  }
  return { parse, str, count, countAll, clone, tokens, make, step, run, runAll, cond, DUR, AT, TOK, REV, BEAT, MAXN };
})();
if (typeof module !== 'undefined') module.exports = KE;
