import userEvent from '@testing-library/user-event';
import { screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { installApi, makeEntry } from './fixtures/fakeDiaryApi';
import { cleanUpDiary, fillDraft, openDiary } from './fixtures/diaryView';

afterEach(cleanUpDiary);

test('shows care before asking about emotion and keeps the response calm through a retry', async () => {
  // Сигнал API открывает помощь, а повтор подтверждения после неё обходится без анимации.
  const writes = installApi([], {
    failFirstConfirmation: true,
    help: [
      { label: 'Тестовый контакт', number: '000', href: 'tel:000' },
      { label: 'Второй тестовый контакт', number: '001', href: 'tel:001' },
    ],
  });
  const user = userEvent.setup();
  openDiary();

  await fillDraft(user);

  const heading = await screen.findByRole('heading', { name: 'Мне важно, как ты.' });
  expect(document.activeElement).toBe(heading);
  const bubble = within(screen.getByRole('region', { name: 'Призрак' }));
  expect(bubble.getByRole('link', { name: '000' })).toHaveProperty('href', 'tel:000');
  expect(bubble.getByRole('link', { name: '001' })).toHaveProperty('href', 'tel:001');
  expect(bubble.queryByRole('button', { name: 'Да' })).toBeNull();
  expect(bubble.queryByText('«Синтетический ответ»')).toBeNull();
  expect(
    (screen.getByRole('textbox', { name: 'Текст записи' }) as HTMLTextAreaElement).disabled,
  ).toBe(true);

  // После шага заботы возвращаемся к подтверждению эмоции.
  await user.click(bubble.getByRole('button', { name: 'Продолжить запись' }));

  await user.click(bubble.getByRole('button', { name: 'Да' }));
  expect(await bubble.findByRole('alert')).toBeTruthy();

  await user.click(bubble.getByRole('button', { name: 'Повторить' }));
  expect(await bubble.findByText('Понимаю. Грусти тоже нужно место.')).toBeTruthy();
  expect(document.querySelector('[data-diary-tint]')).toBeNull();
  expect(document.querySelector('[data-ghost-state="react"]')).toBeNull();
  expect(writes.slice(-2).map(({ body }) => body)).toEqual([
    { confirm: 'yes', emotion: 'грусть', careShown: true },
    { confirm: 'yes', emotion: 'грусть', careShown: true },
  ]);
});

test('does not show help based on a diary history of difficult emotions', async () => {
  // Несколько грустных записей в истории не включают шаг помощи.
  installApi(
    Array.from({ length: 5 }, (_, index) =>
      makeEntry(
        index + 10,
        'Синтетическая запись для проверки дневника',
        'грусть',
        'yes',
        new Date(),
      ),
    ),
  );
  openDiary();
  const user = userEvent.setup();

  await fillDraft(user);
  expect(await screen.findByRole('button', { name: 'Да' })).toBeTruthy();
  expect(screen.queryByRole('heading', { name: 'Мне важно, как ты.' })).toBeNull();
  expect(screen.queryByText('Последние две недели в записях чаще тяжело')).toBeNull();
});
