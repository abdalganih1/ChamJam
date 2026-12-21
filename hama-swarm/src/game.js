/* =====================================================================
   «سرب» — screens, level flow, run loop, lessons, tutorial, arena, net
   ===================================================================== */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const store = {
  get(k, d) { try { const v = localStorage.getItem('chamjam.hama.swarm.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('chamjam.hama.swarm.' + k, JSON.stringify(v)); } catch (e) {} }
};
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const Settings = Object.assign({ snd: true, vib: true, perf: false, trail: true, open: true }, store.get('set', {}));
const Prog = Object.assign({ done: {}, hint: {} }, store.get('prog', {}));
const Stats = Object.assign({ runs: 0, ticks: 0, ore: 0, ext: 0, built: 0, out: 0, fell: 0, aw: 0, al: 0, at: 0, bots: 0 }, store.get('stats', {}));
const Progs = store.get('progs', {});
function saveAll() { store.set('prog', Prog); store.set('stats', Stats); store.set('progs', Progs); }
let toastT;
function toast(msg, long, cls) { const t = $('#toast'); t.innerHTML = msg; t.className = 'toast on' + (cls ? ' ' + cls : ''); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), long ? 4200 : 2400); }
function sheet(id, on) { $('#' + id).classList.toggle('on', on !== false); }
function closeSheets() { $$('.sheet.on').forEach(s => s.classList.remove('on')); }
let bannerT;
function banner(k, t, s, bad) { const b = $('#banner'); $('#bnK').textContent = k || ''; $('#bnT').textContent = t; $('#bnS').textContent = s || ''; b.className = 'banner on' + (bad ? ' bad' : ''); clearTimeout(bannerT); bannerT = setTimeout(() => b.classList.remove('on'), 1700); }
function solvedCount() { return Object.keys(Prog.done).length; }
function starSum() { let n = 0; for (const k in Prog.done) n += Prog.done[k]; return n; }
function unlocked(i) { return Settings.open || i === 0 || !!Prog.done[LEVELS[i - 1].id] || !!Prog.done[LEVELS[i].id]; }
function nextIdx() { for (let i = 0; i < LEVELS.length; i++) if (!Prog.done[LEVELS[i].id]) return i; return LEVELS.length - 1; }
LEVELS.forEach((L, i) => { L.idx = i; L.no = LEVELS.filter((M, j) => M.ch === L.ch && j <= i).length; });

/* ---------------- screens ---------------- */
const UI = {
  cur: 'home',
  show(id) {
    $$('.screen').forEach(s => s.classList.toggle('on', s.id === id)); this.cur = id;
    if (id === 'home') this.home(); if (id === 'map') this.map();
    Bg.on = id !== 'game';
    if (id === 'game') setTimeout(() => View.resize(), 30);
  },
  home() {
    $('#hSolved').textContent = AR(solvedCount()); $('#hTotal').textContent = AR(LEVELS.length); $('#hStars').textContent = AR(starSum()); $('#hBots').textContent = AR(Stats.bots);
    const L = LEVELS[nextIdx()]; $('#hNext').textContent = (solvedCount() >= LEVELS.length ? 'أعد أي مرحلة لتحسين نجومك' : 'الفصل ' + AR(L.ch + 1) + '، ' + L.name);
  },
  map() {
    $('#mStars').textContent = AR(starSum()); $('#mMax').textContent = AR(LEVELS.length * 3);
    let h = ''; const nx = nextIdx();
    CHAPTERS.forEach((C, ci) => {
      const ls = LEVELS.filter(L => L.ch === ci), done = ls.filter(L => Prog.done[L.id]).length, lock = !unlocked(ls[0].idx);
      h += `<div class="chap${lock ? ' lock' : ''}" style="--cc:${C.color}"><div class="ct"><div class="ci"><svg><use href="#${C.icon}"/></svg></div><div><h3><i class="cno">${AR(ci + 1)}</i>${C.name}</h3><div class="cs">${C.sub}</div></div><div class="cn"><b>${AR(done)}/${AR(ls.length)}</b>مرحلة</div></div><div class="lvls">`;
      for (const L of ls) {
        const st = Prog.done[L.id] || 0, ok = unlocked(L.idx);
        h += `<button class="lv${st ? ' done' : ''}${L.idx === nx ? ' cur' : ''}${ok ? '' : ' lock'}" data-lv="${L.idx}"><span class="n">${AR(L.no)}</span><span class="nm">${L.name}</span><span class="st">${[0, 1, 2].map(i => `<i class="${i < st ? 'on' : ''}"></i>`).join('')}</span></button>`;
      }
      h += `</div>${lock ? '' : `<button class="lessonBtn" data-lesson="${ci}"><svg class="ico"><use href="#i-book"/></svg>درس الفصل</button>`}</div>`;
    });
    $('#chaps').innerHTML = h;
  },
  stats() {
    const S = Stats, items = [[solvedCount() + ' / ' + LEVELS.length, 'مراحل محلولة'], [starSum(), 'نجوم'], [S.bots, 'يراعات برمجتها'], [S.runs, 'مرّات التشغيل'], [S.ticks, 'خطوات محاكاة'], [S.ore, 'بلّورات جُمعت'], [S.ext, 'حرائق أُطفئت'], [S.built, 'حجارة جسور'], [S.out, 'يراعات خرجت'], [S.fell, 'يراعات سقطت'], [S.aw + ' – ' + S.al, 'الحلبة: فوز – خسارة'], [S.at, 'تعادلات في الحلبة']];
    $('#statBox').innerHTML = items.map(([b, s]) => `<div class="stat"><b>${AR(b)}</b><span>${s}</span></div>`).join('');
    sheet('statS');
  }
};

/* ---------------- lessons & guide ---------------- */
const ART = {
  bots(n, col, dir) { let s = ''; for (let i = 0; i < n; i++) { const x = 40 + i * 44; s += `<circle cx="${x}" cy="70" r="13" fill="${col}"/><circle cx="${x - 4}" cy="67" r="2.4" fill="#0a0f26"/><circle cx="${x + 4}" cy="67" r="2.4" fill="#0a0f26"/><path d="M${x} ${dir ? 50 : 52}v-14M${x - 6} 42l6-7 6 7" stroke="${col}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`; } return s; },
  card(x, y, t, col) { return `<rect x="${x}" y="${y}" width="${t.length * 8 + 28}" height="28" rx="9" fill="${col}"/><text x="${x + 14}" y="${y + 19}" font-size="13" font-weight="700" fill="#090c1c" font-family="IBM Plex Sans Arabic,sans-serif" direction="rtl" text-anchor="start">${t}</text>`; }
};
const LESSONS = [
  { t: 'حماة المظلمة: برنامج واحد… سرب كامل', art: `<svg viewBox="0 0 320 120"><rect x="110" y="6" width="100" height="26" rx="9" fill="#45e6ff"/><text x="160" y="24" font-size="13" font-weight="700" text-anchor="middle" fill="#090c1c" font-family="sans-serif">▲ تقدّم</text><path d="M160 32v6M60 52 160 38 260 52" stroke="#ffb547" stroke-opacity=".5" stroke-width="2" fill="none" stroke-dasharray="4 4"/>${ART.bots(6, '#ffb547', 1).replace(/cx="(\d+)"/g, (m, x) => `cx="${+x + 25}"`).replace(/M(\d+) /g, (m, x) => `M${+x + 25} `).replace(/M(\d+) 42/g, (m, x) => `M${+x} 42`)}</svg>`,
    p: ['كل يراعة تحمل <b>نسخة من برنامجك نفسه</b>، وتنفّذه مع الأخريات في اللحظة نفسها، و<b>البرنامج يتكرّر</b> من أوله دائماً.', '«يمين» و«يسار» بالنسبة إلى <b>اليراعة نفسها</b> لا إلى الشاشة.', 'كتلة <b>«إذا… وإلا»</b> تجعل كل يراعة تقرّر وحدها حسب ما تراه: جدار؟ فانوس؟ حفرة؟', '<b>«اقترب من»</b> خطوة نحو أقرب فانوس مطفأ، و<b>«اثبت»</b> يوقف اليراعة فوقه فيضيء.'] },
];
function showLesson(ci, after) {
  const C = CHAPTERS[ci], Ls = LESSONS[ci];
  $('#lessonC').style.setProperty('--cc', C.color);
  $('#lessonC').innerHTML = `<h2 style="color:${C.color}"><svg class="ico"><use href="#${C.icon}"/></svg>${Ls.t}<button class="ibtn x" data-close aria-label="إغلاق"><svg class="ico"><use href="#i-x"/></svg></button></h2><div class="art">${Ls.art}</div>${Ls.p.map((p, i) => `<div class="ls"><i>${AR(i + 1)}</i><span>${p}</span></div>`).join('')}<button class="btn amber" id="lsGo" style="width:100%;margin-top:14px"><svg class="ico"><use href="#i-check"/></svg>فهمت، لنجرّب</button>`;
  sheet('lessonS');
  $('#lsGo').onclick = () => { sheet('lessonS', false); Sound.click(); if (after) after(); };
}
const GUIDE = [
  ['سرب حماة: برنامج واحد لكل اليراعات', `<svg viewBox="0 0 320 130"><rect x="120" y="8" width="80" height="44" rx="10" fill="#161e48" stroke="#ffb547" stroke-width="2"/><rect x="132" y="18" width="56" height="10" rx="4" fill="#45e6ff"/><rect x="132" y="32" width="40" height="10" rx="4" fill="#ff7ac8"/>${[40, 100, 160, 220, 280].map(x => `<path d="M160 52 ${x} 92" stroke="#ffb547" stroke-opacity=".35" stroke-width="1.5"/><circle cx="${x}" cy="104" r="12" fill="#ffb547"/><circle cx="${x - 4}" cy="101" r="2" fill="#0a0f26"/><circle cx="${x + 4}" cy="101" r="2" fill="#0a0f26"/>`).join('')}</svg>`, 'تكتب <b>برنامجاً واحداً</b> فيُنسخ إلى كل «يراعة» في السرب. كلها تنفّذه معاً، وكل واحدة من مكانها. البرنامج <b>يتكرّر دائماً</b> من أوله.'],
  ['ابنِ البرنامج بالكتل', `<svg viewBox="0 0 320 130"><rect x="20" y="90" width="50" height="30" rx="8" fill="#45e6ff"/><rect x="76" y="90" width="50" height="30" rx="8" fill="#45e6ff"/><rect x="132" y="90" width="50" height="30" rx="8" fill="#ffb547"/><rect x="188" y="90" width="50" height="30" rx="8" fill="#ff7ac8"/><rect x="244" y="90" width="56" height="30" rx="8" fill="#5dffb0"/><rect x="40" y="14" width="240" height="60" rx="12" fill="none" stroke="#ffb547" stroke-dasharray="5 5"/><rect x="56" y="26" width="90" height="16" rx="5" fill="#ff7ac8"/><rect x="74" y="48" width="60" height="14" rx="5" fill="#45e6ff"/><path d="M160 46h70" stroke="#ffb547" stroke-width="3"/><path d="M213 88 190 62" stroke="#fff" stroke-width="2" stroke-dasharray="3 3"/></svg>`, 'اضغط كتلة من الأسفل فتُضاف عند <b>المؤشّر المضيء</b>. اضغط أي كتلة في البرنامج لتعدّلها أو تحذفها أو تنقلها. الكتل الحاوية (كرّر، إذا، طالما) تضع المؤشّر داخلها.'],
  ['الحسّاسات تصنع الذكاء', `<svg viewBox="0 0 320 130"><circle cx="70" cy="70" r="16" fill="#ffb547"/><path d="M90 70h40" stroke="#ff7ac8" stroke-width="3" stroke-dasharray="4 4"/><rect x="134" y="44" width="16" height="52" fill="#2a3366"/><circle cx="230" cy="40" r="14" fill="#ffb547"/><path d="M230 58v30M222 80l8 8 8-8" stroke="#5dffb0" stroke-width="3" fill="none"/><text x="230" y="118" font-size="12" fill="#98a3c7" text-anchor="middle" font-family="sans-serif">الطريق سالك ← تقدّم</text><text x="90" y="118" font-size="12" fill="#98a3c7" text-anchor="middle" font-family="sans-serif">جدار ← استدر</text></svg>`, 'بكتلة <b>«إذا»</b> يسأل كل روبوت عمّا حوله: جدار؟ حفرة؟ بلّورة؟ نار؟ ويختار ما يفعله. برنامج واحد بشروط بسيطة يجعل عشرين روبوتاً تتصرّف بذكاء.'],
  ['شغّل وراقب', `<svg viewBox="0 0 320 130"><rect x="20" y="80" width="180" height="40" rx="14" fill="#ffb547"/><text x="110" y="106" font-size="15" font-weight="700" text-anchor="middle" fill="#2a1500" font-family="sans-serif">▶ شغّل السرب</text><rect x="210" y="80" width="90" height="40" rx="14" fill="#161e48" stroke="#ffb547" stroke-opacity=".3"/><text x="255" y="105" font-size="13" fill="#ffe0a3" text-anchor="middle" font-family="monospace">×1 ×2 ×4</text><rect x="60" y="20" width="110" height="34" rx="10" fill="#45e6ff"/><circle cx="168" cy="22" r="12" fill="#fff"/><text x="168" y="27" font-size="11" text-anchor="middle" font-family="monospace" fill="#090c1c">×5</text><circle cx="250" cy="38" r="14" fill="#ffb547"/><circle cx="250" cy="38" r="22" fill="none" stroke="#fff" stroke-width="2"/></svg>`, 'اختر السرعة أو تقدّم <b>خطوة خطوة</b>. الرقم الأبيض «×٥» على كتلة يعني أن خمس يراعات تنفّذها الآن. اضغط على يراعة في الساحة <b>لتتبعها</b> فتضيء كتلتها في البرنامج. اسحب لتدوير الكاميرا وقرّب بإصبعين.'],
  ['ثلاث نجوم', `<svg viewBox="0 0 320 130"><use href="#i-star" x="40" y="20" width="64" height="64"/><use href="#i-star" x="128" y="20" width="64" height="64"/><use href="#i-star" x="216" y="20" width="64" height="64"/><text x="72" y="110" font-size="13" fill="#dbe2fa" text-anchor="middle" font-family="sans-serif">حلّ المهمة</text><text x="160" y="110" font-size="13" fill="#dbe2fa" text-anchor="middle" font-family="sans-serif">بسرعة</text><text x="248" y="110" font-size="13" fill="#dbe2fa" text-anchor="middle" font-family="sans-serif">ببرنامج قصير</text></svg>`, 'نجمة لحلّ المرحلة، ونجمة إذا انتهى السرب خلال <b>الخطوات المطلوبة</b>، ونجمة إذا كان برنامجك <b>قصيراً</b> (العدّاد فوق البرنامج). أحياناً لا يجتمع الاثنان في برنامج واحد: جرّب!']
];
const Guide = {
  i: 0,
  open() { this.i = 0; $('#gpages').innerHTML = GUIDE.map(([t, a, p]) => `<div class="gp"><div class="art">${a}</div><h3>${t}</h3><p>${p}</p></div>`).join(''); $('#gdots').innerHTML = GUIDE.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join(''); sheet('guideS'); this.sync(); },
  sync() { $$('#gdots i').forEach((d, i) => d.classList.toggle('on', i === this.i)); $('#gNext').textContent = this.i === GUIDE.length - 1 ? 'لنبدأ!' : 'التالي'; },
  next() { if (this.i >= GUIDE.length - 1) { sheet('guideS', false); return; } this.i++; const p = $('#gpages'); p.scrollTo({ left: -p.clientWidth * this.i, behavior: 'smooth' }); this.sync(); }
};
$('#gpages').addEventListener('scroll', () => { const p = $('#gpages'); const i = Math.round(Math.abs(p.scrollLeft) / p.clientWidth); if (i !== Guide.i) { Guide.i = i; Guide.sync(); } });

/* ---------------- tutorial ---------------- */
const TUTS = {
  h2: [
    { el: '#pal [data-op=F]', text: 'اضغط «تقدّم».', wait: 'insert' },
    { el: '#pal [data-op=R]', text: '«يمين».', wait: 'insert' },
    { el: '#pal [data-op=F]', text: '«تقدّم».', wait: 'insert' },
    { el: '#pal [data-op=L]', text: '«يسار».', wait: 'insert' }
  ],
  h3: [
    { el: '#pal [data-op=if]', text: 'اضغط «إذا».', wait: 'insert' },
    { el: '#pkOk', text: '«سور قدّامي» ← تمّ.', wait: 'pick' },
    { el: '#pal [data-op=R]', text: 'أضف «يمين».', wait: 'insert' },
    { el: '.x-if>.els', text: 'اضغط «وإلا».', wait: 'cursor' },
    { el: '#pal [data-op=F]', text: 'أضف «تقدّم».', wait: 'insert' }
  ]
};
const Tutor = {
  steps: null, i: 0, key: '',
  maybe(L) { const k = L.id; if (!TUTS[k] || store.get('tut.' + k)) return; this.key = k; this.steps = TUTS[k]; this.i = 0; setTimeout(() => this.show(), 600); },
  show(again) {
    const s = this.steps && this.steps[this.i]; if (!s) return this.end();
    const el = $(s.el); if (!el) { setTimeout(() => this.show(), 300); return; }
    if (!again) setTimeout(() => { if (this.steps && this.steps[this.i] === s) this.show(true); }, 480); // re-aim once sheets finish sliding
    $('#tut').classList.remove('hide');
    const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, big = r.width > 200 && r.height > 120;
    $('#tRing').style.cssText = `left:${cx}px;top:${cy}px;opacity:${big ? 0 : 1}`;
    $('#tHand').style.cssText = `left:${Math.min(r.right - 6, innerWidth - 30)}px;top:${cy}px;opacity:${s.next || big ? 0 : 1}`;
    const bub = $('#tBub'); bub.style.display = ''; bub.innerHTML = s.text + (s.next ? '<button class="nx">التالي</button>' : '');
    const bw = Math.min(290, innerWidth - 24); bub.style.maxWidth = bw + 'px';
    requestAnimationFrame(() => {
      const bh = bub.offsetHeight; let top = big ? r.top + 20 : (cy > innerHeight * .55 ? (innerHeight > innerWidth ? 64 : r.top - bh - 18) : r.bottom + 16);
      top = Math.max(10, Math.min(innerHeight - bh - 10, top));
      bub.style.left = Math.max(12, Math.min(innerWidth - bw - 12, cx - bw / 2)) + 'px'; bub.style.top = top + 'px';
      const nx = bub.querySelector('.nx'); if (nx) nx.onclick = () => { Sound.click(); this.i++; this.show(); };
    });
  },
  ev(kind) { const s = this.steps && this.steps[this.i]; if (!s || s.wait !== kind) return; this.i++; setTimeout(() => this.show(), 250); },
  end() { if (this.key) store.set('tut.' + this.key, 1); this.steps = null; $('#tut').classList.add('hide'); },
  hide() { $('#tut').classList.add('hide'); }
};

/* ---------------- game ---------------- */
const BASE_MS = 430;
const FAIL = { time: ['ما وصلوا', 'غيّر البرنامج وجرّب كمان مرة.'], fell: ['سقطت يراعات في الهاوية', 'حسّاس «الطريق سالك» يمنع السقوط: لا تتقدّم إلا إذا كان صحيحاً.'], burn: ['احترقت أشجار كثيرة', 'أسرع إلى النار، ولا تترك يراعات واقفة بلا عمل.'], ore: ['لم تعد البلّورات كافية', 'هل سقطت يراعات تحمل بلّورات؟']};
/* ChamJam map tools (injected by the map; all optional). User rule 21/12: nothing applies by itself.
   The player taps a small tool button: ebla_tablet adds the «إذا» block, jacquard_card adds a ready «كرّر» block, for this level */
function withTools(L0) {
  return Object.assign({}, L0, { tools: L0.tools.slice(), conds: L0.conds.slice() });
}
function toolBtns() {
  const T = window.RADAA_TOOLS; if (!T || !T.button) return;
  const live = () => UI.cur === 'game' && Game.mode === 'level' && !!Game.L && !Game.running && !Game.finished && !$('.sheet.on');
  const pos = { left: 'max(10px, env(safe-area-inset-left))', top: 'calc(max(10px, env(safe-area-inset-top)) + 64px)' };
  const mk = (id, op, txt) => {
    let lvl = null;
    const b = T.button(id, {
      pos, show: () => UI.cur === 'game' && Game.mode === 'level' && !!Game.L,
      ready: () => live() && Game.L.tools.indexOf(op) < 0,
      use: () => {
        if (!live() || Game.L.tools.indexOf(op) >= 0) return false;
        Game.L.tools.push(op); if (op === 'if' && Game.L.conds.indexOf('wall') < 0) Game.L.conds.push('wall');
        Editor.palette(); Game.tip(txt, 2600);
      }
    });
    if (b) setInterval(() => { if (Game.L !== lvl) { lvl = Game.L; b.recharge(1); } }, 400);
  };
  mk('ebla_tablet', 'if', '📜 لوح إيبلا: صار عندك «إذا»');
  mk('jacquard_card', 'rep', '🎴 بطاقة الجاكار: صار عندك «كرّر»');
}
if (document.readyState === 'complete') toolBtns(); else addEventListener('load', toolBtns);
/* idle helper: 5 s without a touch → a pulsing ring + hand on the next thing to press (no text) */
const Idle = {
  last: performance.now(), on: false,
  sig(c) { return c ? c.k + (c.p || '') + (c.not ? '!' : '') + (c.v | 0) : ''; },
  diff(P, S) {
    for (let i = 0; i < S.length; i++) {
      const p = P[i], s = S[i];
      if (!p) return { add: s.o, list: P };
      if (p.o !== s.o || (s.n && p.n !== s.n) || (s.t && p.t !== s.t)) return { wrong: p, list: P };
      if (s.c && this.sig(p.c) !== this.sig(s.c)) return { cond: p };
      if (s.e && !p.e) return { els: p };
      if (s.b) { const r = this.diff(p.b, s.b); if (r) return r; }
      if (s.e) { const r = this.diff(p.e, s.e); if (r) return r; }
    }
    if (P.length > S.length) return { wrong: P[S.length], list: P };
    return null;
  },
  pair(P, S, n) { for (let i = 0; i < Math.min(P.length, S.length); i++) { if (P[i] === n) return S[i]; for (const k of ['b', 'e']) if (P[i][k] && S[i][k]) { const r = this.pair(P[i][k], S[i][k], n); if (r) return r; } } return null; },
  target() {
    const G = Game, E = Editor;
    if (UI.cur !== 'game' || G.mode !== 'level' || G.running || G.finished || !G.L || Tutor.steps) return null;
    if ($('#pick.on') && Picker.mode === 'cond') {
      const s = this.pair(G.prog, SW.parse(G.L.sol), Picker.node), c = Picker.c;
      if (s && s.c) { if (c.k !== s.c.k) return $(`#pkBody [data-k="${s.c.k}"]`); if ((c.p || '') !== (s.c.p || '')) return $(`#pkBody [data-p="${s.c.p}"]`); if (!!c.not !== !!s.c.not) return $(`#pkBody [data-not="${s.c.not ? 1 : 0}"]`); }
      return $('#pkOk');
    }
    if ($('.sheet.on')) return null;
    if (G.W && G.W.tick > 0) return $('#goBtn');
    const d = this.diff(G.prog, SW.parse(G.L.sol));
    if (!d) return $('#goBtn');
    if (d.add) { if (E.cur && E.cur.list === d.list && !E.sel) return $(`#pal [data-op="${d.add}"]`) || $(`[data-op="${d.add}"]`); return E.lmap && E.lmap.get(d.list); }
    const n = d.wrong || d.cond || d.els;
    if (E.sel && E.sel.node === n) return $(d.wrong ? '[data-e="del"]' : d.cond ? '[data-e="cond"]' : '[data-e="else"]');
    if (d.cond) { const el = E.map.get(n); return (el && el.querySelector('.opt')) || el; }
    return E.map.get(n);
  },
  poke() { this.last = performance.now(); if (this.on) { this.on = false; if (!Tutor.steps) $('#tut').classList.add('hide'); } },
  tick() {
    if (performance.now() - this.last < 5000) return;
    const el = this.target(); if (!el || !el.offsetParent) { if (this.on) this.poke(); return; }
    const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    $('#tut').classList.remove('hide'); $('#tBub').style.display = 'none';
    $('#tRing').style.cssText = `left:${cx}px;top:${cy}px;opacity:1`; $('#tHand').style.cssText = `left:${cx}px;top:${cy}px;opacity:1`;
    this.on = true;
  }
};
document.addEventListener('pointerdown', () => Idle.poke(), true);
setInterval(() => Idle.tick(), 400);
const Game = {
  L: null, prog: [], W: null, running: false, speed: 1, next: 0, mode: 'level', follow: -1, hintI: 0, sol: false, finished: false,
  start(idx) {
    this.mode = 'level'; Arena.end(); View.fixAz = null;
    const L = this.L = withTools(LEVELS[idx]); this.idx = idx; this.hintI = 0; this.sol = !!Prog.hint[L.id];
    this.prog = Prog.done[L.id] ? [] : SW.clean(Progs[L.id] || []); clearTimeout(this.autoT);
    $('#gTitle').innerHTML = `<i class="lvno">${AR(idx + 1)}/${AR(LEVELS.length)}</i>${L.name}`; $('#gSub').textContent = L.goalTxt;
    $('#gHint').classList.toggle('hide', !!L.noHelp); $('#gLesson').classList.add('hide');
    $('#gHintN').textContent = AR(L.hints.length);
    $('#pLbl').textContent = 'برنامج اليراعات';
    $('#goBtn span').textContent = 'جرّب';
    UI.show('game');
    Editor.set(this.prog, L);
    this.fresh(true);
    if (L.story) this.tip(L.story, 6500);
    const firstOfCh = LEVELS.find(M => M.ch === L.ch) === L;
    Tutor.hide(); Tutor.steps = null; if (!L.noHelp) Tutor.maybe(L);
  },
  seed() { return this.L.rand ? (Math.random() * 1e9) | 0 : (this.L.seed || 7); },
  /* a new world at its starting state (shown while editing) */
  fresh(newCam) {
    this.stop(true);
    this.W = SW.make(this.L, this.mode === 'arena' ? Arena.progs() : this.prog, { seed: this.mode === 'arena' ? Arena.seed : this.seed() });
    View.lit = false; View.load(this.W, { keepCam: !newCam });
    this.finished = false; this.stepping = false; this.follow = -1; View.setFollow(-1); $('#follow').classList.add('hide');
    Editor.locked = false; Editor.setHeat(null);
    this.hud();
  },
  onEdit() {
    if (this.mode === 'level') { Progs[this.L.id] = this.prog; store.set('progs', Progs); }
    else Arena.saveProg();
    if (this.W && (this.W.tick > 0 || this.running)) this.fresh(false);
    clearTimeout(this.autoT);
    if (this.mode === 'level' && this.prog.length) {
      let ok = false; try { ok = SW.run(this.L, this.prog, { seed: this.seed() }).win; } catch (e) {}
      if (ok) { const snap = JSON.stringify(this.prog); this.autoT = setTimeout(() => { if (!this.running && !this.finished && JSON.stringify(this.prog) === snap && !$('.sheet.on')) { Editor.sel = null; this.play(); } }, 650); }
    }
  },
  stopIfRunning() { if (this.running || (this.W && this.W.tick > 0)) { this.fresh(false); } },
  toggle() {
    if (this.running) { this.stop(); Sound.stop(); return; }
    if (this.mode === 'arena') return Arena.go();
    if (!this.prog.length) { toast('البرنامج فارغ — أضف كتلة أولاً', 0, 'bad'); Sound.fail(); return; }
    this.play();
  },
  play() {
    if (!this.W || this.W.done || (this.W.tick > 0 && !this.stepping)) this.fresh(false);
    this.stepping = false;
    Editor.sel = null; Editor.render(); Editor.palette();
    this.running = true; this.next = performance.now() + 120; Editor.locked = true;
    $('#goBtn').classList.add('on'); $('#goBtn').innerHTML = '<svg class="ico"><use href="#i-stop"/></svg><span>أوقف</span>';
    Sound.go(); vibrate(10); this.tipOff();
    if (this.mode === 'level') Stats.runs++;
    Tutor.ev('run');
  },
  stop(silent) {
    this.running = false;
    $('#goBtn').classList.remove('on');
    $('#goBtn').innerHTML = `<svg class="ico"><use href="#i-play"/></svg><span>${this.mode === 'arena' ? Arena.goLabel() : 'جرّب'}</span>`;
  },
  stepOnce() {
    if (this.mode === 'arena' && !Arena.canStep()) return;
    if (this.running) this.stop();
    if (!this.W || this.W.done) this.fresh(false);
    if (this.mode === 'level' && !this.prog.length) { toast('البرنامج فارغ', 0, 'bad'); return; }
    Editor.locked = true; this.stepping = true;
    this.tick(BASE_MS * .8); Sound.tick();
  },
  tick(dur) {
    const W = this.W;
    View.snap(W); SW.step(W); View.apply(W, dur);
    Stats.ticks++;
    this.hud();
    if (W.done && !this.finished) { this.finished = true; this.stop(); setTimeout(() => this.mode === 'arena' ? Arena.finish(W) : this.finish(W), dur + 250); }
  },
  frame(now) {
    if (this.running && this.W && !this.W.done && now >= this.next) {
      const dur = BASE_MS / this.speed;
      this.next = now + dur;
      this.tick(dur * .92);
    }
  },
  hud() {
    const W = this.W; if (!W) return;
    $('#tick').textContent = 'خطوة ' + AR(W.tick) + ' / ' + AR(this.mode === 'level' ? this.L.parT : W.L.max);
    const P = SW.progress(W);
    let h = '';
    for (const p of P) {
      if (p.k === 'exit') h += `<span class="g${p.have >= p.need ? ' ok' : ''}"><svg><use href="#s-exit"/></svg>خرجت <b>${AR(p.have)}/${AR(p.need)}</b></span>`;
      if (p.k === 'ore') h += `<span class="g${p.have >= p.need ? ' ok' : ''}" style="color:#e0ccff"><svg><use href="#s-ore"/></svg>بلّورات <b>${AR(p.have)}/${AR(p.need)}</b></span>`;
      if (p.k === 'fire') h += `<span class="g${p.have === 0 ? ' ok' : ''}" style="color:#ffc2a8"><svg><use href="#s-fire"/></svg>نيران <b>${AR(p.have)}</b></span><span class="g${p.lost > p.max ? ' bad' : ''}" style="color:#bff5cf">🌲 احترقت <b>${AR(p.lost)}/${AR(p.max)}</b></span>`;
      if (p.k === 'spot') h += `<span class="g${p.have >= p.need ? ' ok' : ''}" style="color:#ffe0a3"><svg><use href="#s-spot"/></svg>نجوم <b>${AR(p.have)}/${AR(p.need)}</b></span>`;
      if (p.k === 'arena') h += `<span class="g" style="color:#ffe0a3;border-color:rgba(255,181,71,.5)"><svg><use href="#s-base"/></svg>الكهرماني <b>${AR(p.have)}</b></span><span class="g" style="color:#ffc2df;border-color:rgba(255,92,168,.5)"><svg><use href="#s-base"/></svg>الوردي <b>${AR(p.need)}</b></span>`;
    }
    if (W.fell && this.mode === 'level') h += `<span class="g bad">سقطت <b>${AR(W.fell)}</b></span>`;
    $('#goals').innerHTML = h;
    Editor.setHeat(W.tick > 0 ? W : null, this.follow, this.mode === 'arena' ? Arena.myTeam() : null);
    if (this.follow >= 0) { const r = W.bots[this.follow]; if (!r || !r.alive || r.out) { $('#follow span').textContent = r && r.out ? 'خرجت اليراعة ✓' : 'سقطت اليراعة'; } else { $('#follow span').textContent = 'تتبع اليراعة ' + AR(r.id + 1) + (r.carry ? '، تحمل ' + (r.carry === 'ore' ? 'بلّورة' : 'حجراً') : '') + (r.halt ? '، ثابتة' : ''); } }
  },
  pick(id) {
    if (id < 0 || !this.W) { this.follow = -1; View.setFollow(-1); $('#follow').classList.add('hide'); this.hud(); return; }
    const r = this.W.bots[id]; if (this.mode === 'arena' && r.team !== Arena.myTeam() && Arena.kind === 'net') { toast('هذه يراعة الخصم — برنامجها سرّي'); return; }
    this.follow = id; View.setFollow(id); Sound.pop();
    const f = $('#follow'); f.classList.remove('hide'); f.querySelector('i').style.color = r.role === 1 ? (this.mode === 'arena' ? '#ff5ca8' : '#45e6ff') : '#ffb547'; f.querySelector('i').style.background = 'currentColor';
    this.hud();
  },
  finish(W) {
    const L = this.L;
    Stats.ore += W.put; Stats.ext += W.ext; Stats.built += W.built; Stats.out += W.out; Stats.fell += W.fell;
    if (!W.win) {
      const f = FAIL[W.why] || FAIL.time;
      banner('', f[0], '', true); Sound.fail(); vibrate([30, 60, 30]);
      setTimeout(() => this.tip('<b>' + f[0] + '.</b> ' + f[1], 6000), 900);
      saveAll(); return;
    }
    const blocks = SW.count(this.prog);
    let st = SW.stars(L, W, blocks); if (this.sol) st = Math.min(st, 1);
    const first = !Prog.done[L.id];
    if (first) Stats.bots += W.total;
    Prog.done[L.id] = Math.max(Prog.done[L.id] || 0, st); saveAll();
    banner('', 'أحسنت!', '', false); View.lit = true; Sound.win(); vibrate([20, 40, 20, 40, 60]);
    for (let i = 0; i < 40; i++) setTimeout(() => View.parts.burst((Math.random() - .5) * W.w, .5, (Math.random() - .5) * W.h, [COL.amber, COL.cyan, COL.vio, COL.mint][i % 4], 6, 3, 1.2), i * 25);
    setTimeout(() => this.winSheet(W, st, blocks), 1300);
    // ChamJam map: a stage (chapter) counts as done when its last level is won
    try { const chLs = LEVELS.filter(M => M.ch === L.ch); if (window.parent !== window && chLs[chLs.length - 1].id === L.id && (!RADAA.ch || RADAA.ch - 1 === L.ch || L.idx === LEVELS.length - 1)) { const sts = chLs.map(M => Prog.done[M.id] || 1); const avg = Math.round(sts.reduce((a, b) => a + b, 0) / sts.length); Game.doneMsg = { type: 'radaa:done', stars: Math.max(1, Math.min(3, avg)), game: 'hama-swarm', governorate: 'hama', stage: L.ch + 1 }; } } catch (e) {}
  },
  winSheet(W, st, blocks) {
    const L = this.L;
    $('#wStars').innerHTML = [0, 1, 2].map(i => `<svg viewBox="0 0 24 24"><use href="#i-star"/></svg>`).join('');
    $$('#wStars svg').forEach((s, i) => setTimeout(() => { s.classList.add(i < st ? 'on' : 'off'); if (i < st) Sound.star(i); }, 300 + i * 260));
    const lastL = L.idx >= LEVELS.length - 1;
    $('#wT').textContent = lastL ? 'رجع النور لحماة!' : (st === 3 ? 'ممتاز!' : 'أحسنت!');
    $('#wSub').textContent = st < 3 ? (W.tick > L.parT ? 'نجمة أكتر؟ خلّيها أسرع.' : 'نجمة أكتر؟ كتل أقل.') : '';
    $('#wRow').innerHTML = '';
    $('#wLearn').innerHTML = '';
    $('#wNext').innerHTML = lastL ? '<svg class="ico"><use href="#i-map"/></svg>الخريطة' : '<svg class="ico"><use href="#i-play"/></svg>التالي';
    sheet('win');
  },
  tip(t, ms) { $('#gTipT').innerHTML = t; $('#gTip').classList.remove('off'); clearTimeout(this.tipT); if (ms) this.tipT = setTimeout(() => this.tipOff(), ms); },
  tipOff() { $('#gTip').classList.add('off'); },
  hint() {
    const L = this.L; Sound.hint();
    if (this.hintI < L.hints.length) {
      this.tip('<b>تلميح ' + AR(this.hintI + 1) + ':</b> ' + L.hints[this.hintI]); this.hintI++;
      $('#gHintN').textContent = AR(L.hints.length - this.hintI);
      if (this.hintI === L.hints.length) $('#gHintN').textContent = '!';
      return;
    }
    if (!this.solAsk || Date.now() - this.solAsk > 4000) { this.solAsk = Date.now(); this.tip('اضغط 💡 مرة تانية لتشوف الحل (بتاخد نجمة وحدة).', 4000); return; }
    { this.solAsk = 0;
      Editor.snapshot(); const s = SW.parse(L.sol); this.prog.length = 0; s.forEach(n => this.prog.push(n));
      this.sol = true; Prog.hint[L.id] = 1; saveAll(); Editor.cur = { list: this.prog, idx: this.prog.length }; Editor.changed();
      this.tip('هذا حلّ ممكن. اضغط على كل كتلة وافهمها، ثم شغّل.');
    }
  }
};

/* ---------------- arena ---------------- */
const ARENA = { id: 'arena', arena: 1, name: 'حلبة السرب', map: ['###############', '#o....2h2....o#', '#.....222.....#', '#..o.......o..#', '#....#...#....#', '#o.....O.....o#', '#....#...#....#', '#..o.......o..#', '#.....^^^.....#', '#o....^H^....o#', '###############'], goal: { k: 'arena' }, max: 150, ore: 3, ore2: 8,
  tools: ['F', 'L', 'R', 'B', 'W', 'P', 'D', 'G', 'rep', 'if', 'while'], conds: ['carry', 'ore', 'base', 'free', 'wall', 'bot', 'rand'], tgts: ['ore', 'base'], parB: 15, parT: 150 };
const AI = [
  { n: 'مبتدئ', p: '?carry{G:base D}:{?ore.N{G:ore P}:{?free.F{?rand{F}:{R}}:{R}}}' },
  { n: 'ماهر', p: '?carry{?base.F{D}:{G:base}}:{?ore.N{?ore.F{P}:{G:ore}}:{?free.F{?rand{F}:{R}}:{R}}}' },
  { n: 'خبير', p: '?carry{?base.F{D}:{?bot.F{?rand{R}:{G:base}}:{G:base}}}:{?ore.N{?ore.F{P}:{G:ore}}:{?free.F{?rand{F}:{?rand{F}:{R}}}:{?rand{R}:{L}}}}' }
];
const Arena = {
  kind: '', ai: 0, phase: '', seed: 1, A: [], B: [], names: ['سربك', 'الخصم'], me: 0, foeReady: false, meReady: false, result: null,
  open() { sheet('arenaS'); },
  begin(kind, opt) {
    closeSheets(); Arena.end(); Tutor.hide();
    this.kind = kind; this.ai = opt && opt.ai || 0; this.me = opt && opt.me || 0; this.meReady = this.foeReady = false;
    Game.mode = 'arena'; Game.L = ARENA;
    const mine = SW.clean(store.get('arena.prog', []));
    if (kind === 'ai') { this.A = mine; this.B = SW.parse(AI[this.ai].p); this.names = ['سربك', 'الذكاء ' + AI[this.ai].n]; this.phase = 'edit'; }
    else if (kind === 'local') { this.A = []; this.B = []; this.names = ['الكهرماني', 'الوردي']; this.phase = 'p1'; }
    else { this.A = this.me === 0 ? mine : []; this.B = this.me === 1 ? mine : []; this.names = opt.names; this.phase = 'edit'; }
    this.seed = (opt && opt.seed) || ((Math.random() * 1e9) | 0);
    $('#gHint').classList.add('hide'); $('#gLesson').classList.add('hide');
    UI.show('game');
    View.fixAz = kind === 'net' && this.me === 1 ? Math.PI : 0;
    this.ui();
    Game.prog = this.myProg(); Editor.set(Game.prog, ARENA);
    Game.fresh(true);
    Game.tip(kind === 'local' ? 'اللاعب <b>الكهرماني</b> يكتب برنامجه أولاً — لا تدع صديقك يرى! سربك في الأسفل.' : 'اكتب برنامج سربك' + (this.me === 1 ? ' <b>الوردي</b>' : ' <b>الكهرماني</b>') + ' (في أسفل الحلبة). من يجمع بلّورات أكثر في خليته خلال ١٥٠ خطوة يفوز.', 7000);
  },
  myTeam() { return this.kind === 'local' ? (this.phase === 'p2' ? 1 : 0) : this.me; },
  myProg() { return this.myTeam() === 1 ? this.B : this.A; },
  progs() { return [this.A, this.B]; },
  saveProg() { if (this.kind !== 'local') store.set('arena.prog', Game.prog); },
  ui() {
    $('#gTitle').textContent = 'حلبة السرب';
    $('#gSub').textContent = this.kind === 'local' ? (this.phase === 'p2' ? 'دور اللاعب الوردي' : 'دور اللاعب الكهرماني') : this.names[0] + ' ضد ' + this.names[1];
    $('#pLbl').textContent = 'برنامج سربك ' + (this.myTeam() ? 'الوردي' : 'الكهرماني') + ' — يتكرّر دائماً';
    Game.stop(true);
  },
  goLabel() { return this.kind === 'local' && this.phase === 'p1' ? 'سلّم الجهاز للوردي' : this.kind === 'net' ? (this.meReady ? 'بانتظار الخصم…' : 'جاهز!') : this.phase === 'done' ? 'أعِد المعركة' : 'ابدأ المعركة'; },
  canStep() { return this.kind === 'ai' || this.phase === 'run' || this.phase === 'done'; },
  go() {
    if (!Game.prog.length) { toast('البرنامج فارغ — أضف كتلة أولاً', 0, 'bad'); return; }
    if (this.kind === 'local' && this.phase === 'p1') {
      this.phase = 'p2'; Game.prog = this.B; Editor.set(this.B, ARENA); Game.fresh(false); this.ui();
      $('#pbody').style.filter = 'hue-rotate(290deg)';
      banner('', 'دور الوردي', 'سربك في الأعلى'); Game.tip('اللاعب <b>الوردي</b>: اكتب برنامجك. سربك في <b>أعلى</b> الحلبة.', 6000); return;
    }
    if (this.kind === 'net') { if (this.meReady) return; this.meReady = true; Net.send({ t: 'sb_prog', p: Game.prog }); Game.stop(true); toast('أُرسل برنامجك ✓'); this.tryRun(); return; }
    this.run();
  },
  tryRun() { if (this.meReady && this.foeReady && Net.host) { const seed = (Math.random() * 1e9) | 0; Net.send({ t: 'sb_go', seed }); this.seed = seed; this.run(); } },
  run() {
    this.phase = 'run'; $('#pbody').style.filter = '';
    if (this.kind === 'local') { Game.prog = this.A; Editor.set(this.A, ARENA); }
    Game.W = null; Game.fresh(false); Game.play(); Stats.runs++;
    banner('', 'انطلق!', this.names[0] + ' ضد ' + this.names[1]);
  },
  finish(W) {
    this.phase = 'done'; this.meReady = this.foeReady = false;
    const a = W.sc[0], b = W.sc[1], my = this.myTeam(), mine = my ? b : a, foe = my ? a : b;
    $('#aeA').textContent = AR(a); $('#aeB').textContent = AR(b); $('#aeAn').textContent = this.names[0]; $('#aeBn').textContent = this.names[1];
    let t;
    if (this.kind === 'local') t = a > b ? 'فاز الكهرماني!' : b > a ? 'فاز الوردي!' : 'تعادل!';
    else { t = mine > foe ? 'فاز سربك!' : mine < foe ? 'خسر سربك' : 'تعادل!'; if (mine > foe) Stats.aw++; else if (mine < foe) Stats.al++; else Stats.at++; }
    $('#aeT').textContent = t; $('#aeS').textContent = mine > foe || this.kind === 'local' ? 'جرّب خصماً أقوى، أو حسّن برنامجك ليفوز بفارق أكبر.' : 'شاهد المعركة: أين تضيع يراعاتك وقتها؟ هل تتزاحم عند الخلية؟';
    $('#aeEdit').innerHTML = `<svg class="ico"><use href="#i-reset"/></svg>${this.kind === 'net' ? 'مباراة جديدة' : 'حسّن برنامجك وأعِد'}`;
    (mine >= foe || this.kind === 'local') ? Sound.win() : Sound.fail();
    saveAll(); sheet('arEnd');
  },
  again() {
    sheet('arEnd', false);
    if (this.kind === 'local') { this.phase = 'p1'; this.A = this.A; Game.prog = this.A; Editor.set(this.A, ARENA); Game.fresh(false); this.ui(); Game.tip('اللاعب الكهرماني: عدّل برنامجك (سرّاً) ثم سلّم الجهاز.', 5000); return; }
    if (this.kind === 'net') { this.phase = 'edit'; this.seed = 1; Game.fresh(false); this.ui(); Net.send({ t: 'sb_again' }); return; }
    this.phase = 'edit'; this.seed = (Math.random() * 1e9) | 0; Game.fresh(false); this.ui();
  },
  watch() { sheet('arEnd', false); Game.W = null; Game.fresh(false); this.phase = 'done'; Game.play(); },
  end() { if (this.kind === 'net') { if (Net.code) Net.leave(); try { sessionStorage.removeItem('sarb.room'); } catch (e) {} } this.kind = ''; $('#pbody').style.filter = ''; }
};

/* ---------------- net (the shared نِزال relay) ---------------- */
const SYNC_URL = 'wss://nizal-sync.abdalganih1.workers.dev/ws/';
const CODE_ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from({ length: 5 }, () => CODE_ABC[Math.floor(Math.random() * CODE_ABC.length)]).join('');
const myId = (() => { try { const v = JSON.parse(localStorage.getItem('nizal.id')); if (v) return v; } catch (e) {} const v = Math.random().toString(36).slice(2, 10); try { localStorage.setItem('nizal.id', JSON.stringify(v)); } catch (e) {} return v; })();
const myName = (() => { try { return JSON.parse(localStorage.getItem('nizal.name')) || 'لاعب'; } catch (e) { return 'لاعب'; } })();
const Net = {
  ws: null, code: null, host: false, open: false, want: false, retry: 0, peer: null,
  connect(code, host) { this.code = code; this.host = host; this.want = true; this.retry = 0; this.peer = null; try { sessionStorage.setItem('sarb.room', JSON.stringify({ code, host })); } catch (e) {} this.dial(); },
  dial() {
    if (!this.want) return;
    try { this.ws && this.ws.close(); } catch (e) {}
    const ws = this.ws = new WebSocket(`${SYNC_URL}${this.code}?id=${myId}&host=${this.host ? 1 : 0}&name=${encodeURIComponent(myName)}&max=2`);
    ws.onopen = () => { this.open = true; this.retry = 0; this.hello(); };
    ws.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } this.recv(m); };
    ws.onclose = ev => {
      if (ws !== this.ws) return; this.open = false;
      if (ev.code === 4001) { this.want = false; toast('الحلبة ممتلئة'); Lobby.cancel(); return; }
      if (this.want) { if (Arena.kind === 'net') toast('انقطع الاتصال… نعيد المحاولة'); setTimeout(() => this.dial(), Math.min(8000, 600 * Math.pow(1.7, this.retry++))); }
    };
    ws.onerror = () => {};
  },
  send(o) { if (this.ws && this.open) try { this.ws.send(JSON.stringify(o)); } catch (e) {} },
  hello() { this.send({ t: 'hello', app: 'swarm', name: myName, inGame: Arena.kind === 'net', host: this.host }); },
  leave() { this.want = false; this.send({ t: 'bye' }); try { this.ws && this.ws.close(1000); } catch (e) {} this.ws = null; this.open = false; this.peer = null; this.code = null; try { sessionStorage.removeItem('sarb.room'); } catch (e) {} },
  recv(m) {
    switch (m.t) {
      case 'welcome': if (m.peers && m.peers.length) this.hello(); break;
      case 'join': this.hello(); break;
      case 'hello': {
        if (m.app !== 'swarm') return;
        const fresh = !this.peer; this.peer = { id: m.from, name: m.name || 'صديقك' };
        if (fresh) this.hello();
        Lobby.peerHere(fresh);
        if (Arena.kind === 'net' && !m.inGame && this.host) this.send({ t: 'sb_start', names: Arena.names });
        if (Arena.kind === 'net' && Arena.meReady) this.send({ t: 'sb_prog', p: Game.prog });
        break;
      }
      case 'sb_start': if (Arena.kind !== 'net') Lobby.begin(m); break;
      case 'sb_prog': if (Arena.kind === 'net') { const p = SW.clean(m.p); if (Arena.me === 0) Arena.B = p; else Arena.A = p; Arena.foeReady = true; toast(this.peer ? this.peer.name + ' جاهز ✓' : 'خصمك جاهز ✓'); Arena.tryRun(); } break;
      case 'sb_go': if (Arena.kind === 'net' && !Net.host) { Arena.seed = m.seed; Arena.run(); } break;
      case 'sb_again': if (Arena.kind === 'net') { sheet('arEnd', false); Arena.phase = 'edit'; Arena.meReady = Arena.foeReady = false; Game.fresh(false); Arena.ui(); toast('مباراة جديدة: عدّل برنامجك واضغط «جاهز»'); } break;
      case 'leave': case 'bye': if (this.peer) { toast('غادر صديقك الحلبة', 1); this.peer = null; Lobby.peerGone(); } break;
    }
  }
};
setInterval(() => { if (Net.open) Net.send({ t: 'hb' }); }, 20000);
const Lobby = {
  active: false,
  open() { Sound.init(); $('#lChoose').classList.remove('hide'); $('#lHostBox').classList.add('hide'); $('#lJoinBox').classList.add('hide'); sheet('arenaS', false); sheet('lobbyS'); },
  host() {
    this.active = true; const code = newCode(); Net.connect(code, true);
    $('#lChoose').classList.add('hide'); $('#lHostBox').classList.remove('hide');
    $('#roomCode').textContent = code; $('#lStart').disabled = true; $('#lobSt').innerHTML = '<span class="dots3">بانتظار صديقك</span>';
    renderQR($('#qr'), this.link(code)).catch(() => { $('#qr').innerHTML = '<div style="color:#333;display:grid;place-items:center;height:100%;font-size:32px">' + code + '</div>'; });
  },
  link(code) { return `${location.origin}/swarm/#swarm=${code}`; },
  join(code) {
    this.active = true; Net.connect(code, false);
    $('#lChoose').classList.add('hide'); $('#lJoinBox').classList.remove('hide');
    $('#codeIn').value = code; $('#joinSt').innerHTML = '<span class="dots3">ندخل الحلبة</span>';
    if (!$('#lobbyS').classList.contains('on')) sheet('lobbyS');
  },
  peerHere(fresh) {
    if (!this.active) return;
    const n = Net.peer.name;
    if (Net.host) { $('#lobSt').innerHTML = `<b>${n}</b> في الحلبة! جاهز للتحدّي`; $('#lStart').disabled = false; }
    else $('#joinSt').innerHTML = `<b>${n}</b> يجهّز الحلبة… <span class="dots3">بانتظار البدء</span>`;
    if (fresh) { Sound.go(); vibrate([30, 40, 30]); }
  },
  peerGone() { if (Net.host && this.active) { $('#lobSt').innerHTML = '<span class="dots3">بانتظار صديقك</span>'; $('#lStart').disabled = true; } },
  start() {
    if (!Net.peer) { toast('صديقك ليس في الحلبة'); return; }
    const m = { t: 'sb_start', names: [myName, Net.peer.name] };
    Net.send(m); this.begin(m);
  },
  begin(m) {
    this.active = false; sheet('lobbyS', false);
    const me = Net.host ? 0 : 1, names = Net.host ? [m.names[0] + ' (أنت)', m.names[1]] : [m.names[0], m.names[1] + ' (أنت)'];
    const keep = { code: Net.code, host: Net.host, ws: Net.ws };
    Arena.kind = ''; // keep the socket while switching
    Arena.begin('net', { me, names });
    if (!Net.code) { Net.code = keep.code; }
  },
  cancel() { if (this.active) { this.active = false; Net.leave(); } sheet('lobbyS', false); }
};
let qrLib;
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
async function renderQR(el, text) {
  if (!qrLib) { await loadScript('https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js'); qrLib = window.qrcode; }
  const q = qrLib(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(); let d = '';
  const finder = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c) && !finder(r, c)) d += `M${c + .1} ${r + .1}h.8v.8h-.8z`;
  const eye = (x, y) => `<rect x="${x + .5}" y="${y + .5}" width="6" height="6" rx="1.4" fill="none" stroke="#0a0f26" stroke-width="1"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx=".6" fill="#d07d12"/>`;
  el.innerHTML = `<svg viewBox="-1 -1 ${n + 2} ${n + 2}" xmlns="http://www.w3.org/2000/svg"><path d="${d}" fill="#0a0f26"/>${eye(0, 0)}${eye(n - 7, 0)}${eye(0, n - 7)}</svg>`;
}

