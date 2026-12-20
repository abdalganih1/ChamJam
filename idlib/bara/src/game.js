/* =====================================================================
   GAME — play screen: stage setup, control panels, loop, stars, tutor
   ===================================================================== */
const cv = $('#cv'), g = cv.getContext('2d');
const fxc = $('#fx'), fxg = fxc.getContext('2d');
let CW = 0, CH = 0, DPR = 1;
function resizeAll() {
  DPR = Settings.q ? Math.min(2, devicePixelRatio || 1) : 1;
  const r = $('#stageWrap').getBoundingClientRect(); CW = r.width; CH = r.height;
  cv.width = Math.max(1, Math.round(CW * DPR)); cv.height = Math.max(1, Math.round(CH * DPR));
  fxc.width = innerWidth * DPR; fxc.height = innerHeight * DPR;
}
addEventListener('resize', () => setTimeout(resizeAll, 60));

const USACT = { S: 'قِف نهائياً', W: 'قِف وانتظر', R: 'انعطف يميناً', L: 'انعطف يساراً', X: 'انظر واختر' };
const isCar = k => k === 'seq' || k === 'us' || k === 'ir' || k === 'ldr';
const sliderHTML = (k, label, min, max, step, val, unit = '', extra = '', cls = '') => `<div class="sl ${cls}" data-k="${k}"><div class="lbl"><span>${label}</span><b data-v="${k}">${ar(val)}${unit}</b></div><input type="range" class="range" data-r="${k}" min="${min}" max="${max}" step="${step}" value="${val}" ${extra}></div>`;
function paintRange(r) { const p = (r.value - r.min) / (r.max - r.min) * 100; r.style.setProperty('--p', p + '%'); }

