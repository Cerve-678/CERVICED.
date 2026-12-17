import json, re, collections, sys
recs = {}
for fn in ['menus.jsonl', 'menus_vdit.jsonl', 'menus_tail.jsonl']:
    for line in open(fn):
        r = json.loads(line)
        prev = recs.get(r['id'])
        # keep the latest attempt, but never let a failed retry replace a good read
        if prev and prev['status'] == 'ok' and r['status'] != 'ok':
            continue
        recs[r['id']] = r
fixed = 0
for r in recs.values():
    for s in r.get('services') or []:
        m = re.search(r'price\s*[:\-]?\s*[£€]\s?([\d,.]+).*?deposit\s*[:\-]?\s*[£€]\s?([\d,.]+)', s.get('name') or '', re.I)
        if m:
            full, dep = float(m.group(1).replace(',', '').rstrip('.')), float(m.group(2).replace(',', '').rstrip('.'))
            if s.get('price') == dep or s.get('price') is None:
                s['price'], s['deposit'] = full, dep
                fixed += 1
json.dump(list(recs.values()), open('menus_all.json', 'w'), ensure_ascii=False)
live = json.load(open('listings.json'))['rows']
c = collections.Counter((r['status'], r.get('identity')) for r in recs.values())
by = collections.defaultdict(collections.Counter)
for r in recs.values():
    by[r['system']][r['status'] + ('' if r['status'] != 'ok' else '/' + r.get('identity', '?'))] += 1
print('listings read', len(recs), 'of', len(live), '| deposit fixes', fixed)
print(dict(c))
for k, v in sorted(by.items(), key=lambda x: -sum(x[1].values())):
    print(f'  {k:11}', dict(v))
ok = [r for r in recs.values() if r['status'] == 'ok' and r.get('identity') == 'match']
svc = [s for r in ok for s in r['services']]
print('attachable listings', len(ok), 'services', len(svc),
      '| with price', sum(s.get('price') is not None for s in svc),
      '| with minutes', sum(bool(s.get('duration_min')) for s in svc),
      '| with description', sum(bool(s.get('description')) for s in svc),
      '| with group', sum(bool(s.get('category')) for s in svc))
review = [r for r in recs.values() if r['status'] == 'ok' and r.get('identity') == 'check']
json.dump([{'id': r['id'], 'listing': r['name'], 'instagram': r.get('instagram'), 'page_says': (r.get('business') or {}).get('name'),
            'url': r['url'], 'services': len(r['services'])} for r in review], open('review.json', 'w'), indent=1, ensure_ascii=False)
print('review list', len(review))
