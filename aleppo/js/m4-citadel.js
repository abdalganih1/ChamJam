// المهمة 4: اختراق قلعة حلب (برمجة روبوت بالتوقيت والتكرار)
const CitadelSim = (() => {
  // # جدار، . أرض، S بداية، T قاعة العرش، D باب برمز، L ليزر، G مسار الحارس
  const MAP = [
    '###########',
    '#T..D.....#',
    '#####G###.#',
    '#####G###.#',
    '#....G....#',
    '#.#########',
    '#.#########',
    '#...L...L.#',
    '#########.#',
    '#S........#',
    '###########'
  ];
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]]; // شرق، جنوب، غرب، شمال
  const lasers = [{ x: 8, y: 7, phase: 0 }, { x: 4, y: 7, phase: 2 }];
  const laserOn = (l, t) => ((t + l.phase) % 4) < 2;
  const guardTrack = [2, 3, 4, 3]; // صفوف الحارس في العمود 5
  const guardAt = t => ({ x: 5, y: guardTrack[t % 4] });
  const cell = (x, y) => (MAP[y] || '')[x] || '#';
  const start = () => ({ x: 1, y: 9, d: 0 });

  // يحوّل البرنامج إلى أفعال منفصلة
  const expand = prog => prog.flatMap(p => Array(p.n).fill(p.c));

  // خطوة واحدة: تعيد الحالة الجديدة أو سبب الفشل
  function step(s, act, t, doorOpen) {
    let { x, y, d } = s;
    if (act === 'R') d = (d + 1) % 4;
    else if (act === 'L') d = (d + 3) % 4;
    else if (act === 'F') {
      const nx = x + DIRS[d][0], ny = y + DIRS[d][1], c = cell(nx, ny);
      if (c === '#') return { fail: 'wall', x, y, d };
      if (c === 'D' && !doorOpen) return { fail: 'door', x, y, d };
      x = nx; y = ny;
    }
    const g0 = guardAt(t - 1), g1 = guardAt(t);
    if ((g1.x === x && g1.y === y) || (g0.x === x && g0.y === y && g1.x === s.x && g1.y === s.y)) return { fail: 'guard', x, y, d };
    for (const l of lasers) if (l.x === x && l.y === y && laserOn(l, t)) return { fail: 'laser', x, y, d };
    if (cell(x, y) === 'T') return { win: true, x, y, d };
    return { x, y, d };
  }
  function run(prog, doorOpen) {
    let s = start(); const frames = [{ ...s, t: 0 }];
    const acts = expand(prog);
    for (let i = 0; i < acts.length; i++) {
      const t = i + 1, r = step(s, acts[i], t, doorOpen);
      frames.push({ ...r, t, i });
      if (r.fail || r.win) return { frames, result: r.fail || 'win' };
      s = r;
    }
    return { frames, result: 'short' };
  }
  return { MAP, lasers, laserOn, guardAt, cell, start, run, step, expand, DIRS };
})();
if (typeof module !== 'undefined') module.exports = CitadelSim;

