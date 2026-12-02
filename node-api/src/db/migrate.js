const { readdir, readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { Client } = require('pg');

const MIGRATIONS_DIR = join(__dirname, '../../migrations');
const MIGRATION_FILE = /^\d{3}_[a-z][a-z0-9_]*\.sql$/;

class MigrationError extends Error {}

function errorCode(error) {
  return /^[A-Z0-9_]+$/.test(error.code ?? '') ? ` (${error.code})` : '';
}

async function runMigrations(client, { direction = 'up', directory = MIGRATIONS_DIR } = {}) {
  if (direction !== 'up' && direction !== 'down') {
    throw new MigrationError('Usage: npm run migrate -- [up|down]');
  }

  const migrations = (await readdir(directory))
    .filter((name) => MIGRATION_FILE.test(name))
    .map((name) => name.slice(0, -4))
    .sort();
  const numbers = migrations.map((name) => name.slice(0, 3));
  if (!migrations.length || new Set(numbers).size !== migrations.length) {
    throw new MigrationError('Expected numbered migrations with unique numbers');
  }

  await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
  try {
    await client.query("SELECT pg_advisory_xact_lock(hashtext('affecta'), hashtext('schema_migrations'))");
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `);
    const { rows } = await client.query('SELECT name FROM schema_migrations ORDER BY name');
    const applied = rows.map(({ name }) => name);
    if (applied.some((name, index) => name !== migrations[index])) {
      throw new MigrationError('Applied migrations do not match the ordered SQL files');
    }

    const selected = direction === 'up' ? migrations.slice(applied.length) : applied.slice(-1);
    for (const name of selected) {
      const file = direction === 'up' ? `${name}.sql` : `${name}.down.sql`;
      try {
        const sql = await readFile(join(directory, file), 'utf8');
        await client.query(sql);
        if (direction === 'up') {
          await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
        } else {
          await client.query('DELETE FROM schema_migrations WHERE name = $1', [name]);
        }
      } catch (error) {
        if (direction === 'down' && error.code === 'ENOENT') {
          throw new MigrationError(`Migration ${name} has no rollback SQL`, { cause: error });
        }
        throw new MigrationError(`Failed to run ${file}${errorCode(error)}`, { cause: error });
      }
    }
    await client.query('COMMIT');
    return selected;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  }
}

async function main() {
  require('dotenv').config();
  const [direction = 'up', ...extra] = process.argv.slice(2);
  if (extra.length || (direction !== 'up' && direction !== 'down')) {
    throw new MigrationError('Usage: npm run migrate -- [up|down]');
  }
  if (!process.env.DATABASE_URL?.trim()) {
    throw new MigrationError('DATABASE_URL is required to run migrations');
  }

  const client = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 10000 });
  try {
    await client.connect();
    const names = await runMigrations(client, { direction });
    if (names.length) {
      const operation = direction === 'up' ? 'Applied migrations' : 'Rolled back migration';
      console.log(`${operation}: ${names.join(', ')}`);
    } else {
      console.log(direction === 'up' ? 'No pending migrations' : 'No applied migrations');
    }
  } finally {
    await client.end();
  }
}

if (require.main === module) {
  main().catch((error) => {
    const message = error instanceof MigrationError ? error.message : `Database migration failed${errorCode(error)}`;
    console.error(message);
    process.exitCode = 1;
  });
}

module.exports = { runMigrations };
