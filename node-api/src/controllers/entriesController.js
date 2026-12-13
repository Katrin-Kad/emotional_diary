const db = require('../db');
const emotions = require('../db/emotions');
const { ENTRY_DAY } = require('../db/localDay');
const { CONFIDENCE_THRESHOLD } = require('../config/diary');
const help = require('../config/help.ru.json');
const nlpService = require('../services/nlpService');
const { hasDirectRisk } = require('../services/entryAlarm');
const { assignAdvice, ENTRY_ADVICE } = require('../services/adviceService');
const { recordResponse } = require('../services/responseLog');

const CONFIRMATIONS = ['yes', 'own', 'later'];

function parseEntryId(id) {
  const number = Number(id);
  return /^[1-9]\d*$/.test(id) && number <= 2_147_483_647 ? number : null;
}

function sendEntryPrompt(res, entry) {
  const { id, text, guess, confidence, top3 } = entry;
  const alarm = hasDirectRisk(text);
  return res.status(201).json({
    id,
    guess,
    confidence,
    top3,
    alarm,
    ...(alarm ? { help } : {}),
    needsChoice: !guess || (confidence !== null && confidence < CONFIDENCE_THRESHOLD),
  });
}

async function findGuestImport(userId, draftId) {
  const { rows: [entry] } = await db.query(
    'SELECT id, text, emotion_nlp AS guess, confidence, scores FROM entries WHERE user_id = $1 AND guest_draft_id = $2',
    [userId, draftId],
  );
  return entry;
}

function replayGuestImport(res, entry, text) {
  if (entry.text !== text) return res.status(409).json({ error: 'Draft already created' });
  const top3 = Object.entries(entry.scores ?? {})
    .sort(([, first], [, second]) => second - first)
    .slice(0, 3)
    .map(([emotion, score]) => ({ emotion, score }));
  return sendEntryPrompt(res, { ...entry, top3 });
}

exports.createEntry = async (req, res) => {
  const { text, tag = null, tags, guestDraftId } = req.body;
  if (tags !== undefined || (tag !== null && (typeof tag !== 'string' || !tag.trim()))) {
    return res.status(400).json({ error: 'Use a single tag' });
  }
  if (guestDraftId !== undefined && (typeof guestDraftId !== 'string'
    || !/^[a-f0-9]{32}$/i.test(guestDraftId) || tag !== null)) {
    return res.status(400).json({ error: 'Invalid guest draft' });
  }

  try {
    if (guestDraftId) {
      const existing = await findGuestImport(req.user.id, guestDraftId);
      if (existing) return replayGuestImport(res, existing, text);
    }

    const analysis = await nlpService.analyzeEmotion(text).catch(() => null);
    const guess = (await emotions).find(({ name }) => name === analysis?.emotion)?.name ?? null;
    const confidence = guess && Number.isFinite(analysis.score) && analysis.score >= 0 && analysis.score <= 1
      ? analysis.score
      : null;
    const scores = guess ? analysis.scores ?? null : null;
    const top3 = guess ? analysis.top3 ?? [] : [];

    const { rows: [entry] } = await db.query(
      `WITH selected_tag AS (
         SELECT id FROM tags WHERE name = $6
       ), new_entry AS (
         INSERT INTO entries (user_id, text, emotion_nlp, confidence, scores, status, guest_draft_id)
         SELECT $1, $2, $3, $4, $5, 'pending', $7
         WHERE $6::text IS NULL OR EXISTS (SELECT 1 FROM selected_tag)
         ON CONFLICT (user_id, guest_draft_id) DO NOTHING
         RETURNING id
       ), linked_tag AS (
         INSERT INTO entry_tags (entry_id, tag_id)
         SELECT new_entry.id, selected_tag.id FROM new_entry CROSS JOIN selected_tag
       )
       SELECT id FROM new_entry`,
      [req.user.id, text, guess, confidence, scores, tag, guestDraftId ?? null]
    );
    if (entry) return sendEntryPrompt(res, { id: entry.id, text, guess, confidence, top3 });

    // A competing import committed while the NLP request was running.
    if (guestDraftId) {
      const existing = await findGuestImport(req.user.id, guestDraftId);
      if (existing) return replayGuestImport(res, existing, text);
    }
    return res.status(400).json({ error: 'Unknown tag' });
  } catch {
    console.error('Failed to create diary entry');
    return res.status(500).json({ error: 'Server error' });
  }
};

