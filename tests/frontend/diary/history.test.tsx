import userEvent from '@testing-library/user-event';
import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { installApi, makeEntry, today } from './fixtures/fakeDiaryApi';
import { cleanUpDiary, openDiary } from './fixtures/diaryView';
import { shiftDay } from '../../../frontend/app/shared/helpers/diaryDates';

afterEach(cleanUpDiary);

test('shows dates in history and the year only across the local year boundary', async () => {
  // Московская полночь определяет дату и необходимость указывать год.
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-01-01T22:00:00Z'));
  installApi([
    makeEntry(3, 'Запись за выбранный день', 'страх', 'yes', new Date('2026-01-01T22:00:00Z')),
    makeEntry(2, 'После местной полуночи', 'страх', 'yes', new Date('2025-12-31T21:05:00Z')),
    makeEntry(1, 'Перед местной полуночью', 'страх', 'yes', new Date('2025-12-31T20:55:00Z')),
  ]);
  const user = userEvent.setup();

  openDiary();
  const day = within(await screen.findByRole('region', { name: 'Сегодня' }));
  expect(await day.findByText('01:00')).toBeTruthy();
  expect(day.queryByText('2 января, 01:00')).toBeNull();

  // В истории время дополняется местной датой.
  await user.click(day.getByRole('link', { name: 'Все записи' }));
  const history = within(await screen.findByRole('region', { name: 'Все записи' }));
  expect(await history.findByText('2 января, 01:00')).toBeTruthy();
  expect(history.getByText('1 января, 00:05')).toBeTruthy();
  expect(history.getByText('31 декабря 2025, 23:55')).toBeTruthy();
});

test('loads history in batches of 20 and keeps its day filter after entry details', async () => {
  // Список добавляет следующую порцию, а выбранный день остаётся при возврате из карточки.
  const prior = shiftDay(today, -1);
  const twoDaysAgo = shiftDay(today, -2);
  installApi([
    makeEntry(30, 'Сегодняшняя запись', 'счастье', 'yes', new Date(`${today}T12:00:00Z`)),
    ...Array.from({ length: 22 }, (_, index) =>
      makeEntry(
        index + 1,
        `Запись за вчера № ${index + 1}`,
        'страх',
        'yes',
        new Date(`${prior}T12:00:00Z`),
      ),
    ),
    makeEntry(29, 'Запись за позавчера', 'грусть', 'yes', new Date(`${twoDaysAgo}T12:00:00Z`)),
  ]);
  const user = userEvent.setup();
  openDiary('/diary/history');

  const history = within(await screen.findByRole('region', { name: 'Все записи' }));
  expect(await history.findByText('Сегодняшняя запись')).toBeTruthy();
  expect(history.getAllByRole('link', { name: 'Подробнее' })).toHaveLength(20);

  // Следующая порция дополняет уже загруженные записи.
  await user.click(history.getByRole('button', { name: 'Показать ещё' }));
  expect(await history.findByText('Запись за позавчера')).toBeTruthy();
  expect(history.getAllByRole('link', { name: 'Подробнее' })).toHaveLength(24);

  await user.click(screen.getByRole('button', { name: 'Предыдущий день' }));
  expect(await history.findByText('Запись за вчера № 1')).toBeTruthy();
  expect(history.queryByText('Сегодняшняя запись')).toBeNull();
  expect(screen.getByLabelText('Дата')).toHaveProperty('value', prior);

  // Возврат из карточки сохраняет выбранную дату.
  await user.click(history.getAllByRole('link', { name: 'Подробнее' })[0]);
  expect(await screen.findByText('Тестовая стратегия')).toBeTruthy();
  await user.click(screen.getByRole('link', { name: 'К списку записей' }));
  expect(await screen.findByText('Запись за вчера № 1')).toBeTruthy();
  expect(screen.getByLabelText('Дата')).toHaveProperty('value', prior);

  fireEvent.change(screen.getByLabelText('Дата'), { target: { value: twoDaysAgo } });
  expect(await screen.findByText('Запись за позавчера')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Следующий день' }));
  expect(await screen.findByText('Запись за вчера № 1')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Все дни' }));
  expect(await screen.findByText('Сегодняшняя запись')).toBeTruthy();
});

test('returns from a record without duplicating history in browser navigation', async () => {
  // После возврата из карточки браузерный «Назад» возвращает на предыдущую страницу.
  installApi([makeEntry(2, 'Проверка возврата', 'грусть', 'yes', new Date())]);
  const user = userEvent.setup();
  openDiary();

  await user.click(await screen.findByRole('link', { name: 'Все записи' }));
  await user.click(await screen.findByRole('link', { name: 'Подробнее' }));
  await user.click(await screen.findByRole('link', { name: 'К списку записей' }));
  expect(await screen.findByRole('region', { name: 'Все записи' })).toBeTruthy();

  await user.click(screen.getByRole('button', { name: 'Назад браузера' }));
  expect(await screen.findByRole('region', { name: 'Сегодня' })).toBeTruthy();
  expect(screen.queryByRole('region', { name: 'Все записи' })).toBeNull();
});
