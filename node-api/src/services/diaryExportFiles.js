const db = require('../db');
const { renderExport } = require('./diaryExportRenderer');
const { ENTRY_ADVICE } = require('./adviceService');

const emotions = import('../../../frontend/app/shared/helpers/emotions.js');
const periods = { week: 'Неделя', month: 'Месяц', quarter: '3 месяца', all: 'Всё время' };

async function exportEntries(userId, period, requestedAt) {
  const { rows } = await db.query(
    `WITH bounds AS (
       SELECT timezone, $3::timestamptz AT TIME ZONE timezone AS local_end
       FROM users WHERE id = $1
     ), selected_period AS (
       SELECT *, CASE $2
         WHEN 'week' THEN date_trunc('week', local_end)::date
         WHEN 'month' THEN date_trunc('month', local_end)::date
         WHEN 'quarter' THEN (local_end::date - INTERVAL '3 months')::date
         ELSE NULL
       END AS first_day
       FROM bounds
     )
     SELECT to_char(selected.first_day, 'DD.MM.YYYY') AS first_day,
            to_char(selected.local_end, 'DD.MM.YYYY') AS last_day,
            diary.*
     FROM selected_period selected
     LEFT JOIN LATERAL (
       SELECT e.id, to_char(e.created_at AT TIME ZONE selected.timezone, 'DD.MM.YYYY') AS date,
              to_char(e.created_at AT TIME ZONE selected.timezone, 'HH24:MI') AS time,
              (SELECT array_agg(t.name ORDER BY t.name)
               FROM entry_tags et JOIN tags t ON t.id = et.tag_id WHERE et.entry_id = e.id) AS tags,
              e.emotion_final, e.text, e.recommendation, ${ENTRY_ADVICE}, e.created_at
       FROM entries e
       WHERE e.user_id = $1 AND e.status = 'done' AND e.created_at <= $3::timestamptz
         AND (selected.first_day IS NULL OR e.created_at >= (selected.first_day::timestamp AT TIME ZONE selected.timezone))
     ) diary ON true
     ORDER BY diary.created_at, diary.id`,
    [userId, period, requestedAt],
  );
  if (!rows.length) return null;
  const { EMOTIONS } = await emotions;
  const entries = rows.filter((row) => row.id !== null).map((row) => ({
    ...row,
    tag: row.tags?.join(', ') ?? '',
    emotion: EMOTIONS.find(({ id }) => id === row.emotion_final)?.label ?? row.emotion_final ?? '',
    advice: row.advice?.text ?? row.recommendation ?? '',
  }));
  const firstDay = rows[0]?.first_day ?? entries[0]?.date;
  const lastDay = rows[0]?.last_day;
  const title = firstDay ? `${periods[period]} · ${firstDay} — ${lastDay}` : periods[period];

  return { title, period, entries };
}

async function makeExport(userId, period, format, requestedAt) {
  const data = await exportEntries(userId, period, requestedAt);
  if (!data) return null;
  return renderExport(data, format);
}

module.exports = { exportEntries, makeExport };
