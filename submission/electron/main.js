// ردع الظلام — غلاف ويندوز أصلي (Electron) يشغّل نسخة اللعبة المحلية بلا متصفح وبلا إنترنت
const { app, BrowserWindow, protocol, net, Menu, shell, dialog } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');
const fs = require('fs');

// سجل أخطاء: %APPDATA%\RadaaAlZalam\radaa-log.txt
let LOG = null;
function log(...a) {
  try {
    if (!LOG) { const d = app.getPath('userData'); fs.mkdirSync(d, { recursive: true }); LOG = path.join(d, 'radaa-log.txt'); }
    fs.appendFileSync(LOG, new Date().toISOString() + ' ' + a.map(String).join(' ') + '\n');
  } catch (e) {}
}
process.on('uncaughtException', (e) => { log('uncaught', e && e.stack || e); try { dialog.showErrorBox('ردع الظلام', String(e && e.stack || e)); } catch (_) {} });

// وضع آمن: --safe أو بعد انهيار كرت الشاشة مرة → بلا تسريع عتادي
const SAFE_FLAG = path.join(app.getPath('userData'), 'safe-mode');
try { fs.rmSync(SAFE_FLAG, { force: true }); } catch (_) {}   // لا نتذكّر الوضع الآمن: كل تشغيل عادي يستعمل كرت الشاشة
const safe = process.argv.includes('--safe');
if (safe) { app.disableHardwareAcceleration(); log('safe mode'); }
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');
app.commandLine.appendSwitch('force_high_performance_gpu');   // لابتوبات الألعاب: استعمل كرت الشاشة المنفصل
app.commandLine.appendSwitch('ignore-gpu-blocklist');

const ROOT = path.join(__dirname, 'game');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.gif': 'image/gif',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav',
  '.mp4': 'video/mp4', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.webmanifest': 'application/manifest+json', '.geojson': 'application/json', '.wasm': 'application/wasm' };

function resolveFile(url) {
  const u = new URL(url);
  let f = path.normalize(path.join(ROOT, decodeURIComponent(u.pathname)));
  if (!f.startsWith(ROOT)) return null;
  try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); } catch { return null; }
  return fs.existsSync(f) ? f : null;
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 720, minWidth: 800, minHeight: 450,
    backgroundColor: '#000000', title: 'Radaa Al-Zalam', autoHideMenuBar: true, show: false,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { contextIsolation: true, sandbox: false }
  });
  Menu.setApplicationMenu(null);
  win.once('ready-to-show', () => { win.maximize(); win.show(); });
  setTimeout(() => { if (!win.isDestroyed() && !win.isVisible()) { win.maximize(); win.show(); } }, 4000);
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('app://')) return { action: 'allow' };
    shell.openExternal(url); return { action: 'deny' };
  });
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') win.setFullScreen(!win.isFullScreen());
    if (input.type === 'keyDown' && input.key === 'Escape' && win.isFullScreen()) win.setFullScreen(false);
  });
  win.webContents.on('render-process-gone', (e, d) => { log('renderer gone', d.reason); if (d.reason !== 'clean-exit') win.reload(); });
  win.webContents.on('did-fail-load', (e, code, desc, url) => log('fail-load', code, desc, url));
  win.loadURL('app://radaa/index.html');
}

app.on('child-process-gone', (e, d) => {
  log('child gone', d.type, d.reason);
  if (d.type === 'GPU' && !safe) {   // كرت الشاشة انهار: التشغيل التالي يكون بلا تسريع عتادي
  }
});

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
else app.whenReady().then(() => {
  log('start', process.versions.electron, process.platform, process.arch, 'safe=' + safe, 'root=' + ROOT);
  protocol.handle('app', async (req) => {
    try {
      const f = resolveFile(req.url);
      if (!f) return new Response('Not found', { status: 404 });
      const data = await fs.promises.readFile(f);
      return new Response(data, { headers: { 'content-type': MIME[path.extname(f).toLowerCase()] || 'application/octet-stream' } });
    } catch (e) { log('protocol', req.url, e && e.stack || e); return new Response('error', { status: 500 }); }
  });
  createWindow();
}).catch((e) => { log('ready', e && e.stack || e); dialog.showErrorBox('ردع الظلام', String(e)); });
app.on('window-all-closed', () => app.quit());
