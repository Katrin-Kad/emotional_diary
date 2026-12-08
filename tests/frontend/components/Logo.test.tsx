// Логотип. Проверяем кириллический бренд и его отображение в шапке и формах входа.
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, expect, test } from 'vitest';
import Auth from '../../../frontend/app/pages/Auth/Auth';
import { store } from '../../../frontend/app/shared/store';
import AppShell from '../../../frontend/app/components/AppShell/AppShell';

afterEach(cleanup);

test('shows the Cyrillic brand on sign-in and registration', async () => {
  // Общий логотип виден на обеих формах авторизации.
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/login']}>
        <Routes>
          <Route element={<AppShell />}>
            <Route path="/login" element={<Auth />} />
            <Route path="/signup" element={<Auth />} />
          </Route>
        </Routes>
      </MemoryRouter>
    </Provider>,
  );

  expect(
    within(screen.getByRole('banner')).getByText('Аффекта', { exact: true }),
  ).toBeTruthy();
  await userEvent.click(screen.getByRole('link', { name: 'Ещё не знакомы?' }));

  expect(screen.getByRole('button', { name: 'Зарегистрироваться' })).toBeTruthy();
  expect(
    within(screen.getByRole('banner')).getByText('Аффекта', { exact: true }),
  ).toBeTruthy();
});

test('shows the Cyrillic brand in the diary header and footer', () => {
  // В дневнике название проекта видно в шапке и подвале.
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/diary']}>
        <AppShell />
      </MemoryRouter>
    </Provider>,
  );

  expect(
    within(screen.getByRole('banner')).getByText('Аффекта', { exact: true }),
  ).toBeTruthy();
  expect(within(screen.getByRole('contentinfo')).getByText('© 2026 Аффекта')).toBeTruthy();
});
