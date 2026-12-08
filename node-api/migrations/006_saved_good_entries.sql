ALTER TABLE entries
  ADD COLUMN saved_good BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN saved_good_at TIMESTAMPTZ,
  ADD CONSTRAINT entries_saved_good_timestamp CHECK (saved_good = (saved_good_at IS NOT NULL));

CREATE INDEX entries_good_by_owner_idx ON entries (user_id, saved_good_at DESC, id DESC)
  WHERE saved_good;
