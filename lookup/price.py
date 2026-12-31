# 小c 查價器：常駐在背景，讀繁中裝備文字或通貨名稱，回傳價格。只查不買、不送訊息。
# Based on poe2brain by lifan-builds (https://github.com/lifan-builds/poe2brain)，GPL-3.0-only；繁中對照來自 Exiled Exchange 2（MIT）。
import sys, os, json, gzip, re, time, threading, unicodedata
os.environ.setdefault('POE2_REALM', 'international'); os.environ.setdefault('POE2BRAIN_LANG', 'en'); os.environ['POE2BRAIN_BROWSER_IMPERSONATION'] = '0'  # never pretend to be a browser
sys.stdin.reconfigure(encoding='utf-8'); sys.stdout.reconfigure(encoding='utf-8'); OUT = sys.stdout; sys.stdout = sys.stderr
D = json.load(gzip.open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'zh.json.gz'), 'rt', encoding='utf-8')); NAMES, MODS = D['n'], D['m']
NUM = re.compile(r'[+-]?\d[\d,]*(?:\.\d+)?'); TOK = re.compile(NUM.pattern + '|#'); sq = lambda t: re.sub(r'\s+', '', t)
DOM = {'固定': 'implicit', '固定詞綴': 'implicit', '附魔': 'enchant', '符文': 'rune', '已工藝': 'crafted', '工藝': 'crafted', '已破裂': 'fractured', '破裂': 'fractured', '已褻瀆': 'desecrated', '褻瀆': 'desecrated', '已增幅': 'augmented', '已強化': 'augmented', '汙染附魔': 'enchant'}
DOM.update({k: k for k in ('implicit', 'enchant', 'rune', 'crafted', 'fractured', 'desecrated')})
PROP = {'物品等級': 'Item Level', '區域等級': 'Area Level', '堆疊數量': 'Stack Size', '插槽': 'Sockets', '品質': 'Quality', '物理傷害': 'Physical Damage', '元素傷害': 'Elemental Damage', '閃電傷害': 'Lightning Damage', '冰冷傷害': 'Cold Damage', '火焰傷害': 'Fire Damage', '混沌傷害': 'Chaos Damage', '暴擊率': 'Critical Hit Chance', '每秒攻擊次數': 'Attacks per Second', '護甲值': 'Armour', '護甲': 'Armour', '閃避值': 'Evasion Rating', '能量護盾': 'Energy Shield', '保護': 'Runic Ward', '格擋機率': 'Block chance', '精魂': 'Spirit', '裝填時間': 'Reload Time', '護符欄位': 'Charm Slots', '等級': 'Level', '備註': 'Note', '賦予技能': 'Grants Skill'}
FLAG = {'已汙染': 'Corrupted', '已污染': 'Corrupted', '雙重已汙染': 'Twice Corrupted', '已複製': 'Mirrored', '聖化的': 'Sanctified', '已聖化': 'Sanctified', '破裂之物': 'Fractured Item', '貼模傳奇': 'Foil Unique'}
RAR = {'普通': 'Normal', '中': 'Normal', '魔法': 'Magic', '稀有': 'Rare', '傳奇': 'Unique', '寶石': 'Gem', '通貨': 'Currency', '任務': 'Quest'}
IS_ITEM = re.compile(r'^(Item Class|物\s*品\s*種\s*類)\s*[:：]')
def find(z, ns=None):
    L = NAMES.get(sq(z), []); L = [x for x in L if not ns or x[1] in ns] or ([] if ns else L); return L[0] if L else None
# the game, the trade site and older versions word the same line a little differently (點力量／力量, 增加#%移動速度／移動速度增加#%): compare by the characters used
def loose(k): return ''.join(sorted(re.sub(r'[+#點的值]', '', k.replace('全部', '全').replace('所有', '全').replace('–', '-'))))
LOOSE = {}
for _k, _v in MODS.items():
    if _k.count('#') == 1: LOOSE.setdefault(loose(_k), []).extend(x for x in _v if x not in LOOSE.get(loose(_k), []))
