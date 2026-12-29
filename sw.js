// VERSION과 FILES는 npm run stamp가 채운다 (npm start 중에는 자동)
const VERSION = '2c0eb01293';
const FILES = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/app.js',
  'js/body.js',
  'js/exercises.js',
  'js/gear.js',
  'js/logic.js',
  'js/sample.js',
  'js/store.js',
  'js/timer.js',
  'js/ui.js',
  'js/views/exercise.js',
  'js/views/log.js',
  'js/views/muscles.js',
  'js/views/pad.js',
  'js/views/picker.js',
  'js/views/plates.js',
  'js/views/settings.js',
  'js/views/workout.js',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon.svg',
];
const CACHE = `hanpandeo-${VERSION}`;

self.addEventListener('install', e => {
  // 브라우저의 HTTP 캐시를 거치지 않고 새로 받아야 버전이 섞이지 않는다
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('hanpandeo-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
self.addEventListener('message', e => { if (e.data === 'update') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const hit = await c.match(e.request, { ignoreSearch: true }) ?? (e.request.mode === 'navigate' ? await c.match('index.html') : null);
    return hit ?? fetch(e.request);
  })());
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(l => (l[0] ? l[0].focus() : self.clients.openWindow('./'))));
});
