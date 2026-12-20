/* =====================================================================
   LABS — small concept experiments: echo timing, radar sweep,
   IR threshold calibration, light-sensor reading.
   Each lab: world {w,h} in cm (y down), state 'run' | 'win', mistakes.
   ===================================================================== */
class EchoLab {
  constructor(L, P) { this.L = L; this.P = P; this.kind = 'echo'; this.world = { w: 120, h: 240 }; this.reset(); }
  reset() { const r = rng(this.L.seed); this.ds = []; for (let i = 0; i < this.L.rounds; i++) this.ds.push(Math.round(25 + r() * 160)); this.i = 0; this.state = 'run'; this.mist = 0; this.ping = null; this.us = null; this.t = 0; this.reveal = 0; this.fx = []; if (this.P.guess == null) this.P.guess = 100; }
  get d() { return this.ds[this.i]; }
  action(a) {
    if (this.state !== 'run') return;
    if (a === 'ping') { this.ping = { t: 0 }; Sound.ping(); this.us = null; }
    if (a === 'check') {
      if (this.us == null) return { msg: 'أرسل نبضة أولاً لتعرف الزمن.' };
      const ok = Math.abs(this.P.guess - this.d) <= 3;
      if (ok) { Sound.flag(); this.reveal = 1.6; this.last = this.d; this.i++; this.us = null; this.ping = null; if (this.i >= this.ds.length) { this.state = 'win'; } return { ok: true, msg: 'صحيح! الجدار على بُعد ' + ar(this.last) + ' سم.' }; }
      this.mist++; Sound.fail(); return { ok: false, msg: this.P.guess > this.d ? 'الجدار أقرب من ذلك. تذكّر: الزمن للذهاب والإياب معاً.' : 'الجدار أبعد من ذلك. اضرب الزمن في ٠٫٠٣٤٣ ثم اقسم على ٢.' };
    }
  }
  step(dt) {
    this.t += dt; this.reveal = Math.max(0, this.reveal - dt);
    if (this.ping) { this.ping.t += dt; const tot = 1.4; if (this.ping.t >= tot && this.us == null) { this.us = Math.round(this.d * 2 / .0343); Sound.tone(1900, .06, 'sine', .08); } if (this.ping.t > tot + .2) this.ping = null; }
  }
  hud() { return [['الجولة', ar(Math.min(this.i + 1, this.ds.length)) + ' من ' + ar(this.ds.length)], ['زمن الصدى', this.us == null ? '—' : ar(this.us) + ' µs', 'hot'], ['تخمينك', ar(this.P.guess) + ' سم']]; }
  draw(g, V) {
    const s = V.s, Y0 = 222, Y = d => Y0 - d; g.save(); g.translate(V.ox, V.oy); g.scale(s, s);
    g.fillStyle = '#0c1a26'; rr(g, 0, 0, 120, 240, 10); g.fill();
    // ruler on the right edge
    g.strokeStyle = 'rgba(106,168,255,.35)'; g.lineWidth = .6; g.fillStyle = 'rgba(160,200,255,.7)'; g.font = '500 6px Readex Pro'; g.textAlign = 'left';
    for (let d = 0; d <= 200; d += 10) { line(g, 104, Y(d), d % 50 ? 108 : 112, Y(d)); if (d % 50 === 0) g.fillText(ar(d), 106, Y(d) - 2); }
    // sensor at the bottom, facing up
    g.fillStyle = '#1b3a6b'; rr(g, 40, Y0, 32, 14, 2); g.fill(); g.fillStyle = '#d7dee6'; g.beginPath(); g.arc(48, Y0 + 1, 6, 0, 7); g.arc(64, Y0 + 1, 6, 0, 7); g.fill(); g.fillStyle = '#5b6570'; g.beginPath(); g.arc(48, Y0 + 1, 3, 0, 7); g.arc(64, Y0 + 1, 3, 0, 7); g.fill();
    g.fillStyle = '#9fc4ff'; g.font = '700 5px Readex Pro'; g.textAlign = 'center'; g.fillText('HC-SR04', 56, Y0 + 12);
    const wy = Y(this.d);
    if (this.ping) {
      const f = this.ping.t / 1.4, up = f < .5, y = up ? lerp(Y0, wy, f * 2) : lerp(wy, Y0, (f - .5) * 2);
      if (f <= 1) for (let k = 0; k < 3; k++) { g.strokeStyle = up ? `rgba(106,168,255,${.85 - k * .25})` : `rgba(255,181,71,${.85 - k * .25})`; g.lineWidth = 1.5; const r = Math.abs((up ? Y0 : wy) - y) + (up ? -k * 5 : k * 5); if (r > 1) { g.beginPath(); g.arc(56, up ? Y0 : wy, r, up ? -Math.PI / 2 - .4 : Math.PI / 2 - .4, up ? -Math.PI / 2 + .4 : Math.PI / 2 + .4); g.stroke(); } }
    }
    const show = this.state === 'win' || this.reveal > 0, wd = this.reveal > 0 && this.last ? this.last : this.d;
    if (show) { const y = Y(wd); g.fillStyle = '#2b4a63'; g.fillRect(8, y - 10, 92, 10); g.strokeStyle = '#8fd'; g.lineWidth = 1; g.strokeRect(8, y - 10, 92, 10); g.strokeStyle = 'rgba(62,240,208,.8)'; g.setLineDash([2, 2]); line(g, 20, y, 20, Y0); g.setLineDash([]); g.fillStyle = '#3ef0d0'; g.font = '700 8px Readex Pro'; g.textAlign = 'center'; g.save(); g.translate(14, (y + Y0) / 2); g.fillText(ar(wd), 0, 0); g.restore(); }
    else {
      const fg = g.createLinearGradient(0, 205, 0, 175); fg.addColorStop(0, 'rgba(12,26,38,0)'); fg.addColorStop(1, 'rgba(30,44,66,.97)');
      g.fillStyle = fg; rr(g, 4, 4, 98, 201, 8); g.fill();
      g.fillStyle = 'rgba(160,200,255,.45)'; g.font = '600 8px Readex Pro'; g.textAlign = 'center'; g.fillText('ضباب…', 52, 90); g.font = '500 6px Readex Pro'; g.fillText('الجدار في مكان ما هنا', 52, 101);
    }
    // the guess line
    const gy = Y(this.P.guess); g.strokeStyle = '#ffb547'; g.lineWidth = 1.4; g.setLineDash([4, 3]); line(g, 6, gy, 102, gy); g.setLineDash([]);
    g.fillStyle = '#ffb547'; g.beginPath(); g.moveTo(102, gy); g.lineTo(108, gy - 3.5); g.lineTo(108, gy + 3.5); g.fill();
    g.restore();
  }
}

