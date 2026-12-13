const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const validateEntryText = require('../middleware/validateEntryText');
const emotions = require('../db/emotions');
const { analyzeEmotion } = require('../services/nlpService');
const { previewAdvice } = require('../services/adviceService');

const limit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Пробные разборы на этот час закончились.' },
});

router.post('/', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
}, limit, validateEntryText, async (req, res) => {
  try {
    const analysis = await analyzeEmotion(req.body.text);
    const emotion = (await emotions).find(({ name }) => name === analysis?.emotion)?.name;
    if (emotion) {
      return res.json({ emotion, advice: await previewAdvice(emotion) });
    }
  } catch {
    // The guest text and upstream response must never appear in errors or logs.
  }
  return res.status(503).json({ error: 'Сейчас не получилось подсказать эмоцию. Попробуй ещё раз.' });
});

module.exports = router;