/* ---------------- home background: a living swarm ---------------- */
const Bg = {
  on: true, cv: null, g: null, b: [],
  init() {
    this.cv = $('#bgc'); this.g = this.cv.getContext('2d'); this.resize(); addEventListener('resize', () => this.resize());
    for (let i = 0; i < 70; i++) this.b.push({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, vx: 0, vy: 0, c: i % 9 === 0 ? '#45e6ff' : i % 13 === 0 ? '#ff5ca8' : '#ffb547', s: 1 + Math.random() * 2.2, p: Math.random() * 6 });
  },
  resize() { const d = Math.min(2, devicePixelRatio || 1); this.cv.width = innerWidth * d; this.cv.height = innerHeight * d; this.d = d; },
  frame(t) {
    const g = this.g; if (!g) return;
    if (!this.on) { if (!this.cleared) { g.clearRect(0, 0, this.cv.width, this.cv.height); this.cleared = true; } return; }
    this.cleared = false;
    const W = innerWidth, H = innerHeight, d = this.d, s = t / 1000;
    const ax = W / 2 + Math.cos(s * .35) * W * .32, ay = H * .42 + Math.sin(s * .5) * H * .22;
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
    for (const p of this.b) {
      let fx = (ax - p.x) * .0009, fy = (ay - p.y) * .0009;
      fx += Math.cos(s * 1.3 + p.p) * .03; fy += Math.sin(s * 1.1 + p.p * 1.7) * .03;
      p.vx = (p.vx + fx) * .985; p.vy = (p.vy + fy) * .985;
      const sp = Math.hypot(p.vx, p.vy), mx = 2.2; if (sp > mx) { p.vx *= mx / sp; p.vy *= mx / sp; }
      p.x += p.vx; p.y += p.vy;
      const a = .35 + Math.sin(s * 3 + p.p) * .25, r = p.s * 5;
      const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r); gr.addColorStop(0, p.c); gr.addColorStop(1, 'transparent');
      g.globalAlpha = a; g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, r, 0, 7); g.fill();
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }
};

