const assert = require('node:assert/strict');
const { test } = require('node:test');
const { createEntryFixture, connectionString } = require('./entries/entryFixture');

test('guest emotion preview is read-only and limited per IP', {
  skip: !connectionString,
}, async (t) => {
  process.env.TRUST_PROXY = '1';
  const { api, authenticated, client, queryGraph, setAdvice, stopNlp } = await createEntryFixture(t);
  const text = 'Синтетическая ситуация для гостевой проверки';
  const advice = 'Синтетический совет';
  setAdvice([{ id: '00-guest', emotion: 'грусть', tag: null, text: advice }]);

  const counts = async () => (await client.query(
    `SELECT (SELECT count(*) FROM entries) AS entries,
            (SELECT count(*) FROM entry_tags) AS tags,
            (SELECT count(*) FROM advice_shown) AS advice,
            (SELECT count(*) FROM response_log) AS response_log,
            (SELECT count(*) FROM users) AS users`,
  )).rows[0];
  const before = await counts();
  const apiForOwner = () => authenticated('post', '/entries');
  const post = (ip) => api.post('/try').set('X-Forwarded-For', ip);

  await t.test('an unknown guest receives only an emotion and advice', async () => {
    // Гость получает эмоцию и совет. Текст не возвращается и таблицы не меняются.
    await post('192.0.2.1').send({ text }).expect(200, { emotion: 'грусть', advice })
      .expect('Cache-Control', 'no-store');

    assert.deepEqual(await counts(), before);
    assert.deepEqual(queryGraph.mock.calls[0].arguments[1], { emotion: 'грусть', tag: null });
    await post('192.0.2.2').send({ text: ' ' }).expect(400);
  });

  await t.test('the eleventh request is rejected without using analysis', async () => {
    // Первые десять запросов с IP проходят, одиннадцатый останавливается до обращения к базе знаний.
    for (let attempt = 0; attempt < 10; attempt++) {
      await post('192.0.2.3').send({ text }).expect(200);
    }
    const beforeLimit = queryGraph.mock.callCount();

    const limited = await post('192.0.2.3').send({ text }).expect(429);

    assert.ok(Number(limited.headers['retry-after']) > 0);
    assert.equal(queryGraph.mock.callCount(), beforeLimit);
    await post('192.0.2.4').send({ text }).expect(200);
    assert.deepEqual(await counts(), before);
  });

  await t.test('concurrent guest imports keep one entry and return its existing prompt', async () => {
    // Первый запрос можно повторить до получения ответа. Оба запроса возвращают одну запись.
    const guestDraftId = 'c3b93a6343e2483b9f4ffaefeb671631';
    const create = () => apiForOwner().send({ text, guestDraftId });
    const [first, second] = await Promise.all([create().expect(201), create().expect(201)]);

    assert.deepEqual(first.body, second.body);
    assert.equal((await client.query('SELECT id FROM entries WHERE guest_draft_id = $1', [guestDraftId])).rowCount, 1);
    await apiForOwner().send({ text: 'Другой текст', guestDraftId }).expect(409);
  });

  await t.test('an unavailable model returns a generic error without saving an entry', async () => {
    // При сбое модели ответ содержит общий текст ошибки, запись не создаётся.
    const beforeFailure = await counts();
    await stopNlp();

    const unavailable = await post('192.0.2.5').send({ text }).expect(503);

    assert.ok(!JSON.stringify(unavailable.body).includes(text));
    assert.deepEqual(await counts(), beforeFailure);
  });
});
