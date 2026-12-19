"""python3 scripts/listing-import/test_plan.py"""
import os
import sys
import tempfile
import unittest

from PIL import Image

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import plan  # noqa: E402


def live(**over):
    row = dict(id='L1', slug='glow', name='Glow Studio', instagram=None, website='https://glow.as.me',
               external_booking_url='https://glow.as.me', location_text='Leeds', business_type=None,
               hair_types_catered=None, logo_url=None, source='scraped', is_active=True, is_claimed=False)
    row.update(over)
    return row


def sheet(**over):
    row = {'row': 7, 'Name': 'Glow Studio', 'Speciality': 'Lashes', 'Link': 'https://glow.as.me/'}
    row.update(over)
    return row


def one(row, *listings):
    return plan.build_plan([row], list(listings))[0]


class BookingKey(unittest.TestCase):
    def test_same_page_written_differently_is_one_key(self):
        self.assertEqual(plan.booking_key('http://www.Glow.as.me/schedule/abc?x=1'), plan.booking_key('https://glow.as.me'))
        self.assertEqual(plan.booking_key('https://app.acuityscheduling.com/schedule/abc12'),
                         plan.booking_key('https://app.acuityscheduling.com/schedule/abc12?appointmentType=9'))
        self.assertEqual(plan.booking_key('https://www.fresha.com/a/glow-leeds-ab12/all-offer?venue=true'),
                         plan.booking_key('https://www.fresha.com/a/glow-leeds-ab12'))

    def test_different_businesses_stay_apart(self):
        self.assertNotEqual(plan.booking_key('https://app.acuityscheduling.com/schedule.php?owner=11'),
                            plan.booking_key('https://app.acuityscheduling.com/schedule.php?owner=12'))
        self.assertNotEqual(plan.booking_key('https://appbooking.vdit.co.uk/?cid=1'), plan.booking_key('https://appbooking.vdit.co.uk/?cid=2'))

    def test_acuity_under_its_squarespace_name_is_the_same_page(self):
        self.assertEqual(plan.booking_key('https://app.squarespacescheduling.com/schedule.php?owner=11'),
                         plan.booking_key('https://app.acuityscheduling.com/schedule.php?owner=11'))

    def test_city_pages_social_and_own_sites_are_not_booking_links(self):
        for url in ('https://www.fresha.com/lp/en/bt/nails/in/leeds', 'https://booksy.com/en-gb/s/nails/leeds',
                    'https://instagram.com/glow', 'https://glowstudio.co.uk', 'https://notfresha.com/a/x',
                    'javascript:alert(1)', '', None):
            self.assertIsNone(plan.booking_key(url), url)


