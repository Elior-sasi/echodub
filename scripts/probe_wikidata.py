"""Test only: how many titles can be matched to TMDB exactly through English Wikipedia + Wikidata (no names or years guessed)."""
import json,re,urllib.request,urllib.parse,time
d=json.load(open('public/data.json'));P=[p for p in d['prods'] if p.get('cr')]
UA={'User-Agent':'echodub/1.0 (https://www.echodub.org)'}
def get(u):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=60) as r: return json.load(r)
        except Exception as e: err=e;time.sleep(20+20*i)
    raise err
def latin(o):
    for part in re.split(r'\s*/\s*',o or ''):
        part=re.sub(r'\s*\((?:19|20)\d\d\)\s*$','',part).strip()
        if part and re.search('[A-Za-z]',part) and not re.search('[\u0590-\u05ff\u3040-\u30ff\u4e00-\u9fff]',part): return part
    return ''
todo=[]
for p in P:
    n=latin(p.get('orig'))
    if not n: continue
    oy=re.search(r'\(((?:19|20)\d\d)\)\s*$',p.get('orig') or '')
    tv=p.get('kind') in ('סדרה','תוכנית')
    tries=[n, n+(' (TV series)' if tv else ' (film)')]
    if oy: tries.insert(0, n+f" ({oy.group(1)} {'TV series' if tv else 'film'})")
    todo.append((p,tv,tries))
alltitles=sorted({t for _,_,ts in todo for t in ts})
print('lookups',len(alltitles))
t2q={}
for i in range(0,len(alltitles),50):
    b=alltitles[i:i+50];time.sleep(1.5)
    j=get('https://en.wikipedia.org/w/api.php?'+urllib.parse.urlencode({'action':'query','titles':'|'.join(b),'prop':'pageprops','ppprop':'wikibase_item','redirects':1,'format':'json'}))
    m={}
    for x in j['query'].get('normalized',[]): m[x['to']]=x['from']
    for x in j['query'].get('redirects',[]): m[x['to']]=m.get(x['from'],x['from'])
    for pg in j['query']['pages'].values():
        q=pg.get('pageprops',{}).get('wikibase_item')
        if q: t2q[m.get(pg['title'],pg['title'])]=q
qs=sorted(set(t2q.values()));print('wikidata items',len(qs))
info={}
for i in range(0,len(qs),50):
    time.sleep(1.5);j=get('https://www.wikidata.org/w/api.php?'+urllib.parse.urlencode({'action':'wbgetentities','ids':'|'.join(qs[i:i+50]),'props':'claims','format':'json'}))
    for q,e in j.get('entities',{}).items():
        c=e.get('claims',{})
        v=lambda k:[x['mainsnak'].get('datavalue',{}).get('value') for x in c.get(k,[])]
        yrs=[int(x['time'][1:5]) for x in v('P577')+v('P580') if isinstance(x,dict) and 'time' in x]
        info[q]={'mv':v('P4947'),'tv':v('P4983'),'y':min(yrs) if yrs else None}
res={}
for p,tv,tries in todo:
    for t in tries:
        q=t2q.get(t);
        if not q: continue
        e=info.get(q,{});ids=e.get('tv' if tv else 'mv') or []
        if ids and (not e.get('y') or not p.get('y1') or -1<=p['y1']-e['y']<=40):
            res[(p['title'],p.get('y1'))]=('tv' if tv else 'movie',ids[0],t);break
print('matched titles',len(res),'of',len(todo))
nop=[p for p in P if not p.get('poster')]
print('no poster now',len(nop),'matched among them',sum(1 for p in nop if (p['title'],p.get('y1')) in res))
for p in nop:
    k=(p['title'],p.get('y1'))
    if k in res: print('  ',p['title'],p.get('y1'),'->',res[k])
json.dump({f'{a}|{b or ""}':v for (a,b),v in res.items()},open('wdres.json','w'),ensure_ascii=False)
