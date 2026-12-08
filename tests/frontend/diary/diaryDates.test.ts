// Даты дневника. Проверяем приветствия при смене времени суток в часовом поясе дневника.
import { expect, test } from 'vitest';
import { greeting } from '../../../frontend/app/shared/helpers/diaryDates';

test('greets according to the diary timezone, with night ending at 05:00', () => {
  // В часовом поясе дневника 04:59 ещё относится к ночи, а в 05:00 начинается утро.
  const timezone = 'Europe/Moscow';
  expect(greeting(new Date('2026-12-08T21:00:00Z'), timezone)).toBe('Доброй ночи!');
  expect(greeting(new Date('2026-12-09T01:59:00Z'), timezone)).toBe('Доброй ночи!');
  expect(greeting(new Date('2026-12-09T02:00:00Z'), timezone)).toBe('Доброе утро!');
  expect(greeting(new Date('2026-12-09T09:00:00Z'), timezone)).toBe('Добрый день!');
  expect(greeting(new Date('2026-12-09T15:00:00Z'), timezone)).toBe('Добрый вечер!');
});
