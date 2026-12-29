// The language button of the owner view app, left of the bell: English, Hindi, Kannada, Telugu, on every screen, on a phone. The main owner's own app stays in English.
// Needs no database. Run: node test/speak.browser.mjs [folder for pictures]
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright'), DIR = process.argv[2] || '', APP = new URL('../app', import.meta.url).pathname, TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp' };
let n = 0, bad = 0; const errs = [], ok = (t, a, b = true) => { n++; const same = JSON.stringify(a) === JSON.stringify(b); if (!same) bad++; console.log(same ? 'ok  ' : 'FAIL', t, ...(same ? [] : ['\n   got ', JSON.stringify(a).slice(0, 900), '\n   want', JSON.stringify(b).slice(0, 900)])); };
const srv = http.createServer((q, s) => { const p = `${APP}${q.url === '/' ? '/index.html' : q.url.split('?')[0]}`; fs.readFile(p, (e, b) => { s.writeHead(e ? 404 : 200, { 'content-type': TYPE[p.split('.').pop()] || 'application/octet-stream' }); s.end(b || ''); }); }); await new Promise(r => srv.listen(0, r));
const b = await chromium.launch(), KEYS = ['en', 'hi', 'kn', 'te'], NAME = ['English', 'हिन्दी', 'ಕನ್ನಡ', 'తెలుగు'], SCRIPT = [/[A-Za-z]/, /\p{Script=Devanagari}/u, /\p{Script=Kannada}/u, /\p{Script=Telugu}/u];
// One phone. `view` is the app of the other owners, with a few alerts in it.
async function phone(view = true, w = 360) {
  const c = await b.newContext({ viewport: { width: w, height: 800 }, deviceScaleFactor: DIR ? 2 : 1, reducedMotion: 'reduce', timezoneId: 'Asia/Kolkata', locale: 'en-IN', serviceWorkers: 'block', hasTouch: true }), p = await c.newPage(), asked = []; p.setDefaultTimeout(8000);
  await c.route(u => u.hostname !== 'localhost', r => r.abort()); await c.clock.setFixedTime(new Date('2026-12-29T10:10:00+05:30')); p.on('pageerror', e => errs.push(e.message)); p.on('request', r => asked.push(r.url().split('/').pop()));
  const run = (f, x) => p.evaluate(`(async () => { const C = await import('/js/core.js'), { box } = await import('/js/data.js'), u = await import('/js/ui.js'), S = await import('/js/speak.js'), F = await import('/js/files.js'), D = box.D, x = ${JSON.stringify(x ?? null)}; return (${f}); })()`);
  const open = async () => { await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForSelector('#nav button'); if (!view) return; await run(`(async () => { D.stores = D.stores.slice(0, 2); D.stores[0].name = 'BLR-TEST'; D.stores[1].name = 'BLR-DEMO'; const ids = D.stores.map(s => s.id); D.staff = D.staff.filter(s => ids.includes(s.storeId)); const g = D.staff.find(s => s.storeId === 's1' && s.team === 'packer'); g.active = false; g.left = '2026-12-12'; g.exit = { how: 'gone', on: '2026-12-13', need: 30 };
    const rows = [['rep', 'rep', { s: '*', date: '2026-12-28', o: 540, n: 'Ravi Kumar', st: 'BLR-TEST' }], ['stadded', 'ppl', { n: 'Ravi Kumar', by: 'Asha', st: 'BLR-TEST' }], ['rosin', 'ros', { w: '2026-12-28', n: 'Ravi Kumar', st: 'BLR-TEST' }], ['note', 'msg', { t: 'Hello all', b: 'Please come' }]].map(([kind, cat, d], i) => ({ id: i + 1, kind, cat, d, read: i > 2, at: Date.now() - (i + 1) * 7e6, go: null }));
    box.cloud = { logout() {}, count: () => 0, has: () => true, waiting: () => false, state: () => 'in', status: () => 'Not opened yet', total: async () => null, sent: () => 0, desk: {}, alerts: { state: () => 'on', info: { fresh: 3, phones: 2, rows, off: [], quiet: false }, about: () => '', on: async () => 'on', off: async () => {}, test: async () => true, read() {}, set: async () => true }, update: { need: false, ask() {}, have: '' } }; box.install = { can: () => true, go() {} };
    box.view = true; document.body.classList.add('look'); u.go('home', { store: 'all' }); u.render(true); })()`); await p.waitForTimeout(250); };
  await open(); return { c, p, run, open, asked, view: () => p.innerText('#view'), lang: () => p.evaluate(() => document.documentElement.lang), choose: async i => { await p.click('#view .lng'); await p.click(`#dlg [data-v="${i}"]`); await p.waitForFunction(k => document.documentElement.lang === k && !document.querySelector('#dlg').open, KEYS[i]); await p.mouse.move(0, 0); await p.waitForTimeout(150); }, pic: async f => { if (DIR) await p.screenshot({ path: `${DIR}/${f}.png` }); }, end: () => c.close() };
}

