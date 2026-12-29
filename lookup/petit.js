// 星布谷地：魚、昆蟲、海岸生物的出沒條件，料理食譜，友鄰送禮。資料改編自 Petit Planet DB Open Data（CC BY 4.0，https://petitplanetdb.wiki/），繁中名稱對照 Starsea Log。
const D = require('./petit.json'), MORE = require('./petit-more.json'), FR = MORE.friends.map(o => ({ ...o, k: '友' })), RC = MORE.recipes.map(o => ({ ...o, k: '料' })), BY = new Map([...D, ...RC, ...FR].map(o => [o.n, o])), H = new Map([...require('./dex.json'), ...require('./heart-food.json').map(o => ({ n: o.n }))].map(o => [o.n, o]));   // H: 心動小鎮, some creatures live in both games
const R = { 全: '全地區', 禾: '禾夏', 塔: '塔法', 星: '星海星嶼', H83: '禾夏 H83 區星嶼', T31: '塔法 T31 區星嶼', H84: '沐雪季星嶼（禾夏 H84 區）' }, S = { 年: '全年', 春夏: '春、夏季', 冬春: '冬、春季', 冬: '冬季', 春: '春季', 夏: '夏季' }, T = { 全: '全天', 日: '白天', 夜: '夜晚' }, W = { 任: '什麼天氣都可以', 雨: '雨天', 雪: '下雪' }, K = { 魚: '魚', 蟲: '昆蟲', 海: '海岸生物' };
const sq = t => t.replace(/\s+/g, ''), MINE = /星布|谷地|全地區|禾夏|塔法|星嶼|沐雪|平原湖泊|山地湖泊|瀑布下|潮間帶|海岸生物|碎錢|露卡|趕海|友鄰|送禮|煮鍋|榨汁機|親密度/g, YOURS = /心動|小鎮|馬西莫|美食生活|魚類觀察|蟲蟲物語|觀鳥日記/g;
const lovers = n => FR.filter(f => f.love.split('、').includes(n)).map(f => f.n).join('、');
const dish = o => ({ t: '料', n: o.n, k: '料理', pot: o.pot, mat: o.m ? o.m.replaceAll('＋', ' ＋ ').replaceAll('/', '或') : '觸發奇蹟盛宴才有，沒有固定材料', how: /^\d+$/.test(o.lv) ? '廚師 ' + o.lv + ' 級' : o.lv === '自由搭配' ? '材料自由搭配' : o.lv === '奇蹟盛宴' ? '' : o.lv + '解鎖', q: o.q, hp: o.hp, g: o.g, love: lovers(o.n) });
const pal = o => ({ t: '友', n: o.n, k: '友鄰', from: o.from, bd: o.bd, love: o.love, like: o.like, hate: o.hate });
const info = o => o.k === '料' ? dish(o) : o.k === '友' ? pal(o) : ({ t: '生', love: lovers(o.n), n: o.n, k: K[o.k], p: o.p, place: o.r === '全' ? o.p + '（全地區都有）' : R[o.r] + '的' + o.p, time: T[o.t], season: S[o.s], sky: W[o.w], g: o.g });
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
  const rest = names.filter(n => n !== f[3] && BY.has(n)); return { ok: true, kind: 'petit', near: nh < 9, main: info(BY.get(f[3])), rest: rest.slice(0, 6).map(n => info(BY.get(n))), more: Math.max(0, rest.length - 6), both: mine === yours && H.has(f[3]) };
}
const REG = [[/沐雪|H?84/i, 'H84'], [/H83|八三/i, 'H83'], [/T31|三一/i, 'T31'], [/禾夏/, '禾'], [/塔法/, '塔'], [/星海/, '星']], PL = ['平原湖泊', '山地湖泊', '瀑布', '近海', '河流', '空中', '樹幹', '草地', '花朵', '灌木', '礦石', '作物', '海邊', '崖壁'];
/* what is out there right now. The game runs on real time; day is 6-18, night 18-6. Seasons by month (12-2 winter), Taiwan time */
const SNOW_ENDS = Date.UTC(2027, 1, 21, 21, 59);
function now(t = '', at = Date.now()) {
  const c = new Date(at + 288e5), h = c.getUTCHours(), m = c.getUTCMonth() + 1, tm = h >= 6 && h < 18 ? '日' : '夜', s = m < 3 || m === 12 ? '冬' : m < 6 ? '春' : m < 9 ? '夏' : '秋', snow = at < SNOW_ENDS;
  const k = /蟲/.test(t) ? '蟲' : /蝦|蟹|貝|海岸|海邊|撿|趕海/.test(t) ? '海' : /釣|魚/.test(t) ? '魚' : '', r = REG.find(x => x[0].test(t));
  const L = D.filter(o => (!k || o.k === k) && (!r || o.r === r[1]) && (o.r !== 'H84' || snow) && (o.s === '年' || o.s.includes(s)) && (o.t === '全' || o.t === tm)), P = L.filter(o => o.t !== '全' || o.s !== '年' || o.w !== '任').sort((a, b) => b.g - a.g);
  return { ok: true, kind: 'petitnow', head: [r && R[r[1]], k && K[k], s + '季', T[tm]].filter(Boolean).join('、'), until: tm === '日' ? '晚上 6 點' : '早上 6 點', reg: !!r, total: L.length, some: P.length, snow: snow && (!r || r[1] === 'H84'), list: (P.length ? P : [...L].sort((a, b) => b.g - a.g)).slice(0, 9).map(info) };
}
/* who likes a thing */
function gift(t, got) {
  if (got.some(n => BY.get(n).k === '友')) return null; const all = FR.flatMap(f => f.love.split('、').map(x => [x, f.n])), hit = all.filter(([x]) => t.includes(x)); if (!hit.length) return got.some(only) || /星布|谷地|友鄰/.test(t) ? { ok: true, kind: 'petitgift', item: got[0] || '', who: '', list: FR.map(f => ({ n: f.n, love: f.love, hate: f.hate })) } : null;
  const x = hit.sort((a, b) => b[0].length - a[0].length)[0][0]; return { ok: true, kind: 'petitgift', item: x, who: [...new Set(hit.filter(h => h[0] === x).map(h => h[1]))].join('、'), list: [] };
}
const MAT = [...new Set(RC.flatMap(o => o.m.split(/[＋/]/)).map(x => x.replace(/^[紫金]色/, '')).filter(Boolean))].sort((a, b) => b.length - a.length);
/* what can be cooked with this */
function asks(t, said) {
  if (!/食譜|料理|做什麼菜|煮什麼|可以煮|能煮|可以做什麼|能做什麼|怎麼煮/.test(t)) return null; let left = t.replace(/料理|食譜/g, ''); const m = []; for (const x of MAT) if (left.includes(x)) { m.push(x); left = left.replaceAll(x, '。'); } if (!m.length || !said && !/星布|食譜|料理/.test(t)) return null;
  const L = RC.filter(o => m.every(x => o.m.split('＋').some(y => y.split('/').some(z => z.replace(/^[紫金]色/, '') === x)))).sort((a, b) => a.m.split('＋').length - b.m.split('＋').length || b.hp - a.hp); if (!L.length) return null;
  return { ok: true, kind: 'petitcook', head: m.join('、'), total: L.length, list: L.slice(0, 9).map(dish) };
}
function ask(q, free) {
  const t = sq(q), said = /星布|谷地/.test(t); if (/心動|小鎮/.test(t) && !said) return null; let left = t; const got = [];
  for (const n of [...ALL].sort((a, b) => b.length - a.length)) if (left.includes(n) && (n.length > 1 || t === n)) { if (BY.has(n)) got.push(n); left = left.replaceAll(n, '。'); }
  if (/送/.test(t) && !/送到|送出|外送|送修/.test(t)) { const g = gift(t, got); if (g) return g; }
  if (got.length) return { ok: true, kind: 'petit', main: info(BY.get(got[0])), rest: got.slice(1, 7).map(n => info(BY.get(n))), more: Math.max(0, got.length - 7), both: !said && !got.some(only) && H.has(got[0]) };
  if (/現在|目前|這時候/.test(t) && (said || free || REG.some(x => x[0].test(t))) && /抓|釣|撿|出沒|什麼|哪些/.test(t)) return now(t);
  const more = asks(t, said || free); if (more) return more;
  const r = REG.find(x => x[0].test(t)), p = PL.find(x => t.includes(x)); if (!said && !(r && /釣|魚|蟲|抓|撿|蝦|蟹/.test(t))) return null; if (!r && !p && !/雨|雪|晚上|夜|白天|春|夏|冬/.test(t.replace('禾夏', '').replace('沐雪', ''))) return null;
  const k = /蟲/.test(t) ? '蟲' : /蝦|蟹|貝|海岸|海邊|撿|趕海/.test(t) ? '海' : /釣|魚/.test(t) ? '魚' : '', u = t.replace('禾夏', '').replace('沐雪', ''), s = /春/.test(u) ? '春' : /夏/.test(u) ? '夏' : /冬/.test(u) ? '冬' : '', tm = /晚上|夜/.test(u) ? '夜' : /白天|早上|下午/.test(u) ? '日' : '', w = /雨/.test(u) ? '雨' : /雪/.test(u) ? '雪' : '';
  let L = D.filter(o => (!k || o.k === k) && (!r || o.r === r[1]) && (!p || o.p.includes(p)) && (!s || o.s === '年' || o.s.includes(s)) && (!tm || o.t === '全' || o.t === tm) && (!w || o.w === '任' || o.w === w)); if (!L.length) return null;
  const rare = o => (w && o.w === w ? 4 : 0) + (tm && o.t === tm ? 2 : 0) + (s && o.s !== '年' ? 1 : 0); L.sort((a, b) => rare(b) - rare(a) || b.g - a.g);
  return { ok: true, kind: 'petitlist', reg: !!r, head: [r && R[r[1]], p, s && s + '季', tm && T[tm], w && W[w]].filter(Boolean).join('、'), total: L.length, list: L.slice(0, 9).map(info) };
}
const when = o => o.time + (o.season === '全年' ? '' : '，' + o.season) + (o.sky === W.任 ? '' : '，' + o.sky), also = n => { const h = H.get(n); return h && h.loc ? h.loc.replaceAll('-', '的').replaceAll('/', '、') : ''; };
const brief = o => o.t === '料' ? o.mat + '（' + o.pot + '）' : o.t === '友' ? '最愛' + o.love : o.place + '，' + when(o);
const body = (o, both) => o.t === '料' ? [[o.pot + (o.how ? '，' + o.how : '')], ['體力 +' + o.hp + '，大約賣 ' + o.g + ' 碎錢'], ...(/[紫金]色/.test(o.mat) ? [['紫色、金色是材料的品質', 1]] : []), ...(o.love ? [['送給' + o.love + '，是最愛的禮物', 1]] : [])]
  : o.t === '友' ? [['最愛：' + o.love], ['喜歡：' + o.like], ['別送：' + o.hate + '（會退回）'], ['來自' + o.from + '，生日 ' + o.bd, 1], ['每天可以送一次', 1]]
  : [['時段：' + o.time], ['季節：' + o.season], ['天氣：' + o.sky], ['大約賣 ' + o.g + ' 碎錢', 1], ...(o.love ? [['送給' + o.love + '，是最愛的禮物', 1]] : []), ...(both && also(o.n) ? [['心動小鎮也有，在' + also(o.n), 1]] : [])];
