#!/usr/bin/env python3
"""The report written with every build (Elior 26.12): a report only, nothing is changed.

Usage: python3 scripts/build_report.py [--chars LIST.json] [--posters LIST.json] [--photos LIST.json]
The Drive lists ({id: name} or {id: {"name": ...}}) are given by the twice-daily Drive task; their gaps are kept in
data/drive-gaps.json, so the nightly build (which can't see Drive) still reports the last ones found.
Writes public/build-report.json:
- gaps: pictures that are in Drive under an exact name but don't show on the site (file, title, what the site shows)
- dups: titles that look doubled - same original name + same year + shared voices (for approval, never merged here)
- combined: character labels written as "א / ב / ג", grouped by title, for a decision on splitting them"""
import json, re, sys, time, collections

RAW = 'https://raw.githubusercontent.com/Elior-sasi/echodub/main/public/'


def nz(s):
    return re.sub(r'[\W_]', '', (s or '').lower())


def arg(name):
    if name in sys.argv:
        L = json.load(open(sys.argv[sys.argv.index(name) + 1]))
        return {k: (v['name'] if isinstance(v, dict) else v) for k, v in L.items()}
    return None


def main():
    d = json.load(open('public/data.json')); N = d['names']; K = d['kinds']
    ov = json.load(open('public/overrides.json'))
    prods = []
    for p in d['prods']:
        okey = f"{p['title']}|{p.get('y1') or ''}"
        cr = [(N[c[0]], K[c[1]], c[2] if len(c) > 2 else '') for c in p['cr']]
        o = ov.get(okey) or {}
        cr += [tuple(a[:3]) for a in o.get('add') or [] if len(a) >= 3]
        prods.append((p, okey, cr))
    byname = collections.defaultdict(list)
    for p, okey, cr in prods:
        for t in {p['title'], *(p.get('aka') or [])}:
            byname[nz(t)].append((p, okey, cr))

    try:
        gaps = json.load(open('data/drive-gaps.json'))
    except FileNotFoundError:
        gaps = {}
    chars, posters, photos = arg('--chars'), arg('--posters'), arg('--photos')
    if chars is not None:
        ca = json.load(open('public/charauto.json')); cm = {nz(k): v for k, v in json.load(open('public/charimgs.json')).items()}
        out = []
        for fid, fn in chars.items():
            b = re.sub(r'\.\w+$', '', fn); parts = b.split(' - ')
            for j in range(len(parts) - 1, 0, -1):
                t, ch = ' - '.join(parts[:j]), ' - '.join(parts[j:])
                if byname.get(nz(t)):
                    break
            else:
                out.append({'file': fn, 'title': '', 'shows': 'אין כותר בשם הזה'}); continue
            c = nz(ch.split(' - ')[0]); full = nz(ch)
            shown = None
            for p, okey, cr in byname[nz(t)]:
                pics = ca.get(okey, {})
                if any(k in (c, full) for k in pics) or c in cm or full in cm:
                    shown = 'ok'; break
            if not shown:
                okey = byname[nz(t)][0][1]
                roles = [r for _, _, r in byname[nz(t)][0][2] if r and (c in nz(r) or nz(r) in full)]
                out.append({'file': fn, 'title': okey, 'shows': 'אין תמונה לדמות' + (f' (תפקיד באתר: {roles[0]})' if roles else ' (הדמות לא נמצאה בקרדיטים)')})
        gaps['chars'] = out
    if posters is not None:
        out = []
        for fid, fn in posters.items():
            m = re.match(r'^(.*\S)\s*\((\d{4})\)\s*\.\w+$', fn.strip())
            if not m:
                continue
            hits = [x for x in byname.get(nz(m.group(1)), []) if (ov.get(x[1]) or {}).get('y1', x[0].get('y1')) == int(m.group(2))]
            if not hits:
                out.append({'file': fn, 'title': '', 'shows': 'אין כותר בשם ובשנה האלה'}); continue
            if not (ov.get(hits[0][1]) or {}).get('poster'):
                out.append({'file': fn, 'title': hits[0][1], 'shows': 'פוסטר ממקור אחר'})
        gaps['posters'] = out
    if photos is not None:
        ph = json.load(open('public/photos.json')); names = set(N)
        out = []
        for fid, fn in photos.items():
            n = re.sub(r'\.\w+$', '', fn).strip()
            if n not in ph:
                out.append({'file': fn, 'title': n, 'shows': 'אין תמונה' if n in names else 'אין מדבב בשם הזה'})
        gaps['photos'] = out
    if chars is not None or posters is not None or photos is not None:
        gaps['at'] = time.strftime('%Y-%m-%d %H:%M')
        json.dump(gaps, open('data/drive-gaps.json', 'w'), ensure_ascii=False, indent=1)

    # doubled titles: same original name and year, and at least two voices in common
    dups = []
    by = collections.defaultdict(list)
    merged = set((ov.get('_tmerge') or {}).keys())
    try:  # the site's own addresses, to leave out titles already merged by hand
        import subprocess
        slug = json.loads(subprocess.run(['node', '-e', 'const fs=require("fs"),{buildSlugs}=require("./public/slug.js");const d=JSON.parse(fs.readFileSync("public/data.json"));buildSlugs(d.prods);console.log(JSON.stringify(Object.fromEntries(d.prods.map(p=>[p.title+"|"+(p.y1||""),p.slug]))))'], capture_output=True, text=True, timeout=60).stdout)
    except Exception:
        slug = {}
    for p, okey, cr in prods:
        if p.get('orig') and p.get('y1') and len(cr) >= 2 and slug.get(okey) not in merged:
            by[(nz(p['orig']), p['y1'])].append((p, okey, cr))
    for (o, y), L in by.items():
        for i in range(len(L)):
            for j in range(i + 1, len(L)):
                a, b = L[i], L[j]
                common = {c[0] for c in a[2] if c[1] == 'cast'} & {c[0] for c in b[2] if c[1] == 'cast'}
                if len(common) >= 2:
                    dups.append({'a': a[1], 'a_id': a[0].get('id'), 'b': b[1], 'b_id': b[0].get('id'), 'orig': a[0]['orig'], 'shared': len(common)})

    # combined labels: "א / ב / ג"
    combined = []
    for p, okey, cr in prods:
        L = sorted({r for _, k, r in cr if k in ('cast', 'guest') and r.count('/') >= 2})
        if L:
            combined.append({'title': okey, 'labels': L})
    combined.sort(key=lambda x: -len(x['labels']))

    rep = {'built': time.strftime('%Y-%m-%d %H:%M'), 'gaps': gaps, 'dups': dups,
           'combined': {'titles': len(combined), 'labels': sum(len(x['labels']) for x in combined), 'list': combined}}
    json.dump(rep, open('public/build-report.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    g = {k: len(v) for k, v in gaps.items() if isinstance(v, list)}
    print(json.dumps({'gaps': g, 'dups': len(dups), 'combined_titles': len(combined)}, ensure_ascii=False))


if __name__ == '__main__':
    main()