exports.confirmEntry = async (req, res) => {
  const entryId = parseEntryId(req.params.id);
  if (!entryId) return res.status(400).json({ error: 'Invalid entry id' });

  const { emotion, confirm, careShown = false } = req.body ?? {};
  try {
    const definitions = await emotions;
    if (!CONFIRMATIONS.includes(confirm) || typeof careShown !== 'boolean'
      || (confirm === 'own' && emotion == null)
      || (emotion != null && !definitions.some(({ name }) => name === emotion))) {
      return res.status(400).json({ error: 'Invalid emotion or confirmation' });
    }

    const dbClient = await db.connect();
    let finalEmotion;
    let advice = null;
    let reactionEnabled = true;
    try {
      await dbClient.query('BEGIN');
      const { rows: [entry] } = await dbClient.query(
        `SELECT e.status, e.confirm, e.emotion_nlp, e.emotion_final, CASE WHEN $3::boolean THEN e.text END AS care_text,
                u.settings->>'response_mode' AS response_mode,
                (SELECT t.name FROM entry_tags et JOIN tags t ON t.id = et.tag_id
                 WHERE et.entry_id = e.id ORDER BY t.id LIMIT 1) AS tag
         FROM entries e JOIN users u ON u.id = e.user_id WHERE e.id = $1 AND e.user_id = $2 FOR UPDATE OF e`,
        [entryId, req.user.id, careShown]
      );
      if (!entry) {
        await dbClient.query('ROLLBACK');
        return res.status(404).json({ error: 'Entry not found' });
      }

      if (confirm === 'yes' && (!entry.emotion_nlp || (emotion != null && emotion !== entry.emotion_nlp))) {
        await dbClient.query('ROLLBACK');
        return res.status(400).json({ error: 'Confirmation must match the NLP guess' });
      }

      if (confirm === 'own') finalEmotion = emotion;
      if (confirm === 'yes') finalEmotion = entry.emotion_nlp;
      if (confirm === 'later') finalEmotion = entry.emotion_final ?? entry.emotion_nlp;

      if (entry.status !== 'done' || entry.emotion_final !== finalEmotion || entry.confirm !== confirm) {
        if (entry.status === 'done') {
          await dbClient.query(
            `INSERT INTO entry_emotion_refinements (entry_id, previous_emotion, emotion, previous_confirm, confirm)
             VALUES ($1, $2, $3, $4, $5)`,
            [entryId, entry.emotion_final, finalEmotion, entry.confirm, confirm]
          );
        }
        await dbClient.query(
          `UPDATE entries SET emotion_final = $3, confirm = $4, status = 'done',
                 confirmed_at = COALESCE(confirmed_at, CURRENT_TIMESTAMP)
           WHERE id = $1 AND user_id = $2`,
          [entryId, req.user.id, finalEmotion, confirm]
        );
      }
      reactionEnabled = entry.response_mode !== 'off';
      if (reactionEnabled && confirm !== 'later') {
        advice = await assignAdvice(dbClient, { userId: req.user.id, entryId, emotion: finalEmotion, tag: entry.tag });
      }
      await recordResponse(dbClient, {
        entryId, emotion: finalEmotion, confirm, tag: entry.tag, advice,
        mode: entry.response_mode ?? 'full',
        careShown: careShown && hasDirectRisk(entry.care_text),
      });
      await dbClient.query('COMMIT');
    } catch (error) {
      await dbClient.query('ROLLBACK');
      throw error;
    } finally {
      dbClient.release();
    }

    const reaction = !reactionEnabled || confirm === 'later' ? null : definitions.find(({ name }) => name === finalEmotion);
    res.json({ empathy: reaction?.empathy ?? null, placeholder: reaction?.placeholder ?? null, advice });
  } catch {
    console.error('Failed to confirm diary entry');
    res.status(500).json({ error: 'Server error' });
  }
};

