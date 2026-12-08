import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { entriesApi } from '../../../frontend/app/shared/api/entries/entriesApi';
import { store } from '../../../frontend/app/shared/store';
import { setSession } from '../../../frontend/app/shared/store/auth/authSlice';
import { openPage, setupRouteTests } from './routeView';

setupRouteTests();

test('discards the previous account’s diary quotes on logout in the same tab', async () => {
  // При смене аккаунта в той же вкладке старая цитата исчезает.
  const RequestConstructor = Request;
  vi.stubGlobal(
    'Request',
    class extends RequestConstructor {
      constructor(input: RequestInfo | URL, init?: RequestInit) {
        super(typeof input === 'string' ? new URL(input, 'http://localhost') : input, init);
      }
    },
  );
  vi.stubGlobal(
    'fetch',
    vi.fn(async (request: Request) => {
      const path = new URL(request.url).pathname;
      if (path === '/auth/logout') return Response.json({ message: 'Logged out' });
      if (path === '/entries/good') return Response.json({ count: 0, quote: null });
      throw new Error(`Unexpected request ${request.url}`);
    }),
  );
  store.dispatch(setSession({ timezone: 'Europe/Moscow' }));

  const jar = entriesApi.endpoints.getGoodEntries.select();
  const memory = entriesApi.endpoints.getGoodMemory.select(17);
  const quote = 'Синтетическая запись первого пользователя';
  await Promise.all([
    store.dispatch(
      entriesApi.util.upsertQueryData('getGoodEntries', undefined, { count: 1, quote }),
    ),
    store.dispatch(entriesApi.util.upsertQueryData('getGoodMemory', 17, { quote })),
  ]);

  expect(jar(store.getState()).data?.quote).toBe(quote);
  expect(memory(store.getState()).data?.quote).toBe(quote);

  const router = await openPage('/profile');
  await userEvent.click(await screen.findByRole('button', { name: 'Выйти' }));
  await waitFor(() => expect(store.getState().auth.authed).toBe(false));
  expect(router.state.location.pathname).toBe('/login');
  expect(jar(store.getState()).data).toBeUndefined();
  expect(memory(store.getState()).data).toBeUndefined();

  store.dispatch(setSession({ timezone: 'Europe/Moscow' }));
  const freshJar = store.dispatch(entriesApi.endpoints.getGoodEntries.initiate());
  expect(await freshJar.unwrap()).toEqual({ count: 0, quote: null });

  freshJar.unsubscribe();
});