const face = r => r.kind === 'petitlist' ? { title: '星布谷地', sub: r.head, big: '', lines: [...r.list.map(o => [o.n + '：' + (r.reg ? o.p : o.place) + '，' + when(o)]), ...(r.total > r.list.length ? [['共 ' + r.total + ' 種，只列比較稀有、比較貴的', 1]] : [])] }
  : r.kind === 'petitnow' ? { title: '現在抓得到', sub: '星布谷地・' + r.head, big: '', lines: [...r.list.map(o => [o.n + '：' + (r.reg ? o.p : o.place) + (o.sky === W.任 ? '' : '，' + o.sky + '才有')]), ['到' + r.until + '為止。' + (r.some > r.list.length ? '限定的有 ' + r.some + ' 種，只列比較貴的' : '列的是現在才有的'), 1], ...(r.snow ? [['沐雪季星嶼的生物到 2/22 早上，大多隨時抓得到', 1]] : [])] }
  : r.kind === 'petitcook' ? { title: '星布谷地', sub: '用' + r.head + '做的料理', big: '', lines: [...r.list.map(o => [o.n + '：' + o.mat]), ...(r.total > r.list.length ? [['共 ' + r.total + ' 道，材料少的排前面', 1]] : [])] }
  : r.kind === 'petitgift' ? { title: r.item || '友鄰送禮', sub: '星布谷地・送禮', big: r.who ? r.who + '最愛' : '', lines: r.who ? [['每天可以送一次', 1]] : [...(r.item ? [['這個不是誰的最愛，每個人最愛的是：', 1]] : []), ...r.list.map(o => [o.n + '：' + o.love])] }
  : { title: r.main.n, sub: '星布谷地・' + r.main.k, big: r.main.t === '料' ? r.main.mat : r.main.t === '友' ? '' : r.main.place, lines: [...body(r.main, r.both), ...(r.rest.length ? [['—', 1], ...r.rest.map(o => [o.n + '：' + brief(o), 1])] : []), ...(r.more ? [['還有 ' + r.more + ' 種，滑鼠移到想看的上面再按', 1]] : [])] };
