const CACHE_NAME = 'twiglog-v1';
const scopeUrl = new URL(self.registration.scope);
const APP_SHELL = ['', 'catalog/', 'account/', 'sign-in/', '404.html'];

async function precache() {
  const cache = await caches.open(CACHE_NAME);

  await Promise.all(
    APP_SHELL.map(async (path) => {
      try {
        const url = new URL(path, scopeUrl);
        const response = await fetch(url, { cache: 'reload' });
        if (response.ok) {
          await cache.put(url.href, response);
        }
      } catch {
        // A missing route should not block service worker installation.
      }
    }),
  );

  try {
    const manifestUrl = new URL('sw-manifest.json', scopeUrl);
    const response = await fetch(manifestUrl, { cache: 'no-store' });
    if (!response.ok) return;

    const { files } = await response.json();
    await Promise.all(
      files.map(async (file) => {
        try {
          const url = new URL(file, scopeUrl);
          if (url.origin !== scopeUrl.origin) return;
          if (await cache.match(url.href)) return;
          const asset = await fetch(url, { cache: 'reload' });
          if (asset.ok) {
            await cache.put(url.href, asset);
          }
        } catch {
          // Skip assets that disappear between build and install.
        }
      }),
    );
  } catch {
    // The app shell still works from runtime caching.
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(precache().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(
            (key) =>
              (key.startsWith('twiglog-') ||
                key.startsWith('branz-calories-')) &&
              key !== CACHE_NAME,
          )
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== scopeUrl.origin) return;
  if (!url.pathname.startsWith(scopeUrl.pathname)) return;
  if (url.pathname.endsWith('/sw.js')) return;
  if (url.pathname.endsWith('/sw-manifest.json')) return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
    return;
  }

  event.respondWith(cacheFirst(request));
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response.ok) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    const home = await cache.match(scopeUrl.href, { ignoreSearch: true });
    if (home) return home;
    const notFound = await cache.match(new URL('404.html', scopeUrl).href);
    return notFound ?? Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request, { ignoreSearch: true });
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response.ok) {
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    return Response.error();
  }
}
