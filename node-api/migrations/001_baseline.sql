CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  name VARCHAR(255),
  gender VARCHAR(50),
  ab_variant VARCHAR(1) NOT NULL DEFAULT 'a',
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS entries (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  text TEXT NOT NULL,
  emotion VARCHAR(50),
  emotion_score FLOAT,
  recommendation TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS tags (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) UNIQUE NOT NULL
);

CREATE TABLE IF NOT EXISTS entry_tags (
  entry_id INTEGER REFERENCES entries(id) ON DELETE CASCADE,
  tag_id INTEGER REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (entry_id, tag_id)
);

INSERT INTO tags (name)
SELECT initial_tags.name
FROM (VALUES
  ('учёба'), ('работа'), ('отношения'), ('здоровье'), ('друзья'), ('семья'), ('отдых')
) AS initial_tags(name)
WHERE NOT EXISTS (SELECT 1 FROM tags WHERE tags.name = initial_tags.name)
ON CONFLICT (name) DO NOTHING;
