// Приватность записей. Проверяем, что сбои API не раскрывают текст дневника.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { requireApi } = require('./support');
const axios = requireApi('axios');
const jwt = requireApi('jsonwebtoken');
const neo4j = requireApi('neo4j-driver');
const request = requireApi('supertest');

test('API errors exclude diary text from logs and responses', async (t) => {
  // Искусственный сбой не выводит переданный текст в ответ или серверный лог.
  process.env.DATABASE_URL =
    process.env.TEST_DATABASE_URL || 'postgresql://test:test@127.0.0.1:1/test';
  process.env.JWT_SECRET = 'diary-privacy-test';
  const token = jwt.sign({ id: 1 }, process.env.JWT_SECRET);
  const sample = 'synthetic-diary-entry';

  t.mock.method(neo4j, 'driver', () => ({
    session: () => assert.fail('Unexpected Neo4j call'),
  }));
  const post = t.mock.method(axios, 'post', async (_url, data) => {
    throw new axios.AxiosError(sample, undefined, { data: JSON.stringify(data) });
  });
  const errorLog = t.mock.method(console, 'error', () => {});

  const app = requireApi('./src/app');
  const db = requireApi('./src/db');
  t.after(() => db.end());
  const failingInsert = t.mock.method(db, 'query', async () => {
    throw new Error(sample);
  });

  for (const [route, status, error] of [
    ['/entries', 500, 'Server error'],
    ['/analyze-emotion', 503, 'NLP service unavailable'],
  ]) {
    await request(app)
      .post(route)
      .set('Cookie', `token=${token}`)
      .send({ text: sample })
      .expect(status, { error });
  }

  await request(app)
    .post('/entries')
    .type('json')
    .send(`{"text":${sample}}`)
    .expect(400, { error: 'Invalid request body' });

  assert.deepEqual(
    post.mock.calls.map(({ arguments: args }) => args[1]),
    [{ text: sample }, { text: sample }],
  );
  assert.equal(failingInsert.mock.callCount(), 1);
  assert.deepEqual(
    errorLog.mock.calls.map(({ arguments: args }) => args),
    [
      ['Failed to create diary entry'],
      ['Failed to analyze diary entry'],
      ['Failed to parse JSON request'],
    ],
  );
});
