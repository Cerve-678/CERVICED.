-- Live: what is happening across CERVICED, as it happens, for the owner.
--
-- One definition of the activity feed, read by two places:
--   * the in-app Admin → Live screen, through admin_live() (admins only), and
--   * the owner's private "CERVICED live" page, which runs as the database
--     owner through the Supabase connector and calls the three admin_live_*
--     functions directly.
-- Keeping the list here means the two can't drift apart.
--
-- Nothing in it names a client, shows an email address or reads message,
-- review or Becca text. `who` is a business name, `ref` a booking reference.
--
-- Also: providers.went_live_at, stamped when has_gone_live turns true. Until
-- now going live left no time behind. Link-only providers are backfilled from
-- the "you're live" email, which is sent at that moment; the rest stay empty.

BEGIN;

-- Applied in order: refuse if a newer migration reached live first.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM supabase_migrations.schema_migrations WHERE version > '20261220190000') THEN
    RAISE EXCEPTION 'A newer migration is already applied; renumber admin_live_feed above it.';
  END IF;
END $$;

-- ── When a provider went live ───────────────────────────────────────────────

ALTER TABLE public.providers ADD COLUMN IF NOT EXISTS went_live_at timestamptz;

COMMENT ON COLUMN public.providers.went_live_at IS
  'When has_gone_live last turned true. Stamped by stamp_provider_went_live; null for providers who went live before 2026-12-20, except link-only ones backfilled from their live email.';

UPDATE public.providers p
   SET went_live_at = u.link_only_live_email_sent_at
  FROM public.users u
 WHERE u.id = p.user_id
   AND p.has_gone_live
   AND p.went_live_at IS NULL
   AND u.link_only_live_email_sent_at IS NOT NULL;

-- Only going live sets it: anything else that writes the column keeps the old value.
CREATE OR REPLACE FUNCTION public.stamp_provider_went_live()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.has_gone_live IS TRUE AND (TG_OP = 'INSERT' OR OLD.has_gone_live IS DISTINCT FROM TRUE) THEN
    NEW.went_live_at := now();
  ELSIF TG_OP = 'INSERT' THEN
    NEW.went_live_at := NULL;
  ELSE
    NEW.went_live_at := OLD.went_live_at;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.stamp_provider_went_live() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS stamp_provider_went_live ON public.providers;
CREATE TRIGGER stamp_provider_went_live
  BEFORE INSERT OR UPDATE OF has_gone_live, went_live_at ON public.providers
  FOR EACH ROW EXECUTE FUNCTION public.stamp_provider_went_live();

-- ── Everything that happened since p_since ──────────────────────────────────
-- area: Money, Bookings, Emails, People, Providers, Activity, Help
-- tone: good, info, warn, bad ("Problems only" shows bad)

