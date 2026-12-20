/* «سرب» levels. Map: '.' floor '#' wall ' ' abyss 'E' exit 'H' base 'o' crystals(3) 'O' crystals(8)
   'b' stone depot ',' grass 't' tree 'f' grass fire 'F' tree fire 'p' plate 'D' door '*' star spot
   robots: ^ > v < amber (role 0)   8 6 2 4 cyan (role 1, numpad arrows) */
const CHAPTERS = [
  { id: 'night', name: 'حماة المظلمة', sub: 'يراعات تعيد النور إلى ليل حماة', color: '#ffb84a', icon: 'c-one' }
];

const LEVELS = [
  { id: 'h1', ch: 0, name: 'درب القلعة',
    story: '<b>زيرو</b> قطع كابل سيلك لينك فوق القناطر: برمج اليراعات ترجّع الضو.<br>كل اليراعات بتنفّذ نفس البرنامج.',
    goalTxt: 'وصّل اليراعات للحلقات',
    map: ['#######', '#EEEEE#', '#.....#', '#.....#', '#.....#', '#^^^^^#', '#######'],
    goal: { k: 'exit' }, max: 40, tools: ['F', 'L', 'R'], conds: [], tgts: [],
    sol: 'F', parT: 4, parB: 1, bad: ['L', 'R'],
    hints: ['كتلة وحدة بتكفي.', 'تقدّم.'],
    learn: '' },

  { id: 'h2', ch: 0, name: 'درج الناعورة',
    story: 'البرنامج بيعيد حاله لحاله.',
    goalTxt: 'اطلع الدرج للحلقات',
    map: ['#############', '######EEEEE##', '#####......##', '####......###', '###......####', '##......#####', '#......######', '#^^^^^#######', '#############'],
    goal: { k: 'exit' }, max: 60, tools: ['F', 'L', 'R'], conds: [], tgts: [],
    sol: 'F R F L', parT: 21, parB: 4, bad: ['F', 'F R F'],
    hints: ['كل درجة: لقدّام وبعدين يمين.', 'تقدّم، يمين، تقدّم، يسار.'],
    learn: '' },

  { id: 'h3', ch: 0, name: 'سور الشرفة',
    story: '',
    goalTxt: 'إذا في سور قدّامها ← يمين',
    noHelp: true,
    map: ['##########', '#.......E#', '#........#', '#........#', '#^^^^....#', '##########'],
    goal: { k: 'exit' }, max: 60, tools: ['F', 'L', 'R', 'if'], conds: ['wall'], tgts: [],
    sol: '?wall.F{R}:{F}', parT: 14, parB: 3, bad: ['F', 'R', 'F R'],
    hints: ['إذا في سور قدّامها: يمين.', 'إذا سور: يمين، وإلا: تقدّم.'],
    learn: '' },
];

if (typeof module !== 'undefined') module.exports = { CHAPTERS, LEVELS };
