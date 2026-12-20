// ===== UI helpers: modals, sheets, widgets, notebook, guide =====
const $ = id => document.getElementById(id);
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
const UI = {
  toastT: 0,
  toast(msg, kind, ms) {
    const t = $('toast'); t.textContent = msg; t.className = 'on ' + (kind || '');
    clearTimeout(this.toastT); this.toastT = setTimeout(() => t.className = '', Math.min(ms || 1800, 2200));
  },
  open(id) { $(id).classList.add('on'); },
  close(id) { $(id).classList.remove('on'); },
  modal(id, html) { const m = $(id), c = m.querySelector('.card'); c.innerHTML = html; m.classList.add('on'); UI.fit(c); return c; },
  fit(c) { /* the card always fits the screen: shrink instead of scrolling */ c.style.zoom = ''; c.style.maxHeight = 'none'; c.style.overflow = 'visible';
    requestAnimationFrame(() => { const h = c.scrollHeight, a = innerHeight - 12; if (h > a) c.style.zoom = Math.max(0.45, a / h); }); },
  anyOpen() { return !!document.querySelector('.modal.on, .sheet.on'); }
};
document.addEventListener('click', e => { const c = e.target.closest('[data-close]'); if (c) { SND.tap(); UI.close(c.dataset.close); } });
document.querySelectorAll('.sheet').forEach(s => s.addEventListener('click', e => { if (e.target === s) UI.close(s.id); }));

