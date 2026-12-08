const router = require('express').Router();
const db = require('../db');
const auth = require('../middleware/auth');

function updateAdvice(ratingAction) {
  return async (req, res) => {
    const { entryId, rating } = req.body ?? {};
    const { id } = req.params;
    if (!Number.isInteger(entryId) || entryId < 1 || entryId > 2147483647 || !id || id.length > 200
      || (ratingAction && rating !== 'up' && rating !== 'down')) {
      return res.status(400).json({ error: 'Invalid advice action' });
    }
    try {
      const params = [req.user.id, entryId, id];
      if (ratingAction) params.push(rating);
      const { rows: [advice] } = await db.query(
        `WITH updated AS (
         UPDATE advice_shown a
         SET opened = true${ratingAction ? `,
             rating = $4,
             rated_at = CASE WHEN a.rating IS DISTINCT FROM $4 THEN CURRENT_TIMESTAMP ELSE a.rated_at END` : ''}
         FROM entries e
         WHERE a.user_id = $1 AND a.entry_id = $2 AND a.advice_id = $3
           AND e.id = a.entry_id AND e.user_id = a.user_id
           AND e.emotion_final = a.emotion AND e.confirm IN ('yes', 'own')
         RETURNING a.entry_id, a.advice_id AS id, a.advice_text AS text, a.opened, a.rating
       ), logged AS (
         UPDATE response_log log SET advice_opened = updated.opened, advice_rating = updated.rating
         FROM updated WHERE log.entry_id = updated.entry_id AND log.advice_id = updated.id
       )
       SELECT id, text, opened, rating FROM updated`,
        params
      );
      if (!advice) return res.status(404).json({ error: 'Advice not found' });
      res.json(advice);
    } catch {
      console.error('Failed to update diary advice');
      res.status(500).json({ error: 'Server error' });
    }
  };
}

router.post('/:id/open', auth, updateAdvice(false));
router.post('/:id/rate', auth, updateAdvice(true));

module.exports = router;
