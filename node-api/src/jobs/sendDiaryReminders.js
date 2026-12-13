const cron = require('node-cron');
const { getVapidDetails, sendDueReminders } = require('../services/diaryPush');

function startDiaryReminders() {
  if (!getVapidDetails()) return null;

  return cron.schedule('*/5 * * * *', async ({ date }) => {
    try {
      await sendDueReminders(date);
    } catch {
      console.error('Diary reminder schedule failed');
    }
  }, { timezone: 'UTC', noOverlap: true, name: 'diary-reminders' });
}

module.exports = startDiaryReminders;