/* 1. the button and the list */
{ const T = await phone(), { p } = T; ok('English at first', await T.lang(), 'en'); ok('nobody waits for words that are not used', T.asked.includes('look-words.js'), false);
  for (const [v, o] of [['home', {}], ['nums', { store: 's1' }], ['people', { store: 's1' }], ['came', { store: 's1' }], ['cash', { store: 's1' }]]) { await T.run('u.go(x[0], x[1])', [v, o]); await p.waitForTimeout(150); const R = await p.evaluate(() => [...document.querySelectorAll('#view .lbs button')].map(b => { const r = b.getBoundingClientRect(); return [b.dataset.do === 'langs' ? 'language' : b.dataset.v, Math.round(r.left), Math.round(r.top), r.width, r.height]; }));
    ok(`${v}: the language, then the bell, then the account`, R.map(r => r[0]), ['language', 'alerts', 'account']); ok(`${v}: beside each other, in one line, big enough for a thumb`, R[0][1] + R[0][3] <= R[1][1] && R.every(r => r[2] === R[0][2] && r[3] >= 42 && r[4] >= 42)); }
  await T.pic('1-english'); await p.click('#view .lng'); await p.waitForTimeout(150); await T.pic('2-list'); ok('four languages, each in its own letters', await p.locator('#dlg .lngl b').allInnerTexts(), NAME); ok('English is marked', await p.locator('#dlg .lngl [aria-pressed=true] b').allInnerTexts(), ['English']);
  await p.click('#dlg [data-do=close]'); ok('Close changes nothing', await T.lang(), 'en');
  for (const i of [1, 2, 3]) { await T.choose(i); const t = await p.innerText('body'); ok(`${NAME[i]}: the screen, the row below and the message are in it`, [SCRIPT[i].test(await p.innerText('#view h1')), (await p.locator('#nav button').allInnerTexts()).every(x => SCRIPT[i].test(x)), SCRIPT[i].test(await p.innerText('#toast')), [1, 2, 3].filter(j => j !== i).some(j => SCRIPT[j].test(t))], [true, true, true, false]); }
  ok('the button keeps the place of the keyboard', await p.evaluate(() => document.activeElement.dataset.do), 'langs');
  // Kept on the phone, from the first screen on. English comes back whole.
  await T.open(); ok('after the app was closed it is Telugu again', [await T.lang(), SCRIPT[3].test(await p.innerText('#view h1'))], ['te', true]); await T.choose(0);
  const t = (await p.innerText('body')).replace(/अ/g, ''); ok('and English again, but for the small letter on the button', [await T.lang(), SCRIPT.slice(1).some(r => r.test(t))], ['en', false]); await T.end(); }

/* 2. without internet the choice says so, and nothing breaks */
{ const T = await phone(), { p } = T; await T.c.route('**/js/look-words.js', r => r.abort()); await p.click('#view .lng'); await p.click('#dlg [data-v="1"]'); await p.waitForFunction(() => /internet/.test(document.querySelector('#toast').innerText)); ok('no words: it stays in English and says why', [await T.lang(), await p.locator('#dlg .lngl [aria-pressed=true] b').innerText()], ['en', 'English']);
  await T.c.unroute('**/js/look-words.js'); await p.click('#dlg [data-v="1"]'); await p.waitForFunction(() => document.documentElement.lang === 'hi'); ok('with internet the next tap works', SCRIPT[1].test(await T.view())); await T.end(); }

