"""Titles whose full record was put together by hand (data/manual-titles.json) replace what the sources give:
{"title|y1": {"set": {field: value}, "parts": [{"channel","studio","eps","cr":[[name, kind, role]]}], "rest": [[name, kind, role]]}}.
Run by update.py on every update; `python scripts/manual_titles.py` does the same to the saved data.json."""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def load():
    return json.load(open(os.path.join(ROOT, 'data', 'manual-titles.json'), encoding='utf-8'))

def apply(prods, row):
    """row(name, kind, role, part) builds a credit in the caller's format. The year of the key may move by one."""
    n = 0
    for key, m in load().items():
        t, y = key.rsplit('|', 1)
        c = [p for p in prods if p['title'] == t and (not y or not p.get('y1') or abs(p['y1'] - int(y)) <= 1)]
        if m.get('new'):  # a title no source has: added whole; one that a source brings later wins
            if c:
                continue
            p = {'cr': [], 'id': len(prods), 'dubY': int(y)}
            prods.append(p)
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
    print('manual titles:', apply(d['prods'], row))
    json.dump(d, open(f, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
