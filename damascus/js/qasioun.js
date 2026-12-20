// المهمة 3: قاسيون، معركة النواة
// كشّاف محطة الحجاز يطلق شعاع نور. يدير اللاعب مرايا على سفح قاسيون ليوجّه الشعاع
// عبر فتحات درع النواة الدوّار (زاوية السقوط = زاوية الانعكاس)، قبل أن تُطفئ نبضات الظلام المدينة.
window.DM = window.DM || {};
(function (DM) {
  const h = DM.h;
  const W = 800, H = 450;
  const SRC = { x: 112, y: 398 };
  const CORE = { x: 560, y: 72 }, CORE_R = 20, RING = 36, HALF = 30;
  const PHASES = [
    { mirrors: [[420, 360]], rocks: [], gaps: 3, gw: 60, spin: 0.6, pulse: 4.2, aim: [420, 360] },
    { mirrors: [[430, 372], [250, 212]], rocks: [[488, 235, 28]], gaps: 2, gw: 50, spin: 0.9, pulse: 3.8, aim: [430, 372] },
    { mirrors: [[330, 412], [650, 322], [420, 190]], rocks: [[440, 300, 30], [600, 200, 26]], gaps: 2, gw: 42, spin: 1.25, pulse: 3.3, aim: [330, 412] }
  ];
  const ang = (a) => { a %= Math.PI * 2; return a < 0 ? a + Math.PI * 2 : a; };
  const adiff = (a, b) => { let d = ang(a - b); return d > Math.PI ? Math.PI * 2 - d : d; };

  DM.missionQasioun = {
    mount(root, api) {
      const intro = h('div', { class: 'card' },
        h('h3', {}, '⛰️ قلب الظلام'),
        h('p', {}, 'على قمة قاسيون، ملتصقة ببرج البث، تنبض نواة System Zero. درعها يدور، ومع كل نبضة تنزل موجة ظلام نحو دمشق وتطفئ أنوارها.'),
        h('p', {}, 'بطارية قطار الحجاز شغّلت الكشّاف القديم على سطح المحطة. ', h('b', {}, 'اسحب المرايا لتدويرها'), ' (أو اضغط عليها) حتى يصل الشعاع إلى النواة عبر فتحات الدرع.'),
        h('p', { class: 'muted' }, 'سر المرايا: زاوية السقوط تساوي زاوية الانعكاس. ثلاث جولات، وكل جولة أصعب.'));
      const { cv, ctx } = DM.canvas(W, H);
      const retry = h('button', { class: 'primary big hidden', onclick: () => { startPhase(S.phase); retry.classList.add('hidden'); } }, '↺ أعد الجولة');
      root.append(h('p', { class: 'goal' }, '👆 اسحب المرايا لتدويرها، ووجّه الشعاع إلى النواة عبر فتحات الدرع الدوّار.'), h('div', { class: 'stage' }, cv), h('div', { class: 'row', style: 'justify-content:center;margin-top:10px' }, retry), intro);

      let S, raf, last = performance.now(), finished = false;
      function startPhase(p) {
        const P = PHASES[p];
        S = Object.assign(S || {}, {
          phase: p, P, hp: 100, city: S && S.city != null ? Math.max(S.city, 60) : 100, rot: 0, pulses: [], pulseT: P.pulse,
          mirrors: P.mirrors.map(([x, y], i) => ({ x, y, a: 0.3 + i * 1.1 })), sel: -1, state: 'play', beam: [], hitting: false,
          banner: `الجولة ${p + 1} من 3`, bannerT: 1.8, sparks: [], t: S ? S.t : 0, lit: 0.12, angleInfo: null
        });
      }
      startPhase(0);

      // سحب المرايا
      let drag = null;
      cv.addEventListener('pointerdown', e => {
        if (S.state !== 'play') return;
        const p = cv.pos(e);
        const i = S.mirrors.findIndex(m => Math.hypot(m.x - p.x, m.y - p.y) < 38);
        if (i < 0) return;
        S.sel = i; drag = { i, moved: false, p0: p };
        cv.setPointerCapture(e.pointerId);
      });
      cv.addEventListener('pointermove', e => {
        if (!drag) return;
        const p = cv.pos(e), m = S.mirrors[drag.i];
        if (Math.hypot(p.x - drag.p0.x, p.y - drag.p0.y) > 6) drag.moved = true;
        if (drag.moved && Math.hypot(p.x - m.x, p.y - m.y) > 10) m.a = Math.atan2(p.y - m.y, p.x - m.x);
      });
      cv.addEventListener('pointerup', () => {
        if (drag && !drag.moved) { S.mirrors[drag.i].a += Math.PI / 12; DM.beep(520, 0.04, 'triangle', 0.04); }
        drag = null;
      });

      // تتبع الشعاع
      function trace() {
        let p = { x: SRC.x, y: SRC.y };
        const aim = S.P.aim;
        let d = { x: aim[0] - p.x, y: aim[1] - p.y }; const n0 = Math.hypot(d.x, d.y); d.x /= n0; d.y /= n0;
        const pts = [{ ...p }];
        let lastMirror = -1, result = 'miss', info = null;
        for (let bounce = 0; bounce < 8; bounce++) {
          let best = { t: 2000, type: 'edge' };
          S.mirrors.forEach((m, i) => {
            if (i === lastMirror) return;
            const ux = Math.cos(m.a), uy = Math.sin(m.a);
            const den = d.x * (-uy) - d.y * (-ux);
            if (Math.abs(den) < 1e-9) return;
            const wx = m.x - p.x, wy = m.y - p.y;
            const t = (wx * (-uy) - wy * (-ux)) / den;
            const s = (d.x * wy - d.y * wx) / den;
            if (t > 0.01 && Math.abs(s) <= HALF && t < best.t) best = { t, type: 'mirror', i };
          });
          const circ = (cx, cy, r) => {
            const fx = p.x - cx, fy = p.y - cy;
            const b = fx * d.x + fy * d.y, c = fx * fx + fy * fy - r * r, disc = b * b - c;
            if (disc < 0) return null;
            const t = -b - Math.sqrt(disc);
            return t > 0.01 ? t : null;
          };
          S.P.rocks.forEach(([x, y, r]) => { const t = circ(x, y, r); if (t && t < best.t) best = { t, type: 'rock' }; });
          const tr = circ(CORE.x, CORE.y, RING); if (tr && tr < best.t) best = { t: tr, type: 'ring' };
          p = { x: p.x + d.x * best.t, y: p.y + d.y * best.t };
          pts.push({ ...p });
          if (best.type === 'mirror') {
            const m = S.mirrors[best.i];
            const nx = -Math.sin(m.a), ny = Math.cos(m.a);
            const dot = d.x * nx + d.y * ny;
            if (best.i === S.sel) info = Math.round(Math.acos(Math.min(1, Math.abs(dot))) * 180 / Math.PI);
            d = { x: d.x - 2 * dot * nx, y: d.y - 2 * dot * ny };
            lastMirror = best.i; continue;
          }
          if (best.type === 'ring') {
            const th = Math.atan2(p.y - CORE.y, p.x - CORE.x);
            let open = false;
            for (let k = 0; k < S.P.gaps; k++) if (adiff(th, S.rot + k * Math.PI * 2 / S.P.gaps) < S.P.gw * Math.PI / 360) open = true;
            if (open) { pts.push({ x: CORE.x, y: CORE.y }); result = 'core'; }
            else result = 'shield';
          } else if (best.type === 'rock') result = 'rock';
          break;
        }
        S.angleInfo = info;
        return { pts, result };
      }

      function step(dt) {
        S.t += dt; S.bannerT -= dt;
        if (S.state === 'final') {
          S.lit = Math.min(1, S.lit + dt * 0.35);
          S.sparks.forEach(s => { s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 60 * dt; s.a -= dt * 0.5; });
          if (S.lit >= 1 && !finished) {
            finished = true;
            api.complete(1 + (S.city >= 50 ? 1 : 0) + (S.retries ? 0 : 1), 'تحطمت نواة System Zero، وعاد البث من قاسيون. أنوار دمشق تشتعل حياً بعد حي، من الجبل حتى الجامع الأموي ومحطة الحجاز.');
          }
          return;
        }
        if (S.state !== 'play') return;
        S.rot += S.P.spin * dt;
        const b = trace(); S.beam = b.pts; S.hitting = b.result === 'core';
        if (S.hitting) {
          S.hp -= 42 * dt;
          if (Math.random() < 0.6) S.sparks.push({ x: CORE.x, y: CORE.y, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160, a: 1 });
          if (Math.random() < 0.15) DM.beep(900 + Math.random() * 300, 0.05, 'square', 0.03);
        }
        if (b.result === 'shield' && Math.random() < 0.3) S.sparks.push({ x: b.pts[b.pts.length - 1].x, y: b.pts[b.pts.length - 1].y, vx: (Math.random() - 0.5) * 80, vy: (Math.random() - 0.5) * 80, a: 0.7 });
        S.sparks.forEach(s => { s.x += s.vx * dt; s.y += s.vy * dt; s.a -= dt * 1.5; });
        S.sparks = S.sparks.filter(s => s.a > 0);
        // نبضات الظلام
        S.pulseT -= dt;
        if (S.pulseT <= 0) { S.pulseT = S.P.pulse; S.pulses.push({ r: RING }); DM.beep(70, 0.4, 'sine', 0.12); }
        S.pulses.forEach(p => p.r += 150 * dt);
        S.pulses = S.pulses.filter(p => {
          if (p.r > 360) { S.city -= 9; return false; }
          return true;
        });
        if (S.hp <= 0) {
          DM.beep(660, 0.2); DM.beep(990, 0.3);
          if (S.phase < 2) { const city = S.city; startPhase(S.phase + 1); S.city = Math.min(100, city + 15); S.banner = 'الدرع تشقق! الجولة ' + (S.phase + 1); S.bannerT = 2; }
          else {
            S.state = 'final'; S.pulses = [];
            for (let k = 0; k < 90; k++) S.sparks.push({ x: CORE.x, y: CORE.y, vx: (Math.random() - 0.5) * 420, vy: (Math.random() - 0.5) * 420, a: 1.6 });
            [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => DM.beep(f, 0.3), i * 160));
          }
        }
        if (S.city <= 0) { S.state = 'lost'; S.retries = (S.retries || 0) + 1; S.city = 0; retry.classList.remove('hidden'); }
      }

      function draw() {
        const lit = S.lit;
        DM.drawSky(ctx, W, H, lit * 0.8, S.t);
        DM.drawQasioun(ctx, W, 400, 140, lit, S.t, { glimmer: true });
        // المدينة في الأسفل (تضيء مع عدّاد المدينة)
        const cityLit = S.state === 'final' ? lit : 0.1 + 0.25 * (S.city / 100);
        DM.drawSkyline(ctx, W, 432, cityLit, 5, 0.7);
        DM.drawUmayyad(ctx, 420, 446, 0.3, cityLit, S.t, { noFloor: true, noTreasury: true, jesusGlow: true });
        DM.drawHejaz(ctx, 112, 448, 0.38, Math.max(cityLit, 0.5), S.t);
        ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(0, 446, W, 4);
        // الصخور
        S.P.rocks.forEach(([x, y, r]) => {
          ctx.fillStyle = '#4b4037'; ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.85, 0, 0, 7); ctx.fill();
          ctx.fillStyle = '#62554a'; ctx.beginPath(); ctx.ellipse(x - r * 0.3, y - r * 0.3, r * 0.45, r * 0.35, 0, 0, 7); ctx.fill();
        });
        // نبضات الظلام
        S.pulses.forEach(p => {
          ctx.strokeStyle = `rgba(150,0,40,${0.6 * (1 - p.r / 380)})`; ctx.lineWidth = 10;
          ctx.beginPath(); ctx.arc(CORE.x, CORE.y, p.r, 0, 7); ctx.stroke();
        });
        // الشعاع
        if (S.state !== 'final' && S.beam.length) {
          ctx.lineCap = 'round';
          [[10, 'rgba(255,230,140,.18)'], [5, 'rgba(255,230,140,.5)'], [2, '#fff8d0']].forEach(([w, c]) => {
            ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath();
            S.beam.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.stroke();
          });
        }
        // الكشاف
        ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.arc(SRC.x, SRC.y, 7, 0, 7); ctx.fill();
        ctx.fillStyle = '#ffe9a0'; ctx.beginPath(); ctx.arc(SRC.x, SRC.y, 4, 0, 7); ctx.fill();
        // المرايا
        S.mirrors.forEach((m, i) => {
          ctx.save(); ctx.translate(m.x, m.y);
          ctx.fillStyle = i === S.sel ? 'rgba(74,163,255,.25)' : 'rgba(255,255,255,.08)';
          ctx.beginPath(); ctx.arc(0, 0, 36, 0, 7); ctx.fill();
          ctx.rotate(m.a);
          ctx.fillStyle = '#6b4f2a'; ctx.fillRect(-HALF - 3, 2, HALF * 2 + 6, 6);
          ctx.fillStyle = '#cfe8ff'; ctx.fillRect(-HALF, -3, HALF * 2, 5);
          ctx.restore();
          ctx.fillStyle = '#6b4f2a'; ctx.fillRect(m.x - 2, m.y + 4, 4, 14);
        });
        if (S.angleInfo != null && S.sel >= 0) {
          const m = S.mirrors[S.sel];
          ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillRect(m.x - 110, m.y - 72, 220, 30);
          ctx.fillStyle = '#9fd3ff'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(`سقوط ${S.angleInfo}° = انعكاس ${S.angleInfo}°`, m.x, m.y - 51);
        }
        // النواة
        if (S.state !== 'final') {
          const pulse = 1 + 0.1 * Math.sin(S.t * 6);
          const g = ctx.createRadialGradient(CORE.x, CORE.y, 2, CORE.x, CORE.y, CORE_R * 2.2 * pulse);
          g.addColorStop(0, S.hitting ? '#fff' : '#ff4466'); g.addColorStop(0.5, 'rgba(200,0,50,.8)'); g.addColorStop(1, 'rgba(120,0,30,0)');
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(CORE.x, CORE.y, CORE_R * 2.2 * pulse, 0, 7); ctx.fill();
          ctx.lineWidth = 7; ctx.strokeStyle = '#7d8592';
          const gw = S.P.gw * Math.PI / 180;
          for (let k = 0; k < S.P.gaps; k++) {
            const a0 = S.rot + k * Math.PI * 2 / S.P.gaps + gw / 2, a1 = S.rot + (k + 1) * Math.PI * 2 / S.P.gaps - gw / 2;
            ctx.beginPath(); ctx.arc(CORE.x, CORE.y, RING, a0, a1); ctx.stroke();
          }
        }
        S.sparks.forEach(s => { ctx.fillStyle = `rgba(255,${S.state === 'final' ? 220 : 120},80,${Math.max(0, s.a)})`; ctx.fillRect(s.x, s.y, 3, 3); });
        // واجهة
        ctx.direction = 'rtl';
        bar(W - 220, 14, 200, 'قوة النواة', S.hp / 100, '#e74c3c');
        bar(20, 14, 200, 'نور دمشق', S.city / 100, '#f1c40f');
        if (S.state === 'lost') banner('انطفأت دمشق! أعد الجولة', '#c0392b');
        else if (S.state === 'final') banner(lit < 1 ? '💥 تحطمت النواة!' : '🟢 دمشق تضيء من جديد', '#1e8449');
        else if (S.bannerT > 0) banner(S.banner, 'rgba(29,60,110,.9)');
      }
      function bar(x, y, w, label, v, c) {
        ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(x, y + 22, w, 16);
        ctx.fillStyle = c; ctx.fillRect(x, y + 22, w * Math.max(0, Math.min(1, v)), 16);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 18px sans-serif'; ctx.textAlign = 'right'; ctx.fillText(label, x + w, y + 11);
      }
      function banner(t, bg) {
        ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center';
        const w = ctx.measureText(t).width + 50;
        ctx.fillStyle = bg; ctx.fillRect(W / 2 - w / 2 - 60, 186, w, 50);
        ctx.fillStyle = '#fff'; ctx.fillText(t, W / 2 - 60, 220);
      }
      function loop(now) {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        step(dt); draw();
        raf = requestAnimationFrame(loop);
      }
      raf = requestAnimationFrame(loop);
      DM._test = { S: () => S, CORE, SRC };

      return {
        onReward(id) {
          if (id === 'olive') {
            if (S.oliveUsed) return { ok: false, text: 'أعطت الخلية كل ما اختزنته.' };
            S.oliveUsed = true; S.city = Math.min(100, S.city + 35);
            return { ok: true, text: 'الخلية أفرغت شمسها المخزّنة في أحياء دمشق، فارتفع نور المدينة.' };
          }
          if (id === 'circkey') return { ok: false, text: 'المفتاح لا يجد أسلاكاً هنا، فقط ضوء ومرايا.' };
          return null;
        },
        destroy() { cancelAnimationFrame(raf); }
      };
    }
  };
})(window.DM);
