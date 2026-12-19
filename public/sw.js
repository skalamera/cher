const name = "cher-shell-v7";
const reveal = "/cher-reveal-violet.mp4";
const assets = [
  "/cher-reveal-violet.webp",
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
  event.waitUntil(caches.delete("cher-shell-v6"));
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
      await cache.add(reveal).catch(() => {});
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
  if (url.pathname === reveal) {
    event.respondWith(serveReveal(event.request));
    return;
  }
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

// Media players may request only a byte range, including for offline playback.
async function serveReveal(request) {
  const cached = await caches.match(reveal);
  if (!cached) return fetch(request);
  const range = request.headers.get("Range");
  if (!range) return cached;
  const match = /^bytes=(\d+)-(\d*)$/.exec(range);
  if (!match) return fetch(request);
  const blob = await cached.blob();
  const start = Number(match[1]);
  const end = Math.min(Number(match[2] || blob.size - 1), blob.size - 1);
  if (start > end)
    return new Response(null, {
      status: 416,
      headers: { "Content-Range": "bytes */" + blob.size },
    });
  return new Response(blob.slice(start, end + 1), {
    status: 206,
    headers: {
      "Accept-Ranges": "bytes",
      "Content-Type": "video/mp4",
      "Content-Length": String(end - start + 1),
      "Content-Range": "bytes " + start + "-" + end + "/" + blob.size,
    },
  });
}
