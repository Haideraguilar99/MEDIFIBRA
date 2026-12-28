// Avisos del panel de MEDIFIBRA. No guarda paginas ni datos: solo recibe avisos.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))

// Safari exige mostrar siempre la notificacion; si no, quita el permiso.
const esSafari = /^((?!chrome|chromium|android|edg).)*safari/i.test(self.navigator.userAgent)

self.addEventListener('push', e => {
  let d = {}
  try { d = e.data ? e.data.json() : {} } catch (err) { console.error('[aviso] datos ilegibles', err) }
  e.waitUntil((async () => {
    const paneles = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    paneles.forEach(c => c.postMessage({ tipo: 'movimiento' }))
    // Con el panel a la vista, el aviso sale dentro del panel y no se repite afuera.
    if (!esSafari && paneles.some(c => c.visibilityState === 'visible' && new URL(c.url).pathname === '/dashboard')) return
    await self.registration.showNotification(d.title || 'MEDIFIBRA', { body: d.body || '', icon: '/simbolo-medifibra.png' })
  })())
})

self.addEventListener('notificationclick', e => {
  e.notification.close()
  e.waitUntil((async () => {
    const paneles = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    const abierto = paneles.find(c => new URL(c.url).pathname === '/dashboard')
    return abierto ? abierto.focus() : self.clients.openWindow('/dashboard')
  })())
})
