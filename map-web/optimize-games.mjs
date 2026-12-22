// يمرّ على ألعاب الثريدات بعد نسخها إلى dist/games ويجعلها خفيفة على الأجهزة الضعيفة،
// بدون تعديل كود أي ثريد:
//  1) يحقن radaa-audio.js (مستويات الصوت) وradaa-net.js (العدّاد) وradaa-perf.js (الجودة) أول شيء في كل صفحة
//  2) يربط الظلال والتوهّج (bloom) بقرار الجودة
//  3) يستبدل three.js من jsdelivr بنسخة محلية مصغّرة (أسرع، وتعمل دون اتصال)
//  4) نسخ three.js المكرّرة بمجلدات vendor (نفس الملف عند أكتر من لعبة) بتصير نسخة وحدة مصغّرة
//  5) يحقن radaa-ui.css آخر شيء: خط واحد، رموز واحدة، زر واحد
import { readdirSync, statSync, readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync, rmSync } from 'fs';
import { join, relative, dirname, posix, resolve } from 'path';
import { createHash } from 'crypto';
import { transformSync } from 'esbuild';

const DIST = resolve('dist');
const GAMES = join(DIST, 'games');
const files = [];
(function walk(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(p); } })(GAMES);

// ── three.js المحلي: نسخ الملفات المطلوبة فقط مع اعتمادياتها
const T160 = resolve('node_modules/three160');
const VEND = join(DIST, 'vendor/three160');
const copied = new Set();
function copyAddon(rel) { // rel مثل postprocessing/UnrealBloomPass.js
  if (copied.has(rel)) return true;
  const src = join(T160, 'examples/jsm', rel);
  if (!existsSync(src)) return false;
  copied.add(rel);
  const out = join(VEND, 'jsm', rel); mkdirSync(dirname(out), { recursive: true });
  let code = readFileSync(src, 'utf8');
  for (const m of code.matchAll(/(?:from|import)\s*['"](\.{1,2}\/[^'"]+)['"]/g)) {
    if (!copyAddon(posix.normalize(posix.join(posix.dirname(rel), m[1])))) return false;
  }
  writeFileSync(out, patchCode(code));
  return true;
}
let threeReady = false;
function ensureThree() {
  if (threeReady) return; threeReady = true;
  mkdirSync(VEND, { recursive: true });
  copyFileSync(join(T160, 'build/three.module.min.js'), join(VEND, 'three.module.min.js'));
}

function patchCode(code) {
  return code
    // ظلال: renderer.shadowMap.enabled = true  →  حسب الجهاز
    .replace(/\.shadowMap\.enabled\s*=\s*(true|!0)(?![\w$.])/g, '.shadowMap.enabled=(self.__radaaShadows?self.__radaaShadows(!0):!0)')
    // توهّج: داخل UnrealBloomPass نفسه، يتعطّل على الأجهزة الضعيفة (EffectComposer يتخطّى الممرّ المعطّل)
    .replace(/this\.nMips\s*=\s*5(?![\d.])/g, 'this.nMips=5,(self.RADAA_PERF&&!self.RADAA_PERF.bloom&&(this.enabled=!1))');
}

