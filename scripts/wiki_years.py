"""Each person's Hebrew Wikipedia article: lines of their dubbing list that hold a year and a title
("2005 – מדלן – ניקול", "מדלן (2005)") -> data/cache/wiki_years.json, the same shape as ishim_years.json.
build_cryears.py keeps a row only when the title is one this person has a credit on here."""
import urllib.request, urllib.parse, re, json, os, time
UA = 'echodub/1.0 (+https://www.echodub.org)'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'cache', 'wiki_years.json')
API = 'https://he.wikipedia.org/w/api.php'
def api(q):
    for i in range(5):
        try:
            return json.loads(urllib.request.urlopen(urllib.request.Request(API + '?' + urllib.parse.urlencode({**q, 'format': 'json', 'formatversion': 2}), headers={'User-Agent': UA}), timeout=60).read())
        except Exception as e:
            print('retry', i, e, flush=True); time.sleep(5 * (i + 1))
    return {}
base = json.load(open(os.path.join(ROOT, 'data', 'base.json'), encoding='utf-8'))
names = sorted({c[0] for p in base['prods'] for c in p['cr']})
print('names', len(names), flush=True)
out = {}
YR = re.compile(r'(?<!\d)((?:19|20)\d\d)(?!\d)')
def clean(t):
    t = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]', r'\1', t)
    t = re.sub(r"'''?|<[^>]+>|\{\{[^{}]*\}\}", '', t)
    return t.strip()
for i in range(0, len(names), 50):
    d = api({'action': 'query', 'prop': 'revisions', 'rvprop': 'content', 'rvslots': 'main', 'redirects': 1, 'titles': '|'.join(names[i:i + 50])})
    q = d.get('query', {})
    back = {r['to']: r['from'] for r in q.get('redirects', [])}
    for pg in q.get('pages', []):
        if pg.get('missing') or not pg.get('revisions'):
            continue
        w = pg['revisions'][0]['slots']['main']['content']
        if 'דיבוב' not in w and 'מדבב' not in w:
            continue  # not a voice / dubbing person (or another person with the same name)
        name = back.get(pg['title'], pg['title'])
        rows, sec = [], ''
        for line in w.split('\n'):
            h = re.match(r'^=+\s*(.*?)\s*=+\s*$', line)
            if h:
                sec = clean(h.group(1)); continue
            if not line.startswith(('*', '|', '#')) or not re.search('דיבוב|מדבב|קול', sec):
                continue  # only the dubbing list: a stage play of the same name has its own year
            t = clean(line.lstrip('*#| '))
            ys = YR.findall(t)
            if not ys:
                continue
            links = re.findall(r'\[\[(?:([^\]|]*)\|)?([^\]]*)\]\]', line)
            cands = [clean(b) for a, b in links] + [clean(a) for a, b in links if a] + [x.strip() for x in re.split(r'\s[–-]\s|\(|\)|,|\|', t)]
            for c in dict.fromkeys(x for x in cands if x and not YR.fullmatch(x)):
                rows.append([sec, int(min(ys)), False, re.sub(r'\s*\(.*?\)\s*$', '', c), ''])
        if rows:
            out[name] = {'ts': 'wiki', 'rows': rows}
    time.sleep(0.3)
json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False)
print('people with years in wikipedia', len(out), flush=True)
