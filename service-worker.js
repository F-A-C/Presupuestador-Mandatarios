// La versión sale de novedades.js: al agregar una versión nueva ahí, cambia la caché
// y el navegador instala este service worker de nuevo.
importScripts('./novedades.js');

const APP_VERSION = self.APP_RELEASES[0].version;
const CACHE_NAME = `gestorauto-v${APP_VERSION}`;
const APP_SHELL = [
  './',
  './index.html',
  './app.js',
  './novedades.js',
  './tramites.js',
  './styles.css',
  './tailwind.css',
  './registros-seccionales.json',
  './manifest.webmanifest',
  './icon.svg',
  './favicon.ico'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      // `reload` evita guardar copias viejas que el navegador tenga en su caché HTTP.
      cache.addAll(APP_SHELL.map(url => new Request(url, { cache: 'reload' }))))
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))))
  );
  self.clients.claim();
});

// La página pregunta qué versión trae el service worker nuevo para mostrarla en el aviso.
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'GET_VERSION' && event.ports[0]) {
    event.ports[0].postMessage({ version: APP_VERSION });
  }
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then(cached => {
      const network = fetch(event.request).then(response => {
        if (response && response.ok && event.request.url.startsWith(self.location.origin)) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, copy));
        }
        return response;
      }).catch(() => cached);
      return cached || network;
    })
  );
});
