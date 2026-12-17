"""Read each directory listing's service menu from its own booking page.

Usage: python3 -I scrape.py listings.json out.jsonl [system ...]
Skips Fresha/Booksy (excluded upstream), Treatwell and Vagaro (marketplaces).
Resumable: listings already in out.jsonl with status ok/empty are skipped.
"""
import html as htmllib
import json
import re
import sys
import time
import urllib.parse
import urllib.request
import urllib.error

UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"
DELAY = 1.2
DEC = json.JSONDecoder()


def system_of(url):
    host = re.sub(r'^www\.', '', re.match(r'https?://([^/?#]+)', url).group(1).lower())
    for key, name in [('as.me', 'acuity'), ('acuityscheduling', 'acuity'), ('setmore', 'setmore'),
                      ('booksolo', 'booksolo'), ('heygoldie', 'heygoldie'), ('sumupbookings', 'sumup'),
                      ('treatwell', 'treatwell'), ('vagaro', 'vagaro'), ('square', 'square'),
                      ('book.app', 'bookapp'), ('vdit', 'vdit'), ('lovie', 'lovie'), ('gettimely', 'timely'),
                      ('phorest', 'phorest'), ('simplybook', 'simplybook'), ('getslick', 'slick'),
                      ('glossgenius', 'glossgenius'), ('calendly', 'calendly')]:
        if key in host:
            return name
    return 'own_site'


def fetch(url):
    url = urllib.parse.quote(url, safe=":/?#[]@!$&'()*+,;=%~")
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept-Language': 'en-GB,en;q=0.9'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.status, r.geturl(), r.read().decode('utf-8', 'ignore')


def clean(s):
    if s is None:
        return None
    s = htmllib.unescape(re.sub(r'<[^>]+>', ' ', str(s)))
    s = re.sub(r'[ \t\r\f\v]+', ' ', s)
    s = re.sub(r'\n\s*\n+', '\n', s).strip()
    return s or None


def money(v):
    try:
        return round(float(str(v).replace(',', '').replace('£', '').replace('€', '').strip()), 2)
    except (TypeError, ValueError):
        return None


def ld_blocks(page):
    out = []
    for m in re.finditer(r'<script[^>]*application/ld\+json[^>]*>(.*?)</script>', page, re.S):
        try:
            j = json.loads(m.group(1))
        except ValueError:
            continue
        if isinstance(j, dict) and '@graph' in j:
            out.extend(x for x in j['@graph'] if isinstance(x, dict))
        elif isinstance(j, list):
            out.extend(x for x in j if isinstance(x, dict))
        elif isinstance(j, dict):
            out.append(j)
    return out


def business_from_ld(page):
    biz = {}
    for b in ld_blocks(page):
        if b.get('@type') in ('LocalBusiness', 'HealthAndBeautyBusiness', 'BeautySalon', 'NailSalon', 'HairSalon', 'DaySpa'):
            biz['name'] = clean(b.get('name'))
            biz['description'] = clean(b.get('description'))
            a = b.get('address') or {}
            if isinstance(a, dict):
                biz['locality'] = a.get('addressLocality') or None
                biz['postcode'] = a.get('postalCode') or None
                biz['country'] = a.get('addressCountry') or None
            hours = b.get('openingHours')
            spec = b.get('openingHoursSpecification')
            if hours:
                biz['hours'] = hours
            elif spec:
                biz['hours'] = [f"{day.split('/')[-1]} {s.get('opens')}-{s.get('closes')}"
                                for s in spec if isinstance(s, dict)
                                for day in (s.get('dayOfWeek') if isinstance(s.get('dayOfWeek'), list) else [str(s.get('dayOfWeek', ''))])]
            if b.get('priceRange'):
                biz['price_range'] = b.get('priceRange')
    return {k: v for k, v in biz.items() if v}


# ---------------------------------------------------------------- parsers