LOOSE = {k: v for k, v in LOOSE.items() if len({x[1] for x in v}) == 1}
def mod(lines):
    """one modifier line (or two or three that belong together) in English, or None"""
    t = sq(''.join(lines)); t = re.sub(r'(\d)\([\d.,+\-–—~]+\)', r'\1', t); k = TOK.sub('#', t); hit = MODS.get(k) or (LOOSE.get(loose(k)) if k.count('#') == 1 else None)
    if not hit: return None
    got = NUM.findall(t)
    for lit, en in hit:
        if len(lit) != len(got): continue
        if any(a != '#' and a.lstrip('+') != b.lstrip('+') for a, b in zip(lit, got)): continue
        v = [b for a, b in zip(lit, got) if a == '#']; i = iter(v); return re.sub('#', lambda m: next(i, '#'), en).replace('\n', ' \n ')
    return None
def english(text):
    text = unicodedata.normalize('NFC', text).replace('\r', ''); S = [[l.strip() for l in s.split('\n') if l.strip()] for s in re.split(r'\n?-{6,}\n?', text)]; S = [s for s in S if s]
    if not S or len(S[0]) < 2: raise ValueError('not an item')
    head = [l for l in S[0] if '無法使用' not in l]; lab = {sq(re.split('[:：]', l, maxsplit=1)[0]): re.split('[:：]', l, maxsplit=1)[1].strip() for l in head[:2] if re.search('[:：]', l)}; names = head[len(lab):]
    rz = lab.get('稀有度', ''); rar = RAR.get(rz, 'Normal'); kls = lab.get('物品種類', ''); info = dict(rarity=rar, zh=names[0] if names else '', base='', unid=False); un = any(sq(l).startswith('未鑑定') for s in S for l in s)
    strip = lambda n: re.sub(r'^(精良的|卓越)\s*', '', n); a = strip(names[0]) if names else ''; b = strip(names[1]) if len(names) > 1 else ''; u = None
    if rar == 'Unique' and not un and b: u = find(a, ['UNIQUE']); base = find(b, ['ITEM'])
    elif rar == 'Rare' and b: base = find(b, ['ITEM'])
    elif rar == 'Gem' or '寶石' in kls and rar != 'Currency': base = find(a, ['GEM']) or find(a)
    else: base = find(a, ['ITEM']) or find(a) or find(re.sub(r'\s*[（(].*?[）)]$', '', a))
    if not base and a:                                              # a magic item: the base is inside its name
        c = sq(b or a); k = [n for n, v in NAMES.items() if len(n) > 1 and n in c and v[0][1] == 'ITEM']; base = find(max(k, key=len), ['ITEM']) if k else None
    if not base and not u: raise ValueError('unknown item')
    info.update(base=base[0] if base else u[3], cat=(base or u)[2], ref=u[0] if u else (base[0] if base else ''), uz=bool(u), unid=un, zhbase=b or a); out = []
    from poe2brain.trade.item_parser import EE2_CATEGORY_TO_TRADE as C, ITEM_CLASS_TO_CATEGORY as K
    tc = C.get(info['cat']); cl = next((k for k, v in K.items() if v[1] == tc and tc), None)
    if cl and info['cat'] != 'Currency': out.append('Item Class: ' + cl)
    out += ['Rarity: ' + rar] + ([u[0], u[3] or info['base']] if u else ['Doom Coil', info['base']] if rar == 'Rare' and not un else [info['base']]); bad = []; good = []; ench = False
    for s in S[1:]:
        L = []; i = 0
        while i < len(s):
            l = s[i]; q = sq(l); i += 1
            if l.startswith('{') or l.startswith('(') and l.endswith(')'): continue
            if q in FLAG: L.append(FLAG[q]); continue
            if q.startswith('未鑑定'): m = re.search(r'\d+', q); L.append('Unidentified' + (f' (Tier {m[0]})' if m else '')); continue
            if q.startswith(('需求', '最低詞綴等級')): continue
            l = re.sub(r'\s*[—–-]+\s*無法變動的值$', '', l)
            m = re.match(r'^([^:：]{1,8})[:：](.*)$', l)
            if m and sq(m[1]) in PROP:
                k = PROP[sq(m[1])]; v = m[2].strip()
                if k == 'Grants Skill': continue
                if 'Damage' in k: v = re.sub(r'(\d)\s*(?:到|至|–|—|~)\s*(?=\d)', r'\1-', v)
                v = re.sub(r'[（(](已增幅|已強化)[）)]', '(augmented)', v); L.append(k + ': ' + v); continue
            d = ''; mk = re.search(r'\s*[（(]([^（）()]+)[）)]$', l)
            if mk and sq(mk[1]).lower() in DOM: d = ' (' + DOM[sq(mk[1]).lower()] + ')'; l = l[:mk.start()]
            e = mod([l])
            if not e:
                for n in (2, 1):
                    if i + n <= len(s):
                        e = mod([l] + [re.sub(r'\s*[（(](implicit|enchant|rune|crafted|fractured|desecrated)[）)]$', '', x) for x in s[i:i + n]])
                        if e: i += n; break
            if e: L.append(e.replace(' \n ', '\n') + d); good.append(l)
            elif re.search(r'\d', l) and len(l) < 60: bad.append(l)
        if L: out.append('--------\n' + '\n'.join(L))
    if rar == 'Currency' or info['cat'] in PRICED or info['cat'] == SUPPORT: bad = []
    info.update(bad=bad[:6], good=len(good)); return '\n'.join(out), info
