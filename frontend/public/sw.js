const CACHE_NAME = "ownmedia-offline-v2";
const OFFLINE_URL = "/offline.html";
const CORE_ASSETS = [
    OFFLINE_URL,
    "/manifest.json",
    "/favicon.svg",
    "/icons/icon-192.png",
    "/icons/icon-512.png"
];

self.addEventListener("install", (event) => {
    event.waitUntil(
        (async () => {
            const cache = await caches.open(CACHE_NAME);
            const appResponse = await fetch("/", { cache: "reload" });
            if (!appResponse.ok) {
                throw new Error("Could not cache the OwnMedia app shell.");
            }
            await cache.put("/", appResponse.clone());
            await cache.put("/index.html", appResponse.clone());

            const html = await appResponse.text();
            const assets = new Set(CORE_ASSETS);
            const assetPattern = /(?:src|href)=["']([^"']+\.(?:js|css)(?:\?[^"']*)?)["']/gi;

            for (const match of html.matchAll(assetPattern)) {
                const assetUrl = new URL(match[1], self.location.origin);
                if (assetUrl.origin === self.location.origin) {
                    assets.add(`${assetUrl.pathname}${assetUrl.search}`);
                }
            }

            await Promise.all(
                [...assets].map(async (asset) => {
                    const response = await fetch(asset, { cache: "reload" });
                    if (!response.ok) {
                        throw new Error(`Could not cache OwnMedia app asset: ${asset}`);
                    }
                    await cache.put(asset, response);
                })
            );
            await self.skipWaiting();
        })()
    );
});

self.addEventListener("activate", (event) => {
    event.waitUntil(
        (async () => {
            const cacheNames = await caches.keys();
            await Promise.all(
                cacheNames
                    .filter((name) =>
                        (name.startsWith("ownmedia-offline-") ||
                            name.startsWith("downloader-offline-")) &&
                        name !== CACHE_NAME)
                    .map((name) => caches.delete(name))
            );
            await self.clients.claim();
        })()
    );
});

self.addEventListener("fetch", (event) => {
    const request = event.request;
    const url = new URL(request.url);

    if (
        request.method !== "GET" ||
        url.origin !== self.location.origin ||
        request.headers.has("range")
    ) {
        return;
    }

    if (request.mode === "navigate" && ["/", "/index.html"].includes(url.pathname)) {
        event.respondWith(
            (async () => {
                try {
                    const response = await fetch(request, { cache: "no-store" });
                    if (response.ok) {
                        const cache = await caches.open(CACHE_NAME);
                        await cache.put("/", response.clone());
                        await cache.put("/index.html", response.clone());
                    }
                    return response;
                } catch {
                    const cache = await caches.open(CACHE_NAME);
                    return (
                        await cache.match(url.pathname, { ignoreVary: true }) ||
                        await cache.match("/", { ignoreVary: true }) ||
                        await cache.match(OFFLINE_URL, { ignoreVary: true }) ||
                        Response.error()
                    );
                }
            })()
        );
        return;
    }

    const isAppAsset =
        url.pathname.startsWith("/assets/") ||
        CORE_ASSETS.includes(url.pathname);
    if (!isAppAsset) return;

    event.respondWith(
        (async () => {
            const cache = await caches.open(CACHE_NAME);
            const cached = await cache.match(request, { ignoreVary: true });
            if (cached) return cached;

            const response = await fetch(request);
            if (response.ok) {
                await cache.put(request, response.clone());
            }
            return response;
        })()
    );
});