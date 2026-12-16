const CACHE_NAME = "downloader-offline-v1";
const OFFLINE_URL = "/offline.html";

// Install the service worker
self.addEventListener("install", (event) => {

    event.waitUntil(
        (async () => {

            const cache = await caches.open(CACHE_NAME);

            await cache.add(
                new Request(OFFLINE_URL, {
                    cache: "reload"
                })
            );

            await self.skipWaiting();

        })()
    );

});

// Activate the service worker
self.addEventListener("activate", (event) => {

    event.waitUntil(
        (async () => {

            const cacheNames = await caches.keys();

            await Promise.all(
                cacheNames
                    .filter((name) =>
                        name.startsWith("downloader-offline-") &&
                        name !== CACHE_NAME
                    )
                    .map((name) => caches.delete(name))
            );

            await self.clients.claim();

        })()
    );

});

// Handle homepage navigation
self.addEventListener("fetch", (event) => {

    const request = event.request;
    const url = new URL(request.url);

    // Only handle homepage navigation
    if (
        request.method !== "GET" ||
        request.mode !== "navigate" ||
        url.origin !== self.location.origin ||
        !["/", "/index.html"].includes(url.pathname) ||
        url.search !== "" ||
        request.headers.has("range")
    ) {
        return;
    }

    event.respondWith(
        (async () => {

            try {

                // Always request the latest homepage
                return await fetch(request, {
                    cache: "no-store"
                });

            } catch (error) {

                // Display the offline screen
                const cache = await caches.open(CACHE_NAME);

                const offlinePage =
                    await cache.match(OFFLINE_URL);

                return offlinePage || Response.error();

            }

        })()
    );

});