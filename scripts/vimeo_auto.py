#!/usr/bin/env python3
"""Videos uploaded to Echodub's Vimeo account (vimeo.com/echudubdb) are placed on their title's page (Elior 26.12).

Runs after update.py in the nightly workflow. Reads the account's public video list (no key needed) and,
for every video whose name starts with a title on the site:
- "<title> ... - טריילר ..."  -> the title's trailer (public/data.json), unless a trailer was set by hand
  (public/overrides.json "trailer" or public/manual-lock.json "trailer")
- "<title> ... - פתיח ..."    -> one more opening in public/openings.json (marked "auto"); hand-made entries are never touched
A year in brackets ("הארי פוטר (סדרת HBO, 2026)") picks between titles of the same name; two titles left = skipped
and reported, never guessed. Prints a short report."""
import json, re, urllib.request

API = 'https://vimeo.com/api/v2/echudubdb/videos.json?page={}'


def nz(s):
    return re.sub(r'[\W_]', '', (s or '').lower())


def videos():
    out = []
    for page in range(1, 4):  # the simple API gives up to 3 pages of 20
        try:
            r = urllib.request.urlopen(urllib.request.Request(API.format(page), headers={'User-Agent': 'echodub'}), timeout=30)
            L = json.loads(r.read().decode('utf-8'))
        except Exception:
            break
        if not L:
            break
        out += L
        if len(L) < 20:
            break
    return out


def main():
    d = json.load(open('public/data.json'))
    ov = json.load(open('public/overrides.json'))
    ops = json.load(open('public/openings.json'))
    try:
        lock = json.load(open('public/manual-lock.json')).get('trailer', {})
    except FileNotFoundError:
        lock = {}
    byname = {}
    for p in d['prods']:
        okey = f"{p['title']}|{p.get('y1') or ''}"
        y = (ov.get(okey) or {}).get('y1', p.get('y1'))
        for t in {p['title'], *(p.get('aka') or [])}:
            byname.setdefault(nz(t), []).append((p, okey, y))
    rep = {'trailer': [], 'opening': [], 'no_title': [], 'two_titles': [], 'kept_hand': []}
    for v in videos():
        name = (v.get('title') or '').strip()
        m = re.match(r'^(.*?)\s+-\s+(.*)$', name)
        if not m:
            continue
        head, kind = m.group(1), m.group(2)
        what = 'trailer' if 'טריילר' in kind else 'opening' if 'פתיח' in kind else None
        if not what:
            continue
        yr = re.search(r'\(([^)]*)\)\s*$', head)
        year = None
        if yr:
            ys = re.findall(r'(?:19|20)\d\d', yr.group(1))
            year = int(ys[-1]) if ys else None
            head = head[:yr.start()].strip()
        hits = byname.get(nz(head), [])
        if year:
            hits = [h for h in hits if h[2] == year] or hits
        if not hits:
            rep['no_title'].append(name); continue
        if len({h[1] for h in hits}) > 1:
            rep['two_titles'].append(name); continue
        p, okey, _ = hits[0]
        vid = str(v['id'])
        if what == 'trailer':
            if (ov.get(okey) or {}).get('trailer') or okey in lock:
                rep['kept_hand'].append(name); continue
            p['trailer'] = {'id': 'vimeo:' + vid, 'ch': 'אקודאב'}
            rep['trailer'].append(f'{name} -> {okey}')
        else:
            L = ops.setdefault(okey, [])
            if any(o.get('mp4') for o in L):  # the title already has its opening from our own storage (R2) - it replaced Vimeo's
                continue
            if any(str(o.get('vimeo', '')).endswith(vid) for o in L):
                continue
            L.append({'vimeo': vid, 'auto': 1})
            rep['opening'].append(f'{name} -> {okey}')
    json.dump(d, open('public/data.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    json.dump(ops, open('public/openings.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(json.dumps(rep, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
