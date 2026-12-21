"""Test only: how many Hebrew dub credits MyAnimeList (through Jikan) and Anime News Network hold that the site lacks.
Writes nothing to the site; prints a summary and examples."""
import json, re, sys, time, urllib.request, urllib.parse, collections, importlib.util, os
spec = importlib.util.spec_from_file_location('u', os.path.join(os.path.dirname(__file__), 'update.py'))
u = importlib.util.module_from_spec(spec); spec.loader.exec_module(u)
UA = 'echodub-probe/1.0 (+https://www.echodub.org)'
def get(url):
    for i in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=30) as r:
                return r.read().decode('utf-8', 'ignore')
        except Exception as e:
            err = e; time.sleep(2 + 3 * i)
    raise err
d = json.load(open('public/data.json')); N = d['names']; K = d['kinds']
prods = [p for p in d['prods'] if p.get('cr')]
anime = [p for p in prods if re.search(r'[\u3040-\u30ff\u4e00-\u9fff]', p.get('orig') or '') or 'אנימה' in (p.get('genres') or [])]
print('anime titles on the site:', len(anime))
cnt = collections.Counter(N[c[0]] for p in prods for c in p['cr'])
pool = [(n, u._he_sk(n)) for n in cnt if re.search('[\u0590-\u05FF]', n)]; skel = dict(pool)
def he_name(en):
    return u.sound_match(en, pool, cnt, skel)
res = {'mal': [], 'ann': []}
# ---- MyAnimeList through Jikan: anime -> characters -> voice actors in Hebrew
for p in anime[:120]:
    q = re.sub(r'\s*\((?:19|20)\d\d\)\s*$', '', p.get('orig') or p['title'])
    try:
        js = json.loads(get('https://api.jikan.moe/v4/anime?' + urllib.parse.urlencode({'q': q, 'limit': 3}))); time.sleep(0.6)
        hit = next((a for a in js.get('data', []) if q in [a.get('title_japanese'), a.get('title'), a.get('title_english')]), None) or (js.get('data') or [None])[0]
        if not hit: continue
        ch = json.loads(get(f"https://api.jikan.moe/v4/anime/{hit['mal_id']}/characters")); time.sleep(0.6)
    except Exception as e:
        print('jikan error', p['title'], e); continue
    have = {N[c[0]] for c in p['cr']}
    for c in ch.get('data', []):
        for va in c.get('voice_actors', []):
            if va.get('language') == 'Hebrew':
                en = va['person']['name']; en = ' '.join(reversed(en.split(', '))) if ', ' in en else en
                h = he_name(en)
                res['mal'].append({'title': p['title'], 'en': en, 'he': h, 'char': c['character']['name'], 'new': (h or en) not in have})
# ---- Anime News Network: search by title, Hebrew cast
for p in anime[:120]:
    q = re.sub(r'\s*\((?:19|20)\d\d\)\s*$', '', p.get('orig') or p['title'])
    try:
        x = get('https://cdn.animenewsnetwork.com/encyclopedia/nodelay.api.xml?' + urllib.parse.urlencode({'title': '~' + q})); time.sleep(1.1)
    except Exception as e:
        print('ann error', p['title'], e); continue
    have = {N[c[0]] for c in p['cr']}
    for m in re.finditer(r'<cast[^>]*lang="(?:HE|he)"[^>]*>\s*<role>(.*?)</role>\s*<person[^>]*>(.*?)</person>', x, re.S):
        en = m.group(2).strip(); h = he_name(en)
        res['ann'].append({'title': p['title'], 'en': en, 'he': h, 'char': m.group(1).strip(), 'new': (h or en) not in have})
for k, L in res.items():
    new = [r for r in L if r['new']]
    print(f'== {k}: hebrew credits found {len(L)}, titles {len({r["title"] for r in L})}, not on the site {len(new)}, of them with a known hebrew name {sum(1 for r in new if r["he"])}')
    for r in new[:25]: print('  ', r)
json.dump(res, open('probe-anime.json', 'w'), ensure_ascii=False, indent=1)
