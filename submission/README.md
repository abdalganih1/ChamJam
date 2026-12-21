# حزمة التسليم (ChamJam 2026)
سكربت واحد يبني كل شيء ويرفعه إلى R2:
**https://pub-644c69c8d7454f63a376767d070558e9.r2.dev/radaa/chamjam-2026/index.html**

```bash
bash submission/build.sh                       # كل شيء (ويب، أندرويد، آيفون، ويندوز، وثائق، كود، ضغط، رفع)
bash submission/build.sh docs zip upload       # بعد تعديل تقارير/فيديوهات/عرض في /mnt/project-files فقط
bash submission/build.sh web android windows ios source zip upload   # بعد تعديل أي لعبة
```

- الويب يُبنى من فرع الخريطة `claude/project-thread-9h83pj` (collect.mjs يجمع آخر نسخة من فرع كل محافظة)، فأي لعبة تُحدَّث في فرعها تدخل الحزمة تلقائياً عند إعادة البناء.
- الوثائق والتقارير والفيديوهات تُنسخ من `/mnt/project-files` (reports, presentation, promo-video/final, blender-video, music).
- نص الشرح للحكّام: `submission/docs/README.md` (يصبح `اقرأني-أولاً.md`).
- مفتاح توقيع أندرويد في `/mnt/project-files/submission/signing/` ولا يُرفع ولا يُضاف للمستودع (يلزم نفسه لتحديث التطبيق فوق القديم).
- الرفع عبر S3 API لـR2 (يدعم الملفات الكبيرة) بمفاتيح مشتقة من `CLOUDFLARE_API_TOKEN`.
