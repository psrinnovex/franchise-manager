// Housekeeping and security in the app itself, on a phone: paid from the 1st to the last day of the month, everyone else from the 21st to the 20th. The month is closed in two steps.
// Needs no database. Run: node test/calmonth.browser.mjs [folder for pictures]
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright'), DIR = process.argv[2] || '', APP = new URL('../app', import.meta.url).pathname, TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', webp: 'image/webp' };
let n = 0, bad = 0; const errs = [], ok = (t, a, b = true) => { n++; const same = JSON.stringify(a) === JSON.stringify(b); if (!same) bad++; console.log(same ? 'ok  ' : 'FAIL', t, ...(same ? [] : ['\n   got ', JSON.stringify(a), '\n   want', JSON.stringify(b)])); };
const srv = http.createServer((q, s) => { const p = `${APP}${q.url === '/' ? '/index.html' : q.url.split('?')[0]}`; fs.readFile(p, (e, b) => { s.writeHead(e ? 404 : 200, { 'content-type': TYPE[p.split('.').pop()] || 'application/octet-stream' }); s.end(b || ''); }); }); await new Promise(r => srv.listen(0, r));
const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 412, height: 892 }, deviceScaleFactor: DIR ? 2 : 1, reducedMotion: 'reduce', timezoneId: 'Asia/Kolkata', locale: 'en-IN', serviceWorkers: 'block' }), p = await c.newPage(); p.setDefaultTimeout(8000);
await c.route(u => u.hostname !== 'localhost', r => r.abort()); await c.clock.setFixedTime(new Date('2026-12-28T19:15:00+05:30'));
p.on('pageerror', e => errs.push(e.message)); await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForSelector('#nav button');
const pic = async f => { if (DIR) await p.screenshot({ path: `${DIR}/${f}.png`, fullPage: true }); }, run = (f, x) => p.evaluate(`(async () => { const C = await import('/js/core.js'), { box } = await import('/js/data.js'), u = await import('/js/ui.js'), F = await import('/js/files.js'), D = box.D, x = ${JSON.stringify(x ?? null)}; return (${f}); })()`), flat = s => s.replace(/\s+/g, ' ').trim(), view = async () => flat(await p.innerText('#view'));
const go = async (v, o = {}) => { await run(`(delete u.ui.sal, u.go(x[0], x[1]))`, [v, { store: 's1', ...o }]); await p.waitForTimeout(150); }, yes = async () => { const t = flat(await p.innerText('#dlg')); await p.click('#dlg [data-do=yes]'); await p.waitForFunction(() => !document.querySelector('#dlg').open); return t; }, months = () => p.locator('#paymonth option').allInnerTexts(), pick = async m => { await p.selectOption('#paymonth', m, { force: true }); await p.waitForTimeout(150); };
// The store s1: its salaries count from 21 November. One housekeeper since 1 November, two guards since 1 December. The housekeeper and one guard are marked up to 27 December.
await run(`(() => { const s = D.stores.find(q => q.id === 's1'); s.payFrom = '2026-11-21'; D.cfg.divisor = 'month'; for (const k in D.closed) if (k.startsWith('s1_')) delete D.closed[k];
  for (const [id, name, team, joined, amount] of [['hk', 'Hema Test', 'house', '2026-11-01', 12400], ['g1', 'Gopal Test', 'guard', '2026-12-01', 15500], ['g2', 'Guru Test', 'guard', '2026-12-01', 15500]]) { D.staff.push({ id, name, team, storeId: 's1', active: true, joined, shift: '' }); D.pay[id] = { mode: 'monthly', amount }; }
  window.mark = (from, to) => { for (const d of C.datesIn({ from, to })) { let r = D.days.find(q => q.storeId === 's1' && q.date === d); if (!r) D.days.push(r = { id: 's1_' + d, storeId: 's1', date: d }); r.support = { hk: { a: 'P' }, g1: { a: d === '2026-12-25' ? 'A' : 'P' } }; } }; mark('2026-12-01', '2026-12-27'); })()`);

/* their own page */
await go('support', { supTab: 'month' }); let t = await view(); await pic('1-page');
ok('the page counts 1 to 31 December', /Their salary is for the month of the calendar, 1 to 31 Dec 2026\. For everyone else December 2026 is 21 Nov to 20 Dec 2026\./.test(t)); ok('27 days at 400, 26 at 500', [/Hema Test Housekeeping, 27 paid days, 1 not reported ₹10,800/.test(t), /Gopal Test Security guard, .{0,60}₹13,000/.test(t), /Guru Test Security guard, 0 paid days, 28 not reported ₹0/.test(t)], [true, true, true]);
ok('the months to choose are months of the calendar', (await months()).slice(0, 2), ['December 2026 (1 to 31 Dec)', 'November 2026 (1 to 30 Nov)']); await pick('2026-11'); ok('November has only who was there', [/1 to 30 Nov 2026/.test(await view()), /Hema Test/.test(await view()), /Gopal Test/.test(await view())], [true, true, false]);

