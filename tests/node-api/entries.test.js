// Контракт API записей и интеграционные сценарии дневника.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { requireApi } = require('./support');
const { createEntryFixture, connectionString } = require('./entries/entryFixture');
const checkEntryConfirmation = require('./entries/checkEntryConfirmation');
const checkWeekAndAdvice = require('./entries/checkWeekAndAdvice');
const checkGoodJar = require('./entries/checkGoodJar');
const checkCareAndResponseLog = require('./entries/checkCareAndResponseLog');

test('Swagger publishes the two-step diary API', async () => {
  // Документация описывает отправку записи, подтверждение и связанные действия.
  const { paths, components } = requireApi('./src/swagger');
  assert.ok(
    paths['/entries'].post.requestBody.content['application/json'].schema.properties.tag,
  );
  assert.ok(paths['/entries'].post.responses[201]);
  assert.ok(paths['/entries/{id}/confirm'].patch.responses[404]);
  assert.deepEqual(components.schemas.PendingEntry.required, [
    'id',
    'guess',
    'confidence',
    'top3',
    'alarm',
    'needsChoice',
  ]);

  assert.deepEqual(components.schemas.EntryReaction.required, [
    'empathy',
    'placeholder',
    'advice',
  ]);
  const mood = paths['/entries/{id}/mood'].post;
  assert.deepEqual(mood.requestBody.content['application/json'].schema.properties.value.enum, [
    -1,
    0,
    1,
    null,
  ]);
  assert.ok(mood.responses[404]);

  assert.ok(paths['/entries/good'].get.responses[200]);
  assert.ok(paths['/entries/{id}/good'].post.responses[404]);
  assert.ok(paths['/entries/{id}/good-memory'].get.responses[404]);
  assert.ok(paths['/advice/{id}/open'].post.responses[200]);
  assert.ok(paths['/advice/{id}/rate'].post.responses[404]);
});

test(
  'diary entries are completed in two steps',
  { skip: !connectionString && 'Set TEST_DATABASE_URL to a test database' },
  async (t) => {
    // Сценарии идут по порядку. После проверки сбоя NLP остаётся выключенным для проверок шага заботы и журнала.
    const fixture = await createEntryFixture(t);
    await checkEntryConfirmation(t, fixture);
    await checkWeekAndAdvice(t, fixture);
    await checkGoodJar(t, fixture);
    await checkCareAndResponseLog(t, fixture);
  },
);
