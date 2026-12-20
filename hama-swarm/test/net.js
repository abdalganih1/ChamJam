// online arena: two browser contexts through the real nizal-sync relay
const { chromium } = require('playwright');
const SP = '/tmp/claude-0/-home-user/3d1112f2-2f89-5146-b661-b600db4ba838/scratchpad/';
(async () => {
  const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' }, args: ['--ignore-certificate-errors', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const mk = async (name) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p = await c.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    await p.addInitScript(n => { localStorage.setItem('sarb.seenGuide', '1'); localStorage.setItem('nizal.name', JSON.stringify(n)); }, name);
    await p.goto('http://localhost:8765/index.html?dbg=1'); await p.waitForFunction(() => window.Game);
    return p;
  };
  const A = await mk('سلمى'), B = await mk('كريم');
  await A.click('#hArena'); await A.waitForTimeout(500); await A.click('#arNet'); await A.waitForTimeout(500); await A.click('#lHost');
  await A.waitForTimeout(2500); const code = await A.textContent('#roomCode'); console.log('code', code);
  await A.screenshot({ path: SP + 'net-host.png' });
  await B.click('#hArena'); await B.waitForTimeout(500); await B.click('#arNet'); await B.waitForTimeout(500); await B.click('#lJoin');
  await B.fill('#codeIn', code); await B.click('#codeGo');
  await A.waitForFunction(() => !document.querySelector('#lStart').disabled, null, { timeout: 20000 });
  console.log('host sees', await A.textContent('#lobSt'), '| guest', await B.textContent('#joinSt'));
  await A.click('#lStart');
  await B.waitForFunction(() => Arena.kind === 'net', null, { timeout: 15000 });
  await A.waitForTimeout(2000);
  console.log('teams', await A.evaluate(() => [Arena.me, Arena.names]), await B.evaluate(() => [Arena.me, Arena.names, View.fixAz]));
  const MED = '?carry{?base.F{D}:{G:base}}:{?ore.N{?ore.F{P}:{G:ore}}:{?free.F{?rand{F}:{R}}:{R}}}';
  const EASY = '?carry{G:base D}:{?ore.N{G:ore P}:{?free.F{?rand{F}:{R}}:{R}}}';
  const setProg = (p, src) => p.evaluate(src => { Game.prog.length = 0; SW.parse(src).forEach(x => Game.prog.push(x)); Editor.set(Game.prog, Game.L); Game.onEdit(); }, src);
  await setProg(A, MED); await setProg(B, EASY);
  await B.screenshot({ path: SP + 'net-guest-edit.png' });
  await A.click('[data-s="8"]'); await B.click('[data-s="8"]');
  await A.click('#goBtn'); await A.waitForTimeout(1000); await B.click('#goBtn');
  await Promise.all([A, B].map(p => p.waitForFunction(() => document.querySelector('#arEnd').classList.contains('on'), null, { timeout: 90000 })));
  const ra = await A.evaluate(() => [Arena.seed, Game.W.sc, document.querySelector('#aeT').textContent]);
  const rb = await B.evaluate(() => [Arena.seed, Game.W.sc, document.querySelector('#aeT').textContent]);
  console.log('host', JSON.stringify(ra), '\nguest', JSON.stringify(rb), '\nSAME', JSON.stringify(ra.slice(0, 2)) === JSON.stringify(rb.slice(0, 2)));
  await B.screenshot({ path: SP + 'net-guest-end.png' });
  // rematch
  await A.click('#aeEdit'); await B.waitForFunction(() => Arena.phase === 'edit' && !document.querySelector('#arEnd').classList.contains('on'), null, { timeout: 15000 });
  console.log('rematch ok');
  await A.click('#goBtn'); await B.click('#goBtn');
  await Promise.all([A, B].map(p => p.waitForFunction(() => document.querySelector('#arEnd').classList.contains('on'), null, { timeout: 90000 })));
  const r2a = await A.evaluate(() => [Arena.seed, Game.W.sc]), r2b = await B.evaluate(() => [Arena.seed, Game.W.sc]);
  console.log('round2 SAME', JSON.stringify(r2a) === JSON.stringify(r2b), JSON.stringify(r2a));
  console.log('errors', A.errs, B.errs);
  await b.close();
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
