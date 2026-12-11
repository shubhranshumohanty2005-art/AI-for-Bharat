const CACHE_VERSION = "creditsetu-v2";
const SHELL_CACHE = `${CACHE_VERSION}-shell`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;
const ACTIVE_CACHES = new Set([SHELL_CACHE, RUNTIME_CACHE]);

const APP_SHELL_URLS = [
  "/",
  "/offline.html",
  "/manifest.json",
  "/icons/icon-192.svg",
  "/icons/icon-512.svg",
];

const PUBLIC_SWR_PATHS = new Set(["/api/schemes", "/manifest.json"]);

const PRIVATE_API_PREFIXES = [
  "/api/cases",
  "/api/auth",
  "/api/consent",
  "/api/profile",
  "/api/explain",
  "/api/referrals",
  "/api/officer",
  "/api/admin",
  "/api/assist",
  "/api/persona-stats",
  "/api/transcribe",
  "/api/health",
];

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

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    /\.(?:woff2|css|js|svg|png|jpg|jpeg|webp|ico)$/i.test(url.pathname)
  );
}

function isPrivateOrAuthApi(request, url) {
  if (request.headers.has("authorization")) {
    return true;
  }
  if (!url.pathname.startsWith("/api/")) {
    return false;
  }
  if (PUBLIC_SWR_PATHS.has(url.pathname)) {
    return false;
  }
  if (PRIVATE_API_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) {
    return true;
  }
  return true;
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

async function networkOnlyApi(request) {
  try {
    return await fetch(request, { cache: "no-store" });
  } catch {
    return new Response(
      JSON.stringify({
        code: "NETWORK_OFFLINE",
        message_key: "errors.network_error",
      }),
      {
        status: 503,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "private, no-store",
        },
      }
    );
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
      const cache = await caches.open(RUNTIME_CACHE);
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    return new Response("", { status: 504, statusText: "Gateway Timeout" });
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(RUNTIME_CACHE);
  const cached = await cache.match(request);

  const networkPromise = fetch(request)
    .then(async (response) => {
      if (isCacheablePublicResponse(response)) {
        await cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    return cached;
  }

  const networkResponse = await networkPromise;
  if (networkResponse) {
    return networkResponse;
  }

  return new Response("", { status: 504, statusText: "Gateway Timeout" });
}

async function navigationHandler(request) {
  try {
    const response = await fetch(request);
    if (isCacheablePublicResponse(response)) {
      const cache = await caches.open(RUNTIME_CACHE);
      await cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cachedPage = await caches.match(request);
    if (cachedPage) {
      return cachedPage;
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
  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  if (isPrivateOrAuthApi(request, url)) {
    event.respondWith(networkOnlyApi(request));
    return;
  }

  if (PUBLIC_SWR_PATHS.has(url.pathname)) {
    event.respondWith(staleWhileRevalidate(request));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(navigationHandler(request));
    return;
  }

  if (isStaticAsset(url)) {
    event.respondWith(cacheFirst(request));
  }
});
