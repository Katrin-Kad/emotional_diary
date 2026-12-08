import userEvent from '@testing-library/user-event';
import { screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { installApi } from './fixtures/fakeDiaryApi';
import { cleanUpDiary, fillDraft, openDiary } from './fixtures/diaryView';

afterEach(cleanUpDiary);

test('opens advice after confirmation and shows its saved rating in the diary after reopening', async () => {
  // Оценка совета сохраняется после повторного открытия, а ответ о настроении можно отправить повторно после ошибки.
  const writes = installApi([], {
    failFirstMood: true,
    advice: {
      id: 'test:1',
      text: 'Тестовый совет для проверки интерфейса',
      opened: false,
      rating: null,
    },
  });
  const user = userEvent.setup();
  const close = openDiary();

  await fillDraft(user);
  expect(screen.queryByRole('button', { name: 'Есть совет на такой случай' })).toBeNull();
  await user.click(await screen.findByRole('button', { name: 'Да' }));
  await user.click(await screen.findByRole('button', { name: 'Есть совет на такой случай' }));
  expect(await screen.findByText('Тестовый совет для проверки интерфейса')).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Как ты сейчас?' })).toBeNull();

  await user.click(screen.getByRole('button', { name: 'Не очень' }));
  expect(await screen.findByText('Понял. В следующий раз предложу другой.')).toBeTruthy();
  expect(writes.slice(-2)).toEqual([
    { method: 'POST', path: '/advice/test%3A1/open', body: { entryId: 8 } },
    { method: 'POST', path: '/advice/test%3A1/rate', body: { entryId: 8, rating: 'down' } },
  ]);

  // После оценки можно ответить на вопрос о настроении и повторить запрос после ошибки.
  const question = await screen.findByRole('region', { name: 'Как ты сейчас?' });
  await user.click(within(question).getByRole('button', { name: 'Легче' }));
  expect(await within(question).findByRole('alert')).toHaveProperty(
    'textContent',
    'Не получилось сохранить, попробуй ещё раз',
  );

  await user.click(within(question).getByRole('button', { name: 'Повторить' }));
  expect(await within(question).findByRole('status')).toHaveProperty(
    'textContent',
    'Спасибо, это помогает понять, что правда помогает.',
  );
  expect(writes.slice(-2)).toEqual([
    { method: 'POST', path: '/entries/8/mood', body: { value: 1 } },
    { method: 'POST', path: '/entries/8/mood', body: { value: 1 } },
  ]);

  await user.click(within(question).getByRole('button', { name: 'Закрыть' }));
  expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Текст записи' }));

  close();

  // После повторного открытия видно сохранённую оценку совета.
  const closeReloaded = openDiary();
  await user.click(await screen.findByRole('button', { name: 'Совет' }));
  expect(await screen.findByText('Отмечено: не очень')).toBeTruthy();

  closeReloaded();
});

test('offers an optional mood question after a short wait without advice', async () => {
  // Без совета вопрос появляется по таймеру, и его можно пропустить.
  const writes = installApi();
  const user = userEvent.setup();
  openDiary();

  await fillDraft(user);
  await user.click(await screen.findByRole('button', { name: 'Да' }));
  expect(screen.queryByRole('heading', { name: 'Как ты сейчас?' })).toBeNull();
  const question = await screen.findByRole(
    'region',
    { name: 'Как ты сейчас?' },
    { timeout: 5000 },
  );

  await user.click(within(question).getByRole('button', { name: 'Пропустить' }));
  expect(await within(question).findByRole('status')).toHaveProperty(
    'textContent',
    'Хорошо. Запись сохранена.',
  );
  expect(writes.at(-1)).toEqual({
    method: 'POST',
    path: '/entries/8/mood',
    body: { value: null },
  });

  await user.click(within(question).getByRole('button', { name: 'Закрыть' }));
  expect(screen.queryByRole('region', { name: 'Как ты сейчас?' })).toBeNull();
}, 10000);