const Game = {
  speed: 1,
  is3D() { return this.lvl && isCar(this.lvl.kind) && View3D.mode > 0; },
  syncTools() {
    const k = this.lvl.kind, sp = $('#pSpeed'), vw = $('#pView');
    sp.textContent = '\u2066×' + ar(this.speed) + '\u2069'; sp.classList.toggle('on', this.speed > 1);
    sp.classList.toggle('hide', !(isCar(k) || k === 'arm2' || k === 'arm3'));
    vw.classList.toggle('hide', !(isCar(k) || k === 'arm3'));
    if (isCar(k)) vw.textContent = ['2D', '3D', 'تتبّع'][View3D.mode];
    else if (k === 'arm3') vw.textContent = ARMVIEWS[this.armView || 0].n;
  },
  lvl: null, P: null, sim: null, sel: -1, V: { s: 1, ox: 0, oy: 0 }, lastState: 'idle', hudT: 0, failMsg: '', ended: false,
  defaults(Lv) {
    const c = Lv.ctrl || {}, d = Lv.def || {}, A = v => Array.isArray(v);
    switch (Lv.kind) {
      case 'seq': return { prog: (Lv.prog || []).map(b => b.slice()), loop: 1 };
      case 'arm2': case 'arm3': return { ang: Lv.pose.slice(), grip: 0, poses: [] };
      case 'us': return { th: c.th && c.th[2], speed: A(c.speed) ? c.speed[2] : c.speed, act: d.act || (c.act && c.act[0]), ang: d.ang || (c.ang && c.ang[0]), want: c.want && c.want[2], kp: c.kp && c.kp[2] };
      case 'ir': return { speed: A(c.speed) ? c.speed[2] : c.speed, tb: (d.tb || ['F', 'F', 'F', 'F']).slice(), n: c.n ? c.n[2] : 1, steer: 0 };
      case 'ldr': return { wire: A(c.wire) ? d.wire : c.wire, gain: A(c.gain) ? c.gain[2] : c.gain, base: A(c.base) ? c.base[2] : (c.base || 0) };
      case 'echo': return { guess: 100 };
      case 'irlab': return { pos: 0, th: 950 };
      default: return {};
    }
  },
  open(Lv) {
    Sound.init(); this.lvl = Lv; this.sel = -1; this.ended = false; this.failMsg = '';
    const keep = ['seq', 'us', 'ir', 'ldr'].includes(Lv.kind) || Lv.teach;
    this.P = Object.assign(this.defaults(Lv), keep ? store.get('p.' + Lv.id, {}) : {});
    if (Lv.kind === 'ir') this.P.steer = 0;
    const u = Lv.unit >= 0 ? UNITS[Lv.unit] : { col: Lv.col, name: 'المختبر الحرّ' };
    document.documentElement.style.setProperty('--uc', u.col);
    $('#pUnit').textContent = Lv.unit >= 0 ? `${u.name} • المرحلة ${ar(Lv.n + 1)} من ${ar(L.filter(l => l.unit === Lv.unit).length)}` : u.name;
    $('#pTitle').textContent = Lv.title;
    $('#pCode').classList.toggle('hide', !Settings.code);
    this.makeSim();
    Screens.show('play'); resizeAll(); this.buildPanel(); this.armView = 0; View3D.chaseYaw = null; this.syncTools(); setTimeout(() => { resizeAll(); this.fit(); }, 30);
    this.goal();
    if (!Lv.free) this.brief(); else this.afterBrief();
  },
  makeSim() {
    const Lv = this.lvl, P = this.P;
    const K = { seq: CarWorld, us: CarWorld, ir: CarWorld, ldr: CarWorld, arm2: ArmWorld, arm3: ArmWorld, echo: EchoLab, radar: RadarLab, irlab: IrLab, ldrlab: LdrLab };
    this.sim = new K[Lv.kind](Lv, P); this.lastState = this.sim.state;
  },
  save() { const Lv = this.lvl; if (Lv.free) return; const P = Object.assign({}, this.P); delete P.steer; if (['seq', 'us', 'ir', 'ldr'].includes(Lv.kind) || Lv.teach) store.set('p.' + Lv.id, P); },
  brief() {
    const Lv = this.lvl, sp = starSpec(Lv);
    $('#bUnit').textContent = `${UNITS[Lv.unit].name} • المرحلة ${ar(Lv.n + 1)}`;
    $('#bTitle').textContent = Lv.title; $('#bGoal').textContent = Lv.goal;
    $('#bRules').innerHTML = sp.txt.map((t, i) => `<li class="${i < starsOf(Lv.id) ? 'got' : ''}">${STAR(i < starsOf(Lv.id))}${t}</li>`).join('');
    openSheet('briefSheet');
  },
  afterBrief() { const t = this.lvl.tut; if (t && !(store.get('tut', {})[t])) setTimeout(() => Tutor.start(t), 350); },
  goal(msg, bad) {
    const Lv = this.lvl, gl = $('#goalLine'), sim = this.sim;
    let h = msg ? `<span style="color:${bad ? '#ff8a9a' : '#b8fff0'};font-weight:600">${msg}</span>` : Lv.goal;
    if (!msg && Lv.hidden && sim.targetText) h += `<div class="tl">${sim.targetText().map((t, i) => `<span class="${t.done ? 'done' : t.cur ? 'cur' : ''}">${ar(i + 1)}: ${t.txt}</span>`).join('')}</div>`;
    gl.innerHTML = h; gl.style.borderColor = bad ? 'rgba(255,90,110,.6)' : '';
  },
  toast(m, ms = 1800) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(this._tt); this._tt = setTimeout(() => t.classList.remove('on'), ms); },

  /* ---------------- view fitting ---------------- */
  fit() {
    const Lv = this.lvl, sim = this.sim, top = 46, gl = $('#goalLine'), bot = (gl.offsetHeight || 50) + 14;
    const aw = CW, ah = Math.max(80, CH - top - bot), V = this.V; V.w = CW; V.h = CH; V.top = top; V.ah = ah;
    const k = Lv.kind;
    if (isCar(k)) {
      const A = sim.arena, pad = 16;
      let s = Math.min(aw / (A.w + pad * 2), ah / (A.h + pad * 2));
      const sMin = Math.min(aw / (A.w + pad * 2), ah / 520); if (s < sMin) s = sMin;
      V.s = s;
      const c = sim.car, fitX = A.w * s + pad * 2 * s <= aw + 1, fitY = A.h * s + pad * 2 * s <= ah + 1;
      V.ox = fitX ? (aw - A.w * s) / 2 : clamp(aw / 2 - c.x * s, aw - (A.w + pad) * s, pad * s);
      const ty = fitY ? top + (ah - A.h * s) / 2 : clamp(top + ah / 2 - c.y * s, top + ah - (A.h + pad) * s, top + pad * s);
      V.oy = this._oy == null || fitY ? ty : lerp(this._oy, ty, .15); this._oy = V.oy;
    } else if (k === 'arm2') { const s = Math.min(aw / 68, ah / 44); V.s = s; V.ox = aw / 2; V.oy = top + ah / 2 + 16 * s; }
    else if (k === 'arm3') { V.s = Math.min(aw, ah * 1.15) / 82; V.ox = aw / 2; V.oy = top + ah * .56; }
    else { const W = sim.world, s = Math.min(aw / (W.w + 16), ah / (W.h + 16)); V.s = s; V.ox = (aw - W.w * s) / 2; V.oy = top + (ah - W.h * s) / 2; }
  },
  toWorld(px, py) { if (this.is3D()) return View3D.toWorld(px, py); const V = this.V; return [(px - V.ox) / V.s, (py - V.oy) / V.s]; },

  /* ---------------- panels ---------------- */
  buildPanel() {
    const Lv = this.lvl, P = this.P, pn = $('#panel'), k = Lv.kind, c = Lv.ctrl || {};
    let h = '';
    const run = (label = 'شغّل') => `<div class="runrow"><button class="btn glass" id="rstBtn" aria-label="من جديد"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v5h5"/></svg></button><button class="btn mint" id="runBtn"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg><span id="runTxt">${label}</span></button><button class="btn amber" id="nowBtn" style="flex:0 0 34%"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg><span>فوراً</span></button></div>`;
    if (k === 'seq') {
      h = `<div class="lbl"><span>البرنامج ${Lv.par && !Lv.free ? `• الأفضل ${ar(Lv.par)} بطاقات` : ''}</span><b id="pTime"></b></div><div class="pstrip" id="pstrip"></div>
        <div class="edit hide" id="edit"><button class="step" id="edMinus">−</button><div class="ev"><span id="edVal"></span><small id="edName"></small></div><button class="step" id="edPlus">+</button><button class="step del" id="edDel"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13"/></svg></button></div>
        ${Lv.speed ? `<div class="spd hide" id="spd">${[64, 128, 191, 255].map(v => `<button data-s="${v}">${ar(v)}</button>`).join('')}</div>` : ''}
        <div class="adds">${Lv.allow.map(a => `<button class="add k-${a}" data-add="${a}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="${CMD[a].ic}"/></svg>${CMD[a].n}</button>`).join('')}</div>
        ${Lv.loop ? `<div class="looprow"><span style="flex:1">كرّر البرنامج كله</span><button class="step" id="lpM">−</button><b id="lpV">${ar(P.loop)}</b><button class="step" id="lpP">+</button><span>مرّة</span></div>` : ''}
        ${run()}`;
    } else if (k === 'arm2' || k === 'arm3') {
      const names = k === 'arm3' ? ['القاعدة', 'الكتف', 'الكوع'] : Lv.links.length > 1 ? ['الكتف', 'الكوع'] : ['محرّك السيرفو'];
      h = (Lv.teach ? `<div class="lbl"><span>الوضعيات المسجّلة • الأفضل ${ar(Lv.par)}</span><b id="poseN"></b></div><div class="poses" id="poses"></div>` : '') +
        `<div class="${names.length > 2 ? '' : ''}">${names.map((n, i) => sliderHTML('a' + i, n, 0, 180, 1, Math.round(P.ang[i]), '°', Lv.lock && Lv.lock[i] ? 'disabled' : '', names.length > 1 ? 'cmp' : '')).join('')}</div>` +
        (Lv.grip ? sliderHTML('grip', 'الملقط ✋←✊', 0, 90, 1, P.grip, '°', '', 'cmp') : '') +
        (Lv.teach ? `<div class="runrow"><button class="btn amber" id="recBtn" style="flex:1"><svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="6"/></svg>سجّل</button><button class="btn glass" id="delPose" style="flex:none;width:58px;padding:0"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 7h14M10 7V5h4v2M7 7l1 13h8l1-13"/></svg></button></div>${run('شغّل البرنامج')}`
          : `<div class="runrow"><button class="btn glass" id="rstBtn" style="flex:1;width:auto;padding:0 16px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M4 12a8 8 0 1 0 2.5-5.8M4 4v5h5"/></svg>من جديد</button></div>`);
    } else if (k === 'us') {
      if (c.th) h += sliderHTML('th', Lv.back ? 'يتوقّف حين تقلّ المسافة الخلفية عن' : 'يتصرّف حين تقلّ المسافة عن', c.th[0], c.th[1], 1, P.th, ' سم');
      if (c.want) h += sliderHTML('want', Lv.leader ? 'المسافة التي تريدها خلف القائد' : 'المسافة المطلوبة من الجدار', c.want[0], c.want[1], 1, P.want, ' سم');
      if (c.kp) h += sliderHTML('kp', 'قوّة التصحيح (المعامل kp)', c.kp[0], c.kp[1], .1, P.kp);
      if (Array.isArray(c.speed)) h += sliderHTML('speed', 'السرعة (PWM)', c.speed[0], c.speed[1], 1, P.speed);
      if (c.act && c.act.length > 1) h += `<div class="lbl"><span>عندها يفعل الروبوت:</span></div><div class="seg" data-seg="act">${c.act.map(a => `<button data-v="${a}">${USACT[a]}</button>`).join('')}</div>`;
      if (c.ang && c.ang.length > 1) h += `<div class="lbl"><span>زاوية الانعطاف</span></div><div class="seg" data-seg="ang">${c.ang.map(a => `<button data-v="${a}">${ar(a)}°</button>`).join('')}</div>`;
      if (!Array.isArray(c.speed) && c.speed) h += `<div class="lbl"><span>السرعة ثابتة: ${ar(c.speed)} من ٢٥٥</span></div>`;
      h += run();
    } else if (k === 'ir') {
      if (Lv.manual) h += `<div class="lbl"><span>وجّه السيارة (أو الأسهم ← →)</span></div><div class="steer"><button id="stR"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 19v-6a5 5 0 0 1 5-5h7M14 4l4 4-4 4"/></svg></button><button id="stL"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M18 19v-6a5 5 0 0 0-5-5H6M10 4 6 8l4 4"/></svg></button></div>`;
      if (Array.isArray(c.speed)) h += sliderHTML('speed', 'السرعة (PWM)', c.speed[0], c.speed[1], 1, P.speed);
      if (c.acts) {
        const ed = !!Lv.table, I = (a, b) => `<i class="${a}"></i><i class="${b}"></i>`;
        const W = ed ? 'w' : 'w', K = ed ? 'e' : 'k';
        const sits = ed ? ['كلاهما على الطاولة', 'الأيسر عند الحافة', 'الأيمن عند الحافة', 'كلاهما عند الحافة'] : ['لا يريان الخط', 'الأيسر على الخط', 'الأيمن على الخط', 'كلاهما على الخط'];
        h += `<div class="lbl"><span>جدول القرارات</span><small style="color:var(--mute)">يسار • يمين</small></div><div class="dtab">${[[W, W], [K, W], [W, K], [K, K]].map((p, i) => `<div class="sit" data-row="${i}">${I(p[0], p[1])}<span>${sits[i]}</span></div><div data-rowc="${i}"><select data-tb="${i}">${c.acts.map(a => `<option value="${a}">${ACT[a]}</option>`).join('')}</select></div>`).join('')}</div>`;
      }
      if (c.n) h += `<div class="looprow"><span style="flex:1">قِف عند التقاطع رقم</span><button class="step" id="nM">−</button><b id="nV">${ar(P.n)}</b><button class="step" id="nP">+</button></div>`;
      if (!Array.isArray(c.speed) && c.speed) h += `<div class="lbl"><span>السرعة ثابتة: ${ar(c.speed)} من ٢٥٥</span></div>`;
      h += run();
    } else if (k === 'ldr') {
      if (Array.isArray(c.wire)) h += `<div class="lbl"><span>كيف توصل الحسّاسين بالمحرّكين؟</span></div><div class="wires">${c.wire.map(w => `<button class="wire" data-w="${w}">${wireSVG(w)}${WIRE[w][0]}<small>${WIRE[w][1]}</small></button>`).join('')}</div>`;
      else h += `<div class="lbl"><span>التوصيل: ${WIRE[c.wire][0]} • ${WIRE[c.wire][1]}</span></div>`;
      if (Array.isArray(c.gain)) h += sliderHTML('gain', 'الحساسية (الكسب)', c.gain[0], c.gain[1], .1, P.gain);
      if (Array.isArray(c.base)) h += sliderHTML('base', 'السرعة الأساسية', c.base[0], c.base[1], .05, P.base);
      if (this.sim.lamps.some(l => l.drag)) h += `<div class="lbl"><span>💡 اسحب المصباح على الشاشة بإصبعك</span></div>`;
      h += run();
    } else if (k === 'echo') {
      h = `<div class="lbl"><span>المسافة = الزمن (µs) × ٠٫٠٣٤٣ ÷ ٢</span></div>${sliderHTML('guess', 'المسافة التي حسبتها', 0, 200, 1, P.guess, ' سم')}<div class="runrow"><button class="btn glass" id="pingBtn" style="flex:1;width:auto"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M5 12h2M10 8c2 2.5 2 5.5 0 8M14 5c4 4 4 10 0 14"/></svg>أرسل نبضة</button><button class="btn mint" id="chkBtn" style="flex:1">تحقّق</button></div>`;
    } else if (k === 'radar') {
      h = `<div class="lbl" style="line-height:1.6"><span>المس الشاشة لتضع علامة حيث ترى تجمّع النقاط الخضراء. المس العلامة لتزيلها.</span></div><div class="runrow"><button class="btn mint" id="chkBtn">تحقّق من الخريطة</button></div>`;
    } else if (k === 'irlab') {
      h = sliderHTML('pos', 'حرّك الحسّاس', 0, 239, 1, P.pos, ' سم') + sliderHTML('th', 'العتبة (أقل منها = أسود)', 0, 1023, 1, P.th);
    } else if (k === 'ldrlab') {
      h = `<div class="lbl" style="line-height:1.7"><span>اسحب المصباح على الشاشة: كلّما اقترب زادت القراءة، وكلّما ابتعد قلّت بسرعة (الضوء يتوزّع على مساحة أكبر). جرّب أيضاً أن تضعه خلف الحسّاس.</span></div><div class="runrow"><button class="btn glass" id="rstBtn" style="flex:1;width:auto">من جديد</button></div>`;
    }
    pn.innerHTML = h;
    this.wirePanel();
  },
  wirePanel() {
    const Lv = this.lvl, P = this.P, k = Lv.kind, sim = () => this.sim;
    $$('#panel .range').forEach(r => {
      paintRange(r);
      r.oninput = () => {
        const key = r.dataset.r, v = +r.value; paintRange(r);
        const vb = $(`[data-v="${key}"]`); const unit = key[0] === 'a' || key === 'grip' ? '°' : ['th', 'want', 'guess', 'pos'].includes(key) ? ' سم' : '';
        if (vb) vb.textContent = (key === 'kp' || key === 'gain' || key === 'base' ? ar(v, key === 'base' ? 2 : 1) : ar(v)) + unit;
        if (key[0] === 'a' && key.length === 2) { P.ang[+key[1]] = v; this.sim.started = true; }
        else P[key] = v;
        if (key === 'grip') this.sim.started = true;
        if (isCar(k) && this.sim.state !== 'run') { this.sim.reset(); this.clearFail(); }
        this.save();
        if (key === 'guess' || key === 'th' || key === 'pos') Sound.click();
      };
    });
    $$('#panel [data-seg]').forEach(sg => { const key = sg.dataset.seg; const upd = () => { $$('button', sg).forEach(b => b.classList.toggle('on', String(P[key]) === b.dataset.v)); if (key === 'act') { const a = $('[data-seg="ang"]'); if (a) $$('button', a).forEach(b => b.disabled = !(P.act === 'R' || P.act === 'L')); } }; $$('button', sg).forEach(b => b.onclick = () => { P[key] = key === 'ang' ? +b.dataset.v : b.dataset.v; upd(); Sound.click(); if (this.sim.state !== 'run') { this.sim.reset(); this.clearFail(); } this.save(); }); upd(); });
    $$('#panel [data-tb]').forEach(s => { s.value = P.tb[+s.dataset.tb]; s.onchange = () => { P.tb[+s.dataset.tb] = s.value; Sound.click(); if (this.sim.state !== 'run') { this.sim.reset(); this.clearFail(); } this.save(); }; });
    $$('#panel .wire').forEach(b => { b.classList.toggle('on', b.dataset.w === P.wire); b.onclick = () => { P.wire = b.dataset.w; $$('#panel .wire').forEach(x => x.classList.toggle('on', x === b)); Sound.click(); if (this.sim.state !== 'run') { this.sim.reset(); this.clearFail(); } this.save(); }; });
    const on = (id, f) => { const e = $('#' + id); if (e) e.onclick = f; };
    on('runBtn', () => this.runToggle());
    on('nowBtn', () => this.runNow());
    on('rstBtn', () => this.resetStage());
    if (k === 'seq') this.wireSeq();
    if (Lv.teach) {
      on('recBtn', () => { if (this.sim.state === 'play') return; if (P.poses.length >= 20) return this.toast('٢٠ وضعية كحدّ أقصى'); P.poses.push([...this.sim.cur.map(Math.round), Math.round(P.grip)]); this.poseSel = -1; Sound.add(); this.drawPoses(); this.save(); });
      on('delPose', () => { if (this.sim.state === 'play') return; if (!P.poses.length) return; P.poses.splice(this.poseSel >= 0 ? this.poseSel : P.poses.length - 1, 1); this.poseSel = -1; Sound.del(); this.drawPoses(); this.save(); });
      this.drawPoses();
    }
    on('pingBtn', () => { this.sim.action('ping'); });
    on('chkBtn', () => { const r = this.sim.action('check'); if (r && r.msg) this.toast(r.msg, 2600); if (r && r.ok === false) { this.shakePanel(); } });
    if (Lv.manual) {
      const hold = (id, v) => { const b = $('#' + id); const dn = e => { e.preventDefault(); P.steer = v; b.classList.add('dn'); vibrate(6); }; const up = () => { if (P.steer === v) P.steer = 0; b.classList.remove('dn'); }; b.onpointerdown = dn; b.onpointerup = b.onpointerleave = b.onpointercancel = up; };
      hold('stL', -1); hold('stR', 1);
    }
    if (Lv.ctrl && Lv.ctrl.n) { const n = Lv.ctrl.n; on('nM', () => { P.n = Math.max(n[0], P.n - 1); $('#nV').textContent = ar(P.n); Sound.click(); this.save(); }); on('nP', () => { P.n = Math.min(n[1], P.n + 1); $('#nV').textContent = ar(P.n); Sound.click(); this.save(); }); }
    this.syncRun();
  },
  drawPoses() {
    const P = this.P, box = $('#poses'); if (!box) return;
    box.innerHTML = P.poses.length ? '' : '<span class="pempty">لا وضعيات بعد: حرّك الذراع ثم اضغط «سجّل»</span>';
    P.poses.forEach((p, i) => { const b = el('button', 'pose' + (i === this.poseSel ? ' sel' : '')); b.innerHTML = `<b>${ar(i + 1)}</b>${p.slice(0, -1).map(v => ar(v) + '°').join(' ')}<br>${p.at(-1) >= 55 ? '✊ مغلق' : '✋ مفتوح'}`; b.onclick = () => { if (this.sim.state === 'play') return; this.poseSel = i; P.ang = p.slice(0, -1); P.grip = p.at(-1); this.syncSliders(); this.drawPoses(); Sound.tap(); }; box.appendChild(b); });
    $('#poseN').textContent = ar(P.poses.length);
  },
  syncSliders() { const P = this.P; $$('#panel .range').forEach(r => { const k = r.dataset.r; let v = k[0] === 'a' && k.length === 2 ? P.ang[+k[1]] : P[k]; if (v == null) return; r.value = v; paintRange(r); const vb = $(`[data-v="${k}"]`); if (vb) vb.textContent = ar(Math.round(v)) + (k[0] === 'a' || k === 'grip' ? '°' : ''); }); },
  wireSeq() {
    const Lv = this.lvl, P = this.P;
    const changed = () => { if (this.sim.state === 'run') this.sim.reset(); this.sim.buildProgram(); this.sim.reset(); this.clearFail(); this.drawProg(); this.save(); };
    $$('[data-add]').forEach(b => b.onclick = () => { if (P.prog.length >= 20) return this.toast('٢٠ بطاقة كحدّ أقصى'); const a = b.dataset.add; P.prog.push([a, a === 'F' || a === 'B' ? 2 : 1].concat(Lv.speed ? [255] : [])); this.sel = P.prog.length - 1; Sound.add(); changed(); const st = $('#pstrip'); st.scrollLeft = -st.scrollWidth; });
    const step = d => { const b = P.prog[this.sel]; if (!b) return; b[1] = clamp(Math.round((b[1] + d) * 2) / 2, .5, 20); Sound.click(); changed(); };
    $('#edMinus').onclick = () => step(-.5); $('#edPlus').onclick = () => step(.5);
    $('#edDel').onclick = () => { P.prog.splice(this.sel, 1); this.sel = Math.min(this.sel, P.prog.length - 1); Sound.del(); changed(); };
    $$('#spd button').forEach(b => b.onclick = () => { const bl = P.prog[this.sel]; if (!bl) return; bl[2] = +b.dataset.s; Sound.click(); changed(); });
    if (Lv.loop) { $('#lpM').onclick = () => { P.loop = Math.max(1, P.loop - 1); $('#lpV').textContent = ar(P.loop); Sound.click(); changed(); }; $('#lpP').onclick = () => { P.loop = Math.min(8, P.loop + 1); $('#lpV').textContent = ar(P.loop); Sound.click(); changed(); }; }
    this.drawProg();
  },
  drawProg() {
    const P = this.P, st = $('#pstrip'), Lv = this.lvl; if (!st) return;
    st.innerHTML = P.prog.length ? '' : '<span class="pempty">أضف أوامر من الأزرار في الأسفل</span>';
    P.prog.forEach((b, i) => {
      const d = el('button', `blk c-${b[0]}` + (i === this.sel ? ' sel' : '')); d.dataset.i = i;
      d.innerHTML = `${Lv.speed && b[0] !== 'S' ? `<span class="sx">${ar(b[2] || 255)}</span>` : ''}<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="${CMD[b[0]].ic}"/></svg><b>${ar(b[1])} ث</b><span class="pb"><i></i></span>`;
      d.onclick = () => { this.sel = this.sel === i ? -1 : i; Sound.tap(); this.drawProg(); };
      st.appendChild(d);
    });
    const ed = $('#edit'), b = P.prog[this.sel];
    ed.classList.toggle('hide', !b); const sp = $('#spd'); if (sp) sp.classList.toggle('hide', !b || b[0] === 'S');
    if (b) { $('#edVal').textContent = ar(b[1]) + ' ث'; $('#edName').textContent = CMD[b[0]].n + (b[0] === 'R' || b[0] === 'L' ? ` • ${ar(Math.round(b[1] * 90 * (b[2] || 255) / 255))}°` : b[0] === 'F' || b[0] === 'B' ? ` • ${ar(Math.round(b[1] * 30 * (b[2] || 255) / 255))} سم` : ''); if (sp) $$('button', sp).forEach(x => x.classList.toggle('on', +x.dataset.s === (b[2] || 255))); }
    const tt = P.prog.reduce((a, b) => a + b[1], 0) * (Lv.loop ? P.loop : 1);
    $('#pTime').textContent = `${ar(P.prog.length)} بطاقات • ${ar(tt)} ث`;
  },
  syncRun() {
    const s = this.sim, b = $('#runBtn'); if (!b) return;
    const busy = s.state === 'run' && isCar(this.lvl.kind) || s.state === 'play';
    $('#runTxt').textContent = busy ? 'أوقف' : (this.lvl.teach ? 'شغّل البرنامج' : 'شغّل');
    b.querySelector('svg').innerHTML = busy ? '<rect x="6" y="6" width="12" height="12" rx="2"/>' : '<path d="M8 5v14l11-7z"/>';
    b.classList.toggle('amber', busy); b.classList.toggle('mint', !busy);
  },
  runToggle() {
    const s = this.sim, k = this.lvl.kind; Sound.init();
    if ((s.state === 'run' && isCar(k)) || s.state === 'play') { s.reset(); if (k === 'arm2' || k === 'arm3') { this.P.ang = this.lvl.pose.slice(); this.P.grip = 0; this.syncSliders(); } Sound.quiet(); }
    else {
      if (k === 'seq' && !this.P.prog.length) return this.toast('أضف أمراً واحداً على الأقل');
      this.clearFail(); this.ended = false; s.run(); Sound.start(); this.sel = -1; if (k === 'seq') this.drawProg();
    }
    this.syncRun();
  },
  /* «فوراً»: run the whole program at once and jump to the end (same physics, no waiting) */
  runNow() {
    const s = this.sim; if (!s) return;
    const live = () => s.state === 'run' || s.state === 'play';
    if (!live()) { if (s.state !== 'idle' && s.state !== 'ready') { s.reset(); } this.runToggle(); }
    if (!live()) return;
    for (let i = 0; i < 60 * 600 && live(); i++) s.step(1 / 60);
    Sound.tick && Sound.tick();
  },
  resetStage() {
    const Lv = this.lvl; Sound.tap(); this.ended = false; this.clearFail();
    if (Lv.kind === 'arm2' || Lv.kind === 'arm3') { this.P.ang = Lv.pose.slice(); this.P.grip = 0; }
    if (Lv.kind === 'irlab') { this.P.pos = 0; }
    this.sim.reset(); this.buildPanel(); this.syncRun();
  },
  clearFail() { if (this.failMsg) { this.failMsg = ''; this.goal(); } },
  shakePanel() { const p = $('#panel'); p.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }], { duration: 260 }); },

  /* ---------------- results ---------------- */
  onWin() {
    const Lv = this.lvl; if (Lv.free) return; this.ended = true;
    const sp = starSpec(Lv), got = sp.ev(this.sim, this.P), n = got.filter(Boolean).length;
    const old = starsOf(Lv.id), newCard = Lv.card && !old;
    if (n > old) { Prog.s[Lv.id] = n; saveProg(); }
    Sound.win(); Confetti.burst(); vibrate([20, 40, 20, 40, 60]);
    setTimeout(() => {
      $('#rTitle').textContent = n === 3 ? 'ممتاز! ثلاث نجوم' : n === 2 ? 'أحسنت!' : 'نجحت!';
      $('#rStars').innerHTML = [0, 1, 2].map(i => STAR(false)).join('');
      $('#rMsg').textContent = this.sim.msg || (n < 3 ? 'جرّب مرّة أخرى لتجمع كل النجوم.' : 'أتقنت هذه المرحلة.');
      $('#rRules').innerHTML = sp.txt.map((t, i) => `<li class="${got[i] ? 'got' : ''}">${got[i] ? OK_IC : DOT_IC}${t}</li>`).join('');
      $('#rCard').innerHTML = newCard ? `<button class="cardmini" id="rCardBtn"><div class="ci">💡</div><div><b>بطاقة جديدة: ${CARDS[Lv.card].t}</b><small>أضيفت إلى دفتر المعرفة • اضغط لتقرأ</small></div></button>` : '';
      const nx = L[L.indexOf(Lv) + 1];
      $('#rNext').classList.toggle('hide', !nx || !stageOpen(nx));
      if (nx && nx.unit !== Lv.unit && stageOpen(nx)) $('#rNext').textContent = 'الوحدة التالية: ' + UNITS[nx.unit].name; else $('#rNext').textContent = 'المرحلة التالية';
      openSheet('resSheet');
      const svgs = $$('#rStars svg'); for (let i = 0; i < n; i++) setTimeout(() => { svgs[i].classList.remove('off'); svgs[i].classList.add('pop'); Sound.star(i); setTimeout(() => svgs[i].classList.remove('pop'), 300); }, 350 + i * 330);
      const cb = $('#rCardBtn'); if (cb) cb.onclick = () => showCard(Lv.card);
    }, 900);
  },
  onFail() { this.failMsg = this.sim.msg; this.goal(this.sim.msg, true); this.toast('لم تنجح بعد — عدّل وجرّب مرّة أخرى', 1600); this.syncRun(); },

  /* ---------------- per-frame ---------------- */
  frame(dt) {
    const sim = this.sim, Lv = this.lvl; if (!sim) return;
    if (!$('.sheet.on') || sim.state === 'run' || sim.state === 'play' || Lv.kind === 'arm2' || Lv.kind === 'arm3') {
      sim.step(dt);
      for (let k = 1; k < this.speed && (sim.state === 'run' || sim.state === 'play'); k++) sim.step(dt);
    }
    if (sim.camT) { const c = sim.cam, T = sim.camT; c.yaw += wrapA(T.yaw - c.yaw) * .14; c.pitch += (T.pitch - c.pitch) * .14; if (Math.abs(wrapA(T.yaw - c.yaw)) < .002 && Math.abs(T.pitch - c.pitch) < .002) sim.camT = null; }
    if (sim.state !== this.lastState) {
      const st = sim.state; this.lastState = st;
      if (st === 'win') this.onWin(); else if (st === 'fail') this.onFail(); else this.syncRun();
      if (Lv.hidden) this.goal();
    }
    if (Lv.hidden && sim.ti !== this._ti) { this._ti = sim.ti; this.goal(); }
    this.fit();
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    const bg = g.createRadialGradient(CW / 2, CH * .4, 10, CW / 2, CH * .4, Math.max(CW, CH) * .8);
    bg.addColorStop(0, '#0d2131'); bg.addColorStop(1, '#050d15'); g.fillStyle = bg; g.fillRect(0, 0, CW, CH);
    if (this.is3D()) View3D.render(g, sim, CW, this.V.ah, this.V.top); else sim.draw(g, this.V);
    this.hudT -= dt; if (this.hudT <= 0) { this.hudT = .1; $('#hud').innerHTML = sim.hud().map(([a, b, c]) => `<span class="${c || ''}">${a}<b>${b}</b></span>`).join(''); this.liveUI(); }
  },
  liveUI() {
    const Lv = this.lvl, sim = this.sim;
    if (Lv.kind === 'seq') {
      const blk = $$('#pstrip .blk'), n = this.P.prog.length;
      blk.forEach(b => b.classList.remove('run'));
      if (sim.state === 'run' && n && sim.bi < sim.blocks.length) { const i = sim.bi % n, b = blk[i]; if (b) { b.classList.add('run'); const pb = b.querySelector('.pb i'); if (pb) pb.style.width = (sim.bt / sim.blocks[sim.bi][1] * 100) + '%'; } }
      else $$('#pstrip .pb i').forEach(i => i.style.width = '0');
    }
    if (Lv.kind === 'ir' && Lv.ctrl.acts && sim.reading) { const i = (sim.reading[0] < 450 ? 1 : 0) + (sim.reading[1] < 450 ? 2 : 0); $$('#panel [data-rowc]').forEach(d => d.classList.toggle('row-on', +d.dataset.rowc === i)); }
    if (Lv.teach) $$('#poses .pose').forEach((p, i) => p.classList.toggle('run', sim.state === 'play' && sim.play && sim.play.i === i));
    if (Lv.teach && sim.state === 'play') this.syncSliders();
  }
};

