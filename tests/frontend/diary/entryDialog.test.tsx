import userEvent from '@testing-library/user-event';
import { screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { installApi } from './fixtures/fakeDiaryApi';
import { cleanUpDiary, fillDraft, openDiary } from './fixtures/diaryView';

afterEach(cleanUpDiary);

test('asks before confirming the guess, preserves the placeholder and masks the quote and record', async () => {
  // Запись с выбранным тегом проходит обычное подтверждение и остаётся скрытой от Метрики.
  const writes = installApi();
  const user = userEvent.setup();
  const close = openDiary();
  expect(await screen.findByText('Сегодня пока пусто. Как прошёл день?')).toBeTruthy();
  const field = screen.getByRole('textbox', { name: 'Текст записи' });
  expect(field.classList.contains('ym-disable-keys')).toBe(true);
  expect(field.getAttribute('placeholder')).toMatch(/Что сегодня произошло/);

  // При смене тега предыдущий сбрасывается, повторное нажатие снимает выбор.
  const work = await screen.findByRole('button', { name: 'работа' });
  const family = screen.getByRole('button', { name: 'семья' });

  await user.click(work);
  await user.click(family);
  expect(work.getAttribute('aria-pressed')).toBe('false');
  await user.click(family);
  expect(family.getAttribute('aria-pressed')).toBe('false');
  await user.click(work);

  await user.type(field, 'Синтетическая запись');
  await user.click(screen.getByRole('button', { name: 'Сохранить запись' }));

  // До подтверждения запись видна только в облачке призрака.
  expect(
    (await screen.findByText('«Синтетическая запись»')).classList.contains('ym-hide-content'),
  ).toBe(true);
  expect((field as HTMLTextAreaElement).disabled).toBe(true);
  expect(document.querySelector('[data-diary-tint]')).toBeNull();
  expect(screen.queryByText('Синтетическая запись')).toBeNull();

  await user.click(await screen.findByRole('button', { name: 'Да' }));

  expect(
    (await screen.findByText('Синтетическая запись')).classList.contains('ym-hide-content'),
  ).toBe(true);
  expect(await screen.findByText('Понимаю. Грусти тоже нужно место.')).toBeTruthy();
  expect(writes).toEqual([
    {
      method: 'POST',
      path: '/entries',
      body: { text: 'Синтетическая запись', tag: 'работа' },
    },
    {
      method: 'PATCH',
      path: '/entries/8/confirm',
      body: { confirm: 'yes', emotion: 'грусть' },
    },
  ]);

  // Повторное открытие дневника восстанавливает подсказку последней эмоции.
  const updatedPlaceholder = 'Грусти тоже нужно место. Что ещё на душе?';
  await screen.findByPlaceholderText(updatedPlaceholder);

  close();
  const closeReloaded = openDiary();
  expect(await screen.findByPlaceholderText(updatedPlaceholder)).toBeTruthy();

  closeReloaded();
});

test('retries confirmation with the same id when the second request fails', async () => {
  // После ошибки отправляется тот же ответ по тому же идентификатору записи.
  const writes = installApi([], { failFirstConfirmation: true });
  const user = userEvent.setup();
  const close = openDiary();

  await user.type(screen.getByRole('textbox', { name: 'Текст записи' }), 'Повтор сохранения');
  await user.click(screen.getByRole('button', { name: 'Сохранить запись' }));
  await user.click(await screen.findByRole('button', { name: 'Да' }));
  expect(await screen.findByRole('alert')).toHaveProperty(
    'textContent',
    'Не получилось сохранить, попробуй ещё раз',
  );
  expect(document.querySelector('[data-diary-tint]')).toBeNull();
  expect(screen.queryByText('Повтор сохранения')).toBeNull();

  await user.click(screen.getByRole('button', { name: 'Повторить' }));
  expect(await screen.findByText('Повтор сохранения')).toBeTruthy();
  expect(writes.map(({ method, path }) => [method, path])).toEqual([
    ['POST', '/entries'],
    ['PATCH', '/entries/8/confirm'],
    ['PATCH', '/entries/8/confirm'],
  ]);
  expect(writes[1].body).toEqual(writes[2].body);

  close();
});

test('keeps the form locked and delays the effect until the server confirms the chosen emotion', async () => {
  // Пока запросы не завершились, запись закрыта для ввода, а эмоциональный отклик ещё не включён.
  let releaseCreate = () => {};
  let releaseConfirm = () => {};
  const beforeCreated = new Promise<void>((resolve) => {
    releaseCreate = resolve;
  });
  const beforeConfirmed = new Promise<void>((resolve) => {
    releaseConfirm = resolve;
  });
  const writes = installApi([], { beforeCreated, beforeConfirmed });
  const user = userEvent.setup();
  const close = openDiary();

  await fillDraft(user);
  expect(await screen.findByText('Читаю запись…')).toBeTruthy();
  expect(document.querySelector('[data-ghost-state="think"]')).toBeTruthy();
  expect(
    (screen.getByRole('button', { name: 'Сохранить запись' }) as HTMLButtonElement).disabled,
  ).toBe(true);
  expect(document.querySelector('[data-diary-tint]')).toBeNull();

  // Первый запрос вернул догадку. Пользователь выбирает свою эмоцию, второй запрос ещё ждём.
  releaseCreate();
  await user.click(await screen.findByRole('button', { name: 'Нет, другое' }));
  await screen.findByText('Какая эмоция ближе?');
  await user.click(screen.getByRole('button', { name: 'Назад' }));
  await user.click(await screen.findByRole('button', { name: 'Нет, другое' }));
  await user.click(screen.getByRole('button', { name: 'Счастье' }));

  expect(await screen.findByText('Сохраняю…')).toBeTruthy();
  expect(document.querySelector('[data-ghost-state="react"]')).toBeNull();
  expect(document.querySelector('[data-diary-tint]')).toBeNull();
  expect(screen.queryByText('Синтетический ответ')).toBeNull();

  // После ответа сервера появляется отклик. Новый черновик его не перезапускает.
  releaseConfirm();
  expect(await screen.findByText('Как здорово! Пусть такого будет больше.')).toBeTruthy();
  expect(document.querySelector('[data-ghost-state="react"]')).toBeTruthy();
  expect(writes[1].body).toEqual({ confirm: 'own', emotion: 'счастье' });

  const tint = document.querySelector('[data-diary-tint]');
  expect(tint).toBeTruthy();
  const start = tint?.getAttribute('style');

  await user.type(screen.getByRole('textbox', { name: 'Текст записи' }), 'Новый черновик');
  expect(document.querySelector('[data-diary-tint]')).toBe(tint);
  expect(tint?.getAttribute('style')).toBe(start);

  close();
});

test('uses the server alternatives when confidence is low and offers all emotions separately', async () => {
  // При низкой уверенности проверяем предложенные эмоции, общий список и переход назад.
  const writes = installApi([], { needsChoice: true });
  const user = userEvent.setup();
  const close = openDiary();

  await fillDraft(user);
  await screen.findByText('Не уверен, что понял. Что ближе?');
  expect(screen.queryByRole('button', { name: 'Счастье' })).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Другое…' }));
  expect(screen.getByRole('button', { name: 'Счастье' })).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Назад' }));
  await user.click(screen.getByRole('button', { name: 'Страх' }));

  expect(await screen.findByText('Похоже, тревожно. Давай по шагам.')).toBeTruthy();
  expect(writes[1].body).toEqual({ confirm: 'own', emotion: 'страх' });

  close();
});

test.each(['грусть', null] as const)(
  'can answer later with guess %s and no effect',
  async (guess) => {
    // Отложенный ответ сохраняет запись без анимации как с догадкой NLP, так и без неё.
    const writes = installApi([], { guess });
    const user = userEvent.setup();
    const close = openDiary();

    await fillDraft(user);
    if (!guess) {
      await screen.findByText('Не уверен, что понял. Что ближе?');
      expect(screen.getByRole('button', { name: 'Отвращение' })).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Нейтрально' })).toBeTruthy();
      expect(screen.queryByRole('button', { name: 'Другое…' })).toBeNull();
    }

    await user.click(await screen.findByRole('button', { name: 'Ответить позже' }));
    expect(await screen.findByText('Хорошо, вернёмся позже.')).toBeTruthy();
    expect(await screen.findByText('Синтетический ответ')).toBeTruthy();
    expect(writes[1].body).toEqual({ confirm: 'later' });
    expect(document.querySelector('[data-diary-tint]')).toBeNull();
    expect(document.querySelector('[data-ghost-state="react"]')).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Понятно' }));
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Текст записи' }));

    close();
  },
);
