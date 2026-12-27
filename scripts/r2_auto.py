#!/usr/bin/env python3
"""New videos in the R2 bucket go to their title's page (Elior 27.12).
"<title> - פתיח מדובב.mp4" = an opening, "<title> - שיר סיום מדובב.mp4" = an ending song.
"<title> (<year>) - …" picks one of several titles with the same name.
Reads the bucket with a read-only key (secrets R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY),
writes public/openings.json + a still per video in public/opthumbs. Never replaces anything already there."""
import json, os, re, sys, hashlib, subprocess, urllib.parse, unicodedata
import boto3
PUB = "https://pub-e74a67901205478f876316bd3eef42ea.r2.dev/"
BUCKET = os.environ.get("R2_BUCKET", "echodub")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def P(*a): return os.path.join(ROOT, *a)
def norm(s): return re.sub(r"\s+", " ", unicodedata.normalize("NFC", s).replace("׳", "'").replace("’", "'")).strip()

s3 = boto3.client("s3", endpoint_url=f"https://{os.environ['R2_ACCOUNT_ID']}.r2.cloudflarestorage.com",
                  aws_access_key_id=os.environ["R2_ACCESS_KEY_ID"], aws_secret_access_key=os.environ["R2_SECRET_ACCESS_KEY"], region_name="auto")
keys = []
for page in s3.get_paginator("list_objects_v2").paginate(Bucket=BUCKET):
    keys += [o["Key"] for o in page.get("Contents", [])]

d = json.load(open(P("public/data.json")))
ov = json.load(open(P("public/overrides.json")))
merged = set((ov.get("_tmerge") or {}).keys())
by = {}
for p in d["prods"]:
    k = p["title"] + "|" + str(p.get("y1") or "")
    for t in [p["title"]] + list(p.get("aka") or []):
        by.setdefault(norm(t), set()).add(k)
ops = json.load(open(P("public/openings.json")))
have = {e.get("mp4") for v in ops.values() for e in (v if isinstance(v, list) else [v])}
RX = re.compile(r"^(.+?)(?:\s*\((\d{4})\))?(?:\s*\(עונה (\d+)\))?(?:\s*\((\d{4})\))?\s*-\s*(פתיח|שיר סיום) מדובב\.mp4$", re.I)
out = {"opening": [], "ending": [], "no_title": [], "two_titles": [], "bad": []}
for key in keys:
    m = RX.match(norm(key.split("/")[-1]))
    if not m: continue
    url = PUB + urllib.parse.quote(key)
    if url in have: continue
    name, year, season, kind = m.group(1), m.group(2) or m.group(4), m.group(3), m.group(5)
    cands = sorted(by.get(norm(name), set()))
    if year: cands = [c for c in cands if c.endswith("|" + year)]
    if not cands: out["no_title"].append(key); continue
    if len(cands) > 1: out["two_titles"].append(key + " → " + ", ".join(cands)); continue
    t = cands[0]
    try:
        dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", url], timeout=120).strip())
        h = hashlib.md5(url.encode()).hexdigest()[:12]
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(dur * .3), "-i", url, "-frames:v", "1", "-vf", "scale=960:-2", "-q:v", "4", P("public/opthumbs", h + ".jpg")], check=True, timeout=180)
        w, hh = map(int, subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0:s=x", url], timeout=120).decode().strip().split("x")[:2])
    except Exception as e:
        out["bad"].append(f"{key}: {e}"); continue
    e = {"mp4": url, "poster": f"/opthumbs/{h}.jpg"}
    if hh > w: e["tall"] = True
    L = ops.get(t)
    L = (L if isinstance(L, list) else [L]) if L else []
    if season: e["s"] = int(season)
    if kind == "שיר סיום":
        e["t"] = "שיר סיום" + (f" - עונה {season}" if season else ""); e["end"] = 1; L.append(e); out["ending"].append(t + (f" (עונה {season})" if season else ""))
    else:
        L.insert(0, e); out["opening"].append(t + (f" (עונה {season})" if season else ""))
    # a title's own files come first, openings by season (no season = season 1), then ending songs, then anything else
    own = [x for x in L if str(x.get("mp4", "")).startswith(PUB)]
    if any(x.get("s") for x in own):
        for x in own:
            if not x.get("end") and not x.get("t"): x["t"] = "פתיח - עונה 1"
            if not x.get("end") and x.get("s"): x["t"] = f"פתיח - עונה {x['s']}"
    own.sort(key=lambda x: (1 if x.get("end") else 0, x.get("s") or 1))
    L = own + [x for x in L if x not in own]
    ops[t] = L; have.add(url)
if out["opening"] or out["ending"]:
    json.dump(ops, open(P("public/openings.json"), "w"), ensure_ascii=False, separators=(",", ":"))
json.dump(out, sys.stdout, ensure_ascii=False, indent=1); print()