/* light wiring cards */
const WIRE = { SE: ['مستقيم • محفّز', 'ضوء أكثر = أسرع'], XE: ['متقاطع • محفّز', 'ضوء أكثر = أسرع'], SI: ['مستقيم • مثبّط', 'ضوء أكثر = أبطأ'], XI: ['متقاطع • مثبّط', 'ضوء أكثر = أبطأ'] };
function wireSVG(w) {
  const x = w[0] === 'X', inh = w[1] === 'I', col = inh ? '#ff7a59' : '#3ef0d0';
  return `<svg viewBox="0 0 120 60"><rect x="38" y="12" width="44" height="40" rx="8" fill="#123" stroke="#3ef0d0" stroke-opacity=".4"/><circle cx="44" cy="12" r="5" fill="#ffe066"/><circle cx="76" cy="12" r="5" fill="#ffe066"/><rect x="30" y="36" width="8" height="16" rx="2" fill="#ffb547"/><rect x="82" y="36" width="8" height="16" rx="2" fill="#ffb547"/>
  <path d="${x ? 'M44 16 C44 30 84 30 84 40' : 'M44 16 C44 26 36 30 36 40'}" stroke="${col}" stroke-width="2.4" fill="none" ${inh ? 'stroke-dasharray="4 3"' : ''}/><path d="${x ? 'M76 16 C76 30 36 30 36 40' : 'M76 16 C76 26 84 30 84 40'}" stroke="${col}" stroke-width="2.4" fill="none" ${inh ? 'stroke-dasharray="4 3"' : ''}/>
  </svg>`;
}

