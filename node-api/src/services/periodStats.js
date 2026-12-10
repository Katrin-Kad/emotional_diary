const db = require('../db');
const emotions = require('../db/emotions');
const { ENTRY_DAY, TODAY } = require('../db/localDay');
const { getRecommendation } = require('./knowledgeBase');

const UNTAGGED = 'другое';

const PERIOD_COUNTS = `
  WITH account AS (
    SELECT u.id, u.timezone, ${TODAY} AS today,
           CASE $2::text
             WHEN 'week' THEN date_trunc('week', (${TODAY})::timestamp)::date
             WHEN 'month' THEN date_trunc('month', (${TODAY})::timestamp)::date
           END AS first_day
    FROM users u WHERE u.id = $1
  ), counts AS (
    SELECT ${ENTRY_DAY} AS day, e.emotion_final AS emotion, entry_tags.names AS tags,
           COUNT(*)::integer AS count,
           EXTRACT(EPOCH FROM MAX(e.created_at))::double precision AS latest_entry_at
    FROM entries e JOIN account u ON u.id = e.user_id
    CROSS JOIN LATERAL (
      SELECT COALESCE(array_agg(t.name::text ORDER BY t.name), ARRAY[]::text[]) AS names
      FROM entry_tags et JOIN tags t ON t.id = et.tag_id
      WHERE et.entry_id = e.id
    ) entry_tags
    WHERE e.status = 'done' AND ${ENTRY_DAY} <= u.today
      AND (u.first_day IS NULL OR ${ENTRY_DAY} >= u.first_day)
      AND ($3::text IS NULL OR CASE WHEN $3 = 'другое'
           THEN cardinality(entry_tags.names) = 0 ELSE $3 = ANY(entry_tags.names) END)
    GROUP BY ${ENTRY_DAY}, e.emotion_final, entry_tags.names
  ), days AS (
    SELECT u.first_day + offset_day AS day, u.today
    FROM account u CROSS JOIN LATERAL generate_series(0, u.today - u.first_day) AS offset_day
    UNION ALL
    SELECT DISTINCT counts.day, u.today FROM counts CROSS JOIN account u WHERE u.first_day IS NULL
  )
  SELECT to_char(days.day, 'YYYY-MM-DD') AS date, days.today - days.day AS days_ago,
         counts.emotion, counts.tags, counts.count, counts.latest_entry_at
  FROM days LEFT JOIN counts USING (day)
  ORDER BY days.day
`;

function descendingCounts(counts) {
  return Object.entries(counts).filter(([, count]) => count > 0).sort((a, b) => b[1] - a[1]);
}

function currentStreak(activeDays) {
  let day = activeDays.has(0) ? 0 : 1;
  const start = day;
  while (activeDays.has(day)) day++;
  return day - start;
}

async function getPeriodStats(userId, period, tag) {
  const [{ rows }, { rows: tags }, definitions] = await Promise.all([
    db.query(PERIOD_COUNTS, [userId, period, tag]),
    db.query('SELECT name FROM tags ORDER BY name COLLATE "C"'),
    emotions,
  ]);
  const emptyEmotions = Object.fromEntries(definitions.map(({ name }) => [name, 0]));
  const byEmotion = { ...emptyEmotions };
  const byTag = Object.fromEntries(tags.map(({ name }) => [name, { count: 0, latestEntryAt: -Infinity }]));
  const counts = Object.fromEntries([...Object.keys(byTag), UNTAGGED].map((name) => [name, { ...emptyEmotions }]));
  const days = new Map();
  const activeDays = new Set();
  let entries = 0;
  let untaggedEntries = 0;
  let max = 0;

  for (const row of rows) {
    const { date, days_ago: daysAgo, count, emotion } = row;
    if (!days.has(date)) days.set(date, { date, entries: 0, emotions: { ...emptyEmotions } });
    if (!count) continue;

    const day = days.get(date);
    day.entries += count;
    entries += count;
    activeDays.add(daysAgo);

    const entryTags = row.tags.length ? row.tags : [UNTAGGED];
    if (!row.tags.length) untaggedEntries += count;
    for (const name of row.tags) {
      const tagStats = byTag[name];
      tagStats.count += count;
      tagStats.latestEntryAt = Math.max(tagStats.latestEntryAt, row.latest_entry_at);
    }
    if (!Object.hasOwn(byEmotion, emotion)) continue;

    day.emotions[emotion] += count;
    byEmotion[emotion] += count;
    for (const name of entryTags) {
      counts[name][emotion] += count;
      max = Math.max(max, counts[name][emotion]);
    }
  }

  const byDay = Array.from(days.values(), (day) => {
    if (period === 'week') return day;
    const ranked = descendingCounts(day.emotions);
    return {
      date: day.date,
      entries: day.entries,
      topEmotions: ranked.slice(0, 3).map(([emotion]) => emotion),
      moreEmotions: Math.max(0, ranked.length - 3),
    };
  });
  const totals = Object.fromEntries(Object.entries(byTag).map(([name, stats]) => [name, stats.count]));
  totals[UNTAGGED] = untaggedEntries;

  const emotion = descendingCounts(byEmotion)[0]?.[0] ?? null;
  const rankedTags = Object.entries(byTag)
    .filter(([, stats]) => stats.count > 0)
    .sort(([, a], [, b]) => b.count - a.count || b.latestEntryAt - a.latestEntryAt);
  const topTag = rankedTags[0]?.[0] ?? null;
  const recommendation = emotion ? (await getRecommendation(emotion, topTag)).recommendation : null;

  return {
    summary: { entries, activeDays: activeDays.size, streak: currentStreak(activeDays) },
    byEmotion,
    byDay,
    matrix: { counts, totals, max },
    insight: { emotion, tag: topTag, recommendation, period },
  };
}

module.exports = { getPeriodStats };
