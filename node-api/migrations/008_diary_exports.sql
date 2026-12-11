CREATE TABLE diary_exports (
  id UUID PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  period TEXT NOT NULL CHECK (period IN ('quarter', 'all')),
  format TEXT NOT NULL CHECK (format IN ('pdf', 'csv')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'ready', 'failed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '24 hours',
  lease_until TIMESTAMPTZ,
  attempts INTEGER NOT NULL DEFAULT 0,
  file BYTEA,
  CHECK ((status = 'ready') = (file IS NOT NULL))
);

CREATE INDEX diary_exports_user_idx ON diary_exports (user_id, created_at DESC);
CREATE INDEX diary_exports_expiration_idx ON diary_exports (expires_at);
CREATE INDEX diary_exports_queue_idx ON diary_exports (created_at) WHERE status IN ('pending', 'running');
