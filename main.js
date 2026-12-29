// 小c 桌面版（無語音）：桌面角色＋遊戲查詢。不連任何自架伺服器，不需要金鑰。
const { app, BrowserWindow, ipcMain, screen, Tray, Menu, nativeImage, globalShortcut, desktopCapturer, clipboard, shell, dialog, net } = require('electron');
const path = require('path'), fs = require('fs');
if (!app.requestSingleInstanceLock()) app.quit();
const data = f => path.join(app.getPath('userData'), f);
let cfg = { size: 560, top: true, price: true, scanKey: 'F6', brain: '', realm: 'intl', twLeague: '', disp: '', upd: true, seen: 0, x: null, y: null };
const load = () => { try { Object.assign(cfg, JSON.parse(fs.readFileSync(data('config.json'), 'utf8'))); } catch {} };
const save = () => { try { fs.mkdirSync(app.getPath('userData'), { recursive: true }); fs.writeFileSync(data('config.json'), JSON.stringify(cfg)); } catch {} };
// a short record for finding problems: what was looked up and how long it took. It stays on this computer
let lines = 0; const log = (...a) => { if (lines++ > 400) return; try { fs.appendFileSync(process.env.XC_LOG || data('log.txt'), new Date().toLocaleString('sv') + '  ' + a.join(' ') + '\r\n'); } catch {} };
let win, setw, askw, gw, tray, drag = null;
const pub = () => ({ size: cfg.size, top: cfg.top, price: cfg.price, scanKey: cfg.scanKey, disp: cfg.disp, upd: cfg.upd, brain: cfg.brain, hasPrice: look.hasPrice(), realm: cfg.realm, twLeague: cfg.twLeague, twState: look.twState() });
const tell = (ch, m) => { for (const w of [win, ch === 'cfg' && setw]) if (w && !w.isDestroyed()) w.webContents.send(ch, m); };
const look = require('./lookup')({ app, BrowserWindow, screen, clipboard, shell, net, nativeImage, log, cfg: () => cfg, tell, pet: () => win });
app.on('will-quit', () => look.stop());

/* ---------- her window ---------- */
const dims = () => ({ width: Math.round(cfg.size * .72), height: Math.round(cfg.size * 1.2) });
function raise() { if (!win || win.isDestroyed()) return; if (win.isMinimized()) win.restore(); if (!win.isVisible()) win.showInactive(); if (cfg.top) { win.setAlwaysOnTop(false); win.setAlwaysOnTop(true, 'screen-saver'); } win.moveTop(); }
const keepTop = () => { if (cfg.top && win && !win.isDestroyed() && win.isVisible() && !drag) win.setAlwaysOnTop(true, 'screen-saver'); };
function place() {
  const d = dims(), a = screen.getPrimaryDisplay().workArea; let { x, y } = cfg;
  if (x === null || !screen.getAllDisplays().some(({ workArea: w }) => x + d.width / 2 > w.x && x + d.width / 2 < w.x + w.width && y + d.height / 2 > w.y && y + d.height / 2 < w.y + w.height)) { x = a.x + a.width - d.width - 10; y = a.y + a.height - d.height; }
  win.setBounds({ x: Math.round(x), y: Math.round(y), ...d });
}
const safe = w => { w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', e => e.preventDefault()); w.setMenuBarVisibility(false); };
const prefs = () => ({ preload: path.join(__dirname, 'preload.js'), backgroundThrottling: false });
function open() {
  win = new BrowserWindow({ ...dims(), transparent: true, frame: false, resizable: false, maximizable: false, minimizable: false, focusable: false, fullscreenable: false, hasShadow: false, skipTaskbar: true, alwaysOnTop: cfg.top, show: false, backgroundColor: '#00000000', webPreferences: prefs() });
  safe(win); place(); win.setIgnoreMouseEvents(true, { forward: true }); win.loadFile('index.html'); win.once('ready-to-show', raise); setTimeout(raise, 4000);
  win.on('minimize', raise); win.webContents.on('render-process-gone', (e, d) => { log('page gone', d.reason); if (d.reason !== 'clean-exit') setTimeout(() => !win.isDestroyed() && win.reload(), 800); });
  win.webContents.on('console-message', (e, l, m) => { if (l >= 2) log('page', String(m).slice(0, 200)); }); setInterval(keepTop, 2000); win.on('closed', () => app.quit());
}
function settings() { if (setw) return setw.focus(); setw = new BrowserWindow({ width: 480, height: 860, title: '小c 設定', resizable: false, webPreferences: prefs() }); safe(setw); setw.loadFile('settings.html'); setw.on('closed', () => { setw = null; }); }
function guide() { if (gw) return gw.focus(); gw = new BrowserWindow({ width: 560, height: 700, useContentSize: true, title: '小c 怎麼用', resizable: false, maximizable: false, backgroundColor: '#152238', webPreferences: prefs() }); safe(gw); gw.loadFile('guide.html'); gw.on('closed', () => { gw = null; }); }
function asking() {
  if (askw) return askw.focus(); const b = win.getBounds(), a = screen.getDisplayMatching(b).workArea, w = 380, h = 74;
  askw = new BrowserWindow({ width: w, height: h, x: Math.round(Math.min(Math.max(b.x + b.width / 2 - w / 2, a.x + 4), a.x + a.width - w - 4)), y: Math.round(Math.max(a.y + 4, b.y + b.height * .02)), frame: false, transparent: true, resizable: false, skipTaskbar: true, alwaysOnTop: true, title: '查一下', webPreferences: prefs() });
  safe(askw); askw.setAlwaysOnTop(true, 'screen-saver'); askw.loadFile('ask.html'); setTimeout(() => askw && askw.on('blur', () => askw && askw.close()), process.env.XC_LOG ? 60000 : 500); askw.on('closed', () => { askw = null; });
}

/* ---------- reading the screen: one picture, read on this computer, deleted at once ---------- */
async function full() {
  const all = screen.getAllDisplays(), d = all.find(x => String(x.id) === cfg.disp) || screen.getPrimaryDisplay(), src = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: Math.round(d.size.width * d.scaleFactor), height: Math.round(d.size.height * d.scaleFactor) } });
  const im = (src.find(x => x.display_id === String(d.id)) || src[all.indexOf(d)] || src[0])?.thumbnail; if (!im || im.isEmpty()) return null;
  const t = im.resize({ width: 32, height: 18 }).toBitmap(); let s = 0; for (let i = 0; i < t.length; i++) if (i % 4 !== 3) s += t[i]; if (s / (t.length * .75) < 2) return null; im.at = d.bounds; return im;
}
// one key alone: with letters or Ctrl/Alt the game also reacts, and walking closes the list you want to read
const KEYS = ['F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F9', 'F10']; let hot = '';
function scanKey() { if (hot) globalShortcut.unregister(hot); hot = KEYS.includes(cfg.scanKey) ? cfg.scanKey : 'F6'; const ok = globalShortcut.register(hot, () => look.scan(full)); log('scan key', hot, ok ? 'ok' : 'taken'); if (!ok) { tell('note', hot + ' 被別的程式用掉了，到設定換一個鍵'); hot = ''; } }

