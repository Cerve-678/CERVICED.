import json, re, html, glob, os
from html.parser import HTMLParser
R = './raw_tail'

def mins(t):
    if not t: return None
    t = t.lower(); tot = 0; hit = False
    for m in re.finditer(r'(\d+(?:\.\d+)?)\s*(hours?|hrs?|h)\b', t): tot += float(m.group(1)) * 60; hit = True
    for m in re.finditer(r'(\d+)\s*(minutes?|mins?|m)\b', t): tot += int(m.group(1)); hit = True
    return int(round(tot)) if hit and tot else None

def price(t):
    """-> (price, from, price_text)"""
    if not t: return None, False, None
    nums = [float(x.replace(',', '')) for x in re.findall(r'£\s*(\d[\d,]*(?:\.\d+)?)', t)]
    frm = bool(re.search(r'\bfrom\b', t, re.I))
    if not nums:
        if re.search(r'\bfree\b', t, re.I): return 0.0, False, None
        return None, False, t.strip() or None
    if len(nums) > 1 and nums[0] != nums[-1]: return min(nums), True, t.strip()
    return nums[0], frm, None

def clean(s):
    if s is None: return None
    s = html.unescape(re.sub(r'<br\s*/?>', '\n', s)); s = re.sub(r'<[^>]+>', '', s).replace('\xa0', ' ')
    s = re.sub(r'[ \t]+', ' ', s); s = re.sub(r'\n\s*\n+', '\n', s).strip()
    return s or None

# ---------- Timely
def timely(r):
    h = r.get('html')
    if not h: return None, None
    cats = []
    for blk in re.split(r'<div class="panel panel-clean js-category', h)[1:]:
        m = re.search(r'<h4 class="panel-title">(.*?)</h4>', blk, re.S)
        title = clean(re.sub(r'<svg.*?</svg>|<\?xml.*?\?>', '', m.group(1), flags=re.S)) if m else None
        if title: title = re.sub(r'\s*\n\s*\d+$', '', title).strip()
        items = []
        for it in re.split(r'<label class="select-list__item', blk)[1:]:
            n = re.search(r'select-list__item-name">(.*?)</div>', it, re.S)
            a = re.search(r'select-list__item-attr">(.*?)</div>', it, re.S)
            d = re.search(r'expander__text">(.*?)</span>', it, re.S)
            if not n: continue
            attr = clean(a.group(1)) if a else ''
            parts = [p.strip() for p in re.split(r'\s*[·•]\s*', attr or '')]
            dur = next((mins(p) for p in parts if re.search(r'\d\s*(h|m)', p, re.I) and '£' not in p), None)
            pt = next((p for p in parts if '£' in p or re.search(r'free|from', p, re.I)), None)
            pr, frm, ptxt = price(pt)
            o = {'category': title, 'name': clean(n.group(1)), 'price': pr, 'price_from': frm, 'duration_min': dur, 'description': clean(d.group(1)) if d else None}
            if ptxt: o['price_text'] = ptxt
            items.append(o)
        cats += items
    s = r.get('settings') or {}
    biz = {'name': s.get('businessName'), 'description': None, 'hours': [], 'currency': s.get('currencyCode') or 'GBP'}
    return cats, biz

# ---------- Square
def square(r):
    items = r.get('items') or []
    out = []; cat = None
    for it in items:
        if 'h' in it: cat = it['h']; continue
        meta = it.get('meta') or []
        mt = next((m for m in meta if '£' in m or re.search(r'\d\s*(min|hr)', m)), meta[-1] if meta else '')
        left, _, right = mt.partition('・')
        if not _:  # fallback separators
            for sep in ('·', '•', '|'):
                if sep in mt: left, _, right = mt.partition(sep); break
        if '£' not in left and mins(left) and '£' in right: left, right = right, left
        pr, frm, ptxt = price(left)
        dur = mins(right) if right else (mins(left) if '£' not in left else None)
        o = {'category': cat, 'name': (it.get('name') or '').strip(), 'price': pr, 'price_from': frm, 'duration_min': dur, 'description': clean(it.get('desc'))}
        if ptxt: o['price_text'] = ptxt
        if o['name']: out.append(o)
    title = r.get('title') or ''
    name = title.split(' | ')[0].strip() or None
    return out, {'name': name, 'description': None, 'hours': [], 'currency': 'GBP'}

# ---------- Phorest
def phorest(r):
    api = r.get('api') or {}
    if 'services' not in api: return None, None
    cats = [(c['id'], clean(c['name'])) for c in api.get('service_categories', {}).get('service_categories', [])]
    order = {c[0]: i for i, c in enumerate(cats)}; cname = dict(cats)
    sv = [s for s in api['services']['services'] if not s.get('archived') and s.get('internet_enabled') is not False and not s.get('is_addon_only')]
    sv.sort(key=lambda s: order.get(s.get('service_category_id'), 999))
    out = []
    for s in sv:
        o = {'category': cname.get(s.get('service_category_id')), 'name': clean(s['name']), 'price': float(s['price']) if s.get('price') is not None else None,
             'price_from': bool(s.get('priced_from_disclaimer')),
             'duration_min': s.get('duration') or None, 'description': clean(s.get('description'))}
        if s.get('patch_test_required'): o['patch_test_required'] = True
        out.append(o)
    br = (api.get('branches') or {}).get('branches') or []
    hl = [x.strip() for x in (r.get('home') or '').split('\n') if x.strip()]
    name = hl[1] if len(hl) > 1 and hl[0].lower().startswith('skip') else (br[0]['name'] if br else None)
    cur = 'GBP'
    if br and 'Ireland' in (br[0].get('address') or {}).get('country', ''): cur = 'EUR'
    return out, {'name': name, 'description': None, 'hours': [], 'currency': cur, 'branch': br[0]['name'] if br else None}

