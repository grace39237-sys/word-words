/* WordWords service worker — REMOVED 2026-10-29.
   Offline mode is dropped: the site is online-only now.
   This stub exists for one reason: browsers that already installed an
   older WordWords service worker will fetch this file on their next
   online visit (it differs from every previous version), install it,
   and on activation it wipes every cache and unregisters itself.
   After that, the site loads straight from the network on every visit
   and refresh always shows the newest files.
   Do NOT delete this file from the server until users have visited
   once with it; deleting it outright would leave the old worker
   serving stale files forever. The app no longer registers any worker. */
self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) { return caches.delete(k); }));
    }).then(function () {
      return self.registration.unregister();
    })
  );
});
