// حالة اللعبة المشتركة لمحافظة دمشق: التقدم + حقيبة المكافآت (غير محدودة)
window.DM = window.DM || {};
(function (DM) {
  const KEY = 'chamjam.damascus.v2';

  // مكافآت يُفترض أن اللاعب جمعها من المحافظات السابقة.
  // الوصف غامض عمداً: لا يقول أين تفيد المكافأة.
  DM.REWARDS = {
    noria:   { name: 'مخطط الناعورة', from: 'حماة',  desc: 'يعرف كيف يصير الدوران السريع بطيئاً وقوياً.' },
    circkey: { name: 'مفتاح الدارة', from: 'حمص',   desc: 'يكشف الطريق الذي يحمل أثقل حِمل.' },
    navchip: { name: 'شريحة الملاحة', from: 'إدلب', desc: 'من يحملها لا يضل في الأرض المفتوحة.' },
    olive:   { name: 'خلية الزيتون الشمسية', from: 'إدلب', desc: 'تختزن ما تعطيه الشمس لمن يحتاجه.' },
    // مكافآت دمشق نفسها (تفيد في محافظات لاحقة)
    whistle: { name: 'صفّارة قطار الحجاز', from: 'دمشق', desc: 'صوتها يوقظ ما نام على السكة.' },
    falcon:  { name: 'صقر الساعة النحاسي', from: 'دمشق', desc: 'يعرف متى يحين الوقت، ولا يخطئ الكأس.' },
    core:    { name: 'قطعة من نواة System Zero', from: 'دمشق', desc: 'قلب الظلام بين يديك.' }
  };

  DM.MISSIONS = [
    { id: 'train',   title: 'قطار الحجاز الهارب',  place: 'محطة الحجاز', skill: 'التروس والسرعة والقوة', reward: 'whistle' },
    { id: 'umayyad', title: 'سر ساعة الجامع الأموي', place: 'الجامع الأموي', skill: 'الماء والتفرّع والكسور', reward: 'falcon' },
    { id: 'qasioun', title: 'قلب الظلام على قاسيون', place: 'جبل قاسيون', skill: 'الضوء والمرايا والانعكاس', reward: 'core' }
  ];

  const fresh = () => ({ done: [], inventory: ['noria', 'circkey', 'navchip', 'olive'], stars: {}, seenStory: false });

  DM.load = function () {
    try { return Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY)) || {}); }
    catch (e) { return fresh(); }
  };
  DM.state = DM.load();
  DM.save = function () { try { localStorage.setItem(KEY, JSON.stringify(DM.state)); } catch (e) {} };
  DM.reset = function () { DM.state = fresh(); DM.save(); };

  // الترتيب إجباري: المهمة مفتوحة فقط إذا انتهت كل التي قبلها
  DM.isOpen = function (id) {
    const i = DM.MISSIONS.findIndex(m => m.id === id);
    return DM.MISSIONS.slice(0, i).every(m => DM.state.done.includes(m.id));
  };
  DM.complete = function (id, stars) {
    if (!DM.state.done.includes(id)) DM.state.done.push(id);
    const m = DM.MISSIONS.find(m => m.id === id);
    if (m && !DM.state.inventory.includes(m.reward)) DM.state.inventory.push(m.reward);
    DM.state.stars[id] = Math.max(DM.state.stars[id] || 0, stars || 1);
    DM.save();
  };
  DM.allDone = () => DM.MISSIONS.every(m => DM.state.done.includes(m.id));

  // أدوات صغيرة
  DM.h = function (tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const k in (attrs || {})) {
      const v = attrs[k];
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'html') el.innerHTML = v;
      else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
    }
    for (const c of kids.flat()) if (c != null && c !== false) el.append(c.nodeType ? c : document.createTextNode(c));
    return el;
  };
  DM.msg = function (box, text, kind) {
    box.className = 'msg ' + (kind || 'info');
    box.innerHTML = text;
    box.classList.remove('hidden');
  };
})(window.DM);
