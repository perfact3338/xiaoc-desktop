// 星布谷地圖鑑：魚、昆蟲、海岸生物在哪、什麼時候、什麼天氣、什麼季節。資料改編自 Petit Planet DB Open Data（CC BY 4.0），經 Starsea Log 繁中版。
const D = require('./petit.json'), BY = new Map(D.map(o => [o.n, o])), H = new Map(require('./dex.json').map(o => [o.n, o]));   // H: 心動小鎮, some creatures live in both games
const R = { 全: '全地區', 禾: '禾夏', 塔: '塔法', 星: '星海星嶼', H83: '禾夏 H83 區星嶼', T31: '塔法 T31 區星嶼', H84: '沐雪季星嶼（禾夏 H84 區）' }, S = { 年: '全年', 春夏: '春、夏季', 冬春: '冬、春季', 冬: '冬季', 春: '春季', 夏: '夏季' }, T = { 全: '全天', 日: '白天', 夜: '夜晚' }, W = { 任: '什麼天氣都可以', 雨: '雨天', 雪: '下雪' }, K = { 魚: '魚', 蟲: '昆蟲', 海: '海岸生物' };
const sq = t => t.replace(/\s+/g, ''), MINE = /星布|谷地|全地區|禾夏|塔法|星嶼|沐雪|平原湖泊|山地湖泊|瀑布下|潮間帶|海岸生物|碎錢|露卡|趕海/g, YOURS = /心動|小鎮|魚類觀察|蟲蟲物語|觀鳥日記/g;
const info = o => ({ n: o.n, k: K[o.k], p: o.p, place: o.r === '全' ? o.p + '（全地區都有）' : R[o.r] + '的' + o.p, time: T[o.t], season: S[o.s], sky: W[o.w], g: o.g });
const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; };
const ALL = [...new Set([...BY.keys(), ...H.keys()])];
function near(z) {
  if (BY.has(z) || H.has(z)) return z; const n = z.length; if (n < 4) return null;
  const C = ALL.filter(k => k.length === n).map(k => [diff(z, k), k]).sort((a, b) => a[0] - b[0]);
  if (C.length && C[0][0] <= (n < 6 ? 1 : 2) && (C.length < 2 || C[1][0] > C[0][0])) return C[0][1];
  const s = ALL.filter(k => k.length === n + 1 && [...k].some((_, i) => k.slice(0, i) + k.slice(i + 1) === z)); return s.length === 1 ? s[0] : null;
}
/* words the reader found, put back on their rows and cut into columns: [text, x, y, height] */
function pieces(lines) {
  const ws = lines.flatMap(l => l.w).filter(w => w[4] > 0).sort((a, b) => a[2] + a[4] / 2 - b[2] - b[4] / 2), rows = [], out = [];
  for (const w of ws) { const c = w[2] + w[4] / 2, r = rows.slice(-12).find(r => Math.abs(r[0] - c) < .45 * Math.min(r[1], w[4])); if (r) r[2].push(w); else rows.push([c, w[4], [w]]); }
  const put = s => out.push([s.map(w => w[0]).join(''), s.reduce((a, w) => a + w[1] + w[3] / 2, 0) / s.length, s[0][2] + s[0][4] / 2, Math.max(...s.map(w => w[4]))]);
  for (const r of rows) { let cur = []; for (const w of r[2].sort((a, b) => a[1] - b[1])) { const p = cur.at(-1); if (p && w[1] - p[1] - p[3] > 1.8 * Math.max(w[4], p[4])) { put(cur); cur = []; } cur.push(w); } if (cur.length) put(cur); }
  return out;
}
const only = n => BY.has(n) && !H.has(n), theirs = n => H.has(n) && !BY.has(n);
/* null: not this game, let the others look */
function scan(lines, mouse) {
  const seg = pieces(lines), hits = [], all = seg.map(s => sq(s[0])).join(' '); let unread = 1e9;
  const d = s => mouse ? Math.hypot(s[0] - mouse[0], s[1] - mouse[1]) / Math.max(s[2], 1) : 1e9;
  for (const [t, x, y, h] of seg) { const z = sq(t); if (/^[?？]{2,}$/.test(z)) { unread = Math.min(unread, d([x, y, h])); continue; } const c = (z.match(/[\u3400-\u9fff\u{20000}-\u{2ffff}]/gu) || []).join(''), n = c && near(c); if (n && !(n.length < 3 && z.length > n.length + 3)) hits.push([x, y, h, n]); }
  const names = [...new Set(hits.map(h => h[3]))]; if (!names.some(n => BY.has(n))) return null;
  const mine = names.filter(only).length + new Set(all.match(MINE)).size, yours = names.filter(theirs).length + new Set(all.match(YOURS)).size; if (yours > mine) return null;
  const nh = Math.min(...hits.map(d)); if (unread < nh && unread < 9) return mine ? { ok: false, why: 'unknown one' } : null;
  const ours = hits.filter(h => BY.has(h[3])), f = nh < 9 ? hits.reduce((a, b) => d(b) < d(a) ? b : a) : ours.reduce((a, b) => b[2] > a[2] ? b : a); if (!BY.has(f[3])) return null;
  const rest = names.filter(n => n !== f[3] && BY.has(n)); return { ok: true, kind: 'petit', main: info(BY.get(f[3])), rest: rest.slice(0, 6).map(n => info(BY.get(n))), more: Math.max(0, rest.length - 6), both: mine === yours && H.has(f[3]) };
}
const REG = [[/沐雪|H?84/i, 'H84'], [/H83|八三/i, 'H83'], [/T31|三一/i, 'T31'], [/禾夏/, '禾'], [/塔法/, '塔'], [/星海/, '星']], PL = ['平原湖泊', '山地湖泊', '瀑布', '近海', '河流', '空中', '樹幹', '草地', '花朵', '灌木', '礦石', '作物', '海邊', '崖壁'];
/* only: true when the game must be named or clear from the question */
function ask(q) {
  const t = sq(q), said = /星布|谷地/.test(t); if (/心動|小鎮/.test(t) && !said) return null; let left = t; const got = [];
  for (const n of [...ALL].sort((a, b) => b.length - a.length)) if (left.includes(n) && (n.length > 1 || t === n)) { if (BY.has(n)) got.push(n); left = left.replaceAll(n, '。'); }
  if (got.length) return { ok: true, kind: 'petit', main: info(BY.get(got[0])), rest: got.slice(1, 7).map(n => info(BY.get(n))), more: Math.max(0, got.length - 7), both: !said && !got.some(only) && H.has(got[0]) };
  const r = REG.find(x => x[0].test(t)), p = PL.find(x => t.includes(x)); if (!said && !(r && /釣|魚|蟲|抓|撿|蝦|蟹/.test(t))) return null; if (!r && !p && !/雨|雪|晚上|夜|白天|春|夏|冬/.test(t.replace('禾夏', '').replace('沐雪', ''))) return null;
  const k = /蟲/.test(t) ? '蟲' : /蝦|蟹|貝|海岸|海邊|撿|趕海/.test(t) ? '海' : /釣|魚/.test(t) ? '魚' : '', u = t.replace('禾夏', '').replace('沐雪', ''), s = /春/.test(u) ? '春' : /夏/.test(u) ? '夏' : /冬/.test(u) ? '冬' : '', tm = /晚上|夜/.test(u) ? '夜' : /白天|早上|下午/.test(u) ? '日' : '', w = /雨/.test(u) ? '雨' : /雪/.test(u) ? '雪' : '';
  let L = D.filter(o => (!k || o.k === k) && (!r || o.r === r[1]) && (!p || o.p.includes(p)) && (!s || o.s === '年' || o.s.includes(s)) && (!tm || o.t === '全' || o.t === tm) && (!w || o.w === '任' || o.w === w)); if (!L.length) return null;
  const rare = o => (w && o.w === w ? 4 : 0) + (tm && o.t === tm ? 2 : 0) + (s && o.s !== '年' ? 1 : 0); L.sort((a, b) => rare(b) - rare(a) || b.g - a.g);
  return { ok: true, kind: 'petitlist', reg: !!r, head: [r && R[r[1]], p, s && s + '季', tm && T[tm], w && W[w]].filter(Boolean).join('、'), total: L.length, list: L.slice(0, 9).map(info) };
}
const when = o => o.time + (o.season === '全年' ? '' : '，' + o.season) + (o.sky === W.任 ? '' : '，' + o.sky), also = n => { const h = H.get(n); return h && h.loc ? h.loc.replaceAll('-', '的').replaceAll('/', '、') : ''; };
const face = r => r.kind === 'petitlist' ? { title: '星布谷地', sub: r.head, big: '', lines: [...r.list.map(o => [o.n + '：' + (r.reg ? o.p : o.place) + '，' + when(o)]), ...(r.total > r.list.length ? [['共 ' + r.total + ' 種，只列比較稀有、比較貴的', 1]] : [])] }
  : { title: r.main.n, sub: '星布谷地・' + r.main.k, big: r.main.place, lines: [['時段：' + r.main.time], ['季節：' + r.main.season], ['天氣：' + r.main.sky], ['大約賣 ' + r.main.g + ' 碎錢', 1], ...(r.both && also(r.main.n) ? [['心動小鎮也有，在' + also(r.main.n), 1]] : []), ...(r.rest.length ? [['—', 1], ...r.rest.map(o => [o.n + '：' + o.place + '，' + when(o), 1])] : []), ...(r.more ? [['還有 ' + r.more + ' 種，滑鼠移到想看的那隻上面再按', 1]] : [])] };
const words = r => '星布谷地圖鑑：' + (r.kind === 'petitlist' ? r.head + '有 ' + r.total + ' 種，' + r.list.slice(0, 5).map(o => o.n + '在' + o.place + '，' + when(o)).join('；') : [r.main, ...r.rest].slice(0, 5).map(o => o.n + '在' + o.place + '，' + o.time + '，' + o.season + '，' + o.sky + '，大約賣 ' + o.g + ' 碎錢').join('；')) + '。' + (r.both && also(r.main.n) ? '心動小鎮也有' + r.main.n + '，在' + also(r.main.n) + '。' : '');
module.exports = { ask, scan, face, words, count: D.length };
