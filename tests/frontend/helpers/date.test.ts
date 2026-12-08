// Календарные даты. Проверяем границы суток и расчёт даты месяц назад по часовому поясу.
import { afterEach, expect, test, vi } from 'vitest';
import { localDate, monthAgo } from '../../../frontend/app/shared/helpers/date';

afterEach(() => vi.useRealTimers());

test('the diary uses the selected zone to find the calendar day', () => {
  // Один и тот же момент может попадать на разные дни в разных поясах.
  const evening = new Date('2020-06-05T19:30:00Z');
  const afterMidnightInMoscow = new Date('2020-06-05T21:30:00Z');

  expect(localDate('Europe/Moscow', evening)).toBe('2020-06-05');
  expect(localDate('Europe/Moscow', afterMidnightInMoscow)).toBe('2020-06-06');
  expect(localDate('America/New_York', afterMidnightInMoscow)).toBe('2020-06-05');
});

test('the trend range goes back 30 calendar days from the selected zone', () => {
  // Диапазон графика отсчитывается по местным календарным дням.
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2020-03-31T21:30:00Z'));
  expect(monthAgo('Europe/Moscow')).toBe('2020-03-02');
  expect(monthAgo('America/New_York')).toBe('2020-03-01');
});
