const assert = require('node:assert/strict');

async function checkWeekAndAdvice(t, fixture) {
  const { api, client, owner, other, authenticated, create, confirm, setAdvice } = fixture;

  await t.test(
    'the diary week ranks three final emotions for each of seven local dates',
    async () => {
      // Полоса показывает три частые подтверждённые эмоции владельца за каждый местный день.
      await client.query(
        `INSERT INTO entries (user_id, text, emotion_nlp, emotion_final, status, created_at)
       SELECT $1, 'synthetic week entry', 'грусть', samples.emotion, 'done', '2020-06-05T21:30:00Z'::timestamptz
       FROM (VALUES ('страх', 4), ('гнев', 3), ('счастье', 2), ('отвращение', 1)) AS samples(emotion, frequency)
       CROSS JOIN LATERAL generate_series(1, samples.frequency)`,
        [owner.id],
      );
      await client.query(
        `INSERT INTO entries (user_id, text, emotion_final, status, created_at)
       SELECT $1::integer, 'synthetic pending entry', 'нейтральный', 'pending', '2020-06-06T12:00:00Z'::timestamptz
       FROM generate_series(1, 7)
       UNION ALL
       SELECT $2::integer, 'synthetic other entry', 'нейтральный', 'done', '2020-06-06T12:00:00Z'::timestamptz
       FROM generate_series(1, 7)`,
        [owner.id, other.id],
      );
      const { body: week } = await authenticated('get', '/stats/week?end=2020-06-06').expect(
        200,
      );

      assert.deepEqual(
        week.map(({ date }) => date),
        [
          '2020-05-31',
          '2020-06-01',
          '2020-06-02',
          '2020-06-03',
          '2020-06-04',
          '2020-06-05',
          '2020-06-06',
        ],
      );
      assert.deepEqual(week[0].emotions, []);
      assert.deepEqual(week.at(-2).emotions, ['грусть']);
      assert.deepEqual(week.at(-1), {
        date: '2020-06-06',
        emotions: ['страх', 'гнев', 'счастье'],
        today: false,
      });

      const { body: current } = await authenticated('get', '/stats/week').expect(200);
      const {
        rows: [{ date }],
      } = await client.query(
        "SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'Europe/Moscow')::date::text AS date",
      );
      assert.equal(current.length, 7);
      assert.equal(current.at(-1).date, date);
      assert.equal(current.at(-1).today, true);

      await authenticated('get', '/stats/week?end=2020-02-31').expect(400);
      await api.get('/stats/week').expect(401);
    },
  );

  await t.test(
    'advice does not repeat within a round and a downvote comes last in the next round',
    async () => {
      // После отрицательной оценки совет опускается в конец следующего круга.
      const emotion = 'энтузиазм';
      const tag = 'работа';
      setAdvice([
        ...Array.from({ length: 5 }, (_, i) => ({
          emotion,
          tag,
          id: `test-${i}`,
          text: `Synthetic advice ${i}`,
        })),
        { emotion, tag: null, id: 'emotion-only', text: 'Synthetic fallback' },
      ]);

      async function addAdvice(user = owner.id, selectedTag = tag) {
        const {
          body: { id },
        } = await create({ tag: selectedTag }, user).expect(201);
        const {
          body: { advice },
        } = await confirm(id, { confirm: 'own', emotion }, user).expect(200);
        return { id, advice };
      }

      const first = await addAdvice();
      assert.deepEqual(first.advice, {
        id: 'test-0',
        text: 'Synthetic advice 0',
        opened: false,
        rating: null,
      });
      const adviceUrl = `/advice/${first.advice.id}`;

      await authenticated('post', `${adviceUrl}/open`, other.id)
        .send({ entryId: first.id })
        .expect(404);
      await authenticated('post', `${adviceUrl}/rate`, other.id)
        .send({ entryId: first.id, rating: 'down' })
        .expect(404);
      await authenticated('post', `${adviceUrl}/rate`)
        .send({ entryId: first.id, rating: 'invalid' })
        .expect(400);
      await authenticated('post', `${adviceUrl}/open`)
        .send({ entryId: first.id })
        .expect(200, { ...first.advice, opened: true });

      const rated = { ...first.advice, opened: true, rating: 'down' };
      await authenticated('post', `${adviceUrl}/rate`)
        .send({ entryId: first.id, rating: 'down' })
        .expect(200, rated);
      const { rows: responseLog } = await client.query(
        'SELECT advice_id, advice_opened, advice_rating FROM response_log WHERE entry_id = $1',
        [first.id],
      );

      assert.deepEqual(responseLog, [
        { advice_id: first.advice.id, advice_opened: true, advice_rating: 'down' },
      ]);
      const reload = await authenticated('get', `/entries/${first.id}`).expect(200);
      assert.deepEqual(reload.body.advice, rated);
      const listed = (await authenticated('get', '/entries').expect(200)).body;

      assert.deepEqual(listed.data.find(({ id }) => id === first.id).advice, rated);
      const repeated = await confirm(first.id, { confirm: 'own', emotion }).expect(200);
      assert.deepEqual(repeated.body.advice, rated);

      const firstRound = [first];
      for (let i = 0; i < 4; i++) firstRound.push(await addAdvice());
      assert.deepEqual(
        firstRound.map(({ advice }) => advice.id),
        ['test-0', 'test-1', 'test-2', 'test-3', 'test-4'],
      );

      const secondRound = [];
      for (let i = 0; i < 5; i++) secondRound.push((await addAdvice()).advice.id);
      assert.deepEqual(secondRound, ['test-1', 'test-2', 'test-3', 'test-4', 'test-0']);
      await authenticated('post', '/advice/test-1/rate')
        .send({ entryId: firstRound[1].id, rating: 'down' })
        .expect(200);

      assert.equal((await addAdvice()).advice.id, 'test-2');
      assert.equal((await addAdvice(owner.id, 'отдых')).advice.id, 'emotion-only');
      const parallel = await Promise.all([addAdvice(other.id), addAdvice(other.id)]);
      assert.deepEqual(parallel.map(({ advice }) => advice.id).sort(), ['test-0', 'test-1']);
    },
  );
}

module.exports = checkWeekAndAdvice;