def rates():
    from poe2brain.mcp import common
    r = common.get_economy_service().get_reference_rates(LEAGUE); return float(r.divine_exalted or 0)
def money(ex, div):
    if ex is None: return ''
    f = lambda x: f'{x:,.0f}' if x >= 20 else f'{x:.1f}'.rstrip('0').rstrip('.') if x >= .95 else f'{x:.2f}'
    return f(ex / div) + ' 神聖石' if div and ex >= div * .95 else f(ex) + ' 崇高石' if ex >= .1 else '不到 0.1 崇高石'
def quote(ref):
    from poe2brain.mcp import common
    E = common.get_economy_service(); s = E._ensure_snapshot(LEAGUE)
    for e in s.entries_by_id.values():
        if e.name.casefold() == ref.casefold() and e.quote is not None: return e.quote
    q = E.get_price(ref, league=LEAGUE); k = ref.casefold()
    if q is not None and q.name.casefold() == k: return q
    return next((e.quote for e in s.entries_by_id.values() if e.name.casefold() == k + ' (corrupted)' and e.quote is not None), None)      # some jewels only ever drop corrupted
RARE3 = (('普通', 'Normal'), ('魔法', 'Magic'), ('稀有', 'Rare'))
def tablets(ref):
    """a precursor tablet has one price for each rarity"""
    from poe2brain.mcp import common
    s = common.get_economy_service()._ensure_snapshot(LEAGUE); R = {e.name.casefold(): e.quote for e in s.entries_by_id.values() if e.quote is not None}
    return [(z, q) for z, en in RARE3 for q in [R.get(f'{ref} ({en})'.casefold())] if q]
UNCUT = re.compile(r'(?:等級(\d{1,2})級?的?|(\d{1,2})級的?)?(?:未切割的?)?(技能|精魂|輔助|奇術熔劑)(?:寶石)?(?:[(（]?(?:等級|lv\.?)(\d{1,2})級?[)）]?|(\d{1,2})級)?', re.I)
def levels(t):
    """19級技能寶石, 精魂寶石等級18: the way people say it, turned into the name in the list"""
    def one(m):
        kind = m[3]; lv = m[1] or m[2] or m[4] or m[5]; whole = m[0]
        if kind != '奇術熔劑' and '寶石' not in whole or kind == '輔助' and not lv and '未切割' not in whole: return whole
        base = kind if kind == '奇術熔劑' else '未切割的' + kind + '寶石'
        if lv: z = f'{base}（等級{int(lv)}）'; return z if z in NAMES else whole
        return base
    return UNCUT.sub(one, t)
