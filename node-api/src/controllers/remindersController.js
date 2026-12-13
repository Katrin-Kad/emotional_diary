const db = require('../db');
const { getVapidDetails, readSubscription, validEndpoint } = require('../services/diaryPush');

function endpoint(handler) {
  return async (req, res) => {
    res.set('Cache-Control', 'private, no-store');
    try {
      return await handler(req, res);
    } catch {
      console.error('Diary reminder operation failed');
      return res.status(500).json({ error: 'Не удалось сохранить напоминания' });
    }
  };
}

exports.config = endpoint((_req, res) => res.json({ publicKey: getVapidDetails()?.publicKey ?? null }));

exports.status = endpoint(async (req, res) => {
  const { endpoint: address } = req.body ?? {};
  if (!validEndpoint(address)) return res.sendStatus(400);
  const { rows: [subscription] } = await db.query(
    `SELECT to_char(delivery_time, 'HH24:MI') AS time
     FROM push_subscriptions WHERE endpoint = $1 AND user_id = $2`,
    [new URL(address).href, req.user.id],
  );
  return res.json({ time: subscription?.time ?? null });
});

exports.save = endpoint(async (req, res) => {
  const { subscription, time } = req.body ?? {};
  const data = readSubscription(subscription);
  if (!data || typeof time !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return res.sendStatus(400);
  if (!getVapidDetails()) return res.sendStatus(503);

  const { rowCount } = await db.query(
    `INSERT INTO push_subscriptions (endpoint, user_id, p256dh, auth, delivery_time)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (endpoint) DO UPDATE SET p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth,
       delivery_time = EXCLUDED.delivery_time, version = gen_random_uuid()
     WHERE push_subscriptions.user_id = EXCLUDED.user_id`,
    [data.endpoint, req.user.id, data.p256dh, data.auth, time],
  );
  return res.sendStatus(rowCount ? 204 : 409);
});

exports.remove = endpoint(async (req, res) => {
  const { endpoint: address } = req.body ?? {};
  if (!validEndpoint(address)) return res.sendStatus(400);
  await db.query('DELETE FROM push_subscriptions WHERE endpoint = $1 AND user_id = $2', [
    new URL(address).href, req.user.id,
  ]);
  return res.sendStatus(204);
});