CREATE OR REPLACE FUNCTION public.admin_live_events(
  p_since timestamptz DEFAULT now() - interval '7 days',
  p_limit integer DEFAULT 300
)
RETURNS TABLE (at timestamptz, area text, tone text, what text, who text, detail text, ref text, amount numeric)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
with ev(at, area, tone, what, who, detail, ref, amount) as (
  -- MONEY
  select coalesce(c.finalised_at, c.created_at), 'Money', 'good', 'Payment received', b.who, null, b.ref, c.amount_due::numeric
    from public.checkout_batches c
    left join lateral (select string_agg(distinct x.provider_name_snapshot, ', ') who, string_agg(distinct x.booking_ref, ', ') ref
                         from public.bookings x where x.hold_batch_id = c.id or x.payment_intent_id = c.payment_intent_id) b on true
   where c.status = 'finalised'
  union all select c.created_at, 'Money', 'info', case c.status when 'expired' then 'Checkout ran out of time' else 'Checkout closed without paying' end, null, null, null, c.amount_due::numeric
    from public.checkout_batches c where c.status in ('cancelled', 'expired')
  union all select h.created_at, 'Money', 'info', 'Card held for a request', h.provider_name, null, b.booking_ref, h.amount_pence / 100.0
    from public.request_card_holds h left join public.bookings b on b.id = h.booking_id
  union all select h.updated_at, 'Money', case h.state when 'captured' then 'good' else 'info' end,
         case h.state when 'captured' then 'Held card charged' else 'Held card let go' end, h.provider_name, null, b.booking_ref,
         case h.state when 'captured' then coalesce(h.captured_pence, h.amount_pence) / 100.0 end
    from public.request_card_holds h left join public.bookings b on b.id = h.booking_id where h.state in ('captured', 'released')
  union all select p.updated_at, 'Money', 'good', 'Paid out to provider', b.provider_name_snapshot, null, b.booking_ref, round(p.payout_amount / 100.0, 2)
    from public.provider_payouts p left join public.bookings b on b.id = p.booking_id where p.status = 'transferred'
  union all select coalesce(p.last_failed_at, p.updated_at), 'Money', 'bad', 'Payout failed', b.provider_name_snapshot, p.failure_cause::text, b.booking_ref, round(p.payout_amount / 100.0, 2)
    from public.provider_payouts p left join public.bookings b on b.id = p.booking_id where p.status = 'failed'
  union all select r.created_at, 'Money', 'warn', 'Refund made', b.provider_name_snapshot, null, b.booking_ref, r.amount_pence / 100.0
    from public.booking_refunds r left join public.bookings b on b.id = r.booking_id
  union all select q.created_at, 'Money', 'warn', 'Refund asked for', b.provider_name_snapshot, replace(q.status::text, '_', ' '), b.booking_ref, null
    from public.refund_requests q left join public.bookings b on b.id = q.booking_id
  union all select q.passed_to_cerviced_at, 'Money', 'bad', 'Refund request passed to you', b.provider_name_snapshot,
         case when q.passed_automatically then 'provider didn''t answer in time' else 'provider passed it on' end, b.booking_ref, null
    from public.refund_requests q left join public.bookings b on b.id = q.booking_id where q.passed_to_cerviced_at is not null
  union all select q.resolved_at, 'Money', 'info', 'Refund request settled', b.provider_name_snapshot, replace(q.status::text, '_', ' '), b.booking_ref, q.refunded_amount
    from public.refund_requests q left join public.bookings b on b.id = q.booking_id where q.resolved_at is not null
  union all select coalesce(t.paid_at, t.created_at), 'Money', case when t.status = 'failed' then 'bad' else 'good' end,
         case when t.status = 'failed' then 'Tip payment failed' else 'Tip ' || t.status end, b.provider_name_snapshot, null, b.booking_ref, t.amount_pence / 100.0
    from public.booking_tips t left join public.bookings b on b.id = t.booking_id
  union all select coalesce(f.charged_at, f.created_at), 'Money', case when f.status = 'failed' then 'bad' else 'warn' end,
         'Fee: ' || replace(f.kind::text, '_', ' '), b.provider_name_snapshot, f.status::text, b.booking_ref, f.amount_pence / 100.0
    from public.booking_fee_charges f left join public.bookings b on b.id = f.booking_id
  union all select f.disputed_at, 'Money', 'warn', 'Client questioned a fee', b.provider_name_snapshot, replace(f.kind::text, '_', ' '), b.booking_ref, f.amount_pence / 100.0
    from public.booking_fee_charges f left join public.bookings b on b.id = f.booking_id where f.disputed_at is not null
  union all select d.opened_at, 'Money', 'bad', 'Bank dispute opened', null, d.reason::text, null, d.amount_pence / 100.0 from public.payment_disputes d
  union all select d.closed_at, 'Money', case when d.outcome = 'won' then 'good' else 'warn' end, 'Bank dispute closed', null, coalesce(d.outcome, d.stripe_status), null, d.amount_pence / 100.0
    from public.payment_disputes d where d.closed_at is not null
  union all select db.taken_back_at, 'Money', 'warn', 'Disputed money taken back from provider', b.provider_name_snapshot, null, b.booking_ref, db.paid_back_pence / 100.0
    from public.payment_dispute_bookings db left join public.bookings b on b.id = db.booking_id where db.taken_back_at is not null
  union all select s.created_at, 'Money', 'bad', 'Provider owes money back', p.display_name, replace(s.source, '_', ' '), b.booking_ref, s.amount_pence / 100.0
    from public.provider_shortfalls s left join public.providers p on p.id = s.provider_id left join public.bookings b on b.id = s.booking_id
  union all select s.settled_at, 'Money', 'good', 'Money owed back recovered', p.display_name, null, b.booking_ref, s.recovered_pence / 100.0
    from public.provider_shortfalls s left join public.providers p on p.id = s.provider_id left join public.bookings b on b.id = s.booking_id where s.settled_at is not null
  union all select m.created_at, 'Money', 'info', 'Client saved a card', null, null, null, null from public.payment_methods m

  -- BOOKINGS
  union all select b.created_at, 'Bookings', 'good', case when b.added_by_provider then 'Booking added by provider' else 'New booking' end, b.provider_name_snapshot,
         'for ' || to_char(b.booking_date, 'Dy DD Mon') || ', ' || to_char(b.booking_time, 'HH24:MI'), b.booking_ref, null from public.bookings b where b.created_at > p_since
  union all select b.confirmed_at, 'Bookings', 'good', 'Booking request accepted', b.provider_name_snapshot, null, b.booking_ref, null
    from public.bookings b where b.confirmed_at > b.created_at + interval '2 minutes'
  union all select b.declined_at, 'Bookings', 'warn', 'Booking declined', b.provider_name_snapshot, null, b.booking_ref, null from public.bookings b where b.declined_at is not null
  union all select b.cancelled_at, 'Bookings', 'warn', 'Booking cancelled', b.provider_name_snapshot, 'by ' || coalesce(b.cancelled_by::text, 'unknown'), b.booking_ref, null
    from public.bookings b where b.cancelled_at is not null
  union all select r.created_at, 'Bookings', 'info', 'Asked to move a booking', b.provider_name_snapshot,
         'asked by ' || case r.requested_by::text when 'user' then 'client' else r.requested_by::text end || ', now ' || replace(r.status::text, '_', ' '), b.booking_ref, null
    from public.booking_reschedule_requests r left join public.bookings b on b.id = r.booking_id
  union all select b.last_rescheduled_at, 'Bookings', 'info', 'Booking moved', b.provider_name_snapshot,
         'now ' || to_char(b.booking_date, 'Dy DD Mon') || ', ' || to_char(b.booking_time, 'HH24:MI'), b.booking_ref, null
    from public.bookings b where b.last_rescheduled_at is not null
  union all select b.address_released_at, 'Bookings', 'info', 'Address shared with client', b.provider_name_snapshot, null, b.booking_ref, null
    from public.bookings b where b.address_released_at is not null
  union all select b.effective_end at time zone 'Europe/London', 'Bookings', 'good', 'Appointment finished', b.provider_name_snapshot, null, b.booking_ref, null
    from public.bookings b where b.status = 'completed'
  union all select b.no_show_marked_at, 'Bookings', 'bad', 'Marked as a no-show', b.provider_name_snapshot, null, b.booking_ref, null from public.bookings b where b.no_show_marked_at is not null
  union all select b.no_show_disputed_at, 'Bookings', 'bad', 'Client says they weren''t a no-show', b.provider_name_snapshot, null, b.booking_ref, null
    from public.bookings b where b.no_show_disputed_at is not null
  union all select i.sent_at, 'Bookings', 'info', 'Form sent to client', b.provider_name_snapshot, i.title, b.booking_ref, null
    from public.booking_intake_forms i left join public.bookings b on b.id = i.booking_id where i.sent_at is not null
  union all select i.completed_at, 'Bookings', 'good', 'Client filled in a form', b.provider_name_snapshot, i.title, b.booking_ref, null
    from public.booking_intake_forms i left join public.bookings b on b.id = i.booking_id where i.completed_at is not null
  union all select ip.viewed_at, 'Bookings', 'info', 'Client opened their info pack', b.provider_name_snapshot, ip.title, b.booking_ref, null
    from public.booking_info_packs ip left join public.bookings b on b.id = ip.booking_id where ip.viewed_at is not null
  union all select w.created_at, 'Bookings', 'info', 'Joined a waitlist', w.provider_name_snapshot, w.service_name_snapshot, null, null from public.provider_waitlist w
  union all select w.notified_at, 'Bookings', 'good', 'Waitlist offered a time', w.provider_name_snapshot,
         to_char(w.offered_date, 'Dy DD Mon') || coalesce(', ' || to_char(w.offered_time, 'HH24:MI'), ''), null, null
    from public.provider_waitlist w where w.notified_at is not null
  union all select s.created_at, 'Bookings', 'info', 'Cancelled time offered to the waitlist', p.display_name,
         to_char(s.booking_date, 'Dy DD Mon') || ', ' || to_char(s.booking_time, 'HH24:MI'), null, null
    from public.waitlist_released_slots s left join public.providers p on p.id = s.provider_id
  union all select e.created_at, 'Bookings', 'info', 'Client noted a booking made elsewhere', p.display_name, null, null, null
    from public.client_external_bookings e left join public.providers p on p.id = e.provider_id

  -- EMAILS
  union all select b.confirmation_email_sent_at, 'Emails', 'good', 'Booking confirmation sent', b.provider_name_snapshot, null, b.booking_ref, null
    from public.bookings b where b.confirmation_email_sent_at is not null
  union all select b.confirmation_email_queued_at, 'Emails', 'bad', 'Booking confirmation not sent', b.provider_name_snapshot,
         'tried ' || coalesce(b.confirmation_email_attempts, 0) || ' times', b.booking_ref, null
    from public.bookings b where b.confirmation_email_error is not null and b.confirmation_email_sent_at is null
  union all select e.recorded_at, 'Emails', case e.outcome when 'sent' then 'good' when 'failed' then 'bad' else 'info' end,
         upper(left(replace(e.type, '_', ' '), 1)) || substr(replace(e.type, '_', ' '), 2) || ' email ' || e.outcome,
         b.provider_name_snapshot,
         -- Upstream error text can quote the address it was sent to: never show one.
         case when e.outcome <> 'sent' then regexp_replace(e.detail, '[^[:space:]<>"'']+@[^[:space:]<>"'']+', '[address]', 'g') end,
         b.booking_ref, null
    from public.notification_emails e left join public.bookings b on b.id = e.booking_id
  union all select i.emailed_at, 'Emails', 'good', 'Form emailed to client', b.provider_name_snapshot, i.title, b.booking_ref, null
    from public.booking_intake_forms i left join public.bookings b on b.id = i.booking_id where i.emailed_at is not null
  union all select ip.emailed_at, 'Emails', 'good', 'Info pack emailed to client', b.provider_name_snapshot, ip.title, b.booking_ref, null
    from public.booking_info_packs ip left join public.bookings b on b.id = ip.booking_id where ip.emailed_at is not null
  union all select u.link_only_live_email_sent_at, 'Emails', 'good', '"You''re live" email sent', u.business_name, null, null, null
    from public.users u where u.link_only_live_email_sent_at is not null
  union all select u.link_only_reminder_sent_at, 'Emails', 'info', 'Finish-your-page reminder sent', u.business_name, null, null, null
    from public.users u where u.link_only_reminder_sent_at is not null
  union all select s.notified_at, 'Emails', 'good', 'Support request emailed to you', s.business_name, '#' || s.ticket_number, null, null
    from public.support_requests s where s.notified_at is not null and s.notify_error is null
  union all select s.created_at, 'Emails', 'bad', 'Support request email failed', s.business_name, '#' || s.ticket_number, null, null
    from public.support_requests s where s.notify_error is not null

  -- PEOPLE
  union all select u.created_at, 'People', 'good', case when u.role::text = 'provider' then 'New provider account' else 'New client account' end,
         case when u.role::text = 'provider' then u.business_name end, null, null, null from public.users u where u.created_at > p_since
  union all select u.deletion_requested_at, 'People', 'warn', 'Asked to delete their account', null, null, null, null
    from public.users u where u.deletion_requested_at is not null
  union all select d.deleted_at, 'People', 'warn', 'Account deleted', null, null, null, null from public.account_deletion_log d
  union all select s.created_at, 'People', 'good', 'Joined the website waitlist', null, s.role::text, null, null from public.waitlist_signups s
  union all select f.created_at, 'People', 'info', 'Client followed another client', null, f.status, null, null from public.client_follows f
  union all select k.created_at, 'People', 'warn', 'Someone blocked a person', null, null, null, null from public.client_blocks k

  -- PROVIDERS
  union all select p.went_live_at, 'Providers', 'good', 'Went live', p.display_name, case when p.booking_mode = 'external' then 'link only' end, null, null
    from public.providers p where p.went_live_at is not null
  union all select c.created_at, 'Providers', 'info', 'Asked to claim a listing', c.listing_name, c.status::text, null, null from public.provider_claim_requests c
  union all select c.decided_at, 'Providers', case when c.status = 'approved' then 'good' else 'info' end, 'Listing claim ' || c.status, c.listing_name, null, null, null
    from public.provider_claim_requests c where c.decided_at is not null
  union all select p.full_member_since, 'Providers', 'good', 'Became a full member', p.display_name, null, null, null
    from public.providers p where p.full_member_since is not null
  union all select p.display_name_changed_at, 'Providers', 'info', 'Changed their business name', p.display_name, null, null, null
    from public.providers p where p.display_name_changed_at is not null
  union all select max(s.created_at), 'Providers', 'info', 'Services added', p.display_name, count(*) || case when count(*) = 1 then ' service' else ' services' end, null, null
    from public.services s join public.providers p on p.id = s.provider_id where s.created_at > p_since group by p.display_name, date_trunc('hour', s.created_at)
  union all select max(a.created_at), 'Providers', 'info', 'Add-ons added', p.display_name, count(*) || case when count(*) = 1 then ' add-on' else ' add-ons' end, null, null
    from public.provider_add_ons a join public.providers p on p.id = a.provider_id where a.created_at > p_since group by p.display_name, date_trunc('hour', a.created_at)
  union all select max(h.created_at), 'Providers', 'info', 'Service descriptions written', p.display_name, count(*) || case when count(*) = 1 then ' service' else ' services' end, null, null
    from public.service_description_history h join public.providers p on p.id = h.provider_id where h.created_at > p_since group by p.display_name, date_trunc('hour', h.created_at)
  union all select max(i.created_at), 'Providers', 'info', 'Portfolio photos added', p.display_name, count(*) || case when count(*) = 1 then ' photo' else ' photos' end, null, null
    from public.portfolio_items i join public.providers p on p.id = i.provider_id where i.created_at > p_since group by p.display_name, date_trunc('hour', i.created_at)
  union all select pr.created_at, 'Providers', 'good', 'Started a promotion', p.display_name, coalesce(pr.discount_text, pr.title), null, null
    from public.promotions pr join public.providers p on p.id = pr.provider_id
  union all select pr.notify_sent_at, 'Providers', 'good', 'Promotion sent to followers', p.display_name, coalesce(pr.discount_text, pr.title), null, null
    from public.promotions pr join public.providers p on p.id = pr.provider_id where pr.notify_sent_at is not null
  union all select sa.sent_at, 'Providers', 'good', 'Sent an announcement', p.display_name,
         'to ' || coalesce(cardinality(sa.recipient_ids), 0) || case when coalesce(cardinality(sa.recipient_ids), 0) = 1 then ' person' else ' people' end, null, null
    from public.scheduled_announcements sa join public.providers p on p.id = sa.provider_id where sa.sent_at is not null
  union all select sc.closed_at, 'Providers', 'warn', case when sc.auto_closed then 'Diary closed automatically' else 'Closed their diary' end, p.display_name,
         case when sc.reopens_on is not null then 'reopens ' || to_char(sc.reopens_on, 'Dy DD Mon') end, null, null
    from public.provider_schedule_closures sc join public.providers p on p.id = sc.provider_id
  union all select fb.filled_at, 'Providers', 'good', 'Fully booked', p.display_name, 'through ' || to_char(fb.through_date, 'Dy DD Mon'), null, null
    from public.provider_fully_booked_fills fb join public.providers p on p.id = fb.provider_id
  union all select pa.created_at, 'Providers', 'good', 'Earned an achievement', p.display_name, replace(pa.achievement_key, '_', ' '), null, null
    from public.provider_achievements pa join public.providers p on p.id = pa.provider_id
  union all select j.finished_at, 'Providers', case when j.status = 'failed' then 'bad' else 'info' end, 'Listing import ' || j.status, j.source_site,
         coalesce(j.created_count, 0) || ' added, ' || coalesce(j.skipped_dupes, 0) || ' already there, ' || coalesce(j.failed_count, 0) || ' failed', null, null
    from public.provider_scrape_jobs j where j.finished_at is not null

  -- ACTIVITY
  union all select m.created_at, 'Activity', 'info', case m.sender_type::text when 'provider' then 'Message to a client' else 'Message from a client' end, p.display_name, null, null, null
    from public.provider_messages m join public.provider_conversations c on c.id = m.conversation_id join public.providers p on p.id = c.provider_id where m.created_at > p_since
  union all select bm.created_at, 'Activity', 'info', case bm.sender_role when 'provider' then 'Booking chat: provider wrote' else 'Booking chat: client wrote' end, b.provider_name_snapshot, null, b.booking_ref, null
    from public.booking_messages bm left join public.bookings b on b.id = bm.booking_id
  union all select r.created_at, 'Activity', case when r.rating >= 4 then 'good' else 'warn' end, r.rating || '-star review', p.display_name, null, null, null
    from public.reviews r join public.providers p on p.id = r.provider_id
  union all select k.created_at, 'Activity', 'good', 'Provider saved', p.display_name, null, null, null from public.bookmarks k join public.providers p on p.id = k.provider_id
  union all select f.created_at, 'Activity', 'good', 'Provider followed', p.display_name, null, null, null from public.provider_follows f join public.providers p on p.id = f.provider_id
  union all select pr.created_at, 'Activity', 'good', 'Client recommended a provider', p.display_name, null, null, null
    from public.provider_recommendations pr join public.providers p on p.id = pr.provider_id
  union all select l.created_at, 'Activity', 'good', 'Loyalty stamp given', p.display_name, null, null, null
    from public.loyalty_stamps l join public.loyalty_memberships lm on lm.id = l.membership_id join public.providers p on p.id = lm.provider_id
  union all select lr.earned_at, 'Activity', 'good', 'Loyalty reward earned', p.display_name, replace(lr.reward_type, '_', ' '), null, null
    from public.loyalty_rewards lr join public.providers p on p.id = lr.provider_id
  union all select lr.given_in_person_at, 'Activity', 'good', 'Loyalty reward given', p.display_name, replace(lr.reward_type, '_', ' '), null, null
    from public.loyalty_rewards lr join public.providers p on p.id = lr.provider_id where lr.given_in_person_at is not null
  union all select max(pl.created_at), 'Activity', 'good', 'Points earned', null, sum(pl.delta) || ' points, ' || count(*) || case when count(*) = 1 then ' time' else ' times' end, null, null
    from public.client_points_ledger pl where pl.delta > 0 and pl.created_at > p_since group by date_trunc('hour', pl.created_at)
  union all select max(ci.added_at), 'Activity', 'good', 'Looks saved to collections', null, count(*) || case when count(*) = 1 then ' look' else ' looks' end, null, null
    from public.explore_collection_items ci where ci.added_at > p_since group by date_trunc('hour', ci.added_at)
  union all select max(mi.created_at), 'Activity', 'info', 'Added to "when you''re due"', null, count(*) || case when count(*) = 1 then ' item' else ' items' end, null, null
    from public.maintenance_items mi where mi.created_at > p_since group by date_trunc('hour', mi.created_at)
  union all select ep.created_at, 'Activity', 'info', 'Started planning an event', null, null, null, null from public.event_plans ep
  union all select bs.created_at, 'Activity', 'info', case bs.hat when 'provider' then 'Provider asked Becca' else 'Client asked Becca' end, null, null, null, null
    from public.becca_chat_sessions bs where bs.created_at > p_since
  union all select max(se.created_at), 'Activity', 'info', 'Searches', null, count(*) || case when count(*) = 1 then ' search' else ' searches' end, null, null
    from public.search_events se where se.created_at > p_since and length(trim(se.query)) >= 3 group by date_trunc('hour', se.created_at)
  union all select max(n.created_at), 'Activity', 'info', 'App alert: ' || replace(n.type::text, '_', ' '), max(p.display_name),
         case when count(*) > 1 then 'to ' || count(*) || ' people' end, null, null
    from public.notifications n left join public.providers p on p.id = n.provider_id
   where n.created_at > p_since
     and n.type::text not in ('new_message', 'review_received', 'address_released', 'booking_confirmed', 'booking_cancelled', 'payment_success', 'payment_refunded')
   group by n.type, date_trunc('minute', n.created_at)

  -- HELP
  union all select s.created_at, 'Help', 'warn', case when s.reported_kind is not null then 'Report: ' || s.reported_kind else 'Support request' end, s.business_name,
         s.category || ', ' || replace(s.status::text, '_', ' '), '#' || s.ticket_number, null from public.support_requests s
  union all select s.resolved_at, 'Help', 'good', 'Support request resolved', s.business_name, s.category, '#' || s.ticket_number, null
    from public.support_requests s where s.resolved_at is not null
  union all select x.created_at, 'Help', 'info', 'Becca didn''t understand a question', null, null, null, null from public.becca_misses x
  union all select a.created_at, 'Help', 'info', 'Admin: ' || replace(a.action, '_', ' '), null, null, null, null from public.admin_actions a
)
select ev.at, ev.area, ev.tone, ev.what, ev.who, ev.detail, ev.ref, ev.amount
  from ev
 where ev.at > p_since and ev.at <= now()
 order by ev.at desc
 limit greatest(1, least(coalesce(p_limit, 300), 1000));
