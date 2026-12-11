const db = require('./index');

// Keep export creation and bulk deletion ordered without locking diary entries or user rows.
async function withDiaryExportLock(userId, operation) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtext('affecta_diary_exports'), $1)", [userId]);
    const result = await operation(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = withDiaryExportLock;
