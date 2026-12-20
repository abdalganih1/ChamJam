// node test/shot.js [w h] — smoke test: home + level screenshots, console errors
const { chromium } = require('playwright');
const W = +(process.argv[2] || 390), H = +(process.argv[3] || 844), OUT = process.env.OUT || '/tmp/claude-0/shots';
(async () => {
  require('fs').mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' }, args: ['--ignore-certificate-errors', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const errs = [];
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
  p.on('pageerror', e => errs.push('PAGEERR: ' + e.message));
  await p.goto('http://localhost:8765/bits/?dbg=1', { waitUntil: 'load' });
  await p.waitForFunction(() => window.Game && document.getElementById('boot').classList.contains('off'), null, { timeout: 60000 });
  await p.waitForTimeout(2500);
  await p.screenshot({ path: OUT + '/home.png' });
  const lv = +(process.env.LV || 1) - 1;
  await p.evaluate(i => { localStorage.setItem('bits.tut', '2'); Game.play(i); }, lv);
  await p.waitForTimeout(1500);
  await p.screenshot({ path: OUT + '/lesson.png' });
  await p.evaluate(() => { document.querySelectorAll('.modal.on').forEach(m => m.classList.remove('on')); });
  await p.waitForTimeout(800);
  await p.screenshot({ path: OUT + '/play.png' });
  if (process.env.SOL) {
    await p.evaluate(() => { Game.showSolution(); });
    await p.waitForTimeout(1200);
    await p.screenshot({ path: OUT + '/sol.png' });
    await p.evaluate(() => Game.verify());
    await p.waitForTimeout(+(process.env.WAIT || 6000));
    await p.screenshot({ path: OUT + '/win.png' });
  }
  console.log(errs.join('\n') || 'no console errors');
  await b.close();
})();
