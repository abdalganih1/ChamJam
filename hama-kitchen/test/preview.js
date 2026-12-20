// preview-home.png + preview-play.png (+ desktop) for NOTES / the user
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [w, h, sfx] of [[390, 844, ''], [1280, 800, '-desktop']]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    await p.addInitScript(() => { try { localStorage.setItem('kitchen.seenGuide', '1'); ['seq', 'loop', 'cond', 'fn', 'par', 'bug', 'lab'].forEach(c => localStorage.setItem('kitchen.lesson.' + c, '1')); ['a1', 'b1', 'c1', 'd1', 'e1', 'e3', 'g3', 'g5'].forEach(t => localStorage.setItem('kitchen.tut.' + t, '1')); localStorage.setItem('kitchen.set', JSON.stringify({ snd: false, open: true })); localStorage.setItem('kitchen.prog', JSON.stringify({ done: { a1: 3, a2: 3, a3: 2, a4: 3, a5: 3, a6: 1, b1: 3, b2: 2 }, best: {}, hint: {}, sol: {}, last: 'b2' })); localStorage.setItem('kitchen.stats', JSON.stringify({ dishes: 34 })); } catch (e) {} });
    await p.goto('http://localhost:8766/index.html?dbg=1');
    await p.waitForFunction('document.getElementById("boot").classList.contains("off")', null, { timeout: 30000 });
    await p.waitForTimeout(3500);
    await p.screenshot({ path: 'preview-home' + sfx + '.png' });
    await p.evaluate(() => { const L = LV.c3; Game.open(L); Tutor.end(); closeSheets(); Game.progs.forEach((pr, r) => { pr.length = 0; L.solP[r].forEach(n => pr.push(KE.clone(n))); }); Ed.load(L, Game.progs, Game.fns); Game.reset(); Game.speed = 1; });
    await p.waitForTimeout(900); await p.evaluate(() => Game.run()); await p.waitForTimeout(9300);
    await p.screenshot({ path: 'preview-play' + sfx + '.png' });
    await p.close();
  }
  await b.close();
})();