/* 3. the main owner's own app */
{ const T = await phone(false); await T.p.evaluate(() => localStorage.setItem('owner-lang', 'hi')); await T.open(); await T.p.waitForTimeout(200); ok('the main owner’s app stays in English, without the button', [await T.lang(), SCRIPT[1].test(await T.p.innerText('body')), await T.p.locator('.lng').count()], ['en', false, 0]); await T.end(); }

/* 4. every screen in every language: no English left, the same numbers as in English, nothing beside the screen */
const S = { store: 's1' }, A = { store: 'all' }, SCREENS = [['home', A], ['home', S], ...['day', 'week', 'month'].flatMap(lk => [['nums', { ...S, lk }], ['nums', { ...A, lk }]]), ['people', { ...S, lt: 'list' }], ['people', { ...S, lt: 'list', lf: 'left' }], ['people', { ...S, lt: 'best', lf: '' }], ['one', { ...S, person: 0 }], ['one', { ...S, person: 1 }], ['came', { ...S, ck: 'day' }], ['came', { ...A, ck: 'month' }],
  ...['profit', 'salary', 'saving', 'payout'].flatMap(moneyTab => [['cash', { ...S, moneyTab }], ['cash', { ...A, moneyTab }]]), ['account', S], ['files', S], ['notices', S], ['alerts', S], ['compare', S], ['roster', S]];
const amounts = t => (t.match(/[−-]?₹?\d(?:[\d,.:]*\d)?/g) || []).sort().join(' ');
async function walk(i) {
  const T = await phone(), { p, run } = T, out = { left: new Set(), wide: [], sums: [], tips: new Set() }; if (i) await T.choose(i);
  for (const [v, o] of SCREENS) { await run(`(() => { S.missed.clear(); const o = x[1]; if (o.person != null) o.person = D.staff.filter(s => s.storeId === 's1')[o.person ? 9 : 0].id; u.go(x[0], o); document.querySelectorAll('#view details').forEach(d => { d.open = true; }); })()`, [v, { ...o }]); await p.waitForTimeout(90);
    const R = await p.evaluate(async () => ({ text: document.querySelector('#view').innerText, wide: document.documentElement.scrollWidth - innerWidth, left: [...(await import('/js/speak.js')).missed.keys()] })); out.sums.push(amounts(R.text)); if (R.wide > 0) out.wide.push(`${v} ${JSON.stringify(o)} ${R.wide}`); for (const x of R.left) out.left.add(x);
    if (i && !SCRIPT[i].test(R.text)) out.left.add(`all of ${v}`); if (DIR && (v !== 'nums' || o.lk === 'day')) await T.pic(`${i + 3}-${KEYS[i]}-${v}-${o.moneyTab || o.ck || o.lt || o.store}${o.lf || ''}`); }
  out.typed = await run(`[...D.costs.map(c => c.name), ...(D.tasks || []).map(t => t.title), ...Object.values(D.money).flatMap(m => (m.costs || []).map(c => c.name)), ...D.staff.flatMap(s => s.name.split(' '))]`); await T.end(); return out;
}
const [EN, ...L] = await Promise.all([0, 1, 2, 3].map(walk));
L.forEach((R, k) => { const own = x => /^[A-Z]{1,3}$/.test(x) || /^FR_\d+$/.test(x) || R.typed.includes(x); ok(`${NAME[k + 1]}: no English left on ${SCREENS.length} screens`, [...R.left].filter(x => !own(x)), []); ok(`${NAME[k + 1]}: every amount and every other number is the one of the English screen`, R.sums.map((x, i) => (x === EN.sums[i] ? '' : `${SCREENS[i][0]} ${JSON.stringify(SCREENS[i][1])}`)).filter(Boolean), []); ok(`${NAME[k + 1]}: nothing beside the screen`, R.wide, EN.wide); });
ok('English too', EN.wide, []);

ok('no errors', errs, []); console.log(`\n${n} checks, ${bad} failed`); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
