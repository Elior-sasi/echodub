"""One-off: birth (and death) days from Ishim's calendar pages in the web archive -> data/cache/ishim_dates.json.
Ishim's people are the same names the site's credits came from, so a name here is that person."""
import urllib.request, urllib.parse, re, html, time, json, os
UA = 'echodub/1.0 (+https://www.echodub.org)'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'cache', 'ishim_dates.json')
def get(u):
    for i in range(6):
        try:
            return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA}), timeout=120).read().decode('utf-8', 'ignore')
        except Exception as e:
            print('retry', i, e, flush=True); time.sleep(10 * (i + 1))
    return ''
try:
    out = json.load(open(OUT, encoding='utf-8'))
except Exception:
    out = {'days': {}, 'born': {}, 'died': {}}
cdx = get('https://web.archive.org/cdx/search/cdx?url=ishim.co.il/dm.php*&filter=statuscode:200&collapse=urlkey&fl=original,timestamp&limit=5000')
days = {}
for line in cdx.splitlines():
    o, ts = line.split(' ')
    m = re.search(r'd=(\d+)&(?:amp;)?m=(\d+)', o)
    if m:
        k = f'{int(m.group(2)):02d}-{int(m.group(1)):02d}'
        if k not in days or ts > days[k][1]:
            days[k] = (o, ts)  # the newest copy of each day
print('days in the archive', len(days), flush=True)
def rows(h, head):
    i = h.find('>' + head + '</h2>')
    if i < 0:
        return []
    j = h.find('</table>', i)
    return re.findall(r"href='y\.php\?y=(\d{4})'>\d{4}</a></td><td><a href='p\.php\?s=[^']*'>([^<]+)</a>", h[i:j])
for k, (o, ts) in sorted(days.items()):
    if k in out['days']:
        continue
    h = html.unescape(get(f'https://web.archive.org/web/{ts}id_/{o}'))
    if 'נולדו' not in h:
        print('no list', k, flush=True); continue
    for y, n in rows(h, 'נולדו'):
        out['born'].setdefault(n.strip(), f'{y}-{k}')
    for y, n in rows(h, 'נפטרו'):
        out['died'].setdefault(n.strip(), f'{y}-{k}')
    out['days'][k] = ts
    if len(out['days']) % 20 == 0:
        json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False)
        print('days read', len(out['days']), 'people', len(out['born']), flush=True)
    time.sleep(1.5)
json.dump(out, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False)
print('done: days', len(out['days']), 'born', len(out['born']), 'died', len(out['died']), flush=True)
