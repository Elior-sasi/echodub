"""One-off (resumable): each person's page in Ishim's web-archive copy lists every credit with the year that
person did it (the dub year, not the original's) -> data/cache/ishim_years.json
{name: {"ts": snapshot, "rows": [[section, year, plus, title, role], ...]}}"""
import urllib.request, urllib.parse, re, html, time, json, os, sys, threading
from concurrent.futures import ThreadPoolExecutor
UA = 'echodub/1.0 (+https://www.echodub.org)'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'cache', 'ishim_years.json')
STOP = time.time() + float(os.environ.get('MAX_MIN', '320')) * 60
def get(u, tries=6):
    for i in range(tries):
        try:
            return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA}), timeout=120).read().decode('utf-8', 'ignore')
        except Exception as e:
            print('retry', i, str(e)[:80], flush=True); time.sleep(6 * (i + 1))
    return ''
try:
    out = json.load(open(OUT, encoding='utf-8'))
except Exception:
    out = {}
base = json.load(open(os.path.join(ROOT, 'data', 'base.json'), encoding='utf-8'))
names = {c[0] for p in base['prods'] for c in p['cr']}
print('names in the data', len(names), flush=True)
# every archived person page, newest copy of each
snaps = {}
for host in ['www.ishim.co.il', 'ishim.co.il']:
    key = ''
    while True:
        u = f'https://web.archive.org/cdx/search/cdx?url={host}/p.php&matchType=prefix&filter=statuscode:200&fl=original,timestamp&limit=20000&showResumeKey=true' + (f'&resumeKey={urllib.parse.quote(key)}' if key else '')
        t = get(u).strip().split('\n')
        key = ''
        if len(t) >= 2 and t[-2] == '':
            key = t[-1]; t = t[:-2]
        for line in t:
            if ' ' not in line: continue
            o, ts = line.rsplit(' ', 1)
            m = re.search(r'[?&]s=([^&]+)', o)
            if not m: continue
            n = urllib.parse.unquote_plus(m.group(1)).strip()
            if n in names and (n not in snaps or ts > snaps[n][1]):
                snaps[n] = (o, ts)
        print(host, 'pages so far', len(snaps), flush=True)
        if not key: break
print('people with an archived page', len(snaps), flush=True)
SEC = re.compile(r'<h2[^>]*>(.*?)</h2>', re.S)
def parse(h):
    rows = []
    secs = [(m.end(), re.sub(r'<[^>]+>', '', m.group(1)).strip()) for m in SEC.finditer(h)]
    for k, (pos, title) in enumerate(secs):
        end = secs[k + 1][0] if k + 1 < len(secs) else len(h)
        part = h[pos:end]
        for tr in re.findall(r'<tr[^>]*>(.*?)</tr>', part, re.S):
            tds = re.findall(r'<td[^>]*>(.*?)</td>', tr, re.S)
            if len(tds) < 2: continue
            txt = [html.unescape(re.sub(r'<[^>]+>', '', x)).strip() for x in tds]
            ym = re.search(r'(\+?)((?:19|20)\d\d)', txt[0])
            if not ym: continue
            tl = re.search(r"href=['\"]m\.php\?s=([^'\"&]+)", tds[1])
            t = html.unescape(urllib.parse.unquote_plus(tl.group(1))) if tl else txt[1]
            rows.append([title, int(ym.group(2)), bool(ym.group(1)), t.strip(), txt[2] if len(txt) > 2 else ''])
    return rows
lock = threading.Lock()
todo = [n for n in snaps if n not in out or out[n].get('ts') != snaps[n][1]]
print('to read', len(todo), flush=True)
done = [0]
def one(n):
    if time.time() > STOP: return
    o, ts = snaps[n]
    h = get(f'https://web.archive.org/web/{ts}id_/{o}')
    if not h: return
    r = parse(h)
    with lock:
        out[n] = {'ts': ts, 'rows': r}
        done[0] += 1
        if done[0] == 1:
            print('sample', n, r[:6], flush=True)
        if done[0] % 50 == 0:
            json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False)
            print('read', done[0], '/', len(todo), flush=True)
with ThreadPoolExecutor(4) as ex:
    list(ex.map(one, todo))
json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False)
print('done', len(out), 'people,', sum(len(v['rows']) for v in out.values()), 'rows', flush=True)
