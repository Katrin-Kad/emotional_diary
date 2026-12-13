const assert = require('node:assert/strict');
const test = require('node:test');
const { createEntryFixture, connectionString } = require('./entries/entryFixture');
const { requireApi } = require('./support');

function syntheticSubscription(name) {
  return {
    endpoint: 'https://fcm.googleapis.com/fcm/send/' + name,
    keys: { p256dh: Buffer.alloc(65, 1).toString('base64url'), auth: Buffer.alloc(16, 2).toString('base64url') },
  };
}

test('reminders are managed per device and delivered in the account time zone', {
  skip: !connectionString,
}, async (t) => {
  const { api, client, owner, other, authenticated } = await createEntryFixture(t);
  const { sendDueReminders } = requireApi('./src/services/diaryPush');
  const keys = requireApi('web-push').generateVAPIDKeys();
  process.env.VAPID_SUBJECT = 'mailto:local-test@example.test';
  process.env.VAPID_PUBLIC_KEY = keys.publicKey;
  process.env.VAPID_PRIVATE_KEY = keys.privateKey;

  const first = syntheticSubscription('first');
  const second = syntheticSubscription('second');
  const expired = syntheticSubscription('expired');
  const midnight = syntheticSubscription('midnight');

  await t.test('subscription details stay with the owner and can be removed', async () => {
    // Без сессии доступ закрыт. Другой владелец не может прочитать, захватить или удалить подписку.
    await api.get('/me/reminders').expect(401);
    await authenticated('get', '/me/reminders').expect(200, { publicKey: keys.publicKey });
    await authenticated('put', '/me/reminders')
      .send({ subscription: first, time: '21:02' }).expect(204);
    await authenticated('post', '/me/reminders/status')
      .send({ endpoint: first.endpoint }).expect(200, { time: '21:02' });
    await authenticated('post', '/me/reminders/status', other.id)
      .send({ endpoint: first.endpoint }).expect(200, { time: null });
    await authenticated('put', '/me/reminders', other.id)
      .send({ subscription: first, time: '21:00' }).expect(409);
    await authenticated('delete', '/me/reminders', other.id).send({ endpoint: first.endpoint }).expect(204);
    await authenticated('post', '/me/reminders/status')
      .send({ endpoint: first.endpoint }).expect(200, { time: '21:02' });

    await authenticated('put', '/me/reminders')
      .send({ subscription: { ...second, endpoint: 'https://example.test/invalid' }, time: '22:00' }).expect(400);
    await authenticated('put', '/me/reminders')
      .send({ subscription: second, time: '99:10' }).expect(400);
    await authenticated('put', '/me/reminders')
      .send({ subscription: second, time: '22:00' }).expect(204);
    await authenticated('delete', '/me/reminders').send({ endpoint: second.endpoint }).expect(204);

    await authenticated('post', '/me/reminders/status')
      .send({ endpoint: second.endpoint }).expect(200, { time: null });
  });

  await t.test('the five-minute scheduler sends once, removes 410 and handles midnight', async () => {
    // Время считается по поясу аккаунта. Два запуска не дублируют отправку, а ответ 410 удаляет подписку.
    await client.query("UPDATE users SET timezone = 'Europe/Moscow' WHERE id = $1", [owner.id]);
    await client.query("UPDATE users SET timezone = 'Asia/Kolkata' WHERE id = $1", [other.id]);
    await authenticated('put', '/me/reminders')
      .send({ subscription: expired, time: '21:03' }).expect(204);
    await authenticated('put', '/me/reminders', other.id)
      .send({ subscription: midnight, time: '23:59' }).expect(204);
    const sent = [];
    async function send(subscription, content) {
      sent.push({ endpoint: subscription.endpoint, content: JSON.parse(content) });
      if (subscription.endpoint === expired.endpoint) throw { statusCode: 410 };
    }

    await sendDueReminders(new Date('2026-12-12T18:00:00Z'), send);
    assert.deepEqual(sent, []);
    const due = new Date('2026-12-12T18:05:00Z');
    await Promise.all([sendDueReminders(due, send), sendDueReminders(due, send)]);
    assert.deepEqual(sent.map(({ endpoint }) => endpoint).sort(), [first.endpoint, expired.endpoint].sort());
    assert.ok(sent.every(({ content }) => content.body === 'Как прошёл день? Можно записать пару слов'));
    await authenticated('post', '/me/reminders/status')
      .send({ endpoint: expired.endpoint }).expect(200, { time: null });

    await sendDueReminders(new Date('2026-12-12T18:30:00Z'), send);
    assert.equal(sent.at(-1).endpoint, midnight.endpoint);
    await sendDueReminders(new Date('2026-12-13T18:05:00Z'), send);
    assert.equal(sent.filter(({ endpoint }) => endpoint === first.endpoint).length, 2);
    assert.equal(sent.filter(({ endpoint }) => endpoint === expired.endpoint).length, 1);
  });

  await t.test('changing or disabling a queued reminder prevents stale delivery', async () => {
    // Пока первая пачка ждёт отправки, отключаем подписку из следующей пачки.
    const queued = Array.from({ length: 11 }, (_, i) => syntheticSubscription('queued-' + String(i).padStart(2, '0')));
    for (const subscription of queued) {
      await authenticated('put', '/me/reminders').send({ subscription, time: '18:10' }).expect(204);
    }
    const last = queued.at(-1);
    let releaseBatch;
    const batch = new Promise((resolve) => { releaseBatch = resolve; });
    let started;
    const firstStarted = new Promise((resolve) => { started = resolve; });
    const sent = [];
    const delivery = sendDueReminders(new Date('2026-12-12T15:10:00Z'), async ({ endpoint }) => {
      sent.push(endpoint);
      started();
      await batch;
    });
    try {
      await firstStarted;
      await authenticated('delete', '/me/reminders').send({ endpoint: last.endpoint }).expect(204);
    } finally {
      releaseBatch();
      await delivery;
    }

    assert.equal(sent.length, 10);
    assert.ok(!sent.includes(last.endpoint));
  });

  await t.test('a delayed 410 does not remove a replacement subscription', async () => {
    // Старый ответ от сервиса не должен удалить новую подписку с тем же адресом.
    const replaced = syntheticSubscription('replaced');
    const due = new Date('2026-12-12T16:30:00Z');
    await authenticated('put', '/me/reminders').send({ subscription: replaced, time: '19:30' }).expect(204);
    let releaseFailure;
    const failure = new Promise((resolve) => { releaseFailure = resolve; });
    let started;
    const sending = new Promise((resolve) => { started = resolve; });
    const delivery = sendDueReminders(due, async () => {
      started();
      await failure;
      throw { statusCode: 410 };
    });
    try {
      await sending;
      await authenticated('delete', '/me/reminders').send({ endpoint: replaced.endpoint }).expect(204);
      await authenticated('put', '/me/reminders').send({ subscription: replaced, time: '20:00' }).expect(204);
    } finally {
      releaseFailure();
      await delivery;
    }

    await authenticated('post', '/me/reminders/status')
      .send({ endpoint: replaced.endpoint }).expect(200, { time: '20:00' });
  });
});