class RadarLab {
  constructor(L, P) { this.L = L; this.P = P; this.kind = 'radar'; this.world = { w: 360, h: 196 }; this.reset(); }
  reset() {
    const r = rng(this.L.seed); this.objs = [];
    while (this.objs.length < this.L.boxes) { const a = (20 + r() * 140) * D2R, d = 55 + r() * 100, x = 160 + Math.cos(a) * d, y = 180 - Math.sin(a) * d; if (this.objs.every(o => Math.hypot(o.x - x, o.y - y) > 60)) this.objs.push({ x, y, w: 22, h: 22 }); }
    this.ang = 0; this.dir = 1; this.blips = []; this.marks = []; this.state = 'run'; this.mist = 0; this.t = 0;
  }
  ray(a) { const dx = Math.cos(a), dy = -Math.sin(a); let best = 400; for (const o of this.objs) { const t = rayRect(160, 180, dx, dy, [o.x - o.w / 2, o.y - o.h / 2, o.w, o.h]); if (t < best) best = t; } return best; }
  step(dt) {
    this.t += dt; const prev = this.ang; this.ang += this.dir * 70 * dt; if (this.ang > 180) { this.ang = 180; this.dir = -1; } if (this.ang < 0) { this.ang = 0; this.dir = 1; }
    for (let a = Math.min(prev, this.ang); a <= Math.max(prev, this.ang); a += 1.5) { const d = this.ray(a * D2R); if (d < 170) { this.blips.push({ x: 160 + Math.cos(a * D2R) * d, y: 180 - Math.sin(a * D2R) * d, a, d, l: 1 }); if (Math.random() < .12) Sound.tone(1400 + Math.random() * 200, .03, 'sine', .03); } }
    if (this.blips.length > 1500) this.blips.splice(0, this.blips.length - 1500);
    Sound.setServo(.35);
  }
  pointer(type, x, y) {
    x -= 20; y -= 6;
    if (type !== 'down' || this.state !== 'run') return;
    const i = this.marks.findIndex(m => Math.hypot(m.x - x, m.y - y) < 14);
    if (i >= 0) { this.marks.splice(i, 1); Sound.del(); return; }
    if (this.marks.length >= this.L.boxes) { Sound.tone(300, .08, 'square', .05); return { msg: 'وضعت كل العلامات. المس علامة لتزيلها.' }; }
    if (y > 182) return; this.marks.push({ x, y }); Sound.add();
  }
  action(a) {
    if (a !== 'check') return;
    if (this.marks.length < this.L.boxes) return { msg: `ضع ${ar(this.L.boxes)} علامات أولاً.` };
    const used = new Set(); let ok = 0;
    for (const o of this.objs) { let bi = -1, bd = 20; this.marks.forEach((m, i) => { const d = Math.hypot(m.x - o.x, m.y - o.y); if (!used.has(i) && d < bd) { bd = d; bi = i; } }); if (bi >= 0) { used.add(bi); ok++; } }
    if (ok === this.objs.length) { this.state = 'win'; Sound.quiet(); return { ok: true }; }
    this.mist++; Sound.fail(); return { ok: false, msg: `${ar(ok)} من ${ar(this.objs.length)} صحيحة. ضع العلامة في وسط مجموعة النقاط.` };
  }
  hud() { const d = this.ray(this.ang * D2R); return [['زاوية السيرفو', ar(Math.round(this.ang)) + '°'], ['المسافة', d < 170 ? ar(Math.round(d)) + ' سم' : 'لا صدى', 'hot'], ['العلامات', ar(this.marks.length) + ' / ' + ar(this.L.boxes)]]; }
  draw(g, V) {
    const s = V.s; g.save(); g.translate(V.ox + 20 * s, V.oy + 6 * s); g.scale(s, s);
    g.fillStyle = '#04140f'; g.beginPath(); g.arc(160, 180, 172, Math.PI, 2 * Math.PI); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(78,240,138,.22)'; g.lineWidth = .8;
    for (let r = 50; r <= 170; r += 40) { g.beginPath(); g.arc(160, 180, r, Math.PI, 2 * Math.PI); g.stroke(); }
    for (let a = 0; a <= 180; a += 30) { const c = Math.cos(a * D2R), sn = Math.sin(a * D2R); line(g, 160, 180, 160 + c * 170, 180 - sn * 170); g.fillStyle = 'rgba(78,240,138,.5)'; g.font = '500 7px Readex Pro'; g.textAlign = 'center'; g.fillText(ar(a) + '°', 160 + c * 178, 182 - sn * 178); }
    g.fillStyle = 'rgba(78,240,138,.4)'; for (let r = 50; r <= 170; r += 40) g.fillText(ar(r), 163 + r, 188);
    // sweep
    const a = this.ang * D2R, sw = g.createConicGradient ? null : null;
    for (let k = 0; k < 14; k++) { const aa = a - this.dir * k * 1.6 * D2R; g.strokeStyle = `rgba(78,240,138,${.5 - k * .035})`; g.lineWidth = 2.2; line(g, 160, 180, 160 + Math.cos(aa) * 170, 180 - Math.sin(aa) * 170); }
    // blips
    for (const b of this.blips) { g.fillStyle = 'rgba(140,255,170,.7)'; g.fillRect(b.x - 1.2, b.y - 1.2, 2.4, 2.4); }
    // objects revealed on win
    if (this.state === 'win') for (const o of this.objs) { g.fillStyle = 'rgba(255,181,71,.5)'; g.fillRect(o.x - o.w / 2, o.y - o.h / 2, o.w, o.h); g.strokeStyle = '#ffb547'; g.strokeRect(o.x - o.w / 2, o.y - o.h / 2, o.w, o.h); }
    // marks
    for (const m of this.marks) { g.strokeStyle = '#ffb547'; g.lineWidth = 1.8; g.beginPath(); g.arc(m.x, m.y, 8, 0, 7); g.stroke(); line(g, m.x - 12, m.y, m.x + 12, m.y); line(g, m.x, m.y - 12, m.x, m.y + 12); }
    // sensor on servo
    g.save(); g.translate(160, 180); g.rotate(-a + Math.PI / 2); g.fillStyle = '#1b3a6b'; rr(g, -8, -5, 16, 6, 1); g.fill(); g.fillStyle = '#d7dee6'; g.beginPath(); g.arc(-4, -5, 3, 0, 7); g.arc(4, -5, 3, 0, 7); g.fill(); g.restore();
    g.fillStyle = '#1f6fd0'; rr(g, 150, 180, 20, 8, 2); g.fill();
    g.restore();
  }
}