const stats = { html: 0, js: 0, cdn: 0, fonts: 0, keptCdn: 0 };
for (const f of files) {
  const isHtml = f.endsWith('.html'), isJs = f.endsWith('.js') || f.endsWith('.mjs'), isCss = f.endsWith('.css');
  if (!isHtml && !isJs && !isCss) continue;
  if (/\/(test|tests|tools)\//.test(f)) continue;
  let s = readFileSync(f, 'utf8'); const before = s;
  if (!isJs) s = s.replace(/@font-face\s*\{[^}]*(Cairo|Lalezar)[^}]*\}/g, ''); // radaa-ui.css بيعرّفهم
  if (!isCss) s = patchCode(s);
  if (isHtml) {
    const rel = posix.relative(dirname(f).split('\\').join('/'), DIST.split('\\').join('/')) || '.';
    // three@0.160 من jsdelivr → محلي (فقط إذا كل الإضافات المستوردة موجودة محلياً)
    if (/cdn\.jsdelivr\.net\/npm\/three@0\.160\.0\//.test(s)) {
      const addons = [...new Set([...s.matchAll(/three\/addons\/([\w/.-]+\.js)/g)].map((m) => m[1]))];
      // صفحات تستورد ملفات JS خارجية: نفحص استيراداتها أيضاً
      for (const m of s.matchAll(/<script[^>]+src=["']([^"':]+\.js)["']/g)) {
        const p = join(dirname(f), m[1]); if (existsSync(p)) for (const a of readFileSync(p, 'utf8').matchAll(/three\/addons\/([\w/.-]+\.js)/g)) addons.push(a[1]);
      }
      for (const m of s.matchAll(/from\s*['"](\.{1,2}\/[^'"]+\.js)['"]/g)) {
        const p = join(dirname(f), m[1]); if (existsSync(p)) for (const a of readFileSync(p, 'utf8').matchAll(/three\/addons\/([\w/.-]+\.js)/g)) addons.push(a[1]);
      }
      ensureThree();
      if (addons.every(copyAddon)) {
        s = s.replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.160\.0\/build\/three\.module(\.min)?\.js/g, `${rel}/vendor/three160/three.module.min.js`)
          .replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/three@0\.160\.0\/examples\/jsm\//g, `${rel}/vendor/three160/jsm/`);
        stats.cdn++;
      } else stats.keptCdn++;
    }
    // شكل واحد (radaa-ui.css): بلا خطوط Google، وبلا نسخ محلية مكرّرة من Cairo/Lalezar
    s = s.replace(/<link[^>]*fonts\.(googleapis|gstatic)\.com[^>]*>\s*/g, () => { stats.fonts++; return ''; });
    if (!s.includes('radaa-ui.css')) {
      const ui = `<link rel="preload" as="font" type="font/woff2" crossorigin href="${rel}/assets/fonts/Cairo-Variable.woff2"><link rel="stylesheet" href="${rel}/radaa-ui.css">`;
      s = /<\/head>/i.test(s) ? s.replace(/<\/head>/i, (m) => ui + m) : s.replace(/<body[^>]*>/i, (m) => ui + m);
    }
    // محرّك الجودة أول شيء في الصفحة
    if (!s.includes('radaa-perf.js')) {
      const tag = `<script src="${rel}/radaa-audio.js"></script><script src="${rel}/radaa-net.js"></script><script src="${rel}/radaa-perf.js"></script>`;
      if (/<head[^>]*>/i.test(s)) s = s.replace(/<head[^>]*>/i, (m) => m + tag);
      else if (/<html[^>]*>/i.test(s)) s = s.replace(/<html[^>]*>/i, (m) => m + tag);
      else s = tag + s;
    }
    // زيرو + حقيبة الأدوات (خطة المسابقة): يُحمَّلان مؤجَّلين بعد محرّك الجودة، في كل صفحة لعبة
    if (!s.includes('radaa-zero.js')) {
      const tag = `<script defer src="${rel}/radaa-zero.js"></script><script defer src="${rel}/radaa-tools.js"></script>`;
      s = s.includes('radaa-perf.js"></script>') ? s.replace(/radaa-perf\.js"><\/script>/, (m) => m + tag) : tag + s;
    }
  }
  if (s !== before) { writeFileSync(f, s); isHtml ? stats.html++ : stats.js++; }
}
console.log('optimize:', JSON.stringify(stats), 'three addons:', copied.size);
// خطوط العوالم المحلية صارت بلا استعمال
for (const d of ['aleppo/hub/fonts', 'idlib/world/fonts', 'hama/assets/fonts', 'damascus/dist/fonts']) if (existsSync(join(GAMES, d))) for (const f of readdirSync(join(GAMES, d))) if (/Cairo|Lalezar/.test(f)) rmSync(join(GAMES, d, f));

// ── three.js المرفق مع كل لعبة: نفس الملف = رابط واحد، فبينزل مرة وحدة لكل المحافظات
{
  const md5 = (f) => createHash('md5').update(readFileSync(f)).digest('hex'), shared = {}, drop = new Set();
  if (existsSync(join(VEND, 'three.module.min.js'))) shared[md5(join(VEND, 'three.module.min.js'))] = join(VEND, 'three.module.min.js');
  for (const f of files) {
    if (!f.endsWith('.html') || !existsSync(f)) continue;
    let s = readFileSync(f, 'utf8'); const m = /"three"\s*:\s*"(\.[^"]*vendor\/three\.module(?:\.min)?\.js)"/.exec(s); if (!m) continue;
    const src = resolve(dirname(f), m[1]); if (!existsSync(src)) continue;
    const h = md5(src);
    if (!shared[h]) {
      const rev = /REVISION\s*=\s*['"](\d+)/.exec(readFileSync(src, 'utf8')), out = join(DIST, 'vendor', 'three' + (rev ? rev[1] : h.slice(0, 6)), 'three.module.min.js');
      mkdirSync(dirname(out), { recursive: true });
      const code = readFileSync(src, 'utf8'); writeFileSync(out, /\.min\.js$/.test(src) ? code : transformSync(code, { minify: true, format: 'esm', legalComments: 'inline' }).code); shared[h] = out;
    }
    s = s.replace(m[1], posix.relative(dirname(f), shared[h])); writeFileSync(f, s); drop.add(src);
  }
  for (const f of drop) rmSync(f, { force: true });
  console.log('three مشترك:', Object.keys(shared).length, 'نسخ بدل', drop.size + 1);
}
