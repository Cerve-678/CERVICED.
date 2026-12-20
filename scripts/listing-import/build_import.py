"""Turns an approved plan into an import to review: SQL, a trial of it, and the
logos laid out as they would be uploaded. Writes files only, never to the
database or to storage.

    python3 build_import.py <package folder> <plan.json> <live.json> <output folder> <stamp, e.g. 20261219>

See README.md beside this file.
"""
import csv
import hashlib
import json
import os
import re
import shutil
import sys
import uuid

from PIL import Image

from plan import booking_key, name_key, text

BUCKET = 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/'
MAX_LOGO_BYTES = 5 * 1024 * 1024
EXTENSIONS = {'JPEG': 'jpeg', 'PNG': 'png', 'WEBP': 'webp'}
# In this order at each position: permanent makeup isn't makeup, and laser hair
# removal isn't hair.
TRADES = re.compile(
    r'(?P<AESTHETICS>s?pmu|(?:semi-?)?permanent makeup|laser(?: hair removal)?|aesthetics?|skin|facials?)'
    r'|(?P<HAIR>hair|wigs?|locs|braids?)|(?P<LASHES>lash(?:es)?)|(?P<BROWS>brows?)|(?P<NAILS>nails?)|(?P<MUA>makeup)', re.I)


def categories(speciality):
    """The app's categories for the trades a speciality opens with, main one first."""
    heading = re.split(r' [—–-] |:', text(speciality))[0]
    found = list(dict.fromkeys(match.lastgroup for match in TRADES.finditer(heading)))
    if not found:
        raise ValueError('no trade named in "%s"' % speciality)
    return found


def listing_id(link):
    """The same booking page always gets the same id, so a second run finds the first."""
    return str(uuid.uuid5(uuid.NAMESPACE_URL, 'cerviced-listing:' + booking_key(link)))


def free_slug(name, category, taken):
    words = re.sub(r'[^a-z0-9]+', '-', re.sub(r'\s+', ' ', name).lower()).strip('-') or name_key(name)
    base = slug = '%s-%s' % (words, category.lower())
    number = 2
    while slug in taken:
        slug, number = '%s-%d' % (base, number), number + 1
    taken.add(slug)
    return slug


def build(rows, plan, listings, package, reviewed, specialities, stamp):
    """reviewed: {sha256 of a logo: 'use' or 'hold'}, from a person looking at it.
    specialities: {booking link: what its page offers}, where the sheet is vague or wrong."""
    by_row = {row.get('row') or row.get('Sheet Row'): row for row in rows}
    taken = {listing['slug'] for listing in listings}
    made = {'fill': [], 'back_on': [], 'new': [], 'uploads': [], 'held': []}

    def logo(item, target):
        if not item['logo']:
            return None
        file = os.path.join(package, item['logo'])
        with open(file, 'rb') as f:
            data = f.read()
        digest = hashlib.sha256(data).hexdigest()
        if digest not in reviewed:
            raise ValueError('nobody has looked at the logo of row %s' % item['row'])
        if reviewed[digest] != 'use':
            made['held'].append(item['row'])
            return None
        if len(data) > MAX_LOGO_BYTES:
            raise ValueError('the logo of row %s is over 5 MB' % item['row'])
        with Image.open(file) as image:
            extension = EXTENSIONS[image.format]
        path = '%s/directory/%s-%s.%s' % (target, stamp, digest[:12], extension)
        made['uploads'].append({'file': item['logo'], 'path': path})
        return path

    for item in plan:
        fill = item['fill']
        if item['action'] == 'fill':
            change = {'id': item['listing_id'], 'instagram': fill.get('instagram'), 'business_type': fill.get('business_type'),
                      'logo': logo(item, item['listing_id'])}
            if any(change[k] for k in ('instagram', 'business_type', 'logo')):
                made['fill'].append(change)
        elif item['action'] == 'could_go_back_on':
            made['back_on'].append({'id': item['listing_id'], 'link': item['link'], 'logo': logo(item, item['listing_id'])})
        elif item['action'] == 'new':
            row, new_id = by_row[item['row']], listing_id(item['link'])
            speciality = specialities.get(item['link']) or text(row.get('Speciality'))
            trades = categories(speciality)
            place = text(row.get('Location'))
            made['new'].append({
                'id': new_id, 'slug': free_slug(item['name'], trades[0], taken), 'name': item['name'],
                'category': trades[0], 'categories': trades, 'label': re.sub(r'\s+[—–-]\s+', ': ', speciality, count=1),
                'location': place if place and not re.search(r'not stated', place, re.I) else None,
                'instagram': fill.get('instagram'), 'business_type': fill.get('business_type'),
                'link': item['link'], 'logo': logo(item, new_id)})
    return made


def quote(value):
    return 'NULL' if value is None else "'" + str(value).replace("'", "''") + "'"


def array(values):
    return 'ARRAY[%s]' % ','.join(map(quote, values))


def table(rows):
    return ',\n'.join('(%s)' % ','.join(row) for row in rows)


def url(path):
    return quote(BUCKET + path if path else None)


