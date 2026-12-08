import userEvent from '@testing-library/user-event';
import { screen, within } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { installApi, makeEntry } from './fixtures/fakeDiaryApi';
import { cleanUpDiary, fillDraft, openDiary } from './fixtures/diaryView';

afterEach(cleanUpDiary);

test('saves a happy entry in the jar and shows the saved state in the entry details', async () => {
  // Сохранение из облачка добавляет цитату и показывается в карточке этой записи.
  const writes = installApi([], { guess: 'счастье' });
  const user = userEvent.setup();
  openDiary();

  await fillDraft(user);
  await user.click(await screen.findByRole('button', { name: 'Да' }));
  const ghost = within(screen.getByRole('region', { name: 'Призрак' }));

  await user.click(await ghost.findByRole('button', { name: 'В копилку хорошего' }));
  expect(
    ((await ghost.findByRole('button', { name: 'В копилке хорошего' })) as HTMLButtonElement)
      .disabled,
  ).toBe(true);

  const aside = within(screen.getByRole('complementary', { name: 'Дополнительно' }));
  expect(
    (await aside.findByText('«Синтетический ответ»')).classList.contains('ym-hide-content'),
  ).toBe(true);

  await user.click(screen.getByRole('button', { name: 'Открыть запись' }));
  expect(await screen.findByRole('button', { name: 'В копилке хорошего' })).toBeTruthy();
  expect(writes.filter(({ path }) => path.endsWith('/good'))).toHaveLength(1);
});

test.each([true, false])(
  'allows a memory only after rating and only with a saved quote (%s)',
  async (hasQuote) => {
    // Воспоминание доступно только после оценки совета и при непустой копилке.
    const savedEntry = {
      ...makeEntry(2, 'Хороший тестовый момент', 'счастье', 'own', new Date()),
      savedGood: true,
    };
    installApi(hasQuote ? [savedEntry] : [], {
      advice: { id: 'test:memory', text: 'Тестовый совет', opened: false, rating: null },
    });
    const user = userEvent.setup();

    openDiary();

    await fillDraft(user);
    await user.click(await screen.findByRole('button', { name: 'Да' }));
    const ghost = within(screen.getByRole('region', { name: 'Призрак' }));
    const linkName = 'Вспомнить хороший момент';
    expect(ghost.queryByRole('button', { name: linkName })).toBeNull();
    await user.click(await ghost.findByRole('button', { name: 'Есть совет на такой случай' }));

    expect(ghost.queryByRole('button', { name: linkName })).toBeNull();
    await user.click(await ghost.findByRole('button', { name: 'Не очень' }));
    await ghost.findByText('Понял. В следующий раз предложу другой.');
    if (hasQuote) {
      await user.click(await ghost.findByRole('button', { name: linkName }));
      const memory = await ghost.findByText('Из твоей копилки: «Хороший тестовый момент»');
      expect(memory.classList.contains('ym-hide-content')).toBe(true);
      expect(ghost.queryByRole('button', { name: linkName })).toBeNull();
    } else {
      expect(ghost.queryByRole('button', { name: linkName })).toBeNull();
    }
  },
);

test('starts breathing only on request during the response to fear', async () => {
  // Упражнение при страхе запускается только по явному нажатию.
  installApi([], { guess: 'страх' });
  const user = userEvent.setup();
  openDiary();

  await fillDraft(user);
  await user.click(await screen.findByRole('button', { name: 'Да' }));
  const start = await screen.findByRole('button', { name: 'Подышать вместе' });
  expect(document.querySelector('[data-ghost-state="breath"]')).toBeNull();

  await user.click(start);
  expect(document.querySelector('[data-ghost-state="breath"]')).toBeTruthy();
  expect(screen.getByText('Вдох — 4 секунды, выдох — 6 секунд')).toBeTruthy();
});
