// Вход. Проверяем безопасный возврат на исходную страницу после авторизации.
import { expect, test } from 'vitest';
import {
  nextPageSearch,
  readNextPage,
} from '../../../frontend/app/shared/helpers/authRedirect';

test('preserves the protected destination including query and fragment', () => {
  // Пользователь возвращается на ту же страницу с фильтром и якорем.
  expect(nextPageSearch('/diary')).toBe('?next=/diary');
  const next = '/analytics?period=week&filter=test#summary';
  expect(readNextPage(nextPageSearch(next))).toBe(next);
  expect(readNextPage('?next=/profile')).toBe('/profile');
});

test.each([
  '?next=https%3A%2F%2Fexample.test',
  '?next=//example.test',
  '?next=/%5Cexample.test',
  '?next=/diary%2F..%2F..%2Fexample.test',
  '?next=/login',
  '?next=/diary-other',
  '',
])('ignores a destination outside the protected pages: %s', (search) => {
  // Параметр возврата принимает только адреса защищённых страниц приложения.
  expect(readNextPage(search)).toBeNull();
});
