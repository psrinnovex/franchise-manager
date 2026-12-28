// Types in every search box the way a person does, with pauses, and checks that the letters stay in order and the cursor stays put.
// node test/search.mjs [folder of the app]. Uses the made-up sample stores.
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium, devices } = createRequire(import.meta.url)('playwright'), root = path.resolve(process.argv[2] || fileURLToPath(new URL('../app', import.meta.url)));
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png' };
const srv = http.createServer((q, r) => fs.readFile(path.join(root, decodeURIComponent(q.url.split('?')[0])), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPE[path.extname(q.url.split('?')[0])] || 'application/octet-stream' }); r.end(d); })); await new Promise(r => srv.listen(0, '127.0.0.1', r));
let n = 0, bad = 0; const ok = (t, a, b = true) => { n++; if (JSON.stringify(a) === JSON.stringify(b)) return console.log('ok', t); bad++; console.log('FAIL', t, '\n   got ', JSON.stringify(a), '\n   want', JSON.stringify(b)); };
const b = await chromium.launch(), PAUSE = 300, PHONE = devices['Pixel 7'], DESK = { viewport: { width: 1280, height: 800 } };
// Two boxes show only when someone has left and when a salary was paid, so the sample gets one of each.
const SEED = async () => { const { box } = await import('./js/data.js'), { ui } = await import('./js/ui.js'), L = box.D.staff.filter(p => p.storeId === box.D.stores[0].id); L.slice(0, 3).forEach(p => { p.exit = { how: 'resign', on: '2026-01-01', need: 30 }; }); box.D.wages = { ...box.D.wages, [`${box.D.stores[0].id}_${ui.sal}`]: { p: Object.fromEntries(L.map((p, i) => [p.id, [{ a: 1000 + i, d: '2026-01-01', how: 'upi', ref: `REF${i}`, at: i + 1 }]])) } }; };
async function open(dev, view, o = {}, before) {
  const c = await b.newContext(dev); await c.route(/fonts\.(googleapis|gstatic)/, r => r.abort()); const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await p.waitForSelector('#nav button'); await p.evaluate(SEED); if (before) await p.evaluate(before);
  await p.evaluate(async ([v, x]) => { const { go, ui } = await import('./js/ui.js'), { box } = await import('./js/data.js'); go(v, { store: box.D.stores[0].id, ...x }); }, [view, o]); await p.waitForTimeout(150); return p;
}
const now = (p, s) => p.evaluate(s => { const e = document.querySelector(s); return { text: e.value, at: [e.selectionStart, e.selectionEnd], on: document.activeElement === e }; }, s), want = (text, a = text.length, z = a) => ({ text, at: [a, z], on: true });
const type = async (p, t) => { for (const ch of t) { await p.keyboard.type(ch); await p.waitForTimeout(PAUSE); } }, redraw = (p, force) => p.evaluate(async f => (await import('./js/ui.js')).render(f), force);
const done = async (p, t) => { ok(`${t}: no errors`, p.errs, []); await p.context().close(); };

