const db = require('../db');
const { ENTRY_DAY } = require('../db/localDay');
const nlpService = require('../services/nlpService');
const knowledgeBase = require('../services/knowledgeBase');

exports.createEntry = async (req, res) => {
  const { text, tags = [] } = req.body;
  const userId = req.user.id;

  try {
    const { emotion, score } = await nlpService.analyzeEmotion(text);

    const primaryTag = tags[0] || null;
    const { recommendation } = await knowledgeBase.getRecommendation(emotion, primaryTag);

    const entryResult = await db.query(
      'INSERT INTO entries (user_id, text, emotion, emotion_score, recommendation) VALUES ($1, $2, $3, $4, $5) RETURNING id',
      [userId, text, emotion, score, recommendation]
    );
    const entryId = entryResult.rows[0].id;

    if (tags.length) {
      const tagRows = await db.query('SELECT id, name FROM tags WHERE name = ANY($1)', [tags]);
      for (const tag of tagRows.rows) {
        await db.query(
          'INSERT INTO entry_tags (entry_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [entryId, tag.id]
        );
      }
    }

    res.json({ entryId, emotion, score, recommendation });
  } catch {
    console.error('Failed to create diary entry');
    res.status(500).json({ error: 'Server error' });
  }
};

exports.getEntries = async (req, res) => {
  const userId = req.user.id;
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 10));
  const offset = (page - 1) * limit;
  const { date } = req.query;

  try {
    const params = date ? [userId, date] : [userId];
    const { rows: [summary] } = await db.query(
      `SELECT u.timezone, COUNT(e.id) AS count
       FROM users u
       LEFT JOIN entries e ON e.user_id = u.id${date ? ` AND ${ENTRY_DAY} = $2` : ''}
       WHERE u.id = $1
       GROUP BY u.id`,
      params
    );
    const total = Number(summary?.count ?? 0);

    let query = `
      SELECT e.id, e.text, e.emotion, e.emotion_score, e.recommendation, e.created_at,
             COALESCE(array_agg(t.name) FILTER (WHERE t.name IS NOT NULL), '{}') AS tags
      FROM entries e
      JOIN users u ON u.id = e.user_id
      LEFT JOIN entry_tags et ON et.entry_id = e.id
      LEFT JOIN tags t ON t.id = et.tag_id
      WHERE e.user_id = $1`;
    if (date) {
      query += ` AND ${ENTRY_DAY} = $2`;
    }
    params.push(limit, offset);
    query += ` GROUP BY e.id ORDER BY e.created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`;

    const result = await db.query(query, params);

    res.json({
      timezone: summary?.timezone ?? 'Europe/Moscow',
      data: result.rows.map((r) => ({
        id: r.id,
        text: r.text,
        emotion: r.emotion,
        score: r.emotion_score,
        recommendation: r.recommendation,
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
  const entryId = parseInt(req.params.id);
  if (isNaN(entryId)) return res.status(400).json({ error: 'Invalid entry id' });

  try {
    const result = await db.query(
      `SELECT e.id, e.text, e.emotion, e.emotion_score, e.recommendation, e.created_at,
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
      score: r.emotion_score,
      recommendation: r.recommendation,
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
  const entryId = parseInt(req.params.id);
  if (isNaN(entryId)) return res.status(400).json({ error: 'Invalid entry id' });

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
