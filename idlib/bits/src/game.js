// ===== main game controller =====
const LS = { get(k, d) { try { const v = localStorage.getItem('idlib.bits.' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('idlib.bits.' + k, JSON.stringify(v)); } catch (e) { } } };
const INV_ORDER = ['NOT', 'AND', 'OR', 'NAND', 'NOR', 'XOR', 'XNOR', 'DEC', 'MUX', 'ONE', 'HA', 'FA', 'SPLIT', 'JOIN', 'ADD4', 'SUB4', 'DLAT', 'DFF', 'CNT2', 'MUX4', 'DFF4', 'REG4', 'AND4', 'OR4', 'INC4', 'ALU', 'PC', 'CTRL', 'ROM'];
const LAB = { id: 'lab', n: 'المختبر الحر', ins: [], outs: [], pal: [], sandbox: true, ch: 0, goal: 'ابنِ ما تشاء بكل اختراعاتك. جدول الحقيقة يُحسب لدارتك تلقائياً.' };
const Game = {
  save: LS.get('save', { done: {}, best: {}, circ: {}, seen: {}, unl: {}, st: { gates: 0, wires: 0, time: 0, verifs: 0, hints: 0 } }),
  set: LS.get('set', { snd: true, vib: true, perf: false }),
  scr: 'boot', L: null, C: null, B: null, hist: [], running: false, revealed: new Set(), solShown: false, rowsLive: [], newParts: {},
  pendingLight: null,

  // ---------- persistence
  persist() { LS.set('save', this.save); },
  saveCirc() {
    if (!this.L) return;
    if (this.L.prog) { this.save.circ[this.L.id] = { prog: this.prog }; this.persist(); return; }
    const data = { nid: this.C.nid, comps: this.C.comps.map(g => ({ id: g.id, t: g.t, x: g.x, z: g.z, ins: g.ins, key: g.key, w: g.w, d: g.d, fixed: g.fixed, lbl: g.lbl, out: g.t === 'IN' ? g.out : undefined, prog: g.prog })) };
    if (this.L.sandbox) LS.set('lab', data); else { this.save.circ[this.L.id] = data; this.persist(); }
  },
  loadCirc(L, B) {
    const data = L.sandbox ? LS.get('lab', null) : this.save.circ[L.id];
    if (!data || !data.comps) return null;
    try {
      const C = BL.newCircuit(); C.nid = data.nid;
      for (const d of data.comps) {
        if (!BL.P[d.t] && d.t !== 'IN' && d.t !== 'OUT') return null;
        const g = Object.assign({ st: 0, pc: 0 }, d); const [ni, no] = BL.pinCount(g);
        g.ins = (d.ins || []).slice(0, ni); while (g.ins.length < ni) g.ins.push(null);
        g.out = d.out && d.t === 'IN' ? d.out.slice() : new Array(no).fill(0);
        if (g.t === 'ROM') g.prog = L.rom || g.prog || CPU_PROG;
        C.comps.push(g); C.byId[g.id] = g;
      }
      if (!L.sandbox) { // io must match level
        for (const d of L.ins) { const g = C.comps.find(c => c.t === 'IN' && c.key === d.id); if (!g) return null; g.x = B.io[d.id].x; g.z = B.io[d.id].z; }
        for (const d of L.outs) { const g = C.comps.find(c => c.t === 'OUT' && c.key === d.id); if (!g) return null; g.x = B.io[d.id].x; g.z = B.io[d.id].z; }
      }
      if (!L.sandbox && !L.prog) { // an old save may hold parts this stage no longer offers
        const n = {}; C.comps = C.comps.filter(g => { if (g.t === 'IN' || g.t === 'OUT') return true; const p = L.pal.find(q => q.t === g.t); n[g.t] = (n[g.t] || 0) + 1; const ok = p && (p.max < 0 || n[g.t] <= p.max); if (!ok) delete C.byId[g.id]; return ok; });
      }
      for (const g of C.comps) g.ins = g.ins.map(s => s && C.byId[s.c] ? s : null);
      return C;
    } catch (e) { return null; }
  },

  // ---------- progress helpers
  solved(i) { return !!this.save.done[LEVELS[i].id]; },
  unlockedIdx() { let k = 0; while (k < LEVELS.length && this.solved(k)) k++; return Math.min(k, LEVELS.length - 1); },
  isOpen(i) { return true || i === 0 || this.solved(i - 1) || this.solved(i); },
  stars() { return Object.values(this.save.done).reduce((s, v) => s + v, 0); },
  known(t) { const u = this.unlockedIdx(); for (let i = 0; i <= u; i++) if (LEVELS[i].pal.some(p => p.t === t)) return true; return !!this.save.unl[t]; },

  // ---------- screens
  show(scr) {
    this.scr = scr;
    document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === scr));
    $('labels').style.display = scr === 'play' ? '' : 'none';
    $('dLabels').style.display = scr === 'home' ? '' : 'none';
    hideSel(); hideDial();
    requestAnimationFrame(() => this.layout());
  },
  layout() {
    R3.resize();
    if (this.scr === 'home') { const r = document.querySelector('#home .mid').getBoundingClientRect(); City.setRect({ x: r.left, y: r.top - 30, w: r.width, h: r.height + 60 }); }
    if (this.scr === 'play' && this.L) { Board.setRect(this.boardRect()); Board.fit(true); }
  },
  boardRect() {
    const r = $('boardArea').getBoundingClientRect(), tt = $('tt');
    let h = r.height;
    if (tt.classList.contains('on') && getComputedStyle(tt).position === 'absolute') h = Math.max(140, r.height - tt.offsetHeight - 6);
    const bt = $('btools'), tw = bt && bt.offsetWidth ? bt.offsetLeft + bt.offsetWidth + 34 : 0; // keep the tool column clear, plus room for the input labels that stick out left of the board
    return { x: r.left + tw, y: r.top, w: r.width - tw, h };
  },
  ttShow(on) {
    const tt = $('tt'); if (tt.classList.contains('on') === !!on) return;
    tt.classList.toggle('on', !!on);
    if (getComputedStyle(tt).position === 'absolute') Board.animRect(this.boardRect());
  },
  home() {
    if (this.L) this.saveCirc();
    this.L = null; Tutor.end(true);
    this.refreshHome(); this.show('home');
    City.update(LEVELS.map((L, i) => this.solved(i)), true);
    const pl = this.pendingLight || []; this.pendingLight = null;
    pl.forEach((p, n) => setTimeout(() => { City.flash(p.ch, p.k); SND.light(); }, 700 + n * 900));
  },
  refreshHome() {
    const done = LEVELS.filter((L, i) => this.solved(i)).length;
    $('hsDone').textContent = AR(done); $('hsTot').textContent = AR(LEVELS.length); $('hsStars').textContent = AR(this.stars());
    $('hsLit').textContent = AR(Math.round(done / LEVELS.length * 100)) + '٪';
    const u = this.unlockedIdx(), L = LEVELS[u];
    const all = done === LEVELS.length;
    $('bPlayT').textContent = done === 0 ? 'يلا نبني' : all ? 'المدينة مضوّية! العب أي مرحلة' : 'كمّل البنا';
    $('bPlayS').textContent = all ? 'اختار المرحلة اللي بدك ياها' : 'المرحلة ' + AR(u + 1) + ' — ' + L.n;
    // district labels
    const host = $('dLabels'); host.innerHTML = '';
    CHAPTERS.forEach((c, ci) => {
      const lv = CH_LEVELS[ci], dn = lv.filter(L => this.solved(L.i)).length, open = this.isOpen(lv[0].i);
      const el = document.createElement('button'); el.className = 'dlab' + (open ? '' : ' lock'); el.style.setProperty('--c', c.col);
      el.innerHTML = `<i class="dot"></i>${c.n} <small>${open ? AR(dn) + '/' + AR(lv.length) : '🔒'}</small>`;
      el.onclick = () => { SND.tap(); City.focus(ci); this.openLevels(ci); };
      host.appendChild(el); el._ci = ci;
    });
  },
  openLevels(ci) {
    if (ci == null) ci = LEVELS[this.unlockedIdx()].ch;
    const chips = $('lvChips'); chips.innerHTML = '';
    CHAPTERS.forEach((c, k) => {
      const open = this.isOpen(CH_LEVELS[k][0].i);
      const b = document.createElement('button'); b.className = 'chip' + (k === ci ? ' on' : '') + (open ? '' : ' lock'); b.style.setProperty('--c', c.col);
      b.innerHTML = c.ic + ' ' + c.n; b.onclick = () => { SND.tap(); this.openLevels(k); City.focus(k); }; chips.appendChild(b);
    });
    const c = CHAPTERS[ci], lv = CH_LEVELS[ci], dn = lv.filter(L => this.solved(L.i)).length, cur = this.unlockedIdx();
    let h = `<div class="chhead" style="--c:${c.col}"><div class="cic">${c.ic}</div><div style="flex:1"><h3>${c.n}</h3><p>${c.story}</p><div class="prog"><i style="width:${dn / lv.length * 100}%"></i></div></div></div><div class="lvgrid">`;
    lv.forEach(L => {
      const open = this.isOpen(L.i), st = this.save.done[L.id] || 0;
      h += `<button class="lv ${open ? '' : 'lock'} ${L.i === cur && !this.solved(L.i) ? 'cur' : ''}" style="--c:${c.col}" data-i="${L.i}"><span class="num">${String(L.i + 1).padStart(2, '0')}</span><span class="nm">${L.n}</span>${L.mystery ? '<span class="tg">🕵️</span>' : L.unlock ? '<span class="tg">🎁</span>' : ''}<span class="st">${open ? [1, 2, 3].map(k => `<i class="${st >= k ? 'f' : ''}">★</i>`).join('') : '🔒'}</span></button>`;
    });
    h += '</div>';
    $('lvBody').innerHTML = h;
    $('lvBody').querySelectorAll('.lv').forEach(b => b.onclick = () => { const i = +b.dataset.i; if (!this.isOpen(i)) { SND.bad(); UI.toast('خلّص المرحلة اللي قبلها 🔒'); return; } SND.tap(); UI.close('shLv'); this.play(i); });
    UI.open('shLv');
    setTimeout(() => { const ch = chips.querySelector('.on'); if (ch) ch.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }, 50);
  },

  // ---------- play
  play(i) {
    const L = i === 'lab' ? this.labLevel() : LEVELS[i];
    this.L = L; this.solShown = false; this.hist = []; this.revealed = new Set(); this.running = false; this.userEd = false; this.wonId = null; clearTimeout(this.autoT); this.autoT = 0; Nudge.reset();
    const ch = CHAPTERS[L.ch]; L.col = L.sandbox ? '#faaa41' : ch.col;
    document.documentElement.style.setProperty('--cc', L.col);
    this.B = L.sandbox ? { W: 24, H: 15, io: {}, lay: null } : BL.boardFor(L);
    if (L.prog) {
      this.C = BL.solCircuit(L); this.C.comps.forEach(g => g.lock = 1);
      const sv = this.save.circ[L.id]; this.prog = (sv && sv.prog && sv.prog.length === L.romLen ? sv.prog : L.rom).map(w => w.slice());
      this.C.comps.forEach(g => { if (g.t === 'ROM') g.prog = this.prog; });
    } else this.C = this.loadCirc(L, this.B) || (L.sandbox ? BL.newCircuit() : BL.makeLevelCircuit(L, this.B));
    if (!L.sandbox && !L.prog && BL.run(this.C, L).pass) this.C = BL.makeLevelCircuit(L, this.B); // a stage that was already solved opens empty, to be built again
    $('pTitle').textContent = L.n;
    $('pSub').innerHTML = L.sandbox ? 'كل اختراعاتك بمكان واحد' : `<b>${ch.n}</b> · المرحلة ${AR(L.i + 1)} من ${AR(LEVELS.length)}`;
    $('pGoalT').textContent = L.goal; $('pGi').textContent = L.sandbox ? '🧪' : (L.mystery ? '🕵️' : ch.ic);
    $('pGoal').querySelector('.gl').style.display = L.sandbox ? 'none' : '';
    $('verify').style.display = L.sandbox ? 'none' : '';
    $('pCnt').style.display = L.sandbox ? 'none' : '';
    $('pHint').style.display = L.sandbox ? 'none' : '';
    this.show('play');
    this.layout();
    Board.load(L, this.C, this.B);
    this.buildPalette();
    this.sim(false); Board.snap();
    this.buildTable(); this.updateLive();
    $('tt').classList.remove('on'); Board.setRect(this.boardRect()); Board.fit(true);
    if (L.sandbox) return;
    const first = !this.save.seen[L.id];
    // stage 1 is the hands-on lesson (place a gate, wire in, wire out), so it starts right away with no card in front of it
    if (L.i === 0) { Board.intro(); setTimeout(() => Tutor.maybeStart(L), 500); }
    else if (!this.solved(L.i) && L.unlock) setTimeout(() => this.lesson(true), 250);
    else Tutor.maybeStart(L);
    this.save.seen[L.id] = 1; this.persist();
  },
  labLevel() {
    const pal = [{ t: 'IN', max: -1 }, { t: 'CLK', max: -1 }, { t: 'DIAL', max: -1 }, { t: 'OUT', max: -1 }, { t: 'NUM', max: -1 }];
    INV_ORDER.forEach(t => { if (this.known(t)) pal.push({ t, max: -1 }); });
    LAB.pal = pal; LAB.ins = []; LAB.outs = []; return LAB;
  },
  lesson(start) {
    const L = this.L, ch = CHAPTERS[L.ch], ls = L.lesson || {};
    const c = UI.modal('mLesson', `<div class="kick" style="color:${ch.col}">${ch.ic} ${ch.n} · المرحلة ${AR(L.i + 1)}</div><h3>${ls.h || L.n}</h3><p>${ls.p || ''}</p><div class="widget" id="lw"></div>
      <div class="goal" style="margin:12px 0 0;--cc:${ch.col}"><span class="gi">🎯</span><span><b style="font-family:var(--head)">${L.n}:</b> ${L.goal}</span></div>
      ${L.par ? `<div class="wnote" style="margin-top:8px">⭐⭐⭐ لمن يحلّها بـ ${AR(L.par)} ${L.prog ? 'تعليمات' : L.par > 2 ? 'قطع' : 'قطعة'} أو أقل</div>` : ''}
      <div class="acts"><button class="btn cy" id="lGo">${start ? 'يلا نبني' : 'متابعة'}</button></div>`);
    Widget.mount(c.querySelector('#lw'), ls.w);
    c.querySelector('#lGo').onclick = () => { SND.tap(); UI.close('mLesson'); if (start) Board.intro(); Tutor.maybeStart(this.L); };
  },

  // ---------- palette
  buildPalette() {
    const pal = $('pal'); pal.innerHTML = '';
    const L = this.L;
    if (L.prog) { this.buildRom(); return; }
    if (!L.pal.length) { pal.innerHTML = '<div class="hintp">ما بدها بوابات، بس سلك واحد! اسحب من نقطة المفتاح لنقطة المصباح.</div>'; return; }
    const SBN = { IN: ['IN', 'مفتاح'], CLK: ['IN', 'ساعة'], DIAL: ['IN', 'عدد 4'], OUT: ['OUT', 'مصباح'], NUM: ['OUT', 'شاشة'] };
    L.pal.forEach(p => {
      const el = document.createElement('div'); el.className = 'pt'; el.dataset.t = p.t;
      const sb = SBN[p.t];
      el.innerHTML = partSVG(sb ? sb[0] : p.t) + `<span>${sb ? sb[1] : PNAME[p.t]}</span><i class="cn"></i>`;
      if (!L.sandbox && L.unlock !== p.t && this.isNewPart(p.t)) el.classList.add('new');
      pal.appendChild(el);
      el.addEventListener('pointerdown', e => palDown(e, p.t, el));
    });
    this.updPalCounts();
  },
  buildRom() {
    const pal = $('pal'); pal.innerHTML = '';
    this.prog.forEach((w, a) => {
      const el = document.createElement('button'); el.className = 'pt rom'; el.dataset.a = a;
      el.innerHTML = `<i class="cn">${AR(a)}</i><b class="op op${w[0]}">${OPN[w[0]]}</b><span class="mono rn">${w[0] === 2 ? '—' : w[1]}</span>`;
      el.onclick = () => { if (this.running) return; SND.tap(); showRomEd(a); };
      pal.appendChild(el);
    });
  },
  progChanged() { this.userEd = true; this.buildRom(); this.updateLive(); this.saveCirc(); BL.reset(this.C); this.sim(false); Board.snap(); },
  isNewPart(t) { const L = this.L; if (L.i === 0) return false; const prev = LEVELS.slice(0, L.i).some(q => q.pal.some(p => p.t === t)); return !prev; },
  updPalCounts() {
    const L = this.L, cnt = BL.countParts(this.C).n;
    $('pal').querySelectorAll('.pt').forEach(el => {
      const p = L.pal.find(q => q.t === el.dataset.t); if (!p) return;
      const used = cnt[p.t] || 0; const cn = el.querySelector('.cn');
      if (p.max >= 0) { cn.textContent = AR(p.max - used); el.classList.toggle('empty', used >= p.max); } else cn.textContent = '';
    });
  },

  // ---------- circuit edits
  snapshot() { if (this.L && this.L.prog) { this.hist.push(JSON.stringify(this.prog)); return; } this.hist.push(JSON.stringify(this.C.comps.map(g => ({ ...g })))); if (this.hist.length > 60) this.hist.shift(); },
  undo() {
    if (this.running) return; const s = this.hist.pop(); if (!s) { SND.bad(); return; }
    if (this.L.prog) { const pr = JSON.parse(s); pr.forEach((w, i) => this.prog[i] = w); SND.cut(); this.progChanged(); return; }
    const comps = JSON.parse(s); this.C.comps = comps; BL.relink(this.C);
    SND.cut(); this.changed();
  },
  free(t, x, z, ignoreId) {
    const [w, d] = BL.foot({ t, d: (t === 'IN' || t === 'OUT') ? 2 : undefined }), W = this.B.W, H = this.B.H, sb = this.L.sandbox;
    const minX = sb ? 0 : 2, maxX = sb ? W - w : W - 2 - w;
    if (x < minX || x > maxX || z < 0 || z > H - d) return false;
    for (const g of this.C.comps) { if (g.id === ignoreId) continue; const [w2, d2] = BL.foot(g); if (x < g.x + w2 && g.x < x + w && z < g.z + d2 && g.z < z + d) return false; }
    return true;
  },
  canAdd(t) { const p = this.L.pal.find(q => q.t === t); if (!p) return false; if (p.max < 0) return true; return (BL.countParts(this.C).n[t] || 0) < p.max; },
  addComp(t, x, z) {
    if (!this.canAdd(t)) { SND.bad(); UI.toast('خلصت هالقطعة بهالمرحلة'); return null; }
    this.snapshot();
    let g;
    const sb = { IN: { t: 'IN', w: 1 }, CLK: { t: 'IN', w: 1, clk: 1 }, DIAL: { t: 'IN', w: 4 }, OUT: { t: 'OUT', w: 1 }, NUM: { t: 'OUT', w: 4 } }[t];
    if (sb) {
      const n = this.C.comps.filter(c => c.t === sb.t).length + 1;
      g = BL.mk(this.C, sb.t, x, z, { w: sb.w, clk: sb.clk, key: (sb.t === 'IN' ? 'i' : 'o') + this.C.nid, lbl: (t === 'IN' ? 'مفتاح ' : t === 'CLK' ? 'ساعة ' : t === 'DIAL' ? 'عدد ' : t === 'OUT' ? 'مصباح ' : 'شاشة ') + AR(n) });
    } else g = BL.mk(this.C, t, x, z, t === 'ROM' ? { prog: this.L.rom || CPU_PROG } : null);
    this.save.st.gates++;
    SND.place(); vib(12); Board.burst(Board.pinW(g, 'out', 0).setY(0.3), PCOL[t] || '#faaa41', 14, 2);
    this.changed(); Tutor.ev('place', g);
    return g;
  },
  findSpot(t) {
    const fake = { t, d: (t === 'IN' || t === 'OUT' || /^(CLK|DIAL|NUM)$/.test(t)) ? 2 : undefined };
    const tt = /^(CLK|DIAL)$/.test(t) ? 'IN' : t === 'NUM' ? 'OUT' : t;
    const [w, d] = BL.foot({ t: tt }); const W = this.B.W, H = this.B.H;
    const cx = W / 2 - w / 2, cz = H / 2 - d / 2; let best = null, bd = 1e9;
    // a tapped part goes to the free spot nearest the middle that keeps a clear gap (room for wires) around every other part
    const roomy = (x, z, px, pz) => { if (!this.free(tt, x, z)) return false; for (const g of this.C.comps) { const [w2, d2] = BL.foot(g); if (x < g.x + w2 + px && g.x < x + w + px && z < g.z + d2 + pz && g.z < z + d + pz) return false; } return true; };
    for (const [px, pz] of [[2, 1], [1, 1], [1, 0], [0, 0]]) {
      for (let x = 0; x <= W - w; x++) for (let z = 0; z <= H - d; z++) { if (!roomy(x, z, px, pz)) continue; const dd = (x - cx) ** 2 * 0.6 + (z - cz) ** 2; if (dd < bd) { bd = dd; best = { x, z }; } }
      if (best) return best;
    }
    return best;
  },
  moveComp(g, x, z) { if (g.x === x && g.z === z) return false; if (!this.free(g.t, x, z, g.id)) return false; g.x = x; g.z = z; Board.sync(); return true; },
  delComp(id) {
    const g = this.C.byId[id]; if (!g || (g.fixed && !this.L.sandbox)) return;
    this.snapshot();
    this.C.comps = this.C.comps.filter(c => c.id !== id); delete this.C.byId[id];
    for (const c of this.C.comps) c.ins = c.ins.map(s => s && s.c === id ? null : s);
    SND.del(); vib(8); this.changed(); hideSel();
  },
  /* campaign stages cannot be lost: whatever cable the player pulls, it lands where it belongs.
     returns the pin the cable should go to, or null when there is nothing useful to connect yet */
  steer(src, o, dst, i) {
    const L = this.L; if (L.sandbox || L.prog) return { src, o, dst, i };
    const gate = this.C.comps.find(g => g.t !== 'IN' && g.t !== 'OUT'), out = this.C.comps.find(g => g.t === 'OUT');
    if (!gate) return null;
    if (!src) src = dst && dst.t === 'OUT' ? gate : this.C.comps.find(g => g.t === 'IN' && !gate.ins.some(s => s && s.c === g.id));
    if (!src) return null;
    if (src.t !== 'IN') return { src, o: 0, dst: out, i: 0 };
    if (gate.ins.some(s => s && s.c === src.id)) return null; // this one is already wired
    if (dst !== gate || i == null || gate.ins[i]) i = gate.ins.findIndex(s => !s);
    return i < 0 ? null : { src, o: 0, dst: gate, i };
  },
  wireTo(src, o, dst, i) {
    const r = this.steer(src, o, dst, i); if (!r) { SND.cut(); return false; }
    return this.connect(r.src, r.o, r.dst, r.i);
  },
  connect(src, o, dst, i) {
    if (BL.outWidth(src, o) !== BL.inWidth(dst, i)) { SND.bad(); UI.toast(BL.outWidth(src, o) > 1 ? 'هذا ناقل من 4 أسلاك — لا يدخل في سلك واحد. استخدم «المُفرِّق».' : 'هذا المدخل ناقل من 4 أسلاك — اجمع البتّات أولاً بـ«المُجمِّع».', 'bad', 3200); return false; }
    const cur = dst.ins[i]; if (cur && cur.c === src.id && cur.o === o) return false;
    this.snapshot(); dst.ins[i] = { c: src.id, o }; this.save.st.wires++;
    SND.zap(); vib(15); Board.spark(dst, 'in', i);
    this.changed(); Tutor.ev('connect', { src, dst }); return true;
  },
  disconnect(dst, i, quiet) { if (!dst.ins[i]) return; if (!quiet) this.snapshot(); dst.ins[i] = null; if (!quiet) { SND.cut(); this.changed(); } },
  setIn(g, v, anim) {
    if (g.out[0] === v) return;
    g.out[0] = v; v ? SND.on1() : SND.off0(); vib(6);
    this.sim(true); this.updateLive(); this.saveCirc(); Tutor.ev('toggle', g);
  },
  pulse(g) {
    if (this.pulsing) return; this.pulsing = true;
    SND.clock(); g.out[0] = 1; this.sim(true); this.updateLive();
    setTimeout(() => { g.out[0] = 0; this.sim(true); this.updateLive(); this.pulsing = false; Tutor.ev('toggle', g); }, 380);
  },
  sim(anim, step) {
    const ok = BL.step(this.C);
    if (!ok && !this.oscWarned) { this.oscWarned = true; UI.toast('⚠️ الدارة تتذبذب بلا توقّف — حلقة راجعة بلا ذاكرة مستقرة', 'bad', 3200); }
    if (ok) this.oscWarned = false;
    Board.sync();
    return anim ? Board.flow(step) : 0;
  },
  changed() { this.userEd = true; this.sim(true); this.updateLive(); this.updPalCounts(); this.saveCirc(); },

  // ---------- truth table
  ioState() { const io = BL.ioComps(this.C, this.L); return io; },
  buildTable() {
    const L = this.L, body = $('ttB');
    if (L.sandbox) { this.buildLabTable(); return; }
    if (L.prog) {
      $('ttH').textContent = 'تسلسل الأضواء'; $('ttS').textContent = 'ما يجب أن تُظهره المدينة بالترتيب';
      body.innerHTML = `<table class="tt"><tr><th></th>${L.target.map((_, i) => `<th>${AR(i + 1)}</th>`).join('')}</tr><tr><td class="stp" style="direction:rtl">المطلوب</td>${L.target.map(v => `<td class="o">${bitCell(v)}</td>`).join('')}</tr><tr id="pgGot"><td class="stp" style="direction:rtl">برنامجك</td>${L.target.map((_, i) => `<td class="g" data-i="${i}">${bitCell(null, 1, 'q')}</td>`).join('')}</tr></table><div class="ttnote">حين يصحّ برنامجك يشغّله المعالج وحده نبضة بعد نبضة.</div>`;
      $('ttDots').innerHTML = L.target.map(() => '<i></i>').join('');
      this.tRows = [];
      return;
    }
    const rows = BL.shownRows(L), T = BL.tests(L), seq = !!L.seq;
    this.tRows = rows.map(r => T.indexOf(r));
    const hidden = T.length > rows.length;
    $('ttH').textContent = seq ? 'خطوات الاختبار' : 'جدول الحقيقة';
    $('ttS').textContent = seq ? (L.pulse ? 'كل سطر = نبضة ساعة ⏱' : 'الأسطر بالترتيب، من الأعلى') : hidden ? `${AR(rows.length)} من ${AR(T.length)} حالة` : `${AR(rows.length)} حالات`;
    let h = '<table class="tt"><tr>' + (seq ? '<th>#</th>' : '') + L.ins.map(d => `<th>${d.k === 'clk' && L.pulse ? '⏱' : d.n}</th>`).join('') + '<th class="sep"></th>' + L.outs.map(d => `<th>${d.n}</th>`).join('') + '<th></th></tr>';
    rows.forEach((r, k) => {
      h += `<tr data-k="${k}">` + (seq ? `<td class="stp">${AR(k + 1)}</td>` : '') + r.in.map((v, j) => L.ins[j].k === 'clk' && L.pulse ? '<td><span class="b on">↑</span></td>' : `<td>${bitCell(v)}</td>`).join('') + '<td class="sep"></td>' + r.out.map((v, j) => `<td class="o" data-j="${j}">${bitCell(v)}</td>`).join('') + '<td class="mk"></td></tr>';
    });
    h += '</table>';
    if (hidden) h += `<div class="ttnote">تُختبر كل الحالات الـ${AR(T.length)} تلقائياً، وهذه عيّنة منها.</div>`;
    if (L.mystery) h += `<div class="ttnote">🕵️ جرّب تركيبات المفاتيح لتكشف الأسطر المخفية: الصندوق الغامض بجانب المصابيح يعرض جوابه.</div>`;
    body.innerHTML = h;
    body.querySelectorAll('tr[data-k]').forEach(tr => tr.onclick = () => this.tapRow(+tr.dataset.k));
    // dots
    $('ttDots').innerHTML = rows.slice(0, 16).map(() => '<i></i>').join('');
  },
  buildLabTable() {
    const ins = this.C.comps.filter(g => g.t === 'IN' && g.w === 1 && !g.clk), outs = this.C.comps.filter(g => g.t === 'OUT');
    $('ttH').textContent = 'جدول دارتك';
    if (!ins.length || !outs.length || ins.length > 5) { $('ttS').textContent = ''; $('ttB').innerHTML = `<div class="ttnote" style="padding:14px">${ins.length > 5 ? 'أكثر من 5 مفاتيح — الجدول كبير جداً.' : 'أضف مفاتيح ومصابيح ووصّلها، وسيُحسب جدول الحقيقة هنا تلقائياً.'}</div>`; $('ttDots').innerHTML = ''; return; }
    const N = 1 << ins.length; let h = '<table class="tt"><tr>' + ins.map(g => `<th>${g.lbl}</th>`).join('') + '<th class="sep"></th>' + outs.map(g => `<th>${g.lbl}</th>`).join('') + '</tr>';
    for (let n = 0; n < N; n++) {
      const C = BL.relink(BL.clone(this.C)); const iv = ins.map((g, j) => (n >> (ins.length - 1 - j)) & 1);
      ins.forEach((g, j) => C.byId[g.id].out[0] = iv[j]); BL.step(C);
      const cur = ins.every((g, j) => g.out[0] === iv[j]);
      h += `<tr class="${cur ? 'cur' : ''}" data-n="${n}">` + iv.map(v => `<td>${bitCell(v)}</td>`).join('') + '<td class="sep"></td>' + outs.map(g => `<td class="o">${bitCell(C.byId[g.id].v || 0)}</td>`).join('') + '</tr>';
    }
    $('ttB').innerHTML = h + '</table>'; $('ttS').textContent = AR(N) + ' حالات';
    $('ttB').querySelectorAll('tr[data-n]').forEach(tr => tr.onclick = () => { const n = +tr.dataset.n; ins.forEach((g, j) => g.out[0] = (n >> (ins.length - 1 - j)) & 1); SND.tap(); this.sim(true); this.updateLive(); });
    $('ttDots').innerHTML = '';
  },
  curRow() { // index in tRows of the row matching current inputs (combinational only)
    const L = this.L; if (L.seq) return -1;
    const io = this.ioState(); const v = io.ins.map(g => g ? g.out[0] : 0);
    const T = BL.tests(L); const ti = T.findIndex(r => r.in.every((x, j) => x === v[j]));
    return { ti, k: this.tRows.indexOf(ti), v };
  },
  updateLive() {
    const L = this.L; if (!L) return;
    const cnt = BL.countParts(this.C).tot;
    if (!L.sandbox) { const el = $('pCntV'); el.textContent = AR(cnt); el.className = cnt <= L.par ? 'ok' : 'ov'; $('pCntP').textContent = 'الأحسن ' + AR(L.par); }
    if (L.sandbox) { this.buildLabTable(); return; }
    if (L.prog) {
      const r = BL.runProg(this.C, L, this.prog); this.lastProg = r;
      const el = $('pCntV'); el.textContent = r.pass ? AR(r.used) : '—'; el.className = r.pass && r.used <= L.par ? 'ok' : 'ov'; $('pCntP').textContent = 'الأحسن ' + AR(L.par);
      let okN = 0;
      document.querySelectorAll('#pgGot td.g').forEach(td => { const i = +td.dataset.i, v = r.seq[i], good = v === L.target[i]; if (good) okN++; td.innerHTML = bitCell(v == null ? null : v, 1, v == null ? 'q' : good ? '' : 'got'); });
      $('ttDots').querySelectorAll('i').forEach((d, i) => d.className = r.seq[i] === L.target[i] ? 'ok' : r.seq[i] == null ? '' : 'no');
      $('ttBtnT').textContent = 'الأضواء'; $('ttBtnS').textContent = `${AR(okN)} من ${AR(L.target.length)} صحيحة`;
      this.autoCheck(r.pass);
      return;
    }
    const res = BL.run(this.C, L); this.lastRun = res; this.autoCheck(res.pass && !res.osc);
    const cr = this.curRow();
    if (L.mystery && cr.ti >= 0) this.revealed.add(cr.ti);
    const rows = $('ttB').querySelectorAll('tr[data-k]');
    let okN = 0;
    rows.forEach((tr, k) => {
      const ti = this.tRows[k], r = res.results[ti], T = BL.tests(L)[ti];
      const hide = L.mystery && !this.revealed.has(ti);
      tr.classList.toggle('ok', !hide && r.ok); tr.classList.toggle('no', !hide && !r.ok);
      tr.classList.toggle('cur', cr.k === k);
      tr.querySelector('.mk').textContent = hide ? '' : r.ok ? '●' : '○';
      tr.querySelectorAll('td.o').forEach(td => { const j = +td.dataset.j; td.innerHTML = hide ? bitCell(null, 1, 'q') : bitCell(T.out[j], 1, (!r.ok && r.got[j] !== T.out[j] && T.out[j] != null) ? 'got' : ''); });
      if (r.ok && !hide) okN++;
    });
    const dots = $('ttDots').querySelectorAll('i');
    dots.forEach((d, k) => { const ti = this.tRows[k], r = res.results[ti]; const hide = L.mystery && !this.revealed.has(ti); d.className = hide ? 'q' : r.ok ? 'ok' : ''; });
    const tot = this.tRows.length;
    $('ttBtnT').textContent = L.seq ? 'خطوات الاختبار' : 'جدول الحقيقة';
    $('ttBtnS').textContent = L.mystery && this.revealed.size < BL.tests(L).length ? `كشفت ${AR(this.revealed.size)} من ${AR(BL.tests(L).length)}` : `${AR(okN)} من ${AR(tot)} تعمل الآن`;
    // output labels good/bad for current row
    if (cr && cr.ti >= 0 && !(L.mystery && !this.revealed.has(cr.ti))) {
      const exp = BL.tests(L)[cr.ti].out; const io = this.ioState();
      L.outs.forEach((d, j) => { const g = io.outs[j]; Board.markOut(d.id, exp[j] == null ? null : ((g.v || 0) === exp[j] ? 'good' : 'bad')); });
    } else L.outs.forEach(d => Board.markOut(d.id, null));
  },
  /* no «تحقّق» button: the moment the circuit is right, run the animated check and win */
  autoCheck(pass) {
    const L = this.L; if (!pass || !this.userEd || L.sandbox || this.running || this.wonId === L.id || this.autoT) return;
    this.autoT = setTimeout(() => { this.autoT = 0; if (this.L !== L || this.running || this.wonId === L.id) return;
      const ok = L.prog ? BL.runProg(this.C, L, this.prog).pass : BL.run(this.C, L).pass; if (ok) this.verify(); }, 450);
  },
  tapRow(k) {
    if (this.running) return;
    const L = this.L; if (L.seq) { UI.toast('في الدارات ذات الذاكرة تُختبر الأسطر بالترتيب '); return; }
    const T = BL.tests(L), r = T[this.tRows[k]], io = this.ioState();
    r.in.forEach((v, j) => { if (io.ins[j]) io.ins[j].out[0] = v; });
    SND.tap(); this.sim(true); this.updateLive(); this.saveCirc();
  },

  // ---------- verify
  async verify() {
    if (this.running) return;
    const L = this.L; hideSel(); hideDial();
    if (L.prog) return this.verifyProg();
    this.running = true; this.save.st.verifs++;
    $('verify').disabled = true;
    this.ttShow(true);
    const T = BL.tests(L), io = this.ioState(), rowsEl = $('ttB').querySelectorAll('tr[data-k]');
    rowsEl.forEach(tr => tr.classList.remove('pass', 'fail', 'run'));
    const saved = io.ins.map(g => g.out[0]);
    const wait = ms => new Promise(r => setTimeout(r, ms));
    BL.reset(this.C); Board.snap();
    const clkI = L.ins.findIndex(d => d.k === 'clk');
    let fails = 0;
    const seqAll = !!L.seq; // sequential: every row in order
    const order = seqAll ? T.map((_, i) => i) : this.tRows;
    const fast = order.length > 8 ? 0.6 : 1;
    for (let n = 0; n < order.length; n++) {
      const ti = order[n], row = T[ti], k = this.tRows.indexOf(ti), tr = rowsEl[k];
      if (tr) { tr.classList.add('run'); tr.scrollIntoView({ block: 'nearest' }); }
      row.in.forEach((v, j) => { if (io.ins[j] && !(row.p && j === clkI)) io.ins[j].out[0] = v; });
      let t;
      if (row.p && clkI >= 0) {
        io.ins[clkI].out[0] = 0; t = this.sim(true, 0.05); await wait(t * 1000 + 60);
        io.ins[clkI].out[0] = 1; SND.clock(); t = this.sim(true, 0.06 * fast);
      } else t = this.sim(true, 0.07 * fast);
      await wait(Math.max(260 * fast, t * 1000 + 160 * fast));
      if (L.mystery) this.revealed.add(ti);
      const got = io.outs.map(g => g.v || 0), good = row.out.every((e, j) => e == null || e === got[j]);
      if (tr) { tr.classList.remove('run'); tr.classList.add(good ? 'pass' : 'fail'); }
      L.outs.forEach((d, j) => Board.markOut(d.id, row.out[j] == null ? null : (got[j] === row.out[j] ? 'good' : 'bad')));
      if (good) SND.rowOk(n % 8); else { SND.rowBad(); fails++; vib([30, 40, 30]); }
      if (!this.running) return;
    }
    const full = BL.run(this.C, L);
    await wait(300);
    this.running = false; $('verify').disabled = false;
    if (full.pass && !fails) { this.win(); return; }
    if (!seqAll) { io.ins.forEach((g, j) => g.out[0] = saved[j]); this.sim(true); }
    this.updateLive();
    const bad = full.osc ? 'الدارة تتذبذب — راجع الحلقات الراجعة' : (fails ? `${AR(order.length - fails)} من ${AR(order.length)} صحيحة — راجع الأسطر الحمراء` : `نجحت الأسطر المعروضة لكن فشلت ${AR(full.fails)} حالة أخرى من الحالات المخفية`);
    UI.toast('✗ ' + bad, 'bad', 3600);
    Tutor.ev('fail');
  },
  async verifyProg() {
    const L = this.L; this.running = true; this.save.st.verifs++; $('verify').disabled = true; this.ttShow(true);
    const wait = ms => new Promise(r => setTimeout(r, ms));
    BL.reset(this.C); this.C.comps.forEach(g => { if (g.t === 'ROM') g.prog = this.prog; }); this.sim(false); Board.snap();
    const io = this.ioState(), clk = io.ins[0], out = io.outs[0], pcG = this.C.comps.find(g => g.t === 'PC');
    const tds = document.querySelectorAll('#pgGot td.g'); tds.forEach(td => td.innerHTML = bitCell(null, 1, 'q'));
    const seq = [], used = new Set(); let last = 0, n = 0;
    while (seq.length < L.target.length && n < 90 && this.running) {
      const pc = pcG.st; used.add(pc);
      document.querySelectorAll('#pal .rom').forEach(el => el.classList.toggle('pcnow', +el.dataset.a === pc));
      const tile = document.querySelector('#pal .rom.pcnow'); if (tile) tile.scrollIntoView({ inline: 'center', block: 'nearest' });
      clk.out[0] = 0; this.sim(false); clk.out[0] = 1; SND.clock(); const t = this.sim(true, 0.035);
      await wait(Math.max(230, t * 1000 + 60));
      const v = out.v || 0;
      if (v !== last) { const i = seq.length; seq.push(v); const good = v === L.target[i]; if (tds[i]) tds[i].innerHTML = bitCell(v, 1, good ? '' : 'got'); good ? SND.rowOk(i % 8) : SND.rowBad(); if (!good) break; }
      last = v; n++;
    }
    document.querySelectorAll('#pal .rom').forEach(el => el.classList.remove('pcnow'));
    this.running = false; $('verify').disabled = false;
    const pass = seq.length >= L.target.length && L.target.every((t, i) => seq[i] === t);
    if (pass) { this.progUsed = used.size; this.win(); return; }
    this.updateLive();
    UI.toast(seq.length < L.target.length && seq.every((v, i) => v === L.target[i]) ? '✗ توقّفت الأضواء قبل أن يكتمل التسلسل — هل نسيت «أظهر» أو «اقفز»؟' : `✗ الضوء رقم ${AR(seq.length)} خطأ: أظهر ${AR(seq[seq.length - 1])} بدل ${AR(L.target[seq.length - 1])}`, 'bad', 4000);
  },
  win() {
    this.wonId = this.L.id; Nudge.hide();
    const L = this.L, cnt = L.prog ? (this.progUsed || BL.runProg(this.C, L, this.prog).used) : BL.countParts(this.C).tot;
    let st = cnt <= L.par ? 3 : cnt <= L.par + 2 ? 2 : 1;
    if (this.solShown) st = 1;
    const prev = this.save.done[L.id] || 0, firstWin = !prev;
    this.save.done[L.id] = Math.max(prev, st);
    this.save.best[L.id] = Math.min(this.save.best[L.id] || 99, cnt);
    if (L.unlock) this.save.unl[L.unlock] = 1;
    this.persist();
    Board.celebrate(); SND.win(); vib([20, 60, 20, 60, 40]);
    const k = CH_LEVELS[L.ch].indexOf(L);
    if (firstWin) (this.pendingLight = this.pendingLight || []).push({ ch: L.ch, k });
    Tutor.ev('win');
    setTimeout(() => this.result(st, cnt, firstWin), 1100);
  },
  result(st, cnt, firstWin) {
    if (Tutor.on) Tutor.end(); // the guide never sits on top of the win card
    const L = this.L, ch = CHAPTERS[L.ch], last = L.i === LEVELS.length - 1;
    const star = (i, on) => `<svg viewBox="0 0 50 50" class="${i === 1 ? 'mid' : ''}"><path d="M25 3l6.6 14 15.4 2-11.3 10.6 2.9 15.2L25 37.5 11.4 44.8l2.9-15.2L3 19l15.4-2z" fill="${on ? '#ffcf4a' : '#1f2b46'}" stroke="${on ? '#fff3cc' : '#2b3858'}" stroke-width="1.5" style="${on ? 'filter:drop-shadow(0 0 10px rgba(255,207,74,.8))' : ''}"/></svg>`;
    const chDone = CH_LEVELS[L.ch].every(q => this.solved(q.i));
    const lit = firstWin ? (chDone ? `🎆 اكتمل «${ch.n}»! الحيّ كله ضوّى.` : `🏙️ ضوّى مبنى جديد بـ«${ch.n}»`) : '';
    const inv = L.unlock && firstWin ? `<div class="inv">${partSVG(L.unlock)}<div><b>اختراع جديد: ${PNAME[L.unlock]} <span class="mono" style="font-size:12px;color:#a9a293">${L.unlock}</span></b><small>${PINFO[L.unlock]} صار قطعة جاهزة بصندوقك.</small></div></div>` : '';
    const c = UI.modal('mResult', `<div class="kick" style="justify-content:center">${ch.ic} ${ch.n}</div><h3 style="text-align:center">${last ? 'المعالج يعمل! المدينة مضاءة 🎉' : ['', 'نجحت!', 'أحسنت!', 'مذهل! دارة مثالية'][st]}</h3>
      <div class="stars">${[0, 1, 2].map(i => star(i, i < st)).join('')}</div>
      <div class="res-row"><span class="pill">${L.prog ? '📜 تعليماتك' : '🔧 قطعك'} <b>${AR(cnt)}</b></span><span class="pill">🏆 الأحسن <b>${AR(L.par)}</b></span>${this.solShown ? '<span class="pill">💡 بالحل</span>' : ''}</div>
      ${st < 3 && !this.solShown ? `<p style="text-align:center;font-size:13px;color:var(--mute)">جرّب حلاً بـ ${AR(L.par)} ${L.prog ? 'تعليمات' : L.par > 2 ? 'قطع' : 'قطعة'} لتاخد تلات نجوم.</p>` : ''}
      ${lit ? `<p style="text-align:center;margin-top:6px">${lit}</p>` : ''}${inv}
      <div class="acts"><button class="btn" id="rNext" style="background:linear-gradient(180deg,#5be37d,#22a447);color:#06200e;font-size:20px;min-height:56px;font-weight:800">التالي ◀</button></div>
      <button class="btn glass" id="rAgain" style="width:100%;margin-top:10px;min-height:46px;font-size:14px">${st < 3 ? 'أعد المحاولة للنجوم الثلاث' : 'العب المرحلة من جديد'}</button>`);
    const ss = c.querySelectorAll('.stars svg'); ss.forEach((s, i) => setTimeout(() => { s.classList.add('in'); if (i < st) SND.star(i); }, 250 + i * 260));
    if (inv) setTimeout(() => SND.unlockS(), 1100);
    const nx = c.querySelector('#rNext');
    // user rule: one big green «التالي»: next stage, or after the last stage out to the map / next game (never the stage list)
    nx.onclick = () => { SND.tap(); UI.close('mResult'); if (!last) return this.play(L.i + 1); const a = document.getElementById('toNizal'); if (a) a.click(); else this.home(); };
    c.querySelector('#rAgain').onclick = () => { SND.tap(); UI.close('mResult'); this.wonId = null; this.clearBoard(true); };
  },
  clearBoard(quiet) {
    this.snapshot();
    if (this.L.prog) { this.L.rom.forEach((w, i) => this.prog[i] = w.slice()); this.solShown = false; if (!quiet) SND.del(); this.progChanged(); return; }
    this.C.comps = this.C.comps.filter(g => g.t === 'IN' || g.t === 'OUT'); BL.relink(this.C);
    this.C.comps.forEach(g => g.ins.fill(null)); this.solShown = false;
    if (!quiet) SND.del(); this.changed(); Board.snap();
  },
  clearWires() { // remove every wire at once, keep the pieces where they are
    this.snapshot();
    if (this.L.prog) { this.clearBoard(); return; }
    this.C.comps.forEach(g => g.ins.fill(null)); BL.relink(this.C); this.solShown = false;
    SND.del(); this.changed(); Board.snap();
  },
  hint() {
    const L = this.L; SND.tap(); this.save.st.hints++;
    const c = UI.modal('mGen', `<div class="kick">💡 تلميح</div><h3>${L.n}</h3><p>${L.hint}</p>
      <div class="acts two"><button class="btn glass" id="hSol">فرجيني الحل</button><button class="btn cy" id="hOk">بدي جرّب</button></div>
      <p style="font-size:12px;color:var(--mute);margin-top:8px;text-align:center">«فرجيني الحل» بيحط الدارة كاملة، والمرحلة بتنحسب بنجمة وحدة.</p>`);
    c.querySelector('#hOk').onclick = () => { SND.tap(); UI.close('mGen'); };
    c.querySelector('#hSol').onclick = () => { SND.tap(); UI.close('mGen'); this.showSolution(); };
  },
  showSolution() {
    this.snapshot();
    if (this.L.prog) { this.L.progSol.forEach((w, i) => this.prog[i] = w.slice()); this.solShown = true; SND.whoosh(); this.progChanged(); UI.toast('هذا برنامج الحل — اقرأه تعليمة تعليمة', 'good', 3600); return; } BL.placeSolution(this.C, this.L, this.B); this.solShown = true;
    this.C.comps.forEach(g => { if (g.t === 'ROM') g.prog = this.L.rom; });
    SND.whoosh(); this.changed(); UI.toast('هي دارة الحل، تتبّع الأسلاك وافهمها', 'good', 3600);
  },
  menu() {
    SND.tap();
    const L = this.L;
    const c = UI.modal('mGen', `<div class="kick">☰ ${L.n}</div><h3>القائمة</h3>
      ${L.sandbox ? '' : '<button class="opt" id="mLes"><span class="oi">📘</span><span><b>الدرس</b><small>اقرأ الشرح وجرّب الأداة التفاعلية</small></span></button>'}
      <button class="opt" id="mUndo"><span class="oi">↶</span><span><b>تراجع</b><small>رجّع آخر خطوة</small></span></button>
      <button class="opt" id="mClr"><span class="oi">🧹</span><span><b>امسح اللوحة</b><small>بيحذف كل القطع والأسلاك</small></span></button>
      <button class="opt" id="mHow"><span class="oi">❓</span><span><b>كيف بلعب؟</b><small>شرح بالصور</small></span></button>
      <button class="opt" id="mCity"><span class="oi">🏙️</span><span><b>عالمدينة</b><small>شغلك بينحفظ لحاله</small></span></button>
      <div class="acts"><button class="btn glass" id="mX">إغلاق</button></div>`);
    const on = (id, f) => { const b = c.querySelector('#' + id); if (b) b.onclick = () => { SND.tap(); UI.close('mGen'); f(); }; };
    on('mLes', () => this.lesson(false)); on('mUndo', () => this.undo()); on('mClr', () => this.clearBoard()); on('mHow', () => openGuide()); on('mCity', () => this.home()); on('mX', () => { });
  }
};
const CPU_PROG = [[0, 1], [2, 0], [1, 2], [2, 0], [1, 4], [2, 0], [1, 8], [2, 0], [3, 0]];

