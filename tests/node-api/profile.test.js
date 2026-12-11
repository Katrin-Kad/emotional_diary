const assert = require('node:assert/strict');
const { test } = require('node:test');
const { requireApi } = require('./support');
const { createEntryFixture, connectionString } = require('./entries/entryFixture');

const bcrypt = requireApi('bcrypt');
const previousPassword = 'synthetic-old-password';
const nextPassword = 'synthetic-new-password';

test('profile settings and account operations are restricted to the owner', {
  skip: !connectionString && 'Set TEST_DATABASE_URL to a test database',
}, async (t) => {
  // Два владельца позволяют проверить, что операции затрагивают только текущий аккаунт.
  const fixture = await createEntryFixture(t);
  const { api, authenticated, client, owner, other } = fixture;
  const passwordHash = await bcrypt.hash(previousPassword, 4);
  await client.query('UPDATE users SET password_hash = $2 WHERE id = $1', [owner.id, passwordHash]);

  await t.test('migration drops the personal name and retains existing gender', async () => {
    // Старое имя исчезает из схемы, а ранее выбранный пол доступен в профиле.
    const { rows } = await client.query(
      "SELECT column_name FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'users'",
    );
    assert.equal(rows.some(({ column_name }) => column_name === 'name'), false);
    assert.ok(rows.some(({ column_name }) => column_name === 'gender'));

    await api.get('/me/settings').expect(401);
    await authenticated('get', '/me/settings').expect(200, {
      response_mode: 'full',
      reminders: { enabled: false },
      gender: 'Женский',
      maskedEmail: 'o•••••@example.test',
    });
  });

  await t.test('registration saves the selected form of address', async () => {
    // Пол сохраняется при регистрации, а ранее поддержанные запросы без поля остаются допустимыми.
    const { body: registered } = await api.post('/auth/register').send({
      email: 'registration@example.test',
      password: previousPassword,
      gender: 'Мужской',
    }).expect(201);

    const { body: settings } = await authenticated('get', '/me/settings', registered.id).expect(200);
    assert.equal(settings.gender, 'Мужской');

    await api.post('/auth/register').send({
      email: 'invalid-gender@example.test',
      password: previousPassword,
      gender: 'invalid',
    }).expect(400);
  });

  await t.test('partial profile updates preserve unrelated settings and ignore invalid values', async () => {
    // Новый режим, напоминания и обращение сохраняются независимо.
    await authenticated('patch', '/me/settings').send({ response_mode: 'off' }).expect(200);
    await authenticated('patch', '/me/settings').send({ reminders: { enabled: true }, gender: null }).expect(200);
    await authenticated('patch', '/me/settings').send({ response_mode: 'invalid' }).expect(400);

    await authenticated('get', '/me/settings').expect(200, {
      response_mode: 'off',
      reminders: { enabled: true },
      gender: null,
      maskedEmail: 'o•••••@example.test',
    });

    const { body: separate } = await authenticated('get', '/me/settings', other.id).expect(200);
    assert.equal(separate.response_mode, 'full');
  });

  await t.test('password change requires the current password', async () => {
    // Неверный старый пароль не меняет хеш. После смены подходит новый пароль.
    await authenticated('patch', '/me/password')
      .send({ currentPassword: 'wrong', newPassword: nextPassword }).expect(403);
    await authenticated('patch', '/me/password')
      .send({ currentPassword: previousPassword, newPassword: nextPassword }).expect(204);

    await api.post('/auth/login').send({ email: 'owner@example.test', password: previousPassword }).expect(401);
    await api.post('/auth/login').send({ email: 'owner@example.test', password: nextPassword }).expect(200, { message: 'Logged in' });
  });

  await t.test('disabled reaction still saves the confirmed emotion and skips advice', async () => {
    // Выключенный отклик оставляет возможность подтвердить эмоцию и сохранить запись.
    const { body } = await fixture.create({ tag: 'работа' }).expect(201);

    await fixture.confirm(body.id, { confirm: 'yes' }).expect(200, { empathy: null, placeholder: null, advice: null });
    await authenticated('get', '/entries/' + body.id).expect(({ body: entry }) => {
      assert.equal(entry.emotion, 'грусть');
      assert.equal(entry.status, 'done');
    });
    const storedMode = () => client.query('SELECT settings_mode FROM response_log WHERE entry_id = $1', [body.id]);
    assert.equal((await storedMode()).rows[0].settings_mode, 'off');

    // Уточнение эмоции после смены режима сохраняет режим первого отклика в журнале.
    await authenticated('patch', '/me/settings').send({ response_mode: 'calm' }).expect(200);
    await fixture.confirm(body.id, { confirm: 'own', emotion: 'счастье' }).expect(200);
    assert.equal((await storedMode()).rows[0].settings_mode, 'off');
  });

  await t.test('deleting entries leaves the account and other owners alone', async () => {
    // Очистка дневника удаляет только записи этого пользователя.
    const { body: otherEntry } = await fixture.create({}, other.id).expect(201);

    await authenticated('delete', '/me/entries').expect(204);

    await authenticated('get', '/me/settings').expect(200);
    assert.equal((await client.query('SELECT id FROM entries WHERE user_id = $1', [owner.id])).rowCount, 0);
    assert.equal((await client.query('SELECT id FROM entries WHERE id = $1', [otherEntry.id])).rowCount, 1);
  });

  await t.test('account deletion requires a password and cascades to response records', async () => {
    // Ошибка пароля сохраняет данные. Удаление аккаунта очищает запись и её журнал отклика.
    const { body } = await fixture.create().expect(201);
    await fixture.confirm(body.id, { confirm: 'yes' }).expect(200);
    const logRows = () => client.query('SELECT entry_id FROM response_log WHERE entry_id = $1', [body.id]);

    await authenticated('delete', '/me/account').send({ password: 'wrong' }).expect(403);
    assert.equal((await logRows()).rowCount, 1);

    const deleted = await authenticated('delete', '/me/account').send({ password: nextPassword }).expect(204);
    assert.match(deleted.headers['set-cookie'][0], /^token=;/u);
    assert.equal((await logRows()).rowCount, 0);
    assert.equal((await client.query('SELECT id FROM entries WHERE user_id = $1', [owner.id])).rowCount, 0);
    await authenticated('get', '/me/settings').expect(401);
    await authenticated('get', '/me/settings', other.id).expect(200);
  });
});
