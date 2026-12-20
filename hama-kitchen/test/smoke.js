// smoke: load the built page, collect errors, screenshot home + a level
const { chromium } = require('playwright');
(async () => {
  const [,, w = '390', h = '844', tag = 'phone'] = process.argv;
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.goto('http://localhost:8766/index.html?dbg=1');
  await p.waitForFunction('document.getElementById("boot").classList.contains("off")', null, { timeout: 30000 }).catch(() => errs.push('boot not finished'));
  await p.waitForTimeout(2500);
  await p.screenshot({ path: 'scratch/s-home-' + tag + '.png' });
  // close guide if open
  await p.evaluate(() => closeSheets());
  await p.evaluate(() => { localStorage.setItem('kitchen.tut.a1', '1'); });
  await p.click('#hMap'); await p.waitForTimeout(600);
  await p.screenshot({ path: 'scratch/s-map-' + tag + '.png' });
  await p.evaluate(() => Game.open(LV.a2)); await p.waitForTimeout(1500);
  await p.evaluate(() => closeSheets()); await p.evaluate(() => { const c = document.getElementById('coach'); if (c) c.classList.remove('on'); });
  await p.screenshot({ path: 'scratch/s-play-' + tag + '.png' });
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close();
})();
