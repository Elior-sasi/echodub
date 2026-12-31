"""Nightly update for Echodub.

Reads the archived base data (data/base.json), pulls fresh dubbing credits from live
sources and writes the merged result to public/data.json.

Sources (each optional; a failing source never breaks the others):
  dubdb     - the community dubbing wiki (Hebrew-language dubs category, MediaWiki API)
  edb       - EDB title cast pages, "דיבוב עברי" section
  movieland - Movieland movie pages marked "(מדובב)", Hebrew cast line
  seret     - Seret.co.il movie pages of dubbed versions
  wiki      - Hebrew Wikipedia articles with a "מדבבים" section
  hotcinema - Hot Cinema dubbed movie pages (title, year, premiere only)
  unitedking - United King's film pages (its own and Filmhouse's films): Hebrew poster, release date, trailer
  cartoons  - cartoons.co.il (עולם המצוירים) series pages, "מדובבים" cards

Run: python scripts/update.py [--only dubdb,edb] [--limit N]
"""
import json, re, os, sys, time, html, urllib.parse, urllib.request, urllib.error, argparse, datetime, hashlib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'data', 'cache')
os.makedirs(CACHE, exist_ok=True)
UA = 'Mozilla/5.0 (compatible; EchodubBot/1.0; +https://github.com/Elior-sasi/echodub)'
LOG = []
KNOWN = set()


def role_tidy(r):
    # wiki template leftovers like "הקלטה / אולפני זזה}})}}" or "1-8}} / 9}}"
    r = re.sub(r'[{}]+', '', r)
    parts = []
    for x in r.split(' / '):
        x = x.strip()
        while x.endswith(')') and x.count(')') > x.count('('):
            x = x[:-1].rstrip()
        x = x.strip('"').strip()
        if re.fullmatch(r'\d+', x):
            x = 'עונה ' + x
        elif re.fullmatch(r'\d+-\d+', x):
            x = 'עונות ' + x
        if x:
            parts.append(x)
    return ' / '.join(parts)

def log(*a):
    s = ' '.join(str(x) for x in a)
    print(s, flush=True)
    LOG.append(s)

def get(url, enc=None, tries=3, delay=1.0):
    for i in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Language': 'he,en;q=0.8'})
            with urllib.request.urlopen(req, timeout=40) as r:
                raw = r.read()
            time.sleep(delay)
            if enc is None:
                m = re.search(rb'charset=["\']?([\w-]+)', raw[:3000], re.I)
                enc = m.group(1).decode() if m else 'utf-8'
                if enc.lower() in ('iso-8859-8', 'iso-8859-8-i'):
                    enc = 'windows-1255'
            return raw.decode(enc, 'ignore')
        except Exception as e:
            if i == tries - 1:
                raise
            time.sleep(3 * (i + 1))

def norm(s):
    s = html.unescape(str(s or '')).replace('׳', "'").replace('״', '"').replace('־', '-').replace('–', '-')
    return re.sub(r'\s+', ' ', s).strip()

def tkey(s):
    return re.sub(r'[^\w]', '', norm(s)).lower()

def text(h):
    return norm(re.sub(r'<[^>]+>', ' ', h))

def load_cache(name):
    p = os.path.join(CACHE, name + '.json')
    return json.load(open(p, encoding='utf-8')) if os.path.exists(p) else {}