def parse_acuity(page):
    m = re.search(r'var BUSINESS = ', page)
    if not m:
        return None, {}
    b, _ = DEC.raw_decode(page, m.end())
    hide_price = bool(b.get('hidePrice'))
    hide_dur = bool(b.get('hideDuration'))
    services = []
    types = b.get('appointmentTypes') or {}
    groups = types.items() if isinstance(types, dict) else [('', types)]
    for cat, lst in groups:
        for t in lst or []:
            if t.get('private') or t.get('active') is False:
                continue
            services.append({
                'category': clean(cat),
                'name': clean(t.get('name')),
                'price': None if hide_price else money(t.get('price')),
                'duration_min': None if hide_dur else t.get('duration'),
                'description': clean(t.get('description')),
                'kind': t.get('type'),  # service / class
            })
    addons = []
    for a in (b.get('addons') or []):
        if isinstance(a, dict) and not a.get('private'):
            addons.append({'name': clean(a.get('name')),
                           'price': None if hide_price else money(a.get('price')),
                           'duration_min': None if hide_dur else a.get('duration')})
    biz = {'name': clean(b.get('name')), 'description': clean(b.get('description')),
           'currency': b.get('currencyAbbreviation') or None, 'timezone': b.get('timezone'),
           'country': b.get('country'), 'hides_price': hide_price, 'hides_duration': hide_dur,
           'addons': addons}
    return services, {k: v for k, v in biz.items() if v not in (None, '', [])}


def parse_heygoldie(page):
    m = re.search(r'<script id="__NEXT_DATA__"[^>]*>(.*?)</script>', page, re.S)
    if not m:
        return None, {}
    fb = json.loads(m.group(1))['props']['pageProps'].get('fallback') or {}
    svc = next((v for k, v in fb.items() if k.startswith('@"/book/services"')), None)
    cats = next((v for k, v in fb.items() if k.startswith('@"/book/service-categories"')), None) or []
    catname = {c.get('id'): c.get('name') for c in cats if isinstance(c, dict)}
    biz_raw = next((v for k, v in fb.items() if k.startswith('@"/book/business"')), None) or {}
    if svc is None:
        return None, {}
    services = []
    for s in svc:
        p = s.get('price')
        services.append({
            'category': clean(catname.get(s.get('categoryId'))),
            'name': clean(s.get('name')),
            'price': round(p / 100, 2) if isinstance(p, (int, float)) else None,
            'price_from': bool(s.get('variablePrice')),
            'price_text': clean(s.get('displayPrice')),
            'duration_min': s.get('duration'),
            'description': clean(s.get('description')),
        })
    biz = business_from_ld(page)
    if isinstance(biz_raw, dict):
        biz.setdefault('description', clean(biz_raw.get('description')))
    return services, biz


def parse_sumup(page):
    services = []
    for b in ld_blocks(page):
        cat = b.get('hasOfferCatalog')
        cats = cat if isinstance(cat, list) else [cat] if cat else []
        for c in cats:
            for o in (c or {}).get('itemListElement', []):
                item = o.get('itemOffered') or {}
                name = clean(item.get('name')) or ''
                listed = money(o.get('price'))
                inname = re.search(r'\s*[|\-–]\s*[£€]\s?([\d,.]+)\s*$', name)
                rec = {'category': None, 'name': name, 'price': listed, 'duration_min': None,
                       'description': clean(item.get('description'))}
                if inname:  # "Allure | £70": the name holds the price, the offer price is the deposit
                    rec['name'] = name[:inname.start()].strip()
                    rec['price'] = money(inname.group(1))
                    rec['deposit'] = listed
                services.append(rec)
    return (services if services else None), business_from_ld(page)