// The two boxes under Salary show only with more than 8 people: nobody's days are reported, or 12 people stayed away without a notice.
const MISS = async () => { const { box } = await import('./js/data.js'), { ui } = await import('./js/ui.js'), C = await import('./js/core.js'), D = box.D, id = D.stores[0].id, { from, to } = C.paySpan(D.cfg, ui.sal); D.stores[0].payFrom = ''; D.closed = {}; D.final = {}; D.rosters = {}; for (const p of D.staff) if (p.storeId === id) { p.joined = '2020-01-01'; p.off = ''; delete p.exit; } for (const d of D.days) if (d.storeId === id && d.date >= from && d.date <= to) d.att = {}; };
const AWAY = async () => { const { box } = await import('./js/data.js'), { ui } = await import('./js/ui.js'), C = await import('./js/core.js'), D = box.D, id = D.stores[0].id, { from } = C.paySpan(D.cfg, ui.sal), on = C.addDays(from, 3); D.stores[0].payFrom = ''; D.closed = {}; D.final = {}; D.staff.filter(p => p.storeId === id).slice(0, 12).forEach(p => { p.joined = '2020-01-01'; p.roll = ''; p.exit = { how: 'gone', on, need: 30 }; p.active = false; p.left = C.addDays(on, -1); for (let i = 0; i < 3; i++) { const date = C.addDays(from, i); let d = D.days.find(x => x.storeId === id && x.date === date); if (!d) D.days.push(d = { id: `${id}_${date}`, storeId: id, date, shifts: {}, checks: {}, att: {} }); d.att = { ...d.att, [p.id]: { a: 'P', z: 'P', p: 1 } }; } }); };
// The last two are in the app of the owners who only look.
const LOOK = async () => { (await import('./js/data.js')).box.view = true; }, BOX = [['#pfind', 'staff', { staffTab: 'list' }, 'people'], ['#dfind', 'details', {}, 'ids'], ['#lfind', 'letters', {}, 'letters'], ['#apfind', 'apps', {}, 'apps'], ['#exfind', 'exits', {}, 'exits'], ['#dkfind', 'desk', {}, 'desk'], ['#sfind', 'money', { moneyTab: 'salary' }, 'slips'], ['#wfind', 'paidlist', {}, 'paidlist'], ['#lg-q', 'logs', {}, 'logs'], ['#svfind', 'money', { moneyTab: 'saving' }, 'saving'], ['#nrfind', 'noreport', {}, 'noreport', MISS], ['#nnfind', 'nonotice', {}, 'nonotice', AWAY], ['#lsrch', 'people', { lt: 'list' }, 'lpeople', LOOK], ['#lwfind', 'cash', { moneyTab: 'salary' }, 'lwages', LOOK]];
const each = async ([s, view, o, list, before]) => {
  const p = await open(PHONE, view, o, before), t = `${view} ${s}`; if (!await p.locator(s).count()) { ok(`${t}: is on the screen`, false); return done(p, t); }
  await p.evaluate(s => { window.box0 = document.querySelector(s); window.lost = 0; box0.addEventListener('blur', () => { lost++; }); }, s); await p.tap(s);
  await type(p, 'anit'); ok(`${t}: letters in order`, await now(p, s), want('anit'));
  await p.keyboard.press('ArrowLeft'); await p.keyboard.press('ArrowLeft'); await type(p, 'xy'); ok(`${t}: letters in the middle`, await now(p, s), want('anxyit', 4));
  await p.keyboard.press('Backspace'); await p.waitForTimeout(PAUSE); await p.keyboard.press('Backspace'); await p.waitForTimeout(PAUSE); ok(`${t}: deleting in the middle`, await now(p, s), want('anit', 2));
  await p.keyboard.press('End'); await type(p, ' r'); ok(`${t}: a space between two words`, await now(p, s), want('anit r'));
  await p.evaluate(s => document.querySelector(s).setSelectionRange(1, 3), s); await redraw(p, true); ok(`${t}: chosen letters stay chosen in a redraw`, await now(p, s), want('anit r', 1, 3));
  ok(`${t}: the box was never taken out`, await p.evaluate(s => [document.querySelector(s) === box0, lost], s), [true, 0]);
  // What is drawn around the box is what a full new drawing gives.
  await p.fill(s, 'a'); await p.waitForTimeout(PAUSE); const html = () => p.evaluate(() => document.querySelector('#view').innerHTML), one = await html(); await p.evaluate(() => document.activeElement.blur()); await redraw(p, true); const fix = h => h.replace(/ value="[^"]*"/g, ''); ok(`${t}: the same screen as a full drawing`, fix(await html()) === fix(one));
  ok(`${t}: the list is there once`, await p.locator(`[data-list=${list}]`).count(), 1); await done(p, t);
};
const names = p => p.evaluate(() => [...document.querySelectorAll('[data-list=people] .row b:first-child')].map(e => e.textContent.trim()).filter(x => !/^₹/.test(x)));
const OTHER = [
  async () => {   // the list really follows the words
    const p = await open(PHONE, 'staff', { staffTab: 'list' }), all = await names(p), w = all[3].split(' ')[0]; await p.tap('#pfind'); await type(p, w.toLowerCase()); const L = await names(p); ok('the list shows only that name', L.length > 0 && L.length < all.length && L.every(x => x.toLowerCase().includes(w.toLowerCase())));
    await p.fill('#pfind', ''); await p.waitForTimeout(PAUSE); ok('an empty box shows everyone', await names(p), all); await p.tap('#pfind'); await type(p, 'zz'); ok('nobody found, and the box still works', [await now(p, '#pfind'), await p.locator('text=Nobody found').count()], [want('zz'), 1]); await done(p, 'list');
  },
  async () => {   // a phone keyboard holds the word it is in the middle of
    const p = await open(PHONE, 'staff', { staffTab: 'list' }), k = await p.context().newCDPSession(p); await p.tap('#pfind'); await p.evaluate(() => { window.ends = 0; document.addEventListener('compositionend', () => { ends++; }); });
    for (const t of ['a', 'an', 'ani', 'anit']) { await k.send('Input.imeSetComposition', { text: t, selectionStart: t.length, selectionEnd: t.length }); await p.waitForTimeout(PAUSE); } ok('a word on a phone keyboard', [await now(p, '#pfind'), await p.evaluate(() => ends)], [want('anit'), 0]);
    await k.send('Input.insertText', { text: 'anita ' }); await p.waitForTimeout(PAUSE); ok('a suggested word takes its place', await now(p, '#pfind'), want('anita ')); await p.fill('#pfind', ''); for (const t of ['अ', 'अनि', 'अनिता']) { await k.send('Input.imeSetComposition', { text: t, selectionStart: t.length, selectionEnd: t.length }); await p.waitForTimeout(PAUSE); } ok('a word in Hindi', await now(p, '#pfind'), want('अनिता')); await done(p, 'phone keyboard');
  },
  async () => {   // new numbers arrive while someone types
    const p = await open(PHONE, 'staff', { staffTab: 'list' }); await p.tap('#pfind'); for (const ch of 'anita') { await p.keyboard.type(ch); await redraw(p, false); await redraw(p, true); await p.waitForTimeout(40); } ok('live updates between letters', await now(p, '#pfind'), want('anita'));
    await p.evaluate(async () => { const { ui, render } = await import('./js/ui.js'); ui.find = ''; render(true); }); ok('a button that clears the search', await now(p, '#pfind'), want('')); await done(p, 'live updates');
  },
  async () => {   // a quick tap right after the last letter
    const p = await open(PHONE, 'staff', { staffTab: 'list' }), who = (await names(p))[0], w = who.split(' ')[0]; await p.tap('#pfind'); await p.keyboard.type(w); const r = await p.locator('[data-list=people] .row').first().boundingBox(); await p.waitForTimeout(150); await p.mouse.move(r.x + 60, r.y + 20); await p.mouse.down(); await p.waitForTimeout(200); await p.mouse.up(); await p.waitForTimeout(200);
    ok('a tap while the list was about to change opens the person', await p.evaluate(async () => (await import('./js/ui.js')).ui.view), 'person'); await p.goBack(); await p.waitForTimeout(300); ok('back: the words are still in the box', await p.inputValue('#pfind'), w); await done(p, 'quick tap');
  },
  async () => {   // a filter chosen right after the last letter
    const p = await open(PHONE, 'staff', { staffTab: 'list' }); await p.tap('#pfind'); await p.keyboard.type('an'); await p.evaluate(() => { const e = document.querySelector('#pteam'); e.focus(); e.value = 'packer'; e.dispatchEvent(new Event('change', { bubbles: true })); }); ok('a filter right after typing keeps the words', await p.inputValue('#pfind'), 'an'); await done(p, 'filter');
  },
  async () => {   // a long page must not jump
    const p = await open(PHONE, 'letters', {}); await p.tap('#lfind'); await p.evaluate(() => scrollTo(0, 120)); const y = await p.evaluate(() => scrollY); await redraw(p, true); ok('the page does not jump', await p.evaluate(() => scrollY), y); await done(p, 'scroll');
  },
  async () => {   // other text boxes keep their cursor too
    const p = await open(PHONE, 'pays', {}), s = 'input[data-pay]'; await p.locator(s).first().fill('25000'); const id = '#' + await p.locator(s).first().getAttribute('id'); await p.evaluate(s => document.querySelector(s).setSelectionRange(2, 2), id); await redraw(p, true); ok('a salary box keeps its cursor in a redraw', await now(p, id), want('25000', 2)); await done(p, 'salary box');
  },
  async () => {   // an owner who may only look, and a store manager
    for (const [t, f, s] of [['view only', LOOK, '#lsrch'], ['store manager', async () => { (await import('./js/data.js')).box.admin = false; }, '#pfind']]) { const p = await open(PHONE, 'staff', { staffTab: 'list' }, f); await p.tap(s); await type(p, 'ani'); ok(`${t}: letters in order`, await now(p, s), want('ani')); ok(`${t}: no button that adds`, await p.locator('#view [data-do=addstaff]').count(), t === 'view only' ? 0 : 1); await done(p, t); }
  },
  async () => {   // all stores, with the store list above the search, on a computer
    const p = await open(DESK, 'staff', { staffTab: 'list', store: 'all' }); await p.click('#pfind'); await type(p, 'ani'); ok('computer, all stores', await now(p, '#pfind'), want('ani')); ok('one store switch', await p.locator('#stbar:not([hidden]) .stl').count(), await p.evaluate(async () => (await import('./js/ui.js')).stores().length > 1 ? 1 : 0)); await done(p, 'computer');
  },
  async () => {   // the search inside a long list to choose from
    const p = await open(PHONE, 'logs', {}); await p.evaluate(() => document.querySelector('[data-do=logfilter]').click()); await p.waitForTimeout(200); await p.evaluate(() => document.querySelector('#f-kind').closest('.kw').click()); await p.waitForSelector('.kfind'); await p.tap('.kfind'); await type(p, 'sal'); ok('search in a list to choose from', await now(p, '.kfind'), want('sal')); await done(p, 'choose');
  },
];
const run = f => f().catch(e => { bad++; console.log('FAIL', String(e.message).split('\n')[0]); }), jobs = [...BOX.map(x => () => each(x)), ...OTHER]; await Promise.all(Array.from({ length: 4 }, async () => { while (jobs.length) await run(jobs.shift()); }));
await b.close(); srv.close(); console.log(`${n - bad} of ${n} passed`); process.exit(bad ? 1 : 0);
