// يجمع كل جمل زيرو يلي بتنقال باللعبة ويكتبها بـ tools/zero-lines.json: [{id, text, spoken}]
//   text   = المكتوب على الشاشة (فصحى مبسّطة)     spoken = نفس الجملة مشكّلة للتسجيل (من tools/zero-spoken.json)
// الجملة بتضل على رقمها (id) لو تغيّر ترتيبها، والجملة الجديدة بتاخد رقم جديد.
// التسجيل: tools/zero-voice.py بيسجّل الناقص ويكتب public/assets/audio/voice/<id>.mp3 و index.json
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const at = (p) => new URL(p, import.meta.url), json = (p) => JSON.parse(readFileSync(at(p), 'utf8')), G = json('../games.json'), SAY = json('./zero-spoken.json');
const CHAIN = ['SYR-ID', 'SYR-HL', 'SYR-HM', 'SYR-HI', 'SYR-DI'];
const camp = G.games.filter((g) => typeof g.mission === 'number' && CHAIN.includes(g.gov)).sort((a, b) => CHAIN.indexOf(a.gov) - CHAIN.indexOf(b.gov) || a.mission - b.mission);
const out = new Map(), add = (t, s) => out.set(t.trim(), s || SAY[t.trim()]);
camp.forEach((g) => (g.zero || []).forEach((t) => add(t)));   // [0] أول اللعبة، [1] على بطاقة الربح بالخريطة
add('هذه المرة فقط.', 'هَذِهِ المَرَّةَ فَقَط.');
// جمل «الذاكرة» بـ radaa-zero.js
['مدينة واحدة', 'مدينتين', 'ثلاث مدن', 'أربع مدن', 'كل المدن'].forEach((n) => add(`حرّرت ${n}… لكنني أتعلّم منك.`));
camp.slice(0, -1).forEach((g) => [['نجمة واحدة', 'نَجْمَةً واحِدَة'], ['نجمتين', 'نَجْمَتَيْن']].forEach(([n, s]) => add(`في «${g.title}» أخذت ${n} من ثلاث. هنا ستأخذ أقل.`, `في ${SAY['@titles'][g.title]}، أَخَذْتَ ${s} مِنْ ثَلاث. هُنا سَتَأْخُذُ أَقَلّ.`)));
// الجمل المكتوبة بكود الألعاب
const human = readFileSync(at('../../idlib/human/index.html'), 'utf8'), pull = (s) => [...s.matchAll(/'([^']*[\u0600-\u06ff][^']*)'/g)].forEach((m) => add(m[1]));
pull(human.match(/const LINES = .*/)[0]); pull(human.match(/say\(fast[^\n]*?\]\)/)[0]); for (const m of human.matchAll(/\bsay\('([^']+)'\)/g)) add(m[1]);
for (const [f, re] of [['../../damascus/src/tunnels.js', /(?:zero|RADAA_VOICE)\.say\('([^']+)'/g], ['../../aleppo/patch/game.js', /RADAA_ZERO\.say\('([^']+)'/g]]) for (const m of readFileSync(at(f), 'utf8').matchAll(re)) add(m[1]);
const old = existsSync(at('./zero-lines.json')) ? json('./zero-lines.json') : [], ids = new Map(old.filter((l) => l.spoken).map((l) => [l.text, l.id]));
let n = Math.max(0, ...[...ids.values()].map((i) => +i.slice(1)));
const list = [...out].map(([text, spoken]) => ({ id: ids.get(text) || 'z' + String(++n).padStart(2, '0'), text, spoken }));
const bare = list.filter((l) => !l.spoken); if (bare.length) { console.error('بلا نص مشكّل بـ zero-spoken.json:\n' + bare.map((l) => l.text).join('\n')); process.exit(1); }
writeFileSync(at('./zero-lines.json'), JSON.stringify(list, null, 1) + '\n');
console.log(list.length + ' جملة، ' + list.reduce((a, l) => a + l.spoken.length, 0) + ' حرف');
