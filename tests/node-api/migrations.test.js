// Миграции PostgreSQL. Проверяем первый запуск, сохранение данных, параллельный запуск и откат.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { copyFile, mkdtemp, readFile, rm, writeFile } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { test } = require('node:test');
const { apiDirectory, requireApi } = require('./support');
const { Client } = requireApi('pg');
const { runMigrations } = requireApi('./src/db/migrate');

const connectionString = process.env.TEST_DATABASE_URL;
const baseline = join(apiDirectory, 'migrations/001_baseline.sql');
const applied = (client) =>
  client.query('SELECT name, applied_at FROM schema_migrations ORDER BY name');

async function useTestSchema(t) {
  const schema = `t04_${randomUUID().replaceAll('-', '')}`;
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
  return { client, schema };
}

test(
  'PostgreSQL migrations',
  { skip: !connectionString && 'Set TEST_DATABASE_URL to a test database' },
  async (t) => {
    // Проверяем миграции в отдельных временных схемах одной тестовой базы.
    const baselineDirectory = await mkdtemp(join(tmpdir(), 'affecta-baseline-'));
    t.after(() => rm(baselineDirectory, { recursive: true, force: true }));
    await copyFile(baseline, join(baselineDirectory, '001_baseline.sql'));
    const migrateBaseline = (client, direction = 'up') =>
      runMigrations(client, { directory: baselineDirectory, direction });

    await t.test(
      'a fresh schema is initialized once, even with concurrent runners',
      async (t) => {
        // Два процесса не применяют одну и ту же миграцию повторно.
        const { client, schema } = await useTestSchema(t);
        const concurrent = new Client({ connectionString });
        await concurrent.connect();
        try {
          await concurrent.query(`SET search_path TO ${schema}`);
          const results = await Promise.all([
            migrateBaseline(client),
            migrateBaseline(concurrent),
          ]);
          assert.deepEqual(results.flat(), ['001_baseline']);
        } finally {
          await concurrent.end();
        }

        const tables = await client.query(
          'SELECT tablename FROM pg_tables WHERE schemaname = $1 ORDER BY tablename',
          [schema],
        );
        assert.deepEqual(
          tables.rows.map(({ tablename }) => tablename),
          ['entries', 'entry_tags', 'schema_migrations', 'tags', 'users'],
        );
        const tags = await client.query('SELECT name FROM tags');

        assert.deepEqual(
          new Set(tags.rows.map(({ name }) => name)),
          new Set(['учёба', 'работа', 'отношения', 'здоровье', 'друзья', 'семья', 'отдых']),
        );

        const journal = (await applied(client)).rows;
        assert.deepEqual(
          journal.map(({ name }) => name),
          ['001_baseline'],
        );
        assert.deepEqual(await migrateBaseline(client), []);
        assert.deepEqual((await applied(client)).rows, journal);
      },
    );

    await t.test('the baseline preserves existing data and refuses a rollback', async (t) => {
      // Подключение журнала к старой базе сохраняет сведения, а начальная схема защищена от отката.
      const { client } = await useTestSchema(t);
      await client.query(await readFile(baseline, 'utf8'));
      await client.query(`
      INSERT INTO users (email, password_hash) VALUES ('migration@example.test', 'synthetic-hash');
      INSERT INTO entries (user_id, text) SELECT id, 'synthetic-diary-entry' FROM users;
      INSERT INTO entry_tags (entry_id, tag_id)
        SELECT entries.id, tags.id FROM entries CROSS JOIN tags WHERE tags.name = 'работа';
    `);

      const snapshot = () =>
        client.query(`
      SELECT users.id AS user_id, users.email, entries.id AS entry_id, entries.text, tags.id AS tag_id, tags.name
      FROM users
      JOIN entries ON entries.user_id = users.id
      JOIN entry_tags ON entry_tags.entry_id = entries.id
      JOIN tags ON tags.id = entry_tags.tag_id
    `);
      const data = (await snapshot()).rows;
      const tagsBefore = (await client.query('SELECT id, name FROM tags ORDER BY id')).rows;

      assert.equal(data.length, 1);
      assert.deepEqual(await migrateBaseline(client), ['001_baseline']);
      await assert.rejects(
        migrateBaseline(client, 'down'),
        /001_baseline has no rollback SQL/,
      );

      assert.deepEqual((await snapshot()).rows, data);
      assert.deepEqual(
        (await client.query('SELECT id, name FROM tags ORDER BY id')).rows,
        tagsBefore,
      );
      assert.deepEqual(
        (await applied(client)).rows.map(({ name }) => name),
        ['001_baseline'],
      );
    });

    await t.test(
      'failed SQL is rolled back and reversible migrations can be undone',
      async (t) => {
        // Ошибка SQL отменяет незаконченную миграцию, обратимые изменения можно откатить.
        const { client } = await useTestSchema(t);
        const directory = await mkdtemp(join(tmpdir(), 'affecta-migrations-'));
        t.after(() => rm(directory, { recursive: true, force: true }));
        await copyFile(baseline, join(directory, '001_baseline.sql'));
        await runMigrations(client, { directory });

        const migration = join(directory, '002_create_example.sql');
        const exampleExists = async () =>
          (
            await client.query(
              "SELECT to_regclass('migration_example') IS NOT NULL AS present",
            )
          ).rows[0].present;
        await writeFile(
          migration,
          'CREATE TABLE migration_example (id INTEGER); SELECT 1 / 0;',
        );
        await assert.rejects(
          runMigrations(client, { directory }),
          /Failed to run 002_create_example.sql \(22012\)/,
        );

        assert.equal(await exampleExists(), false);
        assert.deepEqual(
          (await applied(client)).rows.map(({ name }) => name),
          ['001_baseline'],
        );

        await writeFile(migration, 'CREATE TABLE migration_example (id INTEGER);');
        await writeFile(
          join(directory, '002_create_example.down.sql'),
          'DROP TABLE migration_example;',
        );
        assert.deepEqual(await runMigrations(client, { directory }), ['002_create_example']);
        assert.equal(await exampleExists(), true);
        assert.deepEqual(await runMigrations(client, { direction: 'down', directory }), [
          '002_create_example',
        ]);
        assert.equal(await exampleExists(), false);

        assert.deepEqual(
          (await applied(client)).rows.map(({ name }) => name),
          ['001_baseline'],
        );
      },
    );
  },
);
