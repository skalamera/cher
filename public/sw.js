const name = "cher-shell-v3";
const assets = [
  "/mask.js",
  "/sample.png",
  "/manifest.webmanifest",
  "/icon.svg",
  "/cher-transparent.svg",
  "/cher.png",
  "/cher-192.png",
  "/apple-touch-icon.png",
  "/favicon.ico",
  "/favicon-16.png",
  "/favicon-32.png",
];
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.delete("cher-shell-v2"));
});
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(name);
      const page = await fetch("/");
      await cache.put("/", page.clone());
      const html = await page.text();
      const paths = Array.from(
        html.matchAll(
          /(?:src|href)="(\/_next\/static\/[^"]+\.(?:css|js|woff2))"/g,
        ),
        (m) => m[1],
      );
      await cache.addAll([...new Set([...paths, ...assets])]);
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (
    event.request.method !== "GET" ||
    url.origin !== location.origin ||
    url.pathname.startsWith("/api/")
  )
    return;
  if (event.request.mode === "navigate" && url.pathname === "/")
    event.respondWith(fetch(event.request).catch(() => caches.match("/")));
  else if (
    url.pathname.startsWith("/_next/static/") ||
    assets.includes(url.pathname)
  )
    event.respondWith(
      caches
        .match(event.request, { ignoreSearch: assets.includes(url.pathname) })
        .then((r) => r || fetch(event.request)),
    );
});
