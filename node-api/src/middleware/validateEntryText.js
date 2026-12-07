const MAX_ENTRY_LENGTH = 5000;

module.exports = (req, res, next) => {
  const { text } = req.body ?? {};
  if (typeof text !== 'string' || !text.trim()) {
    return res.status(400).json({ error: 'Text is required' });
  }
  if ([...text].length > MAX_ENTRY_LENGTH) {
    return res.status(400).json({ error: 'Запись должна содержать не больше 5000 символов.' });
  }
  next();
};
