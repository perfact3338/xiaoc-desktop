// 開機第一站：有下載好的新版就換上，換壞了就換回舊版，然後才叫小c出來。
const { app } = require('electron'), path = require('path'), fs = require('fs'), up = require('./upgrade.js');
if (!app.requestSingleInstanceLock()) app.quit();
else {
  const P = up.places(app.getPath('userData'), __dirname), note = (...a) => { try { fs.appendFileSync(process.env.XC_LOG || path.join(app.getPath('userData'), 'log.txt'), new Date().toLocaleString('sv') + '  upgrade ' + a.join(' ') + '\r\n'); } catch {} };
  const again = () => { app.relaunch(); app.exit(0); };
  let stop = false; try { stop = up.start(P, app.getVersion(), note); } catch (x) { note('start', x.message.slice(0, 120)); }
  if (stop) again(); else try { require('./main.js'); } catch (x) { note('main.js', String(x && x.stack).slice(0, 300)); if (up.back(P, note)) again(); else throw x; }
}
