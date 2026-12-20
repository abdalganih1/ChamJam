// المهمة 2: أبواب دمشق السبعة
// روبوت يدور حول سور دمشق القديمة ويفتح الأبواب بالترتيب، ببرنامج محدود الطول
// يجبر اللاعب على اكتشاف التكرار وكتابة دوال (إجراءات) متداخلة.
window.DM = window.DM || {};
(function (DM) {
  const h = DM.h;
  const SIZE = 10;
  const GATE_NAMES = ['باب توما', 'باب شرقي', 'باب كيسان', 'باب الصغير', 'باب الجابية', 'باب الفراديس', 'باب السلام'];
  // الأبواب على الحلقة بالترتيب (x,y)
  const GATES = [[4, 1], [7, 1], [8, 4], [8, 7], [5, 8], [2, 8], [1, 5]];
  const START = { x: 1, y: 1, d: 0 }; // d: 0 شرق، 1 جنوب، 2 غرب، 3 شمال
  const GOAL = [1, 4];
  const LIMITS = { main: 6, p1: 5, p2: 5 };
  const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
  const TOKENS = {
    F: { label: '⬆', name: 'تقدّم' },
    L: { label: '↶', name: 'استدر يساراً' },
    R: { label: '↷', name: 'استدر يميناً' },
    A: { label: '🔑', name: 'افتح الباب الذي أمامك' },
    P1: { label: 'د1', name: 'نفّذ الدالة 1' },
    P2: { label: 'د2', name: 'نفّذ الدالة 2' }
  };

  function cellType(x, y) {
    const gi = GATES.findIndex(([gx, gy]) => gx === x && gy === y);
    if (gi >= 0) return { t: 'gate', gi };
    if (x === GOAL[0] && y === GOAL[1]) return { t: 'goal' };
    const ring = (x >= 1 && x <= 8 && y >= 1 && y <= 8) && (x === 1 || x === 8 || y === 1 || y === 8);
    if (ring) return { t: 'path' };
    if (x > 1 && x < 8 && y > 1 && y < 8) return { t: 'city' };
    return { t: 'wall' };
  }

  // يحوّل البرنامج إلى قائمة خطوات مسطحة مع مصدر كل خطوة (لإضاءة الأمر الجاري)
  function flatten(progs) {
    const out = [];
    function run(name, depth) {
      if (depth > 12) throw new Error('الدوال تستدعي بعضها بلا نهاية!');
      progs[name].forEach((t, i) => {
        if (out.length > 400) throw new Error('البرنامج طويل جداً.');
        if (t === 'P1' || t === 'P2') { out.push({ t: 'call', src: [name, i] }); run(t.toLowerCase(), depth + 1); }
        else out.push({ t, src: [name, i] });
      });
    }
    run('main', 0);
    return out;
  }

  DM.missionGates = {
    mount(root, api) {
      const progs = { main: [], p1: [], p2: [] };
      let active = 'main', timer = null, runs = 0, robot, open;

      const intro = h('div', { class: 'card' },
        h('h3', {}, 'روبوت الأسوار'),
        h('p', {}, 'عادت الكهرباء، فاستيقظ روبوت صيانة قديم عند زاوية السور. أقفال الأبواب السبعة إلكترونية وقد أعاد System Zero ضبطها: يجب أن تُفتح بالترتيب، وأي باب يُفتح قبل دوره يطلق إنذاراً.'),
        h('p', {}, 'ذاكرة الروبوت صغيرة جداً: البرنامج الرئيسي 6 أوامر فقط، وكل دالة 5 أوامر. لن تكفي الأوامر المباشرة، فابحث عن النمط المتكرر في الطريق وضعه في دالة. ويمكن لدالة أن تستدعي دالة أخرى.'),
        h('p', { class: 'muted' }, 'الهدف: افتح الأبواب السبعة بالترتيب ثم أوصل الروبوت إلى المربع الذهبي (سفح قاسيون).'));
      const layout = h('div', { class: 'gates-layout' });
      const boardCard = h('div', { class: 'card' });
      const codeCard = h('div', { class: 'card' });
      const out = h('div', { class: 'msg hidden' });
      layout.append(boardCard, codeCard);
      root.append(intro, layout, out);

      function resetWorld() { robot = { ...START }; open = 0; }
      resetWorld();

      function renderBoard() {
        boardCard.innerHTML = '';
        const cs = 'min(30px, 6.4vw)';
        const board = h('div', { class: 'board', style: `grid-template-columns:repeat(${SIZE}, ${cs})` });
        for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
          const c = cellType(x, y);
          let cls = 'cell ' + c.t;
          if (c.t === 'gate' && c.gi < open) cls += ' open';
          if (x === START.x && y === START.y) cls += ' start';
          const el = h('div', { class: cls, style: `width:${cs};height:${cs}`, title: c.t === 'gate' ? GATE_NAMES[c.gi] : '' });
          if (c.t === 'gate') el.append(h('span', { class: 'g' }, String(c.gi + 1)));
          if (c.t === 'goal') el.append(h('span', { class: 'g' }, '★'));
          if (c.t === 'city' && x === 4 && y === 4) el.append(h('span', { class: 'g' }, '🕌'));
          if (robot.x === x && robot.y === y) el.append(h('div', { class: 'robot', style: `transform:rotate(${((robot.d + 1) % 4) * 90}deg)` }));
          board.append(el);
        }
        boardCard.append(h('div', { class: 'iso-wrap' }, board),
          h('div', { class: 'muted', style: 'font-size:13px' },
            GATE_NAMES.map((n, i) => `${i + 1}. ${n}${i < open ? ' ✓' : ''}`).join(' · ')));
      }

      function renderCode(hl) {
        codeCard.innerHTML = '';
        for (const name of ['main', 'p1', 'p2']) {
          const title = { main: 'البرنامج الرئيسي', p1: 'الدالة 1 (د1)', p2: 'الدالة 2 (د2)' }[name];
          const box = h('div', { class: 'prog' + (active === name ? ' active' : ''), onclick: () => { active = name; renderCode(); } },
            h('h4', {}, h('span', {}, title), h('span', { class: 'muted' }, `${progs[name].length}/${LIMITS[name]}`)));
          const slots = h('div', { class: 'slots' });
          progs[name].forEach((t, i) => {
            const isRun = hl && hl[0] === name && hl[1] === i;
            slots.append(h('span', {
              class: 'tok' + (isRun ? ' run' : ''), title: 'اضغط للحذف',
              onclick: (e) => { e.stopPropagation(); if (timer) return; progs[name].splice(i, 1); renderCode(); }
            }, TOKENS[t].label));
          });
          box.append(slots);
          codeCard.append(box);
        }
        const pal = h('div', { class: 'palette' });
        for (const k in TOKENS) pal.append(h('button', { title: TOKENS[k].name, onclick: () => add(k), disabled: !!timer }, TOKENS[k].label));
        codeCard.append(h('div', { class: 'muted', style: 'font-size:13px' }, 'اختر البرنامج ثم أضف الأوامر. اضغط على أمر لحذفه.'), pal,
          h('div', { class: 'row', style: 'margin-top:10px' },
            h('button', { class: 'primary', onclick: run, disabled: !!timer }, '▶ شغّل'),
            h('button', { onclick: stop }, '■ أوقف وأعد الروبوت'),
            h('span', { class: 'muted' }, `محاولات: ${runs}`)),
          h('div', { class: 'muted', style: 'font-size:12px;margin-top:6px' },
            Object.values(TOKENS).map(t => `${t.label} ${t.name}`).join(' · ')));
      }

      function add(k) {
        if (progs[active].length >= LIMITS[active]) return DM.msg(out, 'امتلأت ذاكرة هذا الجزء. هل يمكن نقل التكرار إلى دالة؟', 'bad');
        progs[active].push(k); out.classList.add('hidden'); renderCode();
      }

      function stop() { clearInterval(timer); timer = null; resetWorld(); renderBoard(); renderCode(); }

      function fail(text) { clearInterval(timer); timer = null; DM.msg(out, text, 'bad'); renderCode(); }

      function run() {
        let steps;
        try { steps = flatten(progs); } catch (e) { return DM.msg(out, e.message, 'bad'); }
        if (!steps.length) return DM.msg(out, 'البرنامج الرئيسي فارغ.', 'bad');
        runs++; resetWorld(); out.classList.add('hidden'); renderBoard();
        let i = 0;
        timer = setInterval(() => {
          if (i >= steps.length) {
            const left = 7 - open;
            return fail(left ? `انتهى البرنامج وبقي ${left} أبواب مغلقة.` : 'فُتحت الأبواب كلها، لكن الروبوت لم يصل إلى المربع الذهبي.');
          }
          const s = steps[i++];
          renderCode(s.src);
          if (s.t === 'call') return;
          if (s.t === 'L') robot.d = (robot.d + 3) % 4;
          else if (s.t === 'R') robot.d = (robot.d + 1) % 4;
          else {
            const nx = robot.x + DX[robot.d], ny = robot.y + DY[robot.d];
            const c = cellType(nx, ny);
            if (s.t === 'A') {
              if (c.t !== 'gate') return fail('لا يوجد باب أمام الروبوت. يجب أن يقف أمام الباب مباشرة ووجهه إليه.');
              if (c.gi < open) return fail(`${GATE_NAMES[c.gi]} مفتوح أصلاً.`);
              if (c.gi !== open) return fail(`🚨 إنذار! حاولت فتح ${GATE_NAMES[c.gi]} قبل ${GATE_NAMES[open]}.`);
              open++;
            } else { // F
              if (c.t === 'wall' || c.t === 'city') return fail('اصطدم الروبوت بجدار.');
              if (c.t === 'gate' && c.gi >= open) return fail(`${GATE_NAMES[c.gi]} مغلق. افتحه أولاً بالمفتاح 🔑.`);
              robot.x = nx; robot.y = ny;
            }
          }
          renderBoard();
          if (robot.x === GOAL[0] && robot.y === GOAL[1] && open === 7) {
            clearInterval(timer); timer = null;
            const total = progs.main.length + progs.p1.length + progs.p2.length;
            const stars = 1 + (total <= 13 ? 1 : 0) + (runs <= 3 ? 1 : 0);
            renderCode();
            DM.msg(out, `وصل الروبوت إلى سفح قاسيون بعد أن فتح الأبواب السبعة! برنامجك: ${total} أمراً.`, 'ok');
            api.complete(stars);
          }
        }, 260);
      }

      renderBoard(); renderCode();
      return {
        onReward(id) {
          if (id === 'navchip') return { ok: false, text: 'الشريحة تبحث عن أفق مفتوح، لكن هنا أزقة وأسوار. لا أثر لها هنا.' };
          return null;
        },
        destroy() { clearInterval(timer); }
      };
    }
  };
})(window.DM);
