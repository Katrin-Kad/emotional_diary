import userEvent from '@testing-library/user-event';
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { installApi, makeEntry, today } from './fixtures/fakeDiaryApi';
import { cleanUpDiary, openDiary } from './fixtures/diaryView';
import { statsApi } from '../../../frontend/app/shared/api/stats/statsApi';
import { shiftDay } from '../../../frontend/app/shared/helpers/diaryDates';

afterEach(cleanUpDiary);

test('selects a day and refines an entry that was saved without a guess', async () => {
  // Запись без догадки можно найти через календарь и вручную подтвердить эмоцию.
  const earlier = shiftDay(today, -1);
  const writes = installApi([
    makeEntry(2, 'Без догадки', null, 'later', new Date()),
    makeEntry(1, 'Запись за вчера', 'страх', 'yes', new Date(`${earlier}T12:00:00Z`)),
  ]);
  const user = userEvent.setup();
  const close = openDiary();

  // Открываем вчерашние записи через календарь.
  await screen.findByText('Без догадки');
  expect(
    await screen.findByPlaceholderText('Что сейчас кажется самым тревожным?'),
  ).toBeTruthy();
  await user.click(await screen.findByRole('button', { name: /Страх/ }));
  expect(await screen.findByText('Запись за вчера')).toBeTruthy();

  // Возвращаемся к сегодняшней записи и выбираем эмоцию.
  const week = screen.getByRole('list', { name: 'Неделя' });
  const currentDay = within(week)
    .getAllByRole('button')
    .find((button) => button.getAttribute('aria-current') === 'date');
  expect(currentDay).toBeTruthy();
  await user.click(currentDay!);
  await user.click(await screen.findByRole('button', { name: 'уточнить' }));
  await user.click(await screen.findByRole('button', { name: 'Счастье' }));
  await user.click(screen.getByRole('button', { name: 'Сохранить эмоцию' }));

  await waitFor(() =>
    expect(writes).toEqual([
      {
        method: 'PATCH',
        path: '/entries/2/confirm',
        body: { emotion: 'счастье', confirm: 'own' },
      },
    ]),
  );
  expect(await screen.findByText('Подтверждено')).toBeTruthy();

  close();
});

test('refinement refreshes the diary list, week and already cached analytics', async () => {
  // Уточнение меняет карточку, недельную полосу и ранее загруженную аналитику.
  const writes = installApi([
    makeEntry(2, 'Запись для уточнения', 'грусть', 'later', new Date()),
  ]);
  const user = userEvent.setup();
  const close = openDiary();

  // Загружаем аналитику до уточнения.
  const query = statsApi.endpoints.getPeriodStats;
  const args = { period: 'all' } as const;
  const existing = close.store.dispatch(query.initiate(args));
  expect((await existing.unwrap()).byEmotion.грусть).toBe(1);
  const week = within(screen.getByRole('list', { name: 'Неделя' }));
  expect(await week.findByRole('button', { name: /Печаль/ })).toBeTruthy();

  await user.click(await screen.findByRole('button', { name: 'уточнить' }));
  expect(await screen.findByRole('heading', { name: 'Уточнить эмоцию' })).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Счастье' }));
  await user.click(screen.getByRole('button', { name: 'Сохранить эмоцию' }));

  // После сохранения список, неделя и аналитика показывают новую эмоцию.
  const diary = within(await screen.findByRole('region', { name: 'Сегодня' }));
  expect(await diary.findByText('Счастье')).toBeTruthy();
  expect(
    await within(screen.getByRole('list', { name: 'Неделя' })).findByRole('button', {
      name: /Счастье/,
    }),
  ).toBeTruthy();

  await waitFor(() =>
    expect(query.select(args)(close.store.getState()).data?.byEmotion).toMatchObject({
      грусть: 0,
      счастье: 1,
    }),
  );
  expect(writes).toEqual([
    {
      method: 'PATCH',
      path: '/entries/2/confirm',
      body: { confirm: 'own', emotion: 'счастье' },
    },
  ]);

  existing.unsubscribe();
  close();
});

test('deletes only after explicit confirmation and allows cancellation and retry', async () => {
  // Удаление требует подтверждения, а при сбое его можно повторить.
  const writes = installApi(
    [makeEntry(2, 'Удаляемая тестовая запись', 'грусть', 'yes', new Date())],
    { failFirstDeletion: true },
  );
  const user = userEvent.setup();
  openDiary('/diary/history');

  // Открываем запись из истории и проверяем фокус в подтверждении.
  await user.click(await screen.findByRole('link', { name: 'Подробнее' }));
  await user.click(await screen.findByRole('button', { name: 'Удалить запись' }));
  const dialog = within(screen.getByRole('group', { name: 'Удалить запись?' }));
  expect(document.activeElement).toBe(dialog.getByRole('button', { name: 'Отмена' }));
  expect(writes).toHaveLength(0);

  // После отмены запись остаётся на месте, фокус возвращается к кнопке.
  await user.click(dialog.getByRole('button', { name: 'Отмена' }));

  expect(screen.getByText('Удаляемая тестовая запись')).toBeTruthy();
  expect(writes).toHaveLength(0);
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Удалить запись' }));

  // Первый запрос завершается ошибкой. Запись всё ещё видна.
  await user.click(screen.getByRole('button', { name: 'Удалить запись' }));
  await user.click(screen.getByRole('button', { name: 'Да' }));

  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(screen.getByText('Удаляемая тестовая запись')).toBeTruthy();

  // После успешного повтора история больше не показывает запись.
  await user.click(screen.getByRole('button', { name: 'Да' }));

  const history = within(await screen.findByRole('region', { name: 'Все записи' }));
  expect(await history.findByText('Записей пока нет.')).toBeTruthy();
  expect(writes).toEqual([
    { method: 'DELETE', path: '/entries/2', body: {} },
    { method: 'DELETE', path: '/entries/2', body: {} },
  ]);
});
