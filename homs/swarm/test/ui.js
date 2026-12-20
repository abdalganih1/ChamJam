// UI scenario runner: node test/ui.js <scenario> [W H]
const { chromium } = require('playwright');
const SP = '/tmp/claude-0/-home-user/3d1112f2-2f89-5146-b661-b600db4ba838/scratchpad/';
const [, , name = 'home', w = '390', h = '844'] = process.argv;
const W = +w, H = +h;
const shot = async (p, n) => { await p.screenshot({ path: SP + n + '-' + W + '.png' }); console.log('shot', n); };
const setProg = (p, src) => p.evaluate(src => { Game.prog.length = 0; SW.parse(src).forEach(x => Game.prog.push(x)); Editor.set(Game.prog, Game.L); Game.onEdit(); }, src);
const MED = '?carry{?base.F{D}:{G:base}}:{?ore.N{?ore.F{P}:{G:ore}}:{?free.F{?rand{F}:{R}}:{R}}}';
const S = {
  async tutb1(p) {
    await p.evaluate(() => { store.set('lesson.1', 1); Game.start(LEVELS.findIndex(l => l.id === 'b1')); });
    await p.waitForTimeout(1500);
    for (let i = 0; i < 10; i++) {
      const st = await p.evaluate(() => { const s = Tutor.steps && Tutor.steps[Tutor.i]; return s && { step: Tutor.i, txt: document.querySelector('#tBub').innerText, el: s.el, next: !!s.next, vis: !!document.querySelector(s.el) }; });
      console.log('tut', JSON.stringify(st)); if (!st) break;
      await shot(p, 'b1-t' + i);
      if (st.next) await p.click('#tBub .nx'); else await p.click(st.el).catch(e => console.log('clickfail', e.message.slice(0, 160)));
      await p.waitForTimeout(1300);
    }
    console.log('prog', await p.evaluate(() => JSON.stringify(Game.prog)), 'running', await p.evaluate(() => Game.running));
    await p.click('[data-s="8"]'); await p.waitForTimeout(6000); await shot(p, 'b1-end');
    console.log('won', await p.evaluate(() => Game.W.win));
  },
  async arenaAI(p) {
    await p.click('#hArena'); await p.waitForTimeout(700); await shot(p, 'arena-sheet');
    await p.click('[data-ai="1"]'); await p.waitForTimeout(2500); await shot(p, 'arena-edit');
    await setProg(p, MED);
    await p.click('[data-s="8"]'); await p.click('#goBtn'); await p.waitForTimeout(4000); await shot(p, 'arena-run');
    await p.waitForFunction(() => document.querySelector('#arEnd').classList.contains('on'), null, { timeout: 60000 });
    await p.waitForTimeout(600); await shot(p, 'arena-end');
    console.log('end', await p.evaluate(() => [document.querySelector('#aeT').textContent, document.querySelector('#aeA').textContent, document.querySelector('#aeB').textContent]));
    await p.click('#aeWatch'); await p.waitForTimeout(1500); console.log('watch phase', await p.evaluate(() => [Arena.phase, Game.running]));
  },
  async arenaLocal(p) {
    await p.click('#hArena'); await p.waitForTimeout(600); await p.click('#arLocal'); await p.waitForTimeout(2000);
    await setProg(p, MED); await p.click('#goBtn'); await p.waitForTimeout(1500); await shot(p, 'local-p2');
    console.log('p2 prog empty?', await p.evaluate(() => [Arena.phase, Game.prog.length, Arena.A.length]));
    await setProg(p, '?carry{G:base D}:{?ore.N{G:ore P}:{?free.F{?rand{F}:{R}}:{R}}}');
    await p.click('[data-s="8"]'); await p.click('#goBtn');
    await p.waitForFunction(() => document.querySelector('#arEnd').classList.contains('on'), null, { timeout: 60000 });
    await p.waitForTimeout(600); await shot(p, 'local-end');
    console.log('end', await p.evaluate(() => [document.querySelector('#aeT').textContent, Game.W.sc]));
    await p.click('#aeEdit'); await p.waitForTimeout(800); console.log('again', await p.evaluate(() => [Arena.phase, Game.prog.length]));
  },
  async all(p) {
    await p.evaluate(() => { for (const L of LEVELS) store.set('tut.' + L.id, 1); CHAPTERS.forEach((c, i) => store.set('lesson.' + i, 1)); });
    const n = await p.evaluate(() => LEVELS.length);
    for (let i = 0; i < n; i++) {
      const r = await p.evaluate(async i => {
        Game.start(i); const L = Game.L;
        Game.prog.length = 0; SW.parse(L.sol).forEach(x => Game.prog.push(x)); Editor.set(Game.prog, L); Game.onEdit();
        Game.play(); Game.running = false;
        let k = 0; while (!Game.W.done && k < 2000) { Game.tick(20); k++; if (k % 25 === 0) await new Promise(r => requestAnimationFrame(r)); }
        await new Promise(r => setTimeout(r, 2600));
        return { id: L.id, win: Game.W.win, why: Game.W.why, tick: Game.W.tick, sheet: document.querySelector('#win').classList.contains('on'), stars: document.querySelectorAll('#wStars .on').length, title: document.querySelector('#wT').textContent };
      }, i);
      console.log(JSON.stringify(r));
      if (i === n - 1 || ['d3', 'e2', 'f5'].includes(r.id)) await shot(p, 'win-' + r.id);
      await p.evaluate(() => closeSheets && closeSheets());
    }
  },
  async home(p) { await p.waitForTimeout(1500); await shot(p, 'home'); },
  async a1(p) {
    await p.click('#hPlay'); await p.waitForTimeout(2500); await shot(p, 'a1-tut');
    console.log('tut visible', await p.isVisible('#tut'));
    await p.click('#lsGo'); await p.waitForTimeout(1500); await shot(p, 'a1-tut2');
    for (let i = 0; i < 8; i++) {
      const st = await p.evaluate(() => { const s = Tutor.steps && Tutor.steps[Tutor.i]; return s && { step: Tutor.i, txt: document.querySelector('#tBub').innerText, el: s.el, next: !!s.next }; });
      console.log('tut', JSON.stringify(st)); if (!st) break;
      if (st.next) await p.click('#tBub .nx').catch(e => console.log('nofail', e.message.slice(0, 100)));
      else await p.click(st.el).catch(e => console.log('clickfail', e.message.slice(0, 160)));
      await p.waitForTimeout(1200); await shot(p, 'a1-t' + i);
      if (await p.evaluate(() => !Tutor.steps)) break;
    }
    await p.waitForTimeout(4000); await shot(p, 'a1-end');
  },
  async map(p) {
    await p.evaluate(() => { ['a1','a2','a3','a4','b1','b2'].forEach((id, i) => Prog.done[id] = 3 - (i % 3)); store.set('prog', Prog.done); });
    await p.click('#hMap'); await p.waitForTimeout(800); await shot(p, 'map');
    await p.evaluate(() => UI.show('home')); await p.click('#hSet'); await p.waitForTimeout(600); await shot(p, 'settings');
    await p.evaluate(() => closeSheets()); await p.click('#hStats'); await p.waitForTimeout(600); await shot(p, 'stats');
    await p.evaluate(() => closeSheets()); await p.click('#hHelp'); await p.waitForTimeout(600); await shot(p, 'guide');
  },
  async level(p) {
    const id = process.env.L || 'c2';
    await p.evaluate(id => { store.set('tut.a1', 1); store.set('tut.b1', 1); const i = LEVELS.findIndex(l => l.id === id); Game.start(i); }, id);
    await p.waitForTimeout(3000); await shot(p, 'lv-' + id);
    if (process.env.RUN) {
      await p.evaluate(() => { const L = Game.L; Game.prog.length = 0; SW.parse(L.sol).forEach(n => Game.prog.push(n)); Editor.set(Game.prog, L); Game.onEdit(); });
      await p.waitForTimeout(500); await shot(p, 'lv-' + id + '-prog');
      await p.click('#goBtn'); await p.waitForTimeout(+process.env.RUN); await shot(p, 'lv-' + id + '-run');
    }
  },
};
(async () => {
  const b = await chromium.launch({ proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' }, args: ['--ignore-certificate-errors', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: W, height: H } });
  const errs = [];
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
  p.on('pageerror', e => errs.push('PAGEERR: ' + e.message + '\n' + (e.stack || '').split('\n').slice(0, 5).join('\n')));
  await p.addInitScript(() => { localStorage.setItem('sarb.seenGuide', '1'); });
  await p.goto('http://localhost:8765/index.html?dbg=1');
  await p.waitForFunction(() => window.Game, null, { timeout: 30000 });
  try { await S[name](p); } catch (e) { console.log('SCENARIO ERR', e.message); }
  console.log(errs.filter(e => !/sw\.js|404/.test(e)).join('\n') || 'no errors');
  await b.close();
})();
