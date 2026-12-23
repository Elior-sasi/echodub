"""data/cache/ishim_years.json (each person's Ishim credits with the year they did them) -> public/cryears.json
{"<title>|<y1>": {"<name>": year}} for the site's own titles. A row counts only when that person has a credit on
the matched title here (so Ishim's acting credits never land on a dub). Run after ishim_years.py and after the
nightly update (titles can be renamed)."""
import json, os, re, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def k(t):
    t = re.sub(r'[\u0591-\u05C7]', '', t or '')
    t = t.replace('־', ' ').replace('–', ' ').replace('-', ' ')
    return re.sub(r'[^\w]', '', t).lower()
D = json.load(open(os.path.join(ROOT, 'public', 'data.json'), encoding='utf-8'))
N = D['names']
Y = {}
for f in ('ishim_years.json', 'wiki_years.json'):  # Ishim first: its per-person years are the surest
    try:
        for n, v in json.load(open(os.path.join(ROOT, 'data', 'cache', f), encoding='utf-8')).items():
            Y.setdefault(n, {'rows': []})['rows'] += [r + [f] for r in v['rows']]
    except FileNotFoundError:
        pass
by = {}  # name -> list of prods with a credit of theirs
for p in D['prods']:
    for c in p['cr']:
        by.setdefault(N[c[0]], set()).add(id(p))
pid = {id(p): p for p in D['prods']}
out, hit, miss = {}, 0, 0
for name, v in Y.items():
    mine = [pid[i] for i in by.get(name, ())]
    if not mine: continue
    idx = {}
    for p in mine:
        for t in [p['title']] + list(p.get('aka') or []) + ([p['base']] if p.get('base') else []):
            idx.setdefault(k(t), []).append(p)
    for sec, year, plus, title, role, f in v['rows']:
        ps = idx.get(k(title))
        if not ps:
            miss += 1; continue
        # several versions with one name: the one that came out by that year, the latest of those
        ok = [p for p in ps if (p.get('y1') or 0) <= year] or ps
        p = max(ok, key=lambda p: p.get('y1') or 0)
        key = p['title'] + '|' + str(p.get('y1') or '')
        if year < (p.get('y1') or 0) - 1:
            continue  # a dub can't come before the original (a year of something else on that line)
        cur = out.setdefault(key, {}).get(name)
        if cur is None or (f == 'ishim_years.json' and year < cur):
            out[key][name] = year
        hit += 1
json.dump(out, open(os.path.join(ROOT, 'public', 'cryears.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print('titles', len(out), 'credits', sum(len(x) for x in out.values()), 'rows matched', hit, 'not on the site', miss)