def statements(made):
    parts = []
    if made['back_on']:
        parts.append('''-- 1. back on, with the booking link the sheet now has
UPDATE public.providers p
SET website = v.link, external_booking_url = v.link, booking_mode = 'external',
    logo_url = COALESCE(p.logo_url, v.logo_url), is_active = TRUE
FROM (VALUES
%s
) AS v(id, link, logo_url)
WHERE p.id = v.id::uuid AND p.is_claimed = FALSE AND p.is_active = FALSE;
''' % table([quote(i['id']), quote(i['link']), url(i['logo'])] for i in made['back_on']))
    if made['fill']:
        parts.append('''-- 2. blanks filled on listings already in the app; nothing there is replaced
UPDATE public.providers p
SET instagram = COALESCE(p.instagram, v.instagram), business_type = COALESCE(p.business_type, v.business_type),
    logo_url = COALESCE(p.logo_url, v.logo_url)
FROM (VALUES
%s
) AS v(id, instagram, business_type, logo_url)
WHERE p.id = v.id::uuid AND p.is_claimed = FALSE AND p.is_active = TRUE AND p.source = 'scraped'
  AND ((p.instagram IS NULL AND v.instagram IS NOT NULL) OR (p.business_type IS NULL AND v.business_type IS NOT NULL)
       OR (p.logo_url IS NULL AND v.logo_url IS NOT NULL));
''' % table([quote(i['id']), quote(i['instagram']), quote(i['business_type']), url(i['logo'])] for i in made['fill']))
    if made['new']:
        def filled(i):
            return array(['display_name', 'service_category'] + [k for k, v in (
                ('location_text', i['location']), ('instagram', i['instagram']), ('website', i['link'])) if v])
        parts.append('''-- 3. new listings; skips any whose id, slug, Instagram or link is already here
INSERT INTO public.providers
  (id, slug, display_name, service_category, service_categories, custom_service_type, location_text, business_type,
   instagram, website, external_booking_url, booking_mode, source_url, source, source_site, logo_url,
   is_active, is_claimed, scraped_at, scraped_fields)
SELECT v.id::uuid, v.slug, v.name, v.category, v.categories, v.label, v.location, v.business_type,
       v.instagram, v.link, v.link, 'external', v.link, 'scraped', 'beautyproviderssheet', v.logo_url,
       TRUE, FALSE, NOW(), v.scraped_fields
FROM (VALUES
%s
) AS v(id, slug, name, category, categories, label, location, business_type, instagram, link, logo_url, scraped_fields)
WHERE NOT EXISTS (
  SELECT 1 FROM public.providers p
  WHERE p.id = v.id::uuid OR p.slug = v.slug OR p.website = v.link OR p.external_booking_url = v.link
     OR lower(p.instagram) = v.instagram);
''' % table([quote(i['id']), quote(i['slug']), quote(i['name']), quote(i['category']), array(i['categories']), quote(i['label']),
             quote(i['location']), quote(i['business_type']), quote(i['instagram']), quote(i['link']), url(i['logo']), filled(i)]
            for i in made['new']))
    return '\n'.join(parts)


def logos_present(stamp):
    return '''-- 4. stop, and undo all of it, if any logo hasn't been uploaded
DO $$
DECLARE missing int;
BEGIN
  SELECT count(*) INTO missing FROM public.providers p
  WHERE p.logo_url LIKE '%s%%/directory/%s-%%'
    AND NOT EXISTS (SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'provider-logos' AND o.name = substr(p.logo_url, %d));
  IF missing > 0 THEN RAISE EXCEPTION '%% logos are not uploaded yet', missing; END IF;
END $$;
''' % (BUCKET, stamp, len(BUCKET) + 1)


# Give up rather than hold up the app.
LIMITS = "SET LOCAL lock_timeout = '5s';\nSET LOCAL statement_timeout = '90s';\n"


def import_sql(made, stamp):
    return 'BEGIN;\n%s\n%s\n%s\nCOMMIT;\n' % (LIMITS, statements(made), logos_present(stamp))


