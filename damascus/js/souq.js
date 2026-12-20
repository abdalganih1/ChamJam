// المهمة 1: فوانيس سوق الحميدية
// شبكة سُلّمية: مولّد 12V يغذي 6 فوانيس على التوازي عبر 6 مقاطع سلك متتالية.
// كل مقطع له مقاومة حسب سماكته، فيهبط الجهد كلما ابتعدنا عن المولّد.
window.DM = window.DM || {};
(function (DM) {
  const h = DM.h;
  const V0 = 12, RL = 24, N = 6, TARGET = 10.8, BUDGET = 20, FAULT_R = 2;
  const GAUGES = [
    { name: 'رفيع',  r: 0.6,  cost: 1 },
    { name: 'متوسط', r: 0.25, cost: 2 },
    { name: 'سميك',  r: 0.1,  cost: 4 }
  ];

  // حل معادلات العقد (قانون كيرشوف للتيار) لشبكة سلمية: يعيد جهد كل فانوس
  function solve(rs) {
    const A = [...Array(N)].map(() => Array(N).fill(0)), b = Array(N).fill(0);
    for (let i = 0; i < N; i++) {
      const gL = 1 / rs[i];
      A[i][i] += gL + 1 / RL;
      if (i === 0) b[i] += gL * V0; else A[i][i - 1] -= gL;
      if (i < N - 1) { const gR = 1 / rs[i + 1]; A[i][i] += gR; A[i][i + 1] -= gR; }
    }
    for (let i = 0; i < N; i++) for (let k = i + 1; k < N; k++) {
      const f = A[k][i] / A[i][i];
      for (let j = i; j < N; j++) A[k][j] -= f * A[i][j];
      b[k] -= f * b[i];
    }
    const x = Array(N);
    for (let i = N - 1; i >= 0; i--) { let s = b[i]; for (let j = i + 1; j < N; j++) s -= A[i][j] * x[j]; x[i] = s / A[i][i]; }
    return x;
  }
  DM.souqSolve = solve;

  function lampStyle(v) {
    const p = Math.max(0, Math.min(1, (v * v / RL) / 6)); // نسبة القدرة إلى القدرة الاسمية 6W
    const a = Math.pow(p, 2.2);
    return `background:rgba(255,${180 + 60 * a | 0},80,${0.15 + 0.85 * a});box-shadow:0 0 ${40 * a}px ${18 * a}px rgba(255,200,90,${0.7 * a})`;
  }

  DM.missionSouq = {
    mount(root, api) {
      let g = Array(N).fill(0);     // سماكة كل مقطع
      let phase = 'design';          // design | diagnose | done
      let tests = 0, probes = 0, wrongFix = 0, fault = -1, expected = null, measured = {};

      const info = h('div', { class: 'card' },
        h('h3', {}, 'المرحلة 1: مدّ أسلاك السوق'),
        h('p', {}, `مولّد الطوارئ يعطي ${V0} فولت. في السوق 6 فوانيس، كل واحد مصمم لـ 12V و 6W (مقاومته ${RL}Ω)، وكلها موصولة على التوازي بخط واحد طويل يمر تحت القناطر.`),
        h('p', {}, `اختر سماكة كل مقطع من السلك. السلك الرفيع رخيص لكن مقاومته عالية فيهبط الجهد. الهدف: أن يصل كل فانوس على الأقل ${TARGET} فولت، بميزانية لا تتجاوز ${BUDGET} وحدة.`),
        h('table', { class: 'v' },
          h('tr', {}, h('th', {}, 'السلك'), h('th', {}, 'المقاومة لكل مقطع'), h('th', {}, 'التكلفة')),
          GAUGES.map(x => h('tr', {}, h('td', {}, x.name), h('td', {}, x.r + ' Ω'), h('td', {}, x.cost))))
      );
      const stageBox = h('div', { class: 'souq-stage' });
      const controls = h('div', { class: 'card' });
      const out = h('div', { class: 'msg hidden' });
      root.append(info, stageBox, controls, out);

      const cost = () => g.reduce((s, k) => s + GAUGES[k].cost, 0);
      const rs = () => g.map((k, i) => GAUGES[k].r + (phase === 'diagnose' && i === fault ? FAULT_R : 0));

      function render(lit) {
        const v = solve(rs());
        stageBox.innerHTML = '';
        const souq = h('div', { class: 'souq' });
        for (let i = 0; i < N; i++) {
          const on = lit === true || (lit === 'live');
          souq.append(h('div', { class: 'arch' },
            h('div', { class: 'vault' }, h('div', { class: 'lamp', style: on ? lampStyle(v[i]) : '' })),
            h('div', { class: 'lbl' }, `فانوس ${i + 1}`)));
        }
        const wires = h('div', { class: 'wires' }, h('div', { class: 'gen' }, '⚡ مولّد', h('br'), V0 + 'V'));
        for (let i = 0; i < N; i++) {
          const seg = h('div', { class: 'seg' + (phase === 'done' && i === fault ? ' fixed' : '') },
            h('div', { class: 'bar g' + g[i] }));
          if (phase === 'design') {
            seg.append(h('button', { onclick: () => { g[i] = (g[i] + 1) % 3; render(false); renderControls(); } },
              `م${i + 1}: ${GAUGES[g[i]].name}`));
          } else if (phase === 'diagnose') {
            seg.append(h('button', { class: 'danger', onclick: () => fix(i) }, `أصلح م${i + 1}`));
          } else {
            seg.append(h('div', { class: 'muted', style: 'font-size:12px' }, `م${i + 1}`));
          }
          wires.append(seg);
        }
        stageBox.append(souq, wires);
      }

      function renderControls() {
        controls.innerHTML = '';
        if (phase === 'design') {
          const c = cost();
          controls.append(h('div', { class: 'row' },
            h('div', { class: 'grow' }, `التكلفة: `, h('b', { style: `color:${c > BUDGET ? 'var(--red)' : 'var(--green)'}` }, `${c} / ${BUDGET}`),
              h('span', { class: 'muted' }, `  ·  عدد التجارب: ${tests}`)),
            h('button', { class: 'primary', onclick: test }, 'شغّل وقِس الجهود')));
        } else if (phase === 'diagnose') {
          const row = h('div', { class: 'row' }, h('span', {}, 'الفولتميتر:'));
          for (let i = 0; i < N; i++) row.append(h('button', { onclick: () => probe(i), disabled: measured[i] != null }, `قِس ف${i + 1}`));
          const t = h('table', { class: 'v' },
            h('tr', {}, h('th', {}, 'الفانوس'), ...[...Array(N)].map((_, i) => h('th', {}, i + 1))),
            h('tr', {}, h('td', {}, 'الجهد المتوقع (من تصميمك)'), ...expected.map(x => h('td', {}, x.toFixed(3)))),
            h('tr', {}, h('td', {}, 'الجهد المقاس'), ...[...Array(N)].map((_, i) => h('td', {}, measured[i] != null ? measured[i].toFixed(3) : '؟'))));
          controls.append(h('h3', {}, 'المرحلة 2: عطل مخفي'),
            h('p', {}, `اشتغل السوق دقيقة ثم انطفأ. System Zero زرع وصلة متآكلة (مقاومة إضافية) في أحد المقاطع الستة. المولّد الآن في وضع الفحص والفوانيس مطفأة، فلا ترى أين الخلل بعينك.`),
            h('p', {}, `معك فولتميتر. قِس جهد الفوانيس وقارنه بالمتوقع، ثم اضغط "أصلح" على المقطع المعطوب. حاول أن تكتشفه بـ 3 قياسات أو أقل.`),
            h('p', { class: 'muted' }, `تلميح فيزيائي: المقاومة الإضافية تقلل التيار الكلي، فماذا يحدث لجهد العقد قبلها وبعدها؟`),
            row, t, h('div', { class: 'muted' }, `قياسات: ${probes}`));
        }
      }

      function test() {
        if (cost() > BUDGET) return DM.msg(out, `الميزانية ${BUDGET} فقط، وتصميمك يكلف ${cost()}.`, 'bad');
        tests++;
        const v = solve(rs());
        render(true);
        const bad = v.map((x, i) => x < TARGET ? i + 1 : 0).filter(Boolean);
        const list = v.map((x, i) => `ف${i + 1}: <b>${x.toFixed(2)}V</b>`).join(' · ');
        if (bad.length) {
          DM.msg(out, `${list}<br>الفوانيس ${bad.join('، ')} أقل من ${TARGET}V. فكّر: أي مقطع يحمل أكبر تيار؟`, 'bad');
        } else {
          DM.msg(out, `${list}<br>ممتاز! كل الفوانيس فوق ${TARGET}V بتكلفة ${cost()}.`, 'ok');
          expected = v;
          setTimeout(startDiagnose, 1800);
        }
        renderControls();
      }

      function startDiagnose() {
        phase = 'diagnose';
        fault = Math.floor(Math.random() * N);
        measured = {}; probes = 0;
        out.classList.add('hidden');
        render(false); renderControls();
      }
      function probe(i) {
        probes++;
        measured[i] = solve(rs())[i];
        renderControls();
      }
      function fix(i) {
        if (i !== fault) {
          wrongFix++;
          return DM.msg(out, `المقطع ${i + 1} سليم. راجع القياسات: أين ينقلب الفرق بين المقاس والمتوقع من موجب إلى سالب؟`, 'bad');
        }
        phase = 'done';
        render(true); controls.innerHTML = '';
        const stars = 1 + (tests <= 3 ? 1 : 0) + (probes <= 3 && wrongFix === 0 ? 1 : 0);
        DM.msg(out, `أصبت! الوصلة المتآكلة كانت في المقطع ${i + 1}. سوق الحميدية مضاء من جديد.`, 'ok');
        api.complete(stars);
      }

      render(false); renderControls();

      return {
        onReward(id) {
          if (id === 'circkey') {
            if (phase !== 'design') return { ok: true, text: 'المفتاح يرتجف عند المقاطع الأولى قرب المولّد... لكنك تجاوزت مرحلة التصميم.' };
            const I = [...Array(N)].map((_, k) => (N - k) * 0.48);
            return { ok: true, text: `المفتاح يكشف التيار التقريبي في كل مقطع: ${I.map((x, k) => `م${k + 1}≈${x.toFixed(1)}A`).join('، ')}. الهبوط = التيار × المقاومة.` };
          }
          return null;
        }
      };
    }
  };
})(window.DM);
