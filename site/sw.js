// Opens the app quickly on weak internet. App files only: pay, scores and letters are never kept here.
const C = 'app-13b64e11cabb';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || /\.apk$/.test(u.pathname) || (u.origin !== location.origin && !/^fonts\.(gstatic|googleapis)\.com$/.test(u.hostname))) return;
  const keep = r => { if (r.ok) { const x = r.clone(); caches.open(C).then(c => c.put(e.request, x)); } return r; };
  e.respondWith(/\.(webp|png|woff2|ttf|gz)$|\/vendor\/ocr\//.test(u.pathname) ? caches.match(e.request).then(r => r || fetch(e.request).then(keep)) : fetch(e.request).then(keep).catch(() => caches.match(e.request).then(r => r || caches.match('./'))));
});
