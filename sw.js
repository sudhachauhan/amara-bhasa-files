/* Ama Bhasa — offline cache.
   The shell is stored on install. Recordings, pictures and book pages are kept
   the first time they are used, so the app works better offline the more it is
   used.

   Freshness: everything is served from the cache at once and refetched in the
   background, so a file replaced in the repo appears the next time the app is
   opened. VERSION is stamped at build time; changing it clears the old cache
   outright, so a new index.html brings its media with it immediately. */
const VERSION = "ama-bhasa-20261203-1030";
const SHELL = [
  "./", "./index.html", "./manifest.webmanifest",
  "./icon-192.png", "./icon-512.png", "./icon-maskable-512.png",
  "./art/banner.webp", "./art/santhali.webp", "./art/ho.webp", "./art/juang.webp",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(VERSION)
      .then((c) => Promise.allSettled(SHELL.map((u) => c.add(new Request(u, { cache: "reload" })))))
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

  // everything else: answer from the cache now, quietly fetch a fresh copy for next time
  e.respondWith(
    caches.match(req).then((hit) => {
      const live = fetch(req).then((res) => {
        if (res && res.ok && res.status === 200) {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
        }
        return res;
      }).catch(() => hit);
      return hit || live;
    })
  );
});
