const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const auth = require('../middleware/auth');
const me = require('../controllers/meController');
const reminders = require('../controllers/remindersController');
const diaryExports = require('../controllers/diaryExportsController');

const passwordAttempts = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Слишком много запросов. Попробуй позже.' },
});

router.use(auth);
router.post('/export', diaryExports.create);
router.get('/export', diaryExports.list);
router.get('/export/:id', diaryExports.download);
router.get('/reminders', reminders.config);
router.post('/reminders/status', reminders.status);
router.put('/reminders', reminders.save);
router.delete('/reminders', reminders.remove);
router.get('/settings', me.getSettings);
router.patch('/settings', me.patchSettings);
router.patch('/password', passwordAttempts, me.changePassword);
router.delete('/entries', me.deleteEntries);
router.delete('/account', passwordAttempts, me.deleteAccount);

module.exports = router;
