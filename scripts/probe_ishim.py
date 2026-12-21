"""Test only: Ishim's per-day calendar pages (dm.php) in the web archive - who was born on each day."""
import urllib.request, re, html, time
UA = 'echodub-probe/1.0 (+https://www.echodub.org)'
def get(u):
    for i in range(6):
        try:
            return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA}), timeout=120).read().decode('utf-8', 'ignore')
        except Exception as e:
            print('retry', i, e); time.sleep(15 * (i + 1))
    raise RuntimeError('archive not answering')
cdx = get('https://web.archive.org/cdx/search/cdx?url=ishim.co.il/dm.php*&filter=statuscode:200&collapse=urlkey&fl=original,timestamp&limit=5000')
rows = [l.split(' ') for l in cdx.splitlines() if l]
print('dm pages', len(rows))
days = {}
for o, ts in rows:
    m = re.search(r'd=(\d+)&(?:amp;)?m=(\d+)', o)
    if m: days.setdefault((int(m.group(2)), int(m.group(1))), (o, ts))
print('distinct days', len(days))
for (mo, d), (o, ts) in list(sorted(days.items()))[:2]:
    h = get(f'https://web.archive.org/web/{ts}id_/{o}')
    i = h.find('נולדו', h.find('<body'))
    print('== day', d, mo, o); print(h[i:i + 4000])
    print('years like (19xx) count', len(re.findall(r'(?:19|20)\d\d', h[i:])), 'links', re.findall(r'href="([a-z]+\.php)\?', h[i:])[:10])