exports.saveMood = async (req, res) => {
  const entryId = parseEntryId(req.params.id);
  const { value } = req.body ?? {};
  if (!entryId || ![-1, 0, 1, null].includes(value)) {
    return res.status(400).json({ error: 'Invalid mood or entry id' });
  }
  try {
    const { rows: [mood] } = await db.query(
      `UPDATE response_log log SET mood_after = $3
       FROM entries e
       WHERE log.entry_id = e.id AND e.id = $1 AND e.user_id = $2
         AND log.confirm IN ('yes', 'own')
       RETURNING mood_after AS value`,
      [entryId, req.user.id, value]
    );
    if (!mood) return res.status(404).json({ error: 'Response not found' });
    res.json(mood);
  } catch {
    console.error('Failed to save diary mood');
    res.status(500).json({ error: 'Server error' });
  }
};

exports.saveGoodEntry = async (req, res) => {
  const entryId = parseEntryId(req.params.id);
  if (!entryId) return res.status(400).json({ error: 'Invalid entry id' });

  try {
    const result = await db.query(
      `UPDATE entries SET saved_good = true, saved_good_at = COALESCE(saved_good_at, clock_timestamp())
       WHERE id = $1 AND user_id = $2 AND status = 'done' RETURNING id`,
      [entryId, req.user.id]
    );
    if (!result.rowCount) return res.status(404).json({ error: 'Entry not found' });
    res.json({ savedGood: true });
  } catch {
    console.error('Failed to save good diary entry');
    res.status(500).json({ error: 'Server error' });
  }
};

exports.getGoodEntries = async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  try {
    const { rows: [summary] } = await db.query(
      `SELECT COUNT(*)::integer AS count,
              (SELECT text FROM entries WHERE user_id = $1 AND saved_good
               ORDER BY saved_good_at DESC, id DESC LIMIT 1) AS quote
       FROM entries WHERE user_id = $1 AND saved_good`,
      [req.user.id]
    );
    res.json(summary);
  } catch {
    console.error('Failed to load good diary entries');
    res.status(500).json({ error: 'Server error' });
  }
};

exports.getGoodMemory = async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  const entryId = parseEntryId(req.params.id);
  if (!entryId) return res.status(400).json({ error: 'Invalid entry id' });

  try {
    const { rows: [memory] } = await db.query(
      `SELECT (SELECT text FROM entries WHERE user_id = $2 AND saved_good
               ORDER BY random() LIMIT 1) AS quote
       FROM entries e
       JOIN advice_shown a ON a.entry_id = e.id AND a.user_id = e.user_id AND a.emotion = e.emotion_final
       WHERE e.id = $1 AND e.user_id = $2 AND e.confirm IN ('yes', 'own')
         AND e.emotion_final IN ('грусть', 'страх', 'гнев') AND a.rating IS NOT NULL`,
      [entryId, req.user.id]
    );
    if (!memory) return res.status(404).json({ error: 'Rated advice not found' });
    res.json(memory);
  } catch {
    console.error('Failed to load a good diary memory');
    res.status(500).json({ error: 'Server error' });
  }
};