$$;

COMMENT ON FUNCTION public.admin_live_events(timestamptz, integer) IS
  'The Live feed: every event since p_since, newest first. No client names, emails or message text. Server and admin_live() only.';

-- ── What needs the owner ────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.admin_live_needs()
RETURNS TABLE (ord integer, what text, n bigint, tone text)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  select * from (
    select 1, 'Payouts that failed', (select count(*) from public.provider_payouts where status = 'failed'), 'bad'
    union all select 2, 'Bank disputes open', (select count(*) from public.payment_disputes where closed_at is null), 'bad'
    union all select 3, 'Refund requests passed to you', (select count(*) from public.refund_requests where passed_to_cerviced_at is not null and resolved_at is null), 'bad'
    union all select 4, 'Refunds that didn''t go through', (select count(*) from public.unsent_refund_retries), 'bad'
    union all select 5, 'Held cards past their deadline', (select count(*) from public.request_card_holds where state not in ('captured', 'released') and action_deadline < now()), 'bad'
    union all select 6, 'Providers owing money back', (select count(*) from public.provider_shortfalls where settled_at is null), 'bad'
    union all select 7, 'Fees that failed to charge', (select count(*) from public.booking_fee_charges where status = 'failed'), 'bad'
    union all select 8, 'Booking confirmations not sent', (select count(*) from public.bookings where confirmation_email_error is not null and confirmation_email_sent_at is null and created_at > now() - interval '30 days'), 'bad'
    union all select 9, 'Other booking emails that failed, last 30 days', (select count(*) from public.notification_emails where outcome = 'failed' and recorded_at > now() - interval '30 days'), 'bad'
    union all select 10, 'Background jobs failed, last 24 hours', (select count(*) from cron.job_run_details where status = 'failed' and start_time > now() - interval '24 hours'), 'bad'
    union all select 11, 'Listing imports failed, last 7 days', (select count(*) from public.provider_scrape_jobs where status = 'failed' and created_at > now() - interval '7 days'), 'bad'
    union all select 12, 'Refund requests with the provider', (select count(*) from public.refund_requests where status in ('with_provider', 'under_review') and passed_to_cerviced_at is null), 'warn'
    union all select 13, 'Support requests open', (select count(*) from public.support_requests where status in ('open', 'in_progress')), 'warn'
    union all select 14, 'Listing claims waiting', (select count(*) from public.provider_claim_requests where status = 'pending'), 'warn'
    union all select 15, 'Accounts waiting to be deleted', (select count(*) from public.users where deletion_requested_at is not null), 'warn'
    union all select 16, 'No-shows the client disputes', (select count(*) from public.bookings where no_show_disputed_at is not null and no_show_counted_at is null), 'warn'
  ) q(ord, what, n, tone)
  order by 1;
