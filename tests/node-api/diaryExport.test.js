const assert = require('node:assert/strict');
const test = require('node:test');
const { setTimeout: delay } = require('node:timers/promises');
const { createEntryFixture, connectionString } = require('./entries/entryFixture');
const { requireApi } = require('./support');

function bufferResponse(response, callback) {
  const chunks = [];
  response.on('data', (chunk) => chunks.push(chunk));
  response.on('error', callback);
  response.on('end', () => callback(null, Buffer.concat(chunks)));
}

test('diary exports use the owner session and retain background files for 24 hours', {
  skip: !connectionString,
}, async (t) => {
  const { api, client, owner, other, authenticated } = await createEntryFixture(t);
  const { processExports } = requireApi('./src/jobs/diaryExports');

  await t.test('CSV downloads with BOM, local date, tags and advice', async () => {
    // Записи владельца открываются с кириллицей, экранированием, местным временем и сохранённым советом.
    await client.query("UPDATE users SET timezone = 'Pacific/Kiritimati' WHERE id = $1", [owner.id]);
    const { rows: [entry] } = await client.query(
      `INSERT INTO entries (user_id, text, emotion_final, confirm, status, created_at)
       VALUES ($1, $2, 'грусть', 'yes', 'done', NOW())
       RETURNING id,
         to_char(created_at AT TIME ZONE 'Pacific/Kiritimati', 'DD.MM.YYYY') AS date,
         to_char(created_at AT TIME ZONE 'Pacific/Kiritimati', 'HH24:MI') AS time`,
      [owner.id, 'Книга, «Смешарики»\nСказал "ура"'],
    );
    await client.query(
      `INSERT INTO entry_tags (entry_id, tag_id) SELECT $1, id FROM tags WHERE name = 'отдых'`, [entry.id],
    );
    await client.query(
      `INSERT INTO advice_shown (user_id, entry_id, emotion, advice_id, advice_text, cycle)
       VALUES ($1, $2, 'грусть', 'test-advice', 'Тестовый совет', 1)`, [owner.id, entry.id],
    );
    await client.query(
      `INSERT INTO entries (user_id, text, status) VALUES ($1, '=1+2', 'done'),
        ($1, 'Незавершённая запись', 'pending'), ($2, 'Чужая запись', 'done')`, [owner.id, other.id],
    );

    await api.post('/me/export').send({ period: 'month', format: 'csv' }).expect(401);
    await authenticated('post', '/me/export').send({ period: 'unknown', format: 'csv' }).expect(400);
    const { body } = await authenticated('post', '/me/export')
      .send({ period: 'month', format: 'csv' })
      .buffer(true).parse(bufferResponse)
      .expect(200).expect('Content-Type', /text\/csv; charset=utf-8/)
      .expect('Content-Disposition', /attachment; filename="affecta-diary.csv"/)
      .expect('Cache-Control', 'private, no-store');

    assert.deepEqual(body.subarray(0, 3), Buffer.from([0xef, 0xbb, 0xbf]));
    const csv = body.subarray(3).toString('utf8');
    assert.ok(csv.startsWith('"Дата","Время","Тег","Эмоция","Текст","Совет"\r\n'));
    assert.ok(csv.includes(`"${entry.date}","${entry.time}","отдых","Печаль","Книга, «Смешарики»\nСказал ""ура""","Тестовый совет"\r\n`));
    assert.ok(csv.includes(`"'=1+2"`));
    assert.doesNotMatch(csv, /Чужая запись|Незавершённая запись|synthetic legacy entry/);
  });

  await t.test('PDF works immediately and in the background', async () => {
    // Короткий период сразу возвращает PDF, длинный появляется в списке только у владельца.
    const short = await authenticated('post', '/me/export').send({ period: 'week', format: 'pdf' })
      .buffer(true).parse(bufferResponse).expect(200).expect('Content-Type', 'application/pdf');
    assert.equal(short.body.subarray(0, 5).toString(), '%PDF-');

    const { body: { id } } = await authenticated('post', '/me/export')
      .send({ period: 'all', format: 'pdf' }).expect(202);
    await authenticated('get', `/me/export/${id}`).expect(404);
    await authenticated('get', '/me/export', other.id).expect(200, []);
    const { body: [pending] } = await authenticated('get', '/me/export').expect(200);
    assert.equal(pending.status, 'pending');

    await processExports();
    const { body: [job] } = await authenticated('get', '/me/export').expect(200);
    assert.equal(job.status, 'ready');
    const remaining = Date.parse(job.expiresAt) - Date.now();
    assert.ok(remaining > 86_390_000 && remaining <= 86_400_000);
    const { body } = await authenticated('get', `/me/export/${id}`)
      .buffer(true).parse(bufferResponse).expect(200).expect('Content-Type', 'application/pdf');
    assert.equal(body.subarray(0, 5).toString(), '%PDF-');
    const pdf = body.toString('latin1');
    assert.match(pdf, /\/BaseFont \/[A-Z]+\+Onest-Regular/);
    assert.match(pdf, /\/BaseFont \/[A-Z]+\+MontserratAlternates-Bold/);
    assert.match(pdf, /\/BaseFont \/[A-Z]+\+Montserrat(?:Thin)?-Bold/);
    assert.match(pdf, /\/ShadingType 2/);
    await api.get(`/me/export/${id}`).expect(401);
    await authenticated('get', `/me/export/${id}`, other.id).expect(404);

    // По истечении срока файл сразу недоступен, очистка удаляет саму строку.
    await client.query("UPDATE diary_exports SET expires_at = NOW() - INTERVAL '1 second' WHERE id = $1", [id]);
    await authenticated('get', `/me/export/${id}`).expect(404);
    await authenticated('get', '/me/export').expect(200, []);
    await processExports();
    assert.equal((await client.query('SELECT id FROM diary_exports WHERE id = $1', [id])).rowCount, 0);
  });

  await t.test('a worker can reclaim a job after a restart', async () => {
    // Задание с истёкшей блокировкой подхватывается повторно после остановки предыдущего обработчика.
    const { body: { id } } = await authenticated('post', '/me/export')
      .send({ period: 'quarter', format: 'csv' }).expect(202);
    await client.query(
      `UPDATE diary_exports SET status = 'running', attempts = 1, lease_until = NOW() - INTERVAL '1 second'
       WHERE id = $1`, [id],
    );

    await processExports();

    await authenticated('get', `/me/export/${id}`).expect(200);
    const { rows: [job] } = await client.query('SELECT attempts FROM diary_exports WHERE id = $1', [id]);
    assert.equal(job.attempts, 2);
  });

  await t.test('bulk deletion removes exports without deadlocking a confirmation', async () => {
    // Массовое удаление стирает копию и не блокирует строку пользователя, нужную подтверждению записи.
    const { body: { id } } = await authenticated('post', '/me/export')
      .send({ period: 'quarter', format: 'csv' }).expect(202);
    await processExports();
    await authenticated('get', `/me/export/${id}`).expect(200);

    await client.query('BEGIN');
    await client.query('SELECT id FROM entries WHERE user_id = $1 FOR UPDATE', [owner.id]);
    const deletion = authenticated('delete', '/me/entries').then((response) => response);
    try {
      let deletionStarted = false;
      for (let attempt = 0; attempt < 100 && !deletionStarted; attempt++) {
        const { rows: [result] } = await client.query(
          `SELECT EXISTS (
             SELECT 1 FROM pg_locks WHERE locktype = 'advisory' AND granted
               AND classid = hashtext('affecta_diary_exports')::oid AND objid = $1::oid
           ) AS started`, [owner.id],
        );
        deletionStarted = result.started;
        if (!deletionStarted) await delay(10);
      }
      assert.equal(deletionStarted, true);
      await client.query("SET LOCAL lock_timeout = '500ms'");
      await client.query('SELECT id FROM users WHERE id = $1 FOR NO KEY UPDATE', [owner.id]);
    } finally {
      await client.query('ROLLBACK');
      assert.equal((await deletion).status, 204);
    }

    await authenticated('get', `/me/export/${id}`).expect(404);
    assert.equal((await client.query('SELECT id FROM diary_exports WHERE id = $1', [id])).rowCount, 0);
  });
});
