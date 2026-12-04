// BZG Kurye – basit service worker (uygulamanın yüklenebilmesi için)
var KAP = 'bzg-v2';
var KABUK = ['kurye/', 'kurye/index.html', 'kurye/manifest.webmanifest', 'kurye/ikon-192.png', 'kurye/ikon-512.png',
  'yonetim/', 'yonetim/index.html', 'yonetim/manifest.webmanifest', 'yonetim/ikon-192.png', 'yonetim/ikon-512.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(KAP).then(function (c) { return c.addAll(KABUK); }));
  self.skipWaiting();
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (k) {
    return Promise.all(k.filter(function (x) { return x !== KAP; }).map(function (x) { return caches.delete(x); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).then(function (y) {
    var k = y.clone(); caches.open(KAP).then(function (c) { c.put(r, k); }); return y;
  }).catch(function () { return caches.match(r); }));
});