// ---------- selection & dial
let selComp = null, selW = null;
function showSel(g) { selComp = g; selW = null; Board.select(g.id); Board.selectWire(null); const b = $('selbar'); b.classList.remove('hide'); $('selNm').textContent = g.t === 'IN' || g.t === 'OUT' ? (g.lbl || '') : PNAME[g.t]; $('selInfo').style.display = (g.t === 'IN' || g.t === 'OUT') ? 'none' : ''; }
function showSelWire(w) { selComp = null; selW = w; Board.select(null); Board.selectWire(w.key); const b = $('selbar'); b.classList.remove('hide'); $('selNm').textContent = 'سلك'; $('selInfo').style.display = 'none'; }
function hideSel() { selComp = null; selW = null; $('selbar').classList.add('hide'); if (Board.select) { Board.select(null); Board.selectWire(null); } }
function posSel() {
  if (!selComp && !selW) return;
  let p = null;
  if (selComp) { if (!Game.C.byId[selComp.id]) { hideSel(); return; } p = Board.compScreen(selComp); }
  else p = Board.wireMid(selW.key);
  if (!p) { hideSel(); return; }
  const b = $('selbar'); b.style.left = Math.max(80, Math.min(innerWidth - 80, p.x)) + 'px'; b.style.top = Math.max(60, p.y - 14) + 'px';
}
$('selDel').onclick = () => { if (selComp) Game.delComp(selComp.id); else if (selW) { const d = Game.C.byId[selW.dst]; if (d) Game.disconnect(d, selW.i); hideSel(); } };
$('selInfo').onclick = () => { if (!selComp) return; SND.tap(); UI.toast(PNAME[selComp.t] + ': ' + PINFO[selComp.t], '', 3600); };
const OPN = ['حمّل', 'أضف', 'أظهر', 'اقفز'];
function showRomEd(a) {
  dialFor = null; const pop = $('dialPop'); pop.classList.remove('hide');
  const w = Game.prog[a];
  $('dialH').innerHTML = 'الخانة ' + AR(a) + ' — اختر التعليمة ثم الرقم';
  $('dialG').innerHTML = OPN.map((n, k) => `<button class="opb ${w[0] === k ? 'on' : ''}" data-op="${k}" style="grid-column:span 1;font-family:var(--head);font-size:14px">${n}</button>`).join('') + Array.from({ length: 16 }, (_, k) => `<button class="${w[1] === k && w[0] !== 2 ? 'on' : ''}" data-v="${k}" ${w[0] === 2 ? 'disabled style="opacity:.3"' : ''}>${k}</button>`).join('');
  $('dialB').textContent = w[0] === 2 ? 'أظهر: تنقل المجمّع إلى أضواء المدينة (لا تحتاج رقماً)' : w[0] === 3 ? 'اقفز إلى الخانة رقم ن' : w[0] === 1 ? 'أضف ن إلى المجمّع (15 = اطرح 1)' : 'ضع الرقم ن في المجمّع';
  $('dialG').querySelectorAll('button').forEach(b => b.onclick = () => {
    Game.snapshot();
    if (b.dataset.op != null) Game.prog[a][0] = +b.dataset.op; else Game.prog[a][1] = +b.dataset.v;
    SND.on1(); Game.progChanged(); showRomEd(a);
  });
  const el = document.querySelector(`#pal .rom[data-a="${a}"]`); const r = el ? el.getBoundingClientRect() : { left: innerWidth / 2, top: innerHeight - 100, width: 0 };
  pop.style.left = Math.max(130, Math.min(innerWidth - 130, r.left + r.width / 2)) + 'px'; pop.style.top = (r.top - 8) + 'px';
  document.querySelectorAll('#pal .rom').forEach(e => e.classList.toggle('edit', +e.dataset.a === a));
}
let dialFor = null;
function showDial(g) {
  dialFor = g; const pop = $('dialPop'); pop.classList.remove('hide');
  $('dialH').textContent = 'اختار العدد (0–15)';
  $('dialG').innerHTML = Array.from({ length: 16 }, (_, k) => `<button class="${g.out[0] === k ? 'on' : ''}" data-v="${k}">${k}</button>`).join('');
  $('dialB').textContent = g.out[0].toString(2).padStart(4, '0').split('').join(' ');
  $('dialG').querySelectorAll('button').forEach(b => b.onclick = () => { const v = +b.dataset.v; dialFor.out[0] = v; SND.on1(); Game.sim(true); Game.updateLive(); Game.saveCirc(); showDial(dialFor); });
  const p = Board.compScreen(g); pop.style.left = Math.max(130, Math.min(innerWidth - 130, p.x)) + 'px'; pop.style.top = Math.max(250, p.y) + 'px';
}
function hideDial() { dialFor = null; $('dialPop').classList.add('hide'); document.querySelectorAll('#pal .rom.edit').forEach(e => e.classList.remove('edit')); }

