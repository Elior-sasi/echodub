"""Weekly quality report: things that look wrong in the data, for a person to check.
Writes public/quality.json (read live by the admin page). Nothing here changes the data.
  dup_title - the same title twice (same name, close years)
  dup_name  - two names that differ by one letter or only by spaces/punctuation
  role      - one person, one franchise, a character spelled two ways
  year      - a year far away from all the person's other years, or an impossible title year
Items the admin marked "בסדר" are kept in overrides.json _qok and left out."""
import json, re, hashlib, datetime, collections, os, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = json.load(open(os.path.join(ROOT, 'public/data.json'), encoding='utf-8'))
OV = json.load(open(os.path.join(ROOT, 'public/overrides.json'), encoding='utf-8'))
MERGE, TM, OK = OV.get('_people', {}), OV.get('_tmerge', {}), set(OV.get('_qok', []))
N, K = D['names'], D['kinds']
VOICE = {'cast', 'guest'}
NOT_PERSON = {'לא ידוע', 'לא צוין', 'שונים'}
THIS_YEAR = datetime.date.today().year


def norm(s):
    s = re.sub(r'[\u0591-\u05c7]', '', s or '')
    s = s.translate(str.maketrans('ךםןףץ', 'כמנפצ'))
    return re.sub(r'[^\w]', '', s.lower())


def hid(*parts):
    return hashlib.sha1('|'.join(parts).encode()).hexdigest()[:10]


def slug_base(t):
    # same as slugBase in public/slug.js
    t = ''.join(ch for ch in unicodedata.normalize('NFKD', str(t or '')) if not unicodedata.category(ch).startswith('M'))
    t = re.sub(r"[׳״'\"`’]", '', t)
    t = re.sub(r'[^0-9A-Za-z\u00c0-\uffff]+', '-', re.sub(r'[_\W]', lambda m: '-' if not m.group().isalnum() else m.group(), t))
    return t.strip('-').lower() or 'x'


used = set()
for p in D['prods']:
    s = slug_base(p['title']) + (f"-{p['y1']}" if p.get('y1') else '')
    k, i = s, 2
    while k in used:
        k = f'{s}-{i}'; i += 1
    used.add(k); p['slug'] = k

prods = []
for p in D['prods']:
    cr = []
    for c in p.get('cr', []):
        n = N[c[0]]
        n = MERGE.get(n, n)
        cr.append((n, K[c[1]], c[2] if len(c) > 2 else ''))
    p = dict(p, cr=cr, okey=f"{p['title']}|{p.get('y1') or ''}")
    if p['slug'] in TM:
        continue
    prods.append(p)

items = []
SOFT = set('וייאהע')  # letters Hebrew spelling adds or drops (אליאנה/אליענה, מרגו/מארגו)


def spelling_only(a, b):
    # one letter added, dropped or swapped where it is only a spelling choice; any letter in Latin names
    x, y = norm(a), norm(b)
    if x == y:
        return True
    if re.fullmatch(r'[a-z0-9]+', x + y):
        return True
    if len(x) == len(y):
        d = [(p, q) for p, q in zip(x, y) if p != q]
        return len(d) == 1 and set(d[0]) <= SOFT
    if abs(len(x) - len(y)) != 1:
        return False
    s, l = (x, y) if len(x) < len(y) else (y, x)
    return any(l[:j] + l[j + 1:] == s and l[j] in SOFT for j in range(len(l)))



def add(kind, key, text, links, **extra):
    i = hid(kind, key)
    if i not in OK:
        items.append({'id': i, 'kind': kind, 'text': text, 'links': links, **extra})


# 1. the same title twice
by = collections.defaultdict(list)
for p in prods:
    if p['cr']:
        by[norm(p['title'])].append(p)
for k, L in by.items():
    L.sort(key=lambda p: p.get('y1') or 0)
    for a, b in zip(L, L[1:]):
        ya, yb = a.get('y1') or 0, b.get('y1') or 0
        shared = {c[0] for c in a['cr']} & {c[0] for c in b['cr']}
        if ya and yb and abs(ya - yb) <= 2 and a.get('kind') == b.get('kind') and (ya == yb or shared):
            add('dup_title', a['okey'] + '>' + b['okey'], f"\"{a['title']}\" מופיע פעמיים: {ya} ו-{yb}",
                [{'t': f"{a['title']} ({ya})", 'p': a['slug']}, {'t': f"{b['title']} ({yb})", 'p': b['slug']}], tm=[a['slug'], b['slug']])

# 2. names one letter apart (deletion neighbours), or equal without spaces and punctuation
people = collections.defaultdict(list)
for p in prods:
    for n, k, r in p['cr']:
        if n not in NOT_PERSON:
            people[n].append((p, k, r))
