// node test/play.js — plays the tutorial (levels 1–2) with real pointer input, like a player
const { chromium } = require('playwright');
const OUT = process.env.OUT || '/tmp/claude-0/shots/play';
(async () => {
  require('fs').mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' }, args: ['--ignore-certificate-errors', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push('PAGEERR ' + e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const boot = async () => { await p.waitForFunction(() => window.Game && document.getElementById('boot').classList.contains('off'), null, { timeout: 60000 }); await p.waitForTimeout(800); };
  await p.goto('http://localhost:8765/bits/?dbg=1'); await boot();
  await p.evaluate(() => localStorage.clear()); await p.reload(); await boot();
  const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) process.exitCode = 1; };
  const center = t => p.evaluate(t => { const g = Game.C.comps.find(c => c.t === t || (t === 'GATE' && c.t !== 'IN' && c.t !== 'OUT')); const [w, d] = BL.foot(g), D = Board.dims(); return Board.toScreen(new THREE.Vector3(g.x + w / 2 - D.W / 2, 0.3, g.z + d / 2 - D.H / 2)); }, t);
  const pin = (t, side, i) => p.evaluate(([t, side, i]) => { const g = Game.C.comps.find(c => c.t === t || (t === 'GATE' && c.t !== 'IN' && c.t !== 'OUT')); return Board.pinScreen(g, side, i); }, [t, side, i]);
  const drag = async (a, c) => { await p.mouse.move(a.x, a.y); await p.mouse.down(); for (let k = 1; k <= 12; k++) { await p.mouse.move(a.x + (c.x - a.x) * k / 12, a.y + (c.y - a.y) * k / 12); await p.waitForTimeout(16); } await p.mouse.up(); await p.waitForTimeout(400); };
  const tut = () => p.evaluate(() => document.getElementById('tut').classList.contains('hide') ? null : document.getElementById('tTxt').textContent);
  // ---- level 1 via home button
  await p.click('#bPlay'); await p.waitForTimeout(1200);
  ok(await p.isVisible('#lGo'), 'lesson card shown'); await p.click('#lGo'); await p.waitForTimeout(500);
  ok(!!(await tut()), 'tutorial bubble: ' + (await tut() || '').slice(0, 40));
  await p.click('#tNext'); await p.waitForTimeout(500);
  let c = await center('IN'); await p.mouse.click(c.x, c.y); await p.waitForTimeout(500);
  ok(await p.evaluate(() => Game.C.comps.find(c => c.t === 'IN').out[0] === 1), 'tap switch -> 1');
  await p.screenshot({ path: OUT + '/t1.png' });
  await drag(await pin('IN', 'out', 0), await pin('OUT', 'in', 0));
  ok(await p.evaluate(() => !!Game.C.comps.find(c => c.t === 'OUT').ins[0]), 'drag wire switch -> lamp');
  await p.waitForTimeout(600);
  ok(await p.evaluate(() => Game.C.comps.find(c => c.t === 'OUT').v === 1), 'lamp lit');
  await p.screenshot({ path: OUT + '/t2.png' });
  c = await center('IN'); await p.mouse.click(c.x, c.y); await p.waitForTimeout(700);
  ok((await tut() || '').includes('جدول'), 'tutorial advanced to table step');
  await p.click('#tNext'); await p.waitForTimeout(400);
  await p.click('#verify');
  await p.waitForSelector('#mResult.on', { timeout: 30000 });
  ok(true, 'level 1 solved -> result card'); await p.waitForTimeout(1500);
  await p.screenshot({ path: OUT + '/t3.png' });
  // ---- level 2
  await p.click('#rNext'); await p.waitForTimeout(1200);
  await p.click('#lGo'); await p.waitForTimeout(500);
  ok((await tut() || '').includes('بوابة'), 'tutorial 2 started');
  const tile = await p.locator('.pt[data-t="NOT"]').boundingBox();
  const area = await p.locator('#boardArea').boundingBox();
  await drag({ x: tile.x + tile.width / 2, y: tile.y + tile.height / 2 }, { x: area.x + area.width / 2, y: area.y + area.height / 2 + 30 });
  ok(await p.evaluate(() => Game.C.comps.some(c => c.t === 'NOT')), 'dragged NOT gate onto board');
  await p.screenshot({ path: OUT + '/t4.png' });
  await drag(await pin('IN', 'out', 0), await pin('GATE', 'in', 0));
  await drag(await pin('GATE', 'out', 0), await pin('OUT', 'in', 0));
  ok(await p.evaluate(() => { const g = Game.C.comps.find(c => c.t === 'NOT'), o = Game.C.comps.find(c => c.t === 'OUT'); return !!g.ins[0] && o.ins[0] && o.ins[0].c === g.id; }), 'wired sun -> NOT -> lamp');
  await p.waitForTimeout(600);
  await p.screenshot({ path: OUT + '/t5.png' });
  // tap the gate to select, check selbar
  c = await center('GATE'); await p.mouse.click(c.x, c.y); await p.waitForTimeout(300);
  ok(await p.isVisible('#selbar'), 'tap gate shows toolbar'); await p.mouse.click(c.x, c.y); await p.waitForTimeout(200);
  await p.click('#verify');
  await p.waitForSelector('#mResult.on', { timeout: 30000 });
  const st = await p.evaluate(() => Game.save.done); ok(st.spark === 3 && st.night === 3, 'stars saved: ' + JSON.stringify(st));
  ok(await p.evaluate(() => localStorage.getItem('bits.tut')) === '2', 'tutorial marked done');
  // ---- city after win
  await p.click('#rCity'); await p.waitForTimeout(2500);
  await p.screenshot({ path: OUT + '/t6.png' });
  console.log(errs.length ? errs.join('\n') : 'no page errors');
  await b.close();
})();
