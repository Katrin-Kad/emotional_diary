const db = require('../db');
const { ENTRY_DAY, TODAY } = require('../db/localDay');
const knowledgeBase = require('../services/knowledgeBase');
const { getPeriodStats } = require('../services/periodStats');

const emotions = require('../db/emotions');
const TAGS = ['учёба', 'работа', 'отношения', 'здоровье', 'друзья', 'семья', 'отдых'];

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

exports.getSummary = async (req, res) => {
  const userId = req.user.id;
  try {
    const { rows } = await db.query(
      `SELECT ${TODAY} - ${ENTRY_DAY} AS days_ago, COUNT(*) AS count
       FROM entries e JOIN users u ON u.id = e.user_id
       WHERE e.user_id = $1 AND e.status = 'done'
       GROUP BY days_ago ORDER BY days_ago`,
      [userId]
    );

    let streak = 0;
    const start = rows[0]?.days_ago;
    if (start === 0 || start === 1) {
      for (const { days_ago } of rows) {
        if (days_ago !== start + streak) break;
        streak++;
      }
    }

    res.json({
      totalEntries: rows.reduce((total, { count }) => total + Number(count), 0),
      activeDays: rows.filter(({ days_ago }) => days_ago !== null).length,
      streak,
    });
  } catch {
    console.error('Failed to load diary summary');
    res.status(500).json({ error: 'Server error' });
  }
};

exports.getEmotionStats = async (req, res) => {
  const userId = req.user.id;
  const { date, tag } = req.query;

  try {
    const params = [userId];
    let query = `SELECT e.emotion_final AS emotion, COUNT(*) FROM entries e
      JOIN users u ON u.id = e.user_id
      WHERE e.user_id = $1 AND e.status = 'done'`;
    if (tag === 'другое') {
      query += ' AND NOT EXISTS (SELECT 1 FROM entry_tags et WHERE et.entry_id = e.id)';
    } else if (tag) {
      params.push(tag);
      query += ` AND EXISTS (
        SELECT 1 FROM entry_tags et JOIN tags t ON t.id = et.tag_id
        WHERE et.entry_id = e.id AND t.name = $2
      )`;
    }
    if (date) {
      params.push(date);
      query += ` AND ${ENTRY_DAY} = $${params.length}`;
    }
    query += ' GROUP BY e.emotion_final';

    const result = await db.query(query, params);
    const stats = Object.fromEntries((await emotions).map(({ name }) => [name, 0]));
    for (const row of result.rows) {
      if (Object.prototype.hasOwnProperty.call(stats, row.emotion)) {
        stats[row.emotion] = parseInt(row.count);
      }
    }
    res.json(stats);
  } catch {
    console.error('Failed to load emotion statistics');
    res.status(500).json({ error: 'Server error' });
  }
};

exports.getTagStats = async (req, res) => {
  const userId = req.user.id;
  const { date } = req.query;

  try {
    const params = date ? [userId, date] : [userId];
    const dateFilter = date ? ` AND ${ENTRY_DAY} = $2` : '';
    const query = `SELECT t.name, COUNT(*) FROM entries e
      JOIN users u ON u.id = e.user_id
      JOIN entry_tags et ON et.entry_id = e.id
      JOIN tags t ON t.id = et.tag_id
      WHERE e.user_id = $1 AND e.status = 'done'${dateFilter}
      GROUP BY t.name ORDER BY COUNT(*) DESC`;

    const [result, otherRes] = await Promise.all([
      db.query(query, params),
      db.query(
        `SELECT COUNT(*) FROM entries e JOIN users u ON u.id = e.user_id
         WHERE e.user_id = $1 AND e.status = 'done'${dateFilter}
         AND NOT EXISTS (SELECT 1 FROM entry_tags et WHERE et.entry_id = e.id)`,
        params
      ),
    ]);
    const stats = Object.fromEntries(TAGS.map((t) => [t, 0]));
    for (const row of result.rows) {
      if (Object.prototype.hasOwnProperty.call(stats, row.name)) {
        stats[row.name] = parseInt(row.count);
      }
    }
    stats['другое'] = parseInt(otherRes.rows[0].count);
    res.json(stats);
  } catch {
    console.error('Failed to load tag statistics');
    res.status(500).json({ error: 'Server error' });
  }
};

exports.getTrends = async (req, res) => {
  const userId = req.user.id;
  const { from, to } = req.query;

  try {
    const params = [userId];
    let query = `SELECT to_char(${ENTRY_DAY}, 'YYYY-MM-DD') AS date, e.emotion_final AS emotion, COUNT(*) AS cnt
      FROM entries e JOIN users u ON u.id = e.user_id WHERE e.user_id = $1 AND e.status = 'done'`;
    if (from) { params.push(from); query += ` AND ${ENTRY_DAY} >= $${params.length}`; }
    if (to)   { params.push(to);   query += ` AND ${ENTRY_DAY} <= $${params.length}`; }
    query += ` GROUP BY ${ENTRY_DAY}, e.emotion_final ORDER BY date ASC`;

    const result = await db.query(query, params);

    const byDate = {};
    for (const { date, emotion, cnt } of result.rows) {
      if (!byDate[date]) byDate[date] = [];
      if (emotion !== null) byDate[date].push({ emotion, cnt: Number(cnt) });
    }

    const trends = Object.entries(byDate)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, emotions]) => {
        const maxCnt = Math.max(...emotions.map((e) => e.cnt));
        return { date, emotions: emotions.filter((e) => e.cnt === maxCnt).map((e) => e.emotion) };
      });

    res.json(trends);
  } catch {
    console.error('Failed to load diary trends');
    res.status(500).json({ error: 'Server error' });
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

exports.getInsight = async (req, res) => {
  const userId = req.user.id;

  const periods = [
    { days: 3,    label: '3days' },
    { days: 7,    label: '7days' },
    { days: null, label: 'all'   },
  ];

  try {
    for (const { days, label } of periods) {
      const params = days === null ? [userId] : [userId, days];
      const dateFilter = days === null ? '' : ` AND ${ENTRY_DAY} >= ${TODAY} - $2::integer`;

      const { rows: [topEmotion] } = await db.query(
        `SELECT e.emotion_final AS emotion, COUNT(*) AS cnt
         FROM entries e JOIN users u ON u.id = e.user_id
         WHERE e.user_id = $1 AND e.status = 'done' AND e.emotion_final IS NOT NULL${dateFilter}
         GROUP BY e.emotion_final ORDER BY cnt DESC LIMIT 1`,
        params
      );
      if (!topEmotion) continue;

      const { rows: [topTag] } = await db.query(
        `SELECT t.name, COUNT(*) as cnt
         FROM entries e
         JOIN users u ON u.id = e.user_id
         JOIN entry_tags et ON et.entry_id = e.id
         JOIN tags t ON t.id = et.tag_id
         WHERE e.user_id = $1 AND e.status = 'done'${dateFilter}
         GROUP BY t.name ORDER BY cnt DESC LIMIT 1`,
        params
      );

      const { emotion } = topEmotion;
      const tag = topTag?.name ?? null;
      const { recommendation } = await knowledgeBase.getRecommendation(emotion, tag);

      return res.json({ emotion, tag, recommendation, period: label });
    }

    return res.json({ emotion: null, tag: null, recommendation: null, period: 'none' });
  } catch {
    console.error('Failed to load diary insight');
    res.status(500).json({ error: 'Server error' });
  }
};
