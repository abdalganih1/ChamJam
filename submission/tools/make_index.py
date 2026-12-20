# يولّد صفحة index.html عربية لحزمة التسليم على R2 (روابط مباشرة لكل ملف وحجمه)
import os, sys, html, datetime
from urllib.parse import quote
out, base, dest = sys.argv[1], sys.argv[2].rstrip('/'), sys.argv[3]

SECTIONS = [
    ('Windows', '🪟 ويندوز', 'فك الضغط ثم شغّل RadaaAlZalam.exe — تعمل اللعبة أصلياً بلا متصفح وبلا إنترنت.'),
    ('Android', '🤖 أندرويد', 'نزّل RadaaAlZalam.apk على الهاتف واسمح بالتثبيت من مصادر غير معروفة.'),
    ('iPhone', '🍎 آيفون', 'افتح الرابط في Safari ← مشاركة ← «إضافة إلى الشاشة الرئيسية». ومعه مشروع Xcode جاهز.'),
    ('Web', '🌐 نسخة الويب', 'العب مباشرة: radaa-map.pages.dev — أو نزّل النسخة الكاملة لتشغيلها من أي خادم.'),
    ('Source', '💻 الكود المصدري', 'الخريطة وكل ألعاب المحافظات الخمس وسكربتات بلندر وأدوات البناء.'),
    ('Presentation', '🎤 العرض التقديمي', 'ملف PowerPoint ونسخة PDF ونص المقدّمين.'),
    ('Videos', '🎬 الفيديوهات', 'الفيديو الترويجي والتشويقي.'),
    ('Assets-Sources', '📜 مصادر الأصول والتراخيص', 'كل أصل غير مصنوع بأيدينا موثّق المصدر والترخيص.'),
]
ZIPPED = [('Assets-Blender', '🧊 أصول بلندر', 'كل نموذج: سكربته و.blend و.glb وفيديو بنائه.'),
          ('Reports', '📊 تقارير التدقيق', 'تقارير PDF مع لقطات الشاشة.'),
          ('Music', '🎵 الموسيقى', 'أبحاث الألحان وتجارب الموسيقى الخلفية.')]

def size(n):
    for u in ('B', 'KB', 'MB', 'GB'):
        if n < 1024: return f'{n:.0f} {u}' if u == 'B' else f'{n:.1f} {u}'
        n /= 1024
    return f'{n:.1f} TB'

def link(rel): return base + '/' + quote(rel)

rows = []
for d, t, desc in SECTIONS:
    p = os.path.join(out, d)
    if not os.path.isdir(p): continue
    files = []
    for root, _, fs in os.walk(p):
        for f in sorted(fs):
            full = os.path.join(root, f); rel = os.path.relpath(full, out)
            files.append(f'<li><a href="{link(rel)}">{html.escape(os.path.relpath(full, p))}</a> <span dir="ltr">{size(os.path.getsize(full))}</span></li>')
    extra = '<li><a href="https://radaa-map.pages.dev">▶ العب الآن: radaa-map.pages.dev</a></li>' if d == 'Web' else ''
    rows.append(f'<section><h2>{t}</h2><p>{desc}</p><ul>{extra}{"".join(files)}</ul></section>')
for d, t, desc in ZIPPED:
    p = os.path.join(out, d)
    if not os.path.isdir(p): continue
    tot = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(p) for f in fs)
    rows.append(f'<section><h2>{t}</h2><p>{desc}</p><ul><li><a href="{link(d + ".zip")}">{d}.zip</a> <span dir="ltr">{size(tot)}</span></li></ul></section>')

full = os.path.join(os.path.dirname(out), os.path.basename(out) + '.zip')
big = f'<a class="big" href="{link(os.path.basename(full))}">⬇ الحزمة الكاملة في ملف واحد (<bdi dir="ltr">{size(os.path.getsize(full))}</bdi>)</a>' if os.path.exists(full) else ''
readme = f'<a href="{link("اقرأني-أولاً.md")}">📖 اقرأني أولاً: شرح ما بنيناه</a>'
stamp = datetime.datetime.utcnow().strftime('%Y-%m-%d %H:%M UTC')

page = f'''<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>ردع الظلام — حزمة التسليم ChamJam 2026</title>
<style>
body{{margin:0;background:#05060f;color:#e8ecff;font:16px/1.7 system-ui,"Segoe UI",Tahoma,sans-serif}}
main{{max-width:960px;margin:auto;padding:24px}}
h1{{font-size:2.2rem;margin:.2em 0;background:linear-gradient(90deg,#3ef0ff,#ff4fd8);-webkit-background-clip:text;color:transparent}}
.sub{{color:#9aa3c7}} a{{color:#3ef0ff;text-decoration:none}} a:hover{{text-decoration:underline}}
.big{{display:inline-block;margin:14px 0;padding:12px 20px;border-radius:12px;background:#f5b335;color:#111;font-weight:700}}
.grid{{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px;margin-top:18px}}
section{{background:#0d1024;border:1px solid #232a55;border-radius:14px;padding:14px 18px}}
h2{{margin:.1em 0;font-size:1.2rem}} section p{{color:#9aa3c7;margin:.3em 0 .6em;font-size:.92rem}}
ul{{margin:0;padding:0 1.1em}} li span{{color:#6f7799;font-size:.85em}}
</style></head><body><main>
<h1>ردع الظلام</h1>
<div class="sub">لعبة مغامرات تعليمية (STEM) في عالم سوري — حزمة التسليم لمسابقة ChamJam 2026 · تكنو إنجاز</div>
<p>{readme} · <a href="https://radaa-map.pages.dev">▶ العب على الويب</a></p>
{big}
<div class="grid">{"".join(rows)}</div>
<p class="sub" style="margin-top:24px">آخر تحديث: {stamp}</p>
</main></body></html>'''
open(dest, 'w', encoding='utf-8').write(page)
print('index →', dest)
