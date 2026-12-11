import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import { baseApi } from '../../../frontend/app/shared/api/baseApi';
import type { DiaryExportJob } from '../../../frontend/app/shared/api/profile/profileApi';
import { store } from '../../../frontend/app/shared/store';
import { setSession } from '../../../frontend/app/shared/store/auth/authSlice';
import { installApi } from '../diary/fixtures/fakeDiaryApi';
import { openPage, setupRouteTests } from '../routing/routeView';

setupRouteTests();

beforeEach(() => {
  store.dispatch(baseApi.util.resetApiState());
  store.dispatch(setSession({ timezone: 'Europe/Moscow' }));
  installApi();
});

function interceptExports(handle: (request: Request) => Promise<Response> | Response) {
  const mockFetch = fetch;
  vi.stubGlobal('fetch', (request: Request) => (
    new URL(request.url).pathname === '/me/export' ? handle(request) : mockFetch(request)
  ));
}

test('the selected short export downloads using the chosen format', async () => {
  // Неделя и CSV отправляются в API, полученный файл скачивается сразу.
  const posted = vi.fn();
  const download = vi.fn();
  const createObjectURL = vi.fn(() => 'blob:synthetic-file');
  const revokeObjectURL = vi.fn();
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL = createObjectURL;
    static revokeObjectURL = revokeObjectURL;
  });
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    download(this.download);
  });
  interceptExports(async (request) => {
    if (request.method === 'GET') return Response.json([]);
    posted(await request.json());
    return new Response('Дата,Текст', { headers: { 'Content-Type': 'text/csv' } });
  });

  try {
    const user = userEvent.setup();
    await openPage('/profile');
    expect((await screen.findByRole('button', { name: 'Месяц' })).getAttribute('aria-pressed')).toBe('true');
    await user.click(screen.getByRole('button', { name: 'Неделя' }));
    await user.click(screen.getByRole('radio', { name: 'CSV — таблица' }));
    await user.click(screen.getByRole('button', { name: 'Подготовить файл' }));

    expect(posted).toHaveBeenCalledWith({ period: 'week', format: 'csv' });
    await waitFor(() => expect(download).toHaveBeenCalledWith('affecta-diary.csv'));
    expect(createObjectURL).toHaveBeenCalledOnce();
    await waitFor(() => expect(revokeObjectURL).toHaveBeenCalledWith('blob:synthetic-file'), { timeout: 2000 });
  } finally {
    click.mockRestore();
  }
});

test('the profile reports an error and shows a link once a background export is ready', async () => {
  // После сбоя можно повторить запрос, а по завершении фоновой задачи появляется ссылка со сроком.
  const posted = vi.fn();
  let attempts = 0;
  let reads = 0;
  const job: DiaryExportJob = {
    id: 'synthetic-job',
    period: 'quarter',
    format: 'pdf',
    status: 'pending',
    expiresAt: '2026-12-12T12:00:00Z',
  };
  interceptExports(async (request) => {
    if (request.method === 'GET') {
      if (attempts < 2) return Response.json([]);
      reads += 1;
      return Response.json([{ ...job, status: reads === 1 ? 'pending' : 'ready' }]);
    }
    posted(await request.json());
    attempts += 1;
    return Response.json({}, { status: attempts === 1 ? 500 : 202 });
  });

  const user = userEvent.setup();
  await openPage('/profile');
  await user.click(await screen.findByRole('button', { name: '3 месяца' }));
  await user.click(screen.getByRole('button', { name: 'Подготовить файл' }));

  expect(await screen.findByText('Не удалось подготовить файл. Попробуй ещё раз.')).toBeTruthy();

  await user.click(screen.getByRole('button', { name: 'Подготовить файл' }));
  expect(await screen.findByText('Готовим файл…')).toBeTruthy();
  expect(posted).toHaveBeenLastCalledWith({ period: 'quarter', format: 'pdf' });
  const link = await screen.findByRole('link', { name: 'Скачать 3 месяца · PDF' }, { timeout: 3500 });

  expect(link.getAttribute('href')).toBe('/me/export/synthetic-job');
  expect(screen.getByText(/^Доступен до/).getAttribute('datetime')).toBe(job.expiresAt);
});
