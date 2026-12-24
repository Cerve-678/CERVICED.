-- Optional General answers: "Your appointment, your way".
-- What they'd like on (multi), their drink (multi), a favourite snack (multi)
-- and whether they like to chat (one). Picked from fixed tiles; no free text.
-- The existing users-row RLS governs client access; providers don't read these
-- yet. Showing them on the provider's booking card is a separate change.
BEGIN;

ALTER TABLE public.users
  ADD COLUMN appointment_listening text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN appointment_drink     text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN appointment_snack     text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN appointment_chat      text;

ALTER TABLE public.users
  ADD CONSTRAINT users_appointment_listening_size CHECK (cardinality(appointment_listening) <= 12),
  ADD CONSTRAINT users_appointment_drink_size     CHECK (cardinality(appointment_drink) <= 12),
  ADD CONSTRAINT users_appointment_snack_size     CHECK (cardinality(appointment_snack) <= 12),
  ADD CONSTRAINT users_appointment_chat_length    CHECK (appointment_chat IS NULL OR char_length(appointment_chat) <= 40);

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261224150000', 'beauty_profile_appointment_way')
ON CONFLICT DO NOTHING;

COMMIT;
