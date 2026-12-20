// ===== 2D symbols for palette / notebook / lessons =====
const PCOL = {
  NOT: '#ff5fc8', AND: '#3cf0ff', OR: '#b88bff', NAND: '#ff9a3c', NOR: '#5a8bff', XOR: '#6dff8e', XNOR: '#ffe14a', ONE: '#ffffff',
  HA: '#ffcf4a', FA: '#ffcf4a', ADD4: '#ffcf4a', SUB4: '#ffb04a', INC4: '#ffd98a', MUX: '#7dffb0', DEC: '#7dffb0', MUX4: '#7dffb0',
  SPLIT: '#c9a6ff', JOIN: '#c9a6ff', AND4: '#3cf0ff', OR4: '#b88bff', DLAT: '#ff7fd0', DFF: '#ff7fd0', CNT2: '#ff7fd0', DFF4: '#ff7fd0', REG4: '#ff7fd0',
  ALU: '#bfefff', PC: '#bfefff', CTRL: '#bfefff', ROM: '#bfefff', IN: '#3cf0ff', OUT: '#ffcf4a'
};
const PSHORT = { HA: 'HA', FA: 'FA', ADD4: '+', SUB4: '−', INC4: '+1', MUX: 'MUX', DEC: 'DEC', MUX4: 'MUX', SPLIT: '', JOIN: '', AND4: '&', OR4: '≥1', DLAT: 'D', DFF: 'D▸', CNT2: 'CNT', DFF4: 'D▸', REG4: 'REG', ALU: 'ALU', PC: 'PC', CTRL: 'CTL', ROM: 'ROM', ONE: '1' };
function partSVG(t, opt) {
  opt = opt || {};
  const c = PCOL[t] || '#9fb3d9', sw = 2.6, f = opt.fill || 'rgba(10,18,44,.85)';
  const L = (x1, y1, x2, y2) => `<path d="M${x1} ${y1}H${x2}" stroke="${c}" stroke-width="${sw}" stroke-linecap="round"/>`;
  const body = d => `<path d="${d}" fill="${f}" stroke="${c}" stroke-width="${sw}" stroke-linejoin="round"/>`;
  const bub = x => `<circle cx="${x}" cy="24" r="4" fill="${f}" stroke="${c}" stroke-width="${sw}"/>`;
  let s = '';
  const in2 = x => L(4, 16, x, 16) + L(4, 32, x, 32);
  switch (t) {
    case 'AND': s = in2(18) + L(48, 24, 60, 24) + body('M18 8H32A16 16 0 0 1 32 40H18Z'); break;
    case 'NAND': s = in2(16) + L(52, 24, 60, 24) + body('M16 8H28A16 16 0 0 1 28 40H16Z') + bub(48); break;
    case 'OR': s = in2(20) + L(50, 24, 60, 24) + body('M16 8Q24 24 16 40Q38 40 50 24Q38 8 16 8Z'); break;
    case 'NOR': s = in2(18) + L(52, 24, 60, 24) + body('M14 8Q22 24 14 40Q34 40 44 24Q34 8 14 8Z') + bub(48); break;
    case 'XOR': s = in2(22) + L(52, 24, 60, 24) + body('M19 8Q27 24 19 40Q40 40 52 24Q40 8 19 8Z') + `<path d="M13 8Q21 24 13 40" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round"/>`; break;
    case 'XNOR': s = in2(20) + L(54, 24, 60, 24) + body('M17 8Q25 24 17 40Q36 40 46 24Q36 8 17 8Z') + `<path d="M11 8Q19 24 11 40" fill="none" stroke="${c}" stroke-width="${sw}" stroke-linecap="round"/>` + bub(50); break;
    case 'NOT': s = L(4, 24, 18, 24) + L(52, 24, 60, 24) + body('M18 10L43 24L18 38Z') + bub(47); break;
    case 'ONE': s = L(40, 24, 60, 24) + `<circle cx="28" cy="24" r="12" fill="${f}" stroke="${c}" stroke-width="${sw}"/><text x="28" y="29" text-anchor="middle" font-family="JetBrains Mono,monospace" font-weight="800" font-size="15" fill="${c}">1</text>`; break;
    case 'SPLIT': s = `<path d="M4 24H18" stroke="${c}" stroke-width="5" stroke-linecap="round"/>` + [9, 19, 29, 39].map(y => `<path d="M30 ${y}H60" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`).join('') + body('M18 14L30 5V43L18 34Z'); break;
    case 'JOIN': s = `<path d="M46 24H60" stroke="${c}" stroke-width="5" stroke-linecap="round"/>` + [9, 19, 29, 39].map(y => `<path d="M4 ${y}H34" stroke="${c}" stroke-width="2" stroke-linecap="round"/>`).join('') + body('M46 14L34 5V43L46 34Z'); break;
    case 'IN': s = L(40, 24, 60, 24) + `<rect x="8" y="10" width="30" height="28" rx="8" fill="${f}" stroke="${c}" stroke-width="${sw}"/><circle cx="23" cy="24" r="7" fill="${c}"/>`; break;
    case 'OUT': s = L(4, 24, 22, 24) + `<circle cx="38" cy="24" r="14" fill="${f}" stroke="${c}" stroke-width="${sw}"/><circle cx="38" cy="24" r="7" fill="${c}"/>`; break;
    default: {
      const p = BL.P[t]; const ni = p ? p.ins.length : 2, no = p ? p.outs.length : 1;
      const bus = (arr, i) => arr && arr[i] && arr[i][1] > 1;
      for (let i = 0; i < ni; i++) { const y = 8 + (i + 0.5) * 32 / ni; s += `<path d="M4 ${y}H14" stroke="${c}" stroke-width="${bus(p && p.ins, i) ? 4.5 : 2}" stroke-linecap="round"/>`; }
      for (let i = 0; i < no; i++) { const y = 8 + (i + 0.5) * 32 / no; s += `<path d="M50 ${y}H60" stroke="${c}" stroke-width="${bus(p && p.outs, i) ? 4.5 : 2}" stroke-linecap="round"/>`; }
      const lab = PSHORT[t] || t; const fs = lab.length > 3 ? 10 : lab.length > 2 ? 12 : 15;
      s += `<rect x="14" y="5" width="36" height="38" rx="6" fill="${f}" stroke="${c}" stroke-width="${sw}"/><text x="32" y="${24 + fs * 0.36}" text-anchor="middle" font-family="JetBrains Mono,monospace" font-weight="800" font-size="${fs}" fill="${c}">${lab}</text>`;
      if (p && p.clk != null) s += `<path d="M14 ${8 + (p.clk + 0.5) * 32 / ni - 4}l5 4-5 4" fill="none" stroke="${c}" stroke-width="1.6"/>`;
      if (/4$/.test(t) || t === 'ALU' || t === 'PC' || t === 'REG4') s += `<rect x="18" y="35" width="28" height="4" rx="2" fill="${c}" opacity=".35"/>`;
    }
  }
  return `<svg viewBox="0 0 64 48" xmlns="http://www.w3.org/2000/svg">${s}</svg>`;
}
// big symbol with input/output state for lesson widget
function gateWidgetSVG(t, ins, out) {
  const on = '#3cf0ff', off = '#2b3658', c = PCOL[t];
  const n = BL.P[t].ins.length;
  const ys = n === 1 ? [24] : [16, 32];
  let s = ys.map((y, i) => `<path d="M0 ${y}H18" stroke="${ins[i] ? on : off}" stroke-width="3.2" stroke-linecap="round"/>`).join('');
  s += `<path d="M50 24H64" stroke="${out ? '#ffcf4a' : off}" stroke-width="3.2" stroke-linecap="round"/>`;
  const inner = partSVG(t, { fill: out ? 'rgba(60,240,255,.10)' : 'rgba(10,18,44,.9)' }).replace(/^<svg[^>]*>|<\/svg>$/g, '');
  return `<svg viewBox="0 0 64 48" width="170" height="128" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 0 ${out ? 14 : 4}px ${c}88)">${inner}${s}</svg>`;
}
