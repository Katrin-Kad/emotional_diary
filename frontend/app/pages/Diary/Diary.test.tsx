import { configureStore } from '@reduxjs/toolkit';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import { baseApi } from '../../shared/api/baseApi';
import type { Entry } from '../../shared/api/entries/entriesApi';
import { localDate } from '../../shared/helpers/date';
import auth, { setSession } from '../../shared/store/auth/authSlice';
import Diary from './Diary';
import { shiftDay } from './diaryDates';

const timezone = 'Europe/Moscow';
const today = localDate(timezone);
const originalRequest = Request;

function installApi(initialEntries: Entry[] = [], failFirstConfirmation = false) {
  const entries = [...initialEntries];
  const writes: { method: string; path: string; body: Record<string, unknown> }[] = [];
  let pending: Entry | undefined;

  vi.stubGlobal('Request', class extends originalRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, 'http://localhost') : input, init);
    }
  });
  vi.stubGlobal('fetch', async (request: Request) => {
    const url = new URL(request.url);
    if (url.pathname === '/tags') return Response.json(['учёба', 'работа', 'семья']);
    if (url.pathname === '/stats/week') {
      const end = url.searchParams.get('end') ?? today;
      return Response.json(Array.from({ length: 7 }, (_, index) => {
        const date = shiftDay(end, index - 6);
        const emotions = entries.filter((entry) => localDate(timezone, new Date(entry.createdAt)) === date)
          .map(({ emotion }) => emotion).filter(Boolean);
        return { date, emotions, today: date === today };
      }));
    }
    if (request.method === 'GET' && url.pathname === '/entries') {
      const date = url.searchParams.get('date');
      const limit = Number(url.searchParams.get('limit'));
      const withEmotion = url.searchParams.get('withEmotion') === 'true';
      const filtered = entries.filter((entry) =>
        (!date || localDate(timezone, new Date(entry.createdAt)) === date) && (!withEmotion || entry.emotion),
      );
      return Response.json({ timezone, data: filtered.slice(0, limit), pagination: { page: 1, limit, total: filtered.length } });
    }
    const body = await request.json() as { text?: string; tag?: string; emotion?: Entry['emotion']; confirm?: Entry['confirm'] };
    writes.push({ method: request.method, path: url.pathname, body });
    if (request.method === 'POST' && url.pathname === '/entries') {
      pending = makeEntry(8, body.text ?? '', 'грусть', 'later', new Date(), body.tag ? [body.tag] : []);
      return Response.json({ id: 8, guess: 'грусть', confidence: 0.9, top3: [], alarm: false, needsChoice: false }, { status: 201 });
    }
    if (request.method === 'PATCH' && url.pathname.endsWith('/confirm')) {
      if (failFirstConfirmation) {
        failFirstConfirmation = false;
        return Response.json({ error: 'Ошибка соединения' }, { status: 503 });
      }
      if (pending) {
        entries.unshift(pending);
        pending = undefined;
      } else {
        const entry = entries.find(({ id }) => url.pathname === `/entries/${id}/confirm`);
        if (entry) {
          entry.emotion = body.emotion ?? null;
          entry.confirm = body.confirm ?? null;
        }
      }
      return Response.json({ empathy: null, placeholder: null });
    }
    throw new Error(`Unexpected request ${request.method} ${url.pathname}`);
  });
  return writes;
}

function makeEntry(id: number, text: string, emotion: Entry['emotion'], confirm: Entry['confirm'], time: Date, tags: string[] = []): Entry {
  return { id, text, emotion, confirm, score: 0.9, recommendation: null, tags, createdAt: time.toISOString() };
}

function openDiary() {
  const store = configureStore({
    reducer: { auth, [baseApi.reducerPath]: baseApi.reducer },
    middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
  });
  store.dispatch(setSession({ timezone }));
  const view = render(<Provider store={store}><MemoryRouter><Diary /></MemoryRouter></Provider>);
  return () => {
    view.unmount();
    store.dispatch(baseApi.util.resetApiState());
  };
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('saves one tag, hides diary text from recordings, and keeps the new placeholder after reopening', async () => {
  const writes = installApi();
  const user = userEvent.setup();
  const close = openDiary();
  expect(await screen.findByText('Сегодня пока пусто. Как прошёл день?')).toBeTruthy();
  const field = screen.getByRole('textbox', { name: 'Текст записи' });
  expect(field.classList.contains('ym-disable-keys')).toBe(true);
  expect(field.getAttribute('placeholder')).toMatch(/Что сегодня произошло/);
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

  expect((await screen.findByText('Синтетическая запись')).classList.contains('ym-hide-content')).toBe(true);
  expect(screen.getByText('Определено автоматически', { exact: false })).toBeTruthy();
  expect(writes).toEqual([
    { method: 'POST', path: '/entries', body: { text: 'Синтетическая запись', tag: 'работа' } },
    { method: 'PATCH', path: '/entries/8/confirm', body: { confirm: 'later' } },
  ]);
  const updatedPlaceholder = 'Грусти тоже нужно место. Что ещё на душе?';
  await screen.findByPlaceholderText(updatedPlaceholder);
  close();
  const closeReloaded = openDiary();
  expect(await screen.findByPlaceholderText(updatedPlaceholder)).toBeTruthy();
  closeReloaded();
});

test('retries confirmation with the same id when the second request fails', async () => {
  const writes = installApi([], true);
  const user = userEvent.setup();
  const close = openDiary();
  await user.type(screen.getByRole('textbox', { name: 'Текст записи' }), 'Повтор сохранения');
  await user.click(screen.getByRole('button', { name: 'Сохранить запись' }));
  expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Ошибка соединения');
  await user.click(screen.getByRole('button', { name: 'Повторить сохранение' }));
  expect(await screen.findByText('Повтор сохранения')).toBeTruthy();
  expect(writes.map(({ method, path }) => [method, path])).toEqual([
    ['POST', '/entries'], ['PATCH', '/entries/8/confirm'], ['PATCH', '/entries/8/confirm'],
  ]);
  close();
});

test('selects a day and refines an entry that was saved without a guess', async () => {
  const earlier = shiftDay(today, -1);
  const writes = installApi([
    makeEntry(2, 'Без догадки', null, 'later', new Date()),
    makeEntry(1, 'Запись за вчера', 'страх', 'yes', new Date(`${earlier}T12:00:00Z`)),
  ]);
  const user = userEvent.setup();
  const close = openDiary();
  await screen.findByText('Без догадки');
  expect(await screen.findByPlaceholderText('Что сейчас кажется самым тревожным?')).toBeTruthy();
  await user.click(await screen.findByRole('button', { name: /Страх/ }));
  expect(await screen.findByText('Запись за вчера')).toBeTruthy();
  const week = screen.getByRole('list', { name: 'Неделя' });
  const currentDay = within(week).getAllByRole('button').find((button) => button.getAttribute('aria-current') === 'date');
  expect(currentDay).toBeTruthy();
  await user.click(currentDay!);
  await user.click(await screen.findByRole('button', { name: 'уточнить' }));
  await user.click(screen.getByRole('button', { name: 'Счастье' }));
  await user.click(screen.getByRole('button', { name: 'Сохранить эмоцию' }));
  await waitFor(() => expect(writes).toEqual([
    { method: 'PATCH', path: '/entries/2/confirm', body: { emotion: 'счастье', confirm: 'own' } },
  ]));
  expect(await screen.findByText('Подтверждено')).toBeTruthy();
  close();
});
