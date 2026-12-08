// Маршруты. Проверяем доступ к страницам, ссылки, мобильное меню, Метрику и очистку кэша при выходе.
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { RouteConfigEntry } from '@react-router/dev/routes';
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import Root from '../../../frontend/app/root';
import routeConfig from '../../../frontend/app/routes';
import { entriesApi } from '../../../frontend/app/shared/api/entries/entriesApi';
import { YM_ID } from '../../../frontend/app/shared/helpers/ym';
import { store } from '../../../frontend/app/shared/store';
import { setSession } from '../../../frontend/app/shared/store/auth/authSlice';

const modules = import.meta.glob<{ default: React.ComponentType }>(
  ['../../../frontend/app/routes/*.tsx', '../../../frontend/app/pages/{Auth,Diary,Profile,Stats}/*.tsx', '../../../frontend/app/components/AppShell/AppShell.tsx'],
  { eager: true },
);

function toRoute(entry: RouteConfigEntry): RouteObject {
  const Component = modules[`../../../frontend/app/${entry.file}`].default;
  if (entry.index) return { index: true, Component };
  return { path: entry.path, Component, children: entry.children?.map(toRoute) };
}

async function openPage(path: string) {
  const router = createMemoryRouter([{ Component: Root, children: (await routeConfig).map(toRoute) }], {
    initialEntries: [path],
  });
  render(<RouterProvider router={router} />);
  return router;
}

beforeEach(() => {
  store.dispatch(setSession(null));
  vi.stubGlobal('ym', vi.fn());
});

afterEach(() => {
  cleanup();
  document.getElementById('affecta-metrica')?.remove();
  vi.unstubAllGlobals();
});

test('sends a guest from the diary to sign-in and keeps the destination when switching forms', async () => {
  const router = await openPage('/diary');

  const signupLink = await screen.findByRole('link', { name: 'Ещё не знакомы?' });
  expect(router.state.location).toMatchObject({ pathname: '/login', search: '?next=/diary' });

  await userEvent.click(signupLink);
  expect(await screen.findByRole('button', { name: 'Зарегистрироваться' })).toBeTruthy();
  expect(router.state.location).toMatchObject({ pathname: '/signup', search: '?next=/diary' });

  await userEvent.click(screen.getByRole('link', { name: 'Уже есть аккаунт? Войти' }));
  expect(await screen.findByRole('button', { name: 'Войти' })).toBeTruthy();
  expect(router.state.location).toMatchObject({ pathname: '/login', search: '?next=/diary' });
});

test('keeps the home page public and shows a Russian 404 for an unknown address', async () => {
  await openPage('/nesushchestvuyushchaya');

  expect(await screen.findByRole('heading', { name: 'Страница не найдена' })).toBeTruthy();
  expect(screen.getByText('Ошибка 404')).toBeTruthy();
  await userEvent.click(screen.getByRole('link', { name: 'На главную' }));
  expect(await screen.findByRole('heading', { name: 'Дневник эмоций' })).toBeTruthy();
});

test('records one hit per pathname and omits the query string', async () => {
  const router = await openPage('/articles?source=test');

  expect(await screen.findByRole('heading', { name: 'Статьи' })).toBeTruthy();
  await router.navigate('/articles?source=other');
  await router.navigate('/articles/test-article');
  expect(await screen.findByRole('heading', { name: 'Статья' })).toBeTruthy();
  await router.navigate(-1);
  expect(await screen.findByRole('heading', { name: 'Статьи' })).toBeTruthy();

  const analytics = vi.mocked(window.ym!);
  expect(analytics).toHaveBeenCalledWith(YM_ID, 'init', expect.objectContaining({ defer: true, webvisor: false }));
  await waitFor(() => {
    expect(analytics.mock.calls.filter((call) => call[1] === 'hit')).toEqual([
      [YM_ID, 'hit', '/articles', { referer: '' }],
      [YM_ID, 'hit', '/articles/test-article', { referer: '' }],
      [YM_ID, 'hit', '/articles', { referer: '' }],
    ]);
  });
});


