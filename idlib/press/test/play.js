// UI playthrough: tutorial on level 1, then for every level place the reference solution with real taps (tray + board), run at ×4, expect the win sheet
const { chromium } = require('playwright');
const URL = process.env.URL || 'http://localhost:8765/gears/?dbg=1';
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(URL); await p.evaluate(() => localStorage.setItem('idlib.press.les.press', '1')); await p.reload(); await p.waitForTimeout(900);
  await p.click('#hPlay'); await p.waitForTimeout(800);
  console.log('tutorial on', await p.evaluate(() => Tutor.on));
  const pegXY = async i => p.evaluate(i => { const P = Game.L.pegs[i], r = Draw.cv.getBoundingClientRect(); return [r.left + Draw.X(P.x), r.top + Draw.Y(P.y)]; }, i);
  await p.click('#tray .tb[data-g="16"]'); let xy = await pegXY(0); await p.mouse.click(xy[0], xy[1]); xy = await pegXY(1); await p.mouse.click(xy[0], xy[1]);
  await p.click('#goBtn'); await p.waitForTimeout(3600);
  console.log('L1 tutorial done', !(await p.evaluate(() => Tutor.on)), 'win', await p.evaluate(() => document.querySelector('#win').classList.contains('on')));
  await p.screenshot({ path: '/tmp/claude-0/g/win1.png' });
  await p.evaluate(() => ['press'].forEach(c => localStorage.setItem('gears.les.' + c, '1')));
  const ids = await p.evaluate(() => LEVELS.map(l => l.id)); const res = [];
  for (const id of ids) {
    await p.evaluate(id => { $$('.sheet').forEach(s => s.classList.toggle('on', false)); Game.load(LEVELS.find(l => l.id === id)); $$('.sheet').forEach(s => s.classList.toggle('on', false)); }, id);
    await p.waitForTimeout(250);
    const sol = await p.evaluate(id => SOLS[id], id);
    for (const q of sol.it) {
      const L2 = await p.evaluate(() => Game.L.layers);
      if (q[2] > 0 && L2 > 1) { const cur = await p.evaluate(() => Game.layer); if (cur !== q[1]) await p.click('#tLay'); }
      const sel = q[2] > 0 ? `#tray .tb[data-g="${q[2]}"]` : `#tray .tb[data-p="${-q[2]}"]`;
      const already = await p.evaluate(s => document.querySelector(s).classList.contains('sel'), sel);
      if (!already) await p.click(sel);
      xy = await pegXY(q[0]); await p.mouse.click(xy[0], xy[1]); await p.waitForTimeout(60);
    }
    for (const be of sol.b) {
      await p.evaluate(() => { Game.sel = null; }); await p.click('#tray .tb[data-tool="belt"]');
      xy = await pegXY(be[0]); await p.mouse.click(xy[0], xy[1]); xy = await pegXY(be[1]); await p.mouse.click(xy[0], xy[1]);
      if (be[2]) { await p.evaluate(() => { Game.pickBelt(0); }); await p.click('#info [data-a="cross"]'); }
    }
    const placed = await p.evaluate(() => GE.countItems(Game.S));
    await p.click('#spd button[data-s="4"]'); await p.click('#goBtn');
    let won = false; for (let t = 0; t < 60 && !won; t++) { await p.waitForTimeout(250); won = await p.evaluate(() => document.querySelector('#win').classList.contains('on')); }
    const stars = await p.evaluate(id => Prog.done[id], id);
    res.push(id + (won ? '✓' + stars : '✗(' + placed + '/' + sol.par + ')'));
    if (!won) await p.screenshot({ path: `/tmp/claude-0/g/fail-${id}.png` });
    if (id === 30) await p.screenshot({ path: '/tmp/claude-0/g/win30.png' });
  }
  console.log(res.join(' ')); console.log(errs.length ? errs.join('\n') : 'no errors'); await b.close();
})();
