// headless solvability check: node test/sim.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = ['core.js', 'levels.js', 'car.js', 'arm.js', 'labs.js'].map(f => fs.readFileSync(path.join(__dirname, '../src', f), 'utf8')).join('\n');
const ctx = { console, Math, JSON, performance: { now: () => 0 }, localStorage: { getItem: () => null, setItem() {} }, navigator: { userAgent: '' }, document: { createElement: () => ({ getContext: () => ({}) }), querySelector: () => null, querySelectorAll: () => [] }, window: {} };
vm.createContext(ctx);
vm.runInContext(src.replace(/^const /gm, 'var ').replace(/^class (\w+)/gm, 'var $1 = class $1') + '\nSound.ctx=null;', ctx);
const { L, CarWorld, ArmWorld } = ctx;
const only = process.argv[2];
let bad = 0;
for (const Lv of L) {
  if (only && Lv.id !== only) continue;
  if (!['seq', 'us', 'ir', 'ldr'].includes(Lv.kind)) continue;
  if (Lv.manual) continue;
  let P;
  const c = Lv.ctrl || {}, d = Lv.def || {}, A = Array.isArray;
  if (Lv.kind === 'seq') P = { prog: Lv.sol.map(b => b.slice()), loop: Lv.solLoop || 1 };
  else if (Lv.kind === 'us') P = Object.assign({ th: c.th && c.th[2], speed: A(c.speed) ? c.speed[2] : c.speed, act: c.act && c.act[0], ang: c.ang && c.ang[0], want: c.want && c.want[2], kp: c.kp && c.kp[2] }, Lv.sol);
  else if (Lv.kind === 'ir') P = Object.assign({ speed: A(c.speed) ? c.speed[2] : c.speed, tb: d.tb, n: 1 }, Lv.sol);
  else P = Object.assign({ wire: A(c.wire) ? d.wire : c.wire, gain: A(c.gain) ? c.gain[2] : c.gain, base: A(c.base) ? c.base[2] : (c.base || 0) }, Lv.sol || {});
  const run = (P, herd) => { const w = new CarWorld(Lv, P); w.run(); let n = 0; while (w.state === 'run' && n < 60 * 200) { if (herd) herd(w); w.step(1 / 60); n++; } return w; };
  let herd = null;
  if (Lv.lamps && Lv.lamps.some(l => l[3] === 'drag')) {
    // move the torch along waypoints ahead of the robot
    const wp = Lv.id === 'light-5' ? [[120, 380], [190, 300], [190, 180], [320, 90]] : [[60, 400], [55, 270], [385, 270], [385, 130], [200, 120], [170, 50], [60, 50], [60, 60]];
    let k = 0; herd = w => { const c = w.car, l = w.lamps[0], t = wp[Math.min(k, wp.length - 1)]; if (Math.hypot(c.x - t[0], c.y - t[1]) < 35 && k < wp.length - 1) k++; const dx = t[0] - c.x, dy = t[1] - c.y, dd = Math.hypot(dx, dy) || 1, r = Math.min(45, dd); l.x = c.x + dx / dd * r; l.y = c.y + dy / dd * r; };
  }
  const w = run(P, herd);
  if (herd && process.env.TRACE) console.log(w.trail.filter((_, i) => i % 10 === 0).map(p => p.map(Math.round).join(',')).join(' '));
  // default params should NOT win (it must teach something), except where defaults are a fixed setup
  let wd = null; if (Lv.kind !== 'seq' && Lv.sol && !herd) wd = run(Object.assign({}, P, Lv.def || {}, Lv.kind === 'us' ? { th: c.th && c.th[2], want: c.want && c.want[2], kp: c.kp && c.kp[2] } : {}, Lv.kind === 'ldr' && A(c.gain) ? { gain: c.gain[2], base: c.base[2] } : {}));
  const ok = w.state === 'win';
  if (Lv.id === 'sonar-3') {}
  if (!ok) bad++;
  console.log((ok ? 'OK  ' : 'FAIL') + ' ' + Lv.id.padEnd(8) + ' ' + Lv.title.padEnd(18) + ' t=' + w.t.toFixed(1) + (Lv.tlim ? '/' + Lv.tlim : '') + ' ' + (w.msg || '') + (w.final != null ? ' final=' + w.final.toFixed(1) : '') + (w.score != null ? ' score=' + w.score.toFixed(2) : '') + (wd ? '  | default→' + wd.state + ' ' + (wd.msg || '').slice(0, 40) : ''));
}
// arm reachability: every target / block / bin within reach
for (const Lv of L.filter(l => l.kind === 'arm2' || l.kind === 'arm3')) {
  const w = new ArmWorld(Lv, {});
  const issues = [];
  w.targets.forEach((t, i) => { if (t.p && t.p[1] < 1) issues.push('target' + i + ' below table'); if (t.a && w.collides(t.a)) issues.push('target' + i + ' pose collides'); });
  const R = 26, reach = (x, y, z) => { const r = Math.hypot(x, z), d = Math.hypot(r, y - 8); return d <= R - .3 && d >= 2.5; };
  for (const b of (Lv.blocks || [])) { const [x, z] = Lv.kind === 'arm3' ? [b[0], b[1]] : [b[0], 0]; if (!reach(x, 2, z)) issues.push('block out of reach ' + x + ',' + z); if (Lv.kind === 'arm3' && z < -1) issues.push('block behind'); }
  for (const b of (Lv.bins || [])) { const [x, z] = Lv.kind === 'arm3' ? [b[0], b[1]] : [b[0], 0]; if (!reach(x, 6, z)) issues.push('bin out of reach ' + x + ',' + z); }
  console.log((issues.length ? 'WARN' : 'ok  ') + ' ' + Lv.id.padEnd(8) + ' ' + Lv.title + ' ' + issues.join('; ') + ' targets=' + w.targets.map(t => t.p ? t.p.map(v => v.toFixed(1)).join(',') : t.ang).join(' | '));
}
console.log(bad ? bad + ' car stages fail' : 'all car stages solvable');
