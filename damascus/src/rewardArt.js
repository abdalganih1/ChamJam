// رسومات المكافآت (SVG مرسوم باليد بالكود، بلا صور مولّدة) — طلب المستخدم 2026-12-21: صورة للجائزة بدل الحرف
const A = {
  spool: `<circle cx="50" cy="50" r="44" fill="#0d2240"/><rect x="22" y="30" width="56" height="40" rx="6" fill="#7a4a22"/>
    <ellipse cx="22" cy="50" rx="8" ry="30" fill="#b8892f"/><ellipse cx="78" cy="50" rx="8" ry="30" fill="#d9a441"/>
    ${[36, 44, 52, 60].map(y => `<path d="M26 ${y} Q50 ${y - 4} 74 ${y}" stroke="#7fe0ff" stroke-width="4" fill="none"/>`).join('')}
    <path d="M74 60 Q90 70 84 88" stroke="#bff4ff" stroke-width="4" fill="none"/><circle cx="84" cy="88" r="5" fill="#fff"/>`,
  ring7: `<circle cx="50" cy="50" r="44" fill="#1a1230"/><circle cx="50" cy="54" r="26" fill="none" stroke="#e6b84a" stroke-width="9"/>
    <circle cx="50" cy="54" r="26" fill="none" stroke="#fff0b0" stroke-width="2"/>
    ${[...Array(7)].map((_, i) => { const a = -Math.PI / 2 + (i - 3) * 0.42; return `<circle cx="${50 + Math.cos(a) * 26}" cy="${54 + Math.sin(a) * 26}" r="5" fill="${i === 3 ? '#4adf8a' : '#7fd0ff'}" stroke="#fff" stroke-width="1"/>`; }).join('')}`,
  falcon: `<rect x="8" y="8" width="84" height="84" rx="8" fill="#d9a441"/><rect x="8" y="8" width="84" height="84" rx="8" fill="none" stroke="#7a1f2a" stroke-width="6"/>
    <rect x="12" y="66" width="76" height="22" fill="#245f86"/><path d="M12 74 Q30 70 50 74 T88 74" stroke="#8fd0f0" stroke-width="3" fill="none"/>
    <rect x="44" y="40" width="4" height="26" fill="#6b4a22"/><ellipse cx="46" cy="32" rx="12" ry="16" fill="#1f6b45"/>
    <rect x="58" y="44" width="24" height="22" fill="#efe4c8"/><path d="M62 66 V54 a4 4 0 0 1 8 0 V66" fill="#163d56"/><path d="M58 44 a12 10 0 0 1 24 0" fill="#efe4c8"/>
    <rect x="18" y="48" width="18" height="18" fill="#f3dcc0"/><rect x="16" y="44" width="22" height="5" fill="#8c2d3a"/>`,
  core: `<circle cx="50" cy="50" r="44" fill="#0b0b12"/><circle cx="50" cy="50" r="30" fill="#3a3a44"/><circle cx="50" cy="50" r="30" fill="none" stroke="#6a6a78" stroke-width="3"/>
    <ellipse cx="50" cy="50" rx="14" ry="8" fill="#1a1a22"/><circle cx="50" cy="50" r="4" fill="#5a1a1a"/>
    <path d="M34 30 L44 42 L38 48 L48 58" stroke="#8fe0ff" stroke-width="2" fill="none"/><path d="M66 70 L58 60 L64 54" stroke="#8fe0ff" stroke-width="2" fill="none"/>`,
  whistle: `<circle cx="50" cy="50" r="44" fill="#1c1408"/><rect x="20" y="62" width="60" height="12" rx="3" fill="#6b4a22"/><rect x="30" y="44" width="40" height="8" rx="3" fill="#b8892f"/><circle cx="70" cy="40" r="8" fill="#222"/><rect x="48" y="52" width="4" height="10" fill="#b8892f"/>`
};
export const rewardArt = id => A[id] ? `<svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true">${A[id]}</svg>` : '';
