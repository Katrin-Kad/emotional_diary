const assert = require('node:assert/strict');
const { test } = require('node:test');
const { requireApi } = require('./support');
const { createEntryFixture, connectionString } = require('./entries/entryFixture');

async function seedPeriodEntries({ client, owner, other }) {
  await client.query("UPDATE users SET timezone = 'Asia/Tokyo' WHERE id = $1", [owner.id]);

  const { rows: [dates] } = await client.query(`
    WITH local_day AS (SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Tokyo')::date AS today),
    periods AS (
      SELECT today, date_trunc('week', today::timestamp)::date AS week_start,
             date_trunc('month', today::timestamp)::date AS month_start
      FROM local_day
    )
    SELECT to_char(today, 'YYYY-MM-DD') AS today,
           to_char(week_start, 'YYYY-MM-DD') AS week_start,
           to_char(month_start, 'YYYY-MM-DD') AS month_start,
           to_char(week_start - 2, 'YYYY-MM-DD') AS previous_week,
           to_char(LEAST(month_start - 1, week_start - 3), 'YYYY-MM-DD') AS older_day,
           week_start - 2 >= month_start AS previous_week_in_month
    FROM periods
  `);

  await client.query(`
    WITH seeded AS (
      INSERT INTO entries (user_id, text, emotion_nlp, emotion_final, status, created_at)
      SELECT user_id, source, 'страх', emotion, status,
             (local_day::date + CASE WHEN source = 'work-three' THEN time '00:02' ELSE time '00:01' END)
               AT TIME ZONE 'Asia/Tokyo'
      FROM (VALUES
        ($1::integer, $3::text, 'work-one',   'счастье',    'done'),
        ($1,          $3,       'work-two',   'счастье',    'done'),
        ($1,          $3,       'work-three', 'грусть',     'done'),
        ($1,          $3,       'rest-one',   'энтузиазм',  'done'),
        ($1,          $3,       'rest-two',   'гнев',       'done'),
        ($1,          $3,       'rest-three', 'грусть',     'done'),
        ($1,          $3,       'no-emotion', NULL,        'done'),
        ($1,          $3,       'pending',    'отвращение', 'pending'),
        ($2::integer, $3,       'other-user', 'отвращение', 'done'),
        ($1,          $4,       'old-week',   'страх',      'done'),
        ($1,          $5,       'old-month',  'отвращение', 'done')
      ) AS sample(user_id, local_day, source, emotion, status)
      RETURNING id, text
    )
    INSERT INTO entry_tags (entry_id, tag_id)
    SELECT seeded.id, tags.id
    FROM seeded JOIN tags ON tags.name = CASE
      WHEN seeded.text LIKE 'work-%' OR seeded.text IN ('old-week', 'old-month', 'pending', 'other-user') THEN 'работа'
      WHEN seeded.text LIKE 'rest-%' THEN 'отдых'
    END
  `, [owner.id, other.id, dates.today, dates.previous_week, dates.older_day]);

  return dates;
}

test('Swagger publishes the period stats API', () => {
  // По документации экран может запросить любой период и передать фильтр тега.
  const { paths } = requireApi('./src/swagger');
  const stats = paths['/stats'].get;

  assert.deepEqual(stats.parameters[0].schema.enum, ['week', 'month', 'all']);
  assert.equal(stats.parameters[1].name, 'tag');
  assert.ok(stats.responses[200]);
});

