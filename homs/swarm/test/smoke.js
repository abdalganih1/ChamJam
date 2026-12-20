// smoke: open home, capture console errors, screenshot
const { chromium } = require('playwright');
const W = +process.env.W || 390, H = +process.env.H || 844;
(async () => {
  const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' }, args: ['--ignore-certificate-errors', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: W, height: H } });
  const errs = [];
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
  p.on('pageerror', e => errs.push('PAGEERR: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 4).join('\n')));
  await p.goto('http://localhost:8765/index.html?dbg=1' + (process.env.Q || ''));
  await p.waitForTimeout(+process.env.WAIT || 6000);
  const out = process.env.OUT || '/tmp/claude-0/-home-user/3d1112f2-2f89-5146-b661-b600db4ba838/scratchpad/s-home.png';
  await p.screenshot({ path: out });
  if (process.env.EVAL) { try { console.log('EVAL:', JSON.stringify(await p.evaluate(process.env.EVAL))); } catch (e) { console.log('EVALERR', e.message); } }
  if (process.env.EVAL && process.env.OUT2) { await p.waitForTimeout(+process.env.WAIT2 || 3000); await p.screenshot({ path: process.env.OUT2 }); }
  console.log(errs.join('\n') || 'no errors');
  await b.close();
})();
