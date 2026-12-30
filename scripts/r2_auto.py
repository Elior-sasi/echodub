#!/usr/bin/env python3
"""New videos in the R2 bucket go to their title's page (Elior 27.12).
"<title> - פתיח מדובב.mp4" = an opening, "<title> - שיר סיום מדובב.mp4" = an ending song.
"<title> - טריילר מדובב.mp4" = a dubbed trailer (tr:1, shown as the title's trailer, Elior 28.12).
"<title> (<year>) - …" picks one of several titles with the same name.
Reads the bucket with a read-only key (secrets R2_ACCOUNT_ID / R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY),
writes public/openings.json + a still per video in public/opthumbs. Never replaces anything already there."""
import json, os, re, sys, hashlib, subprocess, urllib.parse, unicodedata
import boto3
PUB = "https://pub-e74a67901205478f876316bd3eef42ea.r2.dev/"
BUCKET = os.environ.get("R2_BUCKET", "echodub")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
def P(*a): return os.path.join(ROOT, *a)
def tk(s): return re.sub(r"[?!.:]+", "", norm(s)).strip()  # a file name may leave out the title's "?" (לאן נעלמה כרמן סן דיאגו?)
def norm(s): return re.sub(r"\s+", " ", unicodedata.normalize("NFC", s).replace("׳", "'").replace("’", "'")).strip()

s3 = boto3.client("s3", endpoint_url=f"https://{os.environ['R2_ACCOUNT_ID']}.r2.cloudflarestorage.com",
                  aws_access_key_id=os.environ["R2_ACCESS_KEY_ID"], aws_secret_access_key=os.environ["R2_SECRET_ACCESS_KEY"], region_name="auto")
keys = []
for page in s3.get_paginator("list_objects_v2").paginate(Bucket=BUCKET):
    keys += [o["Key"] for o in page.get("Contents", [])]

d = json.load(open(P("public/data.json")))
ov = json.load(open(P("public/overrides.json")))
merged = set((ov.get("_tmerge") or {}).keys()) | set((ov.get("_tparts") or {}).keys())
by = {}
for p in d["prods"]:
    k = p["title"] + "|" + str(p.get("y1") or "")
    for t in [p["title"]] + list(p.get("aka") or []):
        by.setdefault(tk(t), set()).add(k)
ops = json.load(open(P("public/openings.json")))
# a video deleted or renamed in the bucket leaves the site too (Elior 28.12): only files really in the bucket stay
live = {PUB + urllib.parse.quote(k) for k in keys}
gone_files = []
if keys:  # an empty listing is a read problem, not an empty bucket - nothing is removed then
    for t in list(ops):
        L = ops[t] if isinstance(ops[t], list) else [ops[t]]
        keep = [x for x in L if not (str(x.get("mp4", "")).startswith(PUB) and x["mp4"] not in live)]
        for x in L:
            if x not in keep:
                gone_files.append(t + ": " + urllib.parse.unquote(x["mp4"][len(PUB):]))
                th = str(x.get("poster") or "")
                if th.startswith("/opthumbs/") and os.path.exists(P("public" + th.split("?")[0])): os.remove(P("public" + th.split("?")[0]))
        if len(keep) != len(L):
            if keep: ops[t] = keep
            else: del ops[t]
have = {e.get("mp4") for v in ops.values() for e in (v if isinstance(v, list) else [v])}
have |= {str(v.get("trailer")) for v in ov.values() if isinstance(v, dict) and v.get("trailer")}  # trailers already set by hand (הארי פוטר)

ORD = {"ראשון": 1, "שני": 2, "שלישי": 3, "רביעי": 4, "חמישי": 5, "שישי": 6}
def embed_id(e):
    """which opening / ending a YouTube / Facebook item is, from its label: (end, season, number); None parts = not said"""
    t = str(e.get("t") or "")
    end = 1 if ("סיום" in t or e.get("end")) else 0
    m = re.search(r"עונה\s*(\d+)", t)
    season = int(m.group(1)) if m else e.get("s")
    t2 = re.sub(r"עונה\s*\d+", "", t)
    num = next((v for w, v in ORD.items() if w in t2), None)
    if num is None:
        m = re.search(r"(\d+)", t2)
        num = int(m.group(1)) if m else e.get("n")
    return end, season, num
def drop_dup_embeds(ops):
    """a YouTube / Facebook item whose opening is now on R2 too is hidden ("dup": the R2 url), not deleted (Elior 28.12):
    if that R2 file later leaves the bucket, the embed shows again by itself. An embed of another opening stays shown."""
    gone = []
    for k, v in ops.items():
        L = v if isinstance(v, list) else [v]
        r2 = [x for x in L if str(x.get("mp4", "")).startswith(PUB) and not x.get("tr")]
        urls = {x["mp4"] for x in r2}
        em = [x for x in L if x.get("yt") or x.get("fb")]
        for x in em:
            if x.get("dup") and x["dup"] not in urls:
                x.pop("dup"); gone.append(f"{k}: shown again - {x.get('t') or 'embed'}")  # its R2 copy is gone
        if not r2: continue
        for x in em:
            if x.get("dup"): continue
            end, season, num = embed_id(x)
            same = [y for y in r2 if bool(y.get("end")) == bool(end)]
            kin = [y for y in em if bool(embed_id(y)[0]) == bool(end)]
            if season is not None:
                hit = [y for y in same if (y.get("s") or None) == season and (num is None or (y.get("n") or 1) == num)]
            elif num is not None:
                hit = [y for y in same if not y.get("s") and (y.get("n") or 1) == num]
            else:
                hit = same if len(kin) == 1 and len(same) == 1 and not same[0].get("s") else []
            if len(hit) == 1:
                x["dup"] = hit[0]["mp4"]
                gone.append(f"{k}: hidden - {x.get('t') or ('yt ' + x['yt'] if x.get('yt') else 'fb')}")
    return gone