def allevels(z):
    """no level said: every level that has a price, dearest first"""
    if z not in ('未切割的技能寶石', '未切割的精魂寶石', '未切割的輔助寶石', '精魂寶石', '奇術熔劑'): return []
    z = '未切割的精魂寶石' if z == '精魂寶石' else z; return [(k, c) for k in NAMES if k.startswith(z + '（') for c in [quote(NAMES[k][0][0])] if c]
UNIT = {'divine': '神聖石', 'exalted': '崇高石', 'chaos': '混沌石'}
def deals(ref):
    """what it really changed hands for today, against each of the three orbs. Turning a price in chaos into exalted runs 10 to 40 percent high"""
    from poe2brain.mcp import common
    from poe2brain.trade.economy_sources import POENINJA_EXCHANGE_TYPES as TY
    from concurrent.futures import ThreadPoolExecutor
    E = common.get_economy_service(); k = ref.casefold(); now = time.time()
    with deals.lock:
        if not deals.where or k not in deals.where and now - deals.at > 1800:
            def one(t):
                try: return t, E.get_exchange_overview(t, league=LEAGUE)
                except Exception: return t, {}
            with ThreadPoolExecutor(5) as P: W = {str(i.get('name', '')).casefold(): (t, i['detailsId']) for t, j in P.map(one, TY) for i in j.get('items') or [] if i.get('detailsId')}
            deals.at = now; deals.where = W or deals.where
    if k not in deals.where: return None
    t, i = deals.where[k]
    try: j = E._cached_get(E._ninja_url('/economy/exchange/current/details'), params={'league': LEAGUE, 'type': t, 'id': i})
    except Exception as x: print('deals', type(x).__name__, str(x)[:80]); return None
    c = (j.get('core') or {}).get('rates') or {}; to = {'exalted': 1.0, 'divine': float(c.get('exalted') or 0), 'chaos': float(c.get('exalted') or 0) / float(c['chaos']) if c.get('chaos') else 0}; out = {}
    for p in j.get('pairs') or []:
        if p.get('id') in UNIT and (p.get('rate') or 0) > 0:
            h = [x['rate'] for x in p.get('history') or [] if (x.get('rate') or 0) > 0][:2]; out[p['id']] = dict(r=float(p['rate']), v=float(p.get('volumePrimaryValue') or 0), day=(h[0] / h[1] - 1) * 100 if len(h) == 2 else None, ex=float(p['rate']) * to[p['id']])
    return out or None
deals.where, deals.at, deals.lock = {}, 0, threading.Lock()
def amt(x): return f'{x:,.0f}' if x >= 100 else f'{x:.1f}'.rstrip('0').rstrip('.') if x >= 20 else f'{x:.2f}'.rstrip('0').rstrip('.') if x >= 1 else f'{x:.2f}'
def real(ref, n=1):
    """the price in the orb people use for it: t text, ex for sorting, also the other two, warn what to be careful about"""
    if ref in ('Divine Orb', 'Exalted Orb'): return None
    try: P = deals(ref)
    except Exception as x: print('real', type(x).__name__, str(x)[:80]); return None
    if not P: return None
    top = max(p['v'] for p in P.values()); big = 'divine' if 'divine' in P and P['divine']['r'] * n >= .95 else 'exalted'
    u = big if big in P and (P[big]['v'] >= 3 or P[big]['v'] >= top * .2) else max(P, key=lambda k: P[k]['v']); p = P[u]; warn = []
    if p['r'] * n < .1: return None if 'exalted' not in P or u == 'exalted' and p['r'] * n < .01 else dict(t='不到 0.1 ' + UNIT[u], ex=p['ex'], also=[], warn=[])
    if p['day'] is not None and abs(p['day']) >= 20: warn.append(f"今天{'漲' if p['day'] > 0 else '跌'} {abs(p['day']):.0f}%，變動很大，以遊戲裡的市場比率為準")
    if sum(x['v'] for x in P.values()) < 10: warn.append('成交很少，價格不準')
    return dict(t=amt(p['r'] * n) + ' ' + UNIT[u], ex=p['ex'], also=[amt(P[k]['r'] * n) + ' ' + UNIT[k] for k in ('exalted', 'chaos', 'divine') if k != u and k in P and P[k]['r'] * n >= .1 and (P[k]['v'] >= 3 or P[k]['v'] >= top * .2)], warn=warn)