def save_cache(name, d):
    json.dump(d, open(os.path.join(CACHE, name + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)

# ---------------------------------------------------------------- dubdb
DUBDB = 'https://dubdb.fandom.com/api.php'

def wt_clean(s):
    s = re.sub(r'\{\{note\|[^{}]*\}\}', '', s)
    s = re.sub(r'<ref[^>]*>.*?</ref>|<ref[^>]*/>', '', s, flags=re.S)
    s = re.sub(r'\{\{\s*native name\s*\|(?:\s*page\s*=[^|}]*\|)?[^|}]*\|\s*he\s*\|\s*([^|}]*?)\s*\}\}', r'\1', s, flags=re.I)  # {{Native name|...}} too
    s = re.sub(r'\{\{rtl\|([^{}]*)\}\}', r'\1', s)
    s = re.sub(r'\[\[(?:[^|\]]*\|)?([^\]]*)\]\]', r'\1', s)
    s = re.sub(r"'''?|<br\s*/?>|\{\{[^{}]*\}\}", ' ', s)
    s = re.sub(r'<[^>]+>', ' ', s)
    return norm(s)

def split_templates(w, name):
    """Yield the inner text of each {{name|...}} (balanced braces)."""
    # a template's first letter is not case sensitive ({{infobox media}} = {{Infobox media}}), and spaces may follow {{
    pat = re.compile(r'\{\{\s*[' + name[0].upper() + name[0].lower() + ']' + re.escape(name[1:]).replace('\\ ', '[ _]'))
    i = 0
    while True:
        m = pat.search(w, i)
        if not m:
            return
        i, body = m.start(), m.end()
        depth, j = 0, i
        while j < len(w):
            if w.startswith('{{', j):
                depth += 1; j += 2; continue
            if w.startswith('}}', j):
                depth -= 1; j += 2
                if depth == 0:
                    break
                continue
            j += 1
        yield w[body:j - 2]
        i = j

def split_params(body):
    parts, depth, cur = [], 0, ''
    k = 0
    while k < len(body):
        if body.startswith('{{', k) or body.startswith('[[', k):
            depth += 1; cur += body[k:k + 2]; k += 2; continue
        if body.startswith('}}', k) or body.startswith(']]', k):
            depth -= 1; cur += body[k:k + 2]; k += 2; continue
        if body[k] == '|' and depth == 0:
            parts.append(cur); cur = ''; k += 1; continue
        cur += body[k]; k += 1
    parts.append(cur)
    return parts

CREW_MAP = [('additional voice', 'guest'), ('music', 'music'), ('lyric', 'music'), ('sing', 'music'), ('direct', 'director'),
            ('mix', 'other'), ('translat', 'other'), ('assist', 'other'), ('studio manag', 'other'),
            ('production', 'producer'), ('producer', 'producer'), ('produced', 'producer'), ('manag', 'producer')]
# English job titles from the community wiki, most specific first
CREW_HE = [('lingu', 'ייעוץ לשוני'), ('scien', 'ייעוץ מדעי'), ('graphic', 'גרפיקה'), ('title', 'גרפיקה'),
           ('image edit', 'עריכת תמונה'), ('video edit', 'עריכת וידאו'), ('electronic edit', 'עריכה אלקטרונית'),
           ('dialogue edit', 'עריכת דיאלוגים'), ('sound edit', 'עריכת סאונד'), ('lyric', 'תרגום שירים'),
           ('music', 'ניהול מוזיקלי'), ('sing', 'שירה'), ('transcri', 'תמלול'), ('translat', 'תרגום'), ('adapt', 'עיבוד'),
           ('recording and mix', 'הקלטה ומיקס'), ('mix', 'מיקס'), ('sound engineer', 'טכנאי סאונד'), ('recording', 'הקלטה'),
           ('studio manag', 'ניהול אולפן'), ('production assist', 'עוזר הפקה'), ('assist', 'עוזר הפקה'),
           ('chief producer', 'מפיק ראשי'), ('manag', 'ניהול הפקה'), ('casting', 'ליהוק'), ('edit', 'עריכה'), ('dialogue direct', 'בימוי דיאלוגים')]

def section_before(w, pos):
    hs = [m for m in re.finditer(r'^={2,4}\s*([^=\n]+?)\s*={2,4}\s*$', w[:pos], re.M)]
    return hs[-1].group(1) if hs else ''

NOTE_HE = [(r'younger|young|child|kid', 'בגיל צעיר'), (r'older|adult|grown', 'בגיל מבוגר'), (r'choir', 'מקהלה'),
           (r'sing', 'שירה'), (r'first voice', 'קול ראשון'), (r'second voice', 'קול שני'), (r'third voice', 'קול שלישי'),
           (r'speak', 'דיבור'), (r'teen', 'בגיל ההתבגרות'), (r'baby', 'תינוק')]

def note_he(raw):
    m = re.search(r'\{\{note\|\(?([^}]*?)\)?\}\}', raw or '')
    if not m:
        return ''
    t = m.group(1).strip()
    if re.fullmatch(r'(?:19|20)\d\d(?:\s*[-–]\s*(?:19|20)?\d\d)?', t):
        return t.replace('–', '-').replace(' ', '')
    o = re.fullmatch(r'(?:from\s+)?eps?\.?\s*(\d+)\s*(?:onwards?|on|and on|\+|-\s*present|-\s*)', t, re.I)
    if o:  # a voice that took over from an episode on ("ep. 46 onwards": בורוטו, נארוטו, מיטסקי)
        return 'מפרק ' + o.group(1)
    se = re.fullmatch(r'seasons?\.?\s*([\d\s,\-–]+)', t, re.I)
    if se:  # "(seasons 1-2)" / "(season 3)"
        v = se.group(1).replace('–', '-').strip()
        return ('עונות ' if re.search(r'[-,]', v) else 'עונה ') + v
    e = re.fullmatch(r'eps?\.?\s*([\d\s,\-–]+)', t, re.I)
    if e:
        return 'פרקים ' + e.group(1).replace('–', '-').strip()
    if re.search('[\u0590-\u05FF]', t):
        return t
    return next((he for pat, he in NOTE_HE if re.search(pat, t, re.I)), '')

DUBDB_PV = 10
NAME_HE = {}  # "eran mor" -> "ערן מור", from {{native name|Eran Mor|he|ערן מור}} on every page  # raise when the page parser changes, so every page is read again

def parse_dubdb(title, w):
    for en, he in re.findall(r'\{\{\s*native name\s*\|(?:\s*page\s*=[^|{}]*\|)?\s*([^|{}]+?)\s*\|\s*he\s*\|\s*([^|{}]+?)\s*\}\}', w, re.I):
        if re.search('[A-Za-z]', en) and re.search('[\u0590-\u05FF]', he):
            NAME_HE[en.lower()] = he
    info, raw = {}, {}
    for body in split_templates(w, 'Infobox media'):
        for p in split_params(body)[1:]:
            if '=' in p:
                k, v = p.split('=', 1)
                info[k.strip()] = wt_clean(v); raw[k.strip()] = v.strip()
        break
    years = re.findall(r'(?:19|20)\d\d', info.get('release', ''))
    MON = {m: i + 1 for i, m in enumerate(['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'])}
    dm = re.search(r'([A-Za-z]+)\s+(\d{1,2}),?\s+((?:19|20)\d\d)', info.get('release', ''))
    premiere = f'{dm.group(3)}-{MON[dm.group(1).lower()]:02d}-{int(dm.group(2)):02d}' if dm and dm.group(1).lower() in MON else ''
    t0 = info.get('title') or wt_clean(title)
    t0 = re.sub(r'^([!?.,:]+)\s*(.+)$', r'\2\1', t0)
    studio = info.get('recording_studio', '')
    if '/' in studio and re.search(r'[\u0590-\u05FF]', studio):
        studio = next((x.strip() for x in studio.split('/') if re.search(r'[\u0590-\u05FF]', x)), studio)
    prod = {'title': t0, 'orig': info.get('media', ''),
            'y1': int(years[0]) if years else None, 'y2': int(years[-1]) if len(years) > 1 else None,
            'studio': studio, 'platform': ', '.join(x for x in (info.get('channel', ''), info.get('service', '')) if x),
            'kind': 'סדרה' if info.get('seasons') or info.get('episodes') or re.search(r'\{\{article/dubbing start[^}]*\|\s*(?:series|show|tv)\s*=', w) else 'סרט', 'cr': [],
            'premiere': premiere, 'title_other': wt_clean(info.get('title_other', '')),
            'img_file': re.sub(r'^(?:File|קובץ):', '', re.sub(r'</?gallery>', '', raw.get('image', '')).strip().split('\n')[0].split('|')[0]).strip()}
    # one show dubbed by two studios, each with its own section, cast and crew ("===[[NDG Studios]] <small>(ep. 89, 105-131)</small>===")
    cast_at = w.find('==Cast==')
    end_at = min([i for i in (w.find('==Notes=='), w.find('==Errors=='), w.find('==References==')) if i > cast_at] or [len(w)])
    heads = [m for m in re.finditer(r'^===\s*\[\[([^\]|]+)(?:\|[^\]]*)?\]\]\s*(?:<small>\s*\((.*?)\)\s*</small>)?\s*===\s*$', w, re.M)
             if cast_at >= 0 and cast_at < m.start() < end_at]
    if len(heads) >= 2:
        prod['parts'] = [{'studio': m.group(1).strip(), 'eps': note_he('{{note|(' + m.group(2) + ')}}') if m.group(2) else ''} for m in heads]
        plat = {re.sub(r'[^a-z0-9\u0590-\u05FF]', '', x.lower()) for x in re.split(r',\s*', prod.get('platform') or '') if x}
        if all(re.sub(r'[^a-z0-9\u0590-\u05FF]', '', x['studio'].lower()) in plat for x in prod['parts']):
            # the sections are two channels' versions ("KIDZ" / "Zoom Toon"), not two studios: the studio
            # of each version is found later from its own credits
            for x in prod['parts']:
                x['channel'], x['studio'] = x['studio'], ''
            prod['studio'] = studio or ''
        else:
            prod['studio'] = ', '.join(dict.fromkeys(x['studio'] for x in prod['parts']))
    else:
        heads = []
        more = [info.get(f'recording_studio{i}', '') for i in range(2, 6) if info.get(f'recording_studio{i}')]
        if more and studio:
            prod['studio'] = ', '.join(dict.fromkeys([studio] + more))
    # a section split again into tabs ("===[[Zoom Toon]] (seasons 3-4)===" <tabber> "|-|NDG Studios (season 3)=" ...
    # "|-|Videofilm International (season 4)="): each tab is a part of its own (אחיות: KIDZ / Zoom Toon NDG / Zoom Toon Videofilm)
    H = [(m.start(), i) for i, m in enumerate(heads)]
    if heads and '<tabber>' in w:
        parts2, H2 = [], []
        for i, m in enumerate(heads):
            end = heads[i + 1].start() if i + 1 < len(heads) else end_at
            tabs = list(re.finditer(r'^\|-\|\s*([^=\n]+?)\s*=\s*$', w[m.start():end], re.M))
            if not tabs:  # beside tabbed sections, a plain one is a channel too (KIDZ); its studio comes from its credits
                bp = prod['parts'][i]
                H2.append((m.start(), len(parts2))); parts2.append({'channel': bp.get('channel') or bp.get('studio', ''), 'studio': '', 'eps': bp.get('eps', '')}); continue
            base_p = prod['parts'][i]
            for t in tabs:
                nm = re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]', r'\1', t.group(1)).strip()
                mm = re.match(r'^(.*?)\s*\(([^)]*)\)\s*$', nm)
                tab_studio, tab_note = (mm.group(1).strip(), note_he('{{note|(' + mm.group(2) + ')}}')) if mm else (nm, '')
                ch = base_p.get('channel') or (base_p.get('studio') if base_p.get('studio') and base_p.get('studio') != tab_studio else '')
                H2.append((m.start() + t.start(), len(parts2)))
                parts2.append({'channel': ch, 'studio': tab_studio, 'eps': tab_note or base_p.get('eps', '')})
        prod['parts'], H = parts2, H2
        # a part with no studio of its own: the infobox's recording studio no other part has (אחיות: KIDZ = DubiDub Studios)
        allst = [x for x in [info.get('recording_studio', '')] + [info.get(f'recording_studio{i}', '') for i in range(2, 6)] if x]
        free = [x for x in allst if x not in {q.get('studio') for q in parts2}]
        empty = [q for q in parts2 if not q.get('studio')]
        if len(free) == 1 and len(empty) == 1:
            empty[0]['studio'] = free[0]
        prod['studio'] = ', '.join(dict.fromkeys(x['studio'] for x in parts2 if x.get('studio')))
    for i in range(2, 6):
        if info.get(f'channel{i}'):
            prod['platform'] = ', '.join(x for x in (prod['platform'], info[f'channel{i}']) if x)
    crews = [m.start() for m in re.finditer(r'\{\{crew list/start\}\}', w)]
    def part_of(pos):
        k = None
        for at, i in H:
            if at < pos:
                k = i
        return k
    pending = None
    seen_at = 0
    for body in split_templates(w, 'cast list/'):
        pos = w.find(body, seen_at)
        if pos < 0:
            pos = w.find(body)
        else:
            seen_at = pos + 1
        sub = body.split('|', 1)[0].strip()
        params = split_params(body)
        part = part_of(pos)
        start = max([at for at, i in H if i == part] or [0]) if part is not None else 0
        in_crew = any(start < c < pos for c in crews)
        add = (lambda r: prod['cr'].append(r + [part])) if part is not None else prod['cr'].append
        if sub == 'character':
            char = wt_clean(params[1]) if len(params) > 1 else ''
            kv = {p.split('=', 1)[0].strip(): p.split('=', 1)[1] for p in params[2:] if '=' in p}
            sec = section_before(w, pos)
            extra = ' (טריילר)' if 'trailer' in sec.lower() or 'טריילר' in sec else ''
            if char and kv.get('file') and char not in prod.setdefault('char_files', {}):
                # the wiki shows each character's picture next to the Hebrew name ("Donkey (Shrek).png" for "חמור")
                prod['char_files'][char] = re.sub(r'^(?:File|קובץ):', '', kv['file'].strip().split('|')[0]).strip()
            actor = wt_clean(kv.get('actor', ''))
            if actor:
                rs = int(re.sub(r'\D', '', kv.get('actor_rowspan', '1')) or 1)
                pending = [actor, rs - 1, kv.get('actor', '')]
            elif pending and pending[1] > 0:
                actor = pending[0]; pending[1] -= 1
            slots = [(actor, kv.get('actor', '') if kv.get('actor') else (pending[2] if pending else ''))]
            for k in range(2, 13):  # actor2, actor3...: other voices of the same character (younger, singing, later seasons)
                if kv.get(f'actor{k}'):
                    slots.append((wt_clean(kv[f'actor{k}']), kv[f'actor{k}']))
            for name, raw in slots:
                if not (name and char):
                    continue
                note = note_he(raw) if len(slots) > 1 or '{{note' in raw else ''
                for a in re.split(r'\s{2,}|,', name):
                    a = re.sub(r'\s*\([^)]*\)\s*$', '', a).strip()
                    if a:
                        add([a, 'cast', char + (f' ({note})' if note else '') + extra])
        elif sub == 'other':
            label = re.sub(r'<[^>]+>', '|', params[1] if len(params) > 1 else '')
            roles = [r.strip() for r in label.split('|') if r.strip()]
            names = [wt_clean(p) for p in params[2:] if wt_clean(p)]
            if not in_crew:
                for n in names:
                    add([n, 'guest', ''])
                continue
            # "Dubbing directors<hr>Mixers" over two names: both did both (plural labels); "Director<hr>Mixer": one each
            plural = any(re.search(r's(?:\s*[\d.]+)?\s*$', r.strip(), re.I) for r in roles)
            pairs = list(zip(roles, names)) if len(roles) == len(names) and not plural else [(r, n) for r in roles for n in names]
            for r, n in pairs:
                rl = r.lower()
                if ('studio' in rl or 'production' in rl and 'manag' not in rl and 'producer' not in rl) and 'manag' not in rl:
                    # a studio's name, not a person - but it tells a part with no studio yet which studio dubbed it (אחיות: KIDZ = DubiDub)
                    if part is not None and part < len(prod.get('parts') or []) and not prod['parts'][part].get('studio') and not re.search('[\u0590-\u05FF]', n):
                        prod['parts'][part]['studio'] = n
                    continue
                kind = next((k for key, k in CREW_MAP if key in rl), 'other')
                he = next((v for key, v in CREW_HE if key in rl), '')
                if not he and not re.search(r'[a-zA-Z]', r):
                    he = r
                add([n, kind, '' if kind == 'guest' else he])
    return prod

def src_dubdb(limit):
    cache = load_cache('dubdb')
    NAME_HE.update(load_cache('names_he'))
    titles, cont = [], {}
    while True:
        q = {'action': 'query', 'list': 'categorymembers', 'cmtitle': 'Category:Hebrew-language_dubs', 'cmlimit': '500',
             'cmtype': 'page', 'cmprop': 'title|timestamp', 'format': 'json', **cont}
        d = json.loads(get(DUBDB + '?' + urllib.parse.urlencode(q), 'utf-8', delay=0.5))
        titles += [m['title'] for m in d['query']['categorymembers']]
        if 'continue' not in d:
            break
        cont = d['continue']
    log('dubdb: pages in category', len(titles))
    # check revision ids in batches; fetch content only for changed pages
    changed = []
    for i in range(0, len(titles), 50):
        q = {'action': 'query', 'prop': 'info', 'titles': '|'.join(titles[i:i + 50]), 'format': 'json'}
        d = json.loads(get(DUBDB + '?' + urllib.parse.urlencode(q), 'utf-8', delay=0.5))
        for p in d['query']['pages'].values():
            if p.get('lastrevid') and (cache.get(p['title'], {}).get('rev') != p['lastrevid'] or cache.get(p['title'], {}).get('pv') != DUBDB_PV):
                changed.append(p['title'])
    changed = changed[:limit] if limit else changed
    log('dubdb: changed pages', len(changed))
    for i in range(0, len(changed), 20):
        q = {'action': 'query', 'prop': 'revisions', 'rvprop': 'content|ids', 'rvslots': 'main', 'titles': '|'.join(changed[i:i + 20]), 'format': 'json'}
        d = json.loads(get(DUBDB + '?' + urllib.parse.urlencode(q), 'utf-8', delay=0.5))
        for p in d['query']['pages'].values():
            rv = p.get('revisions', [{}])[0]
            w = rv.get('slots', {}).get('main', {}).get('*', '')
            try:
                prod = parse_dubdb(p['title'], w)
            except Exception as e:
                log('dubdb parse error', p['title'], e); continue
            prod['url'] = 'https://dubdb.fandom.com/wiki/' + urllib.parse.quote(p['title'].replace(' ', '_'))
            cache[p['title']] = {'rev': rv.get('revid'), 'pv': DUBDB_PV, 'prod': prod}
        save_cache('dubdb', cache)
    for v in cache.values():  # older cache entries kept a raw <gallery> block as the file name
        pr = v.get('prod') or {}
        if pr.get('img_file'):
            pr['img_file'] = re.sub(r'^(?:File|קובץ):', '', re.sub(r'</?gallery>', '', pr['img_file']).strip().split('\n')[0].split('|')[0]).strip()
    imgs = load_cache('dubdb_img2')  # file -> [url, width, height]
    need = sorted({v['prod'].get('img_file') for v in cache.values() if v.get('prod') and v['prod'].get('img_file')} - set(imgs))
    log('dubdb: posters to resolve', len(need))
    for i in range(0, len(need), 50):
        q = {'action': 'query', 'prop': 'imageinfo', 'iiprop': 'url|size', 'iiurlwidth': '342', 'format': 'json',
             'titles': '|'.join('File:' + f for f in need[i:i + 50])}
        try:
            d = json.loads(get(DUBDB + '?' + urllib.parse.urlencode(q), 'utf-8', delay=0.5))
        except Exception as e:
            log('dubdb image error', e); break
        norm_map = {n['to']: n['from'] for n in d['query'].get('normalized', [])}
        for p in d['query']['pages'].values():
            name = norm_map.get(p['title'], p['title']).split(':', 1)[-1]
            ii = (p.get('imageinfo') or [{}])[0]
            imgs[name] = [ii.get('thumburl') or ii.get('url') or '', ii.get('width') or 0, ii.get('height') or 0]
        save_cache('dubdb_img2', imgs)
    out = []
    for v in cache.values():
        pr = v.get('prod')
        if pr and pr['cr']:
            im = imgs.get(pr.get('img_file') or '')
            # only real posters: taller than wide. Title cards and logos are left for TMDB to fill
            if im and im[0] and im[2] >= im[1] * 1.2 and 'title card' not in pr['img_file'].lower() and 'logo' not in pr['img_file'].lower():
                pr['poster'] = im[0]
            out.append(pr)
    save_cache('names_he', NAME_HE)
    log('dubdb: english-hebrew name pairs', len(NAME_HE))
    return out, 'המאגר הקהילתי'

# ---------------------------------------------------------------- edb
def parse_edb_cast(h):
    m = re.search(r'tcastpg_role_head">דיבוב עברי</div>(.*?)</table>', h, re.S)
    if not m:
        return []
    out = []
    for name, role in re.findall(r"tcastpg_st2_name'><a [^>]*>(.*?)</a></td>.*?tcastpg_st2_sep'>.*?</td>\s*<td>(.*?)</td>", m.group(1), re.S):
        r = text(role).replace('(דיבוב עברי)', '').strip()
        out.append([text(name), 'cast', r])
    return out

def src_edb(limit):
    cache = load_cache('edb')
    ids = set(cache.keys())
    for u in ['https://www.edb.co.il/browse/b/t/movies/m/theaters/v/new/', 'https://www.edb.co.il/browse/b/t/movies/m/theaters/v/soon/',
              'https://www.edb.co.il/browse/b/g/family/t/movies/', 'https://www.edb.co.il/movies/disney.php?view=animated']:
        try:
            ids |= set(re.findall(r'/title/(t\d+)/', get(u, 'utf-8')))
        except Exception as e:
            log('edb list error', u, e)
    todo = [i for i in sorted(ids, reverse=True) if (time.time() - cache.get(i, {}).get('at', 0)) > 6 * 86400]
    todo = todo[:limit or 120]
    log('edb: titles known', len(ids), 'to check', len(todo))
    for tid in todo:
        try:
            h = get(f'https://www.edb.co.il/title/{tid}/cast/', 'utf-8')
        except Exception as e:
            log('edb fetch error', tid, e); continue
        cr = parse_edb_cast(h)
        t = re.search(r'<title>(.*?)\((\d{4})\)', h)
        orig = re.search(r'<h2[^>]*class=[\'"]?tlnm_eng[^>]*>(.*?)</h2>', h)
        cache[tid] = {'at': time.time(), 'prod': {'title': norm(t.group(1)) if t else tid, 'y1': int(t.group(2)) if t else None,
                      'orig': text(orig.group(1)) if orig else '', 'kind': 'סרט', 'cr': cr,
                      'url': f'https://www.edb.co.il/title/{tid}/cast/'} if cr else None}
        save_cache('edb', cache)
    return [v['prod'] for v in cache.values() if v.get('prod')], 'אידיבי'

# ---------------------------------------------------------------- israeli cinema posters
def israeli_posters(prods):
    """Hebrew posters from Israeli cinema chains (Yes Planet, Cinema City, Lev) and from the seret/movieland pages.
    They replace a poster that is not Hebrew (a foreign TMDB or wiki poster) and fill titles with none."""
    def k(t):
        return tkey(re.sub(r'\s*[-–(]*\s*מדובב(?:\s+לעברית)?\s*\)?\s*$|\s*[-–]\s*גרסה מדובבת.*$', '', t or ''))
    def tall(u):
        m = re.search(r'w_(\d+),h_(\d+)|-(\d+)x(\d+)\.(?:jpe?g|png|webp)', u)
        if not m:
            return True
        w, h = [int(x) for x in m.groups() if x]
        return h > w
    found = {}
    def add(title, url, year=None):
        if title and url and tall(url) and k(title):
            found.setdefault(k(title), (url, year))
    # Yes Planet: one JSON list of every film, dubbed versions marked
    try:
        until = (datetime.datetime.utcnow() + datetime.timedelta(days=400)).strftime('%Y-%m-%d')
        js = json.loads(get(f'https://www.planetcinema.co.il/il/data-api-service/v1/quickbook/10100/films/until/{until}?attr=&lang=he_IL', 'utf-8'))
        for f in (js.get('body') or {}).get('films', []):
            add(f.get('name'), f.get('posterLink'))
    except Exception as e:
        log('planet posters error', e)
    # Cinema City and Lev: home pages, each poster with the title next to it
    for url, img in [('https://www.cinema-city.co.il/', r'https://(?:www\.cinema-city\.co\.il/_media|static\.wixstatic\.com/media)/[^"\'\s]+'),
                     ('https://www.lev.co.il/', r'https://www\.lev\.co\.il/wp-content/uploads/[^"\'\s]+\.(?:jpe?g|png|webp)')]:
        try:
            h = html.unescape(get(url, 'utf-8'))
        except Exception as e:
            log('cinema posters error', url, e); continue
        for m in re.finditer(r'<img[^>]+src=["\'](' + img + r')["\'][^>]*>', h):
            alt = re.search(r'alt=["\']([^"\']{2,80})["\']', m.group(0))
            title = alt.group(1) if alt and re.search('[\u0590-\u05FF]', alt.group(1)) else ''
            if not title:  # the card's heading, close after the picture
                nxt = re.search(r'<h[1-4][^>]*>(.*?)</h[1-4]>', h[m.end():m.end() + 900], re.S)
                title = text(nxt.group(1)) if nxt else ''
            add(title, m.group(1))
    # Filmhouse (distributor of family films): its film list shows each film's Hebrew poster;
    # a catalogue of older films too, so the year can't tell films apart - see below
    try:
        names = {}
        for typ in ('movies-cpt', 'movies-now-cpt'):
            for x in json.loads(get(f'https://www.filmhouse.co.il/wp-json/wp/v2/{typ}?per_page=100', 'utf-8')):
                names[x['slug']] = html.unescape(x['title']['rendered']).split('|')[0].strip()
        for path in ('movies-cpt/', 'movies-now-cpt/'):
            h = get('https://www.filmhouse.co.il/' + path, 'utf-8')
            cur = None
            for slug, img in re.findall(r'href="https://www\.filmhouse\.co\.il/movies-(?:now-)?cpt/([^/"]+)/"|(https?://www\.filmhouse\.co\.il/wp-content/uploads/[^"\' )]+\.(?:jpe?g|png|webp))', h):
                if slug:
                    cur = slug
                elif cur in names and not re.search(r'mainLogo|favicon|Big\.png|hp_pic|banner', img, re.I):
                    add(names.pop(cur), urllib.parse.quote(img, safe=':/'), -1)
    except Exception as e:
        log('filmhouse posters error', e)
    # seret / movieland pages read on Elior's computer
    for name in ('seret', 'movieland'):
        for v in load_cache(name).values():
            pr = v.get('prod') or {}
            add(pr.get('title'), pr.get('poster_il'), pr.get('y1') or 0)
    n, now_y = 0, datetime.datetime.utcnow().year
    for p in prods:
        if p.get('kind') not in ('סרט', None, ''):
            continue
        hit = found.get(k(p['title']))
        if not hit:
            continue
        u, yr = hit
        if yr == -1:  # Filmhouse's catalogue has no years: only a name no other film here has
            if sum(1 for q in prods if q.get('kind') == 'סרט' and k(q['title']) == k(p['title'])) > 1:
                continue
            yr = None
            if True:
                cur = p.get('poster') or ''
                hebrew = p.get('poster_he') or 'hotcinema' in cur or 'edb.co.il' in cur or 'Hebrew' in cur or 'wikipedia' in cur
                if not (cur and hebrew):
                    p['poster'] = u; p['poster_he'] = True; n += 1
                continue
        # a cinema's list is this year's films: an older film of the same name ("חתול תעלול" 2004) is not it
        if (yr is None and (p.get('y1') or 0) < now_y - 2) or (yr and p.get('y1') and abs(yr - p['y1']) > 1):
            continue
        cur = p.get('poster') or ''
        hebrew = p.get('poster_he') or 'hotcinema' in cur or 'edb.co.il' in cur or 'Hebrew' in cur or 'wikipedia' in cur
        if cur and hebrew:
            continue
        p['poster'] = u; p['poster_he'] = True; n += 1
    log('israeli cinema posters: found', len(found), 'used', n)

def now_showing(prods):
    """Dubbed films on Yes Planet's and Cinema City's "now showing" lists count as in cinemas now, like Hot Cinema's
    (Elior 25.12: a film still showing at another chain left the "עכשיו בדיבוב" shelf with Hot Cinema)."""
    def k(t):
        t = re.sub(r'\s*[-–(]*\s*מדובב(?:\s+לעברית)?\s*\)?\s*$', '', t or '')
        return tkey(re.sub(r'[:\s-]*(?:ה)?סרט$', '', t.strip()))
    names, today = set(), datetime.datetime.utcnow().strftime('%Y-%m-%d')
    try:
        until = (datetime.datetime.utcnow() + datetime.timedelta(days=400)).strftime('%Y-%m-%d')
        B = 'https://www.planetcinema.co.il/il/data-api-service/v1/quickbook/10100'
        js = json.loads(get(f'{B}/films/until/{until}?attr=&lang=he_IL', 'utf-8'))
        dub = {f['id']: f.get('name') for f in (js.get('body') or {}).get('films', [])
               if 'he' in ((f.get('languages') or {}).get('dubbed') or []) and (f.get('releaseDate') or '9')[:10] <= today}
        # a film still on the list for one Saturday-morning show is not "showing now" (Elior 25.12: "צעצוע של סיפור 5"):
        # it needs screenings on at least 3 of the next 7 days
        cins = [c['id'] for c in json.loads(get(f'{B}/cinemas/with-event/until/{until}?attr=&lang=he_IL', 'utf-8'))['body']['cinemas']]
        days = {}
        for i in range(7):
            d = (datetime.datetime.utcnow() + datetime.timedelta(days=i)).strftime('%Y-%m-%d')
            for c in cins:
                b = json.loads(get(f'{B}/film-events/in-cinema/{c}/at-date/{d}?attr=&lang=he_IL', 'utf-8', delay=0.2))['body']
                for e in b.get('events', []):
                    if e.get('filmId') in dub:
                        days.setdefault(e['filmId'], set()).add(d)
        for fid, nm in dub.items():
            if len(days.get(fid, ())) >= 3:
                names.add(k(nm))
    except Exception as e:
        log('planet now error', e)
    try:
        h = html.unescape(get('https://www.cinema-city.co.il/', 'utf-8'))
        for t in re.findall(r'__now-\d+":\{"label":"([^"]+?)\s*-?\s*מדובב"', h):
            names.add(k(t))
    except Exception as e:
        log('cinema city now error', e)
    names.discard('')
    n, now_y = 0, datetime.datetime.utcnow().year
    for p in prods:
        if p.get('kind') == 'סרט' and (p.get('y1') or 0) >= now_y - 1 and k(p['title']) in names and not p.get('now'):
            p['now'] = True; n += 1
    log('now showing (Planet, Cinema City):', len(names), 'dubbed, marked', n, sorted(names))

# ---------------------------------------------------------------- United King (unitedking.co.il)
def united_king(prods):
    """United King's site lists its own films and Filmhouse's (1,300+), each with a Hebrew poster, the Israeli
    release date and the official trailer - no dub credits, so it only fills films already here (Elior 25.12)."""
    cache = load_cache('unitedking')
    def k(t):
        return tkey(re.sub(r'\s*[-–(]*\s*מדובב(?:\s+לעברית)?\s*\)?\s*$', '', t or ''))
    films = {}
    for q in prods:
        if q.get('kind') in ('סרט', None, ''):
            films.setdefault(k(q['title']), []).append(q)
    items = []
    for pg in range(1, 30):
        try:
            L = json.loads(get(f'https://unitedking.co.il/wp-json/wp/v2/movie?per_page=100&page={pg}&_fields=id,title,link,modified', 'utf-8', delay=0.5))
        except Exception as e:
            if pg == 1:
                log('united king list error', e)
            break
        if not L:
            break
        items += L
        if len(L) < 100:
            break
    if not items:  # site down: use what was read before
        items = [{'id': int(i), 'title': {'rendered': v.get('t', '')}, 'link': v.get('u', ''), 'modified': v.get('m', '')} for i, v in cache.items()]
    read = n_po = n_pr = n_tr = 0
    for it in items:
        t = html.unescape(it['title']['rendered']).strip()
        L = films.get(k(t))
        if not L:
            continue
        i, c = str(it['id']), cache.get(str(it['id']), {})
        if c.get('m') != it.get('modified') or 'd' not in c:
            try:
                h = get(it['link'], 'utf-8', delay=0.5)
            except Exception as e:
                log('united king page error', t, e); continue
            read += 1
            po = re.search(r'<img src="(https://unitedking\.co\.il/wp-content/uploads/[^"]+)" class="movie-poster-img wp-post-image', h)
            d = re.search(r'תאריך יציאה:\s*</strong>\s*<span>\s*(\d{1,2})/(\d{1,2})/(\d{4})', h)
            yt = re.search(r'youtube(?:-nocookie)?\.com/embed/([\w-]{11})', h)
            c = {'t': t, 'u': it['link'], 'm': it.get('modified'), 'po': po.group(1) if po else '',
                 'd': f'{d.group(3)}-{int(d.group(2)):02d}-{int(d.group(1)):02d}' if d else '', 'yt': yt.group(1) if yt else ''}
            cache[i] = c
        dy = int(c['d'][:4]) if c.get('d') else None
        # the release date tells same-name films apart ("פינוקיו" 1940 vs 2026)
        hits = [q for q in L if dy and q.get('y1') and abs(q['y1'] - dy) <= 1] or ([] if dy or len(L) > 1 else L)
        for q in hits:
            if c.get('d') and not q.get('premiere'):
                q['premiere'] = c['d']; n_pr += 1
            cur = q.get('poster') or ''
            hebrew = q.get('poster_he') or 'hotcinema' in cur or 'edb.co.il' in cur or 'Hebrew' in cur or 'wikipedia' in cur
            if c.get('po') and not (cur and hebrew):
                q['poster'] = c['po']; q['poster_he'] = True; n_po += 1
            if c.get('yt') and not q.get('trailer'):
                q['trailer'] = {'id': c['yt'], 'ch': 'יונייטד קינג'}; n_tr += 1
    save_cache('unitedking', cache)
    log('united king: films', len(items), 'pages read', read, 'posters', n_po, 'premieres', n_pr, 'trailers', n_tr)

# ---------------------------------------------------------------- cartoons.co.il (עולם המצוירים)
def src_cartoons(limit):
    """Hebrew dub voice lists of (mostly older) cartoon series. Only the "מדובבים" cards: the "שחקנים" block
    of Israeli live-action shows is not dubbing."""
    cache = load_cache('cartoons')
    try:
        idx = html.unescape(get('https://www.cartoons.co.il/series', 'utf-8'))
        slugs = sorted(set(re.findall(r'href="(?:https://www\.cartoons\.co\.il)?/series/([^"?#/]+)"', idx)))
    except Exception as e:
        log('cartoons list error', e); slugs = list(cache)
    todo = [s for s in slugs if time.time() - cache.get(s, {}).get('at', 0) > 7 * 86400
            or (cache[s].get('prod') and 'pids' not in cache[s]['prod'])][: limit or 600]
    log('cartoons: series', len(slugs), 'to read', len(todo))
    for s in todo:
        url = 'https://www.cartoons.co.il/series/' + s
        try:
            h = html.unescape(get(url, 'utf-8', delay=0.5))
        except Exception as e:
            log('cartoons error', s, e); continue
        t = re.search(r'<h1[^>]*>(.*?)</h1>', h, re.S)
        title = norm(re.sub(r'<.*?>', '', t.group(1))) if t else ''
        voice = re.search(r'series-people-voice"(.*?)(?=<section class="media-block series-people|</main>|$)', h, re.S)
        cr, pids = [], {}
        for c in re.finditer(r'<article class="series-person-card">(.*?)</article>', voice.group(1) if voice else '', re.S):
            n = re.search(r'series-person-name">\s*(?:<a[^>]*>)?(.*?)<', c.group(1), re.S)
            ch = re.search(r'series-person-character">(.*?)</p>', c.group(1), re.S)
            yr = re.search(r'series-person-years">(.*?)</p>', c.group(1), re.S)
            name = norm(n.group(1)) if n else ''
            if len(name.split()) < 2 or not re.search('[\u0590-\u05FF]', name):
                continue  # a lone first name or a character's name in the name field
            role = norm(re.sub(r'<.*?>', '', ch.group(1))) if ch else ''
            if role and yr and norm(yr.group(1)):
                role += ' (' + norm(re.sub(r'<.*?>', '', yr.group(1))) + ')'
            cr.append([name, 'cast', role])
            pid = re.search(r'href="/people/(\d+)"', c.group(1))
            if pid:
                pids[name] = pid.group(1)
        # the year the Hebrew dub came out, from the "בישראל" section, tells this dub from a newer one of the same name
        il = re.search(r'<h2[^>]*>\s*בישראל\s*</h2>(.*?)</section>', h, re.S)
        ys = [int(y) for y in re.findall(r'\b(19[5-9]\d|20[0-2]\d)\b', re.sub(r'<.*?>', ' ', il.group(1)))] if il else []
        if not ys:  # else the years written on the cards ("1994")
            ys = [int(y) for c in cr for y in re.findall(r'\((?:.*?\D)?(19[5-9]\d|20[0-2]\d)\)', c[2])]
        prod = {'title': title, 'y1': min(ys) if ys else None, 'kind': 'סדרה', 'cr': cr, 'url': url, 'pids': pids} if title and cr else None
        cache[s] = {'at': time.time(), 'prod': prod}
        save_cache('cartoons', cache)
    return [v['prod'] for v in cache.values() if v.get('prod')], 'המצוירים'

# ---------------------------------------------------------------- birth and death dates
HE_MONTHS = {'ינואר': 1, 'פברואר': 2, 'מרץ': 3, 'מרס': 3, 'אפריל': 4, 'מאי': 5, 'יוני': 6, 'יולי': 7, 'אוגוסט': 8,
             'ספטמבר': 9, 'אוקטובר': 10, 'נובמבר': 11, 'דצמבר': 12}

def he_date(t):
    """"24 באוגוסט 1950" -> "1950-08-24"; "1950" alone -> "1950"."""
    m = re.match(r'(\d{1,2})\s+ב?(' + '|'.join(HE_MONTHS) + r')\s+((?:18|19|20)\d\d)', t)
    if m:
        return f'{m.group(3)}-{HE_MONTHS[m.group(2)]:02d}-{int(m.group(1)):02d}'
    m = re.match(r'((?:18|19|20)\d\d)\b', t)
    return m.group(1) if m else ''

def person_dates(prods):
    """Birth (and death) dates for people with a public page: Wikidata (Israeli actors, voice actors, singers...)
    and the person pages of cartoons.co.il. A name that two Wikidata people share is left out."""
    names = {c[0] for p in prods for c in p['cr']}
    # "דון לני-גבאי" in one source is "דון לני גבאי" on the site: names are matched without spaces and hyphens
    nk = lambda n: re.sub(r'[\s\-־–\'"׳״]', '', n or '')
    site = {}
    for n in names:
        site.setdefault(nk(n), n)
    life = {}
    cache = load_cache('lifedates')
    # Wikidata, once a week
    if time.time() - cache.get('wd_at', 0) > 7 * 86400:
        q = """SELECT ?p ?l ?b ?d ?va WHERE { ?p wdt:P31 wd:Q5; wdt:P27 wd:Q801; wdt:P569 ?b; wdt:P106 ?o.
          VALUES ?o {wd:Q2405480 wd:Q11481802 wd:Q33999 wd:Q10800557 wd:Q177220 wd:Q488111 wd:Q3282637 wd:Q947873 wd:Q245068 wd:Q639669 wd:Q2259451 wd:Q10798782 wd:Q36180 wd:Q333634}
          {?p rdfs:label ?l} UNION {?p skos:altLabel ?l} FILTER(lang(?l)="he") OPTIONAL{?p wdt:P570 ?d}
          OPTIONAL{?p schema:description ?desc FILTER(lang(?desc)="he")}
          BIND(EXISTS{?p wdt:P106 ?vo. VALUES ?vo {wd:Q2405480 wd:Q11481802}} || CONTAINS(COALESCE(?desc, ""), "מדבב") || CONTAINS(COALESCE(?desc, ""), "דיבוב") AS ?va) }"""
        try:
            js = json.loads(get('https://query.wikidata.org/sparql?' + urllib.parse.urlencode({'query': q, 'format': 'json'}), 'utf-8', delay=0))
            by, va = {}, {}
            for x in js['results']['bindings']:
                by.setdefault(x['l']['value'], {})[x['p']['value']] = [x['b']['value'][:10], x.get('d', {}).get('value', '')[:10]]
                if x.get('va', {}).get('value') == 'true':
                    va.setdefault(x['l']['value'], set()).add(x['p']['value'])
            wd = {}
            for n, v in by.items():
                if len(v) == 1:
                    wd[n] = list(v.values())[0]
                elif len(va.get(n, ())) == 1:  # several people of one name: the one who is a voice actor
                    wd[n] = v[next(iter(va[n]))]
            cache['wd'] = wd
            cache['wd_at'] = time.time()
        except Exception as e:
            log('wikidata dates error', e)
    for n, v in (cache.get('wd') or {}).items():
        n = site.get(nk(n))
        if n:
            life[n] = v
    # cartoons.co.il person pages ("נולד ב-24 באוגוסט 1950"), read once each
    pids = {}
    for v in load_cache('cartoons').values():
        for n, i in ((v.get('prod') or {}).get('pids') or {}).items():
            pids.setdefault(n, i)
    cp = cache.setdefault('cartoons', {})
    for n, i in pids.items():
        if i not in cp:
            try:
                h = html.unescape(get('https://www.cartoons.co.il/people/' + i, 'utf-8', delay=0.4))
                t = re.sub(r'\s+', ' ', re.sub(r'<.*?>', ' ', re.sub(r'<script.*?</script>|<style.*?</style>', '', h, flags=re.S)))
                b = re.search(r'נולד(?:ה)?\s+ב-?\s*([^)\.,]{4,30})', t)
                d = re.search(r'נפטר(?:ה)?\s+ב-?\s*([^)\.,]{4,30})', t)
                cp[i] = [he_date(b.group(1)) if b else '', he_date(d.group(1)) if d else '']
            except Exception as e:
                log('cartoons person error', i, e); continue
        b, d = cp[i]
        n = site.get(nk(n), n)
        if b and n in names and (n not in life or len(life[n][0]) < len(b)):
            life[n] = [b, d or (life.get(n) or ['', ''])[1]]
    # Ishim's calendar pages (read once by scripts/ishim_dates.py): its names are the site's own, so they come first
    ish = load_cache('ishim_dates')
    for n0, b in (ish.get('born') or {}).items():
        n = site.get(nk(n0))
        if n:
            life[n] = [b, (ish.get('died') or {}).get(n0, '') or (life.get(n) or ['', ''])[1]]
    save_cache('lifedates', cache)
    log('birth dates for', len(life), 'people')
    return life

# ---------------------------------------------------------------- movieland
def src_movieland(limit):
    cache = load_cache('movieland')
    try:
        ids = set(re.findall(r'/movie/(\d+)', get('https://movieland.co.il/', 'utf-8')))
    except Exception as e:
        log('movieland list error', e); ids = set()
    for mid in sorted(ids)[: limit or 150]:
        if mid in cache and time.time() - cache[mid].get('at', 0) < 6 * 86400 and not (cache[mid].get('prod') and cache[mid].get('pv') != 2):
            continue
        try:
            h = html.unescape(get(f'https://movieland.co.il/movie/{mid}', 'utf-8'))
        except Exception as e:
            log('movieland error', mid, e); continue
        t = re.search(r'<title>(.*?)</title>', h, re.S)
        title = norm(t.group(1).split(' - ')[0]) if t else ''
        prod = None
        if 'מדובב' in title:
            tx = text(re.sub(r'<script.*?</script>|<style.*?</style>', '', h, flags=re.S))
            names = re.search(r'שחקנים:\s*(.*?)\s*(?:הגבלת צפיה|ז\'אנר|$)', tx)
            prem = re.search(r'תאריך בכורה:\s*(\d\d)/(\d\d)/(\d{4})', tx)
            cr = [[n.strip(), 'cast', ''] for n in (names.group(1).split(',') if names else []) if n.strip() and 'יעודכן' not in n]
            prod = {'title': norm(re.sub(r'\(מדובב\)', '', title)), 'y1': int(prem.group(3)) if prem else None, 'kind': 'סרט',
                    'cr': cr, 'url': f'https://movieland.co.il/movie/{mid}', 'premiere': f'{prem.group(3)}-{prem.group(2)}-{prem.group(1)}' if prem else ''}
            # the page's tall poster (the wide images are stills)
            for m in re.finditer(r'(/cache/w_(\d+),h_(\d+),mode_crop/[^"\'\s)]+)', h):
                if int(m.group(3)) > int(m.group(2)) and re.search(r'\.(?:jpe?g|png|webp)$', m.group(1), re.I):  # "…/mode_crop/images" with no file = movieland's grey "no picture" box
                    prod['poster_il'] = 'https://movieland.co.il' + urllib.parse.quote(m.group(1), safe='/,_.-%'); break
        cache[mid] = {'at': time.time(), 'prod': prod, 'pv': 2}
        save_cache('movieland', cache)
    return [v['prod'] for v in cache.values() if v.get('prod')], 'מובילנד'

# ---------------------------------------------------------------- seret
def src_seret(limit):
    cache = load_cache('seret')
    ids = set(cache.keys()) | set(os.environ.get('SERET_IDS', '').split(',')) - {''}
    for u in ['https://www.seret.co.il/movies/movies.asp?type=premiere', 'https://www.seret.co.il/movies/index.asp', 'https://www.seret.co.il/']:
        try:
            ids |= set(re.findall(r's_movies\.asp\?mid=(\d+)', get(u), re.I))
        except Exception as e:
            log('seret list error', u, e)
    todo = [i for i in sorted(ids, key=int, reverse=True) if time.time() - cache.get(i, {}).get('at', 0) > 6 * 86400
            or (cache[i].get('prod') and cache[i].get('pv') != 2)][: limit or 80]  # pv 2: with the poster
    log('seret: ids', len(ids), 'to check', len(todo))
    for mid in todo:
        try:
            h = get(f'https://www.seret.co.il/movies/s_movies.asp?mid={mid}')
        except Exception as e:
            log('seret error', mid, e); continue
        tx = text(re.sub(r'<script.*?</script>|<style.*?</style>', '', h, flags=re.S))
        prod = None
        lang = re.search(r'שפה\s+(\S+)', tx)
        if 'בימוי דיבוב' in tx or ('דיבוב' in tx and lang and lang.group(1) == 'עברית'):
            t = re.search(r'<title>\s*סרט\s*\|\s*(.*?)\s*\|', h)
            meta = re.search(r'<meta name="description" content="[^"]*?שחקנים:\s*([^"]*)"', h)
            cast = meta
            yr = re.search(r'/\s*((?:19|20)\d\d)', tx)
            cr = [[norm(n), 'cast', ''] for n in (cast.group(1).split(',') if cast else []) if n.strip()]
            dd = re.search(r'בימוי דיבוב:?\s*(.*?)\s+(?:אורך|שפה|$)', tx)
            tr = re.search(r'תרגום:?\s*(.*?)(?:,\s*בימוי|\s+אורך|$)', tx)
            if dd:
                cr += [[n.strip(), 'director', ''] for n in dd.group(1).split(',') if n.strip()]
            if tr:
                cr += [[n.strip(), 'other', 'תרגום'] for n in tr.group(1).split(',') if n.strip()]
            og = re.search(r'<meta[^>]+property=["\']og:image["\'][^>]+content=["\'](https?://[^"\']+)', h)
            poster = og.group(1) if og and '/images/movies/' in og.group(1) else ''  # not the site logo
            prod = {'title': norm(t.group(1)) if t else mid, 'y1': int(yr.group(1)) if yr else None, 'kind': 'סרט', 'cr': cr,
                    'url': f'https://www.seret.co.il/movies/s_movies.asp?mid={mid}', 'poster_il': poster}
        cache[mid] = {'at': time.time(), 'prod': prod, 'pv': 2}
        save_cache('seret', cache)
    return [v['prod'] for v in cache.values() if v.get('prod')], 'סרט'

# ---------------------------------------------------------------- hebrew wikipedia
def src_wiki(limit):
    cache = load_cache('wiki')
    api = 'https://he.wikipedia.org/w/api.php'
    titles, off = [], 0
    while off is not None and len(titles) < 500:
        q = {'action': 'query', 'list': 'search', 'srsearch': 'insource:"==מדבבים" OR insource:"== מדבבים"', 'srlimit': '100', 'sroffset': off, 'format': 'json'}
        d = json.loads(get(api + '?' + urllib.parse.urlencode(q), 'utf-8', delay=0.5))
        titles += [s['title'] for s in d['query']['search']]
        off = d.get('continue', {}).get('sroffset')
    log('wiki: articles', len(titles))
    for t in titles[: limit or 500]:
        if t in cache and time.time() - cache[t].get('at', 0) < 14 * 86400:
            continue
        q = {'action': 'parse', 'page': t, 'prop': 'wikitext', 'format': 'json'}
        try:
            w = json.loads(get(api + '?' + urllib.parse.urlencode(q), 'utf-8', delay=0.3))['parse']['wikitext']['*']
        except Exception as e:
            log('wiki error', t, e); continue
        m = re.search(r'==\s*מדבבים[^=]*==(.*?)(?:\n==[^=]|$)', w, re.S)
        cr = []
        if m:
            for line in m.group(1).split('\n'):
                line = line.strip()
                if not line.startswith('*'):
                    continue
                s = wt_clean(line.lstrip('*'))
                mm = re.match(r'(.+?)\s*[-–—:]\s*(.+)', s)
                if ' בתפקיד ' in s:
                    a, b = s.split(' בתפקיד ', 1)
                elif mm:
                    a, b = mm.group(1), mm.group(2)
                else:
                    continue
                a, b = norm(re.sub(r'\(.*?\)', '', a)), norm(re.sub(r'\(.*?\)', '', b))
                if a in KNOWN:
                    cr.append([a, 'cast', b])
                elif b in KNOWN:
                    cr.append([b, 'cast', a])
        if len(cr) < 2:
            cr = []
        yr = re.search(r'שנת הפקה\s*=\s*.*?((?:19|20)\d\d)', w)
        cache[t] = {'at': time.time(), 'prod': {'title': re.sub(r'\s*\([^)]*\)$', '', t), 'y1': int(yr.group(1)) if yr else None, 'kind': 'סרט',
                    'cr': cr, 'url': 'https://he.wikipedia.org/wiki/' + urllib.parse.quote(t.replace(' ', '_'))} if cr else None}
        save_cache('wiki', cache)
    return [v['prod'] for v in cache.values() if v.get('prod')], 'ויקיפדיה'

# ---------------------------------------------------------------- hot cinema (titles only)
def src_hotcinema(limit):
    cache = load_cache('hotcinema')
    try:
        h = html.unescape(get('https://hotcinema.co.il/', 'utf-8'))
        showing = set()
        for mid, slug in set(re.findall(r'/movie/(\d+)/([^"\'#\s]+)', h)):
            showing.add(mid)
            if mid in cache and cache[mid].get('v') == 3:
                continue
            slug = urllib.parse.quote(slug, safe='%:-_.&')
            p = html.unescape(get(f'https://hotcinema.co.il/movie/{mid}/{slug}', 'utf-8'))
            t = re.search(r'הוט סינמה \| (.*?)</title>', p, re.S)
            title = norm(t.group(1)) if t else ''
            prem = re.search(r'בכורה:\s*(\d\d)\.(\d\d)\.(\d{4})', text(p))
            hebrew_dub = 'מדובב' in title and not re.search(r'מדובב\s+ל(?!עברית)', title)
            # the cinema's own poster (the big one on the film page); always the right film, unlike a name search
            img = re.search(r'(?:https://hotcinema\.co\.il)?/images/([^"\'?\s]+\.(?:jpe?g|png|webp))\?w=314', p)
            cache[mid] = {'v': 3, 'prod': {'poster': 'https://hotcinema.co.il/images/' + urllib.parse.quote(img.group(1)) if img else '', 'poster_sure': bool(img),'title': norm(re.sub(r'\s*[-–]?\s*מדובב לעברית', '', title)), 'y1': int(prem.group(3)) if prem else None, 'kind': 'סרט',
                          'premiere': f'{prem.group(3)}-{prem.group(2)}-{prem.group(1)}' if prem else '',
                          'cr': [], 'url': f'https://hotcinema.co.il/movie/{mid}/{slug}'} if hebrew_dub else None}
            save_cache('hotcinema', cache)
        for mid, v in cache.items():
            if v.get('prod'):
                # on the cinema's front page right now - which also lists films still to come, so only once the premiere has passed
                pr = v['prod'].get('premiere') or ''
                v['prod']['now'] = mid in showing and (not pr or pr <= time.strftime('%Y-%m-%d'))
        save_cache('hotcinema', cache)
    except Exception as e:
        log('hotcinema error', e)
    # "סינמה נוסטלגיה - אלאדין 1992" is an old dub screened again, not a new dub (Elior 26.12)
    RERUN = re.compile(r'^(?:סינמה\s*נוסטלגיה|נוסטלגיה|הקרנה חוזרת|הקרנה מיוחדת)\b')
    return [v['prod'] for v in cache.values() if v.get('prod') and not RERUN.search(v['prod'].get('title') or '')], 'הוט סינמה'

def tmdb_queries(p):
    qs = []
    for raw in [p.get('orig') or '', p['title']]:
        raw = re.sub(r'\s*\((?:19|20)\d\d\)\s*$', '', raw)  # "シャーマンキング (2001)": the year only tells two shows apart
        for part in re.split(r'\s+/\s+|\.{3,}', raw):
            part = re.sub(r'^[^:]{2,20}:\s*(?=\S)', lambda m: m.group(0) if len(part) < 25 else '', part).strip(' .')
            for q in (part, re.split(r'\s+[-–:]\s+', part)[0]):
                q = q.strip(' .')
                if len(q) > 1 and q not in qs:
                    qs.append(q)
    return qs[:5]

TMDB_CAND = {}  # the closest TMDB title that wasn't sure enough, for the poster review queue

def tmdb_find(p, tm):
    TMDB_CAND.clear()
    first = 'tv' if p.get('kind') in ('סדרה', 'תוכנית') else 'movie'
    kinds = [first, 'movie' if first == 'tv' else 'tv']
    eps = int(re.sub(r'\D', '', str(p.get('eps') or '')) or 0)  # eps can come as text ("52")
    if first == 'tv' and eps > 1:
        kinds = ['tv']  # a series with episodes never takes a film's poster ("הרפתקאות טינטין" 2017 got Spielberg's film)
    names = {tkey(x) for x in [p['title'], p.get('orig') or ''] + tmdb_queries(p) if x}
    # a new dub of an old show ("שאמאן קינג", NDG 2026) is searched by the show's own year when the wiki gives it
    oy = re.search(r'\(((?:19|20)\d\d)\)\s*$', p.get('orig') or '')
    ref = int(oy.group(1)) if oy else p.get('y1')
    for q in tmdb_queries(p):
        for kind in kinds:
            for year in ([ref, None] if ref else [None]):
                args = {'query': q, 'language': 'he-IL', 'include_adult': 'false'}
                if year:
                    args['primary_release_year' if kind == 'movie' else 'first_air_date_year'] = year
                try:
                    res = tm('/search/' + kind, **args).get('results', [])
                except Exception as e:
                    log('tmdb error', e); res = []
                time.sleep(0.05)
                for r0 in res[:5]:
                    if not r0.get('poster_path'):
                        continue
                    d = (r0.get('release_date') or r0.get('first_air_date') or '')[:4]
                    # the year must fit (a dub can come out a few years after the original)
                    # a series can be dubbed decades after it first aired (Tintin 1991, dubbed 2017)
                    if ref and d.isdigit() and not (-1 <= ref - int(d) <= (40 if kind == 'tv' and not year else 6)):
                        continue
                    if ref and not d.isdigit():
                        continue
                    # and the name must really match, not just contain a word ("North" is not "North by Northwest")
                    got = {tkey(r0.get(k) or '') for k in ('title', 'original_title', 'name', 'original_name')}
                    # the name must match exactly ("Dodo" is not "Doozie's Doghouse"); with the year and the right kind
                    # (series for a series) one name may hold the other ("Doraemon" / "Doraemon (2005)")
                    if not (names & got):
                        # not sure enough to use alone: kept as a suggestion for Elior to approve in the admin page
                        if year and kind == first and not TMDB_CAND:
                            TMDB_CAND.update({'p': r0['poster_path'], 'n': r0.get('name') or r0.get('title') or '',
                                              'o': r0.get('original_name') or r0.get('original_title') or '', 'y': d})
                        continue
                    he = hebrew_poster(tm, kind, r0)
                    return ('he:' + he) if he else r0['poster_path']
    return ''

def hebrew_poster(tm, kind, r0):
    # the Israeli poster when TMDB has one (Netflix Israel, cinema posters), else the default one
    try:
        imgs = tm(f'/{kind}/{r0["id"]}/images', include_image_language='he').get('posters', [])
        he = sorted((x for x in imgs if x.get('iso_639_1') == 'he'), key=lambda x: -(x.get('vote_average') or 0))
        return he[0]['file_path'] if he else ''
    except Exception:
        return ''

def tmdb_meta(p, tm):
    names = {tkey(x) for x in [p['title'], p.get('orig') or ''] if x}
    best = None
    for kind in ('movie', 'tv'):
        args = {'query': p['title'], 'language': 'he-IL', 'include_adult': 'false'}
        if p.get('y1'):
            args['primary_release_year' if kind == 'movie' else 'first_air_date_year'] = p['y1']
        try:
            res = tm('/search/' + kind, **args).get('results', [])
        except Exception:
            res = []
        time.sleep(0.05)
        for r0 in res[:5]:
            got = {tkey(r0.get(k) or '') for k in ('title', 'name')}
            if names & got:
                d = (r0.get('release_date') or r0.get('first_air_date') or '')[:4]
                cand = {'y1': int(d) if d.isdigit() else None, 'orig': r0.get('original_title') or r0.get('original_name') or '',
                        'kind': 'סרט' if kind == 'movie' else 'סדרה', 'pop': r0.get('popularity') or 0, 'id': r0.get('id'), 'tk': kind}
                if not best or cand['pop'] > best['pop']:
                    best = cand
                break
    return best or {}

def official_names(prods, tm, cache):
    """The wiki's other name becomes the main one when TMDB's Hebrew name is the same
    ("שכחו את מיקי בבית" -> "מיקי - שכחו אותי בבית": the poster, TMDB and the wiki's other name agree).
    The old name stays as another name, for search and for old links."""
    n = 0
    for p in prods:
        alts = [x.strip() for x in re.split(r'\s*(?:/|,|<br\s*/?>)\s*', p.get('title_other') or '') if x.strip()]
        alts = [x for x in alts if re.search(r'[\u0590-\u05FF]', x) and tkey(x) != tkey(p['title'])]
        if not alts or not p.get('orig'):
            continue
        ck = f"name|{p['title']}|{p.get('y1') or ''}|{'/'.join(alts)}"
        if ck not in cache:
            he = []
            orig = re.sub(r'\s*\((?:19|20)\d\d\)\s*$', '', p['orig'])
            for kind in ('movie', 'tv'):
                try:
                    res = tm('/search/' + kind, query=orig, language='he-IL', include_adult='false').get('results', [])
                except Exception:
                    res = []
                time.sleep(0.05)
                for r0 in res[:8]:
                    if tkey(r0.get('original_title') or r0.get('original_name') or '') != tkey(orig):
                        continue
                    d = (r0.get('release_date') or r0.get('first_air_date') or '')[:4]
                    if p.get('y1') and d.isdigit() and not (-1 <= p['y1'] - int(d) <= 6):
                        continue
                    he.append(r0.get('title') or r0.get('name') or '')
            cache[ck] = next((a for a in alts if any(tkey(a) == tkey(h) for h in he)), '')
        if cache[ck]:
            p['aka'] = list(dict.fromkeys([p['title']] + (p.get('aka') or [])))
            p['title'] = cache[ck]; n += 1
    log('official names from the wiki + TMDB:', n)

def short_plot(t):
    """TMDB overviews run long; the site's plots are a line or two (Elior 28.12): whole sentences up to ~170 characters"""
    t = re.sub(r'\s+', ' ', t or '').strip()
    S = re.split(r'(?<=[.!?])\s+', t)
    out = ''
    for x in S:
        if out and (len(out) >= 60 or len(out) + 1 + len(x) > 170):
            break
        out = (out + ' ' + x).strip()
    return out if len(out) <= 200 else out[:out.rfind(' ', 0, 170)].rstrip(',;:-') + '...'

def add_tmdb_plots(prods, limit=700):
    """a Hebrew plot from TMDB for a dubbed title that has none (Elior 28.12): only when TMDB has the same original name
    and a year within one of ours, and a Hebrew overview; nothing guessed. Cached, so a title is asked once."""
    key = os.environ.get('TMDB_KEY', '').strip()
    if not key:
        return 0
    cache = load_cache('tmdb')
    auth = {'Authorization': 'Bearer ' + key} if len(key) > 40 else {}
    def tm(path, **q):
        if not auth:
            q['api_key'] = key
        url = 'https://api.themoviedb.org/3' + path + '?' + urllib.parse.urlencode(q)
        req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': 'application/json', **auth})
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.loads(r.read().decode())
    nk = lambda x: re.sub(r'[^0-9a-z\u0590-\u05ff]+', '', (x or '').lower())
    asked = filled = 0
    for p in prods:
        if p.get('plot') or not p['cr'] or not p.get('orig') or not p.get('y1'):
            continue
        orig = re.sub(r'\s*\((?:19|20)\d\d\)\s*$', '', p['orig']).strip()
        ck = f"plot|{p['title']}|{p.get('y1')}|v1"
        if ck not in cache:
            if asked >= limit:
                continue
            asked += 1
            got = ''
            kinds = ['tv', 'movie'] if p.get('kind') == 'סדרה' else ['movie', 'tv'] if p.get('kind') == 'סרט' else ['tv', 'movie']
            try:
                for kd in kinds:
                    res = tm(f'/search/{kd}', query=orig, language='he-IL', include_adult='false').get('results') or []
                    for r in res[:8]:
                        on = r.get('original_name') or r.get('original_title') or ''
                        en = r.get('name') or r.get('title') or ''
                        yr = (r.get('first_air_date') or r.get('release_date') or '')[:4]
                        if not yr.isdigit() or abs(int(yr) - int(p['y1'])) > 1:
                            continue
                        if nk(on) != nk(orig) and nk(en) != nk(orig):
                            continue
                        ov = (r.get('overview') or '').strip()
                        if ov and re.search('[\u0590-\u05FF]', ov):
                            got = ov
                        break
                    if got:
                        break
            except Exception:
                continue  # asked again another night
            cache[ck] = got
            if asked % 100 == 0:
                save_cache('tmdb', cache)
        if cache.get(ck):
            p['plot'] = short_plot(cache[ck]); filled += 1
    save_cache('tmdb', cache)
    log('tmdb: plots filled', filled, '(asked', asked, ')')
    return filled

def add_tmdb_posters(prods, limit=2600):
    key = os.environ.get('TMDB_KEY', '').strip()
    if not key:
        log('tmdb: no TMDB_KEY, skipped'); return 0
    cache = load_cache('tmdb')
    auth = {'Authorization': 'Bearer ' + key} if len(key) > 40 else {}
    def tm(path, **q):
        if not auth:
            q['api_key'] = key
        url = 'https://api.themoviedb.org/3' + path + '?' + urllib.parse.urlencode(q)
        req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': 'application/json', **auth})
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.loads(r.read().decode())
    done = 0
    # details that are missing (year, original title, film or series): fill them from TMDB when the name matches exactly.
    # This has its own budget, so a long poster backlog never starves it.
    filled = 0
    for p in prods:
        if p.get('y1') and p.get('orig') and p.get('kind') in ('סרט', 'סדרה'):
            continue
        mk = f"meta|{p['title']}|{p.get('y1') or ''}"
        if mk not in cache:
            if done >= limit:
                continue
            cache[mk] = tmdb_meta(p, tm); done += 1
        m = cache.get(mk) or {}
        if m:
            if not p.get('y1') and m.get('y1'):
                p['y1'] = m['y1']
            if not p.get('orig') and m.get('orig'):
                p['orig'] = m['orig']
            if p.get('kind') not in ('סרט', 'סדרה') and m.get('kind'):
                p['kind'] = m['kind']
            filled += 1
    log('tmdb: details filled for', filled)
    # posters come after the details, so a title whose year TMDB just filled is searched with that year
    done = 0
    for p in prods:
        if p.get('poster'):
            continue
        ck = f"{p['title']}|{p.get('y1') or ''}"
        ck2 = ck + ('|v13' if re.search(r'\((?:19|20)\d\d\)\s*$', p.get('orig') or '') else '|v12')  # v8/v9: the name must match even with a year; v9 searched by the show's own year
        if ck2 not in cache:
            if done >= limit:
                continue
            cache[ck2] = tmdb_find(p, tm); done += 1
            if not cache[ck2] and TMDB_CAND:
                cache['cand|' + ck2] = dict(TMDB_CAND)
            if done % 100 == 0:
                save_cache('tmdb', cache)
        if cache[ck2]:
            v = cache[ck2]
            p['poster'] = 'https://image.tmdb.org/t/p/w342' + v.replace('he:', '', 1)
            if v.startswith('he:'):
                p['poster_he'] = True
    # posters for the review queue: titles still without one, with TMDB's closest match
    cands = {}
    for p in prods:
        if p.get('poster') or not p['cr']:
            continue
        ck = f"{p['title']}|{p.get('y1') or ''}"
        c = cache.get('cand|' + ck + ('|v13' if re.search(r'\((?:19|20)\d\d\)\s*$', p.get('orig') or '') else '|v12'))
        if c:
            cands[ck] = c
    json.dump(cands, open(os.path.join(ROOT, 'public', 'poster-cands.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    log('poster suggestions for review:', len(cands))
    official_names(prods, tm, cache)
    # where it streams in Israel right now (TMDB watch providers, region IL): Disney+, Netflix and so on
    PROV = {'netflix': 'נטפליקס', 'disney plus': 'Disney+', 'apple tv plus': 'Apple TV+', 'apple tv+': 'Apple TV+', 'amazon prime video': 'Amazon Prime Video',
            'hot': 'HOT', 'yes': 'yes', 'partner tv': 'Partner TV', 'cellcom tv': 'Cellcom TV', 'max': 'HBO Max', 'hbo max': 'HBO Max', 'sting tv': 'STING+'}
    pv = 0
    year_now = datetime.datetime.utcnow().year
    for p in prods:
        if not p['cr'] or (p.get('y1') or 0) < year_now - 12:
            continue
        mk = f"meta|{p['title']}|{p.get('y1') or ''}"
        if mk not in cache or (cache[mk] and 'id' not in cache[mk]):
            if done >= limit:
                continue
            cache[mk] = tmdb_meta(p, tm); done += 1
        m = cache.get(mk) or {}
        if not m.get('id'):
            continue
        wk = f"watch|{m['tk']}|{m['id']}"
        w = cache.get(wk)
        if not w or time.time() - w.get('at', 0) > 20 * 86400:
            if done >= limit:
                continue
            try:
                res = tm(f"/{m['tk']}/{m['id']}/watch/providers").get('results', {}).get('IL', {})
                names = [x.get('provider_name', '') for x in res.get('flatrate', [])]
            except Exception:
                names = []
            w = cache[wk] = {'at': time.time(), 'p': names}; done += 1
            time.sleep(0.05)
        add = [PROV.get(n.lower(), '') for n in w.get('p', [])]
        add = [a for a in add if a]
        if add:
            chans = list(dict.fromkeys((p.get('channels') or []) + add))
            if chans != (p.get('channels') or []):
                p['channels'] = chans; pv += 1
    log('tmdb: streaming services added for', pv)
    for k in [k for k in cache if not (k.endswith('|v12') or k.endswith('|v13') or k.startswith('cand|') or k.startswith('meta|') or k.startswith('watch|') or k.startswith('name|'))]:
        del cache[k]  # older, looser matches
    save_cache('tmdb', cache)
    log('tmdb: looked up', done)
    return done

SOURCES = {'dubdb': src_dubdb, 'edb': src_edb, 'seret': src_seret, 'movieland': src_movieland, 'wiki': src_wiki, 'hotcinema': src_hotcinema, 'cartoons': src_cartoons}

# ---------------------------------------------------------------- merge
def merge(base, found):
    prods, srcs = base['prods'], base['src']
    sidx = {(s['l'], s['u']): i for i, s in enumerate(srcs)}
    def src(label, url):
        k = (label, url)
        if k not in sidx:
            sidx[k] = len(srcs); srcs.append({'l': label, 'u': url, 'n': ''})
        return sidx[k]
    by = {}
    for p in prods:
        by.setdefault(tkey(p['title']), []).append(p)
    added_p = added_c = 0
    for label, items in found:
        for it in items:
            if not it or not it.get('title'):
                continue
            cands = by.get(tkey(it['title']), [])
            # an archive title with no year matches any source, but not two sources far apart in years: those are two dubs
            # ("אווטאר" 2006 on Nickelodeon / 2024 live action on Netflix); the second one becomes its own title
            p = next((c for c in cands if not it.get('y1') or (not c.get('y1') and all(abs(y - int(it['y1'])) <= 3 for y in c.get('_my', [])))
                      or (c.get('y1') and abs(int(c['y1']) - int(it['y1'])) <= 1)), None)
            s = src(label, it.get('url', ''))
            if p is None:
                p = {'title': it['title'], 'base': it['title'], 'variant': '', 'y1': it.get('y1'), 'y2': it.get('y2'), 'ongoing': False,
                     'type': it.get('kind', ''), 'orig': it.get('orig', ''), 'plot': '', 'len': '', 'eps': '', 'genres': [], 'channels': [],
                     'studio': it.get('studio', ''), 'platform': it.get('platform', ''), 'cr': [], 'src': s, 'kind': it.get('kind', 'אחר'),
                     'id': len(prods)}
                if it.get('premiere'):
                    p['premiere'] = it['premiere']
                if it.get('title_other'):
                    p['title_other'] = it['title_other']
                if it.get('now'):
                    p['now'] = True
                if it.get('poster'):
                    p['poster'] = it['poster']
                prods.append(p); by.setdefault(tkey(p['title']), []).append(p); added_p += 1
            else:
                if it.get('y1'):
                    p.setdefault('_my', []).append(int(it['y1']))
                if it.get('poster') and (it.get('poster_sure') or not p.get('poster')):
                    p['poster'] = it['poster']
                for f in ('studio', 'platform', 'orig'):
                    if not p.get(f) and it.get(f):
                        p[f] = it[f]
                if not p.get('y2') and it.get('y2'):
                    p['y2'] = it['y2']
                if it.get('premiere') and not p.get('premiere'):
                    p['premiere'] = it['premiere']
                if it.get('title_other') and not p.get('title_other'):
                    p['title_other'] = it['title_other']
                if it.get('now'):
                    p['now'] = True
            have = {(c[0], c[1]) for c in p['cr']}
            have_names = {c[0] for c in p['cr']}
            mine = {}  # this source's own credits on this title, by (name, kind)
            if it.get('parts') and not p.get('parts'):
                p['parts'] = it['parts']
                p['studio'] = it.get('studio') or p.get('studio', '')
            for c0 in it['cr']:
                n, k, r = c0[:3]
                part = c0[3] if len(c0) > 3 else None
                n = norm(n)
                if not n:
                    continue
                if part is not None:  # a credit of one studio's part: mark the same credit from the archive with it
                    for ex in p['cr']:
                        if ex[0] == n and ex[1] == k and len(ex) < 5 and (not ex[2] or ex[2] == norm(r)):
                            ex[:] = (ex + [s])[:4] + [part]
                            if not ex[2] and r:
                                ex[2] = norm(r)
                            break
                    else:
                        p['cr'].append([n, k, norm(r), s, part]); have.add((n, k)); have_names.add(n); added_c += 1
                    continue
                if (n, k) in mine and r:
                    # the same source names this person for another character too (בורוטו: דניאל מגון is מיטסקי and נארוטו)
                    ex = mine[(n, k)]
                    if norm(r) not in [x.strip() for x in ex[2].split(' / ')]:
                        ex[2] = (ex[2] + ' / ' if ex[2] else '') + norm(r)
                    continue
                if (n, k) in have or (k == 'cast' and n in have_names and not r):
                    continue
                # fill a missing role on an existing credit instead of adding a duplicate
                ex = next((c for c in p['cr'] if c[0] == n and c[1] == k), None)
                if ex is not None:
                    continue
                p['cr'].append([n, k, norm(r), s]); have.add((n, k)); have_names.add(n); added_c += 1
                mine[(n, k)] = p['cr'][-1]
    # a yearless archive title that was split from a second dub years away gets the year of its own source,
    # so the two dubs don't end up with one title and one year (Avatar 2006 / 2024)
    for t, L in by.items():
        if len(L) > 1:
            for p in L:
                if not p.get('y1') and p.get('_my') and any(q is not p and q.get('y1') and all(abs(y - int(q['y1'])) > 3 for y in p['_my']) for q in L):
                    p['y1'] = min(p['_my'])
    return added_p, added_c

HEB = '\u0590-\u05FF'
def fix_punct(v, is_name):
    """Punctuation that a reversed RTL copy put on the wrong side moves back to the end."""
    v = (v or '').replace("''", '"').replace('[[', '').replace(']]', '').strip()
    v = re.sub(r'^[-\s]+', '', v) if is_name else v
    m = re.match(r"^(['!?.,:;]+)\s*(?=[" + HEB + "])", v)
    if m:
        v = v[m.end():] + m.group(1)
    if v.count('"') % 2 and v.startswith('"'):
        v = v[1:] + '"'
    return v.strip()

def spell_key(n):
    # same name written with or without the vowel letters י/ו (ריכליס / רכליס)
    n = re.sub(r"['\"]", '', n)
    # the first name must match exactly; only the surname may differ by inner י/ו
    w = n.split()
    return ' '.join([w[0]] + [x[:1] + re.sub('[יו]', '', x[1:-1]) + x[-1:] for x in w[1:]])

def only_vowel_letters_added(a, b):
    # b is a with some י/ו/geresh added (never a letter swapped: ליז and לוז stay two people)
    if len(a) > len(b):
        a, b = b, a
    i = 0
    for ch in b:
        if i < len(a) and a[i] == ch:
            i += 1
        elif ch not in "יו'\"":
            return False
    return i == len(a)

def pt(r):
    """Which studio's part of a two-studio dub a credit belongs to (None when the title has one)."""
    return r[4] if len(r) > 4 else None

# ---- an English-letter name ("Ravit Dor") that sounds like a Hebrew name already in the database ("רוית דור") ----
import difflib
HE={'ב':'B','ג':'G','ד':'D','ז':'Z','ח':'H','ט':'T','כ':'K','ך':'K','ל':'L','מ':'M','ם':'M','נ':'N','ן':'N','ס':'S','פ':'P','ף':'P','צ':'C','ץ':'C','ק':'K','ר':'R','ש':'S','ת':'T','ו':'','א':'','ה':'','ע':'','י':''}
def _he_sk(n):
    n=n.replace("ג'",'J').replace("צ'",'Q').replace("ז'",'J').replace("ו'",'B')
    # ו is a consonant (v) when doubled, first in a word, or before a vowel letter; ה is h except at a word's end
    n=re.sub('וו','B',n); n=re.sub(r'(^|\s)ו',r'\1B',n); n=re.sub('ו(?=[יאהע])','B',n)
    n=re.sub(r'ה(?![\u0590-\u05FF])','',n); n=n.replace('ה','h')
    return ' '.join(''.join(HE.get(ch,ch if ch in 'JQB' else 'H' if ch=='h' else '') for ch in w) for w in n.split())
def _en_sk(n):
    n=n.lower()
    n=re.sub(r"[^a-z ]","",n.replace('ä','a').replace('é','e'))
    for a,b in [('sch','S'),('sh','S'),('tch','Q'),('ch','H'),('kh','H'),('tz','C'),('ts','C'),('ph','P'),('th','T'),('ck','K'),('j','J'),('w','B'),('v','B'),('f','P'),('q','K'),('x','KS')]:
        n=n.replace(a,b)
    out=[]
    for w in n.split():
        s=''
        for i,ch in enumerate(w):
            if ch in 'aeiouy' or (ch=='h' and i==len(w)-1): continue
            m={'b':'B','g':'G','d':'D','z':'Z','t':'T','k':'K','c':'K','l':'L','m':'M','n':'N','s':'S','p':'P','r':'R','h':'H'}.get(ch,ch if ch.isupper() else '')
            if i and w[i-1]==ch: continue
            s+=m
        out.append(s)
    return ' '.join(out)
def _best(en, pool):
    e=_en_sk(en); ew=e.split()
    sc=[]
    for h,hs in pool:
        hw=hs.split()
        if len(hw)!=len(ew): continue
        if any(a and b and a[0]!=b[0] for a,b in zip(ew,hw)): continue
        rs=[difflib.SequenceMatcher(None,a,b).ratio() if (a or b) else 1 for a,b in zip(ew,hw)]
        sc.append((sum(rs)/len(rs),min(rs),h,rs[-1]))
    sc.sort(reverse=True)
    return sc[:3]

def sound_match(en,pool,cnt,skel):
    if len(en.split())<2: return None
    b=_best(en,pool)
    if not b or b[0][0]<0.9 or b[0][1]<0.85 or b[0][3]<0.9: return None
    top=[x for x in b if x[0]>b[0][0]-0.05]
    # two spellings of one Hebrew name (מעין / מעיין) tie: take the commoner one
    if len({skel[x[2]] for x in top})>1: return None
    return max(top,key=lambda x:cnt[x[2]])[2]

def hebrew_by_sound(prods):
    cnt = {}
    for p in prods:
        for c in p['cr']:
            cnt[c[0]] = cnt.get(c[0], 0) + 1
    pool = [(n, _he_sk(n)) for n in cnt if re.search('[\u0590-\u05FF]', n)]
    skel = dict(pool)
    to = {}
    for n in cnt:
        if not re.search('[\u0590-\u05FF]', n):
            h = sound_match(n, pool, cnt, skel)
            if h:
                to[n] = h
    for p in prods:
        for c in p['cr']:
            c[0] = to.get(c[0], c[0])
    log('english names matched to hebrew by sound:', len(to))

# names one letter apart that belong to different people (checked by hand), so the typo rule leaves them alone
NOT_SAME = {frozenset(x) for x in [('עדי מנור', 'עדי מור'), ('נועה מאור', 'נועה מנור'), ('ליאור חסון', 'ליאור חקון')]}

def merge_spellings(prods):
    cnt = {}
    for p in prods:
        for r in p['cr']:
            cnt[r[0]] = cnt.get(r[0], 0) + 1
    # "אביב ביקל-שגיא" / "אביב ביקל שגיא": a hyphen or a space between the names is the same person; keep the more common form
    joined = {}
    for n, c in cnt.items():
        k = re.sub(r'[\s\-־–]+', '', n)
        if k not in joined or c > cnt[joined[k]]:
            joined[k] = n
    for p in prods:
        for r in p['cr']:
            r[0] = joined[re.sub(r'[\s\-־–]+', '', r[0])]
    # "הדר שחף" and "הדר שחף-מעיין": the same person with and without an added surname. Names change both ways
    # (a surname added, or dropped again), so the name on their newest credit is the one shown
    allnames = {r[0] for p in prods for r in p['cr']}
    newest = {}
    for p in prods:
        y = p.get('y2') or p.get('y1') or 0
        for r in p['cr']:
            newest[r[0]] = max(newest.get(r[0], 0), y)
    same = {}
    for n in allnames:
        last = n.split()[-1] if n.split() else ''
        if '-' in last:
            base = n.rsplit('-', 1)[0]
            if base in allnames and len(base.split()) >= 2:
                keep = n if newest.get(n, 0) >= newest.get(base, 0) else base
                same[base] = same[n] = keep
    for p in prods:
        for r in p['cr']:
            r[0] = same.get(r[0], r[0])
    # "הילה מערבי" and "הילה מערבי אלמוג": one surname added with a space - the same person, newest name shown
    allnames = {r[0] for p in prods for r in p['cr']}
    for n in allnames:
        w = n.split()
        if len(w) >= 3:
            base = ' '.join(w[:-1])
            if base in allnames and not same.get(base) and not same.get(n):
                keep = n if newest.get(n, 0) >= newest.get(base, 0) else base
                same[base] = same[n] = keep
    for p in prods:
        for r in p['cr']:
            r[0] = same.get(r[0], r[0])
    # "רונה ברקמן" once, "רונה בקרמן" 430 times: a one-letter slip (or two swapped letters) in a rare spelling
    # of a well-known name is a typo, so it joins the common name
    cnt = {}
    for p in prods:
        for r in p['cr']:
            cnt[r[0]] = cnt.get(r[0], 0) + 1
    def near(a, b):
        if abs(len(a) - len(b)) > 1 or a == b:
            return False
        # a different first letter of a word (ערן צור / ערן מור) or a letter more at a word's end (גל לוי / גל לוין)
        # is usually another person, so only slips inside a word count
        def inner(t, i, end_ok):
            return i > 0 and t[i-1] != ' ' and (end_ok or (i + 1 < len(t) and t[i+1] != ' '))
        if len(a) == len(b):
            d = [i for i in range(len(a)) if a[i] != b[i]]
            if len(d) == 1:
                return inner(a, d[0], True)
            return len(d) == 2 and d[1] == d[0] + 1 and a[d[0]] == b[d[1]] and a[d[1]] == b[d[0]] and inner(a, d[0], False)
        s, l = (a, b) if len(a) < len(b) else (b, a)
        return any(l[:i] + l[i+1:] == s and inner(l, i, False) for i in range(len(l)))
    byfirst = {}
    for n, c in cnt.items():
        if len(n.split()) >= 2 and re.search('[\u0590-\u05FF]', n):
            byfirst.setdefault(n.split()[0], []).append(n)
    typo = {}
    for names in byfirst.values():
        for a in names:
            if cnt[a] > 3:
                continue
            big = [b for b in names if cnt[b] >= 10 and cnt[b] >= 8 * cnt[a] and len(b.split()) == len(a.split()) and near(a, b)]
            if len(big) == 1 and frozenset((a, big[0])) not in NOT_SAME:
                typo[a] = big[0]
    for p in prods:
        for r in p['cr']:
            r[0] = typo.get(r[0], r[0])
    cnt = {}
    for p in prods:
        for r in p['cr']:
            cnt[r[0]] = cnt.get(r[0], 0) + 1
    best = {}
    for n, c in cnt.items():
        if len(n.split()) < 2:
            continue
        k = spell_key(n)
        if k not in best or c > cnt[best[k]]:
            best[k] = n
    for p in prods:
        # inside one production, two spellings with the same consonants are the same person (קרוקט / קורקט)
        local = {}
        for r in p['cr']:
            if len(r[0].split()) >= 2:
                k = spell_key(r[0])
                if k not in local or cnt.get(r[0], 0) > cnt.get(local[k], 0):
                    local[k] = r[0]
        for r in p['cr']:
            if len(r[0].split()) >= 2:
                r[0] = local[spell_key(r[0])]
        seen, out = set(), []
        for r in p['cr']:
            if len(r[0].split()) >= 2:
                b = best.get(spell_key(r[0]), r[0])
                if only_vowel_letters_added(r[0], b):
                    r[0] = b
            key = (r[0], r[1], r[2] if len(r) > 2 else '', pt(r))
            if key in seen:
                continue
            # the same person twice in one kind, once without a role: keep the one with the role
            if len(r) > 2 and not r[2] and any(o[0] == r[0] and o[1] == r[1] and pt(o) == pt(r) for o in out):
                continue
            seen.add(key)
            out.append(r)
        out = [o for o in out if not (len(o) > 2 and not o[2] and any(x is not o and x[0] == o[0] and x[1] == o[1] and x[2] and pt(x) == pt(o) for x in out))]
        # a guest credit with no role, for someone already credited as a voice in the same production, says nothing new
        # the same voice written once in English letters and once in Hebrew ("Gilad Kletter" / "גלעד קלטר"): keep the Hebrew one
        heb_roles = {(x[1], x[2]) for x in out if len(x) > 2 and x[2] and re.search('[\u0590-\u05FF]', x[0])}
        out = [o for o in out if not (len(o) > 2 and o[2] and not re.search('[\u0590-\u05FF]', o[0]) and (o[1], o[2]) in heb_roles)]
        # the same voice twice, once as "טובי" and once as "טובי / דמויות שונות": the fuller role says it all
        def parts(x):
            return {t.strip() for t in re.split(r'\s*[/,]\s*', x[2])} if len(x) > 2 and x[2] else set()
        out = [o for o in out if not any(x is not o and x[0] == o[0] and x[1] == o[1] and pt(x) == pt(o) and parts(o) and parts(o) < parts(x) for x in out)]
        voices = {x[0] for x in out if x[1] == 'cast'}
        out = [o for o in out if not (o[1] == 'guest' and not (len(o) > 2 and o[2]) and o[0] in voices)]
        p['cr'] = out

INVIS = re.compile('[\u200b\u200c\u200d\u2060\ufeff\u200e\u200f\u202a-\u202e\u2066-\u2069]')
TITLE_FIX = {'לאן נעלמה כרמן סן דיאגו?': 'לאן נעלמה כרמן סאן-דייגו?', 'פנסטסי גול!': 'פנטסטי גול!'}  # Elior/Muse 28.12: as on the opening's logo

def clean_role(r):
    """Invisible characters out (a zero-width space made "צין-פאו" a different name from the picture's file, Muse 27.12),
    and a part said twice once ("ג'וליאנה / ג'וליאנה (דיבור)" -> "ג'וליאנה (דיבור)")."""
    if not r: return r
    r = re.sub(r'\s+', ' ', INVIS.sub('', r)).strip()
    parts = [x.strip() for x in r.split(' / ') if x.strip()]
    def fuller(x):  # "מוניק" said again as "מוניק (2023)": the fuller one, in the first one's place
        for y in parts:
            if y != x and y.startswith(x + ' ') and y[len(x) + 1:][:1] in '("': return y
        return x
    out = []
    for x in parts:
        x = fuller(x)
        if x not in out: out.append(x)
    return ' / '.join(out)

def clean_name(n):
    n = re.sub('[\u200b\u200c\u200d\u2060\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]', '', n)  # invisible direction marks make one name look like two
    n = re.sub(r'\[https?://\S+\s+([^\]]*)\]', r'\1', n)          # [url Label] -> Label
    n = re.sub(r'\{\{[^}]*\}\}|\{\{|\}\}', '', n)
    n = re.sub(r'\[?https?://\S+', ' ', n).replace('[', ' ').replace(']', ' ').replace('_', ' ')
    n = re.sub(r'^\s*actor\s*=\s*', '', n)
    n = re.sub(r'\s*\((?:19|20)\d\d(?:[-–](?:19|20)?\d\d)?\)\s*', ' ', n)  # "(2009)"
    n = n.split(' / ')[0]
    n = n.replace('\u2019', "'").replace('\u05f3', "'")
    n = re.sub(r'\s*\?+\s*$', '', n)                                  # "לורן סביר?"
    n = re.sub(r'\s+בית הפקה.*$', '', n)                              # "קובי אשל בית הפקה לדיבוב"
    m = re.match(r'^((?:[\u0590-\u05FF][\u0590-\u05FF\'"\-]*\s+){1,4}?[\u0590-\u05FF][\u0590-\u05FF\'"\-]*)\s+[A-Za-z].*[a-z]{3}.*\s.*$', n)
    if m and len(m.group(1).split()) >= 2:
        n = m.group(1)                                                # "טליה ברקאי not sure which episode..."
    words = n.split()
    heb = [w for w in words if re.search('[\u0590-\u05FF]', w)]
    if heb and len(heb) < len(words) and all(re.fullmatch(r"[A-Za-z.'\-]+", w) and re.search('[A-Za-z]', w) for w in words if w not in heb) and not all(len(w) <= 2 for w in words if w not in heb):  # "איל B" keeps its letter
        n = ' '.join(heb)  # "Nofar Glick נופר גליק" -> the Hebrew part
    n = re.sub(r"\s+'\s*", "'", n) if re.search(r"[\u0590-\u05FF] ' ", n) else n  # "צ ' רנר"
    w = n.split()
    if len(w) >= 3 and w[-1] in ('שח"ם', 'שחם'):
        w = w[:-1]
    if len(w) >= 4 and len(w) % 2 == 0 and sorted(w[:len(w)//2]) == sorted(w[len(w)//2:]):
        w = w[:len(w)//2]  # "תמיר גינזבורג גינזבורג תמיר"
    return ' '.join(w)

JUNK = re.compile(r'retained|^file\s*=|^https?:', re.I)

def split_people(prods):
    # a "name" that is really two or three people written together: split it when every part is a known person
    cnt = {}
    for p in prods:
        for r in p['cr']:
            cnt[r[0]] = cnt.get(r[0], 0) + 1
    known = {n for n, c in cnt.items() if c >= 2 and 2 <= len(n.split()) <= 3}
    def seg(words):
        if not words:
            return []
        for k in (3, 2):
            if len(words) >= k and ' '.join(words[:k]) in known:
                rest = seg(words[k:])
                if rest is not None:
                    return [' '.join(words[:k])] + rest
        return None
    def glued(n):
        w = n.split()
        for wi, word in enumerate(w):
            for k in range(2, len(word) - 1):
                a, b = ' '.join(w[:wi] + [word[:k]]), ' '.join([word[k:]] + w[wi + 1:])
                if a in known and b in known:
                    return [a, b]
        return None
    for p in prods:
        out = []
        for r in p['cr']:
            parts = None
            if r[0] not in known and cnt.get(r[0], 0) <= 2:
                if len(r[0].split()) >= 4:
                    parts = seg(r[0].split())
                if not parts and len(r[0].split()) >= 3:
                    parts = glued(r[0])
            if parts and len(parts) > 1:
                out += [[x] + list(r[1:]) for x in parts]
            else:
                out.append(r)
        p['cr'] = out

def fix_all(prods):
    for p in prods:
        out = []
        for r in p.get('cr', []):
            r = list(r)
            r[0] = fix_punct(clean_name(r[0]), True)
            if JUNK.search(r[0]):
                continue
            if len(r) > 2 and r[2]:
                r[2] = fix_punct(r[2], False)
            r[0] = re.sub(r'<!--|-->', '', r[0]).strip(' "')
            if re.search(r'[^\W\d_]', r[0]):
                out.append(r)
        p['cr'] = out
    split_people(prods)
    merge_spellings(prods)

# ---------------------------------------------------------------- cleanup after merging
CHANNEL = {'netflix': 'נטפליקס', 'hop!': 'הופ!', 'arutz hayeladim': 'ערוץ הילדים', 'disney channel': 'ערוץ דיסני',
           'disney channel (israel)': 'ערוץ דיסני', 'nickelodeon': 'ניקולודיאון', 'ניקלודיאון': 'ניקולודיאון', 'nickelodeon ישראל': 'ניקולודיאון',
           'disney jr.': "דיסני ג'וניור", 'disney junior': "דיסני ג'וניור", 'זום': 'ZOOM', 'zoom': 'ZOOM',
           'yes vod': 'yes VOD', 'yesvod': 'yes VOD', 'logi': 'לוגי', 'channel 2': 'ערוץ 2', 'nick jr.': "ניק ג'וניור",
           'israeli educational television': 'חינוכית', 'junior': "ערוץ ג'וניור", 'bigi': 'BIGI', 'amazon prime': 'Amazon Prime Video',
           'amazon prime video': 'Amazon Prime Video', 'disney+ (hotstar x)': 'Disney+', 'israeli television': 'ערוץ 1', 'קולנוע בישראל': 'קולנוע', 'israeli cinemas': 'קולנוע', 'cinema': 'קולנוע', 'theatrical': 'קולנוע',
           # left in English by the wiki: Channel 6 was the Israeli kids' channel
           'channel 6': 'ערוץ הילדים', 'channel 1': 'ערוץ 1', 'channel 10': 'ערוץ 10', 'experimental channel 2': 'ערוץ 2 הניסיוני',
           'kan educational': 'כאן חינוכית', 'educational 23': 'חינוכית 23', 'jetix': "ג'טיקס", 'nick jr. (israel)': "ניק ג'וניור",
           "ג'וניור": "ערוץ ג'וניור", 'hop! israeli childhood': 'הופ! ילדות ישראלית', 'hot vod': 'HOT VOD', 'free tv': 'FreeTV',
           'disney+ (global)': 'Disney+', 'kan box': 'כאן BOX', 'fox kids': 'פוקס קידס', 'yoyo': 'יויו'}

def norm_channel(t):
    t = re.sub(r'<!--.*$|-->', '', t).replace('׳', "'").strip(' -')
    return CHANNEL.get(t.lower(), t)

def tidy_text(v):
    if not v:
        return v
    v = re.sub(r'\.{4,}', '...', v)
    v = re.sub(r'(?<=\S)\.{3}(?=[\u0590-\u05FF])', '... ', v)
    v = re.sub(r'"{2,}', '"', v)
    v = re.sub(r':(?=[\u0590-\u05FFA-Za-z])', ': ', v)
    if v.count('(') > v.count(')'):
        v = v.rstrip() + ')'
    return re.sub(r'\s{2,}', ' ', v).strip()

SEQ = r'(?:Z|GT|GX|II|III|IV|X|3D)'
# a source's misspelling of a title another source spells right; joined by merge_duplicate_titles afterwards
TITLE_SPELL = {'היה היה סטודיו': 'היו היה סטודיו',
    'קרוקודיל לייל': 'קרוקודייל לייל',
    'מועדון ווינX': 'מועדון ווינקס',
    'מועדון ווינX - במעמקי הים הקסום': 'מועדון ווינקס: במעמקי הים הקסום',
    'מועדון ווינX - הרפתקה קסומה': 'מועדון ווינקס: הרפתקה קסומה',
    'מועדון ווינX - סוד הממלכה האבודה': 'מועדון ווינקס: סוד הממלכה האבודה',
    'העולם של ווינX': 'עולם הווינקס',
    "אלוויןן!!! והצ'יפמאנקס": "אלוויןןן!!! והצ'יפמאנקס",
    'סוניק הקיפוד': 'סוניק',
    'בזיל הבלש הגדו': 'בזיל הבלש הגדול'}

def fix_title(t):
    t = tidy_text(t)
    t = TITLE_SPELL.get(t, t)
    t = re.sub(r'\s*\((?:19|20)\d\d\)\s*$', '', t)      # "גארפילד: הסרט (2024)" - the year is shown anyway
    t = re.sub(r'^\((?:19|20)\d\d\)\s*', '', t)
    # visual-order leftovers: "Z דרגון בול" -> "דרגון בול Z", "GX !יו־גי־הו" -> "יו־גי־הו! GX"
    m = re.match(r'^(' + SEQ + r')\s+(.*[\u0590-\u05FF].*)$', t)
    if m and not re.search('[A-Za-z]', m.group(2)):
        t = m.group(2) + ' ' + m.group(1)
    t = re.sub(r'(^|\s)([!?]+)([\u0590-\u05FF][^\s]*)', lambda m: m.group(1) + m.group(3) + m.group(2), t)
    return t

FOREIGN_DUB = re.compile(r'מדובב\s+ל(?!עברית)[\u0590-\u05FF]+')

def loose_key(t):
    t = re.sub(r'\([^)]*\)', ' ', t)
    t = t.replace(',000', ' אלף ').replace('000', ' אלף ')
    t = re.sub(r'[^\w\s]', ' ', t).lower()
    words = [w[:1] + re.sub('[יו]', '', w[1:]) for w in t.split()]
    return ' '.join(sorted(words))

def merge_duplicate_titles(prods):
    """One dub listed twice under two spellings ("תעלול של מרוץ" / "תעלול של מירוץ", "מואנה 2" / "2 מואנה"): join them."""
    groups = {}
    for p in prods:
        # "אנגרי בירדס - הסרט 3" / "אנגרי בירדס 3": the word "הסרט" tells no film apart from itself
        groups.setdefault(loose_key(re.sub(r'(?<!\S)הסרט(?!\S)', ' ', p['title'])), []).append(p)
    gone = set()
    joined = 0
    for g in groups.values():
        if len(g) < 2:
            continue
        g.sort(key=lambda q: -len(q['cr']))
        for i, a in enumerate(g):
            if id(a) in gone:
                continue
            for b in g[i + 1:]:
                if id(b) in gone:
                    continue
                ka, kb = a.get('kind'), b.get('kind')
                if ka and kb and ka != kb:
                    continue  # "בלואי: הסרט" is not the series "בלואי"
                ya, yb = a.get('y1'), b.get('y1')
                oa, ob = tkey(a.get('orig') or ''), tkey(b.get('orig') or '')
                # one source gives the film's own year (2020), another the year of the Hebrew dub (2022):
                # with the very same original title, a few years apart is still one dub
                if ya and yb and abs(ya - yb) > (3 if oa and oa == ob else 1):
                    continue
                # a yearless archive title already tied to a source years away from the other one: two dubs (Avatar)
                if (not ya and yb and any(abs(y - yb) > 3 for y in a.get('_my', []))) or (not yb and ya and any(abs(y - ya) > 3 for y in b.get('_my', []))):
                    continue
                if oa and ob and oa != ob and not (oa in ob or ob in oa):
                    continue  # different originals (Spider-Woman is not Spider-Man)
                na = {c[0] for c in a['cr'] if c[1] in ('cast', 'guest')}
                nb = {c[0] for c in b['cr'] if c[1] in ('cast', 'guest')}
                if b['cr'] and len(na & nb) < 2 and not (len(na & nb) >= 1 and min(len(na), len(nb)) <= 2):
                    continue  # two different dubs that happen to share a name
                have = {(c[0], c[1]) for c in a['cr']}
                for c in b['cr']:
                    ex = next((x for x in a['cr'] if x[0] == c[0] and x[1] == c[1]), None)
                    if ex is None:
                        a['cr'].append(c)
                    elif len(c) > 2 and c[2] and not (len(ex) > 2 and ex[2]):
                        ex[2] = c[2]
                for f in ('poster', 'orig', 'plot', 'studio', 'platform', 'y1', 'y2', 'premiere', 'eps', 'len', 'now', 'parts', 'title_other'):
                    if not a.get(f) and b.get(f):
                        a[f] = b[f]
                if a.get('y1') and b.get('y1'):
                    a['y1'] = min(a['y1'], b['y1'])
                a['channels'] = sorted(set(a.get('channels') or []) | set(b.get('channels') or []))
                if re.match(r'^\d', a['title']) and re.search(r'\d$', b['title']):
                    a['title'] = b['title']  # "2 מואנה" is a reversed "מואנה 2"
                elif not a['cr'] and b['cr']:
                    a['title'] = b['title']
                if a.get('variant') == 'דיבוב עברי':
                    a['variant'] = ''  # every dub here is Hebrew; it tells nothing apart
                log('  joined:', a['title'], a.get('y1'), '<-', b['title'], b.get('y1'))
                gone.add(id(b)); joined += 1
    prods[:] = [p for p in prods if id(p) not in gone]
    log('joined duplicate titles:', joined)

def clean_titles(prods):
    keep = []
    for p in prods:
        if not p['cr'] and FOREIGN_DUB.search(p['title']):
            continue  # a dub into another language, not Hebrew
        p['title'] = fix_title(p['title'])
        for f in ('plot',):
            if p.get(f):
                p[f] = tidy_text(p[f])
        for c in p['cr']:
            if len(c) > 2 and c[2]:
                c[2] = tidy_text(c[2])
        toks = [norm_channel(t) for t in re.split(r'\s*[,/]\s*', p.get('platform') or '') if t.strip()]
        chans = [norm_channel(t) for t in (p.get('channels') or [])]
        allc = list(dict.fromkeys([c for c in chans + toks if c]))
        p['channels'] = allc
        p['platform'] = ', '.join(allc)
        keep.append(p)
    prods[:] = keep
    finish_titles(prods)

# one studio written many ways (Hebrew, short form, a "Ltd.") gets one name, so it has one studio page
STUDIO_CANON = {
    'וידאופילם אינטרנשיונל': 'Videofilm International',
    'אולפני דאבידאב': 'DubiDub Studios', 'אולפני דאבי דאב': 'DubiDub Studios', 'dubidub': 'DubiDub Studios',
    'DubiDub Studios / אולפני דאבי דאב': 'DubiDub Studios',
    'אולפני אלרום': 'Elrom Studios', 'Elrom': 'Elrom Studios', 'Elrom Studios / אולפני אלרוס': 'Elrom Studios', 'אלרום אולפני': 'Elrom Studios',
    # Elrom's dubbing arm was also called Perfect Voices - one studio (Elior, Dec 2026)
    'Elrom / Perfect Voices': 'Elrom Studios', 'Elrom Studios / Elrom Perfect Voices': 'Elrom Studios',
    'Elrom Perfect Voices': 'Elrom Studios', 'Perfect Voices': 'Elrom Studios', 'אולפני פרפקט וויסס': 'Elrom Studios',
    # Elrom bought Ulpaneto in 1996, after Yoni Chen's death: "Elrom-Ulpaneto" is Elrom; Ulpaneto (1991-95) stays its own studio
    'Elrom-Ulpaneto': 'Elrom Studios',
    # "Dub Studios" (אולפני דאב, 1998-2001) is NOT DubiDub: its own name on the wiki, never on DubiDub's page
    'N.L.S Studios': 'N.L.S. Studios', 'NLS Studios': 'N.L.S. Studios',
    'N.L.S Recording Dubbing & Subtitles Studios Ltd.': 'N.L.S. Studios', 'N.L.S Dubbing & Subtitles Studios Ltd.': 'N.L.S. Studios',
    'V.S.I. Tel Aviv': 'VSI Tel Aviv', 'Raz Films': 'Raz Films Ltd.',
    'Ullman Media Ltd.': 'Ullman Media', 'Ullman Media Inc.': 'Ullman Media', 'אולמן מדיה בע"מ': 'Ullman Media',
    'Ullman Media/VSI Tel Aviv': 'Ullman Media, VSI Tel Aviv', 'Ullman Media / VSI Tel Aviv': 'Ullman Media, VSI Tel Aviv',
    'N.L.S. Studios/Ullman Media': 'N.L.S. Studios, Ullman Media',
    'תומיתות': 'Tomitoot Productions', 'Tomitoot Dubbing Studios': 'Tomitoot Productions',
    'Ulpaneto': 'Ulpaneto Ltd.', 'SC PRODUB ISRAEL': 'SC Produb', 'באולפני זזה': 'Zaza Studios',
    'Elrom Studios - Perfect Voices': 'Elrom Studios', 'אן די גיי סטודיוס': 'NDG Studios', 'דאבידאב': 'DubiDub Studios',
    'Zinko Productions Inc.': 'Zinko Studios', 'אולפני תות': 'Tomitoot Productions', 'Tomitoot': 'Tomitoot Productions',
    'אולפני אלרוס': 'Elrom Studios', 'אולפני קולינור': 'Kolinor Studios',
}

def fix_platform(p):
    # also catches channel names that only show up after titles are joined, and the channel of each dub version
    chans = list(dict.fromkeys(c for c in (norm_channel(x) for x in (p.get('channels') or []) + re.split(r'\s*,\s*', p.get('platform') or '')) if c))
    p['channels'] = chans; p['platform'] = ', '.join(chans)
    for part in p.get('parts') or []:
        if part.get('channel'):
            part['channel'] = norm_channel(part['channel'])

def fix_studio(p):
    """Same names for one studio, and no broadcaster (KidZ) listed among the studios."""
    def k(x):
        return re.sub(r'[^a-z0-9\u0590-\u05FF]', '', x.lower())
    lower = {kk.lower(): v for kk, v in STUDIO_CANON.items()}
    out = []
    raw = re.sub(r'<!--|-->', '', p.get('studio') or '')
    for x in [x.strip(' ?') for x in re.split(r',\s*|\s*/\s*', raw) if x.strip(' ?')]:
        if re.match(r'n\.?l\.?s\b', x, re.I):
            x = 'N.L.S. Studios'
        x = STUDIO_CANON.get(x) or lower.get(x.lower()) or x
        for y in x.split(', '):
            if y not in out:
                out.append(y)
    # a version named after its channel: its studio is the studio company credited inside it ("אולפני דאבידאב")
    for i, part in enumerate(p.get('parts') or []):
        if part.get('studio'):
            part['studio'] = STUDIO_CANON.get(part['studio']) or lower.get(part['studio'].lower()) or part['studio']
        if part.get('channel') and not part.get('studio'):
            for r in p['cr']:
                if pt(r) == i and r[1] in ('producer', 'other') and (r[0].startswith('אולפני') or re.search(r'\bstudios?\b', r[0], re.I)):
                    part['studio'] = STUDIO_CANON.get(r[0]) or lower.get(r[0].lower()) or r[0]
                    break
        if part.get('studio') and part['studio'] not in out:
            out.append(part['studio'])
    ch = {k(x) for x in (p.get('channels') or []) + [p.get('platform') or ''] if x}
    out = [x for x in out if k(x) not in ch] or out
    if p.get('studio') or out:
        p['studio'] = ', '.join(out)

def finish_titles(prods):
    """Checks that need the merged details, so they run again after titles are joined."""
    studios = {}
    for p in prods:
        if p.get('studio'):
            studios.setdefault(re.sub(r'[^a-z0-9]', '', p['studio'].lower()), p['studio'])
    for p in prods:
        fix_studio(p)
        # a film's Hebrew premiere is its dub year ("קנדיס נגד היקום": 2020 abroad, dubbed and shown here in 2022)
        pm = (p.get('premiere') or '')[:4]
        if 'סרט' in (p.get('kind') or '') and pm.isdigit() and p.get('y1') and int(pm) > p['y1']:
            p['y1'] = int(pm)
        # a version label that tells nothing the page doesn't already show: "דיבוב עברי", "סרט", "1997"
        if re.fullmatch(r'דיבוב עברי|דיבוב לעברית|סדרה|סרט|(?:19|20)\d\d', (p.get('variant') or '').strip()):
            p['variant'] = ''
    # the studio a director or producer works with almost always (>=75% of at least 5 titles that name a studio)
    from collections import Counter
    seen, tot = {}, Counter()
    for p in prods:
        st = [x.strip() for x in (p.get('studio') or '').split(',') if x.strip()]
        if not st:
            continue
        for n in {c[0] for c in p['cr'] if c[1] in ('producer', 'director')}:
            tot[n] += 1
            seen.setdefault(n, Counter()).update(st)
    # each director's / producer's titles by year, for the nearby-years check below
    work = {}
    for p in prods:
        st = [x.strip() for x in (p.get('studio') or '').split(',') if x.strip()]
        if st and p.get('y1'):
            for n in {c[0] for c in p['cr'] if c[1] in ('producer', 'director')}:
                work.setdefault(n, []).append((p['y1'], st))
    def near_studio(n, y):
        near = [st for yy, st in work.get(n, []) if abs(yy - y) <= 2]
        if len(near) < 3:
            return None
        top, k = Counter(x for st in near for x in set(st)).most_common(1)[0]
        if k / len(near) < 0.75 or any(top not in st for yy, st in work[n] if abs(yy - y) <= 1):
            return None
        return top
    crew_home = {}
    for n, c in seen.items():
        s0, k = c.most_common(1)[0]
        if tot[n] >= 5 and k / tot[n] >= 0.75:
            crew_home[n] = s0
    for p in prods:
        fix_platform(p)
        # Videofilm's producers: Ami Bachar (owner, 188 of 188 titles with a studio) and Tomer Kaufman (210 of 212, Dec 2026)
        if not p.get('studio') and not any(x.get('studio') for x in p.get('parts') or []) \
                and any(c[0] in ('אמי בכר', 'תומר קאופמן') and c[1] == 'producer' for c in p['cr']):
            p['studio'] = 'Videofilm International'
        # Junior channel series from 2016 on are NDG's (20 of the 21 with a studio, Dec 2026) - unless the crew
        # works almost only with another studio (Yael Aluf -> Videofilm, Maayan Schneider-Moshe -> Elrom)
        if not p.get('studio') and not any(x.get('studio') for x in p.get('parts') or []) and p.get('kind') == 'סדרה' \
                and (p.get('y1') or 0) >= 2016 and "ערוץ ג'וניור" in (p.get('channels') or []):
            other = {crew_home[c[0]] for c in p['cr'] if c[1] in ('producer', 'director') and c[0] in crew_home}
            p['studio'] = 'NDG Studios' if not other or 'NDG Studios' in other else (other.pop() if len(other) == 1 else '')
        no_studio = not p.get('studio') and not any(x.get('studio') for x in p.get('parts') or [])
        # Roei Geva directed for NDG until he moved to DubiDub in 2021 (Elior, Dec 2026)
        if no_studio and 2016 <= (p.get('y1') or 0) <= 2020 and any(c[0] == 'רועי גבע' and c[1] in ('producer', 'director') for c in p['cr']):
            p['studio'] = 'NDG Studios'; no_studio = False
        # otherwise: the studio the director/producer worked with in the same years (+-2, at least 3 titles, 75%,
        # and every title within a year agrees); all the crew must point to the same one
        if no_studio and p.get('y1') and p['cr']:
            g = {near_studio(c[0], p['y1']) for c in p['cr'] if c[1] in ('producer', 'director')} - {None}
            if len(g) == 1:
                p['studio'] = g.pop()
        # "Harry Potter (TV series)" -> "Harry Potter": the wiki's way of telling pages apart, not part of the name
        if p.get('orig'):
            p['orig'] = re.sub(r'\s*\((?:(?:19|20)\d\d\s+)?(?:tv series|tv show|series|film|movie|animated series|miniseries)\)\s*$', '', p['orig'], flags=re.I)
        # "!Totally Spies" -> "Totally Spies!": end punctuation that a right-to-left source put first
        o = p.get('orig') or ''
        m = re.match(r'^([!?.,:]+)\s*(.*[A-Za-z0-9].*)$', o)
        if m and re.search(r'[A-Za-z]', m.group(2)) and not re.search(r'[\u0590-\u05FF]', o):
            p['orig'] = m.group(2) + m.group(1)
        # "טוטלי ספייס! (NDG)": the studio in brackets tells two dubs apart; it is the studio, not part of the name
        m = re.match(r'^(.*\S)\s*\(([A-Za-z][A-Za-z0-9 .&\'-]{1,30})\)$', p['title'])
        if m:
            key = re.sub(r'[^a-z0-9]', '', m.group(2).lower())
            full = studios.get(key) or next((v for k, v in studios.items() if k.startswith(key) and len(key) >= 3), None)
            if full:
                p['title'] = m.group(1)
                p['base'] = m.group(1)
                if not p.get('studio'):
                    p['studio'] = full
                p['variant'] = p.get('variant') or 'דיבוב ' + m.group(2)
        # a second Hebrew dub (variant) keeps the original show's year; its own premiere is the dub's year
        pr = re.match(r'(19|20)\d\d', str(p.get('premiere') or ''))
        if p.get('variant') and pr and p.get('y1') and int(pr.group(0)) > p['y1'] + 3:
            p['y1'] = int(pr.group(0))
            if p.get('y2') and p['y2'] < p['y1']:
                p['y2'] = None
        lo = (p.get('orig') or '').lower()
        eps = int((re.search(r'\d+', str(p.get('eps') or '')) or [0])[0] or 0)
        film = 'סרט' in (p.get('type') or '') and 'סדר' not in (p.get('type') or '')
        if film and p.get('y2'):
            p['y2'] = None  # a film has one year; a second one is its screenings running into the next year
        if p.get('kind') == 'סרט' and ('tv series' in lo or eps > 1 or (not film and p.get('y2') and p.get('y1') and p['y2'] > p['y1'])):
            p['kind'] = 'סדרה'

RERELEASE = re.compile(r'\s*[-–:]?\s*(?:חגיגות\s*\d+\s*שנ(?:ה|ים)|\d+\s*שנה\s*ל\S+|הקרנה\s+מחודשת|הקרנה\s+רגישה|הקרנה\s+חוזרת|גרסה\s+מחודשת|מהדורה\s+מיוחדת|גרסת\s+הבמאי|בתלת[\s-]?מימד|3D|IMAX)\s*!?$')

def fold_rereleases(prods):
    """A cinema re-release ("שרק - חגיגות 25 שנה") is the same dub as the original: fold it into the original title."""
    by = {}
    for p in prods:
        if p['cr']:
            by.setdefault(tkey(p['title']), []).append(p)
    keep = []
    for p in prods:
        if re.match(r'תוצאות חיפוש', p['title']):
            continue
        if RERELEASE.search(p['title']) or (not p['cr'] and re.search(r'\([^)]*\)\s*$', p['title'])):
            base = re.sub(r'\s*\([^)]*\)\s*$', '', RERELEASE.sub('', p['title'])).strip(' -–:"״\'')
            cands = by.get(tkey(base), [])
            if cands:
                # the film it belongs to: the newest one up to this screening's year ("חתול תעלול הקרנה רגישה" 2026 is the 2026 film, not the 2004 one)
                py = p.get('y1') or 9999
                older = [q for q in cands if (q.get('y1') or 0) <= py + 1]
                orig = max(older, key=lambda q: q.get('y1') or 0) if older else min(cands, key=lambda q: q.get('y1') or 9999)
                if p.get('y1') and orig.get('y1') and p['y1'] - orig['y1'] > 1:
                    orig['rerelease'] = p['y1']
                    if p.get('now'):  # on the cinema shelf it shows with this screening's date and the cinema's poster
                        if p.get('premiere'):
                            orig['now_premiere'] = p['premiere']
                        if p.get('poster'):
                            orig['now_poster'] = p['poster']
                if not orig.get('poster') and p.get('poster'):
                    orig['poster'] = p['poster']
                if p.get('now'):  # back in cinemas: the original shows on the "now in cinema" shelf
                    orig['now'] = True
                # its own credits are not used: cinema sites list the original English cast for re-releases
                continue
        keep.append(p)
    prods[:] = keep
    for i, p in enumerate(prods):
        p['id'] = i

KINDS = ['cast', 'guest', 'director', 'producer', 'music', 'other']
TMDB_IMG = 'https://image.tmdb.org/t/p/w342'
WIKIA_IMG = 'https://static.wikia.nocookie.net/'

def more_posters(prods, limit=300):
    """Hebrew posters from EDB (the Israeli film site) and Hebrew Wikipedia, for titles with no poster
    or with TMDB's (often English) one. Only tall images count as posters."""
    cache = load_cache('posters2')
    now, done = time.time(), 0
    def edb(p):
        h = html.unescape(get('https://www.edb.co.il/find.php?s=' + urllib.parse.quote(p['title']), 'utf-8', delay=0.4))
        tids = list(dict.fromkeys(re.findall(r'href="/title/(t\d+)/"[^>]*goto-title-exactmatch', h)))[:3]
        for tid in tids:
            t = get(f'https://www.edb.co.il/title/{tid}/', 'utf-8', delay=0.4)
            y = re.search(r'<title>[^<]*\((\d{4})\)', t)
            img = re.search(r'<img src="(https://www\.edb\.co\.il/photos/[^"]+\.jpe?g)"[^>]*itemprop="image"', t)
            if not img:
                continue
            if p.get('y1') and y and abs(int(y.group(1)) - p['y1']) > 1:
                continue
            if not p.get('y1') and len(tids) > 1:
                continue  # several films by that name and no year to tell them apart
            return img.group(1)
        return ''
    def wget(url):
        # Wikimedia asks for a User-Agent that names the site; a browser-like one gets 429
        req = urllib.request.Request(url, headers={'User-Agent': 'echodub/1.0 (https://www.echodub.org)'})
        with urllib.request.urlopen(req, timeout=30) as r:
            out = r.read().decode('utf-8')
        time.sleep(0.5)
        return out
    def wiki(p):
        q = {'action': 'query', 'list': 'search', 'srsearch': p['title'], 'srlimit': 4, 'format': 'json'}
        d = json.loads(wget('https://he.wikipedia.org/w/api.php?' + urllib.parse.urlencode(q)))
        want = tkey(p['title'])
        hits = [r['title'] for r in d.get('query', {}).get('search', []) if tkey(re.sub(r'\s*\([^)]*\)\s*$', '', r['title'])) == want]
        if not hits:
            return ''
        q = {'action': 'query', 'prop': 'pageimages|revisions', 'rvprop': 'content', 'rvslots': 'main', 'rvsection': 0, 'piprop': 'original', 'titles': '|'.join(hits[:2]), 'format': 'json'}
        d = json.loads(wget('https://he.wikipedia.org/w/api.php?' + urllib.parse.urlencode(q)))
        for pg in d.get('query', {}).get('pages', {}).values():
            o = pg.get('original') or {}
            w0 = (pg.get('revisions') or [{}])[0].get('slots', {}).get('main', {}).get('*', '')
            if p.get('y1') and not re.search(r'(?:19|20)\d\d', w0[:4000] or ''):
                continue
            if p.get('y1') and not any(abs(int(y) - p['y1']) <= 1 for y in re.findall(r'(?:19|20)\d\d', w0[:4000])):
                continue  # a different film or series with the same name
            if o.get('source') and o.get('height', 0) >= 1.2 * o.get('width', 1):
                return o['source'].split('?')[0]
        return ''
    got = 0
    for p in prods:
        if not p['cr'] or (p.get('poster') and not p['poster'].startswith(TMDB_IMG)) or p.get('poster_he'):
            continue
        k = f"{p['title']}|{p.get('y1') or ''}"
        c = cache.get(k)
        if not c or (not c.get('u') and now - c.get('at', 0) > 30 * 86400):
            if done >= limit:
                continue
            u, failed = '', False
            for f in (edb, wiki):
                try:
                    u = f(p)
                except Exception as e:
                    log('poster lookup error', f.__name__, p['title'], e); failed = True
                if u:
                    break
            done += 1
            if failed and not u:
                continue  # try again next time rather than remember a miss
            cache[k] = c = {'u': u, 'at': now}
            if done % 50 == 0:
                save_cache('posters2', cache)
        if c.get('u'):
            p['poster'] = c['u']; got += 1
    save_cache('posters2', cache)
    log('more posters: looked up', done, 'in use', got)
    # an extra dub of the same show with no picture of its own: don't repeat the other dub's poster on it
    groups = {}
    for p in prods:
        if p.get('poster') and p['cr']:
            groups.setdefault((tkey(p.get('orig') or p['title']), p['poster']), []).append(p)
    for (_, _), L in groups.items():
        if len(L) > 1:
            own = [p for p in L if p['poster'].startswith(WIKIA_IMG)]
            keep = own[0] if own else min(L, key=lambda q: q.get('y1') or 9999)
            for p in L:
                if p is not keep:
                    p.pop('poster', None)

# Official channels only: the Israeli distributors and the studios' own Israeli channels
TRAILER_CHANNELS = {
    'UCc74QaDjgMGc_PVYj9wEkZQ': 'Disney Israel',
    'UCrvdtDwElJhV4b-WnjXOPXw': 'Disney Channel Israel',
    'UC2FtQO6HiTYejqkbqrowGSw': 'Disney Junior Israel',
    'UCygYHNdgpa2U3Sh2MYAq6CA': 'Tulip Entertainment',
    'UC2IAMxGcmYcN5SHbgFFz1uQ': 'Filmhouse Israel',
    'UC7MDjOvwR6K9-R_nNWgJCww': 'Filmhouse Israel',
    'UCm8IDoHXBASu3gj7xJfvE8g': 'Filmhouse Israel',
    'UClrEEQqKPGZhKYegC2--T7w': 'Red Cape',
    'UCGOhiv4Mmqmk2GL_fROIukA': 'סרטי נחשון',
    'UCWf6fxz4OrF3woGgou8BBpg': 'Netflix Israel',
}
# Filmhouse shows its family films in Hebrew only, so its trailers don't say "מדובב" ("פרנקי והמפלצות - הקיץ בבתי הקולנוע")
TR_DUB_ONLY = {'UC2IAMxGcmYcN5SHbgFFz1uQ', 'UC7MDjOvwR6K9-R_nNWgJCww', 'UCm8IDoHXBASu3gj7xJfvE8g'}
TR_NOISE = re.compile(r'הקיץ|החורף|בבתי הקולנוע|טריילר|מדובב(?:ת|ים)?|לעברית|בעברית|רשמי|ראשון|שני|חדש|סופי|טיזר|קדימון|בקולנוע|בבתי הקולנוע|בקרוב|רק|HD|4K|official|trailer|dubbed|hebrew|\d{1,2}[./]\d{1,2}(?:[./]\d{2,4})?', re.I)

def add_trailers(prods):
    """A dubbed trailer for a title, from the official channels' videos whose name says "מדובב"."""
    cache = load_cache('trailers')
    def page(url):
        return get(url, 'utf-8', delay=0.5)
    for cid, chname in TRAILER_CHANNELS.items():
        found = {}
        try:  # the newest uploads
            x = page('https://www.youtube.com/feeds/videos.xml?channel_id=' + cid)
            for vid, t, pub in re.findall(r'<yt:videoId>([\w-]{11})</yt:videoId>.*?<title>(.*?)</title>.*?<published>(\d{4})', x, re.S):
                found[vid] = (html.unescape(t), int(pub))
        except Exception as e:
            log('trailers feed error', chname, e)
        for query in (['מדובב', 'בקולנוע'] if cid in TR_DUB_ONLY else ['מדובב']):
          try:  # older ones, by searching the channel
            h = page(f'https://www.youtube.com/channel/{cid}/search?query=' + urllib.parse.quote(query))
            m = re.search(r'var ytInitialData = (\{.*?\});</script>', h, re.S)
            this_year = datetime.datetime.utcnow().year
            def walk(o):
                if isinstance(o, dict):
                    v = o.get('videoRenderer') or o.get('gridVideoRenderer')
                    if v and v.get('videoId'):
                        t = v.get('title', {})
                        t = t.get('simpleText') or ''.join(r.get('text', '') for r in t.get('runs', []))
                        ago = (v.get('publishedTimeText') or {}).get('simpleText', '')
                        n = re.search(r'(\d+)\s*שנ', ago)
                        y = this_year - int(n.group(1)) if n else (this_year - 1 if re.search(r'לפני שנה|year', ago) else (this_year if ago else None))
                        if n is None and re.search(r'שנתיים', ago):
                            y = this_year - 2
                        found.setdefault(v['videoId'], (t, y))
                    for x in o.values():
                        walk(x)
                elif isinstance(o, list):
                    for x in o:
                        walk(x)
            if m:
                walk(json.loads(m.group(1)))
          except Exception as e:
              log('trailers search error', chname, e)
        for vid, (t, pub) in found.items():
            if 'כתוביות' not in t and ('מדובב' in t or (cid in TR_DUB_ONLY and not re.search(r'שניות|מאחורי הקלעים|ראיון|קליפ', t))):
                old = cache.get(vid, {})
                cache[vid] = {'t': t, 'ch': chname, 'y': pub or old.get('y'), 'at': old.get('at') or time.time()}
    # a channel's search page shows only its newest matches, so an older trailer of a film that is still
    # coming (Shrek 5's teaser came out a year early) can be missed: look each recent film up by name, once a week
    soon_y = datetime.datetime.utcnow().year - 1
    have = {tkey(TR_NOISE.sub(' ', seg)) for v in cache.values() for seg in re.split(r'\s*[|–—]\s*|\s+-\s+', v['t'])}
    looked = 0
    for p in prods:
        if p.get('kind') != 'סרט' or not (p['cr'] or p.get('now')) or (p.get('y1') or 0) < soon_y or tkey(p['title']) in have:
            continue
        qk = 'q|' + p['title']
        if time.time() - cache.get(qk, {}).get('at', 0) < 7 * 86400:
            continue
        cache[qk] = {'t': '', 'ch': '', 'at': time.time(), 'q': 1}
        for cid, chname in TRAILER_CHANNELS.items():
            if cid in TR_DUB_ONLY and cid != 'UC2IAMxGcmYcN5SHbgFFz1uQ':
                continue  # one Filmhouse channel is enough for a name search
            try:
                h = page(f'https://www.youtube.com/channel/{cid}/search?query=' + urllib.parse.quote(p['title'] + ' מדובב'))
            except Exception:
                continue
            for vid, t in re.findall(r'"videoRenderer":\{"videoId":"([\w-]{11})".*?"title":\{"runs":\[\{"text":"(.*?)"\}', h):
                t = json.loads('"' + t + '"')
                if 'מדובב' in t and 'כתוביות' not in t and tkey(p['title']) in {tkey(TR_NOISE.sub(' ', x)) for x in re.split(r'\s*[|–—]\s*|\s+-\s+', t)}:
                    cache.setdefault(vid, {'t': t, 'ch': chname, 'y': p.get('y1'), 'at': time.time()})
        looked += 1
    log('trailers: looked up by name', looked)
    save_cache('trailers', cache)
    by = {}
    for p in prods:
        if p['cr'] or p.get('now'):
            by.setdefault(tkey(p['title']), []).append(p)
    hits = 0
    # the last match wins, so a trailer that says "מדובב" goes last and beats one that doesn't
    for vid, v in sorted(cache.items(), key=lambda kv: ('מדובב' in kv[1]['t'], kv[1].get('at', 0))):
        if v.get('q'):
            continue
        segs = re.split(r'\s*[|–—]\s*|\s+-\s+', v['t'])
        if 'מדובב' not in v['t'] and sum(1 for x in segs if tkey(TR_NOISE.sub(' ', x))) > 1:
            continue  # without "מדובב" the name must be only the title and trailer words ("פלזמה" is a clip)
        for seg in segs:
            k = tkey(TR_NOISE.sub(' ', seg))
            if len(k) < 2 or k not in by:
                continue
            cands = by[k]
            if v.get('y') and len(cands) > 1:
                cands = sorted(cands, key=lambda p: abs((p.get('y1') or 0) - v['y']))
            p = cands[0]
            if v.get('y') and p.get('y1') and abs(p['y1'] - v['y']) > 2:
                continue  # an old film's name reused by a new one
            p['trailer'] = {'id': vid, 'ch': v['ch']}; hits += 1
            break
    log('trailers: known', len(cache), 'matched', hits)

COMPANY = re.compile(r"\b(?:inc|ltd|llc|corp|gmbh|co)\b\.?|\bstudios?\b|\binternational\b|\bentertainment\b|\bproductions?\b|\bpictures\b|\bfilms?\b|\bmedia\b|\brecords\b|\bdistribution\b|\bcompany\b|\bloops\b|\banimation\b"
                     r"|בע\"מ|בע״מ|^אולפני\b|\sאולפני\s|\bהפקות\b|^ערוץ\b|^סרטי\s", re.I)

def drop_companies(prods):
    """Companies (studios, distributors, "Disney Character Voices International, Inc.") are not people: no credit for them."""
    n = 0
    for p in prods:
        keep = [c for c in p['cr'] if not COMPANY.search(c[0])]
        n += len(p['cr']) - len(keep)
        p['cr'] = keep
    log('company names dropped from credits', n)

def drop_part_doubles(prods):
    """A two-studio show can hold each voice twice: once from a list that names no studio ("סון גוקו / גוקו בלאק")
    and once per role under each studio's part. The roles already shown under a part are dropped from the
    studio-less line; whatever it says that the parts don't is kept."""
    def key(x):
        return re.sub(r'\s*\([^)]*\)\s*', ' ', x).replace('הזקן', 'הקשיש').strip()
    n = 0
    for p in prods:
        if not p.get('parts'):
            continue
        # the list that names no studio is in the wiki's order of importance (the hero first); the per-studio
        # lists follow it, so after the doubles go every voice keeps the place it had in that first list
        first = {}
        for i, r in enumerate(p['cr']):
            first.setdefault(r[0], i)
        inpart = {}
        for r in p['cr']:
            if pt(r) is not None and len(r) > 2:
                for x in (r[2] or '').split(' / '):
                    inpart.setdefault((r[0], r[1]), set()).add(key(x))
        out = []
        for r in p['cr']:
            have = inpart.get((r[0], r[1]))
            if pt(r) is None and r[1] == 'guest' and have is None:
                have = inpart.get((r[0], 'cast'))  # a guest line with no studio, for someone cast in a part ("ביארה")
            if pt(r) is None and have is not None:
                left = [x for x in (r[2] or '').split(' / ') if x.strip() and key(x) not in have]
                if not left or left == ['דמויות שונות']:
                    n += 1
                    continue
                if len(r) > 2 and r[2]:
                    r[2] = ' / '.join(left)
            out.append(r)
        p['cr'] = [r for _, r in sorted(enumerate(out), key=lambda t: (first.get(t[1][0], t[0]), t[0]))]
    print('studio-less doubles dropped', n)
    # one voice with three characters in one version is one line ("סון גוקו / גוקו בלאק / וג'יטו"), not three;
    # and a voice listed both as main cast and as a guest for the same title is main cast once
    for p in prods:
        main = {(r[0], pt(r)) for r in p['cr'] if r[1] == 'cast'}
        for r in p['cr']:
            if r[1] == 'guest' and (r[0], pt(r)) in main:
                r[1] = 'cast'
        seen, out = {}, []
        for r in p['cr']:
            if r[1] in ('cast', 'guest') and len(r) > 2:
                k = (r[0], r[1], pt(r))
                if k in seen:
                    o = seen[k]
                    have = [x.strip() for x in (o[2] or '').split(' / ') if x.strip()]
                    for x in (r[2] or '').split(' / '):
                        if x.strip() and x.strip() not in have:
                            have.append(x.strip())
                    o[2] = ' / '.join(have)
                    continue
                seen[k] = r
            out.append(r)
        p['cr'] = out

def assign_parts(prods):
    """In a show dubbed by two studios, a crew credit from the archive that names no studio goes to the part of
    the studio that person almost always works with (a dub director usually works at one studio)."""
    home = {}
    for p in prods:
        st = p.get('studio') or ''
        if not st or ', ' in st:
            continue
        for c in p['cr']:
            if c[1] in CREW_KINDS:
                home.setdefault(c[0], {}).setdefault(st, 0)
                home[c[0]][st] += 1
    moved = 0
    for p in prods:
        if not p.get('parts'):
            continue
        studios = [x['studio'] for x in p['parts']]
        for c in p['cr']:
            if c[1] not in CREW_KINDS or pt(c) is not None:
                continue
            h = home.get(c[0]) or {}
            if not h:
                continue
            st, n = max(h.items(), key=lambda kv: kv[1])
            if n >= 3 and n >= 0.75 * sum(h.values()) and st in studios:
                while len(c) < 4:
                    c.append('')
                c[4:] = [studios.index(st)]
                moved += 1
    log('studio parts: archive crew credits placed', moved)

CREW_KINDS = ('director', 'producer', 'music', 'other')

def he_role(role):
    """"הירו אמנקאווה Hiro Amanokawa" -> "הירו אמנקאווה": a character's English name next to the Hebrew one is noise.
    Capital-letter codes that are the name itself (XLR8, GPS, MRI) and song titles stay."""
    if not role or not re.search('[\u0590-\u05FF]', role) or not re.search('[a-z]', role):
        return role
    segs = []
    for seg in role.split(' / '):
        if re.search('[\u0590-\u05FF]', seg) and not seg.strip().startswith('השיר'):
            seg = re.sub(r"(?<![\w\u0590-\u05FF])[A-Za-z\u00C0-\u024F][A-Za-z\u00C0-\u024F'\.\-]*[a-z\u00DF-\u024F][A-Za-z\u00C0-\u024F'\.\-]*(?![\w\u0590-\u05FF])", '', seg)
            seg = re.sub(r'\(\s*\)', '', re.sub(r'\s{2,}', ' ', seg)).strip()
        if seg:
            segs.append(seg)
    return ' / '.join(segs)

def dub_years(prods, found):
    """The community dub wiki's "release" is the year the HEBREW version came out (סיילור מון: 2011, not 1992),
    so a title it matches gets that as its dub year (dubY) - the year a voice actor's credit there counts from."""
    wy = {}
    for label, items in found:
        if label != 'המאגר הקהילתי':
            continue
        for it in items:
            if it and it.get('title') and it.get('y1'):
                for t in [it['title'], it.get('title_other') or '']:
                    if t:
                        wy.setdefault(tkey(t), set()).add(int(it['y1']))
    same = {}
    for p in prods:
        same.setdefault(tkey(p['title']), []).append(p)
    n = 0
    for p in prods:
        if p.get('dubY'):
            continue
        ys = set()
        for t in [p['title']] + list(p.get('aka') or []):
            ys |= wy.get(tkey(t), set())
        y1 = int(p.get('y1') or 0)
        ys = sorted(y for y in ys if y >= y1)
        if not ys:
            continue
        if len(same.get(tkey(p['title']), [])) > 1 or len(ys) > 1:
            ys = [y for y in ys if abs(y - y1) <= 1]  # several dubs of one name: only the one at this title's own year
            if len(ys) != 1:
                continue
        p['dubY'] = ys[0]; n += 1
    log('dub years from the wiki:', n)

def compact(base):
    """Smaller file for phones: each name stored once, credits as [name#, kind#, role], no source lists (not shown)."""
    names = sorted({r[0] for p in base['prods'] for r in p['cr']})
    ix = {n: i for i, n in enumerate(names)}
    kinds = list(KINDS) + sorted({r[1] for p in base['prods'] for r in p['cr']} - set(KINDS))
    kx = {k: i for i, k in enumerate(kinds)}
    prods = []
    for p in base['prods']:
        for r in p['cr']:
            if len(r) > 2 and r[2]:
                r[2] = he_role(r[2])
                if r[1] not in ('cast', 'guest'):
                    r[2] = re.sub(r'\s+לעברית(?=$|\s*/)', '', r[2])  # "תמלול לעברית" -> "תמלול": every dub here is into Hebrew
                    r[2] = re.sub(r'(מיקס|סאונד)\s*(?:5\.1|7\.1|סטריאו|stereo)\b', r'\1', r[2])  # "מיקס 5.1" is a mix all the same
                    r[2] = re.sub(r'^טכנאית?\s+מיקס$', 'מיקס', r[2])
                    r[2] = re.sub(r'^(?:טכנאית?\s+)?(הקלטה ומיקס|הקלטה)$', r'טכנאי/ת \1', r[2])  # one gender-neutral name for the recording job
                    r[2] = re.sub(r'^טכנאית?(?=\s)', 'טכנאי/ת', r[2])  # "טכנאי סאונד" for a woman too: one neutral name for every technician job
        if p.get('plot') and len(p['plot']) > 170:
            p['plot'] = short_plot(p['plot'])  # every plot a line or two (Elior 28.12)
        if p.get('title') in TITLE_FIX:  # the spelling on the show's own logo (the old one stays as an address + search name)
            p['aka'] = list(dict.fromkeys([p['title']] + (p.get('aka') or [])))
            p['title'] = TITLE_FIX[p['title']]
            if p.get('base') in TITLE_FIX: p['base'] = TITLE_FIX[p['base']]
        q = {k: v for k, v in p.items() if k not in ('src', 'cr') and v not in (None, '', [], False)}
        if q.get('orig'):
            q['orig'] = re.sub(r'\s*\((?:19|20)\d\d\)\s*$', '', q['orig'])  # the year was only there to tell two shows apart
        q.pop('poster_he', None); q.pop('title_other', None)
        if q.get('poster', '').startswith(TMDB_IMG):
            q['poster'] = 't' + q['poster'][len(TMDB_IMG):]
        elif q.get('poster', '').startswith(WIKIA_IMG):
            q['poster'] = 'w' + q['poster'][len(WIKIA_IMG):]
        p['cr'] = [list(r[:2]) + [clean_role(r[2])] + list(r[3:]) if len(r) > 2 and r[2] else r for r in p['cr']]
        q['cr'] = [[ix[r[0]], kx[r[1]]] + ([r[2] if len(r) > 2 else '', pt(r)] if pt(r) is not None else ([r[2]] if len(r) > 2 and r[2] else [])) for r in p['cr']]
        if not any(pt(r) is not None for r in p['cr']):
            q.pop('parts', None)
        q['id'] = len(prods)  # the position in the file (a later merge can drop a title after ids were first given)
        prods.append(q)
    life = {str(ix[n]): v for n, v in (base.get('life') or {}).items() if n in ix}  # [born, died] by name number
    return {'v': 2, 'names': names, 'kinds': kinds, 'prods': prods, 'life': life, 'updated': base.get('updated')}

# ---------------------------------------------------------------- character pictures (AniList)
CH_HEB={'ב':'B','ג':'G','ד':'D','ז':'Z','ח':'H','ט':'T','ת':'T','כ':'K','ך':'K','ק':'K','ל':'R','מ':'M','ם':'M','נ':'N','ן':'N','ס':'S','ש':'X','צ':'S','ץ':'S','פ':'P','ף':'P','ר':'R'}
CH_STOP={'dr','mr','mrs','ms','jr','sr','the','of','de','von','van','no','san','kun','chan','sama','king','queen','prince','princess','master','captain','doctor','professor'}
CH_SONG=re.compile(r'שיר|ביצוע|ליווי|ניהול מוזיקלי|פתיח|סיום')
def heb_tok(w):
    w=re.sub(r'[\u0591-\u05c7]','',w).replace('׳',"'").replace('"','').replace('״','')
    v=None
    i=2 if len(w)>2 and w[1]=="'" else 1
    if len(w)>i and w[i] in 'אוי' and w[0] not in 'אוי':
        v={'א':'a','ו':'ou','י':'ie'}[w[i]]
    w=('B'+w[1:]) if w.startswith('ו') and len(w)>2 and w[1] not in 'וי' else w
    w=w.replace("ג'",'J').replace("ז'",'J').replace("צ'",'C').replace("ץ'",'C')
    out=[]
    for ch in w:
        if ch=='J': out.append('G')
        elif ch in 'BC': out.append(ch)
        elif ch in CH_HEB: out.append(CH_HEB[ch])
    return re.sub(r'(.)\1+',r'\1',''.join(out)),v
def lat_tok(w):
    w=w.lower()
    lead=re.match(r'(sh|ch|ts|ph|[b-df-hj-np-tv-z])([aeiouy]?)',w)
    v=lead.group(2) if lead else ''
    w2=w.replace('sh','X').replace('ch','C').replace('ts','S').replace('tz','S').replace('ph','P').replace('j','G')
    m={'b':'B','v':'B','g':'G','d':'D','z':'Z','t':'T','k':'K','c':'K','q':'K','l':'R','r':'R','m':'M','n':'N','s':'S','p':'P','f':'P','x':'KS'}
    s=''.join(ch if ch in 'XCSPG' else m.get(ch,'') for ch in w2)
    return re.sub(r'(.)\1+',r'\1',s),v
def match(role,chars):
    if CH_SONG.search(role): return None
    r=re.sub(r'\s*\([^)]*\)','',role.split('/')[0]).strip()
    r=re.split(r'\s+-\s+',r)[0]
    digits=re.findall(r'\d+',r)
    toks=[heb_tok(t) for t in re.split(r'[\s\-־]+',re.sub(r'\d+','',r)) if t]
    toks=[t for t in toks if len(t[0])>=2 and t[0] not in ('MR','DR')]
    if not toks: return None
    best=[]
    for full,alts,img in chars:
        names=[full]+list(alts)
        if digits and not any(set(digits)<=set(re.findall(r'\d+',n)) for n in names): continue
        lt=[]
        for n in names:
            for t in re.split(r'[\s\-.]+',n or ''):
                if t.lower() in CH_STOP or not t: continue
                s,v=lat_tok(t)
                if len(s)>=2: lt.append((s,v))
        ok=0
        for s,v in toks:
            if any(s==ls and (v is None or (lv and lv in v)) for ls,lv in lt): ok+=1
        if ok==len(toks): best.append((ok,img,full))
    if len(best)!=1: return None
    return best[0]

def anilist_sequels(cache, limit=40):
    QS = ('query($i:Int){Media(id:$i){relations{edges{relationType node{id type format '
          'characters(perPage:50,sort:ROLE){nodes{name{full alternative} image{large}}}}}}}}')
    seq_asked = 0
    for o, hit in list(cache.items()):
        if not hit or hit.get('seq') or seq_asked >= limit:
            continue
        cur, seen_ids, extra = hit['id'], {hit['id']}, []
        for _ in range(8):
            r = None
            for _t in range(3):
                try:
                    req = urllib.request.Request('https://graphql.anilist.co', data=json.dumps({'query': QS, 'variables': {'i': cur}}).encode(),
                                                 headers={'Content-Type': 'application/json', 'Accept': 'application/json', 'User-Agent': 'Mozilla/5.0 (echodub.org dubbing credits)'})
                    r = json.load(urllib.request.urlopen(req, timeout=30))['data']['Media']['relations']['edges']
                    break
                except urllib.error.HTTPError as e:
                    time.sleep(65 if e.code == 429 else 3)
                except Exception:
                    time.sleep(3)
            time.sleep(2.1)
            nxt = next((e['node'] for e in (r or []) if e['relationType'] == 'SEQUEL' and e['node']['type'] == 'ANIME'
                        and e['node']['format'] in ('TV', 'TV_SHORT') and e['node']['id'] not in seen_ids), None)
            if not nxt:
                break
            seen_ids.add(nxt['id']); cur = nxt['id']
            extra += [[n['name']['full'], n['name'].get('alternative') or [], n['image']['large']]
                      for n in nxt['characters']['nodes'] if (n.get('image') or {}).get('large') and '/default' not in n['image']['large']]
        if r is None and not extra:
            continue
        have = {c[0] for c in hit['c']}
        hit['c'] += [c for c in extra if c[0] not in have and not have.add(c[0])]
        hit['seq'] = 1
        seq_asked += 1
        save_cache('anilist', cache)

def char_pictures(prods, limit=500):
    """Pictures of anime characters from AniList, matched to the Hebrew role by the sound of the name
    ("גוקו" ~ "Goku", "וג'יטה" ~ "Vegeta"). Only a title AniList lists under exactly the same original name.
    Written to public/charauto.json ({"title|year": {character key: picture}}); the site reads it live."""
    cache = load_cache('anilist')
    Q = ('query($s:String){Page(perPage:5){media(search:$s,type:ANIME){id format title{romaji english native} synonyms '
         'characters(perPage:50,sort:ROLE){nodes{name{full alternative} image{large}}}}}}')
    asked = 0
    for p in prods:
        o = p.get('orig')
        # anime only: an original name with Japanese in it ("Dragon Ball Super / ドラゴンボール超")
        if not p['cr'] or not o or not re.search('[\u3040-\u30ff\u4e00-\u9fff]', o) or o in cache or asked >= limit:
            continue
        names_o = [x.strip(' -') for x in o.split(' / ') if x.strip(' -')]
        asked += 1
        res = None
        for _ in range(3):
            try:
                req = urllib.request.Request('https://graphql.anilist.co', data=json.dumps({'query': Q, 'variables': {'s': names_o[0]}}).encode(),
                                             headers={'Content-Type': 'application/json', 'Accept': 'application/json', 'User-Agent': 'Mozilla/5.0 (echodub.org dubbing credits)'})
                res = json.load(urllib.request.urlopen(req, timeout=30))['data']['Page']['media']
                break
            except urllib.error.HTTPError as e:
                time.sleep(65 if e.code == 429 else 3)
            except Exception:
                time.sleep(3)
        time.sleep(2.1)  # AniList allows about 30 questions a minute
        if res is None:
            continue
        want = {tkey(x) for x in names_o}
        hit = next((m for m in res if want & ({tkey(m['title'].get('romaji') or ''), tkey(m['title'].get('english') or ''), tkey(m['title'].get('native') or '')} | {tkey(x) for x in m.get('synonyms') or []})), None)
        cache[o] = None if not hit else {'id': hit['id'], 'c': [[n['name']['full'], n['name'].get('alternative') or [], n['image']['large']]
                                                              for n in hit['characters']['nodes'] if (n.get('image') or {}).get('large') and '/default' not in n['image']['large']]}
        if asked % 50 == 0:
            save_cache('anilist', cache)
    save_cache('anilist', cache)
    # a long series is split on AniList into seasons ("Sailor Moon", "Sailor Moon S", ... "Sailor Stars"):
    # the later seasons' characters (Sailor Uranus, the Starlights) are added by following the sequels
    anilist_sequels(cache)
    out = {}
    for p in prods:
        hit = cache.get(p.get('orig') or '')
        if not hit or not hit.get('c'):
            continue
        got = {}
        for c in p['cr']:
            if c[1] not in ('cast', 'guest') or len(c) < 3 or not c[2]:
                continue
            r = match(c[2], hit['c'])
            if r:
                k = tkey(re.sub(r'\s*\([^)]*\)', '', c[2].split('/')[0]))
                if k and k not in got:
                    got[k] = r[1]
        if got:
            out[f"{p['title']}|{p.get('y1') or ''}"] = got
    # the dub wiki's own character pictures (western cartoons too): the picture beside each Hebrew character name
    try:
        dub = load_cache('dubdb')
        cimg = load_cache('dubdb_charimg')
        allf = {f for v in dub.values() for f in ((v.get('prod') or {}).get('char_files') or {}).values()}
        # new files, plus once a week the ones the wiki didn't have yet (someone may have uploaded them since)
        need = sorted(f for f in allf if f not in cimg or (not cimg[f] and datetime.date.today().weekday() == 6))
        for i in range(0, len(need), 50):
            q = {'action': 'query', 'prop': 'imageinfo', 'iiprop': 'url', 'iiurlwidth': '240', 'format': 'json',
                 'titles': '|'.join('File:' + f for f in need[i:i + 50])}
            # a batch the wiki turns down (one odd file name is enough) is asked again one file at a time
            try:
                ds = [json.loads(get(DUBDB + '?' + urllib.parse.urlencode(q), 'utf-8', delay=0.5))]
            except Exception as e:
                log('character pictures (wiki) batch error, one by one', e)
                ds = []
                for fn in need[i:i + 50]:
                    try:
                        ds.append(json.loads(get(DUBDB + '?' + urllib.parse.urlencode(dict(q, titles='File:' + fn)), 'utf-8', delay=0.3)))
                    except Exception:
                        cimg[fn] = ''
            for d in ds:
                norm_map = {n['to']: n['from'] for n in d['query'].get('normalized', [])}
                for pg in d['query']['pages'].values():
                    ii = (pg.get('imageinfo') or [{}])[0]
                    cimg[norm_map.get(pg['title'], pg['title']).split(':', 1)[-1]] = ii.get('thumburl') or ii.get('url') or ''
            save_cache('dubdb_charimg', cimg)
        by_o, by_t = {}, {}
        for p in prods:
            by_o.setdefault((tkey(p.get('orig') or ''), p.get('y1')), p)
            by_t.setdefault((tkey(p['title']), p.get('y1')), p)
        n = 0
        for v in dub.values():
            pr = v.get('prod') or {}
            cf = pr.get('char_files') or {}
            if not cf:
                continue
            p = by_t.get((tkey(pr.get('title') or ''), pr.get('y1'))) or (pr.get('orig') and by_o.get((tkey(pr['orig']), pr.get('y1'))))
            if not p:
                continue
            got = out.setdefault(f"{p['title']}|{p.get('y1') or ''}", {})
            for ch, fn in cf.items():
                u = cimg.get(fn)
                k = tkey(re.sub(r'\s*\([^)]*\)', '', ch.split('/')[0]))
                if u and k:
                    got[k] = u; n += 1  # the wiki's own picture wins over a guessed one
        # pictures picked by hand (Muse, Drive): public/charpick.json, same shape, always win
        try:
            pk = json.load(open(os.path.join(ROOT, 'public', 'charpick.json'), encoding='utf-8'))
            for t, v in pk.items():
                out.setdefault(t, {}).update({k: u if u.startswith('http') else 'https://raw.githubusercontent.com/Elior-sasi/echodub/main/public/' + u for k, u in v.items()})
        except Exception as e:
            log('charpick', e)
        log('character pictures from the dub wiki', n)
    except Exception as e:
        log('character pictures (wiki) FAILED', e)
    json.dump(out, open(os.path.join(ROOT, 'public', 'charauto.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    log('character pictures: asked', asked, 'titles with pictures', len(out), 'pictures', sum(len(v) for v in out.values()))

# ---------------------------------------------------------------- yes VOD (read on Elior's computer: yes blocks servers abroad)
def yes_vod():
    """The dubbed titles on yes's site ("דרדסים (מדובב)") with the day each was added. Run on Elior's PC;
    saved to data/cache/yes.json for the nightly update."""
    cache = load_cache('yes')
    n0 = len(cache)
    for path in ('kids/', 'movies/', 'series/', ''):
        try:
            h = get('https://www.yes.co.il/' + ('content/' + path if path else ''), 'utf-8', delay=1)
        except Exception as e:
            log('yes error', path, e); continue
        for m in re.finditer(r'"([^"]{2,80}?)\s*\((?:מדובב|מדובבת)\)","(20\d\d-\d\d-\d\d)T', h):
            pre = h[max(0, m.start() - 12):m.start()]
            k = 'סדרה' if 'series' in pre else 'סרט' if 'movie' in pre else ''
            t = html.unescape(m.group(1)).strip()
            old = cache.get(t, {})
            cache[t] = {'d': min(old.get('d') or m.group(2), m.group(2)), 'k': old.get('k') or k}
    save_cache('yes', cache)
    log('yes: dubbed titles', len(cache), 'new', len(cache) - n0)
    return cache

def freetv_vod():
    """FREE TV's dubbed films ("קינג - מדובב"), with the day each went up; its site answers servers abroad too."""
    cache = load_cache('freetv')
    for kind in ('VOD', 'SERIAL'):
        first = 0
        while first < 1000:
            try:
                d = json.loads(get(f'https://web.freetv.tv/api/products/vods/search/{kind}?keyword=' + urllib.parse.quote('מדובב')
                                   + f'&firstResult={first}&maxResults=100&platform=BROWSER', 'utf-8', delay=0.5))
            except Exception as e:
                log('freetv error', e); break
            items = d.get('items') or []
            for x in items:
                t = re.sub(r'\s*[-–]\s*מדובב(?:ת|ים)?\s*$|\s*\(מדובב\)\s*$', '', x.get('title') or '').strip()
                when = (x.get('since') or x.get('createdAt') or '')[:10]
                if t and when:
                    cache[t] = {'d': cache.get(t, {}).get('d') or when, 'k': 'סדרה' if kind == 'SERIAL' else 'סרט', 'y': x.get('year')}
            first += 100
            if len(items) < 100:
                break
    save_cache('freetv', cache)
    log('freetv: dubbed titles', len(cache))

# ---------------------------------------------------------------- more services for "עכשיו בדיבוב" (Elior 30.12, from Muse's check)
HEB_MON = {'ינואר': 1, 'פברואר': 2, 'מרץ': 3, 'מרס': 3, 'אפריל': 4, 'מאי': 5, 'יוני': 6, 'יולי': 7, 'אוגוסט': 8,
           'ספטמבר': 9, 'אוקטובר': 10, 'נובמבר': 11, 'דצמבר': 12}
EN_MON = {m: i + 1 for i, m in enumerate(('jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'))}
# Gadgety's monthly lists: slug of the article → the name shown on the site; Partner marks "(מדובב)", the others don't
GADGETY = {'partner-tv': 'Partner TV', 'hot': 'HOT', 'cellcomg?-tv': 'Cellcom TV', 'hbo-max': 'HBO Max'}
GADGETY_CACHE = {'Partner TV': 'g_partner', 'HOT': 'g_hot', 'Cellcom TV': 'g_cellcom', 'HBO Max': 'g_hbo'}

def gadgety_item(left, right, h2, desc, y0, m0):
    """One line of a Gadgety list → {t, en, y, k, d, dub} or None."""
    dub = bool(re.search(r'מדובב|בדיבוב לעברית|דיבוב לעברית', left + ' ' + desc))
    ym = re.search(r'\((?:שנת\s*)?((?:19|20)\d\d)\b[^)]*\)', left)
    y = int(ym.group(1)) if ym and not re.search(r'שנים', ym.group(0)) else None
    t = re.sub(r'\([^)]*\)', '', left)
    season = bool(re.search(r'עונ(?:ה|ות)\s*\d', t + right))
    t = re.sub(r',\s*עונ(?:ה|ות)\s*[\d\-–]+.*$', '', t).strip(' -–|')
    he, _, en = t.partition(' / ')
    he, en = he.strip(), en.strip()
    if not re.search(r'[א-ת]', he):
        return None
    d = None
    m = re.search(r'(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?', right)
    if m:
        dd, mm = int(m.group(1)), int(m.group(2))
        yy = int(m.group(3)) if m.group(3) else (y0 + 1 if mm < m0 - 6 else y0 - 1 if mm > m0 + 6 else y0)
    else:
        m = re.search(r'(?:ה-?|ב-?)(\d{1,2})\s*ב?(' + '|'.join(HEB_MON) + ')', right)
        m2 = re.search(r'במהלך\s*(' + '|'.join(HEB_MON) + ')', right)
        if m:
            dd, mm = int(m.group(1)), HEB_MON[m.group(2)]
        elif m2:
            dd, mm = 1, HEB_MON[m2.group(1)]
        else:
            return None
        yy = y0 + 1 if mm < m0 - 6 else y0 - 1 if mm > m0 + 6 else y0
    try:
        d = datetime.date(yy, mm, dd).isoformat()
    except ValueError:
        return None
    k = 'סדרה' if season or re.search(r'סדר', right) else 'סרט' if re.search(r'סרט', right) else \
        'סרט' if 'סרט' in h2 and 'סדרות' not in h2 else 'סדרה' if 'סדר' in h2 else ''
    return {'t': he, 'en': en, 'y': y, 'k': k, 'd': d, 'dub': dub}

def gadgety_vod():
    """Gadgety's monthly "what's new" lists for Partner TV+, HOT, Cellcom TV and HBO Max (title + day). Partner marks the
    dubbed ones; for the others only titles already in the database as dubbed are used (apply_vod)."""
    seen = load_cache('gadgety_seen')  # article url → the day it was last read
    found = set()
    for page in ('', 'tag/hot/', 'tag/partner/', 'tag/cellcom-tv/', 'tag/hbo-max/', 'streaming-content/'):
        try:
            h = get('https://www.gadgety.co.il/' + page, 'utf-8', delay=1)
        except Exception as e:
            log('gadgety list error', page, e); continue
        for m in re.finditer(r'https://www\.gadgety\.co\.il/\d+/((?:' + '|'.join(GADGETY) + r')-(' + '|'.join(EN_MON) + r')-(20\d\d))/', h):
            found.add(m.group(0))
    today = datetime.date.today()
    caches = {n: load_cache(c) for n, c in GADGETY_CACHE.items()}
    n_read = 0
    for url in sorted(found | set(seen)):
        m = re.search(r'/\d+/(.+)-(' + '|'.join(EN_MON) + r')-(20\d\d)/', url)
        if not m:
            continue
        y0, m0 = int(m.group(3)), EN_MON[m.group(2)]
        age = (today.year - y0) * 12 + today.month - m0
        if age > 3 or (url in seen and age < -1):
            continue  # older lists are done; read this month's and the next one's again (Gadgety updates them)
        if url in seen and age > 0 and seen[url] > f'{y0}-{m0:02d}-28':
            continue
        name = next((n for s, n in GADGETY.items() if re.match(s + '$', m.group(1))), None)
        if not name:
            continue
        try:
            h = get(url, 'utf-8', delay=1)
        except Exception as e:
            log('gadgety error', url, e); continue
        n_read += 1
        seen[url] = today.isoformat()
        body = h[h.find('entry-content'):] if 'entry-content' in h else h
        h2, items = '', []
        for b in re.finditer(r'<h2[^>]*>(.*?)</h2>|<(p|li)>\s*<strong>(.*?)</strong>(.*?)</\2>|<p>(.*?)</p>', body, re.S):
            if b.group(1) is not None:
                h2 = norm(re.sub(r'<[^>]+>', '', b.group(1)))
                continue
            if b.group(3) is not None:
                whole = norm(re.sub(r'<[^>]+>', '', b.group(3) + b.group(4)))
                sp = re.search(r'\s[–\-|]\s', whole)
                if not sp:
                    continue
                items.append([whole[:sp.start()], whole[sp.end():], h2, ''])
            elif items and b.group(5):
                items[-1][3] += ' ' + norm(re.sub(r'<[^>]+>', '', b.group(5)))
        c = caches[name]
        for left, right, hh, desc in items:
            it = gadgety_item(left, right, hh, desc, y0, m0)
            if it:
                t = it.pop('t')
                old = c.get(t) or {}
                it['d'] = min(old.get('d') or it['d'], it['d'])
                it['dub'] = it['dub'] or old.get('dub', False)
                c[t] = it
    for n, c in caches.items():
        save_cache(GADGETY_CACHE[n], c)
    save_cache('gadgety_seen', seen)
    log('gadgety: lists read', n_read, 'titles', {n: len(c) for n, c in caches.items()})

def hop_vod(site, cache_name):
    """New series on Hop! / Luli's own sites (WordPress): a series = a top category of their "shows", the day it went
    up = its first episode's. All of Hop!'s bought shows are dubbed (their about page); only titles in the database
    are used."""
    cats, page = {}, 1
    while page < 20:
        try:
            L = json.loads(get(f'https://{site}/wp-json/wp/v2/shows-category?per_page=100&page={page}&_fields=id,name,parent', 'utf-8', delay=0.5))
        except Exception:
            break
        for x in L:
            cats[x['id']] = (norm(x['name']), x['parent'])
        if len(L) < 100:
            break
        page += 1
    top = lambda i: i if not cats.get(i, ('', 0))[1] else top(cats[i][1])
    first, page = {}, 1
    while page < 40:
        try:
            L = json.loads(get(f'https://{site}/wp-json/wp/v2/shows?per_page=100&page={page}&_fields=date,shows-category', 'utf-8', delay=0.5))
        except Exception:
            break
        for x in L:
            for c in x.get('shows-category') or []:
                t = top(c)
                if t in cats:
                    first[t] = min(first.get(t, '9'), x['date'][:10])
        if len(L) < 100:
            break
        page += 1
    if not first:
        log(site, 'nothing read'); return
    cache = load_cache(cache_name)
    for i, d in first.items():
        t = cats[i][0]
        if re.search(r'קולנוע|ספיישל|שירים|הופ!? חוגג', t):
            continue
        cache[t] = {'d': min(cache.get(t, {}).get('d') or d, d), 'k': 'סדרה'}
    save_cache(cache_name, cache)
    log(site, 'series', len(first))

def senewo_page(url):
    for i in range(4):  # it answers 429 when asked quickly: one page every ~10s, and a minute's rest after a 429
        try:
            h = get(url, 'utf-8', tries=1, delay=10)
            break
        except urllib.error.HTTPError as e:
            if e.code != 429 or i == 3:
                raise
            time.sleep(60 * (i + 1))
    for m in re.finditer(r'<script[^>]*>(\{"component".*?)</script>', h, re.S):
        return json.loads(m.group(1))['props']
    return {}

def netflix_vod():
    """Netflix Israel's titles with a Hebrew dub, from senewo.com (an outside catalogue - Netflix's own needs a sign-in).
    A title counts as new when it is in Senewo's "new in Israel" list (30 days) or joins the dubbed list later."""
    cache = load_cache('senewo')  # nfid → {en, y, k, d, first}
    had = bool(cache)
    today = datetime.date.today().isoformat()
    dubbed, url, whole = {}, 'https://senewo.com/he/country/il/dubbed', False
    for _ in range(30):
        try:
            p = senewo_page(url)
        except Exception as e:
            log('senewo error', e); break
        for x in p.get('titles') or []:
            dubbed[str(x['nfid'])] = x
        url = p.get('next_url')
        if not url:
            whole = True; break
    if len(dubbed) < 40:
        log('senewo: too few dubbed titles', len(dubbed)); return
    try:
        new = {str(x['nfid']) for x in senewo_page('https://senewo.com/he/country/il/new').get('titles') or []}
    except Exception as e:
        log('senewo new error', e); new = set()
    joined = had and whole and cache.get('_whole')  # "joined the dubbed list" only between two complete readings
    for nf, x in dubbed.items():
        e = cache.get(nf) or {'en': x['title'], 'y': x.get('year'), 'k': 'סדרה' if x.get('vtype') == 'series' else 'סרט',
                              'first': today if joined else ''}
        if (nf in new or (joined and nf not in cache)) and not e.get('d'):
            try:
                t = senewo_page(x['url'])
                e['d'] = next((r.get('newdate') for r in (t.get('movie') or {}).get('regions') or [] if r.get('country_code') == 'IL'), None) or today
            except Exception:
                e['d'] = today
            if e['first'] and e['first'] > e['d']:
                e['d'] = e['first']  # the Hebrew dub joined an older title: the day it was seen dubbed
        cache[nf] = e
    cache['_whole'] = cache.get('_whole') or whole
    save_cache('senewo', cache)
    log('senewo: dubbed', len(dubbed), 'new now', len(new & set(dubbed)))

# kids channels in HOT's guide → the names the site uses
HOT_KIDS = {'הופ!': 'הופ!', 'דיסני': 'ערוץ דיסני', 'Zoom( זום )': 'ZOOM', "דיסני ג'וניור": "דיסני ג'וניור", "ניק ג'וניור": "ניק ג'וניור",
            'HOT לולי': 'Luli TV', 'ניקלודיאון': 'ניקולודיאון', "ערוץ ג'וניור": "ערוץ ג'וניור", 'טין ניק': 'טין ניק', 'ZOOM TOON': 'Zoom Toon',
            'DUCK TV': 'Duck TV', 'HOT באזז': 'HOT Buzz', 'לוגי': 'לוגי', 'יויו': 'Yoyo', 'בייבי': 'בייבי', 'ערוץ הכוכבים': 'ערוץ הכוכבים'}

HOT_NEW = re.compile(r'^חדש!\s*|,\s*חדש!$|\s*[-.]\s*(?:פרקים חדשים|פרק חדש|חדש)!?$')

def hot_title(raw):
    """A guide title → (show, season, marked new). Drops the episode part ("- 19. ללא מוצא") and the guide's
    "חדש!" / "פרקים חדשים!" mark, then a trailing season number."""
    t = re.sub(r'\s+-\s+\d+\.\s.*$', '', norm(raw))
    t2 = HOT_NEW.sub('', t).strip()
    marked, t = t2 != t, t2
    sm = re.search(r'\s+(\d{1,2})$', t)
    return (t[:sm.start()] if sm else t), (int(sm.group(1)) if sm else 0), marked

def hot_guide():
    """Channel premieres: HOT's public TV guide (5 days ahead) for the kids channels. A premiere is a show the guide
    marks "חדש!", or - after 4 weeks of learning what each channel airs - a show not aired there before or a season
    higher than any aired there before (an older season coming back is a rerun, Elior 31.12)."""
    api = 'https://www.hot.net.il/HotCmsApiFront/api/ProgramsSchedual/'
    def post(path, body):
        req = urllib.request.Request(api + path, data=body.encode(), method='POST',
                                     headers={'User-Agent': UA, 'Content-Type': 'application/json', 'Accept': 'application/json'})
        with urllib.request.urlopen(req, timeout=60) as r:
            d = json.loads(r.read().decode('utf-8'))
            return (json.loads(d) if isinstance(d, str) else d)['data']  # it answers JSON inside a JSON string
    ch = {c['channelID']: HOT_KIDS[c['channelTitleHe']] for c in post('GetChannelsSchedual', '')['channelDetails'] if c['channelTitleHe'] in HOT_KIDS}
    d0 = datetime.date.today()
    progs = post('GetProgramsSchedual', json.dumps({'ProgramsStartDateTime': d0.strftime('%Y/%m/%d') + ' 00:00:00',
                                                    'ProgramsEndDateTime': (d0 + datetime.timedelta(days=5)).strftime('%Y/%m/%d') + ' 23:59:59'}))['programsDetails']
    cache = load_cache('hotguide')
    if 'seen' in cache:  # the old cache: keep what it learned, drop its premieres (mostly reruns)
        mx = {}
        for k, v in cache['seen'].items():
            parts = k.split('|')
            if len(parts) == 3:
                t, s, _ = hot_title(parts[1] + (' ' + parts[2] if parts[2] != '0' else ''))
                mx[parts[0] + '|' + t] = max(mx.get(parts[0] + '|' + t, 0), s)
        cache = {'since': min(cache['seen'].values()), 'maxs': mx, 'prem': {}, 'marked': {}}
    since = cache.setdefault('since', d0.isoformat())
    learning = d0 < datetime.date.fromisoformat(since) + datetime.timedelta(days=28)
    maxs = cache.setdefault('maxs', {})      # "channel|show" → highest season aired there
    marked = cache.setdefault('marked', {})  # "channel|show|season" the guide marked new → first day
    prem = cache.setdefault('prem', {})      # "channel|show" → [day, season]
    n = 0
    for p in sorted(progs, key=lambda p: p['programStartTime']):
        c = ch.get(p['channelID'])
        if not c:
            continue
        t, s, new = hot_title(p['programTitle'])
        day = p['programStartTime'][:10].replace('/', '-')
        k1 = c + '|' + t
        prev = maxs.get(k1)
        if new:
            if k1 + '|' + str(s) not in marked:
                marked[k1 + '|' + str(s)] = day
                prem[k1] = [day, s]; n += 1
        elif not learning and (prev is None or (s > 1 and s > prev)):
            prem[k1] = [day, s if prev is not None or s > 1 else 0]; n += 1
        maxs[k1] = max(prev or 0, s)
    cut = (d0 - datetime.timedelta(days=60)).isoformat()
    cache['prem'] = {k: v for k, v in prem.items() if v[0] >= cut}
    save_cache('hotguide', cache)
    log('hot guide: kids channels', len(ch), 'programmes', len(progs), 'new premieres', n, '(learning until 4 weeks)' if learning else '')

def apply_premieres(prods):
    """Channel premieres from HOT's guide → p['prem'] = [[channel, day, season]] for titles in the database."""
    by = {}
    for p in prods:
        if p['cr'] and p.get('kind') == 'סדרה':
            by.setdefault(tkey(p['title']), []).append(p)
            for a in p.get('aka') or []:
                by.setdefault(tkey(a), []).append(p)
    key = os.environ.get('TMDB_KEY', '').strip()
    meta = load_cache('tmdb')
    auth = {'Authorization': 'Bearer ' + key} if len(key) > 40 else {}
    def season_aired(p, s):
        """The day TMDB says season s first aired (abroad), '' when unknown. Cached per show."""
        m = meta.get(f"meta|{p['title']}|{p.get('y1') or ''}") or {}
        if not key or m.get('tk') != 'tv' or not m.get('id'):
            return ''
        ck = f"seasons|{m['id']}"
        if ck not in meta:
            q = {} if auth else {'api_key': key}
            try:
                req = urllib.request.Request(f"https://api.themoviedb.org/3/tv/{m['id']}?" + urllib.parse.urlencode(q),
                                             headers={'User-Agent': UA, 'Accept': 'application/json', **auth})
                with urllib.request.urlopen(req, timeout=30) as r:
                    meta[ck] = {str(x['season_number']): x.get('air_date') or '' for x in json.loads(r.read().decode()).get('seasons', [])}
                time.sleep(0.05)
            except Exception as e:
                log('premiere season check error', p['title'], e); return ''
        return meta[ck].get(str(s), '')
    n = old_s = 0
    for k, (day, s) in (load_cache('hotguide').get('prem') or {}).items():
        c, t = k.split('|', 1)
        L = list({id(p): p for p in by.get(tkey(t), [])}.values())
        if len(L) == 1:
            if s > 1:  # a season that first aired abroad over 3 years before is a rerun here (Elior 31.12)
                a = season_aired(L[0], s)
                if a and a < str(int(day[:4]) - 3) + day[4:]:
                    old_s += 1; continue
            L[0].setdefault('prem', []).append([c, day, s]); n += 1
    if key:
        save_cache('tmdb', meta)
    log('channel premieres matched', n, 'old seasons dropped (TMDB)', old_s)

VOD_SAME = {'הרפתקאות טינטין': 'טינטין (2011)'}
# a service's name for one title only on that service (HBO Max lists the series by its first season's name, Elior 30.12)
VOD_SAME_SRC = {'HBO Max': {'הארי פוטר ואבן החכמים': 'הארי פוטר'}}

def apply_vod(prods):
    """Mark the titles that streaming services and channels offer dubbed, with the day each added them (for "עכשיו בדיבוב").
    yes, FREE TV and Partner TV mark the dubbed ones; for the other lists (HOT, Cellcom TV, HBO Max, Hop!, Luli) only
    titles already in the database as dubbed count, of the same kind and year."""
    by, byen = {}, {}
    for p in prods:
        by.setdefault(tkey(p['title']), []).append(p)
        if p.get('orig'):
            byen.setdefault(tkey(p['orig']), []).append(p)
    srcs = [('yes', 'yes', 0), ('freetv', 'FREE TV', 0), ('g_partner', 'Partner TV', 'dub'), ('g_hot', 'HOT', 1),
            ('g_cellcom', 'Cellcom TV', 1), ('g_hbo', 'HBO Max', 1), ('hop', 'הופ!', 1), ('luli', 'Luli TV', 1)]
    for src, name, strict in srcs:
        cache = load_cache(src)
        n = 0
        for t, v in cache.items():
            if strict == 'dub' and not v.get('dub'):
                continue
            if t in VOD_SAME_SRC.get(name, {}):
                t = VOD_SAME_SRC[name][t]
            elif t in VOD_SAME:  # the service's name is another title's (yes "הרפתקאות טינטין" = Spielberg's film "טינטין", Elior 29.12)
                t, v = VOD_SAME[t], {**v, 'k': 'סרט' if VOD_SAME[t].endswith(')') else v.get('k')}
            ym = re.search(r'\s*\(((?:19|20)\d\d)\)$', t)
            L = [p for p in by.get(tkey(t[:ym.start()] if ym else t), []) if p['cr']]
            if not L and v.get('en'):
                L = [p for p in byen.get(tkey(v['en']), []) if p['cr']]
            yr = int(ym.group(1)) if ym else v.get('y')
            if strict == 1:  # a list that doesn't say "dubbed": the same kind, and the year when it gives one
                L = [p for p in L if v.get('k') and p.get('kind') == v['k'] and (not yr or abs((p.get('y1') or 0) - int(yr)) <= 1)]
            else:
                L = [p for p in L if not v.get('k') or p.get('kind') == v['k']] or L
                if yr and len(L) > 1:
                    L = [p for p in L if abs((p.get('y1') or 0) - int(yr)) <= 3] or L
            if len(L) == 1 and v.get('d'):
                L[0].setdefault('vod', []).append([name, v['d']]); n += 1
        log(name, 'matched', n, 'of', len(cache))
    # Netflix (senewo): English names, matched by the original title + year
    n = 0
    for nf, v in load_cache('senewo').items():
        if not isinstance(v, dict) or not v.get('d'):
            continue
        L = [p for p in byen.get(tkey(v.get('en') or ''), []) if p['cr'] and p.get('kind') == v.get('k')]
        if v.get('y') and len(L) > 1:
            L = [p for p in L if abs((p.get('y1') or 0) - int(v['y'])) <= 1]
        if len(L) == 1:
            L[0].setdefault('vod', []).append(['Netflix', v['d']]); n += 1
    log('Netflix matched', n)
    apply_premieres(prods)

def anim_check(prods):
    """Titles marked 'אנימציה' (from Ishim) that TMDB doesn't list as animation - a list for review, nothing changed."""
    key = os.environ.get('TMDB_KEY', '').strip()
    if not key:
        return
    meta = load_cache('tmdb')
    g = load_cache('tmdb_genres')
    auth = {'Authorization': 'Bearer ' + key} if len(key) > 40 else {}
    out = []
    for p in prods:
        if 'אנימציה' not in (p.get('genres') or []):
            continue
        m = meta.get(f"meta|{p['title']}|{p.get('y1') or ''}") or {}
        if not m.get('id') or m.get('tk') not in ('movie', 'tv'):
            continue
        ck = f"{m['tk']}|{m['id']}"
        if ck not in g:
            q = {} if auth else {'api_key': key}
            try:
                req = urllib.request.Request(f"https://api.themoviedb.org/3/{m['tk']}/{m['id']}?" + urllib.parse.urlencode(q),
                                             headers={'User-Agent': UA, 'Accept': 'application/json', **auth})
                with urllib.request.urlopen(req, timeout=30) as r:
                    g[ck] = [x['id'] for x in json.loads(r.read().decode()).get('genres', [])]
                time.sleep(0.05)
            except Exception as e:
                log('anim check error', e); continue
        if g[ck] and 16 not in g[ck]:
            out.append({'title': p['title'], 'y1': p.get('y1'), 'orig': p.get('orig'), 'kind': p.get('kind'), 'tmdb': ck, 'genres': g[ck]})
    save_cache('tmdb_genres', g)
    json.dump(out, open(os.path.join(ROOT, 'data', 'anim-check.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    log('animation check: not animation on TMDB', len(out))

JUNK_NAMES = {'Choir','Cast','Chorus','unknown','Unknown','Various','Unidentified voice','SC Produb','TK Israel','The Kitchen Miami'}

def one_episode(prods):
    """'(פרקים 1)' reads '(פרק 1)' - a single episode is singular."""
    for p in prods:
        for c in p['cr']:
            if len(c) > 2 and c[2]:
                c[2] = re.sub(r'\(פרקים (\d+)\)', r'(פרק \1)', c[2])
                c[2] = re.sub(r'\s*/\s*/\s*', ' / ', c[2])
        seen, keep = set(), []
        p['cr'] = [c for c in p['cr'] if c[0] not in JUNK_NAMES]  # placeholders / studios listed as people
        for c in p['cr']:  # the same credit twice (two sources, same words) is kept once
            k = (c[0], c[1], c[2] if len(c) > 2 else '')
            if k not in seen:
                seen.add(k); keep.append(c)
        p['cr'] = keep

def vod_one(prods):
    """'yes VOD', 'HOT VOD Young': a dubbed film is usually on every VOD service, so it just reads 'VOD'."""
    for p in prods:
        v = p.get('platform') or ''
        if re.search('vod', v, re.I):
            p['platform'] = ', '.join(dict.fromkeys('VOD' if re.search('vod', x, re.I) else x for x in re.split(r'\s*,\s*', v)))

def drop_empty_twins(prods):
    """A title with no credits of its own beside a same-name, same-year title that has credits is the same
    show from another source (\"סמי הכבאי\" 1987 twice, once as the Welsh "Sam Tân"): the empty one goes."""
    full = {(p['title'], p.get('y1')) for p in prods if p['cr']}
    keep = []
    for p in prods:
        if not p['cr'] and (p['title'], p.get('y1')) in full:
            log('dropped empty twin', p['title'], p.get('y1'), p.get('orig'))
            continue
        keep.append(p)
    prods[:] = keep

SOURCE_LABEL = {'dubdb': 'המאגר הקהילתי', 'edb': 'אידיבי', 'seret': 'סרט', 'movieland': 'מובילנד', 'wiki': 'ויקיפדיה', 'hotcinema': 'הוט סינמה', 'cartoons': 'המצוירים'}


def source_health(found, ran, failed):
    # per source: how many titles it gives, when a title new to it last appeared, when it last ran fine.
    # Written to public/source-health.json; the weekly quality report and the admin page warn when a source goes quiet.
    path = os.path.join(ROOT, 'public', 'source-health.json')
    try:
        old = json.load(open(path, encoding='utf-8'))
    except Exception:
        old = {}
    today = datetime.datetime.utcnow().strftime('%Y-%m-%d')
    by_label = {lab: n for n, lab in SOURCE_LABEL.items()}
    out = {}
    for label, items in found:
        name = by_label.get(label, label)
        keys = sorted({hashlib.sha1(f"{(it.get('title') or '').strip()}|{it.get('y1') or ''}".encode()).hexdigest()[:8] for it in items})
        o = old.get(name, {})
        seen = set(o.get('keys', []))
        new = [k for k in keys if k not in seen]
        out[name] = {
            'label': label,
            'titles': len(keys),
            'last_new': today if (new and seen) or not o.get('last_new') else o.get('last_new'),
            'last_ok': today if name in ran and name not in failed else o.get('last_ok', ''),
            'failed': name in failed,
            'keys': sorted(seen | set(keys)),
        }
    json.dump(out, open(path, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--only', default='')
    ap.add_argument('--limit', type=int, default=0)
    a = ap.parse_args()
    base = json.load(open(os.path.join(ROOT, 'data', 'base.json'), encoding='utf-8'))
    KNOWN.update(c[0] for p in base['prods'] for c in p['cr'] if c[1] in ('cast', 'guest'))
    found = []
    failed = set()
    names = [x for x in a.only.split(',') if x] or list(SOURCES)
    for name in names:
        try:
            items, label = SOURCES[name](a.limit)
            log(f'{name}: {len(items)} titles with data')
            found.append((label, items))
        except Exception as e:
            log(f'{name}: FAILED {type(e).__name__}: {e}')
            failed.add(name)
            items = [v['prod'] for v in load_cache(name).values() if isinstance(v, dict) and v.get('prod')]
            if items:  # keep what was collected before (some sites are read from Elior's own computer)
                log(f'{name}: using {len(items)} saved titles')
                found.append(({'dubdb': 'המאגר הקהילתי', 'edb': 'אידיבי', 'seret': 'סרט', 'movieland': 'מובילנד', 'wiki': 'ויקיפדיה', 'hotcinema': 'הוט סינמה', 'cartoons': 'המצוירים'}[name], items))
    # sources were run with fresh caches; also include cached results of sources not run now
    for name in SOURCES:
        if name not in names:
            c = load_cache(name)
            label = {'dubdb': 'המאגר הקהילתי', 'edb': 'אידיבי', 'seret': 'סרט', 'movieland': 'מובילנד', 'wiki': 'ויקיפדיה', 'hotcinema': 'הוט סינמה', 'cartoons': 'המצוירים'}[name]
            found.append((label, [v['prod'] for v in c.values() if v.get('prod')]))
    source_health(found, set(names), failed)
    # movieland's "שחקנים" line names the original (English) cast even on dubbed films' pages, so its credits are not used
    for label, items in found:
        if label == 'מובילנד':
            for it in items:
                it['cr'] = []
    ap_, ac_ = merge(base, found)
    # a page that lists the cast in English letters ("Eran Mor"): the Hebrew spelling the other pages give for that person
    NAME_HE.update(load_cache('names_he'))
    tr = 0
    for p in base['prods']:
        for c in p['cr']:
            if not re.search('[\u0590-\u05FF]', c[0]) and c[0].lower() in NAME_HE:
                c[0] = NAME_HE[c[0].lower()]; tr += 1
    log('english names given in hebrew:', tr)
    hebrew_by_sound(base['prods'])
    add_tmdb_posters(base['prods'])
    add_tmdb_plots(base['prods'])
    one_episode(base['prods'])
    drop_empty_twins(base['prods'])
    try:  # titles Elior removed from the site (overrides _tdrop "title|y1", 29.12: a fake dub)
        _dr = set(json.load(open(os.path.join(ROOT, 'public', 'overrides.json'), encoding='utf-8')).get('_tdrop') or [])
        if _dr:
            _n = len(base['prods']); base['prods'][:] = [p for p in base['prods'] if f"{p.get('title')}|{p.get('y1') or ''}" not in _dr]; log('titles dropped by _tdrop', _n - len(base['prods']))
    except Exception as e:
        log('_tdrop FAILED', e)
    vod_one(base['prods'])
    try:
        anim_check(base['prods'])
    except Exception as e:
        log('anim check FAILED', e)
    log('posters:', sum(1 for p in base['prods'] if p.get('poster')))
    base['updated'] = datetime.datetime.utcnow().strftime('%Y-%m-%d')
    os.makedirs(os.path.join(ROOT, 'public'), exist_ok=True)
    fix_all(base['prods'])
    clean_titles(base['prods'])
    merge_duplicate_titles(base['prods'])
    fold_rereleases(base['prods'])
    finish_titles(base['prods'])
    merge_spellings(base['prods'])  # joined titles can bring the same person twice
    drop_companies(base['prods'])
    try:
        israeli_posters(base['prods'])
    except Exception as e:
        log('israeli posters failed', e)
    more_posters(base['prods'])
    assign_parts(base['prods'])
    drop_part_doubles(base['prods'])
    try:
        add_trailers(base['prods'])
    except Exception as e:
        log('trailers FAILED', e)
    try:
        now_showing(base['prods'])
    except Exception as e:
        log('now showing FAILED', e)
    try:
        united_king(base['prods'])
    except Exception as e:
        log('united king FAILED', e)
    try:
        freetv_vod()
    except Exception as e:
        log('freetv FAILED', e)
    try:
        gadgety_vod()
    except Exception as e:
        log('gadgety_vod() FAILED', e)
    try:
        hop_vod('hop.co.il', 'hop')
    except Exception as e:
        log('hop FAILED', e)
    try:
        hop_vod('www.luli.tv', 'luli')
    except Exception as e:
        log('luli FAILED', e)
    try:
        netflix_vod()
    except Exception as e:
        log('netflix_vod() FAILED', e)
    try:
        hot_guide()
    except Exception as e:
        log('hot_guide() FAILED', e)
    try:
        apply_vod(base['prods'])
    except Exception as e:
        log('vod FAILED', e)
    merge_duplicate_titles(base['prods'])  # streaming lists (apply_vod) can bring a second spelling of a title
    try:
        char_pictures(base['prods'])
    except Exception as e:
        log('character pictures FAILED', e)
    try:
        base['life'] = person_dates(base['prods'])
    except Exception as e:
        log('birth dates FAILED', e)
    try:  # Israeli cinema premieres EDB gave for films that had none (edb_premieres.py)
        ep = load_cache('edb_premieres')
        for p in base['prods']:
            d = ep.get(f"{p['title']}|{p.get('y1')}")
            if isinstance(d, str) and not p.get('premiere'):
                p['premiere'] = d
    except Exception as e:
        log('edb premieres FAILED', e)
    try:
        dub_years(base['prods'], found)
    except Exception as e:
        log('dub years FAILED', e)
    for p in base['prods']:
        p.pop('_my', None)
        for c in p.get('credits') or p.get('cr') or []:
            if isinstance(c, list) and len(c) > 2 and isinstance(c[2], str) and ('{' in c[2] or '}' in c[2]):
                c[2] = role_tidy(c[2])
    try:
        from songs import split_songs
        log('song names moved to music:', split_songs(base['prods'], pt))
    except Exception as e:
        log('songs FAILED', e)
    try:
        import manual_titles
        log('titles set by hand:', manual_titles.apply(base['prods'], lambda n, k, r, i: [n, k, r, None] + ([i] if i is not None else [])))
    except Exception as e:
        log('manual titles FAILED', e)
    json.dump(compact(base), open(os.path.join(ROOT, 'public', 'data.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    log(f'merged: +{ap_} titles, +{ac_} credits, total {len(base["prods"])} titles')
    open(os.path.join(ROOT, 'data', 'last-run.txt'), 'w', encoding='utf-8').write('\n'.join(LOG) + '\n')

if __name__ == '__main__':
    main()