// ---------- pointer input on the board
const ptrs = new Map(); let mode = null, md = null;
const touchR = e => e.pointerType === 'touch' ? 28 : 16;
const cv = document.getElementById('gl');
cv.addEventListener('pointerdown', e => {
  SND.unlock();
  if (Game.scr === 'home') { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); mode = 'cityDrag'; md = { x: e.clientX, moved: 0 }; City.setDragging(true); cv.setPointerCapture(e.pointerId); return; }
  if (Game.scr !== 'play' || Game.running || UI.anyOpen()) return;
  cv.setPointerCapture(e.pointerId);
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; Board.tempWire(null); Board.hover(null); mode = 'pinch'; md = { d: Math.hypot(a.x - b.x, a.y - b.y), mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 }; return; }
  if (ptrs.size > 2) return;
  hideDial();
  const x = e.clientX, y = e.clientY, R = touchR(e);
  let pin = Board.pickPin(x, y, R);
  const comp = Board.pickComp(x, y);
  if (pin && comp) {
    const pd2 = Math.hypot(pin.s.x - x, pin.s.y - y), movable = !(comp.fixed && !Game.L.sandbox) && !comp.lock;
    if (pin.g.id !== comp.id ? pd2 > 10 : (movable && pd2 > 13)) pin = null;
  }
  // prefer comp body over pin only when the pin is far and comp is hit
  if (Game.L.prog) { if (comp && comp.t === 'IN') { mode = 'press'; md = { g: comp, x, y, ox: 0, oz: 0, moved: false }; } else { mode = 'pan'; md = { x, y, lx: x, ly: y, moved: false }; } return; }
  if (pin) {
    hideSel();
    if (pin.side === 'out') { mode = 'wire'; md = { from: { g: pin.g, side: 'out', i: pin.i }, x, y }; }
    else {
      const s = pin.g.ins[pin.i];
      if (s && !Game.L.sandbox) { if (pin.g.t === 'OUT') { mode = 'pan'; md = { x, y, lx: x, ly: y, moved: false }; return; } mode = 'wire'; md = { from: { g: pin.g, side: 'out', i: 0 }, x, y, tap: pin.g }; }
      else if (s) { const src = Game.C.byId[s.c]; Game.snapshot(); Game.disconnect(pin.g, pin.i, true); Game.sim(false); Board.sync(); mode = 'wire'; md = { from: { g: src, side: 'out', i: s.o }, x, y, detached: true }; }
      else { mode = 'wire'; md = { from: { g: pin.g, side: 'in', i: pin.i }, x, y }; }
    }
    SND.pick();
    return;
  }
  if (comp) {
    // parts never move once placed: a finger that starts on a part always pulls a cable out of it
    mode = 'press'; md = { g: comp, x, y, moved: false };
    return;
  }
  mode = 'pan'; md = { x, y, lx: x, ly: y, moved: false };
});
cv.addEventListener('pointermove', e => {
  if (!ptrs.has(e.pointerId)) {
    if (Game.scr === 'play' && !mode && e.pointerType === 'mouse') { const p = Board.pickPin(e.clientX, e.clientY, 14); Board.hover(p); cv.style.cursor = p || Board.pickComp(e.clientX, e.clientY) ? 'crosshair' : 'default'; }
    return;
  }
  const pt = ptrs.get(e.pointerId); const px = pt.x, py = pt.y; pt.x = e.clientX; pt.y = e.clientY;
  const x = e.clientX, y = e.clientY;
  if (mode === 'cityDrag') { City.drag(x - md.x); md.moved += Math.abs(x - md.x); md.x = x; return; }
  if (mode === 'pinch' && ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    Board.zoom(d / md.d, mx, my); Board.pan(md.mx, md.my, mx, my); md.d = d; md.mx = mx; md.my = my; return;
  }
  if (mode === 'press') {
    if (!md.moved && Math.hypot(x - md.x, y - md.y) > 7) {
      const g = md.g, out = g.t !== 'OUT' && BL.pinCount(g)[1] > 0; hideSel(); SND.pick();
      mode = 'wire'; md = { from: { g, side: out ? 'out' : 'in', i: 0 }, x: md.x, y: md.y, moved: true };
    } else return;
  }
  if (mode === 'wire') {
    const R = touchR(e) * 1.7, f = md.from;
    if (Math.hypot(x - md.x, y - md.y) < 7 && !md.moved) return;
    const snap = bodySnap(x, y, f) || Board.pickPin(x, y, R, (g, side, i) => side !== f.side && g.id !== f.g.id);
    const bp = Board.boardPt(x, y, 0.24);
    Board.tempWire(f, bp ? V3(bp.wx, 0.24, bp.wz) : Board.pinW(f.g, f.side, f.i), snap);
    Board.hover(snap); md.snap = snap; md.moved = true; return;
  }
  if (mode === 'pan') { if (Math.hypot(x - md.x, y - md.y) > 6) md.moved = true; if (md.moved && e.pointerType === 'mouse') Board.pan(px, py, x, y); } // touch: one finger never moves the board, two fingers pan/zoom
});
function bodySnap(x, y, f) {
  const g = Board.pickComp(x, y, 0.55); if (!g || g.id === f.g.id) return null;
  const [ni, no] = BL.pinCount(g);
  if (f.side === 'out') {
    if (!ni) return null; let best = null, bd = 1e12;
    for (let i = 0; i < ni; i++) { const s = Board.pinScreen(g, 'in', i); const dd = (s.x - x) ** 2 + (s.y - y) ** 2 + (g.ins[i] ? 1e8 : 0); if (dd < bd) { bd = dd; best = { g, side: 'in', i, s }; } }
    return best;
  }
  if (!no) return null; return { g, side: 'out', i: 0, s: Board.pinScreen(g, 'out', 0) };
}
function endPtr(e) {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  const x = e.clientX, y = e.clientY;
  if (mode === 'cityDrag') { City.setDragging(false); mode = null; return; }
  if (mode === 'pinch') { if (ptrs.size === 0) mode = null; return; }
  if (ptrs.size) return;
  if (mode === 'wire') {
    Board.tempWire(null); Board.hover(null);
    const f = md.from, s = md.snap;
    if (s) {
      if (f.side === 'out') Game.wireTo(f.g, f.i, s.g, s.i); else Game.wireTo(s.g, s.i, f.g, f.i);
    } else if (md.moved && !Game.L.sandbox && looseDrop(f, x, y)) { /* a cable let go in the air still finds its place */ }
    else if (md.tap && !md.moved) { SND.tap(); if (selComp && selComp.id === md.tap.id) hideSel(); else showSel(md.tap); }
    else if (md.detached) { SND.cut(); Game.changed(); }
    else if (!md.moved && f.side === 'out' && f.g.t === 'IN') { tapIn(f.g); }
    else if (md.moved) SND.cut();
    else if (!md.moved && f.side === 'in') { /* tap empty input pin */ }
  } else if (mode === 'press') {
    const g = md.g;
    if (!md.moved) {
      if (g.t === 'IN') { tapIn(g); if (Game.L.sandbox) showSel(g); }
      else if (g.t === 'OUT' && !Game.L.sandbox) { /* nothing */ }
      else if (g.lock) { SND.tap(); }
      else { SND.tap(); if (selComp && selComp.id === g.id) hideSel(); else showSel(g); }
    }
  } else if (mode === 'pan') {
    if (!md.moved) {
      const w = Board.pickWire(x, y, e.pointerType === 'touch' ? 16 : 9);
      if (w) { SND.tap(); showSelWire(w); } else hideSel();
    }
  }
  mode = null; md = null;
}
// stage 1 teaches aiming, so the cable must get past half the way; after that any drop connects
function looseDrop(f, x, y) {
  const r = f.side === 'out' ? Game.steer(f.g, f.i, null, null) : Game.steer(null, 0, f.g, f.i); if (!r) return false;
  const a = Board.pinScreen(f.g, f.side, f.i), b = f.side === 'out' ? Board.pinScreen(r.dst, 'in', r.i) : Board.pinScreen(r.src, 'out', 0);
  if (Math.hypot(x - a.x, y - a.y) < 24) return false;
  if (Game.L.i === 0 && Math.hypot(x - b.x, y - b.y) > Math.hypot(a.x - b.x, a.y - b.y) * .5) return false;
  return Game.connect(r.src, r.o, r.dst, r.i);
}
function tapIn(g) {
  if (g.w > 1) { SND.tap(); showDial(g); return; }
  const L = Game.L; const def = L.ins.find(d => d.id === g.key) || {};
  if ((def.k === 'clk' && (L.pulse || L.prog)) || (g.clk && L.sandbox)) Game.pulse(g); else Game.setIn(g, g.out[0] ^ 1);
}
cv.addEventListener('pointerup', endPtr); cv.addEventListener('pointercancel', endPtr);
cv.addEventListener('wheel', e => { if (Game.scr !== 'play') return; e.preventDefault(); Board.zoom(Math.exp(-e.deltaY * 0.0012), e.clientX, e.clientY); }, { passive: false });

