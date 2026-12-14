const path = require('node:path');
if (!process.env.DATABASE_URL?.trim()) {
  require('dotenv').config({ path: path.resolve(__dirname, '../../../.env') });
}
if (!process.env.DATABASE_URL?.trim()) {
  console.error('Укажите DATABASE_URL, чтобы прочитать сообщения обратной связи.');
  process.exit(1);
}
const db = require('../db');

async function listFeedback() {
  try {
    const { rows } = await db.query('SELECT id, created_at, name, email, message FROM feedback ORDER BY id DESC');
    process.stdout.write(JSON.stringify(rows, null, 2) + '\n');
  } catch {
    console.error('Не удалось прочитать сообщения обратной связи.');
    process.exitCode = 1;
  } finally {
    await db.end();
  }
}

void listFeedback();