// ---------- lesson widgets
const Widget = {
  mount(el, spec) {
    if (!spec) { el.remove(); return; }
    const f = this[spec.t]; if (f) f.call(this, el, spec); else el.remove();
  },
  bit(el) {
    let v = 0;
    const draw = () => { el.innerHTML = `<div class="wrow"><button class="wsw ${v ? 'on' : ''}" id="wA">${v}<small>مفتاح</small></button><svg width="70" height="20"><path d="M0 10H70" stroke="${v ? '#faaa41' : '#2b3858'}" stroke-width="4" stroke-linecap="round"/></svg><div class="wlamp ${v ? 'on' : ''}">${v}</div></div><div class="wnote">المس المفتاح: ${v ? 'تسري الكهرباء = <b class="on1">١</b>' : 'لا كهرباء = <b class="on0">٠</b>'}</div>`; el.querySelector('#wA').onclick = () => { v ^= 1; v ? SND.on1() : SND.off0(); draw(); }; };
    draw();
  },
  gate(el, spec) {
    const t = spec.g, p = BL.P[t], n = p.ins.length; const iv = new Array(n).fill(0);
    const draw = () => {
      const out = p.f(iv, { st: 0 })[0];
      const rows = BL.combos({ ins: iv.map((_, i) => ({ id: 'i' + i })) });
      const cur = rows.findIndex(r => r.every((x, i) => x === iv[i]));
      el.innerHTML = `<div class="wrow"><div style="display:flex;flex-direction:column;gap:8px">${iv.map((x, i) => `<button class="wsw ${x ? 'on' : ''}" data-i="${i}">${x}<small>${n > 1 ? (i ? 'ب' : 'أ') : 'الدخل'}</small></button>`).join('')}</div>${gateWidgetSVG(t, iv, out)}<div class="wlamp ${out ? 'on' : ''}">${out}</div></div>
      <table class="wtt"><tr>${iv.map((_, i) => `<th>${n > 1 ? (i ? 'ب' : 'أ') : 'دخل'}</th>`).join('')}<th>خرج</th></tr>${rows.map((r, k) => `<tr class="${k === cur ? 'cur' : ''}">${r.map(x => `<td>${x}</td>`).join('')}<td>${p.f(r, { st: 0 })[0]}</td></tr>`).join('')}</table>
      <div class="wnote">بوابة «${PNAME[t]}» <span class="mono">${t}</span> — المس المداخل وراقب الجدول</div>`;
      el.querySelectorAll('.wsw').forEach(b => b.onclick = () => { const i = +b.dataset.i; iv[i] ^= 1; iv[i] ? SND.on1() : SND.off0(); draw(); });
    };
    draw();
  },
  bin(el, spec) {
    const n = spec.n || 4, bits = new Array(n).fill(0);
    const draw = () => {
      const v = bits.reduce((s, b) => s * 2 + b, 0);
      el.innerHTML = `<div class="wbits">${bits.map((b, i) => `<div class="wbit"><small>${1 << (n - 1 - i)}</small><button class="wsw ${b ? 'on' : ''}" data-i="${i}">${b}</button></div>`).join('')}</div><div class="wrow"><span class="wnote">بالعشري:</span><span class="wnum">${v}</span></div><div class="wnote">كل مفتاح يساوي ضعف الذي على يمينه. اجمع قيم المفاتيح المضيئة.</div>`;
      el.querySelectorAll('.wsw').forEach(b => b.onclick = () => { const i = +b.dataset.i; bits[i] ^= 1; bits[i] ? SND.on1() : SND.off0(); draw(); });
    };
    draw();
  },
  seg(el) {
    let d = 0; const S = [[1, 1, 1, 1, 1, 1, 0], [0, 1, 1, 0, 0, 0, 0], [1, 1, 0, 1, 1, 0, 1], [1, 1, 1, 1, 0, 0, 1]];
    const P = { a: 'M14 6h32l-4 6H18z', b: 'M48 8l0 34-6-5V14z', c: 'M48 46l0 34-6-5V52z', d: 'M14 82h32l-4-6H18z', e: 'M12 46v34l6-5V52z', f: 'M12 8v34l6-5V14z', g: 'M16 44l3-3h22l3 3-3 3H19z' };
    const draw = () => {
      el.innerHTML = `<div class="wrow"><svg viewBox="0 0 60 88" width="90" height="132">${'abcdefg'.split('').map((k, i) => `<path d="${P[k]}" fill="${S[d][i] ? '#ff5a3c' : '#2a1418'}" style="filter:${S[d][i] ? 'drop-shadow(0 0 4px #ff5a3c)' : 'none'}"/>`).join('')}${'abcdefg'.split('').map(k => { const c = { a: [30, 4], b: [54, 26], c: [54, 64], d: [30, 88], e: [5, 64], f: [5, 26], g: [30, 40] }[k]; return `<text x="${c[0]}" y="${c[1] + 3}" font-size="7" fill="#a9a293" text-anchor="middle" font-family="monospace">${k}</text>`; }).join('')}</svg>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">${[0, 1, 2, 3].map(k => `<button class="wsw ${k === d ? 'on' : ''}" data-d="${k}">${k}<small>${k.toString(2).padStart(2, '0')}</small></button>`).join('')}</div></div><div class="wnote">اختر رقماً وراقب أي القطع تضيء.</div>`;
      el.querySelectorAll('.wsw').forEach(b => b.onclick = () => { d = +b.dataset.d; SND.on1(); draw(); });
    };
    draw();
  },
  sr(el) {
    let q = 0, s = 0, r = 0;
    const draw = () => {
      el.innerHTML = `<div class="wrow"><div style="display:flex;flex-direction:column;gap:8px"><button class="wsw ${s ? 'on' : ''}" id="wS">${s}<small>اضبط</small></button><button class="wsw ${r ? 'on' : ''}" id="wR">${r}<small>امسح</small></button></div>
      <svg viewBox="0 0 90 70" width="130" height="100"><path d="M10 15H30M10 55H30" stroke="#3a4a70" stroke-width="2"/><path d="M58 20H72V40L22 46V52M58 50H76V30L22 24V18" fill="none" stroke="${q ? '#eb7f73' : '#3a4a70'}" stroke-width="2"/>${[0, 1].map(k => `<path d="M24 ${8 + k * 40}Q34 ${18 + k * 40} 24 ${28 + k * 40}Q44 ${28 + k * 40} 54 ${18 + k * 40}Q44 ${8 + k * 40} 24 ${8 + k * 40}Z" fill="#182034" stroke="#90a1c9" stroke-width="2"/><circle cx="57" cy="${18 + k * 40}" r="3" fill="#182034" stroke="#90a1c9" stroke-width="2"/>`).join('')}</svg>
      <div class="wlamp ${q ? 'on' : ''}" style="${q ? 'background:radial-gradient(circle at 40% 35%,#f9f2e6,#eb7f73 55%,#c24133);box-shadow:0 0 30px rgba(235,127,115,.7);border-color:#f9f2e6' : ''}">${q}</div></div>
      <div class="wnote">اضغط «اضبط» ثم أطفئه: المصباح <b>يتذكّر</b>! «امسح» يمحو الذاكرة.</div>`;
      el.querySelector('#wS').onclick = () => { s ^= 1; if (s) { q = 1; r = 0; } SND.on1(); draw(); };
      el.querySelector('#wR').onclick = () => { r ^= 1; if (r) { q = 0; s = 0; } SND.off0(); draw(); };
    };
    draw();
  },
  clk(el) {
    let d = 0, q = 0, hist = [];
    const draw = () => {
      const w = hist.slice(-12);
      el.innerHTML = `<div class="wrow"><button class="wsw ${d ? 'on' : ''}" id="wD">${d}<small>D</small></button><button class="wsw" id="wC" style="border-color:#ef998f;color:#ecd7b2">⏱<small>نبضة</small></button><div class="wlamp ${q ? 'on' : ''}">${q}</div></div>
      <svg viewBox="0 0 240 40" width="240" height="40">${w.map((h, i) => `<path d="M${i * 20} 34V${h ? 8 : 34}H${i * 20 + 20}V34" fill="none" stroke="#ef998f" stroke-width="2"/>`).join('')}</svg>
      <div class="wnote">غيّر D كما تشاء: المصباح لا يتغيّر إلا لحظة «نبضة».</div>`;
      el.querySelector('#wD').onclick = () => { d ^= 1; SND.tap(); draw(); };
      el.querySelector('#wC').onclick = () => { q = d; hist.push(1, 0); SND.clock(); draw(); };
    };
    draw();
  },
  cpu(el) {
    el.innerHTML = `<svg viewBox="0 0 300 150" width="100%" style="max-width:340px"><defs><marker id="ar" viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0L6 3L0 6z" fill="#fcc782"/></marker></defs>
      ${[['PC', 10, 60, '#f2e4cc'], ['ROM', 70, 60, '#f2e4cc'], ['CTL', 140, 10, '#f2e4cc'], ['ALU', 140, 100, '#f2e4cc'], ['MUX', 200, 60, '#7dffb0'], ['ACC', 250, 30, '#ef998f'], ['OUT', 250, 100, '#ef998f']].map(([n, x, y, c]) => `<rect x="${x}" y="${y}" width="44" height="30" rx="6" fill="#121929" stroke="${c}" stroke-width="2"/><text x="${x + 22}" y="${y + 19}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-weight="800" font-size="11" fill="${c}">${n}</text>`).join('')}
      <g stroke="#fcc782" stroke-width="1.6" fill="none" marker-end="url(#ar)"><path d="M54 75H68"/><path d="M114 68L138 30"/><path d="M114 80L138 112"/><path d="M114 75H198"/><path d="M184 115H210V92"/><path d="M244 70L250 52"/><path d="M272 60V98"/><path d="M272 30V18H120V105H138"/></g></svg>
      <div class="wnote">كل نبضة ساعة = تعليمة واحدة. البرنامج يعدّ ١ ← ٣ ← ٧ ← ١٥ فتمتلئ أضواء المدينة.</div>`;
  }
};

// ---------- truth table rendering
function bitCell(v, w, cls) { return `<span class="b ${cls || ''} ${v ? 'on' : ''}">${v == null ? '?' : v}</span>`; }

// ---------- guide pages
const GUIDE = [
  { h: 'المدينة مظلمة!', p: 'كل مرحلة دارة كهربائية صغيرة تحلّها بالبوابات المنطقية. عندما تنجح يضيء مبنى جديد في المدينة. أكمل الأحياء الستة حتى تبني معالجاً يضيء المدينة كلها.', ill: 'city' },
  { h: 'المفاتيح والمصابيح', p: 'على يسار اللوحة المفاتيح (المداخل) وعلى يمينها المصابيح (المخارج). المس المفتاح ليتبدّل بين <b class="on1">١</b> و<b class="on0">٠</b>. المفتاح البنفسجي يحمل عدداً كاملاً: المسه واختر العدد.', ill: 'io' },
  { h: 'ضع البوابات', p: 'اسحب أي بوابة من الصندوق أسفل الشاشة إلى اللوحة، أو المسها فتوضع في مكان فارغ. اسحبها لتحرّكها، والمسها لتحديدها ثم احذفها 🗑.', ill: 'place' },
  { h: 'وصّل الأسلاك', p: 'اسحب من نقطة خروج (يمين القطعة) إلى نقطة دخول (يسار قطعة أخرى). المخرج الواحد يغذّي مداخل كثيرة، لكن كل مدخل يأخذ سلكاً واحداً. اسحب طرف سلك موجود لتغييره، أو المس السلك لحذفه.', ill: 'wire' },
  { h: 'جدول الحقيقة', p: 'يعرض كل الحالات التي يجب أن تنجح فيها دارتك. النقطة الخضراء = هذا السطر يعمل الآن. المس أي سطر لتجرّب تلك الحالة على اللوحة.', ill: 'table' },
  { h: 'تحقّق واجمع النجوم', p: 'اضغط «تحقّق» فتُختبر الدارة سطراً سطراً. ⭐⭐⭐ لمن يحلّها بأقل عدد من القطع. الاختراعات الجديدة تصير قطعاً جاهزة في صندوقك لتبني بها ما هو أكبر.', ill: 'stars' },
  { h: 'حرّك الكاميرا', p: 'حرّك وكبّر وصغّر اللوحة بإصبعين (أو بعجلة الفأرة). زر ⤢ يعيد العرض، و↶ يتراجع عن آخر خطوة، و💡 يعطيك تلميحاً.', ill: 'cam' }
];
function guideIll(k) {
  const g = (t, x, y, s) => `<g transform="translate(${x} ${y}) scale(${s || 1})">${partSVG(t).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>`;
  const wire = (d, on) => `<path d="${d}" fill="none" stroke="${on ? '#faaa41' : '#2b3858'}" stroke-width="3" stroke-linecap="round" ${on ? 'style="filter:drop-shadow(0 0 4px #faaa41)"' : ''}/>`;
  switch (k) {
    case 'city': return `<svg viewBox="0 0 320 170">${[[40, 80, 30, '#2b3b5f'], [80, 50, 60, '#ffcf4a'], [125, 70, 40, '#2b3b5f'], [160, 30, 80, '#faaa41'], [205, 60, 50, '#eb7f73'], [245, 85, 25, '#2b3b5f']].map(([x, y, h, c]) => `<rect x="${x}" y="${y}" width="32" height="${h + 40}" rx="3" fill="#1a243a" stroke="${c}" stroke-width="1.5"/>${c !== '#2b3b5f' ? [0, 1, 2, 3].map(i => `<rect x="${x + 6 + (i % 2) * 12}" y="${y + 8 + Math.floor(i / 2) * 14}" width="7" height="8" fill="${c}"/>`).join('') : ''}`).join('')}<ellipse cx="160" cy="152" rx="140" ry="10" fill="#faaa41" opacity=".15"/><circle cx="270" cy="30" r="14" fill="none" stroke="#faaa41" stroke-width="3"/></svg>`;
    case 'io': return `<svg viewBox="0 0 320 170">${g('IN', 20, 40, 1.4)}${g('IN', 20, 100, 1.4)}${g('OUT', 210, 70, 1.6)}<text x="55" y="38" fill="#faaa41" font-size="13" text-anchor="middle" font-family=CairoLocal>مفتاح = ١</text><text x="55" y="168" fill="#a9a293" font-size="13" text-anchor="middle" font-family=CairoLocal>مفتاح = ٠</text><text x="265" y="160" fill="#ffcf4a" font-size="13" text-anchor="middle" font-family=CairoLocal>مصباح</text></svg>`;
    case 'place': return `<svg viewBox="0 0 320 170"><rect x="10" y="120" width="300" height="44" rx="12" fill="rgba(255,255,255,.05)" stroke="rgba(164,178,211,.2)"/>${g('AND', 30, 122, .8)}${g('OR', 100, 122, .8)}${g('NOT', 170, 122, .8)}<path d="M200 130Q230 70 200 40" fill="none" stroke="#ffcf4a" stroke-width="2" stroke-dasharray="5 5"/>${g('NOT', 150, 10, 1.4)}<text x="270" y="30" font-size="28">👆</text></svg>`;
    case 'wire': return `<svg viewBox="0 0 320 170">${g('IN', 10, 60, 1.2)}${g('AND', 120, 50, 1.6)}${g('OUT', 240, 62, 1.2)}${wire('M82 89C110 89 100 76 126 76', true)}<circle cx="82" cy="89" r="6" fill="#faaa41"/><circle cx="126" cy="76" r="6" fill="none" stroke="#faaa41" stroke-width="2"/><text x="96" y="120" font-size="26">👆</text><text x="160" y="160" fill="#a9a293" font-size="12" text-anchor="middle" font-family=CairoLocal>من الخروج ← إلى الدخول</text></svg>`;
    case 'table': return `<svg viewBox="0 0 320 170" font-family="JetBrains Mono" font-size="15">${[[0, 0, 0, 1], [0, 1, 1, 1], [1, 0, 1, 0], [1, 1, 1, 0]].map((r, i) => `<rect x="40" y="${18 + i * 36}" width="240" height="30" rx="8" fill="${i === 1 ? 'rgba(250,170,65,.12)' : 'rgba(255,255,255,.04)'}"/><text x="80" y="${38 + i * 36}" fill="${r[0] ? '#faaa41' : '#736c5f'}">${r[0]}</text><text x="120" y="${38 + i * 36}" fill="${r[1] ? '#faaa41' : '#736c5f'}">${r[1]}</text><text x="190" y="${38 + i * 36}" fill="${r[2] ? '#ffcf4a' : '#736c5f'}">${r[2]}</text><circle cx="250" cy="${33 + i * 36}" r="6" fill="${r[3] ? '#6dff8e' : '#ff5d6c'}"/>`).join('')}</svg>`;
    case 'stars': return `<svg viewBox="0 0 320 170">${[0, 1, 2].map(i => `<path transform="translate(${70 + i * 70} ${i === 1 ? 30 : 50}) scale(${i === 1 ? 1.3 : 1})" d="M25 2l7 15 16 2-12 11 3 16-14-8-14 8 3-16L2 19l16-2z" fill="#ffcf4a" style="filter:drop-shadow(0 0 8px #ffcf4a)"/>`).join('')}<rect x="80" y="125" width="160" height="34" rx="12" fill="#faaa41"/><text x="160" y="148" text-anchor="middle" font-family=LalezarLocal font-size="16" fill="#101623">تحقّق ✓</text></svg>`;
    case 'cam': return `<svg viewBox="0 0 320 170"><rect x="60" y="30" width="200" height="110" rx="14" fill="#121928" stroke="#faaa41" stroke-opacity=".4"/><text x="120" y="100" font-size="34">🤏</text><text x="190" y="100" font-size="30">👆</text><path d="M200 112h40M232 104l8 8-8 8" stroke="#ffcf4a" stroke-width="2" fill="none"/></svg>`;
  }
  return '';
}

/* ===== after 5 s without a touch: a pulsing light on the next thing to do ===== */
const Nudge = (() => {
  let el = null, last = performance.now();
  const N = {
    reset() { last = performance.now(); N.hide(); },
    hide() { if (el) el.classList.remove('on'); },
    at(x, y) { if (!el) { el = document.createElement('div'); el.id = 'nudge'; document.body.appendChild(el); } el.style.left = x + 'px'; el.style.top = y + 'px'; el.classList.add('on'); },
    target() {
      const G = Game, L = G.L; if (!L || L.sandbox || L.prog) return null;
      // 1) a part the solution needs that is not on the board yet → its tile in the box
      const need = {}; BL.solCircuit(L).comps.forEach(g => { if (g.t !== 'IN' && g.t !== 'OUT') need[g.t] = (need[g.t] || 0) + 1; });
      const have = BL.countParts(G.C).n;
      for (const t in need) if ((have[t] || 0) < need[t]) { const tile = document.querySelector('#pal .pt[data-t="' + t + '"]'); if (tile && tile.offsetParent) { const r = tile.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; } }
      // 2) an input pin with no wire yet (gates first, then lamps)
      const cs = G.C.comps.filter(g => g.t !== 'IN').sort((a, b) => (a.t === 'OUT') - (b.t === 'OUT'));
      for (const g of cs) for (let i = 0; i < (g.ins || []).length; i++) if (!g.ins[i]) return Board.pinScreen(g, 'in', i);
      return null;
    }
  };
  ['pointerdown', 'keydown', 'wheel'].forEach(ev => addEventListener(ev, () => N.reset(), true));
  setInterval(() => {
    const G = typeof Game !== 'undefined' ? Game : null; if (!G || G.scr !== 'play' || !G.L || G.running || G.wonId === G.L.id || UI.anyOpen() || (window.Tutor && Tutor.on)) return N.hide();
    if (performance.now() - last < 5000) return N.hide();
    const p = N.target(); if (p) N.at(p.x, p.y); else N.hide();
  }, 300);
  return N;
})();