class IrLab {
  constructor(L, P) { this.L = L; this.P = P; this.kind = 'irlab'; this.world = { w: 260, h: 120 }; this.reset(); }
  reset() { this.vis = this.L.strip.map(() => false); this.state = 'run'; this.t = 0; this.okT = 0; this.mist = 0; if (this.P.pos == null) this.P.pos = 20; if (this.P.th == null) this.P.th = 950; this.cx = 10 + this.P.pos; }
  get idx() { return clamp(Math.floor((this.cx - 10) / 40), 0, this.L.strip.length - 1); }
  reading() { const st = this.L.strip, x = this.cx - 10, i = clamp(Math.floor(x / 40), 0, st.length - 1), fr = x / 40 - i; let v = st[i][0]; if (fr > .85 && i < st.length - 1) v = lerp(v, st[i + 1][0], (fr - .85) / .3); if (fr < .15 && i > 0) v = lerp(st[i - 1][0], v, .5 + fr / .3); return v + Math.sin(this.t * 13) * 6; }
  correct(i) { const [v, k] = this.L.strip[i]; return (v < this.P.th) === (k === 'k'); }
  step(dt) {
    this.t += dt; const tgt = 10 + this.P.pos; this.cx += clamp(tgt - this.cx, -200 * dt, 200 * dt);
    if (!this.vis[this.idx]) { this.vis[this.idx] = true; Sound.tick(); }
    if (this.state === 'run' && this.vis.every(Boolean) && this.L.strip.every((_, i) => this.correct(i))) { this.okT += dt; if (this.okT > .8) { this.state = 'win'; Sound.quiet(); } } else this.okT = 0;
  }
  hud() { const v = this.reading(); return [['القراءة', ar(Math.round(v)), 'hot'], ['العتبة', ar(this.P.th)], ['الحكم', v < this.P.th ? 'أسود' : 'أبيض', v < this.P.th ? 'dark' : 'lite']]; }
  draw(g, V) {
    const s = V.s; g.save(); g.translate(V.ox, V.oy); g.scale(s, s);
    g.fillStyle = '#0c1a26'; rr(g, -4, -4, 268, 128, 10); g.fill();
    this.L.strip.forEach(([v], i) => { const c = Math.round(v / 1023 * 235 + 12); g.fillStyle = `rgb(${c},${c},${c + 2})`; g.fillRect(10 + i * 40, 20, 40, 50); });
    g.strokeStyle = 'rgba(255,255,255,.2)'; g.strokeRect(10, 20, 240, 50);
    this.L.strip.forEach((st, i) => {
      const x = 30 + i * 40;
      if (!this.vis[i]) { g.fillStyle = 'rgba(160,200,255,.45)'; g.font = '700 10px Readex Pro'; g.textAlign = 'center'; g.fillText('؟', x, 88); return; }
      const ok = this.correct(i), black = st[0] < this.P.th;
      g.fillStyle = 'rgba(200,220,240,.75)'; g.font = '600 7px Readex Pro'; g.textAlign = 'center'; g.fillText(ar(st[0]), x, 84);
      g.fillStyle = black ? '#c58bff' : '#e9f0ff'; g.font = '700 7px Readex Pro'; g.fillText(black ? 'أسود' : 'أبيض', x, 94);
      g.fillStyle = ok ? '#4ef08a' : '#ff5a6e'; g.font = '700 10px Readex Pro'; g.fillText(ok ? '✓' : '✗', x, 107);
    });
    // threshold bar
    g.fillStyle = 'rgba(197,139,255,.25)'; g.fillRect(10, 8, 240, 5); const tx = 10 + this.P.th / 1023 * 240; g.fillStyle = '#c58bff'; g.fillRect(tx - 1, 5, 2, 11); g.font = '600 6px Readex Pro'; g.textAlign = 'center'; g.fillText('العتبة', tx, 3.5);
    // the sensor module riding over the strip
    const x = this.cx; g.fillStyle = 'rgba(0,0,0,.4)'; rr(g, x - 9, 30, 18, 34, 3); g.fill();
    g.fillStyle = '#0d2a18'; rr(g, x - 8, 28, 16, 32, 3); g.fill(); g.strokeStyle = '#2f7a4a'; g.stroke();
    g.fillStyle = '#d7dee6'; g.beginPath(); g.arc(x - 3, 36, 2.4, 0, 7); g.fill(); g.fillStyle = '#222'; g.beginPath(); g.arc(x + 3, 36, 2.4, 0, 7); g.fill();
    const v = this.reading(), black = v < this.P.th; g.fillStyle = black ? '#ff3b6b' : '#4a1020'; g.beginPath(); g.arc(x, 52, 2, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,80,120,.35)'; g.lineWidth = 1; for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(x - 3, 36, 4 + k * 3 + (this.t * 8 % 3), Math.PI * .2, Math.PI * .8); g.stroke(); }
    g.restore();
  }
}

