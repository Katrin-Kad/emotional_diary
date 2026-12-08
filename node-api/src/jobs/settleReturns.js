const cron = require('node-cron');
const db = require('../db');
const { settleReturns } = require('../services/responseLog');

function startReturnJob() {
  const job = cron.schedule('0 3 * * *', async () => {
    try {
      await settleReturns(db);
    } catch {
      console.error('Failed to calculate diary returns');
    }
  }, { timezone: 'Europe/Moscow', noOverlap: true, name: 'diary-returns' });

  // Finalize expired windows after downtime without waiting for the next nightly run.
  void job.execute().catch(() => console.error('Failed to start diary returns calculation'));
  return job;
}

module.exports = startReturnJob;