test('period stats reflect the diary owner and their local calendar', {
  skip: !connectionString && 'Set TEST_DATABASE_URL to a test database',
}, async (t) => {
  // Одна синтетическая выборка позволяет сравнить выдачу в разных периодах.
  const fixture = await createEntryFixture(t);
  const dates = await seedPeriodEntries(fixture);
  const get = (query) => fixture.authenticated('get', '/stats').query(query);

  await t.test('week uses local dates, finished entries and final emotions', async () => {
    // Записи после полуночи в Токио попадают в местное сегодня, а записи другой недели исключаются из всех блоков.
    const { body } = await get({ period: 'week' }).expect(200);

    assert.deepEqual(body.summary, { entries: 7, activeDays: 1, streak: 1 });
    assert.equal(body.byDay[0].date, dates.week_start);
    assert.equal(body.byDay.some(({ date }) => date === dates.previous_week), false);

    const today = body.byDay.at(-1);
    assert.equal(today.date, dates.today);
    assert.equal(today.entries, 7);
    assert.deepEqual(today.emotions, body.byEmotion);
    assert.equal(body.byEmotion.счастье, 2);
    assert.equal(body.byEmotion.страх, 0);
    assert.equal(body.byEmotion.отвращение, 0);
    assert.equal(body.matrix.counts.работа.счастье, 2);
    assert.equal(body.matrix.counts.работа.страх, 0);
    assert.equal(body.matrix.max, 2);
    assert.equal(body.insight.period, 'week');

    assert.equal(body.insight.tag, 'работа');
  });

  await t.test('month returns a daily count and three most frequent emotions', async () => {
    // Календарь начинается с первого числа, включает пустые дни и ограничивает список эмоций тремя.
    const { body } = await get({ period: 'month' }).expect(200);

    assert.equal(body.byDay[0].date, dates.month_start);
    assert.equal(body.byDay.some(({ date }) => date === dates.older_day), false);
    assert.equal(body.summary.entries, dates.previous_week_in_month ? 8 : 7);
    assert.equal(body.byEmotion.отвращение, 0);
    assert.equal(body.matrix.counts.работа.отвращение, 0);
    assert.equal(body.insight.period, 'month');
    assert.deepEqual(body.byDay.at(-1), {
      date: dates.today,
      entries: 7,
      topEmotions: ['счастье', 'грусть', 'энтузиазм'],
      moreEmotions: 1,
    });
  });

  await t.test('all time includes the older entries and legacy final emotion', async () => {
    // После переключения на всё время давние записи возвращаются в сводку и матрицу.
    const { body } = await get({ period: 'all' }).expect(200);

    assert.deepEqual(body.summary, { entries: 10, activeDays: 4, streak: 1 });
    assert.equal(body.byDay.length, 4);
    assert.equal(body.byEmotion.грусть, 3);
    assert.equal(body.matrix.counts.работа.отвращение, 1);
    assert.equal(body.matrix.counts.другое.грусть, 1);
    assert.equal(body.insight.emotion, 'грусть');
  });

  await t.test('tag filters every block, with a choice for untagged entries', async () => {
    // Фильтр работы применяется к сводке, графику, матрице и инсайту одновременно.
    const { body: work } = await get({ period: 'week', tag: 'работа' }).expect(200);

    assert.deepEqual(work.summary, { entries: 3, activeDays: 1, streak: 1 });
    assert.equal(work.byDay.at(-1).entries, 3);
    assert.equal(work.byEmotion.энтузиазм, 0);
    assert.equal(work.matrix.counts.отдых.грусть, 0);
    assert.equal(work.matrix.max, 2);
    assert.equal(work.insight.tag, 'работа');
    assert.equal(work.insight.emotion, 'счастье');

    // Запись без тега и без итоговой эмоции учитывается только в сводке и числе записей за день.
    const { body: untagged } = await get({ period: 'week', tag: 'другое' }).expect(200);

    assert.equal(untagged.summary.entries, 1);
    assert.equal(untagged.byDay.at(-1).entries, 1);
    assert.equal(untagged.matrix.max, 0);
    assert.equal(untagged.matrix.totals.другое, 1);
    assert.equal(untagged.insight.emotion, null);
  });

  await t.test('rejects invalid filters and unauthenticated access', async () => {
    // Без сессии аналитика закрыта, а неправильный период или повтор тега возвращает 400.
    await fixture.api.get('/stats').expect(401);
    await get({ period: 'year' }).expect(400);
    await get({ tag: ['работа', 'отдых'] }).expect(400);
  });

  await t.test('the most recent tag takes over when it matches the leading count', async () => {
    // У отдыха три записи, у работы две. Более свежая незавершённая запись пока не влияет на инсайт.
    const setStatus = (status) => fixture.client.query(
      "UPDATE entries SET status = $1 WHERE user_id = $2 AND text = 'work-three'",
      [status, fixture.owner.id],
    );
    await setStatus('pending');

    const { body: before } = await get({ period: 'week' }).expect(200);
    assert.equal(before.insight.tag, 'отдых');

    // После завершения записи работа догоняет отдых и становится темой инсайта.
    await setStatus('done');

    const { body: after } = await get({ period: 'week' }).expect(200);
    assert.equal(after.insight.tag, 'работа');
  });
});
