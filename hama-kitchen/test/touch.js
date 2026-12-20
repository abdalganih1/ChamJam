// real touch drags via CDP (touch-action, pointercancel and scrolling behave like a phone)
const { chromium } = require('playwright');
(async () => {
  const url = process.argv[2] || 'http://localhost:8766/index.html?dbg=1';
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.addInitScript(() => { try { localStorage.setItem('kitchen.seenGuide', '1'); ['seq'].forEach(c => localStorage.setItem('kitchen.lesson.' + c, '1')); ['a1'].forEach(t => localStorage.setItem('kitchen.tut.' + t, '1')); localStorage.setItem('kitchen.set', JSON.stringify({ snd: false, open: true })); } catch (e) {} });
  await p.goto(url);
  await p.waitForFunction('document.getElementById("boot").classList.contains("off")', null, { timeout: 40000 });
  const cdp = await ctx.newCDPSession(p);
  const touch = async (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  const drag = async (from, to, hold) => {
    await touch('touchStart', from.x, from.y);
    if (hold) await p.waitForTimeout(hold);
    for (let i = 1; i <= 16; i++) { await touch('touchMove', from.x + (to.x - from.x) * i / 16, from.y + (to.y - from.y) * i / 16); await p.waitForTimeout(25); }
    await p.waitForTimeout(120); await touch('touchEnd'); await p.waitForTimeout(450);
  };
  const center = async sel => { const r = await p.locator(sel).first().boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
  const prog = () => p.evaluate(() => KE.str(Ed.progs[0]));
  let fails = 0; const check = (name, got, want) => { const ok = got === want; if (!ok) fails++; console.log((ok ? 'OK  ' : 'BAD ') + name + ': ' + got + (ok ? '' : '   (want ' + want + ')')); };

  await p.evaluate(() => { Game.open(LV.a2); closeSheets(); Tutor.end && Tutor.end(); });
  await p.waitForTimeout(900);
  const pr = await p.locator('#prog').boundingBox();
  // 1) palette → empty program (straight up)
  await drag(await center('#pal [data-tok="t.tomato"]'), { x: pr.x + pr.width / 2, y: pr.y + 60 });
  check('palette drag up', await prog(), 't.tomato');
  // 2) palette → program, diagonal
  const w = await center('#pal [data-tok="w"]');
  await drag(w, { x: pr.x + 60, y: pr.y + 120 });
  check('palette drag diagonal', await prog(), 't.tomato w');
  // 3) palette → before the first card
  if (!(await p.locator('#prog .card').count())) { console.log('no cards in program, skipping rest'); console.log('FAILS so far', fails); await b.close(); return; }
  const c1 = await p.locator('#prog .card').first().boundingBox();
  await drag(await center('#pal [data-tok="t.bread"]'), { x: c1.x + c1.width / 2, y: c1.y + 4 });
  check('palette drag to top', await prog(), 't.bread t.tomato w');
  // 4) long-press a program card and move it to the end
  const first = await p.locator('#prog .card').first().boundingBox();
  const last = await p.locator('#prog .card').last().boundingBox();
  await drag({ x: first.x + first.width / 2, y: first.y + first.height / 2 }, { x: last.x + last.width / 2, y: last.y + last.height + 8 }, 450);
  check('long-press reorder', await prog(), 't.tomato w t.bread');
  // 5) horizontal swipe on the palette still scrolls it and adds nothing
  const sl0 = await p.evaluate(() => document.getElementById('pal').scrollLeft);
  const pc = await center('#pal [data-tok="t.cheese"]');
  await drag(pc, { x: pc.x + 160, y: pc.y + 2 });
  const sl1 = await p.evaluate(() => document.getElementById('pal').scrollLeft);
  check('palette swipe adds nothing', await prog(), 't.tomato w t.bread');
  console.log('palette scrollLeft', sl0, '→', sl1);
  // 6) a tap still inserts
  await p.tap('#pal [data-tok="c"]'); await p.waitForTimeout(300);
  check('tap inserts', (await prog()).split(' ').length + '', '4');
  // 7) a6 (scattered pizza): long-press reorder
  await p.evaluate(() => { Game.open(LV.a6); closeSheets(); Tutor.end && Tutor.end(); }); await p.waitForTimeout(900);
  const before = await prog();
  const cards = p.locator('#prog .card');
  const a = await cards.nth(1).boundingBox(), z = await cards.nth(0).boundingBox();
  await drag({ x: a.x + a.width / 2, y: a.y + a.height / 2 }, { x: z.x + z.width / 2, y: z.y + 3 }, 450);
  const after = await prog();
  const bt = before.split(' '); check('a6 reorder', after, [bt[1], bt[0]].concat(bt.slice(2)).join(' '));
  await p.screenshot({ path: 'scratch/touch.png' });
  console.log(fails ? fails + ' touch checks failed' : 'all touch checks passed');
  console.log(errs.length ? errs.join('\n') : 'no errors');
  await b.close();
})();
