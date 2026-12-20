// غرف اللعب الجماعي لـ«ردع الظلام»: كل غرفة Durable Object واحد، والاتصال WebSocket.
// GET /room/<CODE>/ws  →  WebSocket
const COLORS = ['#ffd36b', '#4fd1ff', '#ff6bd5', '#7dff8a', '#ff8a4f', '#b48cff', '#ff5c6c', '#4fffd6'];
const CHAIN = ['SYR-ID', 'SYR-HL', 'SYR-HM', 'SYR-HI', 'SYR-DI'];

export default {
  async fetch(req, env) {
    const u = new URL(req.url);
    const m = u.pathname.match(/^\/room\/([A-Z0-9]{3,8})\/ws$/);
    if (m) {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('expected websocket', { status: 426 });
      const stub = env.ROOM.get(env.ROOM.idFromName(m[1]));
      return stub.fetch(req);
    }
    return new Response('radaa-rooms ok', { headers: { 'access-control-allow-origin': '*' } });
  },
};

export class Room {
  constructor(state, env) {
    this.state = state;
    this.st = null;
  }
  async load() {
    if (!this.st) this.st = (await this.state.storage.get('st')) || { code: '', players: {}, order: [], started: false, t0: 0, tEnd: 0, done: {}, total: 0 };
    return this.st;
  }
  async persist() { await this.state.storage.put('st', this.st); }

  async fetch(req) {
    await this.load();
    const code = new URL(req.url).pathname.split('/')[2];
    if (!this.st.code) this.st.code = code;
    const pair = new WebSocketPair();
    this.state.acceptWebSocket(pair[1]);
    return new Response(null, { status: 101, webSocket: pair[0] });
  }

  online() {
    const set = new Set();
    for (const ws of this.state.getWebSockets()) { const a = ws.deserializeAttachment(); if (a && a.pid) set.add(a.pid); }
    return set;
  }
  view() {
    const on = this.online();
    const players = this.st.order.map((pid) => ({ ...this.st.players[pid], pid, online: on.has(pid) }));
    return { type: 'state', code: this.st.code, players, started: this.st.started, t0: this.st.t0, tEnd: this.st.tEnd, done: this.st.done, total: this.st.total, now: Date.now() };
  }
  broadcast(extra) {
    const msg = JSON.stringify(extra || this.view());
    for (const ws of this.state.getWebSockets()) { try { ws.send(msg); } catch (e) {} }
  }

  async webSocketMessage(ws, raw) {
    await this.load();
    let d; try { d = JSON.parse(raw); } catch (e) { return; }
    const a = ws.deserializeAttachment() || {};
    const st = this.st;
    if (d.type === 'hello') {
      const pid = String(d.pid || '').slice(0, 40); if (!pid) return;
      ws.serializeAttachment({ pid });
      if (!st.players[pid]) {
        st.order.push(pid);
        st.players[pid] = { name: '', color: COLORS[(st.order.length - 1) % COLORS.length], at: null, joined: Date.now(), wins: 0 };
      }
      st.players[pid].name = String(d.name || '').slice(0, 18) || 'لاعب ' + (st.order.indexOf(pid) + 1);
      if (d.total) st.total = Math.max(1, Math.min(60, +d.total || 0));
      await this.persist(); this.broadcast(); return;
    }
    const pid = a.pid; if (!pid || !st.players[pid]) return;
    const P = st.players[pid];
    if (d.type === 'name') { P.name = String(d.name || '').slice(0, 18) || P.name; }
    else if (d.type === 'start') { if (!st.started) { st.started = true; st.t0 = Date.now(); } }
    else if (d.type === 'at') {
      const at = d.at && CHAIN.includes(d.at.gov) ? { gov: d.at.gov, mission: Number.isInteger(d.at.mission) ? d.at.mission : null, world: !!d.at.world } : null;
      P.at = at;
    } else if (d.type === 'done') {
      if (!st.started || !CHAIN.includes(d.gov) || !Number.isInteger(d.mission) || d.mission < 0 || d.mission > 20) return;
      const g = st.done[d.gov] || (st.done[d.gov] = {});
      const stars = Math.max(1, Math.min(3, +d.stars || 3));
      const prev = g[d.mission];
      if (!prev) { g[d.mission] = { s: stars, by: pid, t: Date.now() - st.t0 }; P.wins = (P.wins || 0) + 1; }
      else if (stars > prev.s) prev.s = stars;
      if (d.finished && !st.tEnd) st.tEnd = Date.now();
      this.broadcast({ type: 'win', pid, gov: d.gov, mission: d.mission, stars });
    } else if (d.type === 'finished') { if (st.started && !st.tEnd) st.tEnd = Date.now(); }
    else if (d.type === 'ping') { try { ws.send(JSON.stringify({ type: 'pong', now: Date.now() })); } catch (e) {} return; }
    await this.persist(); this.broadcast();
  }
  async webSocketClose(ws) { await this.load(); this.broadcast(); }
  async webSocketError(ws) { await this.load(); this.broadcast(); }
}