def reals(L, k=6):
    """the first few of a list, looked up side by side; what is slow keeps its converted price"""
    from concurrent.futures import ThreadPoolExecutor, wait
    X = ThreadPoolExecutor(3); F = [(g, X.submit(real, g['ref'], g['n'])) for g in L[:k]]; wait([f for _, f in F], timeout=6); X.shutdown(wait=False, cancel_futures=True)
    return [(g, f.result()) for g, f in F if f.done() and not f.cancelled() and f.result()]
SHORT = {'神聖': '神聖石', '崇高': '崇高石', '混沌': '混沌石', '魔鏡': '卡蘭德的魔鏡', '鏡子': '卡蘭德的魔鏡'}
BEFORE = re.compile(r'(\d{1,5})(?:[xX×*✕]|個|顆|張)?$'); AFTER = re.compile(r'^[(（]?[xX×*✕](\d{1,5})')
def count(a, b):
    m = BEFORE.search(a) or AFTER.search(b); return max(1, int(m[1])) if m else 1
def table():
    """names that have a going rate right now, in Chinese"""
    from poe2brain.mcp import common
    s = common.get_economy_service()._ensure_snapshot(LEAGUE)
    if table.of is not s:
        R = {e.name.casefold(): e.quote for e in s.entries_by_id.values() if e.quote is not None}
        table.names = {z: next(R[v[0].casefold()] for v in V if v[0].casefold() in R) for z, V in NAMES.items() if len(z) > 1 and any(v[0].casefold() in R and (v[1] == 'UNIQUE' or v[2] in PRICED or v[2] == SUPPORT) for v in V)}; table.of = s; table.floor = set()
        for z, V in NAMES.items():
            v = next((v for v in V if v[2] == TABLET), None); L = [q for _, q in tablets(v[0])] if v else []
            if L: table.names[z] = min(L, key=lambda q: q.exalted); table.floor.add(z)                      # which rarity is not known here: the cheapest
            elif z not in table.names and any(v[1] == 'UNIQUE' and v[0].casefold() + ' (corrupted)' in R for v in V): table.names[z] = next(R[v[0].casefold() + ' (corrupted)'] for v in V if v[0].casefold() + ' (corrupted)' in R)
    return table.names
table.of, table.floor = None, set()
HAN = re.compile('[\u4e00-\u9fff]')
def near(z, T):
    """a name the reader got one or two characters wrong"""
    n = len(z); C = sorted((sum(a != b for a, b in zip(z, k)), k) for k in T if len(k) == n)
    short = [k for k in T if len(k) == n + 1 and n > 2 and any(k[:i] + k[i + 1:] == z for i in range(n + 1))]
    if len(short) == 1: return short[0]
    if n < 3 or not C or C[0][0] > (1 if n < 5 else 2) or len(C) > 1 and C[1][0] == C[0][0]: return None
    return C[0][1]
