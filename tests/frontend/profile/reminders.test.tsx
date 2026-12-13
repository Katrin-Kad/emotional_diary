import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import Reminders from '../../../frontend/app/pages/Profile/widgets/Reminders/Reminders';
import { reminderCalendar } from '../../../frontend/app/pages/Profile/widgets/Reminders/calendar';

const OriginalRequest = Request;
let previousServiceWorker: PropertyDescriptor | undefined;

function mockPush(permission: NotificationPermission, savedTime: string | null = null) {
  const requestPermission = vi.fn(async () => permission);
  const unsubscribe = vi.fn(async () => true);
  const subscription = {
    endpoint: 'https://fcm.googleapis.com/fcm/send/synthetic',
    unsubscribe,
    toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/synthetic', keys: { auth: 'synthetic' } }),
  };
  let local = !!savedTime;
  const subscribe = vi.fn(async () => {
    local = true;
    return subscription;
  });
  const registration = { pushManager: { subscribe, getSubscription: async () => local ? subscription : null } };
  const writes: [string, unknown][] = [];
  previousServiceWorker = Object.getOwnPropertyDescriptor(navigator, 'serviceWorker');
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true, value: { register: vi.fn(async () => registration), ready: Promise.resolve(registration) },
  });
  vi.stubGlobal('isSecureContext', true);
  vi.stubGlobal('PushManager', function PushManager() {});
  vi.stubGlobal('Notification', { permission: 'default', requestPermission });
  vi.stubGlobal('Request', class extends OriginalRequest {
    constructor(url: RequestInfo | URL, init?: RequestInit) {
      super(typeof url === 'string' ? new URL(url, 'http://localhost') : url, init);
    }
  });
  vi.stubGlobal('fetch', async (request: Request) => {
    if (request.method === 'GET') return Response.json({ publicKey: 'synthetic-public-key' });
    if (request.url.endsWith('/status')) return Response.json({ time: savedTime });
    writes.push([request.method, await request.json()]);
    return new Response(null, { status: 204 });
  });
  return { requestPermission, subscribe, unsubscribe, subscription, writes };
}

afterEach(() => {
  cleanup();
  if (previousServiceWorker) Object.defineProperty(navigator, 'serviceWorker', previousServiceWorker);
  else Reflect.deleteProperty(navigator, 'serviceWorker');
  vi.unstubAllGlobals();
});

test('enabling requests permission and disabling removes the subscription', async () => {
  // При открытии профиля разрешение не запрашивается, а тумблер создаёт и удаляет подписку устройства.
  const push = mockPush('granted');
  const user = userEvent.setup();
  render(<Reminders />);
  const toggle = screen.getByRole<HTMLInputElement>('switch', { name: 'Напоминать вечером' });

  await waitFor(() => expect(toggle.disabled).toBe(false));
  expect(push.requestPermission).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Время напоминания'), { target: { value: '20:37' } });
  await user.click(toggle);
  await waitFor(() => expect(toggle.checked).toBe(true));

  expect(push.requestPermission).toHaveBeenCalledOnce();
  expect(push.writes[0]).toEqual(['PUT', { time: '20:37', subscription: push.subscription.toJSON() }]);
  await user.click(toggle);
  await waitFor(() => expect(toggle.checked).toBe(false));

  expect(push.writes[1]).toEqual(['DELETE', { endpoint: push.subscription.endpoint }]);
  expect(push.unsubscribe).toHaveBeenCalledOnce();
});

test('permission refusal leaves calendar available', async () => {
  // При отказе браузера подписка не создаётся, календарь остаётся доступен.
  const push = mockPush('denied');
  const user = userEvent.setup();
  render(<Reminders />);
  const toggle = screen.getByRole<HTMLInputElement>('switch', { name: 'Напоминать вечером' });
  await waitFor(() => expect(toggle.disabled).toBe(false));

  await user.click(toggle);

  expect(await screen.findByText(/Разрешение на уведомления не получено/)).toBeTruthy();
  expect(push.subscribe).not.toHaveBeenCalled();
  expect(push.writes).toEqual([]);
  await user.click(screen.getByRole('radio', { name: 'Календарь' }));

  expect(screen.getByRole('button', { name: 'Добавить в календарь' })).toBeTruthy();
  expect(push.requestPermission).toHaveBeenCalledOnce();
});

test('saving the time does not ask for permission again', async () => {
  // При сброшенном разрешении кнопка сохранения времени не открывает системный запрос.
  const push = mockPush('granted', '21:00');
  const user = userEvent.setup();
  render(<Reminders />);
  const toggle = screen.getByRole<HTMLInputElement>('switch', { name: 'Напоминать вечером' });
  await waitFor(() => expect(toggle.checked).toBe(true));
  fireEvent.change(screen.getByLabelText('Время напоминания'), { target: { value: '20:37' } });

  await user.click(screen.getByRole('button', { name: 'Сохранить время' }));

  expect(await screen.findByText(/Разрешение на уведомления не получено/)).toBeTruthy();
  expect(push.requestPermission).not.toHaveBeenCalled();
  expect(push.writes).toEqual([]);
});

test('the calendar has a daily event at the chosen wall time and correctly folds Cyrillic', () => {
  // После прошедшего времени первый повтор начинается завтра, длинные строки складываются по байтам.
  const now = new Date(2026, 11, 12, 21, 30);

  const calendar = reminderCalendar('20:15', now, 'synthetic-id');

  expect(calendar).toContain('DTSTART:20261213T201500\r\n');
  expect(calendar).toContain('RRULE:FREQ=DAILY\r\n');
  expect(calendar).toContain('TRIGGER:PT0M\r\n');
  expect(calendar.replaceAll('\r\n ', '')).toContain('SUMMARY:Как прошёл день? Можно записать пару слов');
  expect(calendar.split('\r\n').every((line) => new TextEncoder().encode(line).length <= 75)).toBe(true);
});
