/* Ama Bhasa — offline cache.
   The shell is stored on install. Recordings and pictures are kept the first
   time a child opens the set that uses them, so the app gets more usable
   offline the more it is used. */
const VERSION = "ama-bhasa-v1";
const SHELL = [
  "./", "./index.html", "./manifest.webmanifest",
  "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png",
  "./art/banner.webp", "./art/santhali.webp", "./art/ho.webp", "./art/juang.webp",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(VERSION)
      .then((c) => Promise.allSettled(SHELL.map((u) => c.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // YouTube and the rest go straight out
  if (req.headers.has("range")) return;              // let the browser seek audio and video itself

  const isPage = req.mode === "navigate" || url.pathname.endsWith("/index.html");

  if (isPage) {
    // newest page wins, but a cached one is better than nothing
    e.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match("./index.html")))
    );
    return;
  }

  // everything else: use what we have, otherwise fetch it and keep it
  e.respondWith(
    caches.match(req).then((hit) =>
      hit || fetch(req).then((res) => {
        if (res && res.ok && res.status === 200) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
        }
        return res;
      })
    )
  );
});
