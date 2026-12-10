const db = require('../db');
const { ENTRY_DAY, TODAY } = require('../db/localDay');
const { getPeriodStats } = require('../services/periodStats');

exports.getPeriodStats = async (req, res) => {
  const { period = 'week', tag } = req.query;
  if (!['week', 'month', 'all'].includes(period) || (tag !== undefined && typeof tag !== 'string')) {
    return res.status(400).json({ error: 'Invalid period or tag' });
  }

  try {
    const stats = await getPeriodStats(req.user.id, period, tag || null);
    return res.json(stats);
  } catch {
    console.error('Failed to load period statistics');
    return res.status(500).json({ error: 'Server error' });
  }
};

exports.getWeek = async (req, res) => {
  const { end } = req.query;
  if (end !== undefined) {
    const date = typeof end === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(end) && new Date(`${end}T00:00:00Z`);
    if (!date || Number.isNaN(date.getTime()) || date.toISOString() !== `${end}T00:00:00.000Z` || end.startsWith('0000-')) {
      return res.status(400).json({ error: 'Invalid week end date' });
    }
  }

  try {
    const { rows } = await db.query(
      `WITH account AS (
         SELECT u.id, u.timezone, ${TODAY} AS today, COALESCE($2::date, ${TODAY}) AS last_day
         FROM users u WHERE u.id = $1
       ), counts AS (
         SELECT ${ENTRY_DAY} AS day, e.emotion_final AS emotion, COUNT(*) AS frequency
         FROM entries e JOIN account u ON u.id = e.user_id
         WHERE e.status = 'done' AND e.emotion_final IS NOT NULL
           AND ${ENTRY_DAY} BETWEEN u.last_day - 6 AND u.last_day
         GROUP BY ${ENTRY_DAY}, e.emotion_final
       )
       SELECT to_char(u.last_day - step.days_back, 'YYYY-MM-DD') AS date,
              ARRAY(SELECT emotion FROM counts WHERE day = u.last_day - step.days_back
                    ORDER BY frequency DESC, emotion LIMIT 3) AS emotions,
              u.last_day - step.days_back = u.today AS today
       FROM account u CROSS JOIN generate_series(6, 0, -1) AS step(days_back)
       ORDER BY date`,
      [req.user.id, end ?? null]
    );
    res.json(rows);
  } catch {
    console.error('Failed to load diary week');
    res.status(500).json({ error: 'Server error' });
  }
};
