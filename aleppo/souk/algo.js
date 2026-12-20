// خوارزميات البحث على شبكة السوق (نقية، بلا رسم) — كل دالة ترجع { path, order } حيث order = ترتيب الخانات المفحوصة
// الكلفة: خانة عادية 1، خانة زحمة 4. الحركة 4 اتجاهات
export const COST = { '.': 1, c: 4, S: 1, G: 1, '1': 1, '2': 1, '3': 1, '4': 1 };
export const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const passable = (g, x, y) => y >= 0 && y < g.length && x >= 0 && x < g[0].length && g[y][x] !== '#';
export const cost = (g, x, y) => COST[g[y][x]] ?? 1;
const key = (x, y) => y * 1000 + x;
const back = (prev, end) => { const p = []; let k = end; while (k != null) { p.push([k % 1000, Math.floor(k / 1000)]); k = prev.get(k); } return p.reverse(); };
export function pathCost(g, path) { let c = 0; for (let i = 1; i < path.length; i++) c += cost(g, path[i][0], path[i][1]); return c; }
// بحث بالعرض: يعدّ الخطوات فقط ويتجاهل الزحمة
export function bfs(g, s, t) {
  const prev = new Map([[key(...s), null]]), q = [s], order = [];
  while (q.length) { const [x, y] = q.shift(); order.push([x, y]); if (x === t[0] && y === t[1]) return { path: back(prev, key(x, y)), order };
    for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy; if (!passable(g, nx, ny) || prev.has(key(nx, ny))) continue; prev.set(key(nx, ny), key(x, y)); q.push([nx, ny]); } }
  return { path: null, order };
}
// طابور أولويات صغير
class PQ { constructor() { this.a = []; } push(v, p) { this.a.push([p, v]); let i = this.a.length - 1; while (i) { const j = (i - 1) >> 1; if (this.a[j][0] <= this.a[i][0]) break; [this.a[i], this.a[j]] = [this.a[j], this.a[i]]; i = j; } }
  pop() { const a = this.a, top = a[0], last = a.pop(); if (a.length) { a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[i], a[m]] = [a[m], a[i]]; i = m; } } return top[1]; }
  get size() { return this.a.length; } }
// بحث موزون عام: h = 0 → ديكسترا، h = مانهاتن → A*، wG = 0 → جشع (يتبع الرائحة فقط)
function weighted(g, s, t, { h = 0, wG = 1 } = {}) {
  const H = (x, y) => h * (Math.abs(x - t[0]) + Math.abs(y - t[1]));
  const dist = new Map([[key(...s), 0]]), prev = new Map([[key(...s), null]]), done = new Set(), pq = new PQ(), order = [];
  pq.push(s, H(...s));
  while (pq.size) { const [x, y] = pq.pop(), k = key(x, y); if (done.has(k)) continue; done.add(k); order.push([x, y]); if (x === t[0] && y === t[1]) return { path: back(prev, k), order };
    for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy; if (!passable(g, nx, ny)) continue; const nk = key(nx, ny); if (done.has(nk)) continue; const nd = dist.get(k) + cost(g, nx, ny);
      if (wG === 0 ? !prev.has(nk) : (!dist.has(nk) || nd < dist.get(nk))) { dist.set(nk, nd); prev.set(nk, k); pq.push([nx, ny], wG * nd + H(nx, ny)); } } }
  return { path: null, order };
}
export const dijkstra = (g, s, t) => weighted(g, s, t);
export const astar = (g, s, t) => weighted(g, s, t, { h: 1 });
export const greedyPlan = (g, s, t) => weighted(g, s, t, { h: 1, wG: 0 });
// الجشع الماشي: روبوت بلا خريطة كاملة، كل خطوة يختار الجار الأقرب للهدف (بالشم)، وإذا علق يرجع على أثره. طريقه = كل ما مشاه
export function greedy(g, s, t) {
  const seen = new Set([key(...s)]), stack = [s], walk = [s], order = [s];
  const H = ([x, y]) => Math.abs(x - t[0]) + Math.abs(y - t[1]);
  while (stack.length) { const cur = stack[stack.length - 1]; if (cur[0] === t[0] && cur[1] === t[1]) return { path: walk, order };
    const nb = DIRS.map(([dx, dy]) => [cur[0] + dx, cur[1] + dy]).filter(([x, y]) => passable(g, x, y) && !seen.has(key(x, y))).sort((a, b) => H(a) - H(b));
    if (nb.length) { const n = nb[0]; seen.add(key(...n)); stack.push(n); walk.push(n); order.push(n); }
    else { stack.pop(); if (stack.length) walk.push(stack[stack.length - 1]); } }
  return { path: null, order };
}
// جولة على عدة دكاكين: الجشع = أقرب دكانة أولاً؛ الأمثل = كل الترتيبات (4! = 24)
export function tour(g, s, shops, nearest = true) {
  const sp = (a, b) => dijkstra(g, a, b);
  const perms = a => a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map(p => [x, ...p]));
  const join = seq => { let path = [s], order = [], cur = s; for (const t of seq) { const r = sp(cur, t); path = path.concat(r.path.slice(1)); order = order.concat(r.order); cur = t; } return { path, order, seq }; };
  if (nearest) { let cur = s, left = shops.slice(), seq = []; while (left.length) { left.sort((a, b) => pathCost(g, sp(cur, a).path) - pathCost(g, sp(cur, b).path)); cur = left.shift(); seq.push(cur); } return join(seq); }
  let best = null; for (const p of perms(shops)) { const r = join(p); if (!best || pathCost(g, r.path) < pathCost(g, best.path)) best = r; } return best;
}
export function find(g, ch) { const out = []; g.forEach((row, y) => [...row].forEach((c, x) => { if (c === ch) out.push([x, y]); })); return out; }
