"""Says what importing a provider package would do. Reads only: it has no way
to write to the database or to storage.

    python3 plan.py <package folder> <live.json> <output folder>

See README.md beside this file.
"""
import collections
import csv
import hashlib
import json
import os
import re
import sys
import unicodedata
from urllib.parse import parse_qs, urlsplit

from PIL import Image

# A booking-system page is what gets a provider listed (product owner,
# 2026-12-08). Their own site counts only if it takes bookings itself, which a
# person has to check, so it isn't here.
BOOKING_HOSTS = (
    'as.me', 'acuityscheduling.com', 'fresha.com', 'booksy.com', 'setmore.com', 'square.site', 'squareup.com',
    'treatwell.co.uk', 'treatwell.ie', 'simplybook.it', 'simplybook.me', 'simplybook.cc', 'phorest.com',
    'gettimely.com', 'booksolo.com', 'book.app', 'heygoldie.com', 'vagaro.com', 'lovie.co', 'appbooking.vdit.co.uk',
    'getslick.com', 'glossgenius.com', 'sumupbookings.com',
)
OUT_OF_SCOPE = re.compile(r'\b(barber\w*|massage\w*|spa|wax(?:ing)?|teeth|tattoo\w*|training|academy|course)\b', re.I)
BUSINESS_TYPES = {
    'salon': 'salon', 'studio': 'studio', 'mobile': 'mobile',
    'home based': 'home_based', 'home salon': 'home_based', 'home studio': 'home_based',
}
IMAGE_TYPES = {'JPEG', 'PNG', 'WEBP'}
MIN_LOGO_PX = 100
MAX_LOGO_PIXELS = 40_000_000


def text(value):
    return unicodedata.normalize('NFKC', str(value or '')).strip()


def name_key(value):
    folded = unicodedata.normalize('NFKD', text(value).lower())
    return re.sub(r'[^a-z0-9]', '', folded)


def handle(value):
    """A clean Instagram handle, or None. Never a guess."""
    raw = text(value).lower()
    raw = re.sub(r'^(?:https?://)?(?:www\.)?instagram\.com/', '', raw).split('?')[0].strip('/@ ')
    return raw if re.fullmatch(r'[a-z0-9._]{1,30}', raw) else None


def booking_key(url):
    """One key per booking page, however the link is written; None when the
    link isn't a business's own page on a booking system."""
    try:
        parts = urlsplit(text(url))
        host = (parts.hostname or '').lower()
    except ValueError:
        return None
    if parts.scheme.lower() not in ('http', 'https'):
        return None
    host = host[4:] if host.startswith('www.') else host
    system = next((h for h in BOOKING_HOSTS if host == h or host.endswith('.' + h)), None)
    if not system:
        return None
    path = [p for p in parts.path.lower().split('/') if p]
    query = {k.lower(): v[0].lower() for k, v in parse_qs(parts.query).items()}
    if system == 'as.me':
        return host if host != system else None
    if system == 'acuityscheduling.com':
        if 'owner' in query:
            return 'acuity:owner=' + query['owner']
        if len(path) > 1 and path[0] in ('schedule', 'catalog'):
            return 'acuity:' + path[1]
        return None
    if system == 'fresha.com':
        if 'lp' in path[:2]:
            return None
        if 'a' in path and path.index('a') + 1 < len(path):
            return 'fresha:' + path[path.index('a') + 1]
    if system == 'booksy.com' and 's' in path[:2]:
        return None
    if system == 'appbooking.vdit.co.uk':
        return 'vdit:' + query['cid'] if query.get('cid') else None
    # The business is either the subdomain or the path; with neither, the link
    # is the booking company's home page.
    if not path and host == system:
        return None
    return host + '/' + '/'.join(path)


def link_of(row):
    for column in ('Link', 'Fresha Link'):
        url = text(row.get(column))
        if booking_key(url):
            return url, booking_key(url)
    return None, None


def check_logo(package, relative):
    """{'problem': why it can't be used or None, 'hash': of the file}."""
    root = os.path.realpath(package)
    path = os.path.realpath(os.path.join(root, relative))
    if not path.startswith(root + os.sep):
        return {'problem': 'outside the package', 'hash': None}
    if not os.path.isfile(path):
        return {'problem': 'file missing', 'hash': None}
    with open(path, 'rb') as f:
        digest = hashlib.sha256(f.read()).hexdigest()

    def problem():
        try:
            with Image.open(path) as image:
                if image.format not in IMAGE_TYPES:
                    return 'unsupported type ' + str(image.format)
                width, height = image.size
                if width * height > MAX_LOGO_PIXELS:
                    return 'too large (%dx%d)' % image.size
                if min(width, height) < MIN_LOGO_PX:
                    return 'too small (%dx%d)' % image.size
                rgba = image.convert('RGBA')
        except Exception:  # Pillow raises many kinds for a damaged file
            return 'not an image'
        # As it would look on the app's white and on black: one flat colour on
        # both means there is nothing to see.
        for ground in ('white', 'black'):
            flat = Image.new('RGBA', rgba.size, ground)
            flat.alpha_composite(rgba)
            if any(high - low > 8 for low, high in flat.convert('RGB').getextrema()):
                return None
        return 'blank image'

    return {'problem': problem(), 'hash': digest}


def index(listings):
    found = {'link': collections.defaultdict(set), 'handle': collections.defaultdict(set), 'name': collections.defaultdict(set)}
    for listing in listings:
        for column in ('external_booking_url', 'website'):
            if booking_key(listing.get(column)):
                found['link'][booking_key(listing[column])].add(listing['id'])
        if handle(listing.get('instagram')):
            found['handle'][handle(listing['instagram'])].add(listing['id'])
        if name_key(listing.get('name')):
            found['name'][name_key(listing['name'])].add(listing['id'])
    return found