// ---------- palette drag
let pd = null;
const ghostEl = $('ghost');
function palDown(e, t, el) {
  if (Game.running) return;
  e.preventDefault(); SND.unlock();
  hideSel(); hideDial();
  pd = { t, x0: e.clientX, y0: e.clientY, moved: false, el, id: e.pointerId, scrollX: $('pal').scrollLeft };
  el.setPointerCapture(e.pointerId);
}
function palTT(t) { return /^(CLK|DIAL)$/.test(t) ? 'IN' : t === 'NUM' ? 'OUT' : t; }
window.addEventListener('pointermove', e => {
  if (!pd || e.pointerId !== pd.id) return;
  const dx = e.clientX - pd.x0, dy = e.clientY - pd.y0;
  if (!pd.moved) {
    const pal = $('pal'), canX = pal.scrollWidth > pal.clientWidth + 2;
    if (pd.scroll) { pal.scrollLeft = pd.scrollX - dx; return; }
    if (Math.hypot(dx, dy) < 8) return;
    if (canX && Math.abs(dx) > Math.abs(dy) * 1.5) { pd.scroll = true; pal.scrollLeft = pd.scrollX - dx; return; }
    pd.moved = true; ghostEl.innerHTML = partSVG(palTT(pd.t)).replace(/^<svg[^>]*>|<\/svg>$/g, ''); ghostEl.classList.remove('hide'); SND.pick();
  }
  const r = $('boardArea').getBoundingClientRect(), sr = $('pal').closest('.side').getBoundingClientRect();
  const inSide = e.clientX > sr.left && e.clientX < sr.right && e.clientY > sr.top && e.clientY < sr.bottom;
  const over = !inSide && e.clientY < r.bottom - 4 && e.clientY > r.top && e.clientX > r.left && e.clientX < r.right;
  ghostEl.style.left = e.clientX + 'px'; ghostEl.style.top = e.clientY + 'px';
  ghostEl.classList.toggle('gone', over);
  if (over) {
    const tt = palTT(pd.t), [w, d] = BL.foot({ t: tt });
    const p = Board.boardPt(e.clientX, e.clientY - 30, 0.2);
    if (p) { const s = nearFree(tt, Math.round(p.x - w / 2), Math.round(p.z - d / 2)); pd.ok = !!s && Game.canAdd(pd.t); if (s) { pd.gx = s.x; pd.gz = s.z; Board.ghost(tt, pd.gx, pd.gz, pd.ok); } else Board.ghost(null); pd.over = true; }
  } else { Board.ghost(null); pd.over = false; }
});
// the nearest free cell to where the finger is (a drop on a busy spot slides to the closest empty one)
function nearFree(tt, gx, gz) {
  for (let r = 0; r <= 4; r++) { let best = null, bd = 1e9;
    for (let dx = -r; dx <= r; dx++) for (let dz = -r; dz <= r; dz++) { if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue; if (Game.free(tt, gx + dx, gz + dz)) { const dd = dx * dx + dz * dz; if (dd < bd) { bd = dd; best = { x: gx + dx, z: gz + dz }; } } }
    if (best) return best; }
  return null;
}
function palUp(e) {
  if (!pd || e.pointerId !== pd.id) return;
  const t = pd.t;
  Board.ghost(null); ghostEl.classList.add('hide'); ghostEl.classList.remove('gone');
  if (!pd.moved) {
    if (!pd.scroll && Math.hypot(e.clientX - pd.x0, e.clientY - pd.y0) < 10) {
      const s = Game.findSpot(t); if (s) Game.addComp(t, s.x, s.z); else { SND.bad(); UI.toast('ما في مكان فاضي عاللوحة'); }
    }
  } else if (pd.over && pd.ok) { Game.addComp(t, pd.gx, pd.gz); }
  else if (pd.over) { SND.bad(); UI.toast(Game.canAdd(t) ? 'المكان مشغول، اختار مكان فاضي' : 'خلصت هالقطعة'); }
  pd = null;
}
window.addEventListener('pointerup', palUp); window.addEventListener('pointercancel', palUp);

