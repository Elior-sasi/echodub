import urllib.request, urllib.parse, re, html, json
UA = 'echodub/1.0 (+https://www.echodub.org)'
h=urllib.request.urlopen(urllib.request.Request('https://web.archive.org/web/20250125154854id_/https://www.ishim.co.il/p.php?s=%D7%A8%D7%95%D7%A0%D7%94%20%D7%91%D7%A7%D7%A8%D7%9E%D7%9F',headers={'User-Agent':UA}),timeout=120).read().decode('utf-8','ignore')
ROW = re.compile(r"<span>(\+?)((?:19|20)\d\d)\+?</span>\s*<a href=['\"]m\.php\?s=([^'\"&]+)['\"][^>]*>(.*?)</a>(?:\s*<div>(.*?)</div>)?", re.S)
HEAD = re.compile(r'<h\d[^>]*>(.*?)</h\d>', re.S)
def parse(h):
    # rows look like <div><span>2006</span><a href='m.php?s=…'>title</a><div>role</div></div>, under a heading per job
    heads = [(m.start(), re.sub(r'<[^>]+>', '', m.group(1)).strip()) for m in HEAD.finditer(h)]
    rows = []
    for m in ROW.finditer(h):
        sec = ''
        for pos, t in heads:
            if pos < m.start(): sec = t
            else: break
        t = html.unescape(urllib.parse.unquote_plus(m.group(3))).strip()
        role = html.unescape(re.sub(r'<[^>]+>', '', m.group(5) or '')).strip()
        rows.append([sec, int(m.group(2)), bool(m.group(1)), t, role])
    return rows
r=parse(h)
print('rows',len(r))
for x in r[:8]+r[-6:]:print(x)
i=h.find('מדלן');print(h[i-400:i+200])
