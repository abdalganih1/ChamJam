// ينشر dist على مشروع Pages المستقل radaa-syria (https://syria.md2.dev).
// من مجلد خارج مشروع Vite، حتى ما يخلط wrangler إعداداتنا بإعداداته
import { execSync } from 'child_process';
import { mkdtempSync, cpSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
const dir = mkdtempSync(join(tmpdir(), 'radaa-deploy-'));
cpSync('dist', join(dir, 'dist'), { recursive: true });
cpSync('cloud', dir, { recursive: true });
execSync('npx --yes wrangler@3 pages deploy --branch main --commit-dirty=true', { cwd: dir, stdio: 'inherit' });
