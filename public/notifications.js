// Ajouté au service du site installé (vite.config.js, importScripts). Reçoit les rappels, site fermé compris.
self.addEventListener('push', (e) => {
  const m = e.data?.json() ?? {}
  e.waitUntil(self.registration.showNotification(m.title ?? 'Kado', { body: m.body, icon: '/web-192.png', badge: '/web-192.png', lang: 'fr', tag: 'rappel', data: m }))
})

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const { path, merchantId } = e.notification.data ?? {}
  // Seulement une page de l'espace client, jamais une adresse extérieure.
  const page = new URL(typeof path === 'string' && path.startsWith('/app') ? path : '/app', self.location.origin)
  page.searchParams.set('rappel', merchantId ?? '')
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(async ([ouverte]) => {
    if (!ouverte) return self.clients.openWindow(page.href)
    await ouverte.focus()
    ouverte.postMessage({ rappel: page.pathname + page.search })
  }))
})
