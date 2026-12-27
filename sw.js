// ====== KGEN sw.js · v1.25.2 · 2026-12-27 ======
// Offline support. Caches KGEN's own static files so the generator
// works with no network after the first visit. This worker never
// sees a generated password: it only serves the app's files.
// Bump CACHE_VERSION on every release so users get the new files.
const CACHE_VERSION = "kgen-v1.25.2";
const ASSETS = [
  "./",
  "./index.html",
  "./passphrase-generator/",
  "./pin-generator/",
  "./bip39-generator/",
  "./help/",
  "./styles.css?v=1.25.2",
  "./words.js?v=1.25.2",
  "./bip39-wordlist.js?v=1.25.2",
  "./generator.js?v=1.25.2",
  "./main.js?v=1.25.2",
  "./logo.png",
  "./icon-192.png",
  "./icon-512.png",
  "./manifest.webmanifest"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_VERSION).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;

  // Pages: network first (so new releases show up), cache when offline.
  // Each page is cached under its own URL; unknown pages fall back to home.
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE_VERSION).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match("./")))
    );
    return;
  }
  // Static files (versioned URLs): cache first.
  event.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
