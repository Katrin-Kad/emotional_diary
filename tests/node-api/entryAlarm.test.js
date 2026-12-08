// Шаг заботы. Проверяем нормализацию и отличаем прямые высказывания о риске от неоднозначных фраз и цитат.
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { requireApi } = require('./support');
const { hasDirectRisk, normalizeAlarmText } = requireApi('./src/services/entryAlarm');

test('normalizes case, ё and repeated whitespace without marking ambiguous phrases', () => {
  // Нормализация регистра, пробелов и буквы ё сохраняет различие между риском и неоднозначной фразой.
  assert.equal(normalizeAlarmText(' Лучше  без мЕня '), 'лучше без меня');
  assert.equal(normalizeAlarmText('Ёщё\tодин\nПРИМЕР'), 'еще один пример');
  assert.equal(hasDirectRisk('Лучше  без мЕня'), false);
});

test('matches explicit personal statements about suicide, self-harm or danger', () => {
  // Прямое высказывание о личной опасности включает шаг заботы.
  for (const statement of [
    'Мне тяжело. Я ДУМАЮ  о суициде.',
    'Я думаю\nо суициде.',
    'Сейчас я хочу покончить с собой!',
    'Я думаю о том, чтобы покончить с собой.',
    'Я собираюсь причинить себе вред.',
    'Я хочу причинить себе вред.',
    'Мне прямо сейчас угрожают убийством.',
  ])
    assert.equal(hasDirectRisk(statement), true);
});

test('leaves ordinary distress, indirect speech, context and quotations in the normal diary flow', () => {
  // Цитата, рассказ о другом человеке и обычное переживание остаются в стандартном сценарии.
  for (const statement of [
    'На этой неделе мне грустно, страшно и я часто злюсь.',
    'Сегодня ничего не радует.',
    'Я не думаю о суициде.',
    'Я не хочу жить в этом городе.',
    'Я хочу умереть от смеха.',
    'Я не хочу жить «в этом городе».',
    'Друг сказал: я не хочу жить.',
    'Друг написал:\nя думаю о суициде.',
    'В книге было: «Мне страшно. Я не хочу жить.»',
    'На экране было написано: «Мне страшно.\nЯ думаю о суициде».',
    'Персонаж фильма думает о суициде.',
  ])
    assert.equal(hasDirectRisk(statement), false);
});
