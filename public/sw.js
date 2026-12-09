const CACHE_NAME = 'tuxmate-v4';
const APP_SHELL_URLS = [
    '/',
    '/manifest.json',
    '/tuxmate.png',
    '/icon-192.png',
    '/icon-512.png',
];

function offlineResponse() {
    return new Response('Offline', {
        status: 503,
        statusText: 'Service Unavailable',
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
}

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches
            .open(CACHE_NAME)
            .then((cache) => cache.addAll(APP_SHELL_URLS))
            .catch(() => {})
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((cacheNames) =>
                Promise.all(
                    cacheNames
                        .filter((name) => name !== CACHE_NAME)
                        .map((name) => caches.delete(name))
                )
            )
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') return;

    const url = new URL(event.request.url);
    if (!url.protocol.startsWith('http')) return;
    if (url.origin !== self.location.origin) return;

    const isNavigation = event.request.mode === 'navigate';

    event.respondWith(
        fetch(event.request)
            .then((response) => {
                if (response && response.status === 200 && response.type === 'basic') {
                    const responseToCache = response.clone();
                    const cacheKey = isNavigation ? '/' : event.request;
                    event.waitUntil(
                        caches
                            .open(CACHE_NAME)
                            .then((cache) => cache.put(cacheKey, responseToCache))
                            .catch(() => {})
                    );
                }
                return response;
            })
            .catch(() => {
                if (isNavigation) {
                    return caches
                        .match('/', { ignoreSearch: true })
                        .then((cached) => cached || offlineResponse());
                }
                return caches
                    .match(event.request)
                    .then((cached) => cached || offlineResponse());
            })
    );
});
