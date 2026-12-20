// maker: preset → test-play → solve → share sheet (QR) → open link as a friend; unplug print kit → PDF
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.addInitScript(() => { try { localStorage.setItem('kitchen.seenGuide', '1'); localStorage.setItem('kitchen.set', JSON.stringify({ snd: false })); } catch (e) {} });
  await p.goto('http://localhost:8766/index.html?dbg=1');
  await p.waitForFunction('document.getElementById("boot").classList.contains("off")', null, { timeout: 30000 });
  await p.click('#hMaker'); await p.waitForTimeout(500);
  await p.click('[data-pre="1"]'); await p.waitForTimeout(300);   // نباتي أم لا؟ (2 shifts, rep + cond)
  await p.fill('#mkName', 'مطعم سارة');
  await p.click('#mkTest'); await p.waitForTimeout(1500);
  const info = await p.evaluate(() => ({ title: document.getElementById('pTitle').textContent, tools: Game.L.tools.join(' '), conds: Game.L.condList.join(' '), shifts: Game.L.shifts.length }));
  console.log('test-play:', JSON.stringify(info));
  await p.screenshot({ path: 'scratch/m-play.png' });
  // solve it: while orders { if veg {falafel wrap} else {chicken wrap} }
  await p.evaluate(() => {
    const src = KE.parse('@orders{?veg{t.bread p t.falafel f p t.lettuce w c p s}:{t.bread p t.chicken f p t.lettuce w c p s}}');
    Game.progs[0].length = 0; src.forEach(n => Game.progs[0].push(n)); Ed.render(); Game.speed = 30; Game.run();
  });
  const r = await p.waitForFunction(() => document.getElementById('shWin').classList.contains('on') ? 'win' : document.getElementById('shFail').classList.contains('on') ? 'fail:' + document.getElementById('fS').textContent : null, null, { timeout: 60000 }).then(h => h.jsonValue()).catch(() => 'timeout');
  console.log('creator solve:', r);
  await p.waitForTimeout(1500);
  await p.click('#wNext'); await p.waitForTimeout(2500);
  const share = await p.evaluate(() => ({ on: document.getElementById('shShare').classList.contains('on'), link: document.getElementById('shLink').textContent, qr: !!document.querySelector('#qr svg') }));
  console.log('share sheet:', share.on, 'qr:', share.qr, 'link len:', share.link.length);
  await p.screenshot({ path: 'scratch/m-share.png' });
  await p.evaluate(() => closeSheets()); await p.waitForTimeout(300);
  await p.screenshot({ path: 'scratch/m-list.png' });
  // friend opens the link in a fresh context
  const ctx2 = await b.newContext({ viewport: { width: 390, height: 844 } });
  const f = await ctx2.newPage();
  f.on('pageerror', e => errs.push('friend pageerror: ' + e.message));
  await f.goto(share.link.replace('index.html', 'index.html') + '');
  await f.waitForFunction('document.getElementById("boot").classList.contains("off")', null, { timeout: 30000 });
  await f.waitForTimeout(2000);
  const fi = await f.evaluate(() => ({ screen: document.querySelector('.screen.on').id, title: document.getElementById('pTitle').textContent, sub: document.getElementById('pSub').textContent, hash: location.hash }));
  console.log('friend:', JSON.stringify(fi));
  await f.screenshot({ path: 'scratch/m-friend.png' });
  // bad link
  await f.goto(share.link.split('#')[0] + '#k=garbage'); await f.waitForTimeout(1500);
  console.log('bad link screen:', await f.evaluate(() => document.querySelector('.screen.on').id));
  // unplug print kit as PDF
  await p.evaluate(() => { Unplug.open(); Unplug.kit(); });
  await p.emulateMedia({ media: 'print' });
  await p.pdf({ path: 'scratch/kit.pdf', format: 'A4', printBackground: true });
  console.log(errs.length ? errs.slice(0, 10).join('\n') : 'no errors');
  await b.close();
})();
