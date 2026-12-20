// المهمة 2: ليلة الطرب في بيمارستان أرغون (دوائر توالٍ وتوازٍ على إيقاع)
{
  const G = Game, $ = G.$;
  const V = 12;
  const TYPES = {
    L: { name: 'فانوس', R: 12, P: 1.2 },
    A: { name: 'مكبّر العود', R: 8, P: 2 },
    F: { name: 'مضخة النافورة', R: 6, P: 5 }
  };
  // كل جولة مقطع من القدّ: الأجهزة المطلوبة، حد المصهر، عدد النبضات، السرعة
  const ROUNDS = [
    { loads: ['L', 'L'], fuse: 1.5, beats: 32, bpm: 84, text: 'المقطع الأول: فانوسان في الفناء، والمصهر ضعيف. أضئهما معاً دون أن يحترق.' },
    { loads: ['L', 'L', 'F'], fuse: 2.6, beats: 36, bpm: 92, text: 'المقطع الثاني: النافورة تحتاج قدرة كبيرة (5 واط على الأقل). أين تضعها؟' },
    { loads: ['L', 'L', 'A', 'F'], fuse: 3.7, beats: 40, bpm: 100, text: 'المقطع الثالث: دخل العود! جهّز الفوانيس والعود والنافورة معاً.' },
    { loads: ['L', 'L', 'L', 'A', 'F'], fuse: 4, beats: 36, bpm: 128, text: 'الختام: الإيقاع يتسارع والحِمل يزداد. حل واحد فقط ينجو. ركّز!' }
  ];
  const RHYTHM = ['D', 'T', '', 'T', 'D', '', 'T', '']; // إيقاع المقسوم
  let round = 0, assign = [], beat = 0, beatTimer = 0, burnt = 0, solvedAt = -1, active = false;

  function evaluate() {
    const r = ROUNDS[round];
    let I = 0; const ser = [], res = [];
    r.loads.forEach((k, i) => { if (assign[i] === 'p') I += V / TYPES[k].R; else if (assign[i] === 's') ser.push(i); });
    const Rs = ser.reduce((s, i) => s + TYPES[r.loads[i]].R, 0), Is = ser.length ? V / Rs : 0;
    I += Is;
    r.loads.forEach((k, i) => {
      const t = TYPES[k];
      const P = assign[i] === 'p' ? V * V / t.R : assign[i] === 's' ? Is * Is * t.R : 0;
      res.push({ P, ok: P >= t.P - 1e-9 });
    });
    return { I, res, Is };
  }
  function render() {
    const r = ROUNDS[round], ev = evaluate();
    $('m2Brief').textContent = r.text;
    $('m2Fuse').textContent = r.fuse;
    $('m2I').textContent = ev.I.toFixed(2);
    $('m2I').style.color = ev.I > r.fuse ? '#e2483c' : '';
    $('m2Loads').innerHTML = r.loads.map((k, i) => {
      const t = TYPES[k], e = ev.res[i];
      return `<div class="load ${assign[i] ? (e.ok ? 'ok' : 'weak') : ''}">
        <h4>${t.name}</h4><p>${t.R} أوم · يحتاج ${t.P} واط · يأخذ ${e.P.toFixed(1)} واط</p>
        <div class="seg" role="group" aria-label="${t.name}">
          ${[['', 'مطفأ'], ['s', 'توالٍ'], ['p', 'توازٍ']].map(([v, n]) => `<button data-i="${i}" data-v="${v}" class="${(assign[i] || '') === v ? 'on' : ''}">${n}</button>`).join('')}
        </div></div>`;
    }).join('');
    $('m2Loads').querySelectorAll('.seg button').forEach(b => b.onclick = () => {
      if (burnt > 0 || !active) return; // أثناء احتراق المصهر الدائرة مقطوعة
      assign[+b.dataset.i] = b.dataset.v; G.tone(700, .04, 'square', .05);
      check(); render(); drawCourt();
    });
    drawCourt();
  }
  function check() {
    const r = ROUNDS[round], ev = evaluate();
    if (ev.I > r.fuse + 1e-9) {
      burnt = 6; G.fail(); assign = assign.map(() => '');
      $('m2Court').classList.remove('burn'); void $('m2Court').offsetWidth; $('m2Court').classList.add('burn');
      $('m2Brief').textContent = 'احترق المصهر! انقطع التيار عن الفناء كله. انتظر حتى يُستبدل...';
      return;
    }
    solvedAt = ev.res.every(x => x.ok) ? beat : -1;
  }
  // الفناء ثلاثي الأبعاد: الأحمال تتوهج حسب قدرتها، والأسلاك تُظهر طريقة التوصيل
  function drawCourt() {
    if (!window.THREE) return;
    Court3D.update(assign, evaluate(), beat / ROUNDS[round].beats, burnt > 0);
  }
  function tick() {
    const r = ROUNDS[round];
    G.drum(RHYTHM[beat % 8]);
    beat++;
    if (burnt > 0) { burnt--; if (!burnt) render(); }
    G.bar($('m2Beat'), 1 - beat / r.beats);
    $('m2Dark').style.opacity = Math.min(.45, beat / r.beats * .5);
    drawCourt();
    if (solvedAt >= 0 && beat > solvedAt + 1) return nextRound();
    if (beat >= r.beats) {
      stop(); G.fail();
      G.modal('انقطع اللحن', '<p>انتهى المقطع والفناء لم يضئ بعد، فزحف الظلام إلى البيمارستان.</p><p>تذكّر: الأجهزة على التوالي تتقاسم الجهد، والتي على التوازي تجمع التيار.</p>', 'أعد المقطع', () => start(round));
      return;
    }
    beatTimer = setTimeout(tick, 60000 / r.bpm);
  }
  function nextRound() {
    stop();
    G.melody(round === 3 ? [0, 1, 4, 5, 7, 5, 4, 5, 4, 1, 0] : [4, 5, 4, 1, 0], .16);
    if (round < ROUNDS.length - 1) {
      $('m2Dark').style.opacity = 0;
      setTimeout(() => start(round + 1), 1300);
    } else {
      setTimeout(() => G.complete(2, 'عاد الطرب إلى البيمارستان', `<p>الفوانيس تضيء، والنافورة تغني، والعود يعزف. كان البيمارستان يداوي المرضى بالموسيقى منذ القرن الرابع عشر، وها هو يداوي حلب الليلة.</p>
        <div class="reward"><b>مكافأة: ${window.ALEPPO_REWARDS[1].vague}</b><small>قد تحتاجها في مدينة أخرى...</small></div>`), 1200);
    }
  }
  function stop() { active = false; clearTimeout(beatTimer); }
  function start(n) {
    stop(); round = n; assign = ROUNDS[n].loads.map(() => ''); beat = 0; burnt = 0; solvedAt = -1; active = true;
    $('m2Dark').style.opacity = 0;
    if (window.THREE) { Court3D.init($('m2Cv')); Court3D.setRound(ROUNDS[n].loads); }
    render();
    beatTimer = setTimeout(tick, 400);
  }
  G.on('m2', { enter() { start(0); if (window.THREE) Court3D.start(); }, leave() { stop(); if (window.THREE) Court3D.stop(); } });
}
