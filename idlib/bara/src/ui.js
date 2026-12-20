/* =====================================================================
   UI — screens, icons, progress, notebook, guide, settings, code view
   ===================================================================== */
const ICON = {
  car: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="9" y="5" width="14" height="22" rx="4"/><rect x="4" y="7" width="4" height="7" rx="1.5" fill="currentColor"/><rect x="24" y="7" width="4" height="7" rx="1.5" fill="currentColor"/><rect x="4" y="18" width="4" height="7" rx="1.5" fill="currentColor"/><rect x="24" y="18" width="4" height="7" rx="1.5" fill="currentColor"/><path d="M13 12h6v6h-6z"/></svg>',
  arm: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 28h14"/><path d="M12 28v-5"/><circle cx="12" cy="21" r="2.5"/><path d="M13 19 20 9"/><circle cx="21" cy="8" r="2.2"/><path d="M23 9l4 6M26 13l1 5M25 16l-3 2"/></svg>',
  arm3: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="13" cy="26" rx="8" ry="3"/><path d="M13 26v-4"/><circle cx="13" cy="20" r="2.3"/><path d="M14 18 21 10"/><circle cx="22" cy="9" r="2"/><path d="M24 10l3 5M27 12l-1 5"/><path d="M5 22c2-3 14-3 16 0" stroke-dasharray="2 2"/></svg>',
  sonar: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="11" width="9" height="10" rx="2"/><circle cx="7.5" cy="14" r="1.6" fill="currentColor"/><circle cx="7.5" cy="18" r="1.6" fill="currentColor"/><path d="M16 11c2 3 2 7 0 10M20 8c3.5 5 3.5 11 0 16M24 5c5 7 5 15 0 22"/></svg>',
  ir: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 26c6-10 18-10 24-20" stroke-width="4" stroke="#0a0f14"/><path d="M4 26c6-10 18-10 24-20" stroke-width="1.5"/><rect x="11" y="6" width="10" height="7" rx="2"/><path d="M14 13l-2 6M18 13l2 6" stroke-dasharray="1.5 2"/></svg>',
  ldr: '<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="16" cy="13" r="6"/><path d="M13 13l1.5-2 1.5 4 1.5-4 1.5 2"/><path d="M14 19v8M18 19v8"/><path d="M16 2v2M6 6l1.5 1.5M26 6l-1.5 1.5M3 13h2M27 13h2"/></svg>'
};
const STAR = (on, cls = '') => `<svg viewBox="0 0 24 24" class="${on ? '' : 'off'} ${cls}"><defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6b0"/><stop offset="1" stop-color="#ffb547"/></linearGradient></defs><path d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.5L12 17.2 6.1 20.4l1.3-6.5L2.5 9.3l6.6-.8z" fill="url(#sg)" stroke="#fff3c0" stroke-width=".8" stroke-linejoin="round"/></svg>`;
const OK_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M5 12l5 5 9-10"/></svg>';
const DOT_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="7" opacity=".4"/></svg>';

const Prog = Object.assign({ s: {}, seen: {} }, store.get('prog', {}));
const saveProg = () => store.set('prog', Prog);
const starsOf = id => Prog.s[id] || 0;
const unitStats = u => { const ls = L.filter(l => l.unit === u); return { n: ls.length, done: ls.filter(l => starsOf(l.id) > 0).length, stars: ls.reduce((a, l) => a + starsOf(l.id), 0) }; };
const unitOpen = u => true || unitStats(u - 1).done >= 4 || unitStats(u).done > 0;
const stageOpen = l => true || unitOpen(l.unit) && (l.n === 0 || starsOf(L.find(x => x.unit === l.unit && x.n === l.n - 1).id) > 0 || starsOf(l.id) > 0);
const nextStage = () => L.find(l => stageOpen(l) && !starsOf(l.id)) || L.find(l => stageOpen(l) && starsOf(l.id) < 3) || L[0];
const totalStars = () => L.reduce((a, l) => a + starsOf(l.id), 0);
const cardsGot = () => L.filter(l => l.card && starsOf(l.id) > 0).map(l => l.card);

