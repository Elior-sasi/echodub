#!/usr/bin/env python3
"""Voice-actor photos from the Drive folder "אקודאב - תמונות" (Elior 26.12).

Usage: python3 scripts/import_drive_photos.py LIST.json
LIST.json is {"<drive file id>": {"name": "<file name>", "modifiedTime": "<RFC 3339>"}, ...}

Rules:
- a file named exactly as a person on the site ("דן שצברג.jpg") becomes that person's photo
- several files with one name: the newest (modifiedTime) wins
- a photo uploaded by hand in the admin page (public/manual-lock.json "photo") is never replaced: skipped and reported
- a name that is not a person on the site is reported, not guessed
- the picture is cropped to a square (from the top, where the face usually is), 400px, saved to public/photos/
  and written to public/photos.json, which the site reads live
Prints a short report. Run from the repo root."""
import json, re, sys, hashlib, urllib.request
from io import BytesIO
from PIL import Image, ImageOps

STATE = 'data/drive-photos.json'


def main():
    lst = json.load(open(sys.argv[1]))
    try:
        st = json.load(open(STATE))
    except FileNotFoundError:
        st = {'seen': {}}
    seen = st.setdefault('seen', {})
    d = json.load(open('public/data.json'))
    ov = json.load(open('public/overrides.json'))
    names = set(d['names'])
    merge = ov.get('_people', {})  # an old spelling of a name points to the person's current one
    photos = json.load(open('public/photos.json'))
    try:
        locked = json.load(open('public/manual-lock.json')).get('photo', {})
    except FileNotFoundError:
        locked = {}

    best = {}
    for fid, v in lst.items():
        fn, mt = (v.get('name', ''), v.get('modifiedTime', '')) if isinstance(v, dict) else (v, '')
        m = re.match(r'^(.*\S)\s*\.(?:jpe?g|png|webp)$', fn.strip(), re.I)
        if not m:
            continue
        n = re.sub(r'\s+', ' ', m.group(1)).strip()
        n = merge.get(n, n)
        if n not in best or mt > best[n][2]:
            best[n] = (fid, fn, mt)

    added, nomatch, locked_hit, bad = [], [], [], []
    for n, (fid, fn, mt) in sorted(best.items()):
        if seen.get(fid) == (mt or True):
            continue
        if n not in names:
            nomatch.append(fn); continue
        if n in locked:
            locked_hit.append(fn); seen[fid] = mt or True; continue
        try:
            raw = urllib.request.urlopen(urllib.request.Request(
                f'https://drive.usercontent.google.com/download?id={fid}&export=download',
                headers={'User-Agent': 'Mozilla/5.0'}), timeout=60).read()
            im = ImageOps.exif_transpose(Image.open(BytesIO(raw))).convert('RGB')
        except Exception:
            bad.append(fn); continue
        w, h = im.size
        s = min(w, h)
        top = 0 if h > w else 0
        left = (w - s) // 2
        if h > w:
            top = min(int(h * 0.08), h - s)  # a portrait: keep the head, drop the legs
        im = im.crop((left, top, left + s, top + s)).resize((400, 400), Image.LANCZOS)
        hsh = hashlib.md5(fid.encode()).hexdigest()[:12]
        im.save(f'public/photos/{hsh}.jpg', quality=86)
        photos[n] = f'photos/{hsh}.jpg?v={re.sub(r"[^0-9]", "", mt)[:12] or "1"}'
        seen[fid] = mt or True
        added.append(fn)

    json.dump(photos, open('public/photos.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    json.dump(st, open(STATE, 'w'), ensure_ascii=False, indent=1)
    print(json.dumps({'added': added, 'no_person': nomatch, 'locked': locked_hit, 'bad': bad}, ensure_ascii=False, indent=1))


if __name__ == '__main__':
    main()
