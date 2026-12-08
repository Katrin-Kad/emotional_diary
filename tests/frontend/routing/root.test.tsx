// Корень приложения. Проверяем, что дочерняя страница отрисовывается после запуска приложения.
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { afterEach, expect, test } from 'vitest';
import Root from '../../../frontend/app/root';

afterEach(cleanup);

test('renders a child route through the application root', async () => {
  // Корневой компонент пропускает содержимое дочернего маршрута.
  render(
    <MemoryRouter>
      <Routes>
        <Route element={<Root />}>
          <Route index element={<h1>Проверка маршрута</h1>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );

  expect(await screen.findByRole('heading', { name: 'Проверка маршрута' })).toBeTruthy();
});
