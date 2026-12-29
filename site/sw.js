// Opens the app quickly on weak internet. App files only: pay, scores and letters are never kept here.
// The big files of the photo reader have their own place, 'reader-…' (app/js/reader.js), and stay when the app is updated.
const C = 'app-7abb5b1b6332';
self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C && !/^reader-/.test(x)).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || /\.apk$|\/vendor\/ocr\/.*\.gz$/.test(u.pathname) || (u.origin !== location.origin && !/^fonts\.(gstatic|googleapis)\.com$/.test(u.hostname))) return;
  const keep = r => { if (r.ok) { const x = r.clone(); caches.open(C).then(c => c.put(e.request, x)); } return r; };
  e.respondWith(/\.(webp|png|woff2|ttf|gz|mp3)$|\/vendor\/ocr\//.test(u.pathname) ? caches.match(e.request).then(r => r || fetch(e.request).then(keep)) : fetch(e.request).then(keep).catch(() => caches.match(e.request).then(r => r || caches.match('./'))));
});

// The New Year gift (app/js/fest.js) has its own words, picture and button. Its message has an id that begins with "fest-", and with "fest-z" when it is about the night of 31 December.
const FEST = [['🎁 A New Year gift is waiting for you', 'Tap to open it in the app.', 'Open my gift', 'Extra money on the night of 31 December. Tap to see how much.'], ['🎁 नए साल का तोहफ़ा आपका इंतज़ार कर रहा है', 'ऐप में खोलने के लिए टैप करें।', 'तोहफ़ा खोलें', '31 दिसंबर की रात अतिरिक्त पैसे। कितने, देखने के लिए टैप करें।'], ['🎁 ಹೊಸ ವರ್ಷದ ಉಡುಗೊರೆ ನಿಮಗಾಗಿ ಕಾಯುತ್ತಿದೆ', 'ಆ್ಯಪ್‌ನಲ್ಲಿ ತೆರೆಯಲು ಟ್ಯಾಪ್ ಮಾಡಿ.', 'ಉಡುಗೊರೆ ತೆರೆಯಿರಿ', 'ಡಿಸೆಂಬರ್ 31 ರ ರಾತ್ರಿ ಹೆಚ್ಚುವರಿ ಹಣ. ಎಷ್ಟು ಎಂದು ನೋಡಲು ಟ್ಯಾಪ್ ಮಾಡಿ.'], ['🎁 కొత్త సంవత్సర కానుక మీ కోసం ఎదురుచూస్తోంది', 'యాప్‌లో తెరవడానికి నొక్కండి.', 'కానుక తెరవండి', 'డిసెంబర్ 31 రాత్రి అదనపు డబ్బు. ఎంతో చూడటానికి నొక్కండి.']];
// An app that is open on the screen plays the store's own tone (app/js/chime.js), and then the phone does not ring as well. Without a quick yes from the page, the phone rings.
const pageRings = async (app, ask) => { const c = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(x => new URL(x.url).pathname === `/${app}` && x.visibilityState === 'visible'); if (!c.length) return false; return Promise.race([new Promise(r => setTimeout(() => r(false), 450)), ...c.map(x => new Promise(r => { const m = new MessageChannel(); m.port1.onmessage = e => e.data === true && r(true); x.postMessage({ fm: 'ring', ...ask }, [m.port2]); }))]); };
// An alert arrives, also when the app is closed. It was locked for this phone, and the phone has opened it already.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json() || {}; } catch {} const app = d.app === 'owner' ? 'owner' : 'staff';
  e.waitUntil((async () => {
    const id = String((d.go && d.go.id) || ''), fest = app === 'staff' && d.go && d.go.v === 'note' && id.startsWith('fest-') ? FEST[d.l] || FEST[0] : null, inApp = !d.quiet && (await pageRings(app, { id: d.go && d.go.v === 'note' ? id : `a${d.a}`, hot: !!d.hot, fest: !!fest }).catch(() => false));
    let bad = ''; await self.registration.showNotification((fest && fest[0]) || d.t || (app === 'owner' ? 'Store Owner' : 'Store Staff'), { body: fest ? fest[id.startsWith('fest-z') ? 3 : 1] : d.b || '', ...(fest ? { image: '/art/fest-push.webp', actions: [{ action: 'open', title: fest[2] }] } : {}), ...(d.quiet || inApp ? {} : { vibrate: fest ? [90, 60, 90, 60, 90, 60, 320] : [180, 80, 180] }), tag: d.tag || 'store', renotify: !d.quiet, silent: !!d.quiet || inApp, icon: app === 'owner' ? '/icon-192.png' : '/staff-192.png', badge: '/badge-96.png', lang: ['en', 'hi', 'kn', 'te'][d.l] || 'en', timestamp: d.at || Date.now(), requireInteraction: !!d.hot, data: { go: d.go || null, app } }).catch(x => { bad = String((x && x.message) || x).slice(0, 160); });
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
