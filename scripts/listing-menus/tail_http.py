import json, re, sys, time, html, urllib.request, urllib.parse, importlib.util, urllib.error
spec = importlib.util.spec_from_file_location('scrape', './scrape.py')
scrape = importlib.util.module_from_spec(spec); spec.loader.exec_module(scrape)
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'
# The booking site's own public browser key (it ships in their page);
# set LISTING_TAIL_API_KEY from their page before running. Never committed.
ANON = __import__('os').environ.get('LISTING_TAIL_API_KEY', '')

def get(url, headers=None):
    req = urllib.request.Request(url, headers={'User-Agent': UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.geturl(), r.read().decode('utf-8', 'replace')

def txt(h):
    if not h: return None
    h = re.sub(r'<br\s*/?>|</p>|</li>|</div>', '\n', h)
    h = html.unescape(re.sub(r'<[^>]+>', '', h)).replace('\xa0', ' ').replace('﻿', '')
    h = re.sub(r'[ \t]+', ' ', h); h = re.sub(r'\n\s*\n+', '\n', h).strip()
    return h or None

def bookapp(l):
    host = urllib.parse.urlparse(l['website']).netloc
    base = f'https://{host}'
    _, info = get(base + '/api/location/info'); info = json.loads(info)
    time.sleep(2)
    _, sv = get(base + '/api/location/booking/services'); sv = json.loads(sv)
    loc = info['location']; tabs = info.get('tabs') or {}
    biz = {'name': loc.get('title'), 'description': (tabs.get('book') or {}).get('information'), 'hours': [], 'currency': 'GBP' if loc.get('currencySymbol') == '£' else loc.get('currencySymbol'), 'email': loc.get('email')}
    out = []
    for c in sv['services']['categories']:
        for s in c.get('services', []):
            d = s.get('customerDuration') or s.get('duration') or None
            o = {'category': c.get('name'), 'name': s.get('title'), 'price': float(s['price']) if s.get('price') is not None else None,
                 'price_from': bool(s.get('priceFrom')), 'duration_min': int(d) if d else None, 'description': (s.get('information') or '').strip() or None}
            out.append(o)
    return base + '/', biz, out

def lovie(l):
    sub = urllib.parse.urlparse(l['website']).netloc.split('.')[0]
    H = {'apikey': ANON}
    q = f"https://api.lovietech.uk/rest/v1/website?select=domain,businesses!inner(id,name,description,currency,working_hours,time_zone)&or=(domain.eq.{sub},custom_domain.eq.{sub})"
    _, w = get(q, H); w = json.loads(w)
    if not w: raise ValueError('no website row for ' + sub)
    b = w[0]['businesses'][0]; bid = b['id']
    time.sleep(2)
    _, cats = get(f"https://api.lovietech.uk/rest/v1/servicecategories?select=id,name,position&business_id=eq.{bid}&order=position.asc", H); cats = json.loads(cats)
    cname = {c['id']: c['name'] for c in cats}
    corder = {c['id']: i for i, c in enumerate(cats)}
    time.sleep(2)
    _, sv = get(f"https://api.lovietech.uk/rest/v1/services?select=id,name,price,description,duration_minutes,position,is_from,category_id,payment_type,deposit_type,deposit_value&business_id=eq.{bid}&is_active=eq.true&order=position.asc", H); sv = json.loads(sv)
    sv.sort(key=lambda s: (corder.get(s['category_id'], 999), s['position'] or 0))
    days = {'monday': 'Mon', 'tuesday': 'Tue', 'wednesday': 'Wed', 'thursday': 'Thu', 'friday': 'Fri', 'saturday': 'Sat', 'sunday': 'Sun'}
    hours = [{'day': days.get(h['day_of_week'], h['day_of_week']), 'open': h['start_time'], 'close': h['end_time']} for h in (b.get('working_hours') or []) if h.get('is_available')]
    biz = {'name': b['name'], 'description': (b.get('description') or None), 'hours': hours, 'currency': b.get('currency') or 'GBP'}
    out = []
    for s in sv:
        o = {'category': cname.get(s['category_id']), 'name': s['name'], 'price': float(s['price']) if s['price'] is not None else None, 'price_from': bool(s['is_from']),
             'duration_min': s['duration_minutes'] or None, 'description': (s.get('description') or '').strip() or None}
        if s.get('deposit_value') and float(s['deposit_value']) > 0:
            o['deposit'] = float(s['deposit_value']); o['deposit_type'] = s.get('deposit_type')
        out.append(o)
    return f"https://{sub}.loviebooking.co.uk/", biz, out

def simplybook(l):
    u = urllib.parse.urlparse(l['website']); base = f'https://{u.netloc}'
    _, co = get(base + '/v2/company/'); co = json.loads(co); time.sleep(2)
    _, sv = get(base + '/v2/service/'); sv = json.loads(sv)
    cats = {}
    try:
        time.sleep(2); _, ct = get(base + '/v2/category/'); cats = {str(c['id']): c['name'] for c in json.loads(ct)}
    except Exception: pass
    hours = []
    for h in co.get('opening_hours_info') or []:
        if h.get('is_day_off') in ('0', 0, False): hours.append({'day': (h.get('day_name') or '')[:3], 'open': h.get('from'), 'close': h.get('to')})
    biz = {'name': co.get('name'), 'description': txt(co.get('description')), 'hours': hours, 'currency': 'GBP' if co.get('country_id') == 'GB' else co.get('country_id')}
    out = []
    for s in sorted(sv, key=lambda s: int(s.get('position') or 0)):
        if s.get('is_active') in ('0', 0) or s.get('is_public') in ('0', 0): continue
        dur = int(s['duration']) if s.get('duration') else None
        cid = str(s.get('category_id')) if s.get('category_id') else None
        out.append({'category': cats.get(cid), 'name': html.unescape(s['name']), 'price': float(s['price']) if s.get('price') not in (None, '') else None, 'price_from': False,
                    'duration_min': dur, 'description': txt(s.get('description'))})
    return base + '/v2/', biz, out

P = {'bookapp': bookapp, 'lovie': lovie, 'simplybook': simplybook}
if __name__ == '__main__':
    L = json.load(open('./tail_listings.json'))
    with open('./raw_tail/http.jsonl', 'a') as f:
        for l in L:
            if l['system'] not in P: continue
            rec = {'id': l['id'], 'name': l['name'], 'instagram': l.get('instagram'), 'category': l.get('service_category'), 'system': l['system'], 'url': l['website'],
                   'fetched_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}
            try:
                final, biz, svcs = P[l['system']](l)
                rec.update(final_url=final, business=biz, services=svcs, status='ok' if svcs else 'empty', identity=scrape.identity(l, biz.get('name'), final))
            except urllib.error.HTTPError as e:
                rec.update(status='error', error=f'HTTP {e.code}')
            except Exception as e:
                rec.update(status='error', error=f'{type(e).__name__}: {str(e)[:100]}')
            f.write(json.dumps(rec, ensure_ascii=False) + '\n'); f.flush()
            print(l['system'], l['name'], rec['status'], len(rec.get('services', [])), flush=True)
            time.sleep(2)
