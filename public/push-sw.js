// Bill reminders. Loaded into the generated service worker (vite.config.ts,
// workbox.importScripts). The bill-reminders edge function sends
// { title, body, url, tag } as the push payload.

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }
  event.waitUntil(
    self.registration.showNotification(data.title || 'Lumbung', {
      body: data.body || '',
      icon: '/icons/pwa-192.png',
      badge: '/icons/pwa-192.png',
      lang: 'id',
      // A newer reminder replaces the previous one instead of piling up.
      tag: data.tag || 'bill-reminder',
      data: { url: data.url || '/tagihan' },
    })
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL(event.notification.data?.url || '/tagihan', self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windows) => {
      // Reuse an open Lumbung window if there is one.
      for (const win of windows) {
        if (new URL(win.url).origin === self.location.origin && 'focus' in win) {
          return win.navigate(target).then((w) => (w || win).focus())
        }
      }
      return self.clients.openWindow(target)
    })
  )
})
