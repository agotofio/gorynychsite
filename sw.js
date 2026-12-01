const CACHE_NAME = "gorynych-menu-2026-11-30b";
const APP_SHELL = [
  "./",
  "./fonts.css?v=20261104",
  "./styles.css?v=20261130b",
  "./script.js?v=20261130b",
  "./data/menu.json",
  "./data/menu.en.json",
  "./assets/fonts/manrope-cyrillic-wght-normal.woff2",
  "./assets/fonts/manrope-cyrillic-ext-wght-normal.woff2",
  "./assets/fonts/manrope-latin-wght-normal.woff2",
  "./assets/fonts/playfair-display-cyrillic-wght-normal.woff2",
  "./assets/fonts/cinzel-latin-600-normal.woff2",
  "./manifest.webmanifest",
  "./assets/brand/gorynych-logo-128.webp",
  "./assets/decor/dragon-emblem.webp",
];

/** Stores only complete, successful responses: an error page must never be replayed offline. */
function storeIfOk(request, response) {
  if (!response.ok || response.status !== 200) return Promise.resolve(response);
  const copy = response.clone();
  return caches
    .open(CACHE_NAME)
    .then((cache) => cache.put(request, copy))
    .then(() => response);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const requestUrl = new URL(event.request.url);
  if (requestUrl.origin !== self.location.origin) return;
  // The admin panel always works live and must never replace the cached public page.
  if (/\/admin\.(?:html|js|css)$/.test(requestUrl.pathname)) return;

  // Only the menu page itself is the offline shell. A photo or a data file opened
  // in its own tab is left to the browser, so it can never replace the saved page.
  const scopePath = new URL(self.registration.scope).pathname;
  const isNavigation =
    event.request.mode === "navigate" &&
    (requestUrl.pathname === scopePath || requestUrl.pathname === `${scopePath}index.html`);
  if (event.request.mode === "navigate" && !isNavigation) return;

  // The page, menu and interface files stay fresh when online and fall back
  // to the last successful copy when offline.
  if (isNavigation || /\/data\/menu(?:\.en)?\.json$/.test(requestUrl.pathname) || /\/(?:script\.js|styles\.css|fonts\.css)$/.test(requestUrl.pathname)) {
    event.respondWith(
      fetch(event.request, { cache: "no-cache" })
        .then((response) => storeIfOk(isNavigation ? "./" : event.request, response))
        .catch(() =>
          caches.match(isNavigation ? "./" : event.request).then((cached) => cached || Response.error())
        )
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(
      (cached) => cached || fetch(event.request).then((response) => storeIfOk(event.request, response))
    )
  );
});
