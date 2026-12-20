// minimal-part solver for «تروس» levels: grows connected machines from the motor (iterative deepening)
const GE = require('../src/engine.js');
function skey(S) { return Object.keys(S.items).sort().map(k => k + ':' + (S.items[k].T || 'p' + S.items[k].r)).join(',') + '|' + S.belts.map(b => b.join('.')).sort().join(','); }
function moves(L, S) {
  const K = GE.kin(L, S), out = [];
  const conPeg = p => K.peg[p] != null;
  const hasAny = Object.keys(S.items).some(k => Math.floor(k / 3) === L.motorPeg);
  for (let p = 0; p < L.pegs.length; p++) {
    if (!hasAny && p !== L.motorPeg) continue;
    const layers = []; for (let l = 0; l < L.layers; l++) layers.push(l); if (L.pul) layers.push(2);
    for (const l of layers) {
      if (S.items[GE.key(p, l)]) continue;
      const opts = l === 2 ? Object.keys(L.pul || {}).map(r => ({ t: 'p', r: +r })) : Object.keys(L.inv || {}).map(T => ({ t: 'g', T: +T }));
      for (const it of opts) {
        if (GE.invLeft(L, S, it) <= 0) continue;
        if (GE.check(L, S, p, l, it)) continue;
        // connectivity: same axle as a driven peg, or meshes with a driven gear, or a pulley (belt later)
        let ok = conPeg(p) || (p === L.motorPeg);
        if (!ok && it.t === 'g') {
          for (const k in S.items) { const q = Math.floor(k / 3), ql = k % 3, x = S.items[k]; if (ql !== l || x.t !== 'g' || !conPeg(q)) continue; if (Math.abs(GE.dist(GE.pegPos(L, p), GE.pegPos(L, q)) - GE.R(it.T) - GE.R(x.T)) < 1e-6) { ok = true; break; } }
        }
        if (!ok && it.t === 'p') ok = true;
        if (ok) out.push(['i', p, l, it]);
      }
    }
  }
  if (L.belts && S.belts.length < L.belts) {
    const ps = Object.keys(S.items).filter(k => k % 3 === 2).map(k => Math.floor(k / 3));
    const used = new Set(); S.belts.forEach(b => { used.add(b[0]); used.add(b[1]); });
    for (const a of ps) for (const b of ps) if (a < b && !used.has(a) && !used.has(b) && (conPeg(a) || conPeg(b))) { out.push(['b', a, b, 0]); out.push(['b', a, b, 1]); }
  }
  return out;
}
function apply(S, m) { const T = GE.clone(S); if (m[0] === 'i') T.items[GE.key(m[1], m[2])] = Object.assign({}, m[3]); else T.belts.push([m[1], m[2], m[3]]); return T; }
function solve(L, maxN = 7, all = false) {
  GE.prep(L);
  const S0 = GE.fresh(L), sols = [];
  if (GE.judge(L, S0).pass) return { par: 0, sol: S0, trivial: true };
  for (let n = 1; n <= maxN; n++) {
    const seen = new Set(); let found = null, nodes = 0;
    (function dfs(S, d) {
      if (found && !all) return; if (nodes > 4e6) return;
      if (d === n) { nodes++; if (GE.judge(L, S).pass) { if (!found) found = S; sols.push(S); } return; }
      for (const m of moves(L, S)) { const T = apply(S, m), k = skey(T); if (seen.has(k)) continue; seen.add(k); dfs(T, d + 1); if (found && !all) return; }
    })(S0, 0);
    if (found) return { par: n, sol: found, count: sols.length };
  }
  return null;
}
function solList(L, S) {
  const items = Object.keys(S.items).filter(k => !S.items[k].lock).map(k => [Math.floor(k / 3), k % 3, S.items[k].t === 'g' ? S.items[k].T : -S.items[k].r]);
  return { items, belts: S.belts };
}
module.exports = { solve, solList, moves };
