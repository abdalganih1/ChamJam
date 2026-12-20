// القصة والخريطة وربط المهمات
{
  const G = Game, $ = G.$;
  const MISSIONS = [
    { id: 'm1', name: 'ساعة باب الفرج', kind: 'تروس', x: 300, y: 205 },
    { id: 'm2', name: 'بيمارستان أرغون', kind: 'دوائر', x: 110, y: 215 },
    { id: 'm3', name: 'سفرة حلب الكبرى', kind: 'نسب', x: 150, y: 95 },
    { id: 'm4', name: 'قلعة حلب', kind: 'برمجة', x: 270, y: 80 }
  ];
  const REWARDS = [
    { name: 'ترس ذهبي متغيّر الأسنان', vague: 'أداة لضبط الحركة الدقيقة', after: 1 },
    { name: 'لفّة النحاس الحلبي', vague: 'لفّة نحاسية تحمل طاقة إضافية', after: 2 },
    { name: 'قالب صابون الغار العتيق', vague: 'يقال إنه يطهّر ما أفسده الظلام', after: 3 },
    { name: 'شريحة أزقة السوق', vague: 'ذاكرة صغيرة تحفظ متاهات قديمة', after: 4 }
  ];
  window.ALEPPO_REWARDS = REWARDS;

  // ---------- شاشة القصة ----------
  const STORY = 'في ليلة واحدة من عام 2034، ضرب عطلٌ غامض اسمه System Zero كل جهاز رقمي في سوريا.\nانطفأت المدن، وتوقفت الآلات، وصمتت الشاشات.\nإدلب بدأت تستعيد نورها... والآن جاء دور حلب، مدينة الصناعة والطرب والقلعة.';
  let typer = 0, introRaf = 0;
  function typeStory() {
    const el = $('storyLine'); let i = 0; el.textContent = '';
    clearInterval(typer);
    typer = setInterval(() => { el.textContent = STORY.slice(0, ++i); if (i >= STORY.length) clearInterval(typer); }, 28);
  }
  function introSky() {
    const cv = $('introCv'); const { c, w, h } = G.fitCanvas(cv);
    // أفق حلب: القلعة على تلّ ومآذن وقباب
    const lights = Array.from({ length: 70 }, () => ({ x: Math.random() * w, y: h * .62 + Math.random() * h * .3, p: Math.random() * 6 }));
    function draw(t) {
      c.fillStyle = '#05070b'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(255,255,255,${.15 + .15 * Math.sin(t / 900 + i)})`; c.fillRect((i * 97) % w, (i * 53) % (h * .5), 1.5, 1.5); }
      const base = h * .68;
      c.fillStyle = '#111622';
      c.beginPath(); c.moveTo(w * .25, base); c.quadraticCurveTo(w * .5, base - h * .2, w * .75, base); c.fill();
      c.fillRect(w * .4, base - h * .26, w * .2, h * .1);
      for (let k = 0; k < 6; k++) c.fillRect(w * .4 + k * w * .036, base - h * .29, w * .018, h * .04);
      c.fillRect(w * .12, base - h * .2, 8, h * .2);
      c.beginPath(); c.arc(w * .86, base, w * .06, Math.PI, 0); c.fill();
      c.fillRect(0, base, w, h - base);
      // أضواء تومض ثم تموت: أثر System Zero
      lights.forEach(l => { const a = Math.max(0, Math.sin(t / 400 + l.p)) * .5 * (Math.random() < .03 ? 0 : 1); c.fillStyle = `rgba(226,72,60,${a})`; c.fillRect(l.x, l.y, 2, 2); });
      introRaf = requestAnimationFrame(draw);
    }
    cancelAnimationFrame(introRaf); introRaf = requestAnimationFrame(draw);
  }
  G.on('intro', { enter() { typeStory(); introSky(); }, leave() { cancelAnimationFrame(introRaf); clearInterval(typer); } });

  // ---------- الخريطة ----------
  function drawMap() {
    const s = G.state, svg = $('citySvg');
    const status = i => i < s.done ? 'done' : i === s.done ? 'open' : 'locked';
    const col = { done: '#34c27a', open: '#e2483c', locked: '#05070b' };
    let h = `<defs><radialGradient id="lit"><stop offset="0" stop-color="#34c27a" stop-opacity=".5"/><stop offset="1" stop-color="#34c27a" stop-opacity="0"/></radialGradient></defs>`;
    // أزقة المدينة القديمة
    h += `<path d="M30 250 Q120 170 200 180 T380 120 M60 60 Q140 140 200 180 T350 270 M200 20 L200 290" stroke="#2c3550" stroke-width="10" fill="none" stroke-linecap="round"/>`;
    // طريق المهمات
    const path = MISSIONS.map((m, i) => (i ? 'L' : 'M') + m.x + ' ' + m.y).join(' ');
    h += `<path d="${path}" stroke="#e9dcc155" stroke-width="3" stroke-dasharray="6 7" fill="none"/>`;
    MISSIONS.forEach((m, i) => {
      const st = status(i);
      if (st === 'done') h += `<circle cx="${m.x}" cy="${m.y}" r="60" fill="url(#lit)"/>`;
      h += `<g class="node" data-i="${i}" tabindex="${st === 'locked' ? -1 : 0}" role="button" aria-label="${m.name}">
        <circle class="ring" cx="${m.x}" cy="${m.y}" r="25" fill="${col[st]}" stroke="${st === 'locked' ? '#3a4157' : '#e9dcc1'}" stroke-width="2">
        ${st === 'open' ? '<animate attributeName="r" values="23;28;23" dur="1.6s" repeatCount="indefinite"/>' : ''}</circle>
        <text x="${m.x}" y="${m.y + 6}" text-anchor="middle" font-size="18" fill="${st === 'locked' ? '#59607a' : '#fff'}">${st === 'locked' ? '؟' : i + 1}</text>
        <text x="${m.x}" y="${m.y + 44}" text-anchor="middle" font-size="13" fill="${st === 'locked' ? '#59607a' : '#e9dcc1'}">${m.name}</text>
        <text x="${m.x}" y="${m.y + 59}" text-anchor="middle" font-size="10.5" fill="#a9a293">${m.kind}</text></g>`;
    });
    svg.innerHTML = h;
    svg.querySelectorAll('.node').forEach(n => {
      const go = () => { const i = +n.dataset.i; if (i <= s.done && i < 4) G.show(MISSIONS[i].id); else if (i > s.done) { G.fail(); } };
      n.addEventListener('click', go);
      n.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
    $('glowPct').textContent = Math.round(s.done / 4 * 100) + '%';
    // الحقيبة
    const items = [];
    if (s.hasBrass) items.push(`<div class="bagitem">قطعة نحاسية مسنّنة من إدلب<small>هل تفيد هنا؟</small></div>`);
    REWARDS.forEach(r => { if (s.done >= r.after) items.push(`<div class="bagitem">${r.vague}<small>مكافأة من حلب</small></div>`); });
    $('bagItems').innerHTML = items.length ? items.join('') : '<span class="empty">الحقيبة فارغة.</span>';
    $('brassToggle').checked = s.hasBrass;
  }
  G.on('map', { enter: drawMap });

  document.addEventListener('DOMContentLoaded', () => {
    $('startBtn').addEventListener('click', () => { G.state.introSeen = true; G.save(); G.tone(440, .2); G.show('map'); });
    $('brassToggle').addEventListener('change', e => { G.state.hasBrass = e.target.checked; G.save(); drawMap(); });
    $('resetBtn').addEventListener('click', () => { G.reset(); drawMap(); });
    document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => G.show('map')));
    if (G.state.introSeen) G.show('map'); else G.show('intro');
  });
}
