UPDATE users SET name = NULL WHERE name IS NOT NULL;

ALTER TABLE users
  DROP COLUMN name,
  ADD COLUMN settings jsonb NOT NULL DEFAULT '{"response_mode":"full","reminders":{"enabled":false}}'::jsonb;
