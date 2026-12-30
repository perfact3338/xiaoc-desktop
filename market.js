// 台服交易網的小視窗（試用）：只是一個看網頁的視窗，由玩家自己登入。小c不讀網頁內容、不碰帳號密碼、不替人查詢；網站要驗證時由玩家自己完成。
const path = require('path'), HOME = /^https:\/\/pathofexile\.tw\/trade2\//;
module.exports = ({ BrowserWindow, WebContentsView, session, shell, log, keep, seen = () => false, mark = () => {} }) => {
  let win = null, view = null, want = '', kept = null, shown = false; // shown: the window was opened before, so the sign-in is most likely done
  const ses = () => session.fromPartition(keep() ? 'persist:tw' : 'tw'), BAR = 44;
  const host = () => { try { return new URL(view.webContents.getURL()).host; } catch { return ''; } }, tell = () => { if (win && !win.isDestroyed()) win.webContents.executeJavaScript('at(' + JSON.stringify(host()) + ',' + !!kept + ')').catch(() => {}); };
  const fit = () => { if (!win || win.isDestroyed()) return; const [w, h] = win.getContentSize(); view.setBounds({ x: 0, y: BAR, width: w, height: Math.max(0, h - BAR) }); };
  const wipe = async p => { const s = session.fromPartition(p); await s.clearStorageData(); await s.clearCache(); };
  /* every page of the site: https only, nothing of ours inside, no camera, no downloads */
  function guard(c) {
    const web = (e, u) => { if (!/^https:\/\//.test(u)) e.preventDefault(); }; c.on('will-navigate', web); c.on('will-redirect', web);
    c.setWindowOpenHandler(({ url }) => /^https:\/\//.test(url) ? { action: 'allow', overrideBrowserWindowOptions: { width: 720, height: 760, alwaysOnTop: true, autoHideMenuBar: true, webPreferences: { spellcheck: false, sandbox: true, contextIsolation: true, nodeIntegration: false } } } : { action: 'deny' }); c.on('did-create-window', w => { guard(w.webContents); w.setAlwaysOnTop(true, 'screen-saver'); w.webContents.on('page-title-updated', e => e.preventDefault()); const t = () => { try { w.setTitle('現在在 ' + new URL(w.webContents.getURL()).host); } catch {} }; w.webContents.on('did-navigate', t); });
  }
  function make() {
    kept = keep(); const s = ses(); s.setPermissionRequestHandler((c, p, done) => done(false)); s.removeAllListeners('will-download'); s.on('will-download', e => e.preventDefault());
    win = new BrowserWindow({ width: 1080, height: 820, title: '小c：台服交易網', autoHideMenuBar: true, alwaysOnTop: true, show: false, backgroundColor: '#1d1a17', webPreferences: { spellcheck: false, sandbox: true } }); win.setAlwaysOnTop(true, 'screen-saver'); win.on('page-title-updated', e => e.preventDefault());
    view = new WebContentsView({ webPreferences: { session: s, spellcheck: false, sandbox: true, contextIsolation: true, nodeIntegration: false } }); win.contentView.addChildView(view); guard(view.webContents); fit(); win.on('resize', fit);
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', (e, u) => { e.preventDefault(); if (u === 'xc:back') load(); if (u === 'xc:out') { shell.openExternal(want); win.close(); } if (u === 'xc:clear') clear().then(load); });
    view.webContents.on('did-navigate', tell); view.webContents.on('did-navigate-in-page', tell); view.webContents.on('did-fail-load', (e, code, why, u, main) => { if (main && code !== -3) log('market', why); });
    const v = view; win.on('closed', () => { try { v.webContents.close(); } catch {} win = view = null; }); win.loadFile(path.join(__dirname, 'market.html')).then(tell);
  }
  const load = () => { if (view) view.webContents.loadURL(want).catch(() => {}); };
  const clear = () => Promise.all([wipe('tw'), wipe('persist:tw')]).then(() => { shown = false; mark(false); log('market', 'signed out and cleared'); });
  return { open(u) { if (!HOME.test(u)) return false; want = u; if (win && kept !== keep()) win.close(); if (!win) make(); load(); win.show(); win.focus(); shown = true; if (kept) mark(true); return true; }, seen: () => shown || (keep() && seen()), clear, close: () => { if (win) win.close(); } };
};
