require('dotenv').config();

if (!process.env.JWT_SECRET?.trim()) {
  console.error('JWT_SECRET is required to start the API server');
  process.exit(1);
}

const app = require('./app');
const initNeo4j = require('./db/initNeo4j');
const startDiaryReminders = require('./jobs/sendDiaryReminders');
const startReturnJob = require('./jobs/settleReturns');
const { startDiaryExports } = require('./jobs/diaryExports');

const PORT = process.env.PORT || 3000;
app.listen(PORT, async () => {
  console.log(`Server running on port ${PORT}`);
  startReturnJob();
  startDiaryReminders();
  startDiaryExports();
  await initNeo4j();
});
