import urllib.request, urllib.parse, re, html, json
UA = 'echodub/1.0 (+https://www.echodub.org)'
h=urllib.request.urlopen(urllib.request.Request('https://web.archive.org/web/20250125154854id_/https://www.ishim.co.il/p.php?s=%D7%A8%D7%95%D7%A0%D7%94%20%D7%91%D7%A7%D7%A8%D7%9E%D7%9F',headers={'User-Agent':UA}),timeout=120).read().decode('utf-8','ignore')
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

r=parse(h)
print('rows',len(r))
for x in r[:8]+r[-6:]:print(x)
i=h.find('מדלן');print(h[i-400:i+200])
