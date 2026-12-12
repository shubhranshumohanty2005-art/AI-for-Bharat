const CACHE_VERSION = "creditsetu-v3";
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;
const ACTIVE_CACHES = new Set([SHELL_CACHE, RUNTIME_CACHE]);
const MAX_RUNTIME_ENTRIES = 60;

const APP_SHELL_URLS = [
  "/offline.html",
  "/manifest.json",
  "/icons/icon-192.svg",
  "/icons/icon-512.svg",
];

const BYPASS_PREFIXES = [
  "/api/",
  "/__/auth/",
  "/dashboard",
  "/officer",
  "/admin",
];

const CACHEABLE_NAV_PATHS = new Set(["/", "/offline.html"]);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(async (cache) => {
      await Promise.allSettled(
        APP_SHELL_URLS.map(async (url) => {
          try {
            const response = await fetch(url, { cache: "reload" });
            if (response.ok) {
              await cache.put(url, response);
            }
          } catch {
            // Skip unavailable shell asset during install
          }
        })
      );
    })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => !ACTIVE_CACHES.has(key))
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

function shouldBypassRequest(request, url) {
  if (request.method !== "GET") {
    return true;
  }
  if (url.origin !== self.location.origin) {
    return true;
  }
  if (request.headers.has("authorization")) {
    return true;
  }
  return BYPASS_PREFIXES.some(
    (prefix) =>
      url.pathname === prefix ||
      url.pathname.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`)
  );
}

function isCacheFirstStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    /\.(?:woff2|woff|ttf|otf|eot)$/i.test(url.pathname)
  );
}

function isCacheablePublicResponse(response) {
  if (!response || !response.ok) return false;
  if (response.headers.has("set-cookie")) return false;
  const cacheControl = (response.headers.get("cache-control") || "").toLowerCase();
  if (cacheControl.includes("no-store") || cacheControl.includes("private")) {
    return false;
  }
  return true;
}

async function putInRuntimeCache(request, response) {
  const cache = await caches.open(RUNTIME_CACHE);
  await cache.put(request, response);
  const keys = await cache.keys();
  while (keys.length > MAX_RUNTIME_ENTRIES) {
    const oldest = keys.shift();
    if (oldest) {
      await cache.delete(oldest);
    }
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) {
    return cached;
  }
  try {
    const response = await fetch(request);
    if (isCacheablePublicResponse(response)) {
      await putInRuntimeCache(request, response.clone());
    }
    return response;
  } catch {
    return new Response("", { status: 504, statusText: "Gateway Timeout" });
  }
}

async function navigationHandler(request, url) {
  try {
    const response = await fetch(request);
    if (
      CACHEABLE_NAV_PATHS.has(url.pathname) &&
      isCacheablePublicResponse(response)
    ) {
      await putInRuntimeCache(request, response.clone());
    }
    return response;
  } catch {
    if (CACHEABLE_NAV_PATHS.has(url.pathname)) {
      const cachedPage = await caches.match(request);
      if (cachedPage) {
        return cachedPage;
      }
    }
    const offlineFallback = await caches.match("/offline.html");
    if (offlineFallback) {
      return offlineFallback;
    }
    return new Response("Offline", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (shouldBypassRequest(request, url)) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(navigationHandler(request, url));
    return;
  }

  if (isCacheFirstStaticAsset(url)) {
    event.respondWith(cacheFirst(request));
  }
});
