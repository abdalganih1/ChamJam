// preview-home.png / preview-play.png (+ desktop) at deviceScaleFactor 2
const { chromium } = require('playwright');
const OUT = process.argv[2] || '.';
(async () => {
  const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' }, args: ['--ignore-certificate-errors', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  for (const [w, h, sfx] of [[390, 844, ''], [1280, 800, '-desktop']]) {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
    await p.addInitScript(() => { localStorage.setItem('sarb.seenGuide', '1'); localStorage.setItem('sarb.prog', JSON.stringify({ done: { a1: 3, a2: 3, a3: 2, a4: 3, b1: 3, b2: 2, b3: 3 }, hint: {} })); });
    await p.goto('http://localhost:8765/index.html?dbg=1'); await p.waitForFunction(() => window.Game);
    await p.waitForTimeout(2500); await p.screenshot({ path: `${OUT}/preview-home${sfx}.png` });
    const id = process.env.L || 'f4';
    await p.evaluate(id => {
      for (const L of LEVELS) store.set('tut.' + L.id, 1); CHAPTERS.forEach((c, i) => store.set('lesson.' + i, 1));
      Game.start(LEVELS.findIndex(l => l.id === id)); const L = Game.L;
      Game.prog.length = 0; SW.parse(L.sol).forEach(x => Game.prog.push(x)); Editor.set(Game.prog, L); Game.onEdit(); Game.tipOff();
    }, id);
    await p.waitForTimeout(1500);
    await p.click('#goBtn');
    await p.waitForTimeout(+process.env.T || 5200);
    await p.evaluate(() => { Game.stop(); const r = Game.W.bots.find(b => b.role === 1 && b.alive && !b.out) || Game.W.bots.find(b => b.alive && !b.out) || Game.W.bots[0]; Game.pick(r.id); });
    await p.waitForTimeout(900);
    await p.screenshot({ path: `${OUT}/preview-play${sfx}.png` });
    await p.close();
  }
  await b.close();
})();
