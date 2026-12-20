/* =====================================================================
   «مطبخ الروبوت» — unplugged mode. One person is the robot, the others
   are programmers. Print the cards, lay them in a row, and the "robot"
   follows them literally. The app plays the computer: it deals order
   tickets, keeps time and score, and can check the program's steps.
   ===================================================================== */
const Unplug = (function () {
  const KC = { take: '#ff5a3c', prep: '#2b9fe8', plate: '#f09a12', rep: '#ff8a1f', if: '#e2559c', while: '#1fae7a', fn: '#8a62ff', team: '#12a8c4' };
  const ACTS = [
    { ch: 'seq', ico: 'c-seq', col: '#ff6b4a', t: 'الروبوت الحرفي', s: 'الترتيب', need: 'خبز وجبنة (أو قصاصات ورق ملوّنة)، صحن، بطاقات الأوامر.',
      steps: ['واحدٌ يلبس قبّعة الروبوت، والباقون مبرمجون.', 'المبرمجون يصفّون البطاقات لعمل ساندويش جبنة: خذ خبزاً، ضع، خذ جبنة، ضع، خذ خبزاً، ضع، قدّم.', 'الروبوت ينفّذ كل بطاقة حرفياً… ولا شيء غيرها! إن نسيتم «ضع» يبقى الخبز في يده.', 'بدّلوا الأدوار، وجرّبوا أن تتركوا بطاقة واحدة في مكان خاطئ عمداً.'],
      ask: 'لماذا لا يستطيع الروبوت أن «يفهم قصدك» مثل الإنسان؟' },
    { ch: 'loop', ico: 'c-loop', col: '#ffb020', t: 'رقصة التكرار', s: 'التكرار', need: 'بطاقة «كرّر» وبطاقات الإيقاع: دُم، تك، شش.',
      steps: ['اكتبوا إيقاعاً قصيراً بالبطاقات: دُم تك تك شش.', 'ضعوه داخل «كرّر ٤ مرّات» وصفّقوا معاً: دُم = تصفيق، تك = نقرة إصبع، شش = همس.', 'الآن جرّبوا ٨ مرّات دون أن تزيدوا بطاقة واحدة!', 'تحدٍّ: حلقة داخل حلقة — كرّر ٢ { كرّر ٣ { تك } دُم }.'],
      ask: 'كم بطاقة كنّا سنحتاج لو لم يكن عندنا «كرّر»؟' },
    { ch: 'cond', ico: 'c-cond', col: '#e255a8', t: 'إشارة المطبخ', s: 'الشرط', need: 'ورقة حمراء وورقة خضراء، بطاقتا «إذا» و«وإلّا».',
      steps: ['البرنامج: «إذا رفعتُ الأخضر: اقفز. وإلّا: اجلس».', 'الحَكَم يرفع لوناً عشوائياً، والروبوت يفحص الشرط قبل أن يتحرّك.', 'أضيفوا شرطاً ثانياً: «إذا كان الطلب نباتياً: لا تضع دجاجاً».', 'استعملوا «اسحب طلباً» في الأسفل ليختار التطبيق الطلب عشوائياً.'],
      ask: 'ما الفرق بين برنامج يعمل دائماً بالطريقة نفسها، وبرنامج «يقرّر»؟' },
    { ch: 'fn', ico: 'c-fn', col: '#8a62ff', t: 'الكلمة الجديدة', s: 'الوصفات (الدوال)', need: 'بطاقة «وصفة ⭐» فارغة وقلم.',
      steps: ['علّموا الروبوت كلمة جديدة: «سلطة» = خذ خسّاً، اغسل، قطّع، ضع… إلخ.', 'اكتبوا الخطوات على ظهر بطاقة الوصفة، وسمّوها.', 'البرنامج الآن قصير جداً: سلطة، سلطة، سلطة، قدّم!', 'غيّروا خطوة واحدة داخل الوصفة، ولاحظوا أنها تتغيّر في كل مكان.'],
      ask: 'أين نستعمل «كلمات جديدة» تختصر خطوات كثيرة في حياتنا؟' },
    { ch: 'par', ico: 'c-par', col: '#2bb6e8', t: 'مطبخان وملعقة واحدة', s: 'العمل الجماعي', need: 'روبوتان، ملعقة واحدة (أو أي أداة)، طاولة بينهما = الرفّ.',
      steps: ['كل روبوت له برنامجه، والملعقة لا يحملها إلا روبوت واحد في كل مرّة.', 'روبوت ١ يحضّر ويضع على الرفّ «مرّر»، وروبوت ٢ «يستلم» ويكمل.', 'شغّلوا البرنامجين معاً بإشارة الحَكَم: خطوة… خطوة… خطوة.', 'ماذا يحدث إن انتظر كلٌّ منهما الآخر؟ هذا اسمه «الجمود»!'],
      ask: 'متى يكون العمل معاً أسرع؟ ومتى يُبطئنا؟' },
    { ch: 'bug', ico: 'c-bug', col: '#2fbf71', t: 'صائد الأخطاء', s: 'تصحيح الأخطاء', need: 'برنامج كامل من البطاقات فيه خطأ واحد خبّأه الحَكَم.',
      steps: ['الحَكَم يبني برنامجاً ويخبّئ فيه خطأً واحداً (بطاقة ناقصة، أو مقلوبة، أو زائدة).', 'الروبوت ينفّذ، والصيّادون يراقبون: عند أي بطاقة ظهرت المشكلة؟', 'من يجد الخطأ يرفع يده ويقول «بطاقة رقم…» ويصلحها.', 'العبوا جولات، والمؤقّت في الأسفل يحسب الأسرع.'],
      ask: 'هل أخطأ الروبوت… أم البرنامج؟' },
  ];
  const LEVELS3 = {
    easy: { n: 'سهل', d: ['cheese_sw', 'ct_sw', 'mini_salad', 'fries', 'fried_egg', 'manakish', 'green_sw'] },
    mid: { n: 'متوسّط', d: ['salad', 'falafel_sw', 'chicken_sw', 'pizza', 'cheese_pie', 'fl_wrap', 'sauce_bread'] },
    hard: { n: 'صعب', d: ['layers', 'falafel_salad', 'combo', 'wrap_sauce', 'chef_salad', 'sauce_fries', 'rainbow'] },
  };
  // a straightforward reference program for one plate dish
  function progFor(id) {
    const d = FOOD.D[id]; if (!d || !d.want || d.want.k !== 'plate') return '';
    let bake = false; const parts = d.want.items.map(it => { if (it.b) bake = true; return 't.' + it.i + (it.w ? ' w' : '') + (it.c ? ' c' : '') + (it.f ? ' f' : '') + ' p'; });
    return parts.join(' ') + (bake ? ' b' : '') + ' s';
  }
  const R = { lvl: 'easy', cur: null, t0: 0, tm: 0, score: 0, rounds: 0, best: null, shown: false };

  function render() {
    const body = $('#unplugBody');
    let h = '<div class="sec"><h3>' + svgUse('i-robot', 'ico') + 'العب دور الروبوت</h3>' +
      '<p>أجمل طريقة لفهم البرمجة: أن تكون أنت الروبوت! اطبع البطاقات وقصّها، ثم صفّوها على الطاولة. المبرمج يرتّب البطاقات، والروبوت ينفّذها <b>حرفياً</b> بأشياء حقيقية أو ألعاب أو قصاصات ورق.</p>' +
      '<div class="row2"><button class="btn tomato" id="uPrint">' + svgUse('i-print', 'ico') + 'اطبع البطاقات</button><button class="btn" id="uRef">' + svgUse('i-play', 'ico') + 'حَكَم المطبخ</button></div>' +
      '<p style="font-size:12.5px;color:var(--mute);margin-top:8px">٤ صفحات A4: بطاقات الأوامر، بطاقات التحكّم، تذاكر الطلبات، وورقة القواعد. لا طابعة؟ اكتبوا البطاقات بأيديكم على أوراق صغيرة.</p></div>';
    h += '<div class="sec"><h3>' + svgUse('c-seq', 'ico') + 'ستّ ألعاب للعائلة والصف</h3><p>كل لعبة تعلّم فكرة من فصول اللعبة — العبوها قبل الفصل أو بعده.</p>';
    ACTS.forEach((a, i) => {
      h += '<div class="act" data-i="' + i + '" style="--cc:' + a.col + '"><button><span class="aic">' + svgUse(a.ico) + '</span><span style="flex:1"><h4>' + a.t + '<small>' + a.s + '</small></h4></span><svg class="ico" style="transform:rotate(90deg);color:var(--dim)"><use href="#i-back"/></svg></button>' +
        '<div class="more"><div class="need">ستحتاجون: ' + a.need + '</div><ol>' + a.steps.map(s => '<li>' + s + '</li>').join('') + '</ol><div class="ask">💬 ناقشوا: ' + a.ask + '</div></div></div>';
    });
    h += '</div>';
    h += '<div class="sec" id="uRefSec"><h3>' + svgUse('i-play', 'ico') + 'حَكَم المطبخ</h3><p>التطبيق هو «الحاسوب»: يسحب طلباً عشوائياً، يحسب الوقت، ويكشف البرنامج الصحيح لتقارنوا به بطاقاتكم.</p>' +
      '<div class="seg" id="uLvl">' + Object.keys(LEVELS3).map(k => '<button data-k="' + k + '" class="' + (k === R.lvl ? 'on' : '') + '">' + LEVELS3[k].n + '</button>').join('') + '</div>' +
      '<div class="ref" id="uBoard"></div></div>';
    body.innerHTML = h;
    refBoard();
  }
  function refBoard() {
    const el = $('#uBoard'); if (!el) return;
    if (!R.cur) {
      el.innerHTML = '<div class="score">الجولات ' + AR(R.rounds) + ' · النقاط ' + AR(R.score) + (R.best != null ? ' · أسرع ' + AR(R.best) + ' ث' : '') + '</div><button class="btn tomato big" id="uDraw" style="min-width:220px">' + svgUse('i-play', 'ic') + '<span>اسحب طلباً</span></button>';
      return;
    }
    const d = FOOD.D[R.cur], prog = KE.parse(progFor(R.cur));
    const words = Cards.words(prog, null);
    el.innerHTML = '<div class="bigtk"><b>' + d.n + '</b>' + dishArt(d.want, 30) +
      '<div style="font-size:12.5px;color:var(--mute)">' + (d.veg ? 'نباتي' : 'فيه لحم') + (d.spicy ? ' · حارّ' : '') + '</div>' +
      (R.shown ? '<div class="steps">' + words.map(w => '<span>' + w + '</span>').join('') + '<span style="color:var(--mute);margin-top:4px">(' + AR(KE.count(prog)) + ' بطاقة)</span></div>' : '') + '</div>' +
      '<div class="timer" id="uTimer">' + AR(Math.floor((Date.now() - R.t0) / 1000)) + '</div>' +
      '<div class="row2" style="width:100%;max-width:360px"><button class="btn" id="uShow">' + (R.shown ? 'أخفِ البرنامج' : 'اكشف البرنامج') + '</button><button class="btn tomato" id="uDone">' + svgUse('i-check', 'ico') + 'قُدِّم الطبق!</button></div>' +
      '<button class="btn" id="uSkip" style="margin-top:2px">طلب آخر</button>';
  }
  function draw() {
    const ds = LEVELS3[R.lvl].d; let id; do { id = ds[Math.floor(Math.random() * ds.length)]; } while (id === R.cur && ds.length > 1);
    R.cur = id; R.t0 = Date.now(); R.shown = false; Snd.ding(); refBoard();
    clearInterval(R.tm); R.tm = setInterval(() => { const t = $('#uTimer'); if (!t || curScreen !== 'unplug') { clearInterval(R.tm); return; } t.textContent = AR(Math.floor((Date.now() - R.t0) / 1000)); }, 500);
  }
  function done() {
    const s = Math.floor((Date.now() - R.t0) / 1000); clearInterval(R.tm);
    R.rounds++; R.score += R.shown ? 1 : 3; if (!R.shown && (R.best == null || s < R.best)) R.best = s;
    Snd.serve(); setTimeout(() => Snd.happy(), 250); domConfetti();
    toast('أحسنتم! ' + (R.shown ? '+١ (بعد كشف البرنامج)' : '+٣ نقاط') + ' — ' + AR(s) + ' ثانية', 'good');
    R.cur = null; refBoard();
  }

  /* ---------- print kit ---------- */
  function card(k, ico, t, sub, iconHtml) {
    return '<div class="kcard"><span class="kci" style="background:' + KC[k] + '22;color:' + KC[k] + '">' + (iconHtml || svgUse(ico)) + '</span><span>' + t + (sub ? '<small>' + sub + '</small>' : '') + '</span></div>';
  }
  function kit() {
    const ing = ['bread', 'cheese', 'tomato', 'lettuce', 'cucumber', 'potato', 'falafel', 'chicken', 'egg'];
    let p1 = '', p2 = '', p3 = '';
    ing.forEach(i => { p1 += card('take', '', 'خذ ' + FOOD.ING[i].n, 'من المخزن', FOOD.icon(i, 40)); });
    [['prep', 'a-wash', 'اغسل', 'في المغسلة'], ['prep', 'a-wash', 'اغسل', 'في المغسلة'], ['prep', 'a-chop', 'قطّع', 'على اللوح'], ['prep', 'a-chop', 'قطّع', 'على اللوح'], ['prep', 'a-fry', 'اقلِ', 'في المقلاة'],
      ['plate', 'a-put', 'ضع على الطبق', ''], ['plate', 'a-put', 'ضع على الطبق', ''], ['plate', 'a-put', 'ضع على الطبق', ''], ['plate', 'a-bake', 'اخبز', 'الطبق كلّه في الفرن'], ['plate', 'a-serve', 'قدّم', 'للزبون'], ['plate', 'a-serve', 'قدّم', 'للزبون'], ['prep', 'a-wait', 'انتظر', 'ثانية واحدة']]
      .forEach(c => { p1 += card(c[0], c[1], c[2], c[3]); });
    [['rep', 'a-rep', 'كرّر ___ مرّات', 'ابدأ هنا'], ['rep', 'a-rep', 'كرّر ___ مرّات', 'ابدأ هنا'], ['rep', 'a-rep', '⟵ نهاية التكرار', 'عُد إلى «كرّر»'], ['rep', 'a-rep', '⟵ نهاية التكرار', 'عُد إلى «كرّر»'],
      ['if', 'a-if', 'إذا ________', 'افعل ما بعدها'], ['if', 'a-if', 'إذا ________', 'افعل ما بعدها'], ['if', 'a-if', 'وإلّا', 'افعل هذا بدلاً منه'], ['if', 'a-if', 'نهاية «إذا»', ''],
      ['while', 'a-while', 'طالما ________', 'كرّر ما دام صحيحاً'], ['while', 'a-while', 'نهاية «طالما»', 'عُد وافحص الشرط'],
      ['fn', 'a-fn', '⭐ وصفة: ________', 'اكتب الخطوات على الظهر'], ['fn', 'a-fn', '⭐ وصفة: ________', 'اكتب الخطوات على الظهر'], ['fn', 'a-fn', '⭐ نفّذ الوصفة', ''],
      ['team', 'a-pass', 'مرّر إلى الرفّ', 'للروبوت الآخر'], ['team', 'a-recv', 'استلم من الرفّ', 'انتظر إن كان فارغاً'], ['team', 'a-pass', 'مرّر إلى الرفّ', ''], ['team', 'a-recv', 'استلم من الرفّ', '']]
      .forEach(c => { p2 += card(c[0], c[1], c[2], c[3]); });
    ['dm', 'tk', 'sh', 'dm'].forEach(b => { const m = { dm: ['دُم', 'صفّق'], tk: ['تك', 'انقر بإصبعك'], sh: ['شش', 'اهمس'] }[b]; p2 += '<div class="kcard"><span class="kci" style="background:#b05ce822;color:#b05ce8">' + svgUse('a-' + b) + '</span><span>' + m[0] + '<small>' + m[1] + '</small></span></div>'; });
    ['cheese_sw', 'ct_sw', 'salad', 'fries', 'falafel_sw', 'chicken_sw', 'pizza', 'manakish', 'fried_egg', 'green_sw', 'fl_wrap', 'sauce_bread'].forEach(id => {
      const d = FOOD.D[id];
      p3 += '<div class="ktk"><b>' + d.n + '</b>' + dishArt(d.want, 34) + '<span style="font-size:9pt;color:#8c6b57">' + (d.veg ? 'نباتي' : 'فيه لحم') + (d.spicy ? ' · حارّ' : '') + '</span></div>';
    });
    const rules = '<div class="krules"><b style="font-size:16pt">قواعد مطبخ الروبوت</b><ol style="padding-inline-start:7mm;margin-top:3mm">' +
      '<li>الروبوت يحمل شيئاً <b>واحداً</b> فقط في يده.</li><li>ينفّذ البطاقات بالترتيب، من الأعلى إلى الأسفل، <b>حرفياً</b>.</li>' +
      '<li>لا يتكلّم ولا يخمّن: إن كانت البطاقة ناقصة يتوقّف ويقول «خطأ!».</li><li>«كرّر ٣» تعني: نفّذ ما بين «كرّر» و«نهاية التكرار» ثلاث مرّات.</li>' +
      '<li>«إذا» تفحص الطلب: إن كان الشرط صحيحاً ينفّذ ما بعدها، وإلّا يقفز إلى «وإلّا».</li><li>«الوصفة» كلمة جديدة: نكتب خطواتها مرّة، ونستعملها كثيراً.</li>' +
      '<li>روبوتان معاً؟ الأداة الواحدة لروبوت واحد في كل مرّة، والرفّ هو مكان التسليم.</li><li>إن أخطأ الطبق: لا نلوم الروبوت… نبحث عن الخطأ في البرنامج! 🐞</li></ol>' +
      '<p style="margin-top:4mm"><b>ألعاب مقترحة:</b> ' + ACTS.map(a => a.t + ' (' + a.s + ')').join(' · ') + '</p>' +
      '<p style="margin-top:3mm;color:#8c6b57">العبوا أونلاين واستعملوا «حَكَم المطبخ»: nizal.pages.dev/kitchen</p></div>';
    const hd = t => '<h2>' + svgUse('i-robot') .replace('<svg', '<svg style="width:9mm;height:9mm;color:#ff5a3c"') + t + '</h2>';
    $('#kit').innerHTML =
      '<div class="kpage">' + hd('بطاقات الأوامر') + '<p class="note">قصّوا على الخطوط المنقّطة. «خذ» تأخذ من المخزن، والباقي يعمل على ما في يد الروبوت.</p><div class="kgrid">' + p1 + '</div></div>' +
      '<div class="kpage">' + hd('بطاقات التحكّم والإيقاع') + '<p class="note">التكرار، الشرط، الوصفات، العمل الجماعي، وبطاقات رقصة التكرار.</p><div class="kgrid">' + p2 + '</div></div>' +
      '<div class="kpage">' + hd('تذاكر الطلبات') + '<p class="note">اسحبوا تذكرة عشوائية: الطبقات مرسومة من الأسفل إلى الأعلى. 💧 مغسول · 🔪 مقطّع · 🔥 مقلي · الفرن مخبوز.</p><div class="kgrid">' + p3 + '</div></div>' +
      '<div class="kpage" style="page-break-after:auto">' + hd('ورقة القواعد') + rules + '</div>';
  }
  function print() {
    kit(); Snd.tap();
    setTimeout(() => { try { window.print(); } catch (e) { toast('الطباعة غير متاحة هنا. جرّب من متصفّح الحاسوب.', 'bad'); } }, 120);
  }

  function wire() {
    const body = $('#unplugBody');
    body.onclick = e => {
      const a = e.target.closest('.act>button'); if (a) { Snd.tap(); a.parentNode.classList.toggle('open'); return; }
      const lv = e.target.closest('#uLvl button'); if (lv) { Snd.tap(); R.lvl = lv.dataset.k; $$('#uLvl button').forEach(b => b.classList.toggle('on', b === lv)); R.cur = null; clearInterval(R.tm); refBoard(); return; }
      const id = (e.target.closest('button') || {}).id;
      if (id === 'uPrint') print();
      else if (id === 'uRef') { Snd.tap(); $('#uRefSec').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
      else if (id === 'uDraw' || id === 'uSkip') draw();
      else if (id === 'uShow') { Snd.tap(); R.shown = !R.shown; refBoard(); }
      else if (id === 'uDone') done();
    };
  }
  return {
    open() { show('unplug'); if (!this.w) { wire(); this.w = 1; } render(); },
    kit, progFor, ACTS,
  };
})();
