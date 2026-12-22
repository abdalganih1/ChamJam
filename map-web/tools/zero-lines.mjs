// يجمع كل جمل زيرو يلي بتنقال باللعبة ويكتبها بـ tools/zero-lines.json، جاهزة للتسجيل: [{id, text}]
// بعد التسجيل: حط الملفات بـ public/assets/audio/voice/<id>.mp3 وشغّل  node tools/zero-lines.mjs --index  ليكتب index.json من الملفات الموجودة
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const at = (p) => new URL(p, import.meta.url), G = JSON.parse(readFileSync(at('../games.json'), 'utf8'));
const CHAIN = ['SYR-ID', 'SYR-HL', 'SYR-HM', 'SYR-HI', 'SYR-DI'];
const camp = G.games.filter((g) => typeof g.mission === 'number' && CHAIN.includes(g.gov)).sort((a, b) => CHAIN.indexOf(a.gov) - CHAIN.indexOf(b.gov) || a.mission - b.mission);
const out = new Set();
camp.forEach((g) => g.zero && out.add(g.zero[0]));
// جمل «الذاكرة» بـ radaa-zero.js
[1, 2, 3, 4].forEach((n) => out.add('حرّرت ' + (n === 1 ? 'مدينة وحدة' : n + ' مدن') + '… بس أنا عم اتعلّم منك.'));
camp.slice(0, -1).forEach((g) => [1, 2].forEach((n) => out.add(`ب«${g.title}» أخدت ${n} من 3 بس. هون رح تاخد أقل.`)));
// «أثبت إنك إنسان»: كل شي بين مزدوجات بـ LINES وبجمل السرعة
const human = readFileSync(at('../../idlib/human/index.html'), 'utf8'), pull = (s) => [...s.matchAll(/'([^']*[\u0600-\u06ff][^']*)'/g)].forEach((m) => out.add(m[1]));
pull(human.match(/const LINES = .*/)[0]); pull(human.match(/say\(fast[^\n]*?\]\)/)[0]);
for (const [f, re] of [['../../damascus/src/tunnels.js', /zero\.say\('([^']+)'/g], ['../../aleppo/patch/game.js', /RADAA_ZERO\.say\('([^']+)'/g]]) for (const m of readFileSync(at(f), 'utf8').matchAll(re)) out.add(m[1]);
const list = [...out].map((text, i) => ({ id: 'z' + String(i + 1).padStart(2, '0'), text: text.trim() }));
writeFileSync(at('./zero-lines.json'), JSON.stringify(list, null, 1) + '\n');
if (process.argv.includes('--index')) writeFileSync(at('../public/assets/audio/voice/index.json'), JSON.stringify(Object.fromEntries(list.filter((l) => existsSync(at(`../public/assets/audio/voice/${l.id}.mp3`))).map((l) => [l.text, l.id]))) + '\n');
console.log(list.length + ' جملة');
