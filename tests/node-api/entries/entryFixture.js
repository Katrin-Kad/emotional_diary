const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const { copyFile, mkdtemp, rm } = require('node:fs/promises');
const { createServer } = require('node:http');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { apiDirectory, requireApi } = require('../support');
const jwt = requireApi('jsonwebtoken');
const neo4j = requireApi('neo4j-driver');
const { Client } = requireApi('pg');
const request = requireApi('supertest');
const { runMigrations } = requireApi('./src/db/migrate');

const connectionString = process.env.TEST_DATABASE_URL;

async function createEntryFixture(t) {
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
  const {
    rows: [owner, other],
  } = await client.query(
    `INSERT INTO users (email, password_hash) VALUES
        ('owner@example.test', 'synthetic-hash'), ('other@example.test', 'synthetic-hash')
     RETURNING id`,
  );
  const {
    rows: [legacy],
  } = await client.query(
    `INSERT INTO entries (user_id, text, emotion, emotion_score, recommendation, created_at)
     VALUES ($1, 'synthetic legacy entry', 'грусть', 0.9, 'synthetic recommendation', '2020-06-05T12:00:00Z')
     RETURNING id`,
    [owner.id],
  );
  await client.query("UPDATE users SET name = 'Synthetic name', gender = 'Женский' WHERE id = $1", [owner.id]);
  assert.deepEqual(await runMigrations(client), [
    '003_entry_confirmation',
    '004_advice_shown',
    '005_response_log',
    '006_saved_good_entries',
    '007_profile_settings',
    '008_diary_exports',
    '009_push_subscriptions',
    '010_guest_draft_id',
    '011_feedback',
  ]);

  const scores = {
    грусть: 0.35,
    страх: 0.3,
    гнев: 0.15,
    нейтральный: 0.1,
    счастье: 0.05,
    энтузиазм: 0.04,
    отвращение: 0.01,
  };
  const top3 = ['грусть', 'страх', 'гнев'].map((emotion) => ({
    emotion,
    score: scores[emotion],
  }));
  let score = 0.6;
  const upstream = createServer((req, res) => {
    req.resume();
    res.setHeader('Content-Type', 'application/json');
    const response =
      score === null
        ? { emotion: 'грусть', score: null, scores: null, top3: [], model: 'test-gigachat' }
        : { emotion: 'грусть', score, scores, top3, model: 'test-model' };
    res.end(JSON.stringify(response));
  });
  upstream.listen(0, '127.0.0.1');
  await once(upstream, 'listening');
  const stopNlp = () =>
    new Promise((resolve) => {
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
    records: graphAdvice
      .filter(
        (advice) => advice.emotion === emotion && (advice.tag === tag || advice.tag === null),
      )
      .map((advice) => ({ get: (name) => advice[name] })),
  }));
  t.mock.method(neo4j, 'driver', () => ({
    session: () => ({ run: queryGraph, close: async () => {} }),
  }));
  t.after(() => requireApi('./src/db').end());
  const api = request(requireApi('./src/app'));
  const tokenFor = (id) => jwt.sign({ id }, process.env.JWT_SECRET);
  const authenticated = (method, path, id = owner.id) =>
    api[method](path).set('Cookie', `token=${tokenFor(id)}`);
  const create = (body, userId) =>
    authenticated('post', '/entries', userId).send({ text: 'synthetic entry', ...body });
  const confirm = (id, body, userId) =>
    authenticated('patch', `/entries/${id}/confirm`, userId).send(body);

  return {
    api,
    client,
    owner,
    other,
    legacy,
    schema,
    authenticated,
    create,
    confirm,
    scores,
    top3,
    queryGraph,
    stopNlp,
    setScore(value) {
      score = value;
    },
    setAdvice(value) {
      graphAdvice = value;
    },
  };
}

module.exports = { createEntryFixture, connectionString };
