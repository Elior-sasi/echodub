#!/usr/bin/env python3
"""Import new character pictures that Muse uploads to the Drive folder "אקודאב - דמויות".

Usage: python3 scripts/import_drive_chars.py LIST.json
LIST.json is {"<drive file id>": "<file name>", ...} for the folder's files (from a Drive listing).
File names are "<title> - <character>.jpg"; a title may itself contain " - ".
Files already imported (data/drive-charimgs.json "seen") are skipped. New ones are downloaded,
matched to a title and a credited role, resized to 400px and added to public/charauto.json.
Prints a short report. Run from the repo root."""
import json, re, sys, os, hashlib, urllib.request
from PIL import Image
from io import BytesIO

RAW = 'https://raw.githubusercontent.com/Elior-sasi/echodub/main/public/'
STATE = 'data/drive-charimgs.json'

def nz(s): return re.sub(r'[\W_]', '', s.lower())

def main():
    lst = json.load(open(sys.argv[1]))
    st = json.load(open(STATE))
    seen = st['seen']; seen_names = set(seen.values())
    d = json.load(open('public/data.json')); N = d['names']; K = d['kinds']
    ov = json.load(open('public/overrides.json')); ca = json.load(open('public/charauto.json'))
    byt = {}
    for p in d['prods']:
        for t in [p['title']] + (p.get('aka') or []):
            byt.setdefault(nz(t), []).append(p)
    def roles(p):
        k = f"{p['title']}|{p.get('y1') or ''}"
        rs = [c[2] for c in p['cr'] if len(c) > 2 and c[2]]
        rs += [a[2] for a in (ov.get(k, {}).get('add') or []) if len(a) > 2 and a[2]]
        out = set()
        for r in rs:
            for x in re.split(r'\s*/\s*|,', r):
                if nz(x): out.add(nz(x))
        return k, out
    added, notitle, guessed, bad = [], [], [], []
    for fid, fn in lst.items():
        if fid in seen or fn in seen_names or '|' in fn:
            continue
        b = re.sub(r'\.\w+$', '', fn); parts = b.split(' - '); cands = []; ch = ''
        for j in range(len(parts) - 1, 0, -1):
            t = ' - '.join(parts[:j]); ch = ' - '.join(parts[j:])
            cands = byt.get(nz(t), [])
            if cands: break
        if not cands:
            notitle.append(fn); continue
        best = None; c0 = nz(ch.split(' - ')[0]); c = nz(ch)
        for p in cands:
            k, rs = roles(p)
            hit = next((r for r in rs if r in (c, c0)), None) or next((r for r in rs if c0 and (r.startswith(c0) or c0.startswith(r)) and min(len(r), len(c0)) >= 3), None)
            if hit: best = (k, hit); break
        if not best:
            p = max(cands, key=lambda p: len(p['cr'])); best = (f"{p['title']}|{p.get('y1') or ''}", c0); guessed.append(fn)
        k, key = best
        try:
            raw = urllib.request.urlopen(urllib.request.Request(f'https://drive.usercontent.google.com/download?id={fid}&export=download', headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read()
            im = Image.open(BytesIO(raw)).convert('RGB')
        except Exception:
            bad.append(fn); continue
        im.thumbnail((400, 400))
        out = f'charimgs/{hashlib.md5(fid.encode()).hexdigest()[:12]}.jpg'
        im.save('public/' + out, quality=85)
        ca.setdefault(k, {})[key] = RAW + out
        seen[fid] = fn; added.append(fn)
    json.dump(ca, open('public/charauto.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    json.dump(st, open(STATE, 'w'), ensure_ascii=False)
    print(json.dumps({'added': len(added), 'no_title': notitle, 'character_guessed': guessed, 'download_failed': bad}, ensure_ascii=False, indent=1))

if __name__ == '__main__':
    main()