names = [n for n in people if len(norm(n)) >= 5]
var = collections.defaultdict(set)
for n in names:
    s = norm(n)
    var[s].add(n)
    for i in range(len(s)):
        var[s[:i] + s[i + 1:]].add(n)
pairs = set()
for v, S in var.items():
    if 1 < len(S) <= 4:
        for a in S:
            for b in S:
                if a < b:
                    pairs.add((a, b))
for a, b in sorted(pairs):
    # first names that differ but share a surname are usually two people (דנה/דינה כהן) - keep only
    # pairs whose words line up except for one word that is one letter apart, or that only differ in spacing
    if norm(a) != norm(b) and not spelling_only(a, b):
        continue
    add('dup_name', a + '|' + b, f"אולי אותו אדם: \"{a}\" ({len(people[a])}) ו-\"{b}\" ({len(people[b])})",
        [{'t': a, 'n': a}, {'t': b, 'n': b}], mg=[a, b])

# 3. one person, one franchise, a character spelled two ways
for n, L in people.items():
    fr = collections.defaultdict(set)
    for p, k, r in L:
        if k in VOICE and r:
            for seg in re.split(r'\s*[/,]\s*', r):
                seg = re.sub(r'\s*\(.*?\)\s*', '', seg).strip()
                if len(norm(seg)) >= 3:
                    seg = re.sub(r'[\u200b-\u200f]', '', seg)
                    fr[re.split(r'[\s:\-]+', p['title'])[0]].add(seg)
    for f, S in fr.items():
        S = sorted(S)
        for i, a in enumerate(S):
            for b in S[i + 1:]:
                x, y = norm(a), norm(b)
                if min(len(x), len(y)) >= 4 and spelling_only(a, b):
                    add('role', n + '|' + a + '|' + b, f"{n}: \"{a}\" וגם \"{b}\" ({f})", [{'t': n, 'n': n}], fix={'f': f, 'a': a, 'b': b})

# 4. years: a title year that can't be, or one credit far from all the person's others
for p in prods:
    y1, y2 = p.get('y1') or 0, p.get('y2') or 0
    if p['cr'] and ((y1 and (y1 < 1930 or y1 > THIS_YEAR + 1)) or (y1 and y2 and y2 < y1)):
        add('year', p['okey'], f"\"{p['title']}\": שנים חשודות ({y1}{'-' + str(y2) if y2 else ''})", [{'t': p['title'], 'p': p['slug']}])
far = collections.defaultdict(list)
for n, L in people.items():
    ys = sorted({p.get('y1') for p, k, r in L if p.get('y1')})
    if len(ys) >= 3 and ys[1] - ys[0] >= 20:
        p = next(p for p, k, r in L if p.get('y1') == ys[0])
        far[p['okey']].append((n, ys[1], p))
for ok, L in far.items():
    p = L[0][2]
    if len(L) >= 3:
        add('year', 'title|' + ok, f"\"{p['title']}\" ({p.get('y1')}): ל-{len(L)} מהמשתתפים אין קרדיט אחר לפני {min(x[1] for x in L)}. אולי זה דיבוב מאוחר יותר", [{'t': f"{p['title']} ({p.get('y1')})", 'p': p['slug']}])
    else:
        for n, y, p in L:
            add('year', n + '|' + ok, f"{n}: \"{p['title']}\" משנת {p.get('y1')}, והקרדיט הבא רק ב-{y}", [{'t': n, 'n': n}, {'t': f"{p['title']} ({p.get('y1')})", 'p': p['slug']}])

# 5. a source that went quiet: no title new to it for two months, or it failed on the last nightly run
try:
    SH = json.load(open(os.path.join(ROOT, 'public/source-health.json'), encoding='utf-8'))
except Exception:
    SH = {}
for name, h in SH.items():
    last = h.get('last_new') or ''
    days = (datetime.date.today() - datetime.date.fromisoformat(last)).days if last else 999
    if h.get('failed'):
        add('source', name + '|failed|' + (h.get('last_ok') or ''), f"המקור \"{h.get('label', name)}\" נכשל בעדכון האחרון" + (f" (עבד לאחרונה ב-{h['last_ok']})" if h.get('last_ok') else ''), [])
    elif days >= 60:
        add('source', name + '|quiet|' + last, f"מהמקור \"{h.get('label', name)}\" לא הגיע כותר חדש כבר {days} ימים (מאז {last})", [])

order = {'source': -1, 'dup_title': 0, 'dup_name': 1, 'role': 2, 'year': 3}
items.sort(key=lambda x: order[x['kind']])
out_sources = {n: {k: v for k, v in h.items() if k != 'keys'} for n, h in SH.items()}
out = {'date': datetime.date.today().isoformat(), 'items': items, 'sources': out_sources}
json.dump(out, open(os.path.join(ROOT, 'public/quality.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print({k: sum(1 for i in items if i['kind'] == k) for k in order}, len(items))
