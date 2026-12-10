const router = require('express').Router();
const authMiddleware = require('../middleware/auth');
const stats = require('../controllers/statsController');

router.get('/', authMiddleware, stats.getPeriodStats);
router.get('/week', authMiddleware, stats.getWeek);

module.exports = router;
