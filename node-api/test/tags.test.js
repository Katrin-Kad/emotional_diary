const assert = require('node:assert/strict');
const { test } = require('node:test');
const axios = require('axios');
const neo4j = require('neo4j-driver');
const request = require('supertest');

test('GET /tags returns all seven tags', async (t) => {
  // Configure the pool before importing the app. A database-backed test
  // must supply TEST_DATABASE_URL explicitly.
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgresql://test:test@127.0.0.1:1/test';

  t.mock.method(neo4j, 'driver', () => ({
    session: () => assert.fail('Unexpected Neo4j call'),
  }));
  t.mock.method(axios, 'post', () => assert.fail('Unexpected NLP call'));

  const app = require('../src/app');
  const db = require('../src/db');
  t.after(() => db.end());

  const response = await request(app).get('/tags').expect(200).expect('Content-Type', /json/);
  assert.deepEqual(response.body, ['учёба', 'работа', 'отношения', 'здоровье', 'друзья', 'семья', 'отдых']);
});
