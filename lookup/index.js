// 查詢：Ctrl+C 查物品、一鍵讀畫面、打字問。只查不買、不送訊息、不操作遊戲
const path = require('path'), fs = require('fs'), cp = require('child_process'), dex = require('./dex.js'), { StringDecoder } = require('string_decoder');
const ITEM = /^\s*(Item Class|物\s*品\s*種\s*類)\s*[:：]/, RARE = /(Rarity|稀\s*有\s*度)\s*[:：]/;
const UA = 'xiaoc-desktop/' + require('../package.json').version + ' (+https://github.com/perfact3338/xiaoc-desktop)';
const isItem = t => ITEM.test(t) && RARE.test(t);
module.exports = ({ app, BrowserWindow, screen, clipboard, shell, net, log, cfg, tell, pet }) => {
  // 台服 needs no poe2brain: going rates come from 流亡編年史, gear opens the 台服 trade site
  const isTw = () => cfg().realm === 'tw', market = require('./tw.js')({ file: path.join(app.getPath('userData'), 'tw-prices.json'), pieces: dex.pieces, log, league: () => cfg().twLeague, gap: process.env.XC_TW ? 5 : 300,
    get: async u => { if (process.env.XC_TW) return fs.readFileSync(path.join(process.env.XC_TW, u.split('Economy_')[1] + '.html'), 'utf8'); const r = await net.fetch(u, { headers: { 'User-Agent': UA }, credentials: 'omit', signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error('status ' + r.status); return r.text(); } });
  const op = (o, ms) => isTw() ? market.op(o).catch(x => { log('tw', x.message); return { ok: false, why: 'tw ' + x.message.slice(0, 80) }; }) : call(o, ms), can = () => isTw() || !!cmd();
  let py = null, seq = 0, ready = false, died = 0, startAt = 0; const wait = new Map();
  // poe2brain is installed separately; without it only the 心動小鎮 part works
  const pyOf = d => ['.venv', 'venv', '.'].flatMap(v => [path.join(d, v, 'Scripts', 'python.exe'), path.join(d, v, 'bin', 'python')]).find(f => fs.existsSync(f));
  const findPy = () => { const h = app.getPath('home'), A = process.env.APPDATA || path.join(h, 'AppData', 'Roaming'); for (const d of [cfg().brain, process.env.POE2BRAIN_DIR, path.join(A, 'uv', 'tools', 'poe2brain'), path.join(A, 'uv', 'data', 'tools', 'poe2brain'), path.join(h, 'poe2brain'), path.join(h, 'Desktop', 'poe2brain'), path.join(h, 'Documents', 'poe2brain')]) { const f = d && pyOf(d); if (f) return f; } return ''; };
  const cmd = () => { if (process.env.XC_PRICE) return process.env.XC_PRICE.split(' '); const e = findPy(); return e ? [e, '-X', 'utf8', path.join(__dirname, 'price.py')] : null; };
  const start = () => {
    if (py || died > 3) return !!py; const c = cmd(); if (!c) { log('poe2brain not found'); return false; }
    startAt = Date.now(); const P = py = cp.spawn(c[0], c.slice(1), { windowsHide: true, cwd: app.getPath('userData'), env: { ...process.env, PYTHONUTF8: '1', PYTHONDONTWRITEBYTECODE: '1', POE2_REALM: 'international', POE2BRAIN_LANG: 'en', POE2BRAIN_BROWSER_IMPERSONATION: '0' } }); const dec = new StringDecoder('utf8'); let left = '', er = '';
    const gone = why => { if (py !== P) return; py = null; ready = false; died++; log('price tool stopped', why, er.replace(/\s+/g, ' ').slice(-200)); for (const f of wait.values()) f({ ok: false, why: 'stopped' }); wait.clear(); };
    P.stdout.on('data', d => { left += dec.write(d); let k; while ((k = left.indexOf('\n')) >= 0) { let o; try { o = JSON.parse(left.slice(0, k)); } catch {} left = left.slice(k + 1); if (!o) continue; if (!o.id) { ready = o.ok; if (o.ok) died = 0; log('price ready', o.ok ? ((Date.now() - startAt) / 1000).toFixed(1) + 's ' + o.league : o.why); continue; } const f = wait.get(o.id); wait.delete(o.id); if (f) f(o); } });
    P.stderr.on('data', d => { er = (er + d).slice(-600); }); P.on('error', x => gone(x.message)); P.on('close', c => gone('code ' + c)); P.stdin.on('error', () => {}); return true;
  };
  const call = (o, ms) => new Promise(ok => { if (!start()) return ok({ ok: false, why: 'none' }); const id = ++seq, T = setTimeout(() => { if (wait.delete(id)) ok({ ok: false, why: 'slow' }); }, ms); wait.set(id, r => { clearTimeout(T); ok(r); }); py.stdin.write(JSON.stringify({ ...o, id }) + '\n'); });
  const foot = r => r.stamp ? [...(r.list.some(g => g.thin) ? [['「?」是今天成交很少，價格不準', 1]] : []), [r.stamp, 1]] : [];
  const wk = r => r.d7 == null || Math.abs(r.d7) < 3 ? '' : '這週' + (r.d7 > 0 ? '漲 ' : '跌 ') + Math.abs(r.d7).toFixed(0) + '%';

  /* ---------- the card ---------- */
  let card = null, hideT = 0, url = '', loaded = null;
  const place = h => { const w = 330, p = pet(), b = p && p.isVisible() ? p.getBounds() : null, a = (b ? screen.getDisplayMatching(b) : screen.getDisplayNearestPoint(screen.getCursorScreenPoint())).workArea; let x, y;
    if (b) { const m = b.x + b.width / 2; x = m > a.x + a.width / 2 ? b.x + b.width * .22 - w : b.x + b.width * .78; y = b.y + b.height * .2; } else { x = a.x + a.width - w - 24; y = a.y + a.height * .25; }
    return { x: Math.round(Math.min(Math.max(x, a.x + 4), a.x + a.width - w - 4)), y: Math.round(Math.min(Math.max(y, a.y + 4), a.y + a.height - h - 4)), width: w, height: h }; };
  const show = async (o, ms) => {
    if (!card || card.isDestroyed()) { card = new BrowserWindow({ width: 330, height: 160, show: false, frame: false, transparent: true, resizable: false, focusable: false, skipTaskbar: true, alwaysOnTop: true, hasShadow: false, fullscreenable: false, webPreferences: { sandbox: true } });
      card.webContents.on('will-navigate', (e, u) => { e.preventDefault(); if (u === 'xc:trade' && /^https:\/\/((www\.)?pathofexile\.com|pathofexile\.tw)\/trade2\//.test(url)) shell.openExternal(url); if (u.startsWith('xc:')) card.hide(); }); card.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); loaded = card.loadFile(path.join(__dirname, 'card.html')); }
    await loaded; url = o.url || ''; const h = await card.webContents.executeJavaScript('show(' + JSON.stringify(o) + ')'); card.setBounds(place(h)); card.setAlwaysOnTop(true, 'screen-saver'); card.showInactive(); clearTimeout(hideT); hideT = setTimeout(() => card && !card.isDestroyed() && card.hide(), ms); };
  const WHY = r => ({ limit: '交易網要我們休息一下，' + (r.wait > 90 ? Math.ceil(r.wait / 60) + ' 分鐘' : (r.wait || 60) + ' 秒') + '後再查', verify: '交易網要先驗證，等等再試', 'no rate': '目前沒有這個的行情', 'tw down': '抓不到台服行情，等一下再試', plain: '這個沒什麼好查的', none: '還沒裝 poe2brain，查不了價', slow: '查太久了，先不查了', stopped: '查價工具關掉了，再按一次 Ctrl+C' }[r.why] || (/unknown item|not an item/.test(r.why) ? '這件我認不出來' : '這次沒查到，再試一次'));
  // 心動小鎮: where, when, what weather
  const row = o => [o.place, 0], tail = o => [o.lv ? (o.k === '魚' ? '釣魚' : o.k === '蟲' ? '捕蟲' : '觀鳥') + ' ' + o.lv + ' 級' : '', o.g ? '一星賣 ' + o.g : ''].filter(Boolean).join('，');
  const dexFace = r => r.main ? { title: r.main.n, sub: r.main.k, big: r.main.place, lines: [['時間：' + r.main.time], ['天氣：' + r.main.sky], ...(tail(r.main) ? [[tail(r.main), 1]] : []), ...(r.main.s ? [['系列：' + r.main.s, 1]] : []), ...(r.main.note ? [[r.main.note, 1]] : []), ...(r.main.q ? [['不確定：' + r.main.q + '，各家資料寫的不一樣', 1]] : []), ...(r.rest.length ? [['—', 1], ...r.rest.map(o => [o.n + '：' + o.place + '，' + o.time + '，' + o.sky, 1])] : []), ...(r.more ? [['還有 ' + r.more + ' 種，滑鼠移到想看的那隻上面再按', 1]] : [])] }
    : { title: r.typed ? '可能有' : '???可能是', sub: r.places.join('、'), big: r.list.length === 1 ? r.list[0].n : '', lines: r.list.length === 1 ? [[r.list[0].place + '，' + r.list[0].time], ['天氣：' + r.list[0].sky], ...(tail(r.list[0]) ? [[tail(r.list[0]), 1]] : []), ['照地點推的，不保證', 1]] : [...r.list.map(o => [o.n + '：' + o.time + '，' + o.sky + (o.lv ? '，' + o.lv + ' 級' : '') + (o.s ? '（' + o.s + '）' : '')]), ['照地點推的，不保證', 1]] };
  const face = r => {
    if (r.ok && r.kind === 'twgear') return { title: r.zh, sub: r.base === r.zh ? '' : r.base, big: '到台服交易網看價格', weak: true, lines: [[r.uni ? '會用名稱幫你搜尋' : '幫你帶入 ' + r.used + ' 條詞綴，數值抓 85% 以上'], ...(r.miss.length ? [[r.miss.length + ' 條沒帶到：' + r.miss[0] + (r.miss.length > 1 ? ' 等' : ''), 1]] : []), ['要先在瀏覽器登入台服帳號', 1]], url: r.url, link: '打開台服交易網搜尋' };
    if (!r.ok) return { title: r.zh || '查價', big: WHY(r), weak: true, lines: [] }; const L = [];
    if (r.rate && !('total' in r)) { if (r.stack) L.push(['這疊 ' + r.stack[0] + ' 個，共 ' + r.stack[1]]); if (wk(r)) L.push([wk(r)]); if (r.thin) L.push(['今天成交很少，價格不準']); if (r.stamp) L.push([r.stamp, 1]); if (r.limit) L.push(['交易網在休息，先給你行情價', 1]); return { title: r.zh, big: r.rate, lines: L }; }
    if (r.rate) L.push(['一般行情 ' + r.rate + (wk(r) ? '，' + wk(r) : '')]);
    if (!r.total || !r.asks.length) return { title: r.zh, sub: r.base === r.zh ? '' : r.base, big: r.rate || '交易網上沒有類似的', weak: !r.rate, lines: r.rate ? [['交易網上沒有類似的在賣', 1]] : [], url: r.url };
    L.push(['最便宜：' + r.asks.slice(0, 4).join('、')]); L.push([(r.total >= 10000 ? '一萬筆以上' : r.total + ' 筆') + '類似的在賣' + (r.exact ? '' : '，只比對到主要詞綴'), 1]); if (r.bad.length) L.push([r.bad.length + ' 條詞綴沒算進去：' + r.bad[0] + (r.bad.length > 1 ? ' 等' : ''), 1]);
    return { title: r.zh, sub: r.base === r.zh ? '' : r.base, big: '約 ' + (r.est || r.asks[0]), lines: L, url: r.url }; };
  /* ---------- Ctrl+C on an item ---------- */
  let seen = null, last = null, busy = null;
  const check = async t => { if (last && last.t === t && last.tw === isTw() && Date.now() - last.at < (isTw() ? 60000 : 600000) && last.r.ok) return last.r; if (busy && busy.t === t) return busy.p; const tw = isTw(), p = op({ op: 'item', text: t }, 60000); busy = { t, p }; const r = await p; if (busy && busy.t === t) busy = null; last = { t, r, tw, at: Date.now() };
    log('price item', r.ok ? 'ok' : r.why, (r.sec ?? '?') + 's', r.rarity || '', 'total' in r ? r.total + ' listed' : r.rate ? 'rate' : '', r.bad && r.bad.length ? 'not read: ' + r.bad.join(' | ') : ''); return r; };
  /* ---------- the scan key: every name on the screen, dearest first ---------- */
  let ps = null, psReady = null, psWait = null, psErr = '';
  const reader = () => { if (ps) return psReady; psReady = new Promise(ok => { const c = process.env.XC_OCR ? process.env.XC_OCR.split(' ') : [path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'ocr.ps1')];
    const P = ps = cp.spawn(c[0], c.slice(1), { windowsHide: true }), dec = new StringDecoder('utf8'); let left = '', er = ''; const T = setTimeout(() => ok(false), 20000);
    P.stdout.on('data', d => { left += dec.write(d); let k; while ((k = left.indexOf('\n')) >= 0) { let o; try { o = JSON.parse(left.slice(0, k)); } catch {} left = left.slice(k + 1); if (!o) continue; if ('ready' in o) { clearTimeout(T); psErr = o.ready ? '' : o.why; log('reader', o.ready ? 'ready ' + o.lang : 'no: ' + o.why + ' ' + (o.have || '')); ok(o.ready); } else if (psWait) { const f = psWait; psWait = null; f(o); } } });
    P.stderr.on('data', d => { er = (er + d).slice(-300); }); const gone = w => { if (ps !== P) return; ps = null; log('reader stopped', w, er.replace(/\s+/g, ' ')); clearTimeout(T); ok(false); if (psWait) { psWait({ ok: false, why: 'stopped' }); psWait = null; } }; P.on('error', x => gone(x.message)); P.on('close', x => gone('code ' + x)); P.stdin.on('error', () => {}); }); return psReady; };
  const read = f => new Promise(ok => { const T = setTimeout(() => { if (psWait) { psWait = null; ok({ ok: false, why: 'slow' }); } }, 20000); psWait = o => { clearTimeout(T); ok(o); }; ps.stdin.write(f + '\n'); });
  let scanning = false;
  const scan = async grab => { if (scanning || !cfg().price) return; scanning = true; const n = ++turn, t0 = Date.now(), f = path.join(app.getPath('userData'), 'scan.jpg'); let r, t1 = 0, t2 = 0, n0 = 0;
    try {
      if (card && !card.isDestroyed()) card.hide(); const im = await grab(), cp0 = screen.getCursorScreenPoint(); if (!im) r = { ok: false, why: 'dark' };
      else { tell('price', { on: true }); show({ title: '看畫面中…', big: '等我一下', weak: true, lines: [] }, 40000).catch(() => {}); const s = im.getSize(), k = Math.min(1.6, 3900 / Math.max(s.width, s.height)); fs.writeFileSync(f, im.resize({ width: Math.round(s.width * k), quality: 'best' }).toJPEG(93)); t1 = Date.now();
        if (!await reader()) r = { ok: false, why: psErr === 'no chinese' ? 'no chinese' : 'no reader' }; else { const o = await read(f); t2 = Date.now(); if (o.ok) { const L = [].concat(o.lines || []).map(l => ({ w: Array.isArray(l.w[0]) ? l.w : [l.w] })), at = im.at; n0 = L.length; const x = dex.scan(L, at ? [(cp0.x - at.x) / at.width * s.width * k, (cp0.y - at.y) / at.height * s.height * k] : null); r = x && x.ok ? x : can() ? await op({ op: 'scan', lines: L }, 25000) : x || { ok: false, why: 'nothing' }; if (!r.ok && r.why === 'nothing' && x) r = x; } else r = { ok: false, why: 'read ' + o.why }; } }
    } catch (x) { r = { ok: false, why: x.message.slice(0, 100) }; } try { fs.unlinkSync(f); } catch {} scanning = false; tell('price', { on: false, ok: r.ok });
    log('price scan', r.ok ? 'ok ' + r.kind + ' ' + (r.list ? r.list.length : 1) : r.why, ((Date.now() - t0) / 1000).toFixed(1) + 's', t1 ? 'picture ' + (t1 - t0) + ' read ' + (t2 - t1) : '', 'lines ' + n0, r.un && r.un.length ? 'not known: ' + r.un.join(' | ') : ''); if (n !== turn) return;
    show(r.ok && r.kind !== 'scan' ? dexFace(r) : r.ok ? { title: '畫面上最值錢的', big: '', lines: r.un.length ? [['沒有行情：' + r.un.slice(0, 4).join('、'), 1], ...foot(r)] : foot(r), rows: r.list.slice(0, 9).map(g => [(g.n > 1 ? g.n + 'x ' : '') + g.zh, g.t]) } : { title: '看畫面', big: { nothing: '沒讀到認得的名稱，點我用打字查', 'need place': '看不到牠的出沒地點，把那格點開再按一次', dark: '這個畫面我看不到', 'no chinese': 'Windows 沒裝中文文字辨識', 'no reader': '文字辨識打不開' }[r.why] || WHY(r), weak: true, lines: [] }, r.ok ? 16000 : 6000).catch(x => log('card', x.message)); };
  let turn = 0; const copied = async t => { const n = ++turn; tell('price', { on: true }); show({ title: '查價中…', big: '等我一下', weak: true, lines: [] }, 60000).catch(() => {}); const r = await check(t); if (n !== turn) return; tell('price', { on: false, ok: r.ok }); show(face(r), r.ok ? 14000 : 6000).catch(x => log('card', x.message)); };
  setInterval(() => { if (!cfg().price) { seen = null; return; } let t; try { t = clipboard.readText() || ''; } catch { return; } if (seen === null) { seen = t; return; } if (t === seen) return; seen = t; if (t.length > 8000 || !isItem(t)) return;
    const s = t.trim(); seen = s + '\r\n\r\n'; try { clipboard.writeText(seen); seen = clipboard.readText(); } catch {} copied(s); }, 350);   // rewritten with a blank line, so copying the same item again is noticed

  const typed = async q => { q = String(q || '').trim().slice(0, 200); if (!q) return; const n = ++turn, x = dex.ask(q); if (x) { log('ask dex', x.kind); return show(dexFace({ ...x, typed: true }), 20000); }
    if (!cfg().price || !can()) return show({ title: q, big: cfg().price ? WHY({ why: 'none' }) : '查價器關著', weak: true, lines: [['心動小鎮的魚、蟲、鳥可以直接打名字查', 1]] }, 8000);
    tell('price', { on: true }); show({ title: '查價中…', big: '等我一下', weak: true, lines: [] }, 30000); const r = await op({ op: 'ask', q }, 25000); if (n !== turn) return; tell('price', { on: false, ok: r.ok }); log('ask price', r.ok ? r.list.length : r.why);
    show(r.ok ? { title: '市場行情', big: '', rows: r.list.slice(0, 9).map(g => [(g.n > 1 ? g.n + 'x ' : '') + g.zh, g.all || g.t]), lines: [...(r.div ? [['1 神聖石＝' + Math.round(r.div) + ' 崇高石', 1]] : []), ...(r.miss.length ? [['沒有行情：' + r.miss.join('、'), 1]] : []), ...foot(r)] } : { title: q, big: r.why === 'no names' ? '沒看到認得的名稱' : WHY(r), weak: true, lines: [] }, r.ok ? 16000 : 7000); };
  return { isItem, scan, warm: () => { reader(); return isTw() ? market.warm() : start(); }, twState: () => market.state(), twNow: () => market.force(), stop: () => { if (py) { died = 9; try { py.kill(); } catch {} } if (ps) try { ps.kill(); } catch {} },
    typed, hasPrice: () => !!cmd() };
};
