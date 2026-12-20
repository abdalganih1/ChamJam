// real taps: first-run lesson + coach tutorial on a1, then drag & drop on a2
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: false });
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.addInitScript(() => { try { if (!sessionStorage.getItem('x')) { localStorage.clear(); localStorage.setItem('kitchen.seenGuide', '1'); sessionStorage.setItem('x', 1); } } catch (e) {} });
  await p.goto('http://localhost:8766/index.html?dbg=1');
  await p.waitForFunction('document.getElementById("boot").classList.contains("off")', null, { timeout: 30000 });
  await p.waitForTimeout(800);
  await p.click('#hCont'); await p.waitForTimeout(1200);
  await p.screenshot({ path: 'scratch/t-1lesson.png' });
  await p.click('#lessonPane .btn'); await p.waitForTimeout(900);
  await p.screenshot({ path: 'scratch/t-2coach.png' });
  await p.click('#cNext'); await p.waitForTimeout(500);
  for (const t of ['t.bread', 'p', 't.cheese', 'p']) { await p.click('#pal [data-tok="' + t + '"]'); await p.waitForTimeout(450); }
  await p.screenshot({ path: 'scratch/t-3mid.png' });
  for (const t of ['t.bread', 'p', 's']) { await p.click('#pal [data-tok="' + t + '"]', { force: true }); await p.waitForTimeout(350); }
  await p.waitForTimeout(400);
  await p.screenshot({ path: 'scratch/t-4run.png' });
  await p.click('#bRun', { force: true });
  await p.waitForTimeout(3500);
  await p.screenshot({ path: 'scratch/t-5running.png' });
  const r = await p.waitForFunction(() => document.getElementById('shWin').classList.contains('on') ? 'win' : document.getElementById('shFail').classList.contains('on') ? 'fail' : null, null, { timeout: 60000 }).then(h => h.jsonValue()).catch(() => 'timeout');
  console.log('a1 via taps:', r, await p.evaluate(() => KE.str(Ed.progs[0])));
  await p.waitForTimeout(1800);
  await p.screenshot({ path: 'scratch/t-6win.png' });
  await p.click('#wNext'); await p.waitForTimeout(1500);
  // a2 now: drag "خذ طماطم" into empty program, then drag "اغسل" below it
  await p.evaluate(() => { Tutor.end(); closeSheets(); });
  const drag = async (sel, toSel, dy) => {
    const a = await p.locator(sel).first().boundingBox(), t = await p.locator(toSel).first().boundingBox();
    await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down();
    const tx = t.x + t.width / 2, ty = t.y + (dy == null ? t.height / 2 : dy);
    for (let i = 1; i <= 12; i++) { await p.mouse.move(a.x + a.width / 2 + (tx - a.x - a.width / 2) * i / 12, a.y + a.height / 2 + (ty - a.y - a.height / 2) * i / 12); await p.waitForTimeout(30); }
    await p.waitForTimeout(150); await p.mouse.up(); await p.waitForTimeout(400);
  };
  await drag('#pal [data-tok="t.tomato"]', '#prog');
  await drag('#pal [data-tok="w"]', '#prog', 200);
  await drag('#pal [data-tok="t.bread"]', '#prog', 5);
  console.log('a2 after drags:', await p.evaluate(() => KE.str(Ed.progs[0])), '(expect t.bread t.tomato w)');
  await p.screenshot({ path: 'scratch/t-7drag.png' });
  console.log(errs.length ? errs.slice(0, 10).join('\n') : 'no errors');
  await b.close();
})();
