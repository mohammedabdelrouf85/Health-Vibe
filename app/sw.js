/**
 * Health Vibe AI - Resilient Offline Service Worker
 *
 * - Reads build-generated `/sw-precache-manifest.json`.
 * - Caches each asset individually (Promise.allSettled) so a single failure
 *   NEVER aborts offline installation.
 * - Never caches `/api/` or non-GET requests (prevents stale clinical/PHI data).
 * - Serves `/offline.html` (with emergency 123 contact) when offline during navigation.
 */

const CACHE_FALLBACK_NAME = 'hv-offline-v1';
const OFFLINE_URL = '/offline.html';
const CORE_FALLBACK_ASSETS = [
  '/',
  OFFLINE_URL,
  '/manifest.json',
  '/favicon.ico',
  '/styles.css'
];

let activeCacheName = CACHE_FALLBACK_NAME;

async function getPrecachePlan() {
  try {
    const res = await fetch('/sw-precache-manifest.json', { cache: 'no-store' });
    if (res && res.ok) {
      const data = await res.json();
      if (data && Array.isArray(data.assets) && data.assets.length > 0) {
        return {
          cacheName: data.version || CACHE_FALLBACK_NAME,
          assets: Array.from(new Set([...CORE_FALLBACK_ASSETS, ...data.assets]))
        };
      }
    }
  } catch (_) {}
  return {
    cacheName: CACHE_FALLBACK_NAME,
    assets: CORE_FALLBACK_ASSETS
  };
}

// Cache each file individually so one failed asset does not break the entire install
async function cacheAssetsIndividually(cache, urls) {
  const results = await Promise.allSettled(
    urls.map(async (url) => {
      const response = await fetch(url, { cache: 'no-cache' });
      if (!response || !response.ok) {
        throw new Error(`HTTP ${response ? response.status : 'ERR'} for ${url}`);
      }
      await cache.put(url, response);
      return url;
    })
  );
  return results;
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const plan = await getPrecachePlan();
    activeCacheName = plan.cacheName;
    const cache = await caches.open(activeCacheName);
    await cacheAssetsIndividually(cache, plan.assets);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter((k) => k.startsWith('hv-') && k !== activeCacheName)
        .map((k) => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (!req || req.method !== 'GET') return;

  const url = new URL(req.url);
  // Never intercept API calls or cross-origin requests
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  // Navigation requests: Network-first, fallback to cached page, then offline.html (with 123)
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const networkRes = await fetch(req);
        if (networkRes && networkRes.ok) {
          const cache = await caches.open(activeCacheName);
          cache.put(req, networkRes.clone()).catch(() => {});
        }
        return networkRes;
      } catch (_) {
        const cachedPage = await caches.match(req);
        if (cachedPage) return cachedPage;
        const offlineFallback = await caches.match(OFFLINE_URL);
        if (offlineFallback) return offlineFallback;
        return new Response(
          '<!doctype html><html lang="ar" dir="rtl"><body style="background:#07191b;color:#fff;font-family:sans-serif;text-align:center;padding:40px"><h1>لا يوجد اتصال بالإنترنت</h1><p>في حالات الطوارئ اتصل بالإسعاف: <a href="tel:123" style="color:#fca5a5;font-weight:bold">123</a></p></body></html>',
          { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      }
    })());
    return;
  }

  // Static same-origin assets: Cache-first with background refresh
  event.respondWith((async () => {
    const cached = await caches.match(req);
    if (cached) return cached;
    try {
      const networkRes = await fetch(req);
      if (networkRes && networkRes.ok) {
        const cache = await caches.open(activeCacheName);
        cache.put(req, networkRes.clone()).catch(() => {});
      }
      return networkRes;
    } catch (_) {
      return Response.error();
    }
  })());
});
