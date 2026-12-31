const CACHE_PREFIX = 'tuxmate-shell-';
const BUILD_ID = '__TUXMATE_BUILD_ID__';
const CACHE_NAME = `${CACHE_PREFIX}${BUILD_ID}`;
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

async function loadBuildAssets() {
    try {
        const res = await fetch('/sw-assets.json', { cache: 'no-cache' });
        if (!res.ok) return [];
        const data = await res.json();
        return Array.isArray(data?.assets)
            ? data.assets.filter(
                (u) => typeof u === 'string' && u.startsWith('/_next/static/') && !/[\s\\]/.test(u)
            )
            : [];
    } catch {
        return [];
    }
}

async function purgeStaleCaches(keepName) {
    const cacheNames = await caches.keys();
    await Promise.all(
        cacheNames
            .filter((name) => name.startsWith('tuxmate-') && name !== keepName)
            .map((name) => caches.delete(name))
    );
}

self.addEventListener('install', (event) => {
    event.waitUntil(
        (async () => {
            const assets = await loadBuildAssets();
            const urls = Array.from(new Set([...APP_SHELL_URLS, ...assets]));
            try {
                const cache = await caches.open(CACHE_NAME);
                await cache.addAll(urls);
            } catch {
                // Best-effort precaching so install still succeeds in partial/dev environments
            }
            await self.skipWaiting();
        })()
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        (async () => {
            await purgeStaleCaches(CACHE_NAME);
            await self.clients.claim();
        })()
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
                    const contentType = (response.headers.get('content-type') || '').toLowerCase();
                    const isAppRootHtml =
                        (url.pathname === '/' || url.pathname === '/index.html') &&
                        contentType.includes('text/html');

                    if (!isNavigation || isAppRootHtml) {
                        const responseToCache = response.clone();
                        const cacheKey = isAppRootHtml ? '/' : event.request;
                        event.waitUntil(
                            caches
                                .open(CACHE_NAME)
                                .then((cache) => cache.put(cacheKey, responseToCache))
                                .catch(() => {})
                        );
                    }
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
