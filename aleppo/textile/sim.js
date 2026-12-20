// محاكاة «خربطها يا خياط»: هندسة التقاطعات + كهرباء الخيوط (موصل/عازل/قطب/مقاومة/ألياف ضوئية)
// كل خيط يصل بين بكرتين؛ البكرات تقف في ثقوب (slots) على لوح النول. التقاطع = تلامس خيطين مكشوفين.
export const TYPES = {
  gold:   { name: 'ذهبي موصل',  kind: 'C', col: '#f2b632' },
  white:  { name: 'أبيض عازل',  kind: 'I', col: '#cfc5b0' },
  red:    { name: 'أحمر موجب',  kind: 'C', pole: '+', col: '#e8352b' },
  blue:   { name: 'أزرق سالب',  kind: 'C', pole: '-', col: '#2f7bf0' },
  purple: { name: 'بنفسجي مقاومته عالية', kind: 'R', col: '#9b4fe0' },
  green:  { name: 'أخضر ألياف ضوئية', kind: 'F', col: '#2fd17a' }
};

function orient(a, b, c) { return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); }
export function segX(p1, p2, p3, p4) {
  const d1 = orient(p3, p4, p1), d2 = orient(p3, p4, p2), d3 = orient(p1, p2, p3), d4 = orient(p1, p2, p4);
  if (((d1 > 1e-9 && d2 < -1e-9) || (d1 < -1e-9 && d2 > 1e-9)) && ((d3 > 1e-9 && d4 < -1e-9) || (d3 < -1e-9 && d4 > 1e-9))) {
    const t = d1 / (d1 - d2); return [p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t];
  }
  // تراكب على خط واحد: نعدّه تلامساً (طول مشترك)
  if (Math.abs(d1) < 1e-9 && Math.abs(d2) < 1e-9) {
    const ax = Math.abs(p2[0] - p1[0]) > Math.abs(p2[1] - p1[1]) ? 0 : 1;
    const lo = Math.max(Math.min(p1[ax], p2[ax]), Math.min(p3[ax], p4[ax])), hi = Math.min(Math.max(p1[ax], p2[ax]), Math.max(p3[ax], p4[ax]));
    if (hi - lo > 1e-6) { const m = (lo + hi) / 2, t = (m - p1[ax]) / ((p2[ax] - p1[ax]) || 1); return [p1[0] + (p2[0] - p1[0]) * t, p1[1] + (p2[1] - p1[1]) * t]; }
  }
  return null;
}

// pos[s] = رقم الثقب للبكرة s؛ الخيط t يصل البكرتين 2t و 2t+1
export function crossings(L, pos) {
  const out = [], n = L.threads.length;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const p = segX(L.slots[pos[2 * i]], L.slots[pos[2 * i + 1]], L.slots[pos[2 * j]], L.slots[pos[2 * j + 1]]);
    if (p) out.push({ i, j, key: i + '-' + j, at: p });
  }
  return out;
}

// التقييم الكهربائي. tapes = مجموعة مفاتيح التقاطعات المعزولة
export function evaluate(L, pos, tapes = new Set()) {
  const th = L.threads.map(c => TYPES[c]), n = th.length, X = crossings(L, pos);
  const uf = (k) => { const p = [...Array(n).keys()]; const f = a => p[a] === a ? a : (p[a] = f(p[a])); return { f, u: (a, b) => { p[f(a)] = f(b); } }; };
  const conductive = (t, withR) => t.kind === 'C' || (withR && t.kind === 'R');
  const build = withR => { const U = uf(); for (const x of X) if (!tapes.has(x.key) && conductive(th[x.i], withR) && conductive(th[x.j], withR)) U.u(x.i, x.j); return U; };
  const A = build(false), B = build(true);
  const poles = U => { const m = new Map(); th.forEach((t, k) => { if (!t.pole) return; const r = U.f(k); const s = m.get(r) || new Set(); s.add(t.pole); m.set(r, s); }); return m; };
  const pa = poles(A), pb = poles(B);
  const shortRoot = r => (pa.get(r) || new Set()).size === 2, heatRoot = r => (pb.get(r) || new Set()).size === 2;
  for (const x of X) {
    const ti = th[x.i], tj = th[x.j];
    x.taped = tapes.has(x.key);
    if (x.taped) x.state = 'taped';
    else if (conductive(ti) && conductive(tj) && shortRoot(A.f(x.i))) x.state = 'short';
    else if (conductive(ti, 1) && conductive(tj, 1) && (ti.kind === 'R' || tj.kind === 'R') && heatRoot(B.f(x.i))) x.state = 'heat';
    else if (conductive(ti) && conductive(tj) && (pa.get(A.f(x.i)) || new Set()).size) x.state = 'live';
    else x.state = 'safe';
  }
  const live = th.map((t, k) => { const s = pa.get(A.f(k)); return s && s.size === 1 ? [...s][0] : s && s.size === 2 ? '±' : ''; });
  const short = X.some(x => x.state === 'short'), leak = X.some(x => x.state === 'live'), heat = X.some(x => x.state === 'heat');
  return { X, short, leak, heat, live, ok: !short && !leak, perfect: !short && !leak && !heat };
}

// أقل عدد تقاطعات موصلة يجب عزلها لإزالة القصر (null إن لم يكفِ العدد)
export function tapesNeeded(L, pos, max) {
  const base = evaluate(L, pos); if (base.ok) return { k: 0, set: new Set(), heat: base.heat };
  const cand = base.X.filter(x => x.state === 'short' || x.state === 'live').map(x => x.key);
  let best = null;
  const rec = (start, cur) => {
    if (cur.length > max || (best && cur.length >= best.k)) return;
    const e = evaluate(L, pos, new Set(cur)); if (e.ok) { best = { k: cur.length, set: new Set(cur), heat: e.heat }; return; }
    for (let i = start; i < cand.length; i++) rec(i + 1, [...cur, cand[i]]);
  };
  rec(0, []); return best;
}

// حلّال BFS: أقل عدد نقلات للوصول لدارة آمنة (مع الأشرطة المتاحة). يرجع {moves, perfectMoves}
export function solve(L, startPos, maxDepth = 7) {
  const S = L.slots.length, key = p => p.join(','), seen = new Set([key(startPos)]);
  let frontier = [startPos], d = 0, res = { moves: null, perfect: null };
  const check = p => { const t = tapesNeeded(L, p, L.tapes || 0); if (!t) return; if (res.moves == null) res.moves = d; if (!t.heat && res.perfect == null) res.perfect = d; };
  check(startPos);
  while (frontier.length && d < maxDepth && (res.moves == null || res.perfect == null)) {
    d++; const next = [];
    for (const p of frontier) {
      const used = new Set(p);
      for (let s = 0; s < p.length; s++) for (let h = 0; h < S; h++) {
        if (used.has(h)) continue; const q = p.slice(); q[s] = h; const k = key(q); if (seen.has(k)) continue; seen.add(k); next.push(q);
        if (res.moves == null || res.perfect == null) { const was = res.moves; check(q); }
      }
    }
    frontier = next;
  }
  return res;
}
