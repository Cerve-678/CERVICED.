-- The website's contact form (www.cerviced.co/contact) files into the same
-- support_requests table as the in-app "Report a Problem" form.
--
-- Until now the site's "Contact us" links were mailto: links, so a message
-- from the website left no record and had no ticket number. The
-- send-website-contact edge function now writes a row here first and emails
-- support@cerviced.co second, the same "the row is the record" rule
-- send-support-request follows.
--
-- A website visitor has no account, so:
--   * user_id becomes nullable. An app report still has to carry one (the
--     check below), so nothing about in-app reports changes;
--   * source says where a request came from ('app' or 'website');
--   * sender_name is the name the visitor typed. reporter_email (already a
--     column) holds the address they typed, and is where support replies;
--   * sender_key is a salted SHA-256 of the visitor's IP address, used only to
--     rate-limit the public form. The raw IP is never stored.
--
-- Writes stay service-role only: there is still no INSERT/UPDATE/DELETE
-- policy, and the existing select policy (user_id = auth.uid()) can never
-- match a row with no user_id, so website messages are readable only from
-- the dashboard.

BEGIN;

ALTER TABLE public.support_requests
  ALTER COLUMN user_id DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'app',
  ADD COLUMN IF NOT EXISTS sender_name text,
  ADD COLUMN IF NOT EXISTS sender_key text;

ALTER TABLE public.support_requests
  DROP CONSTRAINT IF EXISTS support_requests_source_check,
  ADD CONSTRAINT support_requests_source_check
    CHECK (source IN ('app', 'website')),
  DROP CONSTRAINT IF EXISTS support_requests_sender_check,
  ADD CONSTRAINT support_requests_sender_check
    CHECK (
      (source = 'app' AND user_id IS NOT NULL)
      OR (source = 'website' AND reporter_email IS NOT NULL
          AND char_length(reporter_email) BETWEEN 3 AND 254)
    ),
  DROP CONSTRAINT IF EXISTS support_requests_sender_name_length,
  ADD CONSTRAINT support_requests_sender_name_length
    CHECK (sender_name IS NULL OR char_length(sender_name) BETWEEN 1 AND 120);

-- The function's rate-limit counts: per sender, per email, and overall, over
-- the last hour of website messages.
CREATE INDEX IF NOT EXISTS support_requests_website_recent_idx
  ON public.support_requests (created_at)
  WHERE source = 'website';

COMMIT;
