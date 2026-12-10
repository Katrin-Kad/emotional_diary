import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { MemoryRouter } from 'react-router';
import { afterEach, expect, test, vi } from 'vitest';
import Stats from '../../../frontend/app/pages/Stats/Stats';
import { baseApi } from '../../../frontend/app/shared/api/baseApi';
import { mockStatsApi } from './statsFixture';

function openStats(path = '/analytics') {
  const api = mockStatsApi();
  render(
    <Provider store={api.store}>
      <MemoryRouter initialEntries={[path]}><Stats /></MemoryRouter>
    </Provider>,
  );
  return api;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('changing period updates all analytics widgets', async () => {
  // Сводка, инсайт, график, распределение и матрица переключаются вместе.
  const { calls, store } = openStats();
  const user = userEvent.setup();

  expect(await screen.findByText('Тестовый инсайт week')).toBeTruthy();
  expect(within(screen.getByRole('region', { name: 'Эмоции по дням' })).getAllByRole('listitem')).toHaveLength(7);
  expect(screen.getByLabelText('Записи').textContent).toBe('3записи');
  expect(screen.getByRole('region', { name: 'Тег × эмоция' }).textContent).toContain('2 записи из 3');

  await user.click(screen.getByRole('radio', { name: 'Месяц' }));

  expect(await screen.findByText('Тестовый инсайт month')).toBeTruthy();
  expect(screen.getByLabelText('Записи').textContent).toBe('5записей');
  expect(screen.getByRole('heading', { name: 'Ноябрь' })).toBeTruthy();
  expect(screen.getByText('+1')).toBeTruthy();
  expect(screen.getByRole('region', { name: 'Тег × эмоция' }).textContent).toContain('4 записи из 5');
  const chart = within(screen.getByRole('region', { name: 'Эмоции за период' }));
  expect(chart.getAllByRole('listitem')[0]?.textContent).toBe('Счастье4');

  await user.click(screen.getByRole('radio', { name: 'Всё время' }));

  expect(await screen.findByText('Тестовый инсайт all')).toBeTruthy();
  expect(screen.getByLabelText('Записи').textContent).toBe('9записей');
  expect(screen.getByRole('region', { name: 'Тег × эмоция' }).textContent).toContain('8 записей из 9');
  expect(screen.getByRole('button', { name: 'Работа + страх' })).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Предыдущий месяц' }));
  expect(screen.getByRole('heading', { name: /октябрь/i })).toBeTruthy();
  expect(calls).toEqual(['?period=week', '?period=month', '?period=all']);

  store.dispatch(baseApi.util.resetApiState());
});

test('a week column reveals emotion counts as text', async () => {
  // Состав дня доступен по нажатию без необходимости различать цвет сегментов.
  const { store } = openStats();
  const user = userEvent.setup();

  const day = await screen.findByRole('button', { name: /9 ноября.*Печаль — 2/ });
  await user.click(day);

  expect(screen.getByText('9 ноября · 2 записи. Печаль — 2')).toBeTruthy();
  expect(day.getAttribute('aria-pressed')).toBe('true');
  store.dispatch(baseApi.util.resetApiState());
});

test('tag filter affects the breakdown and matrix selection gives the matching total', async () => {
  // Фильтр влияет только на распределение эмоций, а выбор ячейки раскрывает данные пары.
  const { calls, store } = openStats('/analytics?period=month');
  const user = userEvent.setup();
  await screen.findByText('Тестовый инсайт month');

  await user.click(screen.getByRole('button', { name: 'Работа' }));

  const breakdown = within(screen.getByRole('region', { name: 'Эмоции за период' }));
  expect(await breakdown.findByText('1')).toBeTruthy();
  expect(screen.getByRole('region', { name: 'Тег × эмоция' }).textContent).toContain('4 записи из 5');
  expect(calls).toContain('?period=month&tag=%D1%80%D0%B0%D0%B1%D0%BE%D1%82%D0%B0');

  await user.click(screen.getByRole('button', { name: 'Отдых + счастье' }));

  expect(screen.getByRole('region', { name: 'Тег × эмоция' }).textContent).toContain('1 запись из 2');
  expect(screen.getByRole('button', { name: 'Отдых + счастье' }).getAttribute('aria-pressed')).toBe('true');
  store.dispatch(baseApi.util.resetApiState());
});

test('an analytics request can be retried after a failure', async () => {
  // При ошибке можно повторить запрос и получить карточки за выбранный период.
  const api = mockStatsApi();
  api.failNext();
  render(<Provider store={api.store}><MemoryRouter><Stats /></MemoryRouter></Provider>);
  const user = userEvent.setup();

  expect(await screen.findByRole('alert')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Повторить' }));

  expect(await screen.findByText('Тестовый инсайт week')).toBeTruthy();
  api.store.dispatch(baseApi.util.resetApiState());
});
