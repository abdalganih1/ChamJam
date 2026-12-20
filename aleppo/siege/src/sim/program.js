// مفسّر البرمجة البصرية: الكتل تُنفَّذ فعلاً داخل المحاكاة
// دلالات التنفيذ (موحّدة للروبوت ولأتمتة القلعة):
//  • «عندما» في المستوى الأعلى: تنطلق مرة عند تحقق الشرط (حافة صاعدة) وتتولى التنفيذ حتى تنتهي.
//  • «إذا/وإلا» في المستوى الأعلى: قواعد تفاعلية تُقيَّم كل نبضة، أول قاعدة لها فرع غير منته تقود.
//  • باقي الكتل في المستوى الأعلى: تسلسل افتراضي يُنفَّذ بالترتيب.
//  • داخل أي تسلسل: انتظر/كرّر/إذا تُنفَّذ بالترتيب، وأوامر الحركة تستمر حتى تتحقق.
export function newBrain() { return { whens: {}, prev: {}, ifKey: null, ifFrame: null, ifDone: {}, seq: null }; }
const frame = list => ({ list: list || [], i: 0, child: null, t: null, n: 0 });

export function evalCond(c, a, ctx) {
  if (!c) return true; const u = a.kind === 'base' ? null : a;
  switch (c.k) {
    case 'always': return true;
    case 'trap_ahead': return u ? ctx.trapAhead(u) : false;
    case 'battery_lt': return u ? u.bat < (c.v ?? 30) : false;
    case 'hp_lt': return u ? u.hp / u.mx * 100 < (c.v ?? 40) : false;
    case 'enemy_near': return u ? ctx.enemyNear(u, c.v ?? 2.5) : ctx.coreThreat();
    case 'device_near': return u ? ctx.deviceNear(u, c.v ?? 2.5) : false;
    case 'gen_found': return ctx.genFound();
    case 'core_threat': return ctx.coreThreat();
    case 'need_repair': return ctx.st.devs.some(d => d.team === ctx.team && ((d.k === 'cable' && d.cut) || (d.hp > 0 && d.hp < d.mx && d.k !== 'trap'))) || (u && ctx.st.units.some(v => v.team === ctx.team && !v.dead && v !== u && v.hp < v.mx * 0.6 && Math.hypot(v.x - u.x, v.z - u.z) < 4));
    case 'cp': return u ? u.passed : false;
    case 'enemies_at': return ctx.enemiesNear(ctx.devByRef(c.dev), c.r ?? 2.4) >= (c.v ?? 3);
    case 'trap_fired': return ctx.trapFired(ctx.devByRef(c.dev));
    case 'ally_at': return ctx.allyAt(c.cls, c.lane);
    case 'time_gt': return ctx.st.t > (c.v ?? 30);
    default: return false;
  }
}

// يعيد 'run' أو 'done'
function stepFrame(f, a, ctx, act) {
  const u = a.kind === 'base' ? null : a;
  for (let guard = 0; guard < 24; guard++) {
    if (f.i >= f.list.length) return 'done';
    const b = f.list[f.i]; act.push(b.id);
    switch (b.op) {
      case 'wait': {
        if (f.t == null) f.t = b.s ?? 1;
        f.t -= ctx.TICK; if (u) u.intent = { t: 'wait' };
        if (f.t > 1e-6) return 'run'; f.t = null; f.i++; continue;
      }
      case 'repeat': {
        if (!(b.body && b.body.length)) { f.i++; continue; }
        if (!f.child) f.child = frame(b.body);
        const r = stepFrame(f.child, a, ctx, act); if (r === 'run') return 'run';
        f.child = null; f.n++; if (f.n < (b.n ?? 2)) { if (guard > 20) return 'run'; continue; }
        f.n = 0; f.i++; continue;
      }
      case 'if': {
        if (!f.child) f.child = frame(evalCond(b.c, a, ctx) ? b.then : b.else);
        const r = stepFrame(f.child, a, ctx, act); if (r === 'run') return 'run';
        f.child = null; f.i++; continue;
      }
      case 'when': {
        if (!f.child) { if (!evalCond(b.c, a, ctx)) { if (u && !u.intent) u.intent = { t: 'hold' }; return 'run'; } f.child = frame(b.body); }
        const r = stepFrame(f.child, a, ctx, act); if (r === 'run') return 'run';
        f.child = null; f.i++; continue;
      }
      // ---- أوامر الحركة (للروبوت): تستمر حتى تتحقق ----
      case 'move': {
        if (!u) { f.i++; continue; }
        const to = b.to || 'core';
        if (to === 'core') { u.intent = { t: 'core' }; if (ctx.inZone(u) && (!u.lane || u.passed)) { f.i++; continue; } return 'run'; }
        if (to === 'home') { u.intent = { t: 'home' }; return 'run'; }
        if (to === 'gen') { if (!u.intent || u.intent.t !== 'gen') u.intent = { t: 'gen' }; if (u.intent.done) { u.intent = null; f.i++; continue; } return 'run'; }
        if (to.startsWith('lane:')) { const L = to.slice(5); u.intent = { t: 'lane', lane: L }; if (u.lane !== L) { u.lane = L; u.passed = false; } if (u.passed) { f.i++; continue; } return 'run'; }
        f.i++; continue;
      }
      case 'route': {
        if (!u) { ctx.route(b.cls || 'speed', b.lane || 'N'); f.i++; continue; }
        if (u.lane !== b.lane) { u.lane = b.lane; u.passed = false; u.repath = 0; }
        u.intent = { t: 'core' }; if (u.passed) { f.i++; continue; } return 'run';
      }
      case 'follow': { if (!u) { f.i++; continue; } u.intent = { t: 'follow', cls: b.cls || 'shield' }; return 'run'; }
      case 'return': { if (!u) { f.i++; continue; } u.intent = { t: 'charge' }; if (u.bat >= 95) { f.i++; continue; } return 'run'; }
      case 'repair': { if (!u) { f.i++; continue; } if (!u.intent || u.intent.t !== 'repair') u.intent = { t: 'repair' }; if (u.intent.done) { u.intent = null; f.i++; continue; } return 'run'; }
      case 'hold': { if (u) u.intent = { t: 'hold' }; return 'run'; }
      // ---- أوامر لحظية ----
      case 'detect': if (u) ctx.detect(u); f.i++; continue;
      case 'pulse': if (u) ctx.pulse(u); f.i++; continue;
      case 'gate': ctx.setGate(ctx.devByRef(b.dev), !!b.open); f.i++; continue;
      case 'device': ctx.overcharge(ctx.devByRef(b.dev)); f.i++; continue;
      case 'decoy_off': ctx.decoyOff(ctx.devByRef(b.dev)); f.i++; continue;
      case 'launch': ctx.launch(b.cls); f.i++; continue;
      default: f.i++; continue;
    }
  }
  return 'run';
}

