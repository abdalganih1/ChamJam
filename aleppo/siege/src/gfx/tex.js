// خامات مرسومة بالكود وقت التشغيل: حجر حلبي، بلاط مرصوف، منحدر القلعة، برونز، شاشات الوجوه، نوافذ المدينة
import * as THREE from 'three';

const cache = {};
let seed = 1234;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function toTex(c, rep = [1, 1], srgb = true) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep);
  t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
// خريطة نتوءات (normal) من خريطة ارتفاع رمادية
function normalFrom(hc, strength = 2.2) {
  const w = hc.width, h = hc.height, src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const out = canvas(w, h), ctx = out.getContext('2d'), img = ctx.createImageData(w, h), d = img.data;
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0); return out;
}
function speckle(ctx, w, h, n, cols, a = 0.08, s = 2) { for (let k = 0; k < n; k++) { ctx.fillStyle = cols[(rnd() * cols.length) | 0]; ctx.globalAlpha = a * rnd(); ctx.fillRect(rnd() * w, rnd() * h, s * rnd() + 0.5, s * rnd() + 0.5); } ctx.globalAlpha = 1; }

// حجر مداميك حلبي: كتل منحوتة بأطراف متآكلة وملاط
export function ashlar({ rows = 4, cols = 3, base = [214, 190, 150], var: v = 22, key = 'ashlar', ablaq = false } = {}) {
  if (cache[key]) return cache[key];
  const S = 512, c = canvas(S, S), x = c.getContext('2d'), hc = canvas(S, S), hx = hc.getContext('2d');
  x.fillStyle = '#6f5a43'; x.fillRect(0, 0, S, S); hx.fillStyle = '#000'; hx.fillRect(0, 0, S, S);
  const rh = S / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (S / cols / 2), bw = S / cols;
    for (let k = -1; k <= cols; k++) {
      const bx = k * bw + off + (rnd() - .5) * 10, by = r * rh, g = 5;
      const dark = ablaq && r % 2 === 1;
      const t = (rnd() - .5) * v, col = dark ? [70 + t * .5, 62 + t * .5, 56 + t * .5] : [base[0] + t, base[1] + t * .9, base[2] + t * .8];
      const grd = x.createLinearGradient(bx, by, bx, by + rh);
      grd.addColorStop(0, `rgb(${col.map(q => q + 14 | 0)})`); grd.addColorStop(1, `rgb(${col.map(q => q - 16 | 0)})`);
      x.fillStyle = grd; x.beginPath(); x.roundRect(bx + g, by + g, bw - 2 * g, rh - 2 * g, 7); x.fill();
      const hg = hx.createRadialGradient(bx + bw / 2, by + rh / 2, 4, bx + bw / 2, by + rh / 2, bw * .62);
      hg.addColorStop(0, '#fff'); hg.addColorStop(.75, '#ccc'); hg.addColorStop(1, '#666');
      hx.fillStyle = hg; hx.beginPath(); hx.roundRect(bx + g, by + g, bw - 2 * g, rh - 2 * g, 7); hx.fill();
      // تآكل وثقوب
      for (let p = 0; p < 26; p++) { const px = bx + g + rnd() * (bw - 2 * g), py = by + g + rnd() * (rh - 2 * g), pr = rnd() * 3 + 1; x.fillStyle = `rgba(80,60,40,${.18 * rnd()})`; x.beginPath(); x.arc(px, py, pr, 0, 7); x.fill(); hx.fillStyle = 'rgba(0,0,0,.25)'; hx.beginPath(); hx.arc(px, py, pr, 0, 7); hx.fill(); }
    }
  }
  speckle(x, S, S, 5000, ['#fff', '#3a2a1a', '#a08060'], .1);
  const n = normalFrom(hc, 3);
  return (cache[key] = { map: toTex(c), normalMap: toTex(n, [1, 1], false) });
}
// بلاط مرصوف للساحات
export function cobble(key = 'cobble') {
  if (cache[key]) return cache[key];
  const S = 512, c = canvas(S, S), x = c.getContext('2d'), hc = canvas(S, S), hx = hc.getContext('2d');
  x.fillStyle = '#5a4a3c'; x.fillRect(0, 0, S, S); hx.fillStyle = '#111'; hx.fillRect(0, 0, S, S);
  const n = 9, cs = S / n;
  for (let r = 0; r < n; r++) for (let k = 0; k < n + 1; k++) {
    const ox = (r % 2) * cs / 2, cx = k * cs + ox + (rnd() - .5) * 6, cy = r * cs + cs / 2 + (rnd() - .5) * 6, w = cs * (.42 + rnd() * .08), h = cs * (.4 + rnd() * .07);
    const t = (rnd() - .5) * 34, col = [176 + t, 150 + t, 118 + t * .8];
    x.fillStyle = `rgb(${col.map(q => q | 0)})`; x.beginPath(); x.ellipse(cx, cy, w, h, (rnd() - .5) * .3, 0, 7); x.fill();
    x.fillStyle = 'rgba(255,240,210,.12)'; x.beginPath(); x.ellipse(cx - w * .2, cy - h * .25, w * .6, h * .45, 0, 0, 7); x.fill();
    const g = hx.createRadialGradient(cx, cy, 2, cx, cy, w); g.addColorStop(0, '#fff'); g.addColorStop(.7, '#bbb'); g.addColorStop(1, '#222');
    hx.fillStyle = g; hx.beginPath(); hx.ellipse(cx, cy, w, h, 0, 0, 7); hx.fill();
  }
  speckle(x, S, S, 6000, ['#fff', '#2a1a10', '#8a7050'], .12);
  return (cache[key] = { map: toTex(c), normalMap: toTex(normalFrom(hc, 4), [1, 1], false) });
}
// منحدر القلعة الحجري (السفح المكسو)
export function glacis(key = 'glacis') {
  if (cache[key]) return cache[key];
  const S = 512, c = canvas(S, S), x = c.getContext('2d');
  x.fillStyle = '#8c7556'; x.fillRect(0, 0, S, S);
  const rows = 10, rh = S / rows;
  for (let r = 0; r < rows; r++) for (let k = -1; k < 8; k++) {
    const bw = S / 7, bx = k * bw + (r % 2) * bw / 2, t = (rnd() - .5) * 30;
    x.fillStyle = `rgb(${190 + t | 0},${166 + t | 0},${128 + t | 0})`; x.fillRect(bx + 3, r * rh + 3, bw - 6, rh - 5);
    x.fillStyle = 'rgba(0,0,0,.12)'; x.fillRect(bx + 3, r * rh + rh - 6, bw - 6, 3);
  }
  // بقع أعشاب
  for (let k = 0; k < 90; k++) { x.fillStyle = `rgba(${70 + rnd() * 30 | 0},${100 + rnd() * 30 | 0},${50},${.25 + rnd() * .3})`; x.beginPath(); x.arc(rnd() * S, rnd() * S, 3 + rnd() * 9, 0, 7); x.fill(); }
  speckle(x, S, S, 4000, ['#fff', '#2a1a10'], .1);
  return (cache[key] = { map: toTex(c) });
}
// برونز ونحاس بخدوش
export function bronze(key = 'bronze', base = '#b5832f') {
  if (cache[key]) return cache[key];
  const S = 256, c = canvas(S, S), x = c.getContext('2d'), r = canvas(S, S), rx = r.getContext('2d');
  x.fillStyle = base; x.fillRect(0, 0, S, S); rx.fillStyle = '#5a5a5a'; rx.fillRect(0, 0, S, S);
  for (let k = 0; k < 400; k++) { x.strokeStyle = `rgba(255,230,170,${rnd() * .12})`; x.lineWidth = rnd(); const a = rnd() * S, b = rnd() * S; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (rnd() - .5) * 40, b + (rnd() - .5) * 8); x.stroke(); rx.strokeStyle = `rgba(20,20,20,${rnd() * .3})`; rx.beginPath(); rx.moveTo(a, b); rx.lineTo(a + 20, b + 3); rx.stroke(); }
  for (let k = 0; k < 60; k++) { x.fillStyle = `rgba(40,90,70,${rnd() * .12})`; x.beginPath(); x.arc(rnd() * S, rnd() * S, rnd() * 10, 0, 7); x.fill(); }
  return (cache[key] = { map: toTex(c), roughnessMap: toTex(r, [1, 1], false) });
}
// شاشة وجه الروبوت: تعابير مبالغ فيها
export function face(expr, team) {
  const key = 'face_' + expr + team; if (cache[key]) return cache[key];
  const S = 128, c = canvas(S, S / 2), x = c.getContext('2d');
  const col = team === 0 ? '#7ffcf0' : '#ff4a3a';
  x.fillStyle = team === 0 ? '#061c22' : '#160406'; x.fillRect(0, 0, S, S / 2);
  x.fillStyle = col; x.strokeStyle = col; x.lineWidth = 5; x.lineCap = 'round'; x.shadowColor = col; x.shadowBlur = 10;
  const eye = (cx, cy) => {
    if (expr === 'norm' || expr === 'happy') { x.beginPath(); x.roundRect(cx - 11, cy - 13, 22, 26, 9); x.fill(); if (expr === 'happy') { x.fillStyle = team === 0 ? '#061c22' : '#160406'; x.fillRect(cx - 12, cy + 2, 24, 14); x.fillStyle = col; } }
    else if (expr === 'shock') { x.beginPath(); x.arc(cx, cy, 13, 0, 7); x.stroke(); x.beginPath(); x.arc(cx, cy, 4, 0, 7); x.fill(); }
    else if (expr === 'dizzy') { x.beginPath(); for (let a = 0; a < 12; a += .3) { const r = a * 1.1; x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } x.stroke(); }
    else if (expr === 'angry') { x.beginPath(); x.moveTo(cx - 12, cy - 6); x.lineTo(cx + 12, cy + 4); x.stroke(); x.beginPath(); x.arc(cx, cy + 6, 6, 0, 7); x.fill(); }
    else if (expr === 'off') { x.beginPath(); x.moveTo(cx - 10, cy); x.lineTo(cx + 10, cy); x.stroke(); }
  };
  const k = team === 1 && expr === 'norm' ? 'angry' : expr; void k;
  eye(40, 32); eye(88, 32);
  if (expr === 'shock') { x.font = '900 26px sans-serif'; x.fillText('!', 60, 22); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return (cache[key] = t);
}
// نوافذ المدينة: أطلس صغير مضيء للبيوت
export function windows(key = 'win') {
  if (cache[key]) return cache[key];
  const S = 256, c = canvas(S, S), x = c.getContext('2d'), e = canvas(S, S), ex = e.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#d9c3a0'); g.addColorStop(1, '#a88e6c'); x.fillStyle = g; x.fillRect(0, 0, S, S);
  speckle(x, S, S, 3000, ['#fff', '#5a4030'], .12, 3);
  ex.fillStyle = '#000'; ex.fillRect(0, 0, S, S);
  for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) {
    const wx = k * 64 + 22, wy = r * 64 + 18, lit = rnd() < .55;
    x.fillStyle = '#2a1e16'; x.beginPath(); x.roundRect(wx, wy, 20, 30, [10, 10, 2, 2]); x.fill();
    if (lit) { ex.fillStyle = `hsl(${32 + rnd() * 12},95%,${55 + rnd() * 15}%)`; ex.beginPath(); ex.roundRect(wx + 2, wy + 2, 16, 26, [8, 8, 1, 1]); ex.fill(); }
  }
  return (cache[key] = { map: toTex(c), emissiveMap: toTex(e) });
}
// شعار الراية (ترس داخل نجمة ثمانية)
export function banner(team) {
  const key = 'ban' + team; if (cache[key]) return cache[key];
  const c = canvas(128, 256), x = c.getContext('2d');
  x.fillStyle = team === 0 ? '#0f5a5c' : '#7a1218'; x.fillRect(0, 0, 128, 256);
  x.strokeStyle = '#e8b85a'; x.lineWidth = 4; x.strokeRect(8, 8, 112, 230);
  x.save(); x.translate(64, 110); x.fillStyle = team === 0 ? '#5ff2e0' : '#ff5a4a'; x.strokeStyle = '#e8b85a';
  for (let k = 0; k < 2; k++) { x.save(); x.rotate(k * Math.PI / 4); x.strokeRect(-30, -30, 60, 60); x.restore(); }
  x.beginPath(); for (let a = 0; a < 16; a++) { const r = a % 2 ? 22 : 16; x.lineTo(Math.cos(a / 16 * 6.283) * r, Math.sin(a / 16 * 6.283) * r); } x.closePath(); x.fill();
  x.fillStyle = team === 0 ? '#0f5a5c' : '#7a1218'; x.beginPath(); x.arc(0, 0, 7, 0, 7); x.fill(); x.restore();
  x.fillStyle = '#e8b85a'; x.beginPath(); x.moveTo(8, 238); x.lineTo(64, 252); x.lineTo(120, 238); x.fill();
  return (cache[key] = toTex(c));
}
// بقعة ظل ناعمة / توهج
export function blob(key = 'blob', inner = 'rgba(0,0,0,.55)') {
  if (cache[key]) return cache[key];
  const c = canvas(128, 128), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, inner); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); return (cache[key] = t);
}
export function glow(key = 'glow') {
  if (cache[key]) return cache[key];
  const c = canvas(128, 128), x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  return (cache[key] = new THREE.CanvasTexture(c));
}
// قماش المظلات المخطط
export function awning(key = 'awn') {
  if (cache[key]) return cache[key];
  const c = canvas(128, 64), x = c.getContext('2d');
  for (let k = 0; k < 8; k++) { x.fillStyle = k % 2 ? '#e8d6b0' : '#c9a56a'; x.fillRect(k * 16, 0, 16, 64); }
  speckle(x, 128, 64, 600, ['#fff', '#5a4030'], .1);
  return (cache[key] = toTex(c));
}
export function warn(key = 'warn', col = '#ff3b30') {
  if (cache[key]) return cache[key];
  const c = canvas(128, 128), x = c.getContext('2d');
  x.fillStyle = '#1a1414'; x.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283 + Math.PI / 6; x.lineTo(64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60); } x.fill();
  x.strokeStyle = col; x.lineWidth = 6; x.stroke();
  x.fillStyle = col; x.beginPath(); x.moveTo(64, 30); x.lineTo(96, 90); x.lineTo(32, 90); x.closePath(); x.fill();
  x.fillStyle = '#1a1414'; x.fillRect(60, 48, 8, 24); x.fillRect(60, 77, 8, 7);
  return (cache[key] = new THREE.CanvasTexture(c));
}
