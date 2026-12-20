const SW = require('../src/engine.js');
function show(W) {
  const rows = [];
  for (let y = 0; y < W.h; y++) {
    let s = '';
    for (let x = 0; x < W.w; x++) {
      const r = W.bots.find(b => b.alive && !b.out && b.x === x && b.y === y);
      s += r ? (r.role ? '8624' : '^>v<')[r.d] : W.g[y][x];
    }
    rows.push(s);
  }
  return rows.join('\n');
}
function test(L, src, seeds, verbose) {
  const prog = typeof src === 'string' ? SW.parse(src) : src;
  const res = [];
  for (const seed of seeds || [L.seed || 7]) {
    const W = SW.make(L, prog, { seed });
    while (!W.done) { SW.step(W); if (verbose && W.tick % verbose === 0) console.log('t' + W.tick + '\n' + show(W)); }
    res.push({ seed, win: W.win, why: W.why, t: W.tick, out: W.out, put: W.put, lost: W.lost, fell: W.fell });
  }
  return res;
}
module.exports = { SW, show, test };
