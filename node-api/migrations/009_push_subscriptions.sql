CREATE TABLE push_subscriptions (
  endpoint TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  delivery_time TIME(0) NOT NULL,
  last_sent_on DATE,
  version UUID NOT NULL DEFAULT gen_random_uuid()
);

CREATE INDEX push_subscriptions_user_idx ON push_subscriptions (user_id);