class LdrLab {
  constructor(L, P) { this.L = L; this.P = P; this.kind = 'ldrlab'; this.world = { w: 300, h: 300 }; this.reset(); }
  reset() { this.lamp = { x: 60, y: 60 }; this.sens = { x: 150, y: 200, a: 0 }; this.i = 0; this.hold = 0; this.state = 'run'; this.t = 0; this.drag = false; this.mist = 0; }
  read() { const l = this.lamp, p = this.sens, dx = l.x - p.x, dy = l.y - p.y, d = Math.hypot(dx, dy), cs = d > 1 ? -dy / d : 1; return clamp(30 + 1000 * Math.pow(Math.max(0, cs * .5 + .5), 1.6) / (1 + (d / 100) ** 2), 0, 1023); }
  pointer(type, x, y) {
    if (type === 'down' && Math.hypot(x - this.lamp.x, y - this.lamp.y) < 40) this.drag = true;
    if (type === 'move' && this.drag) { this.lamp.x = clamp(x, 10, 290); this.lamp.y = clamp(y, 10, 290); if (Math.hypot(this.lamp.x - this.sens.x, this.lamp.y - this.sens.y) < 14) { const a = Math.atan2(this.lamp.y - this.sens.y, this.lamp.x - this.sens.x); this.lamp.x = this.sens.x + Math.cos(a) * 14; this.lamp.y = this.sens.y + Math.sin(a) * 14; } }
    if (type === 'up') this.drag = false;
  }
  step(dt) {
    this.t += dt; if (this.state !== 'run') return;
    const tg = this.L.targets[this.i], v = this.read();
    if (Math.abs(v - tg) <= 40) { this.hold += dt; if (this.hold >= this.L.hold) { this.hold = 0; this.i++; Sound.flag(); if (this.i >= this.L.targets.length) { this.state = 'win'; } } } else this.hold = Math.max(0, this.hold - dt);
  }
  hud() { const v = this.read(); return [['القراءة', ar(Math.round(v)), 'sun'], ['الهدف', this.i < this.L.targets.length ? ar(this.L.targets[this.i]) + ' ± ٤٠' : '✓'], ['البُعد', ar(Math.round(Math.hypot(this.lamp.x - this.sens.x, this.lamp.y - this.sens.y))) + ' سم']]; }
  draw(g, V) {
    const s = V.s; g.save(); g.translate(V.ox, V.oy); g.scale(s, s);
    g.fillStyle = '#05070f'; rr(g, 0, 0, 300, 300, 12); g.fill(); g.save(); rr(g, 0, 0, 300, 300, 12); g.clip();
    const l = this.lamp, gr = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, 220); gr.addColorStop(0, 'rgba(255,236,160,.55)'); gr.addColorStop(.3, 'rgba(255,210,90,.18)'); gr.addColorStop(1, 'rgba(255,200,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, 300, 300);
    g.strokeStyle = 'rgba(255,224,102,.08)'; g.lineWidth = 1; for (let r = 30; r < 300; r += 30) { g.beginPath(); g.arc(this.sens.x, this.sens.y, r, 0, 7); g.stroke(); }
    // field of view
    g.fillStyle = 'rgba(255,224,102,.06)'; g.beginPath(); g.moveTo(this.sens.x, this.sens.y); g.arc(this.sens.x, this.sens.y, 300, -Math.PI, 0); g.fill();
    g.restore();
    drawLamp(g, { x: l.x, y: l.y, p: 1, drag: true }, this.t);
    // sensor
    const v = this.read() / 1023, p = this.sens;
    g.fillStyle = `rgba(255,224,102,${.1 + v * .5})`; g.beginPath(); g.arc(p.x, p.y, 10 + v * 14, 0, 7); g.fill();
    g.fillStyle = '#e7d7a8'; g.beginPath(); g.arc(p.x, p.y, 8, 0, 7); g.fill(); g.strokeStyle = '#a14a2a'; g.lineWidth = 1.3; g.beginPath(); for (let k = -3; k <= 3; k++) g.lineTo(p.x + k * 1.6, p.y + (k % 2 ? -3 : 3)); g.stroke();
    g.strokeStyle = '#9aa'; g.lineWidth = 1; line(g, p.x - 3, p.y + 8, p.x - 3, p.y + 20); line(g, p.x + 3, p.y + 8, p.x + 3, p.y + 20);
    g.strokeStyle = 'rgba(255,224,102,.5)'; g.setLineDash([3, 3]); line(g, p.x, p.y, l.x, l.y); g.setLineDash([]);
    // meter
    const tg = this.L.targets; g.fillStyle = 'rgba(255,255,255,.08)'; rr(g, 20, 270, 260, 10, 5); g.fill();
    g.fillStyle = '#ffe066'; rr(g, 20, 270, 260 * v, 10, 5); g.fill();
    tg.forEach((t, i) => { const x = 20 + t / 1023 * 260; g.fillStyle = i < this.i ? '#4ef08a' : i === this.i ? '#fff' : 'rgba(255,255,255,.35)'; g.fillRect(x - 1, 264, 2, 22); });
    if (this.hold > 0 && this.state === 'run') { g.strokeStyle = '#3ef0d0'; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y, 16, -1.57, -1.57 + 6.283 * this.hold / this.L.hold); g.stroke(); }
    g.restore();
  }
}
