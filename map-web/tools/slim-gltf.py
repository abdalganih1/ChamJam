# تخفيف ملفات glTF بلا ما يتغيّر شكلها: صور WebP، وأرقام المواقع مدوّرة لأقرب جزء صغير حتى تنضغط
import sys,json,base64,io,struct,math,gzip
import numpy as np
from PIL import Image
def step(maxabs,bits): return 2.0**(math.ceil(math.log2(max(maxabs,1e-6)))-bits)
for src,dst,maxpx,q in [(a.split('|')+["512","78"])[:4] for a in sys.argv[1:]]:
    raw=open(src,'rb').read(); j=json.loads(raw); maxpx=int(maxpx); q=int(q)
    data=bytearray(base64.b64decode(j['buffers'][0]['uri'].split(',',1)[1])); imgv={}
    for i in j.get('images',[]):
        if 'bufferView' in i: bv=j['bufferViews'][i['bufferView']]; b=bytes(data[bv.get('byteOffset',0):bv.get('byteOffset',0)+bv['byteLength']])
        else: b=base64.b64decode(i['uri'].split(',',1)[1])
        im=Image.open(io.BytesIO(b)); sz=im.size
        if max(im.size)>maxpx: im.thumbnail((maxpx,maxpx),Image.LANCZOS)
        im=im.convert('RGBA' if im.mode in('RGBA','LA','P') and 'A' in im.convert('RGBA').getbands() and im.mode!='RGB' and im.convert('RGBA').getextrema()[3][0]<255 else 'RGB'); o=io.BytesIO(); im.save(o,'WEBP',quality=q,method=6); nb=o.getvalue()
        if len(nb)<len(b): i['mimeType']='image/webp'; b=nb
        print('  img',sz,'->',im.size,len(b)//1024,'KB')
        if 'bufferView' in i: imgv[i['bufferView']]=b
        else: i['uri']='data:%s;base64,%s'%(i['mimeType'],base64.b64encode(b).decode())
    seen=set()
    for m in j['meshes']:
        for p in m['primitives']:
            for k,ai in p['attributes'].items():
                a=j['accessors'][ai]
                if ai in seen or a['componentType']!=5126 or k.split('_')[0] not in('POSITION','NORMAL','TEXCOORD'): continue
                seen.add(ai); n={'VEC2':2,'VEC3':3}[a['type']]; bv=j['bufferViews'][a['bufferView']]
                assert bv.get('byteStride',n*4)==n*4,'interleaved'
                off=bv.get('byteOffset',0)+a.get('byteOffset',0); v=np.frombuffer(bytes(data[off:off+a['count']*n*4]),'<f4').copy()
                if k=='POSITION':
                    ref=max(abs(x) for x in a['min']+a['max']); s=step(ref,13)
                elif k=='NORMAL': s=1/128
                else: s=1/2048
                r=(np.round(v/s)*s).astype('<f4')+0.0
                if k=='POSITION': v3=r.reshape(-1,3); a['min']=[float(x) for x in v3.min(0)]; a['max']=[float(x) for x in v3.max(0)]
                data[off:off+a['count']*n*4]=r.astype('<f4').tobytes()
    # إعادة الرصّ: كل قسم لحاله
    out=bytearray()
    for i,bv in enumerate(j['bufferViews']):
        b=imgv.get(i) or bytes(data[bv.get('byteOffset',0):bv.get('byteOffset',0)+bv['byteLength']])
        while len(out)%12: out.append(0)
        bv['byteOffset']=len(out); bv['byteLength']=len(b); out+=b
    while len(out)%4: out.append(0)
    j['buffers'][0]={'byteLength':len(out),'uri':'data:application/octet-stream;base64,'+base64.b64encode(out).decode()}
    nb=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode(); open(dst,'wb').write(nb)
    print(src.split('/')[-1],'raw',len(raw)//1024,'->',len(nb)//1024,' gz',len(gzip.compress(raw,6))//1024,'->',len(gzip.compress(nb,6))//1024)
