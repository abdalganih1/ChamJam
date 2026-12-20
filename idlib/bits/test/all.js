// node test/all.js [from] [to] — every level through the real UI: place reference solution, press verify, expect the result card
const { chromium } = require('playwright');
(async () => {
  const from = +(process.argv[2] || 1), to = +(process.argv[3] || 8);
  const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' }, args: ['--ignore-certificate-errors', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.route('https://cdn.jsdelivr.net/npm/three@0.160.0/**', r => { const f = r.request().url().replace('https://cdn.jsdelivr.net/npm/three@0.160.0/', (process.env.THREE_DIR || '/tmp/three/package') + '/'); r.fulfill({ path: f, contentType: 'application/javascript' }); });
  await p.goto(process.env.URL || 'http://localhost:8765/idlib/bits/?dbg=1');
  await p.waitForFunction(() => window.Game && document.getElementById('boot').classList.contains('off'), null, { timeout: 60000 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('idlib.bits.tut', '2'); });
  let bad = 0;
  for (let i = from - 1; i < to; i++) {
    const t0 = Date.now();
    await p.evaluate(i => { document.querySelectorAll('.modal.on').forEach(m => m.classList.remove('on')); Game.play(i); }, i);
    await p.waitForTimeout(500);
    await p.evaluate(() => { document.querySelectorAll('.modal.on').forEach(m => m.classList.remove('on')); });
    // empty board must fail
    const empty = await p.evaluate(() => Game.L.prog ? BL.runProg(Game.C, Game.L, Game.L.rom).pass : BL.run(Game.C, Game.L).pass);
    await p.evaluate(() => Game.showSolution());
    await p.waitForTimeout(300);
    await p.evaluate(() => Game.verify());
    let okRes = true;
    try { await p.waitForSelector('#mResult.on', { timeout: 60000 }); } catch (e) { okRes = false; }
    const info = await p.evaluate(() => ({ id: Game.L.id, st: Game.save.done[Game.L.id] || 0, cnt: Game.L.prog ? Game.progUsed : BL.countParts(Game.C).tot }));
    const good = okRes && !empty && info.st === 1;
    if (!good) bad++;
    console.log((good ? '✓ ' : '✗ ') + String(i + 1).padStart(2) + ' ' + info.id.padEnd(9) + ' stars=' + info.st + ' parts=' + info.cnt + (empty ? ' EMPTY-PASSES' : '') + ' ' + ((Date.now() - t0) / 1000).toFixed(1) + 's');
    if (i === 41 || i === 44) await p.screenshot({ path: '/tmp/claude-0/shots/win' + (i + 1) + '.png' });
  }
  console.log(errs.length ? errs.join('\n') : 'no page errors');
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED');
  await b.close();
})();
