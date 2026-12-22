// ينسخ مجلد كل محافظة إلى dist/games/ ، ثم ينسخ games.json
import { execSync } from 'child_process';
import { readFileSync, writeFileSync, mkdirSync, rmSync, readdirSync, statSync, cpSync } from 'fs';
import { join } from 'path';
const reg = JSON.parse(readFileSync('games.json', 'utf8'));
const out = process.cwd() + '/dist/games'; rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const ROOT = execSync('git rev-parse --show-toplevel').toString().trim();
const sh = (c) => execSync(c, { cwd: ROOT, stdio: ['ignore', 'pipe', 'inherit'] }).toString();
// كل المحافظات بنفس الفرع: idlib/ aleppo/ hama/ homs/ damascus/ بجذر المستودع
const stamp = {};
for (const s of reg.sources) {
  cpSync(join(ROOT, s.dir), join(out, s.dir), { recursive: true, filter: (p) => !/node_modules/.test(p) });
  stamp[s.dir] = sh(`git log -1 --format=%h·%cs -- ${s.dir}`).trim();
  console.log('✓', s.dir, stamp[s.dir]);
}
// صفحات ومجلدات ما بيفتحها أي عالم أو لعبة (games.json exclude) + كل مجلدات test/tests: ما بتنشحن
for (const x of reg.exclude || []) { rmSync(join(out, x), { recursive: true, force: true }); console.log('− ', x); }
(function prune(d) { for (const f of readdirSync(d)) { const p = join(d, f); if (!statSync(p).isDirectory()) continue; if (f === 'test' || f === 'tests') { rmSync(p, { recursive: true, force: true }); console.log('− ', p.slice(out.length + 1)); } else prune(p); } })(out);
delete reg.exclude;
reg.stamp = stamp; reg.built = new Date().toISOString();
writeFileSync('dist/games.json', JSON.stringify(reg));
// تخفيف الألعاب للأجهزة الضعيفة (جودة تلقائية، three محلي، خطوط غير معطِّلة)
await import('./optimize-games.mjs');