ipcMain.handle('cfg', pub);
ipcMain.handle('set', (e, o) => {
  if (typeof o.size === 'number') cfg.size = Math.max(300, Math.min(1000, o.size)); for (const k of ['top', 'price', 'upd']) if (typeof o[k] === 'boolean') cfg[k] = o[k];
  if (typeof o.disp === 'string') cfg.disp = o.disp.slice(0, 40); if (typeof o.twLeague === 'string') cfg.twLeague = o.twLeague.trim().slice(0, 60); if (['intl', 'tw'].includes(o.realm) && o.realm !== cfg.realm) { cfg.realm = o.realm; Promise.resolve(look.warm()).then(() => tell('cfg', pub())); } if (KEYS.includes(o.scanKey)) { cfg.scanKey = o.scanKey; scanKey(); }
  if (typeof o.size === 'number') { const b = win.getBounds(), d = dims(); win.setBounds({ x: Math.round(b.x + (b.width - d.width) / 2), y: b.y + b.height - d.height, ...d }); const n = win.getBounds(); cfg.x = n.x; cfg.y = n.y; }
  if ('top' in o) win.setAlwaysOnTop(cfg.top, 'screen-saver'); save(); tell('cfg', pub()); menu(); return pub();
});
ipcMain.handle('brain', async () => { const r = await dialog.showOpenDialog(setw, { title: '選 poe2brain 資料夾', properties: ['openDirectory'] }); if (!r.canceled) { cfg.brain = r.filePaths[0]; save(); look.warm(); tell('cfg', pub()); } return pub(); });
ipcMain.handle('twnow', async () => { const m = await look.twNow(); tell('cfg', pub()); return m; });
ipcMain.handle('screens', () => screen.getAllDisplays().map((d, i) => ({ id: String(d.id), name: '螢幕 ' + (i + 1) + '（' + d.size.width * d.scaleFactor + '×' + d.size.height * d.scaleFactor + '）' })));
ipcMain.on('settings', settings); ipcMain.on('guide', guide); ipcMain.on('begin', (e, q) => { if (gw) gw.close(); if (q) look.typed('獨角仙').catch(x => log('ask', x.message)); }); ipcMain.on('asking', asking); ipcMain.on('hit', (e, on) => win.setIgnoreMouseEvents(!on, { forward: true }));
ipcMain.on('ask', (e, q) => { if (askw) askw.close(); if (q) look.typed(q).catch(x => log('ask', x.message)); });
// a game that runs as administrator keeps the key from ordinary programs; he can choose to start her the same way
let admin = false; const asAdmin = () => { if (process.platform !== 'win32') return; app.releaseSingleInstanceLock(); const c = require('child_process').spawn(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', 'try { Start-Process -FilePath $env:XC_EXE -Verb RunAs -ErrorAction Stop } catch { exit 1 }'], { windowsHide: true, env: { ...process.env, XC_EXE: process.execPath } }); c.on('error', x => { log('admin', x.message); app.requestSingleInstanceLock(); }); c.on('close', k => { log('admin restart', k === 0 ? 'ok' : 'not allowed'); if (k === 0) app.quit(); else app.requestSingleInstanceLock(); }); };
const whoami = () => { if (process.platform !== 'win32') return; require('child_process').execFile(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'fltMC.exe'), { windowsHide: true }, x => { admin = !x; log('admin', admin); menu(); }); };
const adminItem = () => ({ label: admin ? '已經用管理員身分執行' : '遊戲裡按鍵沒反應？用管理員身分重開', enabled: !admin, click: asAdmin });
ipcMain.on('peek', () => look.peek(full).catch(x => log('peek', x.message)));
// some games run as administrator, and then Windows does not tell this window where the mouse is; so look for it ourselves
let mouseAt = ''; setInterval(() => { if (!win || win.isDestroyed() || !win.isVisible() || drag) return; const p = screen.getCursorScreenPoint(), b = win.getBounds(), x = p.x - b.x, y = p.y - b.y, on = x >= 0 && y >= 0 && x < b.width && y < b.height, k = on ? x + ',' + y : ''; if (k === mouseAt) return; mouseAt = k; tell('mouse', on ? [x, y] : null); }, 40);
ipcMain.on('drag', (e, on) => {
  clearInterval(drag); drag = null; if (!on) { const b = win.getBounds(); cfg.x = b.x; cfg.y = b.y; return save(); }
  const c = screen.getCursorScreenPoint(), b = win.getBounds(), d = dims(); drag = setInterval(() => { const p = screen.getCursorScreenPoint(); win.setBounds({ x: b.x + p.x - c.x, y: b.y + p.y - c.y, ...d }); }, 12);
});
/* ---------- a newer version? Asks GitHub once a day; only says so, never downloads anything by itself ---------- */
const REPO = 'perfact3338/xiaoc-desktop', newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
async function update() {
  if (!cfg.upd) return; try {
    const r = await net.fetch(process.env.XC_UPD || 'https://api.github.com/repos/' + REPO + '/releases/latest', { headers: { 'User-Agent': 'xiaoc-desktop/' + app.getVersion(), Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(15000) }); if (!r.ok) return log('update', 'status ' + r.status);
    const v = String((await r.json()).tag_name || '').replace(/^v/, ''); if (!/^\d+\.\d+\.\d+$/.test(v)) return; log('update', v, 'have ' + app.getVersion());
    if (newer(v, app.getVersion())) look.notice({ title: '小c 有新版', big: v, sub: '你現在是 ' + app.getVersion(), lines: [['下載後解壓縮，打開新的那個就好，設定會留著'], ['不想看到這個，可以在設定關掉', 1]], url: 'https://github.com/' + REPO + '/releases/latest', link: '打開下載頁' }, 30000);
  } catch (x) { log('update', x.message.slice(0, 80)); }
}
function menu() {
  if (!tray) return; tray.setContextMenu(Menu.buildFromTemplate([
    { label: '查一下…', click: asking }, { label: '心動小鎮：今天的橡木、螢石、天氣', click: () => look.todayOut() }, { label: '星布谷地：現在抓得到什麼', click: () => look.nowOut() }, { label: win.isVisible() ? '先躲起來' : '叫她出來', click: () => { if (win.isVisible()) { win.hide(); tell('shown', false); } else { raise(); tell('shown', true); } menu(); } },
    { label: '放在最上面', type: 'checkbox', checked: cfg.top, click: i => { cfg.top = i.checked; win.setAlwaysOnTop(cfg.top, 'screen-saver'); save(); tell('cfg', pub()); } }, adminItem(), { label: '設定', click: settings }, { label: '使用教學', click: guide }, { type: 'separator' }, { label: '關閉', click: () => app.quit() }]));
}
app.whenReady().then(() => {
  whoami(); load(); open(); tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'art', 'icon.png')).resize({ width: 32, height: 32 })); tray.setToolTip('小c'); menu(); tray.on('click', () => { raise(); tell('shown', true); menu(); });
  scanKey(); setTimeout(() => look.warm(), 5000); if (!cfg.seen) { cfg.seen = 1; save(); setTimeout(guide, 1500); } setTimeout(update, process.env.XC_UPD ? 3000 : 25000); setInterval(update, 864e5); log('start', app.getVersion(), process.platform, process.getSystemVersion());
});
app.on('second-instance', () => { raise(); tell('shown', true); }); app.on('window-all-closed', () => app.quit());