/* ---------------- wiring ---------------- */
function applySettings() {
  Sound.on = Settings.snd; View.trails = Settings.trail; View.setPerf(Settings.perf);
  $$('.tgl').forEach(t => t.classList.toggle('on', !!Settings[t.dataset.set]));
}
document.addEventListener('click', e => {
  const t = e.target.closest('button,[data-go]'); if (!t) return;
  Sound.init();
  if (t.dataset.close != null) { const s = t.closest('.sheet'); if (s) s.classList.remove('on'); Sound.click(); return; }
  if (t.dataset.go) { UI.show(t.dataset.go); Sound.click(); return; }
  if (t.dataset.lv != null) { Sound.click(); Game.start(+t.dataset.lv); return; }
  if (t.dataset.lesson != null) { Sound.click(); showLesson(+t.dataset.lesson); return; }
  if (t.dataset.op && t.closest('#pal')) { Editor.onPal(t.dataset.op); return; }
  if (t.dataset.e && t.closest('#edit')) { Editor.onEdit(t.dataset.e); return; }
  if (t.closest('#pkBody')) { Picker.tap(t); return; }
  if (t.dataset.set) { Settings[t.dataset.set] = !Settings[t.dataset.set]; store.set('set', Settings); applySettings(); Sound.click(); return; }
  if (t.dataset.s) { Game.speed = +t.dataset.s; $$('#spd button').forEach(b => b.classList.toggle('on', b === t)); Sound.click(); return; }
  if (t.dataset.ai != null) { Sound.click(); Arena.begin('ai', { ai: +t.dataset.ai }); return; }
});
$('#hPlay').onclick = () => { Game.start(nextIdx()); };
$('#hMap').onclick = () => { Sound.click(); UI.show('map'); };
$('#hHelp').onclick = () => { Sound.click(); Guide.open(); };
if ($('#hArena')) $('#hArena').onclick = () => { Sound.click(); Arena.open(); };
$('#hSet').onclick = () => { Sound.click(); applySettings(); sheet('setS'); };
$('#hStats').onclick = () => { Sound.click(); UI.stats(); };
$('#gNext').onclick = () => { Sound.click(); Guide.next(); };
function toMap() { if (window.parent !== window) { if (Game.doneMsg) parent.postMessage(Game.doneMsg, '*'); setTimeout(() => parent.postMessage({ type: 'radaa:back', governorate: 'hama' }, '*'), 60); } else location.href = 'https://radaa-map.pages.dev'; }
$('#gBack').onclick = () => { Sound.click(); Game.stop(true); Tutor.hide(); toMap(); };
$('#gLesson').onclick = () => { Sound.click(); if (Game.L && Game.mode === 'level') showLesson(Game.L.ch); };
$('#gHint').onclick = () => Game.hint();
$('#gUndo').onclick = () => { Sound.click(); Editor.undo(); };
$('#gReset').onclick = () => { if (!Game.prog.length) return; Editor.clear(); Sound.remove(); toast('انمسح البرنامج — ↶ للتراجع'); };
$('#gTipX').onclick = () => Game.tipOff();
$('#goBtn').onclick = () => { Sound.init(); Game.toggle(); };
$('#stepBtn').onclick = () => { Sound.init(); Game.stepOnce(); };
$('#vCam').onclick = () => { Sound.click(); View.resetCam(); };
$('#pkOk').onclick = () => { Sound.click(); Picker.ok(); };
$('#wNext').onclick = () => { sheet('win', false); if (Game.idx >= LEVELS.length - 1) { toMap(); return; } Game.start(Game.idx + 1); };
$('#sTut').onclick = () => { for (const k in TUTS) store.set('tut.' + k, 0); for (let i = 0; i < CHAPTERS.length; i++) store.set('lesson.' + i, 0); toast('سيظهر الدرس التعليمي من جديد ✓'); };
$('#sWipe').onclick = () => { const b = $('#sWipe'); if (!b.dataset.ask || Date.now() - b.dataset.ask > 4000) { b.dataset.ask = Date.now(); toast('اضغط مرة تانية لمسح كل التقدّم'); return; } b.dataset.ask = ''; Prog.done = {}; Prog.hint = {}; for (const k in Progs) delete Progs[k]; Object.keys(Stats).forEach(k => Stats[k] = 0); saveAll(); UI.home(); toast('مُسح التقدّم'); };
$('#arLocal').onclick = () => { Sound.click(); Arena.begin('local'); };
$('#arNet').onclick = () => { Sound.click(); Lobby.open(); };
$('#lHost').onclick = () => { Sound.click(); Lobby.host(); };
$('#lJoin').onclick = () => { Sound.click(); $('#lChoose').classList.add('hide'); $('#lJoinBox').classList.remove('hide'); $('#joinSt').textContent = ''; setTimeout(() => $('#codeIn').focus(), 300); };
$('#codeIn').oninput = e => { e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5); };
$('#codeGo').onclick = () => { const c = $('#codeIn').value.trim().toUpperCase(); if (c.length !== 5) { toast('الرمز ٥ أحرف'); return; } Lobby.join(c); };
$('#lStart').onclick = () => { Sound.click(); Lobby.start(); };
$('#lobX').onclick = () => { Sound.click(); Lobby.cancel(); };
$('#lShare').onclick = async () => { const url = Lobby.link(Net.code), text = `${myName} يتحدّاك في «سرب» — برنامج ضد برنامج! الرمز ${Net.code}`; try { if (navigator.share) await navigator.share({ title: 'سرب', text, url }); else { await navigator.clipboard.writeText(url); toast('نُسخ الرابط ✓'); } } catch (e) {} };
$('#aeEdit').onclick = () => { Sound.click(); Arena.again(); };
$('#aeWatch').onclick = () => { Sound.click(); Arena.watch(); };
$('#aeHome').onclick = () => { sheet('arEnd', false); Arena.end(); Game.mode = 'level'; UI.show('home'); };
$('#pbody').addEventListener('click', e => { if (e.target.id === 'pbody' || e.target.classList.contains('forever') || e.target.classList.contains('fl')) Editor.setCursor(Game.prog, Game.prog.length); });
addEventListener('keydown', e => {
  if (UI.cur !== 'game' || e.target.tagName === 'INPUT') return;
  if (e.key === ' ') { e.preventDefault(); Game.toggle(); }
  else if (e.key === 'ArrowRight' && e.shiftKey) Game.stepOnce();
  else if ((e.key === 'z' || e.key === 'Z') && (e.ctrlKey || e.metaKey)) Editor.undo();
  else if ((e.key === 'Delete' || e.key === 'Backspace') && Editor.sel) Editor.onEdit('del');
});

