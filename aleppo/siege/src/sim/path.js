// خوارزميات المسارات: A* لكل روبوت، Dijkstra لمقارنة الممرات، BFS لضمان وجود طريق دائماً
import { W, H, idx, ix, iz } from './rules.js';

const D8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]];
const N = W * H;

// كومة ثنائية صغرى للأولويات
class Heap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(key, val) {
    const k = this.k, v = this.v; let i = k.length; k.push(key); v.push(val);
    while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= k[i]) break; [k[p], k[i]] = [k[i], k[p]]; [v[p], v[i]] = [v[i], v[p]]; i = p; }
  }
  pop() {
    const k = this.k, v = this.v, top = v[0]; const lk = k.pop(), lv = v.pop();
    if (k.length) {
      k[0] = lk; v[0] = lv; let i = 0;
      for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < k.length && k[l] < k[m]) m = l; if (r < k.length && k[r] < k[m]) m = r; if (m === i) break; [k[m], k[i]] = [k[i], k[m]]; [v[m], v[i]] = [v[i], v[m]]; i = m; }
    }
    return top;
  }
}

// cost(i) => كلفة دخول الخلية (Infinity = مغلقة). الحركة القطرية لا تقطع زوايا الجدران.
function canDiag(cost, x, z, dx, dz) { return cost(idx(x + dx, z)) < Infinity && cost(idx(x, z + dz)) < Infinity; }

const D8M = D8.map(([dx, dz, m]) => [-dx, dz, m]);
export function astar(cost, from, to, goalTest = null, mirror = false) {
  const DIRS = mirror ? D8M : D8;
  const g = new Float64Array(N).fill(Infinity), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const tx = ix(to), tz = iz(to), hfun = i => { const dx = Math.abs(ix(i) - tx), dz = Math.abs(iz(i) - tz); return Math.max(dx, dz) + 0.4142 * Math.min(dx, dz); };
  const open = new Heap(); g[from] = 0; open.push(hfun(from), from);
  let expanded = 0;
  while (open.size) {
    const c = open.pop(); if (closed[c]) continue; closed[c] = 1; expanded++;
    if (c === to || (goalTest && goalTest(c))) {
      const path = []; for (let p = c; p !== -1; p = came[p]) path.push(p); path.reverse();
      return { path, cost: g[c], expanded };
    }
    const x = ix(c), z = iz(c);
    for (const [dx, dz, m] of DIRS) {
      const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
      const n = idx(nx, nz), cn = cost(n); if (cn === Infinity || closed[n]) continue;
      if (dx && dz && !canDiag(cost, x, z, dx, dz)) continue;
      const ng = g[c] + m * cn; if (ng < g[n]) { g[n] = ng; came[n] = c; open.push(ng + hfun(n), n); }
    }
  }
  return { path: null, cost: Infinity, expanded };
}

// Dijkstra من الهدف إلى كل الخلايا: حقل كلفة لمقارنة الطرق المرجّحة
export function dijkstra(cost, sources) {
  const dist = new Float64Array(N).fill(Infinity), open = new Heap();
  for (const s of sources) { dist[s] = 0; open.push(0, s); }
  while (open.size) {
    const c = open.pop(); const x = ix(c), z = iz(c);
    for (const [dx, dz, m] of D8) {
      const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
      const n = idx(nx, nz), cn = cost(n); if (cn === Infinity) continue;
      if (dx && dz && !canDiag(cost, x, z, dx, dz)) continue;
      const nd = dist[c] + m * cn; if (nd < dist[n] - 1e-9) { dist[n] = nd; open.push(nd, n); }
    }
  }
  return dist;
}

// BFS: هل يوجد طريق؟ (4 اتجاهات، أشد صرامة من حركة الروبوت)
export function reachable(pass, from, targets) {
  const seen = new Uint8Array(N), q = [...from]; for (const f of from) seen[f] = 1;
  const T = new Set(targets);
  while (q.length) {
    const c = q.shift(); if (T.has(c)) return true;
    const x = ix(c), z = iz(c);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz; if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
      const n = idx(nx, nz); if (!seen[n] && pass(n)) { seen[n] = 1; q.push(n); }
    }
  }
  return false;
}
