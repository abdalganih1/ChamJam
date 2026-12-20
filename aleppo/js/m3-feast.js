// المهمة 3: سفرة حلب الكبرى (تكبير المقادير، البدائل بالنسب، موازنة العزوم)
{
  const G = Game, $ = G.$;
  const GUESTS = 30, BASE = 4;
  const RECIPE = [
    { name: 'لحم مفروم', unit: 'غ', q: 600 },
    { name: 'كرز حامض', unit: 'غ', q: 400 },
    { name: 'سكر', unit: 'غ', q: 40 },
    { name: 'بهارات حلبية', unit: 'غ', q: 8 }
  ];
  const TRAYS = [
    { name: 'كباب الكرز', w: 6 }, { name: 'كبة', w: 4 }, { name: 'حلويات الفستق', w: 3 }, { name: 'محمّرة', w: 2 }
  ];
  const POS = [-3, -2, -1, 1, 2, 3];
  let step = 0, timer = null, tries = 0, placed = {}, selTray = null;

  const scale = q => q * GUESTS / BASE;
  const num = v => parseFloat(String(v || '').trim().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  function penalty(msg) { G.fail(); timer.add(-10); hint(msg + ' (خسرت 10 ثوانٍ من صبر الضيوف)'); }
  function hint(t) { const h = $('m3Hint'); if (h) h.textContent = t; }

  function stepA() {
    $('m3Brief').textContent = `روبوتات المطبخ جُنّت وصارت تخلط المقادير عشوائياً، و${GUESTS} ضيفاً ينتظرون على السفرة! الوصفة الأصلية لـ${BASE} أشخاص فقط.`;
    $('m3Body').innerHTML = `<div class="step"><h3>1. كبّر وصفة كباب الكرز</h3>
      <p>اكتب المقادير اللازمة لـ${GUESTS} ضيفاً.</p>
      <div class="recipe"><span class="hd">المكوّن</span><span class="hd">لـ${BASE} أشخاص</span><span class="hd">لـ${GUESTS} ضيفاً</span>
      ${RECIPE.map((r, i) => `<span>${r.name}</span><span>${r.q} ${r.unit}</span><input id="m3q${i}" inputmode="decimal" aria-label="${r.name}">`).join('')}</div>
      <p class="hint" id="m3Hint"></p><button class="btn" id="m3Go">قدّم للطباخ</button></div>`;
    $('m3Go').onclick = () => {
      let bad = 0;
      RECIPE.forEach((r, i) => {
        const el = $('m3q' + i), v = num(el.value);
        const good = Math.abs(v - scale(r.q)) <= scale(r.q) * .01;
        el.classList.toggle('good', good); el.classList.toggle('bad', !good); if (!good) bad++;
      });
      if (window.THREE) Feast3D.setFill((RECIPE.length - bad) / RECIPE.length);
      if (bad) { tries++; penalty(tries > 1 ? `فكّر: كم مرة يحتوي ${GUESTS} على ${BASE}؟ اضرب كل مقدار في ${GUESTS} ÷ ${BASE}.` : `${bad} من المقادير غير صحيحة.`); return; }
      G.ok(); G.state.code = String(scale(RECIPE[0].q)); G.save(); step = 1; tries = 0; stepB();
    };
  }
  function stepB() {
    if (window.THREE) Feast3D.setStep(1);
    const need = scale(RECIPE[1].q), have = 1800, miss = need - have;
    $('m3Brief').textContent = 'رائحة الكباب ملأت السوق! لكن...';
    $('m3Body').innerHTML = `<div class="step"><h3>2. نفد الكرز!</h3>
      <p>تحتاج ${need} غ من الكرز الحامض، وفي المخزن ${have} غ فقط. الحل الحلبي هو دبس الرمان: كل 20 غ من الدبس تعطي حموضة 100 غ من الكرز.</p>
      <p>كم غراماً من دبس الرمان تحتاج لتعوّض الكرز الناقص؟</p>
      <input id="m3sub" inputmode="decimal" aria-label="غرامات دبس الرمان" style="max-width:160px">
      <p class="hint" id="m3Hint"></p><button class="btn" id="m3Go">أضف الدبس</button></div>`;
    $('m3Go').onclick = () => {
      const v = num($('m3sub').value);
      if (Math.abs(v - miss * 20 / 100) < .5) { G.ok(); if (window.THREE) Feast3D.pour(); step = 2; setTimeout(stepC, 1500); return; }
      tries++;
      penalty(tries > 1 ? `الناقص ${need} − ${have} = ${miss} غ كرز. والنسبة 20 : 100.` : (v > miss * .2 ? 'الصلصة صارت حامضة جداً!' : 'الصلصة ما زالت باهتة.'));
    };
  }
  function stepC() {
    placed = {}; selTray = null; if (window.THREE) { Feast3D.setStep(2); Feast3D.setTrays({}); }
    $('m3Brief').textContent = 'الطعام جاهز. بقي أن يصل إلى السفرة سليماً.';
    $('m3Body').innerHTML = `<div class="step"><h3>3. وازن عربة التقديم</h3>
      <p>العربة لوح على محور. ضع الصواني الأربع كلها بحيث يتساوى العزم على الجهتين: الوزن × البعد عن المحور. اختر صينية ثم اضغط مكاناً.</p>
      <div class="lever"><div class="plank" id="m3Plank"></div><div class="fulcrum"></div>
        ${POS.map(d => `<button class="pslot" data-d="${d}" style="left:${50 + d * 14}%">${Math.abs(d)}</button>`).join('')}</div>
      <div class="trays">${TRAYS.map((t, i) => `<button class="tray" data-i="${i}">${t.name} · ${t.w} كغ</button>`).join('')}</div>
      <p class="hint" id="m3Hint"></p><button class="btn" id="m3Go">ادفع العربة</button></div>`;
    const refresh = () => {
      let net = 0;
      Object.entries(placed).forEach(([d, i]) => { net += TRAYS[i].w * +d; });
      if (window.THREE) Feast3D.setTrays(placed);
      $('m3Plank').style.transform = `rotate(${Math.max(-14, Math.min(14, net * 1.2))}deg)`;
      document.querySelectorAll('.pslot').forEach(b => {
        const i = placed[b.dataset.d]; b.classList.toggle('has', i != null);
        b.textContent = i != null ? TRAYS[i].name + ' ' + TRAYS[i].w : Math.abs(+b.dataset.d);
      });
      document.querySelectorAll('.tray').forEach(b => {
        b.disabled = Object.values(placed).includes(+b.dataset.i); b.classList.toggle('sel', +b.dataset.i === selTray);
      });
      return net;
    };
    document.querySelectorAll('.tray').forEach(b => b.onclick = () => { selTray = +b.dataset.i; refresh(); });
    document.querySelectorAll('.pslot').forEach(b => b.onclick = () => {
      const d = b.dataset.d;
      if (placed[d] != null) { delete placed[d]; } else if (selTray != null) { placed[d] = selTray; selTray = null; G.tone(400, .06); }
      refresh();
    });
    $('m3Go').onclick = () => {
      const net = refresh();
      if (Object.keys(placed).length < 4) { hint('ضع الصواني الأربع كلها أولاً.'); return; }
      if (net !== 0) { penalty('انقلبت العربة وتناثرت الكبة على الأرض!'); placed = {}; refresh(); return; }
      timer.stop(); if (window.THREE) Feast3D.celebrate();
      setTimeout(() => G.complete(3, 'أجمل سفرة في حلب', `<p>الضيوف أكلوا وفرحوا، وعادت الأضواء إلى السوق.</p>
        <p>طباخ عجوز يهمس لك: "رمز باب قاعة العرش في القلعة هو مقدار اللحم الذي طبخته الليلة. لا تنسه!"</p>
        <div class="reward"><b>مكافأة: ${window.ALEPPO_REWARDS[2].vague}</b><small>لن تعرف قيمتها إلا في الوقت المناسب.</small></div>`), 1800);
    };
    refresh();
  }

  function start() {
    step = 0; tries = 0;
    if (timer) timer.stop();
    timer = G.countdown(200, (l, t) => G.bar($('m3Patience'), l / t), () => {
      G.fail();
      G.modal('غادر الضيوف جائعين', '<p>نفد صبر الضيوف وانطفأت فوانيس السوق.</p><p>الوصفة نسبة ثابتة: إذا تضاعف عدد الضيوف تضاعفت المقادير.</p>', 'أعد المحاولة', start);
    });
    if (window.THREE) { $('m3').classList.add('has3d'); Feast3D.init($('m3Cv')); Feast3D.setTrays({}); Feast3D.setFill(0); Feast3D.setStep(0); Feast3D.start(); }
    stepA();
  }
  G.on('m3', { enter: start, leave() { if (timer) timer.stop(); if (window.THREE) Feast3D.stop(); } });
}
