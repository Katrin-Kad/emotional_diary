const bcrypt = require('bcrypt');
const db = require('../db');
const withDiaryExportLock = require('../db/withDiaryExportLock');
const { genders } = require('../config/profile');
const { TOKEN_COOKIE_OPTIONS } = require('./authController');

const modes = ['full', 'calm', 'off'];
const fields = ['response_mode', 'reminders', 'gender'];

function profile({ email, gender, settings }) {
  const at = email.lastIndexOf('@');
  const maskedEmail = at > 0 ? email[0] + '•••••' + email.slice(at) : '•••••';
  return { ...settings, gender, maskedEmail };
}

function readPatch(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const keys = Object.keys(body);
  if (!keys.length || keys.some((key) => !fields.includes(key))) return null;

  const { gender, response_mode, reminders } = body;
  if (Object.hasOwn(body, 'gender') && !genders.includes(gender)) return null;
  if (Object.hasOwn(body, 'response_mode') && !modes.includes(response_mode)) return null;
  if (Object.hasOwn(body, 'reminders') && (
    !reminders || typeof reminders !== 'object' || typeof reminders.enabled !== 'boolean'
    || Object.keys(reminders).some((key) => key !== 'enabled')
  )) return null;

  return { gender, settings: { response_mode, reminders } };
}

function endpoint(handler) {
  return async (req, res) => {
    try {
      return await handler(req, res);
    } catch {
      console.error('Profile operation failed');
      return res.status(500).json({ error: 'Не удалось выполнить действие' });
    }
  };
}

exports.getSettings = endpoint(async (req, res) => {
  const { rows: [user] } = await db.query('SELECT email, gender, settings FROM users WHERE id = $1', [req.user.id]);
  return user ? res.json(profile(user)) : res.sendStatus(401);
});

exports.patchSettings = endpoint(async (req, res) => {
  const patch = readPatch(req.body);
  if (!patch) return res.status(400).json({ error: 'Недопустимые настройки' });

  const { rows: [user] } = await db.query(
    `UPDATE users SET settings = settings || $2::jsonb,
                      gender = CASE WHEN $3::boolean THEN $4 ELSE gender END
     WHERE id = $1 RETURNING email, gender, settings`,
    [req.user.id, JSON.stringify(patch.settings), patch.gender !== undefined, patch.gender ?? null],
  );
  return user ? res.json(profile(user)) : res.sendStatus(401);
});

async function currentHash(id, password) {
  if (typeof password !== 'string' || !password) return null;
  const { rows: [user] } = await db.query('SELECT password_hash FROM users WHERE id = $1', [id]);
  return user && await bcrypt.compare(password, user.password_hash) ? user.password_hash : null;
}

function incorrectPassword(res) {
  return res.status(403).json({ error: 'Пароль не подходит' });
}

exports.changePassword = endpoint(async (req, res) => {
  const { currentPassword, newPassword } = req.body ?? {};
  if (typeof newPassword !== 'string' || newPassword.length < 6 || Buffer.byteLength(newPassword) > 72) {
    return res.status(400).json({ error: 'Новый пароль должен быть от 6 символов и занимать не больше 72 байт' });
  }
  const hash = await currentHash(req.user.id, currentPassword);
  if (!hash) return incorrectPassword(res);

  const next = await bcrypt.hash(newPassword, 10);
  const { rowCount } = await db.query(
    'UPDATE users SET password_hash = $3 WHERE id = $1 AND password_hash = $2',
    [req.user.id, hash, next],
  );
  return rowCount ? res.sendStatus(204) : incorrectPassword(res);
});

exports.deleteEntries = endpoint(async (req, res) => {
  await withDiaryExportLock(req.user.id, async (client) => {
    await client.query('DELETE FROM diary_exports WHERE user_id = $1', [req.user.id]);
    await client.query('DELETE FROM entries WHERE user_id = $1', [req.user.id]);
  });
  return res.sendStatus(204);
});

exports.deleteAccount = endpoint(async (req, res) => {
  const hash = await currentHash(req.user.id, req.body?.password);
  if (!hash) return incorrectPassword(res);

  const { rowCount } = await db.query('DELETE FROM users WHERE id = $1 AND password_hash = $2', [req.user.id, hash]);
  if (!rowCount) return incorrectPassword(res);

  res.clearCookie('token', TOKEN_COOKIE_OPTIONS);
  return res.sendStatus(204);
});
