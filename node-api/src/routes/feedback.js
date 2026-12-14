const router = require('express').Router();
const { rateLimit } = require('express-rate-limit');
const db = require('../db');

const limit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Достигнут лимит сообщений на этот час. Попробуйте позже.' },
});

router.post('/', limit, async (req, res) => {
  const { name = '', email, message, consent, website = '' } = req.body ?? {};
  if (website !== '') return res.sendStatus(204);
  if (typeof name !== 'string' || typeof email !== 'string' || typeof message !== 'string' || consent !== true) {
    return res.status(400).json({ error: 'Проверьте поля и подтвердите согласие.' });
  }
  const normalized = { name: name.trim(), email: email.trim(), message: message.trim() };
  if ([...normalized.name].length > 120 || normalized.email.length > 254
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized.email)
    || !normalized.message || [...normalized.message].length > 3000) {
    return res.status(400).json({ error: 'Проверьте имя, почту и сообщение.' });
  }

  try {
    await db.query('INSERT INTO feedback (name, email, message) VALUES ($1, $2, $3)', [
      normalized.name || null, normalized.email, normalized.message,
    ]);
    return res.sendStatus(204);
  } catch {
    console.error('Failed to store feedback');
    return res.status(500).json({ error: 'Не удалось отправить сообщение. Попробуйте ещё раз.' });
  }
});

module.exports = router;
