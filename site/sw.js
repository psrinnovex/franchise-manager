// The app on the phone. App files only: pay, scores, letters and photos are never kept here.
// The phone keeps one whole copy of the app and opens from it, also without internet and when the website is switched off because its free limit is used up.
// When the app opens it asks for one small file, files.json (online/files.py), instead of all its files. If that names a newer app, the files that changed are fetched first, all or none, and then the new app opens.
// A file is kept under its fingerprint, so a file that did not change is never fetched twice. The big files of the photo reader have their own place, 'reader-…' (app/js/reader.js).
const V = 'd100ec5820d3', BOX = 'files-1', OWN = location.origin;
// A second website with the same files, on Cloudflare (wrangler.jsonc), where files are free and without a limit. Phones take new files from there first, and from this website when it does not answer. Both are asked which app is the newest, and a phone never goes back to an older one. Copies of the app for tests have no second website.
const SPARE = location.hostname === 'pshr-franchise-manager.netlify.app' ? 'https://franchise-manager.psrinnovex.workers.dev' : '';
const SAFE = { 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'permissions-policy': 'camera=(), microphone=(self), geolocation=()' };   // the page itself uses the microphone (the character listens)
const at = k => `${OWN}/-/${k}`, keep = async (k, x) => (await caches.open(BOX)).put(at(k), x), kept = async k => (await caches.open(BOX)).match(at(k)), parse = t => ({ ...JSON.parse(t), t });
const get = async (from, path, ms = 25000) => { const r = await fetch(from + path, { cache: 'no-cache', credentials: 'omit', signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error(`${r.status} ${path}`); return r; };
// A file as the app's own: the page refuses one that still carries the address of the second website.
const own = (b, r) => new Response(b, { headers: { ...SAFE, 'content-type': r.headers.get('content-type') || '' } });
// 'late' is there while the second website does not answer but this one does: some networks may block it. Then nothing waits for it, and it is asked all the same, so that it is used again by itself.
const sites = async () => (!SPARE ? [OWN] : (await kept('late')) ? [OWN, SPARE] : [SPARE, OWN]);
// One at a time, also when the staff app and the owner app are both on this phone.
const alone = f => (navigator.locks ? navigator.locks.request(BOX, f) : f());
const list = async () => { const r = await kept('now'); return r ? parse(await r.text()) : null; };
// Where a file is kept. '' for a file that the list does not know.
const place = (L, p) => { if (!L) return ''; const d = Object.keys(L.dirs).find(x => p.startsWith(x)); return L.must[p] || L.later[p] || (d ? L.dirs[d] + p : ''); };
// Fetches one file and keeps it, if it is the one that the list means: an error page or a file of another version is not. Netlify writes a comment into the pages, so a page is known by what it opens.
async function bring(from, p, want, ms) {
  const r = await get(from, p, ms), b = await r.arrayBuffer(), h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(n => n.toString(16).padStart(2, '0')).join('').slice(0, 12);
  if (/^\/(staff|owner)?$/.test(p) ? !new TextDecoder().decode(b).includes('src="js/online.js"') : h !== want) throw new Error(`not the right file: ${p}`); await keep(want, own(b, r));
}
const each = async (L, n, f) => { L = [...L]; await Promise.all(Array.from({ length: n }, async () => { for (let x; (x = L.shift()); ) await f(x).catch(e => { L.length = 0; throw e; }); })); };
const missing = async o => { const have = new Set((await (await caches.open(BOX)).keys()).map(r => r.url)); return Object.entries(o).filter(([, h]) => !have.has(at(h))); };
// The pictures and the parts that are not used every day come after the app is open.
const rest = async L => { const M = L ? await missing(L.later) : []; for (const from of await sites()) if (M.length) try { return await each(M, 2, ([p, h]) => bring(from, p, h)); } catch (e) { console.warn(from, e); } };
const wait = ms => new Promise(r => setTimeout(r, ms));
// Takes the app that a list names, all or none. The same app again: only what is missing on the phone.
const take = L => alone(async () => {
  const old = await list(); if (old && L.at < old.at) return true;
  for (const from of [L.from, ...(await sites()).filter(x => x !== L.from)]) try { await each(await missing(L.must), 8, ([p, h]) => bring(from, p, h)); if (!old || L.at > old.at) await keep('now', new Response(L.t)); return true; } catch (e) { console.warn(from, e); }
  return false;
});
const newest = async G => { for (const L of [...G].sort((a, b) => b.at - a.at || (b.from === SPARE) - (a.from === SPARE))) if (await take(L)) return; };
// Asks the websites at the same time. After the first answer the other has one second more; if it comes later and is newer, the phone takes it in the background. soon: when the app can open. all: when everything is done.
let busy = null; function update() {
  if (busy) return busy; let soon; const G = [];
  const all = (async () => {
    const late = SPARE && (await kept('late')), A = (await sites()).map(from => get(from, '/files.json', 8000).then(r => r.text()).then(t => { const L = parse(t); if (L.must['/staff'] && L.at) G.push({ ...L, from }); }).catch(e => console.warn(from, e))), both = Promise.all(A);
    await Promise.race([both, new Promise(r => A.forEach(a => a.then(() => G.length && r()))).then(() => wait(late ? 0 : 1000))]); await newest(G); soon(); const n = G.length; await both; if (G.length > n) await newest(G);
    if (SPARE && G.length) { if (G.some(L => L.from === SPARE)) await (await caches.open(BOX)).delete(at('late')); else await keep('late', new Response('')); }
  })().catch(e => console.warn(e)).finally(() => { busy = null; soon(); });
  return (busy = { soon: new Promise(r => { soon = r; }), all });
}
// Which list each open screen was opened with, so that it never gets files of two versions. It is kept on the phone too ('use/…'), because every new version brings a new helper, which takes over the open screens. null: that screen has everything from the website.
const using = new Map(), use = async (id, L) => { using.set(id, L); await keep(`use/${id}`, new Response(L ? L.t : '')); };
const used = async id => { if (!using.has(id)) { const r = id ? await kept(`use/${id}`) : null, t = r ? await r.text() : ''; using.set(id, r ? (t ? parse(t) : null) : undefined); } return using.get(id); };
// Removes what neither the newest version nor an open screen needs.
const sweep = () => alone(async () => {
  const box = await caches.open(BOX), K = (await box.keys()).filter(r => r.url.startsWith(at(''))), L = [await list()]; if (!L[0]) return;
  for (const r of K) { const id = r.url.split('/-/use/')[1]; if (id) { if (await self.clients.get(id)) L.push(await used(id)); else { using.delete(id); await box.delete(r); } } }
  const good = L.filter(Boolean).flatMap(l => [l.must, l.later, l.dirs].flatMap(o => Object.values(o))); for (const r of K) if (!/\/-\/(now$|odd$|late$|use\/)/.test(r.url) && !good.some(h => r.url.startsWith(at(h)))) await box.delete(r);
});
// From the website, and from the phone when the website does not answer or answers with an error.
async function site(q, k) {
  const r = await fetch(q).catch(() => null); if (r && r.ok) return r; const x = k && (await kept(k)); if (x) return x;
  if (SPARE && new URL(q.url).origin === OWN) { const s = await get(SPARE, new URL(q.url).pathname).catch(() => null); if (s) return own(await s.blob(), s); }
  return r || Response.error();
}
async function open(e, p) {
  const old = await list(), odd = await kept('odd').then(r => (r ? r.text() : '')), job = old && update(); if (job) e.waitUntil(job.all);
  // Someone changed the website and did not run files.py: the list is not true, and everything comes from the website until there is a new list.
  if (job) await Promise.race([job.soon, wait(3500)]); const L = old && ((await list()) || old), k = place(L, p), web = !L || L.v === odd; e.waitUntil(use(e.resultingClientId, web ? null : L)); if (web) return site(e.request, k);
  // A page kept before the rule above changed is given the rule of today, not the one it was stored with.
  const was = k && (await kept(k)); return was ? own(await was.blob(), was) : site(e.request, k);
}
async function part(e, p) {
  const mine = await used(e.clientId), L = mine || (await list()), k = place(L, p), big = k.endsWith(p);
  // A screen that came from the website, not through this helper, gets the rest from there too: the phone may have a newer app by now. A sound or a big file is the same in both.
  if (!k || mine === null || (!mine && !big)) return site(e.request, k);
  const x = await kept(k); if (x) return x;
  if (!e.request.headers.has('range')) for (const from of await sites()) try { const ms = from === OWN ? 25000 : 6000; if (big) { const r = await get(from, p, ms); await keep(k, own(await r.blob(), r)); } else await bring(from, p, k, ms); const y = await kept(k); if (y) return y; } catch (err) { console.warn(from, err); }
  return site(e.request, k);
}
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(get(OWN, '/files.json', 8000).then(r => r.json()).then(L => keep('odd', new Response(L.v === V ? '' : L.v))).catch(() => {})); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => /^app-/.test(x)).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data && e.data.fm === 'copy') e.waitUntil((busy ? busy.all : Promise.resolve()).then(list).then(L => L || update().all.then(list)).then(rest).then(sweep)); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), p = u.pathname.replace(/^\/(staff|owner)\.html$/, '/$1').replace(/^\/index\.html$/, '/'); if (e.request.method !== 'GET' || /\.apk$|\/vendor\/ocr\/.*\.gz$|^\/(sw\.js|files\.json)$/.test(p)) return;
  if (u.origin !== OWN) { if (/^fonts\.gstatic\.com$/.test(u.hostname)) e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(r => { if (r.ok) { const x = r.clone(); e.waitUntil(caches.open(BOX).then(c => c.put(e.request, x))); } return r; }))); return; }
  e.respondWith(e.request.mode === 'navigate' ? open(e, p) : part(e, p));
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
  e.notification.close(); const { go, app, get } = e.notification.data || {}; if (/^\/get-(staff|owner)$/.test(get)) return e.waitUntil(self.clients.openWindow(get));   // from get.js: only a tap on a message leads out of the Android app and into Chrome
  const page = `/${app === 'owner' ? 'owner' : 'staff'}`, url = page + (go ? `#go=${encodeURIComponent(JSON.stringify(go))}` : '');
  e.waitUntil((async () => {
    const c = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(x => new URL(x.url).pathname === page), seen = c.find(x => x.visibilityState === 'visible');
    if (seen) { try { await seen.focus(); } catch {} return seen.postMessage({ fm: 'alert', go }); }
    try { if (await self.clients.openWindow(url)) return; } catch {}
    if (c[0]) { await c[0].focus(); c[0].postMessage({ fm: 'alert', go }); }
  })());
});
