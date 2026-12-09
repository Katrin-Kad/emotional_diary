const assert = require('node:assert/strict');

async function checkEntryConfirmation(t, fixture) {
  const {
    client,
    legacy,
    other,
    authenticated,
    create,
    confirm,
    queryGraph,
    scores,
    top3,
    setScore,
    stopNlp,
  } = fixture;

  await t.test(
    'legacy entries retain their final emotion, score and recommendation',
    async () => {
      // Миграция сохраняет эмоцию, уверенность и совет существующей записи.
      const { body } = await authenticated('get', '/entries?date=2020-06-05').expect(200);
      assert.equal(body.pagination.total, 1);
      assert.deepEqual(body.data[0], {
        id: legacy.id,
        text: 'synthetic legacy entry',
        emotion: 'грусть',
        score: 0.9,
        confirm: null,
        recommendation: 'synthetic recommendation',
        advice: null,
        savedGood: false,
        tags: [],
        createdAt: '2020-06-05T12:00:00.000Z',
      });

      const row = await client.query(
        'SELECT status, emotion_final, confirm FROM entries WHERE id = $1',
        [legacy.id],
      );
      assert.deepEqual(row.rows[0], {
        status: 'done',
        emotion_final: 'грусть',
        confirm: null,
      });
    },
  );

  await t.test(
    'pending stays out of the diary and analytics until the owner confirms a final emotion',
    async () => {
      // Черновик исключён из списка и статистики, а уточнение владельцем обновляет оба экрана.
      const { body } = await create({ tag: 'работа' }).expect(201);
      const { id } = body;
      assert.deepEqual(body, {
        id,
        guess: 'грусть',
        confidence: 0.6,
        top3,
        alarm: false,
        needsChoice: false,
      });

      const row = await client.query(
        'SELECT status, emotion_nlp, emotion_final, confidence, scores, recommendation FROM entries WHERE id = $1',
        [id],
      );
      assert.deepEqual(row.rows[0], {
        status: 'pending',
        emotion_nlp: 'грусть',
        emotion_final: null,
        confidence: 0.6,
        scores,
        recommendation: null,
      });
      const {
        rows: [{ day }],
      } = await client.query(
        "SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'Europe/Moscow')::date::text AS day",
      );

      assert.equal(
        (await authenticated('get', `/entries?date=${day}`).expect(200)).body.pagination.total,
        0,
      );
      await authenticated('get', `/stats/trends?from=${day}&to=${day}`).expect(200, []);
      assert.equal(
        (await authenticated('get', '/stats/summary').expect(200)).body.totalEntries,
        1,
      );
      assert.equal(
        (await authenticated('get', `/stats/tags?date=${day}`).expect(200)).body.работа,
        0,
      );

      assert.equal(queryGraph.mock.callCount(), 0);

      // Проверяем ограничения владельца и допустимые ответы.
      await confirm(id, { emotion: 'грусть', confirm: 'yes' }, other.id).expect(404);
      await authenticated('get', `/entries/${id}`, other.id).expect(404);
      await authenticated('delete', `/entries/${id}`, other.id).expect(404);
      await confirm(id, { emotion: 'unsupported', confirm: 'own' }).expect(400);
      await confirm(id, { emotion: 'страх', confirm: 'yes' }).expect(400);

      // После подтверждения запись появляется в дневнике, а эмоция — в аналитике.
      await confirm(id, { emotion: 'страх', confirm: 'own' }).expect(200, {
        empathy: 'Похоже, тревожно. Давай по шагам.',
        placeholder: 'Что сейчас кажется самым тревожным?',
        advice: null,
      });
      const done = (await authenticated('get', `/entries?date=${day}`).expect(200)).body;
      assert.equal(done.pagination.total, 1);
      assert.equal(done.data[0].emotion, 'страх');
      assert.deepEqual(done.data[0].tags, ['работа']);

      await authenticated('get', `/stats/trends?from=${day}&to=${day}`).expect(200, [
        { date: day, emotions: ['страх'] },
      ]);
      assert.equal(
        (await authenticated('get', `/stats/tags?date=${day}`).expect(200)).body.работа,
        1,
      );
      const emotionStats = (
        await authenticated('get', `/stats/emotions?date=${day}`).expect(200)
      ).body;

      assert.equal(emotionStats.страх, 1);
      assert.equal(emotionStats.грусть, 0);
      assert.equal(queryGraph.mock.callCount(), 1);

      // Два одинаковых уточнения подряд сохраняют одну строку истории.
      const refined = { emotion: 'счастье', confirm: 'own' };
      await Promise.all([confirm(id, refined).expect(200), confirm(id, refined).expect(200)]);
      const history = await client.query(
        'SELECT previous_emotion, emotion, previous_confirm, confirm FROM entry_emotion_refinements WHERE entry_id = $1',
        [id],
      );

      assert.deepEqual(history.rows, [
        {
          previous_emotion: 'страх',
          emotion: 'счастье',
          previous_confirm: 'own',
          confirm: 'own',
        },
      ]);
      const detail = (await authenticated('get', `/entries/${id}`).expect(200)).body;
      assert.equal(detail.emotion, 'счастье');
      assert.equal(detail.status, 'done');

      const updatedList = (
        await authenticated('get', `/entries?date=${day}&limit=20`).expect(200)
      ).body;
      assert.equal(updatedList.data[0].emotion, 'счастье');
      const updatedStats = (
        await authenticated('get', `/stats/emotions?date=${day}`).expect(200)
      ).body;

      assert.equal(updatedStats.страх, 0);
      assert.equal(updatedStats.счастье, 1);
      await authenticated('get', `/stats/trends?from=${day}&to=${day}`).expect(200, [
        { date: day, emotions: ['счастье'] },
      ]);
      const saved = await client.query('SELECT confirmed_at FROM entries WHERE id = $1', [id]);

      assert.ok(saved.rows[0].confirmed_at instanceof Date);
    },
  );

  // Сохранение при низкой уверенности и недоступности NLP.
  await t.test(
    'the server determines low confidence, validates tags, and supports answering later',
    async () => {
      // Неверные теги отклоняются, при низкой уверенности можно отложить выбор.
      const count = () =>
        client.query('SELECT COUNT(*) FROM entries').then(({ rows }) => rows[0].count);
      const before = await count();
      await create({ tags: ['работа', 'отдых'] }).expect(400, { error: 'Use a single tag' });
      await create({ tag: 'нет в списке' }).expect(400, { error: 'Unknown tag' });
      assert.equal(await count(), before);

      const accepted = (await create().expect(201)).body;
      await confirm(accepted.id, { confirm: 'yes' }).expect(200, {
        empathy: 'Понимаю. Грусти тоже нужно место.',
        placeholder: 'Грусти тоже нужно место. Что ещё на душе?',
        advice: null,
      });
      const confirmed = (await authenticated('get', `/entries/${accepted.id}`).expect(200))
        .body;

      assert.equal(confirmed.emotion, 'грусть');
      assert.equal(confirmed.confirm, 'yes');

      setScore(0.59);
      const { body } = await create().expect(201);
      assert.equal(body.guess, 'грусть');
      assert.equal(body.needsChoice, true);
      await confirm(body.id, { confirm: 'later' }).expect(200, {
        empathy: null,
        placeholder: null,
        advice: null,
      });

      const detail = (await authenticated('get', `/entries/${body.id}`).expect(200)).body;
      assert.equal(detail.status, 'done');
      assert.equal(detail.emotion, 'грусть');
      assert.equal(detail.confirm, 'later');
    },
  );

  await t.test('a model label without confidence can be confirmed', async () => {
    // GigaChat даёт одну догадку без оценки уверенности. Владелец может её подтвердить.
    setScore(null);
    const { body } = await create().expect(201);

    assert.deepEqual(body, {
      id: body.id,
      guess: 'грусть',
      confidence: null,
      top3: [],
      alarm: false,
      needsChoice: false,
    });

    await confirm(body.id, { confirm: 'yes' }).expect(200);
    const { body: detail } = await authenticated('get', `/entries/${body.id}`).expect(200);
    assert.equal(detail.emotion, 'грусть');
    assert.equal(detail.score, null);
    await authenticated('delete', `/entries/${body.id}`).expect(200);
  });

  await t.test('saving works with NLP switched off and no emotion is fabricated', async () => {
    // При недоступной модели можно сохранить запись без догадки и уточнить эмоцию позже.
    await stopNlp();
    const { body } = await create().expect(201);
    assert.deepEqual(body, {
      id: body.id,
      guess: null,
      confidence: null,
      top3: [],
      alarm: false,
      needsChoice: true,
    });
    assert.equal(
      (await authenticated('get', `/entries/${body.id}`).expect(200)).body.status,
      'pending',
    );

    await confirm(body.id, { confirm: 'yes' }).expect(400);
    await confirm(body.id, { confirm: 'later' }).expect(200, {
      empathy: null,
      placeholder: null,
      advice: null,
    });
    const detail = (await authenticated('get', `/entries/${body.id}`).expect(200)).body;

    assert.equal(detail.status, 'done');
    assert.equal(detail.emotion, null);
    const { body: latest } = await authenticated(
      'get',
      '/entries?limit=1&withEmotion=true',
    ).expect(200);

    assert.equal(latest.pagination.total, 4);
    assert.equal(latest.data[0].emotion, 'грусть');
    assert.notEqual(latest.data[0].id, body.id);
    await confirm(body.id, { emotion: 'гнев', confirm: 'own' }).expect(200);
    assert.equal(
      (await authenticated('get', `/entries/${body.id}`).expect(200)).body.emotion,
      'гнев',
    );
  });
}

module.exports = checkEntryConfirmation;
