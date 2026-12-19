// The app used to live at the website's address and kept an offline copy of itself there with a service worker at
// this path. The app now lives in app/ with its own worker. A browser that still has the old worker fetches this file
// on its next visit, and it steps aside: it unregisters and reloads the open tabs so they load the website or the app
// fresh. It leaves the saved caches alone, because the app's new worker shares them and tidies its own.
self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      await self.registration.unregister()
      const tabs = await self.clients.matchAll({ type: 'window' })
      for (const tab of tabs) tab.navigate(tab.url)
    })(),
  )
})
