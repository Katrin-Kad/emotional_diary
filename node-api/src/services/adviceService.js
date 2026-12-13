const driver = require('../db/neo4j');

async function loadCandidates(emotion, tag) {
  const session = driver.session();
  try {
    const { records } = await session.run(
      `MATCH (a:Advice)-[:FOR_EMOTION]->(:Emotion {name: $emotion})
       WHERE a.enabled = true
       OPTIONAL MATCH (a)-[:FOR_TAG]->(t:Tag)
       WITH a, t WHERE t IS NULL OR t.name = $tag
       RETURN a.id AS id, a.text AS text, t.name AS tag`,
      { emotion, tag },
      { timeout: 1500 }
    );
    const options = records.map((record) => ({ id: record.get('id'), text: record.get('text'), tag: record.get('tag') }));
    const paired = options.filter((option) => option.tag !== null);
    return paired.length ? paired : options;
  } finally {
    await session.close();
  }
}

async function previewAdvice(emotion) {
  const candidates = await loadCandidates(emotion, null).catch(() => []);
  return candidates.reduce((choice, candidate) =>
    choice === null || candidate.id < choice.id ? candidate : choice, null)?.text ?? null;
}

async function assignAdvice(client, { userId, entryId, emotion, tag }) {
  const values = [userId, entryId, emotion];
  const { rows: [existing] } = await client.query(
    `SELECT advice_id AS id, advice_text AS text, opened, rating
     FROM advice_shown WHERE user_id = $1 AND entry_id = $2 AND emotion = $3`, values
  );
  if (existing) return existing;

  const candidates = await loadCandidates(emotion, tag).catch(() => {
    console.error('Failed to load advice from graph');
    return [];
  });
  if (!candidates.length) return null;

  // Serialize selections for one account so simultaneous confirmations share the same history.
  await client.query('SELECT id FROM users WHERE id = $1 FOR NO KEY UPDATE', [userId]);
  const { rows: [advice] } = await client.query(
    `WITH candidates AS (
       SELECT candidate.id, candidate.text, latest.id AS last_id, latest.cycle, feedback.rating
       FROM jsonb_to_recordset($4::jsonb) AS candidate(id TEXT, text TEXT)
       LEFT JOIN LATERAL (
         SELECT shown.id, shown.cycle FROM advice_shown shown
         WHERE shown.user_id = $1 AND shown.advice_id = candidate.id
         ORDER BY shown.id DESC LIMIT 1
       ) latest ON true
       LEFT JOIN LATERAL (
         SELECT shown.rating FROM advice_shown shown
         WHERE shown.user_id = $1 AND shown.advice_id = candidate.id AND shown.rating IS NOT NULL
         ORDER BY shown.rated_at DESC, shown.id DESC LIMIT 1
       ) feedback ON true
     ), active AS (
       SELECT COALESCE(MAX(cycle), 1) AS cycle FROM candidates
     ), next AS (
       SELECT active.cycle + CASE WHEN EXISTS (
         SELECT 1 FROM candidates WHERE COALESCE(cycle, 0) < active.cycle
       ) THEN 0 ELSE 1 END AS cycle
       FROM active
     )
     INSERT INTO advice_shown (user_id, entry_id, emotion, advice_id, advice_text, cycle)
     SELECT $1, $2, $3, candidate.id, candidate.text, next.cycle
     FROM candidates candidate CROSS JOIN next
     WHERE COALESCE(candidate.cycle, 0) < next.cycle
     ORDER BY (candidate.last_id IS NOT NULL), COALESCE(candidate.rating = 'down', false), candidate.last_id, candidate.id
     LIMIT 1
     RETURNING advice_id AS id, advice_text AS text, opened, rating`,
    [...values, JSON.stringify(candidates)]
  );
  return advice;
}

const ENTRY_ADVICE = `(
  SELECT json_build_object('id', a.advice_id, 'text', a.advice_text, 'opened', a.opened, 'rating', a.rating)
  FROM advice_shown a
  WHERE a.entry_id = e.id AND a.user_id = e.user_id AND a.emotion = e.emotion_final
    AND e.confirm IN ('yes', 'own')
) AS advice`;

module.exports = { assignAdvice, ENTRY_ADVICE, previewAdvice };
