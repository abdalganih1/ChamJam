/* =====================================================================
   «سرب» — swarm engine. Deterministic grid simulator: ONE program runs
   on every robot; each robot has its own program counter, sensors and
   random generator. All robots decide on the same snapshot, then the
   moves are resolved together (trains move, swaps and collisions block).
   ===================================================================== */
const SW = (function () {
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  const ACT = { F: 1, L: 1, R: 1, B: 1, W: 1, P: 1, D: 1, X: 1, S: 1, T: 1, G: 1 };
  const RAD = { ore: 5, fire: 5, sig: 6, bot: 2, gap: 99, depot: 99, base: 99, exit: 99, plate: 99, spot: 99 };
  const PASS = '.=E,_p*';               // walkable (door 'D' when open); base 'H'/'h' is a solid hive
  const SOLID_WALL = '#tk';             // reads as «جدار»
  const BURN_GRASS = 14, BURN_TREE = 22;
  const MAXB = 48;                       // max blocks in a program

  function rng(seed) { let s = (seed >>> 0) || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return (s >>> 0) / 4294967296; }; }

  /* ---------- program helpers ---------- */
  function count(list) { let n = 0; for (const b of list || []) { n++; if (b.b) n += count(b.b); if (b.e) n += count(b.e); } return n; }
  function clone(p) { return JSON.parse(JSON.stringify(p)); }
  const KINDS = ['free', 'wall', 'gap', 'bot', 'ore', 'fire', 'base', 'depot', 'plate', 'exit', 'spot', 'carry', 'rand', 'role', 'sig'];
  const TARGETS = ['base', 'ore', 'fire', 'sig', 'exit', 'plate', 'depot', 'gap', 'spot'];
  function cleanCond(c) {
    if (!c || KINDS.indexOf(c.k) < 0) return { k: 'free', p: 'F' };
    const o = { k: c.k }; if ('FRLUN'.indexOf(c.p) >= 0 && c.p) o.p = c.p; if (c.not) o.not = 1; if (c.k === 'role') o.v = Math.max(0, Math.min(2, c.v | 0));
    return o;
  }
  /* sanitise a program received from the network or storage */
  function clean(list, depth) {
    depth = depth || 0; const out = [];
    if (!Array.isArray(list) || depth > 8) return out;
    for (const b of list) {
      if (!b || typeof b.o !== 'string') continue;
      if (ACT[b.o]) { const n = { o: b.o }; if (b.o === 'G') n.t = TARGETS.indexOf(b.t) >= 0 ? b.t : 'base'; out.push(n); }
      else if (b.o === 'rep') out.push({ o: 'rep', n: Math.max(1, Math.min(9, b.n | 0 || 2)), b: clean(b.b, depth + 1) });
      else if (b.o === 'if') { const n = { o: 'if', c: cleanCond(b.c), b: clean(b.b, depth + 1) }; if (Array.isArray(b.e)) n.e = clean(b.e, depth + 1); out.push(n); }
      else if (b.o === 'while') out.push({ o: 'while', c: cleanCond(b.c), b: clean(b.b, depth + 1) });
      if (count(out) > MAXB) break;
    }
    return out;
  }

  /* ---------- world ---------- */
  function make(L, progs, opt) {
    opt = opt || {};
    const rows = L.map, h = rows.length, w = Math.max.apply(null, rows.map(r => r.length));
    const W = { L, w, h, g: [], n: [], ft: [], bots: [], tick: 0, out: 0, fell: 0, lost: 0, put: 0, ext: 0, built: 0, sc: [0, 0],
      trees: 0, ore0: 0, plates: [], doors: [], open: false, progs: L.arena ? progs : [progs],
      seed: (opt.seed != null ? opt.seed : (L.seed || 7)) >>> 0, done: false, win: false, why: '', ev: [], fc: {}, occ: null, spots: 0 };
    let id = 0;
    for (let y = 0; y < h; y++) {
      const gr = [], nr = [], fr = [];
      for (let x = 0; x < w; x++) {
        let c = rows[y][x] || ' ';
        let role = -1, d = 0;
        const a = '^>v<'.indexOf(c), b = '8624'.indexOf(c);
        if (a >= 0) { role = 0; d = a; } else if (b >= 0) { role = 1; d = b; }
        if (role >= 0) { W.bots.push(bot(id++, x, y, d, role, W.seed)); c = L.under || '.'; }
        let n = 0, ft = 0;
        if (c === 'o') n = L.ore || 3; else if (c === 'O') { n = L.ore2 || 8; }
        if (c === 'O') c = 'o';
        if (c === 'o') W.ore0 += n;
        if (c === 'f') ft = BURN_GRASS; else if (c === 'F') { ft = BURN_TREE; W.trees++; }
        if (c === 't') W.trees++;
        if (c === 'p') W.plates.push([x, y]);
        if (c === 'D') W.doors.push([x, y]);
        if (c === '*') W.spots++;
        gr.push(c); nr.push(n); fr.push(ft);
      }
      W.g.push(gr); W.n.push(nr); W.ft.push(fr);
    }
    for (const e of L.bots || []) W.bots.push(bot(id++, e[0], e[1], e[2] || 0, e[3] || 0, W.seed));
    if (L.arena) for (const r of W.bots) r.team = r.role;
    W.total = W.bots.length;
    updDoors(W);
    return W;
  }
  function bot(id, x, y, d, role, seed) {
    return { id, x, y, d, role, team: 0, carry: 0, alive: true, out: false, halt: false, st: [], sig: 0, at: null, act: '', rng: rng((seed + 1) * 7919 + id * 104729 + 13), idle: 0 };
  }
  const inside = (W, x, y) => x >= 0 && y >= 0 && x < W.w && y < W.h;
  const cell = (W, x, y) => inside(W, x, y) ? W.g[y][x] : '#';
  function passable(W, x, y, open) {
    const c = cell(W, x, y);
    if (c === 'D') return open;
    return PASS.indexOf(c) >= 0;
  }
  function baseOf(r) { return r.team === 1 ? 'h' : 'H'; }

  /* ---------- distance fields (beacons, heat, glints) ---------- */
  function seedTest(W, t, team) {
    switch (t) {
      case 'base': { const b = team === 1 ? 'h' : 'H'; return (x, y) => W.g[y][x] === b; }
      case 'exit': return (x, y) => W.g[y][x] === 'E';
      case 'plate': return (x, y) => W.g[y][x] === 'p' && !W.occ.has(x + y * W.w);
      case 'spot': return (x, y) => W.g[y][x] === '*' && !haltedAt(W, x, y);
      case 'ore': return (x, y) => W.g[y][x] === 'o';
      case 'fire': return (x, y) => W.g[y][x] === 'f' || W.g[y][x] === 'F';
      case 'depot': return (x, y) => W.g[y][x] === 'b';
      case 'gap': return (x, y) => W.g[y][x] === ' ';
      case 'sig': return (x, y) => { const r = W.occ.get(x + y * W.w); return !!(r && r.sig > 0); };
    }
    return () => false;
  }
  function haltedAt(W, x, y) { const r = W.occ.get(x + y * W.w); return !!(r && r.halt); }
  function field(W, t, team) {
    const key = t + (team || 0);
    if (W.fc[key]) return W.fc[key];
    const N = W.w * W.h, D = new Int16Array(N).fill(32767), q = [];
    const test = seedTest(W, t, team);
    for (let y = 0; y < W.h; y++) for (let x = 0; x < W.w; x++) if (test(x, y)) { D[x + y * W.w] = 0; q.push(x + y * W.w); }
    for (let i = 0; i < q.length; i++) {
      const p = q[i], x = p % W.w, y = (p / W.w) | 0, nd = D[p] + 1;
      for (let k = 0; k < 4; k++) {
        const nx = x + DX[k], ny = y + DY[k];
        if (!inside(W, nx, ny)) continue;
        const np = nx + ny * W.w;
        if (D[np] <= nd || !passable(W, nx, ny, W.open)) continue;
        const o = W.occ.get(np); if (o && o.halt) continue;   // parked robots are walls for the beacons
        D[np] = nd; q.push(np);
      }
    }
    return (W.fc[key] = D);
  }

  /* ---------- sensors ---------- */
  function look(r, p) { const d = p === 'R' ? (r.d + 1) % 4 : p === 'L' ? (r.d + 3) % 4 : r.d; return p === 'U' ? [r.x, r.y] : [r.x + DX[d], r.y + DY[d]]; }
  function cellIs(W, r, x, y, k) {
    const c = cell(W, x, y), occ = inside(W, x, y) ? W.occ.get(x + y * W.w) : null;
    switch (k) {
      case 'free': return inside(W, x, y) && passable(W, x, y, W.open) && (!occ || occ === r);
      case 'wall': return !inside(W, x, y) || SOLID_WALL.indexOf(c) >= 0 || (c === 'D' && !W.open);
      case 'gap': return c === ' ' && inside(W, x, y);
      case 'bot': return !!occ && occ !== r;
      case 'ore': return c === 'o';
      case 'fire': return c === 'f' || c === 'F';
      case 'base': return c === baseOf(r);
      case 'depot': return c === 'b';
      case 'plate': return c === 'p';
      case 'exit': return c === 'E';
      case 'spot': return c === '*';
    }
    return false;
  }
  function cond(W, r, c) {
    let v = false;
    switch (c.k) {
      case 'carry': v = !!r.carry; break;
      case 'rand': v = r.rng() < 0.5; break;
      case 'role': v = r.role === (c.v | 0); break;
      case 'sig': v = W.bots.some(s => s !== r && s.alive && !s.out && s.sig > 0 && Math.abs(s.x - r.x) + Math.abs(s.y - r.y) <= RAD.sig); break;
      default:
        if (c.p === 'N') {
          if (c.k === 'bot') v = W.bots.some(s => s !== r && s.alive && !s.out && Math.abs(s.x - r.x) + Math.abs(s.y - r.y) <= RAD.bot);
          else { const D = field(W, c.k, r.team), dd = D[r.x + r.y * W.w]; v = dd <= (RAD[c.k] || 99); }
        } else { const q = look(r, c.p || 'F'); v = cellIs(W, r, q[0], q[1], c.k); }
    }
    return c.not ? !v : v;
  }

  /* ---------- interpreter: run one robot until it commits to an action ---------- */
  function decide(W, r) {
    const prog = W.progs[r.team] || W.progs[0];
    let ops = 0, restarts = 0;
    while (ops++ < 80) {
      let f = r.st[r.st.length - 1];
      if (!f) { if (!prog.length || restarts++ > 1) return null; r.st.push({ l: prog, i: 0, k: 'root' }); continue; }
      if (f.i >= f.l.length) {
        if (f.k === 'rep' && --f.n > 0) { f.i = 0; continue; }
        if (f.k === 'while' && cond(W, r, f.c)) { f.i = 0; continue; }
        r.st.pop(); continue;
      }
      const b = f.l[f.i++];
      if (ACT[b.o]) return b;
      if (b.o === 'rep') { if (b.b.length) r.st.push({ l: b.b, i: 0, k: 'rep', n: b.n }); }
      else if (b.o === 'if') { const ok = cond(W, r, b.c); const l = ok ? b.b : b.e; if (l && l.length) r.st.push({ l, i: 0, k: 'blk' }); }
      else if (b.o === 'while') { if (b.b.length && cond(W, r, b.c)) r.st.push({ l: b.b, i: 0, k: 'while', c: b.c }); }
    }
    return null;
  }

  function prio(W, r) { return (W.tick & 1) ? -r.id : r.id; }
  function active(r) { return r.alive && !r.out && !r.halt; }

  function updDoors(W) {
    if (!W.doors.length) { W.open = false; return; }
    const occ = new Set(); for (const r of W.bots) if (r.alive && !r.out) occ.add(r.x + r.y * W.w);
    const was = W.open;
    W.open = W.plates.length > 0 && W.plates.every(p => occ.has(p[0] + p[1] * W.w));
    // a door never closes on a robot standing in it
    if (!W.open && W.doors.some(d => occ.has(d[0] + d[1] * W.w))) W.open = true;
    if (was !== W.open) W.ev.push({ t: 'door', open: W.open });
  }

  /* ---------- one tick ---------- */
  function step(W) {
    if (W.done) return W;
    W.ev = []; W.fc = {};
    W.occ = new Map();
    for (const r of W.bots) if (r.alive && !r.out) W.occ.set(r.x + r.y * W.w, r);
    const order = W.bots.filter(active).sort((a, b) => prio(W, a) - prio(W, b));
    const intent = new Map();
    for (const r of order) {
      const b = decide(W, r);
      r.at = b; r.act = b ? b.o : '';
      if (!b) { r.idle++; continue; }
      r.idle = 0;
      intent.set(r, b);
    }
    const movers = [];
    for (const r of order) {
      const b = intent.get(r); if (!b) continue;
      switch (b.o) {
        case 'L': r.d = (r.d + 3) % 4; W.ev.push({ t: 'turn', id: r.id }); break;
        case 'R': r.d = (r.d + 1) % 4; W.ev.push({ t: 'turn', id: r.id }); break;
        case 'B': r.d = (r.d + 2) % 4; W.ev.push({ t: 'turn', id: r.id }); break;
        case 'F': movers.push(r); break;
        case 'G': approach(W, r, b.t, movers); break;
        case 'W': break;
        case 'T': r.halt = true; W.ev.push({ t: 'halt', id: r.id }); break;
        case 'S': r.sig = 4; W.ev.push({ t: 'sig', id: r.id }); break;
        case 'P': pick(W, r); break;
        case 'D': drop(W, r); break;
        case 'X': douse(W, r); break;
      }
    }
    moveAll(W, movers);
    // after moving
    for (const r of W.bots) if (r.alive && !r.out && cell(W, r.x, r.y) === 'E') { r.out = true; W.out++; r.carry = 0; W.ev.push({ t: 'exit', id: r.id, x: r.x, y: r.y }); }
    updDoors(W);
    for (const r of W.bots) if (r.sig > 0) r.sig--;
    fire(W);
    W.tick++;
    judge(W);
    return W;
  }

  function approach(W, r, t, movers) {
    const D = field(W, t, r.team), here = D[r.x + r.y * W.w];
    if (here > (RAD[t] || 99)) { W.ev.push({ t: 'lost', id: r.id }); return; }
    if (here === 0) return;
    const solid = t === 'ore' || t === 'fire' || t === 'depot' || t === 'gap' || t === 'base';
    const dirs = [r.d, (r.d + 1) % 4, (r.d + 3) % 4, (r.d + 2) % 4];
    if (solid && here === 1) {
      for (const k of dirs) { const x = r.x + DX[k], y = r.y + DY[k]; if (inside(W, x, y) && D[x + y * W.w] === 0) { if (k !== r.d) { r.d = k; W.ev.push({ t: 'turn', id: r.id }); } return; } }
      return;
    }
    let best = here, pick = [], side = [];
    for (const k of dirs) {
      const x = r.x + DX[k], y = r.y + DY[k]; if (!inside(W, x, y)) continue;
      const v = D[x + y * W.w];
      if (!passable(W, x, y, W.open) && v !== 0) continue;
      if (v < best) { best = v; pick = [k]; } else if (v === best && best < here) pick.push(k);
      if (v === here && passable(W, x, y, W.open) && !W.occ.has(x + y * W.w)) side.push(k);
    }
    if (!pick.length) return;
    // prefer a best step that is not blocked by another robot
    const freeBest = pick.filter(k => !W.occ.has(r.x + DX[k] + (r.y + DY[k]) * W.w));
    let opts = freeBest.length ? freeBest : pick;
    // all best steps blocked: sometimes step aside to break a jam
    if (!freeBest.length && side.length && r.rng() < 0.5) opts = side;
    // keep heading when it is one of the options, else let the robot's own dice choose
    let k = opts.indexOf(r.d) >= 0 ? r.d : opts[Math.floor(r.rng() * opts.length)];
    if (k !== r.d) { r.d = k; W.ev.push({ t: 'turn', id: r.id }); }
    const x = r.x + DX[k], y = r.y + DY[k];
    if (passable(W, x, y, W.open)) movers.push(r);
  }

  function pick(W, r) {
    const x = r.x + DX[r.d], y = r.y + DY[r.d], c = cell(W, x, y);
    if (r.carry) { W.ev.push({ t: 'fail', id: r.id }); return; }
    if (c === 'o') {
      r.carry = 'ore'; W.n[y][x]--; W.ev.push({ t: 'pick', id: r.id, x, y, what: 'ore', left: W.n[y][x] });
      if (W.n[y][x] <= 0) { W.g[y][x] = '.'; W.ev.push({ t: 'cell', x, y }); }
    } else if (c === 'b') { r.carry = 'blk'; W.ev.push({ t: 'pick', id: r.id, x, y, what: 'blk' }); }
    else W.ev.push({ t: 'fail', id: r.id });
  }
  function drop(W, r) {
    if (!r.carry) { W.ev.push({ t: 'fail', id: r.id }); return; }
    const x = r.x + DX[r.d], y = r.y + DY[r.d], c = cell(W, x, y), base = baseOf(r);
    if (r.carry === 'ore' && c === base) {
      r.carry = 0; W.put++; W.sc[r.team]++; W.ev.push({ t: 'put', id: r.id, team: r.team }); return;
    }
    if (r.carry === 'blk' && c === ' ' && inside(W, x, y)) {
      r.carry = 0; W.g[y][x] = '='; W.built++; W.ev.push({ t: 'build', id: r.id, x, y }); W.ev.push({ t: 'cell', x, y }); return;
    }
    W.ev.push({ t: 'fail', id: r.id });
  }
  function douse(W, r) {
    const x = r.x + DX[r.d], y = r.y + DY[r.d], c = cell(W, x, y);
    if (c === 'f') { W.g[y][x] = '_'; W.ft[y][x] = 0; }
    else if (c === 'F') { W.g[y][x] = 't'; W.ft[y][x] = -1; }
    else { W.ev.push({ t: 'spray', id: r.id, x, y, miss: 1 }); return; }
    W.ext++; W.ev.push({ t: 'spray', id: r.id, x, y }); W.ev.push({ t: 'cell', x, y });
  }

  function moveAll(W, movers) {
    if (!movers.length) return;
    const key = (x, y) => x + y * W.w;
    const plan = new Map();     // robot -> {x,y,ok,fall}
    const groups = new Map();
    for (const r of movers) {
      const x = r.x + DX[r.d], y = r.y + DY[r.d], c = cell(W, x, y);
      const p = { x, y, ok: true, fall: false };
      if (!inside(W, x, y)) p.ok = false;
      else if (c === ' ') { if (W.L.safe) p.ok = false; else p.fall = true; }
      else if (!passable(W, x, y, W.open)) p.ok = false;
      plan.set(r, p);
      if (p.ok && !p.fall) { const k = key(x, y); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r); }
    }
    for (const g of groups.values()) if (g.length > 1) { g.sort((a, b) => prio(W, a) - prio(W, b)); for (let i = 1; i < g.length; i++) plan.get(g[i]).ok = false; }
    let changed = true, guard = 0;
    while (changed && guard++ < 200) {
      changed = false;
      for (const [r, p] of plan) {
        if (!p.ok || p.fall) continue;
        const o = W.occ.get(key(p.x, p.y));
        if (!o || o === r) continue;
        const q = plan.get(o);
        if (!q || !q.ok) { p.ok = false; changed = true; continue; }
        if (!q.fall && q.x === r.x && q.y === r.y) { p.ok = false; q.ok = false; changed = true; }
      }
    }
    for (const [r, p] of plan) {
      if (!p.ok) { W.ev.push({ t: 'bump', id: r.id }); continue; }
      const fx = r.x, fy = r.y; r.x = p.x; r.y = p.y;
      if (p.fall) { r.alive = false; W.fell++; W.ev.push({ t: 'fall', id: r.id, x: p.x, y: p.y }); }
      else W.ev.push({ t: 'move', id: r.id, fx, fy });
    }
  }

  function fire(W) {
    const L = W.L;
    let burning = [];
    for (let y = 0; y < W.h; y++) for (let x = 0; x < W.w; x++) { const c = W.g[y][x]; if (c === 'f' || c === 'F') burning.push([x, y]); }
    if (!burning.length) return;
    const occ = new Set(); for (const r of W.bots) if (r.alive && !r.out) occ.add(r.x + r.y * W.w);
    if (L.spread && (W.tick + 1) % L.spread === 0) {
      for (const [x, y] of burning) for (let k = 0; k < 4; k++) {
        const nx = x + DX[k], ny = y + DY[k]; if (!inside(W, nx, ny)) continue;
        const c = W.g[ny][nx];
        if (c === ',' && !occ.has(nx + ny * W.w)) { W.g[ny][nx] = 'f'; W.ft[ny][nx] = BURN_GRASS + 1; W.ev.push({ t: 'ignite', x: nx, y: ny }); W.ev.push({ t: 'cell', x: nx, y: ny }); }
        else if (c === 't') { W.g[ny][nx] = 'F'; W.ft[ny][nx] = BURN_TREE + 1; W.ev.push({ t: 'ignite', x: nx, y: ny }); W.ev.push({ t: 'cell', x: nx, y: ny }); }
      }
    }
    for (let y = 0; y < W.h; y++) for (let x = 0; x < W.w; x++) {
      const c = W.g[y][x]; if (c !== 'f' && c !== 'F') continue;
      if (--W.ft[y][x] <= 0) { if (c === 'f') W.g[y][x] = '_'; else { W.g[y][x] = 'k'; W.lost++; } W.ev.push({ t: 'burnout', x, y }); W.ev.push({ t: 'cell', x, y }); }
    }
  }
  function fires(W) { let n = 0; for (let y = 0; y < W.h; y++) for (let x = 0; x < W.w; x++) { const c = W.g[y][x]; if (c === 'f' || c === 'F') n++; } return n; }
  function oreLeft(W) { let n = 0; for (let y = 0; y < W.h; y++) for (let x = 0; x < W.w; x++) if (W.g[y][x] === 'o') n += W.n[y][x]; return n; }
  function spotsOn(W) { let n = 0; for (const r of W.bots) if (r.alive && !r.out && W.g[r.y][r.x] === '*') n++; return n; }

  /* ---------- goals ---------- */
  function prog1(W, G) {
    switch (G.k) {
      case 'exit': return { k: 'exit', have: W.out, need: G.n || W.total };
      case 'ore': return { k: 'ore', have: W.put, need: G.n };
      case 'fire': return { k: 'fire', have: fires(W), need: 0, lost: W.lost, max: G.lost || 0 };
      case 'spot': return { k: 'spot', have: spotsOn(W), need: W.spots };
      case 'arena': return { k: 'arena', have: W.sc[0], need: W.sc[1] };
    }
    return { k: G.k, have: 0, need: 1 };
  }
  function progress(W) { const G = W.L.goal || { k: 'exit' }; return G.k === 'multi' ? G.of.map(g => prog1(W, g)) : [prog1(W, G)]; }
  /* one goal: 1 = met, -1 = can no longer be met, 0 = still open */
  function check(W, G, alive) {
    if (G.k === 'exit') { const need = G.n || W.total; if (W.out >= need) return 1; if (alive < need) return -1; return 0; }
    if (G.k === 'ore') { if (W.put >= G.n) return 1; const carried = W.bots.filter(r => r.alive && r.carry === 'ore').length; return W.put + carried + oreLeft(W) < G.n ? -1 : 0; }
    if (G.k === 'fire') { if (W.lost > (G.lost || 0)) return -1; return fires(W) ? 0 : 1; }
    if (G.k === 'spot') { if (spotsOn(W) >= W.spots) return 1; return alive < W.spots ? -1 : 0; }
    return 0;
  }
  const WHY = { exit: 'fell', ore: 'ore', fire: 'burn', spot: 'fell' };
  function judge(W) {
    const L = W.L, G = L.goal || { k: 'exit' };
    const alive = W.bots.filter(r => r.alive).length;
    const fin = (win, why) => { W.done = true; W.win = win; W.why = why; };
    if (G.k === 'arena') { if (W.tick >= L.max) fin(W.sc[0] !== W.sc[1], W.sc[0] > W.sc[1] ? 'a' : W.sc[1] > W.sc[0] ? 'b' : 'tie'); return; }
    const list = G.k === 'multi' ? G.of : [G];
    let all = true;
    for (const g of list) {
      const c = check(W, g, alive);
      if (c < 0) return fin(false, g.k === 'ore' && W.fell ? 'fell' : WHY[g.k]);
      if (c === 0) all = false;
    }
    if (all) return fin(true, G.k);
    if (W.tick >= (L.max || 300)) fin(false, 'time');
  }

  function run(L, prog, opt) {
    const W = make(L, prog, opt);
    while (!W.done) step(W);
    return W;
  }
  function stars(L, W, blocks) {
    if (!W.win) return 0;
    let s = 1; if (W.tick <= L.parT) s++; if (blocks <= L.parB) s++;
    return s;
  }

  /* compact text form used by the level files and hints:
     F L R B W P D X S T, G:target, 3{..} repeat, ?cond{..}:{..} if/else, @cond{..} while;
     cond = [!]kind[.place] (place F R L U N) or role.N */
  function parse(s) {
    let i = 0;
    const ws = () => { while (i < s.length && /[\s,]/.test(s[i])) i++; };
    const list = end => { const out = []; for (;;) { ws(); if (i >= s.length) return out; if (s[i] === end) { i++; return out; } out.push(stmt()); } };
    const block = () => { ws(); if (s[i] !== '{') throw new Error('expected { at ' + i + ' in ' + s); i++; return list('}'); };
    const cnd = () => {
      const j = s.indexOf('{', i); let t = s.slice(i, j).trim(); i = j;
      const c = {}; if (t[0] === '!') { c.not = 1; t = t.slice(1); }
      const q = t.split('.'); c.k = q[0];
      if (c.k === 'role') c.v = +q[1] || 0; else if (['carry', 'rand', 'sig'].indexOf(c.k) < 0) c.p = q[1] || 'F';
      return c;
    };
    const stmt = () => {
      const ch = s[i];
      if (/\d/.test(ch)) { let j = i; while (/\d/.test(s[j])) j++; const n = +s.slice(i, j); i = j; return { o: 'rep', n, b: block() }; }
      if (ch === '?') { i++; const c = cnd(), b = block(); ws(); const n = { o: 'if', c, b }; if (s[i] === ':') { i++; n.e = block(); } return n; }
      if (ch === '@') { i++; const c = cnd(); return { o: 'while', c, b: block() }; }
      if (ch === 'G' && s[i + 1] === ':') { i += 2; let j = i; while (j < s.length && /[a-z]/.test(s[j])) j++; const t = s.slice(i, j); i = j; return { o: 'G', t }; }
      if (!ACT[ch]) throw new Error('bad token ' + ch + ' at ' + i + ' in ' + s);
      i++; return { o: ch };
    };
    return list(null);
  }

  return { parse, make, step, run, stars, count, clean, clone, progress, fires, oreLeft, field, cond, DX, DY, RAD, MAXB, KINDS, TARGETS, cell, passable };
})();
if (typeof module !== 'undefined') module.exports = SW;
