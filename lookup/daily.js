// 心動小鎮每天會變的：溜溜橡木、無瑕螢石（50 天一輪，每天早上 6 點換）、天氣和流星（照日期排好，每年重複）。整理自 Tidebell、Heartodex、The Hidden Gaming Lair，並用玩家貼文回推核對。
const { spots, weather } = require('./heart-days.json'), DAY = 864e5, D0 = Date.UTC(2026, 11, 1), WX = weather.map(m => m.split(' ')), WK = '日一二三四五六';
const NAME = { R: '雨天', N: '下雪', B: '彩虹', '?': '月虹', A: '極光', H: '酷暑', P: '花瓣雨' }, FALL = { 1: '溫泉山', 2: '碼頭', 3: '森林', 4: '花田' }, SPAN = ['0–6 點', '6–12 點', '12–18 點', '18–24 點'];
const tw = at => new Date(at + 288e5), day0 = at => Math.floor((at + 288e5) / DAY) * DAY;   // midnight in Taiwan, kept as a UTC number
const md = d => { const x = new Date(d); return x.getUTCMonth() + 1 + '/' + x.getUTCDate() + '（' + WK[x.getUTCDay()] + '）'; };
const spot = d => { const [a, b] = spots[((d - D0) / DAY % 50 + 50) % 50].split('/'); return { oak: a === 'F' ? '森林的靈橡松林' : a + ' 號家園門口', rock: b === 'R' ? '溫泉山遺跡' : b + ' 號家園門口' }; };
const code = d => { const x = new Date(d); return (WX[x.getUTCMonth()][x.getUTCDate() - 1] || '....'); }, wname = c => FALL[c] ? '流星雨（落在' + FALL[c] + '）' : NAME[c] || '';
const sky = (d, from = 0) => { const c = code(d), out = []; for (let i = from; i < 4; i++) { if (c[i] === '.') continue; let j = i; while (j < 3 && c[j + 1] === c[i]) j++; out.push(SPAN[i].split('–')[0] + '–' + SPAN[j].split('–')[1] + wname(c[i])); i = j; } return out; };
const KIND = [[/流星|隕石|星隕/, '1234', '流星雨'], [/彩虹|月虹/, 'B?', '彩虹'], [/極光/, 'A', '極光'], [/花瓣/, 'P', '花瓣雨'], [/下雨|雨天|雨/, 'R', '雨天'], [/雪/, 'N', '下雪'], [/酷暑|炎熱|高溫/, 'H', '酷暑']];
function next(set, at, n) { const h = Math.floor(tw(at).getUTCHours() / 6), d0 = day0(at), out = []; for (let k = 0; k < 366 && out.length < n; k++) { const d = d0 + k * DAY, c = code(d); for (let i = k ? 0 : h; i < 4 && out.length < n; i++) if (set.includes(c[i]) && !(i > (k ? 0 : h) && c[i - 1] === c[i])) { let j = i; while (j < 3 && c[j + 1] === c[i]) j++; out.push({ d: k === 0 ? '今天' : k === 1 ? '明天' : md(d), t: SPAN[i].split('–')[0] + '–' + SPAN[j].split('–')[1], w: FALL[c[i]] ? '落在' + FALL[c[i]] : c[i] === '?' ? '月虹（晚上的彩虹）' : '' }); } } return out; }
const near = (set, at) => { const x = next(set, at, 1)[0]; return x ? x.d + ' ' + x.t + (x.w ? '，' + x.w : '') : ''; };
function today(at = Date.now()) {
  const d = day0(at), h = tw(at).getUTCHours(), g = h < 6 ? d - DAY : d, s = spot(g), n = spot(g + DAY); return { ok: true, kind: 'daynow', date: md(d), ...s, turn: h < 6 ? '早上 6 點換成' : '明天早上 6 點換成', next: n, sky: sky(d, Math.floor(h / 6)), more: [['流星雨', '1234'], ['彩虹', 'B?'], ['極光', 'A'], ['雨天', 'R']].map(([a, b]) => [a, near(b, at)]) }; }
