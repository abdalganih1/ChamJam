// تشغيل ألعاب الثريدات داخل الخريطة + معرفة انتهائها والرجوع للخريطة
const $ = (s) => document.querySelector(s);
let reg = null, cur = null, sfx = () => {}, world = null, onCloseHook = () => {};
let regWait = null;
export function loadRegistry() {
  return regWait || (regWait = fetch('games.json').then((r) => r.json()).catch(() => { regWait = null; return { games: [] }; }).then((r) => (reg = r)));
}
export const gameFor = (iso, idx) => reg && (reg.games.find((g) => g.gov === iso && g.mission === idx) || reg.games.find((g) => g.gov === iso && g.mission === 'all'));
/** ألعاب المحافظة بترتيب المهام */
export const gamesOf = (iso) => ((reg && reg.games) || []).filter((g) => g.gov === iso).sort((a, b) => (a.mission === 'all' ? -1 : a.mission) - (b.mission === 'all' ? -1 : b.mission));
export const worldOf = (iso) => (reg && reg.worlds && reg.worlds[iso]) || '';
// نشيل index.html بس؛ باقي الصفحات (مثل homs/world.html) بتضل بامتدادها، وإلا بترجع 404 على أي خادم غير Cloudflare Pages
export const gameUrl = (g) => { const [f, h] = g.path.split('#'); return 'games/' + f.replace(/index\.html$/, '') + (h ? '#' + h : ''); };

function readTrack(t) {
  try { const v = JSON.parse(localStorage.getItem(t.key) || '{}'); const m = v[t.field] || {}; const vals = Object.values(m).map(Number).filter((x) => x > 0); return { n: vals.length, sum: JSON.stringify(m), avg: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0 }; } catch (e) { return { n: 0, sum: '', avg: 0 }; }
}
function check() {
  if (!cur || !cur.g.track || cur.finished) return;
  const t = cur.g.track, now = readTrack(t);
  const complete = now.n >= t.levels;
  if (complete && (!cur.base.complete || now.sum !== cur.base.sum)) finish(Math.max(1, Math.min(3, Math.round(now.avg || 3))));
}
// الفوز: ما منسكّر اللعبة فوراً، اللاعب لازم يشوف شاشة الفوز تبع اللعبة.
// منسجّل النجوم، وزر ✕ بيصير «✓ للخريطة» لامع. منسكّر لما اللعبة تبعت radaa:back أو تغيّر صفحتها أو يكبس اللاعب الزر.
function finish(stars) {
  if (!cur || cur.finished || cur.won) return;
  cur.won = stars; $('#game').classList.add('won');
  // جماعي: الفوز بينحسب للفريق فوراً، حتى لو اللاعب لسا ما سكّر اللعبة
  if (cur.onWin) try { cur.onWin(stars); } catch (e) {}
  const b = $('#game-close'); b.textContent = '✓ للخريطة'; b.title = 'رجوع للخريطة';
}
function settle() {
  if (!cur || cur.finished || !cur.won) return false;
  const stars = cur.won; cur.finished = true;
  const done = cur.onDone; const el = $('#game-done');
  el.querySelector('b').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  el.classList.add('show'); sfx('win', 0.7);
  setTimeout(() => { el.classList.remove('show'); close(); done && done(stars); }, 2200);
}
function close() { if (settle()) return; $('#game').classList.remove('show', 'won'); const b = $('#game-close'); b.textContent = '✕'; $('#game-frame').src = 'about:blank'; clearInterval(cur?.timer); cur = null; onCloseHook(); }

export function initGames(opts) {
  sfx = opts.sfx || sfx; onCloseHook = opts.onClose || onCloseHook;
  const ov = document.createElement('section'); ov.id = 'game'; ov.className = 'overlay';
  ov.innerHTML = `<div class="game-top"><button class="btn small" id="game-close" title="رجوع للخريطة" aria-label="رجوع للخريطة">✕</button><b id="game-title"></b><button class="btn small primary" id="game-manual" hidden>✓ خلّصتها</button><a class="btn small ghost" id="game-new" target="_blank" rel="noopener">صفحة مستقلة ↗</a></div><iframe id="game-frame" allow="autoplay; fullscreen" title="لعبة"></iframe><div id="game-done"><div><span>برافو!</span><b></b><small>رجوع للخريطة…</small></div></div>`;
  document.body.appendChild(ov);
  const norm = (p) => decodeURIComponent(p).replace(/\/index(\.html)?$/, '').replace(/\.html$/, '').replace(/\/$/, '');
  $('#game-frame').addEventListener('load', () => {
    if (!cur || world) return;
    let path; try { path = $('#game-frame').contentWindow.location.pathname; } catch (e) { return; }
    if (!path || path === 'blank') return;
    const want = new URL(gameUrl(cur.g), location.href).pathname;
    if (norm(path) !== norm(want)) { if (!cur.finished) { sfx('click', 0.4); const w = cur.won; close(); if (!w) cur = null; } }
  });
  $('#game-close').onclick = () => { sfx('click', 0.4); if (world) closeWorld(); else close(); };
  $('#game-manual').onclick = () => finish(3);
  addEventListener('message', (e) => { if (e.origin !== location.origin || !e.data) return; if (world) { if (e.data.type === 'radaa:back') closeWorld(); else if (e.data.type === 'radaa:done') world.onDone && world.onDone(e.data); return; } if (e.data.type === 'radaa:done') { if (cur && Date.now() - cur.t0 < 2500) return; finish(Math.max(1, Math.min(3, +e.data.stars || 3))); } else if (e.data.type === 'radaa:back' && cur && !cur.finished) close(); });
  addEventListener('storage', check);
}
export function openGame(g, title, onDone, opts = {}) {
  // إعادة لعب مهمة مخلّصة: ما منمسح علامة التبليغ، وإلا اللعبة بتبلّغ فوراً وبتسكّر قبل ما تنلعب
  if (!opts.replay) resetReports();
  const url = gameUrl(g);
  cur = { g, onDone, onWin: opts.onWin, finished: false, t0: Date.now(), base: g.track ? { ...readTrack(g.track), complete: readTrack(g.track).n >= g.track.levels } : null };
  cur.timer = setInterval(check, 1500);
  $('#game-title').textContent = title; $('#game-new').href = url; $('#game-frame').src = url;
  $('#game-manual').hidden = !!(g.track || g.reports);
  $('#game').classList.remove('world', 'won'); $('#game-close').textContent = '✕'; $('#game').classList.toggle('ownback', !!g.ownBack); $('#game').classList.add('show'); sfx('ok', 0.5);
}
// بعض الألعاب تبلّغ عن الفوز مرة واحدة فقط (مثلاً idlib.reported)؛ نمسح العلامة لتبلّغ الخريطة من جديد
function resetReports() { for (const k of (reg && reg.resetOnOpen) || []) { try { localStorage.removeItem(k); } catch (e) {} } try { for (const k of Object.keys(sessionStorage)) if (k.startsWith('radaa.loadout.')) sessionStorage.removeItem(k); } catch (e) {} }
export const isGameOpen = () => !!cur;

function closeWorld() { const w = world; world = null; $('#game').classList.remove('show', 'world'); $('#game-frame').src = 'about:blank'; w && w.onClose && w.onClose(); onCloseHook(); }
export function openWorld(path, title, onDone, onClose) {
  resetReports();
  world = { onDone, onClose }; cur = null;
  const url = gameUrl({ path });
  $('#game-title').textContent = title; $('#game-new').href = url; $('#game-frame').src = url;
  $('#game-manual').hidden = true; $('#game').classList.add('show', 'world');
}