# ---------- Timely website-builder sites (x.gettimely.com)
def timely_site(h):
    m = re.search(r'<div class="tab-pane" id="services">(.*?)(?=<div class="tab-pane"|</body>)', h, re.S)
    if not m: return None, None
    blk = m.group(1); out = []; cat = None
    for tok in re.finditer(r'<div class="timely-list__heading">\s*<h3>(.*?)</h3>|<label class="timely-list__item[^"]*">(.*?)</label>', blk, re.S):
        if tok.group(1) is not None: cat = clean(tok.group(1)); continue
        it = tok.group(2)
        n = re.search(r'timely-list__item-name">(.*?)</div>', it, re.S)
        attr = ' · '.join(filter(None, (clean(x) for x in re.findall(r'timely-list__item-attr">(.*?)</div>', it, re.S))))
        pr, frm, ptxt = price(attr if '£' in (attr or '') else None)
        durtxt = re.sub(r'£.*', '', attr or '')
        o = {'category': cat, 'name': clean(n.group(1)) if n else None, 'price': pr, 'price_from': frm or bool(re.search(r'from', attr or '', re.I)), 'duration_min': mins(durtxt), 'description': None}
        if ptxt: o['price_text'] = ptxt
        if o['name']: out.append(o)
    nm = re.search(r'<title>(.*?)</title>', h, re.S)
    return out, {'name': clean(nm.group(1)) if nm else None, 'description': None, 'hours': [], 'currency': 'GBP'}

# ---------- Square Online (x.square.site) pages: native "Service menu" layout
def _sq_text(text):
    lines = [x.strip() for x in (text or '').split('\n')]
    lines = [x for x in lines if x]
    out = []; cat = None; cand = []; bad = []
    i = 0; n = len(lines)
    pricere = re.compile(r'^(from\s*)?£\s*\d|^price varies$|^free$|^varies$', re.I)
    while i < n:
        ln = lines[i]
        if ln.lower() in ('book now', 'book'):
            if ln.lower() == 'book' and not (i + 1 < n and pricere.match(lines[i + 1])): cand = []; i += 1; continue
            j = i + 1; pl = []
            while j < n and pricere.match(lines[j]) and len(pl) < 3: pl.append(lines[j]); j += 1
            dur = None
            if j < n and mins(lines[j]) and re.search(r'\d\s*(min|hr|hour|h\b)', lines[j], re.I) and '£' not in lines[j]: dur = mins(lines[j]); j += 1
            c = [x for x in cand if x.lower() not in ('book', 'book now', 'service menu', 'services', 'my bookings', 'staff', 'let’s go', "let's go")]
            if len(c) != 1: bad.append(1)
            name = desc = None
            if len(c) == 1: name = c[0]
            elif len(c) >= 2:
                if len(c[1]) > 70 or c[1].endswith(('.', '!')) or len(c) > 2 and len(c[2]) > 40:
                    name, desc = c[0], '\n'.join(c[1:])
                else:
                    cat, name = c[0], c[1]; desc = '\n'.join(c[2:]) or None
            if name:
                pr, frm, pt = price(pl[0] if pl else None)
                o = {'category': cat, 'name': name, 'price': pr, 'price_from': frm, 'duration_min': dur, 'description': desc}
                if pt: o['price_text'] = pt
                out.append(o)
            cand = []; i = j; continue
        cand.append(ln); i += 1
    return None if bad else out

def square_online(r):
    cards = r.get('cards') or []
    out = []
    if cards:
        for c in cards:
            nm = clean(c.get('name'))
            allp = [s for s in c.get('spans', []) if s != 'Book now']
            pt = next((s for s in allp if '£' in s or 'varies' in s.lower() or 'free' in s.lower()), None)
            du = next((s for s in allp if re.search(r'\d\s*(min|hr|hour)', s, re.I) and '£' not in s), None)
            pr, frm, ptxt = price(pt)
            o = {'category': c.get('cat'), 'name': nm, 'price': pr, 'price_from': frm, 'duration_min': mins(du), 'description': clean(c.get('desc'))}
            if ptxt: o['price_text'] = ptxt
            if nm: out.append(o)
    else:
        out = _sq_text(r.get('text'))
        if out is None: return None, None
    t = (r.get('title') or '')
    name = t.split(' | ')[-1].strip() if ' | ' in t else None
    return out, {'name': name, 'description': None, 'hours': [], 'currency': 'GBP'}
