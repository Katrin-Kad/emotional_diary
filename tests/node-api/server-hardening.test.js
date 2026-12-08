// Защита API. Проверяем ограничения запросов, куки сессии, ответы Swagger и запуск с настройками.
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { test } = require('node:test');
const { requireApi } = require('./support');
const axios = requireApi('axios');
const bcrypt = requireApi('bcrypt');
const jwt = requireApi('jsonwebtoken');
const neo4j = requireApi('neo4j-driver');
const request = requireApi('supertest');

test('API protects requests, sessions, and UI reaction fallbacks', async (t) => {
  // На тестовом сервере проверяем ограничения, сессию и резервные ответы интерфейса.
  process.env.DATABASE_URL =
    process.env.TEST_DATABASE_URL || 'postgresql://test:test@127.0.0.1:1/test';
  process.env.JWT_SECRET = 'server-hardening-test';
  process.env.COOKIE_SECURE = 'true';
  process.env.TRUST_PROXY = '1';

  const user = { id: 2, email: 'diary@example.test', name: null, gender: null };
  const credentials = { email: user.email, password: 'synthetic-password' };
  const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET);
  const queryGraph = t.mock.fn(async () => ({ records: [] }));
  const closeSession = t.mock.fn(async () => {});

  t.mock.method(neo4j, 'driver', () => ({
    session: () => ({ run: queryGraph, close: closeSession }),
  }));
  t.mock.method(axios, 'post', async () => ({ data: { emotion: 'грусть', score: 0.9 } }));
  t.mock.method(bcrypt, 'hash', async () => 'synthetic-hash');

  const app = requireApi('./src/app');
  const db = requireApi('./src/db');
  t.after(() => db.end());
  const api = request(app);
  const diary = (route) =>
    api.post(route).set('X-Forwarded-For', '192.0.2.1').set('Cookie', `token=${token}`);

  t.mock.method(db, 'query', async (sql) => {
    if (sql.startsWith('INSERT INTO users')) return { rows: [user] };
    if (sql.startsWith('WITH selected_tag AS')) return { rows: [{ id: 1 }] };
    if (
      sql.startsWith('SELECT id FROM users') ||
      sql.startsWith('SELECT * FROM users') ||
      sql.startsWith('UPDATE users')
    )
      return { rows: [] };
    assert.fail('Unexpected SQL query');
  });

  await t.test('both diary routes limit text to 5000 Unicode characters', async () => {
    // И отправка записи, и отдельный анализ ограничивают длину в символах Unicode.
    for (const [route, status] of [
      ['/entries', 201],
      ['/analyze-emotion', 200],
    ]) {
      await diary(route)
        .send({ text: '🌿'.repeat(5000) })
        .expect(status);
      await diary(route)
        .send({ text: 'я'.repeat(5001) })
        .expect(400, {
          error: 'Запись должна содержать не больше 5000 символов.',
        });
    }
  });

  await t.test('large JSON requests are rejected without exposing the request', async () => {
    // Слишком большой запрос отклоняется без раскрытия его содержимого.
    const log = t.mock.method(console, 'error', () => {});
    await diary('/entries')
      .send({ text: 'x'.repeat(21 * 1024) })
      .expect(413, {
        error: 'Invalid request body',
      });
    assert.deepEqual(
      log.mock.calls.map(({ arguments: args }) => args),
      [['Failed to parse JSON request']],
    );

    log.mock.restore();
  });

  await t.test(
    'the eleventh login returns 429 and another client can still log in',
    async () => {
      // Лимит входа действует на конкретного клиента.
      for (let attempt = 0; attempt < 10; attempt++) {
        await api
          .post('/auth/login')
          .set('X-Forwarded-For', '192.0.2.2')
          .send(credentials)
          .expect(401);
      }
      const blocked = await api
        .post('/auth/login')
        .set('X-Forwarded-For', '192.0.2.2')
        .send(credentials)
        .expect(429);
      assert.match(blocked.headers['ratelimit-policy'], /q=10;\s*w=900/);

      await api
        .post('/auth/login')
        .set('X-Forwarded-For', '192.0.2.3')
        .send(credentials)
        .expect(401);
    },
  );

  await t.test('the thirty-first emotion analysis request returns 429', async () => {
    // Отдельный лимит действует на запросы анализа эмоций.
    for (let attempt = 0; attempt < 30; attempt++) {
      await api.post('/analyze-emotion').set('X-Forwarded-For', '192.0.2.4').expect(401);
    }
    const blocked = await api
      .post('/analyze-emotion')
      .set('X-Forwarded-For', '192.0.2.4')
      .expect(429);
    assert.match(blocked.headers['ratelimit-policy'], /q=30;\s*w=60/);
  });

  await t.test(
    'registration starts a session and logout expires the same cookie',
    async () => {
      // Регистрация выдаёт куки сессии, выход очищает ту же куки.
      const registered = await api
        .post('/auth/register')
        .set('X-Forwarded-For', '192.0.2.5')
        .send(credentials)
        .expect(201, user);
      const session = registered.headers['set-cookie'].find((cookie) =>
        cookie.startsWith('token='),
      );
      assert.ok(session);
      assert.match(session, /; Max-Age=604800;/);

      for (const option of ['Path=/', 'HttpOnly', 'Secure', 'SameSite=Lax']) {
        assert.ok(session.split('; ').includes(option), option);
      }
      const [, signedToken] = session.match(/^token=([^;]+)/);
      assert.equal(jwt.verify(signedToken, process.env.JWT_SECRET).id, user.id);
      assert.ok(registered.headers['set-cookie'].some((cookie) => cookie.startsWith('ab=b;')));

      const loggedOut = await api
        .post('/auth/logout')
        .set('X-Forwarded-For', '192.0.2.5')
        .expect(200);
      const expired = loggedOut.headers['set-cookie'].find((cookie) =>
        cookie.startsWith('token='),
      );
      assert.ok(expired);
      assert.match(expired, /^token=;.*Expires=Thu, 01 Jan 1970 00:00:00 GMT/);

      for (const option of ['Path=/', 'HttpOnly', 'Secure', 'SameSite=Lax']) {
        assert.ok(expired.split('; ').includes(option), option);
      }
    },
  );

  await t.test(
    'uses the shared palette and texts for the API emotion definitions',
    async () => {
      // Ответ API совпадает с общей палитрой и текстами эмоций.
      const { EMOTIONS } = await import('../../frontend/app/shared/helpers/emotions.js');
      const apiEmotions = await requireApi('./src/db/emotions');
      assert.deepEqual(
        apiEmotions.map(({ name, color, empathy, placeholder }) => ({
          id: name,
          color,
          empathy,
          placeholder,
        })),
        EMOTIONS.map(({ id, color, empathy, placeholder }) => ({
          id,
          color,
          empathy,
          placeholder,
        })),
      );
    },
  );

  await t.test('missing graph reactions use the shared emotion data', async () => {
    // При отсутствии реакции в графе API берёт общий текст эмоции.
    const { getUiReaction } = requireApi('./src/services/knowledgeBase');
    const emotions = await requireApi('./src/db/emotions');
    const callCount = closeSession.mock.callCount();

    for (const [requested, expected] of [
      ['несуществующая', 'нейтральный'],
      ['грусть', 'грусть'],
    ]) {
      const { color, animation, placeholder } = emotions.find(({ name }) => name === expected);
      assert.deepEqual(await getUiReaction(requested), { color, animation, placeholder });
    }
    assert.equal(closeSession.mock.callCount(), callCount + 2);
  });

  await t.test(
    'Swagger receives security headers and its assets remain available',
    async () => {
      // Защитные заголовки не мешают загрузке ресурсов Swagger.
      const page = await api.get('/api-docs/').expect(200);
      assert.match(page.text, /swagger-ui-bundle\.js/);
      assert.equal(page.headers['x-content-type-options'], 'nosniff');
      assert.match(page.headers['content-security-policy'], /default-src 'self'/);
      await api.get('/api-docs/swagger-ui-init.js').expect(200);
    },
  );
});

test('server exits before listening without JWT_SECRET', (t) => {
  // Сервер без ключа подписи сессий завершает запуск до открытия порта.
  const cwd = mkdtempSync(join(tmpdir(), 'affecta-api-start-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const env = { ...process.env };
  delete env.JWT_SECRET;
  const result = spawnSync(process.execPath, [requireApi.resolve('./src/server')], {
    cwd,
    env,
    encoding: 'utf8',
    timeout: 5000,
  });

  assert.ifError(result.error);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /JWT_SECRET is required to start the API server/);
  assert.doesNotMatch(result.stdout, /Server running/);
});
