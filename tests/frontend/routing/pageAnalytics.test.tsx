import { screen, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import { YM_ID } from '../../../frontend/app/shared/helpers/ym';
import { openPage, setupRouteTests } from './routeView';

setupRouteTests();

test('records one hit per pathname and omits the query string', async () => {
  // Две версии одного пути с разными параметрами не создают повторный просмотр.
  const router = await openPage('/articles?source=test');

  expect(await screen.findByRole('heading', { name: 'Статьи' })).toBeTruthy();
  await router.navigate('/articles?source=other');
  await router.navigate('/articles/test-article');
  expect(await screen.findByRole('heading', { name: 'Статья' })).toBeTruthy();
  await router.navigate(-1);
  expect(await screen.findByRole('heading', { name: 'Статьи' })).toBeTruthy();

  const analytics = vi.mocked(window.ym!);
  expect(analytics).toHaveBeenCalledWith(
    YM_ID,
    'init',
    expect.objectContaining({ defer: true, webvisor: false }),
  );
  await waitFor(() => {
    expect(analytics.mock.calls.filter((call) => call[1] === 'hit')).toEqual([
      [YM_ID, 'hit', '/articles', { referer: '' }],
      [YM_ID, 'hit', '/articles/test-article', { referer: '' }],
      [YM_ID, 'hit', '/articles', { referer: '' }],
    ]);
  });
});
