import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test } from 'vitest';
import { openPage, setupRouteTests } from './routeView';

setupRouteTests();

test('sends a guest from the diary to sign-in and keeps the destination when switching forms', async () => {
  // Гость переходит к входу, а ссылка для возврата сохраняется при переключении на регистрацию.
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
  // Главная открывается без сессии, неизвестный путь показывает 404.
  await openPage('/nesushchestvuyushchaya');

  expect(await screen.findByRole('heading', { name: 'Страница не найдена' })).toBeTruthy();
  expect(screen.getByText('Ошибка 404')).toBeTruthy();
  await userEvent.click(screen.getByRole('link', { name: 'На главную' }));
  expect(await screen.findByRole('heading', { name: 'Пойми, что ты чувствуешь' })).toBeTruthy();
});

test('does not register the component gallery outside development', async () => {
  // Прямая ссылка на галерею компонентов недоступна в боевой сборке.
  await openPage('/dev/ui');
  expect(await screen.findByRole('heading', { name: 'Страница не найдена' })).toBeTruthy();
});
