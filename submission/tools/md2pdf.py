# يحوّل كل ملفات .md في الحزمة إلى PDF عبر محرك md2.dev (عربية صحيحة) ثم يحذف ملف md
import os, re, sys, time, json, urllib.request, urllib.error
API = os.environ.get('MD2_API', 'https://md2.dev/v1/convert')
def convert(md, name):
    ar = len(re.findall(r'[\u0600-\u06FF]', md)); lat = len(re.findall(r'[A-Za-z]', md))
    body = json.dumps({'markdown': md, 'format': 'pdf', 'filename': name,
                       'options': {'direction': 'rtl' if ar >= lat * 0.3 else 'ltr'}}).encode()
    for attempt in range(8):
        req = urllib.request.Request(API, data=body, headers={'Content-Type': 'application/json', 'User-Agent': 'radaa-build'})
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                data = r.read()
                if data[:4] == b'%PDF': return data
                raise RuntimeError('not a pdf')
        except urllib.error.HTTPError as e:
            wait = int(e.headers.get('Retry-After') or 10) if e.code in (429, 503, 504) else None
            if wait is None: raise RuntimeError(f'{e.code} {e.read()[:200]}')
            time.sleep(min(wait, 60))
        except (urllib.error.URLError, TimeoutError, RuntimeError):
            time.sleep(8)
    raise RuntimeError('md2 failed: ' + name)
n = 0
for root in sys.argv[1:]:
    for dp, _, fs in os.walk(root):
        for f in sorted(fs):
            if not f.lower().endswith('.md'): continue
            p = os.path.join(dp, f)
            pdf = convert(open(p, encoding='utf-8').read(), f[:-3])
            open(p[:-3] + '.pdf', 'wb').write(pdf); os.remove(p); n += 1
            print('pdf', os.path.relpath(p[:-3] + '.pdf', root)); time.sleep(6.5)   # حدّ الضيف: 10 PDF بالدقيقة
print('md2pdf:', n, 'files')
