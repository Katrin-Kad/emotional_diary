const route = '/me/reminders';

export function supportsPush() {
  return typeof window !== 'undefined' && window.isSecureContext && 'Notification' in window
    && 'serviceWorker' in navigator && 'PushManager' in window;
}

function request(path: string, method: string, data?: object) {
  return fetch(new Request(path, {
    method,
    credentials: 'include',
    headers: data ? { 'Content-Type': 'application/json' } : undefined,
    body: data ? JSON.stringify(data) : undefined,
  }));
}

export async function openPushSettings() {
  const config = await request(route, 'GET');
  if (!config.ok) throw new Error('Push config unavailable');
  const { publicKey } = await config.json() as { publicKey: string | null };
  if (!publicKey) return null;

  await navigator.serviceWorker.register('/push-sw.js');
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return { publicKey, registration, time: null };
  const response = await request(route + '/status', 'POST', { endpoint: subscription.endpoint });
  if (!response.ok) throw new Error('Push status unavailable');
  const { time } = await response.json() as { time: string | null };
  return { publicKey, registration, time };
}

export async function savePushSettings(
  settings: NonNullable<Awaited<ReturnType<typeof openPushSettings>>>,
  time: string,
) {
  const pushManager = settings.registration.pushManager;
  const subscribe = () => pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: settings.publicKey });
  const put = (subscription: PushSubscription) => request(route, 'PUT', {
    time, subscription: subscription.toJSON(),
  });

  const previous = await pushManager.getSubscription();
  let subscription = previous ?? await subscribe();
  let response = await put(subscription);
  if (previous && response.status === 409) {
    await previous.unsubscribe();
    subscription = await subscribe();
    response = await put(subscription);
  }
  if (!response.ok) throw new Error('Push settings could not be saved');
}

export async function removePushSettings(registration: ServiceWorkerRegistration) {
  const subscription = await registration.pushManager.getSubscription();
  if (!subscription) return;
  const response = await request(route, 'DELETE', { endpoint: subscription.endpoint });
  if (!response.ok) throw new Error('Push settings could not be removed');
  await subscription.unsubscribe().catch(() => {});
}
