const path = require('node:path');
const { Worker } = require('node:worker_threads');
const db = require('../db');
const { exportEntries } = require('../services/diaryExportFiles');

function renderInWorker(data, format) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(path.join(__dirname, 'renderDiaryExport.js'), { workerData: { data, format } });
    worker.once('message', (file) => {
      if (file) resolve(Buffer.from(file.buffer, file.byteOffset, file.byteLength));
      else reject(new Error('Diary export could not be rendered'));
    });
    worker.once('error', reject);
    worker.once('exit', (code) => reject(new Error(`Diary export worker exited before sending a file (${code})`)));
  });
}

async function processExports() {
  await db.query('DELETE FROM diary_exports WHERE expires_at <= NOW()');
  await db.query(`UPDATE diary_exports SET status = 'failed', lease_until = NULL
                  WHERE status = 'running' AND lease_until <= NOW() AND attempts >= 3`);

  const { rows: [job] } = await db.query(
    `UPDATE diary_exports SET status = 'running', lease_until = NOW() + INTERVAL '5 minutes',
             attempts = attempts + 1
     WHERE id = (
       SELECT id FROM diary_exports WHERE expires_at > NOW()
         AND (status = 'pending' OR (status = 'running' AND lease_until <= NOW()))
       ORDER BY created_at, id FOR UPDATE SKIP LOCKED LIMIT 1
     )
     RETURNING id, user_id, period, format, created_at, attempts`,
  );
  if (!job) return;

  try {
    const data = await exportEntries(job.user_id, job.period, job.created_at);
    if (!data) return;
    const file = await renderInWorker(data, job.format);
    await db.query(
      `UPDATE diary_exports SET status = 'ready', file = $3, lease_until = NULL,
               expires_at = NOW() + INTERVAL '24 hours'
       WHERE id = $1 AND attempts = $2 AND status = 'running' AND expires_at > NOW()`,
      [job.id, job.attempts, file],
    );
  } catch {
    console.error('Diary export generation failed');
    await db.query(
      `UPDATE diary_exports SET status = 'failed', lease_until = NULL
       WHERE id = $1 AND attempts = $2 AND status = 'running'`,
      [job.id, job.attempts],
    );
  }
}

function startDiaryExports() {
  let processing = false;
  async function tick() {
    if (processing) return;
    processing = true;
    try {
      await processExports();
    } catch {
      console.error('Diary export worker failed');
    } finally {
      processing = false;
    }
  }

  void tick();
  setInterval(tick, 3000).unref();
}

module.exports = { processExports, startDiaryExports };
