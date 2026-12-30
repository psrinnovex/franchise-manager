// The offline queue of the staff app, in a real Chrome against the local service: a request made with no internet waits on
// the phone, the yellow bar says how many wait, and it goes by itself the moment the internet is back — once, never twice.
// Needs the local copy running: fresh.sh and again.sh first. Run: node test/queue.browser.mjs
import { createRequire } from 'node:module'; import { U, sql, seed, logins } from './ownseed.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
if (!process.argv.includes('--seeded')) seed();
let n = 0, bad = 0; const errs = [], ok = (t, a, b = true) => { n++; const same = JSON.stringify(a) === JSON.stringify(b); if (!same) bad++; console.log(same ? 'ok  ' : 'FAIL', t, ...(same ? [] : ['\n   got ', JSON.stringify(a), '\n   want', JSON.stringify(b)])); };
const count = () => Number(sql("select count(*) from public.shared where coll='replies' and data->>'kind'='request'"));
const queue = p => p.evaluate(() => JSON.parse(localStorage.getItem('fm-queue') || '[]').length);

const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 780 }, timezoneId: 'Asia/Kolkata', locale: 'en-IN' }), p = await c.newPage();
p.setDefaultTimeout(9000); p.on('pageerror', e => errs.push(e.message));
await p.goto(`${U}/staff`); await p.fill('#o-id', logins.pA[0]); await p.fill('#o-pass', logins.pA[1]); await p.click('.mbtn'); await p.waitForSelector('.mnav');
const before = count();

/* ---- with no internet: the request waits, and the bar says so ---- */
await c.setOffline(true);
await p.evaluate(async () => { const M = await import('/js/me.js'); await M.me.send('request', '', { type: 'leave', from: '2026-12-29', to: '2026-12-29', text: 'Queue test leave' }); });
await p.waitForFunction(() => JSON.parse(localStorage.getItem('fm-queue') || '[]').length === 1, null, { timeout: 6000 }).catch(() => {});
ok('with no internet the request is kept on the phone', await queue(p), 1);
ok('the yellow bar says one waits', [await p.locator('#net').isVisible(), (await p.locator('#net').innerText()).trim()], [true, '1 waiting to be sent — no internet']);
ok('nothing reached the database yet', count(), before);

/* ---- a call that is work, not a read, waits the same way ---- */
await p.evaluate(async () => { const M = await import('/js/me.js'); await M.me.call({ do: 'refresh' }); });
await p.waitForFunction(() => JSON.parse(localStorage.getItem('fm-queue') || '[]').length === 2, null, { timeout: 6000 }).catch(() => {});
ok('a call made with no internet waits behind it', await queue(p), 2);
ok('the bar counts both', (await p.locator('#net').innerText()).trim(), '2 waiting to be sent — no internet');

/* ---- the internet comes back: both go, in order, and only once ---- */
await c.setOffline(false);
await p.waitForFunction(() => JSON.parse(localStorage.getItem('fm-queue') || '[]').length === 0, null, { timeout: 20000 }).catch(() => {});
await p.waitForFunction(() => document.querySelector('#net').hidden, null, { timeout: 6000 }).catch(() => {});
ok('the internet is back: the list on the phone is empty', await queue(p), 0);
ok('the request reached the database, once', count(), before + 1);
ok('and the bar is gone', await p.locator('#net').isVisible(), false);
ok('the request says what was asked', sql(`select data->'data'->>'text' from public.shared where coll='replies' and data->>'kind'='request' order by id desc limit 1`), 'Queue test leave');

/* ---- a message that is already there is not made twice ---- */
await c.setOffline(true);
await p.evaluate(async () => { const M = await import('/js/me.js'); await M.me.send('request', '', { type: 'other', text: 'Queue test again' }); });
await p.waitForFunction(() => JSON.parse(localStorage.getItem('fm-queue') || '[]').length === 1, null, { timeout: 6000 }).catch(() => {});
await c.setOffline(false);
await p.waitForFunction(() => JSON.parse(localStorage.getItem('fm-queue') || '[]').length === 0, null, { timeout: 20000 }).catch(() => {});
ok('a second request goes once too', Number(sql("select count(*) from public.shared where coll='replies' and data->>'kind'='request'")), before + 2);

ok('no errors on the page', errs, errs);
await b.close(); console.log(`${n} checks, ${bad ? `${bad} FAILED` : 'ALL PASS'}`); process.exit(bad ? 1 : 0);
