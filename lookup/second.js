// 第一次沒讀到滑鼠指的東西時：把滑鼠附近放大、加深再讀一次；還差一個字的，就猜最像的。
const petit = require('./petit.js'), heart = require('./heart.js'), dex = require('./dex.js');
/* the part of the picture around the mouse, as pictures that are easier to read: enlarged, dark letters on white, light letters turned dark */
function crops(im, native, x, y) {
  const s = im.getSize(), w = Math.min(920, s.width), h = Math.min(600, s.height), X = Math.round(Math.max(0, Math.min(s.width - w, x - w / 2))), Y = Math.round(Math.max(0, Math.min(s.height - h, y - h * .55))), c = im.crop({ x: X, y: Y, width: w, height: h }), k = Math.min(2.6, 3600 / w), big = p => p.resize({ width: Math.round(w * k), quality: 'best' }).toJPEG(94);
  const out = [() => big(c)], b = c.toBitmap(), n = c.getSize(), N = n.width * n.height; if (b.length < N * 4) return { list: out, k, X, Y };
  const paint = v => { const o = Buffer.alloc(N * 4); for (let i = 0; i < N; i++) { const g = v(i); o[i * 4] = o[i * 4 + 1] = o[i * 4 + 2] = g; o[i * 4 + 3] = 255; } return big(native.createFromBitmap(o, { width: n.width, height: n.height })); };
  out.push(() => { const B = 24, cw = Math.ceil(n.width / B), ch = Math.ceil(n.height / B), M = new Uint8Array(cw * ch), G = new Uint8Array(N); for (let i = 0; i < N; i++) { G[i] = b[i * 4] * .11 + b[i * 4 + 1] * .59 + b[i * 4 + 2] * .3; const j = ((i / n.width | 0) / B | 0) * cw + ((i % n.width) / B | 0); if (G[i] > M[j]) M[j] = G[i]; }
    return paint(i => { const m = Math.max(60, M[((i / n.width | 0) / B | 0) * cw + ((i % n.width) / B | 0)]); return Math.max(0, Math.min(255, (G[i] / m - .6) / .32 * 255)); }); });
  out.push(() => paint(i => 255 - Math.max(0, Math.min(255, (Math.min(b[i * 4], b[i * 4 + 1], b[i * 4 + 2]) - 150) / 80 * 255))));
  return { list: out, k, X, Y };
}
const known = (L, m) => { for (const f of [petit, heart, dex]) { const r = f.scan(L, m); if (r) return r; } return null; };
/* letters that look alike once read wrong */
const LIKE = ['鱸爐瀘盧廬蘆顱鸕', '鰈蝶碟諜牒葉鍱鯜', '鯉理狸裡浬鋰', '鯖睛晴精清靖', '鱒尊遵樽', '鯛雕調綢', '鱘尋潯', '鰻慢漫饅', '鱔善膳', '鱈雪', '鯰念捻', '鯨景', '鮭娃桂佳蛙', '鮪侑有', '鰍秋鍬', '鱂將蔣', '鯧倡唱', '鯔緇', '鰱連蓮', '鱺麗驪', '鯡緋排', '鰹堅', '蝦暇瑕', '魷尤鮋', '魚漁', '菜莱', '螢瑩', '貝員', '薯署曙'].map(s => [...s]), GR = new Map(); LIKE.forEach((g, i) => g.forEach(c => GR.set(c, i)));
const cost = (a, b) => a === b ? 0 : GR.has(a) && GR.get(a) === GR.get(b) ? .25 : 1;
function dist(a, b) { let p = [...b].reduce((r, _, i) => [...r, i + 1], [0]); for (let i = 0; i < a.length; i++) { const q = [i + 1]; for (let j = 0; j < b.length; j++) q.push(Math.min(p[j] + cost(a[i], b[j]), p[j + 1] + 1, q[j] + 1)); p = q; } return p[b.length]; }
const BUTTON = /^(食用|分享|擺放|全部|占格|使用|家園|地面|地板|水池|牆面|丟棄|出售|贈送|裝飾|材料|數量|確認|取消|返回|商店|背包|倉庫|任務|設定)$/;
const OURS = /占格|擺放|家園|發展家|小鎮|馬西莫|使用後獲得|資訊卡/;
function maybe(lines, mouse) {
  if (!mouse) return null; const seg = petit.pieces(lines), all = seg.map(s => s[0]).join(''), pool = heart.names(OURS.test(all)), d = s => Math.hypot(s[1] - mouse[0], s[2] - mouse[1]) / Math.max(s[3], 1); let best = null;
  for (const s of seg.filter(s => d(s) < 9).sort((a, b) => d(a) - d(b))) { const z = (s[0].match(/[\u3400-\u9fff]/g) || []).join('').replace(/魚(?=[盧里葉尊調尋曼善雪念京圭有秋將])/g, ''); if (z.length < 3 || z.length > 9) continue; const max = z.length < 6 ? 1 : 2;
    const C = pool.filter(n => Math.abs(n.length - z.length) <= 1 && n.length > 2).map(n => [dist(z, n), n]).filter(c => c[0] <= max).sort((a, b) => a[0] - b[0]); if (!C.length) continue; const lo = C[0][0], top = C.filter(c => c[0] < lo + .3).slice(0, 6).map(c => c[1]); if (!best || lo < best.lo) best = { lo, top }; if (lo < .3) break; }
  if (!best) for (const s of seg.filter(s => d(s) < 9).sort((a, b) => d(a) - d(b))) { const z = (s[0].match(/[\u3400-\u9fff]/g) || []).join(''); if (z.length > 2 || BUTTON.test(z) || /[一二三四五六七八九十]/.test(z)) continue; const top = z.length === 1 ? pool.filter(n => n.length === 3 && n[0] === z) : pool.filter(n => n.length === 3 && dist(z, n) === 1); if (top.length && top.length < (z.length === 1 ? 4 : 7)) { best = { lo: z.length === 1 ? 2.5 : 1.5, top }; break; } }   // one letter was not read at all
  if (!best) return null; if (best.top.length === 1) return { ...heart.card(best.top[0], dex, petit), lo: best.lo };
  return { ok: true, kind: 'heartmaybe', lo: best.lo, list: best.top.map(n => heart.brief(n, dex, petit)).filter(Boolean) };
}
/* near the mouse, what did it read? for the note in the log */
const heard = (lines, mouse) => petit.pieces(lines).filter(s => /[\u3400-\u9fff]/.test(s[0])).map(s => [mouse ? Math.hypot(s[1] - mouse[0], s[2] - mouse[1]) : 0, s[0]]).sort((a, b) => a[0] - b[0]).slice(0, 7).map(s => s[1].slice(0, 16)).join(' | ');
async function again({ im, native, x, y, read, log, book }) {
  const { list, k, X, Y } = crops(im, native, x, y), m = [(x - X) * k, (y - Y) * k], got = [];
  for (let i = 0; i < list.length; i++) { const o = await read(list[i]()); if (!o.ok) { log && log('read again', i + 1, o.why); continue; } const L = [].concat(o.lines || []).map(l => ({ w: Array.isArray(l.w[0]) ? l.w : [l.w] })); got.push(L); const r = book ? dex.page(L, m, true) : known(L, m); log && log('read again', i + 1, r ? r.ok ? r.kind : r.why : 'nothing', heard(L, m)); if (r && r.ok && r.near !== false && r.kind !== 'guess') return r; }
  if (book) { const P = got.map(L => dex.page(L, m, true)).filter(r => r && r.why === 'not in book'); if (!P.length) return null; const n = P.map(r => r.n).sort((a, b) => P.filter(r => r.n === b).length - P.filter(r => r.n === a).length || b.length - a.length)[0], C = heart.names(false).filter(k => k.length === n.length && n.length > 2).map(k => [dist(n, k), k]).filter(c => c[0] > 0 && c[0] < .6); if (C.length === 1) return { ...dex.ask(C[0][1]), near: true };
    const sub = k => { let i = 0; for (const c of k) if (c === n[i]) i++; return i === n.length; }, K = heart.names(false).filter(k => k.length > n.length && k.length <= n.length + 2 && sub(k));   // letters the reader dropped
    return K.length ? { ok: true, kind: 'heartmaybe', lo: 1, list: K.slice(0, 6).map(k => heart.brief(k, dex, petit)).filter(Boolean) } : { ok: false, why: 'not in book', n }; }
  return got.map(L => maybe(L, m)).filter(r => r && r.ok).sort((a, b) => a.lo - b.lo || (a.list ? 1 : 0) - (b.list ? 1 : 0))[0] || null;
}
/* a name heard one letter wrong in a spoken question */
function inText(t) { const z = (t.match(/[\u3400-\u9fff]/g) || []).join(''), pool = heart.names(true).filter(n => n.length > 2); if (pool.some(n => z.includes(n))) return ''; let lo = 1.01, top = []; for (const n of pool) for (let i = 0; i + n.length <= z.length; i++) { const w = z.slice(i, i + n.length); let c = 0; for (let j = 0; j < n.length; j++) c += cost(w[j], n[j]); if (c < lo) { lo = c; top = [n]; } else if (c === lo && !top.includes(n)) top.push(n); } return top.length === 1 ? top[0] : ''; }
module.exports = { inText, again, known, maybe, heard, crops };
