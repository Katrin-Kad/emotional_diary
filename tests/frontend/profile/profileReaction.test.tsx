import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test } from 'vitest';
import { baseApi } from '../../../frontend/app/shared/api/baseApi';
import { store } from '../../../frontend/app/shared/store';
import { setSession } from '../../../frontend/app/shared/store/auth/authSlice';
import { installApi } from '../diary/fixtures/fakeDiaryApi';
import { fillDraft } from '../diary/fixtures/diaryView';
import { openPage, setupRouteTests } from '../routing/routeView';

setupRouteTests();
beforeEach(() => {
  store.dispatch(baseApi.util.resetApiState());
  store.dispatch(setSession({ timezone: 'Europe/Moscow' }));
});

test('the selected response mode is saved and applied in the diary', async () => {
  // После сохранения спокойного режима дневник задаёт вопрос об эмоции без цветового эффекта.
  const writes = installApi();
  const user = userEvent.setup();
  const router = await openPage('/profile');

  await user.click(await screen.findByRole('radio', { name: /Спокойная/ }));
  await waitFor(() => {
    expect((screen.getByRole('radio', { name: /Спокойная/ }) as HTMLInputElement).checked).toBe(true);
  });
  expect(writes).toContainEqual({ method: 'PATCH', path: '/me/settings', body: { response_mode: 'calm' } });

  await router.navigate('/diary');
  await screen.findByRole('textbox', { name: 'Текст записи' });
  await fillDraft(user);
  await user.click(await screen.findByRole('button', { name: 'Да' }));

  expect(await screen.findByText('Понимаю. Грусти тоже нужно место.')).toBeTruthy();
  expect(document.querySelector('[data-diary-tint]')).toBeNull();
  expect(document.querySelector('[aria-label="Призрак"] picture source')).toBeNull();
});

test('the disabled response mode still asks about emotion and saves the answer', async () => {
  // Отключение отклика оставляет вопрос и сохранение, убирая последующий диалог.
  const writes = installApi();
  const user = userEvent.setup();
  const router = await openPage('/profile');

  await user.click(await screen.findByRole('radio', { name: /Выключена/ }));
  await waitFor(() => {
    expect((screen.getByRole('radio', { name: /Выключена/ }) as HTMLInputElement).checked).toBe(true);
  });

  await router.navigate('/diary');
  await screen.findByRole('textbox', { name: 'Текст записи' });
  await fillDraft(user);
  await user.click(await screen.findByRole('button', { name: 'Да' }));

  await screen.findByText('Синтетический ответ');
  expect(writes).toContainEqual({ method: 'PATCH', path: '/entries/8/confirm', body: { confirm: 'yes', emotion: 'грусть' } });
  expect(document.querySelector('[data-dialog-step]')).toBeNull();
});
