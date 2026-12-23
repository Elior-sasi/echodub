"""Probe only: how an archived Ishim person page shows a voice's years."""
import urllib.request, urllib.parse, re, html, time, json
UA = 'echodub/1.0 (+https://www.echodub.org)'
def get(u):
    for i in range(5):
        try:
            return urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': UA}), timeout=120).read().decode('utf-8', 'ignore')
        except Exception as e:
            print('retry', i, e, flush=True); time.sleep(8 * (i + 1))
    return ''
out = {}
for name in ['רונה בקרמן', 'אפי בן ישראל']:
    q = urllib.parse.quote_plus(name)
    cdx = get(f'https://web.archive.org/cdx/search/cdx?url=ishim.co.il/*{urllib.parse.quote(name)}*&matchType=exact&fl=original,timestamp&filter=statuscode:200&limit=20')
    print(name, 'cdx1', cdx[:500], flush=True)
    found = None
    for path in ['p.php', 'm.php', 'a.php', 'person.php']:
        for host in ['www.ishim.co.il', 'ishim.co.il']:
            c = get(f'https://web.archive.org/cdx/search/cdx?url={host}/{path}?s={q}&fl=original,timestamp&filter=statuscode:200&limit=5')
            if c.strip():
                print(name, path, host, c.strip().splitlines()[-1], flush=True)
                o, ts = c.strip().splitlines()[-1].split(' ')
                found = f'https://web.archive.org/web/{ts}id_/{o}'
                break
        if found: break
    if not found:
        continue
    h = get(found)
    t = re.sub(r'<script.*?</script>|<style.*?</style>', ' ', h, flags=re.S)
    t = html.unescape(re.sub(r'<br\s*/?>|</(?:p|div|tr|li|h\d)>', '\n', t))
    t = re.sub(r'<[^>]+>', ' ', t)
    lines = [re.sub(r'\s+', ' ', l).strip() for l in t.split('\n')]
    lines = [l for l in lines if l]
    out[name] = {'url': found, 'lines': lines[:400]}
    for l in lines[:120]:
        print('|', l[:200], flush=True)
json.dump(out, open('probe-ishim-person.json', 'w'), ensure_ascii=False, indent=1)
