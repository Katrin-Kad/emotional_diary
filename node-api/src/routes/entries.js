const router = require('express').Router();
const authMiddleware = require('../middleware/auth');
const validateEntryText = require('../middleware/validateEntryText');
const entries = require('../controllers/entriesController');

router.post('/', authMiddleware, validateEntryText, entries.createEntry);
router.get('/', authMiddleware, entries.getEntries);
router.get('/good', authMiddleware, entries.getGoodEntries);
router.get('/:id', authMiddleware, entries.getEntry);
router.patch('/:id/confirm', authMiddleware, entries.confirmEntry);
router.post('/:id/mood', authMiddleware, entries.saveMood);
router.post('/:id/good', authMiddleware, entries.saveGoodEntry);
router.get('/:id/good-memory', authMiddleware, entries.getGoodMemory);
router.delete('/:id', authMiddleware, entries.deleteEntry);

module.exports = router;
