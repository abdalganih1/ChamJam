/* =====================================================================
   «مطبخ الروبوت» — challenge maker. Build a kitchen (cooks, order line,
   shifts, which control cards exist, card limit), solve it yourself to
   prove it can be done (your solution sets the star targets), then send
   it as a link / QR. Whatever a friend opens lands straight in the
   kitchen. The whole level lives in the link (#k=…), no server needed.
   ===================================================================== */
const Maker = (function () {
  const MENU = ['cheese_sw', 'ct_sw', 'green_sw', 'red_sw', 'layers', 'falafel_sw', 'chicken_sw', 'fl_wrap', 'ck_wrap', 'wrap_sauce', 'salad', 'mini_salad', 'salad_hot',
    'chef_salad', 'falafel_salad', 'rainbow', 'fries', 'fries_big', 'sauce_fries', 'fried_egg', 'sauce_egg', 'sauce_bread', 'manakish', 'cheese_pie', 'pizza', 'combo', 'falafel_plate'];
  const MAXQ = 8, MAXS = 3, MAXING = 10;
  const PRESETS = [
    { n: 'حفلة الساندويشات', o: { r: 1, s: [['cheese_sw', 'cheese_sw', 'cheese_sw', 'cheese_sw', 'cheese_sw', 'cheese_sw']], k: 'r', m: 7 } },
    { n: 'نباتي أم لا؟', o: { r: 1, s: [['fl_wrap', 'ck_wrap', 'ck_wrap', 'fl_wrap'], ['ck_wrap', 'fl_wrap', 'fl_wrap']], k: 'rc' } },
    { n: 'مطبخ الفريق', o: { r: 2, s: [['fries', 'cheese_sw', 'fries', 'cheese_sw']], k: 'r' } },
    { n: 'كلمة الشيف', o: { r: 1, s: [['salad', 'salad', 'mini_salad', 'salad']], k: 'f', f: 'سلطة' } },
  ];
  const enc = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  function dec(t) { t = t.replace(/-/g, '+').replace(/_/g, '/'); while (t.length % 4) t += '='; return JSON.parse(decodeURIComponent(escape(atob(t)))); }
  const clean = s => String(s || '').replace(/[<>&"]/g, '').trim().slice(0, 28);
  const esc = s => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' })[c]);
  function valid(o) {
    if (!o || typeof o !== 'object') return null;
    const r = o.r === 2 ? 2 : 1;
    const s = (Array.isArray(o.s) ? o.s : []).slice(0, MAXS).map(a => (Array.isArray(a) ? a : []).filter(id => MENU.indexOf(id) >= 0).slice(0, MAXQ)).filter(a => a.length);
    if (!s.length) return null;
    return { v: 1, n: clean(o.n) || 'تحدّي المطبخ', r, s, k: String(o.k || '').replace(/[^rcf]/g, ''), f: clean(o.f) || 'وصفتي', m: Math.max(0, Math.min(60, +o.m || 0)), c: Math.max(0, +o.c || 0), t: Math.max(0, +o.t || 0) };
  }
  const allOrders = o => [].concat(...o.s);
  function ingsOf(o) { const s = new Set(); allOrders(o).forEach(id => FOOD.D[id].want.items.forEach(it => s.add(it.i))); return [...s]; }
  function condsFor(o) {
    const ids = allOrders(o), ds = ids.map(id => FOOD.D[id]), out = ['orders', '!orders'];
    ['veg', 'spicy', 'big'].forEach(f => { const n = ds.filter(d => d[f]).length; if (n && n < ds.length) out.push(f, '!' + f); });
    const uniq = [...new Set(ids)]; if (uniq.length > 1) uniq.slice(0, 4).forEach(id => out.push('is.' + id));
    if (o.r > 1) out.push('shelf', 'held');
    return out;
  }
  function level(o) {
    const tools = new Set(['p', 's']), k = o.k;
    allOrders(o).forEach(id => FOOD.D[id].want.items.forEach(it => { tools.add('t.' + it.i); for (const a of 'wcfb') if (it[a]) tools.add(a); }));
    if (o.r > 1) { tools.add('ps'); tools.add('rv'); }
    if (k.indexOf('r') >= 0) tools.add('rep');
    const conds = k.indexOf('c') >= 0 ? condsFor(o) : [];
    if (conds.length) { tools.add('if'); tools.add('while'); }
    if (k.indexOf('f') >= 0) tools.add('F0');
    const n = allOrders(o).length;
    return {
      id: 'custom', ch: 'custom', n: o.n, custom: { tools: [...tools] }, robots: o.r,
      shifts: o.s.map((a, i) => ({ orders: a.slice(), label: o.s.length > 1 ? 'وردية ' + AR(i + 1) : '' })),
      conds, fnames: k.indexOf('f') >= 0 ? [o.f] : [], max: o.m || 0, parC: o.c || 0, parT: o.t || 0, maxT: Math.max(400, n * 70),
      story: 'تحدٍّ «' + o.n + '»: ' + AR(n) + ' ' + (n > 10 ? 'طلباً' : n > 2 ? 'طلبات' : 'طلب') + (o.s.length > 1 ? ' في ' + AR(o.s.length) + ' ورديات مختلفة — برنامج واحد يجب أن ينجح فيها كلها' : '') + (o.r > 1 ? '، وروبوتان يتعاونان' : '') + (o.m ? '، وعندك ' + AR(o.m) + ' بطاقة فقط!' : '.'),
      learn: o.c ? 'حلّ المصمّم: ' + AR(o.c) + ' بطاقة و' + AR(o.t) + ' ثانية. هل تستطيع التفوّق عليه؟' : 'صمّمتَ تحدّياً وحللته! أرسله الآن لصديق.',
    };
  }

  /* ---------- storage ---------- */
  let mine = store.get('mine', []), friends = store.get('friends', []);
  let D = store.get('draft', null) || { n: '', r: 1, s: [[]], k: 'r', f: 'وصفتي', m: 0 }, si = 0, editId = store.get('draftId', null), just = null;
  const saveM = () => { store.set('mine', mine); store.set('friends', friends); store.set('draft', D); store.set('draftId', editId); };

  /* ---------- UI ---------- */
  function tgl(key, ico, col, t, sub) {
    return '<div class="tgl' + (D.k.indexOf(key) >= 0 ? ' on' : '') + '" data-t="' + key + '" style="--cc:' + col + '"><span class="aic">' + svgUse(ico) + '</span><span>' + t + '<small>' + sub + '</small></span><i></i></div>';
  }
  function render() {
    const ings = ingsOf(D), nOrd = allOrders(D).length;
    let h = '<div class="sec"><h3>' + svgUse('a-fn', 'ico') + (editId ? 'عدّل التحدّي' : 'تحدٍّ جديد') + '</h3>';
    h += '<p>ابنِ مطبخاً بطلباته وقيوده، ثم حلّه بنفسك وأرسله لصديق. أفكار سريعة:</p><div class="chips" style="justify-content:flex-start;margin-top:8px">' + PRESETS.map((p, i) => '<button class="chip" data-pre="' + i + '">' + p.n + '</button>').join('') + '</div>';
    h += '<label class="field">اسم التحدّي<input id="mkName" maxlength="28" placeholder="مثلاً: مطعم أحمد" value="' + esc(D.n) + '"></label>';
    h += '<h4>الطهاة</h4><div class="seg" id="mkR"><button data-r="1" class="' + (D.r === 1 ? 'on' : '') + '">روبوت واحد</button><button data-r="2" class="' + (D.r === 2 ? 'on' : '') + '">روبوتان + رفّ</button></div>';
    h += '<h4>الطلبات<small>اضغط طبقاً لإضافته، والتذكرة لحذفها</small></h4>';
    h += '<div class="seg" id="mkS">' + D.s.map((a, i) => '<button data-s="' + i + '" class="' + (i === si ? 'on' : '') + '">وردية ' + AR(i + 1) + ' (' + AR(a.length) + ')</button>').join('') + (D.s.length < MAXS ? '<button data-s="+">+ وردية</button>' : '') + '</div>';
    if (D.s.length > 1) h += '<p style="font-size:12.5px;color:var(--mute);margin-top:6px">عدّة ورديات = طوابير مختلفة لبرنامج واحد. ممتاز لتعليم الشروط والتكرار «طالما». <button class="chip" id="mkDelS" style="display:inline-flex">احذف هذه الوردية</button></p>';
    const q = D.s[si] || [];
    h += '<div class="qline" id="mkQ">' + (q.length ? q.map((id, i) => { const d = FOOD.D[id]; return '<div class="tk" data-q="' + i + '"><span class="n">' + AR(i + 1) + '</span>' + dishArt(d.want, 14) + '<span class="nm">' + d.n + '</span></div>'; }).join('') : '<span class="ph">الطابور فارغ — اختر أطباقاً من القائمة</span>') + '</div>';
    h += '<div class="dishes" id="mkD">' + MENU.map(id => { const d = FOOD.D[id]; return '<button data-d="' + id + '" class="' + (q.length >= MAXQ ? 'off' : '') + '">' + dishArt(d.want, 14) + '<span class="dn">' + d.n + '</span></button>'; }).join('') + '</div>';
    if (ings.length > MAXING) h += '<div class="mk-warn">المخزن يتّسع لـ' + AR(MAXING) + ' مكوّنات فقط، وطلباتك تحتاج ' + AR(ings.length) + '. احذف بعض الأطباق.</div>';
    h += '<h4>بطاقات التحكّم</h4>' +
      tgl('r', 'a-rep', 'var(--k-rep)', 'كرّر', 'لتكرار الخطوات بدل نسخها') +
      tgl('c', 'a-if', 'var(--k-if)', 'إذا / طالما', 'شروط مثل «الطلب نباتي» و«هناك طلبات»') +
      tgl('f', 'a-fn', 'var(--k-fn)', 'وصفة', 'كلمة جديدة يعلّمها اللاعب للروبوت');
    if (D.k.indexOf('f') >= 0) h += '<label class="field">اسم الوصفة<input id="mkF" maxlength="16" value="' + esc(D.f) + '"></label>';
    h += '<h4>حدّ البطاقات<small>٠ = بلا حدّ</small></h4><div class="stepper"><button data-m="-">−</button><b id="mkM">' + (D.m ? AR(D.m) : 'بلا حدّ') + '</b><button data-m="+">+</button></div>';
    h += '<div class="acts" style="margin-top:14px"><button class="btn tomato big" id="mkTest" style="flex:1"' + (nOrd && ings.length <= MAXING ? '' : ' disabled') + '>' + svgUse('i-play', 'ic') + '<span>جرّب وحلّه<small>حلّك يثبت أنه ممكن ويحدّد هدف النجوم</small></span></button></div>';
    if (editId || nOrd) h += '<div class="acts"><button class="btn" id="mkNew">' + svgUse('i-plus', 'ico') + 'ابدأ من جديد</button></div>';
    h += '</div>';
    // my challenges
    h += '<div class="sec"><h3>' + svgUse('i-book', 'ico') + 'تحدّياتي</h3>';
    if (!mine.length) h += '<p>لم تحفظ تحدّيات بعد. كل تحدٍّ تحلّه يُحفظ هنا تلقائياً.</p>';
    mine.forEach((m, i) => {
      const o = m.o, n = allOrders(o).length;
      h += '<div class="mylv"><span style="flex:1"><b>' + esc(o.n) + '</b><small>' + AR(n) + ' طلب · ' + (o.r > 1 ? 'روبوتان' : 'روبوت') + (o.s.length > 1 ? ' · ' + AR(o.s.length) + ' ورديات' : '') + ' · ' + (o.c ? '✓ محلول: ' + AR(o.c) + ' بطاقة' : 'لم يُحلّ بعد') + '</small></span>' +
        '<button class="ibtn" data-my="play" data-i="' + i + '" aria-label="العب"><svg class="ico"><use href="#i-play"/></svg></button>' +
        (o.c ? '<button class="ibtn" data-my="share" data-i="' + i + '" aria-label="أرسل" style="color:var(--tomato)"><svg class="ico"><use href="#i-share"/></svg></button>' : '') +
        '<button class="ibtn" data-my="edit" data-i="' + i + '" aria-label="عدّل"><svg class="ico"><use href="#a-fn"/></svg></button>' +
        '<button class="ibtn" data-my="del" data-i="' + i + '" aria-label="احذف"><svg class="ico"><use href="#i-trash"/></svg></button></div>';
    });
    h += '</div>';
    if (friends.length) {
      h += '<div class="sec"><h3>' + svgUse('i-share', 'ico') + 'تحدّيات وصلتك</h3>';
      friends.forEach((f, i) => {
        h += '<div class="mylv"><span style="flex:1"><b>' + esc(f.n) + '</b><span class="st">' + [1, 2, 3].map(j => svgUse(j <= (f.stars || 0) ? 'i-star' : 'i-star0')).join('') + '</span></span>' +
          '<button class="ibtn" data-fr="play" data-i="' + i + '" aria-label="العب"><svg class="ico"><use href="#i-play"/></svg></button><button class="ibtn" data-fr="del" data-i="' + i + '" aria-label="احذف"><svg class="ico"><use href="#i-trash"/></svg></button></div>';
      });
      h += '</div>';
    }
    $('#makerBody').innerHTML = h;
  }

  function play(o, opts) {
    const L = level(o);
    L.onWin = (progs, fns, all) => {
      const c = KE.countAll(progs, fns), t = all.ticks;
      if (opts.mine != null) {
        const m = mine.find(x => x.id === opts.mine); if (!m) return;
        const first = !m.o.c;
        if (!m.o.c || c < m.o.c || (c === m.o.c && t < m.o.t)) { m.o.c = c; m.o.t = t; }
        if (first) Stats.mine++;
        saveAll(); saveM(); just = m.id;
      } else if (opts.friend != null) {
        const f = friends.find(x => x.code === opts.friend); if (!f) return;
        const st = 1 + (!o.c || c <= o.c ? 1 : 0) + (!o.t || t <= o.t ? 1 : 0);
        f.stars = Math.max(f.stars || 0, st); saveM();
      }
    };
    Game.open(L);
  }
  function commitDraft() {
    const o = valid(Object.assign({}, D, { c: 0, t: 0 })); if (!o) return null;
    if (!D.n.trim()) o.n = 'تحدّي ' + AR(mine.length + 1);
    let m = editId ? mine.find(x => x.id === editId) : null;
    if (m) m.o = o; else { m = { id: 'm' + Date.now().toString(36), o }; mine.unshift(m); editId = m.id; }
    saveM(); return m;
  }
  function share(m) {
    const o = m.o, code = enc({ n: o.n, r: o.r, s: o.s, k: o.k, f: o.k.indexOf('f') >= 0 ? o.f : undefined, m: o.m || undefined, c: o.c, t: o.t });
    const url = location.href.split('#')[0].split('?')[0] + '#k=' + code;
    $('#shLink').textContent = url; $('#qr').innerHTML = '<span style="color:var(--dim)">…</span>';
    renderQR($('#qr'), url).catch(() => { $('#qr').innerHTML = '<span style="color:var(--mute);font-size:13px;text-align:center">تعذّر رسم الرمز — انسخ الرابط</span>'; });
    $('#shCopy').onclick = () => { copy(url); };
    $('#shSend').onclick = () => {
      Snd.tap();
      if (navigator.share) navigator.share({ title: 'مطبخ الروبوت', text: 'تحدّاك صديقك في «مطبخ الروبوت»: ' + o.n + ' — هل تبرمج الروبوت أفضل منه؟', url }).catch(() => {});
      else copy(url);
    };
    sheet('shShare');
  }
  function copy(t) {
    const ok = () => { toast('نُسخ الرابط ✓', 'good'); Snd.happy(); };
    if (navigator.clipboard) navigator.clipboard.writeText(t).then(ok, () => fallback()); else fallback();
    function fallback() { const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); ok(); } catch (e) { toast('انسخ الرابط يدوياً'); } a.remove(); }
  }

  function wire() {
    const body = $('#makerBody');
    body.addEventListener('input', e => {
      if (e.target.id === 'mkName') { D.n = e.target.value; saveM(); }
      if (e.target.id === 'mkF') { D.f = e.target.value; saveM(); }
    });
    body.addEventListener('click', e => {
      const b = e.target.closest('button,.tgl,.tk'); if (!b) return;
      if (b.dataset.pre != null) { const p = PRESETS[+b.dataset.pre]; D = JSON.parse(JSON.stringify(Object.assign({ n: p.n, f: 'وصفتي', m: 0 }, p.o))); si = 0; editId = null; Snd.place(); saveM(); render(); return; }
      if (b.dataset.r) { D.r = +b.dataset.r; Snd.tap(); saveM(); render(); return; }
      if (b.dataset.s != null) { if (b.dataset.s === '+') { D.s.push([]); si = D.s.length - 1; } else si = +b.dataset.s; Snd.tap(); saveM(); render(); return; }
      if (b.id === 'mkDelS') { D.s.splice(si, 1); si = Math.max(0, si - 1); Snd.remove(); saveM(); render(); return; }
      if (b.dataset.d) { const q = D.s[si]; if (q.length >= MAXQ) { toast('ثمانية طلبات كحدّ أقصى في الوردية'); return; } q.push(b.dataset.d); Snd.place(); saveM(); render(); return; }
      if (b.dataset.q != null) { D.s[si].splice(+b.dataset.q, 1); Snd.remove(); saveM(); render(); return; }
      if (b.dataset.t) { const k = b.dataset.t; D.k = D.k.indexOf(k) >= 0 ? D.k.replace(k, '') : D.k + k; Snd.tap(); saveM(); render(); return; }
      if (b.dataset.m) { D.m = b.dataset.m === '+' ? Math.min(60, (D.m || 3) + 1) : D.m <= 4 ? 0 : D.m - 1; Snd.tap(); saveM(); $('#mkM').textContent = D.m ? AR(D.m) : 'بلا حدّ'; return; }
      if (b.id === 'mkTest') { const m = commitDraft(); if (!m) { toast('أضف طلباً واحداً على الأقل', 'bad'); return; } Snd.run(); play(m.o, { mine: m.id }); return; }
      if (b.id === 'mkNew') { D = { n: '', r: 1, s: [[]], k: 'r', f: 'وصفتي', m: 0 }; si = 0; editId = null; Snd.tap(); saveM(); render(); body.parentNode.scrollTop = 0; return; }
      if (b.dataset.my) {
        const m = mine[+b.dataset.i]; if (!m) return; Snd.tap();
        if (b.dataset.my === 'play') play(m.o, { mine: m.id });
        else if (b.dataset.my === 'share') share(m);
        else if (b.dataset.my === 'edit') { D = JSON.parse(JSON.stringify(m.o)); delete D.c; delete D.t; D.s = D.s.length ? D.s : [[]]; si = 0; editId = m.id; saveM(); render(); $('#maker .scroll').scrollTop = 0; }
        else if (b.dataset.my === 'del') { if (!confirm('حذف «' + m.o.n + '»؟')) return; mine.splice(+b.dataset.i, 1); if (editId === m.id) editId = null; saveM(); render(); }
        return;
      }
      if (b.dataset.fr) {
        const f = friends[+b.dataset.i]; if (!f) return; Snd.tap();
        if (b.dataset.fr === 'play') { const o = valid(dec(f.code)); if (o) play(o, { friend: f.code }); }
        else { friends.splice(+b.dataset.i, 1); saveM(); render(); }
      }
    });
  }

  return {
    open() {
      show('maker'); if (!this.w) { wire(); this.w = 1; } render();
      if (just) { const m = mine.find(x => x.id === just); just = null; if (m && m.o.c) setTimeout(() => { toast('حللتَ تحدّيك! أرسله الآن لصديق 🎉', 'good'); share(m); }, 300); }
    },
    fromHash(hash) {
      const mm = /[#&]k=([A-Za-z0-9_-]+)/.exec(hash); let o = null;
      try { o = mm && valid(dec(mm[1])); } catch (e) { o = null; }
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
      if (!o) { show('home'); setTimeout(() => toast('الرابط غير صالح أو ناقص', 'bad'), 400); return; }
      const code = mm[1];
      if (!friends.find(f => f.code === code)) { friends.unshift({ code, n: o.n, stars: 0, at: Date.now() }); friends = friends.slice(0, 30); saveM(); }
      play(o, { friend: code });
      setTimeout(() => toast('تحدٍّ من صديق: «' + esc(o.n) + '» — قدّم كل الطلبات!', 'good', true), 900);
    },
    level, enc, dec, valid, condsFor, MENU,
  };
})();

/* QR as crisp SVG (qrcode-generator from cdnjs, loaded on demand) */
let qrLib;
function loadScript(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }
async function renderQR(el, text) {
  if (!qrLib) { await loadScript('https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js'); qrLib = window.qrcode; }
  const q = qrLib(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(); let d = '';
  const finder = (r, c) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c) && !finder(r, c)) d += 'M' + (c + .1) + ' ' + (r + .1) + 'h.8v.8h-.8z';
  const eye = (x, y) => '<rect x="' + (x + .5) + '" y="' + (y + .5) + '" width="6" height="6" rx="1.4" fill="none" stroke="#3b2416" stroke-width="1"/><rect x="' + (x + 2) + '" y="' + (y + 2) + '" width="3" height="3" rx=".6" fill="#ff5a3c"/>';
  el.innerHTML = '<svg viewBox="-1 -1 ' + (n + 2) + ' ' + (n + 2) + '" xmlns="http://www.w3.org/2000/svg"><path d="' + d + '" fill="#3b2416"/>' + eye(0, 0) + eye(n - 7, 0) + eye(0, n - 7) + '</svg>';
}
