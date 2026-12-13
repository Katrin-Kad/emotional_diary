const webPush = require('web-push');
const db = require('../db');

const payload = JSON.stringify({ body: 'Как прошёл день? Можно записать пару слов' });
const providerHosts = new Set([
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'web.push.apple.com',
]);

function validEndpoint(endpoint) {
  if (typeof endpoint !== 'string' || endpoint.length > 2048) return false;
  try {
    const url = new URL(endpoint);
    return url.protocol === 'https:' && !url.port && !url.username && !url.password && !url.hash
      && (providerHosts.has(url.hostname) || url.hostname.endsWith('.push.apple.com')
        || url.hostname.endsWith('.notify.windows.com'));
  } catch {
    return false;
  }
}

function validKey(key, bytes) {
  return typeof key === 'string' && /^[A-Za-z0-9_-]+$/.test(key)
    && Buffer.from(key, 'base64url').length === bytes;
}

function readSubscription(subscription) {
  const { endpoint, keys } = subscription ?? {};
  if (!validEndpoint(endpoint) || !validKey(keys?.p256dh, 65) || !validKey(keys?.auth, 16)) return null;
  return { endpoint: new URL(endpoint).href, p256dh: keys.p256dh, auth: keys.auth };
}

function getVapidDetails() {
  const { VAPID_SUBJECT: subject, VAPID_PUBLIC_KEY: publicKey, VAPID_PRIVATE_KEY: privateKey } = process.env;
  if (!validKey(publicKey, 65) || !validKey(privateKey, 32)) return null;
  try {
    const protocol = new URL(subject).protocol;
    if (protocol !== 'mailto:' && protocol !== 'https:') return null;
    return { subject, publicKey, privateKey };
  } catch {
    return null;
  }
}

async function sendDueReminders(at, send = webPush.sendNotification.bind(webPush)) {
  const vapidDetails = getVapidDetails();
  if (!vapidDetails) return;

  const { rows } = await db.query(
    `WITH local_times AS (
       SELECT s.endpoint, s.version, s.delivery_time, s.last_sent_on,
              $1::timestamptz AT TIME ZONE u.timezone AS local_now
       FROM push_subscriptions s JOIN users u ON u.id = s.user_id
     ), due AS (
       SELECT *, local_now::date - (local_now::time < delivery_time)::int AS reminder_day
       FROM local_times
     )
     SELECT endpoint, version, reminder_day::text AS day FROM due
     WHERE (last_sent_on IS NULL OR last_sent_on < reminder_day)
       AND reminder_day + delivery_time > local_now - INTERVAL '5 minutes'
     ORDER BY endpoint`,
    [at],
  );

  for (let offset = 0; offset < rows.length; offset += 10) {
    await Promise.all(rows.slice(offset, offset + 10).map(async ({ endpoint, version, day }) => {
      // Claim just before sending. A deleted or updated subscription does not match this version.
      const { rows: [keys] } = await db.query(
        `UPDATE push_subscriptions SET last_sent_on = $3::date
         WHERE endpoint = $1 AND version = $2 AND (last_sent_on IS NULL OR last_sent_on < $3::date)
         RETURNING p256dh, auth`,
        [endpoint, version, day],
      );
      if (!keys) return;
      try {
        await send({ endpoint, keys }, payload, { vapidDetails, TTL: 300, timeout: 10000 });
      } catch (error) {
        if (error.statusCode === 410) {
          await db.query('DELETE FROM push_subscriptions WHERE endpoint = $1 AND version = $2', [endpoint, version]);
        } else {
          console.error('Diary reminder delivery failed');
        }
      }
    }));
  }
}

module.exports = { getVapidDetails, readSubscription, sendDueReminders, validEndpoint };
