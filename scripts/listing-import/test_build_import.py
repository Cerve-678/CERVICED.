"""python3 scripts/listing-import/test_build_import.py"""
import hashlib
import os
import sys
import tempfile
import unittest

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_import as b  # noqa: E402


def item(action, **over):
    row = {'row': 7, 'name': "Glow O'Neil", 'link': 'https://glow.as.me/', 'listing_id': None, 'fill': {}, 'logo': None, 'action': action}
    row.update(over)
    return row


class Trades(unittest.TestCase):
    def test_trades_in_the_order_the_sheet_names_them(self):
        self.assertEqual(b.categories('Lashes, brows — lash lifts'), ['LASHES', 'BROWS'])
        self.assertEqual(b.categories('Hair — braids, nails on request'), ['HAIR'])
        self.assertEqual(b.categories('Skin / Aesthetics — facials'), ['AESTHETICS'])
        self.assertEqual(b.categories('Lashes, makeup'), ['LASHES', 'MUA'])

    def test_permanent_makeup_is_aesthetics_and_laser_hair_removal_is_not_hair(self):
        for named in ('PMU — lips, brows', 'Semi-permanent makeup — brows', 'Permanent makeup: brows', 'Laser Hair Removal'):
            self.assertEqual(b.categories(named), ['AESTHETICS'], named)
        self.assertEqual(b.categories('Lashes, PMU'), ['LASHES', 'AESTHETICS'])

    def test_no_trade_named_stops_the_build(self):
        with self.assertRaises(ValueError):
            b.categories('Beauty — beauty treatments')


class Build(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.package = folder.name
        Image.new('RGB', (200, 200), 'red').save(os.path.join(self.package, 'a.png'), 'PNG')
        with open(os.path.join(self.package, 'a.png'), 'rb') as f:
            self.sha = hashlib.sha256(f.read()).hexdigest()

    def build(self, *items, rows=None, live=(), review=None, specialities=None):
        rows = rows or [{'row': 7, 'Speciality': 'Hair — wigs, braids', 'Location': 'Leeds'}]
        return b.build(rows, list(items), list(live), self.package, {self.sha: 'use'} if review is None else review, specialities or {}, '20261219')

    def test_new_listing(self):
        made = self.build(item('new', fill={'instagram': 'glow', 'business_type': 'salon'}, logo='a.png'))
        new = made['new'][0]
        self.assertEqual((new['slug'], new['category'], new['label']), ('glow-o-neil-hair', 'HAIR', 'Hair: wigs, braids'))
        self.assertEqual((new['location'], new['instagram'], new['business_type']), ('Leeds', 'glow', 'salon'))
        self.assertEqual(new['logo'], '%s/directory/20261219-%s.png' % (new['id'], self.sha[:12]))
        self.assertEqual(made['uploads'], [{'file': 'a.png', 'path': new['logo']}])

    def test_same_booking_page_always_gets_the_same_id(self):
        first = self.build(item('new'))['new'][0]['id']
        self.assertEqual(first, self.build(item('new', link='http://www.glow.as.me/schedule/1'))['new'][0]['id'])
        self.assertNotEqual(first, self.build(item('new', link='https://other.as.me/'))['new'][0]['id'])

    def test_unstated_place_is_blank_and_a_taken_slug_gets_a_number(self):
        new = self.build(item('new'), rows=[{'row': 7, 'Speciality': 'Hair', 'Location': 'Location not stated'}], live=[{'slug': 'glow-o-neil-hair'}])['new'][0]
        self.assertEqual((new['location'], new['slug']), (None, 'glow-o-neil-hair-2'))

    def test_what_the_booking_page_says_beats_the_sheet(self):
        new = self.build(item('new'), specialities={'https://glow.as.me/': 'Nails: acrylics'})['new'][0]
        self.assertEqual((new['category'], new['label']), ('NAILS', 'Nails: acrylics'))

    def test_held_logo_is_left_off_but_the_rest_still_goes(self):
        made = self.build(item('fill', listing_id='L1', fill={'instagram': 'glow'}, logo='a.png'), review={self.sha: 'hold'})
        self.assertEqual((made['fill'][0]['logo'], made['fill'][0]['instagram'], made['uploads'], made['held']), (None, 'glow', [], [7]))

    def test_nothing_left_to_fill_means_no_change(self):
        self.assertEqual(self.build(item('fill', listing_id='L1', logo='a.png'), review={self.sha: 'hold'})['fill'], [])

    def test_a_logo_nobody_has_looked_at_stops_the_build(self):
        with self.assertRaises(ValueError):
            self.build(item('fill', listing_id='L1', logo='a.png'), review={})

    def test_only_the_three_approved_actions_are_built(self):
        made = self.build(item('review', listing_id='L1', fill={'instagram': 'x'}), item('off', listing_id='L2'), item('could_go_back_on', listing_id='L3'))
        self.assertEqual((made['fill'], made['new'], [i['id'] for i in made['back_on']]), ([], [], ['L3']))


class Sql(unittest.TestCase):
    made = {'fill': [dict(id='L1', instagram='glow', business_type=None, logo=None)],
            'back_on': [dict(id='L3', link="https://x.as.me/?a='b", logo='L3/directory/20261219-a.png')],
            'new': [], 'uploads': [], 'held': []}

    def test_text_is_quoted(self):
        self.assertIn("'https://x.as.me/?a=''b'", b.statements(self.made))
        self.assertEqual(b.quote(None), 'NULL')

    def test_only_blanks_on_live_unclaimed_listings_are_filled(self):
        fill = b.statements(self.made).split('-- 2.')[1].split('-- 3.')[0]
        self.assertIn('p.is_claimed = FALSE AND p.is_active = TRUE', fill)
        for column in ('instagram', 'business_type', 'logo_url'):
            self.assertIn('%s = COALESCE(p.%s, v.%s)' % (column, column, column), fill)

    def test_the_import_refuses_to_finish_without_its_logos_and_the_trial_never_commits(self):
        self.assertRegex(b.import_sql(self.made, '20261219'), r'(?s)storage\.objects.*RAISE EXCEPTION.*COMMIT;\s*$')
        trial = b.trial_sql(self.made)
        self.assertNotIn('COMMIT;', trial)
        self.assertRegex(trial, r"(?s)RAISE EXCEPTION 'TRIAL.*ROLLBACK;\s*$")


if __name__ == '__main__':
    unittest.main()
