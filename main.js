// 小c 桌面版（無語音）：桌面角色＋遊戲查詢。不連任何自架伺服器，不需要金鑰。
const { app, BrowserWindow, ipcMain, screen, Tray, Menu, nativeImage, globalShortcut, desktopCapturer, clipboard, shell, dialog, net, session, WebContentsView } = require('electron');
const path = require('path'), fs = require('fs');
if (!app.requestSingleInstanceLock()) app.quit();
const data = f => path.join(app.getPath('userData'), f);
let cfg = { size: 560, top: true, price: true, scanKey: 'F6', brain: '', realm: 'intl', twLeague: '', disp: '', upd: true, auto: false, twIn: false, twKeep: false, dance: false, danceGame: false, danceTold: 0, seen: 0, x: null, y: null };
const load = () => { try { Object.assign(cfg, JSON.parse(fs.readFileSync(data('config.json'), 'utf8'))); } catch {} };
const save = () => { try { fs.mkdirSync(app.getPath('userData'), { recursive: true }); fs.writeFileSync(data('config.json'), JSON.stringify(cfg)); } catch {} };
// a short record for finding problems: what was looked up and how long it took. It stays on this computer
let lines = 0; const log = (...a) => { if (lines++ > 400) return; try { fs.appendFileSync(process.env.XC_LOG || data('log.txt'), new Date().toLocaleString('sv') + '  ' + a.join(' ') + '\r\n'); } catch {} };
let win, setw, askw, gw, tray, drag = null;
const pub = () => ({ size: cfg.size, top: cfg.top, price: cfg.price, scanKey: cfg.scanKey, disp: cfg.disp, upd: cfg.upd, auto: cfg.auto, dance: cfg.dance, danceGame: cfg.danceGame, twIn: cfg.twIn, twKeep: cfg.twKeep, upText: upText || '現在是 ' + app.getVersion(), brain: cfg.brain, hasPrice: look.hasPrice(), realm: cfg.realm, twLeague: cfg.twLeague, twState: look.twState() });
const tell = (ch, m) => { for (const w of [win, ch === 'cfg' && setw]) if (w && !w.isDestroyed()) w.webContents.send(ch, m); };
const market = require('./market.js')({ BrowserWindow, WebContentsView, session, shell, log, keep: () => cfg.twKeep, seen: () => cfg.twSeen, mark: v => { if (!!cfg.twSeen !== v) { cfg.twSeen = v; save(); } } });
const look = require('./lookup')({ site: market, app, BrowserWindow, screen, clipboard, shell, net, nativeImage, log, cfg: () => cfg, tell, pet: () => win });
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
  if (typeof o.size === 'number') cfg.size = Math.max(300, Math.min(1000, o.size)); for (const k of ['top', 'price', 'upd', 'auto', 'twIn', 'twKeep', 'dance', 'danceGame']) if (typeof o[k] === 'boolean') cfg[k] = o[k]; if (o.twKeep === false) market.clear().catch(() => {});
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
/* ---------- dancing: only when it is switched on. The sound this computer plays goes to her own page, which counts the beat; it is never recorded, kept or sent ---------- */
ipcMain.on('music', () => { if (process.platform === 'win32' && cfg.dance && win && !win.isDestroyed()) win.webContents.executeJavaScript('hearPC()', true).catch(x => log('music', x.message)); });
ipcMain.on('mlog', (e, m) => log('music', String(m).slice(0, 120)));
ipcMain.handle('game', async () => { try { return (await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 } })).some(x => /^(Path of Exile 2|流亡黯道|心動小鎮|心动小镇|Heartopia|星布谷地|Petit ?Planet)/i.test(x.name)); } catch { return false; } });
/* ---------- a newer version? Asks GitHub once a day. He presses the button; only what changed comes down ---------- */
const REPO = 'perfact3338/xiaoc-desktop', up = require('./upgrade.js'), PL = up.places(app.getPath('userData'), __dirname), HEAD = { 'User-Agent': 'xiaoc-desktop/' + app.getVersion() }, PAGE = 'https://github.com/' + REPO + '/releases/latest';
let taking = false, upText = ''; const say = t => { upText = t; tell('cfg', pub()); };
const again = () => { app.relaunch(); app.exit(0); }, kb = n => n < 1e6 ? Math.max(1, Math.round(n / 1e3)) + ' KB' : (n / 1e6).toFixed(1) + ' MB';
const byHand = (v, why) => look.notice({ title: '小c 有新版', big: v, sub: '你現在是 ' + app.getVersion(), lines: [[why], ['下載後解壓縮，打開新的那個就好，設定會留著']], url: PAGE, link: '打開下載頁' }, 30000);
const swap = v => look.notice({ title: '小c ' + v, big: '下載好了', sub: '你現在是 ' + app.getVersion(), lines: [['重開小c就會換上，不按也沒關係，下次打開時自動換上']], act: again, link: '現在重開' }, 30000);
const raw = (v, f) => (process.env.XC_RAW || 'https://raw.githubusercontent.com/' + REPO) + '/v' + v + '/' + f.split('/').map(encodeURIComponent).join('/');
async function grab(v, f) { const r = await net.fetch(raw(v, f), { headers: HEAD, credentials: 'omit', signal: AbortSignal.timeout(60000) }); if (!r.ok) { const x = new Error('status ' + r.status + ' ' + f); x.status = r.status; throw x; } return Buffer.from(await r.arrayBuffer()); }
async function take(v, m, files, quiet) {
  if (taking) return; taking = true; say('下載 ' + v + ' 中…'); if (!quiet) look.notice({ title: '小c ' + v, big: '下載中…', weak: true, lines: [] }, 60000);
  try { await up.fetchAll(PL, m, v, files, f => grab(v, f)); log('update', 'have', v, files.length, 'files'); say(v + ' 下載好了，重開小c就會換上'); if (!quiet) again(); }
  catch (x) { log('update', x.message.slice(0, 100)); say('沒下載完，還是用現在這版'); if (!quiet) look.notice({ title: '小c ' + v, big: '這次沒更新成', weak: true, lines: [['網路斷了，或檔案對不起來。你還是用現在這版，沒有壞掉，等一下可以再試']], url: PAGE, link: '打開下載頁' }, 20000); }
  finally { taking = false; }
}
async function update(asked) {
  if (taking) return; if (!asked && !cfg.upd && !cfg.auto) return; if (asked) say('檢查中…');
  try {
    const r = await net.fetch(process.env.XC_UPD || 'https://api.github.com/repos/' + REPO + '/releases/latest', { headers: { ...HEAD, Accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error('status ' + r.status);
    const v = String((await r.json()).tag_name || '').replace(/^v/, ''), have = app.getVersion(); if (!/^\d+\.\d+\.\d+$/.test(v)) throw new Error('no version'); log('update', v, 'have ' + have);
    if (!up.newer(v, have)) return say('已經是最新版 ' + have); if (up.waiting(PL, have) === v) { say(v + ' 下載好了，重開小c就會換上'); return cfg.auto && !asked ? undefined : swap(v); }
    if (up.bad(PL) === v && !asked) return say(v + ' 在這台電腦開不起來，先用 ' + have); say('有新版 ' + v);
    let m = null; try { m = JSON.parse((await grab(v, 'files.json')).toString('utf8')); } catch (x) { if (x.status !== 404) throw x; }
    const p = m ? up.plan(PL, m, v, process.versions.electron) : { shell: true }; if (p.shell) return byHand(v, '這次改得比較多，要重新下載一次'); if (!up.writable(PL)) return byHand(v, '這個資料夾不能寫入，沒辦法自動更新');
    if (cfg.auto && !asked) return take(v, m, p.files, true);
    look.notice({ title: '小c 有新版', big: v, sub: '你現在是 ' + have, lines: [[p.files.length + ' 個檔案，' + kb(p.size) + '，更新完會自己重開，設定會留著'], ...(asked ? [] : [['不想看到這個，可以在設定關掉', 1]])], act: () => take(v, m, p.files), link: '更新' }, 30000);
  } catch (x) { log('update', x.message.slice(0, 80)); if (asked) say('問不到，等一下再試'); }
}
ipcMain.handle('twclear', () => market.clear().then(() => true, () => false));
ipcMain.handle('check', async () => { await update(true); return pub(); });
/* she came up all right: keep this version, and say so once */
let settled = false, up2 = false; app.on('before-quit', () => { if (up2 && !settled) up.fine(PL); }); const settle = () => { if (settled) return; settled = true; const d = up.fine(PL); if (d) { log('update', 'fine', d.to); look.notice({ title: '小c 更新好了', big: d.to, lines: [['原本是 ' + d.from + '，設定都還在']] }, 12000); } };
function menu() {
  if (!tray) return; tray.setContextMenu(Menu.buildFromTemplate([
    { label: '查一下…', click: asking }, { label: '心動小鎮：今天的橡木、螢石、天氣', click: () => look.todayOut() }, { label: '星布谷地：現在抓得到什麼', click: () => look.nowOut() }, { label: win.isVisible() ? '先躲起來' : '叫她出來', click: () => { if (win.isVisible()) { win.hide(); tell('shown', false); } else { raise(); tell('shown', true); } menu(); } },
    { label: '放在最上面', type: 'checkbox', checked: cfg.top, click: i => { cfg.top = i.checked; win.setAlwaysOnTop(cfg.top, 'screen-saver'); save(); tell('cfg', pub()); } }, { label: '聽到音樂就跳舞', type: 'checkbox', checked: cfg.dance, click: i => { cfg.dance = i.checked; save(); tell('cfg', pub()); } }, adminItem(), { label: '檢查更新', click: () => { settings(); update(true); } }, { label: '設定', click: settings }, { label: '使用教學', click: guide }, { type: 'separator' }, { label: '關閉', click: () => app.quit() }]));
}
app.whenReady().then(() => {
  session.defaultSession.setSpellCheckerEnabled(false);
  session.defaultSession.setPermissionRequestHandler((wc, p, cb) => cb(p === 'display-capture' && !!win && wc === win.webContents && cfg.dance));
  session.defaultSession.setDisplayMediaRequestHandler((q, cb) => { if (win && q.frame === win.webContents.mainFrame && cfg.dance) cb({ video: q.frame, audio: 'loopback' }); else cb({}); });
  whoami(); load(); open(); tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'art', 'icon.png')).resize({ width: 32, height: 32 })); tray.setToolTip('小c'); menu(); tray.on('click', () => { raise(); tell('shown', true); menu(); });
  scanKey(); setTimeout(() => look.warm(), 5000); if (!cfg.seen) { cfg.seen = 1; save(); setTimeout(guide, 1500); } if (!cfg.danceTold) { cfg.danceTold = 1; save(); if (!cfg.dance) setTimeout(() => tell('note', '我會跟著音樂跳舞了！在我身上按右鍵，到設定打開「聽到音樂就跳舞」'), 14000); } setTimeout(() => update(), process.env.XC_UPD ? 3000 : 25000); setInterval(() => update(), 864e5); win.webContents.once('did-finish-load', () => { up2 = true; setTimeout(settle, 5000); }); log('start', app.getVersion(), process.platform, process.getSystemVersion());
});
app.on('second-instance', () => { raise(); tell('shown', true); }); app.on('window-all-closed', () => app.quit());
