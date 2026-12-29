// 台服：通貨類行情來自流亡編年史（poe2db.tw）的台服經濟頁，存在這台電腦；裝備只整理條件，打開台服交易網讓玩家自己登入看。
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const PAGES = ['Currency', 'Fragments', 'Ritual', 'Essences', 'Breach', 'Delirium', 'Expedition', 'Runes', 'Soul_Cores', 'Idols', 'Uncut_Gems', 'Abyss', 'Atziris_Temple', 'Conquerors'];
const FRESH = 30 * 60e3, AGAIN = 5 * 60e3, SITE = 'https://poe2db.tw/tw/Economy_', LEAGUE = '瓦爾克拉斯征服者';
const norm = t => String(t).normalize('NFC').replace(/\s+/g, '').replace(/[（]/g, '(').replace(/[）]/g, ')').replace(/抺/g, '抹').replace(/的的/g, '的');
const load = f => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, f))).toString('utf8'));
const num = s => +String(s).replace(/,/g, '');
/* one page: name, "a unit ↔ b of it", week, how many changed hands */
function parse(h) {
  const out = []; for (const m of h.matchAll(/<tr><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><\/tr>/g)) {
    const n = /<a href="Economy_([^"]+)">\s*<img[^>]*>\s*([^<]+)<\/a>/.exec(m[1]), v = /^\s*([\d.,]+)\s*<a href="Economy_([^"]+)">[\s\S]*?<\/i>\s*([\d.,]+)\s*<a href="Economy_([^"]+)">/.exec(m[2]); if (!n || !v || v[4] !== n[1] || !(num(v[1]) > 0) || !(num(v[3]) > 0)) continue;
    const p = /([+-]?\d+)%/.exec(m[3].replace(/<svg[\s\S]*?<\/svg>/g, '')), q = /([\d,]+)/.exec(m[4].replace(/<[^>]*>/g, ' ')); out.push({ id: n[1], zh: n[2].replace(/&amp;/g, '&').replace(/&#0?39;/g, "'").trim(), a: num(v[1]), u: v[2], b: num(v[3]), d7: p ? +p[1] : null, vol: q ? num(q[1]) : 0 });
  } return out;
}
/* everything in exalted orbs; the page itself counts in divine, chaos or exalted */
function settle(rows) {
  const by = Object.fromEntries(rows.map(r => [r.id, r])), x = by.exalted, d = by.divine; if (!x || x.u !== 'divine') throw new Error('no exalted rate'); const div = x.b / x.a, c = by.chaos && by.chaos.u === 'divine' ? by.chaos.b / by.chaos.a : d && d.u === 'chaos' ? d.a / d.b : 0, U = { divine: div, exalted: 1, chaos: c ? div / c : 0 }, T = {};
  for (const r of rows) { const ex = r.id === 'divine' ? div : r.id === 'exalted' ? 1 : U[r.u] * r.a / r.b; if (ex > 0) T[norm(r.zh)] = { zh: r.zh.replace('抺', '抹').replace('的的', '的'), ex, u: r.u, r: r.a / r.b, d7: r.d7, vol: r.vol }; }
  return { div, T };
}
const amount = x => x >= 20 ? Math.round(x).toLocaleString('en-US') : x >= .95 ? String(+x.toFixed(1)) : x.toFixed(2);
const money = (ex, div) => ex == null ? '' : div && ex >= div * .95 ? amount(ex / div) + ' 神聖石' : ex >= .1 ? amount(ex) + ' 崇高石' : '不到 0.1 崇高石';
const thin = e => e.vol < 10;
/* the price in the orb the page counts in; turned into another orb it is only roughly right */
const UNIT = { divine: '神聖石', exalted: '崇高石', chaos: '混沌石' }, fine = x => x >= 100 ? Math.round(x).toLocaleString('en-US') : x >= 1 ? String(+x.toFixed(x >= 20 ? 1 : 2)) : x.toFixed(2);
const own = (e, n = 1) => e.zh === '神聖石' || e.zh === '崇高石' || !UNIT[e.u] || !(e.r * n >= .1) ? '' : fine(e.r * n) + ' ' + UNIT[e.u];

/* ---------- gear: the conditions for the trade site ---------- */
const NUM = /[+-]?\d[\d,]*(?:\.\d+)?/g, loose = k => [...k.replace(/全部|所有/g, '全').replace(/–/g, '-').replace(/[+#點的值]/g, '')].sort().join('');
let STATS, LOOSE, BASE; const stats = () => { if (STATS) return; STATS = load('tw-stats.json.gz'); LOOSE = {}; const bad = new Set(); for (const [k, v] of Object.entries(STATS)) if (k.split('#').length === 2) { const l = loose(k); if (LOOSE[l] && String(LOOSE[l][0]) !== String(v[0])) bad.add(l); LOOSE[l] = v; } for (const l of bad) delete LOOSE[l]; BASE = load('zh.json.gz').n; };
const CAT = { Amulet: 'accessory.amulet', Ring: 'accessory.ring', Belt: 'accessory.belt', 'Body Armour': 'armour.chest', Helmet: 'armour.helmet', Gloves: 'armour.gloves', Boots: 'armour.boots', Shield: 'armour.shield', 'Tower Shield': 'armour.shield', 'Crest Shield': 'armour.shield', CrestShield: 'armour.shield', Targe: 'armour.shield', Buckler: 'armour.buckler', Focus: 'armour.focus', Quiver: 'armour.quiver', Bow: 'weapon.bow', Crossbow: 'weapon.crossbow', Wand: 'weapon.wand', Sceptre: 'weapon.sceptre', Staff: 'weapon.staff', Warstaff: 'weapon.warstaff', Quarterstaff: 'weapon.warstaff', Claw: 'weapon.claw', Dagger: 'weapon.dagger', Spear: 'weapon.spear', Flail: 'weapon.flail', Talisman: 'weapon.talisman', Trap: 'weapon.trap', TrapTool: 'weapon.trap', Flask: 'flask', 'Life Flask': 'flask.life', 'Mana Flask': 'flask.mana', Charm: 'flask.charm', Jewel: 'jewel' };
for (const h of ['One', 'Two']) for (const w of ['Sword', 'Axe', 'Mace']) CAT[h + ' Hand ' + w] = CAT[h + '-Handed ' + w] = 'weapon.' + h.toLowerCase() + w.toLowerCase();
function modOf(l) {
  let t = l.replace(/\s*[—–-]+\s*無法變動的值$/, ''), tag = /\s*[（(]([^（）()\d]+)[）)]$/.exec(t); if (tag) t = t.slice(0, tag.index); tag = tag ? tag[1].trim() : ''; if (/rune|符文|enchant|附魔/i.test(tag)) return null;
  t = t.replace(/\s+/g, '').replace(/(\d)\([\d.,+\-–—~]+\)/g, '$1'); const got = t.match(NUM); if (!got) return null; const k = t.replace(NUM, '#'), hit = STATS[k] || (got.length === 1 && LOOSE[loose(k)]); if (!hit) return undefined;
  const id = /implicit|固定/i.test(tag) ? hit[1] : hit[0]; if (!id.length) return undefined; const v = got.map(num).reduce((a, b) => a + b, 0) / got.length, s = +(Math.abs(v) * .85).toFixed(Math.abs(v) < 10 ? 1 : 0); const value = hit[2] || v < 0 ? { max: -s } : { min: s }; return id.map(x => ({ id: x, value }));
}
function gear(text, league) {
  stats(); const S = text.normalize('NFC').replace(/\r/g, '').split(/\n?-{6,}\n?/).map(s => s.split('\n').map(l => l.trim()).filter(Boolean)).filter(s => s.length), head = S[0].filter(l => !l.includes('無法使用')), lab = head.filter(l => /^(物\s*品\s*種\s*類|稀\s*有\s*度)\s*[:：]/.test(l)), names = head.filter(l => !lab.includes(l)); if (!names.length) return null;
  const rar = (lab.find(l => /稀/.test(l)) || '').split(/[:：]/)[1]?.trim() || '', clean = n => (n || '').replace(/^(精良的|卓越)\s*/, ''), zh = clean(names[0]), b = clean(names[1]) || zh, key = b.replace(/\s+/g, '');
  const item = v => v && v.find(x => x[1] === 'ITEM'), hit = item(BASE[key]) || item(BASE[Object.keys(BASE).filter(n => n.length > 1 && key.includes(n) && item(BASE[n])).sort((x, y) => y.length - x.length)[0]]), cat = hit && CAT[hit[2]], uni = rar === '傳奇' && names[1] && !/未鑑定/.test(text), F = [], TWO = [], miss = [];
  if (!uni) for (const s of S.slice(1)) for (const l of s) { if (/^[{(]/.test(l) || /[:：]/.test(l) || !/\d/.test(l) || l.length > 60) continue; const m = modOf(l); if (m && m.length > 1) { if (!TWO.some(g => g[0].id === m[0].id)) TWO.push(m); } else if (m && !F.some(f => f.id === m[0].id)) F.push(m[0]); else if (m === undefined) miss.push(l); }
  if (!uni && !cat) return null;
  const q = { query: { status: { option: 'securable' }, stats: [], filters: {} }, sort: { price: 'asc' } }; if (uni) { q.query.name = zh; q.query.type = b; q.query.stats.push({ type: 'and', filters: [] }); } else { q.query.filters.type_filters = { filters: { category: { option: cat } } }; q.query.stats.push(F.length > 3 ? { type: 'count', value: { min: F.length - 1 }, filters: F } : { type: 'and', filters: F }, ...TWO.map(g => ({ type: 'count', value: { min: 1 }, filters: g }))); }
  return { zh, base: b, rarity: rar, used: F.length + TWO.length, miss, uni: !!uni, url: 'https://pathofexile.tw/trade2/search/poe2/' + encodeURIComponent(league || LEAGUE) + '?q=' + encodeURIComponent(JSON.stringify(q)) };
}

const SHORT = { 神聖: '神聖石', 崇高: '崇高石', 混沌: '混沌石', 魔鏡: '卡蘭德的魔鏡', 鏡子: '卡蘭德的魔鏡' };
const count = (a, b) => { const m = /(\d{1,5})(?:[xX×*✕]|個|顆|張)?$/.exec(a) || /^\(?[xX×*✕](\d{1,5})/.exec(b); return m ? Math.max(1, +m[1]) : 1; };
module.exports = ({ file, get, log = () => {}, league = () => '', now = Date.now, gap = 300, pieces }) => {
  let S = null, busy = null, tried = 0, why = ''; try { const o = JSON.parse(fs.readFileSync(file, 'utf8')); if (o.v === 2 && o.T && o.div > 0) S = o; } catch {}
  const age = () => S ? now() - S.at : Infinity;
  const refresh = () => busy || (busy = (async () => {
    tried = now(); const t0 = now(); try { const all = []; let n = 0; for (const p of PAGES) { try { const r = parse(await get(SITE + p)); if (r.length) n++; all.push(...r); if (p === 'Currency' && !r.length) throw new Error('page changed'); } catch (x) { if (p === 'Currency') throw x; log('tw page', p, x.message); } await new Promise(ok => setTimeout(ok, gap)); }
      const { div, T } = settle(all); if (S) for (const [k, e] of Object.entries(S.T)) if (!T[k] && n < PAGES.length) T[k] = e; S = { v: 2, at: now(), div, T }; why = ''; fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(S)); log('tw prices', Object.keys(T).length, 'pages ' + n, ((now() - t0) / 1000).toFixed(1) + 's');
    } catch (x) { why = x.message; log('tw prices failed', x.message); } finally { busy = null; } return !why; })());
  // old prices are shown at once and renewed behind; only a first look waits
  const ready = async () => { if (age() > FRESH && now() - tried > 60e3) refresh(); if (!S && busy) await busy; return !!S; };
  const stamp = () => { const m = Math.round(age() / 60e3); return '台服行情（流亡編年史），' + (m < 1 ? '剛更新' : m < 60 ? m + ' 分鐘前' : m < 2880 ? Math.round(m / 60) + ' 小時前' : Math.round(m / 1440) + ' 天前') + (busy ? '，更新中' : ''); };
  const line = (e, n) => ({ zh: e.zh, n, ex: e.ex * n, t: (thin(e) ? '? ' : '') + (own(e, n) || money(e.ex * n, e.zh === '神聖石' && n === 1 ? 0 : S.div)), thin: thin(e) });
  const near = z => { const K = Object.keys(S.T), n = z.length, C = K.filter(k => k.length === n).map(k => [[...k].filter((c, i) => c !== z[i]).length, k]).sort((a, b) => a[0] - b[0]), s = n > 2 ? K.filter(k => k.length === n + 1 && [...k].some((_, i) => k.slice(0, i) + k.slice(i + 1) === z)) : []; if (s.length === 1) return s[0]; return n < 3 || !C.length || C[0][0] > (n < 5 ? 1 : 2) || C.length > 1 && C[1][0] === C[0][0] ? null : C[0][1]; };
  const bad = () => ({ ok: false, why: 'tw down' });
  async function item(text) {
    const L = text.normalize('NFC').split(/\r?\n/).map(l => l.trim()), top = L.slice(0, Math.max(3, L.findIndex(l => /^-{6,}/.test(l)))).filter(l => l && !/^(物\s*品|稀\s*有)/.test(l) && !l.includes('無法使用')), z = norm(top[0] || ''), lv = /(?:^|\n)\s*等級\s*[:：]\s*(\d+)/.exec(text), currency = /稀\s*有\s*度\s*[:：]\s*(通貨|寶石)/.test(text);
    const ok = await ready(), e = ok && (S.T[z] || lv && S.T[z + '(等級' + lv[1] + ')']); if (e) { const m = /堆疊數量\s*[:：]\s*([\d,]+)/.exec(text), n = m ? num(m[1]) : 1, r = { ok: true, kind: 'item', zh: e.zh, rate: (own(e) || e.u) && e.r < .5 && UNIT[e.u] && e.zh !== '崇高石' ? '1 ' + UNIT[e.u] + '換 ' + fine(1 / e.r) + ' 個' : own(e) || money(e.ex, e.zh === '神聖石' ? 0 : S.div), about: UNIT[e.u] && !/^(神聖石|崇高石)$/.test(e.zh) && (e.r < .5 || UNIT[e.u] !== money(e.ex, S.div).split(' ').at(-1)) ? money(e.ex, S.div) : '', ex: e.ex, d7: e.d7, div: S.div, bad: [], thin: thin(e), stamp: stamp() }; if (n > 1) r.stack = [n, own(e, n) || money(e.ex * n, S.div)]; return r; }
    const g = currency ? null : gear(text, league()); if (g) return { ok: true, kind: 'twgear', ...g }; return ok ? { ok: false, why: 'no rate', zh: top[0] } : bad();
  }
  async function ask(q) {
    if (!await ready()) return bad(); let t = norm(q); const got = [], used = Array(t.length).fill(false), P = []; for (const n of [...Object.keys(S.T), ...Object.keys(SHORT)]) for (let i = t.indexOf(n); i >= 0; i = t.indexOf(n, i + 1)) P.push([i, n]);
    for (const [i, n] of P.sort((a, b) => b[1].length - a[1].length)) { if (used.slice(i, i + n.length).some(Boolean)) continue; used.fill(true, i, i + n.length); const e = S.T[SHORT[n] || n]; if (e && !got.some(g => g.zh === e.zh)) got.push({ ...line(e, count(t.slice(0, i), t.slice(i + n.length))), i }); }
    if (!got.length) return { ok: false, why: 'no names', miss: [] }; let L = got; const u = got.filter(g => /^(神聖石|崇高石)$/.test(g.zh)); if (got.length > u.length && u.length && !/神聖.{0,6}(多少|價|換|比)/.test(t)) L = got.filter(g => !u.includes(g));
    return { ok: true, kind: 'rate', list: L.sort((a, b) => b.ex - a.ex).slice(0, 20), miss: [], div: S.div, stamp: stamp() };
  }
  async function scan(lines) {
    if (!await ready()) return bad(); const T = S.T, K = Object.keys(T), got = new Map(), un = [], han = s => /[\u4e00-\u9fff]/.test(s);
    for (const [raw] of pieces(lines)) { const t = norm(raw); if ((t.match(/[\u4e00-\u9fff]/g) || []).length < 2) { if (/^[\dlI|]{1,4}[xX×]\S/.test(t)) un.push(t.slice(0, 24)); continue; }
      let hit = K.filter(k => t.includes(k)).sort((a, b) => b.length - a.length)[0], a, b; if (hit) { const i = t.indexOf(hit); a = t.slice(0, i); b = t.slice(i + hit.length); }
      if (!hit || !(!han(a + b) || /^[^\w\u4e00-\u9fff]*(獲得|獎勵|掉落|取得)[^\w\u4e00-\u9fff]*\d*\W*[xX×]?\W*$/.test(a) && !han(b))) { const m = /^([^\w\u4e00-\u9fff]*[\dlI|]{0,5}[^\w\u4e00-\u9fff]*[xX×*✕]?[^\w\u4e00-\u9fff]*)([\u4e00-\u9fff]{2,}(?:\(等級\d+\))?)(.*)$/.exec(t); hit = m && near(m[2]); if (!hit) { if (/^[\dlI|]{1,4}[xX×]/.test(t)) un.push(t.slice(0, 24)); continue; } a = m[1]; b = m[3]; }
      const n = count(a, b); got.set(hit + n, line(T[hit], n)); }
    return got.size ? { ok: true, kind: 'scan', list: [...got.values()].sort((a, b) => b.ex - a.ex).slice(0, 24), un: un.slice(0, 8), div: S.div, stamp: stamp() } : { ok: false, why: 'nothing', un };
  }
  return { op: o => o.op === 'item' ? item(o.text) : o.op === 'ask' ? ask(o.q) : scan(o.lines), warm: ready, state: () => S ? stamp() + '，' + Object.keys(S.T).length + ' 種' + (why ? '（這次更新失敗，先用舊的）' : '') : busy ? '第一次抓行情，大約 10 秒' : why ? '抓不到行情，等一下再試' : '還沒抓過行情',
    // the button: at most once every five minutes
    force: async () => { const w = AGAIN - (now() - Math.max(tried, S ? S.at : 0)); if (busy) { await busy; return ''; } if (w > 0 && !why) return '剛更新過，' + Math.ceil(w / 60e3) + ' 分鐘後才能再按'; await refresh(); return why ? '更新失敗，先用舊的' : ''; } };
};
Object.assign(module.exports, { parse, settle, norm, gear, money, LEAGUE, PAGES });
