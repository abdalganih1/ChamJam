# ضغط بـ Python zipfile: أسماء الملفات العربية تُعلَّم UTF-8 فتظهر صحيحة على ويندوز
# zipdir.py OUT.zip CWD [--store] [--exclude PREFIX]... PATH...
import os, sys, zipfile
a = sys.argv[1:]; out, cwd = os.path.abspath(a[0]), a[1]; a = a[2:]
store, excl, paths = False, [], []
while a:
    x = a.pop(0)
    if x == '--store': store = True
    elif x == '--exclude': excl.append(a.pop(0))
    else: paths.append(x)
os.chdir(cwd)
if os.path.exists(out): os.remove(out)
comp = zipfile.ZIP_STORED if store else zipfile.ZIP_DEFLATED
def files(p):
    if os.path.isfile(p): yield p; return
    for r, ds, fs in os.walk(p):
        ds.sort()
        for f in sorted(fs): yield os.path.join(r, f)
with zipfile.ZipFile(out, 'w', comp, compresslevel=6 if not store else None, allowZip64=True) as z:
    for p in paths:
        for f in files(p):
            n = os.path.normpath(f).replace(os.sep, '/')
            if n.startswith('./'): n = n[2:]
            if any(n.startswith(e) for e in excl) or os.path.abspath(f) == out: continue
            z.write(f, n)
print('zip', os.path.basename(out), round(os.path.getsize(out) / 1048576, 1), 'MB')
