// The pages /get-staff and /get-owner, which put the app on the phone with its new icon. Run after build.sh: node get.browser.mjs [dist folder]
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium, devices } = createRequire(import.meta.url)('playwright');
const DIST = process.argv[2] || new URL('../online/dist', import.meta.url).pathname, TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const go = Object.fromEntries(fs.readFileSync(`${DIST}/_redirects`, 'utf8').trim().split('\n').map(l => l.split(' ')));
const srv = http.createServer((q, s) => { const u = q.url.split('?')[0], f = path.join(DIST, go[u] || u); fs.readFile(f, (e, b) => { s.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); s.end(b); }); }).listen(0); await new Promise(r => srv.on('listening', r)); const U = `http://localhost:${srv.address().port}`;
let n = 0, bad = 0; const ok = (w, c, x = '') => { n++; if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', w, c ? '' : x); };
const b = await chromium.launch(), PIC = process.env.PIC;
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
{ const c = await b.newContext({ ...devices['Pixel 7'] }), p = await c.newPage(); await p.addInitScript(() => { const m = window.matchMedia.bind(window); window.matchMedia = q => (/display-mode: standalone/.test(q) ? { matches: true, addEventListener() {} } : m(q)); }); await p.goto(`${U}/get-staff`); await p.waitForSelector('.gsec a.mbtn'); ok('inside the old app: a button that opens Chrome', (await p.getAttribute('.gsec a.mbtn', 'href')).startsWith('intent://') && /get-staff#Intent;scheme=https;package=com.android.chrome;end/.test(await p.getAttribute('.gsec a.mbtn', 'href'))); await c.close(); }
await b.close(); srv.close(); console.log(`${n} checks, ${bad ? `${bad} FAILED` : 'ALL PASS'}`); process.exit(bad ? 1 : 0);
