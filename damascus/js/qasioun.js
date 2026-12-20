// المهمة 3: برج قاسيون (التحدي الختامي)
// أربع خطوات إجبارية تجمع المهارات الأربع: تروس، دارة، منطق تسلسل، موازنة أحمال.
window.DM = window.DM || {};
(function (DM) {
  const h = DM.h;
  const TEETH = [12, 18, 24, 36, 48, 60, 72];
  const MOTOR = 960, TARGET_RPM = 40;
  const STEPS = ['التروس', 'البطاريات', 'تسلسل الإطلاق', 'توزيع البث'];
  const SEQ = {
    A: 'تشغيل المولّد الرئيسي',
    B: 'شحن مكثفات المرسِل',
    C: 'توجيه الهوائي نحو المدينة',
    D: 'مزامنة ساعة البرج',
    E: 'اختبار إشارة ضعيفة',
    F: 'بثّ إشارة النور'
  };
  // [قبل, بعد, نص القاعدة]
  const RULES = [
    ['A', 'B', 'لا شيء يُشحن أو يتحرك قبل تشغيل المولّد.'],
    ['A', 'C', 'لا شيء يُشحن أو يتحرك قبل تشغيل المولّد.'],
    ['A', 'D', 'لا شيء يُشحن أو يتحرك قبل تشغيل المولّد.'],
    ['D', 'B', 'شحن المكثفات يولّد تشويشاً يُفسد مزامنة الساعة، فالمزامنة تسبقه.'],
    ['B', 'E', 'الاختبار يحتاج مكثفات مشحونة وهوائياً موجّهاً وساعة متزامنة.'],
    ['C', 'E', 'الاختبار يحتاج مكثفات مشحونة وهوائياً موجّهاً وساعة متزامنة.'],
    ['D', 'E', 'الاختبار يحتاج مكثفات مشحونة وهوائياً موجّهاً وساعة متزامنة.'],
    ['E', 'F', 'لا بث قبل نجاح الاختبار.']
  ];
  const DISTRICTS = [
    { name: 'المدينة القديمة', share: 3 },
    { name: 'المزة', share: 2 },
    { name: 'برزة', share: 4 },
    { name: 'كفرسوسة', share: 1 }
  ];
  const TOTAL_KW = 600, LINE_MAX = 250;

  DM.missionQasioun = {
    mount(root, api) {
      let step = 0, mistakes = 0, t0 = Date.now(), tick;
      const head = h('div', { class: 'card' },
        h('h3', {}, 'قلب الظلام'),
        h('p', {}, 'في قمة قاسيون وجدت النواة التي زرعها System Zero ملتصقة بمرسِل البرج. إذا عاد البرج للبث، تصل أول إشارة رقمية إلى أجهزة دمشق منذ بداية الانقطاع وتنفصل النواة.'),
        h('p', { class: 'muted' }, 'أربع خطوات بالترتيب. لا يوجد فشل نهائي، لكن الوقت والأخطاء يحددان نجومك.'),
        h('div', { class: 'row' }, h('span', {}, 'الوقت: '), h('span', { class: 'timer', id: 'qtimer' }, '00:00'),
          h('span', { class: 'muted', id: 'qmist' }, '')));
      const steps = h('div', { class: 'tower-steps' });
      const body = h('div', { class: 'card' });
      const out = h('div', { class: 'msg hidden' });
      root.append(head, steps, body, out);

      tick = setInterval(() => {
        const s = Math.floor((Date.now() - t0) / 1000);
        const el = root.querySelector('#qtimer');
        if (el) el.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
      }, 500);

      function wrong(text) {
        mistakes++;
        root.querySelector('#qmist').textContent = `  ·  أخطاء: ${mistakes}`;
        DM.msg(out, text, 'bad');
      }
      function next(text) {
        DM.msg(out, text, 'ok');
        step++;
        setTimeout(() => { out.classList.add('hidden'); render(); }, 1300);
      }

      function renderSteps() {
        steps.innerHTML = '';
        STEPS.forEach((s, i) => steps.append(h('div', { class: 'tstep' + (i < step ? ' done' : i === step ? ' cur' : '') }, (i < step ? '✓ ' : '') + s)));
      }

      function render() {
        renderSteps();
        body.innerHTML = '';
        [gears, batteries, sequence, balance, finish][step]();
      }

      // 1) التروس
      function gears() {
        const sel = () => h('select', {}, TEETH.map(t => h('option', { value: t }, t + ' سن')));
        const a = sel(), b = sel(), c = sel(), d = sel();
        b.value = 48; d.value = 48;
        const viz = h('div', { class: 'gearviz' });
        const speed = h('div', { class: 'muted' });
        function draw() {
          const A = +a.value, B = +b.value, C = +c.value, D = +d.value;
          const w1 = MOTOR, w2 = MOTOR * A / B, w3 = w2 * C / D;
          speed.innerHTML = `المحرك ${MOTOR} د/د ← بعد المرحلة 1: <b>${w2.toFixed(1)}</b> ← الهوائي: <b>${w3.toFixed(1)}</b> دورة/دقيقة`;
          viz.innerHTML = '';
          [[A, w1], [B, w2], [C, w2], [D, w3]].forEach(([t, w], i) => {
            const size = 26 + t * 1.3;
            const dur = w > 0 ? Math.min(30, 60 / w * 4) : 0;
            viz.append(h('div', { class: 'gear', style: `width:${size}px;height:${size}px;animation-duration:${dur}s;animation-direction:${i === 1 || i === 2 ? 'reverse' : 'normal'}` }, t));
          });
        }
        [a, b, c, d].forEach(s => s.addEventListener('change', draw));
        body.append(h('h3', {}, '1. هوائي البرج'),
          h('p', {}, `المحرك يدور ${MOTOR} دورة في الدقيقة، والهوائي يجب أن يمسح الأفق بسرعة ${TARGET_RPM} دورة في الدقيقة بالضبط. لديك مرحلتا تعشيق، والترسان في منتصف السلسلة مثبتان على محور واحد.`),
          h('div', { class: 'row' }, 'المرحلة 1: الترس القائد', a, 'يعشّق', b),
          h('div', { class: 'row', style: 'margin-top:6px' }, 'المرحلة 2: الترس القائد', c, 'يعشّق', d),
          viz, speed,
          h('div', { style: 'margin-top:10px' }, h('button', {
            class: 'primary', onclick: () => {
              const w = MOTOR * (+a.value / +b.value) * (+c.value / +d.value);
              if (Math.abs(w - TARGET_RPM) < 1e-6) next(`نسبة التخفيض ${MOTOR / TARGET_RPM}:1. الهوائي يدور ${TARGET_RPM} د/د.`);
              else wrong(`الهوائي يدور ${w.toFixed(1)} د/د. تحتاج نسبة تخفيض كلية ${MOTOR / TARGET_RPM}:1، أي حاصل ضرب نسبتي المرحلتين.`);
            }
          }, 'ثبّت التروس')));
        draw();
      }

      // 2) البطاريات
      function batteries() {
        let s = 1, p = 1;
        const view = h('div');
        function draw() {
          view.innerHTML = '';
          const grid = h('div', { style: 'display:grid;gap:4px;margin:8px 0;grid-template-columns:repeat(' + s + ',34px);justify-content:center' });
          for (let i = 0; i < s * p; i++) grid.append(h('div', { style: 'height:22px;border-radius:4px;background:#2b4d2f;border:1px solid #4caf50;font-size:10px;text-align:center' }, '12V'));
          view.append(
            h('div', { class: 'row' }, 'على التوالي في كل سلسلة: ',
              h('button', { onclick: () => { s = Math.max(1, s - 1); draw(); } }, '−'), h('b', {}, s),
              h('button', { onclick: () => { s = Math.min(8, s + 1); draw(); } }, '+')),
            h('div', { class: 'row', style: 'margin-top:6px' }, 'عدد السلاسل على التوازي: ',
              h('button', { onclick: () => { p = Math.max(1, p - 1); draw(); } }, '−'), h('b', {}, p),
              h('button', { onclick: () => { p = Math.min(6, p + 1); draw(); } }, '+')),
            grid,
            h('div', { class: 'muted' }, `الجهد: ${12 * s}V · أقصى تيار: ${p}A · عدد البطاريات: ${s * p}`));
        }
        body.append(h('h3', {}, '2. تغذية المرسِل'),
          h('p', {}, 'المرسِل يحتاج 48 فولت بالضبط ويسحب 2.5 أمبير. كل بطارية في المخزن 12 فولت، ولا تتحمل أكثر من 1 أمبير. البطاريات قليلة، فاستخدم أقل عدد ممكن.'),
          view,
          h('div', { style: 'margin-top:10px' }, h('button', {
            class: 'primary', onclick: () => {
              if (12 * s !== 48) return wrong(`الجهد ${12 * s}V. التوصيل على التوالي يجمع الجهود.`);
              if (p < 2.5) return wrong(`كل سلسلة تعطي 1A فقط، و${p} سلسلة تعطي ${p}A. التوصيل على التوازي يجمع التيارات.`);
              if (p > 3) return wrong(`يعمل، لكنك استخدمت ${s * p} بطارية. هل يوجد ترتيب بعدد أقل؟`);
              next('4 على التوالي × 3 على التوازي = 12 بطارية: 48V و 3A كحد أقصى.');
            }
          }, 'صِل البطاريات')));
        draw();
      }

      // 3) تسلسل الإطلاق
      function sequence() {
        let chosen = [];
        const wrap = h('div');
        function draw() {
          wrap.innerHTML = '';
          const list = h('div', { class: 'seq' });
          Object.keys(SEQ).forEach(k => {
            if (!chosen.includes(k)) list.append(h('button', { onclick: () => { chosen.push(k); draw(); } }, SEQ[k]));
          });
          const ch = h('div', { class: 'chosen' }, chosen.map((k, i) => h('div', {}, `${i + 1}. ${SEQ[k]}`)));
          wrap.append(list, ch, h('div', { class: 'row', style: 'margin-top:10px' },
            h('button', { onclick: () => { chosen.pop(); draw(); }, disabled: !chosen.length }, 'تراجع'),
            h('button', { class: 'primary', disabled: chosen.length < 6, onclick: check }, 'أطلق التسلسل')));
        }
        function check() {
          const pos = Object.fromEntries(chosen.map((k, i) => [k, i]));
          const broken = RULES.find(([a, b]) => pos[a] > pos[b]);
          if (broken) { wrong(`توقف البرج عند "${SEQ[broken[1]]}". ${broken[2]}`); chosen = []; draw(); }
          else next('التسلسل صحيح، والإشارة التجريبية وصلت.');
        }
        body.append(h('h3', {}, '3. تسلسل الإطلاق'),
          h('p', {}, 'رتّب الأوامر الستة. في دفتر الفني القديم ملاحظات متفرقة:'),
          h('ul', {},
            h('li', {}, 'لا شيء يُشحن أو يتحرك قبل تشغيل المولّد.'),
            h('li', {}, 'شحن المكثفات يولّد تشويشاً يفسد مزامنة الساعة.'),
            h('li', {}, 'الاختبار يحتاج كل شيء جاهزاً.'),
            h('li', {}, 'البث آخر شيء دائماً.')),
          wrap);
        draw();
      }

      // 4) توزيع البث
      function balance() {
        const vals = DISTRICTS.map(() => 150);
        const sum = h('div', { class: 'muted' });
        const rows = DISTRICTS.map((d, i) => {
          const v = h('b', {}, vals[i] + ' kW');
          const r = h('input', { type: 'range', min: 0, max: 300, step: 10, value: vals[i] });
          r.addEventListener('input', () => { vals[i] = +r.value; v.textContent = vals[i] + ' kW'; upd(); });
          return h('div', { class: 'slider-row' }, h('span', {}, d.name), r, v);
        });
        function upd() {
          const t = vals.reduce((a, b) => a + b, 0);
          sum.innerHTML = `المجموع: <b style="color:${t === TOTAL_KW ? 'var(--green)' : 'var(--red)'}">${t}</b> / ${TOTAL_KW} kW`;
        }
        body.append(h('h3', {}, '4. توزيع قدرة البث'),
          h('p', {}, `المرسِل يبث ${TOTAL_KW} كيلوواط يجب توزيعها كلها على أربعة أحياء بنسبة عدد الأجهزة فيها: المدينة القديمة 3، المزة 2، برزة 4، كفرسوسة 1. لا يتحمل أي خط أكثر من ${LINE_MAX} كيلوواط.`),
          ...rows, sum,
          h('div', { style: 'margin-top:10px' }, h('button', {
            class: 'primary', onclick: () => {
              const t = vals.reduce((a, b) => a + b, 0);
              if (t !== TOTAL_KW) return wrong(`المجموع ${t}، ويجب أن يكون ${TOTAL_KW} بالضبط.`);
              if (vals.some(v => v > LINE_MAX)) return wrong(`أحد الخطوط تجاوز ${LINE_MAX} كيلوواط وسيحترق.`);
              const unit = TOTAL_KW / DISTRICTS.reduce((a, d) => a + d.share, 0);
              const off = DISTRICTS.findIndex((d, i) => vals[i] !== d.share * unit);
              if (off >= 0) return wrong(`حصة ${DISTRICTS[off].name} لا تطابق نسبتها. مجموع النسب 10 أجزاء، فكم يساوي الجزء الواحد؟`);
              next('التوزيع متوازن: 180 · 120 · 240 · 60.');
            }
          }, 'وزّع البث')));
        upd();
      }

      function finish() {
        clearInterval(tick);
        const secs = Math.floor((Date.now() - t0) / 1000);
        const stars = 1 + (secs <= 300 ? 1 : 0) + (mistakes <= 2 ? 1 : 0);
        body.append(h('h3', {}, '📡 قاسيون يبث من جديد'),
          h('p', {}, `انطلقت الإشارة وانفصلت نواة System Zero عن المرسِل. الوقت: ${Math.floor(secs / 60)} دقيقة و${secs % 60} ثانية، الأخطاء: ${mistakes}.`));
        api.complete(stars);
      }

      render();
      return {
        onReward(id) {
          if (id === 'noria' && step === 0) return { ok: true, text: 'المخطط يُظهر ناعورة تبطئ الماء أربع مرات: ترس صغير من 12 سناً يعشّق ترساً من 48. هذه مرحلة واحدة، فما الثانية؟' };
          if (id === 'noria') return { ok: false, text: 'المخطط يتحدث عن الدوران، ولا دوران في هذه الخطوة.' };
          if (id === 'olive') return { ok: false, text: 'الخلية تعطي القليل من الطاقة، والبرج يحتاج أكثر بكثير. لا أثر لها هنا.' };
          if (id === 'circkey' && step === 1) return { ok: true, text: 'المفتاح يذكّرك: التوالي يجمع الجهود والتيار نفسه، والتوازي يجمع التيارات والجهد نفسه.' };
          return null;
        },
        destroy() { clearInterval(tick); }
      };
    }
  };
})(window.DM);
