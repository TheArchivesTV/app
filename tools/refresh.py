"""Generate the English HTTPS live lineup. Python 3.10+, standard library only."""
import sys, os, time, re, json, gzip, tempfile, html, hashlib, concurrent.futures
from urllib.request import Request, urlopen
from pathlib import Path
from datetime import datetime, timezone
from collections import defaultdict, Counter
from functools import lru_cache
from freeview import refresh as refresh_freeview

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'live.json'
NOW=int(time.time())
CACHE=Path(os.getenv('EPG_CACHE',tempfile.gettempdir()))/'archives-tv-xmltv'
CACHE.mkdir(exist_ok=True)
def fetch(url):
    p=CACHE/hashlib.sha256(url.encode()).hexdigest()
    if not p.exists() or NOW-p.stat().st_mtime>14400:
        tmp=p.with_suffix('.tmp')
        with urlopen(Request(url,headers={'User-Agent':'TheArchivesTV/1.0 (XMLTV guide refresh)'}),timeout=65) as r,tmp.open('wb') as f:
            while data:=r.read(262144): f.write(data)
        tmp.replace(p)
    return p
def text(url):return fetch(url).read_text('utf-8-sig')
def norm(s):return re.sub('[^a-z0-9+]','',s.lower())
def load(k):
    url='https://iptv-org.github.io/api/'+k+'.json' if k not in ('fam','music') else 'https://raw.githubusercontent.com/famelack/famelack-data/main/tv/categories/'+('all' if k=='fam' else k)+'.json'
    return json.loads(text(url))
pool=concurrent.futures.ThreadPoolExecutor(5)
channels,feeds,streams,countries,fam,music_catalogue,guides=pool.map(load,['channels','feeds','streams','countries','fam','music','guides'])
names=defaultdict(set)
main={}
db={}
def add(key,name,cc,urls,provider):
    urls=[url for url in urls if url.startswith('https://') and '.m3u8' in url.lower() and not re.search(r'[\s<>"]',url)]
    if not urls or norm(name) in {'foxnewsradio'}:return
    c=db.setdefault(key,dict(name=name,country=cc,urls=[],sources=[]))
    for url in urls:
        if url not in c['urls']:c['urls'].append(url)
    if provider not in c['sources']:c['sources'].append(provider)
    names[cc,norm(name)].add(key)
for f in feeds:
    if f['is_main']:main[f['channel']]=f
lookup={c['id']:c for c in channels}
def allowed(c):
    return not c['is_nsfw'] and not c['closed'] and not set(c['categories'])&{'xxx','adult'}
for s in streams:
    k=s['channel']
    if k not in main or k not in lookup or s['referrer'] or s['user_agent']:continue
    f=main[k];c=lookup[k]
    if s['feed'] not in (f['id'],None) or 'eng' not in f['languages'] or not allowed(c):continue
    add(k,c['name'],c['country'].lower(),[s['url']],'iptv-org')
for k,c in lookup.items():
    names[c['country'].lower(),norm(c['name'])].add(k)
music_ids={f['nanoid'] for f in music_catalogue}
music_keys=set()
for item in fam:
    if 'eng' not in item['languages']:continue
    name=item['name'];cc=item['country'].lower();cc='uk' if cc=='gb' else cc
    if re.search(r'\bradio\b',name,re.I) and item['nanoid'] not in music_ids:continue
    keys=names[cc,norm(name)]
    if len(keys)>1:continue
    k=next(iter(keys),'fam:'+item['nanoid'])
    if k in lookup and not allowed(lookup[k]):continue
    add(k,name,cc,item['sources'].get('streams',[]),'Famelack')
    if item['nanoid'] in music_ids:music_keys.add(k)

def genres_for(key):
    genres=set(lookup.get(key,{}).get('categories',[]))
    name=db[key]['name']
    if (key in music_keys or norm(name) in {'allhiphop','caribbeangospeltv','traceuk'}
            or re.search(r'\b(music|vevo|karaoke)\b',name,re.I)):
        genres.add('music')
    return sorted(genres)