def parse_setmore(page):
    # Service cards: an h3 product-title, then product-duration and product-price spans.
    # The same service repeats once per staff member, so de-duplicate.
    services, seen = [], set()
    titles = [m for m in re.finditer(r'<h3[^>]*data-testid="product-title"[^>]*>(.*?)</h3>', page, re.S)]
    for n, m in enumerate(titles):
        name = clean(m.group(1))
        end = titles[n + 1].start() if n + 1 < len(titles) else m.end() + 3000
        block = page[m.end():end]
        def field(kind):
            f = re.search(r'data-testid="product-' + kind + r'"[^>]*>(.*?)</span>(?=<span|</div)', block, re.S)
            if not f:
                return None
            return clean(re.sub(r'<span[^>]*sr-only[^>]*>.*?</span>', '', f.group(1), flags=re.S))
        dur, price = field('duration'), field('price')
        pm = re.search(r'[£€]\s?([\d,]+(?:\.\d+)?)', price or '')
        rec = {'category': None, 'name': name, 'price': money(pm.group(1)) if pm else None,
               'duration_min': to_minutes(dur), 'description': None}
        if price and not pm:
            rec['price_text'] = price[:40]
        if price and re.search(r'from', price, re.I):
            rec['price_from'] = True
        key = (name, rec['price'], rec['duration_min'])
        if name and key not in seen:
            seen.add(key)
            services.append(rec)
    return (services if services else None), business_from_ld(page)


def to_minutes(text):
    if not text:
        return None
    h = re.search(r'(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b', text, re.I)
    m = re.search(r'(\d+)\s*(?:m|min|mins|minutes)\b', text, re.I)
    total = (float(h.group(1)) * 60 if h else 0) + (int(m.group(1)) if m else 0)
    return int(total) or None


PRICE_LINE = re.compile(r'^(?:from\s+)?[£€]\s?[\d,]+(?:\.\d{1,2})?\+?$', re.I)


def page_lines(page):
    body = page[page.find('<body'):] if '<body' in page else page
    t = re.sub(r'<(script|style|noscript)\b.*?</\1>', '', body, flags=re.S)
    t = re.sub(r'<(div|p|h\d|br|li|tr|td|section|article|button)\b[^>]*>', '\n', t)
    t = htmllib.unescape(re.sub(r'<[^>]+>', '', t))
    return [re.sub(r'\s+', ' ', l).strip() for l in t.split('\n') if l.strip()]


def is_header(line):
    return len(line) <= 40 and not re.search(r'[.!?:,)]$', line) and not PRICE_LINE.match(line)


def text_menu(lines):
    """Generic: a line that is only a price belongs to the line above it (the name);
    lines between one service's price and the next name are its description, except
    a short unpunctuated line right before the next name, which is a section header."""
    idx = [i for i, l in enumerate(lines) if PRICE_LINE.match(l)]
    names = []
    for i in idx:
        j = i - 1
        while j >= 0 and (PRICE_LINE.match(lines[j]) or len(lines[j]) <= 2 or (to_minutes(lines[j]) and len(lines[j]) < 20)):
            j -= 1
        names.append(j)
    services, category = [], None
    for n, i in enumerate(idx):
        j = names[n]
        if j < 0:
            continue
        if n == 0 and j >= 1 and is_header(lines[j - 1]):
            category = lines[j - 1]
        nxt = names[n + 1] if n + 1 < len(idx) else min(len(lines), i + 8)
        tail = [l for l in lines[i + 1:nxt] if len(l) > 2 and not PRICE_LINE.match(l)]
        next_category = None
        if n + 1 < len(idx) and tail and is_header(tail[-1]):
            next_category = tail.pop()
        dur = next((to_minutes(l) for l in lines[max(0, j - 1):i + 3] if to_minutes(l) and len(l) < 25), None)
        desc = '\n'.join(tail) or None
        price_txt = lines[i]
        services.append({'category': category, 'name': lines[j], 'price': money(re.sub(r'[^\d.]', '', price_txt)),
                         'price_from': price_txt.lower().startswith('from'), 'duration_min': dur,
                         'description': desc})
        if next_category:
            category = next_category
    return services


def parse_booksolo(page):
    lines = page_lines(page)
    start = next((i for i, l in enumerate(lines) if l == 'Treatments'), 0)
    about = None
    if 'About' in lines:
        k = lines.index('About')
        about = lines[k + 1] if k + 1 < len(lines) else None
    services = text_menu(lines[start:])
    title = re.search(r'<title>(.*?)</title>', page, re.S)
    biz = {'name': clean(title.group(1).split('|')[0]) if title else (lines[0] if lines else None)}
    if about:
        biz['description'] = about
    return (services if services else None), biz


