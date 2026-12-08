// API записей. Проверяем подтверждение и уточнение эмоций, статистику, советы, заботу, копилку и журнал отклика.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const { copyFile, mkdtemp, rm } = require('node:fs/promises');
const { createServer } = require('node:http');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { test } = require('node:test');
const { apiDirectory, requireApi } = require('./support');
const jwt = requireApi('jsonwebtoken');
const neo4j = requireApi('neo4j-driver');
const { Client } = requireApi('pg');
const request = requireApi('supertest');
const { runMigrations } = requireApi('./src/db/migrate');
const { recordResponse, settleReturns } = requireApi('./src/services/responseLog');
const help = requireApi('./src/config/help.ru.json');

const connectionString = process.env.TEST_DATABASE_URL;

test('Swagger publishes the two-step diary API', async () => {
  const { paths, components } = requireApi('./src/swagger');
  assert.ok(paths['/entries'].post.requestBody.content['application/json'].schema.properties.tag);
  assert.ok(paths['/entries'].post.responses[201]);
  assert.ok(paths['/entries/{id}/confirm'].patch.responses[404]);
  assert.deepEqual(components.schemas.PendingEntry.required, ['id', 'guess', 'confidence', 'top3', 'alarm', 'needsChoice']);
  assert.deepEqual(components.schemas.EntryReaction.required, ['empathy', 'placeholder', 'advice']);
  const mood = paths['/entries/{id}/mood'].post;
  assert.deepEqual(mood.requestBody.content['application/json'].schema.properties.value.enum, [-1, 0, 1, null]);
  assert.ok(mood.responses[404]);
  assert.ok(paths['/entries/good'].get.responses[200]);
  assert.ok(paths['/entries/{id}/good'].post.responses[404]);
  assert.ok(paths['/entries/{id}/good-memory'].get.responses[404]);
  assert.ok(paths['/advice/{id}/open'].post.responses[200]);
  assert.ok(paths['/advice/{id}/rate'].post.responses[404]);
});

