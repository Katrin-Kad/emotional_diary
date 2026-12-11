async function recordResponse(client, { entryId, emotion, confirm, tag, advice, mode = 'full', careShown = false }) {
  await client.query(
    `INSERT INTO response_log (
       entry_id, created_at, emotion_nlp, confidence, emotion_final, confirm, tag,
       advice_id, advice_opened, advice_rating, settings_mode, care_shown
     )
     SELECT id, COALESCE(created_at, CURRENT_TIMESTAMP), emotion_nlp, confidence, $2, $3, $4, $5, $6, $7, $8, $9
     FROM entries WHERE id = $1
     ON CONFLICT (entry_id) DO NOTHING`,
    [entryId, emotion, confirm, tag, advice?.id ?? null, advice?.opened ?? null, advice?.rating ?? null, mode, careShown]
  );
}

async function settleReturns(db, asOf = new Date()) {
  const { rowCount } = await db.query(
    `UPDATE response_log log
     SET returned_24h = EXISTS (
       SELECT 1 FROM entries later
       WHERE later.user_id = original.user_id
         AND later.id <> original.id
         AND later.created_at > original.confirmed_at
         AND later.created_at <= original.confirmed_at + INTERVAL '24 hours'
     )
     FROM entries original
     WHERE original.id = log.entry_id AND log.returned_24h IS NULL
       AND original.confirmed_at + INTERVAL '24 hours' <= $1::timestamptz`,
    [asOf]
  );
  return rowCount;
}

module.exports = { recordResponse, settleReturns };
