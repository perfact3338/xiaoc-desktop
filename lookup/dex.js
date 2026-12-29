// 心動小鎮圖鑑：魚、蟲、鳥在哪、什麼時候、什麼天氣。名字看得到就直接查；還是「???」的，用畫面上的地點倒推。
const D = require('./dex.json'), BY = new Map(D.map(o => [o.n, o]));
const W = { s: '晴天', r: '雨天', b: '彩虹' }, SPAN = { APEN: '全天', N: '0–6 點', A: '6–12 點', P: '12–18 點', E: '18–24 點', AP: '6–18 點', PE: '12–24 點', EN: '18–6 點', AN: '0–12 點', APE: '6–24 點', PEN: '12–6 點', APN: '0–18 點', AEN: '18–12 點' };
const sq = t => t.replace(/\s+/g, '').replace('靈像', '靈橡').replace('紫光沙灘', '紫光海灘').replace('跳跳臺', '跳跳台');
const PLACES = [...new Set(D.flatMap(o => o.loc.split('/').flatMap(x => x.split('-'))).filter(Boolean))].sort((a, b) => b.length - a.length);
const PARENT = D.flatMap(o => o.loc.split('/')).filter(x => x.includes('-')).map(x => x.split('-'));
/* this season's: d = [opens, ends] */
const clock = () => +(process.env.XC_NOW ? new Date(process.env.XC_NOW) : new Date()), state = o => !o.d ? '' : clock() < +new Date(o.d[0]) ? 'soon' : clock() >= +new Date(o.d[1]) ? 'over' : 'now', day = x => { const d = new Date(+new Date(x) + 288e5); return d.getUTCMonth() + 1 + '/' + d.getUTCDate(); };
const placeOf = o => state(o) === 'over' ? '季節結束了，現在抓不到' : o.loc.replaceAll('-', '的').replaceAll('/', '、') || (o.s && o.s !== '海貝' ? '以前活動的限定，現在應該抓不到' : '地點還沒查到');
const noteOf = o => state(o) === 'soon' ? day(o.d[0]) + ' 早上 6 點才開放' : state(o) === 'now' ? '抓到 ' + day(o.d[1]) + ' 早上 6 點為止' : o.note;
const info = o => ({ n: o.n, k: o.k, place: placeOf(o), time: SPAN[o.t], sky: o.w.length === 3 ? '什麼天氣都可以' : [...o.w].map(c => W[c]).join('、'), lv: o.lv, g: o.g, note: noteOf(o), q: o.q, s: o.s || '' });
const HUE = '紅藍綠紫黃粉橙青白黑灰棕金銀彩橘';   // 小藍雀 is not a badly read 小綠雀
const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n += HUE.includes(a[i]) && HUE.includes(b[i]) ? 9 : 1; return n; };
function near(z) {
  if (BY.has(z)) return z; const n = z.length; if (n < 3) return null;
  const C = [...BY.keys()].filter(k => k.length === n).map(k => [diff(z, k), k]).sort((a, b) => a[0] - b[0]);
  if (C.length && C[0][0] <= (n < 6 ? 1 : 2) && (C.length < 2 || C[1][0] > C[0][0])) return C[0][1];
  const S = [...BY.keys()].filter(k => k.length === n + 1 && [...k].some((_, i) => k.slice(0, i) + k.slice(i + 1) === z)); return S.length === 1 ? S[0] : null;
}
function where(t) { const out = []; for (const p of PLACES) if (t.includes(p)) { out.push(p); t = t.replaceAll(p, '。'); } return out.filter(p => !PARENT.some(([a, b]) => a === p && out.includes(b))); }
const fits = (o, P) => Math.max(0, ...o.loc.split('/').map(x => { const s = x.split('-'); return P.includes(s.at(-1)) ? 2 : s.length > 1 && P.includes(s[0]) ? 1 : 0; }));
function times(t) {
  if (/全天|全時間/.test(t)) return 'APEN'; let s = [['A', '上午'], ['P', '下午'], ['E', '晚上'], ['N', '凌晨']].filter(x => t.includes(x[1])).map(x => x[0]).join('');
  for (const m of t.matchAll(/(?<!\d)(\d{1,2})(?:[:：]00)?[~～\-–—至到](\d{1,2})(?:[:：]00)?(?!\d)/g)) { const a = +m[1], b = +m[2]; if (a % 6 || b % 6 || a > 24 || b > 24) continue; for (const [c, h] of [['N', 0], ['A', 6], ['P', 12], ['E', 18]]) if (a < b ? a <= h && h < b : h >= a || h < b) s += c; }
  return [...'APEN'].filter(c => s.includes(c)).join('');
}
function guess(t, { seen = [], limit = 8, now = false } = {}) {
  const P = where(t), kind = (now ? /魚|釣/ : /魚類觀察|釣/).test(t) ? '魚' : /蟲/.test(t) ? '蟲' : (now ? /鳥/ : /觀鳥|鳥類/).test(t) ? '鳥' : '', used = [];
  const C = D.filter(o => o.loc && !/soon|over/.test(state(o)) && (!kind || o.k === kind) && !seen.includes(o.n)).map(o => [fits(o, P), o]).filter(c => c[0]); if (!C.length) return null;
  const top = Math.max(...C.map(c => c[0])); let L = C.filter(c => c[0] === top).map(c => c[1]);
  const has = (v, all) => [...v].every(c => all.includes(c)), lv = t.match(/(?:等級|lv\.?)[:：]?(\d{1,2})|(\d{1,2})級/i), sky = [['s', /晴/], ['r', /雨天|下雨/], ['b', /彩虹/]].filter(x => x[1].test(t)).map(x => x[0]).join(''), tm = times(t);
  for (const [name, v, ok] of [['時段', tm, o => now ? has(tm, o.t) : o.t === tm], ['天氣', sky, o => now ? has(sky, o.w) : o.w === sky], ['等級', lv, o => o.lv === +(lv[1] || lv[2])]]) { if (!v) continue; const K = L.filter(ok); if (K.length) { L = K; used.push(name); } }
  return { ok: true, kind: 'guess', places: P, list: L.sort((a, b) => !!a.s - !!b.s || a.lv - b.lv).slice(0, limit).map(info), used };
}
/* words the reader found, put back on their rows and cut into columns: [text, x, y, height] */
function pieces(lines) {
  const ws = lines.flatMap(l => l.w).filter(w => w[4] > 0).sort((a, b) => a[2] + a[4] / 2 - b[2] - b[4] / 2), rows = [], out = [];
  for (const w of ws) { const c = w[2] + w[4] / 2, r = rows.slice(-12).find(r => Math.abs(r[0] - c) < .45 * Math.min(r[1], w[4])); if (r) r[2].push(w); else rows.push([c, w[4], [w]]); }
  const put = s => out.push([s.map(w => w[0]).join(''), s.reduce((a, w) => a + w[1] + w[3] / 2, 0) / s.length, s[0][2] + s[0][4] / 2, Math.max(...s.map(w => w[4]))]);
  for (const r of rows) { let cur = []; for (const w of r[2].sort((a, b) => a[1] - b[1])) { const p = cur.at(-1); if (p && w[1] - p[1] - p[3] > 1.8 * Math.max(w[4], p[4])) { put(cur); cur = []; } cur.push(w); } if (cur.length) put(cur); }
  return out;
}
function scan(lines, mouse) {
  const seg = pieces(lines), hits = [], q = [], all = seg.map(s => sq(s[0])).join(' ');
  for (const [t, x, y, h] of seg) { const z = sq(t); if (/^[?？]{2,}$/.test(z)) { q.push([x, y, h]); continue; } const c = (z.match(/[\u3400-\u9fff]/g) || []).join(''), n = c && near(c); if (n && !(n.length < 3 && z.length > n.length + 3)) hits.push([x, y, h, n]); }
  const d = s => mouse ? Math.hypot(s[0] - mouse[0], s[1] - mouse[1]) / Math.max(s[2], 1) : 1e9, names = [...new Set(hits.map(h => h[3]))], nq = Math.min(1e9, ...q.map(d)), nh = Math.min(1e9, ...hits.map(d));
  if (q.length && (!hits.length || nq < nh && nq < 9)) { const g = guess(all, { seen: names }); if (g) return g; if (!hits.length) return { ok: false, why: 'need place' }; }
  if (hits.length) { const f = nh < 9 ? hits.reduce((a, b) => d(b) < d(a) ? b : a) : hits.reduce((a, b) => b[2] > a[2] ? b : a), rest = names.filter(n => n !== f[3]); return { ok: true, kind: 'dex', near: nh < 9, main: info(BY.get(f[3])), rest: rest.slice(0, 6).map(n => info(BY.get(n))), more: Math.max(0, rest.length - 6) }; }
  if (where(all).length && /魚類觀察|蟲蟲物語|觀鳥日記/.test(all)) return guess(all); return null;
}
/* the collection book: which card is the mouse on? its name is the first one straight below. A name we do not have is said so, never swapped for the one next to it */
const BOOK = /魚類觀察|蟲蟲物語|觀鳥日記|當前潮流季/, UI = /潮流季|^日常$|全部|資訊|獲得|物語|觀察|日記|事件|限定|任務|全天|晴天|雨天|彩虹|時間|天氣|等級|解鎖|尚未|可以/;
function page(lines, mouse, sure) {
  const seg = pieces(lines), all = seg.map(s => sq(s[0])).join(' '); if (!mouse || !sure && !BOOK.test(all)) return null;
  const L = seg.map(([t, x, y, h]) => { const z = sq(t), blank = /^[?？]{2,}$/.test(z), own = /^暫未獲?得/.test(z), c = (z.match(/[\u3400-\u9fff]/g) || []).join('').replace(/^暫未獲?得/, ''); return { c, x, y, h, blank, own }; }).filter(s => s.blank || s.own && s.c.length > 1 || s.c.length > 1 && s.c.length < 11 && !UI.test(s.c) && where(s.c).join('').length < s.c.length - 1);
  const on = L.filter(s => { const dx = Math.abs(s.x - mouse[0]) / s.h, dy = (s.y - mouse[1]) / s.h; return s.own ? dx < 9 && Math.abs(dy) < 12 : dx < 4.6 && dy > -1.2 && dy < 8.6; }).sort((a, b) => a.own - b.own || a.y - b.y)[0];
  const inGrid = s => L.some(o => o !== s && (Math.abs(o.y - s.y) < .7 * s.h && Math.abs(o.x - s.x) > 3 * s.h || Math.abs(o.x - s.x) < .8 * s.h && Math.abs(o.y - s.y) > 4 * s.h));
  if (!on || !on.blank && !on.own && !near(on.c) && !inGrid(on)) {   // on the open page at the right: the big name there
    const K = L.filter(s => !s.blank && near(s.c)).sort((a, b) => b.h - a.h), n = K.length && (K.length === 1 || K[0].h > 1.15 * K[1].h) && near(K[0].c); return n ? { ok: true, kind: 'dex', near: false, main: info(BY.get(n)), rest: [], more: 0 } : { ok: false, why: 'aim' }; }
  if (on.blank) return guess(all) || { ok: false, why: 'need place' };
  const n = near(on.c); if (!n) return { ok: false, why: 'not in book', n: on.c, seg: on };
  const rest = [...new Set(L.filter(s => !s.blank && s !== on).map(s => near(s.c)).filter(x => x && x !== n))]; return { ok: true, kind: 'dex', near: true, main: info(BY.get(n)), rest: rest.slice(0, 3).map(x => info(BY.get(x))), more: 0 };
}
function ask(q) {
  const t = sq(q), got = []; let left = t; for (const n of [...BY.keys()].sort((a, b) => b.length - a.length)) if (left.includes(n) && (n.length > 1 || t === n || new RegExp(n + '(在|要|怎|去|哪)').test(t))) { got.push(BY.get(n)); left = left.replaceAll(n, '。'); }
  if (got.length) return { ok: true, kind: got.length > 1 ? 'dexlist' : 'dex', main: info(got[0]), rest: got.slice(1, 7).map(info), more: Math.max(0, got.length - 7) };
  return where(t).length && /釣|魚|蟲|抓|鳥|拍/.test(t) ? guess(t, { limit: 10, now: true }) : null;
}
module.exports = { ask, scan, page, pieces, count: D.length };
