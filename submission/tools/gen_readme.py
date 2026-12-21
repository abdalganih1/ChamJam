# يملأ جدول الألعاب في اقرأني من games.json (نفس ما تعرضه الخريطة)، فيبقى صحيحاً كلما تغيّرت الألعاب
import json, re, sys
tpl, gj, out = sys.argv[1:4]
j = json.load(open(gj, encoding='utf-8'))
GOV = [('SYR-ID', 'إدلب'), ('SYR-HL', 'حلب'), ('SYR-HM', 'حماة'), ('SYR-HI', 'حمص'), ('SYR-DI', 'دمشق')]
rows = ['| المحافظة | اللعبة | المهارة | ما يتعلّمه اللاعب |', '|---|---|---|---|']
n = 0
for iso, name in GOV:
    for g in sorted([g for g in j['games'] if g.get('gov') == iso], key=lambda g: g.get('mission', 99)):
        learn = (g.get('learn') or [''])[0]
        learn = re.sub(r'^ما (فعلتَه|عملتَه)( اسمه| هو)?[:：]?\s*', '', learn).strip()
        learn = learn[:1] + learn[1:] if learn else ''
        rows.append(f"| {name} | {g.get('title','')} | {g.get('skill','')} | {learn} |"); n += 1
s = open(tpl, encoding='utf-8').read().replace('{{GAMES_TABLE}}', '\n'.join(rows)).replace('{{GAMES_COUNT}}', str(n))
open(out, 'w', encoding='utf-8').write(s)
print('readme: games', n)
