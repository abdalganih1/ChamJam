// المهمة 2: سر ساعة الجامع الأموي
// ساعة باب جيرون المائية (محمد الساعاتي، القرن 12): يدير اللاعب أنابيب الصحن لتوصل
// ربع ماء البحرة بالضبط إلى الساعة، قبل أن يغرق الصحن. كل تفرّع يقسم الماء نصفين.
window.DM = window.DM || {};
(function (DM) {
  const h = DM.h;
  const W = 800, H = 690;
  const COLS = 7, ROWS = 4, CS = 88, GX = 62, GY = 292;
  const U = 1, R = 2, D = 4, L = 8;
  const DIRS = [[U, 0, -1, D], [R, 1, 0, L], [D, 0, 1, U], [L, -1, 0, R]];
  const rot = m => ((m << 1) | (m >> 3)) & 15;
  const SRC = { x: 0, y: 1 }, OUT = { x: 6, y: 2 }; // الماء يدخل من يسار (0,1) ويخرج يمين (6,2) نحو الساعة
  // الحل المقصود (الأقنعة قبل الخلط)
  const SOLUTION = {
    '0,1': 14, '0,2': 1, '1,1': 10, '2,1': 11, '2,0': 4, '3,1': 12, '3,2': 3, '4,2': 10, '5,2': 10, '6,2': 10
  };
  const FILL = [10, 3, 10, 3, 14, 3, 10, 1, 3, 10, 3, 11, 10, 3, 4, 3, 10, 14];
  const FLOOD_T = 110;

  DM.missionUmayyad = {
    mount(root, api) {
      const intro = h('div', { class: 'card' },
        h('h3', {}, '🕰️ ساعة باب جيرون'),
        h('p', {}, 'قبل 800 سنة بنى محمد الساعاتي عند باب جيرون في الجامع الأموي ساعة مائية عجيبة: الماء يملأ خزاناً، فترتفع عوّامة، فيُسقط صقران نحاسيان كرة في كأس مع كل ساعة.'),
        h('p', {}, 'على جدار الساعة نقش قديم: "حين تدق الساعة بميزانها الصحيح، يُفتح سر مئذنة عيسى." لكن System Zero خلط أنابيب الصحن، والبحرة بدأت تفيض.'),
        h('p', {}, h('b', {}, 'المهمة: '), 'اضغط على الأنابيب لتدويرها حتى يصل إلى الساعة ', h('b', {}, 'ربع'), ' ماء البحرة بالضبط. كل تفرّع يقسم الماء نصفين، والتسريب يُسرّع الفيضان!'));
      const { cv, ctx } = DM.canvas(W, H);
      const msg = h('div', { class: 'msg hidden' });
      const retry = h('button', { class: 'primary big hidden', onclick: () => { scramble(); retry.classList.add('hidden'); } }, '↺ حاول من جديد');
      root.append(h('p', { class: 'goal' }, '👆 اضغط الأنابيب لتدويرها. أوصل ¼ ماء البحرة إلى الساعة قبل أن يغرق الصحن.'), h('div', { class: 'stage' }, cv), msg, h('div', { class: 'row', style: 'justify-content:center;margin-top:10px' }, retry), intro);

      let grid, rotAnim, flood, state, t = 0, okTime = 0, flow, balls = [], doorsOpen = 0, cine = 0, raf, last = performance.now(), noria = false, finished = false;
      function scramble() {
        grid = []; rotAnim = [];
        let k = 0;
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
          let m = SOLUTION[x + ',' + y] != null ? SOLUTION[x + ',' + y] : FILL[k++ % FILL.length];
          const n = 1 + Math.floor(Math.random() * 3);
          for (let i = 0; i < n; i++) m = rot(m);
          grid.push(m); rotAnim.push(0);
        }
        flood = 0; state = 'play'; okTime = 0; balls = []; doorsOpen = 0; cine = 0;
        msg.classList.add('hidden');
      }
      const at = (x, y) => grid[y * COLS + x];

      // حساب جريان الماء من البحرة
      function compute() {
        const wet = new Map(), leaks = [], basins = [];
        let clock = 0;
        const seen = new Set();
        function visit(x, y, from, f) {
          const m = at(x, y), key = x + ',' + y;
          if (!(m & from)) { leaks.push([x, y, from, f]); return; }
          if (seen.has(key)) { wet.set(key, (wet.get(key) || 0) + f); return; }
          seen.add(key);
          wet.set(key, f);
          const outs = DIRS.filter(([b]) => (m & b) && b !== from);
          if (!outs.length) { basins.push([x, y, f]); return; }
          const part = f / outs.length;
          outs.forEach(([b, dx, dy, opp]) => {
            const nx = x + dx, ny = y + dy;
            if (x === OUT.x && y === OUT.y && b === R) { clock += part; return; }
            if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) { leaks.push([x, y, b, part, true]); return; }
            visit(nx, ny, opp, part);
          });
        }
        visit(SRC.x, SRC.y, L, 1);
        const leak = leaks.reduce((s, l) => s + l[3], 0);
        return { wet, leaks, basins, clock, leak };
      }

      cv.addEventListener('pointerdown', e => {
        if (state !== 'play') return;
        const p = cv.pos(e);
        const x = Math.floor((p.x - GX) / CS), y = Math.floor((p.y - GY) / CS);
        if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return;
        const i = y * COLS + x;
        grid[i] = rot(grid[i]); rotAnim[i] = -Math.PI / 2;
        DM.beep(300 + Math.random() * 60, 0.05, 'triangle', 0.05);
      });

      const frac = f => ({ 1: '1', 0.5: '½', 0.25: '¼', 0.125: '⅛', 0.0625: '1/16', 0.75: '¾', 0.375: '3/8' }[f] || f.toFixed(2));

      function step(dt) {
        t += dt;
        rotAnim = rotAnim.map(a => a * Math.max(0, 1 - dt * 14));
        flow = compute();
        if (state === 'play') {
          flood += dt * (1 + flow.leak * 2.2) / FLOOD_T;
          if (flow.clock === 0.25) {
            okTime += dt;
            if (okTime > 1.0) { state = 'cine'; cine = 0; DM.beep(700, 0.3); }
          } else okTime = 0;
          if (flood >= 1) {
            state = 'lost'; DM.beep(110, 0.6, 'sawtooth', 0.08);
            DM.msg(msg, 'غرق الصحن! الماء المتسرب من الأنابيب المفتوحة سرّع الفيضان. جرّب مرة أخرى، وحاول أن تقلل التسريب.', 'bad');
            retry.classList.remove('hidden');
          }
        } else if (state === 'cine') {
          cine += dt;
          flood = Math.max(0, flood - dt * 0.3);
          if (balls.length < 12 && cine > 0.6 + balls.length * 0.35) {
            balls.push({ side: balls.length % 2, y: 0, v: 0 });
            doorsOpen = balls.length;
            DM.beep(880 + (balls.length % 2) * 120, 0.12, 'sine', 0.07);
          }
          balls.forEach(b => { b.v += 600 * dt; b.y = Math.min(70, b.y + b.v * dt); });
          if (cine > 6.2 && !finished) {
            finished = true; state = 'won';
            const stars = 1 + (flood < 0.6 ? 1 : 0) + (flow.leak <= 0.5 ? 1 : 0);
            api.complete(stars, 'دقّت الساعة اثنتي عشرة دقة، وأضاءت مئذنة عيسى. تحتها وُجدت لوحة نحاسية: "النواة صعدت إلى الجبل". الهدف التالي: قاسيون.');
          }
        }
      }

      function drawClock(x, y) {
        // جدار باب جيرون مع قوس المصابيح والأبواب الاثني عشر
        ctx.fillStyle = '#3a3226'; ctx.fillRect(x, y, 170, 200);
        ctx.fillStyle = '#5a4a34'; ctx.fillRect(x + 6, y + 6, 158, 188);
        const lit = state === 'cine' || state === 'won';
        // قوس المصابيح
        for (let i = 0; i < 12; i++) {
          const a = Math.PI + (i + 0.5) * Math.PI / 12;
          const on = i < doorsOpen;
          ctx.fillStyle = on ? '#ffdd77' : '#2a2218';
          ctx.beginPath(); ctx.arc(x + 85 + Math.cos(a) * 62, y + 74 + Math.sin(a) * 58, 5, 0, 7); ctx.fill();
          if (on) { ctx.fillStyle = 'rgba(255,220,120,.25)'; ctx.beginPath(); ctx.arc(x + 85 + Math.cos(a) * 62, y + 74 + Math.sin(a) * 58, 11, 0, 7); ctx.fill(); }
        }
        // الأبواب
        for (let i = 0; i < 12; i++) {
          const dx = x + 12 + (i % 6) * 25, dy = y + 88 + Math.floor(i / 6) * 30;
          ctx.fillStyle = i < doorsOpen ? '#f1c40f' : '#2a2016';
          ctx.fillRect(dx, dy, 18, 24);
          ctx.strokeStyle = '#8a6d3b'; ctx.strokeRect(dx, dy, 18, 24);
        }
        // الصقران والكؤوس
        [0, 1].forEach(side => {
          const fx = x + (side ? 146 : 24), fy = y + 160;
          ctx.fillStyle = '#c99a3a';
          ctx.beginPath(); ctx.moveTo(fx - 10, fy); ctx.lineTo(fx, fy - 14); ctx.lineTo(fx + 10, fy); ctx.lineTo(fx, fy + 6); ctx.fill();
          ctx.fillStyle = '#e0b04a'; ctx.beginPath(); ctx.arc(fx + (side ? -6 : 6), fy - 10, 4, 0, 7); ctx.fill();
          ctx.fillStyle = '#8a6d3b'; ctx.fillRect(fx - 9, y + 188, 18, 8);
        });
        balls.forEach(b => {
          const fx = x + (b.side ? 146 : 24);
          ctx.fillStyle = '#ddd'; ctx.beginPath(); ctx.arc(fx, y + 160 + Math.min(28, b.y * 0.4), 4, 0, 7); ctx.fill();
        });
        ctx.fillStyle = lit ? '#2ecc71' : '#e74c3c';
        ctx.font = 'bold 17px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('ساعة باب جيرون', x + 85, y - 8);
      }

      function drawPipe(cx, cy, m, f, a) {
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
        DIRS.forEach(([b, dx, dy]) => {
          if (!(m & b)) return;
          ctx.strokeStyle = '#7a5a2e'; ctx.lineWidth = 20; ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(dx * CS / 2, dy * CS / 2); ctx.stroke();
          ctx.strokeStyle = '#c08a45'; ctx.lineWidth = 13;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(dx * CS / 2, dy * CS / 2); ctx.stroke();
          if (f > 0) {
            ctx.strokeStyle = `rgba(80,180,255,${0.55 + 0.45 * Math.min(1, f * 2)})`; ctx.lineWidth = 4 + 6 * f;
            ctx.setLineDash([8, 6]); ctx.lineDashOffset = -t * 40;
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(dx * CS / 2, dy * CS / 2); ctx.stroke();
            ctx.setLineDash([]);
          }
        });
        const outs = DIRS.filter(([b]) => m & b).length;
        ctx.fillStyle = outs === 3 ? '#e0b04a' : '#9a7038';
        ctx.beginPath(); ctx.arc(0, 0, outs === 1 ? 14 : 9, 0, 7); ctx.fill();
        if (outs === 1) { ctx.fillStyle = f > 0 ? '#5ab4ff' : '#2a3440'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, 7); ctx.fill(); }
        ctx.restore();
      }

      function draw() {
        const lit = state === 'cine' || state === 'won' ? Math.min(1, 0.25 + cine * 0.15) : 0.25;
        DM.drawSky(ctx, W, 290, lit * 0.6, t);
        DM.drawQasioun(ctx, W, 190, 40, lit * 0.4, t, { noHouses: true });
        const um = DM.drawUmayyad(ctx, 330, 262, 0.62, lit, t, { noFloor: true, noTreasury: false, jesusGlow: state === 'cine' || state === 'won' });
        drawClock(612, 80);
        // صحن رخامي 2.5D
        ctx.fillStyle = '#2a2a33'; ctx.fillRect(0, 270, W, H - 270);
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
          const px = GX + x * CS, py = GY + y * CS;
          ctx.fillStyle = (x + y) % 2 ? '#d9d4c7' : '#c8c1b2'; ctx.fillRect(px + 2, py + 2, CS - 4, CS - 8);
          ctx.fillStyle = '#8f887a'; ctx.fillRect(px + 2, py + CS - 6, CS - 4, 4);
        }
        // البحرة (المصدر)
        ctx.fillStyle = '#9c9488'; ctx.beginPath(); ctx.ellipse(31, GY + CS * 1.5, 29, 30, 0, 0, 7); ctx.fill();
        ctx.fillStyle = '#3a8fd0'; ctx.beginPath(); ctx.ellipse(31, GY + CS * 1.5, 22, 23, 0, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.6)'; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(31 + Math.sin(t * 3 + k) * 8, GY + CS * 1.5 - 4 - ((t * 20 + k * 7) % 14), 2, 0, 7); ctx.fill(); }
        ctx.strokeStyle = '#c08a45'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(58, GY + CS * 1.5); ctx.lineTo(GX, GY + CS * 1.5); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('البحرة', 31, GY + CS * 2.1);
        // أنبوب الساعة
        const ox = GX + COLS * CS, oy = GY + OUT.y * CS + CS / 2;
        ctx.strokeStyle = '#c08a45'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + 50, oy); ctx.lineTo(ox + 50, 282); ctx.lineTo(697, 282); ctx.stroke();
        if (flow && flow.clock > 0) { ctx.strokeStyle = 'rgba(80,180,255,.9)'; ctx.lineWidth = 4 + 6 * flow.clock; ctx.setLineDash([8, 6]); ctx.lineDashOffset = -t * 40; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + 50, oy); ctx.lineTo(ox + 50, 282); ctx.lineTo(697, 282); ctx.stroke(); ctx.setLineDash([]); }
        // عدّاد الساعة
        const c = flow ? flow.clock : 0;
        ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(ox + 6, GY + 4, 92, 64);
        ctx.fillStyle = c === 0.25 ? '#2ecc71' : c > 0.25 ? '#ff6b5b' : '#f1c40f';
        ctx.font = 'bold 30px sans-serif'; ctx.fillText(c ? frac(c) : '0', ox + 52, GY + 38);
        ctx.font = 'bold 14px sans-serif'; ctx.fillStyle = '#fff'; ctx.fillText('المطلوب ¼', ox + 52, GY + 58);
        // الأنابيب
        for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
          const i = y * COLS + x, m = grid[i];
          const f = flow && flow.wet.get(x + ',' + y) || 0;
          if (noria && [7, 11, 13, 14].includes(m)) { ctx.fillStyle = 'rgba(241,196,15,.35)'; ctx.fillRect(GX + x * CS + 4, GY + y * CS + 4, CS - 8, CS - 12); }
          drawPipe(GX + x * CS + CS / 2, GY + y * CS + CS / 2 - 2, m, f, rotAnim[i]);
          if (f > 0 && f < 1) { ctx.fillStyle = '#0b3a5e'; ctx.font = 'bold 17px sans-serif'; ctx.fillText(frac(f), GX + x * CS + 17, GY + y * CS + 20); }
        }
        // التسريبات
        if (flow) flow.leaks.forEach(([x, y, b, f]) => {
          const d = DIRS.find(q => q[0] === b);
          const px = GX + x * CS + CS / 2 + d[1] * CS / 2, py = GY + y * CS + CS / 2 + d[2] * CS / 2;
          for (let k = 0; k < 6; k++) { ctx.fillStyle = 'rgba(90,180,255,.8)'; ctx.beginPath(); ctx.arc(px + (Math.random() - 0.5) * 18, py + (Math.random() - 0.5) * 18, 2 + f * 4, 0, 7); ctx.fill(); }
        });
        // الفيضان
        if (flood > 0) {
          const top = GY + ROWS * CS - flood * (ROWS * CS + 20);
          ctx.fillStyle = 'rgba(40,120,200,.38)'; ctx.beginPath(); ctx.moveTo(0, H);
          for (let x = 0; x <= W; x += 20) ctx.lineTo(x, top + Math.sin(t * 3 + x / 40) * 4);
          ctx.lineTo(W, H); ctx.fill();
        }
        // شريط الفيضان
        ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(14, H - 26, 380, 18);
        ctx.fillStyle = flood > 0.7 ? '#e74c3c' : '#3a8fd0'; ctx.fillRect(14, H - 26, 380 * Math.min(1, flood), 18);
        ctx.fillStyle = '#fff'; ctx.font = 'bold 17px sans-serif'; ctx.textAlign = 'left'; ctx.fillText('🌊 ارتفاع الماء في الصحن', 404, H - 11);
        if (state === 'cine') {
          ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(W / 2 - 230, 120, 460, 46);
          ctx.fillStyle = '#ffe08a'; ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center';
          ctx.fillText(cine < 4.8 ? `الساعة تدق... ${doorsOpen}` : 'مئذنة عيسى تضيء!', W / 2, 150);
        }
      }

      function loop(now) {
        const dt = Math.min(0.05, (now - last) / 1000); last = now;
        step(dt); draw();
        raf = requestAnimationFrame(loop);
      }
      scramble(); raf = requestAnimationFrame(loop);
      DM._test = { solve() { for (const k in SOLUTION) { const [x, y] = k.split(',').map(Number); grid[y * COLS + x] = SOLUTION[k]; } } };

      return {
        onReward(id) {
          if (id === 'noria') { noria = true; return { ok: true, text: 'المخطط يُظهر نقاط التفرّع بالذهبي: كل تفرّع يقسم الماء إلى نصفين، فكم تفرّعاً تحتاج لتصل إلى الربع؟' }; }
          if (id === 'circkey') return { ok: false, text: 'المفتاح يبحث عن أسلاك وتيار، وهنا لا يوجد إلا الماء.' };
          return null;
        },
        destroy() { cancelAnimationFrame(raf); }
      };
    }
  };
})(window.DM);