def scan(lines):
    """the words read off his screen: every listed thing with a going rate, dearest first"""
    got = {}; un = []; seg = []
    W = sorted((w for l in lines for w in l['w'] if w[4] > 0), key=lambda w: w[2] + w[4] / 2); rows = []
    for w in W:                                                     # the reader may cut one name in two: put words back on their row
        c = w[2] + w[4] / 2; r = next((r for r in rows[-12:] if abs(r[0] - c) < .45 * min(r[1], w[4])), None)
        if r: r[2].append(w)
        else: rows.append([c, w[4], [w]])
    for r in rows:
        cur = []
        for w in sorted(r[2], key=lambda w: w[1]):                  # far apart on one row: different columns
            if cur and w[1] - (cur[-1][1] + cur[-1][3]) > 1.8 * max(w[4], cur[-1][4]): seg.append(cur); cur = []
            cur.append(w)
        if cur: seg.append(cur)
    T = table()
    for s in seg:
        t = sq(''.join(w[0] for w in s)); han = len(HAN.findall(t))
        if han < 2:
            if re.match(r'^[\dlI|]{1,4}[xX×]\S', t): un.append(t[:24])
            continue
        hit = max((k for k in T if k in t), key=len, default=None)
        if hit: a, b = t.split(hit, 1)
        if hit and (len(HAN.findall(a + b)) == 0 or re.fullmatch(r'\W*(獲得|獎勵|掉落|取得)\W*\d*\W*[xX×]?\W*', a) and not HAN.search(b)): pass          # a leftover character may belong to a dearer name (完美…), so nothing may be left over
        else:
            m = re.match(r'^(\W*[\dlI|]{0,5}\W*[xX×*✕]?\W*)([\u4e00-\u9fff]{2,})(.*)$', t); hit = near(m[2], T) if m else None
            if not hit:
                if re.match(r'^[\dlI|]{1,4}[xX×]', t): un.append(t[:24])
                continue
            a, b = m[1], m[3]
        n = count(a, b); got[(hit, n)] = T[hit]
    if not got: return dict(ok=False, why='nothing', segs=len(seg), un=un[:8])
    div = rates(); L = [dict(zh=z, n=n, ref=q.name, ex=q.exalted * n, t=money(q.exalted * n, 0 if z == '神聖石' and n == 1 else div), one=money(q.exalted, 0 if z == '神聖石' else div)) for (z, n), q in got.items()]; L.sort(key=lambda g: -g['ex'])
    for g in L:
        if g['zh'] in table.floor: g['t'] += ' 起'
    for g, x in reals(L): g.update(t=x['t'], ex=x['ex'] * g['n'], real=1)
    return dict(ok=True, kind='scan', list=L[:24], segs=len(seg), un=un[:8], div=div)
