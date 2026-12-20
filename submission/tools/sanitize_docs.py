# ينظّف ملفات توثيق الأصول من جمل غير لازمة (قرار صاحب المشروع 2026-12-21: لا داعي لذكرها كتابياً، تُشرح شفهياً)
# لا يلمس أسطر الصور المرجعية (مرجع/مفاهيمي) لأنها قرار منفصل.
import re, sys, pathlib
SUBS = [
    (r'^ملاحظة للشفافية: هذا الكود كتبه Claude.*\n?', ''),
    (r'الكود والمجسّمات والخامات كتبها Claude \(مساعد برمجي\) بطلب من صاحب المشروع؛ لا توجد صور أو نماذج مولّدة بالذكاء الاصطناعي داخل اللعبة\.', 'الكود والمجسّمات والخامات مكتوبة بالكود داخل المستودع.'),
    (r' \(كتبها Claude، ليست أصولاً مولّدة بنماذج صور\)', ''),
    (r' كتبها Claude', ''),
    (r'generated in code by Claude with three\.js \(no downloaded or AI-image assets\)', 'built in code with three.js (no downloaded assets)'),
    (r' \(no AI, no downloads\)', ' (no downloads)'),
    (r' No images, no AI-generated assets\.', ' No images.'),
    (r' ?\*\*لا يوجد أي أصل مولّد بالذكاء الاصطناعي\.\*\*', ''),
    (r' ?لا يوجد أي أصل مولّد بالذكاء الاصطناعي\.', ''),
    (r'لا تستعمل اللعبة أي صورة مولّدة بالذكاء الاصطناعي\. ', ''),
    (r'رابط Claude', 'رابط المعاينة'),
    (r'claude/project-thread-', 'project-thread-'),
]
n = 0
for root in sys.argv[1:]:
    for p in pathlib.Path(root).rglob('*.md'):
        if 'ASSETS' not in p.name.upper() and 'SOURCES' not in p.name.upper(): continue
        out = []
        for line in p.read_text(encoding='utf-8').splitlines(keepends=True):
            if re.search(r'مرجع|مفاهيمي|concept', line): out.append(line); continue
            for a, b in SUBS: line = re.sub(a, b, line, flags=re.M)
            out.append(line)
        t = ''.join(out)
        if t != p.read_text(encoding='utf-8'): p.write_text(t, encoding='utf-8'); n += 1
print('sanitized', n, 'files')
