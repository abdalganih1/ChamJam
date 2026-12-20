// اللعب الجماعي: غرفة بكود QR، كل لاعب على جهازه، نفس الخريطة، الفوز مشترك وعدّاد وقت للفريق.
// الخادم: rooms/ (Cloudflare Worker + Durable Object) على radaa-rooms.abdalganih1.workers.dev
import qrcode from 'qrcode-generator';

const WS_BASE = 'wss://radaa-rooms.abdalganih1.workers.dev/room/';
const KEY = 'radaa.team';
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const GOVN = { 'SYR-ID': 'إدلب', 'SYR-HL': 'حلب', 'SYR-HM': 'حماة', 'SYR-HI': 'حمص', 'SYR-DI': 'دمشق' };

export const TEAM = { on: false, code: null, pid: null, name: '', state: null, off: 0, ws: null, at: null };
let H = {};
let retry = 0, pingT = 0, closedByMe = false;

function pid() {
  let p = localStorage.getItem('radaa.pid');
  if (!p) { p = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); localStorage.setItem('radaa.pid', p); }
  return p;
}
const newCode = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += A[Math.floor(Math.random() * A.length)]; return s; };
export const joinUrl = (code) => location.origin + location.pathname + '?room=' + code;
export const saved = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; } };
export const urlRoom = () => { const r = new URLSearchParams(location.search).get('room'); return r && /^[A-Z0-9]{3,8}$/i.test(r) ? r.toUpperCase() : null; };
export const fmt = (ms) => { ms = Math.max(0, ms | 0); const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(x).padStart(2, '0'); };
export const elapsed = () => { const s = TEAM.state; if (!s || !s.started) return 0; return (s.tEnd || (Date.now() + TEAM.off)) - s.t0; };
export const me = () => TEAM.state && TEAM.state.players.find((p) => p.pid === TEAM.pid);
export const playersAt = (gov, mission) => (TEAM.state ? TEAM.state.players.filter((p) => p.online && p.at && p.at.gov === gov && (mission === undefined || p.at.mission === mission)) : []);

function send(o) { if (TEAM.ws && TEAM.ws.readyState === 1) TEAM.ws.send(JSON.stringify(o)); }
function connect() {
  closedByMe = false;
  const ws = new WebSocket(WS_BASE + TEAM.code + '/ws'); TEAM.ws = ws;
  ws.onopen = () => { retry = 0; send({ type: 'hello', pid: TEAM.pid, name: TEAM.name, total: H.total }); if (TEAM.at) send({ type: 'at', at: TEAM.at }); setNet(true); };
  ws.onmessage = (e) => {
    let d; try { d = JSON.parse(e.data); } catch (x) { return; }
    if (d.type === 'state') {
      const prev = TEAM.state; TEAM.state = d; TEAM.off = d.now - Date.now();
      renderLobby(); renderHud();
      if (d.started && !TEAM.on) { TEAM.on = true; closeLobby(); document.body.classList.add('team-on'); H.onStart && H.onStart(d); }
      else if (TEAM.on) H.onState && H.onState(d, prev);
    } else if (d.type === 'win') { H.onWin && H.onWin(d); }
  };
  ws.onclose = () => { setNet(false); if (closedByMe) return; retry++; setTimeout(() => { if (!closedByMe && TEAM.code) connect(); }, Math.min(8000, 600 * retry)); };
  ws.onerror = () => {};
  clearInterval(pingT); pingT = setInterval(() => send({ type: 'ping' }), 25000);
}
function setNet(ok) { const h = $('#team-hud'); if (h) h.classList.toggle('offline', !ok); }

export function setAt(at) { TEAM.at = at; send({ type: 'at', at }); }
export function sendDone(gov, mission, stars, finished) { send({ type: 'done', gov, mission, stars, finished: !!finished }); }
export function sendFinished() { send({ type: 'finished' }); }

