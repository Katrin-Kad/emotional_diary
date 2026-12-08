const assert = require('node:assert/strict');
const { test } = require('node:test');
const template = require('../src/db/advice.ru.json');
const { customAdvice } = require('../src/db/seedAdvice');

test('the advice template has a slot for every diary tag and emotion', async () => {
  const emotions = (await require('../src/db/emotions')).map(({ name }) => name).sort();
  const tags = ['друзья', 'здоровье', 'отношения', 'отдых', 'работа', 'семья', 'учёба'];
  assert.deepEqual(Object.keys(template.byTag).sort(), tags.sort());
  for (const group of [template.byEmotion, ...Object.values(template.byTag)]) {
    assert.deepEqual(Object.keys(group).sort(), emotions);
    for (const slots of Object.values(group)) {
      assert.ok(slots.length >= 5);
      assert.ok(slots.every((slot) => typeof slot === 'string'));
    }
  }
});

test('empty content is skipped and filled slots keep stable identifiers', () => {
  const draft = { byEmotion: { грусть: [' ', ' Synthetic A '] }, byTag: { работа: { грусть: ['Synthetic B'] } } };
  assert.deepEqual(customAdvice(draft), [
    { id: 'custom:no-tag:грусть:2', tag: null, emotion: 'грусть', text: 'Synthetic A' },
    { id: 'custom:работа:грусть:1', tag: 'работа', emotion: 'грусть', text: 'Synthetic B' },
  ]);
});