// ---------- buttons
$('bPlay').onclick = () => { SND.unlock(); SND.tap(); const done = LEVELS.every((L, i) => Game.solved(i)); if (done) Game.openLevels(0); else Game.play(Game.unlockedIdx()); };
$('bLevels').onclick = () => { SND.tap(); Game.openLevels(); };
$('bLab').onclick = () => { SND.tap(); Game.play('lab'); };
$('bBook').onclick = () => { SND.tap(); openBook(); };
$('bHow').onclick = () => { SND.tap(); openGuide(); };
$('bSet').onclick = () => { SND.tap(); openSet(); };
$('bStats').onclick = () => { SND.tap(); openStats(); };
$('pBack').onclick = () => { SND.tap(); Game.home(); };
$('pHint').onclick = () => Game.hint();
$('pMenu').onclick = () => Game.menu();
function goalVis(show) { $('play').classList.toggle('nogoal', !show); LS.set('goalHide', !show); const g = $('bGoal'); if (g) g.classList.toggle('hide', show); setTimeout(() => window.dispatchEvent(new Event('resize')), 30); }
$('pGoalX').onclick = e => { e.stopPropagation(); SND.tap(); goalVis(false); };
$('pGoal').onclick = () => { if (Game.L && !Game.L.sandbox) { SND.tap(); Game.lesson(false); } };
$('verify').onclick = () => { SND.unlock(); Game.verify(); };
$('ttBtn').onclick = () => { SND.tap(); Game.ttShow(!$('tt').classList.contains('on')); };
$('ttX').onclick = () => { SND.tap(); Game.ttShow(false); };
// floating board tools
(function () {
  const box = document.createElement('div'); box.className = 'pe'; box.id = 'btools';
  box.style.cssText = 'position:absolute;top:8px;left:calc(10px + var(--safe-l));display:flex;flex-direction:column;gap:8px;z-index:2';
  box.innerHTML = `<button class="ibtn" id="bUndo" aria-label="تراجع"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/></svg></button><button class="ibtn dang" id="bClr" aria-label="امسح الكل"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/></svg></button><button class="ibtn" id="bFit" aria-label="إعادة العرض"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button><button class="ibtn hide" id="bGoal" aria-label="أظهر الهدف">🎯</button>`;
  $('boardArea').appendChild(box);
  $('bUndo').onclick = () => Game.undo();
  $('bFit').onclick = () => { SND.tap(); Board.resetView(); };
  $('bClr').onclick = () => { if (!Game.L) return; Game.clearBoard(); };
  $('bGoal').onclick = () => { SND.tap(); goalVis(true); };
  if (LS.get('goalHide', false)) goalVis(false);
})();

