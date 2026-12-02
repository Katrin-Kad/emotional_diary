const router = require('express').Router();
const authMiddleware = require('../middleware/auth');
const validateEntryText = require('../middleware/validateEntryText');
const nlpService = require('../services/nlpService');

router.post('/', authMiddleware, validateEntryText, async (req, res) => {
  const { text } = req.body;
  try {
    const result = await nlpService.analyzeEmotion(text);
    res.json(result);
  } catch {
    console.error('Failed to analyze diary entry');
    res.status(503).json({ error: 'NLP service unavailable' });
  }
});

module.exports = router;
