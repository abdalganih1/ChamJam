// صور الجوائز وخلفيات المحافظات: مرسومة كلها بالكود (SVG يدوي، بلا صور خارجية ولا توليد بالذكاء الاصطناعي)
const G = '#ffd36b', G2 = '#a86b10', DK = '#2a1600', CY = '#7fe8ff', RD = '#ff4b4b';
const defs = `<defs>
<radialGradient id="rg-gold" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff1b8"/><stop offset=".55" stop-color="${G}"/><stop offset="1" stop-color="${G2}"/></radialGradient>
<radialGradient id="rg-cy" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#ffffff"/><stop offset=".5" stop-color="${CY}"/><stop offset="1" stop-color="#1a6a8a"/></radialGradient>
<linearGradient id="lg-stone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f1e4c6"/><stop offset="1" stop-color="#b9a47c"/></linearGradient>
<linearGradient id="lg-clay" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9a26a"/><stop offset="1" stop-color="#8a5328"/></linearGradient>
</defs>`;
function gear(cx, cy, r, teeth, fill) {
  let d = '';
  for (let i = 0; i < teeth * 2; i++) {
    const a0 = (i / (teeth * 2)) * Math.PI * 2, a1 = ((i + 1) / (teeth * 2)) * Math.PI * 2, rr = i % 2 ? r * 0.82 : r;
    d += `${i ? 'L' : 'M'}${(cx + Math.cos(a0) * rr).toFixed(1)},${(cy + Math.sin(a0) * rr).toFixed(1)}L${(cx + Math.cos(a1) * rr).toFixed(1)},${(cy + Math.sin(a1) * rr).toFixed(1)}`;
  }
  return `<path d="${d}Z" fill="${fill}" stroke="${DK}" stroke-width="1.5"/>`;
}
const ART = {
  'ترس الزيتون': gear(32, 32, 26, 12, 'url(#rg-gold)') + `<circle cx="32" cy="32" r="11" fill="#5a3a10"/><ellipse cx="32" cy="32" rx="5.5" ry="8" fill="#6f8f2a" stroke="#2e3d0c" stroke-width="1.5" transform="rotate(-25 32 32)"/><path d="M34 24 q6 -6 10 -4" stroke="#3f5f16" stroke-width="2" fill="none"/>`,
  'لوح إيبلا المنطقي': `<rect x="10" y="6" width="44" height="52" rx="7" fill="url(#lg-clay)" stroke="#4a2a10" stroke-width="2"/><path d="M24 22 h8 a10 10 0 0 1 0 20 h-8 z" fill="none" stroke="${G}" stroke-width="3"/><path d="M16 27 h8 M16 37 h8 M42 32 h8" stroke="${G}" stroke-width="3" stroke-linecap="round"/><path d="M16 50 l4 -3 l4 3 l4 -3 l4 3 l4 -3 l4 3" stroke="#4a2a10" stroke-width="1.5" fill="none"/><path d="M18 12 l3 3 m6 -3 l3 3 m6 -3 l3 3" stroke="#4a2a10" stroke-width="1.5"/>`,
  'حجر القلعة': `<path d="M8 22 h8 v-8 h8 v8 h16 v-8 h8 v8 h8 v34 h-48 z" fill="url(#lg-stone)" stroke="#5a4a2a" stroke-width="2"/><path d="M8 36 h48 M24 22 v14 M40 22 v14 M16 36 v20 M32 36 v20 M48 36 v20" stroke="#8a7650" stroke-width="1.5"/><path d="M32 28 l9 4 v7 c0 6 -4 10 -9 12 c-5 -2 -9 -6 -9 -12 v-7 z" fill="url(#rg-gold)" stroke="${DK}" stroke-width="1.5"/>`,
  'بطاقة الجاكار المثقّبة': `<rect x="6" y="12" width="52" height="40" rx="4" fill="#e9d6a8" stroke="#6a4e22" stroke-width="2"/>` + [0, 1, 2, 3].map((r) => [0, 1, 2, 3, 4, 5].map((c) => ((r * 7 + c * 3) % 4 === 0 || (r + c) % 3 === 0) ? `<rect x="${12 + c * 7.5}" y="${18 + r * 7.5}" width="4" height="4" rx="1" fill="#3a2410"/>` : '').join('')).join('') + `<circle cx="10" cy="16" r="1.6" fill="#6a4e22"/><circle cx="54" cy="16" r="1.6" fill="#6a4e22"/><path d="M6 52 c10 4 20 4 26 0" stroke="#c0392b" stroke-width="2.5" fill="none"/>`,
  'خوارزمية السوق': `<rect x="6" y="6" width="52" height="52" rx="8" fill="#22304f" stroke="${G}" stroke-width="2"/>` + [0, 1, 2, 3].map((i) => `<path d="M${16 + i * 11} 10 v44 M10 ${16 + i * 11} h44" stroke="#3c4d78" stroke-width="3"/>`).join('') + `<path d="M16 49 V38 H27 V27 H38 V16 H49" stroke="${G}" stroke-width="4" fill="none" stroke-linejoin="round"/><circle cx="16" cy="49" r="4" fill="#3dff9a"/><path d="M49 9 l6 7 l-6 7 l-6 -7 z" fill="${RD}"/>`,
  'بكرة الخيط الذكي': `<rect x="14" y="8" width="36" height="7" rx="3" fill="#8a5a2a"/><rect x="14" y="49" width="36" height="7" rx="3" fill="#8a5a2a"/><rect x="19" y="15" width="26" height="34" fill="#c0392b"/>` + [0, 1, 2, 3, 4, 5].map((i) => `<path d="M19 ${18 + i * 5.5} h26" stroke="#ff8a7a" stroke-width="1.5"/>`).join('') + `<path d="M45 30 c8 2 10 10 4 16 s-2 10 6 10" stroke="#ff6a5a" stroke-width="2.5" fill="none"/><circle cx="55" cy="56" r="3" fill="${CY}"/>`,
  'خطوة السلورة الصامتة': `<path d="M22 52 c-7 0 -9 -10 -7 -18 s6 -14 11 -12 s4 10 2 18 s-1 12 -6 12z" fill="#e8d8b8" stroke="#6a5a3a" stroke-width="1.5"/><path d="M42 40 c-6 0 -8 -9 -6 -16 s5 -12 9 -10 s4 9 2 16 s-1 10 -5 10z" fill="#e8d8b8" stroke="#6a5a3a" stroke-width="1.5" opacity=".75"/><path d="M8 10 q24 18 48 0" stroke="${CY}" stroke-width="2" fill="none" stroke-dasharray="3 4"/><path d="M48 50 l8 8 M56 50 l-8 8" stroke="${RD}" stroke-width="2.5" stroke-linecap="round"/>`,
  'يراعات العاصي': [[20, 22, 7], [40, 16, 5], [44, 38, 8], [22, 44, 5], [32, 30, 4]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r * 1.9}" fill="#d8ff6a" opacity=".18"/><circle cx="${x}" cy="${y}" r="${r * 0.55}" fill="#f6ffb0"/><path d="M${x - r * 0.9} ${y - r * 0.3} q-3 -4 -1 -6 M${x + r * 0.9} ${y - r * 0.3} q3 -4 1 -6" stroke="#bfe0ff" stroke-width="1.2" fill="none"/>`).join('') + `<path d="M4 58 q14 -6 28 0 t28 0" stroke="#3aa0d0" stroke-width="2.5" fill="none"/>`,
  'المتحكّم المنطقي': `<rect x="8" y="12" width="48" height="40" rx="5" fill="#3a4250" stroke="#a8b4c8" stroke-width="2"/><rect x="14" y="18" width="22" height="12" rx="2" fill="#0c1a12" stroke="#3dff9a" stroke-width="1"/><path d="M17 27 l4 -5 l4 3 l4 -5 l4 3" stroke="#3dff9a" stroke-width="1.5" fill="none"/>` + [0, 1, 2, 3].map((i) => `<circle cx="${43 + (i % 2) * 7}" cy="${21 + Math.floor(i / 2) * 7}" r="2.6" fill="${['#3dff9a', '#ffd36b', '#ff4b4b', '#3dff9a'][i]}"/>`).join('') + [0, 1, 2, 3, 4, 5, 6].map((i) => `<rect x="${13 + i * 6}" y="38" width="3.5" height="9" fill="#c8a060"/>`).join(''),
  'كاشف الكذب': `<circle cx="27" cy="27" r="17" fill="#0e2030" stroke="url(#rg-gold)" stroke-width="5"/><path d="M14 27 q13 -11 26 0 q-13 11 -26 0z" fill="#e8f4ff"/><circle cx="27" cy="27" r="5" fill="#2a6ab0"/><circle cx="27" cy="27" r="2" fill="#000"/><path d="M40 40 l14 14" stroke="${G2}" stroke-width="8" stroke-linecap="round"/><path d="M40 40 l14 14" stroke="${G}" stroke-width="4" stroke-linecap="round"/>`,
  'بكرة الضوء': `<ellipse cx="32" cy="12" rx="20" ry="6" fill="#4a5a70" stroke="#a8b4c8" stroke-width="1.5"/><rect x="16" y="12" width="32" height="38" fill="#152238"/>` + [0, 1, 2, 3, 4, 5, 6].map((i) => `<path d="M16 ${16 + i * 5} q16 4 32 0" stroke="${CY}" stroke-width="2" fill="none" opacity="${0.5 + i * 0.07}"/>`).join('') + `<ellipse cx="32" cy="52" rx="20" ry="6" fill="#4a5a70" stroke="#a8b4c8" stroke-width="1.5"/><path d="M48 30 q10 6 8 22" stroke="#fff" stroke-width="2" fill="none"/><circle cx="56" cy="52" r="5" fill="url(#rg-cy)"/>`,
  'خاتم الأبواب السبعة': `<circle cx="32" cy="34" r="20" fill="none" stroke="url(#rg-gold)" stroke-width="8"/><circle cx="32" cy="34" r="20" fill="none" stroke="${DK}" stroke-width="1" opacity=".5"/>` + [0, 1, 2, 3, 4, 5, 6].map((i) => { const a = -Math.PI / 2 + (i / 7) * Math.PI * 2; return `<circle cx="${(32 + Math.cos(a) * 20).toFixed(1)}" cy="${(34 + Math.sin(a) * 20).toFixed(1)}" r="2.6" fill="${i % 2 ? '#3dff9a' : CY}" stroke="${DK}" stroke-width=".8"/>`; }).join('') + `<path d="M26 6 l6 -3 l6 3 l-6 8z" fill="#ff5a5a" stroke="${DK}" stroke-width="1"/>`,
  'قطعة بردى الذهبية': `<path d="M12 14 h14 c0 -6 12 -6 12 0 h14 v14 c6 0 6 12 0 12 v14 h-14 c0 6 -12 6 -12 0 h-14 v-14 c-6 0 -6 -12 0 -12 z" fill="url(#rg-gold)" stroke="${DK}" stroke-width="1.8"/><path d="M14 40 q9 -7 18 0 t18 0" stroke="#2a6ab0" stroke-width="3" fill="none"/><path d="M22 34 v-12 M18 26 q4 -6 8 0" stroke="#3f6f1a" stroke-width="2" fill="none"/><path d="M38 34 v-10 h6 v10 M37 24 q4 -5 8 0" stroke="#6a4a1a" stroke-width="1.6" fill="none"/>`,
  'نواة زيرو المطفأة': `<circle cx="32" cy="32" r="26" fill="#9adfff" opacity=".12"/><circle cx="32" cy="32" r="19" fill="#1a2a3a" stroke="#7fb8d8" stroke-width="2"/><circle cx="32" cy="32" r="9" fill="#2a3e52" stroke="#a8d8f0" stroke-width="1.5"/><path d="M32 13 v6 M32 45 v6 M13 32 h6 M45 32 h6" stroke="#a8d8f0" stroke-width="2"/><path d="M27 32 h10" stroke="#e8f8ff" stroke-width="2.5" stroke-linecap="round"/><path d="M20 12 l2 4 l2 -4 l-2 -4z M48 46 l2 4 l2 -4 l-2 -4z" fill="#e8f8ff"/>`,
};
let uid = 0;
export const hasArt = (n) => !!ART[n];
export function rewardSVG(n) {
  const a = ART[n]; if (!a) return '';
  const k = 'r' + (++uid) + '-';
  return `<svg viewBox="0 0 64 64" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${(defs + a).replace(/id="(rg|lg)-/g, `id="${k}$1-`).replace(/url\(#(rg|lg)-/g, `url(#${k}$1-`)}</svg>`;
}