def trial_sql(made):
    """The real statements, run twice, reported on, then undone by the error that reports."""
    body = statements(made)
    return '''BEGIN;
<<limits>>CREATE TEMP TABLE before ON COMMIT DROP AS SELECT * FROM public.providers;
CREATE TEMP TABLE notes_before ON COMMIT DROP AS SELECT count(*) AS n FROM public.notifications;
<<body>>
CREATE TEMP TABLE once ON COMMIT DROP AS SELECT * FROM public.providers;
<<body>>
DO $$
DECLARE result jsonb;
BEGIN
  SELECT jsonb_build_object(
    'new', count(*) FILTER (WHERE b.id IS NULL),
    'new_by_category', (SELECT jsonb_object_agg(service_category, n) FROM (SELECT o.service_category, count(*) n FROM once o
                        WHERE NOT EXISTS (SELECT 1 FROM before x WHERE x.id = o.id) GROUP BY 1) c),
    'new_with_logo', count(*) FILTER (WHERE b.id IS NULL AND a.logo_url IS NOT NULL),
    'new_with_instagram', count(*) FILTER (WHERE b.id IS NULL AND a.instagram IS NOT NULL),
    'new_not_listed', count(*) FILTER (WHERE b.id IS NULL AND (NOT a.is_active OR a.is_claimed OR a.user_id IS NOT NULL)),
    'back_on', count(*) FILTER (WHERE NOT b.is_active AND a.is_active),
    'back_on_with_logo', count(*) FILTER (WHERE NOT b.is_active AND a.is_active AND b.logo_url IS NULL AND a.logo_url IS NOT NULL),
    'switched_off', count(*) FILTER (WHERE b.is_active AND NOT a.is_active),
    'filled', count(*) FILTER (WHERE b.is_active AND (a.instagram, a.business_type, a.logo_url) IS DISTINCT FROM (b.instagram, b.business_type, b.logo_url)),
    'filled_instagram', count(*) FILTER (WHERE b.is_active AND b.instagram IS NULL AND a.instagram IS NOT NULL),
    'filled_business_type', count(*) FILTER (WHERE b.is_active AND b.business_type IS NULL AND a.business_type IS NOT NULL),
    'filled_logo', count(*) FILTER (WHERE b.is_active AND b.logo_url IS NULL AND a.logo_url IS NOT NULL),
    'replaced', count(*) FILTER (WHERE a.instagram <> b.instagram OR a.business_type <> b.business_type OR a.logo_url <> b.logo_url),
    'other_fields_changed', count(*) FILTER (WHERE b.id IS NOT NULL
      AND to_jsonb(a) - '{instagram,business_type,logo_url,updated_at,search_vector,is_active,website,external_booking_url,booking_mode}'::text[]
          IS DISTINCT FROM to_jsonb(b) - '{instagram,business_type,logo_url,updated_at,search_vector,is_active,website,external_booking_url,booking_mode}'::text[]),
    'links_changed_on_live', count(*) FILTER (WHERE b.is_active AND (a.website, a.external_booking_url, a.booking_mode) IS DISTINCT FROM (b.website, b.external_booking_url, b.booking_mode)),
    'claimed_touched', count(*) FILTER (WHERE b.is_claimed AND to_jsonb(a) IS DISTINCT FROM to_jsonb(b)),
    'unclaimed_gone_live', count(*) FILTER (WHERE NOT a.is_claimed AND a.has_gone_live),
    'live_unclaimed_before', (SELECT count(*) FROM before WHERE is_active AND NOT is_claimed AND source = 'scraped'),
    'live_unclaimed_after', count(*) FILTER (WHERE a.is_active AND NOT a.is_claimed AND a.source = 'scraped'),
    'second_run_changed', (SELECT count(*) FROM public.providers p FULL JOIN once o USING (id) WHERE to_jsonb(p) IS DISTINCT FROM to_jsonb(o)),
    'notifications_sent', (SELECT count(*) FROM public.notifications) - (SELECT n FROM notes_before))
  INTO result FROM once a LEFT JOIN before b ON b.id = a.id;
  RAISE EXCEPTION 'TRIAL %%', result;
END $$;
ROLLBACK;
'''.replace('%%', '%').replace('<<limits>>', LIMITS).replace('<<body>>', body)


def main(package, plan_file, live_file, out, stamp):
    here = os.path.dirname(os.path.abspath(__file__))
    with open(os.path.join(package, 'providers.json'), encoding='utf-8') as f:
        rows = json.load(f)
    with open(plan_file, encoding='utf-8') as f:
        plan = json.load(f)
    with open(live_file, encoding='utf-8') as f:
        live = json.load(f)
    live = live['rows'] if isinstance(live, dict) else live
    with open(os.path.join(here, 'logo_review.csv'), encoding='utf-8') as f:
        reviewed = {line['sha256']: line['decision'] for line in csv.DictReader(f)}
    with open(os.path.join(here, 'specialities.csv'), encoding='utf-8') as f:
        specialities = {line['link']: line['speciality'] for line in csv.DictReader(f)}
    made = build(rows, plan, live, package, reviewed, specialities, stamp)
    # A fresh folder each time, so a logo dropped since can't be left in it.
    os.makedirs(out)
    for upload in made['uploads']:
        target = os.path.join(out, 'logos', upload['path'])
        os.makedirs(os.path.dirname(target), exist_ok=True)
        shutil.copyfile(os.path.join(package, upload['file']), target)
    for name, content in (('import.sql', import_sql(made, stamp)), ('trial.sql', trial_sql(made)), ('made.json', json.dumps(made, ensure_ascii=False, indent=1))):
        with open(os.path.join(out, name), 'w', encoding='utf-8') as f:
            f.write(content)
    for kind, label in (('new', 'new listings'), ('back_on', 'back on'), ('fill', 'listings filled'), ('uploads', 'logos to upload'), ('held', 'logos held back')):
        print('%6d  %s' % (len(made[kind]), label))


if __name__ == '__main__':
    if len(sys.argv) != 6:
        sys.exit(__doc__)
    main(*sys.argv[1:])