$$;

-- ── Today against the last week ─────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.admin_live_today()
RETURNS TABLE (ord integer, metric text, unit text, today numeric, last_7 numeric, before_7 numeric)
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  with b as (select date_trunc('day', now() at time zone 'Europe/London') at time zone 'Europe/London' as t0),
  x(ord, metric, unit, at, v) as (
    select 1, 'Money paid in', 'gbp', coalesce(finalised_at, created_at), amount_due::numeric from public.checkout_batches where status = 'finalised'
    union all select 2, 'New bookings', 'n', created_at, 1 from public.bookings
    union all select 3, 'Cancelled', 'n', cancelled_at, 1 from public.bookings where cancelled_at is not null
    union all select 4, 'New accounts', 'n', created_at, 1 from public.users
    union all select 5, 'Booking emails sent', 'n', confirmation_email_sent_at, 1 from public.bookings where confirmation_email_sent_at is not null
    union all select 5, 'Booking emails sent', 'n', recorded_at, 1 from public.notification_emails where outcome = 'sent'
    union all select 6, 'Messages', 'n', created_at, 1 from public.provider_messages
    union all select 6, 'Messages', 'n', created_at, 1 from public.booking_messages
    union all select 7, 'Provider page views', 'n', created_at, 1 from public.user_interactions where type::text = 'view'
    union all select 8, 'Searches', 'n', created_at, 1 from public.search_events where length(trim(query)) >= 3
    union all select 9, 'Becca chats', 'n', created_at, 1 from public.becca_chat_sessions
  )
  select x.ord, x.metric, x.unit,
         coalesce(sum(x.v) filter (where x.at >= b.t0), 0),
         coalesce(sum(x.v) filter (where x.at >= now() - interval '7 days'), 0),
         coalesce(sum(x.v) filter (where x.at >= now() - interval '14 days' and x.at < now() - interval '7 days'), 0)
    from x, b
   group by x.ord, x.metric, x.unit
   order by x.ord;
