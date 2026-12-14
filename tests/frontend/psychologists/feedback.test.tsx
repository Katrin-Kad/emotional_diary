import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { openPage, setupRouteTests } from '../routing/routeView';

setupRouteTests();
const OriginalRequest = Request;

function useFeedbackResponse(status: number) {
  const submitted = vi.fn();
  vi.stubGlobal('Request', class extends OriginalRequest {
    constructor(url: RequestInfo | URL, init?: RequestInit) {
      super(typeof url === 'string' ? new URL(url, 'http://localhost') : url, init);
    }
  });
  vi.stubGlobal('fetch', async (request: Request) => {
    if (new URL(request.url).pathname !== '/feedback') return new Response(null, { status: 404 });
    submitted(await request.json());
    return new Response(null, { status });
  });
  return submitted;
}

test('the public page has three PDF download links and a working feedback form', async () => {
  // Посетитель скачивает материалы без входа. Успешная отправка очищает форму.
  const submit = useFeedbackResponse(204);
  const user = userEvent.setup();
  await openPage('/psy');

  const files = ['/materials/affecta-pamyatka-dlya-klienta.pdf', '/materials/affecta-kartochka-qr-a6.pdf', '/materials/affecta-kartochki-qr-a4-4sht.pdf'];
  const names = ['Скачать PDF', 'A6', '4 на A4'];
  for (const [index, title] of names.entries()) {
    const link = await screen.findByRole('link', { name: title });
    expect(link.getAttribute('href')).toBe(files[index]);
    expect(link.hasAttribute('download')).toBe(true);
  }

  await user.type(screen.getByRole('textbox', { name: 'Как к вам обращаться' }), 'Тестовое обращение');
  await user.type(screen.getByRole('textbox', { name: 'Почта' }), 'test@example.test');
  const message = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Сообщение' });
  await user.type(message, 'Синтетическая заявка');
  await user.click(screen.getByRole('checkbox', { name: /согласие/ }));
  await user.click(screen.getByRole('button', { name: 'Отправить' }));

  expect(await screen.findByText('Спасибо! Сообщение отправлено.')).toBeTruthy();
  expect(submit).toHaveBeenCalledWith({
    name: 'Тестовое обращение', email: 'test@example.test', message: 'Синтетическая заявка', website: '', consent: true,
  });
  expect(message.value).toBe('');
});

test('the rate-limit message preserves the unsent draft', async () => {
  // При ответе 429 форма сообщает о лимите и оставляет введённый текст.
  const submit = useFeedbackResponse(429);
  const user = userEvent.setup();
  await openPage('/psy');
  await user.type(await screen.findByRole('textbox', { name: 'Почта' }), 'test@example.test');
  const message = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Сообщение' });
  await user.type(message, 'Набранный текст');
  await user.click(screen.getByRole('checkbox', { name: /согласие/ }));

  await user.click(screen.getByRole('button', { name: 'Отправить' }));

  expect((await screen.findByRole('alert')).textContent).toMatch(/лимит сообщений/);
  expect(message.value).toBe('Набранный текст');
  await waitFor(() => expect(submit).toHaveBeenCalledOnce());
});