mapped=set()
for g in guides:
    k=g['channel']
    if k in db and k in main and g['feed']==main[k]['id'] and g['lang']=='en' and g['site_name']:
        mapped.add((k,norm(g['site_name'])))
codes=Counter(c['country'] for c in db.values())
print('Candidates',len(db),codes.most_common(12),flush=True)
country={norm(c['name']):c['code'].lower() for c in countries}
country.update(uk='uk',unitedkingdom='uk',unitedstates='us',uae='ae',korea='kr',czech='cz',bosnia='ba',macedonia='mk',dominican='do',trinidad='tt')
jobs=[('EPGShare','https://epgshare01.online/epgshare01/epg_ripper_ALL_SOURCES1.xml.gz','')]
for provider,page,pat in [('Open-EPG','https://www.open-epg.com/app/guides.php',r'https://www.open-epg.com/files/([\w-]+)\.xml\.gz'),('IPTV-EPG','https://iptv-epg.org/guides',r'https://iptv-epg.org/files/epg-([\w-]+)\.xml')]:
    try:
        for slug in sorted(set(re.findall(pat,text(page)))):
            cc=country.get(slug,slug)
            if cc in codes:
                jobs.append((provider,'https://www.open-epg.com/files/'+slug+'.xml.gz' if provider=='Open-EPG' else 'https://iptv-epg.org/files/epg-'+slug+'.xml.gz',cc))
    except Exception as e:print(provider,e)
jobs.sort(key=lambda j:-codes.get(j[2],99999))
def download(job):
    try:return fetch(job[1])
    except Exception as e:print('Unavailable',job[1],e,flush=True)
downloads=list(pool.map(download,jobs))
print('Downloaded',sum(bool(p) for p in downloads),'guides',flush=True)


@lru_cache(maxsize=100000)
def timestamp(value):
    return int(datetime.strptime(value.decode(),'%Y%m%d%H%M%S %z').timestamp())

def key_for(ident,title,cc):
    if ident in db:return ident,4 if (ident,norm(title)) in mapped else 3
    if ident in lookup:return None,0
    suffix=ident.rsplit('.',1)[-1].lower()
    if len(suffix)==2:cc='uk' if suffix=='gb' else suffix
    if not cc:return None,0
    title=re.sub('^'+cc+r'\s*-\s*|\.'+cc+'$','',title,flags=re.I)
    matches=set()
    for n in [title,ident.rsplit('.',1)[0]]:
        clean=norm(n)
        if len(clean)<3:continue
        matches.update(names.get((cc,clean),()))
    if len(matches)==1 and next(iter(matches)) in db:
        k=next(iter(matches))
        if norm(db[k]['name']) in (norm(title),norm(ident.rsplit('.',1)[0])):return k,2
    return None,0

