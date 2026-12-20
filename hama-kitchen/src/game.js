/* =====================================================================
   «مطبخ الروبوت» — screens, run loop, stars, lessons, hints, tutorial
   ===================================================================== */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const store = {
  get(k, d) { try { const v = localStorage.getItem('hamakitchen.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('hamakitchen.' + k, JSON.stringify(v)); } catch (e) {} },
  del(k) { try { localStorage.removeItem('hamakitchen.' + k); } catch (e) {} },
};
const Settings = Object.assign({ snd: true, vib: true, perf: false, story: true, open: true, speed: 1 }, store.get('set', {}));
const Prog = Object.assign({ done: {}, best: {}, hint: {}, sol: {}, last: null }, store.get('prog', {}));
const Stats = Object.assign({ runs: 0, wins: 0, dishes: 0, bugs: 0, cards: 0, perfect: 0, ticks: 0, mine: 0 }, store.get('stats', {}));
const Saved = store.get('progs', {});
function saveAll() { store.set('prog', Prog); store.set('stats', Stats); store.set('progs', Saved); store.set('set', Settings); }
function vib(ms) { if (Settings.vib && navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} }
let toastT = 0;
function toast(msg, cls, long) { const t = $('#toast'); t.innerHTML = msg; t.className = 'toast on' + (cls ? ' ' + cls : ''); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), long ? 4200 : 2500); }
function sheet(id, on) { $('#' + id).classList.toggle('on', on !== false); }
function closeSheets() { $$('.sheet.on').forEach(s => s.classList.remove('on')); }
function openPicker(title, opts, cb) {
  $('#pkT').textContent = title;
  $('#pkList').innerHTML = opts.map((o, i) => '<button data-i="' + i + '" class="' + (o.on ? 'on' : '') + '">' + o.html + '</button>').join('');
  $('#pkList').onclick = e => { const b = e.target.closest('button'); if (!b) return; sheet('shPick', false); Snd.tap(); cb(opts[+b.dataset.i].v); };
  sheet('shPick');
}
const starSum = () => Object.values(Prog.done).reduce((a, b) => a + b, 0);
const doneCount = () => LEVELS.filter(L => Prog.done[L.id]).length;
const chapLevels = id => LEVELS.filter(L => L.ch === id);
function chapOpen(ci) {
  if (Settings.open || ci === 0) return true;
  const c = CHAPTERS[ci], prev = c.after ? CHAPTERS.find(x => x.id === c.after) : CHAPTERS[ci - 1];
  const ls = chapLevels(prev.id); return ls.filter(L => Prog.done[L.id]).length >= Math.min(3, ls.length);
}
function lvOpen(L) {
  if (Settings.open || Prog.done[L.id]) return true;
  const ci = CHAPTERS.findIndex(c => c.id === L.ch); if (!chapOpen(ci)) return false;
  const ls = chapLevels(L.ch), k = ls.indexOf(L); return k === 0 || !!Prog.done[ls[k - 1].id];
}
function nextLevel(from) {
  if (from) { const ls = chapLevels(from.ch), k = ls.indexOf(from); for (let j = k + 1; j < ls.length; j++) if (!Prog.done[ls[j].id] && lvOpen(ls[j])) return ls[j]; }
  for (const c of CHAPTERS) for (const L of chapLevels(c.id)) if (!Prog.done[L.id] && lvOpen(L)) return L;
  return null;
}

/* ---------- small renderers ---------- */
function tower(items, sz, badges) {
  sz = sz || 16;
  return '<div class="tower">' + items.map(it => {
    let b = ''; if (badges !== false) for (const k of 'wcfbk') if (it[k] > 0) b += FOOD.badge(k, Math.round(sz * .6));
    return '<div class="ly" style="height:' + Math.round(sz * .62) + 'px">' + FOOD.icon(it.i, sz) + (b ? '<span class="bd">' + b + '</span>' : '') + '</div>';
  }).join('') + '</div>';
}
function dishArt(want, sz) {
  if (!want) return '';
  if (want.k === 'bowl') return '<div class="bowlic">' + Object.keys(want.mix).map(k => '<span>' + FOOD.icon(k, sz || 18) + FOOD.frac(want.mix[k]).replace(' كوب', '') + '</span>').join('') + '</div>';
  return tower(want.items, sz);
}
function vesselArt(v, sz) {
  if (!v) return '';
  if (v.k === 'bowl') { const ks = Object.keys(v.mix).filter(k => v.mix[k]); return ks.length ? '<div class="bowlic">' + ks.map(k => '<span>' + FOOD.icon(k, sz || 18) + FOOD.frac(v.mix[k]).replace(' كوب', '') + '</span>').join('') + (v.st ? '<span>' + FOOD.badge('w', 12).replace('#3aa8ff', '#ffb020') + '</span>' : '') + '</div>' : '<span style="color:var(--dim);font-size:11px">فارغ</span>'; }
  return v.items && v.items.length ? tower(v.items, sz) : '<span style="color:var(--dim);font-size:11px">فارغ</span>';
}

/* ---------- HUD over the 3D stage ---------- */
const Hud = {
  render(S, L) {
    // tickets
    let h = '';
    if (L.vessel === 'beat') h = '';
    else S.orders.forEach((o, i) => {
      const d = o.dish, fl = (d.veg ? '<span style="background:#4cbf4a">بلا قطر</span>' : '') + (d.spicy ? '<span style="background:#e8508a">ورد</span>' : '') + (d.big ? '<span style="background:#8a62ff">عائلي</span>' : '');
      h += '<div class="tk' + (o.served ? ' done' : o.by >= 0 ? ' claim' + o.by : '') + (S.err && S.err.k === i ? ' bad' : '') + '" data-k="' + i + '"><span class="n">' + AR(i + 1) + '</span><span class="fl">' + fl + '</span>' + dishArt(d.want, 15) + '<span class="nm">' + d.n + '</span></div>';
    });
    $('#tickets').innerHTML = h;
    // shift tabs
    const sh = L.shifts;
    $('#shifts').innerHTML = sh.length > 1 ? sh.map((s, i) => '<button data-i="' + i + '" class="' + (i === Game.si ? 'on ' : '') + (Game.shiftRes[i] === true ? 'ok' : Game.shiftRes[i] === false ? 'no' : '') + '"><i></i>' + (s.label || 'وردية ' + AR(i + 1)) + '</button>').join('') : '';
    // vessel panels
    let v = '';
    if (L.vessel === 'beat') {
      const tgt = S.beat, played = S.rs[0].beat, bad = S.err && S.err.code === 'beat' ? S.err.j : -1;
      v = '<div class="beatline"><button class="play" id="bPlayBeat" aria-label="استمع">' + svgUse('i-play', 'ico') + '</button>' + tgt.map((b, j) => '<i class="bt-' + b + (j < played.length ? ' on' : '') + (j === bad ? ' bad' : '') + (j === played.length && Game.running ? ' cur' : '') + '">' + ({ dm: 'دُم', tk: 'تك', sh: 'شش', rs: '—' })[b] + '</i>').join('') + '</div>';
    } else if (L.vessel === 'pot') {
      const p = S.rs[0].ves, k = p.items[0] ? p.items[0].k : 0;
      v = '<div class="gauge"><div class="th"><i style="height:' + Math.min(100, p.temp) + '%"></i></div><div><b>' + AR(p.temp) + '°</b><br>يغلي عند ' + AR(p.bp) + '°' + (p.items.length ? '<br>' + FOOD.icon(p.items[0].i, 16) + ' سُلقت ' + AR(k) : '') + '</div></div>';
      const want = S.orders[0] && S.orders[0].dish.want;
      if (want) v += '<div class="cmp"><div><div class="lb">الطلب</div>' + dishArt(want, 18) + '<div class="lb">' + (want.temp ? AR(want.temp[0]) + '–' + AR(want.temp[1]) + '°' : '') + (want.items[0] && want.items[0].k ? 'تُسلق ' + AR(want.items[0].k) : '') + '</div></div></div>';
    } else {
      S.rs.forEach((r, i) => {
        const o = r.ticket >= 0 ? S.orders[r.ticket] : S.orders.find(o => !o.served && o.by < 0);
        const held = r.held ? '<div class="hold">في اليد ' + FOOD.icon(r.held.i, 16) + '</div>' : '';
        if (S.rs.length > 1) v += '<div class="cmp r' + i + '"><div><div class="lb">طبق ' + AR(i + 1) + '</div>' + vesselArt(r.ves, 15) + held + '</div></div>';
        else v += '<div class="cmp"><div><div class="lb">الطلب</div>' + (o ? dishArt(o.dish.want, 18) : '✓') + '</div><span class="vs">←</span><div><div class="lb">طبقك</div>' + vesselArt(r.ves, 18) + held + '</div></div>';
      });
    }
    $('#hud').innerHTML = v;
  },
};

/* ---------- error texts ---------- */
function errText(err, S, L) {
  const c = err.code;
  const T = {
    full: ['يدا الروبوت مشغولتان!', 'الروبوت يحمل شيئاً واحداً فقط. ضع ما يحمله (أو مرّره) قبل أن يأخذ غيره.'],
    empty: ['الروبوت لا يحمل شيئاً!', 'هذه البطاقة تحتاج شيئاً في يد الروبوت. هل نسيتَ بطاقة «خذ»؟'],
    bowlPut: ['هنا نسكب ولا نضع', 'في الكعكة نستعمل بطاقات «اسكب».'],
    bakeEmpty: ['الفرن… لطبق فارغ؟', 'ضع المكوّنات على الطبق أولاً ثم اخبز.'],
    serveEmpty: ['طبق فارغ!', 'قدّم الروبوت طبقاً فارغاً. الزبون ينظر مستغرباً…'],
    noOrder: ['لا أحد طلب هذا!', 'كل الزبائن أخذوا طلباتهم أو لا أحد ينتظر هذا الطبق. هل يتكرّر البرنامج أكثر من اللازم؟'],
    wrong: ['الزبون: «هذا ليس طلبي!»', ''],
    noBowl: ['لا وعاء هنا', 'هذه البطاقة تعمل في مطبخ الكعك فقط.'], noPot: ['لا قِدر هنا', 'هذه البطاقة تعمل مع القِدر فقط.'], noOven: ['لا يصلح هنا', 'هذه البطاقة لا تعمل في هذا المطبخ.'], noBeat: ['لا يصلح هنا', 'بطاقات الإيقاع للفرقة الموسيقية فقط.'],
    dry: ['جفّ الماء!', 'سخّنتَ القِدر وهو يغلي مرّات كثيرة حتى تبخّر الماء كله.'],
    spin: ['حلقة تدور بلا عمل!', 'حلقة لا تنتهي وليس بداخلها أي خطوة. الروبوت يدور في مكانه.'],
    deep: ['وصفة داخل نفسها!', 'وصفة تستدعي نفسها بلا نهاية.'],
    deadlock: ['جمود! كلٌّ ينتظر الآخر', 'كل روبوت ينتظر شيئاً على الرفّ، ولا أحد يضع شيئاً. أعطِ قبل أن تنتظر!'],
    timeout: ['طال الطبخ كثيراً…', 'مرّ وقت طويل. هل هناك حلقة لا تنتهي؟ تأكّد أن شرطها يتغيّر.'],
    unserved: ['زبائن ما زالوا جائعين!', 'انتهى البرنامج وبقي ' + AR(err.left || 0) + ' في الطابور. هل تحتاج تكراراً أكثر؟'],
    beat: ['خطأ في الإيقاع!', 'كان يجب أن تأتي «' + ({ dm: 'دُم', tk: 'تك', sh: 'شش', rs: 'صه' })[err.want] + '» هنا.'],
    beatShort: ['الإيقاع ناقص!', 'انتهى البرنامج قبل نهاية اللحن.'],
  }[c] || ['حدث خطأ', ''];
  if (c === 'wrong') T[1] = FOOD.explain(err.want, err.got) + '.';
  if (c === 'beat' && !err.want) T[1] = 'اللحن انتهى، لكن الروبوت استمرّ يعزف!';
  return { t: T[0], s: T[1] };
}

/* ---------- the play screen ---------- */
const BASE_MS = 640;
const Game = {
  L: null, si: 0, S: null, running: false, timer: 0, speed: Settings.speed || 1, progs: [], fns: [], shiftRes: [], ended: false, retry: false,
  open(L) {
    prepLevel(L); this.L = L; this.si = 0; this.shiftRes = []; Prog.last = L.id;
    const sv = L.custom ? null : Saved[L.id];
    const asArr = x => x == null ? [] : Array.isArray(x) ? x : [x];
    this.progs = Array.from({ length: L.robots }, (_, r) => KE.parse(sv ? sv.p[r] : asArr(L.start)[r] || ''));
    this.fns = Array.from({ length: L.nf }, (_, f) => KE.parse(sv ? (sv.f || [])[f] : (L.fstart || [])[f] || ''));
    const ch = CHAPTERS.find(c => c.id === L.ch) || { n: 'تحدٍّ خاص', col: '#8a62ff' };
    $('#pTitle').textContent = L.n;
    $('#pSub').textContent = (L.custom ? 'تحدٍّ من صديق' : ch.n + ' — المرحلة ' + AR(chapLevels(L.ch).indexOf(L) + 1) + ' من ' + AR(chapLevels(L.ch).length)) + (L.tag ? ' · ' + ({ math: 'رياضيات', music: 'موسيقى', science: 'علوم' })[L.tag] : '');
    $('#storyT').textContent = L.story || '';
    $('#story').classList.toggle('hide2', !Settings.story || !L.story);
    $('#pLesson').classList.toggle('hide', !!L.custom);
    $('#pHint').classList.toggle('hide', !L.hints);
    this.hintBadge();
    show('play');
    View.attach($('#stage')); View.setMode('play');
    Ed.onChange = () => this.edited();
    Ed.load(L, this.progs, this.fns);
    this.reset();
    saveAll();
    setTimeout(() => { View.resize(); if (!L.custom && !store.get('lesson.' + L.ch) && chapLevels(L.ch)[0] === L) showLesson(L.ch, () => Tutor.maybe(L)); else Tutor.maybe(L); }, 350);
  },
  hintBadge() { const L = this.L; if (!L.hints) return; const used = Prog.hint[L.id] || 0; $('#pHintN').textContent = AR(Math.max(0, 3 - used)); $('#pHintN').classList.toggle('hide', used >= 3); },
  edited() {
    if (this.running || this.ended) this.stopRun();
    const L = this.L;
    if (!L.custom) { Saved[L.id] = { p: this.progs.map(KE.str), f: this.fns.map(KE.str) }; clearTimeout(this.svT); this.svT = setTimeout(saveAll, 400); }
    Stats.cards++;
    Tutor.ev('change');
  },
  reset() {
    clearTimeout(this.timer); this.running = false; this.ended = false;
    this.S = KE.make(this.L, this.si, this.progs, this.fns);
    View.load(this.L, this.S);
    Ed.running = false; Ed.clearMarks(); Ed.render();
    Hud.render(this.S, this.L);
    this.runBtn(); this.bubble();
  },
  stopRun() { clearTimeout(this.timer); this.reset(); },
  runBtn() { const b = $('#bRun'); b.classList.toggle('stop', this.running); b.innerHTML = this.running ? svgUse('i-stop', 'ico') + '<span>أوقف</span>' : svgUse('i-play', 'ico') + '<span>' + (this.ended ? 'أعد التشغيل' : 'شغّل') + '</span>'; },
  checkMax() { const L = this.L; if (L.max && Ed.count() > L.max) { toast('البطاقات أكثر من المسموح (' + AR(L.max) + '). اختصر البرنامج!', 'bad'); Snd.wrong(); return false; } if (!Ed.count()) { toast('البرنامج فارغ! أضف بطاقات أولاً.', 'bad'); return false; } return true; },
  run() {
    if (this.running) { this.stopRun(); return; }
    if (!this.checkMax()) return;
    if (this.ended || this.S.tick > 0) this.reset();
    closeSheets(); this.running = true; Ed.running = true; Ed.sel = null; Ed.render(); this.runBtn();
    Stats.runs++; Snd.run(); Tutor.ev('run');
    this.loop();
  },
  step() {
    if (this.running) { this.running = false; clearTimeout(this.timer); this.runBtn(); }
    if (!this.checkMax()) return;
    if (this.ended) this.reset();
    Ed.running = true; this.tick(true);
  },
  ms() { return BASE_MS / this.speed; },
  loop() { if (!this.running) return; this.tick(false); if (!this.S.end && this.running) this.timer = setTimeout(() => this.loop(), this.ms()); },
  tick(single) {
    const S = this.S, ms = single ? BASE_MS : this.ms();
    View.sync(S);
    KE.step(S);
    View.play(S, S.ev, ms);
    this.sounds(S.ev);
    Ed.showRun(S); Hud.render(S, this.L);
    if (S.end) { this.running = false; this.ended = true; this.timer = setTimeout(() => { View.sync(S); this.finish(); }, ms * 1.1); }
  },
  sounds(evs) {
    let n = 0;
    for (const e of evs) {
      if (n > 1) break;
      if (e.a === 'heat' && e.boil) { Snd.boil(); n++; continue; }
      if (Snd[e.a] && !['fail', 'win', 'done', 'cond'].includes(e.a)) { Snd[e.a](); n++; }
      if (e.a === 'serve') vib(15);
    }
  },
  finish() {
    const S = this.S, L = this.L;
    this.runBtn();
    if (!S.ok) { this.shiftRes[this.si] = false; Hud.render(S, L); return this.fail(S.err); }
    this.shiftRes[this.si] = true;
    const all = KE.runAll(L, this.progs, this.fns);
    if (!all.ok) {
      this.shiftRes = all.shifts.map(s => s.ok);
      const f = all.fail; toast('نجحت ' + (L.shifts[this.si].label || 'الوردية ' + AR(this.si + 1)) + '… لكن ' + (L.shifts[f].label || 'الوردية ' + AR(f + 1)) + ' فشلت! شاهدها:', 'bad', true);
      Snd.wrong(); this.si = f;
      setTimeout(() => { this.reset(); this.run(); }, 1600);
      return;
    }
    this.shiftRes = all.shifts.map(() => true); Hud.render(S, L);
    this.win(all);
  },
  fail(err) {
    const S = this.S, L = this.L, t = errText(err, S, L);
    Snd.wrong(); vib([40, 60, 40]); Stats.bugs++; saveAll();
    Ed.showErr(err.node);
    this.bubble(err.r >= 0 ? err.r : 0, t.t, true);
    $('#fT').textContent = t.t; $('#fS').textContent = t.s;
    let box = '';
    if (err.code === 'wrong' || err.code === 'noOrder') box = '<div class="failbox"><div class="col">' + (err.want ? 'الطلب' + dishArt(err.want, 26) : '') + '</div>' + (err.want ? '<span class="vs" style="font-size:22px;color:var(--dim)">≠</span>' : '') + '<div class="col">ما قدّمته' + vesselArt(err.got, 26) + '</div></div>';
    if (L.shifts.length > 1) box += '<p style="font-size:13px;color:var(--mute);margin-top:8px">حدث هذا في: ' + (L.shifts[this.si].label || 'الوردية ' + AR(this.si + 1)) + '</p>';
    $('#fBox').innerHTML = box;
    setTimeout(() => sheet('shFail'), 700);
    Tutor.ev('fail');
  },
  win(all) {
    const L = this.L, cards = Ed.count();
    const cOk = cards <= L.parC, tOk = all.ticks <= L.parT, solShown = !!Prog.sol[L.id];
    let stars = 1 + (cOk ? 1 : 0) + (tOk ? 1 : 0); if (solShown) stars = 1;
    const first = !Prog.done[L.id];
    if (!L.custom) { Prog.done[L.id] = Math.max(Prog.done[L.id] || 0, stars); const b = Prog.best[L.id] || {}; Prog.best[L.id] = { c: Math.min(b.c || 999, cards), t: Math.min(b.t || 9999, all.ticks) }; }
    Stats.wins++; Stats.dishes += L.shifts.reduce((a, s) => a + (s.orders || []).length, 0); Stats.ticks += all.ticks; if (stars === 3) Stats.perfect++;
    saveAll();
    Snd.win(); vib([20, 40, 20, 40, 60]);
    domConfetti();
    $('#wT').textContent = stars === 3 ? 'شيف محترف! ⭐⭐⭐' : stars === 2 ? 'أحسنت يا شيف!' : 'الزبائن سعداء!';
    for (let i = 1; i <= 3; i++) { const s = $('#ws' + i); s.classList.remove('on'); if (i <= stars) setTimeout(() => { s.classList.add('on'); Snd.star(i - 1); }, 300 + i * 260); }
    const pc = L.parC === Infinity ? '' : AR(L.parC), pt = L.parT === Infinity ? '' : AR(L.parT);
    $('#wCrit').innerHTML =
      '<div class="ok"><i>✓</i>صحيح: كل الزبائن أخذوا طلباتهم<b></b></div>' +
      '<div class="' + (cOk ? 'ok' : '') + '"><i>' + (cOk ? '✓' : '·') + '</i>قصير: ' + AR(cards) + ' بطاقة' + (pc ? '<b>الهدف ≤ ' + pc + '</b>' : '') + '</div>' +
      '<div class="' + (tOk ? 'ok' : '') + '"><i>' + (tOk ? '✓' : '·') + '</i>سريع: ' + AR(all.ticks) + ' ثانية مطبخ' + (pt ? '<b>الهدف ≤ ' + pt + '</b>' : '') + '</div>' +
      (solShown ? '<div><i>!</i>عرضتَ الحل، فالنتيجة نجمة واحدة. حاول مرحلة أخرى بنفسك!</div>' : '');
    $('#wLearn').textContent = L.learn || 'صمّمتَ تحدّياً وحللته!';
    const ws = $('#wSecret'); if (ws) { if (L.secret && !L.custom) { ws.innerHTML = (first ? '🔓 <b>سطر جديد من سرّ الوصفة:</b> ' : '📜 <b>من سرّ الوصفة:</b> ') + L.secret; ws.classList.add('on'); } else ws.classList.remove('on'); }
    this.finalWin = !L.custom && L.idx === LEVELS.length - 1;
    const nx = L.custom ? null : nextLevel(L);
    $('#wNext').innerHTML = nx ? 'التالي' + svgUse('i-back', 'ico') : 'القائمة';
    $('#wNext').querySelector('svg') && ($('#wNext').querySelector('svg').style.transform = 'scaleX(-1)');
    this.nextL = nx;
    setTimeout(() => sheet('shWin'), 900);
    if (L.custom && L.onWin) L.onWin(this.progs, this.fns, all);
    Tutor.ev('win');
    if (first && !L.custom) { const ci = CHAPTERS.findIndex(c => c.id === L.ch); CHAPTERS.forEach((c, j) => { if (j !== ci && chapOpen(j) && !store.get('seenCh.' + c.id)) { store.set('seenCh.' + c.id, 1); if (j > 0) setTimeout(() => toast('فُتح فصل جديد: «' + c.n + '» ✦', 'good', true), 2200); } }); }
  },
  bubble(r, txt, bad) {
    const b = $('#bubble'); clearTimeout(this.bT);
    if (txt == null) { b.classList.remove('on'); return; }
    const p = View.robotScreen(r || 0); if (!p) return;
    b.textContent = txt; b.className = 'bubble on' + (bad ? ' bad' : '');
    b.style.left = Math.max(110, Math.min($('#stage').clientWidth - 110, p.x)) + 'px'; b.style.top = Math.max(60, p.y) + 'px';
    this.bT = setTimeout(() => b.classList.remove('on'), 4200);
  },
  setShift(i) { if (this.running) this.stopRun(); this.si = i; this.reset(); Snd.tap(); },
};

/* ---------- screens ---------- */
let curScreen = 'home';
function show(id) {
  $$('.screen').forEach(s => s.classList.toggle('on', s.id === id)); curScreen = id; closeSheets();
  if (id === 'home') Home.show(); if (id === 'map') MapScr.render();
  if (id !== 'play') { clearTimeout(Game.timer); Game.running = false; }
}
const Home = {
  demoL: null, demoS: null, demoT: 0,
  show() {
    $('#cDone').textContent = AR(doneCount()); $('#cAll').textContent = AR(LEVELS.length); $('#cStars').textContent = AR(starSum()); $('#cDish').textContent = AR(Stats.dishes);
    const nx = nextLevel(Prog.last ? LV[Prog.last] : null) || nextLevel(null);
    const L = nx || LV[Prog.last] || LEVELS[0];
    $('#hContT').textContent = doneCount() ? 'تابع الطبخ' : 'ابدأ الطبخ';
    const ci = CHAPTERS.findIndex(c => c.id === L.ch);
    $('#hContS').textContent = 'الفصل ' + AR(ci + 1) + ' — ' + L.n;
    this.nextL = L;
    try { View.attach($('#homeStage')); View.setMode('home'); this.demo(); } catch (e) { console.warn(e); }
  },
  demo() {
    clearTimeout(this.demoT);
    const pick = ['a6', 'a5', 'a3', 'b2', 'a4'][Math.floor(Math.random() * 5)];
    const L = prepLevel(LV[pick]); this.demoL = L; this.demoS = KE.make(L, 0, L.solP, L.fsolP); View.load(L, this.demoS);
    const go = () => {
      if (curScreen !== 'home') return;
      const S = this.demoS; View.sync(S); KE.step(S); View.play(S, S.ev, 760);
      if (S.end) { this.demoT = setTimeout(() => this.demo(), 2600); return; }
      this.demoT = setTimeout(go, 760);
    };
    this.demoT = setTimeout(go, 900);
  },
};
const MapScr = {
  render() {
    let h = '';
    CHAPTERS.forEach((c, ci) => {
      const ls = chapLevels(c.id), open = chapOpen(ci), dn = ls.filter(L => Prog.done[L.id]).length;
      const nx = nextLevel(null);
      h += '<div class="chap' + (open ? '' : ' locked') + '" style="--cc:' + c.col + '"><div class="ch"><div class="cico"><svg><use href="#c-' + c.ico + '"/></svg></div><h3>' + AR(ci + 1) + '. ' + c.n + '<small>' + (open ? c.sub : '🔒 أنهِ ٣ مراحل من «' + (c.after ? CHAPTERS.find(x => x.id === c.after).n : CHAPTERS[ci - 1].n) + '» لفتحه') + '</small></h3><span class="prog">' + AR(dn) + '/' + AR(ls.length) + '</span></div><div class="lvs">';
      ls.forEach((L, k) => {
        const st = Prog.done[L.id] || 0, op = lvOpen(L);
        h += '<button class="lv' + (op ? '' : ' lock') + (nx === L ? ' next' : '') + '" data-id="' + L.id + '">' + (L.tag ? '<span class="tag">' + ({ math: '½', music: '♪', science: '°' })[L.tag] + '</span>' : '') + '<span class="pl">' + (op ? AR(k + 1) : '🔒') + '</span><span class="nm">' + L.n + '</span><span class="st">' + [1, 2, 3].map(i => '<svg><use href="#i-star' + (i <= st ? '' : '0') + '"/></svg>').join('') + '</span></button>';
      });
      h += '</div></div>';
    });
    $('#chaps').innerHTML = h;
    $('#mapSub').textContent = AR(CHAPTERS.length) + ' فصول · ' + AR(LEVELS.length) + ' مرحلة · ' + AR(starSum()) + ' نجمة';
  },
};

/* ---------- lessons (one per chapter) ---------- */
const ICg = (i, x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + (s || 1) + ')">' + FOOD.IC[i] + '</g>';
const cardSvg = (x, y, w, col, txt, ico) => '<g transform="translate(' + x + ' ' + y + ')"><rect width="' + w + '" height="30" rx="9" fill="#fff" stroke="' + col + '" stroke-width="2"/><rect x="' + (w - 6) + '" width="6" height="30" rx="3" fill="' + col + '"/>' + (ico ? '<g transform="translate(' + (w - 34) + ' 4)">' + ico + '</g>' : '') + '<text x="' + (w - (ico ? 40 : 14)) + '" y="20" font-size="13" font-weight="700" fill="#3b2416" text-anchor="end" font-family="Baloo Bhaijaan 2,sans-serif">' + txt + '</text></g>';
const LESSONS = {
  seq: { k: 'الفصل ١', t: 'الترتيب: الروبوت حرفيّ جداً', p: 'الروبوت لا يفهم «اصنع ساندويش». يفهم خطوات صغيرة واضحة: خذ، ضع، قدّم — بالترتيب. لو قلتَ له «ضع الجبنة» قبل «خذ الخبز» فسيضع الجبنة على الطبق مباشرة! تماماً كروتين الصباح: تستيقظ، ثم تغسل وجهك، ثم تلبس… لا العكس.',
    art: () => '<svg viewBox="0 0 340 150">' + cardSvg(170, 10, 150, '#ff5a3c', '١. خذ خبز') + cardSvg(170, 48, 150, '#f09a12', '٢. ضع على الطبق') + cardSvg(170, 86, 150, '#ff5a3c', '٣. خذ جبنة') + cardSvg(170, 124, 150, '#f09a12', '٤. ضع…') + '<path d="M155 75H118" stroke="#3b2416" stroke-width="3" stroke-linecap="round" marker-end="url(#)"/><path d="M128 66l-12 9 12 9" fill="none" stroke="#3b2416" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><ellipse cx="60" cy="118" rx="52" ry="12" fill="#fff" stroke="#ffd9c2" stroke-width="3"/>' + ICg('bread', 30, 72, 1.5) + ICg('cheese', 34, 52, 1.3) + '</svg>' },
  loop: { k: 'الفصل ٢', t: 'التكرار: قلها مرّة واحدة', p: 'حين تتكرّر الخطوات نفسها لا نكتبها خمس مرّات، بل نكتبها مرّة ونقول «كرّر ٥ مرّات». كتمرين الرياضة: «اقفز ١٠ مرّات» أقصر بكثير من «اقفز، اقفز، اقفز…». وحلقة داخل حلقة تصنع أشياء كثيرة ببطاقات قليلة.',
    art: () => '<svg viewBox="0 0 340 150"><rect x="150" y="14" width="176" height="122" rx="16" fill="#fff" stroke="#ff8a1f" stroke-width="3"/><rect x="150" y="14" width="176" height="32" rx="14" fill="#ff8a1f"/><text x="310" y="36" font-size="16" font-weight="800" fill="#fff" text-anchor="end" font-family="Baloo Bhaijaan 2,sans-serif">كرّر ٥ مرّات</text>' + cardSvg(172, 56, 140, '#ff5a3c', 'خذ بطاطا') + cardSvg(172, 94, 140, '#f09a12', 'قدّم') + [0, 1, 2, 3, 4].map(i => ICg('potato', 12 + (i % 3) * 42, 22 + Math.floor(i / 3) * 56, 1)).join('') + '<text x="70" y="140" font-size="20" font-weight="800" fill="#3b2416" text-anchor="middle" font-family="Baloo Bhaijaan 2,sans-serif">× ٥</text></svg>' },
  cond: { k: 'الفصل ٣', t: 'الشرط: الروبوت يقرّر', p: '«إذا كان الجو ماطراً فخذ مظلّة، وإلّا فخذ قبّعة». الشرط سؤال جوابه نعم أو لا، والبرنامج يختار طريقاً. أمّا «طالما» فتكرار لا نعرف عدده: «طالما هناك طلبات… اطبخ». يتوقّف حين يصير الجواب «لا».',
    art: () => '<svg viewBox="0 0 340 150"><path d="M170 12 214 52 170 92 126 52z" fill="#e2559c"/><text x="170" y="58" font-size="15" font-weight="800" fill="#fff" text-anchor="middle" font-family="Baloo Bhaijaan 2,sans-serif">نباتي؟</text><path d="M214 52h50v30M126 52H76v30" fill="none" stroke="#e2559c" stroke-width="4" stroke-linecap="round"/><text x="250" y="44" font-size="13" font-weight="700" fill="#1fae7a" font-family="Baloo Bhaijaan 2,sans-serif">نعم</text><text x="96" y="44" font-size="13" font-weight="700" fill="#e8432a" font-family="Baloo Bhaijaan 2,sans-serif">لا</text><ellipse cx="264" cy="128" rx="44" ry="11" fill="#fff" stroke="#ffd9c2" stroke-width="3"/>' + ICg('falafel', 244, 84, 1) + '<ellipse cx="76" cy="128" rx="44" ry="11" fill="#fff" stroke="#ffd9c2" stroke-width="3"/>' + ICg('chicken', 56, 84, 1) + '</svg>' },
  fn: { k: 'الفصل ٤', t: 'الوصفات: علّم الروبوت كلمة جديدة', p: 'حين تقول «اربط حذاءك» فأنت تختصر خطوات كثيرة في كلمتين. الوصفة (ويسمّيها المبرمجون «دالة») اسم جديد لمجموعة خطوات: تكتبها مرّة في تبويبها، ثم تستعمل بطاقتها ⭐ في أي مكان. وإن أصلحتها مرّة صلحت في كل مكان.',
    art: () => '<svg viewBox="0 0 340 150"><rect x="196" y="12" width="132" height="126" rx="14" fill="#fff" stroke="#8a62ff" stroke-width="3"/><rect x="196" y="12" width="132" height="30" rx="13" fill="#8a62ff"/><text x="314" y="33" font-size="14" font-weight="800" fill="#fff" text-anchor="end" font-family="Baloo Bhaijaan 2,sans-serif">⭐ الصلصة السرية</text>' + ICg('tomato', 280, 52, .9) + ICg('chili', 230, 54, .9) + '<text x="262" y="122" font-size="12" fill="#5c3a26" text-anchor="middle" font-weight="700">طماطم + شطّة</text>' + [0, 1, 2].map(i => '<g transform="translate(20 ' + (14 + i * 44) + ')"><rect width="150" height="34" rx="10" fill="#fff" stroke="#ffd9c2" stroke-width="2"/>' + ICg(['potato', 'egg', 'bread'][i], 112, 3, .7) + '<text x="100" y="22" font-size="13" font-weight="700" fill="#8a62ff" text-anchor="end" font-family="Baloo Bhaijaan 2,sans-serif">+ ⭐ الصلصة</text></g>').join('') + '</svg>' },
  par: { k: 'الفصل ٥', t: 'العمل الجماعي: أكثر من روبوت', p: 'طاهيان أسرع من طاهٍ واحد… إن قسّما العمل. لكلّ روبوت برنامجه، ويعملان في الوقت نفسه. وإن احتاج كلاهما الفرن الوحيد فسينتظر أحدهما دوره. والرفّ يمرّر الأشياء بينهما — لكن انتبه: إن انتظر كلٌّ منهما الآخر فلن يتحرّك أحد!',
    art: () => '<svg viewBox="0 0 340 150"><use href="#i-robot" x="26" y="20" width="90" height="90"/><use href="#i-robot" x="224" y="20" width="90" height="90"/><rect x="128" y="40" width="84" height="70" rx="12" fill="#ff6f4f"/><rect x="140" y="58" width="60" height="38" rx="6" fill="#ffb020"/><text x="170" y="134" font-size="14" font-weight="800" fill="#3b2416" text-anchor="middle" font-family="Baloo Bhaijaan 2,sans-serif">فرن واحد!</text><path d="M118 72h8M214 72h8" stroke="#3b2416" stroke-width="3" stroke-linecap="round"/></svg>' },
  bug: { k: 'الفصل ٦', t: 'صيد الأخطاء: مهارة المبرمج الأولى', p: 'كل المبرمجين يخطئون — حتى المحترفون! المهارة الحقيقية: شغّل البرنامج، راقب الروبوت، اقرأ شكوى الزبون، اعثر على البطاقة الخاطئة، أصلحها، ثم جرّب مجدداً. الروبوت لا يخطئ أبداً… هو ينفّذ ما كتبناه بالضبط.',
    art: () => '<svg viewBox="0 0 340 150">' + cardSvg(150, 14, 170, '#ff5a3c', 'خذ جبنة') + cardSvg(150, 54, 170, '#f09a12', 'ضع على الطبق') + cardSvg(150, 94, 170, '#ff5a3c', 'خذ خبز') + '<rect x="146" y="10" width="178" height="38" rx="12" fill="none" stroke="#e8432a" stroke-width="3" stroke-dasharray="6 5"/><circle cx="80" cy="66" r="38" fill="#e9f7ff" stroke="#3b2416" stroke-width="5"/><path d="M107 93l26 26" stroke="#3b2416" stroke-width="9" stroke-linecap="round"/><g transform="translate(58 44)"><use href="#c-bug" width="44" height="44"/></g></svg>' },
  lab: { k: 'الفصل ٧', t: 'مطبخ المدرسة: البرمجة في كل المواد', p: 'في المنهج الياباني يتعلّم الأطفال التفكير البرمجي داخل الرياضيات والموسيقى والعلوم. هنا ستجمع الكسور في أكواب الكعك (½ + ¼ = ¾)، وتكتشف أن الإيقاع حلقات متداخلة، وتستعمل حسّاس الحرارة لتعرف متى يغلي الماء — حتى على قمّة جبل!',
    art: () => '<svg viewBox="0 0 340 150"><g transform="translate(20 20)"><path d="M10 10h60l-8 90H18z" fill="#fff" stroke="#3b2416" stroke-width="3"/><path d="M14 55h52l-4 45H18z" fill="#ffe3a8"/><text x="40" y="48" font-size="16" font-weight="800" fill="#3b2416" text-anchor="middle">¾</text></g><g transform="translate(130 30)" font-size="40" font-weight="900" fill="#b05ce8"><text x="0" y="40">♪</text><text x="34" y="60" fill="#ff5a3c">♫</text></g><g transform="translate(250 14)"><rect x="18" y="0" width="22" height="100" rx="11" fill="#fff" stroke="#3b2416" stroke-width="3"/><rect x="23" y="30" width="12" height="66" rx="6" fill="#ff5a3c"/><circle cx="29" cy="104" r="16" fill="#ff5a3c" stroke="#3b2416" stroke-width="3"/><text x="62" y="40" font-size="14" font-weight="800" fill="#3b2416">١٠٠°</text></g></svg>' },
};
function showLesson(ch, after) {
  const Ls = LESSONS[ch]; if (!Ls) { if (after) after(); return; }
  const c = CHAPTERS.find(x => x.id === ch);
  $('#lessonPane').innerHTML = '<div class="grab"></div><span class="kick" style="--cc:' + c.col + '">' + Ls.k + ' — ' + c.n + '</span><h3>' + Ls.t + '</h3><div class="art">' + Ls.art() + '</div><p>' + Ls.p + '</p><p class="jp">' + svgUse('i-book', 'ico') + 'من أفكار «التفكير البرمجي» الذي تدرّسه المدارس اليابانية منذ ٢٠٢٠، قبل تعلّم أي لغة برمجة.</p><div class="acts"><button class="btn tomato" id="lGo">هيا نطبخ!</button></div>';
  $('#lGo').onclick = () => { store.set('lesson.' + ch, 1); sheet('shLesson', false); Snd.tap(); if (after) setTimeout(after, 350); };
  sheet('shLesson');
}

/* ---------- hints ---------- */
function showHints() {
  const L = Game.L; if (!L.hints) return;
  const used = Prog.hint[L.id] || 0;
  const n = Math.max(1, used);
  if (!used) { Prog.hint[L.id] = 1; saveAll(); }
  const shown = Math.max(1, Prog.hint[L.id]);
  $('#hList').innerHTML = L.hints.map((h, i) => i < shown ? '<div class="h"><i>' + AR(i + 1) + '</i><span>' + h + '</span></div>' : '<div class="h lock">🔒 تلميح ' + AR(i + 1) + '</div>').join('');
  $('#hMore').disabled = shown >= L.hints.length;
  $('#hSolBox').innerHTML = Prog.sol[L.id] ? solText(L) : '';
  Game.hintBadge();
  sheet('shHint');
}
function solText(L) {
  let h = '<div class="solbox">';
  L.solP.forEach((p, r) => { h += (L.robots > 1 ? '<b>روبوت ' + AR(r + 1) + ':</b><br>' : '<b>البرنامج:</b><br>') + Cards.words(p, L).join('<br>') + '<br>'; });
  L.fsolP.forEach((p, f) => { h += '<b>⭐ ' + L.fnames[f] + ':</b><br>' + Cards.words(p, L).join('<br>') + '<br>'; });
  return h + '</div>';
}

/* ---------- guide (how to play) ---------- */
const GUIDE = [
  { t: 'اكتب الوصفة بالبطاقات', p: 'اضغط بطاقة من الشريط السفلي فتُضاف عند المؤشّر الأخضر، أو اسحبها إلى المكان الذي تريده. اضغط بطاقة في البرنامج لتحرّكها ▲▼ أو تحذفها.', art: () => '<svg viewBox="0 0 340 160"><rect x="40" y="8" width="260" height="96" rx="16" fill="#fff" stroke="#e8d6c6" stroke-width="2"/>' + cardSvg(110, 20, 170, '#ff5a3c', 'خذ خبز') + cardSvg(110, 60, 170, '#f09a12', 'ضع على الطبق') + '<rect x="110" y="94" width="120" height="4" rx="2" fill="#22c39a"/>' + cardSvg(20, 122, 96, '#2b9fe8', 'اغسل') + cardSvg(124, 122, 96, '#2b9fe8', 'قطّع') + cardSvg(228, 122, 96, '#f09a12', 'قدّم') + '<use href="#i-hand" x="250" y="112" width="40" height="40"/></svg>' },
  { t: 'شغّل وشاهد الروبوت', p: 'زر «شغّل» يجعل الروبوت ينفّذ البطاقات واحدةً تلو الأخرى، والبطاقة المضيئة هي التي يعمل عليها الآن. «خطوة» ⏭ تنفّذ ثانية واحدة فقط لتراقب بهدوء.', art: () => '<svg viewBox="0 0 340 160"><use href="#i-robot" x="30" y="20" width="110" height="110"/>' + cardSvg(160, 30, 160, '#2b9fe8', 'قطّع') + '<rect x="157" y="27" width="166" height="36" rx="11" fill="none" stroke="#ff7a3d" stroke-width="4"/>' + cardSvg(160, 74, 160, '#f09a12', 'ضع على الطبق') + '<rect x="160" y="120" width="160" height="32" rx="12" fill="#ff5a3c"/><text x="240" y="142" font-size="16" font-weight="800" fill="#fff" text-anchor="middle" font-family="Baloo Bhaijaan 2,sans-serif">▶ شغّل</text></svg>' },
  { t: 'قارن طبقك بالطلب', p: 'التذاكر في الأعلى هي طلبات الزبائن. أسفل المطبخ تجد «الطلب» و«طبقك» جنباً إلى جنب. القطرة 💧 تعني مغسول، والسكين مقطّع، واللهب مقلي، والفرن مخبوز.', art: () => '<svg viewBox="0 0 340 160"><rect x="190" y="14" width="120" height="132" rx="14" fill="#fffdf8" stroke="#ffd9c2" stroke-width="3"/><text x="250" y="38" font-size="14" font-weight="800" fill="#8c6b57" text-anchor="middle">الطلب</text>' + ICg('bread', 230, 100, 1) + ICg('tomato', 230, 74, 1) + '<g transform="translate(266 80) scale(1.2)">' + FOOD.BADGE.w + '</g>' + ICg('cheese', 230, 48, 1) + '<text x="165" y="90" font-size="28" fill="#b89a86" text-anchor="middle">≈</text><ellipse cx="80" cy="128" rx="60" ry="14" fill="#fff" stroke="#ffd9c2" stroke-width="3"/>' + ICg('bread', 60, 84, 1) + ICg('cheese', 60, 60, 1) + '</svg>' },
  { t: 'ثلاث نجوم', p: '⭐ صحيح: كل الزبائن أخذوا طلباتهم.<br>⭐ قصير: بطاقات أقل (استعمل «كرّر» والوصفات).<br>⭐ سريع: وقت مطبخ أقل (لا تضيّع خطوات).', art: () => '<svg viewBox="0 0 340 160">' + [0, 1, 2].map(i => '<use href="#i-star" x="' + (40 + i * 95) + '" y="' + (i === 1 ? 10 : 30) + '" width="80" height="80"/>').join('') + '<text x="80" y="140" font-size="15" font-weight="800" fill="#3b2416" text-anchor="middle" font-family="Baloo Bhaijaan 2,sans-serif">صحيح</text><text x="175" y="140" font-size="15" font-weight="800" fill="#3b2416" text-anchor="middle" font-family="Baloo Bhaijaan 2,sans-serif">قصير</text><text x="270" y="140" font-size="15" font-weight="800" fill="#3b2416" text-anchor="middle" font-family="Baloo Bhaijaan 2,sans-serif">سريع</text></svg>' },
  { t: 'بلا شاشة، وتحدّى أصدقاءك', p: 'اطبع بطاقات الأوامر والتذاكر من «بلا شاشة» والعب دور الروبوت مع أهلك. ومن «صمّم تحدّياً» اصنع مطبخاً بطلباتك وأرسله برابط لصديقك.', art: () => '<svg viewBox="0 0 340 160"><rect x="30" y="20" width="120" height="120" rx="14" fill="#fff" stroke="#3b2416" stroke-width="3" stroke-dasharray="8 6"/><text x="90" y="88" font-size="22" font-weight="800" fill="#ff5a3c" text-anchor="middle" font-family="Baloo Bhaijaan 2,sans-serif">خذ خبز</text><use href="#i-robot" x="190" y="24" width="110" height="110"/></svg>' },
];
const Guide = {
  open() {
    $('#gPages').innerHTML = GUIDE.map(g => '<div class="gpage"><div class="art">' + g.art() + '</div><h4>' + g.t + '</h4><p>' + g.p + '</p></div>').join('');
    $('#gDots').innerHTML = GUIDE.map((_, i) => '<i class="' + (i ? '' : 'on') + '"></i>').join('');
    const P = $('#gPages'); P.scrollLeft = 0;
    P.onscroll = () => { const i = Math.round(Math.abs(P.scrollLeft) / P.clientWidth); $$('#gDots i').forEach((d, j) => d.classList.toggle('on', i === j)); $('#gNext').textContent = i >= GUIDE.length - 1 ? 'فهمت!' : 'التالي'; };
    $('#gNext').textContent = 'التالي';
    $('#gNext').onclick = () => { const i = Math.round(Math.abs(P.scrollLeft) / P.clientWidth); if (i >= GUIDE.length - 1) { sheet('shGuide', false); store.set('seenGuide', 1); return; } P.scrollBy({ left: -P.clientWidth, behavior: 'smooth' }); Snd.tap(); };
    sheet('shGuide');
  },
};

/* ---------- secret recipe (Hama reward) ---------- */
const Secret = {
  open(final) {
    const got = LEVELS.filter(L => Prog.done[L.id]).length, all = LEVELS.length, done = got >= all;
    $('#secSub').textContent = done ? 'اكتملت الوصفة! أبو صبحي يثق بك الآن.' : 'كل مرحلة تنجح فيها تكشف سطراً. كشفت ' + AR(got) + ' من ' + AR(all);
    $('#secList').innerHTML = LEVELS.map(L => Prog.done[L.id] ? '<li>' + L.secret + '</li>' : '<li class="lock">• • • • • •</li>').join('');
    $('#secReward').innerHTML = done || final ? '<div class="reward"><b>🎁 المكافأة: سرّ وصفة حلاوة الجبن</b>«ورقة مطوية تفوح منها رائحة القَطر… يقولون إنها تفتح قلوب الناس في حمص.»</div>' : '';
    if (final) { Snd.win(); domConfetti(); }
    let emb = false; try { emb = window.parent !== window; } catch (e) { emb = true; }
    if (emb && (done || final)) { const st = Math.max(1, Math.min(3, Math.round(starSum() / Math.max(1, LEVELS.length)))); $('#secReward').insertAdjacentHTML('beforeend', '<button class="btn tomato" id="secMap" style="margin-top:10px;width:100%">عُد إلى الخريطة</button>'); $('#secMap').onclick = () => { try { parent.postMessage({ type: 'radaa:done', stars: st, gov: 'SYR-HM', game: 'hama-kitchen' }, '*'); } catch (e) {} }; }
    sheet('shSecret');
  },
};

/* ---------- interactive tutorial ---------- */
const Tutor = {
  steps: null, i: 0, L: null,
  TUT: {
    a1: [
      { sel: '#tickets', t: 'هذه تذكرة أبو صبحي: يريد <b>لقمة تجربة</b> — عجينة سميد مطبوخة وفوقها قشطة. البرنامج الذي ستكتبه هو «الوصفة» التي ينفّذها الروبوت حرفياً.', next: 1 },
      { sel: '#pal [data-tok="t.smeed"]', t: 'اضغط بطاقة <b>«خذ عجينة السميد»</b>.', wait: () => Ed.progs[0].length >= 1 },
      { sel: '#pal [data-tok="f"]', t: 'العجينة تُطبخ أولاً: اضغط <b>«اطبخ على النار»</b>.', wait: () => Ed.progs[0].length >= 2 },
      { sel: '#pal [data-tok="p"]', t: 'الآن <b>«ضع على الطبق»</b>.', wait: () => Ed.progs[0].length >= 3 },
      { sel: '#pal', t: 'أكمل وحدك: خذ قشطة، ضعها، ثم <b>«قدّم للزبون»</b>.', wait: () => Ed.progs[0].length >= 6 },
      { sel: '#bRun', t: 'ممتاز! اضغط <b>«شغّل»</b> وشاهد الروبوت يطبخ وصفتك.', wait: () => Game.running || Game.ended },
    ],
    b1: [{ sel: '#pal [data-tok="rep"]', t: 'لديك ١٧ بطاقة فقط لأربعة أطفال! اضغط <b>«كرّر»</b> أولاً — فكل بطاقة تضيفها بعدها تدخل داخله.', wait: () => Ed.progs[0].some(n => n.t === 'rep') }, { sel: '#prog .stp', t: 'غيّر عدد المرّات بزرّي <b>− و +</b>. ثم أضف خطوات ساندويش واحد كاملة داخل «كرّر».', next: 1 }],
    c1: [{ sel: '#shifts', t: 'هنا <b>ورديتان</b> مختلفتان، والبرنامج نفسه يجب أن ينجح في الاثنتين. لذلك تحتاج بطاقة <b>«إذا»</b>.', next: 1 }, { sel: '#pal [data-tok="if"]', t: 'بطاقة «إذا» فيها جزآن: ما يحدث إن كان الطلب نباتياً، وما يحدث «وإلّا». اضغط الشرط داخلها لتغيّره.', next: 1 }],
    d1: [{ sel: '#tabs', t: 'هذا تبويب <b>«عجينة الحلاوة»</b>. اكتب فيه: عجينة، جبنة، قشطة — مرّة واحدة…', next: 1 }, { sel: '#pal [data-tok="F0"]', t: '…ثم بطاقة ⭐ هذه في البرنامج تنفّذ الصلصة كاملة أينما وضعتها.', next: 1 }],
    e1: [{ sel: '#tabs', t: 'روبوتان! لكلّ واحد <b>برنامجه الخاص</b> في تبويبه، ويعملان في الوقت نفسه.', next: 1 }],
    e3: [{ sel: '#pal', t: '<b>«مرّر»</b> يضع ما في اليد على رفّ التسليم، و<b>«استلم»</b> يأخذ منه — وينتظر إن كان الرفّ فارغاً.', next: 1 }],
    g3: [{ sel: '#hud', t: 'هذا شريط اللحن. اضغط ▶ لتسمعه، ثم ابنِ الإيقاع ببطاقات <b>دُم، تك، شش، صه</b>.', next: 1 }],
    g5: [{ sel: '#hud', t: 'ميزان الحرارة: كل «سخّن» تزيد ٢٠°. ولاحظ أن الماء في الجبل يغلي قبل ١٠٠°!', next: 1 }],
  },
  maybe(L) {
    const st = this.TUT[L.id]; if (!st || store.get('tut.' + L.id)) return;
    if (L.id === 'a1' && Ed.count()) return;
    this.steps = st; this.i = 0; this.L = L; $('#coach').classList.add('on'); this.show();
  },
  show() {
    const s = this.steps[this.i]; if (!s) return this.end();
    const el = document.querySelector(s.sel);
    if (!el) { this.i++; return this.show(); }
    if (el.scrollIntoView && el.closest('#pal')) el.scrollIntoView({ inline: 'center', block: 'nearest' });
    setTimeout(() => {
      const r = el.getBoundingClientRect(), hole = $('#cHole'), pad = 6;
      Object.assign(hole.style, { left: (r.left - pad) + 'px', top: (r.top - pad) + 'px', width: (r.width + pad * 2) + 'px', height: (r.height + pad * 2) + 'px' });
      const hand = $('#cHand'); hand.style.display = s.wait ? 'block' : 'none'; hand.style.left = (r.left + r.width / 2 - 8) + 'px'; hand.style.top = (r.top + r.height / 2) + 'px';
      $('#cTxt').innerHTML = s.t; const tip = $('#cTip');
      const below = r.top < innerHeight * .5; tip.style.top = below ? Math.min(innerHeight - 170, r.bottom + 18) + 'px' : Math.max(10, r.top - tip.offsetHeight - 18) + 'px';
      $('#cNext').classList.toggle('hide', !!s.wait);
      $('#coach').style.pointerEvents = 'none';
    }, 120);
  },
  ev(k) {
    if (!this.steps) return; const s = this.steps[this.i];
    if (s && s.wait && s.wait()) { this.i++; setTimeout(() => this.show(), 150); }
  },
  next() { this.i++; Snd.tap(); this.show(); },
  end() { if (this.L) store.set('tut.' + this.L.id, 1); this.steps = null; $('#coach').classList.remove('on'); },
};

/* ---------- confetti (DOM, for the win sheet) ---------- */
function domConfetti() {
  const b = document.createElement('div'); b.className = 'boom';
  const cols = ['#ff5a3c', '#ffb020', '#22c39a', '#2b9fe8', '#8a62ff', '#ff5fa2'];
  for (let i = 0; i < 60; i++) { const c = document.createElement('i'); c.style.left = Math.random() * 100 + '%'; c.style.background = cols[i % cols.length]; c.style.animationDelay = Math.random() * .6 + 's'; c.style.animationDuration = 1.8 + Math.random() * 1.4 + 's'; b.appendChild(c); }
  document.body.appendChild(b); setTimeout(() => b.remove(), 3800);
}

/* ---------- beat preview ---------- */
function playBeat(L) {
  const b = L.beat.split(' ');
  b.forEach((x, i) => setTimeout(() => { if (Snd[x]) Snd[x](); const el = $$('.beatline i')[i]; if (el) { el.style.opacity = 1; setTimeout(() => el.style.opacity = '', 200); } }, i * 330));
}

/* ---------- settings & stats ---------- */
function applySettings() {
  Snd.on = Settings.snd; View.setPerf && View.ready && View.setPerf(Settings.perf);
  $$('#shSet label').forEach(l => l.querySelector('.tg').classList.toggle('on', !!Settings[l.dataset.k]));
}
function showStats() {
  const it = [[doneCount() + '/' + LEVELS.length, 'مراحل منجزة'], [starSum(), 'نجوم'], [Stats.perfect, 'مراحل بثلاث نجوم'], [Stats.dishes, 'أطباق قُدّمت'], [Stats.runs, 'مرّات التشغيل'], [Stats.bugs, 'أخطاء اكتشفتها'], [Stats.cards, 'تعديلات على البرامج'], [Stats.mine, 'تحدّيات صمّمتها']];
  $('#stList').innerHTML = it.map(([v, t]) => '<div><b>' + AR(v) + '</b><span>' + t + '</span></div>').join('');
  sheet('shStats');
}

/* ---------- wiring ---------- */
function wire() {
  document.addEventListener('click', e => {
    const g = e.target.closest('[data-go]'); if (g) { Snd.tap(); show(g.dataset.go); }
    if (e.target.closest('[data-close]')) { Snd.tap(); closeSheets(); }
    if (e.target.classList.contains('sheet') && e.target.id !== 'shLesson') { closeSheets(); }
  });
  $('#hCont').onclick = () => { Snd.tap(); Game.open(Home.nextL || LEVELS[0]); };
  $('#hMap').onclick = () => { Snd.tap(); show('map'); };
  $('#hGuide').onclick = $('#mGuide').onclick = () => { Snd.tap(); Guide.open(); };
  $('#hSecret').onclick = () => { Snd.tap(); Secret.open(); };
  $('#secClose').onclick = () => { Snd.tap(); sheet('shSecret', false); };
  $('#hMaker').onclick = () => { Snd.tap(); Maker.open(); };
  $('#hSet').onclick = () => { Snd.tap(); applySettings(); sheet('shSet'); };
  $('#hStats').onclick = () => { Snd.tap(); showStats(); };
  $('#chaps').onclick = e => { const b = e.target.closest('.lv'); if (!b) return; Snd.tap(); Game.open(LV[b.dataset.id]); };
  $('#pBack').onclick = () => { Snd.tap(); Game.stopRun(); if (Game.L && Game.L.custom) Maker.open(); else show('map'); };
  $('#pLesson').onclick = () => { Snd.tap(); showLesson(Game.L.ch); };
  $('#pHint').onclick = () => { Snd.tap(); showHints(); };
  $('#pUndo').onclick = () => { if (Ed.undo()) Snd.remove(); else toast('لا شيء للتراجع عنه'); };
  $('#hMore').onclick = () => { const L = Game.L; Prog.hint[L.id] = Math.min(L.hints.length, (Prog.hint[L.id] || 1) + 1); saveAll(); Snd.tap(); showHints(); };
  $('#hSol').onclick = () => { const L = Game.L; if (!Prog.sol[L.id] && !confirm('عرض الحل يجعل نتيجة هذه المرحلة نجمة واحدة. متأكّد؟')) return; Prog.sol[L.id] = 1; Prog.hint[L.id] = 3; saveAll(); showHints(); };
  $('#bRun').onclick = () => Game.run();
  $('#bStep').onclick = () => { Snd.tap(); Game.step(); };
  $('#bReset').onclick = () => { Snd.tap(); Game.stopRun(); };
  $('#spd').onclick = e => { const b = e.target.closest('button'); if (!b) return; Game.speed = +b.dataset.s; Settings.speed = Game.speed; saveAll(); $$('#spd button').forEach(x => x.classList.toggle('on', x === b)); Snd.tap(); };
  $$('#spd button').forEach(x => x.classList.toggle('on', +x.dataset.s === Game.speed));
  $('#tabs').onclick = e => { const b = e.target.closest('button'); if (!b) return; Snd.tap(); Ed.setTab(b.dataset.k, +b.dataset.i); };
  $('#shifts').onclick = e => { const b = e.target.closest('button'); if (!b) return; Game.setShift(+b.dataset.i); };
  $('#hud').addEventListener('click', e => { if (e.target.closest('#bPlayBeat')) playBeat(Game.L); });
  $('#wNext').onclick = () => { Snd.tap(); sheet('shWin', false); if (Game.finalWin) { Game.finalWin = false; Secret.open(true); return; } if (Game.nextL) Game.open(Game.nextL); else if (Game.L.custom) Maker.open(); else show('map'); };
  $('#wAgain').onclick = () => { Snd.tap(); sheet('shWin', false); Game.reset(); };
  $('#fFix').onclick = () => { Snd.tap(); sheet('shFail', false); };
  $('#cNext').onclick = () => Tutor.next();
  $('#cSkip').onclick = () => Tutor.end();
  $$('#shSet label').forEach(l => l.onclick = () => { const k = l.dataset.k; Settings[k] = !Settings[k]; saveAll(); applySettings(); Snd.tap(); if (k === 'story' && Game.L) $('#story').classList.toggle('hide2', !Settings.story); });
  $('#sReset').onclick = () => { if (!confirm('مسح كل التقدّم والنجوم والبرامج المحفوظة؟')) return; ['prog', 'stats', 'progs', 'tut.a1'].forEach(k => store.del(k)); location.reload(); };
  window.addEventListener('keydown', e => { if (curScreen !== 'play') return; if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); Ed.undo(); } if (e.key === 'Enter' && !e.target.closest('input')) Game.run(); });
  Drag.init();
}