class Matching(unittest.TestCase):
    def test_live_listing_only_gets_its_blanks_filled(self):
        item = one(sheet(**{'Instagram Handle': '@Glow.Studio', 'Business Type': 'Home-based'}), live(business_type='salon'))
        self.assertEqual((item['action'], item['listing_id']), ('fill', 'L1'))
        self.assertEqual(item['fill'], {'instagram': 'glow.studio'})

    def test_nothing_left_to_fill_is_unchanged(self):
        self.assertEqual(one(sheet(), live())['action'], 'unchanged')

    def test_missing_handle_is_left_blank_never_guessed(self):
        item = one(sheet(**{'Instagram Handle': 'Not found', 'Link': 'https://new.as.me', 'Name': 'New'}))
        self.assertEqual(item['action'], 'new')
        self.assertNotIn('instagram', item['fill'])

    def test_a_different_handle_goes_to_review(self):
        item = one(sheet(**{'Instagram Handle': 'other'}), live(instagram='glow'))
        self.assertEqual(item['action'], 'review')
        self.assertEqual(item['fill'], {})

    def test_switched_off_stays_off(self):
        self.assertEqual(one(sheet(), live(is_active=False))['action'], 'off')

    def test_a_claimed_provider_is_never_touched(self):
        item = one(sheet(**{'Instagram Handle': 'glow'}), live(is_claimed=True, source='self_signup'))
        self.assertEqual((item['action'], item['fill']), ('claimed', {}))

    def test_same_name_only_goes_to_review(self):
        self.assertEqual(one(sheet(Link='https://second.as.me'), live())['action'], 'review')

    def test_same_name_at_the_same_place_is_the_same_business(self):
        row = sheet(Link='', Location='12 High St, Leeds', **{'Instagram Handle': 'glow'})
        item = one(row, live(location_text='12 High St., Leeds'))
        self.assertEqual((item['action'], item['fill']), ('fill', {'instagram': 'glow'}))

    def test_same_name_and_place_with_another_booking_page_goes_to_review(self):
        self.assertEqual(one(sheet(Link='https://second.as.me', Location='Leeds'), live())['action'], 'review')

    def test_link_and_handle_pointing_at_two_listings_goes_to_review(self):
        item = one(sheet(**{'Instagram Handle': 'zed'}), live(), live(id='L2', name='Zed', website='https://zed.as.me', external_booking_url=None, instagram='zed'))
        self.assertEqual(item['action'], 'review')

    def test_no_booking_link_is_not_added(self):
        self.assertEqual(one(sheet(Link='', Name='New'))['action'], 'no_booking_link')

    def test_fresha_column_is_used_when_the_link_is_not_bookable(self):
        item = one(sheet(**{'Name': 'New', 'Link': 'https://new.co.uk', 'Fresha Link': 'https://www.fresha.com/a/new-1'}))
        self.assertEqual((item['action'], item['link']), ('new', 'https://www.fresha.com/a/new-1'))

    def test_outside_the_uk_and_ireland_is_not_new(self):
        for place in ('Houston, TX, USA', 'Drancy, France', 'Toronto, Canada', 'Dubai', 'Fort Wayne, IN'):
            self.assertEqual(one(sheet(Name='New', Link='https://new.as.me', Location=place))['action'], 'outside_uk', place)
        for place in ('London / Dubai', 'Dublin D12', 'Lincoln', 'Location not stated', None):
            self.assertEqual(one(sheet(Name='New', Link='https://new.as.me', Location=place))['action'], 'new', place)

    def test_out_of_scope_trade_goes_to_review(self):
        self.assertEqual(one(sheet(Name='New', Link='https://new.as.me', Speciality='Barber'))['action'], 'review')

    def test_two_rows_for_one_page_both_go_to_review(self):
        rows = [sheet(Name='A', Link='https://a.as.me'), sheet(row=8, Name='B', Link='https://a.as.me')]
        self.assertEqual([i['action'] for i in plan.build_plan(rows, [])], ['review', 'review'])

    def test_a_business_already_left_out_is_not_offered_as_new(self):
        row = sheet(Name='New', Link='https://new.as.me/schedule/1')
        item = plan.build_plan([row], [], left_out={'https://new.as.me': 'US business'})[0]
        self.assertEqual((item['action'], item['reason'], item['fill']), ('left_out', 'US business', {}))

    def test_listing_cut_for_having_no_link_is_offered_back_once_it_has_one(self):
        item = plan.build_plan([sheet()], [live(is_active=False)], cut_for_no_link={'L1'})[0]
        self.assertEqual(item['action'], 'could_go_back_on')
        item = plan.build_plan([sheet()], [live(is_active=False)], cut_for_no_link={'other'})[0]
        self.assertEqual(item['action'], 'off')

    def test_counts_without_the_booking_link_rule(self):
        def relaxed(row, *listings):
            return plan.build_plan([row], list(listings), cut_for_no_link={'L1'}, need_link=False)[0]['action']
        self.assertEqual(relaxed(sheet(Name='New', Link='https://new.co.uk')), 'new')
        self.assertEqual(relaxed(sheet(Name='New', Link='', **{'Instagram Handle': 'new'})), 'new')
        self.assertEqual(relaxed(sheet(Name='New', Link='')), 'nothing_to_open')
        # Cut only for having no link, so dropping the rule would bring it back.
        off = live(is_active=False, website=None, external_booking_url=None)
        self.assertEqual(relaxed(sheet(Link='', Location='Leeds'), off), 'could_go_back_on')
        self.assertEqual(relaxed(sheet(Link='', Location='Leeds'), dict(off, id='L2')), 'off')

    def test_two_rows_for_one_listing_both_go_to_review(self):
        rows = [sheet(**{'Instagram Handle': 'glow'}),
                sheet(row=8, Name='Glow Two', Link='https://two.as.me', **{'Instagram Handle': 'two'})]
        listing = live(external_booking_url='https://two.as.me')
        items = plan.build_plan(rows, [listing])
        self.assertEqual([(i['action'], i['fill']) for i in items], [('review', {})] * 2)

    def test_what_the_booking_page_says_decides_a_new_one(self):
        def after(**page):
            page = {**dict(timezone='Europe/London', currency='GBP', expired=False, services=4, training=0), **page}
            return plan.build_plan([sheet(Name='New', Link='https://new.as.me')], [], pages={7: page})[0]['action']
        self.assertEqual(after(), 'new')
        self.assertEqual(after(timezone='Europe/Dublin', currency='EUR'), 'new')
        self.assertEqual(after(expired=True), 'cannot_book')
        self.assertEqual(after(services=0), 'cannot_book')
        self.assertEqual(after(timezone='America/Chicago', currency='USD'), 'outside_uk')
        self.assertEqual(after(timezone='America/Chicago'), 'review')  # priced in pounds
        self.assertEqual(after(currency='USD'), 'review')
        self.assertEqual(after(training=4), 'review')
        self.assertEqual(after(problem='HTTP 404'), 'review')

    def test_running_again_after_import_changes_nothing(self):
        row = sheet(**{'Name': 'New', 'Link': 'https://new.as.me', 'Instagram Handle': 'new'})
        added = one(row)
        after = live(id='L9', name='New', website=added['link'], external_booking_url=added['link'], instagram=added['fill']['instagram'])
        self.assertEqual(one(row, after)['action'], 'unchanged')


