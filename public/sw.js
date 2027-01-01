const CACHE_PREFIX = 'tuxmate-shell-';
const BUILD_ID = '__TUXMATE_BUILD_ID__';
const IS_UNSTAMPED_DEV = BUILD_ID === '__TUXMATE_' + 'BUILD_ID__';
const CACHE_NAME = `${CACHE_PREFIX}${BUILD_ID}`;
const APP_SHELL_URLS = [
    '/',
    '/manifest.json',
    '/tuxmate.png',
    '/noise.png',
    '/icon-192.png',
    '/icon-512.png',
    '/icons/distros/ubuntu.svg',
    '/icons/distros/debian.svg',
    '/icons/distros/arch.svg',
    '/icons/distros/fedora.svg',
    '/icons/distros/opensuse.svg',
    '/icons/distros/void.svg',
    '/icons/distros/chimera.svg',
    '/icons/distros/nix.svg',
    '/icons/distros/flatpak.svg',
    '/icons/distros/snap.svg',
    '/icons/distros/homebrew.svg',
];

const STATIC_MEDIA_PATHS = new Set([
    '/tuxmate.png',
    '/noise.png',
    '/icon-192.png',
    '/icon-512.png',
]);

function offlineResponse() {
    return new Response('Offline', {
        status: 503,
        statusText: 'Service Unavailable',
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
}

function isCacheableStaticResponse(response) {
    return Boolean(response && response.status === 200 && response.type === 'basic');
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
    if (IS_UNSTAMPED_DEV) {
        event.waitUntil(self.skipWaiting());
        return;
    }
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
            await purgeStaleCaches(IS_UNSTAMPED_DEV ? '' : CACHE_NAME);
            await self.clients.claim();
        })()
    );
});

self.addEventListener('fetch', (event) => {
    if (IS_UNSTAMPED_DEV) return;
    if (event.request.method !== 'GET') return;

    const url = new URL(event.request.url);
    if (!url.protocol.startsWith('http')) return;
    if (url.origin !== self.location.origin) return;

    const isNavigation = event.request.mode === 'navigate';

    // Content-hashed Next.js chunks/CSS/fonts are immutable per URL: serve Cache-First to avoid reload stalls.
    if (!isNavigation && url.pathname.startsWith('/_next/static/')) {
        let cacheWrite = Promise.resolve();
        const responsePromise = caches.open(CACHE_NAME).then(async (cache) => {
            const cached = await cache.match(event.request);
            if (cached) return cached;
            try {
                const response = await fetch(event.request);
                if (isCacheableStaticResponse(response)) {
                    cacheWrite = cache.put(event.request, response.clone()).catch(() => {});
                }
                return response;
            } catch {
                return offlineResponse();
            }
        });
        event.respondWith(responsePromise);
        event.waitUntil(responsePromise.then(() => cacheWrite));
        return;
    }

    // Local app/distro icons and static media: Stale-While-Revalidate inside build-scoped cache for instant paint.
    if (!isNavigation && (url.pathname.startsWith('/icons/') || STATIC_MEDIA_PATHS.has(url.pathname))) {
        let revalidate = Promise.resolve();
        const responsePromise = caches.open(CACHE_NAME).then(async (cache) => {
            const cached = await cache.match(event.request);
            const networkUpdate = fetch(event.request)
                .then((response) => {
                    if (isCacheableStaticResponse(response)) {
                        return cache
                            .put(event.request, response.clone())
                            .then(() => response)
                            .catch(() => response);
                    }
                    return response;
                })
                .catch(() => null);

            if (cached) {
                revalidate = networkUpdate.then(() => undefined);
                return cached;
            }

            const networkResponse = await networkUpdate;
            return networkResponse || offlineResponse();
        });
        event.respondWith(responsePromise);
        event.waitUntil(responsePromise.then(() => revalidate));
        return;
    }

    // Navigations and manifests remain Network-First so new deployments arrive immediately.
    let cacheWrite = Promise.resolve();
    const responsePromise = fetch(event.request)
        .then((response) => {
            if (isCacheableStaticResponse(response)) {
                const contentType = (response.headers.get('content-type') || '').toLowerCase();
                const isAppRootHtml =
                    (url.pathname === '/' || url.pathname === '/index.html') &&
                    contentType.includes('text/html');

                if (!isNavigation || isAppRootHtml) {
                    const responseToCache = response.clone();
                    const cacheKey = isAppRootHtml ? '/' : event.request;
                    cacheWrite = caches
                        .open(CACHE_NAME)
                        .then((cache) => cache.put(cacheKey, responseToCache))
                        .catch(() => {});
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
        });
    event.respondWith(responsePromise);
    event.waitUntil(responsePromise.then(() => cacheWrite));
});
