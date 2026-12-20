// الإنقاذ بالخيط — محرك فيزياء ثنائي الأبعاد (منظر جانبي) بطريقة XPBD:
// جزيئات + قيود مسافة. الخيط يشدّ فقط (حبل)، اللوح يشدّ ويضغط. قوة كل قيد = λ/h² بالنيوتن،
// فإذا تجاوزت حدّ المادة انقطع. العجلات تتصادم مع الألواح وتنقل وزن العربة إلى نقاطها.
export const G = 9.81;
export const MAT = {
  thread: { max: 7.2, dens: .25, comp: 2e-6, limit: 5200, name: 'خيط' },   // خيط صناعي ذكي: خفيف وقوي بالشد فقط
  plank:  { max: 2.05, dens: 9, comp: 4e-8, limit: 3600, name: 'لوح' }      // لوح خشب: يحمل العجلات، ومفاصله ضعيفة بالشد
};
export const WHEEL_R = .32;

export function createWorld(level, design) {
  const W = { t: 0, P: [], E: [], carts: [], ground: [], over: false, win: false, broke: [], maxRatio: 0, wind: 0, level };
  // نقاط التثبيت (ثابتة) ثم نقاط اللاعب
  design.nodes.forEach(n => W.P.push({ x: n.x, y: n.y, px: n.x, py: n.y, w: n.fixed ? 0 : 0, m: 0, fixed: !!n.fixed, id: n.id }));
  design.edges.forEach(e => {
    const a = W.P[e.a], b = W.P[e.b], L = Math.hypot(b.x - a.x, b.y - a.y), M = MAT[e.type];
    W.E.push({ a: e.a, b: e.b, type: e.type, L0: L, comp: M.comp, limit: M.limit, lam: 0, f: 0, broken: false, rope: e.type === 'thread' });
    const m = L * M.dens / 2; a.m += m; b.m += m; if (e.type === 'plank') { a.deck = true; b.deck = true; }
  });
  W.P.forEach(p => { if (!p.fixed) { p.m = Math.max(p.m, .5); p.w = 1 / p.m; } });
  // صلابة الأرضية: كل لوحين متتاليين بيقاوموا الانثناء عند مفصلهم (مسمار + حزام)، بس بحدود
  W.B = []; W.P.forEach((p, i) => { const pl = W.E.filter(e => e.type === 'plank' && (e.a === i || e.b === i)); if (pl.length !== 2) return; const o = pl.map(e => e.a === i ? e.b : e.a); W.B.push({ a: o[0], b: i, c: o[1], comp: 3e-5, e: pl }); });
  // الأرض: سطحا السوق على الجانبين
  level.ground.forEach(g => W.ground.push(g));
  // العربات: عجلتان + نقطة حمولة فوقهما، مربوطة بقيود صلبة لا تنكسر
  level.carts.forEach((c, ci) => {
    const dir = c.dir || 1, x0 = c.x, y0 = c.y ?? (WHEEL_R + .01), base = 1.3, h = c.h || .9, mw = c.mass * .3, mt = c.mass * .4;
    const i0 = W.P.length;
    W.P.push({ x: x0 - base / 2, y: y0, px: x0 - base / 2, py: y0, m: mw, w: 1 / mw, wheel: true, cart: ci });
    W.P.push({ x: x0 + base / 2, y: y0, px: x0 + base / 2, py: y0, m: mw, w: 1 / mw, wheel: true, cart: ci });
    W.P.push({ x: x0, y: y0 + h, px: x0, py: y0 + h, m: mt, w: 1 / mt, cart: ci, top: true });
    const rig = (a, b) => W.E.push({ a, b, type: 'cart', L0: Math.hypot(W.P[b].x - W.P[a].x, W.P[b].y - W.P[a].y), comp: 0, lam: 0, f: 0, limit: Infinity, broken: false, rope: false });
    rig(i0, i0 + 1); rig(i0, i0 + 2); rig(i0 + 1, i0 + 2);
    W.carts.push({ i: [i0, i0 + 1, i0 + 2], dir, speed: c.speed || 2.2, goal: c.goal, mass: c.mass, kind: c.kind, done: false, fell: false, start: c.delay || 0 });
  });
  return W;
}

function closest(ax, ay, bx, by, px, py) {
  const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-9; let t = ((px - ax) * dx + (py - ay) * dy) / L2; t = Math.max(0, Math.min(1, t));
  return { t, x: ax + dx * t, y: ay + dy * t };
}

