const name = "clad-shell-v20";
const reveal = "/clad-reveal.mp4";
const segmentation = [
  "/ort/ort.wasm.bundle.min.mjs",
  "/ort/ort-wasm-simd-threaded.mjs",
  "/ort/ort-wasm-simd-threaded.wasm",
  "/u2netp.onnx",
];
const assets = [
  "/clad-reveal.webp",
  "/mask.js",
  "/sample.png",
  "/manifest.webmanifest",
  "/icon.svg",
  "/clad-black.png",
  "/clad-white.png",
  "/clad.png",
  "/clad-192.png",
  "/apple-touch-icon.png",
  "/favicon.ico",
  "/favicon-16.png",
  "/favicon-32.png",
];
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const oldShells = (await caches.keys()).filter(
        (key) => key !== name && /^(cher|clad)-shell-v[0-9]+$/.test(key),
      );
      await Promise.all(oldShells.map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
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
      await self.skipWaiting();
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
  // Cache the model on first use without delaying app installation.
  if (segmentation.includes(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open("clad-cutout-v1");
        const cached = await cache.match(event.request);
        if (cached) return cached;
        const response = await fetch(event.request);
        if (response.ok)
          await cache.put(event.request, response.clone()).catch(() => {});
        return response;
      })(),
    );
    return;
  }
  if (url.pathname === reveal) {
    event.respondWith(serveReveal(event.request));
    return;
  }
  if (event.request.mode === "navigate" && url.pathname === "/")
    event.respondWith(
      fetch(event.request).catch(() => caches.match("/", { cacheName: name })),
    );
  else if (
    url.pathname.startsWith("/_next/static/") ||
    assets.includes(url.pathname)
  )
    event.respondWith(
      caches
        .match(event.request, {
          cacheName: name,
          ignoreSearch: assets.includes(url.pathname),
        })
        .then((r) => r || fetch(event.request)),
    );
});

// Media players may request only a byte range, including for offline playback.
async function serveReveal(request) {
  const cached = await caches.match(reveal, { cacheName: name });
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
