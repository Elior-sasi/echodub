"""Titles whose full record was put together by hand (data/manual-titles.json) replace what the sources give:
{"title|y1": {"set": {field: value}, "parts": [{"channel","studio","eps","cr":[[name, kind, role]]}], "rest": [[name, kind, role]]}}.
Run by update.py on every update; `python scripts/manual_titles.py` does the same to the saved data.json."""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def load():
    return json.load(open(os.path.join(ROOT, 'data', 'manual-titles.json'), encoding='utf-8'))

def apply(prods, row, names_list=None):
    """row(name, kind, role, part) builds a credit in the caller's format. The year of the key may move by one."""
    n = 0
    for key, m in load().items():
        t, y = key.rsplit('|', 1)
        c = [p for p in prods if p['title'] == t and (not y or not p.get('y1') or abs(p['y1'] - int(y)) <= 1)]
        if m.get('other'):  # another dub of a title the site has (Gadi Levi's Casper, 1999 - not the 1998 one): only its own copy counts
            c = [p for p in c if p.get('man')]
        if m.get('new'):  # a title no source has: added whole; one that a source brings later wins
            names = {r[0] for r in (m.get('rest') or [])} | {r[0] for x in (m.get('parts') or []) for r in x['cr']}
            def ours(q):  # the copy this file added before (marked, or older ones: every credit's name is from this file)
                return q.get('man') or all((names_list[r[0]] if isinstance(r[0], int) and names_list else r[0]) in names for r in q['cr'])
            own = [q for q in c if ours(q)] if c else []
            if c and not own:
                continue
            if own:
                p = own[0]
            else:
                p = {'cr': [], 'id': len(prods), 'dubY': int(y)}
                prods.append(p)
            p['man'] = 1
        elif not c:
            continue
        else:
            p = max(c, key=lambda p: len(p['cr']))
        p.update(m.get('set') or {})
        if m.get('parts'):
            p['parts'] = [{k: v for k, v in x.items() if k != 'cr'} for x in m['parts']]
        p['cr'] = [row(*r, i) for i, x in enumerate(m.get('parts') or []) for r in x['cr']] + [row(*r, None) for r in m.get('rest') or []]
        n += 1
    return n

if __name__ == '__main__':
    f = os.path.join(ROOT, 'public', 'data.json')
    d = json.load(open(f, encoding='utf-8'))
    N, K = d['names'], d['kinds']
    ix = {n: i for i, n in enumerate(N)}
    def row(name, kind, role, part):
        if name not in ix:
            ix[name] = len(N); N.append(name)
        r = [ix[name], K.index(kind)]
        return r + [role, part] if part is not None else r + ([role] if role else [])
    print('manual titles:', apply(d['prods'], row, N))
    json.dump(d, open(f, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
