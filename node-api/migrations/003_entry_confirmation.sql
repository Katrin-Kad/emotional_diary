ALTER TABLE entries
  ADD COLUMN emotion_nlp VARCHAR(50),
  ADD COLUMN confidence DOUBLE PRECISION CHECK (confidence BETWEEN 0 AND 1),
  ADD COLUMN scores JSONB,
  ADD COLUMN emotion_final VARCHAR(50),
  ADD COLUMN confirm TEXT CHECK (confirm IN ('yes', 'own', 'later')),
  ADD COLUMN status TEXT NOT NULL DEFAULT 'done' CHECK (status IN ('pending', 'done')),
  ADD COLUMN confirmed_at TIMESTAMPTZ;

UPDATE entries SET emotion_final = emotion;

ALTER TABLE entries ALTER COLUMN status SET DEFAULT 'pending';

CREATE TABLE entry_emotion_refinements (
  id SERIAL PRIMARY KEY,
  entry_id INTEGER NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
  previous_emotion VARCHAR(50),
  emotion VARCHAR(50),
  previous_confirm TEXT CHECK (previous_confirm IN ('yes', 'own', 'later')),
  confirm TEXT NOT NULL CHECK (confirm IN ('yes', 'own', 'later')),
  refined_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX entry_emotion_refinements_entry_id_idx ON entry_emotion_refinements (entry_id);
