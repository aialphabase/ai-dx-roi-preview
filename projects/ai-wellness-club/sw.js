/* ===== Service Worker =====
   基本のキャッシュのみ。コアファイルは cache-first、他は network-first。
   ============================== */
var CACHE = "awc-v2";
var CORE = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return c.addAll(CORE);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (k) {
        if (k !== CACHE) return caches.delete(k);
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;

  var url = new URL(req.url);
  var isCore = CORE.some(function (p) {
    return url.pathname === new URL(p, self.location.href).pathname;
  });

  if (isCore) {
    // cache-first
    e.respondWith(
      caches.match(req).then(function (hit) {
        return hit || fetch(req).then(function (res) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); });
          return res;
        });
      })
    );
    return;
  }

  // それ以外は network-first、オフライン時はキャッシュへフォールバック
  e.respondWith(
    fetch(req).catch(function () {
      return caches.match(req);
    })
  );
});
