import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import { baseApi } from '../../../frontend/app/shared/api/baseApi';
import { readGuestDraft, storeGuestDraft } from '../../../frontend/app/shared/helpers/guestDraft';
import { store } from '../../../frontend/app/shared/store';
import { setSession } from '../../../frontend/app/shared/store/auth/authSlice';
import { installApi } from '../diary/fixtures/fakeDiaryApi';
import { openPage, setupRouteTests } from '../routing/routeView';

const text = '  Синтетическая ситуация.\nМне было грустно.  ';
setupRouteTests();
beforeEach(() => {
  sessionStorage.clear();
  store.dispatch(baseApi.util.resetApiState());
});

function previewResponse(status: number) {
  installApi();
  const original = fetch;
  const guestRequest = vi.fn();
  vi.stubGlobal('fetch', async (request: Request) => {
    if (new URL(request.url).pathname !== '/try') return original(request);
    guestRequest(await request.json());
    const body = status === 200 ? { emotion: 'грусть', advice: 'Тестовый совет' } : {};
    return Response.json(body, { status });
  });
  return guestRequest;
}

test('the preview carries the original text to registration', async () => {
  // Анализ показывает эмоцию и совет, а регистрация получает исходный текст из той же вкладки.
  const posted = previewResponse(200);
  const user = userEvent.setup();
  const router = await openPage('/');
  const input = await screen.findByRole('textbox', { name: 'Попробуй прямо сейчас' });
  await user.type(input, text.replace('\n', '{enter}'));

  await user.click(screen.getByRole('button', { name: 'Подсказать эмоцию' }));
  expect(await screen.findByText('Тестовый совет')).toBeTruthy();
  expect(posted).toHaveBeenCalledWith({ text });
  expect(readGuestDraft()).toBeNull();

  await user.click(screen.getByRole('button', { name: 'Сохранить запись' }));

  expect(await screen.findByRole('button', { name: 'Зарегистрироваться' })).toBeTruthy();
  expect(router.state.location.pathname).toBe('/signup');
  expect(new URLSearchParams(router.state.location.search).get('next')).toBe('/diary?from=try');
  expect(readGuestDraft()?.text).toBe(text);
});

test('the limit keeps the text and offers a gentle signup', async () => {
  // Ответ 429 оставляет текст доступным и предлагает аккаунт с тем же черновиком.
  previewResponse(429);
  const user = userEvent.setup();
  await openPage('/');
  const input = await screen.findByRole<HTMLTextAreaElement>('textbox', { name: 'Попробуй прямо сейчас' });
  await user.type(input, 'Текст у лимита');

  await user.click(screen.getByRole('button', { name: 'Подсказать эмоцию' }));

  expect(await screen.findByText(/Пробные разборы на этот час закончились/)).toBeTruthy();
  expect(input.value).toBe('Текст у лимита');
  await user.click(screen.getByRole('button', { name: 'Создать аккаунт' }));
  expect(await screen.findByRole('button', { name: 'Зарегистрироваться' })).toBeTruthy();
  expect(readGuestDraft()?.text).toBe('Текст у лимита');
});

test('the diary imports the guest draft once and allows a later identical entry', async () => {
  // Импорт очищает черновик, а намеренная повторная запись с тем же текстом получает обычный запрос.
  store.dispatch(setSession({ timezone: 'Europe/Moscow' }));
  const writes = installApi();
  const user = userEvent.setup();
  storeGuestDraft(text);
  const guestDraftId = readGuestDraft()?.id;

  await openPage('/diary?from=try');

  const confirm = await screen.findByRole('button', { name: 'Да' });
  await waitFor(() => expect(readGuestDraft()).toBeNull());
  expect(writes.filter(({ method, path }) => method === 'POST' && path === '/entries'))
    .toEqual([{ method: 'POST', path: '/entries', body: { text, tag: null, guestDraftId } }]);

  await user.click(confirm);
  const input = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Текст записи' });
  await waitFor(() => expect(input.disabled).toBe(false));
  await user.type(input, text.replace('\n', '{enter}'));
  await user.click(screen.getByRole('button', { name: 'Сохранить запись' }));

  await waitFor(() => expect(writes.filter(({ method, path }) => method === 'POST' && path === '/entries')).toHaveLength(2));
  expect(writes.filter(({ method, path }) => method === 'POST' && path === '/entries')[1].body)
    .toEqual({ text: text.trim(), tag: null });
});
