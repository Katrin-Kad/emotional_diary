import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { profileApi } from '../../../frontend/app/shared/api/profile/profileApi';
import { store } from '../../../frontend/app/shared/store';
import { setSession } from '../../../frontend/app/shared/store/auth/authSlice';
import { openPage, setupRouteTests } from './routeView';

setupRouteTests();

test('opens the guest menu, closes it with Escape, and closes it after navigation', async () => {
  // Гостевое меню закрывается с клавиатуры и при переходе по ссылке.
  const user = userEvent.setup();
  await openPage('/');
  const menu = await screen.findByRole('button', { name: 'Открыть меню' });
  expect(menu.getAttribute('aria-expanded')).toBe('false');

  await user.click(menu);
  expect(menu.getAttribute('aria-expanded')).toBe('true');
  await user.tab();
  expect(document.activeElement).toBe(
    within(screen.getByRole('navigation', { name: 'Основная навигация' })).getByRole('link', {
      name: 'Статьи',
    }),
  );

  await user.keyboard('{Escape}');
  expect(menu.getAttribute('aria-expanded')).toBe('false');
  expect(document.activeElement).toBe(menu);

  await user.click(menu);
  await user.click(
    within(screen.getByRole('navigation', { name: 'Основная навигация' })).getByRole('link', {
      name: 'Статьи',
    }),
  );
  expect(await screen.findByRole('heading', { name: 'Статьи' })).toBeTruthy();
  expect(menu.getAttribute('aria-expanded')).toBe('false');
});

test('keeps the signed-in tabs on public pages and marks the active section', async () => {
  // После входа вкладки доступны и на публичной странице.
  store.dispatch(setSession({ timezone: 'Europe/Moscow' }));
  await store.dispatch(profileApi.util.upsertQueryData('getSettings', undefined, {
    response_mode: 'full',
    reminders: { enabled: false },
    gender: null,
    maskedEmail: 's•••••@example.test',
  }));
  await openPage('/articles/test-article');

  const tabBar = await screen.findByRole('navigation', { name: 'Вкладки' });
  expect(
    within(tabBar)
      .getAllByRole('link')
      .map((link) => link.textContent),
  ).toEqual(['Дневник', 'Аналитика', 'Статьи', 'Профиль']);
  expect(
    within(tabBar).getByRole('link', { name: 'Статьи' }).getAttribute('aria-current'),
  ).toBe('page');

  await userEvent.click(within(tabBar).getByRole('link', { name: 'Профиль' }));
  expect(await screen.findByRole('heading', { name: 'Профиль' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Выйти' })).toBeTruthy();
  expect(
    within(tabBar).getByRole('link', { name: 'Профиль' }).getAttribute('aria-current'),
  ).toBe('page');
});

test('opens the footer links for project and contact information', async () => {
  // Из подвала можно открыть информацию о проекте и страницу контактов.
  await openPage('/');
  const footer = await screen.findByRole('contentinfo');

  expect(
    within(footer)
      .getAllByRole('link')
      .map((link) => link.getAttribute('href')),
  ).toEqual(['/', '/about', '/psy', '/privacy', '/terms', '/contacts']);
  await userEvent.click(within(footer).getByRole('link', { name: 'О проекте' }));
  expect(await screen.findByRole('heading', { name: 'О проекте' })).toBeTruthy();

  await userEvent.click(within(footer).getByRole('link', { name: 'Контакты' }));
  expect(await screen.findByRole('heading', { name: 'Контакты' })).toBeTruthy();
});
