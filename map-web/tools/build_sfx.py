#!/usr/bin/env python3
"""يبني مؤثرات اللعبة وأجواء المحافظات من تسجيلات حقيقية على freesound.org (كلها رخصة CC0).
الاستعمال: python3 -I tools/build_sfx.py [مجلد التنزيل]   ثم يكتب public/assets/audio/{sfx,amb} وجدول المصادر AUDIO_SFX_SOURCES.md
"""
import json, os, subprocess, sys
from array import array

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'public', 'assets', 'audio')
RAW = sys.argv[1] if len(sys.argv) > 1 else '/tmp/sfx-raw'
SR = 44100

# الاسم: (رقم الملف، ملف المعاينة، صاحبه، بداية، طول، فلتر إضافي، شدّة أعلى 60 مللي ثانية dBFS، شو هو)
SFX = {
  'tap':    (878238, '878/878238_19512113', 'Qvantor', 0, .2, '', -17, 'نقرة زر'),
  'pick':   (676457, '676/676457_2578040', 'NearTheAtmoshphere', .06, .18, 'lowpass=f=6000', -19, 'التقاط قطعة خشب'),
  'drop':   (822567, '822/822567_71257', 'qubodup', 0, .32, '', -16, 'تركيب قطعة خشب'),
  'ok':     (614832, '614/614832_1951924', 'arseniiv', 0, 1.2, 'lowpass=f=9000', -17, 'رنّة كريستال: صح'),
  'bad':    (844147, '844/844147_10594370', 'Mihacappy', 0, .7, 'lowpass=f=1800,asetrate=44100*0.85,aresample=44100', -17, 'خطأ ناعم'),
  'done':   (632663, '632/632663_13504080', 'xkeril', 0, 1.3, '', -17, 'نجاح خطوة'),
  'xp':     (878620, '878/878620_19512113', 'Qvantor', 0, 1.1, 'lowpass=f=8000', -20, 'عدّ النجوم والنقاط'),
  'horn':   (799291, '799/799291_17211552', 'thet00nedl00n', .08, 2.6, '', -16, 'زمّور قطار'),
  'train':  (339038, '339/339038_1147184', 'csaszi', 9, 6, 'lowpass=f=5000', -20, 'عجلات القطار على السكة'),
  'lever':  (506146, '506/506146_1282624', 'mitchanary', 0, 1.15, '', -16, 'ذراع وسلاسل'),
  'switch': (623712, '623/623712_13793250', 'mediatheksuche', 0, .4, '', -15, 'تحويلة حديد'),
  'light':  (391699, '391/391699_149792', 'JPolito', 0, .18, '', -17, 'كبسة لمبة'),
  'crash':  (562198, '562/562198_12618935', 'gristi', 0, 1.5, '', -14, 'تصادم معدن'),
  'zap':    (512471, '512/512471_7372230', 'michael_grinnell', 0, .23, 'lowpass=f=9000', -18, 'شرارة كهربا'),
  'spark':  (853286, '853/853286_9129912', 'el_boss', .07, 1.2, '', -17, 'شرارة تسلا'),
  'stone':  (743262, '743/743262_71257', 'qubodup', 0, .4, '', -17, 'سحب حجر'),
  'gate':   (238891, '238/238891_4024435', 'Olichite', 0, .75, 'asetrate=44100*0.8,aresample=44100', -16, 'باب حديد'),
  'truck':  (328224, '328/328224_4973635', 'danshousestudio', 0, 3.2, '', -17, 'تشغيل شاحنة'),
  'step':   (505135, '505/505135_1282624', 'mitchanary', 0, .35, '', -24, 'خطوة على حجر'),
  'zag':    (687474, '687/687474_14983498', 'Slimane27', .18, 6.5, 'lowpass=f=9000', -19, 'زغرودة'),
  'crowd':  (340963, '340/340963_4978149', 'SoundsAreGr8', 0, 3, '', -18, 'هتاف ناس'),
  'bell':   (192761, '192/192761_475267', 'ryuuzan', .09, .85, '', -18, 'جرس دكان'),
  'plug':   (631541, '631/631541_13885154', 'greatsoundstube', .75, .55, '', -16, 'فيش كهربا'),
  'unlock': (458406, '458/458406_9159316', 'Breviceps', 1.35, 1, '', -16, 'فتح قفل'),
  'creak':  (588509, '588/588509_10507437', 'TampaJoey', 0, 1.8, '', -20, 'صرير خشب'),
  'laugh':  (609909, '609/609909_3403708', 'AntumDeluge', 0, 1.85, 'asetrate=44100*0.92,aresample=44100', -18, 'ضحكة النظام صفر'),
  'glitch': (253789, '253/253789_950925', 'Reitanna', 0, .78, 'lowpass=f=7000', -21, 'تشويش رقمي'),
  'steam':  (520071, '520/520071_10345385', 'Engineer_815', .33, 2.2, 'lowpass=f=7000', -20, 'نفخة بخار'),
  'boom':   (813979, '813/813979_17313276', 'Alliare', 0, 2.3, '', -15, 'انفجار بعيد'),
  'rip':    (676626, '676/676626_2578040', 'NearTheAtmoshphere', 0, .85, 'lowpass=f=9000', -20, 'شريط لاصق وقماش'),
  'page':   (828802, '828/828802_16800499', 'OnlyOz', 0, .55, '', -20, 'قلب ورقة'),
}
# أجواء تدور باستمرار: مقطع بطول محدّد، فيه تلاشي ثانيتين بأوله وآخره ليركب المقطع على بعضه
AMB = {
  'map':      ([(718973, '718/718973_10386277', 'clement.bernardeau', 45, 'highpass=f=70,lowpass=f=3500', 0)], 30, -33, 'هوا ليل خفيف'),
  'idlib':    ([(668654, '668/668654_1661766', 'felix.blume', 20, 'highpass=f=90', 0), (645863, '645/645863_5902878', 'BonnyOrbit', 40, 'highpass=f=200', -4)], 30, -32, 'صراصير الليل بكروم الزيتون'),
  'aleppo':   ([(819223, '819/819223_17247322', 'sounds_from_palestine', 60, 'highpass=f=110,lowpass=f=6000', 0)], 34, -31, 'سوق المسا'),
  'hama':     ([(544840, '544/544840_8031303', 'SamuelGremaud', 5, 'lowpass=f=5000', 0), (447819, '447/447819_1224849', 'courter', 30, 'highpass=f=300', -10), (437085, '437/437085_2524442', 'craigsmith', 4, 'lowpass=f=1800,asetrate=44100*0.7,aresample=44100', -9)], 30, -32, 'مي العاصي وصرير الناعورة وضفادع'),
  'homs':     ([(420659, '420/420659_3012788', 'LamaMakesMusic', 60, 'highpass=f=60,lowpass=f=6000', 0), (718973, '718/718973_10386277', 'clement.bernardeau', 80, 'highpass=f=90', -4)], 34, -32, 'محطة قطار بالليل'),
  'damascus': ([(460559, '460/460559_1287465', 'nickmaysoundmusic', 10, 'highpass=f=150', 0), (572530, '572/572530_97550', 'TRP', 5, 'highpass=f=60,lowpass=f=3000', -5)], 32, -33, 'نافورة بأرض ديار وصوت المدينة من بعيد'),
}

