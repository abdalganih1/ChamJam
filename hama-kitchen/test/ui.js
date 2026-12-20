// plays every level through the real UI loop with its reference program
const { chromium } = require('playwright');
(async () => {
  const only = process.argv[2];
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); await p.route(u => u.href.includes('jsdelivr.net/npm/three'), r => r.fulfill({ path: '/tmp/three/package/build/three.module.js', contentType: 'text/javascript' })); await p.route(u => /fonts\.(googleapis|gstatic)/.test(u.href), r => r.abort());
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.addInitScript(() => { try { localStorage.setItem('hamakitchen.seenGuide', '1'); ['seq', 'loop', 'cond', 'fn', 'par', 'bug', 'lab'].forEach(c => localStorage.setItem('hamakitchen.lesson.' + c, '1')); ['a1', 'b1', 'c1', 'd1', 'e1', 'e3', 'g3', 'g5'].forEach(t => localStorage.setItem('hamakitchen.tut.' + t, '1')); localStorage.setItem('hamakitchen.set', JSON.stringify({ open: true, snd: false })); } catch (e) {} });
  await p.goto('http://localhost:8766/index.html?dbg=1');
  await p.waitForFunction('document.getElementById("boot").classList.contains("off")', null, { timeout: 30000 });
  const ids = await p.evaluate(() => LEVELS.map(L => L.id));
  let bad = 0;
  for (const id of ids) {
    if (only && id !== only) continue;
    const t0 = Date.now();
    await p.evaluate(id => {
      const L = LV[id]; Game.open(L); Tutor.end && Tutor.end(); closeSheets();
      Game.progs.forEach((pr, r) => { pr.length = 0; (L.solP[r] || []).forEach(n => pr.push(KE.clone(n))); });
      Game.fns.forEach((f, i) => { f.length = 0; (L.fsolP[i] || []).forEach(n => f.push(KE.clone(n))); });
      Ed.load(L, Game.progs, Game.fns); Game.reset(); Game.speed = 60; window.__res = null;
      Game.run();
    }, id);
    const r = await p.waitForFunction(() => document.getElementById('shWin').classList.contains('on') ? 'win' : document.getElementById('shFail').classList.contains('on') ? 'fail' : null, null, { timeout: 120000, polling: 100 }).then(h => h.jsonValue()).catch(() => 'timeout');
    const info = await p.evaluate(id => ({ stars: Prog.done[id] || 0, fT: document.getElementById('fT').textContent, fS: document.getElementById('fS').textContent }), id);
    const ok = r === 'win' && info.stars === 3;
    if (!ok) bad++;
    console.log((ok ? 'OK  ' : 'BAD ') + id + ' ' + r + ' stars=' + info.stars + ' ' + ((Date.now() - t0) / 1000).toFixed(1) + 's' + (r === 'fail' ? ' — ' + info.fT + ' / ' + info.fS : ''));
    await p.evaluate(() => closeSheets());
  }
  console.log(bad ? bad + ' levels failed' : 'all levels won with 3 stars');
  console.log(errs.length ? errs.slice(0, 10).join('\n') : 'no errors');
  await b.close();
})();
