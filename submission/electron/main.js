// ردع الظلام — غلاف ويندوز أصلي (Electron) يشغّل نسخة اللعبة المحلية بلا متصفح وبلا إنترنت
const { app, BrowserWindow, protocol, net, Menu, shell } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');
const fs = require('fs');

const ROOT = path.join(__dirname, 'game'); // نسخة dist المبنية
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true, allowServiceWorkers: false } }]);

function resolveFile(url) {
  const u = new URL(url);
  let p = decodeURIComponent(u.pathname);
  let f = path.normalize(path.join(ROOT, p));
  if (!f.startsWith(ROOT)) return null;
  try { if (fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); } catch { return null; }
  return fs.existsSync(f) ? f : null;
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280, height: 720, minWidth: 800, minHeight: 450,
    backgroundColor: '#000000', title: 'ردع الظلام', autoHideMenuBar: true,
    icon: path.join(__dirname, 'icon.png'),
    webPreferences: { contextIsolation: true, sandbox: true }
  });
  Menu.setApplicationMenu(null);
  win.maximize();
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('app://')) return { action: 'allow' };
    shell.openExternal(url); return { action: 'deny' };
  });
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') win.setFullScreen(!win.isFullScreen());
    if (input.type === 'keyDown' && input.key === 'Escape' && win.isFullScreen()) win.setFullScreen(false);
  });
  win.loadURL('app://radaa/index.html');
}

app.whenReady().then(() => {
  protocol.handle('app', (req) => {
    const f = resolveFile(req.url);
    if (!f) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(f).toString());
  });
  createWindow();
});
app.on('window-all-closed', () => app.quit());