export function runProgram(prog, br, a, ctx) {
  const act = [], u = a.kind === 'base' ? null : a;
  if (u) u.intent = u.intent && (u.intent.t === 'core' || u.intent.t === 'home' || u.intent.t === 'follow') ? u.intent : null;
  const tops = prog || [];
  // 1) «عندما» في المستوى الأعلى
  for (const b of tops) {
    if (b.op !== 'when') continue;
    const c = evalCond(b.c, a, ctx), edge = c && !br.prev[b.id]; br.prev[b.id] = c;
    if (edge && !br.whens[b.id]) br.whens[b.id] = frame(b.body);
  }
  let busy = false;
  for (const id of Object.keys(br.whens)) {
    const r = stepFrame(br.whens[id], a, ctx, act); act.push(id);
    if (r === 'done') delete br.whens[id]; else busy = true;
    if (u && busy) break; // الروبوت ينفّذ معالجاً واحداً في كل مرة
  }
  if (u && busy) { u.active = act; return; }
  // 2) «إذا» التفاعلية
  let led = false;
  for (const b of tops) {
    if (b.op !== 'if') continue;
    const c = evalCond(b.c, a, ctx), branch = c ? b.then : b.else;
    if (!branch || !branch.length) continue;
    const key = b.id + (c ? 't' : 'e');
    if (br.ifKey !== key) { if (br.ifKey) delete br.ifDone[br.ifKey]; br.ifKey = key; br.ifFrame = frame(branch); }
    if (br.ifDone[key]) continue;
    act.push(b.id);
    const r = stepFrame(br.ifFrame, a, ctx, act);
    if (r === 'done') { br.ifDone[key] = true; continue; }
    led = true; break;
  }
  if (!led) {
    // لا قاعدة تقود: الفرع المنتهي يُنسى حتى يتغيّر شرطه
    // 3) التسلسل الافتراضي
    const plain = tops.filter(b => b.op !== 'if' && b.op !== 'when');
    if (!br.seq || br.seqLen !== plain.length) { br.seq = frame(plain); br.seqLen = plain.length; }
    if (br.seq.i < plain.length) stepFrame(br.seq, a, ctx, act);
    else if (plain.length) { const last = plain[plain.length - 1]; if (u && last.op === 'move') stepFrame(frame([last]), a, ctx, act); }
  }
  if (u) { if (!u.intent) u.intent = { t: 'hold' }; u.active = act; }
  else a.active = act;
}

// التحقق من البرنامج قبل التشغيل: أخطاء صريحة يفهمها المبتدئ
export function validate(prog, kind, devs) {
  const out = [], has = ref => { if (!ref) return false; const [k, n] = ref.split(':'); return devs.some(d => d.k === k && d.label === +n); };
  const walk = (list, depth) => (list || []).forEach(b => {
    if ((b.op === 'if' || b.op === 'when') && !(b.then || b.body || []).length && !(b.else || []).length) out.push({ id: b.id, msg: 'كتلة شرط فارغة' });
    if (b.op === 'repeat' && !(b.body || []).length) out.push({ id: b.id, msg: 'التكرار بلا أوامر' });
    if (['gate', 'device', 'decoy_off'].includes(b.op) && !has(b.dev)) out.push({ id: b.id, msg: 'الجهاز غير موجود في قلعتك' });
    if (b.c && ['enemies_at', 'trap_fired'].includes(b.c.k) && !has(b.c.dev)) out.push({ id: b.id, msg: 'الحساس غير موجود في قلعتك' });
    if (kind === 'base' && ['move', 'follow', 'return', 'repair', 'detect', 'pulse', 'hold'].includes(b.op)) out.push({ id: b.id, msg: 'هذا أمر للروبوت لا للقلعة' });
    if (kind !== 'base' && ['gate', 'device', 'decoy_off', 'launch'].includes(b.op)) out.push({ id: b.id, msg: 'هذا أمر للقلعة لا للروبوت' });
    if (depth > 4) out.push({ id: b.id, msg: 'تداخل عميق جداً' });
    walk(b.then, depth + 1); walk(b.else, depth + 1); walk(b.body, depth + 1);
  });
  walk(prog, 0);
  return out;
}