PARSERS = {'acuity': parse_acuity, 'heygoldie': parse_heygoldie, 'sumup': parse_sumup,
           'setmore': parse_setmore, 'booksolo': parse_booksolo}


GENERIC_NAME_WORDS = {'the', 'by', 'and', 'beauty', 'salon', 'studio', 'studios', 'hair', 'nails', 'nail', 'lash',
                      'lashes', 'brow', 'brows', 'bar', 'lounge', 'uk', 'ltd', 'london', 'co', 'aesthetics', 'room',
                      'house', 'boutique', 'makeup', 'mua', 'clinic', 'skin', 'spa', 'book', 'booking', 'online',
                      'schedule', 'appointment', 'appointments', 'with', 'of', 'artist', 'collective', 'design', 'designs'}


def compact(s):
    return re.sub(r'[^a-z0-9]', '', (s or '').lower())


def words(s):
    return {w for w in re.findall(r'[a-z0-9]+', (s or '').lower()) if len(w) >= 3 and w not in GENERIC_NAME_WORDS}


def identity(listing, page_name, final_url):
    """Is this booking page really this listing's? 'match' only on clear evidence."""
    names = [listing.get('name'), listing.get('instagram')]
    slug = re.match(r'https?://([^./]+)\.(?:as\.me|setmore\.com|book\.app|square\.site)', final_url or '')
    path = re.search(r'(?:booksolo\.co|heygoldie\.com|sumupbookings\.com)/([^/?#]+)', final_url or '')
    page_ids = [page_name, slug.group(1) if slug else None, path.group(1) if path else None]
    for a in filter(None, names):
        ca = compact(a)
        for b in filter(None, page_ids):
            cb = compact(b)
            if len(ca) >= 4 and len(cb) >= 4 and (ca in cb or cb in ca):
                return 'match'
            wa, wb = words(a), words(b)
            shared = wa & wb
            if shared and (wa <= wb or len(shared) >= 2):
                return 'match'
    return 'check'


def main():
    listings = json.load(open(sys.argv[1]))['rows']
    out_path = sys.argv[2]
    only = set(sys.argv[3:])
    done = set()
    try:
        for line in open(out_path):
            r = json.loads(line)
            if r['status'] in ('ok', 'empty'):
                done.add(r['id'])
    except FileNotFoundError:
        pass
    todo = [l for l in listings if l['id'] not in done and system_of(l['website']) in PARSERS
            and (not only or system_of(l['website']) in only)]
    print(f'{len(todo)} to read', flush=True)
    with open(out_path, 'a') as out:
        for n, l in enumerate(todo, 1):
            system = system_of(l['website'])
            rec = {'id': l['id'], 'name': l['name'], 'instagram': l.get('instagram'), 'category': l.get('service_category'),
                   'system': system, 'url': l['website'],
                   'fetched_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}
            try:
                status, final, page = fetch(l['website'])
                rec['final_url'] = final
                services, biz = PARSERS[system](page)
                if services is None:
                    rec['status'] = 'unparsed'
                else:
                    services = [s for s in services if s.get('name')]
                    rec['status'] = 'ok' if services else 'empty'
                    rec['services'] = services
                    rec['business'] = biz
                    rec['identity'] = identity(l, biz.get('name'), final)
            except urllib.error.HTTPError as e:
                rec['status'] = f'http_{e.code}'
            except Exception as e:  # noqa: BLE001 — record and move on
                rec['status'] = 'error'
                rec['error'] = f'{type(e).__name__}: {str(e)[:120]}'
            out.write(json.dumps(rec, ensure_ascii=False) + '\n')
            out.flush()
            if n % 50 == 0:
                print(f'{n}/{len(todo)}', flush=True)
            time.sleep(DELAY)


if __name__ == '__main__':
    main()
