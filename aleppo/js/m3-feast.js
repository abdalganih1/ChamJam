// المهمة 3: سفرة حلب الكبرى — بلا شرح نصي: كل شيء يُفهم من الصورة
// 1) قِدر الوصفة يطعم 4: املأ مقاعد الضيوف الـ30 بالقدور الكاملة والأنصاف بلا زيادة (تكبير الوصفة 30÷4)
// 2) مقياس الحموضة: الكرز لا يصل إلى خط الهدف، وكل نقطة دبس (20غ) تعادل 100غ كرز
// 3) عربة على محور: ضع الصواني الأربع حتى يستوي الميزان (الوزن × البعد)
{
  const G = Game, $ = G.$;
  const GUESTS = 30, BASE = 4;
  const ING = [
    { q: 600, c: '#7a3b22', ic: 'meat' }, { q: 400, c: '#a3142a', ic: 'cherry' },
    { q: 40, c: '#f1ead8', ic: 'sugar' }, { q: 8, c: '#c9822e', ic: 'spice' }
  ];
  const CHERRY_NEED = 3000, CHERRY_HAVE = 1800, DROP_G = 20, DROP_EQ = 100;
  const TRAYS = [{ w: 6, c: '#8e2a1a' }, { w: 4, c: '#7a4518' }, { w: 3, c: '#d9a650' }, { w: 2, c: '#b5301f' }];
  const POS = [-3, -2, -1, 1, 2, 3];
  let step = 0, timer = null, portions = [], drops = 0, placed = {}, selTray = 0, locked = false;

  // ---------- أيقونات ----------
  const person = (c = '#e9dcc1') => `<svg viewBox="0 0 20 24" width="13" height="16"><circle cx="10" cy="6" r="5" fill="${c}"/><path d="M1 24q0-11 9-11t9 11z" fill="${c}"/></svg>`;
  const ICON = {
    meat: c => `<svg viewBox="0 0 32 32" width="26" height="26"><ellipse cx="16" cy="17" rx="12" ry="9" fill="${c}"/><ellipse cx="13" cy="15" rx="4" ry="3" fill="#e8b9a0" opacity=".7"/><rect x="25" y="14" width="6" height="5" rx="2" fill="#efe6d4"/></svg>`,
    cherry: c => `<svg viewBox="0 0 32 32" width="26" height="26"><path d="M11 20Q14 6 22 3M21 20Q20 9 22 3" stroke="#3f6b2a" stroke-width="2" fill="none"/><circle cx="10" cy="22" r="7" fill="${c}"/><circle cx="21" cy="22" r="7" fill="${c}"/><circle cx="8" cy="20" r="2" fill="#fff" opacity=".5"/></svg>`,
    sugar: c => `<svg viewBox="0 0 32 32" width="26" height="26"><path d="M4 26l6-14h12l6 14z" fill="${c}"/><rect x="8" y="16" width="5" height="5" fill="#fff"/><rect x="16" y="19" width="5" height="5" fill="#fff"/></svg>`,
    spice: c => `<svg viewBox="0 0 32 32" width="26" height="26"><path d="M3 24q13-14 26 0z" fill="#8c5a34"/><path d="M6 22q10-10 20 0" fill="${c}"/><circle cx="12" cy="19" r="1.4" fill="#5a2a18"/><circle cx="18" cy="18" r="1.4" fill="#5a2a18"/></svg>`
  };
  const pot = (half) => `<svg viewBox="0 0 64 52" width="62" height="50"><path d="M6 18h52l-5 28q-1 4-5 4H16q-4 0-5-4z" fill="#b86b3a"/><path d="M6 18h52" stroke="#e5a06a" stroke-width="3"/>
    <rect x="1" y="20" width="7" height="4" rx="2" fill="#8a4c26"/><rect x="56" y="20" width="7" height="4" rx="2" fill="#8a4c26"/>
    <path d="M10 ${half ? 34 : 22}h44l-${half ? 2.4 : 1} ${half ? 12 : 24}H${half ? 12.4 : 11}z" fill="#5a2a18"/>${half ? '<path d="M10 34h44" stroke="#e9dcc1" stroke-width="1.5" stroke-dasharray="3 2"/>' : ''}
    <path d="M24 12q2-6 0-10M32 12q2-6 0-10M40 12q2-6 0-10" stroke="#e8e8f066" stroke-width="2" fill="none"/></svg>`;
  const bottle = `<svg viewBox="0 0 30 56" width="30" height="54"><rect x="11" y="2" width="8" height="12" rx="2" fill="#2a0810"/><path d="M8 16q0-3 7-3t7 3l3 8v26q0 4-4 4H9q-4 0-4-4V24z" fill="#5a0f1a"/><path d="M9 26h4v22H9z" fill="#ffffff22"/></svg>`;
  const weight = (w, c) => { const s = 30 + w * 5; return `<svg viewBox="0 0 64 64" width="${s}" height="${s}"><path d="M14 22h36l8 36H6z" fill="#3b3f4a"/><circle cx="32" cy="14" r="8" fill="none" stroke="#3b3f4a" stroke-width="5"/><ellipse cx="32" cy="40" rx="17" ry="10" fill="${c}"/><text x="32" y="46" text-anchor="middle" font-size="17" font-weight="800" fill="#fff" font-family="Tajawal">${w}</text></svg>`; };

  function stepsBar() {
    const ic = [pot(false), bottle, weight(4, '#d9a650')];
    return `<div class="fsteps">${ic.map((s, i) => `<span class="${i < step ? 'done' : i === step ? 'on' : ''}">${s}</span>`).join('<i></i>')}</div>`;
  }
  function shake(el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
  function penalty(el) { G.fail(); timer.add(-10); if (el) shake(el); }

  // ---------- 1) قدور الوصفة ومقاعد الضيوف ----------
  function stepA() {
    step = 0; portions = [];
    $('m3Body').innerHTML = `${stepsBar()}<div class="fpanel">
      <div class="seats" id="m3Seats">${Array.from({ length: GUESTS }, (_, i) => `<span class="seat" data-i="${i}">${person()}</span>`).join('')}</div>
      <div class="ings" id="m3Ings">${ING.map((g, i) => `<span class="ing">${ICON[g.ic](g.c)}<b id="m3n${i}">0</b></span>`).join('')}</div>
      <div class="ladles">
        <button class="ladle" id="m3Full" aria-label="قدر كامل">${pot(false)}<span class="ppl">${person().repeat(4)}</span></button>
        <button class="ladle" id="m3Half" aria-label="نصف قدر">${pot(true)}<span class="ppl">${person().repeat(2)}</span></button>
        <button class="undo" id="m3Undo" aria-label="تراجع">↶</button>
      </div></div>`;
    const add = n => {
      if (locked) return;
      const fed = portions.reduce((a, b) => a + b, 0);
      if (fed + n > GUESTS) { penalty($('m3Seats')); spill(); return; }
      portions.push(n); G.tone(n === 4 ? 520 : 440, .08); renderA();
    };
    $('m3Full').onclick = () => add(4);
    $('m3Half').onclick = () => add(2);
    $('m3Undo').onclick = () => { if (!locked && portions.length) { portions.pop(); renderA(); } };
    renderA();
  }
  function spill() { document.querySelectorAll('.seat').forEach(s => s.classList.add('spill')); setTimeout(() => document.querySelectorAll('.seat').forEach(s => s.classList.remove('spill')), 600); }
  function renderA() {
    const fed = portions.reduce((a, b) => a + b, 0), batches = fed / BASE;
    document.querySelectorAll('.seat').forEach((s, i) => s.classList.toggle('fed', i < fed));
    ING.forEach((g, i) => { $('m3n' + i).textContent = Math.round(g.q * batches); });
    if (window.THREE) Feast3D.setFill(fed / GUESTS);
    if (fed === GUESTS) {
      locked = true; G.ok(); G.state.code = String(ING[0].q * GUESTS / BASE); G.save();
      $('m3Ings').classList.add('win');
      setTimeout(() => { locked = false; stepB(); }, 1400);
    }
  }

  // ---------- 2) مقياس الحموضة ودبس الرمان ----------
  function stepB() {
    step = 1; drops = 0; if (window.THREE) Feast3D.setStep(1);
    const have = CHERRY_HAVE / CHERRY_NEED * 100, dropPct = DROP_EQ / CHERRY_NEED * 100;
    $('m3Body').innerHTML = `${stepsBar()}<div class="fpanel">
      <div class="sour">
        <div class="face" id="m3Face">😐</div>
        <div class="gauge" id="m3Gauge"><div class="gcherry" style="width:${have}%"></div><div class="gmol" id="m3Mol" style="left:${have}%;width:0"></div>
          <div class="gtarget"></div>${Array.from({ length: 14 }, (_, i) => `<i style="left:${have + (i + 1) * dropPct}%"></i>`).join('')}</div>
        <div class="gend">${ICON.cherry('#a3142a')}</div>
      </div>
      <div class="equiv"><span class="pill">${bottle}<b>${DROP_G}</b></span><span class="eq">=</span><span class="pill">${ICON.cherry('#a3142a')}<b>${DROP_EQ}</b></span></div>
      <div class="ladles">
        <span class="jar">${ICON.cherry('#a3142a')}<b>${CHERRY_HAVE}</b></span>
        <button class="ladle drop" id="m3Drop" aria-label="نقطة دبس رمان">${bottle}<b id="m3Mg">0</b></button>
        <button class="undo" id="m3Undo" aria-label="تراجع">↶</button>
      </div></div>`;
    $('m3Drop').onclick = () => { if (locked) return; drops++; G.tone(300 + drops * 25, .07); if (window.THREE) Feast3D.pour(); renderB(); };
    $('m3Undo').onclick = () => { if (!locked && drops) { drops--; renderB(); } };
    renderB();
  }
  function renderB() {
    const miss = (CHERRY_NEED - CHERRY_HAVE) / DROP_EQ, pct = DROP_EQ / CHERRY_NEED * 100;
    $('m3Mol').style.width = (drops * pct) + '%';
    $('m3Mg').textContent = drops * DROP_G;
    const f = $('m3Face'), gauge = $('m3Gauge');
    gauge.classList.toggle('over', drops > miss);
    f.textContent = drops < miss * .5 ? '😐' : drops < miss ? '🙂' : drops === miss ? '😋' : '😖';
    if (drops > miss) { locked = true; penalty(gauge); setTimeout(() => { drops = 0; locked = false; renderB(); }, 900); return; }
    if (drops === miss) { locked = true; G.ok(); gauge.classList.add('win'); setTimeout(() => { locked = false; stepC(); }, 1500); }
  }

  // ---------- 3) عربة التقديم على محور ----------
  function stepC() {
    step = 2; placed = {}; selTray = 0; if (window.THREE) { Feast3D.setStep(2); Feast3D.setTrays({}); }
    $('m3Body').innerHTML = `${stepsBar()}<div class="fpanel">
      <svg class="level" id="m3Level" viewBox="0 0 200 40"><rect x="10" y="10" width="180" height="20" rx="10" fill="#1d3a2e" stroke="#e9dcc155"/><path d="M88 10v20M112 10v20" stroke="#e9dcc1aa"/><circle id="m3Bub" cx="100" cy="20" r="8" fill="#b8f5cf"/></svg>
      <div class="slots">${POS.map(d => `<button class="pslot2" data-d="${d}" aria-label="بعد ${Math.abs(d)}"><span class="dots">${'●'.repeat(Math.abs(d))}</span><span class="in"></span></button>`).join('')}<span class="pivot">▲</span></div>
      <div class="dishes">${TRAYS.map((t, i) => `<button class="dish" data-i="${i}" aria-label="صينية ${t.w} كغ">${weight(t.w, t.c)}</button>`).join('')}</div></div>`;
    document.querySelectorAll('.dish').forEach(b => b.onclick = () => { if (!Object.values(placed).includes(+b.dataset.i)) { selTray = +b.dataset.i; renderC(); } });
    document.querySelectorAll('.pslot2').forEach(b => b.onclick = () => {
      if (locked) return;
      const d = b.dataset.d;
      if (placed[d] != null) { delete placed[d]; selTray = nextFree(); }
      else if (selTray != null) { placed[d] = selTray; G.sfx('drop_002', .6); selTray = nextFree(); }
      renderC();
    });
    renderC();
  }
  const nextFree = () => { for (let i = 0; i < TRAYS.length; i++) if (!Object.values(placed).includes(i)) return i; return null; };
  function renderC() {
    let net = 0;
    Object.entries(placed).forEach(([d, i]) => { net += TRAYS[i].w * +d; });
    if (window.THREE) Feast3D.setTrays(placed);
    const bub = $('m3Bub'); bub.setAttribute('cx', 100 - Math.max(-80, Math.min(80, net * 6)));
    bub.setAttribute('fill', net === 0 ? '#b8f5cf' : '#ffb3a8');
    document.querySelectorAll('.pslot2').forEach(b => {
      const i = placed[b.dataset.d]; b.classList.toggle('has', i != null);
      b.querySelector('.in').innerHTML = i != null ? weight(TRAYS[i].w, TRAYS[i].c) : '';
    });
    document.querySelectorAll('.dish').forEach(b => {
      const used = Object.values(placed).includes(+b.dataset.i);
      b.classList.toggle('used', used); b.classList.toggle('sel', +b.dataset.i === selTray && !used);
    });
    if (Object.keys(placed).length < 4) return;
    locked = true;
    if (net !== 0) {
      setTimeout(() => { penalty($('m3Level')); placed = {}; selTray = 0; locked = false; renderC(); }, 1100);
      return;
    }
    timer.stop(); G.ok(); if (window.THREE) Feast3D.celebrate();
    setTimeout(() => {
      locked = false;
      G.complete(3, 'أجمل سفرة في حلب', `<p>الضيوف أكلوا وفرحوا، وعادت الأضواء إلى السوق.</p>
        <p>طباخ عجوز يهمس لك: "رمز باب قاعة العرش في القلعة هو مقدار اللحم الذي طبخته الليلة. لا تنسه!"</p>
        <div class="reward"><b>مكافأة: ${window.ALEPPO_REWARDS[2].vague}</b><small>لن تعرف قيمتها إلا في الوقت المناسب.</small></div>`);
    }, 1800);
  }

  function start() {
    step = 0; locked = false;
    if (timer) timer.stop();
    timer = G.countdown(240, (l, t) => G.bar($('m3Patience'), l / t), () => {
      G.fail();
      G.modal('غادر الضيوف جائعين', '<p>نفد صبر الضيوف وانطفأت فوانيس السوق.</p>', 'أعد المحاولة', start);
    });
    if (window.THREE) { $('m3').classList.add('has3d'); Feast3D.init($('m3Cv')); Feast3D.setTrays({}); Feast3D.setFill(0); Feast3D.setStep(0); Feast3D.start(); }
    stepA();
  }
  // للتقييم: القفز إلى أي مرحلة بالضغط على أيقونتها
  document.addEventListener('click', e => {
    const s = e.target.closest('#m3 .fsteps span'); if (!s || locked) return;
    const i = [...s.parentNode.querySelectorAll('span')].indexOf(s);
    [stepA, stepB, stepC][i]();
  });
  G.on('m3', { enter: start, leave() { if (timer) timer.stop(); if (window.THREE) Feast3D.stop(); } });
}
