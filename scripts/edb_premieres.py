"""EDB's film pages say when the film opened in Israeli cinemas ("בכורה בבתי הקולנוע: 13.09.2012") - the year the
Hebrew dub came out. For films here with no Israeli premiere: search EDB by the Hebrew title, open the hits with the
same name, keep the one whose year is within a year of ours -> data/cache/edb_premieres.json {"<title>|<y1>": "YYYY-MM-DD"}.
update.py fills a missing premiere from it."""
import urllib.request, urllib.parse, re, html, json, os, time
UA = 'Mozilla/5.0 (echodub.org)'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'cache', 'edb_premieres.json')
def get(u):
    for i in range(4):
        try:
            return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA}), timeout=40).read().decode('utf-8', 'ignore')
        except Exception as e:
            print('retry', i, str(e)[:60], flush=True); time.sleep(4 * (i + 1))
    return ''
def k(t):
    t = html.unescape(t or '')
    return re.sub(r'[^\w]', '', re.sub(r'[\u0591-\u05C7]', '', t)).lower()
try:
    out = json.load(open(OUT, encoding='utf-8'))
except Exception:
    out = {}
D = json.load(open(os.path.join(ROOT, 'public', 'data.json'), encoding='utf-8'))
todo = [p for p in D['prods'] if p.get('kind') == 'סרט' and not p.get('premiere') and p.get('y1')]
seen = out.setdefault('_tried', {})
n = 0
for p in todo:
    key = f"{p['title']}|{p['y1']}"
    if key in out or key in seen:
        continue
    seen[key] = 1
    h = get('https://www.edb.co.il/find.php?s=' + urllib.parse.quote_plus(p['title']))
    hits = []
    for tid, name in re.findall(r"/title/(t\d+)/\"[^>]*addAnalyticsEvent\('find','goto-title[^']*','([^']*)'", h):
        if k(name) == k(p['title']) and tid not in hits:
            hits.append(tid)
    for tid in hits[:3]:
        t = get(f'https://www.edb.co.il/title/{tid}/')
        y = re.search(r'<title>.*?\((\d{4})\)', t, re.S)
        if not y or abs(int(y.group(1)) - int(p['y1'])) > 1:
            continue
        m = re.search(r'בכורה בבתי הקולנוע:\s*(?:<[^>]+>\s*)*(\d{1,2})\.(\d{1,2})\.((?:19|20)\d\d)', t)
        if m and int(m.group(3)) >= int(p['y1']):
            out[key] = f'{m.group(3)}-{int(m.group(2)):02d}-{int(m.group(1)):02d}'
            n += 1
            break
        time.sleep(0.5)
    if len(seen) % 50 == 0:
        json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False)
        print('tried', len(seen), 'found', n, flush=True)
    time.sleep(0.7)
json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False)
print('done: tried', len(seen), 'found', len(out) - 1, flush=True)
