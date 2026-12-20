// المهمة 1: ساعة باب الفرج (قطار تروس مركّب)
{
  const G = Game, $ = G.$;
  const STAGES = [
    { pairs: 2, target: 12, time: 90, inv: [8, 10, 12, 16, 20, 24, 30, 36, 40, 48, 60],
      brief: 'عقرب الدقائق يدور، لكن عقرب الساعات متوقف. ركّب زوجين من التروس بحيث يدور عقرب الساعات أبطأ بـ12 مرة بالضبط: (ب ÷ أ) × (د ÷ ج) = 12. اضغط خانة ثم اختر ترساً.' },
    { pairs: 3, target: 12, time: 110, inv: [8, 9, 10, 12, 15, 16, 36],
      brief: 'طَق! انكسرت التروس الكبيرة في الوجه الشمالي للبرج. لم يبق إلا هذه التروس الصغيرة، ولن يكفي زوجان. استعمل ثلاثة أزواج لتصل إلى النسبة 12 نفسها، أو ابحث في حقيبتك عن شيء يفيد.' }
  ];
  const LETTERS = ['أ', 'ب', 'ج', 'د', 'هـ', 'و'];
  let stage = 0, slots = [], sel = 0, timer = null, raf = 0, angle = 0, spinning = false, view = null;

  function inventory() {
    const inv = STAGES[stage].inv.map(t => ({ t, brass: false }));
    if (stage === 1 && G.state.hasBrass) inv.push({ t: 48, brass: true });
    return inv;
  }
  function ratio() {
    if (slots.some(s => s == null)) return null;
    let r = 1; const inv = inventory();
    for (let i = 0; i < slots.length; i += 2) r *= inv[slots[i + 1]].t / inv[slots[i]].t;
    return r;
  }
  function render() {
    const st = STAGES[stage], inv = inventory();
    $('m1Brief').textContent = st.brief;
    $('m1Target').textContent = st.target;
    $('m1Slots').innerHTML = slots.map((s, i) =>
      `<button class="slot ${i === sel ? 'sel' : ''} ${s != null ? 'filled' : ''}" data-i="${i}">
        ${s != null ? inv[s].t + ' سنّاً' : '؟'}<small>${LETTERS[i]} · ${i % 2 ? 'مقود' : 'قائد'}</small></button>`).join('');
    $('m1Inv').innerHTML = inv.map((g, i) =>
      `<button class="chip ${g.brass ? 'brass' : ''}" data-i="${i}" ${slots.includes(i) ? 'disabled' : ''} title="${g.brass ? 'ترس إيبلا النحاسي' : ''}">${g.t}</button>`).join('');
    const r = ratio();
    $('m1Ratio').textContent = r == null ? '؟' : (Math.round(r * 1000) / 1000).toString();
    $('m1Slots').querySelectorAll('.slot').forEach(b => b.onclick = () => {
      const i = +b.dataset.i;
      if (sel === i && slots[i] != null) slots[i] = null;
      sel = i; render(); draw();
    });
    $('m1Inv').querySelectorAll('.chip').forEach(b => b.onclick = () => {
      slots[sel] = +b.dataset.i; G.tone(300 + inventory()[slots[sel]].t * 6, .08, 'square', .06);
      const nxt = slots.findIndex(s => s == null); if (nxt >= 0) sel = nxt;
      render(); draw();
    });
  }

  // رسم التروس
  function gearPath(c, x, y, teeth, r, rot) {
    const inner = r - 5, outer = r + 4;
    c.beginPath();
    for (let i = 0; i < teeth; i++) {
      const a = rot + i * 2 * Math.PI / teeth, d = Math.PI / teeth;
      c.lineTo(x + inner * Math.cos(a - d * .5), y + inner * Math.sin(a - d * .5));
      c.lineTo(x + outer * Math.cos(a - d * .3), y + outer * Math.sin(a - d * .3));
      c.lineTo(x + outer * Math.cos(a + d * .3), y + outer * Math.sin(a + d * .3));
      c.lineTo(x + inner * Math.cos(a + d * .5), y + inner * Math.sin(a + d * .5));
    }
    c.closePath();
  }
  function draw() {
    if (!view) return;
    const { c, w, h } = view, inv = inventory();
    c.clearRect(0, 0, w, h);
    // جدار البرج الحجري
    c.fillStyle = '#16131a'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#ffffff0c';
    for (let y = 0; y < h; y += 24) for (let x = (y / 24) % 2 ? 0 : 30; x < w; x += 60) c.strokeRect(x, y, 60, 24);
    const teeth = slots.map(s => s == null ? 20 : inv[s].t);
    const k = Math.min(1.1, (w - 120) / teeth.reduce((a, t) => a + t, 0) / 1.1);
    let x = w - 60, y = h * .55, rot = angle, pos = [];
    for (let i = 0; i < slots.length; i++) {
      const r = teeth[i] * k;
      if (i > 0 && i % 2 === 0) { /* على نفس محور السابق */ x = pos[i - 1].x; }
      else if (i > 0) { x = pos[i - 1].x - pos[i - 1].r - r - 2; }
      pos.push({ x, y: y + (i % 2 === 0 && i > 0 ? 0 : 0), r });
    }
    // سرعات: الترس أ يدور بسرعة الدقائق
    let w0 = 1, speeds = [];
    for (let i = 0; i < slots.length; i++) {
      if (i === 0) speeds.push(w0);
      else if (i % 2 === 1) speeds.push(-speeds[i - 1] * teeth[i - 1] / teeth[i]);
      else speeds.push(speeds[i - 1]);
    }
    pos.forEach((p, i) => {
      const filled = slots[i] != null, brass = filled && inv[slots[i]].brass;
      gearPath(c, p.x, p.y, teeth[i], p.r, rot * speeds[i] + (i % 2 ? Math.PI / teeth[i] : 0));
      c.fillStyle = !filled ? 'transparent' : brass ? '#d9a63a' : (i % 2 ? '#b9a88a' : '#e9dcc1');
      c.globalAlpha = i % 2 === 0 && i > 0 ? .85 : 1;
      c.fill(); c.globalAlpha = 1;
      c.strokeStyle = filled ? '#2a2116' : '#e9dcc155'; c.setLineDash(filled ? [] : [4, 4]); c.lineWidth = 1.5; c.stroke(); c.setLineDash([]);
      c.fillStyle = '#2a2116'; c.beginPath(); c.arc(p.x, p.y, 4, 0, 7); c.fill();
      c.fillStyle = '#e9dcc1'; c.font = '600 13px Tajawal'; c.textAlign = 'center';
      c.fillText(LETTERS[i], p.x, p.y - p.r - 10 - (i % 2 === 0 && i > 0 ? 14 : 0));
    });
    // وجه الساعة: عقرب الدقائق مع الترس أ وعقرب الساعات مع آخر ترس
    const cx = 62, cy = 62, R = 46;
    c.fillStyle = '#e9dcc1'; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fill();
    c.strokeStyle = '#2a2116'; c.lineWidth = 2;
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.beginPath(); c.moveTo(cx + Math.cos(a) * (R - 8), cy + Math.sin(a) * (R - 8)); c.lineTo(cx + Math.cos(a) * (R - 3), cy + Math.sin(a) * (R - 3)); c.stroke(); }
    const aM = rot * speeds[0] - Math.PI / 2, last = speeds[speeds.length - 1];
    const aH = (slots.every(s => s != null) ? rot * Math.abs(last) : 0) - Math.PI / 2 + Math.PI / 3;
    c.lineWidth = 3; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(aM) * (R - 10), cy + Math.sin(aM) * (R - 10)); c.stroke();
    c.lineWidth = 5; c.strokeStyle = '#d4793b'; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(aH) * (R - 22), cy + Math.sin(aH) * (R - 22)); c.stroke();
  }
  function spin() {
    angle += spinning ? .06 : .004;
    draw(); raf = requestAnimationFrame(spin);
  }

  function setup(s) {
    stage = s; slots = Array(STAGES[s].pairs * 2).fill(null); sel = 0; spinning = false;
    render(); draw();
    if (timer) timer.stop();
    timer = G.countdown(STAGES[s].time, (l, t) => G.bar($('m1Weight'), l / t), () => {
      G.fail();
      G.modal('وصل الثقل إلى الأرض', '<p>لم تدقّ الساعة في موعدها، فأُقفلت بوابات السوق حتى الغد.</p><p>جرّب مرة أخرى، وفكّر في تحليل 12 إلى عوامل: 12 = 3 × 4 = 2 × 6 ...</p>', 'أعد المحاولة', () => setup(stage));
    });
  }
  function run() {
    const r = ratio(), st = STAGES[stage];
    if (r == null) { G.fail(); $('m1Ratio').textContent = 'أكمل كل الخانات أولاً'; return; }
    if (Math.abs(r - st.target) > 1e-9) {
      G.fail(); timer.add(-8);
      $('m1Ratio').textContent = `${Math.round(r * 1000) / 1000} ${r > st.target ? '(بطيء جداً)' : '(سريع جداً)'} وخسرت 8 ثوانٍ`;
      return;
    }
    timer.stop(); spinning = true;
    [0, .5, 1, 1.5].forEach(d => G.tone(523, .6, 'sine', .2, d));
    setTimeout(() => {
      spinning = false;
      if (stage === 0) {
        G.modal('دقّت الساعة!', '<p>عقرب الساعات يدور الآن أبطأ بـ12 مرة من عقرب الدقائق، وعزمه أكبر بـ12 مرة كذلك.</p><p>لكن... صوت تكسّر يأتي من الوجه الشمالي للبرج!</p>', 'اصعد إليه', () => setup(1));
      } else {
        const usedBrass = slots.some(i => inventory()[i].brass);
        G.complete(1, 'بوابات السوق تُفتح', `<p>دقّت الساعة بالأوجه الأربعة، وانفتحت بوابات السوق القديم.</p>${usedBrass ? '<p>ترس إيبلا النحاسي من إدلب وفّر عليك زوجاً كاملاً من التروس!</p>' : ''}
          <div class="reward"><b>مكافأة: ${window.ALEPPO_REWARDS[0].vague}</b><small>أين ستفيدك؟ لن تعرف إلا بالتجربة.</small></div>`);
      }
    }, 2200);
  }

  G.on('m1', {
    enter() { view = G.fitCanvas($('m1Cv')); setup(0); cancelAnimationFrame(raf); raf = requestAnimationFrame(spin); },
    leave() { if (timer) timer.stop(); cancelAnimationFrame(raf); }
  });
  document.addEventListener('DOMContentLoaded', () => {
    $('m1Run').addEventListener('click', run);
    $('m1Clear').addEventListener('click', () => { slots = slots.map(() => null); sel = 0; render(); draw(); });
    window.addEventListener('resize', () => { if ($('m1').classList.contains('on')) { view = G.fitCanvas($('m1Cv')); draw(); } });
  });
}