exports.getEntries = async (req, res) => {
  const userId = req.user.id;
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 10));
  const offset = (page - 1) * limit;
  const { date, withEmotion } = req.query;
  const emotionFilter = withEmotion === 'true' ? ' AND e.emotion_final IS NOT NULL' : '';

  try {
    const params = date ? [userId, date] : [userId];
    const { rows: [summary] } = await db.query(
      `SELECT u.timezone, COUNT(e.id) AS count
       FROM users u
       LEFT JOIN entries e ON e.user_id = u.id AND e.status = 'done'${emotionFilter}${date ? ` AND ${ENTRY_DAY} = $2` : ''}
       WHERE u.id = $1
       GROUP BY u.id`,
      params
    );
    const total = Number(summary?.count ?? 0);

    let query = `
      SELECT e.id, e.text, e.emotion_final AS emotion, COALESCE(e.confidence, e.emotion_score) AS score,
             e.confirm, e.recommendation, e.created_at, e.saved_good, ${ENTRY_ADVICE},
             COALESCE(array_agg(t.name) FILTER (WHERE t.name IS NOT NULL), '{}') AS tags
      FROM entries e
      JOIN users u ON u.id = e.user_id
      LEFT JOIN entry_tags et ON et.entry_id = e.id
      LEFT JOIN tags t ON t.id = et.tag_id
      WHERE e.user_id = $1 AND e.status = 'done'${emotionFilter}`;
    if (date) {
      query += ` AND ${ENTRY_DAY} = $2`;
    }
    params.push(limit, offset);
    query += ` GROUP BY e.id ORDER BY e.created_at DESC, e.id DESC LIMIT $${params.length - 1} OFFSET $${params.length}`;

    const result = await db.query(query, params);

    res.json({
      timezone: summary?.timezone ?? 'Europe/Moscow',
      data: result.rows.map((r) => ({
        id: r.id,
        text: r.text,
        emotion: r.emotion,
        score: r.score,
        confirm: r.confirm,
        recommendation: r.recommendation,
        advice: r.advice,
        savedGood: r.saved_good,
        tags: r.tags,
        createdAt: r.created_at,
      })),
      pagination: { page, limit, total },
    });
  } catch {
    console.error('Failed to list diary entries');
    res.status(500).json({ error: 'Server error' });
  }
};

exports.getEntry = async (req, res) => {
  const userId = req.user.id;
  const entryId = parseEntryId(req.params.id);
  if (!entryId) return res.status(400).json({ error: 'Invalid entry id' });

  try {
    const result = await db.query(
      `SELECT e.id, e.text, e.emotion_final AS emotion, COALESCE(e.confidence, e.emotion_score) AS score,
              e.status, e.confirm, e.recommendation, e.created_at, e.saved_good, ${ENTRY_ADVICE},
              COALESCE(array_agg(t.name) FILTER (WHERE t.name IS NOT NULL), '{}') AS tags
       FROM entries e
       LEFT JOIN entry_tags et ON et.entry_id = e.id
       LEFT JOIN tags t ON t.id = et.tag_id
       WHERE e.id = $1 AND e.user_id = $2
       GROUP BY e.id`,
      [entryId, userId]
    );

    if (!result.rows.length) return res.status(404).json({ error: 'Entry not found' });

    const r = result.rows[0];
    res.json({
      id: r.id,
      text: r.text,
      emotion: r.emotion,
      score: r.score,
      status: r.status,
      confirm: r.confirm,
      recommendation: r.recommendation,
      advice: r.advice,
      savedGood: r.saved_good,
      tags: r.tags,
      createdAt: r.created_at,
    });
  } catch {
    console.error('Failed to load diary entry');
    res.status(500).json({ error: 'Server error' });
  }
};

exports.deleteEntry = async (req, res) => {
  const userId = req.user.id;
  const entryId = parseEntryId(req.params.id);
  if (!entryId) return res.status(400).json({ error: 'Invalid entry id' });

  try {
    const result = await db.query(
      'DELETE FROM entries WHERE id = $1 AND user_id = $2 RETURNING id',
      [entryId, userId]
    );
    if (!result.rows.length) return res.status(404).json({ error: 'Entry not found' });
    res.json({ message: 'Deleted' });
  } catch {
    console.error('Failed to delete diary entry');
    res.status(500).json({ error: 'Server error' });
  }
};