// ---------- sheets: notebook, settings, stats, guide
function openBook(sel) {
  const items = INV_ORDER.filter(t => BL.P[t]);
  const known = items.filter(t => Game.known(t));
  let h = `<p style="font-size:13px;color:var(--mute);margin-bottom:12px">كل بوابة واختراع تكتشفه يُسجَّل هنا. اكتشفت ${AR(known.length)} من ${AR(items.length)}.</p><div class="nbgrid">`;
  items.forEach(t => { const k = Game.known(t); h += `<button class="nb ${k ? '' : 'lock'}" data-t="${t}">${partSVG(t)}<b>${k ? PNAME[t] : '؟؟؟'}</b><small>${k ? t : '🔒'}</small></button>`; });
  h += '</div><div id="nbDet"></div>';
  $('bookBody').innerHTML = h;
  const det = t => {
    const p = BL.P[t]; let s = `<div class="nbdet"><h4>${PNAME[t]} <span class="mono">${t}</span></h4><p>${PINFO[t]}</p>`;
    if (p.gate) s += '<div class="widget" id="nbW"></div>';
    else s += `<p style="font-size:12.5px;color:var(--mute)">المداخل: <span class="mono">${p.ins.map(x => x[0] + (x[1] > 1 ? '[4]' : '')).join(' ')}</span> · المخارج: <span class="mono">${p.outs.map(x => x[0] + (x[1] > 1 ? '[4]' : '')).join(' ')}</span></p>`;
    s += '</div>';
    $('nbDet').innerHTML = s; if (p.gate) Widget.mount($('nbW'), { t: 'gate', g: t });
    $('nbDet').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
  $('bookBody').querySelectorAll('.nb').forEach(b => b.onclick = () => { const t = b.dataset.t; if (!Game.known(t)) { SND.bad(); UI.toast('لسا ما اكتشفت هالاختراع'); return; } SND.tap(); det(t); });
  UI.open('shBook');
  if (sel) det(sel);
}
function openSet() {
  const upd = () => { $('tSnd').classList.toggle('on', Game.set.snd); $('tVib').classList.toggle('on', Game.set.vib); $('tPerf').classList.toggle('on', Game.set.perf); };
  upd(); UI.open('shSet');
  $('oSnd').onclick = () => { Game.set.snd = !Game.set.snd; SND.on = Game.set.snd; LS.set('set', Game.set); upd(); SND.tap(); };
  $('oVib').onclick = () => { Game.set.vib = !Game.set.vib; LS.set('set', Game.set); upd(); vib(20); };
  $('oPerf').onclick = () => { Game.set.perf = !Game.set.perf; LS.set('set', Game.set); R3.setPerf(Game.set.perf); upd(); SND.tap(); };
  $('oTut').onclick = () => { LS.set('tut', 0); UI.close('shSet'); SND.tap(); Game.play(0); };
  $('oReset').onclick = () => {
    const c = UI.modal('mGen', `<h3>بدك تمسح كل تقدّمك؟</h3><p>المدينة بترجع مطفية وبينحذفوا كل الدارات.</p><div class="acts two"><button class="btn glass" id="rsN">لا</button><button class="btn pk" id="rsY">امسح</button></div>`);
    c.querySelector('#rsN').onclick = () => UI.close('mGen');
    c.querySelector('#rsY').onclick = () => { Game.save = { done: {}, best: {}, circ: {}, seen: {}, unl: {}, st: { gates: 0, wires: 0, time: 0, verifs: 0, hints: 0 } }; Game.persist(); LS.set('tut', 0); LS.set('lab', null); UI.close('mGen'); UI.close('shSet'); Game.home(); City.update(LEVELS.map(() => false), false); UI.toast('بدأت من جديد'); };
  };
}
function openStats() {
  const s = Game.save.st, done = LEVELS.filter((L, i) => Game.solved(i)).length;
  const three = Object.values(Game.save.done).filter(v => v === 3).length;
  const inv = INV_ORDER.filter(t => BL.P[t] && Game.known(t)).length;
  $('statsBody').innerHTML = `<div class="sgrid">
    <div class="sbox"><b>${AR(done)}/${AR(LEVELS.length)}</b><small>مراحل محلولة</small></div><div class="sbox"><b>${AR(Game.stars())}</b><small>نجوم</small></div>
    <div class="sbox"><b>${AR(three)}</b><small>دارات مثالية ⭐⭐⭐</small></div><div class="sbox"><b>${AR(inv)}</b><small>اختراعات مكتشفة</small></div>
    <div class="sbox"><b>${AR(s.gates)}</b><small>قطع وضعتها</small></div><div class="sbox"><b>${AR(s.wires)}</b><small>أسلاك وصلتها</small></div>
    <div class="sbox"><b>${AR(s.verifs)}</b><small>مرات التحقّق</small></div><div class="sbox"><b>${AR(Math.round(s.time / 60))}</b><small>دقائق بناء</small></div></div>
    <div style="margin-top:14px">${CHAPTERS.map((c, ci) => { const lv = CH_LEVELS[ci], dn = lv.filter(L => Game.solved(L.i)).length; return `<div class="chhead" style="--c:${c.col};padding:10px 12px;margin-bottom:8px"><div class="cic" style="width:40px;height:40px;font-size:20px">${c.ic}</div><div style="flex:1"><h3 style="font-size:15px">${c.n}</h3><div class="prog"><i style="width:${dn / lv.length * 100}%"></i></div></div><b class="mono" style="color:var(--mute)">${dn}/${lv.length}</b></div>`; }).join('')}</div>`;
  UI.open('shStats');
}
let gIdx = 0;
function openGuide() {
  $('gPages').innerHTML = GUIDE.map(g => `<div class="gpage"><div class="gill">${guideIll(g.ill)}</div><h4>${g.h}</h4><p>${g.p}</p></div>`).join('');
  $('gDots').innerHTML = GUIDE.map(() => '<i></i>').join('');
  gIdx = 0; UI.open('shHow'); setTimeout(() => goGuide(0, true), 30);
}
function goGuide(i, inst) {
  gIdx = Math.max(0, Math.min(GUIDE.length - 1, i)); const pg = $('gPages');
  pg.scrollTo({ left: gIdx * pg.clientWidth * (getComputedStyle(pg).direction === 'rtl' ? -1 : 1), behavior: inst ? 'auto' : 'smooth' });
  $('gDots').querySelectorAll('i').forEach((d, k) => d.classList.toggle('on', k === gIdx));
  $('gNext').textContent = gIdx === GUIDE.length - 1 ? 'فهمت!' : 'التالي';
  $('gPrev').style.visibility = gIdx ? 'visible' : 'hidden';
}
$('gNext').onclick = () => { SND.tap(); if (gIdx === GUIDE.length - 1) UI.close('shHow'); else goGuide(gIdx + 1); };
$('gPrev').onclick = () => { SND.tap(); goGuide(gIdx - 1); };
$('gPages').addEventListener('scroll', () => { const pg = $('gPages'); const i = Math.round(Math.abs(pg.scrollLeft) / pg.clientWidth); if (i !== gIdx) { gIdx = i; $('gDots').querySelectorAll('i').forEach((d, k) => d.classList.toggle('on', k === gIdx)); $('gNext').textContent = gIdx === GUIDE.length - 1 ? 'فهمت!' : 'التالي'; $('gPrev').style.visibility = gIdx ? 'visible' : 'hidden'; } }, { passive: true });

// ---------- main loop
let lastT = performance.now();
function loop(t) {
  const dt = Math.min(0.05, (t - lastT) / 1000); lastT = t;
  if (!document.hidden && R3.ok) {
    if (Game.scr === 'home') {
      City.frame(dt); City.render();
      const placed = [];
      [...document.querySelectorAll('#dLabels .dlab')].map(el => ({ el, p: City.labelPos(el._ci) })).filter(o => o.p).sort((a, b) => b.p.y - a.p.y).forEach(({ el, p }) => {
        const w = el.offsetWidth + 6, h = el.offsetHeight + 4; let y = p.y;
        for (let it = 0; it < 5; it++) { const q = placed.find(q => Math.abs(q.x - Math.max(w / 2 + 2, Math.min(innerWidth - w / 2 - 2, p.x))) < (q.w + w) / 2 && Math.abs(q.y - y) < (q.h + h) / 2); if (!q) break; y = q.y - (q.h + h) / 2; }
        const x = Math.max(w / 2 + 2, Math.min(innerWidth - w / 2 - 2, p.x));
        if (p.vis) placed.push({ x, y, w, h });
        el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.opacity = p.vis ? 1 : 0;
      });
    } else if (Game.scr === 'play') {
      Board.frame(dt); Board.render(); posSel(); if (dialFor) { const p = Board.compScreen(dialFor); }
      Game.save.st.time += dt;
    }
    Tutor.frame(dt);
  }
  requestAnimationFrame(loop);
}
addEventListener('resize', () => { clearTimeout(Game._rz); Game._rz = setTimeout(() => Game.layout(), 120); });
document.addEventListener('visibilitychange', () => { if (document.hidden && Game.L) Game.saveCirc(); });

// ---------- boot
(function boot() {
  SND.on = Game.set.snd;
  if (!R3.init(cv)) { $('bootTxt').textContent = 'جهازك ما بيدعم الرسوم ثلاثية الأبعاد (WebGL)'; return; }
  R3.setPerf(!!Game.set.perf);
  Board.init(); City.init();
  City.update(LEVELS.map((L, i) => Game.solved(i)), false);
  Game.refreshHome(); Game.show('home');
  requestAnimationFrame(loop);
  setTimeout(() => $('boot').classList.add('off'), 350);
  if (/[?&]dbg=1/.test(location.search)) Object.assign(window, { Game, BL, LEVELS, CHAPTERS, Board, City, R3, Tutor, UI, THREE });
  const m = location.hash.match(/lv=(\d+)/); if (m && /[?&]dbg=1/.test(location.search)) setTimeout(() => Game.play(+m[1] - 1), 400);
})();
window.Board = Board; window.Hall = Hall; window.Game = Game;

