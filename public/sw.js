const CACHE_PREFIX = 'tuxmate-shell-';
const FALLBACK_CACHE = `${CACHE_PREFIX}v5`;
const APP_SHELL_URLS = [
    '/',
    '/manifest.json',
    '/tuxmate.png',
    '/icon-192.png',
    '/icon-512.png',
];

let activeCacheName = null;

function offlineResponse() {
    return new Response('Offline', {
        status: 503,
        statusText: 'Service Unavailable',
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
}

async function resolveActiveCacheName() {
    if (activeCacheName) return activeCacheName;
    const names = await caches.keys();
    const existing = names.find((name) => name.startsWith(CACHE_PREFIX));
    activeCacheName = existing || FALLBACK_CACHE;
    return activeCacheName;
}

async function loadBuildManifest() {
    try {
        const res = await fetch('/sw-assets.json', { cache: 'no-cache' });
        if (!res.ok) return { buildId: 'v5', assets: [] };
        const data = await res.json();
        const buildId = typeof data?.buildId === 'string' && data.buildId ? data.buildId : 'v5';
        const assets = Array.isArray(data?.assets)
            ? data.assets.filter((u) => typeof u === 'string' && u.startsWith('/_next/static/'))
            : [];
        return { buildId, assets };
    } catch {
        return { buildId: 'v5', assets: [] };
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
            const manifest = await loadBuildManifest();
            const cacheName = `${CACHE_PREFIX}${manifest.buildId}`;
            activeCacheName = cacheName;
            const urls = Array.from(new Set([...APP_SHELL_URLS, ...manifest.assets]));
            try {
                const cache = await caches.open(cacheName);
                await cache.addAll(urls);
            } catch {
                // Best-effort precaching so install still succeeds in partial/dev environments
            }
            await purgeStaleCaches(cacheName);
            await self.skipWaiting();
        })()
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        (async () => {
            const keepName = await resolveActiveCacheName();
            await purgeStaleCaches(keepName);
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
                            resolveActiveCacheName()
                                .then((name) => caches.open(name))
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