// خطوة زمنية كاملة (عدة خطوات فرعية صغيرة)
export function step(W, dt = 1 / 60, sub = 24) {
  if (W.over && !W.post) return;
  const h = dt / sub, L = W.level;
  for (let s = 0; s < sub; s++) {
    W.t += h;
    const gust = L.wind ? Math.min(1, W.t / 2.5) * L.wind * (Math.sin(W.t * 2.1) * .8 + Math.sin(W.t * 5.3) * .35) : 0; W.wind = gust;
    // 1) تكامل
    for (const p of W.P) {
      if (p.fixed) continue;
      let vx = (p.x - p.px), vy = (p.y - p.py); vx *= .9995; vy *= .9995; const vm = Math.hypot(vx, vy), cap = 25 * h; if (vm > cap) { vx *= cap / vm; vy *= cap / vm; }
      p.px = p.x; p.py = p.y;
      let ax = 0, ay = -G;
      if (gust && p.deck) ay += gust / p.m; // هبّات ريح صاعدة وهابطة على أرضية الجسر
      p.x += vx + ax * h * h; p.y += vy + ay * h * h;
    }
    // محرك العربة: العجلات على أرض/لوح تدفع العربة بسرعة هدف
    for (const c of W.carts) {
      if (c.done || c.fell || W.t < c.start) continue;
      for (const k of [0, 1]) { const p = W.P[c.i[k]]; if (!p.touch) continue; const vx = (p.x - p.px) / h, dv = c.dir * c.speed - vx, acc = Math.max(-4, Math.min(4, dv * 6)); p.x += acc * h * h; }
    }
    for (const p of W.P) { p.touch = false; }
    // 2) القيود
    for (const e of W.E) {
      if (e.broken) continue;
      const a = W.P[e.a], b = W.P[e.b], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-9, C = d - e.L0;
      e.lam = 0;
      if (e.rope && C <= 0) { e.f = 0; continue; }
      const wsum = a.w + b.w; if (!wsum) { e.f = 0; continue; }
      const at = e.comp / (h * h), dl = (-C) / (wsum + at); e.lam = dl;
      const nx = dx / d, ny = dy / d;
      a.x -= nx * dl * a.w; a.y -= ny * dl * a.w; b.x += nx * dl * b.w; b.y += ny * dl * b.w;
      e.f = -dl / (h * h); // موجب = شد، سالب = ضغط
    }
    // قيود الانثناء: نقطة المفصل بتحاول تبقى على الخط بين جارتيها
    for (const B of W.B) {
      if (B.e[0].broken || B.e[1].broken) continue;
      const a = W.P[B.a], b = W.P[B.b], c = W.P[B.c], dx = c.x - a.x, dy = c.y - a.y, L = Math.hypot(dx, dy) || 1e-9, nx = -dy / L, ny = dx / L;
      const t = ((b.x - a.x) * dx + (b.y - a.y) * dy) / (L * L), C = (b.x - a.x) * nx + (b.y - a.y) * ny;
      const wsum = b.w + a.w * (1 - t) * (1 - t) + c.w * t * t; if (!wsum) continue;
      const dl = -C / (wsum + B.comp / (h * h));
      b.x += nx * dl * b.w; b.y += ny * dl * b.w; a.x -= nx * dl * a.w * (1 - t); a.y -= ny * dl * a.w * (1 - t); c.x -= nx * dl * c.w * t; c.y -= ny * dl * c.w * t;
    }
    // 3) تصادم العجلات مع الألواح والأرض
    for (const p of W.P) {
      if (!p.wheel) continue;
      for (const g of W.ground) { // أرض: مستطيلات أسطح السوق
        if (p.x > g.x0 - .05 && p.x < g.x1 + .05 && p.y < g.y + WHEEL_R && p.y > g.y - 1.2) { p.y = g.y + WHEEL_R; if (p.py > p.y) p.py = p.y; p.touch = true; }
      }
      for (const e of W.E) {
        if (e.broken || e.type !== 'plank') continue;
        const a = W.P[e.a], b = W.P[e.b], q = closest(a.x, a.y, b.x, b.y, p.x, p.y);
        let nx = p.x - q.x, ny = p.y - q.y; const d = Math.hypot(nx, ny);
        if (d >= WHEEL_R || d < 1e-6) continue;
        nx /= d; ny /= d; if (ny < .2) continue; // العجلة فوق اللوح فقط
        const C = d - WHEEL_R, t = q.t, wseg = a.w * (1 - t) * (1 - t) + b.w * t * t, wsum = p.w + wseg; if (!wsum) continue;
        const dl = -C / wsum;
        p.x += nx * dl * p.w; p.y += ny * dl * p.w;
        a.x -= nx * dl * a.w * (1 - t); a.y -= ny * dl * a.w * (1 - t); b.x -= nx * dl * b.w * t; b.y -= ny * dl * b.w * t;
        p.touch = true;
        // احتكاك بسيط: تخميد الحركة العمودية على اللوح
      }
    }
    // 4) الانقطاع
    for (const e of W.E) {
      if (e.broken || e.type === 'cart') continue;
      const r = Math.abs(e.f) / e.limit; e.ratio = Math.max(r, (e.ratio || 0) * .995);
      if (r > W.maxRatio) W.maxRatio = r;
      if (r > 1) { e.broken = true; W.broke.push({ e, t: W.t }); }
    }
  }
  // حالة العربات
  for (const c of W.carts) {
    if (c.done || c.fell) continue;
    const top = W.P[c.i[2]], wx = (W.P[c.i[0]].x + W.P[c.i[1]].x) / 2;
    if (((c.dir > 0 && wx > c.goal) || (c.dir < 0 && wx < c.goal)) && Math.abs(W.P[c.i[0]].y - WHEEL_R) < .6) c.done = true;
    if (top.y < -5 || W.P[c.i[0]].y < -5 || top.y < W.P[c.i[0]].y - .2) c.fell = true; // وقعت أو انقلبت
  }
  if (W.post) return;
  if (W.carts.some(c => c.fell)) { W.over = true; W.win = false; }
  else if (W.carts.every(c => c.done)) { W.over = true; W.win = true; }
  else if (W.t > (L.time || 22)) { W.over = true; W.win = false; W.stuck = true; }
}

// كمية المواد: أمتار الخيط وعدد الألواح
export function usage(level, design) {
  let thread = 0, planks = 0;
  design.edges.forEach(e => { const a = design.nodes[e.a], b = design.nodes[e.b], L = Math.hypot(b.x - a.x, b.y - a.y); if (e.type === 'thread') thread += L; else planks += L; });
  return { thread, planks };
}