def fetch(i, prev):
  p = os.path.join(RAW, f'{i}.mp3')
  if not os.path.exists(p) or os.path.getsize(p) == 0:
    subprocess.run(['curl', '-sf', '-m', '60', '-o', p, f'https://cdn.freesound.org/previews/{prev}-hq.mp3'], check=True)
  return p

def pcm(args):
  return array('f', subprocess.run(['ffmpeg', '-v', 'error', *args, '-ar', str(SR), '-f', 'f32le', '-'], check=True, capture_output=True).stdout)

def main():
  os.makedirs(RAW, exist_ok=True)
  for d in ('sfx', 'amb'): os.makedirs(os.path.join(OUT, d), exist_ok=True)
  rows, info = [], {}
  for n, (i, prev, who, a, d, flt, target, what) in SFX.items():
    src = fetch(i, prev)
    af = ','.join(x for x in [flt, 'afade=t=in:d=0.004', f'afade=t=out:st={max(0, d - min(.25, d * .35)):.3f}:d={min(.25, d * .35):.3f}'] if x)
    base = ['-ss', str(a), '-t', str(d), '-i', src]
    x = pcm([*base, '-af', af, '-ac', '1']); w = int(SR * .06)
    loud = max((sum(v * v for v in x[k:k + w:4]) / (w / 4)) ** .5 for k in range(0, max(1, len(x) - w), w // 2)) or 1e-6
    peak = max(abs(v) for v in x) or 1e-6
    g = min(10 ** (target / 20) / loud, .89 / peak)
    f = os.path.join(OUT, 'sfx', n + '.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *base, '-af', f'{af},volume={g:.4f}', '-ac', '1', '-ar', str(SR), '-c:a', 'libmp3lame', '-b:a', '80k', f], check=True)
    rows.append((f'sfx/{n}.mp3', what, i, who)); info[n] = round(20 * __import__('math').log10(g), 1)
  for n, (parts, d, target, what) in AMB.items():
    ins, fc = [], []
    for k, (i, prev, who, a, flt, gain) in enumerate(parts):
      ins += ['-stream_loop', '-1', '-ss', str(a), '-t', str(d * 1.6), '-i', fetch(i, prev)]
      # كل طبقة تنضبط على مستوى واحد قبل الخلط
      fc.append(f'[{k}:a]{flt},aformat=channel_layouts=stereo:sample_rates={SR},atrim=0:{d},asetpts=N/SR/TB,loudnorm=I=-24:LRA=5:TP=-4,volume={gain}dB[l{k}]')
      rows.append((f'amb/{n}.mp3', what, i, who))
    fc.append(''.join(f'[l{k}]' for k in range(len(parts))) + f'amix=inputs={len(parts)}:normalize=0,acompressor=threshold=-26dB:ratio=3:attack=30:release=400,loudnorm=I={max(target, -24)}:LRA=4:TP=-6,volume={target + 24}dB,afade=t=in:d=2:curve=qsin,afade=t=out:st={d - 2}:d=2:curve=qsin[o]')
    f = os.path.join(OUT, 'amb', n + '.mp3')
    subprocess.run(['ffmpeg', '-v', 'error', '-y', *ins, '-filter_complex', ';'.join(fc), '-map', '[o]', '-t', str(d), '-ac', '2', '-ar', str(SR), '-c:a', 'libmp3lame', '-b:a', '72k', f], check=True)
  md = ['# مصادر المؤثرات والأجواء', '', 'كلها تسجيلات من freesound.org برخصة CC0 (ملكية عامة)، مقصوصة ومضبوطة الصوت بسكربت `tools/build_sfx.py`.', '', '| الملف | شو هو | المصدر | صاحبه |', '|---|---|---|---|']
  md += [f'| {a} | {b} | https://freesound.org/people/{w}/sounds/{i}/ | {w} |' for a, b, i, w in rows]
  open(os.path.join(HERE, '..', 'AUDIO_SFX_SOURCES.md'), 'w').write('\n'.join(md) + '\n')
  print(json.dumps(info))

main()
