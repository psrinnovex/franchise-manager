// Opens the app quickly on weak internet. App files only: pay, scores and letters are never kept here.
// The big files of the photo reader have their own place, 'reader-…' (app/js/reader.js), and stay when the app is updated.
const C = 'app-c612c6bb57be';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C && !/^reader-/.test(x)).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || /\.apk$|\/vendor\/ocr\/.*\.gz$/.test(u.pathname) || (u.origin !== location.origin && !/^fonts\.(gstatic|googleapis)\.com$/.test(u.hostname))) return;
  const keep = r => { if (r.ok) { const x = r.clone(); caches.open(C).then(c => c.put(e.request, x)); } return r; };
  e.respondWith(/\.(webp|png|woff2|ttf|gz)$|\/vendor\/ocr\//.test(u.pathname) ? caches.match(e.request).then(r => r || fetch(e.request).then(keep)) : fetch(e.request).then(keep).catch(() => caches.match(e.request).then(r => r || caches.match('./'))));
});

// An alert arrives, also when the app is closed. It was locked for this phone, and the phone has opened it already.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json() || {}; } catch {} const app = d.app === 'owner' ? 'owner' : 'staff';
  e.waitUntil((async () => {
    let bad = ''; await self.registration.showNotification(d.t || (app === 'owner' ? 'Store Owner' : 'Store Staff'), { body: d.b || '', tag: d.tag || 'store', renotify: !d.quiet, silent: !!d.quiet, icon: app === 'owner' ? '/icon-192.png' : '/staff-192.png', badge: '/badge-96.png', lang: ['en', 'hi', 'kn', 'te'][d.l] || 'en', timestamp: d.at || Date.now(), requireInteraction: !!d.hot, data: { go: d.go || null, app } }).catch(x => { bad = String((x && x.message) || x).slice(0, 160); });
    try { if (self.navigator.setAppBadge && d.n && app === 'owner') await self.navigator.setAppBadge(d.n); } catch {}
    for (const c of await self.clients.matchAll({ type: 'window', includeUncontrolled: true })) c.postMessage({ fm: 'alert', came: 1, bad });   // an open page then says that it reached the phone
  })());
});
// A tap opens the right screen. What it opens may say m: 1, then the Staff app shows the store to its manager. If the app is on the screen already it goes there, otherwise it is opened.
self.addEventListener('notificationclick', e => {
  e.notification.close(); const { go, app } = e.notification.data || {}, page = `/${app === 'owner' ? 'owner' : 'staff'}`, url = page + (go ? `#go=${encodeURIComponent(JSON.stringify(go))}` : '');
  e.waitUntil((async () => {
    const c = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(x => new URL(x.url).pathname === page), seen = c.find(x => x.visibilityState === 'visible');
    if (seen) { try { await seen.focus(); } catch {} return seen.postMessage({ fm: 'alert', go }); }
    try { if (await self.clients.openWindow(url)) return; } catch {}
    if (c[0]) { await c[0].focus(); c[0].postMessage({ fm: 'alert', go }); }
  })());
});