// ── واجهة اللوبي ──
function buildUI() {
  const ov = document.createElement('section'); ov.id = 'team-lobby'; ov.className = 'overlay';
  ov.innerHTML = `<div class="glass tl-card">
    <div class="tl-qr"><div id="tl-qr"></div><b id="tl-code"></b></div>
    <div class="tl-side">
      <h2>👥 الفريق</h2>
      <label class="tl-name"><span>اسمك</span><input id="tl-name" maxlength="18" autocomplete="off" enterkeyhint="done"></label>
      <div id="tl-players"></div>
      <div class="tl-actions">
        <button class="btn primary big" id="tl-start">▶ ابدأ اللعب</button>
        <button class="btn small" id="tl-share">🔗 رابط</button>
        <button class="btn small ghost" id="tl-leave">↩ فردي</button>
        <button class="btn small ghost" id="tl-close" hidden>✕</button>
      </div>
    </div></div>`;
  document.body.appendChild(ov);
  const hud = document.createElement('div'); hud.id = 'team-hud'; hud.innerHTML = '<b id="th-time">00:00</b><div id="th-players"></div>';
  hud.onclick = () => { openLobbySheet(); };
  document.body.appendChild(hud);
  $('#tl-name').addEventListener('change', () => { const v = $('#tl-name').value.trim(); if (!v) return; TEAM.name = v; localStorage.setItem('radaa.name', v); persist(); send({ type: 'name', name: v }); });
  $('#tl-name').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });
  $('#tl-start').onclick = () => { $('#tl-name').dispatchEvent(new Event('change')); H.sfx && H.sfx('ok', 0.5); send({ type: 'start' }); };
  $('#tl-share').onclick = async () => { const u = joinUrl(TEAM.code); try { if (navigator.share) await navigator.share({ title: 'ردع الظلام · فريق', url: u }); else { await navigator.clipboard.writeText(u); H.toast && H.toast('تم نسخ الرابط'); } } catch (e) {} };
  $('#tl-leave').onclick = () => { leave(); H.onLeave && H.onLeave(); };
  $('#tl-close').onclick = () => closeLobby();
  setInterval(() => { const t = $('#th-time'); if (t && TEAM.on) t.textContent = '⏱ ' + fmt(elapsed()); }, 500);
}
function persist() { localStorage.setItem(KEY, JSON.stringify({ code: TEAM.code, name: TEAM.name })); }
function renderQR() {
  const q = qrcode(0, 'M'); q.addData(joinUrl(TEAM.code)); q.make();
  $('#tl-qr').innerHTML = q.createSvgTag({ cellSize: 6, margin: 2, scalable: true });
  $('#tl-code').textContent = TEAM.code;
}
function renderLobby() {
  const el = $('#tl-players'); if (!el || !TEAM.state) return;
  el.innerHTML = TEAM.state.players.map((p) => `<span class="tp${p.online ? '' : ' off'}${p.pid === TEAM.pid ? ' me' : ''}" style="--c:${p.color}"><i>${esc((p.name || '؟')[0])}</i>${esc(p.name)}</span>`).join('');
  $('#tl-start').hidden = !!TEAM.state.started;
}
function renderHud() {
  const el = $('#th-players'); if (!el || !TEAM.state) return;
  el.innerHTML = TEAM.state.players.filter((p) => p.online).map((p) => {
    const where = p.at ? GOVN[p.at.gov] + (p.at.mission != null ? ' ' + (p.at.mission + 1) : p.at.world ? ' 🌐' : '') : '';
    return `<span class="tp${p.pid === TEAM.pid ? ' me' : ''}" style="--c:${p.color}" title="${esc(p.name)}"><i>${esc((p.name || '؟')[0])}</i><small>${esc(p.name)}${where ? ' · ' + esc(where) : ''}</small></span>`;
  }).join('');
}
function closeLobby() { $('#team-lobby').classList.remove('show'); }
function openLobbySheet() { if (!TEAM.code) return; renderQR(); renderLobby(); $('#tl-close').hidden = false; $('#tl-leave').textContent = '🚪 خروج'; $('#team-lobby').classList.add('show'); }

// يفتح غرفة (جديدة أو موجودة) ويعرض QR
export function openLobby(code) {
  const sv = saved();
  TEAM.pid = pid();
  TEAM.code = code || (sv && sv.code) || newCode();
  TEAM.name = (sv && sv.name) || localStorage.getItem('radaa.name') || '';
  persist();
  $('#tl-name').value = TEAM.name;
  renderQR(); $('#tl-close').hidden = true; $('#tl-leave').textContent = '↩ فردي';
  $('#team-lobby').classList.add('show');
  if (TEAM.ws) { closedByMe = true; try { TEAM.ws.close(); } catch (e) {} }
  connect();
  if (!TEAM.name) setTimeout(() => $('#tl-name').focus(), 400);
}
export function leave() {
  closedByMe = true; try { TEAM.ws && TEAM.ws.close(); } catch (e) {}
  clearInterval(pingT); localStorage.removeItem(KEY);
  Object.assign(TEAM, { on: false, code: null, state: null, ws: null, at: null });
  closeLobby(); document.body.classList.remove('team-on');
  if (urlRoom()) history.replaceState(null, '', location.pathname + location.hash);
}
export function initTeam(h) { H = h; buildUI(); }
