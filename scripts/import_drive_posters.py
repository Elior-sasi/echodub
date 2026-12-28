#!/usr/bin/env python3
"""Hebrew posters uploaded to the Drive folder "אקודאב - פוסטרים" replace the site's poster (Elior 26.12).

Usage: python3 scripts/import_drive_posters.py LIST.json
LIST.json is {"<drive file id>": {"name": "<file name>", "modifiedTime": "<RFC 3339>"}, ...}
(a plain {"<id>": "<name>"} also works; then files count as equally new).

Rules:
- only files named "<title> (<year>).<jpg|jpeg|png|webp>" or "<title> <year>.<ext>"; a name without a year is left alone
- matched to a title on the site by its name (or another name of it) and its year (the year shown on the site,
  hand edits included); two titles with that name and year = skipped and reported, never guessed
- several files for one title: the newest (modifiedTime) wins
- the picture is saved to public/posters/ and written as the title's "poster" in public/overrides.json,
  which the site reads live and which beats TMDB and every other source, also after the nightly rebuild
- a file already imported in the same version (data/drive-posters.json "seen": id -> modifiedTime) is skipped,
  so a replaced file (same name, newer) is taken again
Prints a short report. Run from the repo root."""
import json, re, sys, hashlib, urllib.request, ast
from io import BytesIO
from PIL import Image

STATE = 'data/drive-posters.json'
NAME = re.compile(r'^(.*\S)\s*(?:\((\d{4})\)|\s(\d{4}))\s*\.(?:jpe?g|png|webp)$', re.I)  # "<title> (2025).jpg" or "<title> 2025.jpg" (Elior 28.12)


def nz(s):
    return re.sub(r'[\W_]', '', (s or '').lower())


def same(im, path):
    try:
        a = im.convert('L').resize((16, 24)); b = Image.open(path).convert('L').resize((16, 24))
        return sum(abs(x - y) for x, y in zip(a.tobytes(), b.tobytes())) / (16 * 24) < 12
    except Exception:
        return False


def main():
    lst = json.load(open(sys.argv[1]))
    try:
        st = json.load(open(STATE))
    except FileNotFoundError:
        st = {'seen': {}}
    seen = st.setdefault('seen', {})
    d = json.load(open('public/data.json'))
    ov = json.load(open('public/overrides.json'))
    try:
        locked = json.load(open('public/manual-lock.json')).get('poster', {})
    except FileNotFoundError:
        locked = {}
    src = open('scripts/update.py', encoding='utf-8').read()
    m = re.search(r'^TITLE_SPELL\s*=\s*(\{.*?\})\s*$', src, re.S | re.M)
    spell = ast.literal_eval(m.group(1)) if m else {}

    # every title by each of its names; its year = the one the site shows (a hand edit of the year wins)
    byname = {}
    for p in d['prods']:
        okey = f"{p['title']}|{p.get('y1') or ''}"
        y = (ov.get(okey) or {}).get('y1', p.get('y1'))
        for t in {p['title'], *(p.get('aka') or []), *[o for o, n in spell.items() if n == p['title']]}:
            byname.setdefault(nz(t), []).append((okey, y))

    # newest file per (name, year)
    best = {}
    for fid, v in lst.items():
        fn, mt = (v.get('name', ''), v.get('modifiedTime', '')) if isinstance(v, dict) else (v, '')
        if isinstance(v, dict) and v.get('okey'):  # matched to a title by hand (an older file named without a year)
            key = ('=' + v['okey'], 0)
        else:
            mm = NAME.match(fn.strip())
            if not mm:
                continue  # no "(year)": not part of the rule
            key = (nz(mm.group(1)), int(mm.group(2) or mm.group(3)))
        if key not in best or mt > best[key][2]:
            best[key] = (fid, fn, mt)

    added, nomatch, twice, bad = [], [], [], []
    kept = 0
    skipped = []
    for (n, y), (fid, fn, mt) in sorted(best.items(), key=lambda x: x[1][1]):
        if seen.get(fid) == (mt or True):
            continue
        hits = {n[1:]} if n.startswith('=') else {k for k, yy in byname.get(n, []) if yy == y}
        if not hits:
            nomatch.append(fn); continue
        if len(hits) > 1:
            twice.append(f'{fn} -> {" / ".join(sorted(hits))}'); continue
        okey = hits.pop()
        if okey in locked:  # uploaded by hand in the admin page: never replaced automatically
            skipped.append(f'{fn} -> {okey} (נעול ידנית)')
            seen[fid] = mt or True; continue
        try:
            raw = urllib.request.urlopen(urllib.request.Request(
                f'https://drive.usercontent.google.com/download?id={fid}&export=download',
                headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read()
            im = Image.open(BytesIO(raw)).convert('RGB')
        except Exception:
            bad.append(fn); continue
        if im.height < im.width:  # a title card or banner, not a portrait poster
            bad.append(fn + ' (לא לאורך)'); continue
        im.thumbnail((600, 900))
        # already showing this same picture (imported by hand before): keep it, nothing to change
        old = re.sub(r'\?.*$', '', (ov.get(okey) or {}).get('poster') or '').lstrip('/')
        if old and same(im, 'public/' + old):
            seen[fid] = mt or True; kept += 1; continue
        h = hashlib.md5(fid.encode()).hexdigest()[:12]
        im.save(f'public/posters/{h}.jpg', quality=86)
        ver = re.sub(r'\D', '', mt)[:12] or '1'
        ov.setdefault(okey, {})['poster'] = f'/posters/{h}.jpg?v={ver}'
        ov[okey].pop('noposter', None)
        seen[fid] = mt or True
        added.append(f'{fn} -> {okey}')

    json.dump(ov, open('public/overrides.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    json.dump(st, open(STATE, 'w'), ensure_ascii=False, indent=1)
    print(json.dumps({'kept_same': kept, 'added': added, 'no_title': nomatch, 'two_titles': twice, 'bad': bad, 'locked': skipped}, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