const say = o => o.t === '料' ? o.n + (/固定材料/.test(o.mat) ? '是' : '要用') + o.mat + '，' + o.pot + (o.how ? '，' + o.how : '') + '，體力加 ' + o.hp + (o.love ? '，' + o.love + '最愛' : '') : o.t === '友' ? o.n + '最愛' + o.love + '；喜歡' + o.like + '；別送' + o.hate + '，會退回' : o.n + '在' + o.place + '，' + o.time + '，' + o.season + '，' + o.sky + '，大約賣 ' + o.g + ' 碎錢' + (o.love ? '，' + o.love + '最愛' : '');
const words = r => '星布谷地圖鑑：' + (r.kind === 'petitnow' ? r.head + '，現在限定的有 ' + r.some + ' 種，比較貴的是' + r.list.slice(0, 5).map(o => o.n + '（' + o.place + (o.sky === W.任 ? '' : '，' + o.sky + '才有') + '）').join('、') + '，到' + r.until + '為止' : r.kind === 'petitlist' ? r.head + '有 ' + r.total + ' 種，' + r.list.slice(0, 5).map(o => o.n + '在' + o.place + '，' + when(o)).join('；') : r.kind === 'petitcook' ? '用' + r.head + '可以做 ' + r.total + ' 道，' + r.list.slice(0, 4).map(o => o.n + '（' + o.mat + '）').join('；') : r.kind === 'petitgift' ? (r.who ? r.item + '是' + r.who + '最愛的禮物' : (r.item ? r.item + '不是誰的最愛。' : '') + r.list.slice(0, 4).map(o => o.n + '最愛' + o.love).join('；')) : [r.main, ...r.rest].slice(0, 5).map(say).join('；')) + '。' + (r.kind === 'petit' && r.both && also(r.main.n) ? '心動小鎮也有' + r.main.n + '，在' + also(r.main.n) + '。' : '');
module.exports = { pieces, ask, now, scan, face, words, count: D.length };
