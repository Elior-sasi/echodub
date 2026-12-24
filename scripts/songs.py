"""Song names credited to a person ('"כוח קסם" / מיקס / "קסם"') are songs they performed, not a crew job or a character.
They leave "תפקידים נוספים" for "מוזיקה ושירה"; real jobs on the same line (מיקס, עריכה, תרגום) stay where they were.
Run by update.py on every update; `python scripts/songs.py` does the same to the saved data.json."""
import json, os, re

# song names the sources give without quotation marks
BARE = {'תן לי את ידך', 'השיר שנשיר', 'שיר החמישייה המופלאה', 'קוראים לו קיפר', 'חכי עד שיראה אותר', 'בלתי עציר',
        'שברת לי את הלב אז פוצצתי את החווה', 'שדון שדון', 'חזיר קטן אחד', 'איזה סיפור לשמוע רוצים', 'דמיון, דמיון, הרפתקה',
        'של מי הקסם?', 'אתהטובבזמרים', 'לאן אלך מכאן', 'איזה יום בלונדון', '(לאן אלך מכאן (חזרה)', 'לכל דבר כמה פנים',
        'עולם אחר', 'האש מן התופת', 'צמאה להיות הראשונה'}
FIXED = {'אתהטובבזמרים': 'אתה טוב בזמרים'}
PLAIN = re.compile(r'^שיר (?:ה)?(?:פתיחה|סיום|נושא)$')

def clean(t):
    t = re.sub('[\u200b-\u200f\u202a-\u202e\u2066-\u2069]', '', t).strip()
    # marks thrown to the wrong side by the copy: '"?מתי אתחיל את החיים" 1-"', '"!?זה מה שאקבל"', '(המשאלה (רפריזה'
    t = re.sub(r'(?<![\u05D0-\u05EA])"|"(?![\u05D0-\u05EA])', '', t).strip()
    t = re.sub(r'\s+(\d)-$', r' \1', t)
    m = re.match(r'^([!?]+)(.+?)( \d)?$', t)
    if m:
        t = m[2] + m[1][::-1] + (m[3] or '')
    m = re.match(r'^\(([^()]+) \(([^()]+)\)?$', t)
    if m:
        t = f'{m[1]} ({m[2]})'
    m = re.match(r'^\(([^()]+)\) (.+)$', t)
    if m:
        t = f'{m[2]} ({m[1]})'
    if t.count(')') > t.count('('):
        t = t[:-1] if t.endswith(')') else t
    elif t.count('(') > t.count(')'):
        t += ')'
    return FIXED.get(t, t).strip()

def is_song(t):
    b = re.sub('[\u200b-\u200f]', '', t)
    return b in BARE or bool(re.search(r'(?<![\u05D0-\u05EA])"|"(?![\u05D0-\u05EA])', b)) or bool(PLAIN.match(b))

def split_songs(prods, part):
    """part(row) -> the studio part a row belongs to (or None). Rows are [name, kind, role, ...]."""
    moved = 0
    for p in prods:
        out, mine = [], {}
        for r in p['cr']:
            if r[1] != 'other' or len(r) < 3 or not r[2]:
                out.append(r)
                continue
            toks = [x.strip() for x in re.split(r'\s*/\s+|\s+/\s*', r[2]) if x.strip()]
            songs = [clean(x) for x in toks if is_song(x)]
            jobs = [x for x in toks if not is_song(x)]
            if not songs:
                out.append(r)
                continue
            moved += 1
            if jobs:
                j = list(r); j[2] = ' / '.join(jobs)
                if j not in out:
                    out.append(j)
            s = mine.get((r[0], part(r)))
            if s is None:
                s = list(r); s[1] = 'music'; s[2] = []
                mine[(r[0], part(r))] = s
                out.append(s)
            s[2] += [x for x in songs if x and x not in s[2]]
        for s in mine.values():
            s[2] = ' / '.join(x if PLAIN.match(x) else f'"{x}"' for x in s[2])
        # a bare "שירה" for the same person says nothing the song names don't
        p['cr'] = [r for r in out if not (r[1] == 'music' and len(r) > 2 and r[2] in ('', 'שירה') and '"' in str((mine.get((r[0], part(r))) or ['', '', ''])[2]))]
    return moved

if __name__ == '__main__':
    f = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'data.json')
    d = json.load(open(f, encoding='utf-8'))
    N, K = d['names'], d['kinds']
    for p in d['prods']:
        p['cr'] = [[c[0], K[c[1]], *c[2:]] for c in p['cr']]
    n = split_songs(d['prods'], lambda r: r[3] if len(r) > 3 else None)
    for p in d['prods']:
        p['cr'] = [[c[0], K.index(c[1]), *c[2:]] for c in p['cr']]
    json.dump(d, open(f, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
    print('song rows moved:', n)
