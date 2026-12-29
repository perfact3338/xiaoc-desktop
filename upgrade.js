// 更新：只抓有改到的檔案，全部核對過才換；換之前先留一份舊的，新版開不起來就自動換回去。
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const OK = /^(?!.*(?:^|\/)\.)[A-Za-z0-9_\-./]{1,120}$/, VER = /^\d+\.\d+\.\d+$/;
const sha = b => crypto.createHash('sha256').update(b).digest('hex'), read = f => { try { return fs.readFileSync(f); } catch { return null; } }, json = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } };
const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
const places = (data, home) => ({ home, dir: path.join(data, 'update'), old: path.join(data, 'update-old'), ready: path.join(data, 'update', 'ready.json'), done: path.join(data, 'update-done.json'), bad: path.join(data, 'update-bad.json') });
const wipe = d => { try { fs.rmSync(d, { recursive: true, force: true }); } catch {} };
const write = (f, b) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f + '.new', b); if (sha(fs.readFileSync(f + '.new')) !== sha(b)) throw new Error('written wrong ' + path.basename(f)); fs.renameSync(f + '.new', f); };
/* the list that comes with a version; anything odd in it and nothing is taken */
function list(m, v) {
  if (!m || m.version !== v || !VER.test(v) || typeof m.files !== 'object') throw new Error('bad list'); const L = Object.entries(m.files); if (!L.length || L.length > 400) throw new Error('bad list');
  for (const [f, x] of L) if (!OK.test(f) || f.includes('..') || f.includes('//') || f.startsWith('/') || !Array.isArray(x) || !/^[0-9a-f]{64}$/.test(x[0]) || !(x[1] >= 0 && x[1] < 40e6)) throw new Error('bad name in list'); if (!m.files['package.json'] || !m.files['main.js'] || !m.files['boot.js']) throw new Error('list not whole'); return L;
}
/* what has to come down: { files, size } — or { shell: true } when the program around it changed too and only the whole zip will do */
function plan(P, m, v, electron) { const L = list(m, v); if (m.electron && m.electron !== electron) return { shell: true }; const files = L.filter(([f, x]) => { const b = read(path.join(P.home, f)); return !b || sha(b) !== x[0]; }); return { files, size: files.reduce((a, [, x]) => a + x[1], 0) }; }
function writable(P) { const f = path.join(P.home, 'try.tmp'); try { fs.writeFileSync(f, 'x'); fs.unlinkSync(f); return true; } catch { return false; } }
/* download next to the settings; the running program is not touched yet */
async function fetchAll(P, m, v, files, get) {
  wipe(P.dir); let i = 0; const one = async () => { while (i < files.length) { const [f, x] = files[i++]; const b = await get(f); if (b.length !== x[1] || sha(b) !== x[0]) throw new Error('not the same: ' + f); write(path.join(P.dir, 'f', f), b); } };
  try { const R = await Promise.allSettled([one(), one(), one()]), e = R.find(r => r.status === 'rejected'); if (e) throw e.reason; fs.writeFileSync(P.ready, JSON.stringify({ version: v, files: Object.fromEntries(files) })); } catch (x) { wipe(P.dir); throw x; }
}
const waiting = (P, have) => { const r = json(P.ready); return r && VER.test(r.version) && newer(r.version, have) ? r.version : ''; };
function apply(P, have, note) {
  const r = json(P.ready); if (!r) return false; if (!waiting(P, have)) { wipe(P.dir); return false; }
  const L = Object.entries(r.files), made = []; try {
    const N = L.map(([f, x]) => { if (!OK.test(f) || f.includes('..')) throw new Error('bad name'); const b = read(path.join(P.dir, 'f', f)); if (!b || sha(b) !== x[0]) throw new Error('not the same: ' + f); return [f, b]; }).sort((a, b) => (a[0] === 'package.json') - (b[0] === 'package.json'));
    wipe(P.old); const was = []; for (const [f] of N) { const b = read(path.join(P.home, f)); if (b) write(path.join(P.old, 'f', f), b); was.push([f, !!b]); } fs.mkdirSync(P.old, { recursive: true }); fs.writeFileSync(path.join(P.old, 'was.json'), JSON.stringify({ version: have, files: was }));
    fs.writeFileSync(P.done, JSON.stringify({ from: have, to: r.version, tries: 0 }));
    for (const [f, b] of N) { made.push(f); write(path.join(P.home, f), b); }
    wipe(P.dir); note('now', r.version, 'was', have, N.length, 'files'); return true;
  } catch (x) { note('could not change over:', x.message.slice(0, 120)); if (made.length) restore(P, note); try { fs.unlinkSync(P.done); } catch {} wipe(P.dir); return false; }
}
function restore(P, note) { const w = json(path.join(P.old, 'was.json')); if (!w) return false; let n = 0; for (const [f, had] of w.files) try { if (had) { const b = read(path.join(P.old, 'f', f)); if (b) write(path.join(P.home, f), b); } else fs.rmSync(path.join(P.home, f), { force: true }); n++; } catch (x) { note('restore', f, x.message.slice(0, 60)); } note('back to', w.version, n, 'files'); return true; }
/* put the last version back and remember not to offer the bad one again */
function back(P, note) { const d = json(P.done); if (!d) return false; const ok = restore(P, note); try { fs.writeFileSync(P.bad, JSON.stringify({ version: d.to })); } catch {} try { fs.unlinkSync(P.done); } catch {} return ok; }
/* true: start again, the files on disk just changed */
function start(P, have, note) {
  const d = json(P.done); if (d && !d.ok) { if (d.tries >= 2) return back(P, note); fs.writeFileSync(P.done, JSON.stringify({ ...d, tries: d.tries + 1 })); return false; }
  return apply(P, have, note);
}
/* she has been up for a while: the new version is fine */
function fine(P) { const d = json(P.done); if (!d) return null; try { fs.unlinkSync(P.done); } catch {} return d; }
const bad = P => (json(P.bad) || {}).version || '';
module.exports = { places, plan, list, newer, fetchAll, writable, waiting, start, back, fine, bad, sha };
