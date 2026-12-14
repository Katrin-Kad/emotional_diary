// Часовой пояс API. Проверяем фильтрацию по местному дню, серии записей и сохранение часового пояса сессии.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { copyFile, mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { test } = require('node:test');
const { apiDirectory, requireApi } = require('./support');
const bcrypt = requireApi('bcrypt');
const jwt = requireApi('jsonwebtoken');
const neo4j = requireApi('neo4j-driver');
const { Client } = requireApi('pg');
const request = requireApi('supertest');
const { runMigrations } = requireApi('./src/db/migrate');

const connectionString = process.env.TEST_DATABASE_URL;

test(
  'diary days and sessions use the user timezone',
  { skip: !connectionString && 'Set TEST_DATABASE_URL to a test database' },
  async (t) => {
    // Изолированная база проверяет, как часовой пояс влияет на записи, аналитику и сессию.
    const schema = `t05_${randomUUID().replaceAll('-', '')}`;
    const client = new Client({ connectionString });
    await client.connect();
    t.after(async () => {
      try {
        await client.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
      } finally {
        await client.end();
      }
    });

    await client.query(`CREATE SCHEMA ${schema}`);
    await client.query(`SET search_path TO ${schema}`);
    await client.query("SET TIME ZONE 'America/New_York'");

    const directory = await mkdtemp(join(tmpdir(), 'affecta-timezone-'));
    t.after(() => rm(directory, { recursive: true, force: true }));
    const copyMigration = (name) =>
      copyFile(join(apiDirectory, 'migrations', name), join(directory, name));
    await copyMigration('001_baseline.sql');
    await runMigrations(client, { directory });

    const {
      rows: [user],
    } = await client.query(`
    INSERT INTO users (email, password_hash, created_at)
    VALUES ('timezone@example.test', 'synthetic-hash', '2020-06-05 19:30:00')
    RETURNING id, email
  `);
    await client.query(
      `
    INSERT INTO entries (user_id, text, emotion, created_at) VALUES
      ($1, 'synthetic evening entry', 'грусть', '2020-06-05 19:30:00'),
      ($1, 'synthetic midnight entry', 'счастье', '2020-06-05 21:30:00')
  `,
      [user.id],
    );
    await client.query(`
    INSERT INTO entry_tags (entry_id, tag_id)
    SELECT e.id, t.id FROM entries e CROSS JOIN tags t WHERE e.emotion = 'грусть' AND t.name = 'работа'
  `);
    await copyMigration('002_user_timezone.sql');

    await copyMigration('002_user_timezone.down.sql');
    assert.deepEqual(await runMigrations(client, { directory }), ['002_user_timezone']);

    const {
      rows: [migrated],
    } = await client.query('SELECT timezone, created_at FROM users WHERE id = $1', [user.id]);
    assert.equal(migrated.timezone, 'Europe/Moscow');
    assert.equal(migrated.created_at.toISOString(), '2020-06-05T19:30:00.000Z');

    await t.test('rollback restores UTC timestamps for the previous schema', async () => {
      // Откат миграции приводит временные отметки к формату предыдущей схемы.
      assert.deepEqual(await runMigrations(client, { directory, direction: 'down' }), [
        '002_user_timezone',
      ]);
      const legacy = await client.query(
        'SELECT created_at::text AS created_at FROM users WHERE id = $1',
        [user.id],
      );
      assert.equal(legacy.rows[0].created_at, '2020-06-05 19:30:00');

      const entries = await client.query(
        'SELECT created_at::text AS created_at FROM entries ORDER BY created_at',
      );
      assert.deepEqual(
        entries.rows.map((entry) => entry.created_at),
        ['2020-06-05 19:30:00', '2020-06-05 21:30:00'],
      );
      assert.deepEqual(await runMigrations(client, { directory }), ['002_user_timezone']);
    });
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

    process.env.DATABASE_URL = connectionString;
    process.env.JWT_SECRET = 'timezone-test-only';
    const token = jwt.sign({ id: user.id }, process.env.JWT_SECRET);
    t.mock.method(bcrypt, 'compare', async () => true);
    t.mock.method(bcrypt, 'hash', async () => 'synthetic-hash');
    t.mock.method(neo4j, 'driver', () => ({
      session: () => ({ run: async () => ({ records: [] }), close: async () => {} }),
    }));
    const db = requireApi('./src/db');
    t.after(() => db.end());
    t.mock.method(db, 'query', (...args) => client.query(...args));
    const api = request(requireApi('./src/app'));
    const get = (route) => api.get(route).set('Cookie', `token=${token}`);

    await t.test(
      'the diary filter and analytics split the same UTC day at Moscow midnight',
      async () => {
        // Две записи за один день UTC попадают в разные дни по Москве.
        const evening = (await get('/entries?date=2020-06-05').expect(200)).body;
        assert.equal(evening.timezone, 'Europe/Moscow');
        assert.equal(evening.pagination.total, 1);
        assert.deepEqual(
          evening.data.map(({ createdAt }) => createdAt),
          ['2020-06-05T19:30:00.000Z'],
        );

        const midnight = (await get('/entries?date=2020-06-06').expect(200)).body;
        assert.equal(midnight.pagination.total, 1);
        assert.deepEqual(
          midnight.data.map(({ createdAt }) => createdAt),
          ['2020-06-05T21:30:00.000Z'],
        );

        const stats = (await get('/stats?period=all').expect(200)).body;
        assert.deepEqual(stats.byDay, [
          { date: '2020-06-05', entries: 1, topEmotions: ['грусть'], moreEmotions: 0 },
          { date: '2020-06-06', entries: 1, topEmotions: ['счастье'], moreEmotions: 0 },
        ]);
        assert.equal(stats.matrix.totals.работа, 1);
        assert.equal(stats.matrix.totals.другое, 1);
        assert.equal(stats.matrix.counts.другое.счастье, 1);

        const work = (await get('/stats?period=all').query({ tag: 'работа' }).expect(200)).body;
        assert.equal(work.byEmotion.грусть, 1);
        assert.equal(work.byDay.length, 1);
        assert.equal(work.byDay[0].date, '2020-06-05');

      },
    );

    await t.test(
      'consecutive Moscow days form a streak across the UTC date boundary',
      async () => {
        // Серия считается по соседним местным дням, даже если в UTC дата совпадает.
        await client.query(
          `
      INSERT INTO entries (user_id, text, emotion_final, status, created_at)
      SELECT $1, 'synthetic streak entry', 'счастье', 'done',
        (local_today + local_offset) AT TIME ZONE 'Europe/Moscow'
      FROM (SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'Europe/Moscow')::date AS local_today) clock
      CROSS JOIN (VALUES (INTERVAL '-90 minutes'), (INTERVAL '30 minutes')) AS times(local_offset)
    `,
          [user.id],
        );
        const stats = (await get('/stats?period=all').expect(200)).body;

        assert.deepEqual(stats.summary, { entries: 4, activeDays: 4, streak: 2 });
        assert.equal(stats.insight.period, 'all');
        assert.equal(stats.insight.emotion, 'счастье');
      },
    );

    await t.test(
      'valid browser timezones are saved and invalid hints leave the saved zone intact',
      async () => {
        // Валидный пояс браузера сохраняется, а неверное значение оставляет прежнюю настройку.
        const credentials = { email: user.email, password: 'synthetic-password' };
        await api
          .post('/auth/login')
          .send({ ...credentials, timezone: 'America/New_York' })
          .expect(200);
        const page = (await get('/entries?date=2020-06-05').expect(200)).body;

        assert.equal(page.timezone, 'America/New_York');
        assert.equal(page.pagination.total, 2);

        await api
          .post('/auth/login')
          .send({ ...credentials, timezone: 'Not/A_Zone' })
          .expect(200);
        const session = (await get('/entries').expect(200)).body;
        assert.equal(session.timezone, 'America/New_York');

        const registered = (
          await api
            .post('/auth/register')
            .send({
              email: 'new-timezone@example.test',
              password: 'synthetic-password',
              timezone: 'Asia/Tokyo',
            })
            .expect(201)
        ).body;
        const saved = await client.query('SELECT timezone FROM users WHERE id = $1', [
          registered.id,
        ]);
        assert.equal(saved.rows[0].timezone, 'Asia/Tokyo');
      },
    );
  },
);
