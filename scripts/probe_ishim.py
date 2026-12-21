"""Test only: which Ishim page types the web archive holds, and what a person page says about birth dates."""
import urllib.request, re, collections, html
UA = 'echodub-probe/1.0 (+https://www.echodub.org)'
import time
def get(u):
    for i in range(6):
        try:
            return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA}), timeout=120).read().decode('utf-8', 'ignore')
        except Exception as e:
            print('retry', i, e); time.sleep(15 * (i + 1))
    raise RuntimeError('archive not answering')
cdx = get('https://web.archive.org/cdx/search/cdx?url=ishim.co.il/*&filter=statuscode:200&collapse=urlkey&fl=original,timestamp&limit=30000')
rows = [l.split(' ') for l in cdx.splitlines() if l]
print('archived urls', len(rows))
kinds = collections.Counter(re.sub(r'\?.*', '', r[0].split('ishim.co.il')[-1]) for r in rows)
print(kinds.most_common(25))
for k in ['/a.php', '/p.php', '/n.php', '/person.php', '/i.php']:
    ex = [r for r in rows if r[0].split('ishim.co.il')[-1].startswith(k + '?')][:3]
    print(k, len([r for r in rows if r[0].split('ishim.co.il')[-1].startswith(k + '?')]), ex)
# a sample page of the most common non-m.php php type
for k, _ in kinds.most_common(10):
    if k.endswith('.php') and k != '/m.php':
        r = next(r for r in rows if r[0].split('ishim.co.il')[-1].startswith(k + '?'))
        try:
            h = html.unescape(get(f'https://web.archive.org/web/{r[1]}id_/{r[0]}'))
            t = re.sub(r'\s+', ' ', re.sub(r'<.*?>', ' ', re.sub(r'<script.*?</script>|<style.*?</style>', '', h, flags=re.S)))
            print('== sample', k, r[0]); print(t[:1500])
            for m in re.finditer(r'(נולד|נולדה|לידה|נפטר|פטירה)', t):
                print('   ...', t[max(0, m.start() - 80):m.start() + 80])
        except Exception as e:
            print('sample error', k, e)