def relabel(L):
    # this title's own files: openings by season and number, then ending songs; labels made here unless set by hand
    own = [x for x in L if str(x.get("mp4", "")).startswith(PUB) and not x.get("tr")]
    AUTO = re.compile(r"^(פתיח|שיר סיום)( - עונה \d+)?( \d+| \(\d+\))?$")
    seasons = any(x.get("s") for x in own)
    for x in own:
        if x.get("t") and not AUTO.match(x["t"]): continue
        base = "שיר סיום" if x.get("end") else "פתיח"
        many = sum(1 for y in own if bool(y.get("end")) == bool(x.get("end")) and (not seasons or (y.get("s") or 1) == (x.get("s") or 1))) > 1
        if seasons:
            x["t"] = f"{base} - עונה {x.get('s') or 1}" + (f" ({x.get('n') or 1})" if many else "")
        elif many:
            x["t"] = f"{base} {x.get('n') or 1}"
        elif x.get("end"):
            x["t"] = base
        else:
            x.pop("t", None)
    own.sort(key=lambda x: (1 if x.get("end") else 0, x.get("s") or 1, x.get("n") or 1))
    return own + [x for x in L if x not in own]

RX = re.compile(r"^(.+?)(?:\s*\((\d{4})\))?(?:\s*\(עונה (\d+)\))?(?:\s*\((\d{4})\))?\s*-\s*(פתיח|שיר סיום|טריילר) מדובב(?:\s+(\d+))?\.mp4$", re.I)
out = {"opening": [], "ending": [], "trailer": [], "embed_removed": [], "file_gone": [], "no_title": [], "two_titles": [], "bad": []}
for key in keys:
    m = RX.match(norm(key.split("/")[-1]))
    if not m: continue
    url = PUB + urllib.parse.quote(key)
    if url in have: continue
    name, year, season, kind, num = m.group(1), m.group(2) or m.group(4), m.group(3), m.group(5), m.group(6)
    cands = sorted(by.get(tk(name), set()))
    if year: cands = [c for c in cands if c.endswith("|" + year)]
    if not cands: out["no_title"].append(key); continue
    if len(cands) > 1: out["two_titles"].append(key + " → " + ", ".join(cands)); continue
    t = cands[0]
    try:
        # read through a signed link: the public r2.dev address may be switched off (Elior 31.12 - videos play only on the site)
        src = s3.generate_presigned_url("get_object", Params={"Bucket": BUCKET, "Key": key}, ExpiresIn=900)
        dur = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", src], timeout=120).strip())
        h = hashlib.md5(url.encode()).hexdigest()[:12]
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-ss", str(dur * .3), "-i", src, "-frames:v", "1", "-vf", "scale=960:-2", "-q:v", "4", P("public/opthumbs", h + ".jpg")], check=True, timeout=180)
        w, hh = map(int, subprocess.check_output(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0:s=x", src], timeout=120).decode().strip().split("x")[:2])
    except Exception as e:
        out["bad"].append(f"{key}: {e}"); continue
    e = {"mp4": url, "poster": f"/opthumbs/{h}.jpg"}
    if hh > w: e["tall"] = True
    L = ops.get(t)
    L = (L if isinstance(L, list) else [L]) if L else []
    if season: e["s"] = int(season)
    if num and int(num) > 1: e["n"] = int(num)
    tag = (f" (עונה {season})" if season else "") + (f" {num}" if num else "")
    if kind == "טריילר":
        if any(x.get("tr") for x in L): out["bad"].append(f"{key}: כבר יש טריילר לכותר"); continue
        e["tr"] = 1; L.append(e); ops[t] = L; have.add(url); out["trailer"].append(t); continue
    if kind == "שיר סיום":
        e["end"] = 1; L.append(e); out["ending"].append(t + tag)
    else:
        L.insert(0, e); out["opening"].append(t + tag)
    L = relabel(L)
    ops[t] = L; have.add(url)
out["embed_removed"] = drop_dup_embeds(ops)
for t in ops:  # labels follow what is there now (a file renamed or removed changes the count)
    L0 = ops[t] if isinstance(ops[t], list) else [ops[t]]
    if any(str(x.get("mp4", "")).startswith(PUB) for x in L0):
        L1 = relabel(json.loads(json.dumps(L0)))
        if json.dumps(L1, ensure_ascii=False) != json.dumps(L0, ensure_ascii=False): ops[t] = L1; out.setdefault("relabeled", []).append(t)
out["file_gone"] = gone_files
if out["opening"] or out["ending"] or out["trailer"] or out["embed_removed"] or gone_files or out.get("relabeled"):
    json.dump(ops, open(P("public/openings.json"), "w"), ensure_ascii=False, separators=(",", ":"))
json.dump(out, sys.stdout, ensure_ascii=False, indent=1); print()