if (typeof document !== 'undefined') {
  const G = Game, $ = G.$, S = CitadelSim;
  const SVG = {
    F: '<svg viewBox="0 0 32 32" width="30" height="30"><path d="M16 4l9 11h-6v13h-6V15H7z" fill="currentColor"/></svg>',
    L: '<svg viewBox="0 0 32 32" width="30" height="30"><path d="M24 28V16q0-6-6-6h-6V5l-8 8 8 8v-5h6v12z" fill="currentColor"/></svg>',
    R: '<svg viewBox="0 0 32 32" width="30" height="30"><path d="M8 28V16q0-6 6-6h6V5l8 8-8 8v-5h-6v12z" fill="currentColor"/></svg>',
    W: '<svg viewBox="0 0 32 32" width="30" height="30"><path d="M8 4h16v3q0 6-6 9 6 3 6 9v3H8v-3q0-6 6-9-6-3-6-9z" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M12 26q0-4 4-6 4 2 4 6z" fill="currentColor"/></svg>'
  };
  const CMDS = ['F', 'L', 'R', 'W'];
  const LABEL = { F: 'تقدّم', L: 'انعطف يساراً', R: 'انعطف يميناً', W: 'انتظر' };
  let prog = [], view = null, playing = null, frame = { ...S.start(), t: 0 }, activeIdx = -1;
  const doorOpen = () => !!G.state.code;

  function renderProg() {
    $('m4Prog').innerHTML = prog.map((p, i) =>
      `<li class="${i === activeIdx ? 'act' : ''}"><button data-i="${i}" aria-label="${LABEL[p.c]} ${p.n}">${SVG[p.c]}${p.n > 1 ? `<b>${p.n}</b>` : ''}</button><button class="x" data-x="${i}" aria-label="احذف">✕</button></li>`).join('')
      + (prog.length ? '' : '<li class="ghost"><button tabindex="-1">' + SVG.F + '</button></li>');
    $('m4Prog').querySelectorAll('[data-i]').forEach(b => b.onclick = () => { if (playing) return; const p = prog[+b.dataset.i]; p.n = p.n % 9 + 1; renderProg(); });
    $('m4Prog').querySelectorAll('[data-x]').forEach(b => b.onclick = () => { if (playing) return; prog.splice(+b.dataset.x, 1); renderProg(); });
    if (!playing) preview();
  }
  function preview() {
    if (!window.THREE) return;
    const { frames, result } = S.run(prog, doorOpen());
    Citadel3D.setPath(prog.length ? frames : [], result);
    $('m4Run').classList.toggle('ready', result === 'win');
  }
  function draw() {
    if (window.THREE) { Citadel3D.show(frame, S, doorOpen()); return; }
    if (!view) return;
    const { c, w } = view, n = S.MAP.length, cs = w / n, t = frame.t, hgt = cs * .35;
    c.fillStyle = '#0b0f18'; c.fillRect(0, 0, w, w);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const ch = S.cell(x, y), px = x * cs, py = y * cs;
      if (ch === '#') continue;
      c.fillStyle = (x + y) % 2 ? '#3a3326' : '#40382a'; c.fillRect(px, py, cs, cs);
      if (ch === 'T') { c.fillStyle = '#5a1f1a'; c.fillRect(px, py, cs, cs); c.fillStyle = '#e2483c'; c.beginPath(); c.arc(px + cs / 2, py + cs / 2, cs * .25 + Math.sin(performance.now() / 200) * 2, 0, 7); c.fill(); }
      if (ch === 'S') { c.strokeStyle = '#34c27a'; c.strokeRect(px + 3, py + 3, cs - 6, cs - 6); }
      if (ch === 'D') { const open = doorOpen(); c.fillStyle = open ? '#34c27a55' : '#6b4a26'; c.fillRect(px + 2, py + cs * .1, cs - 4, cs * .8); c.fillStyle = '#e9dcc1'; c.font = `700 ${cs * .35}px Tajawal`; c.textAlign = 'center'; c.fillText(open ? '' : '#', px + cs / 2, py + cs * .62); }
      if (ch === 'G') { c.fillStyle = '#ffffff08'; c.fillRect(px, py, cs, cs); }
    }
    // ليزر
    S.lasers.forEach(l => {
      const on = S.laserOn(l, t), px = l.x * cs + cs / 2;
      c.strokeStyle = on ? '#ff3b30' : '#ff3b3033'; c.lineWidth = on ? 4 : 1.5;
      c.beginPath(); c.moveTo(px, l.y * cs); c.lineTo(px, l.y * cs + cs); c.stroke();
      if (on) { c.fillStyle = '#ff3b3022'; c.fillRect(l.x * cs, l.y * cs, cs, cs); }
    });
    // جدران بارتفاع (إحساس 2.5D)
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (S.cell(x, y) !== '#') continue;
      const px = x * cs, py = y * cs - hgt;
      c.fillStyle = '#7d6a4c'; c.fillRect(px, py + cs, cs, hgt);
      c.fillStyle = '#c9b48d'; c.fillRect(px, py, cs, cs);
      c.strokeStyle = '#00000022'; c.strokeRect(px + .5, py + .5, cs - 1, cs - 1);
    }
    // الحارس
    const g = S.guardAt(t);
    c.fillStyle = '#e2483c'; c.beginPath(); c.arc(g.x * cs + cs / 2, g.y * cs + cs / 2, cs * .32, 0, 7); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(g.x * cs + cs / 2, g.y * cs + cs / 2, cs * .1, 0, 7); c.fill();
    // الروبوت
    const rx = frame.x * cs + cs / 2, ry = frame.y * cs + cs / 2, [dx, dy] = S.DIRS[frame.d];
    c.fillStyle = frame.fail ? '#e2483c' : '#34c27a';
    c.fillRect(rx - cs * .28, ry - cs * .28, cs * .56, cs * .56);
    c.fillStyle = '#0b0f18'; c.beginPath(); c.arc(rx + dx * cs * .16, ry + dy * cs * .16, cs * .09, 0, 7); c.fill();
  }
  function idleLoop() { // الحراس والليزر يتحركون حتى قبل التشغيل
    if (!$('m4').classList.contains('on')) return;
    if (!playing) { frame = { ...S.start(), t: Math.floor(performance.now() / 600) % 4 + 4 }; draw(); }
    setTimeout(idleLoop, 600);
  }
  function runProg() {
    if (playing || !prog.length) return;
    const { frames, result } = S.run(prog, doorOpen());
    let k = 0;
    const acts = S.expand(prog);
    const blockOf = i => { let s = 0; for (let b = 0; b < prog.length; b++) { s += prog[b].n; if (i < s) return b; } return -1; };
    playing = setInterval(() => {
      frame = frames[k]; activeIdx = frame.i != null ? blockOf(frame.i) : -1; renderProg(); draw();
      if (frame.i != null) G.tone(acts[frame.i] === 'F' ? 330 : 440, .05, 'square', .05);
      k++;
      if (k >= frames.length) {
        clearInterval(playing); playing = null; activeIdx = -1;
        if (result === 'win') return win();
        if (result === 'laser') G.sfx('laserRetro_002', .6); G.fail(); playing = 1;
        setTimeout(() => { playing = null; frame = { ...S.start(), t: 0 }; if (window.THREE) Citadel3D.reset(); renderProg(); draw(); }, 1400);
      }
    }, 380);
  }
  function win() {
    const blocks = prog.length, stars = blocks <= 16 ? 3 : blocks <= 22 ? 2 : 1;
    G.state.stars = Math.max(G.state.stars || 0, stars);
    G.complete(4, 'حلب تضيء من جديد', `<p>انتزع الروبوت قلب System Zero من قاعة العرش، فانطلق النور من القلعة إلى كل أحياء حلب.</p>
      <p style="font-size:22px;color:#d4793b">${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</p><p>برنامجك من ${blocks} أمراً.${stars < 3 ? ' هل تستطيع اختصاره إلى 16 أو أقل؟' : ''}</p>
      <p>مكافآت حلب في حقيبتك:</p>${window.ALEPPO_REWARDS.map(r => `<div class="reward"><b>${r.vague}</b></div>`).join('')}
      <p>تحوّلت حلب إلى الأخضر، وأصبحت حماة حمراء: إنها متاحة الآن.</p>`);
  }
  G.on('m4', {
    enter() {
      if (!G.state.code) { G.state.code = '4500'; G.save(); } // رمز المطبخ (للتقييم بلا ترتيب)
      if (window.THREE) { Citadel3D.init($('m4Cv'), S); Citadel3D.reset(); Citadel3D.start(S); } else view = G.fitCanvas($('m4Cv'));
      frame = { ...S.start(), t: 0 };
      $('m4Stars').textContent = G.state.stars ? '★'.repeat(G.state.stars) : '';
      renderProg(); draw(); idleLoop();
    },
    leave() { if (playing) { clearInterval(playing); playing = null; } if (window.THREE) Citadel3D.stop(); }
  });
  document.addEventListener('DOMContentLoaded', () => {
    $('m4Cmds').innerHTML = CMDS.map(c => `<button data-c="${c}" aria-label="${LABEL[c]}">${SVG[c]}</button>`).join('');
    $('m4Cmds').querySelectorAll('button').forEach(b => b.onclick = () => {
      if (playing) return;
      const last = prog[prog.length - 1];
      if (last && last.c === b.dataset.c && last.n < 9) last.n++; else prog.push({ c: b.dataset.c, n: 1 });
      G.sfx('click_002', .5); renderProg();
    });
    $('m4Run').addEventListener('click', runProg);
    $('m4Clear').addEventListener('click', () => { if (playing) return; prog = []; frame = { ...S.start(), t: 0 }; renderProg(); draw(); });
    window.addEventListener('resize', () => { if (!window.THREE && $('m4').classList.contains('on')) { view = G.fitCanvas($('m4Cv')); draw(); } });
  });
}
