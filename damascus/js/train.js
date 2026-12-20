// المهمة 1: قطار الحجاز الهارب
// قطار بخاري منطلق بلا مكابح رقمية نحو محطة الحجاز. اللاعب يبدّل التروس ويحوّل السكة
// ويضغط الفرامل في اللحظة الصحيحة ليقف على الرصيف قبل الحاجز.
window.DM = window.DM || {};
(function (DM) {
  const h = DM.h;
  const W = 800, H = 450, END = 9000, ZONE = [8840, 8975], LIMIT_T = 70;
  const LANE_Y = [340, 405], LANE_S = [0.74, 0.9];
  const VMAX = [0, 130, 230, 340], TRACTION = [0, 3, 2, 1];
  const SLOPES = [{ a: 1500, b: 2600, g: 1 }, { a: 3800, b: 4500, g: -1 }, { a: 6200, b: 7000, g: 1 }];
  const CURVES = [{ a: 2900, b: 3500, lim: 240 }, { a: 4650, b: 5250, lim: 200 }, { a: 7400, b: 8000, lim: 240 }];
  const OBST = [[1200, 1], [2200, 0], [3300, 1], [4300, 0], [5600, 1], [6050, 0], [6750, 1], [7850, 0], [8400, 1]];
  const FRONT_X = 300;

  DM.missionTrain = {
    mount(root, api) {
      const intro = h('div', { class: 'card' },
        h('h3', {}, '🚂 القطار الهارب'),
        h('p', {}, 'آخر قطار بخاري في سوريا، من أيام خط الحجاز، يحمل "بطارية الطوارئ" التي تحتاجها دمشق. System Zero عطّل مكابحه الذكية، والقطار منطلق نحو محطة الحجاز. أمامك 70 ثانية قبل أن يغلق System Zero بوابات المحطة.'),
        h('p', {}, h('b', {}, 'المهمة: '), 'أوصل القطار وأوقفه داخل المنطقة الخضراء على الرصيف، قبل الحاجز.'),
        h('div', { class: 'tips' },
          h('div', {}, '⚙️ ', h('b', {}, 'ترس 1:'), ' قوة كبيرة وسرعة قليلة.'),
          h('div', {}, '⚙️ ', h('b', {}, 'ترس 3:'), ' سرعة كبيرة وقوة قليلة.'),
          h('div', {}, '⇅ ', h('b', {}, 'حوّل السكة'), ' لتتفادى الصخور.'),
          h('div', {}, '🛑 ', h('b', {}, 'الفرامل:'), ' اضغط مطوّلاً. القطار الثقيل يحتاج مسافة ليقف!')),
        h('p', { class: 'muted' }, 'اكتشف بنفسك: أي ترس يصعد المرتفعات؟ وماذا يحدث في المنعطفات إذا كنت مسرعاً؟'));
      const { cv, ctx } = DM.canvas(W, H);
      const stageWrap = h('div', { class: 'stage' }, cv);
      const gearBtns = [1, 2, 3].map(g => h('button', { class: 'gearbtn', onclick: () => setGear(g) }, 'ترس ' + g));
      const brake = h('button', { class: 'brake' }, '🛑 فرامل');
      const sw = h('button', { class: 'switch', onclick: () => switchLane() }, '⇅ حوّل السكة');
      const startBtn = h('button', { class: 'primary big', onclick: () => start() }, '▶ انطلق');
      const ctrls = h('div', { class: 'ctrls' }, h('div', { class: 'gears' }, gearBtns), sw, brake);
      root.append(stageWrap, h('div', { class: 'row', style: 'justify-content:center;margin:4px 0 10px' }, startBtn), ctrls, intro);

      let S, raf = 0, last = 0, running = false, navchip = false, finished = false;
      function reset() {
        S = { d: 0, v: 0, gear: 1, lane: 1, laneT: 1, braking: false, t: 0, hearts: 3, hit: {}, danger: 0, shake: 0,
          flash: '', flashT: 0, state: 'ready', count: 3, lit: 0.12, smoke: [] };
        updateBtns();
      }
      function setGear(g) { if (!S || S.state !== 'run') return; S.gear = g; DM.beep(220 + g * 80, 0.08, 'square', 0.05); updateBtns(); }
      function switchLane() { if (!S || S.state !== 'run') return; S.lane = 1 - S.lane; DM.beep(500, 0.06, 'triangle'); }
      function updateBtns() { gearBtns.forEach((b, i) => b.classList.toggle('on', S && S.gear === i + 1)); }
      const setBrake = v => e => { e.preventDefault(); if (S) S.braking = v; brake.classList.toggle('on', v); };
      brake.addEventListener('pointerdown', setBrake(true));
      ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => brake.addEventListener(ev, setBrake(false)));
      const onKey = e => {
        if (!S || S.state !== 'run') return;
        if (e.key === '1' || e.key === '2' || e.key === '3') setGear(+e.key);
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); switchLane(); }
        if (e.key === ' ') { e.preventDefault(); S.braking = e.type === 'keydown'; brake.classList.toggle('on', S.braking); }
      };
      window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey);

      function flash(text, kind) { if (S.flash !== text) DM.beep(kind === 'bad' ? 160 : 660, 0.2, 'sawtooth', 0.05); S.flash = text; S.flashT = 1.6; S.flashKind = kind; }

      function start() {
        reset(); S.state = 'count'; startBtn.classList.add('hidden'); running = true;
        last = performance.now(); loop(last);
      }

      function within(list, d) { return list.find(s => d >= s.a && d <= s.b); }

      function step(dt) {
        S.t += dt;
        if (S.state === 'count') { S.count -= dt; if (S.count <= 0) { S.state = 'run'; S.t = 0; DM.beep(880, 0.3); } return; }
        if (S.state === 'won') { S.lit = Math.min(1, S.lit + dt * 0.4); return; }
        if (S.state !== 'run') return;
        const slope = within(SLOPES, S.d), curve = within(CURVES, S.d);
        let target = VMAX[S.gear];
        if (slope && slope.g > 0) {
          if (TRACTION[S.gear] < 2) { target = 45; flash('القاطرة تختنق في الصعود! الصعود يحتاج قوة أكبر', 'bad'); }
          else target *= 0.75;
        }
        if (slope && slope.g < 0) target += 170;
        if (S.braking) S.v = Math.max(0, S.v - 210 * dt);
        else S.v += (target - S.v) * (S.v < target ? 0.55 : 0.35) * dt;
        S.v = Math.max(0, S.v);
        S.d += S.v * dt;
        S.laneT += (S.lane - S.laneT) * Math.min(1, dt * 7);
        // المنعطفات
        if (curve && S.v > curve.lim + 8) {
          S.danger += dt; S.shake = 4;
          flash(`خطر انقلاب! حد المنعطف ${curve.lim}`, 'bad');
          if (S.danger > 0.7) { S.hearts--; S.v = 60; S.danger = 0; S.shake = 14; DM.beep(90, 0.5, 'sawtooth', 0.1); flash('خرجت العربات عن السكة للحظة!', 'bad'); }
        } else S.danger = Math.max(0, S.danger - dt);
        // العوائق
        OBST.forEach(([x, lane], i) => {
          if (!S.hit[i] && S.d >= x && S.d - S.v * dt < x + 1) {
            S.hit[i] = true;
            const cur = S.laneT > 0.5 ? 1 : 0;
            if (cur === lane) { S.hearts--; S.v = 40; S.shake = 16; DM.beep(70, 0.5, 'square', 0.12); flash('اصطدام بالصخور!', 'bad'); }
          }
        });
        S.shake = Math.max(0, S.shake - dt * 30);
        S.flashT -= dt;
        // الدخان
        if (Math.random() < 0.4 + S.v / 400) S.smoke.push({ x: 0, y: 0, r: 4, a: 0.6, vx: -S.v * 0.6 - 20, vy: -30 - Math.random() * 20 });
        S.smoke.forEach(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.r += 14 * dt; p.a -= 0.5 * dt; });
        S.smoke = S.smoke.filter(p => p.a > 0);
        // النهاية
        if (S.hearts <= 0) return lose('تضرر القطار كثيراً وتوقف.');
        if (S.t > LIMIT_T) return lose('أغلق System Zero بوابات المحطة قبل وصولك.');
        if (S.d >= END) return lose('اصطدم القطار بالحاجز! كان عليك أن تبدأ الفرملة أبكر.');
        if (S.d > ZONE[0] && S.v < 1 && S.braking) return win();
        if (S.d > 8000 && S.d < ZONE[0]) flash('المحطة أمامك! استعد للفرملة', 'info');
      }

      function lose(text) {
        S.state = 'lost'; S.flash = text; running = false;
        startBtn.textContent = '↺ حاول من جديد'; startBtn.classList.remove('hidden');
      }
      function win() {
        S.state = 'won'; S.v = 0; DM.beep(523, 0.2); setTimeout(() => DM.beep(659, 0.2), 180); setTimeout(() => DM.beep(784, 0.4), 360);
        if (finished) return; finished = true;
        const stars = 1 + (S.hearts >= 2 ? 1 : 0) + (S.t <= 55 ? 1 : 0);
        setTimeout(() => api.complete(stars, `وقف القطار على رصيف محطة الحجاز بعد ${S.t.toFixed(1)} ثانية، وبطارية الطوارئ وصلت. أضاءت المحطة لأول مرة منذ بداية العطل.`), 1800);
      }

      // ---------------- الرسم ----------------
      function sx(wx) { return FRONT_X + (wx - S.d); }
      function draw() {
        ctx.save();
        if (S.shake) ctx.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake);
        DM.drawSky(ctx, W, H, S.lit * 0.5, S.t);
        // قاسيون بعيد
        ctx.save(); ctx.translate(-S.d * 0.02 % 40, 0); DM.drawQasioun(ctx, W + 40, 250, 70, S.lit * 0.7, S.t, { glimmer: true }); ctx.restore();
        // أفق المدينة متكرر
        const off = (S.d * 0.2) % 800;
        ctx.save(); ctx.translate(-off, 0); DM.drawSkyline(ctx, 800, 305, S.lit * 0.6, 3, 0.8); ctx.translate(800, 0); DM.drawSkyline(ctx, 800, 305, S.lit * 0.6, 3, 0.8); ctx.restore();
        // محطة الحجاز تقترب في النهاية
        const stx = 470 + (END - 60 - S.d) * 0.55;
        if (stx < W + 200) DM.drawHejaz(ctx, stx, 318, 0.95, S.lit, S.t);
        // الأرض
        const gg = ctx.createLinearGradient(0, 300, 0, H);
        gg.addColorStop(0, DM.rgb(DM.mix([22, 20, 18], [150, 120, 80], S.lit * 0.6)));
        gg.addColorStop(1, DM.rgb(DM.mix([12, 10, 9], [100, 80, 55], S.lit * 0.6)));
        ctx.fillStyle = gg; ctx.fillRect(0, 312, W, H - 312);
        // المنحدرات: تلوين خفيف للأرض
        SLOPES.forEach(s => {
          const a = sx(s.a), b = sx(s.b);
          if (b < 0 || a > W) return;
          ctx.fillStyle = s.g > 0 ? 'rgba(255,140,60,0.10)' : 'rgba(80,160,255,0.10)';
          ctx.fillRect(a, 312, b - a, H - 312);
        });
        CURVES.forEach(c => {
          const a = sx(c.a), b = sx(c.b);
          if (b < 0 || a > W) return;
          ctx.fillStyle = 'rgba(255,60,60,0.10)'; ctx.fillRect(a, 312, b - a, H - 312);
        });
        // أعمدة التلغراف
        for (let k = Math.floor((S.d - 400) / 260); k < (S.d + 700) / 260; k++) {
          const x = sx(k * 260);
          ctx.fillStyle = '#2b2118'; ctx.fillRect(x, 270, 4, 48);
          ctx.fillRect(x - 10, 274, 24, 3);
        }
        // السكتان
        LANE_Y.forEach((y, li) => {
          const s = LANE_S[li];
          ctx.fillStyle = '#3a2c20';
          for (let k = Math.floor((S.d - 400) / 26); k < (S.d + 600) / 26; k++) ctx.fillRect(sx(k * 26), y - 2, 14 * s, 8 * s);
          ctx.fillStyle = '#8a8f98'; ctx.fillRect(0, y - 4, W, 2.5); ctx.fillRect(0, y + 3, W, 2.5);
        });
        // منطقة التوقف والحاجز
        const za = sx(ZONE[0]), zb = sx(ZONE[1]), bx = sx(END + 20);
        if (za < W + 50) {
          ctx.fillStyle = 'rgba(46,204,113,0.35)'; ctx.fillRect(za, 330, zb - za, 80);
          ctx.fillStyle = '#c0392b'; ctx.fillRect(bx, 300, 12, 110);
          ctx.fillStyle = '#fff'; for (let k = 0; k < 5; k++) ctx.fillRect(bx, 306 + k * 22, 12, 8);
        }
        // لافتات تحذير
        const signs = [...SLOPES.map(s => ({ x: s.a - 380, t: s.g > 0 ? '⛰ صعود' : '⬇ نزول' })), ...CURVES.map(c => ({ x: c.a - 380, t: '↪ ' + c.lim }))];
        signs.forEach(sg => {
          const x = sx(sg.x); if (x < -60 || x > W + 60) return;
          ctx.fillStyle = '#4a3a28'; ctx.fillRect(x, 290, 3, 36);
          ctx.fillStyle = '#f1c40f'; ctx.fillRect(x - 40, 262, 84, 30);
          ctx.fillStyle = '#111'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(sg.t, x + 2, 284);
        });
        // العوائق
        OBST.forEach(([x, lane], i) => {
          const X = sx(x), y = LANE_Y[lane], s = LANE_S[lane];
          if (X < -60 || X > W + 80) return;
          if (navchip && X > FRONT_X && X < FRONT_X + 650) { ctx.fillStyle = 'rgba(74,163,255,.25)'; ctx.fillRect(X - 30, y - 30, 60, 40); }
          ctx.fillStyle = S.hit[i] ? '#3b3b3b' : '#6b5a4a';
          ctx.beginPath(); ctx.ellipse(X, y - 6 * s, 22 * s, 16 * s, 0, 0, 7); ctx.fill();
          ctx.fillStyle = '#4a3d31'; ctx.beginPath(); ctx.ellipse(X + 14 * s, y - 2 * s, 14 * s, 10 * s, 0, 0, 7); ctx.fill();
          ctx.fillStyle = '#e74c3c'; ctx.beginPath(); ctx.arc(X - 4, y - 24 * s, 3, 0, 7); ctx.fill();
        });
        // القطار (بين السكتين حسب laneT)
        const ty = LANE_Y[0] + (LANE_Y[1] - LANE_Y[0]) * S.laneT;
        const ts = LANE_S[0] + (LANE_S[1] - LANE_S[0]) * S.laneT;
        const tx = FRONT_X - 104 * ts;
        // دخان
        S.smoke.forEach(p => { ctx.fillStyle = `rgba(200,200,210,${p.a * 0.5})`; ctx.beginPath(); ctx.arc(tx + 66 * ts + p.x, ty - 70 * ts + p.y, p.r, 0, 7); ctx.fill(); });
        ctx.save();
        if (S.danger > 0) { ctx.translate(tx, ty); ctx.rotate(Math.sin(S.t * 40) * 0.03); ctx.translate(-tx, -ty); }
        DM.drawTrain(ctx, tx, ty, ts, S.t, { speed: S.v, lit: S.lit > 0.5 });
        ctx.restore();
        if (S.braking && S.v > 0) { ctx.fillStyle = '#ffcc33'; for (let k = 0; k < 4; k++) ctx.fillRect(tx + Math.random() * 90 * ts, ty - 4 + Math.random() * 4, 3, 2); }
        ctx.restore();
        hud();
      }

      function hud() {
        ctx.direction = 'rtl';
        // عداد السرعة
        const cx = 70, cy = 78;
        ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.beginPath(); ctx.arc(cx, cy, 56, 0, 7); ctx.fill();
        ctx.lineWidth = 8;
        [[0, 0.55, '#2ecc71'], [0.55, 0.75, '#f1c40f'], [0.75, 1, '#e74c3c']].forEach(([a, b, c]) => {
          ctx.strokeStyle = c; ctx.beginPath(); ctx.arc(cx, cy, 44, Math.PI * (0.8 + a * 1.4), Math.PI * (0.8 + b * 1.4)); ctx.stroke();
        });
        const frac = Math.min(1, S.v / 520);
        const ang = Math.PI * (0.8 + frac * 1.4);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ang) * 40, cy + Math.sin(ang) * 40); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.font = 'bold 24px sans-serif';
        ctx.fillText(Math.round(S.v), cx, cy + 32);
        ctx.font = '11px sans-serif'; ctx.fillText('السرعة', cx, cy + 44);
        ctx.font = 'bold 18px sans-serif'; ctx.fillText('ترس ' + S.gear, cx, cy - 10);
        // قلوب ووقت
        ctx.textAlign = 'right'; ctx.font = 'bold 28px sans-serif';
        ctx.fillText('❤'.repeat(Math.max(0, S.hearts)) + '♡'.repeat(3 - Math.max(0, S.hearts)), W - 16, 32);
        const left = Math.max(0, LIMIT_T - (S.state === 'run' || S.state === 'lost' || S.state === 'won' ? S.t : 0));
        ctx.fillStyle = left < 15 ? '#ff6b5b' : '#fff';
        ctx.fillText('⏱ ' + left.toFixed(0), W - 16, 70);
        // شريط التقدم
        ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillRect(150, 18, 470, 10);
        ctx.fillStyle = '#4aa3ff'; ctx.fillRect(150, 18, 470 * Math.min(1, S.d / END), 10);
        ctx.fillStyle = '#2ecc71'; ctx.fillRect(150 + 470 * ZONE[0] / END, 18, 470 * (ZONE[1] - ZONE[0]) / END, 10);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 16px sans-serif'; ctx.textAlign = 'right'; ctx.fillText('محطة الحجاز 🚉', 620, 48);
        // رسائل
        if (S.state === 'count') { big(S.count > 0 ? Math.ceil(S.count) : 'انطلق!'); }
        else if (S.state === 'lost') banner(S.flash, '#c0392b');
        else if (S.state === 'won') banner('🎉 وقف القطار على الرصيف!', '#1e8449');
        else if (S.state === 'ready') banner('اضغط "انطلق" للبدء', '#1d2a3a');
        else if (S.flashT > 0) banner(S.flash, S.flashKind === 'bad' ? 'rgba(192,57,43,.85)' : 'rgba(29,90,140,.85)');
      }
      function big(t) { ctx.fillStyle = '#fff'; ctx.font = 'bold 80px sans-serif'; ctx.textAlign = 'center'; ctx.fillText(t, W / 2, H / 2); }
      function banner(t, bg) {
        ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center';
        const w = Math.min(W - 20, ctx.measureText(t).width + 40);
        ctx.fillStyle = bg; ctx.fillRect(W / 2 - w / 2, 140, w, 50);
        ctx.fillStyle = '#fff'; ctx.fillText(t, W / 2, 174);
      }

      function loop(now) {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        step(dt); draw();
        if (running || S.state === 'won' && S.lit < 1) raf = requestAnimationFrame(loop);
      }

      reset(); draw();
      DM._test = { S: () => S, setGear, switchLane };
      return {
        onReward(id) {
          if (id === 'navchip') { navchip = true; draw(); return { ok: true, text: 'الشريحة تضيء الصخور على السكة قبل أن تصل إليها بمسافة طويلة.' }; }
          return null;
        },
        destroy() { running = false; cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); }
      };
    }
  };
})(window.DM);