/* the salary list, while their month still runs */
await go('money', { moneyTab: 'salary' }); ok('everyone’s salary months stay as they are', (await months())[1], 'December 2026 (21 Nov to 20 Dec)'); await pick('2026-12'); t = await view(); await pic('2-salary');
ok('the list says both spans', /Housekeeping and security: 1 to 31 Dec 2026\. Everyone else: 21 Nov to 20 Dec 2026\. Their month still runs/.test(t)); const before = await run(`F.sheetOf(D.stores.find(s => s.id === 's1'), '2026-12').net`);
await p.click('[data-do=shut]'); t = await yes(); ok('closing on 28 December leaves them out and says so', /Housekeeping and security are not in it yet, because their month runs until 31 Dec/.test(t)); await pic('3-closed');
ok('closed for 30, open for 3', await run(`(c => [c.rows.length, c.rows.filter(r => C.isSupport(r)).length, c.open])(D.closed['s1_2026-12'])`), [30, 0, 1]); t = await view(); ok('they stay in the list, with the same total', [/This month is closed, but not for housekeeping and security\./.test(t), await run(`F.sheetOf(D.stores.find(s => s.id === 's1'), '2026-12').net`), await p.locator('[data-do=shutrest]').count()], [true, before, 0]);
await p.click('[data-do=payall]'); ok('they cannot be paid yet', /^Pay (29|30) people/.test(flat(await p.innerText('#dlg')))); await p.click('#dlg [data-do=close]');

/* the days that nobody reported */
await go('noreport', { sal: '2026-12' }); t = await view(); await pic('4-noreport'); ok('the page of the days not reported still has them', [/Guru Test/.test(t), /but not for housekeeping and security/.test(t), await p.locator('[data-do=supmarks]').count(), await p.locator('[data-do=salmarks]').count()], [true, true, 1, 0]);
await p.click('details.gp:has-text("Guru") summary'); const cal = await p.locator('details.gp[open] .gcd button, details.gp[open] .gcd span').allInnerTexts(); ok('the calendar of a guard is 1 to 31 December', [cal.length, flat(cal[0]), flat(cal[30])], [31, '1 Dec NR', '31 ·']);
await p.click('details.gp[open] .gcd button >> nth=0'); await p.waitForSelector('#dlg[open]'); await p.click('#dlg [data-do=formok]'); await p.waitForFunction(() => !document.querySelector('#dlg').open); ok('a tap marks the day, and it is paid', await run(`(r => [r.at.P, r.net])(F.sheetOf(D.stores.find(s => s.id === 's1'), '2026-12').rows.find(r => r.id === 'g2'))`), [1, 500]);
await p.click('[data-do=supmarks]'); await p.waitForTimeout(150); ok('the button opens their own attendance', /Everyone came|Nobody|marked/.test(await view()) && /1 to 31 Dec 2026/.test(await view())); await pic('5-attendance');

/* the salary of one person */
await go('person', { person: 'g1' }); await p.click('[data-do=payform]'); await p.waitForSelector('#dlg[open]'); ok('the form says which month it is', /Paid for the month of the calendar, the 1st to the last day\./.test(await p.innerText('#dlg'))); await p.click('#dlg [data-do=close]');

/* the files */
const S = await run(`(async () => { const keep = {}; box.saveFile = (n, d) => { keep[n] = d.length ?? d.size; }; u.ui.store = 's1'; for (const [k, h] of [['salary', 'xlsx'], ['salary', 'pdf'], ['attend', 'xlsx'], ['attend', 'pdf'], ['support', 'xlsx'], ['support', 'pdf'], ['registers', 'xlsx'], ['slips', 'pdf']]) await F.make(k, h, k, undefined, '2026-12'); return Object.values(keep).filter(x => x > 2000).length; })()`); ok('all eight files are made', S, 8);

/* after the 31st */
await run(`mark('2026-12-28', '2026-12-31')`); await c.clock.setFixedTime(new Date('2027-01-02T10:00:00+05:30')); await go('money', { moneyTab: 'salary' }); await pick('2026-12'); t = await view(); await pic('6-over'); ok('their month is over: close it for them too', /Their month is over\. Check it, then close it for them too: ₹27,900\./.test(t));
ok('the reminder says the same', await run(`C.signals(D, new Date('2027-01-02T10:00:00')).filter(q => q.key === 'salary-sup-s1-2026-12').map(q => q.why)`), ['Lake Road, 1 Dec to 31 Dec. Check it, then close it for them too. Pay by 6 Jan.']);
await p.click('[data-do=shutrest]'); await yes(); ok('all 33 are in the closed list: 12,400 for 31 days, 15,000 with one absent, 500 for one day', await run(`(c => [c.rows.length, c.open || 0, ['hk', 'g1', 'g2'].map(id => c.rows.find(r => r.id === id).net)])(D.closed['s1_2026-12'])`), [33, 0, [12400, 15000, 500]]); await pic('7-all-closed');
t = await view(); ok('nothing is left to close', [/This month is closed\./.test(t), await p.locator('[data-do=shutrest]').count(), await p.locator('.gtl').count()], [true, 0, 0]); await p.click('[data-do=payall]'); ok('and everyone can be paid', /^Pay (32|33) people/.test(flat(await p.innerText('#dlg'))));

ok('no error in the browser', errs, []); console.log(`${n} checks, ${bad ? `${bad} FAILED` : 'ALL PASS'}`); await b.close(); srv.close(); process.exit(bad ? 1 : 0);