function boot() {
  wire(); applySettings();
  const hash = location.hash;
  const done = () => { $('#boot').classList.add('off'); };
  if (/[#&]k=/.test(hash)) { Maker.fromHash(hash); }
  else show('home');
  setTimeout(done, 250);
  if (!store.get('seenGuide') && !/[#&]k=/.test(hash)) setTimeout(() => { if (curScreen === 'home') Guide.open(); }, 1400);
  window.addEventListener('hashchange', () => { if (/[#&]k=/.test(location.hash)) { Game.stopRun && Game.running && Game.stopRun(); Maker.fromHash(location.hash); } });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('/sw.js').catch(() => {});

// قاعدة «بلا تمرير»: إذا طال البرنامج نكثّف بطاقاته (بلا zoom حتى يبقى السحب دقيقاً) حتى يتسع كله في مكانه
(() => {
  const pg = document.getElementById('prog'); if (!pg) return;
  let busy = false;
  const fitProg = () => {
    if (busy) return; busy = true;
    const play = document.getElementById('play'), root = pg.querySelector('.list');
    pg.classList.remove('d1', 'd2', 'fl'); play.classList.remove('ns', 'p1', 'st', 'rot');
    if (root) { root.style.transform = ''; root.style.width = ''; }
    const over = () => pg.clientHeight > 40 && pg.scrollHeight > pg.clientHeight + 2;
    const steps = [[pg, 'd1'], [pg, 'fl'], [pg, 'd2'], [play, 'ns'], [play, 'p1']].concat([[play, 'st']]);
    for (const [el, c] of steps) { if (!over()) break; el.classList.add(c); }
    // آخر حل: تصغير البرنامج كله ليتسع (لا يقل عن 60٪)
    if (over() && root) { const k = Math.max(.6, (pg.clientHeight - 8) / pg.scrollHeight); root.style.width = (100 / k) + '%'; root.style.transformOrigin = 'top right'; root.style.transform = 'scale(' + k.toFixed(3) + ')';
      const k2 = Math.max(.6, (pg.clientHeight - 8) / (root.getBoundingClientRect().height + 16)); if (k2 < k) { root.style.width = (100 / k2) + '%'; root.style.transform = 'scale(' + k2.toFixed(3) + ')'; } }
    // بالعرض على شاشة قصيرة: إن بقي البرنامج أطول من المكان نطلب تدوير الجهاز بدل التمرير
    if (over() && root && root.getBoundingClientRect().height > pg.clientHeight + 2 && innerWidth > innerHeight) play.classList.add('rot');
    pg.scrollTop = 0;
    requestAnimationFrame(() => { busy = false; });
  };
  new MutationObserver(() => requestAnimationFrame(fitProg)).observe(pg, { childList: true, subtree: true });
  addEventListener('resize', () => setTimeout(fitProg, 80));
  const sto = document.getElementById('story'); if (sto) sto.addEventListener('click', () => { if (document.getElementById('play').classList.contains('ns')) sto.classList.toggle('open'); });
})();
  if (/[?&]dbg=1/.test(location.search)) Object.assign(window, { Game, View, Ed, KE, FOOD, LEVELS, LV, CHAPTERS, prepLevel, Prog, Stats, Settings, Tutor, Maker, Unplug, show, store, closeSheets, Cards, Drag, showLesson, showHints, Guide, Home, Hud, Secret });
}