ASKING = re.compile('請問|幫我|我想|查一下|查詢|查|現在|目前|今天|大概|大約|值多少|多少錢|多少|價格|價錢|價位|行情|市價|一顆|一個|是|嗎|呢|啊|價$')
def ask(q):
    """every name in the question that has a going rate"""
    t = levels(sq(q)); got = []; miss = []; note = []; used = [False] * len(t)
    P = [(m.start(), n) for n in list(NAMES) + list(SHORT) + ['奇術熔劑', '未切割的輔助寶石', '未切割的技能寶石', '未切割的精魂寶石'] if len(n) > 1 and n in t for m in re.finditer(re.escape(n), t)]
    for p, n in sorted(P, key=lambda x: -len(x[1])):
        if any(used[p:p + len(n)]): continue
        used[p:p + len(n)] = [True] * len(n); z = SHORT.get(n, n); V = [v for v in NAMES.get(z, []) if v[1] in ('UNIQUE', 'ITEM', 'GEM')]
        if any(g['zh'] == z for g in got) or z in miss: continue
        tab = next((v for v in V if v[2] == TABLET), None)
        if tab:
            L = tablets(tab[0]); said = [k for k, _ in RARE3 if k in t]; L = [x for x in L if x[0] in said] or L
            for k, c in L: got.append(dict(zh=z + '（' + k + '）', ref=c.name, n=1, ex=c.exalted, d7=c.change_7d_pct, p=p))
            if L: note = ['碑牌好不好看詞綴，這是最便宜的那種。身上那塊按 Ctrl+C 查會更準']
            else: miss.append(z)
            continue
        lv = allevels(z)
        if lv:
            for k, c in sorted(lv, key=lambda x: -x[1].exalted)[:9]: got.append(dict(zh=k, ref=c.name, n=1, ex=c.exalted, d7=c.change_7d_pct, p=p))
            continue
        gear = [v for v in V if v[1] == 'UNIQUE' or v[2] in PRICED or v[2] == SUPPORT]   # lineage support gems have a going rate, the common ones end up in miss
        if not gear:
            if V: miss.append(z)
            continue
        c = next((c for c in (quote(v[0]) for v in gear) if c), None)
        if c:
            got.append(dict(zh=z, ref=c.name, n=count(t[:p], t[p + len(n):]), ex=c.exalted, d7=c.change_7d_pct, p=p))
            if c.name.endswith(' (Corrupted)'): note = ['只有已汙染的在賣，這是已汙染的價格']
        else: miss.append(z)
    if not got and not miss:                                        # a name typed one or two characters wrong
        z = re.sub(r'[^\u4e00-\u9fff]', '', ASKING.sub('', t)); T = table(); z = near(z, T) if len(z) > 2 else None
        if z: c = T[z]; got.append(dict(zh=z, ref=c.name, n=1, ex=c.exalted, d7=c.change_7d_pct, p=0, guess=1))
    if not got: return dict(ok=False, why='no rate' if miss else 'no names', miss=miss[:8])
    div = rates(); got.sort(key=lambda g: -g['ex'])
    for g in got: g['t'] = money(g['ex'], div); g['all'] = money(g['ex'] * g['n'], div) if g['n'] > 1 else ''
    got.sort(key=lambda g: -g['ex'] * g['n'])
    for g, x in reals([dict(g, n=1, g=g) for g in got]): g['g'].update(t=x['t'], ex=x['ex'], also=x['also'], warn=x['warn'], all=(real(g['ref'], g['g']['n']) or x)['t'] if g['g']['n'] > 1 else '')
    unit = [g for g in got if g['zh'] in ('神聖石', '崇高石')]
    if len(got) > len(unit) and len(unit) and not re.search(r'神聖.{0,6}(多少|價|換|比)', t): got = [g for g in got if g not in unit]   # "值多少神聖" is a unit
    for g in got:
        if g['zh'] == '神聖石': g['t'] = money(g['ex'], 0)
    return dict(ok=True, kind='rate', list=got[:20], miss=miss[:8], div=div, note=note)
