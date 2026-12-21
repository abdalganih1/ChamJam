# تنظيف نسخة التسليم (قرار صاحب المشروع 2026-12-21): لا ملفات عمل داخلية، ولا جمل توضيحية غير لازمة في التوثيق.
# يُطبَّق على النسخ المحزومة فقط، لا على المستودع ولا على الموقع المنشور.
import re, sys, shutil, pathlib
DROP_DIRS = {'test', 'tests', 'findings', 'node_modules', '.git', '.claude', '.github'}
DROP_FILES = {'claude.md', 'agents.md', 'agent.md', 'plan.md', 'todo.md', 'notes.md', '.gitignore', '.ds_store',
              'background-melodies-research.md'}
TEXT = {'.html', '.htm', '.js', '.mjs', '.css', '.json', '.md', '.py', '.txt', '.webmanifest'}
SUBS = [  # (نمط، بديل) على مستوى السطر
    (r'^ملاحظة للشفافية: هذا الكود كتبه Claude.*\n?', ''),
    (r'^.*الصور المرجعية.*مولّد.*\n?', ''),          # ملاحظات الصور المرجعية المولّدة: تُذكر شفهياً فقط
    (r'^.*(لقطات|صور|فن)[^\n]*مولّد[^\n]*(مرجع|مرجعاً)[^\n]*\n?', ''),
    (r'الكود والمجسّمات والخامات كتبها Claude \(مساعد برمجي\) بطلب من صاحب المشروع؛ لا توجد صور أو نماذج مولّدة بالذكاء الاصطناعي داخل اللعبة\.', 'الكود والمجسّمات والخامات مكتوبة بالكود داخل المستودع.'),
    (r' \(كتبها Claude، ليست أصولاً مولّدة بنماذج صور\)', ''),
    (r' كتبها Claude', ''),
    (r'generated in code by Claude with three\.js \(no downloaded or AI-image assets\)', 'built in code with three.js (no downloaded assets)'),
    (r' \(no AI, no downloads\)', ' (no downloads)'),
    (r', no AI\)', ')'),
    (r' No images, no AI-generated assets\.', ' No images.'),
    (r' ?\*\*لا يوجد أي أصل مولّد بالذكاء الاصطناعي\.\*\*', ''),
    (r' ?لا يوجد أي أصل مولّد بالذكاء الاصطناعي\.', ''),
    (r'لا تستعمل اللعبة أي صورة مولّدة بالذكاء الاصطناعي\. ', ''),
    (r'، وهو شي تاني غير أدوات التوليد بالذكاء الاصطناعي', ''),
    (r' بدون أي شخصيات أو رسوم أو أصوات مولّدة بالذكاء الاصطناعي', ''),
    (r' بلا ذكاء اصطناعي', ''),
    (r' ولا أي صور/أصوات مولّدة بالذكاء الاصطناعي', ''),
    (r'لا تحتوي أي صورة أو صوت مولَّد بالذكاء الاصطناعي، و', ''),
    (r'رابط Claude', 'رابط المعاينة'),
    (r'\s*<meta name="claude:search"[^>]*>', ''),
    (r'window\.claude\?\.hot', 'undefined'),
    (r'claude/project-thread-', 'project-thread-'),
]
dirs = files = 0
for root in sys.argv[1:]:
    R = pathlib.Path(root)
    if not R.exists(): continue
    for p in sorted(R.rglob('*'), key=lambda x: -len(x.parts)):
        if not p.exists(): continue
        if p.is_dir() and p.name.lower() in DROP_DIRS: shutil.rmtree(p); dirs += 1; continue
        if p.is_file() and p.name.lower() in DROP_FILES: p.unlink(); files += 1; continue
        if p.is_file() and p.suffix.lower() in TEXT and p.stat().st_size < 20_000_000:
            try: t = p.read_text(encoding='utf-8')
            except UnicodeDecodeError: continue
            u = t
            for a, b in SUBS: u = re.sub(a, b, u, flags=re.M)
            if u != t: p.write_text(u, encoding='utf-8'); files += 1
print(f'clean: {dirs} dirs removed, {files} files removed/edited')
