// فيزياء مظلة الحرير (مستوى رأسي x,y بالأمتار + تأرجح نَوَسي θ)
// مقاومة الهواء: F = ½ ρ Cd A |v|² ؛ النفاذية تخفض Cd لكنها تخمد التأرجح (هكذا تُصمم المظلات الحقيقية مع فتحة قمة)
export const RHO = 1.2, G = 9.81, LINE = 6;
export const DENS = [ // كثافة النسج: نسبة الفراغات (نفاذية) من المفتوح إلى المسكّر
  { p: .40, name: 'مفتوح كتير' }, { p: .25, name: 'مفتوح' }, { p: .15, name: 'وسط' }, { p: .08, name: 'كثيف' }, { p: .02, name: 'مسكّر' }
];
export const SIZES = [{ A: 14, name: 'صغيرة' }, { A: 22, name: 'وسط' }, { A: 32, name: 'كبيرة' }];

export function canopy(cfg) {
  const p = DENS[cfg.d].p + (cfg.tear || 0), A = SIZES[cfg.s].A;
  let Cd = 1.5 * Math.max(.12, 1 - 1.8 * p); if (cfg.vent) Cd *= .93;
  const damp = .3 + 7 * (p - .09) + (cfg.vent ? 1.1 : 0); // سالب = تأرجح يتضخم ذاتياً
  return { p, A, Cd, damp };
}
export function terminal(cfg, m) { const c = canopy(cfg); return Math.sqrt(2 * m * G / (RHO * c.Cd * c.A)); }

export function windAt(L, x, y, t) {
  let wx = L.wind || 0, wy = 0;
  if (L.gust) wx += Math.sin(t * .9 + x * .05) * L.gust;
  for (const th of L.thermals || []) { const d = Math.abs(x - th.x); if (d < th.w && y < th.top) wy += th.v * (1 - (d / th.w) ** 2); }
  return [wx, wy];
}
export function groundAt(L, x) { for (const r of L.roofs) if (x >= r.x0 && x <= r.x1) return r.h; return 0; }

export function newFlight(L, cfg) {
  return { x: 2, y: L.h0, vx: 3, vy: 0, th: 0, w: 0, t: 0, open: 0, cfg: { ...cfg }, m: L.mass || 45, done: null, maxSwing: 0, hits: 0 };
}
// u: -1 يسار، 0، 1 يمين
export function step(L, F, u, dt) {
  if (F.done) return F;
  const c = canopy(F.cfg); F.t += dt; F.open = Math.min(1, F.open + dt * 1.6);
  const [wx, wy] = windAt(L, F.x, F.y, F.t);
  const rx = F.vx - wx, ry = F.vy - wy, sp = Math.hypot(rx, ry) || 1e-6;
  const k = .5 * RHO * c.Cd * c.A * F.open * (1 - Math.abs(u) * .12); // شدّ الحبل يسرّب هواء
  const fd = k * sp * sp;
  let ax = -fd * rx / sp / F.m, ay = -G - fd * ry / sp / F.m;
  // التوجيه: إمالة القبة تحوّل جزءاً من السحب أفقياً، والتأرجح يميل القوة أيضاً
  ax += (u * .55 + Math.sin(F.th) * .6) * fd / F.m;
  F.vx += ax * dt; F.vy += ay * dt; F.x += F.vx * dt; F.y += F.vy * dt;
  // التأرجح: نواس مع تخميد يعتمد على النفاذية + دفع من الهبّات وشدّ الحبال
  const gustForce = (L.gust ? Math.sin(F.t * 2.3 + F.x * .1) * L.gust * .08 * c.A / 22 : 0) + u * .25;
  const al = -(G / LINE) * Math.sin(F.th) - c.damp * F.w - 1.2 * F.w * F.w * F.w + gustForce + (c.damp < 0 ? .08 * Math.sign(F.w || 1) : 0);
  F.w += al * dt; F.th += F.w * dt; F.th = Math.max(-1.1, Math.min(1.1, F.th));
  F.maxSwing = Math.max(F.maxSwing, Math.abs(F.th));
  // العوائق (مآذن/جدران): اصطدام
  for (const o of L.walls || []) if (F.x > o.x0 && F.x < o.x1 && F.y < o.h) { F.done = { ok: false, why: 'wall', impact: sp }; return F; }
  const gy = groundAt(L, F.x);
  if (F.y <= gy) {
    F.y = gy; const impact = Math.abs(F.vy) + .6 * LINE * Math.abs(F.w) * Math.cos(F.th);
    const T = L.target, onT = F.x >= T.x0 && F.x <= T.x1, center = 1 - Math.abs(F.x - (T.x0 + T.x1) / 2) / ((T.x1 - T.x0) / 2);
    F.done = { ok: onT && impact < 6.2, onT, impact, center, why: impact >= 6.2 ? 'hard' : !onT ? 'miss' : '' };
  }
  if (F.x > L.xmax) F.done = { ok: false, why: 'miss', impact: 0 };
  return F;
}
export function stars(F) { const d = F.done; if (!d || !d.ok) return 0; let s = 1; if (d.impact < 5) s++; if (d.center > .4) s++; return s; }
