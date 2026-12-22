#!/usr/bin/env python3
"""يسجّل جمل زيرو الناقصة (tools/zero-lines.json) بصوت «Silent Systemus» من VIBI، ويضيف تأثير الآلة، ويكتب index.json.
  vibi_token=... python3 tools/zero-voice.py [--raw مجلد] [--redo z05,z17] [--fx]
  --raw   وين ينحفظ التسجيل الصافي قبل التأثير (وإذا موجود ما بينعاد تسجيله)     --redo  يعيد تسجيل هالأرقام     --fx  يعيد التأثير بس
المفتاح من متغيّر البيئة vibi_token وما بينكتب بأي ملف. الكلفة: كريدت لكل حرف.
"""
import argparse, json, os, pathlib, re, subprocess, sys, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
HOST, VOICE, MODEL = 'https://vibi.pro', '5AYcH1Cr8nW0XgDTtRI4', 'eleven_v4'
HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent / 'public/assets/audio/voice'
# صوت صافي + طبقة أوطى + رنين معدني خفيف + صدى قصير جداً
FX = ("[0:a]aresample=44100,aformat=channel_layouts=mono,silenceremove=start_periods=1:start_threshold=-46dB:start_silence=0.04,areverse,"
      "silenceremove=start_periods=1:start_threshold=-46dB:start_silence=0.12,areverse,highpass=f=70,asplit=3[a][b][c];"
      "[b]rubberband=pitch=0.8:formant=shifted,volume=0.55[lo];[c]aeval=exprs='val(0)*sin(2*PI*62*t)':c=same,volume=0.5[rm];[a]volume=0.8[dry];"
      "[dry][lo][rm]amix=inputs=3:normalize=0[m];[m]aecho=0.85:0.8:9|17:0.42|0.28,equalizer=f=2600:t=q:w=1.1:g=3,acompressor=threshold=-20dB:ratio=3:attack=5:release=90[o]")


def api(method, path, body=None):
    q = urllib.request.Request(HOST + path, method=method, data=json.dumps(body, ensure_ascii=False).encode() if body else None,
                               headers={'xi-api-key': os.environ['vibi_token'], 'Content-Type': 'application/json', 'User-Agent': 'curl/8'})
    with urllib.request.urlopen(q, timeout=60) as r:
        return json.load(r)


def record(text, dst):
    j = api('POST', f'/v1/text-to-speech/{VOICE}', {'text': text, 'provider': 'elevenlabs', 'model_id': MODEL, 'language_code': 'ar',
                                                    'voice_settings': {'stability': 0.5, 'similarity_boost': 0.75, 'speed': 1.0}})
    for _ in range(150):
        time.sleep(2)
        h = api('GET', f"/v1/history/{j['id']}")
        if h['status'] == 'failed':
            raise RuntimeError(h.get('error'))
        if h['status'] == 'completed':
            with urllib.request.urlopen(urllib.request.Request(h['result']['audio_url'], headers={'User-Agent': 'curl/8'}), timeout=60) as r:
                dst.write_bytes(r.read())
            return
    raise RuntimeError('timeout')


def ff(*a):
    return subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-y', *map(str, a)], capture_output=True, text=True, check=True).stderr


def effect(src, dst):
    wav = src.with_suffix('.fx.wav')
    ff('-i', src, '-filter_complex', FX, '-map', '[o]', wav)
    lufs = float(re.findall(r'I:\s+(-?[\d.]+) LUFS', ff('-i', wav, '-af', 'apad=pad_dur=1,ebur128', '-f', 'null', '-'))[-1])  # كل الجمل بنفس العلوّ
    ff('-i', wav, '-af', f'volume={-16 - lufs:.2f}dB,alimiter=limit=0.8:level=0', '-ac', 1, '-ar', 44100, '-b:a', '64k', dst)
    wav.unlink()


def secs(p):
    return round(float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(p)], capture_output=True, text=True, check=True).stdout), 2)


ap = argparse.ArgumentParser(); ap.add_argument('--raw', default='/tmp/zero-raw'); ap.add_argument('--redo', default=''); ap.add_argument('--fx', action='store_true')
A = ap.parse_args(); RAW = pathlib.Path(A.raw); RAW.mkdir(parents=True, exist_ok=True); OUT.mkdir(parents=True, exist_ok=True)
lines, redo = json.loads((HERE / 'zero-lines.json').read_text('utf8')), set(filter(None, A.redo.split(',')))


def one(l):
    raw, dst = RAW / f"{l['id']}.mp3", OUT / f"{l['id']}.mp3"
    try:
        new = l['id'] in redo or not raw.exists()
        if new: record(l['spoken'], raw)
        if new or A.fx or not dst.exists(): effect(raw, dst)
        return None
    except Exception as e:
        return f"{l['id']}: {e}"


with ThreadPoolExecutor(4) as ex:
    bad = [b for b in ex.map(one, lines) if b]
for f in OUT.glob('z*.mp3'):
    if f.stem not in {l['id'] for l in lines}: f.unlink()
idx = {l['text']: [l['id'], secs(OUT / f"{l['id']}.mp3")] for l in lines if (OUT / f"{l['id']}.mp3").exists()}
(OUT / 'index.json').write_text(json.dumps(idx, ensure_ascii=False, separators=(',', ':')) + '\n', 'utf8')
print(f'{len(idx)}/{len(lines)} جملة مسجّلة', *bad, sep='\n'); sys.exit(bool(bad))
