import json, glob, os, sys, time, importlib.util, urllib.request
sys.path.insert(0, '.')
import tail_parse as P
spec = importlib.util.spec_from_file_location('scrape', './scrape.py')
scrape = importlib.util.module_from_spec(spec); spec.loader.exec_module(scrape)
D = '.'
L = json.load(open(D + '/tail_listings.json'))
http = {}
for line in open(D + '/raw_tail/http.jsonl'):
    r = json.loads(line); http[r['id']] = r  # last wins
manual = {}
if os.path.exists(D + '/raw_tail/manual.jsonl'):
    for line in open(D + '/raw_tail/manual.jsonl'):
        r = json.loads(line); manual[r['id']] = r
now = lambda: time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())
out = []
for l in L:
    rec = {'id': l['id'], 'name': l['name'], 'instagram': l.get('instagram'), 'category': l.get('service_category'), 'system': l['system'], 'url': l['website'], 'final_url': None, 'fetched_at': now()}
    if l['id'] in manual:
        m = manual[l['id']]; rec.update({k: v for k, v in m.items() if k not in ('id',)})
        if rec.get('business') and rec['status'] in ('ok',): rec['identity'] = scrape.identity(l, rec['business'].get('name'), rec.get('final_url'))
        rec.setdefault('identity', 'check'); out.append(rec); continue
    if l['id'] in http:
        r = http[l['id']]; rec.update({k: v for k, v in r.items() if k not in ('id', 'name', 'instagram', 'category', 'system', 'url')})
        rec.setdefault('identity', 'check'); out.append(rec); continue
    m = {'square': 'square', 'timely': 'timely', 'phorest': 'phorest'}.get(l['system'], 'generic')
    f = f"{D}/raw_tail/{m}/{l['id']}.json"
    if not os.path.exists(f): rec.update(status='error', error='not fetched', identity='check'); out.append(rec); continue
    r = json.load(open(f))
    f2 = f"{D}/raw_tail/square2/{l['id']}.json"
    if l['system'] == 'square' and os.path.exists(f2):
        r2 = json.load(open(f2))
        if not r2.get('error'):
            try:
                s2, b2 = P.square_online(r2)
            except Exception: s2 = None
            if s2:
                rec.update(final_url=r2.get('final'), fetched_at=now(), status='ok', business=b2, services=s2, identity=scrape.identity(l, b2.get('name'), r2.get('final')))
                out.append(rec); continue
            if not r.get('items') or not any('name' in i for i in r.get('items', [])):
                note = 'page not found (404) at /s/appointments' if '404' in (r2.get('text') or '')[:40] else 'Square Online page: service list layout not machine-readable' if 'Book now' in (r2.get('text') or '') else 'no service list found on page'
                rec.update(final_url=r2.get('final'), status='unparsed', error=note, identity='check'); out.append(rec); continue
    rec['final_url'] = r.get('final2') or r.get('final')
    rec['fetched_at'] = now()
    if r.get('error'): rec.update(status='error', error=r['error'], identity='check'); out.append(rec); continue
    try:
        if l['system'] == 'timely' and '.gettimely.com' in l['website'] and '/bb/' not in l['website'] and 'bookings.' not in l['website'].split('/')[2]:
            svcs, biz = None, None  # handled below
            time.sleep(2)
            req = urllib.request.Request(l['website'].split('#')[0], headers={'User-Agent': 'Mozilla/5.0'})
            h = urllib.request.urlopen(req, timeout=30).read().decode('utf-8', 'replace')
            svcs, biz = P.timely_site(h)
        else:
            svcs, biz = {'square': P.square, 'timely': P.timely, 'phorest': P.phorest}.get(l['system'], lambda r: (None, None))(r)
    except Exception as e:
        rec.update(status='error', error=f'{type(e).__name__}: {str(e)[:100]}', identity='check'); out.append(rec); continue
    if svcs is None: rec.update(status='unparsed', identity='check', error='no service list found on page')
    else:
        rec.update(status='ok' if svcs else 'empty', business=biz, services=svcs, identity=scrape.identity(l, biz.get('name'), rec['final_url']))
    out.append(rec)
with open(D + '/menus_tail.jsonl', 'w') as f:
    for r in out: f.write(json.dumps(r, ensure_ascii=False) + '\n')
import collections
c = collections.defaultdict(collections.Counter)
for r in out: c[r['system']][r['status']] += 1
for s, v in c.items(): print(s, dict(v), 'check=', sum(1 for r in out if r['system'] == s and r.get('identity') == 'check'), 'svcs=', sum(len(r.get('services', [])) for r in out if r['system'] == s))
print(len(out))
