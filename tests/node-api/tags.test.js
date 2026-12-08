// Теги дневника. Проверяем, что API возвращает все семь доступных тегов.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { requireApi } = require('./support');
const axios = requireApi('axios');
const neo4j = requireApi('neo4j-driver');
const request = requireApi('supertest');

test('GET /tags returns all seven tags', async (t) => {
  // Дневник получает полный список тегов из API.
  // Configure the pool before importing the app. A database-backed test
  // must supply TEST_DATABASE_URL explicitly.
  process.env.DATABASE_URL =
    process.env.TEST_DATABASE_URL || 'postgresql://test:test@127.0.0.1:1/test';

  t.mock.method(neo4j, 'driver', () => ({
    session: () => assert.fail('Unexpected Neo4j call'),
  }));
  t.mock.method(axios, 'post', () => assert.fail('Unexpected NLP call'));

  const app = requireApi('./src/app');
  const db = requireApi('./src/db');
  t.after(() => db.end());

  const response = await request(app).get('/tags').expect(200).expect('Content-Type', /json/);
  assert.deepEqual(response.body, [
    'учёба',
    'работа',
    'отношения',
    'здоровье',
    'друзья',
    'семья',
    'отдых',
  ]);
});