$$;

-- The three readers belong to the server: no client or provider runs them.
REVOKE ALL ON FUNCTION public.admin_live_events(timestamptz, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_live_needs() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.admin_live_today() FROM PUBLIC, anon, authenticated;

-- ── The app's door: admins only ─────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.admin_live(p_days integer DEFAULT 7, p_limit integer DEFAULT 300)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_days integer := greatest(1, least(coalesce(p_days, 7), 30));
BEGIN
  IF NOT public.is_cerviced_admin() THEN
    RAISE EXCEPTION 'Only CERVICED admins can see this.';
  END IF;

  RETURN jsonb_build_object(
    'generated_at', now(),
    'needs', coalesce((SELECT jsonb_agg(to_jsonb(n) ORDER BY n.ord) FROM public.admin_live_needs() n WHERE n.n > 0), '[]'::jsonb),
    'today', coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY t.ord) FROM public.admin_live_today() t), '[]'::jsonb),
    'events', coalesce((SELECT jsonb_agg(to_jsonb(e) ORDER BY e.at DESC)
                          FROM public.admin_live_events(now() - make_interval(days => v_days), p_limit) e), '[]'::jsonb)
  );
END;
$$;

COMMENT ON FUNCTION public.admin_live(integer, integer) IS
  'Admin → Live in the app: what needs the owner, today''s numbers and the feed for the last p_days (1–30). Admins only.';

REVOKE ALL ON FUNCTION public.admin_live(integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_live(integer, integer) TO authenticated;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261220190000', 'admin_live_feed')
ON CONFLICT (version) DO NOTHING;

COMMIT;
