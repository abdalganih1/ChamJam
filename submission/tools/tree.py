# شجرة ملفات الحزمة مع تعليق بجانب كل ملف (تُكتب في شجرة-الملفات.txt)
import os, re, sys
root = sys.argv[1]
SELF = sys.argv[2] if len(sys.argv) > 2 else ''
GOV = {'idlib': 'إدلب', 'aleppo': 'حلب', 'hama': 'حماة', 'homs': 'حمص', 'damascus': 'دمشق', 'map': 'خريطة سوريا'}
EXACT = {
 '1-Game-Files': 'ملفات اللعبة (إلزامي)',
 'RadaaAlZalam-Game-Files.zip': 'الكود المصدري الكامل + اللعبة مبنية وجاهزة: game/ (الخريطة وألعاب المحافظات الخمس)، map-source/ (مصدر الخريطة)، team-server/ (خادم اللعب الجماعي)، windows-app/ (غلاف ويندوز)',
 '2-EXE': 'الملف التنفيذي للعبة (إلزامي)',
 'RadaaAlZalam.exe': 'شغّله مباشرة: اللعبة كاملة على ويندوز 10/11 بلا متصفح وبلا إنترنت',
 'RadaaAlZalam-Windows-folder.zip': 'نفس اللعبة كمجلد (احتياط): فك الضغط وشغّل RadaaAlZalam.exe',
 '3-Assets': 'الأصول المستخدمة مع مصدر كل أصل (إلزامي)',
 'Blender': 'نماذج بلندر: ملف .blend وتصديره .glb المستخدم في اللعبة',
 'videos': 'فيديو بناء النموذج داخل محرر Blender',
 'Godot': 'خريطة سوريا ثنائية الأبعاد في Godot + فيديو العمل عليها',
 'Game-Assets': 'أصول مفتوحة المصدر مستخدمة في اللعبة (مصادرها في Sources/GAME-ASSETS_SOURCES.pdf)',
 'Music': 'أغاني المحافظات المستعملة في اللعبة (ملفات الفريق، مصدرها في Sources/AUDIO_SOURCES.pdf)',
 'AUDIO_SOURCES.pdf': 'مصدر ومؤلف وترخيص وبصمة كل ملف صوت في اللعبة',
 'Sources': 'مصدر وترخيص كل أصل',
 'GAME-ASSETS_SOURCES.pdf': 'مصادر وتراخيص أصول Game-Assets (Kenney، Poly Pizza، geoBoundaries، Google Fonts…)',
 'MUSIC_SOURCES.pdf': 'مصدر ملفات الموسيقى',
 'assets-sources-report.pdf': 'تقرير مصادر الأصول (PDF)',
 '4-Presentation': 'العرض التقديمي وما يُعرض معه (إلزامي)',
 'radaa-alzalam-chamjam.pptx': 'العرض التقديمي (PowerPoint)',
 'radaa-alzalam-chamjam-preview.pdf': 'نسخة PDF من العرض',
 'techno-enjaz-intro.mp4': 'مقدّمة تكنو إنجاز (تُعرض داخل العرض)',
 'اقرأني.pdf': 'شرح اللعبة: القصة، الألعاب وما تعلّمه، التقنية، محتويات الحزمة',
 'شجرة-الملفات.pdf': 'هذا الملف: كل ملف مع تعليق',
}
def note(name, path):
    if name in EXACT: return EXACT[name]
    if name in GOV and 'Blender' in path: return 'محافظة ' + GOV[name] if name != 'map' else 'خريطة سوريا'
    if re.search(r'(ASSETS|SOURCES)', name, re.I) and name not in EXACT:
        g = next((v for k, v in GOV.items() if name.lower().startswith(k)), None)
        return 'مصادر أصول ' + (g or name.split('-')[0]) if g else 'مصادر أصول ' + re.sub(r'\.(md|pdf)$', '', name.rsplit('-', 1)[-1])
    if name.endswith('.blend'): return 'ملف Blender الأصلي'
    if name.endswith('.glb'): return 'تصدير النموذج للعبة'
    if name.endswith('.tscn'): return 'مشهد Godot'
    if name.endswith('.mp4') and 'Presentation' in path: return 'فيديو يُعرض داخل العرض'
    if name.endswith('.mp4'): return 'فيديو البناء'
    if name.endswith('.mp3'): return 'أغنية محافظة'
    return ''
COLLAPSE = {'Game-Assets'}
def walk(d, pre=''):
    names = os.listdir(d)
    if d == root and SELF and SELF not in names: names.append(SELF)
    names = [n[:-3] + '.pdf' if n.endswith('.md') else n for n in names]
    items = sorted(set(names), key=lambda x: (not os.path.isdir(os.path.join(d, x)), x))
    for i, n in enumerate(items):
        p = os.path.join(d, n) if os.path.exists(os.path.join(d, n)) else os.path.join(d, n[:-4] + '.md'); last = i == len(items) - 1
        br = '└── ' if last else '├── '
        c = note(n, p)
        if os.path.isdir(p) and n in COLLAPSE:
            cnt = sum(len(f) for _, _, f in os.walk(p))
            subs = '، '.join(sorted(os.listdir(p)))
            print(f'{pre}{br}{n}/  ← {c} ({cnt} ملف: {subs})'); continue
        print(f'{pre}{br}{n}{"/" if os.path.isdir(p) else ""}' + (f'  ← {c}' if c else ''))
        if os.path.isdir(p): walk(p, pre + ('    ' if last else '│   '))
print(os.path.basename(root.rstrip('/')) + '/')
walk(root)
