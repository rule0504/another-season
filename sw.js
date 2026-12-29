/* 《어나더 시즌》 v1.3.1 — PWA 서비스 워커 (GitHub Pages https 전용)
   전략: Network-first with cache fallback — 온라인이면 항상 최신 파일, 오프라인이면 마지막 캐시로 플레이.
   범위: 같은 출처(GitHub Pages /another-season/)의 GET 요청만 다룬다. 실시간 멀티(Supabase WebSocket·REST)는 가로채지 않는다. */
const VERSION = 'v1.3.1';
const CACHE = 'another-season-' + VERSION;
const CORE = [
  './',
  './index.html',
  './style.css',
  './js/art_manifest.js',
  './js/sprite.js',
  './js/data.js',
  './js/interiors_data.js',
  './js/world.js',
  './js/ui.js',
  './js/game.js',
  './js/v100.js',
  './js/coop.js',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(
    caches.open(CACHE)
      .then(function (c) { return c.addAll(CORE); })
      .catch(function () { /* 일부 파일이 없어도 설치 자체는 진행 */ })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.filter(function (k) {
          return k.indexOf('another-season-') === 0 && k !== CACHE;
        }).map(function (k) { return caches.delete(k); }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;

  var isDoc = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');

  e.respondWith(
    fetch(req).then(function (res) {
      if (res && res.ok && res.status === 200 && res.type === 'basic') {
        var cp = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, cp); }).catch(function () {});
      }
      return res;
    }).catch(function () {
      return caches.match(req).then(function (hit) {
        if (hit) return hit;
        if (isDoc) return caches.match('./index.html').then(function (doc) { return doc || caches.match('./'); });
        return Response.error();
      });
    })
  );
});
