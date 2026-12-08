CREATE TABLE advice_shown (
  id BIGSERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  advice_id TEXT NOT NULL,
  entry_id INTEGER NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
  emotion VARCHAR(50) NOT NULL,
  advice_text TEXT NOT NULL,
  cycle INTEGER NOT NULL CHECK (cycle >= 1),
  shown_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  opened BOOLEAN NOT NULL DEFAULT false,
  rating TEXT CHECK (rating IN ('up', 'down')),
  rated_at TIMESTAMPTZ,
  CHECK ((rating IS NULL) = (rated_at IS NULL)),
  UNIQUE (entry_id, emotion)
);

CREATE INDEX advice_shown_user_advice_idx ON advice_shown (user_id, advice_id, id DESC);
CREATE INDEX advice_shown_rating_idx ON advice_shown (user_id, advice_id, rated_at DESC, id DESC)
  WHERE rating IS NOT NULL;
