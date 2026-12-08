const assert = require('node:assert/strict');
const { requireApi } = require('../support');
const { recordResponse, settleReturns } = requireApi('./src/services/responseLog');
const help = requireApi('./src/config/help.ru.json');

async function checkCareAndResponseLog(t, fixture) {
  const { client, owner, other, schema, authenticated, create, confirm } = fixture;

  await t.test(
    'care is independent of NLP and only matching entries can record the care step',
    async () => {
      // Шаг заботы зависит от текста даже при недоступной модели. Отметка о показе сохраняется только для подходящей записи.
      const { body: ordinary } = await create({ text: 'Лучше  без мЕня' }).expect(201);
      assert.equal(ordinary.alarm, false);
      assert.equal(ordinary.help, undefined);
      await confirm(ordinary.id, { confirm: 'later', careShown: 'true' }).expect(400);
      await confirm(ordinary.id, { confirm: 'later', careShown: true }).expect(200);

      const { body: direct } = await create({ text: 'Я думаю о суициде.' }).expect(201);
      assert.equal(direct.alarm, true);
      assert.equal(direct.guess, null);
      assert.deepEqual(direct.help, help);
      assert.equal(direct.text, undefined);
      await confirm(direct.id, { confirm: 'later', careShown: true }, other.id).expect(404);
      await confirm(direct.id, { confirm: 'later', careShown: true }).expect(200);
      await confirm(direct.id, { confirm: 'own', emotion: 'грусть' }).expect(200);

      const { rows } = await client.query(
        'SELECT entry_id, care_shown FROM response_log WHERE entry_id = ANY ($1) ORDER BY entry_id',
        [[ordinary.id, direct.id]],
      );
      assert.deepEqual(rows, [
        { entry_id: ordinary.id, care_shown: false },
        { entry_id: direct.id, care_shown: true },
      ]);
    },
  );

  await t.test('response log schema contains only the approved metadata fields', async () => {
    // Журнал хранит согласованные поля отклика без текста записи.
    const { rows } = await client.query(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = $1 AND table_name = 'response_log'",
      [schema],
    );
    assert.deepEqual(
      rows.map(({ column_name }) => column_name).sort(),
      [
        'entry_id',
        'participant_id',
        'created_at',
        'study_day',
        'emotion_nlp',
        'confidence',
        'emotion_final',
        'confirm',
        'tag',
        'available',
        'arm_visual',
        'p_visual',
        'arm_advice',
        'p_advice',
        'advice_id',
        'advice_opened',
        'advice_rating',
        'mood_after',
        'returned_24h',
        'care_shown',
        'pattern_shown',
        'settings_mode',
      ].sort(),
    );
  });

  await t.test(
    'the owner can replace or skip mood without creating another response log row',
    async () => {
      // Ответ о настроении можно исправить или пропустить, сохранив одну строку журнала.
      const {
        body: { id },
      } = await create({ tag: 'работа' }).expect(201);
      const mood = (body, userId) =>
        authenticated('post', `/entries/${id}/mood`, userId).send(body);
      const readLog = async () =>
        (
          await client.query(
            `SELECT emotion_nlp, emotion_final, confirm, tag, participant_id, arm_visual, mood_after
       FROM response_log WHERE entry_id = $1`,
            [id],
          )
        ).rows;

      assert.deepEqual(await readLog(), []);
      await mood({ value: 0 }).expect(404);
      await confirm(id, { confirm: 'own', emotion: 'грусть' }).expect(200);
      await mood({ value: -1 }).expect(200, { value: -1 });
      await mood({ value: 1 }, other.id).expect(404);
      await mood({ value: 2 }).expect(400);
      await mood({ value: '0' }).expect(400);
      await mood({}).expect(400);
      await confirm(id, { confirm: 'own', emotion: 'страх' }).expect(200);

      assert.deepEqual(await readLog(), [
        {
          emotion_nlp: null,
          emotion_final: 'грусть',
          confirm: 'own',
          tag: 'работа',
          participant_id: null,
          arm_visual: null,
          mood_after: -1,
        },
      ]);
      await mood({ value: 1 }).expect(200, { value: 1 });
      assert.equal((await readLog())[0].mood_after, 1);

      await mood({ value: 0 }).expect(200, { value: 0 });
      assert.equal((await readLog())[0].mood_after, 0);
      await mood({ value: null }).expect(200, { value: null });
      assert.equal((await readLog())[0].mood_after, null);

      const { body: later } = await create({}).expect(201);
      await confirm(later.id, { confirm: 'later' }).expect(200);
      const loggedLater = await client.query(
        'SELECT confirm FROM response_log WHERE entry_id = $1',
        [later.id],
      );

      assert.deepEqual(loggedLater.rows, [{ confirm: 'later' }]);
      await authenticated('post', `/entries/${later.id}/mood`).send({ value: 1 }).expect(404);
    },
  );

  // Возврат в дневник считается в пределах 24 часов от первого подтверждения.
  await t.test(
    'return uses the original confirmation, same owner and the full 24-hour window',
    async () => {
      // Возврат того же пользователя успевает в окно ровно в 24 часа после первого подтверждения.
      async function addEntry(userId, createdAt, confirmedAt = null) {
        const {
          rows: [{ id }],
        } = await client.query(
          `INSERT INTO entries (user_id, text, created_at, confirmed_at, status)
         VALUES ($1, 'synthetic return event', $2, $3::timestamptz, CASE WHEN $3::timestamptz IS NULL THEN 'pending' ELSE 'done' END)
         RETURNING id`,
          [userId, createdAt, confirmedAt],
        );
        if (confirmedAt)
          await recordResponse(client, { entryId: id, emotion: 'грусть', confirm: 'yes' });
        return id;
      }

      const exact = await addEntry(owner.id, '2020-06-30T12:00Z', '2020-07-01T12:00Z');
      await addEntry(owner.id, '2020-07-02T12:00Z');
      const missed = await addEntry(owner.id, '2020-07-05T11:00Z', '2020-07-05T12:00Z');
      await addEntry(owner.id, '2020-07-05T12:00Z');
      await addEntry(other.id, '2020-07-05T13:00Z');
      await addEntry(owner.id, '2020-07-06T12:00:01Z');

      const waiting = await addEntry(owner.id, '2020-07-13T12:00Z', '2020-07-13T13:00Z');
      const asOf = new Date('2020-07-14T12:00Z');
      assert.equal(await settleReturns(client, asOf), 2);
      assert.equal(await settleReturns(client, asOf), 0);
      const { rows } = await client.query(
        'SELECT entry_id, returned_24h FROM response_log WHERE entry_id = ANY ($1) ORDER BY entry_id',
        [[exact, missed, waiting]],
      );

      assert.deepEqual(rows, [
        { entry_id: exact, returned_24h: true },
        { entry_id: missed, returned_24h: false },
        { entry_id: waiting, returned_24h: null },
      ]);
    },
  );
}

module.exports = checkCareAndResponseLog;
