import json, re
recs = json.load(open('menus_all.json'))
split = json.load(open('review_split.json'))
B_NAMES = {'mimisaestheticsbar', 'Melanin MakeUp Leeds DinastyG', 'Sbjx', 'Nana Henebeng', 'Elegant Nails & Tanning',
           'Ruby Nails Weymouth', 'D&R Nail Boutique', 'Angel Nail & Tanning Salon', 'Nail Bar - Mornington Cresent',
           'Luxury Nails Hornchurch', 'American Nails Basingstoke', 'SBK MCR'}
extra = {r['id'] for r in split['near'] + split['blank']} | {r['id'] for r in split['differs'] if r['listing'] in B_NAMES}
left_out = [r['listing'] for r in split['differs'] if r['listing'] not in B_NAMES]
assert len(left_out) == 18, len(left_out)
take = [r for r in recs if r['status'] == 'ok' and (r.get('identity') == 'match' or r['id'] in extra)]

def txt(v, n=None):
    if v is None: return None
    v = str(v).strip()
    return (v[:n] if n else v) or None

def num(v):
    try:
        f = float(v)
        return round(f, 2) if f >= 0 else None
    except (TypeError, ValueError):
        return None

menus, services = [], []
for r in take:
    b = r.get('business') or {}
    cur = (b.get('currency') or 'GBP').upper()
    if cur == 'USD' and b.get('country') == 'GB' and b.get('timezone') == 'Europe/London':
        cur = 'GBP'  # UK business with the page's currency left on dollars
    if cur not in ('GBP', 'EUR'):
        continue
    svc = []
    for s in r['services']:
        name = txt(s.get('name'), 200)
        if not name: continue
        d = s.get('duration_min')
        try: d = int(float(d)) if d not in (None, '') else None
        except ValueError: d = None
        svc.append({'provider_id': r['id'], 'position': len(svc), 'section': txt(s.get('category'), 120), 'name': name,
                    'description': txt(s.get('description'), 4000), 'price': num(s.get('price')),
                    'price_from': bool(s.get('price_from')), 'price_text': txt(s.get('price_text'), 60),
                    'deposit': num(s.get('deposit')), 'duration_min': d if d and d > 0 else None})
    if not svc: continue
    priced = [s['price'] for s in svc if s['price']]
    hours = b.get('hours') or []
    if isinstance(hours, str): hours = [hours]
    addons = [{k: a.get(k) for k in ('name', 'price', 'duration_min')} for a in (b.get('addons') or []) if a.get('name')]
    menus.append({'provider_id': r['id'], 'source_system': r['system'], 'source_url': r['url'], 'read_at': r['fetched_at'],
                  'about': txt(b.get('description'), 4000), 'opening_hours': [str(h) for h in hours][:21], 'add_ons': addons,
                  'currency': cur, 'service_count': len(svc), 'price_min': min(priced) if priced else None,
                  'price_max': max(priced) if priced else None})
    services.extend(svc)

def lit(o):
    return "'" + json.dumps(o, ensure_ascii=False).replace("'", "''") + "'::jsonb"

ids = [m['provider_id'] for m in menus]
files = []
for i in range(0, len(menus), 60):
    chunk = menus[i:i + 60]; cid = {m['provider_id'] for m in chunk}
    cs = [s for s in services if s['provider_id'] in cid]
    sql = f"""BEGIN;
INSERT INTO public.listing_menus (provider_id, source_system, source_url, read_at, about, opening_hours, add_ons, currency, service_count, price_min, price_max)
SELECT m.provider_id, m.source_system, m.source_url, m.read_at, m.about, m.opening_hours, m.add_ons, m.currency, m.service_count, m.price_min, m.price_max
FROM jsonb_to_recordset({lit(chunk)}) AS m(provider_id uuid, source_system text, source_url text, read_at timestamptz, about text, opening_hours text[], add_ons jsonb, currency text, service_count int, price_min numeric, price_max numeric)
JOIN public.providers p ON p.id = m.provider_id AND p.is_claimed = false AND p.is_active = true
ON CONFLICT (provider_id) DO NOTHING;
INSERT INTO public.listing_services (provider_id, position, section, name, description, price, price_from, price_text, deposit, duration_min)
SELECT s.provider_id, s.position, s.section, s.name, s.description, s.price, s.price_from, s.price_text, s.deposit, s.duration_min
FROM jsonb_to_recordset({lit(cs)}) AS s(provider_id uuid, position int, section text, name text, description text, price numeric, price_from boolean, price_text text, deposit numeric, duration_min int)
WHERE EXISTS (SELECT 1 FROM public.listing_menus lm WHERE lm.provider_id = s.provider_id)
ON CONFLICT (provider_id, position) DO NOTHING;
COMMIT;
"""
    fn = f'load/batch_{i // 60:02d}.sql'; open(fn, 'w').write(sql); files.append(fn)
json.dump(left_out, open('left_out.json', 'w'), indent=1)
print('menus', len(menus), 'services', len(services), 'batches', len(files))
