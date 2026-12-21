// صفحة التسليم النهائية radaa.technoenjaz.com: ثلاثة أزرار (تحميل الأصول، اللعب + QR، لوحة المدير + QR)
// node build.mjs <مسار qrcode-generator>  → ينتج dist/
import { createRequire } from 'module';
import { mkdirSync, copyFileSync, writeFileSync, rmSync } from 'fs';
const require = createRequire(import.meta.url);
const qrcode = require(process.argv[2] || 'qrcode-generator');

const GAME = 'https://radaa-map.pages.dev/';
const DIRECTOR = 'https://radaa-map.pages.dev/#director';
const PKG = 'https://pub-644c69c8d7454f63a376767d070558e9.r2.dev/radaa/chamjam-2026/';

const qr = (url) => { const q = qrcode(0, 'M'); q.addData(url); q.make(); return q.createSvgTag({ cellSize: 6, margin: 2, scalable: true }); };

const html = `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>ردع الظلام · ChamJam 2026</title>
<meta name="description" content="ردع الظلام: لعبة مغامرات تعليمية في عالم سوري. تكنو إنجاز، ChamJam 2026">
<link rel="icon" href="icon.png"><link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta property="og:title" content="ردع الظلام · ChamJam 2026"><meta property="og:image" content="icon.png">
<style>
@font-face{font-family:Lalezar;src:url(Lalezar.woff2) format('woff2');font-display:swap}
@font-face{font-family:Cairo;src:url(Cairo.woff2) format('woff2');font-weight:200 1000;font-display:swap}
*{box-sizing:border-box;margin:0}
html,body{height:100%}
body{background:radial-gradient(ellipse at 50% -10%,#1a1145 0%,#070a1c 55%,#020308 100%);color:#e8ecff;font-family:Cairo,system-ui,sans-serif;
  display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100dvh;padding:clamp(12px,3vh,32px) 16px;overflow-x:hidden}
.stars{position:fixed;inset:0;pointer-events:none;background-image:radial-gradient(1px 1px at 20% 30%,#fff8,transparent),radial-gradient(1px 1px at 70% 20%,#fff6,transparent),radial-gradient(1.5px 1.5px at 40% 80%,#3ef0ff88,transparent),radial-gradient(1px 1px at 85% 65%,#fff5,transparent),radial-gradient(1px 1px at 10% 70%,#ff4fd866,transparent)}
header{text-align:center;margin-bottom:clamp(12px,3vh,28px);position:relative}
header img{width:clamp(52px,8vh,76px);height:auto;border-radius:18px;box-shadow:0 0 40px #3ef0ff44}
h1{font-family:Lalezar,Cairo,sans-serif;font-weight:400;font-size:clamp(2.4rem,7vh,4.2rem);line-height:1.1;background:linear-gradient(90deg,#3ef0ff,#ff4fd8);-webkit-background-clip:text;background-clip:text;color:transparent}
.sub{color:#9aa3c7;font-size:clamp(.85rem,2vh,1rem)}
main{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:clamp(10px,2vw,22px);width:min(1100px,100%);position:relative}
.card{background:#0d1024cc;border:1px solid #2a3166;border-radius:20px;padding:clamp(14px,2.4vh,24px);display:flex;flex-direction:column;align-items:center;text-align:center;gap:clamp(8px,1.5vh,14px);backdrop-filter:blur(6px)}
.card h2{font-size:clamp(1.05rem,2.6vh,1.35rem);font-weight:800}
.card p{color:#9aa3c7;font-size:clamp(.8rem,1.8vh,.95rem);line-height:1.6}
.btn{display:block;width:100%;padding:clamp(11px,2vh,16px) 12px;border-radius:14px;font-weight:800;font-size:clamp(1rem,2.4vh,1.2rem);text-decoration:none;transition:transform .15s,box-shadow .15s}
.btn:hover{transform:translateY(-2px)}
.b0{background:linear-gradient(135deg,#4ade80,#16a34a);color:#03170a;box-shadow:0 8px 30px #22c55e40}
.b1{background:linear-gradient(135deg,#f7c548,#f59e0b);color:#1a1205;box-shadow:0 8px 30px #f5b33540}
.b2{background:linear-gradient(135deg,#3ef0ff,#0db5c9);color:#04121a;box-shadow:0 8px 30px #3ef0ff40}
.b3{background:linear-gradient(135deg,#ff6be0,#a855f7);color:#14031a;box-shadow:0 8px 30px #ff4fd840}
.qr{background:#fff;border-radius:14px;padding:8px;width:clamp(110px,22vh,170px);aspect-ratio:1}
.qr svg{width:100%;height:100%;display:block}
.tag{display:inline-block;background:#2a1240;border:1px solid #ff4fd866;color:#ffc2f1;border-radius:999px;padding:4px 12px;font-size:clamp(.75rem,1.7vh,.9rem);font-weight:700}
.links{display:flex;flex-wrap:wrap;justify-content:center;gap:6px 14px;font-size:.85rem}
.links a{color:#3ef0ff;text-decoration:none}
footer{margin-top:clamp(10px,2.4vh,24px);color:#6f7799;font-size:.8rem;text-align:center;position:relative}
@media (max-height:520px){header img,.sub,.card p,.links{display:none}.qr{width:96px}h1{font-size:2rem}header{margin-bottom:8px}.card{padding:10px;gap:8px}body{padding:8px 12px}}
@media (max-width:760px){main{grid-template-columns:1fr}.qr,.card p,.links,.b0{display:none}.card{padding:14px}}
</style></head><body><div class="stars"></div>
<header><img src="icon.png" alt=""><h1>ردع الظلام</h1>
<div class="sub">لعبة مغامرات تعليمية في عالم سوري · ChamJam 2026 · تكنو إنجاز</div></header>
<main>
  <section class="card">
    <h2>⬇ تحميل ملفات التسليم</h2>
    <p>ملفات اللعبة والكود المصدري، والملف التنفيذي، والأصول المستخدمة مع مصدر كل أصل.</p>
    <a class="btn b0" href="${PKG}2-EXE/RadaaAlZalam-Windows-folder.zip" download>⚡ تحميل EXE فوري لويندوز</a>
    <a class="btn b1" href="${PKG}index.html">تحميل الأصول</a>
    <div class="links"><a href="${PKG}RadaaAlZalam-ChamJam2026.zip">الحزمة كاملة (zip)</a><a href="${PKG}1-Game-Files/RadaaAlZalam-Game-Files.zip">ملفات اللعبة</a><a href="${PKG}3-Assets.zip">الأصول</a></div>
  </section>
  <section class="card">
    <h2>▶ تشغيل اللعبة</h2>
    <p>العب من المتصفح، أو امسح الرمز بالجوال.</p>
    <a class="btn b2" href="${GAME}">العب الآن</a>
    <div class="qr" aria-label="QR اللعبة">${qr(GAME)}</div>
  </section>
  <section class="card">
    <h2>🗺 لوحة المدير</h2>
    <span class="tag">🔓 كل المراحل مفتوحة مسبقاً</span>
    <p>ادخل أي محافظة وأي لعبة فوراً بلا ترتيب.</p>
    <a class="btn b3" href="${DIRECTOR}">افتح لوحة المدير</a>
    <div class="qr" aria-label="QR لوحة المدير">${qr(DIRECTOR)}</div>
  </section>
</main>
<footer>chamjam.technoenjaz.com</footer>
</body></html>`;

rmSync('dist', { recursive: true, force: true }); mkdirSync('dist');
writeFileSync('dist/index.html', html);
for (const f of ['icon.png', 'apple-touch-icon.png', 'Lalezar.woff2', 'Cairo.woff2']) copyFileSync(f, 'dist/' + f);
writeFileSync('dist/_headers', '/*\n  Cache-Control: no-cache\n');
console.log('landing → dist/');
