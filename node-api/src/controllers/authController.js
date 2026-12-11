const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../db');
const { genders } = require('../config/profile');

const TOKEN_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.COOKIE_SECURE === 'true',
  sameSite: 'Lax',
  path: '/',
};

const AB_COOKIE_OPTIONS = {
  secure: process.env.COOKIE_SECURE === 'true',
  sameSite: 'Lax',
  maxAge: 365 * 24 * 60 * 60 * 1000,
  path: '/',
};

function setSessionCookie(res, user) {
  const token = jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.cookie('token', token, { ...TOKEN_COOKIE_OPTIONS, maxAge: 7 * 24 * 60 * 60 * 1000 });
}

function getBrowserTimezone(value) {
  if (typeof value !== 'string' || value.length > 128) return null;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return value;
  } catch {
    return null;
  }
}

exports.register = async (req, res) => {
  const { email, password, timezone, gender = null } = req.body ?? {};
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });
  if (!genders.includes(gender)) return res.status(400).json({ error: 'Недопустимый вариант обращения' });

  try {
    const existing = await db.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length) return res.status(409).json({ error: 'Email already exists' });

    const password_hash = await bcrypt.hash(password, 10);
    const result = await db.query(
      `INSERT INTO users (email, password_hash, timezone, gender)
       VALUES ($1, $2, COALESCE((SELECT name FROM pg_timezone_names WHERE name = $3), 'Europe/Moscow'), $4)
       RETURNING id, email`,
      [email, password_hash, getBrowserTimezone(timezone), gender]
    );
    const user = result.rows[0];

    const ab_variant = user.id % 2 === 0 ? 'b' : 'a';
    await db.query('UPDATE users SET ab_variant = $1 WHERE id = $2', [ab_variant, user.id]);

    setSessionCookie(res, user);
    res.cookie('ab', ab_variant, AB_COOKIE_OPTIONS);
    res.status(201).json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.login = async (req, res) => {
  const { email, password, timezone } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  try {
    const result = await db.query('SELECT * FROM users WHERE email = $1', [email]);
    const user = result.rows[0];
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });

    const browserTimezone = getBrowserTimezone(timezone);
    if (browserTimezone && browserTimezone !== user.timezone) {
      await db.query(
        'UPDATE users SET timezone = $2 WHERE id = $1 AND EXISTS (SELECT 1 FROM pg_timezone_names WHERE name = $2)',
        [user.id, browserTimezone]
      );
    }

    setSessionCookie(res, user);
    res.cookie('ab', user.ab_variant, AB_COOKIE_OPTIONS);
    res.json({ message: 'Logged in' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
};

exports.logout = (req, res) => {
  res.clearCookie('token', TOKEN_COOKIE_OPTIONS);
  res.json({ message: 'Logged out' });
};

exports.TOKEN_COOKIE_OPTIONS = TOKEN_COOKIE_OPTIONS;