// خلفية لكل محافظة: سماء ليلية بلونها + ظلّ معالمها (مرسومة باليد بالكود)
const SKY = {
  'SYR-ID': ['#0b1424', '#3a1d14', '#c0582c'],
  'SYR-HL': ['#0d1020', '#3a2038', '#d07a3a'],
  'SYR-HM': ['#071a24', '#103040', '#2f8a7a'],
  'SYR-HI': ['#0e1020', '#2a1830', '#c06a2a'],
  'SYR-DI': ['#080c1e', '#1a1638', '#6a4ab8'],
};
function sil(iso) {
  const f = '#05070d';
  if (iso === 'SYR-ID') { // بساتين زيتون على تراب أحمر + برج ساعة إدلب + مدافن البارة الهرمية
    let t = ''; for (let i = 0; i < 14; i++) { const x = 20 + i * 75 + (i % 3) * 9, y = 470 - (i % 2) * 8; t += `<ellipse cx="${x}" cy="${y - 28}" rx="34" ry="22" fill="${f}"/><ellipse cx="${x + 18}" cy="${y - 40}" rx="20" ry="15" fill="${f}"/><rect x="${x - 3}" y="${y - 14}" width="6" height="22" fill="${f}"/>`; }
    return `<path d="M0 480 Q300 455 600 470 T1100 462 V600 H0Z" fill="#3a1408"/>${t}<rect x="520" y="300" width="34" height="150" fill="${f}"/><rect x="512" y="292" width="50" height="14" fill="${f}"/><circle cx="537" cy="330" r="11" fill="#ffd36b" opacity=".8"/><path d="M520 292 l17 -26 l17 26z" fill="${f}"/><path d="M800 452 l40 -50 l40 50z M890 452 l30 -38 l30 38z" fill="${f}"/>`;
  }
  if (iso === 'SYR-HL') { // التل والقلعة + الجسر + المآذن
    return `<ellipse cx="560" cy="330" rx="330" ry="150" fill="#ff9a4a" opacity=".22"/><ellipse cx="560" cy="340" rx="180" ry="80" fill="#ffc06a" opacity=".18"/><path d="M250 600 C330 420 380 380 560 370 C740 380 790 420 870 600Z" fill="#0a0a14"/><path d="M400 372 v-60 h20 v-14 h14 v14 h20 v-14 h14 v14 h70 v-14 h14 v14 h20 v-14 h14 v14 h20 v60z" fill="${f}"/><rect x="540" y="250" width="20" height="62" fill="${f}"/><path d="M536 250 h28 l-14 -18z" fill="${f}"/><path d="M180 600 L380 470 h30 L230 600z" fill="${f}"/>` + [100, 960].map((x) => `<rect x="${x}" y="380" width="18" height="220" fill="${f}"/><path d="M${x - 4} 380 h26 l-13 -30z" fill="${f}"/>`).join('') + `<rect x="0" y="520" width="1100" height="80" fill="${f}"/>`;
  }
  if (iso === 'SYR-HM') { // نواعير على العاصي + قناطر
    const wheel = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${f}" stroke-width="10"/><circle cx="${cx}" cy="${cy}" r="${r * 0.12}" fill="${f}"/>` + Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return `<path d="M${cx} ${cy} L${(cx + Math.cos(a) * r).toFixed(0)} ${(cy + Math.sin(a) * r).toFixed(0)}" stroke="${f}" stroke-width="4"/>`; }).join('');
    return wheel(300, 380, 150) + wheel(640, 420, 105) + `<path d="M0 470 h1100 v14 h-1100z" fill="${f}"/>` + Array.from({ length: 12 }, (_, i) => `<path d="M${i * 95} 484 h95 v-0 a47 40 0 0 0 -95 0z" fill="${f}"/>`).join('') + `<path d="M0 520 q140 -14 280 0 t280 0 t280 0 t280 0 V600 H0z" fill="#0b3a4a"/>`;
  }
  if (iso === 'SYR-HI') { // برج الساعة الجديدة + سكة القطار + أبراج تبريد الزارة
    return `<rect x="420" y="250" width="44" height="260" fill="${f}"/><rect x="410" y="240" width="64" height="16" fill="${f}"/><circle cx="442" cy="290" r="15" fill="#ffd36b" opacity=".85"/><path d="M412 240 l30 -34 l30 34z" fill="${f}"/><path d="M760 520 q8 -90 -8 -170 h120 q-16 80 -8 170z M900 520 q6 -70 -6 -130 h90 q-12 60 -6 130z" fill="${f}"/><path d="M0 520 h1100 v12 h-1100z" fill="${f}"/>` + Array.from({ length: 24 }, (_, i) => `<rect x="${i * 46}" y="532" width="22" height="8" fill="${f}"/>`).join('') + `<rect x="0" y="540" width="1100" height="60" fill="${f}"/><path d="M90 520 v-36 h120 v36z M110 484 v-16 h22 v16z" fill="${f}"/>`;
  }
  // دمشق: قاسيون + الجامع الأموي (قبة النسر ومئذنة العروس)
  return `<path d="M0 360 C200 300 380 260 600 280 C800 300 950 330 1100 320 V600 H0Z" fill="#0b0c1c"/>` + Array.from({ length: 60 }, (_, i) => `<circle cx="${(i * 97) % 1100}" cy="${300 + ((i * 53) % 70)}" r="2" fill="#ffd36b" opacity=".7"/>`).join('') + `<rect x="300" y="430" width="500" height="170" fill="${f}"/><path d="M500 430 a50 46 0 0 1 100 0z" fill="${f}"/><rect x="546" y="370" width="8" height="18" fill="${f}"/><rect x="330" y="300" width="26" height="130" fill="${f}"/><path d="M326 300 h34 l-17 -40z" fill="${f}"/><rect x="740" y="320" width="24" height="110" fill="${f}"/><path d="M736 320 h32 l-16 -34z" fill="${f}"/><rect x="0" y="500" width="1100" height="100" fill="${f}"/>`;
}
export function govBackdrop(iso) {
  const c = SKY[iso]; if (!c) return '';
  const stars = Array.from({ length: 50 }, (_, i) => `<circle cx="${(i * 223) % 1100}" cy="${(i * 131) % 260}" r="${i % 5 ? 1 : 1.8}" fill="#fff" opacity="${0.3 + (i % 4) * 0.15}"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1100 600" preserveAspectRatio="xMidYMax slice"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c[0]}"/><stop offset=".65" stop-color="${c[1]}"/><stop offset="1" stop-color="${c[2]}"/></linearGradient></defs><rect width="1100" height="600" fill="url(#s)"/>${stars}<circle cx="840" cy="120" r="30" fill="#f4ecd0" opacity=".9"/>${sil(iso)}</svg>`;
  return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;
}