/* ---------------- stars ---------------- */
function starSpec(Lv) {
  const k = Lv.kind;
  const tT = (a, b) => ({ txt: ['أكمل المهمة', `أنهِها في ${ar(a)} ثانية أو أقل`, `أنهِها في ${ar(b)} ثانية أو أقل`], ev: s => [true, s.t <= a, s.t <= b] });
  if (k === 'seq') return { txt: ['أكمل المهمة', `استعمل ${ar(Lv.par)} بطاقات أو أقل`, Lv.parT ? `برنامج مدّته ${ar(Lv.parT)} ثانية أو أقل` : 'قِف في منتصف الهدف تماماً'], ev: (s, P) => [true, P.prog.length <= Lv.par, Lv.parT ? s.t - s.endT <= Lv.parT + .01 : Math.hypot(s.car.x - Lv.zone[0], s.car.y - Lv.zone[1]) <= 6] };
  if (k === 'arm2' || k === 'arm3') {
    if (Lv.teach) return { txt: ['أكمل المهمة بالبرنامج', `بـ ${ar(Lv.par)} وضعيات أو أقل`, 'دون أي اصطدام'], ev: (s, P) => [true, P.poses.length <= Lv.par, s.bumps === 0] };
    return { txt: ['أكمل المهمة', 'دون أي اصطدام', `في ${ar(Lv.parT)} ثانية أو أقل`], ev: s => [true, s.bumps === 0, s.t <= Lv.parT] };
  }
  if (k === 'us' && Lv.stopAt) return { txt: [`قِف على بُعد ${ar(Lv.stopAt[0])} ± ${ar(Lv.stopAt[1])} سم`, 'بدقّة ± ٢ سم', 'بدقّة ± ١ سم'], ev: s => [true, Math.abs(s.final - Lv.stopAt[0]) <= 2, Math.abs(s.final - Lv.stopAt[0]) <= 1] };
  if (k === 'us' && Lv.leader) return { txt: ['٧٠٪ من الوقت داخل المسافة الآمنة', '٨٠٪ أو أكثر', '٩٠٪ أو أكثر'], ev: s => [true, s.score >= .8, s.score >= .9] };
  if (k === 'ir' && Lv.survive) return { txt: ['ابقَ على الطاولة ٢٥ ثانية', 'دون أن تسقط', 'روبوت لا يسقط أبداً!'], ev: () => [true, true, true] };
  if (k === 'echo' || k === 'radar') return { txt: ['أكمل المهمة', 'بخطأ واحد على الأكثر', 'دون أي خطأ'], ev: s => [true, s.mist <= 1, s.mist === 0] };
  if (k === 'irlab' || k === 'ldrlab') return tT(60, 30);
  const tl = Lv.tlim || 60; return tT(Lv.t2 || Math.round(tl * .75), Lv.t3 || Math.round(tl * .55));
}

