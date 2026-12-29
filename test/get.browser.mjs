// The pages /get-staff and /get-owner, which put the app on the phone with its new icon. Run after build.sh: node get.browser.mjs [dist folder]
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const DIST = process.argv[2] || new URL('../online/dist', import.meta.url).pathname, TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const go = Object.fromEntries(fs.readFileSync(`${DIST}/_redirects`, 'utf8').trim().split('\n').map(l => l.split(' ')));
const srv = http.createServer((q, s) => { const u = q.url.split('?')[0], f = path.join(DIST, go[u] || u); fs.readFile(f, (e, b) => { s.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); s.end(b); }); }).listen(0); await new Promise(r => srv.on('listening', r)); const U = `http://localhost:${srv.address().port}`;
let n = 0, bad = 0; const ok = (w, c, x = '') => { n++; if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', w, c ? '' : x); };
const b = await chromium.launch({ channel: 'chromium' }), PIC = process.env.PIC;   // the light one never allows messages
for (const [kind, name, icon] of [['staff', 'Store Staff', 'staff'], ['owner', 'Store Owner', 'icon']]) {
  const c = await b.newContext({ ...devices['Pixel 7'] }), p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && !/fonts\.g/.test(m.text() + m.location().url) && errs.push(m.text())); p.on('response', r => r.status() >= 400 && r.url().startsWith(U) && errs.push(r.url()));
  await p.goto(`${U}/get-${kind}`); await p.waitForSelector('.gicon img'); await p.waitForTimeout(1500);
  const cdp = await c.newCDPSession(p), m = await cdp.send('Page.getAppManifest'), M = JSON.parse(m.data), e = await cdp.send('Page.getInstallabilityErrors');
  ok(`${kind}: the phone can make an app from this page`, !m.errors.length && !e.installabilityErrors.filter(x => x.errorId !== 'in-incognito').length, JSON.stringify([m.errors, e]));
  ok(`${kind}: the app is ${name} and starts at /${kind}`, M.name === name && M.id === `/${kind}` && M.start_url === `/${kind}` && M.scope === `/${kind}`, m.data);
  ok(`${kind}: every icon has an address made from its picture`, M.icons.length === 4 && M.icons.every(i => new RegExp(`^${icon}-(192|512)\\.png\\?v=[0-9a-f]{8}$`).test(i.src)), JSON.stringify(M.icons));
  ok(`${kind}: the picture is there`, await p.evaluate(() => { const i = document.querySelector('.gicon img'); return i.complete && i.naturalWidth === 512; }));
  ok(`${kind}: without the offer of the phone it says how to do it by hand`, await p.locator('.gsteps li').count() === 5 && !(await p.locator('[data-g=put]').count()));
  // The offer of the phone, as Chrome gives it.
  await p.evaluate(() => { const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.asked = true; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); dispatchEvent(e); });
  ok(`${kind}: with the offer there is one button`, await p.locator('[data-g=put]').count() === 1); if (PIC) await p.screenshot({ path: `${PIC}/get-${kind}.png`, fullPage: true });
  await p.click('[data-g=put]'); await p.waitForSelector('.gdone'); ok(`${kind}: the button asks the phone, then says it is done`, await p.evaluate(() => window.asked === true));
  for (let i = 0; i < 4; i++) { await p.click(`[data-l="${i}"]`); const r = await p.evaluate(() => ({ w: document.documentElement.scrollWidth - innerWidth, t: document.querySelector('#me').innerText, l: document.querySelector('#me').lang })); ok(`${kind}: language ${r.l} fits and is complete`, r.w <= 0 && !/undefined/.test(r.t) && (i === 0 || /[\u0900-\u0D7F]/.test(r.t)), JSON.stringify(r).slice(0, 200)); if (PIC && i === 2) await p.screenshot({ path: `${PIC}/get-${kind}-kn.png`, fullPage: true }); }
  ok(`${kind}: no errors`, !errs.length, errs.join(' | ')); await c.close();
}
// An iPhone has other steps. The old Android app can only send people to Chrome.
{ const c = await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined }), p = await c.newPage(); await p.goto(`${U}/get-staff`); await p.waitForSelector('.gsteps'); ok('iPhone: the Share button, and nothing about an old app', /Share/.test(await p.innerText('.gsec')) && !/Uninstall/.test(await p.innerText('.gsec'))); await c.close(); }
// Inside the old Android app nothing on a page can open Chrome. A tap on a message of the app can; without messages the person copies the link.
for (const may of [false, true]) {
  const c = await b.newContext({ ...devices['Pixel 7'], permissions: ['clipboard-read', 'clipboard-write', ...(may ? ['notifications'] : [])] }), p = await c.newPage(), errs = [], say = may ? 'messages on' : 'messages off'; p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(() => Object.defineProperty(document, 'referrer', { value: 'android-app://com.pshrinnovex.franchisestaff/' }));
  await p.goto(`${U}/staff`); await p.evaluate(async () => { sessionStorage.setItem('fm-shell', '1'); const r = await navigator.serviceWorker.register('/sw.js', { scope: '/staff' }), w = r.installing || r.waiting; if (w) await new Promise(f => { w.addEventListener('statechange', () => w.state === 'activated' && f()); setTimeout(f, 8000); }); });
  await p.goto(`${U}/get-staff`); await p.waitForSelector('[data-g=copy]'); if (may) await p.waitForSelector('[data-g=msg]', { timeout: 15000 }).catch(() => {}); else await p.waitForTimeout(2500);
  ok(`old app, ${say}: ${may ? 'it can send the link as a message' : 'only the way with the copied link'}`, (await p.locator('[data-g=msg]').count() === 1) === may && !(await p.locator('[data-g=put]').count())); if (PIC) await p.screenshot({ path: `${PIC}/get-inside-${may ? 'on' : 'off'}.png`, fullPage: true });
  await p.click('[data-g=copy]'); await p.waitForTimeout(200); ok(`old app, ${say}: the link is copied and shown`, await p.evaluate(() => navigator.clipboard.readText()) === `${U}/get-staff` && await p.isVisible('.glink'));
  if (may) {
    await p.click('[data-g=msg]'); await p.waitForSelector('.gdone'); const N = await p.evaluate(async () => (await (await navigator.serviceWorker.getRegistration('/staff')).getNotifications()).map(x => [x.title, x.data.get, x.tag])); ok('old app: the message is on the phone', N.length === 1 && N[0][1] === '/get-staff', JSON.stringify(N));
    // The tap, inside the helper of the app: which page does it open?
    const w = c.serviceWorkers().find(x => x.url().endsWith('/sw.js')), tap = d => w.evaluate(async d => { const got = [], was = self.clients.openWindow; self.clients.openWindow = async u => { got.push(u); return {}; }; const e = new Event('notificationclick'); let job; e.notification = { close() {}, data: d }; e.waitUntil = x => { job = x; }; self.dispatchEvent(e); await job; self.clients.openWindow = was; return got; }, d);
    ok('old app: a tap on the message opens the page for the new icon', String(await tap({ app: 'staff', get: '/get-staff' })) === '/get-staff'); ok('an ordinary alert still opens the app', String(await tap({ app: 'staff', go: { v: 'ask' } })) === `/staff#go=${encodeURIComponent('{"v":"ask"}')}`); ok('a message cannot lead to any other page', String(await tap({ app: 'staff', get: 'https://example.com/get-staff' })) === '/staff');
  }
  for (let i = 0; i < 4; i++) { await p.click(`[data-l="${i}"]`); const r = await p.evaluate(() => ({ w: document.documentElement.scrollWidth - innerWidth, t: document.querySelector('#me').innerText })); ok(`old app, ${say}: language ${i + 1} fits and is complete`, r.w <= 0 && !/undefined/.test(r.t), JSON.stringify(r).slice(0, 200)); }
  ok(`old app, ${say}: no errors`, !errs.length, errs.join(' | ')); await c.close();
}
await b.close(); srv.close(); console.log(`${n} checks, ${bad ? `${bad} FAILED` : 'ALL PASS'}`); process.exit(bad ? 1 : 0);
