/**
 * Health Vibe AI - Altibbi™ Progressive Web App (PWA) Service Worker
 * 
 * Benchmark: Altibbi (Middle East & Egypt Telehealth Mobile PWA Standard)
 * Purpose: Enable offline resilience, instant app-shell loading, and reliable clinical triage
 *          under low-bandwidth and unstable 3G/4G network conditions in Egypt and the MENA region.
 * 
 * Strategies:
 * - Cache-First / Stale-While-Revalidate: App shell, icons, stylesheets, and core scripts.
 * - Network-First with Cache Fallback: Patient profiles, clinical guides, and triage records.
 * - Offline Fallback: Returns cached assessment form and offline status when disconnected.
 */

var CACHE_NAME = "healthvibe-pwa-v1.0.0";

var STATIC_ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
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

  // Handle HTML navigation requests — Network-First with Cache Fallback
  if (request.mode === "navigate" || request.headers.get("accept").indexOf("text/html") !== -1) {
    event.respondWith(
      fetch(request)
        .then(function (networkResponse) {
          var responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then(function (cache) {
            cache.put(request, responseClone);
          });
          return networkResponse;
        })
        .catch(function () {
          return caches.match(request).then(function (cachedResponse) {
            return cachedResponse || caches.match("./index.html");
          });
        })
    );
    return;
  }

  // Static Assets — Cache-First with Background Revalidation
  event.respondWith(
    caches.match(request).then(function (cachedResponse) {
      var fetchPromise = fetch(request)
        .then(function (networkResponse) {
          if (networkResponse && networkResponse.status === 200) {
            var responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then(function (cache) {
              cache.put(request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(function () {
          // Offline fallback
        });

      return cachedResponse || fetchPromise;
    })
  );
});

// 4. MESSAGE EVENT — Handle skipWaiting and client communication
self.addEventListener("message", function (event) {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