test('diary entries are completed in two steps', { skip: !connectionString && 'Set TEST_DATABASE_URL to a test database' }, async (t) => {
  const schema = `t12_${randomUUID().replaceAll('-', '')}`;
  const client = new Client({ connectionString });
  await client.connect();
  await client.query(`CREATE SCHEMA ${schema}`);
  t.after(async () => {
    try {
      await client.query(`DROP SCHEMA ${schema} CASCADE`);
    } finally {
      await client.end();
    }
  });
  await client.query(`SET search_path TO ${schema}`);

  const directory = await mkdtemp(join(tmpdir(), 'affecta-entries-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  for (const name of ['001_baseline.sql', '002_user_timezone.sql']) {
    await copyFile(join(apiDirectory, 'migrations', name), join(directory, name));
  }
  await runMigrations(client, { directory });
  const { rows: [owner, other] } = await client.query(
    `INSERT INTO users (email, password_hash) VALUES
        ('owner@example.test', 'synthetic-hash'), ('other@example.test', 'synthetic-hash')
     RETURNING id`
  );
  const { rows: [legacy] } = await client.query(
    `INSERT INTO entries (user_id, text, emotion, emotion_score, recommendation, created_at)
     VALUES ($1, 'synthetic legacy entry', 'грусть', 0.9, 'synthetic recommendation', '2020-06-05T12:00:00Z')
     RETURNING id`,
    [owner.id]
  );
  assert.deepEqual(await runMigrations(client), ['003_entry_confirmation', '004_advice_shown', '005_response_log', '006_saved_good_entries']);

  const scores = {
    грусть: 0.35, страх: 0.3, гнев: 0.15, нейтральный: 0.1, счастье: 0.05, энтузиазм: 0.04, отвращение: 0.01,
  };
  const top3 = ['грусть', 'страх', 'гнев'].map((emotion) => ({ emotion, score: scores[emotion] }));
  let score = 0.6;
  const upstream = createServer((req, res) => {
    req.resume();
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ emotion: 'грусть', score, scores, top3, model: 'test-model' }));
  });
  upstream.listen(0, '127.0.0.1');
  await once(upstream, 'listening');
  const stopNlp = () => new Promise((resolve) => {
    upstream.close(resolve);
    upstream.closeAllConnections();
  });
  t.after(() => upstream.listening && stopNlp());

  const appConnection = new URL(connectionString);
  appConnection.searchParams.set('options', `-c search_path=${schema}`);
  process.env.DATABASE_URL = appConnection.toString();
  process.env.JWT_SECRET = 'two-step-diary-test';
  process.env.NO_PROXY = '127.0.0.1';
  process.env.NLP_SERVICE_URL = `http://127.0.0.1:${upstream.address().port}`;
  let graphAdvice = [];
  const queryGraph = t.mock.fn(async (_query, { emotion, tag }) => ({
    records: graphAdvice.filter((advice) => advice.emotion === emotion && (advice.tag === tag || advice.tag === null))
      .map((advice) => ({ get: (name) => advice[name] })),
  }));
  t.mock.method(neo4j, 'driver', () => ({
    session: () => ({ run: queryGraph, close: async () => {} }),
  }));
  t.after(() => requireApi('./src/db').end());
  const api = request(requireApi('./src/app'));
  const tokenFor = (id) => jwt.sign({ id }, process.env.JWT_SECRET);
  const authenticated = (method, path, id = owner.id) => api[method](path).set('Cookie', `token=${tokenFor(id)}`);
  const create = (body, userId) => authenticated('post', '/entries', userId).send({ text: 'synthetic entry', ...body });
  const confirm = (id, body, userId) => authenticated('patch', `/entries/${id}/confirm`, userId).send(body);

  // Уже сохранённые записи, первичное подтверждение и уточнение эмоции.
  await t.test('legacy entries retain their final emotion, score and recommendation', async () => {
    const { body } = await authenticated('get', '/entries?date=2020-06-05').expect(200);
    assert.equal(body.pagination.total, 1);
    assert.deepEqual(body.data[0], {
      id: legacy.id, text: 'synthetic legacy entry', emotion: 'грусть', score: 0.9, confirm: null,
      recommendation: 'synthetic recommendation', advice: null, savedGood: false, tags: [], createdAt: '2020-06-05T12:00:00.000Z',
    });
    const row = await client.query('SELECT status, emotion_final, confirm FROM entries WHERE id = $1', [legacy.id]);
    assert.deepEqual(row.rows[0], { status: 'done', emotion_final: 'грусть', confirm: null });
  });

  await t.test('pending stays out of the diary and analytics until the owner confirms a final emotion', async () => {
    const { body } = await create({ tag: 'работа' }).expect(201);
    const { id } = body;
    assert.deepEqual(body, { id, guess: 'грусть', confidence: 0.6, top3, alarm: false, needsChoice: false });
    const row = await client.query(
      'SELECT status, emotion_nlp, emotion_final, confidence, scores, recommendation FROM entries WHERE id = $1', [id]
    );
    assert.deepEqual(row.rows[0], {
      status: 'pending', emotion_nlp: 'грусть', emotion_final: null, confidence: 0.6, scores, recommendation: null,
    });
    const { rows: [{ day }] } = await client.query(
      "SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'Europe/Moscow')::date::text AS day"
    );
    assert.equal((await authenticated('get', `/entries?date=${day}`).expect(200)).body.pagination.total, 0);
    await authenticated('get', `/stats/trends?from=${day}&to=${day}`).expect(200, []);
    assert.equal((await authenticated('get', '/stats/summary').expect(200)).body.totalEntries, 1);
    assert.equal((await authenticated('get', `/stats/tags?date=${day}`).expect(200)).body.работа, 0);
    assert.equal(queryGraph.mock.callCount(), 0);

    await confirm(id, { emotion: 'грусть', confirm: 'yes' }, other.id).expect(404);
    await authenticated('get', `/entries/${id}`, other.id).expect(404);
    await authenticated('delete', `/entries/${id}`, other.id).expect(404);
    await confirm(id, { emotion: 'unsupported', confirm: 'own' }).expect(400);
    await confirm(id, { emotion: 'страх', confirm: 'yes' }).expect(400);
    await confirm(id, { emotion: 'страх', confirm: 'own' }).expect(200, {
      empathy: 'Похоже, тревожно. Давай по шагам.',
      placeholder: 'Что сейчас кажется самым тревожным?',
      advice: null,
    });
    const done = (await authenticated('get', `/entries?date=${day}`).expect(200)).body;
    assert.equal(done.pagination.total, 1);
    assert.equal(done.data[0].emotion, 'страх');
    assert.deepEqual(done.data[0].tags, ['работа']);
    await authenticated('get', `/stats/trends?from=${day}&to=${day}`).expect(200, [{ date: day, emotions: ['страх'] }]);
    assert.equal((await authenticated('get', `/stats/tags?date=${day}`).expect(200)).body.работа, 1);
    const emotionStats = (await authenticated('get', `/stats/emotions?date=${day}`).expect(200)).body;
    assert.equal(emotionStats.страх, 1);
    assert.equal(emotionStats.грусть, 0);
    assert.equal(queryGraph.mock.callCount(), 1);

    const refined = { emotion: 'счастье', confirm: 'own' };
    await Promise.all([confirm(id, refined).expect(200), confirm(id, refined).expect(200)]);
    const history = await client.query(
      'SELECT previous_emotion, emotion, previous_confirm, confirm FROM entry_emotion_refinements WHERE entry_id = $1',
      [id]
    );
    assert.deepEqual(history.rows, [{ previous_emotion: 'страх', emotion: 'счастье', previous_confirm: 'own', confirm: 'own' }]);
    const detail = (await authenticated('get', `/entries/${id}`).expect(200)).body;
    assert.equal(detail.emotion, 'счастье');
    assert.equal(detail.status, 'done');
    const updatedList = (await authenticated('get', `/entries?date=${day}&limit=20`).expect(200)).body;
    assert.equal(updatedList.data[0].emotion, 'счастье');
    const updatedStats = (await authenticated('get', `/stats/emotions?date=${day}`).expect(200)).body;
    assert.equal(updatedStats.страх, 0);
    assert.equal(updatedStats.счастье, 1);
    await authenticated('get', `/stats/trends?from=${day}&to=${day}`).expect(200, [{ date: day, emotions: ['счастье'] }]);
    const saved = await client.query('SELECT confirmed_at FROM entries WHERE id = $1', [id]);
    assert.ok(saved.rows[0].confirmed_at instanceof Date);
  });

  // Сохранение при низкой уверенности и недоступности NLP.
  await t.test('the server determines low confidence, validates tags, and supports answering later', async () => {
    const count = () => client.query('SELECT COUNT(*) FROM entries').then(({ rows }) => rows[0].count);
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
    const confirmed = (await authenticated('get', `/entries/${accepted.id}`).expect(200)).body;
    assert.equal(confirmed.emotion, 'грусть');
    assert.equal(confirmed.confirm, 'yes');

    score = 0.59;
    const { body } = await create().expect(201);
    assert.equal(body.guess, 'грусть');
    assert.equal(body.needsChoice, true);
    await confirm(body.id, { confirm: 'later' }).expect(200, { empathy: null, placeholder: null, advice: null });
    const detail = (await authenticated('get', `/entries/${body.id}`).expect(200)).body;
    assert.equal(detail.status, 'done');
    assert.equal(detail.emotion, 'грусть');
    assert.equal(detail.confirm, 'later');
  });

  await t.test('saving works with NLP switched off and no emotion is fabricated', async () => {
    await stopNlp();
    const { body } = await create().expect(201);
    assert.deepEqual(body, { id: body.id, guess: null, confidence: null, top3: [], alarm: false, needsChoice: true });
    assert.equal((await authenticated('get', `/entries/${body.id}`).expect(200)).body.status, 'pending');
    await confirm(body.id, { confirm: 'yes' }).expect(400);
    await confirm(body.id, { confirm: 'later' }).expect(200, { empathy: null, placeholder: null, advice: null });
    const detail = (await authenticated('get', `/entries/${body.id}`).expect(200)).body;
    assert.equal(detail.status, 'done');
    assert.equal(detail.emotion, null);
    const { body: latest } = await authenticated('get', '/entries?limit=1&withEmotion=true').expect(200);
    assert.equal(latest.pagination.total, 4);
    assert.equal(latest.data[0].emotion, 'грусть');
    assert.notEqual(latest.data[0].id, body.id);
    await confirm(body.id, { emotion: 'гнев', confirm: 'own' }).expect(200);
    assert.equal((await authenticated('get', `/entries/${body.id}`).expect(200)).body.emotion, 'гнев');
  });

  // Статистика по местным дням и порядок выдачи советов.
  await t.test('the diary week ranks three final emotions for each of seven local dates', async () => {
    await client.query(
      `INSERT INTO entries (user_id, text, emotion_nlp, emotion_final, status, created_at)
       SELECT $1, 'synthetic week entry', 'грусть', samples.emotion, 'done', '2020-06-05T21:30:00Z'::timestamptz
       FROM (VALUES ('страх', 4), ('гнев', 3), ('счастье', 2), ('отвращение', 1)) AS samples(emotion, frequency)
       CROSS JOIN LATERAL generate_series(1, samples.frequency)`, [owner.id]
    );
    await client.query(
      `INSERT INTO entries (user_id, text, emotion_final, status, created_at)
       SELECT $1::integer, 'synthetic pending entry', 'нейтральный', 'pending', '2020-06-06T12:00:00Z'::timestamptz
       FROM generate_series(1, 7)
       UNION ALL
       SELECT $2::integer, 'synthetic other entry', 'нейтральный', 'done', '2020-06-06T12:00:00Z'::timestamptz
       FROM generate_series(1, 7)`, [owner.id, other.id]
    );
    const { body: week } = await authenticated('get', '/stats/week?end=2020-06-06').expect(200);
    assert.deepEqual(week.map(({ date }) => date), [
      '2020-05-31', '2020-06-01', '2020-06-02', '2020-06-03', '2020-06-04', '2020-06-05', '2020-06-06',
    ]);
    assert.deepEqual(week[0].emotions, []);
    assert.deepEqual(week.at(-2).emotions, ['грусть']);
    assert.deepEqual(week.at(-1), { date: '2020-06-06', emotions: ['страх', 'гнев', 'счастье'], today: false });
    const { body: current } = await authenticated('get', '/stats/week').expect(200);
    const { rows: [{ date }] } = await client.query("SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'Europe/Moscow')::date::text AS date");
    assert.equal(current.length, 7);
    assert.equal(current.at(-1).date, date);
    assert.equal(current.at(-1).today, true);
    await authenticated('get', '/stats/week?end=2020-02-31').expect(400);
    await api.get('/stats/week').expect(401);
  });

  await t.test('advice does not repeat within a round and a downvote comes last in the next round', async () => {
    const emotion = 'энтузиазм';
    const tag = 'работа';
    graphAdvice = [
      ...Array.from({ length: 5 }, (_, i) => ({ emotion, tag, id: `test-${i}`, text: `Synthetic advice ${i}` })),
      { emotion, tag: null, id: 'emotion-only', text: 'Synthetic fallback' },
    ];
    async function addAdvice(user = owner.id, selectedTag = tag) {
      const { body: { id } } = await create({ tag: selectedTag }, user).expect(201);
      const { body: { advice } } = await confirm(id, { confirm: 'own', emotion }, user).expect(200);
      return { id, advice };
    }

    const first = await addAdvice();
    assert.deepEqual(first.advice, { id: 'test-0', text: 'Synthetic advice 0', opened: false, rating: null });
    const adviceUrl = `/advice/${first.advice.id}`;
    await authenticated('post', `${adviceUrl}/open`, other.id).send({ entryId: first.id }).expect(404);
    await authenticated('post', `${adviceUrl}/rate`, other.id).send({ entryId: first.id, rating: 'down' }).expect(404);
    await authenticated('post', `${adviceUrl}/rate`).send({ entryId: first.id, rating: 'invalid' }).expect(400);
    await authenticated('post', `${adviceUrl}/open`).send({ entryId: first.id }).expect(200, { ...first.advice, opened: true });
    const rated = { ...first.advice, opened: true, rating: 'down' };
    await authenticated('post', `${adviceUrl}/rate`).send({ entryId: first.id, rating: 'down' }).expect(200, rated);
    const { rows: responseLog } = await client.query(
      'SELECT advice_id, advice_opened, advice_rating FROM response_log WHERE entry_id = $1', [first.id]
    );
    assert.deepEqual(responseLog, [{ advice_id: first.advice.id, advice_opened: true, advice_rating: 'down' }]);
    const reload = await authenticated('get', `/entries/${first.id}`).expect(200);
    assert.deepEqual(reload.body.advice, rated);
    const listed = (await authenticated('get', '/entries').expect(200)).body;
    assert.deepEqual(listed.data.find(({ id }) => id === first.id).advice, rated);
    const repeated = await confirm(first.id, { confirm: 'own', emotion }).expect(200);
    assert.deepEqual(repeated.body.advice, rated);

    const firstRound = [first];
    for (let i = 0; i < 4; i++) firstRound.push(await addAdvice());
    assert.deepEqual(firstRound.map(({ advice }) => advice.id), ['test-0', 'test-1', 'test-2', 'test-3', 'test-4']);
    const secondRound = [];
    for (let i = 0; i < 5; i++) secondRound.push((await addAdvice()).advice.id);
    assert.deepEqual(secondRound, ['test-1', 'test-2', 'test-3', 'test-4', 'test-0']);
    await authenticated('post', '/advice/test-1/rate').send({ entryId: firstRound[1].id, rating: 'down' }).expect(200);
    assert.equal((await addAdvice()).advice.id, 'test-2');
    assert.equal((await addAdvice(owner.id, 'отдых')).advice.id, 'emotion-only');
    const parallel = await Promise.all([addAdvice(other.id), addAdvice(other.id)]);
    assert.deepEqual(parallel.map(({ advice }) => advice.id).sort(), ['test-0', 'test-1']);
  });

  // Доступ владельца к копилке и отбор цитаты после оценки совета.
  await t.test('good jar saves once, orders by save time and only shares the owner’s rated memories', async () => {
    await authenticated('get', '/entries/good').expect(200, { count: 0, quote: null });
    graphAdvice = [{ id: 'memory-advice', text: 'Synthetic sad advice', emotion: 'грусть', tag: null }];
    const latestText = 'Synthetic recent moment';
    const olderText = 'Synthetic older moment';
    const { body: { id: older } } = await create({ text: olderText }).expect(201);
    const { body: { id: latest } } = await create({ text: latestText }).expect(201);
    const save = (id, account) => authenticated('post', `/entries/${id}/good`, account);
    await save(older).expect(404);
    await confirm(older, { confirm: 'own', emotion: 'нейтральный' }).expect(200);
    await confirm(latest, { confirm: 'own', emotion: 'грусть' }).expect(200);
    const memoryUrl = `/entries/${latest}/good-memory`;
    await authenticated('get', memoryUrl).expect(404);
    await authenticated('post', '/advice/memory-advice/open').send({ entryId: latest }).expect(200);
    await authenticated('get', memoryUrl).expect(404);
    await authenticated('post', '/advice/memory-advice/rate').send({ entryId: latest, rating: 'down' }).expect(200);
    await authenticated('get', memoryUrl).expect(200, { quote: null });
    await save(latest, other.id).expect(404);
    await Promise.all([save(latest).expect(200, { savedGood: true }), save(latest).expect(200, { savedGood: true })]);
    await authenticated('get', '/entries/good').expect(200, { count: 1, quote: latestText });
    await authenticated('get', memoryUrl).expect(200, { quote: latestText });
    await authenticated('get', memoryUrl, other.id).expect(404);
    await authenticated('get', '/entries/good', other.id).expect(200, { count: 0, quote: null });
    await save(older).expect(200, { savedGood: true });
    await save(latest).expect(200, { savedGood: true });
    await authenticated('get', '/entries/good').expect(200, { count: 2, quote: olderText });
    assert.equal((await authenticated('get', `/entries/${older}`).expect(200)).body.savedGood, true);
    assert.ok([olderText, latestText].includes((await authenticated('get', memoryUrl).expect(200)).body.quote));
    await authenticated('delete', `/entries/${older}`).expect(200);
    await authenticated('get', '/entries/good').expect(200, { count: 1, quote: latestText });
  });

  // Шаг заботы и журнал отклика без текста записи.
  await t.test('care is independent of NLP and only matching entries can record the care step', async () => {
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
      [[ordinary.id, direct.id]]
    );
    assert.deepEqual(rows, [
      { entry_id: ordinary.id, care_shown: false },
      { entry_id: direct.id, care_shown: true },
    ]);
  });

  await t.test('response log schema contains only the approved metadata fields', async () => {
    const { rows } = await client.query(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = $1 AND table_name = 'response_log'",
      [schema]
    );
    assert.deepEqual(rows.map(({ column_name }) => column_name).sort(), [
      'entry_id', 'participant_id', 'created_at', 'study_day', 'emotion_nlp', 'confidence', 'emotion_final',
      'confirm', 'tag', 'available', 'arm_visual', 'p_visual', 'arm_advice', 'p_advice', 'advice_id',
      'advice_opened', 'advice_rating', 'mood_after', 'returned_24h', 'care_shown', 'pattern_shown', 'settings_mode',
    ].sort());
  });

  await t.test('the owner can replace or skip mood without creating another response log row', async () => {
    const { body: { id } } = await create({ tag: 'работа' }).expect(201);
    const mood = (body, userId) => authenticated('post', `/entries/${id}/mood`, userId).send(body);
    const readLog = async () => (await client.query(
      `SELECT emotion_nlp, emotion_final, confirm, tag, participant_id, arm_visual, mood_after
       FROM response_log WHERE entry_id = $1`, [id]
    )).rows;
    assert.deepEqual(await readLog(), []);
    await mood({ value: 0 }).expect(404);
    await confirm(id, { confirm: 'own', emotion: 'грусть' }).expect(200);
    await mood({ value: -1 }).expect(200, { value: -1 });
    await mood({ value: 1 }, other.id).expect(404);
    await mood({ value: 2 }).expect(400);
    await mood({ value: '0' }).expect(400);
    await mood({}).expect(400);
    await confirm(id, { confirm: 'own', emotion: 'страх' }).expect(200);
    assert.deepEqual(await readLog(), [{
      emotion_nlp: null, emotion_final: 'грусть', confirm: 'own', tag: 'работа',
      participant_id: null, arm_visual: null, mood_after: -1,
    }]);
    await mood({ value: 1 }).expect(200, { value: 1 });
    assert.equal((await readLog())[0].mood_after, 1);
    await mood({ value: 0 }).expect(200, { value: 0 });
    assert.equal((await readLog())[0].mood_after, 0);
    await mood({ value: null }).expect(200, { value: null });
    assert.equal((await readLog())[0].mood_after, null);

    const { body: later } = await create({}).expect(201);
    await confirm(later.id, { confirm: 'later' }).expect(200);
    const loggedLater = await client.query('SELECT confirm FROM response_log WHERE entry_id = $1', [later.id]);
    assert.deepEqual(loggedLater.rows, [{ confirm: 'later' }]);
    await authenticated('post', `/entries/${later.id}/mood`).send({ value: 1 }).expect(404);
  });

  // Возврат в дневник считается в пределах 24 часов от первого подтверждения.
  await t.test('return uses the original confirmation, same owner and the full 24-hour window', async () => {
    async function addEntry(userId, createdAt, confirmedAt = null) {
      const { rows: [{ id }] } = await client.query(
        `INSERT INTO entries (user_id, text, created_at, confirmed_at, status)
         VALUES ($1, 'synthetic return event', $2, $3::timestamptz, CASE WHEN $3::timestamptz IS NULL THEN 'pending' ELSE 'done' END)
         RETURNING id`, [userId, createdAt, confirmedAt]
      );
      if (confirmedAt) await recordResponse(client, { entryId: id, emotion: 'грусть', confirm: 'yes' });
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
      [[exact, missed, waiting]]
    );
    assert.deepEqual(rows, [
      { entry_id: exact, returned_24h: true },
      { entry_id: missed, returned_24h: false },
      { entry_id: waiting, returned_24h: null },
    ]);
  });
});
