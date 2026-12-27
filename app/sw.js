/**
 * Health Vibe AI - Altibbi™ Progressive Web App (PWA) Service Worker
 * 
 * Benchmark: Altibbi (Middle East & Egypt Telehealth Mobile PWA Standard)
 * Purpose: Enable offline resilience, instant app-shell loading, and reliable clinical triage
 *          under low-bandwidth and unstable 3G/4G network conditions in Egypt and the MENA region.
 * 
 * Strategies:
 * - Cache-First / Stale-While-Revalidate: App shell, icons, stylesheets, and core scripts.
 * - Network-First with Cache Fallback: Page shell only.
 * - Never cached: API responses, links with a query string, and anything from another origin,
 *   so no patient data stays on a shared device and no vital sign is shown stale.
 * - Offline Fallback: Returns cached assessment form and offline status when disconnected.
 */

var CACHE_NAME = "healthvibe-pwa-v1.2.0";

var STATIC_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./theme.css",
  "./theme.js",
  "./theme-en.js",
  "./fonts/hv-icons.woff2",
  "./app.js",
  "./i18n.js",
  "./manifest.json",
  "./logo-dark.webp",
  "./logo-light-mark.webp",
  "./modules/patient/altibbi-pwa-install-ui.js",
  "./modules/patient/nuvoair-oximeter-guide-ui.js",
  "./modules/patient/nuvoair-oximeter-state-service.js",
  "./modules/patient/doctolib-autosave-ui.js",
  "./modules/patient/doctolib-autosave-state-service.js",
  "./modules/patient/buoy-step-progress-ui.js",
  "./modules/patient/buoy-step-state-service.js"
];

// 1. INSTALL EVENT — Pre-cache static app shell
self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(STATIC_ASSETS).catch(function (err) {
        // Tolerant precaching for optional dev assets
        console.warn("[HealthVibe PWA] Pre-cache non-blocking warning:", err);
      });
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

// 2. ACTIVATE EVENT — Clean up obsolete cache versions
self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (cacheNames) {
      return Promise.all(
        cacheNames.map(function (cache) {
          if (cache !== CACHE_NAME) {
            return caches.delete(cache);
          }
        })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

// 3. FETCH EVENT — Stale-While-Revalidate & Network-First with offline fallback
self.addEventListener("fetch", function (event) {
  var request = event.request;

  // Ignore non-GET requests
  if (request.method !== "GET") {
    return;
  }

  var url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.indexOf("/api/") !== -1) {
    return;
  }

  // Page shell — Network-First; report links carry tokens in the query, so they are not stored
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then(function (networkResponse) {
          if (networkResponse.ok && !url.search && !/^\/verify/.test(url.pathname)) {
            var responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then(function (cache) {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(function () {
          // The front page has its own files, so the app shell cannot stand in for it.
          if (url.pathname === "/home/") {
            return caches.match("/home/", { ignoreSearch: true }).then(function (cached) {
              return cached || Response.redirect("/index.html");
            });
          }
          return caches.match("./index.html");
        })
    );
    return;
  }

  // Static Assets — Network-First so a clinical fix reaches everyone at once; cache only when offline
  if (!/\.(js|css|webp|png|jpg|svg|ico|woff2?)$|\/manifest\.json$/.test(url.pathname)) {
    return;
  }
  event.respondWith(
    fetch(request)
      .then(function (networkResponse) {
        if (networkResponse.ok) {
          var responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(request, responseClone);
          });
        }
        return networkResponse;
      })
      .catch(function () {
        return caches.match(request, { ignoreSearch: true }).then(function (cached) {
          return cached || Response.error();
        });
      })
  );
});

// 4. MESSAGE EVENT — Handle skipWaiting and client communication
self.addEventListener("message", function (event) {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

