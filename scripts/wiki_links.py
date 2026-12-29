# Voice actors who have a Hebrew Wikipedia article that speaks of dubbing -> public/wiki.json {name: article title} (Elior 29.12: a Wikipedia button on the person page)
import json,urllib.request,urllib.parse,time,re,sys
UA={'User-Agent':'EchodubBot/1.0 (https://www.echodub.org; credits site)'}
def api(params):
    params.update(format='json',formatversion='2',action='query')
    data=urllib.parse.urlencode(params).encode()
    for t in range(5):
        try:
            r=urllib.request.urlopen(urllib.request.Request('https://he.wikipedia.org/w/api.php',data=data,headers=UA),timeout=60);return json.loads(r.read())
        except Exception as e: time.sleep(5*(t+1))
    raise SystemExit('api failed')
d=json.load(open('public/data.json'));N=d['names']
used=set()
for p in d['prods']:
    for c in p['cr']: used.add(N[c[0]])
names=sorted(n for n in used if re.search('[א-ת]',n) and len(n)>3)
print(len(names),file=sys.stderr)
exist={}
for i in range(0,len(names),50):
    B=names[i:i+50];j=api({'titles':'|'.join(B),'redirects':'1','prop':'pageprops'})
    q=j['query'];red={x['from']:x['to'] for x in q.get('redirects',[])};nm={x['from']:x['to'] for x in q.get('normalized',[])}
    pg={x['title']:x for x in q['pages']}
    for n in B:
        t=nm.get(n,n);t=red.get(t,t);x=pg.get(t)
        if x and not x.get('missing') and 'disambiguation' not in (x.get('pageprops') or {}): exist[n]=t
    time.sleep(1)
print('exist',len(exist),file=sys.stderr)
# check article content mentions dubbing
T=sorted(set(exist.values()));ok=set()
for i in range(0,len(T),20):
    B=T[i:i+20];j=api({'titles':'|'.join(B),'prop':'revisions|categories','rvprop':'content','rvslots':'main','cllimit':'max'})
    for x in j['query']['pages']:
        try: txt=x['revisions'][0]['slots']['main']['content']
        except Exception: continue
        cats=' '.join(c['title'] for c in x.get('categories') or [])
        # the person is a voice actor: Wikipedia's dubbing category, or dubbing said in the article more than in passing
        if re.search(r'מדבב|דיבוב',cats) or len(re.findall(r'דיבוב|מדבב|דובב|דיבב|מדובב',txt))>=3: ok.add(x['title'])
    time.sleep(1)
out={n:t for n,t in exist.items() if t in ok}
# a redirect may lead to someone else ("יואב כרם" -> "שי זורניצר"): keep it only when it shares a word with the name and isn't another person on the site
allnames=set(names)
w=lambda x:set(re.split(r"[\s\-]+",re.sub(r"\s*\(.*?\)","",x)))
out={n:t for n,t in out.items() if t==n or (t not in allnames and w(n)&w(t))}
import os
old=json.load(open('public/wiki.json')) if os.path.exists('public/wiki.json') else {}
for n,t in old.items():
    if t=='': out[n]=''  # an entry the admin turned off stays off
json.dump(out,open('public/wiki.json','w'),ensure_ascii=False,indent=0,sort_keys=True)
print('dub articles',len(out),file=sys.stderr)