def decide(row, by_id, found, shared_links, left_out):
    link, key = link_of(row)
    ig = handle(row.get('Instagram Handle'))
    fill = {}
    if ig:
        fill['instagram'] = ig
    business_type = BUSINESS_TYPES.get(re.sub(r'[-_\s]+', ' ', text(row.get('Business Type')).lower()))
    if business_type:
        fill['business_type'] = business_type

    item = {'row': row.get('row') or row.get('Sheet Row'), 'name': text(row.get('Name')), 'link': link, 'listing_id': None,
            'fill': {}, 'logo': None, 'logo_problem': None}

    def result(action, reason, filled=None, listing=None):
        item.update(action=action, reason=reason, fill=filled or {}, listing_id=listing and listing['id'])
        return item

    if not item['name']:
        return result('review', 'no name')
    if key and key in shared_links:
        return result('review', 'another row in the package has the same booking page')

    by_link = found['link'].get(key, set()) if key else set()
    by_handle = found['handle'].get(ig, set()) if ig else set()
    matches = by_link & by_handle or by_link or by_handle
    if by_link and by_handle and not by_link & by_handle:
        return result('review', 'booking page and Instagram belong to different listings')
    if len(matches) > 1:
        # A listing taken down as a duplicate shares its link with the live one.
        on = {i for i in matches if by_id[i]['is_active'] or by_id[i]['is_claimed']}
        if len(on) != 1:
            return result('review', 'matches %d listings' % len(matches))
        matches = on

    if matches:
        listing = by_id[next(iter(matches))]
        if listing['is_claimed'] or listing['source'] != 'scraped':
            return result('claimed', 'the provider runs this page themselves', listing=listing)
        if not listing['is_active']:
            return result('off', 'switched off in the app' + ('; the sheet has a booking link' if link else ''), listing=listing)
        current = handle(listing.get('instagram'))
        if ig and current and ig != current:
            return result('review', 'app says @%s, sheet says @%s' % (current, ig), listing=listing)
        blanks = {k: v for k, v in fill.items() if not listing.get(k)}
        return result('fill' if blanks else 'unchanged', 'already in the app', blanks, listing)

    if not link:
        return result('no_booking_link', 'no page on a booking system')
    if key in left_out:
        return result('left_out', left_out[key])
    if name_key(item['name']) in found['name']:
        return result('review', 'same name as a listing, but a different link and Instagram')
    trade = OUT_OF_SCOPE.search(text(row.get('Speciality')) + ' ' + item['name'])
    if trade:
        return result('review', 'check scope: "%s"' % trade.group(0))
    return result('new', 'not in the app', fill)


def build_plan(rows, listings, package=None, left_out=None):
    """left_out: {booking link: why}, for businesses already decided against."""
    left_out = {booking_key(url): why for url, why in (left_out or {}).items()}
    by_id = {listing['id']: listing for listing in listings}
    found = index(listings)
    counts = collections.Counter(link_of(row)[1] for row in rows)
    shared_links = {key for key, n in counts.items() if key and n > 1}
    items = [decide(row, by_id, found, shared_links, left_out) for row in rows]
    if not package:
        return items

    checked = {}
    for number, row in enumerate(rows):
        if text(row.get('Logo File')):
            checked[number] = check_logo(package, text(row['Logo File']))
    # The same picture on several businesses is a platform's default, not a logo.
    used = collections.Counter(c['hash'] for c in checked.values() if c['hash'])
    for number, check in checked.items():
        item = items[number]
        problem = check['problem']
        if not problem and used[check['hash']] > 1:
            problem = 'same image on %d rows' % used[check['hash']]
        item['logo_problem'] = problem
        wanted = item['action'] == 'new' or (
            item['action'] in ('fill', 'unchanged') and not by_id[item['listing_id']].get('logo_url'))
        if wanted and not problem:
            item['logo'] = text(rows[number]['Logo File'])
            if item['action'] == 'unchanged':
                item['action'] = 'fill'
    return items


def main(package, live_file, out):
    with open(os.path.join(package, 'providers.json'), encoding='utf-8') as f:
        rows = json.load(f)
    with open(live_file, encoding='utf-8') as f:
        listings = json.load(f)
    # `supabase db query -o json` wraps the rows.
    listings = listings['rows'] if isinstance(listings, dict) else listings
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'left_out.csv'), encoding='utf-8') as f:
        left_out = {row['link']: row['reason'] for row in csv.DictReader(f)}
    items = build_plan(rows, listings, package, left_out)
    os.makedirs(out, exist_ok=True)
    with open(os.path.join(out, 'plan.json'), 'w', encoding='utf-8') as f:
        json.dump(items, f, ensure_ascii=False, indent=1)
    with open(os.path.join(out, 'plan.csv'), 'w', encoding='utf-8-sig', newline='') as f:
        writer = csv.DictWriter(f, ['row', 'name', 'action', 'reason', 'link', 'listing_id', 'fill', 'logo', 'logo_problem'])
        writer.writeheader()
        writer.writerows({**item, 'fill': json.dumps(item['fill']) if item['fill'] else ''} for item in items)
    for action, n in collections.Counter(item['action'] for item in items).most_common():
        print('%6d  %s' % (n, action))
    print('%6d  logos to add' % sum(bool(item['logo']) for item in items))
    for problem, n in collections.Counter(re.sub(r'\d+', 'N', i['logo_problem']) for i in items if i['logo_problem']).most_common():
        print('%6d  logo held back: %s' % (n, problem))


if __name__ == '__main__':
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