/* ---------------- confetti ---------------- */
const Confetti = {
  p: [],
  burst() { const w = innerWidth, cols = ['#3ef0d0', '#ffb547', '#ffe066', '#4aa8ff', '#c58bff', '#ff7a59']; for (let i = 0; i < 120; i++) this.p.push({ x: w / 2 + (Math.random() - .5) * 80, y: innerHeight * .45, vx: (Math.random() - .5) * 700, vy: -300 - Math.random() * 500, r: Math.random() * 6.28, vr: (Math.random() - .5) * 12, c: cols[i % cols.length], l: 1.8 + Math.random() }); },
  draw(dt) {
    fxg.setTransform(DPR, 0, 0, DPR, 0, 0); fxg.clearRect(0, 0, innerWidth, innerHeight);
    if (!this.p.length) return;
    for (const q of this.p) { q.vy += 900 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= .99; q.r += q.vr * dt; q.l -= dt; fxg.save(); fxg.translate(q.x, q.y); fxg.rotate(q.r); fxg.globalAlpha = Math.min(1, q.l); fxg.fillStyle = q.c; fxg.fillRect(-4, -2.5, 8, 5); fxg.restore(); }
    this.p = this.p.filter(q => q.l > 0 && q.y < innerHeight + 30);
  }
};

