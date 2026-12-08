CREATE TABLE response_log (
  entry_id INTEGER PRIMARY KEY REFERENCES entries(id) ON DELETE CASCADE,
  participant_id UUID,
  created_at TIMESTAMPTZ NOT NULL,
  study_day INTEGER,
  emotion_nlp VARCHAR(50),
  confidence DOUBLE PRECISION CHECK (confidence BETWEEN 0 AND 1),
  emotion_final VARCHAR(50),
  confirm TEXT NOT NULL CHECK (confirm IN ('yes', 'own', 'later')),
  tag VARCHAR(100),
  available BOOLEAN,
  arm_visual SMALLINT CHECK (arm_visual IN (0, 1)),
  p_visual DOUBLE PRECISION CHECK (p_visual BETWEEN 0 AND 1),
  arm_advice SMALLINT CHECK (arm_advice IN (0, 1)),
  p_advice DOUBLE PRECISION CHECK (p_advice BETWEEN 0 AND 1),
  advice_id TEXT,
  advice_opened BOOLEAN,
  advice_rating TEXT CHECK (advice_rating IN ('up', 'down')),
  mood_after SMALLINT CHECK (mood_after IN (-1, 0, 1)),
  returned_24h BOOLEAN,
  care_shown BOOLEAN,
  pattern_shown BOOLEAN,
  settings_mode TEXT CHECK (settings_mode IN ('full', 'calm', 'off'))
);

CREATE INDEX entries_user_created_at_idx ON entries (user_id, created_at);
CREATE INDEX response_log_pending_return_idx ON response_log (entry_id) WHERE returned_24h IS NULL;