test('opens the guest menu, closes it with Escape, and closes it after navigation', async () => {
  const user = userEvent.setup();
  await openPage('/');
  const menu = await screen.findByRole('button', { name: 'Открыть меню' });
  expect(menu.getAttribute('aria-expanded')).toBe('false');

  await user.click(menu);
  expect(menu.getAttribute('aria-expanded')).toBe('true');
  await user.tab();
  expect(document.activeElement).toBe(within(screen.getByRole('navigation', { name: 'Основная навигация' })).getByRole('link', { name: 'Статьи' }));

  await user.keyboard('{Escape}');
  expect(menu.getAttribute('aria-expanded')).toBe('false');
  expect(document.activeElement).toBe(menu);

  await user.click(menu);
  await user.click(within(screen.getByRole('navigation', { name: 'Основная навигация' })).getByRole('link', { name: 'Статьи' }));
  expect(await screen.findByRole('heading', { name: 'Статьи' })).toBeTruthy();
  expect(menu.getAttribute('aria-expanded')).toBe('false');
});

test('keeps the signed-in tabs on public pages and marks the active section', async () => {
  store.dispatch(setSession({ timezone: 'Europe/Moscow' }));
  await openPage('/articles/test-article');

  const tabBar = await screen.findByRole('navigation', { name: 'Вкладки' });
  expect(within(tabBar).getAllByRole('link').map((link) => link.textContent)).toEqual([
    'Дневник', 'Аналитика', 'Статьи', 'Профиль',
  ]);
  expect(within(tabBar).getByRole('link', { name: 'Статьи' }).getAttribute('aria-current')).toBe('page');

  await userEvent.click(within(tabBar).getByRole('link', { name: 'Профиль' }));
  expect(await screen.findByRole('heading', { name: 'Профиль' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Выйти' })).toBeTruthy();
  expect(within(tabBar).getByRole('link', { name: 'Профиль' }).getAttribute('aria-current')).toBe('page');
});

test('discards the previous account’s diary quotes on logout in the same tab', async () => {
  const RequestConstructor = Request;
  vi.stubGlobal('Request', class extends RequestConstructor {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === 'string' ? new URL(input, 'http://localhost') : input, init);
    }
  });
  vi.stubGlobal('fetch', vi.fn(async (request: Request) => {
    const path = new URL(request.url).pathname;
    if (path === '/auth/logout') return Response.json({ message: 'Logged out' });
    if (path === '/entries/good') return Response.json({ count: 0, quote: null });
    throw new Error(`Unexpected request ${request.url}`);
  }));
  store.dispatch(setSession({ timezone: 'Europe/Moscow' }));
  const jar = entriesApi.endpoints.getGoodEntries.select();
  const memory = entriesApi.endpoints.getGoodMemory.select(17);
  const quote = 'Синтетическая запись первого пользователя';
  await Promise.all([
    store.dispatch(entriesApi.util.upsertQueryData('getGoodEntries', undefined, { count: 1, quote })),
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

test('opens the footer links for project and contact information', async () => {
  await openPage('/');
  const footer = await screen.findByRole('contentinfo');

  expect(within(footer).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
    '/', '/about', '/psy', '/privacy', '/terms', '/contacts',
  ]);
  await userEvent.click(within(footer).getByRole('link', { name: 'О проекте' }));
  expect(await screen.findByRole('heading', { name: 'О проекте' })).toBeTruthy();
  await userEvent.click(within(footer).getByRole('link', { name: 'Контакты' }));
  expect(await screen.findByRole('heading', { name: 'Контакты' })).toBeTruthy();
});

test('does not register the component gallery outside development', async () => {
  await openPage('/dev/ui');
  expect(await screen.findByRole('heading', { name: 'Страница не найдена' })).toBeTruthy();
});