class Logos(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.pkg = os.path.join(self.tmp.name, 'pkg')
        os.makedirs(os.path.join(self.pkg, 'logos'))

    def save(self, name, colour=None, size=(300, 300)):
        image = Image.linear_gradient('L').resize(size).convert('RGB') if colour is None else Image.new('RGBA', size, colour)
        image.save(os.path.join(self.pkg, 'logos', name))
        return 'logos/' + name

    def test_good_logo_passes_and_blank_small_or_broken_ones_do_not(self):
        self.assertIsNone(plan.check_logo(self.pkg, self.save('ok.png'))['problem'])
        self.assertEqual(plan.check_logo(self.pkg, self.save('clear.png', (0, 0, 0, 0)))['problem'], 'blank image')
        self.assertEqual(plan.check_logo(self.pkg, self.save('tiny.png', size=(40, 40)))['problem'], 'too small (40x40)')
        with open(os.path.join(self.pkg, 'logos', 'page.jpg'), 'w') as f:
            f.write('<html>')
        self.assertEqual(plan.check_logo(self.pkg, 'logos/page.jpg')['problem'], 'not an image')
        self.assertEqual(plan.check_logo(self.pkg, 'logos/none.png')['problem'], 'file missing')

    def test_a_path_outside_the_package_is_refused(self):
        Image.new('RGB', (300, 300)).save(os.path.join(self.tmp.name, 'secret.png'))
        self.assertEqual(plan.check_logo(self.pkg, '../secret.png')['problem'], 'outside the package')
        os.symlink(os.path.join(self.tmp.name, 'secret.png'), os.path.join(self.pkg, 'logos', 'link.png'))
        self.assertEqual(plan.check_logo(self.pkg, 'logos/link.png')['problem'], 'outside the package')

    def test_logo_is_offered_only_where_the_listing_has_none(self):
        path = self.save('ok.png')
        row = sheet(**{'Logo File': path})
        self.assertEqual(plan.build_plan([row], [live()], self.pkg)[0]['logo'], path)
        self.assertIsNone(plan.build_plan([row], [live(logo_url='https://x/y.png')], self.pkg)[0]['logo'])

    def test_one_image_on_two_businesses_is_held_back(self):
        a, b = self.save('a.png'), self.save('b.png')
        rows = [sheet(Name='A', Link='https://a.as.me', **{'Logo File': a}), sheet(Name='B', Link='https://b.as.me', **{'Logo File': b})]
        items = plan.build_plan(rows, [], self.pkg)
        self.assertEqual([i['logo'] for i in items], [None, None])
        self.assertIn('same image', items[0]['logo_problem'])
        # One business with two branches shares its own picture.
        for row in rows:
            row['Instagram Handle'] = 'ab'
        self.assertEqual([i['logo'] for i in plan.build_plan(rows, [], self.pkg)], [a, b])


class NoCategory(unittest.TestCase):
    def test_spray_tans_and_lymphatic_drainage_need_a_person(self):
        for trade in ('Beauty Salon, Spray Tan', 'Full-Body Lymphatic Drainage'):
            self.assertEqual(one(sheet(Speciality=trade))['action'], 'review', trade)


if __name__ == '__main__':
    unittest.main()