/* ---------------- guided tutorial ---------------- */
const TUTS = {
  seq: [
    { el: '#cv', t: 'هذه سيارتك بأربع عجلات، وهدفك خط الوصول المربّع في الأعلى.' },
    { el: '#pstrip .blk', t: 'هذه بطاقة أمر: «أمام ٢ ثانية». المسها لتعدّلها.', until: () => Game.sel === 0 },
    { el: '#edPlus', t: 'اضغط + حتى تصبح المدّة ١٠ ثوانٍ. كل ثانية = ٣٠ سم.', until: () => Game.P.prog[0] && Game.P.prog[0][1] >= 10 },
    { el: '#runBtn', t: 'الآن اضغط «شغّل» وراقب السيارة!', until: () => Game.sim.state === 'run' }
  ],
  arm: [
    { el: '[data-k=a0]', t: 'هذا منزلق محرّك السيرفو. اسحبه، وسيدور المحرّك إلى الزاوية التي تختارها.', until: () => Game.sim.started },
    { el: '#cv', t: 'طابق الذراع مع الخط الأصفر الشفّاف، وثبّتها حتى تمتلئ الحلقة.' }
  ],
  grip: [{ el: '[data-k=grip]', t: 'منزلق الملقط: إلى اليسار مفتوح، وإلى اليمين مغلق. افتحه، انزل فوق المكعّب، ثم أغلقه.' }],
  teach: [
    { el: '#poses', t: 'هنا برنامج الذراع: قائمة وضعيات. حرّك المنزلقين إلى وضعية، ثم اضغط «سجّل».' },
    { el: '#recBtn', t: 'سجّل كل خطوة: فوق المكعّب، انزل، أغلق الملقط، ارفع، تحرّك، افتح. أثناء التسجيل لا تلمس الذراع المكعّب.', until: () => Game.P.poses.length >= 1 },
    { el: '#runBtn', t: 'حين تنتهي من التسجيل اضغط «شغّل البرنامج» وشاهد الذراع تعمل وحدها.' }
  ],
  echo: [
    { el: '#pingBtn', t: 'اضغط لترسل نبضة صوتية، وانتظر الصدى.', until: () => Game.sim.us != null },
    { el: '#hud', t: 'هذا زمن الصدى بالميكروثانية. المسافة = الزمن × ٠٫٠٣٤٣ ÷ ٢. مثلاً ٥٨٣ µs ≈ ١٠ سم.' },
    { el: '[data-k=guess]', t: 'حرّك المنزلق إلى المسافة التي حسبتها ثم اضغط «تحقّق».' }
  ],
  rule: [
    { el: '[data-k=th]', t: 'هذه «العتبة»: حين يقرأ الحسّاس مسافة أقل منها يقرّر الروبوت أن يتوقّف.' },
    { el: '#runBtn', t: 'شغّل وراقب أين يقف. السيارة تحتاج مسافة لتتباطأ، فعدّل العتبة حتى يقف عند ٢٠ سم.', until: () => Game.sim.state === 'run' }
  ],
  irlab: [
    { el: '[data-k=pos]', t: 'حرّك الحسّاس فوق كل الشرائط لتقرأ كم يرتدّ الضوء من كل واحدة.', until: () => Game.sim.vis.every(Boolean) },
    { el: '[data-k=th]', t: 'الآن حرّك العتبة: كل قراءة أقل منها تُعدّ «أسود». اجعل كل الإشارات ✓.' }
  ],
  table: [
    { el: '.dtab', t: 'لكل حالة يراها الحسّاسان اختر فعلاً. إذا رأى الأيسر الخط فالخط انحرف يساراً… فماذا يفعل الروبوت؟' },
    { el: '#runBtn', t: 'شغّل. السطر المضيء في الجدول هو الحالة التي يراها الروبوت الآن.', until: () => Game.sim.state === 'run' }
  ],
  ldrlab: [{ el: '#cv', t: 'اسحب المصباح الأصفر بإصبعك وراقب قراءة الحسّاس في الأعلى.' }],
  wire: [{ el: '.wires', t: 'لا برمجة هنا! اختر طريقة توصيل الحسّاسين بالمحرّكين، ثم شغّل وراقب السلوك الذي يظهر.' }]
};
const Tutor = {
  steps: null, i: 0, name: '',
  start(name) { this.name = name; this.steps = TUTS[name]; this.i = 0; $('#tut').classList.remove('hide'); this.show(); },
  show() {
    const s = this.steps[this.i]; if (!s) return this.end();
    const e = $(s.el); if (!e) return this.next();
    e.scrollIntoView && e.closest('#panel') && e.scrollIntoView({ block: 'nearest' });
    const r = e.getBoundingClientRect(), pad = 6, hole = $('#tut .hole');
    Object.assign(hole.style, { left: (r.left - pad) + 'px', top: (r.top - pad) + 'px', width: (r.width + pad * 2) + 'px', height: (r.height + pad * 2) + 'px' });
    $('#tutTxt').textContent = s.t; $('#tutN').textContent = `${ar(this.i + 1)} / ${ar(this.steps.length)}`;
    const tb = $('#tut .tb'), below = r.top + r.height / 2 < innerHeight / 2;
    tb.style.top = below ? Math.min(innerHeight - 160, r.bottom + 16) + 'px' : 'auto'; tb.style.bottom = below ? 'auto' : (innerHeight - r.top + 16) + 'px';
    if (r.height > innerHeight * .4) { tb.style.top = (r.top + 56) + 'px'; tb.style.bottom = 'auto'; }
    $('#tutSkip').textContent = s.until ? 'تخطَّ الشرح' : (this.i === this.steps.length - 1 ? 'فهمت' : 'التالي');
    $('#tut .hole').style.pointerEvents = 'none';
    Sound.tap();
  },
  next() { this.i++; if (this.i >= this.steps.length) this.end(); else this.show(); },
  end() { $('#tut').classList.add('hide'); if (this.name) { const t = store.get('tut', {}); t[this.name] = 1; store.set('tut', t); } this.steps = null; },
  poll() { if (!this.steps) return; const s = this.steps[this.i]; if (s && s.until && s.until()) this.next(); else if (s && Game.lvl) { const e = $(s.el); if (e) { const r = e.getBoundingClientRect(), h = $('#tut .hole'); h.style.left = (r.left - 6) + 'px'; h.style.top = (r.top - 6) + 'px'; h.style.width = (r.width + 12) + 'px'; h.style.height = (r.height + 12) + 'px'; } } }
};
$('#tutSkip').onclick = () => { const s = Tutor.steps && Tutor.steps[Tutor.i]; if (s && s.until) Tutor.end(); else Tutor.next(); };
/* while the tutor is on, taps go through the dark area to the real UI */
$('#tut').style.pointerEvents = 'none';

