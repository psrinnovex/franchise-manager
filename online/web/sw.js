// Opens the app quickly on weak internet. App files only: pay, scores and letters are never kept here.
const C = 'app-__V__', TAP = 'fm-tap';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C && x !== TAP).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || /\.apk$/.test(u.pathname) || (u.origin !== location.origin && !/^fonts\.(gstatic|googleapis)\.com$/.test(u.hostname))) return;
  const page = e.request.mode === 'navigate', keep = r => { if (r.ok) { const x = r.clone(); caches.open(C).then(c => c.put(page ? u.origin + u.pathname : e.request, x)); } return r; };
  e.respondWith(/\.(webp|png|woff2|ttf|gz)$|\/vendor\/ocr\//.test(u.pathname) ? caches.match(e.request).then(r => r || fetch(e.request).then(keep)) : fetch(e.request).then(keep).catch(() => caches.match(e.request, { ignoreSearch: page }).then(r => r || caches.match('./'))));
});

/* ---------- alerts ---------- */
// Each app has its own copy of this file at work, for /owner or for /staff, so an alert always comes to the right app.
const HOME = new URL(self.registration.scope).pathname, APP = HOME === '/staff' ? 'staff' : 'owner', NAME = APP === 'staff' ? 'Store Staff' : 'Store Owner', ICON = APP === 'staff' ? '/staff-192.png' : '/icon-192.png';
const windows = async () => (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(c => new URL(c.url).pathname.startsWith(HOME)), tell = (L, x) => L.forEach(c => c.postMessage({ app: APP, ...x }));
// Is the screen of this alert open in front of the person right now?
const onScreen = (L, go) => (go ? Promise.all(L.filter(c => c.visibilityState === 'visible').map(c => new Promise(ok => { const m = new MessageChannel(); m.port1.onmessage = e => ok(e.data === true); setTimeout(() => ok(false), 400); c.postMessage({ app: APP, on: go }, [m.port2]); }))).then(R => R.includes(true)) : Promise.resolve(false));
self.addEventListener('push', e => e.waitUntil((async () => {   // the app's name is in the tag, because a browser counts tags per site: one app's alert would take the place of the other's
  let x = {}; try { x = e.data.json() || {}; } catch {} const reg = self.registration, tag = `${APP}-${x.tag || 'alert'}`, L = await windows(), seen = await onScreen(L, x.go), was = await reg.getNotifications({ tag }).catch(() => []);
  const twice = was.some(n => n.data && n.data.i === x.i), quiet = seen || twice;   // the same alert once more takes the place of the first, without a sound
  await reg.showNotification(x.title || NAME, { body: x.body || '', icon: ICON, badge: '/icon-alert.png', tag, renotify: !quiet, silent: quiet, timestamp: Number(x.at) || Date.now(), data: { i: x.i, kind: x.kind || '', go: x.go || '' } });
  if (navigator.setAppBadge && Number.isInteger(x.n)) await (x.n ? navigator.setAppBadge(x.n) : navigator.clearAppBadge()).catch(() => {});
  tell(L, { alert: { i: x.i, kind: x.kind } });
  if (seen) { await new Promise(ok => setTimeout(ok, 1500)); (await reg.getNotifications({ tag })).forEach(n => n.close()); }
})()));
self.addEventListener('notificationclick', e => {
  e.notification.close(); const x = e.notification.data || {}, tap = { i: x.i, kind: x.kind, go: x.go };
  e.waitUntil((async () => {
    const note = caches.open(TAP).then(c => c.put(`/tap-${APP}`, new Response(JSON.stringify({ ...tap, t: Date.now() })))).catch(() => {});
    const L = await windows(), c = L.find(w => w.visibilityState === 'visible') || L[0]; if (c) { try { const w = await c.focus(); await note; tell([w || c], { tap }); return; } catch {} }
    await note; await self.clients.openWindow(`${HOME}#tap=${encodeURIComponent(JSON.stringify([tap.i, tap.kind, tap.go]))}`);
  })());
});
self.addEventListener('pushsubscriptionchange', e => e.waitUntil(windows().then(L => tell(L, { again: 1 }))));
