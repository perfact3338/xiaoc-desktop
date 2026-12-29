// 心動小鎮料理：食譜、材料、賣價。名稱與一星賣價整理自 LUDENS GUIDE，材料另對照心動小鎮 BWIKI 和玩家公開整理的活動食譜；q 是照同系列推的。
const F = require('./heart-food.json'), petit = require('./petit.js'), BY = new Map(F.map(o => [o.n, o])), CR = new Set(require('./dex.json').map(o => o.n)), ST = new Set([...require('./petit.json'), ...require('./petit-more.json').recipes, ...require('./petit-more.json').friends].map(o => o.n));
const ALL = [...new Set([...BY.keys(), ...CR, ...ST])], LONG = [...ALL].sort((a, b) => b.length - a.length);
const sq = t => t.replace(/\s+/g, ''), alias = t => t.replace(/起司|起士|乳酪|芝士/g, '奶酪').replace(/黃油/g, '奶油').replace(/土豆|洋芋/g, '馬鈴薯').replace(/西紅柿|蕃茄/g, '番茄').replace(/菠蘿/g, '鳳梨').replace(/紅蘿蔔/g, '胡蘿蔔').replace(/牛油果/g, '酪梨').replace(/咖啡拿鐵|(?<!冰杯)拿鐵(?!咖啡)/g, '拿鐵咖啡').replace(/(葡萄|鳳梨|蘋果)果醬/g, '$1醬').replace(/意麵/g, '義麵').replace(/優格/g, '優酪乳');
const parts = o => (o.m || '').split('＋').filter(Boolean).map(x => x.replace(/×\d+$/, '')), nice = m => m.replaceAll('＋', ' ＋ ').replaceAll('/', '或');
const uses = (o, x) => parts(o).some(p => p.split('/').includes(x)), MAT = [...new Set(F.flatMap(parts).flatMap(p => p.split('/')))].filter(x => !x.startsWith('任意')).sort((a, b) => b.length - a.length);
const how = v => v === undefined ? '' : v === '蘑菇任務' ? '做完馬西莫的傳聞任務解鎖' : v === '願星' ? '找朵朵用滿願星買' : '烹飪 ' + v + ' 級';
const from = o => o.ev ? (o.ev === '活動或聯動' ? '活動或聯動料理' : o.ev + '活動的料理') : '';
const BAD = /^詭異的/, info = o => ({ n: o.n, mat: o.m ? nice(o.m) : BAD.test(o.n) ? '煮失敗就會變這個' : '材料還沒查到', g: o.g || 0, ev: from(o), lv: how(o.lv), q: !!o.q, next: F.filter(f => uses(f, o.n)).slice(0, 4).map(f => f.n).join('、') });
const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; };
function near(z) {
  if (BY.has(z) || CR.has(z) || ST.has(z)) return z; const y = alias(z); if (BY.has(y)) return y; const n = z.length; if (n < 4) return null;
  const C = ALL.filter(k => k.length === n).map(k => [diff(z, k), k]).sort((a, b) => a[0] - b[0]);
  if (C.length && C[0][0] <= (n < 6 ? 1 : 2) && (C.length < 2 || C[1][0] > C[0][0])) return C[0][1];
  const s = ALL.filter(k => k.length === n + 1 && [...k].some((_, i) => k.slice(0, i) + k.slice(i + 1) === z)); return s.length === 1 ? s[0] : null;
}
/* seg: [text, x, y, height] as petit.pieces gives them. null: no dish of this game here */
function scan(lines, mouse) {
  const seg = petit.pieces(lines), hits = []; let unread = 1e9; const d = s => mouse ? Math.hypot(s[0] - mouse[0], s[1] - mouse[1]) / Math.max(s[2], 1) : 1e9;
  for (const [t, x, y, h] of seg) { const z = sq(t); if (/^[?？]{2,}$/.test(z)) { unread = Math.min(unread, d([x, y, h])); continue; } const c = (z.match(/[\u3400-\u9fff]/g) || []).join(''), n = c && near(c); if (n && !(n.length < 3 && z.length > n.length + 1)) hits.push([x, y, h, n]); }
  const food = seg.filter(s => ING.has(alias(sq(s[0]))) && !BY.has(alias(sq(s[0])))).map(s => [s[1], s[2], s[3], alias(sq(s[0]))]), ours = hits.filter(h => BY.has(h[3])); let nh = Math.min(1e9, ...hits.map(d)); const fd = Math.min(1e9, ...food.map(d)); if (food.length && fd < 9 && fd < nh && fd < unread) { const all = seg.map(s => sq(s[0])).join(' '); return /煮鍋|榨汁機|禾夏|塔法|碎錢|露卡/.test(all) ? null : cooks(food.reduce((a, b) => d(b) < d(a) ? b : a)[3], /占格|擺放|家園|發展家|小鎮|馬西莫|資訊卡/.test(all)); }
  if (!ours.length) return null;
  if (unread < nh && unread < 9) return hits.some(h => CR.has(h[3])) ? null : { ok: false, why: 'unknown one' };
  const f = nh < 9 ? hits.reduce((a, b) => d(b) < d(a) ? b : a) : hits.reduce((a, b) => b[2] > a[2] ? b : a); if (!BY.has(f[3])) return null;
  const rest = [...new Set(ours.map(h => h[3]))].filter(n => n !== f[3]); return { ok: true, kind: 'heartdish', near: nh < 9, main: info(BY.get(f[3])), rest: rest.slice(0, 6).map(n => info(BY.get(n))), more: Math.max(0, rest.length - 6) };
}
const ING = new Set(MAT);
const EVS = [...new Set(F.map(o => o.ev).filter(e => e && e !== '活動或聯動'))], daily = (a, b) => !!a.ev - !!b.ev || (b.g || 0) - (a.g || 0), FRUIT = /^(蘋果|橘子|藍莓|樹莓|草莓|葡萄|鳳梨)$/, VEG = /^(番茄|馬鈴薯|生菜|胡蘿蔔|玉米|茄子)$/;
/* an ingredient pointed at: what it goes into */
function cooks(x, sure) { const L = F.filter(o => uses(o, x)).sort(daily), any = FRUIT.test(x) ? '水果' : VEG.test(x) ? '蔬菜' : '', p = sure ? null : petit.ask(x + '可以做什麼料理', true), r = { ok: true, kind: 'heartlist', near: true, head: '用' + x + '做的料理', total: L.length, list: L.slice(0, 9).map(info), note: '平常能做的排前面' + (any ? '；寫「任意' + any + '」的也能放' : ''), mats: [x] }; return p && p.kind === 'petitcook' ? { ...r, kind: 'heartboth', petit: p } : r; }
const names = sure => [...new Set([...BY.keys(), ...CR, ...MAT, ...(sure ? [] : ST)])];
const card = (n, dex, petit) => BY.has(n) ? { ok: true, kind: 'heartdish', main: info(BY.get(n)), rest: [], more: 0 } : CR.has(n) ? dex.ask(n) : ING.has(n) ? cooks(n, true) : petit.ask(n, true);
const brief = (n, dex, petit) => { const r = card(n, dex, petit); return r && { n, t: r.kind === 'heartdish' ? r.main.mat : r.kind === 'heartlist' ? '食材，可以做 ' + r.total + ' 道料理' : r.main ? (r.main.place || r.main.mat || '') + (r.main.time ? '，' + r.main.time : '') + (r.main.sky ? '，' + r.main.sky : '') : '' }; };
const COOK = /食譜|料理|做什麼|煮什麼|可以煮|能煮|做法|材料|怎麼做|怎麼煮/;
function ask(q, free) {
  const t0 = sq(q), said = /心動|小鎮/.test(t0), t = alias(t0.replace(/心動小鎮|心動|小鎮/g, '')); if (/POE|流亡|黯道/i.test(t0) || /星布|谷地/.test(t0) && !said) return null;
  let left = t0, others = false; const got = []; for (const s of [t0, t]) { left = s; for (const n of LONG) if (left.includes(n) && (n.length > 1 || s === n)) { if (BY.has(n)) { if (!got.includes(n)) got.push(n); } else if (s === t0) others = true; left = left.replaceAll(n, '。'); } if (got.length) break; }
  const cook = COOK.test(t), make = /(可以|能|拿去|拿來)(做|煮)|做什麼|煮什麼|用.+(做|煮)/.test(t);
  if (got.length && !make) { if (!free && !(said || /食譜/.test(t) || cook && got[0].length > 3)) return null; return { ok: true, kind: 'heartdish', main: info(BY.get(got[0])), rest: got.slice(1, 7).map(n => info(BY.get(n))), more: Math.max(0, got.length - 7) }; }
  if (!got.length && others && !(make && said)) return null;
  const list = (L, head, note) => ({ ok: true, kind: 'heartlist', head, total: L.length, list: L.slice(0, 9).map(info), note });
  const e = EVS.find(x => t.includes(x)); if (e && (cook || said || free)) return list(F.filter(o => o.ev === e).sort((a, b) => (b.g || 0) - (a.g || 0)), e + '的料理', '賣貴的排前面');
  if (/最(貴|賺|值錢|高)|賺錢|賣.*(貴|多錢)/.test(t) && (/料理|食譜|菜|煮/.test(t)) && (said || free)) { const L = F.filter(o => !o.ev && o.g).sort((a, b) => b.g - a.g); return { ...list(L, '平常就能做、賣最貴的料理', '只看賣價，沒扣材料錢'), rank: true }; }
  if (!cook) return null; let u = t.replace(/料理|食譜|材料/g, ''); const m = []; for (const x of [...new Set([...MAT, '火龍果'])].sort((a, b) => b.length - a.length)) if (u.includes(x) && (x.length > 1 || /用肉|肉(可以|能)/.test(u))) { m.push(x); u = u.replaceAll(x, '。'); }
  if (!m.length || !free && !said && !/食譜|料理/.test(t)) return null; const L = F.filter(o => m.every(x => uses(o, x))).sort(daily); if (!L.length) return null;
  const any = m.length === 1 && (FRUIT.test(m[0]) ? '水果' : VEG.test(m[0]) ? '蔬菜' : ''), r = { ...list(L, '用' + m.join('、') + '做的料理', '平常能做的排前面' + (any ? '；寫「任意' + any + '」的也能放' : '')), mats: m }, p = said || got.length ? null : petit.ask(q, free); return p && p.kind === 'petitcook' ? { ...r, kind: 'heartboth', petit: p } : r;
}
const price = o => o.g ? '一星賣 ' + o.g + '，五星賣 ' + o.g * 8 : '', cnt = (r, n) => r.total > n ? '共 ' + r.total + ' 道，' : '';
const short = o => o.n + '：' + o.mat + (o.g ? '（' + o.g + '）' : '');
const face = r => r.kind === 'heartmaybe' ? { title: '有個字看不清楚', sub: '應該是其中一個', big: '', lines: r.list.map(o => [o.n + (o.t ? '：' + o.t : '')]) } : r.kind === 'heartlist' ? { title: '心動小鎮', sub: r.head, big: '', lines: [...r.list.map(o => [short(o)]), [cnt(r, r.list.length) + r.note + '。括號是一星賣價', 1]] }
  : r.kind === 'heartboth' ? { title: '用' + r.mats.join('、') + '做的料理', sub: '', big: '', lines: [['心動小鎮（括號是一星賣價）', 1], ...r.list.slice(0, 5).map(o => [short(o)]), [cnt(r, 5) + r.note, 1], ['星布谷地', 1], ...r.petit.list.slice(0, 4).map(o => [o.n + '：' + o.mat]), ['打「心動小鎮' + r.mats[0] + '料理」只看一邊', 1]] }
  : { title: r.main.n, sub: '心動小鎮・料理', big: r.main.mat, weak: !/＋|×/.test(r.main.mat), lines: [...(r.main.g ? [[price(r.main)]] : []), ...(r.main.lv ? [[r.main.lv]] : []), ...(r.main.ev ? [[r.main.ev + '，沒活動時材料可能拿不到', 1]] : []), ...(r.main.next ? [['還能拿去做：' + r.main.next, 1]] : []), ...(r.main.q ? [['材料是照同系列推的，不保證', 1]] : []), ...(r.rest.length ? [['—', 1], ...r.rest.map(o => [short(o), 1])] : []), ...(r.more ? [['還有 ' + r.more + ' 道，滑鼠移到想看的上面再按', 1]] : [])] };
const say = o => o.n + (/＋|×/.test(o.mat) ? '要用' : '：') + o.mat + (o.g ? '，一星賣 ' + o.g : '') + (o.lv ? '，' + o.lv : '') + (o.ev ? '，是' + o.ev : '') + (o.q ? '（材料照同系列推的，不確定）' : '');
const words = r => '心動小鎮料理：' + (r.kind === 'heartdish' ? [r.main, ...r.rest].slice(0, 4).map(say).join('；') : r.head + '有 ' + r.total + ' 道，' + r.list.slice(0, r.kind === 'heartboth' ? 3 : 5).map(o => o.n + '（' + o.mat + (o.g ? '，一星賣 ' + o.g : '') + '）').join('；') + (r.rank ? '。只看賣價，沒扣材料錢' : '')) + '。' + (r.petit ? petit.words(r.petit) : '');
module.exports = { names, card, brief, ask, scan, face, words, count: F.length };