/* ---------------- canvas pointer ---------------- */
let drag = null;
cv.addEventListener('pointerdown', e => {
  const sim = Game.sim; if (!sim) return; cv.setPointerCapture(e.pointerId);
  const r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, [wx, wy] = Game.toWorld(px, py);
  drag = { x: px, y: py, wx, wy };
  if (sim.pointer) { const res = sim.pointer('down', wx, wy); if (res && res.msg) Game.toast(res.msg); }
  if (sim.lamps) { const l = sim.lamps.find(l => l.drag && Math.hypot(l.x - wx, l.y - wy) < 50); if (l) drag.lamp = l; }
});
cv.addEventListener('pointermove', e => {
  const sim = Game.sim; if (!sim || !drag) return;
  const r = cv.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, [wx, wy] = Game.toWorld(px, py);
  if (sim.pointer) sim.pointer('move', wx, wy);
  if (drag.lamp) { const A = sim.arena; drag.lamp.x = clamp(wx, 8, A.w - 8); drag.lamp.y = clamp(wy, 8, A.h - 8); }
  if (!drag.lamp && isCar(Game.lvl.kind) && View3D.mode === 1) { View3D.orb.yaw -= (px - drag.x) * .006; View3D.orb.pitch = clamp(View3D.orb.pitch + (py - drag.y) * .005, .35, 1.5); }
  if (Game.lvl.kind === 'arm3') { sim.camT = null; sim.cam.yaw -= (px - drag.x) * .008; sim.cam.pitch = clamp(sim.cam.pitch + (py - drag.y) * .006, .08, 1.35); }
  drag.x = px; drag.y = py;
});
const endDrag = () => { if (Game.sim && Game.sim.pointer) Game.sim.pointer('up'); drag = null; };
cv.addEventListener('pointerup', endDrag); cv.addEventListener('pointercancel', endDrag);
addEventListener('keydown', e => {
  if (Screens.cur !== 'play' || !Game.lvl) return;
  if (Game.lvl.manual) { if (e.key === 'ArrowLeft') Game.P.steer = -1; if (e.key === 'ArrowRight') Game.P.steer = 1; }
  if (e.key === ' ' && $('#runBtn') && !$('.sheet.on')) { e.preventDefault(); Game.runToggle(); }
});
addEventListener('keyup', e => { if (Game.lvl && Game.lvl.manual && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) Game.P.steer = 0; });

