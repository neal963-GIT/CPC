const CACHE_NAME = 'cpc-shift-cache-v1';
const urlsToCache = [
  './',
  './my-cpc-shift-app_index.html',
  './my-cpc-shift-app_script.js',
  './my-cpc-shift-app_manifest.json',
  './my-cpc-shift-app_sw.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(urlsToCache))
  );
});

self.addEventListener('fetch', event => {
  event.respondWith(
    caches.match(event.request)
      .then(response => response || fetch(event.request))
  );
});
