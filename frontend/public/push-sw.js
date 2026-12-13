/* global clients */
self.addEventListener('push', (event) => {
  const body = 'Как прошёл день? Можно записать пару слов';
  event.waitUntil(self.registration.showNotification('Аффекта', {
    body,
    icon: '/ghost-192.png',
    tag: 'diary-reminder',
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(clients.openWindow('/diary'));
});