function ask(q, free, at = Date.now()) {
  const t = q.replace(/\s+/g, ''), said = /心動|小鎮/.test(t), star = /星布|谷地/.test(t); if (/POE|流亡|黯道/i.test(t)) return null;
  if (star && !said) return /每日|每天|今日|今天要|今天做|流星|溜溜|螢石|天氣|日常/.test(t) && !/魚|蟲|釣|抓|料理|食譜/.test(t) ? { ok: true, kind: 'daystar' } : null;
  if (/溜溜|[螢萤瑩]石|橡木位置|橡樹位置/.test(t)) { const h = tw(at).getUTCHours(), g = day0(at) - (h < 6 ? DAY : 0); return { ok: true, kind: 'dayspot', list: [...Array(7)].map((_, i) => ({ d: i === 0 ? '今天' : i === 1 ? (h < 6 ? '早上 6 點起' : '明天') : md(g + i * DAY), ...spot(g + i * DAY) })) }; }
  if (!free && !said || /魚|蟲|鳥|釣|抓|拍|料理|食譜|送|糖|花束|沐雪|雪崩|在哪裡?買/.test(t)) return null;
  const k = KIND.find(x => x[0].test(t)); if (k && (said || t.length < 14)) return { ok: true, kind: 'daysky', name: k[2], list: next(k[1], at, 6) };
  if (/天氣/.test(t) || /今日|每日|今天有什麼|今天的(位置|情報)|日常/.test(t)) return today(at); return null;
}
const EVENTS = '每天固定：11、20 點引蟲出洞，12、21 點海釣，14 點黃鴨跳跳台，15 點泡泡機挑戰', MAYBE = '照整年固定的日曆算的，遊戲改版可能會動';
const face = r => r.kind === 'daynow' ? { title: '心動小鎮今天', sub: r.date, big: '', lines: [['溜溜橡木：' + r.oak], ['無瑕螢石：' + r.rock], ['天氣：' + (r.sky.join('、') || '接下來都是一般天氣')], ['—', 1], ...r.more.map(([a, b]) => ['下次' + a + '：' + b]), [r.turn + '：橡木' + r.next.oak + '，螢石' + r.next.rock, 1], [EVENTS, 1], [MAYBE, 1]] }
  : r.kind === 'dayspot' ? { title: '溜溜橡木和無瑕螢石', sub: '心動小鎮', big: '', lines: [['橡木：' + r.list[0].oak], ['螢石：' + r.list[0].rock], ['—', 1], ...r.list.slice(1).map(o => [o.d + '：橡木 ' + o.oak.replace(' 號家園門口', ' 號').replace('森林的', '') + '，螢石 ' + o.rock.replace(' 號家園門口', ' 號')]), ['每天早上 6 點換位置，幾號就是幾號家園門口', 1]] }
  : r.kind === 'daysky' ? { title: '下次' + r.name, sub: '心動小鎮', big: r.list.length ? r.list[0].d + ' ' + r.list[0].t : '這一年沒有', weak: !r.list.length, lines: [...(r.list[0]?.w ? [[r.list[0].w]] : []), ...r.list.slice(1).map(o => [o.d + ' ' + o.t + (o.w ? '，' + o.w : '')]), [MAYBE, 1]] }
  : { title: '星布谷地每天別漏', sub: '早上 6 點刷新', big: '', lines: [['沙灘：每天有漂流星，繞一圈撿'], ['天上：飛流星用捕蟲網抓'], ['樹、石頭：木材和礦石每天重長，土丘挖開有機會出隕星礦'], ['菜市收購價：中午 12 點、晚上 8 點更新'], ['友鄰：聊天、送禮'], ['這款每個人的星球不一樣，沒有大家共用的固定位置和天氣表', 1]] };
const words = r => r.kind === 'daynow' ? '心動小鎮今天：溜溜橡木在' + r.oak + '，無瑕螢石在' + r.rock + '，天氣' + (r.sky.join('、') || '接下來沒什麼特別') + '。' + r.more.map(([a, b]) => '下次' + a + '是' + b).join('；') + '。' : r.kind === 'dayspot' ? '心動小鎮今天的溜溜橡木在' + r.list[0].oak + '，無瑕螢石在' + r.list[0].rock + '。' + r.list[1].d + '橡木在' + r.list[1].oak + '，螢石在' + r.list[1].rock + '。每天早上 6 點換。' : r.kind === 'daysky' ? '心動小鎮下次' + r.name + '：' + r.list.slice(0, 3).map(o => o.d + ' ' + o.t + (o.w ? '，' + o.w : '')).join('；') + '。' : '星布谷地每天早上 6 點刷新：沙灘撿漂流星、用捕蟲網抓飛流星、砍樹敲石頭；菜市收購價中午 12 點和晚上 8 點更新。每個人的星球不一樣，沒有共用的固定位置。';
module.exports = { ask, today, face, words };
