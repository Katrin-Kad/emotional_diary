const assert = require('node:assert/strict');
const { execFile } = require('node:child_process');
const { join } = require('node:path');
const { test } = require('node:test');
const { promisify } = require('node:util');
const { apiDirectory } = require('./support');
const { createEntryFixture, connectionString } = require('./entries/entryFixture');

const runFile = promisify(execFile);
const message = { name: 'Тестовое обращение', email: 'therapist@example.test', message: 'Синтетическое сообщение', consent: true };

test('feedback accepts human submissions, ignores the trap and rate limits requests', {
  skip: !connectionString,
}, async (t) => {
  process.env.TRUST_PROXY = '1';
  const { api, client } = await createEntryFixture(t);
  const post = (ip) => api.post('/feedback').set('X-Forwarded-For', ip);

  await t.test('a public submission stores only the submitted contact and message', async () => {
    // Посетитель без аккаунта отправляет форму и может оставить поле обращения пустым.
    await post('192.0.2.1').send(message).expect(204);
    await post('192.0.2.1').send({ ...message, name: '' }).expect(204);

    const { rows } = await client.query('SELECT name, email, message FROM feedback ORDER BY id');
    assert.deepEqual(rows, [
      { name: message.name, email: message.email, message: message.message },
      { name: null, email: message.email, message: message.message },
    ]);
  });

  await t.test('the trap looks successful without persisting and validation rejects bad input', async () => {
    // Заполненная ловушка возвращает обычный ответ, записи нет. Согласие и формат почты проверяет сервер.
    await post('192.0.2.2').send({ ...message, website: 'bot.example.test' }).expect(204);
    await post('192.0.2.2').send({ ...message, consent: false }).expect(400);
    await post('192.0.2.2').send({ ...message, email: 'invalid' }).expect(400);
    await post('192.0.2.2').send({ ...message, message: '   ' }).expect(400);

    assert.equal((await client.query('SELECT id FROM feedback')).rowCount, 2);
  });

  await t.test('the sixth request is rejected independently for each IP', async () => {
    // Шестая заявка с одного адреса блокируется до вставки, отдельный адрес сохраняет заявку.
    for (let attempt = 0; attempt < 5; attempt++) {
      await post('192.0.2.3').send(message).expect(204);
    }

    const limited = await post('192.0.2.3').send(message).expect(429);
    assert.ok(Number(limited.headers['retry-after']) > 0);
    await post('192.0.2.4').send(message).expect(204);

    assert.equal((await client.query('SELECT id FROM feedback')).rowCount, 8);
  });

  await t.test('the CLI prints stored messages newest first', async () => {
    // Команда читает сообщения из тестовой базы и выводит последнее первым.
    const { stdout } = await runFile(process.execPath, [join(apiDirectory, 'src/cli/listFeedback.js')], {
      env: process.env,
    });

    const listed = JSON.parse(stdout);
    assert.equal(listed.length, 8);
    assert.equal(listed[0].message, message.message);
    assert.equal(listed.at(-1).name, message.name);
    assert.ok(Number(listed[0].id) > Number(listed.at(-1).id));
  });
});
