const CACHE_NAME = "aparate-manager-v1";
const APP_SHELL = [
  "./",
  "./index.html",
  "./css/style.css",
  "./css/mobile.css",
  "./js/app.js",
  "./js/locations.js",
  "./js/machines.js",
  "./js/products.js",
  "./js/storage.js",
  "./js/gallery.js",
  "./manifest.webmanifest",
  "./assets/icons/favicon.svg",
  "./assets/icons/icon-192.svg",
  "./assets/icons/icon-512.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(event.request)
        .then((networkResponse) => {
          if (
            event.request.url.startsWith(self.location.origin) &&
            networkResponse.ok
          ) {
            const cloned = networkResponse.clone();
            caches
              .open(CACHE_NAME)
              .then((cache) => cache.put(event.request, cloned));
          }

          return networkResponse;
        })
        .catch(() => caches.match("./index.html"));
    })
  );
});
