// رسومات المشاهد المشتركة (2.5D): جبل قاسيون، الجامع الأموي، محطة الحجاز، أفق دمشق
// كل دالة ترسم بإحداثيات منطقية، و lit من 0 (مظلم) إلى 1 (مضاء).
window.DM = window.DM || {};
(function (DM) {
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const rgb = (c, a) => a == null ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  DM.mix = mix; DM.rgb = rgb;
  DM.rand = i => { const v = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return v - Math.floor(v); };

  // ---------- لوحة رسم بدقة الشاشة ----------
  DM.canvas = function (W, H) {
    const cv = document.createElement('canvas');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = W * dpr; cv.height = H * dpr;
    cv.style.width = '100%'; cv.style.display = 'block'; cv.style.borderRadius = '12px'; cv.style.touchAction = 'none';
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cv.pos = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; };
    return { cv, ctx, W, H };
  };

  // ---------- أصوات بسيطة ----------
  let ac = null;
  DM.beep = function (f, d, type, vol) {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(vol || 0.08, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + (d || 0.15));
      o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + (d || 0.15));
    } catch (e) {}
  };

  // ---------- السماء ----------
  DM.drawSky = function (ctx, W, H, lit, t) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, rgb(mix([4, 6, 14], [40, 70, 130], lit)));
    g.addColorStop(1, rgb(mix([12, 14, 26], [240, 170, 110], lit)));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // نجوم
    ctx.fillStyle = `rgba(255,255,255,${0.7 * (1 - lit)})`;
    for (let i = 0; i < 70; i++) {
      const x = (i * 137.5) % W, y = (i * 61.7) % (H * 0.5);
      const tw = 0.6 + 0.4 * Math.sin((t || 0) * 2 + i);
      ctx.globalAlpha = tw * (1 - lit); ctx.fillRect(x, y, 1.5, 1.5);
    }
    ctx.globalAlpha = 1;
    // القمر
    ctx.fillStyle = `rgba(240,235,210,${0.9 - lit * 0.6})`;
    ctx.beginPath(); ctx.arc(W * 0.12, H * 0.14, 16, 0, 7); ctx.fill();
  };

  // ---------- جبل قاسيون ----------
  // يرسم الجبل عبر العرض كله، القمة نحو اليمين، مع بيوت على السفح وبرج البث
  DM.qasiounPath = function (W, baseY, topY) {
    const pts = [[0, baseY - 40], [W * 0.08, baseY - 70], [W * 0.18, baseY - 95], [W * 0.3, baseY - 120], [W * 0.42, topY + 40],
      [W * 0.52, topY + 18], [W * 0.6, topY + 30], [W * 0.7, topY], [W * 0.78, topY + 12], [W * 0.88, topY + 55], [W, baseY - 85]];
    return pts;
  };
  DM.drawQasioun = function (ctx, W, baseY, topY, lit, t, opts) {
    opts = opts || {};
    const pts = DM.qasiounPath(W, baseY, topY);
    // طبقة بعيدة
    ctx.fillStyle = rgb(mix([14, 16, 26], [120, 96, 86], lit));
    ctx.beginPath(); ctx.moveTo(0, baseY);
    pts.forEach(([x, y]) => ctx.lineTo(x, y + 10));
    ctx.lineTo(W, baseY); ctx.fill();
    // الجبل الرئيسي بتظليل
    const g = ctx.createLinearGradient(0, topY, 0, baseY);
    g.addColorStop(0, rgb(mix([28, 26, 34], [176, 140, 110], lit)));
    g.addColorStop(1, rgb(mix([16, 16, 22], [120, 98, 80], lit)));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(0, baseY);
    pts.forEach(([x, y], i) => i ? ctx.quadraticCurveTo((pts[i - 1][0] + x) / 2, Math.min(y, pts[i - 1][1]) - 6, x, y) : ctx.lineTo(x, y));
    ctx.lineTo(W, baseY); ctx.fill();
    // خطوط الصخر
    ctx.strokeStyle = rgb(mix([40, 38, 48], [150, 118, 92], lit), 0.6); ctx.lineWidth = 1;
    for (let i = 1; i < pts.length - 1; i++) {
      ctx.beginPath(); ctx.moveTo(pts[i][0], pts[i][1] + 4);
      ctx.lineTo(pts[i][0] - 30, pts[i][1] + 50); ctx.stroke();
    }
    // بيوت الصالحية والمهاجرين على السفح
    if (!opts.noHouses) {
      for (let i = 0; i < 170; i++) {
        const x = DM.rand(i) * W;
        const yTop = DM.mountainY(pts, x) + 18;
        const span = Math.max(10, baseY - yTop - 6);
        const y = baseY - 6 - Math.pow(DM.rand(i + 500), 0.7) * span;
        if (y > baseY - 4) continue;
        const w = 5 + (i % 3) * 2, hh = 4 + (i % 2) * 3;
        ctx.fillStyle = rgb(mix([30, 30, 40], [222, 205, 180], lit));
        ctx.fillRect(x, y, w, hh);
        const on = lit > 0.05 && ((i * 7) % 10) / 10 < lit;
        if (on || (opts.glimmer && i % 9 === 0)) {
          ctx.fillStyle = `rgba(255,210,120,${on ? 0.95 : 0.25})`;
          ctx.fillRect(x + 1, y + 1, 2, 2);
        }
      }
    }
    // برج البث في القمة
    const [tx, ty] = pts[7];
    DM.drawTower(ctx, tx, ty, lit, t);
    return pts;
  };
  DM.mountainY = function (pts, x) {
    for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
      const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
      return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
    }
    return pts[pts.length - 1][1];
  };
  DM.drawTower = function (ctx, x, y, lit, t) {
    ctx.strokeStyle = rgb(mix([70, 70, 80], [230, 230, 235], lit)); ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 7, y); ctx.lineTo(x, y - 60); ctx.lineTo(x + 7, y); ctx.stroke();
    for (let k = 1; k < 5; k++) { const yy = y - k * 12, w = 7 * (1 - k / 5); ctx.beginPath(); ctx.moveTo(x - w, yy); ctx.lineTo(x + w, yy); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(x, y - 60); ctx.lineTo(x, y - 82); ctx.stroke();
    ctx.fillStyle = rgb(mix([90, 90, 100], [240, 240, 240], lit));
    ctx.beginPath(); ctx.ellipse(x + 8, y - 40, 5, 8, 0.3, 0, 7); ctx.fill();
    const blink = (Math.sin((t || 0) * 4) > 0) ? 1 : 0.2;
    ctx.fillStyle = `rgba(255,60,60,${blink})`;
    ctx.beginPath(); ctx.arc(x, y - 83, 2.5, 0, 7); ctx.fill();
  };

  // ---------- أفق دمشق (قباب ومآذن صغيرة) ----------
  DM.drawSkyline = function (ctx, W, baseY, lit, seed, scale) {
    scale = scale || 1; seed = seed || 1;
    for (let i = 0; i < 40; i++) {
      const x = ((i * 97 + seed * 31) % (W + 40)) - 20;
      const w = (18 + (i * 13) % 26) * scale, hh = (14 + (i * 7) % 26) * scale;
      ctx.fillStyle = rgb(mix([18, 18, 26], [200, 182, 156], lit));
      ctx.fillRect(x, baseY - hh, w, hh);
      if (i % 5 === 0) { ctx.beginPath(); ctx.arc(x + w / 2, baseY - hh, w / 3, Math.PI, 0); ctx.fill(); }
      if (i % 7 === 3) { ctx.fillRect(x + w / 2 - 2 * scale, baseY - hh - 26 * scale, 4 * scale, 26 * scale); ctx.beginPath(); ctx.moveTo(x + w / 2 - 3 * scale, baseY - hh - 26 * scale); ctx.lineTo(x + w / 2, baseY - hh - 34 * scale); ctx.lineTo(x + w / 2 + 3 * scale, baseY - hh - 26 * scale); ctx.fill(); }
      if (lit > 0.1) {
        ctx.fillStyle = `rgba(255,210,130,${lit})`;
        for (let k = 0; k < 2; k++) ctx.fillRect(x + 3 + k * 7 * scale, baseY - hh + 5 * scale, 2.5 * scale, 3 * scale);
      }
    }
  };

  // ---------- الجامع الأموي (واجهة الحرم من الصحن) ----------
  // x مركز القاعدة، y خط الأرض، s مقياس (العرض الكامل ≈ 420*s)
  DM.drawUmayyad = function (ctx, x, y, s, lit, t, opts) {
    opts = opts || {};
    const stone = rgb(mix([34, 34, 44], [214, 196, 160], lit));
    const stoneD = rgb(mix([24, 24, 32], [170, 150, 118], lit));
    const gold = rgb(mix([50, 46, 34], [222, 178, 70], lit));
    const green = rgb(mix([28, 40, 34], [60, 130, 90], lit));
    const L = x - 210 * s, R = x + 210 * s;
    ctx.save();
    // الصحن الرخامي
    if (!opts.noFloor) {
      const fg = ctx.createLinearGradient(0, y, 0, y + 50 * s);
      fg.addColorStop(0, rgb(mix([30, 30, 38], [232, 226, 214], lit)));
      fg.addColorStop(1, rgb(mix([18, 18, 24], [190, 182, 168], lit)));
      ctx.fillStyle = fg; ctx.fillRect(L - 30 * s, y, 480 * s, 50 * s);
      ctx.strokeStyle = rgb(mix([40, 40, 50], [200, 190, 175], lit), 0.6);
      for (let i = -6; i <= 6; i++) { ctx.beginPath(); ctx.moveTo(x + i * 18 * s, y); ctx.lineTo(x + i * 40 * s, y + 50 * s); ctx.stroke(); }
    }
    // مئذنة قايتباي (يسار، مثمنة بشرفات)
    const mq = L + 8 * s;
    ctx.fillStyle = stone; ctx.fillRect(mq - 9 * s, y - 175 * s, 18 * s, 175 * s);
    ctx.fillStyle = stoneD;
    [120, 150].forEach(hh => ctx.fillRect(mq - 13 * s, y - hh * s, 26 * s, 5 * s));
    ctx.fillStyle = stone; ctx.fillRect(mq - 6 * s, y - 205 * s, 12 * s, 30 * s);
    ctx.beginPath(); ctx.moveTo(mq - 7 * s, y - 205 * s); ctx.lineTo(mq, y - 228 * s); ctx.lineTo(mq + 7 * s, y - 205 * s); ctx.fill();
    // مئذنة عيسى (يمين، مربعة طويلة بقمة إبرية)
    const mj = R - 8 * s;
    ctx.fillStyle = stone; ctx.fillRect(mj - 11 * s, y - 190 * s, 22 * s, 190 * s);
    ctx.fillStyle = stoneD; ctx.fillRect(mj - 14 * s, y - 140 * s, 28 * s, 5 * s);
    ctx.fillStyle = stone; ctx.fillRect(mj - 7 * s, y - 215 * s, 14 * s, 25 * s);
    ctx.fillStyle = opts.jesusGlow ? `rgba(120,255,170,${0.6 + 0.4 * Math.sin(t * 5)})` : green;
    ctx.beginPath(); ctx.moveTo(mj - 8 * s, y - 215 * s); ctx.lineTo(mj, y - 255 * s); ctx.lineTo(mj + 8 * s, y - 215 * s); ctx.fill();
    // قبة النسر خلف الجملون
    ctx.fillStyle = rgb(mix([26, 30, 36], [96, 120, 118], lit));
    ctx.fillRect(x - 26 * s, y - 150 * s, 52 * s, 18 * s);
    ctx.beginPath(); ctx.ellipse(x, y - 150 * s, 30 * s, 34 * s, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = gold; ctx.fillRect(x - 1 * s, y - 196 * s, 2 * s, 14 * s);
    // جدار الحرم والرواق
    ctx.fillStyle = stone; ctx.fillRect(L, y - 92 * s, 420 * s, 92 * s);
    // شريط الفسيفساء الذهبي الأخضر
    ctx.fillStyle = gold; ctx.fillRect(L, y - 92 * s, 420 * s, 26 * s);
    ctx.fillStyle = green;
    for (let i = 0; i < 26; i++) {
      const tx = L + 8 * s + i * 16 * s;
      ctx.beginPath(); ctx.moveTo(tx, y - 70 * s); ctx.lineTo(tx + 5 * s, y - 88 * s); ctx.lineTo(tx + 10 * s, y - 70 * s); ctx.fill();
    }
    // القناطر
    for (let i = 0; i < 13; i++) {
      const ax = L + 12 * s + i * 31 * s;
      if (Math.abs(ax + 11 * s - x) < 40 * s) continue;
      ctx.fillStyle = rgb(mix([10, 10, 14], [70, 50, 34], lit));
      ctx.beginPath(); ctx.moveTo(ax, y); ctx.lineTo(ax, y - 38 * s);
      ctx.arc(ax + 11 * s, y - 38 * s, 11 * s, Math.PI, 0); ctx.lineTo(ax + 22 * s, y); ctx.fill();
      if (lit > 0.3) { ctx.fillStyle = `rgba(255,200,120,${(lit - 0.3) * 0.5})`; ctx.fillRect(ax + 4 * s, y - 30 * s, 14 * s, 30 * s); }
    }
    // الجملون المركزي
    ctx.fillStyle = stone;
    ctx.fillRect(x - 40 * s, y - 132 * s, 80 * s, 132 * s);
    ctx.fillStyle = stoneD;
    ctx.beginPath(); ctx.moveTo(x - 46 * s, y - 132 * s); ctx.lineTo(x, y - 160 * s); ctx.lineTo(x + 46 * s, y - 132 * s); ctx.fill();
    ctx.fillStyle = gold; ctx.fillRect(x - 40 * s, y - 128 * s, 80 * s, 40 * s);
    ctx.fillStyle = rgb(mix([10, 10, 14], [60, 44, 30], lit));
    [-24, 0, 24].forEach(dx => { ctx.beginPath(); ctx.moveTo(x + dx * s - 9 * s, y); ctx.lineTo(x + dx * s - 9 * s, y - 52 * s); ctx.arc(x + dx * s, y - 52 * s, 9 * s, Math.PI, 0); ctx.lineTo(x + dx * s + 9 * s, y); ctx.fill(); });
    [-18, 0, 18].forEach(dx => { ctx.beginPath(); ctx.arc(x + dx * s, y - 100 * s, 6 * s, Math.PI, 0); ctx.lineTo(x + dx * s + 6 * s, y - 88 * s); ctx.lineTo(x + dx * s - 6 * s, y - 88 * s); ctx.fill(); });
    // قبة الخزنة على الأعمدة الثمانية (يسار الصحن)
    if (!opts.noTreasury) {
      const kx = L + 80 * s, ky = y + 30 * s;
      ctx.fillStyle = stoneD;
      for (let i = 0; i < 4; i++) ctx.fillRect(kx - 18 * s + i * 11 * s, ky - 30 * s, 3 * s, 30 * s);
      ctx.fillStyle = rgb(mix([30, 34, 30], [70, 120, 80], lit));
      ctx.fillRect(kx - 20 * s, ky - 52 * s, 40 * s, 22 * s);
      ctx.fillStyle = gold; ctx.fillRect(kx - 20 * s, ky - 34 * s, 40 * s, 3 * s);
      ctx.fillStyle = stoneD; ctx.beginPath(); ctx.ellipse(kx, ky - 52 * s, 18 * s, 14 * s, 0, Math.PI, 0); ctx.fill();
      // قبة الوضوء الصغيرة في الوسط
      const fx = x + 40 * s, fy = y + 34 * s;
      ctx.fillStyle = stoneD; ctx.fillRect(fx - 14 * s, fy - 18 * s, 2.5 * s, 18 * s); ctx.fillRect(fx + 11 * s, fy - 18 * s, 2.5 * s, 18 * s);
      ctx.beginPath(); ctx.ellipse(fx, fy - 18 * s, 16 * s, 10 * s, 0, Math.PI, 0); ctx.fill();
    }
    ctx.restore();
    return { jesus: [mj, y - 255 * s], qaitbay: [mq, y - 228 * s], center: [x, y - 160 * s], L, R };
  };

  // ---------- محطة الحجاز ----------
  DM.drawHejaz = function (ctx, x, y, s, lit, t) {
    const stone = rgb(mix([36, 34, 42], [222, 200, 160], lit));
    const stoneD = rgb(mix([26, 24, 30], [176, 150, 112], lit));
    const win = rgb(mix([8, 10, 14], [60, 90, 120], lit));
    const glow = lit > 0.2 ? `rgba(255,205,120,${lit * 0.9})` : win;
    const W = 260 * s, L = x - W / 2;
    ctx.fillStyle = stone; ctx.fillRect(L, y - 100 * s, W, 100 * s);
    // الجزء الأوسط البارز
    ctx.fillStyle = stoneD; ctx.fillRect(x - 46 * s, y - 128 * s, 92 * s, 128 * s);
    ctx.fillStyle = stone; ctx.fillRect(x - 42 * s, y - 124 * s, 84 * s, 124 * s);
    // شرفات مسننة
    ctx.fillStyle = stoneD;
    for (let i = 0; i < 26; i++) ctx.fillRect(L + i * 10 * s, y - 106 * s, 6 * s, 6 * s);
    for (let i = 0; i < 9; i++) ctx.fillRect(x - 42 * s + i * 10 * s, y - 132 * s, 6 * s, 8 * s);
    // شريط حجري أفقي (أبلق)
    ctx.fillStyle = rgb(mix([20, 20, 26], [120, 100, 80], lit));
    ctx.fillRect(L, y - 52 * s, W, 4 * s);
    // الساعة
    ctx.fillStyle = rgb(mix([40, 40, 46], [245, 240, 225], lit));
    ctx.beginPath(); ctx.arc(x, y - 104 * s, 9 * s, 0, 7); ctx.fill();
    ctx.strokeStyle = '#222'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.moveTo(x, y - 104 * s); ctx.lineTo(x, y - 110 * s); ctx.moveTo(x, y - 104 * s); ctx.lineTo(x + 4 * s, y - 104 * s); ctx.stroke();
    // نوافذ علوية مقوسة
    for (let i = 0; i < 12; i++) {
      const wx = L + 12 * s + i * 21 * s;
      if (Math.abs(wx + 5 * s - x) < 44 * s) continue;
      ctx.fillStyle = (lit > 0.2 && i % 3 !== 1) ? glow : win;
      ctx.beginPath(); ctx.moveTo(wx, y - 60 * s); ctx.lineTo(wx, y - 84 * s); ctx.arc(wx + 5 * s, y - 84 * s, 5 * s, Math.PI, 0); ctx.lineTo(wx + 10 * s, y - 60 * s); ctx.fill();
    }
    // ثلاث نوافذ وسطى كبيرة
    [-24, 0, 24].forEach(dx => { ctx.fillStyle = lit > 0.2 ? glow : win; ctx.beginPath(); ctx.moveTo(x + dx * s - 8 * s, y - 60 * s); ctx.lineTo(x + dx * s - 8 * s, y - 82 * s); ctx.arc(x + dx * s, y - 82 * s, 8 * s, Math.PI, 0); ctx.lineTo(x + dx * s + 8 * s, y - 60 * s); ctx.fill(); });
    // قناطر الطابق الأرضي
    for (let i = 0; i < 9; i++) {
      const ax = L + 10 * s + i * 28 * s;
      ctx.fillStyle = (lit > 0.2) ? `rgba(255,190,110,${lit * 0.6})` : rgb([10, 10, 14]);
      ctx.beginPath(); ctx.moveTo(ax, y); ctx.lineTo(ax, y - 30 * s); ctx.arc(ax + 9 * s, y - 30 * s, 9 * s, Math.PI, 0); ctx.lineTo(ax + 18 * s, y); ctx.fill();
    }
    return { L, R: L + W };
  };

  // ---------- قاطرة بخارية ----------
  DM.drawTrain = function (ctx, x, y, s, t, opts) {
    opts = opts || {};
    const body = opts.color || '#2a3b2f';
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    const bob = Math.sin(t * 20) * (opts.speed || 0) * 0.004;
    ctx.translate(0, bob);
    // عربات
    for (let c = 1; c <= 2; c++) {
      const cx = -c * 118;
      ctx.fillStyle = '#5a2e22'; ctx.fillRect(cx, -52, 108, 42);
      ctx.fillStyle = '#3a1d16'; ctx.fillRect(cx - 2, -56, 112, 6);
      for (let k = 0; k < 5; k++) { ctx.fillStyle = opts.lit ? '#ffd27a' : '#1b2430'; ctx.fillRect(cx + 8 + k * 20, -46, 12, 14); }
      ctx.fillStyle = '#111';
      [cx + 20, cx + 88].forEach(wx => { ctx.beginPath(); ctx.arc(wx, -8, 9, 0, 7); ctx.fill(); });
      ctx.fillStyle = '#333'; ctx.fillRect(cx + 106, -22, 14, 4);
    }
    // القاطرة
    ctx.fillStyle = body; ctx.fillRect(0, -44, 84, 30);           // المرجل
    ctx.beginPath(); ctx.arc(84, -29, 15, -Math.PI / 2, Math.PI / 2); ctx.fill();
    ctx.fillStyle = '#1d2a21'; ctx.fillRect(-6, -66, 36, 52);        // الكابينة
    ctx.fillStyle = '#0f1712'; ctx.fillRect(-10, -70, 44, 6);
    ctx.fillStyle = opts.lit ? '#ffd27a' : '#223'; ctx.fillRect(2, -60, 18, 14);
    ctx.fillStyle = '#111'; ctx.fillRect(60, -66, 12, 22);            // المدخنة
    ctx.fillRect(56, -70, 20, 5);
    ctx.fillStyle = '#c9a227'; ctx.fillRect(30, -46, 4, 32); ctx.fillRect(0, -16, 96, 3);
    ctx.fillStyle = '#ffeb99'; ctx.beginPath(); ctx.arc(98, -36, 4, 0, 7); ctx.fill();
    // العجلات
    ctx.fillStyle = '#111'; ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 2;
    [[12, 10], [44, 13], [76, 13]].forEach(([wx, r]) => {
      ctx.beginPath(); ctx.arc(wx, -12 + (13 - r), r, 0, 7); ctx.fill();
      const a = t * (opts.speed || 0) * 0.05;
      ctx.beginPath(); ctx.moveTo(wx, -12 + (13 - r)); ctx.lineTo(wx + Math.cos(a) * r, -12 + (13 - r) + Math.sin(a) * r); ctx.stroke();
    });
    ctx.restore();
  };
})(window.DM);
