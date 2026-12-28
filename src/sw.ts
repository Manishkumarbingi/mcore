/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core'
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching'

declare let self: ServiceWorkerGlobalScope

self.skipWaiting()
clientsClaim()
cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)

// Browser / VS Code mode notification click handler -> opens Bill Alert & Mark Paid popup
self.addEventListener('notificationclick', (event: NotificationEvent) => {
  event.notification.close()

  const data = (event.notification.data ?? {}) as { billId?: string }
  const billId = data.billId ?? ''
  const targetHash = billId
    ? `#/app/bills?focusBill=${encodeURIComponent(billId)}`
    : '#/app/bills'
  const targetUrl = new URL(`./?source=pwa${targetHash}`, self.registration.scope).href

  event.waitUntil(
    (async () => {
      const windowClients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      })

      for (const client of windowClients) {
        if ('focus' in client) {
          await client.focus()
          client.postMessage({
            type: 'MCORE_FOCUS_BILL',
            billId,
          })
          return
        }
      }

      if (self.clients.openWindow) {
        await self.clients.openWindow(targetUrl)
      }
    })(),
  )
})
