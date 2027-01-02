// app.syntax1.one is turned off: the app's own worker and the copy it kept for offline go, so every visit is sent on.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.map(key => caches.delete(key)))).then(() => self.registration.unregister()))
})
