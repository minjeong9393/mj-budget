/* 민정 가계부 서비스워커 — 앱 셸을 offline 캐시 */
/* v10: 화면(HTML) 요청은 네트워크 우선 — 새 버전이 바로 반영된다.
 *      이미지·아이콘 같은 정적 파일만 캐시 우선. */
var CACHE = 'mj-budget-v10';
var FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  './favicon.png',
  './favicon.ico'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

/* 화면(HTML) 요청인지 — 주소 이동이거나, 경로가 / 또는 index.html 로 끝나는 요청 */
function isHTMLRequest(req) {
  if (req.mode === 'navigate') return true;
  var path = '';
  try { path = new URL(req.url).pathname; } catch (err) { path = ''; }
  return /\/$/.test(path) || /\/index\.html$/.test(path);
}

/* 브라우저 HTTP 캐시까지 건너뛰는 화면 요청 (navigate 요청에는 RequestInit을 못 붙이므로 새로 만든다) */
function networkHTML(req) {
  var r = req;
  try {
    r = new Request(req.url, { cache: 'no-store', credentials: 'same-origin', redirect: 'follow' });
  } catch (err) {
    r = req;
  }
  return fetch(r);
}

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var req = e.request;

  /* 1) 화면은 네트워크 우선 — 최신 버전을 받아 오고, 받은 응답은 캐시에도 저장 */
  if (isHTMLRequest(req)) {
    e.respondWith(
      networkHTML(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
        }
        return res;
      }).catch(function () {
        return caches.match(req).then(function (hit) {
          return hit || caches.match('./index.html') || caches.match('./');
        });
      })
    );
    return;
  }

  /* 2) 그 밖의 정적 파일(이미지·아이콘 등)은 기존처럼 캐시 우선 */
  e.respondWith(
    caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (res) {
        var copy = res.clone();
        caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
        return res;
      }).catch(function () { return caches.match('./index.html'); });
    })
  );
});