/* ---------------- wiring of static buttons ---------------- */
$('#playBtn').onclick = () => { Sound.init(); Game.open(nextStage()); };
$('#mapBtn').onclick = () => { Sound.init(); Sound.tap(); Screens.show('map'); };
$('#mapBack').onclick = () => { Sound.tap(); Screens.show('home'); };
$('#bookBtn').onclick = () => { Sound.init(); Sound.tap(); Screens.show('book'); };
$('#bookBack').onclick = () => { Sound.tap(); Screens.show('home'); };
$('#howBtn').onclick = () => { Sound.init(); buildGuide(); openSheet('howSheet'); };
$('#setBtn').onclick = () => { Sound.init(); fillSettings(); openSheet('setSheet'); };
$('#freeBtn').onclick = () => { Sound.init(); fillFree(); openSheet('freeSheet'); };
$('#resetTut').onclick = () => { store.del('tut'); Game.toast && Sound.add(); $('#resetTut').textContent = 'سيظهر الشرح من جديد ✓'; };
$('#pBack').onclick = () => { Sound.tap(); Sound.quiet(); Tutor.end(); closeSheets(); const Lv = Game.lvl; Game.sim = null; Game.lvl = null; Screens.show(Lv && Lv.free ? 'home' : 'map'); };
const ARMVIEWS = [{ n: 'منظور', yaw: -.35, pitch: .48 }, { n: 'أمامي', yaw: 0, pitch: .03 }, { n: 'جانبي', yaw: -1.5708, pitch: .03 }, { n: 'علوي', yaw: 0, pitch: 1.35 }];
$('#pSpeed').onclick = () => { Game.speed = Game.speed >= 4 ? 1 : Game.speed * 2; store.set('speed', Game.speed); Game.syncTools(); Sound.tick && Sound.tick(); Game.toast(Game.speed > 1 ? 'المحاكاة أسرع ×' + ar(Game.speed) + ' — الزمن المحسوب لا يتغيّر' : 'السرعة العادية', 1400); };
$('#pView').onclick = () => {
  const k = Game.lvl.kind;
  if (isCar(k)) { View3D.setMode((View3D.mode + 1) % 3); Game.toast(['منظر علوي ثنائي الأبعاد', 'منظر ثلاثي الأبعاد — اسحب لتدوير الكاميرا', 'كاميرا تتبع الروبوت'][View3D.mode], 1400); }
  else if (k === 'arm3') { Game.armView = ((Game.armView || 0) + 1) % ARMVIEWS.length; const v = ARMVIEWS[Game.armView]; Game.sim.camT = { yaw: v.yaw, pitch: v.pitch }; Game.toast(['منظور حرّ — اسحب للتدوير', 'من الأمام: ترى س و ص', 'من الجانب: ترى ع و ص', 'من الأعلى: ترى س و ع'][Game.armView], 1600); }
  Game.syncTools();
};
$('#pInfo').onclick = () => { if (Game.lvl.free) return Game.toast(Game.lvl.goal); Game.brief(); };
$('#pCode').onclick = () => { $('#codeBox').innerHTML = genCode(Game.lvl, Game.P, Game.sim); openSheet('codeSheet'); };
$('#bGo').onclick = () => { closeSheets(); Sound.start(); Game.afterBrief(); };
$('#rRetry').onclick = () => { closeSheets(); Game.resetStage(); };
$('#rMap').onclick = () => { closeSheets(); Game.sim = null; Game.lvl = null; Screens.show('map'); };
$('#rNext').onclick = () => { closeSheets(); const nx = L[L.indexOf(Game.lvl) + 1]; if (nx) Game.open(nx); };

/* ---------------- main loop & boot ---------------- */
let last = performance.now();
function loop(now) {
  const dt = clamp((now - last) / 1000, 0, 1 / 30); last = now;
  try {
    if (Screens.cur !== 'play') BG.draw(dt);
    else if (Game.sim) Game.frame(dt);
    Tutor.poll(); Confetti.draw(dt);
  } catch (e) { if (!loop.err) { loop.err = 1; console.error(e); } }
  requestAnimationFrame(loop);
}
BG.init(); resizeAll(); fillHome();
requestAnimationFrame(loop);
const boot = () => { $('#boot').classList.add('off'); if (!store.get('guided')) setTimeout(() => { buildGuide(); openSheet('howSheet'); }, 600); };
if (document.fonts && document.fonts.ready) Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]).then(() => setTimeout(boot, 350)); else setTimeout(boot, 600);
addEventListener('pointerdown', () => Sound.init(), { once: true });
document.addEventListener('visibilitychange', () => { if (document.hidden) Sound.quiet(); });
if (/[?&]dbg=1/.test(location.search)) Object.assign(window, { Game, L, UNITS, CARDS, Prog, saveProg, CarWorld, ArmWorld, EchoLab, RadarLab, IrLab, LdrLab, Screens, Tutor, store, starSpec, FREE });
