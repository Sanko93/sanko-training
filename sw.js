const prefix = 'sanko:' + self.registration.scope + ':';
const release = '9c084239b7856e48';
const version = prefix + release;
const files = ["index.html","style.css","app.js","icons.js","running.js","schedule.js","plan.js","exercises.json","body.woff2","display.woff2","manifest.webmanifest","img/upper.jpg","img/lower.jpg","img/rest.jpg","img/cable.jpg","barlow-license.txt","dm-license.txt","lucide-license.txt","icon-180.png","icon-192.png","icon-512.png"];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(version).then(cache =>
    cache.addAll(files.map(file => new Request(file + '?release=' + release, {cache: 'reload'}))))
    .then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys())
      if (key.startsWith(prefix) && key !== version) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const file = request.url.slice(self.registration.scope.length).split(/[?#]/)[0] || 'index.html';
  if (!files.includes(file)) return;
  event.respondWith(caches.open(version).then(async cache => (await cache.match(file + '?release=' + release)) || fetch(request)));
});