SUPPORT, TABLET = 'Support Skill Gem', 'TowerAugment'
PRICED = {'Currency', 'SoulCore', 'Omen', 'UncutSkillGem', 'PinnacleKey', 'MapFragment', 'MiscMapItem', 'VaultKey', 'BrequelFruit', 'Breachstone', 'Incubator', 'ExpeditionLogbook'}
def item(text):
    if re.search('[\u4e00-\u9fff]', text): en, info = english(text)
    else: en, info = text, dict(rarity='', zh='', base='', cat='', ref='', bad=[], good=0, unid=False)
    if not info['cat'] and re.search(r'^Item Class:\s*Support Gems', text, re.M):
        L = [l.strip() for l in text.split('\n') if l.strip()]; i = next((i for i, l in enumerate(L) if l.startswith('Rarity:')), -1)
        if 0 <= i < len(L) - 1: info.update(cat=SUPPORT, ref=L[i + 1], zh=L[i + 1])
    div = rates(); r = dict(ok=True, kind='item', zh=info['zh'], base=info.get('zhbase', ''), rarity=info['rarity'], div=div, bad=info['bad'])
    if info['cat'] == TABLET and not info.get('uz'):               # the going rate of its rarity; what its own words are worth comes from the trade site
        q = next((c for k, c in tablets(info['ref']) if dict(RARE3)[k] == info['rarity']), None)
        if q:
            r.update(rate=money(q.exalted, div), ex=q.exalted, d7=q.change_7d_pct)
            if info['rarity'] == 'Normal': return r
    if info['cat'] in PRICED or info['cat'] == SUPPORT or info['rarity'] == 'Currency' or info.get('uz'):
        q = quote(info['ref'])
        if q:
            r.update(rate=money(q.exalted, 0 if info['ref'] == 'Divine Orb' else div), ex=q.exalted, d7=q.change_7d_pct); m = re.search(r'Stack Size:\s*([\d,]+)', en); n = int(m[1].replace(',', '')) if m else 1
            if n > 1: r['stack'] = [n, money(q.exalted * n, div)]
            x = None if info.get('uz') else next((v for _, v in reals([dict(ref=info['ref'], n=1)])), None)
            if x:
                r.update(rate=x['t'], ex=x['ex'], also=x['also'], warn=x['warn'])
                if n > 1: r['stack'] = [n, (real(info['ref'], n) or x)['t']]
            if not info.get('uz'): return r
        elif not info.get('uz') and (info['cat'] in PRICED or info['cat'] == SUPPORT): return dict(ok=False, why='no rate', zh=info['zh'])
    if info['rarity'] == 'Normal' and not info['unid'] and 'Item Level' not in en: return dict(ok=False, why='plain')
    from poe2brain.mcp import common
    from poe2brain.http import TradeRateLimited, BrowserVerificationRequired
    try:
        p = common.get_trade_advisor().price_check_item(en, league=LEAGUE, roll_tolerance=.85, securable_only=True)
    except TradeRateLimited as x: 
        if 'rate' in r: r['limit'] = x.retry_after; return r
        return dict(ok=False, why='limit', wait=x.retry_after, zh=info['zh'])
    except BrowserVerificationRequired: return r if 'rate' in r else dict(ok=False, why='verify', zh=info['zh'])
    except Exception as x:
        if 'rate' not in r: raise
        print('trade', type(x).__name__, str(x)[:120]); return r         # the going rate is known, so say that
    L = sorted(p.listings, key=lambda x: x.price_exalted); d = p.distribution; v = p.recommended_market_value_exalted or d.securable_median_exalted
    lo, hi = d.p25_exalted, d.median_exalted
    r.update(total=p.total_matches, url=p.trade_url, asks=[money(x.price_exalted, div) for x in L[:6]], est=money(v, div), exact=p.relaxation_steps == 0, dropped=len(p.dropped_filters), used=len(p.matched_filters), craft=p.craft_verdict or '')
    if lo and hi: r['range'] = [money(lo, div), money(hi, div)]
    if not L and 'rate' not in r: r['est'] = ''
    return r
LEAGUE = None
def main():
    global LEAGUE
    say = lambda o: (OUT.write(json.dumps(o, ensure_ascii=False) + '\n'), OUT.flush()); lock = threading.Lock()
    try:
        from poe2brain.config import DEFAULT_LEAGUE
        LEAGUE = DEFAULT_LEAGUE; t = time.time(); d = rates(); say(dict(id=0, ok=True, ready=round(time.time() - t, 1), div=d, league=LEAGUE))
    except Exception as x: say(dict(id=0, ok=False, why=type(x).__name__ + ' ' + str(x)[:160]))
    for l in sys.stdin:
        try: o = json.loads(l)
        except ValueError: continue
        t = time.time()
        try: r = ask(o['q']) if o['op'] == 'ask' else item(o['text']) if o['op'] == 'item' else scan(o['lines']) if o['op'] == 'scan' else dict(ok=True, div=rates())
        except Exception as x: r = dict(ok=False, why=type(x).__name__ + ' ' + str(x)[:160])
        r['id'] = o.get('id'); r['sec'] = round(time.time() - t, 1); say(r)
if __name__ == '__main__': main()