channel_re=re.compile(rb'<channel id="([^"]+)"[^>]*>\s*<display-name[^>]*>([^<]+)')
event_re=re.compile(rb'<programme start="([^"]+)" stop="([^"]+)" channel="([^"]+)"[^>]*>\s*<title[^>]*>([^<]+)')
def parse(job,p):
    provider,url,cc=job
    ids={}; events=defaultdict(list)
    if not p:return {}
    with gzip.open(p) as f:
        tail=b''
        while chunk:=f.read(1024*1024):
            buffer=tail+chunk
            cut=buffer.rfind(b'\n')
            body,tail=buffer[:cut+1],buffer[cut+1:]
            if len(tail)>2000000:raise ValueError('Unexpected XML layout')
            if b'<channel id=' in body:
                for ident,title in channel_re.findall(body):
                    key,rank=key_for(html.unescape(ident.decode()),html.unescape(title.decode()),cc)
                    if key:ids[ident]=(key,rank)
            if b'<programme ' not in body:continue
            # Keep the final partial record when the title falls in the next chunk.
            last=body.rfind(b'<programme ')
            if b'</programme>' not in body[last:]:
                tail=body[last:]+tail;body=body[:last]
            for m in event_re.finditer(body):
                ident=m[3]
                if ident not in ids:continue
                try:a,b=timestamp(m[1]),timestamp(m[2])
                except ValueError:continue
                if b<=NOW or a>NOW+7*86400 or not 0<b-a<=86400:continue
                title=html.unescape(m[4].decode()).strip()
                if norm(title).endswith('programming') or norm(title).startswith('newmediatvisadynamic'):continue
                if not title or norm(title) in ('channeloffair','noeventtoday','signoff','tobeannounced','channelnolongeravailable','thescheduleisnotavailable','tbd','noinformation','noinformationavailable','noprograminformation','noprogramminginformation','nodata','tba','tobeadvised','offair','noschedule','programmingunavailable','noprogrammeinformation','tobedetermined','programming','unavailable'):continue
                events[ident].append((a,b,title))
    results={}
    for ident,records in events.items():
        k,rank=ids[ident]
        times=[]
        for row in sorted(set(records)):
            if not times or row[0]>=times[-1][1]:times.append(row)
        if not times or times[0][0]>NOW or times[0][1]<=NOW:continue
        # Never infer a schedule from a channel name or repeat a single placeholder.
        if all(norm(t[2])==norm(db[k]['name']) for t in times):continue
        score=(rank,sum(b-max(a,NOW) for a,b,_ in times),len(times))
        if k not in results or score>results[k][0]:
            results[k]=(score,dict(epg=provider,xmltv=ident.decode(),programmes=times))
    return results
best={}
for job,p in zip(jobs,downloads):
    try:matches=parse(job,p)
    except Exception as err:
        print('Read failed',job,err);continue
    for k,rec in matches.items():
        if k not in best or rec[0]>best[k][0]:best[k]=rec
    if len(matches)>10:print(job[0],job[2],len(matches),flush=True)
if not best:raise SystemExit('No current programmes, preserving previous guide')
old=json.loads(OUT.read_text('utf8'))['channels'] if OUT.exists() else {}
# During partial provider outages keep only unexpired real guide entries.
retained = {}
for key, previous in old.items():
    if key in best or key not in db:
        continue
    rows = [row for row in previous['programmes'] if row[1] > NOW]
    if rows and rows[0][0] <= NOW:
        retained[key] = dict(previous, programmes=rows, genres=genres_for(key), **db[key])
australia = refresh_freeview(old, NOW)
# Avoid duplicates if an existing XMLTV provider starts matching the same feed.
known_urls = {url for key in set(best) | set(retained) for url in db[key]['urls']}
australia = {key: c for key, c in australia.items() if known_urls.isdisjoint(c['urls'])}
taken={c['no'] for k,c in old.items() if k in best or k in retained or k in australia}
nums=(i for i in range(201,10000) if i not in taken)
lineup={}
for k in sorted(best,key=lambda k:(db[k]['country']!='us',db[k]['country'],db[k]['name'].lower())):
    no=old[k]['no'] if k in old else next(nums)
    lineup[k]=dict(**db[k],**best[k][1],no=no,genres=genres_for(k))
for key, channel in australia.items():
    lineup[key] = dict(channel, no=old[key]['no'] if key in old else next(nums))
lineup.update(retained)
lineup=dict(sorted(lineup.items(),key=lambda pair:pair[1]['no']))
print('Retained unexpired listings:', len(retained))
print('Total',len(lineup),Counter(c['epg'] for c in lineup.values()),Counter(s for c in lineup.values() for s in c['sources']))
output=OUT.with_suffix('.tmp')
output.write_text(json.dumps(dict(updated=NOW,channels=lineup),ensure_ascii=False,separators=(',',':')),'utf8')
output.replace(OUT)


