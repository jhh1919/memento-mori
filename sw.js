// 오프라인 캐시. 앱 파일은 캐시 우선, 명언 목록은 네트워크 우선(새 명언이 바로 반영되도록).
// 앱 파일을 바꿔 올릴 때는 VERSION을 올린다.
const VERSION = 'mm-v9';
const APP_FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/time.js', 'js/survey.js', 'js/store.js', 'js/quotes.js', 'js/lifetable.js', 'js/checkup.js', 'js/counts.js',
  'data/lifetable-2025.js', 'data/survey-factors.js', 'data/quotes.json',
  'fonts/Pretendard-ExtraLight.subset.woff2', 'fonts/Pretendard-Light.subset.woff2', 'fonts/Pretendard-Regular.subset.woff2', 'fonts/Pretendard-SemiBold.subset.woff2',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(APP_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.endsWith('/data/quotes.json')) {
    e.respondWith(
      fetch(e.request).then(res => {
        const copy = res.clone();
        caches.open(VERSION).then(c => c.put('data/quotes.json', copy));
        return res;
      }).catch(() => caches.match('data/quotes.json')),
    );
    return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request)));
});