/* ---------------- boot ---------------- */
const RADAA = { ch: 0 };
if (window.parent !== window) { const tw = document.getElementById('toWorld'); if (tw) tw.style.display = 'none'; }
function boot() {
  Bg.init();
  View.init($('#cv'));
  View.onPick = id => Game.pick(id);
  if (View.fail) { $('#bootTxt').textContent = 'متصفحك لا يدعم الرسوم ثلاثية الأبعاد (WebGL)'; }
  applySettings();
  let last = performance.now();
  const loop = t => { requestAnimationFrame(loop); const dt = Math.min(.05, (t - last) / 1000); last = t; Bg.frame(t); if (UI.cur === 'game') { Game.frame(t); View.frame(t, dt); } };
  requestAnimationFrame(loop);
  { const nx = LEVELS.findIndex(M => !Prog.done[M.id]); Game.start(nx < 0 ? 0 : nx); }
  setTimeout(() => $('#boot').classList.add('off'), 350);
  
  addEventListener('resize', () => { View.resize(); if (Tutor.steps) Tutor.show(); });
  document.addEventListener('pointerdown', () => Sound.init(), { once: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden && Sound.ctx) Sound.ctx.suspend(); else if (Sound.ctx) Sound.ctx.resume(); });
  const m = location.hash.match(/swarm=([A-Za-z0-9]{5})/);
  let room = null; try { room = JSON.parse(sessionStorage.getItem('sarb.room')); } catch (e) {}
  if (m) { history.replaceState(null, '', location.pathname + location.search); setTimeout(() => Lobby.join(m[1].toUpperCase()), 500); }
  else if (room && room.code) { toast('نعود إلى الحلبة…', 1); Lobby.active = true; Net.connect(room.code, !!room.host); }
  // ChamJam: #m1 = شرفة النواعير, #m2 = بساتين العاصي (open that stage's first level directly)
  const mm = location.hash.match(/^#m(\d)$/); if (mm) { RADAA.ch = 1; const first = LEVELS.find(M => M.ch === RADAA.ch - 1); setTimeout(() => Game.start(first.idx), 400); }
  if (/[?&]dbg=1/.test(location.search)) Object.assign(window, { Game, View, Editor, Picker, SW, LEVELS, CHAPTERS, Arena, Net, Lobby, Tutor, Settings, Prog, Stats, THREE, UI, store, closeSheets, sheet });
}
boot();
window.__swarm = { Game, Editor, Idle };