/* ---------- screens ---------- */
const Screens = {
  cur: 'home',
  show(id) { $$('.screen').forEach(s => s.classList.toggle('on', s.id === id)); this.cur = id; BG.on = id !== 'play'; if (id === 'home') fillHome(); if (id === 'map') fillMap(); if (id === 'book') fillBook(); }
};
function openSheet(id) { $$('.sheet').forEach(s => s.classList.toggle('on', s.id === id)); Sound.tap(); }
function closeSheets() { $$('.sheet').forEach(s => s.classList.remove('on')); }
$$('.sheet').forEach(s => s.addEventListener('click', e => { if (e.target === s || e.target.closest('[data-close]')) { closeSheets(); if (s.id === 'briefSheet' && Game.lvl) Game.afterBrief(); } }));

function fillHome() {
  const ts = totalStars(), nd = L.filter(l => starsOf(l.id)).length;
  $('#homeChips').innerHTML = `<span class="chip">${STAR(1).replace('<svg', '<svg class="ico"')}<b>${ar(ts)}</b> / ${ar(L.length * 3)}</span><span class="chip">مراحل <b>${ar(nd)}</b> / ${ar(L.length)}</span><span class="chip">بطاقات <b>${ar(cardsGot().length)}</b> / ${ar(Object.keys(CARDS).length)}</span>`;
  $('#homeProg').style.width = (nd / L.length * 100) + '%';
  const n = nextStage(); $('#playTxt').textContent = nd ? 'تابع التعلّم' : 'ابدأ التعلّم';
  $('#playSub').textContent = `الوحدة ${ar(n.unit + 1)} • ${n.title}`;
}
function fillMap() {
  $('#mapStars').innerHTML = `${STAR(1).replace('<svg', '<svg class="ico"')} <b>${ar(totalStars())}</b>`;
  const box = $('#units'); box.innerHTML = '';
  UNITS.forEach((u, ui) => {
    const st = unitStats(ui), open = unitOpen(ui);
    const d = el('div', 'unit' + (open ? '' : ' locked')); d.style.setProperty('--uc', u.col);
    d.innerHTML = `<div class="uh"><div class="ui" style="color:${u.col}">${ICON[u.icon]}</div><div><h3>${ar(ui + 1)}. ${u.name}</h3><p>${u.sub}</p></div><span class="us">${ar(st.stars)} / ${ar(st.n * 3)} ★</span></div>`;
    const nodes = el('div', 'nodes'); const nxt = nextStage();
    L.filter(l => l.unit === ui).forEach(l => {
      const s = starsOf(l.id), ok = stageOpen(l);
      const b = el('button', 'node' + (s ? ' done' : '') + (ok ? '' : ' lock') + (l === nxt ? ' next' : ''));
      b.innerHTML = `${ar(l.n + 1)}<span class="st">${[0, 1, 2].map(i => i < s ? '★' : '<i>★</i>').join('')}</span>`;
      b.title = l.title; b.onclick = () => Game.open(l);
      nodes.appendChild(b);
    });
    d.appendChild(nodes);
    if (!open) d.insertAdjacentHTML('beforeend', `<div class="lk"><svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>أكمل ٤ مراحل من «${UNITS[ui - 1].name}» لتفتح هذه الوحدة</div>`);
    box.appendChild(d);
  });
  setTimeout(() => { const n = $('#units .node.next'); if (n) n.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 80);
}
function fillBook() {
  const got = new Set(cardsGot()), box = $('#cards'); box.innerHTML = '';
  const keys = Object.keys(CARDS);
  $('#bookCount').innerHTML = `<b>${ar(got.size)}</b> / ${ar(keys.length)}`;
  keys.forEach((k, i) => {
    const c = CARDS[k], lv = L.find(l => l.card === k), u = lv ? UNITS[lv.unit] : UNITS[0], on = got.has(k);
    const d = el('button', 'kc' + (on ? '' : ' lock')); d.style.setProperty('--uc', u.col);
    d.innerHTML = `<span class="kn">${ar(i + 1)} • ${u.name}</span><b>${on ? c.t : '؟ ؟ ؟'}</b><small>${on ? 'اضغط لتقرأ' : 'تُفتح في: ' + (lv ? lv.title : '')}</small>`;
    if (on) d.onclick = () => showCard(k);
    box.appendChild(d);
  });
}
function showCard(k) {
  const c = CARDS[k], lv = L.find(l => l.card === k), u = lv ? UNITS[lv.unit] : UNITS[0];
  $('#kTitle').textContent = c.t; $('#kBody').innerHTML = c.b; $('#kCode').innerHTML = hl(c.code);
  $('#kArt').innerHTML = `<div class="ui" style="width:64px;height:64px;border-radius:18px;display:grid;place-items:center;background:${u.col}22;color:${u.col}">${ICON[u.icon].replace('<svg', '<svg width="40" height="40"')}</div>`;
  openSheet('cardSheet');
}
/* tiny Arduino syntax highlighter */
function hl(code) {
  return code.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/(\/\/[^\n]*)/g, '<span class="c">$1</span>')
    .replace(/\b(void|int|float|long|bool|if|else|for|while|true|false|return|#include)\b/g, '<span class="k">$1</span>')
    .replace(/\b([a-zA-Z_]\w*)(?=\()/g, '<span class="f">$1</span>')
    .replace(/(?<![\w#])(\d+\.?\d*)/g, '<span class="n">$1</span>');
}

/* ---------- Arduino code for the current stage ---------- */
function genCode(Lv, P, sim) {
  const k = Lv.kind; let c = '';
  if (k === 'seq') {
    const map = { F: 'forward', B: 'backward', R: 'turnRight', L: 'turnLeft', S: 'stopMotors' };
    const body = P.prog.map(b => `  ${map[b[0]]}(${b[0] === 'S' ? '' : (b[2] || 255)}); delay(${Math.round(b[1] * 1000)});`).join('\n') || '  // أضف أوامر';
    c = `// سيارة بأربع عجلات + جسر H\nvoid setup() { motorsBegin(); }\n\nvoid loop() {\n${Lv.loop && P.loop > 1 ? `  for (int i = 0; i < ${P.loop}; i++) {\n${body.replace(/^/gm, '  ')}\n  }` : body}\n  stopMotors();\n  while (true);  // انتهى البرنامج\n}`;
  } else if (k === 'arm2' || k === 'arm3') {
    const nm = k === 'arm3' ? ['base', 'shoulder', 'elbow'] : (Lv.links || [1, 1]).length > 1 ? ['shoulder', 'elbow'] : ['arm'];
    c = `#include <Servo.h>\nServo ${nm.join(', ')}${Lv.grip ? ', grip' : ''};\n\nvoid setup() {\n${nm.map((n, i) => `  ${n}.attach(${3 + i * 2});`).join('\n')}${Lv.grip ? '\n  grip.attach(11);' : ''}\n}\n\n`;
    if (Lv.teach) { const ps = P.poses || []; c += `int poses[${ps.length}][${nm.length + 1}] = {\n${ps.map(p => '  {' + p.map(Math.round).join(', ') + '}').join(',\n')}\n};\n\nvoid loop() {\n  for (int i = 0; i < ${ps.length}; i++) {\n${nm.map((n, j) => `    ${n}.write(poses[i][${j}]);`).join('\n')}\n    grip.write(poses[i][${nm.length}]);\n    delay(400);\n  }\n}`; }
    else c += `void loop() {\n${nm.map((n, i) => `  ${n}.write(${Math.round(P.ang[i])});`).join('\n')}${Lv.grip ? `\n  grip.write(${Math.round(P.grip)});  // ${P.grip >= 55 ? 'مغلق' : 'مفتوح'}` : ''}\n}`;
  } else if (k === 'us') {
    c = `// حسّاس HC-SR04: TRIG=9 ، ECHO=10\nfloat readCM() {\n  digitalWrite(9, HIGH); delayMicroseconds(10); digitalWrite(9, LOW);\n  return pulseIn(10, HIGH) * 0.0343 / 2;\n}\n\nvoid loop() {\n  float cm = readCM();\n`;
    if (Lv.leader) c += `  int speed = ${P.kp} * (cm - ${P.want});\n  speed = constrain(speed, 0, 255);\n  forward(speed);\n}`;
    else if (Lv.side) c += `  float err = cm - ${P.want};\n  int turn = ${P.kp} * err;\n  motorL(${P.speed || 191} + turn);\n  motorR(${P.speed || 191} - turn);\n}`;
    else {
      const a = Lv.back ? 'S' : P.act, sp = P.speed || 191, mv = Lv.back ? 'backward' : 'forward';
      const act = { S: 'stopMotors(); while (true);', W: 'stopMotors();', R: `stopMotors(); turnRight(); delay(${Math.round((P.ang || 90) / 90 * 1000)});`, L: `stopMotors(); turnLeft(); delay(${Math.round((P.ang || 90) / 90 * 1000)});`, X: 'stopMotors();\n    eye.write(0);   float r = readCM();\n    eye.write(180); float l = readCM();\n    eye.write(90);\n    if (r > l) turnRight(); else turnLeft();\n    delay(1000);' }[a];
      c += `  if (cm < ${P.th}) {\n    ${act}\n  } else {\n    ${mv}(${sp});\n  }\n}`;
    }
  } else if (k === 'ir') {
    const nm = { F: 'forward()', l: 'softLeft()', r: 'softRight()', L: 'sharpLeft()', R: 'sharpRight()', S: 'stopMotors()', B: 'backward()', U: 'backward(); delay(450); sharpRight(); delay(600)', M: 'doAction(last)', C: 'countCross(); forward()' };
    if (Lv.manual) c = `// أنت المتحكّم الآن! الحسّاسان يقرآن فقط:\nint L = analogRead(A0);  // ${sim && sim.reading ? Math.round(sim.reading[0]) : ''}\nint R = analogRead(A1);  // ${sim && sim.reading ? Math.round(sim.reading[1]) : ''}`;
    else {
      const ed = !!Lv.table, w = ed ? 'edge' : 'black';
      c = `int TH = 450;\n\nvoid loop() {\n  bool L = analogRead(A0) < TH;  // ${ed ? 'حافة' : 'أسود'}\n  bool R = analogRead(A1) < TH;\n\n  if (!L && !R)      ${nm[P.tb[0]]};\n  else if (L && !R)  ${nm[P.tb[1]]};\n  else if (!L && R)  ${nm[P.tb[2]]};\n  else               ${nm[P.tb[3]]};${Lv.cross ? `\n  if (count == ${P.n}) { stopMotors(); while (true); }` : ''}\n}`;
    }
  } else if (k === 'ldr') {
    const w = P.wire, g = P.gain, b = P.base || 0;
    const f = { SE: [`${b} + ${g}*lightL`, `${b} + ${g}*lightR`], XE: [`${b} + ${g}*lightR`, `${b} + ${g}*lightL`], SI: [`1 - ${g}*lightL`, `1 - ${g}*lightR`], XI: [`1 - ${g}*lightR`, `1 - ${g}*lightL`] }[w];
    c = `void loop() {\n  float lightL = analogRead(A0) / 1023.0;\n  float lightR = analogRead(A1) / 1023.0;\n  motorL(255 * (${f[0]}));\n  motorR(255 * (${f[1]}));\n}`;
  } else if (k === 'echo') c = CARDS.echo.code + `\n// ${sim && sim.us ? sim.us + ' µs → ' + (sim.us * .0343 / 2).toFixed(1) + ' cm' : ''}`;
  else if (k === 'radar') c = CARDS.radar.code;
  else if (k === 'irlab') c = `int v = analogRead(A0);\nbool black = v < ${P.th};`;
  else if (k === 'ldrlab') c = `int light = analogRead(A1);  // ${sim ? Math.round(sim.read()) : ''}`;
  return hl(c);
}

/* ---------- how-to guide ---------- */
const GUIDE = [
  { h: 'تعلّم الروبوت باللعب', p: 'لا حاجة لكتابة كود. أنت تتحكّم بروبوتات تشبه ما تبنيه بالأردوينو: تضبط محرّكاتها وحسّاساتها وتراقب ما تفعل، فتفهم المبدأ بيدك.', art: 'robot' },
  { h: 'السيارة: أوامر وزمن', p: 'رتّب بطاقات الأوامر (أمام، يمين، يسار، توقّف) وحدّد لكل منها عدد الثواني، ثم شغّل. السيارة تقطع ٣٠ سم كل ثانية، وتدور ٩٠° كل ثانية.', art: 'seq' },
  { h: 'الذراع: سيرفو وزوايا', p: 'كل منزلق يحرّك محرّك سيرفو إلى زاوية بين ٠° و١٨٠°. راقب الإحداثيات (س، ص، ع) لتصل إلى الأهداف، والتقط المكعّبات بالملقط.', art: 'arm' },
  { h: 'الحسّاسات تقرّر', p: 'في الوحدات الأخيرة يقود الروبوت نفسه! أنت تختار متى يتصرّف وكيف: المسافة التي يتوقّف عندها، وجدول قرارات متتبّع الخط، وطريقة توصيل حسّاسات الضوء.', art: 'sense' },
  { h: 'نجوم وبطاقات وكود', p: 'لكل مرحلة ٣ نجوم. كل فكرة جديدة تفتح بطاقة في «دفتر المعرفة»، وزرّ </> يريك كيف يُكتب برنامجك على أردوينو حقيقي.', art: 'stars' }
];
const GART = {
  robot: '<svg viewBox="0 0 300 170"><rect x="20" y="20" width="260" height="130" rx="16" fill="#0c1a26" stroke="#3ef0d0" stroke-opacity=".3"/><g transform="translate(150 88)"><rect x="-40" y="-30" width="80" height="60" rx="14" fill="#3ef0d0"/><rect x="-30" y="-18" width="60" height="28" rx="10" fill="#061019"/><rect x="-18" y="-10" width="9" height="13" rx="4" fill="#3ef0d0"/><rect x="9" y="-10" width="9" height="13" rx="4" fill="#3ef0d0"/><path d="M0-30v-18" stroke="#ffb547" stroke-width="4" stroke-linecap="round"/><circle cy="-52" r="6" fill="#ffb547"/><rect x="-54" y="-8" width="10" height="26" rx="5" fill="#ffb547"/><rect x="44" y="-8" width="10" height="26" rx="5" fill="#ffb547"/></g><rect x="40" y="44" width="46" height="30" rx="4" fill="#1f6fb8"/><text x="63" y="63" fill="#fff" font-size="9" text-anchor="middle" font-family="monospace">UNO</text><path d="M86 60h24" stroke="#ffb547" stroke-width="2" stroke-dasharray="3 3"/></svg>',
  seq: '<svg viewBox="0 0 300 170"><g font-family="Readex Pro" font-size="12" font-weight="700" text-anchor="middle"><rect x="30" y="100" width="56" height="52" rx="12" fill="#0d2b2a" stroke="#3ef0d0" stroke-width="2"/><text x="58" y="122" fill="#3ef0d0">أمام</text><text x="58" y="141" fill="#fff">٧ ث</text><rect x="96" y="100" width="56" height="52" rx="12" fill="#0d1f36" stroke="#4aa8ff" stroke-width="2"/><text x="124" y="122" fill="#4aa8ff">يمين</text><text x="124" y="141" fill="#fff">١ ث</text><rect x="162" y="100" width="56" height="52" rx="12" fill="#0d2b2a" stroke="#3ef0d0" stroke-width="2"/><text x="190" y="122" fill="#3ef0d0">أمام</text><text x="190" y="141" fill="#fff">٨ ث</text></g><path d="M60 80V30h170" fill="none" stroke="#3ef0d0" stroke-width="2.5" stroke-dasharray="5 5"/><rect x="48" y="62" width="24" height="30" rx="5" fill="#3ef0d0"/><rect x="222" y="20" width="36" height="22" rx="4" fill="none" stroke="#3ef0d0" stroke-width="2"/></svg>',
  arm: '<svg viewBox="0 0 300 170"><path d="M30 150h240" stroke="#5a4636" stroke-width="6"/><rect x="80" y="122" width="40" height="28" rx="6" fill="#2a3440"/><path d="M100 120l40-60 60 20" fill="none" stroke="#c7d3de" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/><circle cx="100" cy="120" r="10" fill="#1f6fd0"/><circle cx="140" cy="60" r="9" fill="#1f6fd0"/><path d="M200 80l14 6M200 80l10 12" stroke="#ffb547" stroke-width="5" stroke-linecap="round"/><circle cx="222" cy="98" r="9" fill="none" stroke="#ffe066" stroke-width="2.5" stroke-dasharray="3 3"/><g font-family="Readex Pro" font-size="11" fill="#ffd890"><text x="150" y="152">س</text><text x="40" y="70">ص</text></g><rect x="40" y="18" width="220" height="10" rx="5" fill="rgba(255,255,255,.1)"/><rect x="40" y="18" width="130" height="10" rx="5" fill="#ffb547"/><circle cx="170" cy="23" r="10" fill="#e9f1f6" stroke="#ffb547" stroke-width="3"/></svg>',
  sense: '<svg viewBox="0 0 300 170"><rect x="20" y="20" width="260" height="130" rx="14" fill="#0c1a26"/><rect x="236" y="30" width="30" height="110" fill="#2b4a63"/><g transform="translate(90 85) rotate(90)"><rect x="-14" y="-18" width="28" height="36" rx="5" fill="#3ef0d0"/><rect x="-8" y="-20" width="16" height="5" fill="#1b3a6b"/></g><path d="M112 85l120-30v60z" fill="rgba(106,168,255,.25)"/><path d="M160 72c6 8 6 18 0 26M190 64c9 12 9 30 0 42" stroke="#6aa8ff" stroke-width="2" fill="none"/><path d="M150 40h70" stroke="#ffb547" stroke-width="2" stroke-dasharray="4 3"/><text x="185" y="34" fill="#ffb547" font-size="12" font-family="Readex Pro" text-anchor="middle">أقل من ٢٣ سم ← قِف</text></svg>',
  stars: '<svg viewBox="0 0 300 170"><g transform="translate(70 70)"><path d="M0-34l10 21 23 3-17 16 4 23L0 18-20 29l4-23-17-16 23-3z" fill="#ffb547"/></g><g transform="translate(150 60) scale(1.2)"><path d="M0-34l10 21 23 3-17 16 4 23L0 18-20 29l4-23-17-16 23-3z" fill="#ffe066"/></g><g transform="translate(230 70)"><path d="M0-34l10 21 23 3-17 16 4 23L0 18-20 29l4-23-17-16 23-3z" fill="#ffb547" opacity=".35"/></g><rect x="60" y="116" width="180" height="40" rx="10" fill="#050c14" stroke="#3ef0d0" stroke-opacity=".4"/><text x="150" y="141" fill="#3ef0d0" font-size="13" font-family="JetBrains Mono,monospace" text-anchor="middle" direction="ltr">servo.write(90);</text></svg>'
};
function buildGuide() {
  const pg = $('#gpages'), dots = $('#gdots'); pg.innerHTML = ''; dots.innerHTML = '';
  GUIDE.forEach((g, i) => { pg.insertAdjacentHTML('beforeend', `<div class="gp">${GART[g.art]}<h3>${g.h}</h3><p>${g.p}</p></div>`); dots.insertAdjacentHTML('beforeend', `<i class="${i ? '' : 'on'}"></i>`); });
  const idx = () => Math.round(Math.abs(pg.scrollLeft) / pg.clientWidth);
  pg.onscroll = () => { const i = idx(); $$('#gdots i').forEach((d, k) => d.classList.toggle('on', k === i)); $('#gNext').textContent = i === GUIDE.length - 1 ? 'فهمت، لنبدأ!' : 'التالي'; };
  $('#gNext').onclick = () => { const i = idx(); if (i >= GUIDE.length - 1) { closeSheets(); store.set('guided', 1); return; } pg.scrollBy({ left: (document.dir === 'rtl' ? -1 : 1) * pg.clientWidth, behavior: 'smooth' }); };
}
function fillSettings() { $$('[data-set]').forEach(b => { const k = b.dataset.set; b.classList.toggle('on', !!Settings[k]); b.onclick = () => { Settings[k] = Settings[k] ? (k === 'q' ? 0 : false) : (k === 'q' ? 1 : true); saveSettings(); b.classList.toggle('on', !!Settings[k]); if (k === 'music') Sound.music(Settings.music); if (k === 'q') resizeAll(); Sound.click(); $('#pCode').classList.toggle('hide', !Settings.code); }; }); }
function fillFree() {
  const box = $('#freeList'); box.innerHTML = '';
  FREE.forEach(f => { const b = el('button', 'fitem'); b.style.setProperty('--uc', f.col); b.innerHTML = `<div class="ui" style="color:${f.col}">${ICON[f.icon]}</div><div><b>${f.title}</b><small>${f.goal}</small></div>`; b.onclick = () => { closeSheets(); Game.open(f); }; box.appendChild(b); });
}

/* ---------- animated home background: blueprint with a line-follower ---------- */
const BG = {
  on: true, t: 0,
  init() { this.cv = $('#bgc'); this.g = this.cv.getContext('2d'); },
  draw(dt) {
    if (!this.on) return; this.t += dt;
    const cv = this.cv, g = this.g, dpr = Settings.q ? Math.min(2, devicePixelRatio || 1) : 1, w = innerWidth, h = innerHeight;
    if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = '#061019'; g.fillRect(0, 0, w, h);
    const gs = 26; g.lineWidth = 1;
    for (let x = (this.t * 6) % gs; x < w; x += gs) { g.strokeStyle = 'rgba(62,240,208,.05)'; line(g, x, 0, x, h); }
    for (let y = (this.t * 6) % gs; y < h; y += gs) { g.strokeStyle = 'rgba(62,240,208,.05)'; line(g, 0, y, w, y); }
    // copper traces
    g.strokeStyle = 'rgba(255,181,71,.08)'; g.lineWidth = 3;
    for (let k = 0; k < 6; k++) { const y = h * (.15 + k * .15); g.beginPath(); g.moveTo(0, y); g.lineTo(w * .3, y); g.lineTo(w * .3 + 30, y + 30); g.lineTo(w, y + 30); g.stroke(); g.fillStyle = 'rgba(255,181,71,.12)'; g.beginPath(); g.arc(w * .3, y, 4, 0, 7); g.fill(); }
    // oval track
    const cx = w / 2, cy = h * .72, rx = Math.min(w * .42, 260), ry = Math.min(h * .16, 120);
    g.strokeStyle = 'rgba(234,246,255,.12)'; g.lineWidth = 7; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 7); g.stroke();
    const a = this.t * .45, px = cx + Math.cos(a) * rx, py = cy + Math.sin(a) * ry, tx = -Math.sin(a) * rx, ty = Math.cos(a) * ry;
    const s = Math.min(2.2, w / 200);
    g.save(); g.translate(px, py); g.scale(s, s);
    drawCar(g, 0, 0, Math.atan2(tx, -ty), { wl: this.t * 40, wr: this.t * 40, kind: 'us' });
    g.restore();
    const [fx, fy] = [tx / Math.hypot(tx, ty), ty / Math.hypot(tx, ty)];
    for (let k = 0; k < 3; k++) { const r = ((this.t * 60 + k * 30) % 90); g.strokeStyle = `rgba(106,168,255,${.35 * (1 - r / 90)})`; g.lineWidth = 2; g.beginPath(); g.arc(px + fx * 18 * s, py + fy * 18 * s, r, Math.atan2(fy, fx) - .4, Math.atan2(fy, fx) + .4); g.stroke(); }
  }
};
