// node test/dbg.js <id> '<json params>' [every]
const C = require('./load')(); const Lv = C.L.find(l => l.id === process.argv[2]);
const P = JSON.parse(process.argv[3] || '{}'); const every = +(process.argv[4] || 1);
const w = new C.CarWorld(Lv, P); w.run(); let n = 0, lt = -1;
while (w.state === 'run' && n < 60 * 120) { w.step(1 / 60); n++; if (w.t - lt >= every) { lt = w.t; const c = w.car; console.log(w.t.toFixed(1), w.act, w.last, c.x.toFixed(0), c.y.toFixed(0), (c.a * 57.3 % 360).toFixed(0), 'v', w.speed.toFixed(1), 'r', JSON.stringify(Array.isArray(w.reading) ? w.reading.map(v => Math.round(v)) : w.reading && Math.round(w.reading.d)), w.gapNow != null ? 'gap ' + w.gapNow.toFixed(0) : ''); } }
console.log(w.state, w.msg, w.t.toFixed(1), w.score);
