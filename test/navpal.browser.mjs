// The character on the bottom bar and what it says: it walks along the bar to the tab that is open, an emote pops above
// its head, and its "Ask me" bubble answers from the person's own record. Also yesterday's top three and the line that
// cheers them on. Run: node test/navpal.browser.mjs
import { createRequire } from 'node:module'; import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright'), ROOT = new URL('..', import.meta.url).pathname.replace(/\/$/, ''), APP = `${ROOT}/app`;
const TYPE = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg' };
let n = 0, bad = 0; const ok = (w, c, x = '') => { n++; if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', w, c ? '' : (typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 500)); };
// A page that stands the staff app up with the examples of sample.js, so nothing online is needed.
const HARNESS = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/app/css/app.css"><link rel="stylesheet" href="/app/css/me.css"><link rel="stylesheet" href="/app/css/compare.css"><link rel="stylesheet" href="/app/css/kit.css"><link rel="stylesheet" href="/app/css/look.css"><link rel="stylesheet" href="/app/css/buddy.css"><link rel="stylesheet" href="/app/css/fest.css">
</head><body class="staff"><div id="me"></div><script type="module">
import { esc, toast, ic } from '/app/js/ui.js'; import { sample } from '/app/js/sample.js'; import * as C from '/app/js/core.js'; import * as M from '/app/js/me.js'; import * as nav from '/app/js/nav.js';
const now = new Date(), D = sample(now), today = C.iso(now), F = C.allFeeds(D, today), feed = Object.values(F).find(f => f && f.team === 'packer' && f.stars && f.stars.d);
window.__feed = feed; window.__today = today; nav.start('me', 'x', () => {});
M.me.feed = feed; M.me.policy = { v: 1, at: 0 }; M.me.sex = 'F'; M.openMe(document.getElementById('me'), { esc, toast, ic });
</script></body></html>`;
const srv = http.createServer((q, s) => {
  const u = decodeURIComponent(q.url.split('?')[0]);
  if (u === '/h.html') { s.writeHead(200, { 'content-type': 'text/html' }); return s.end(HARNESS); }
  const f = path.join(ROOT, u); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end('no'); }
  s.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); s.end(fs.readFileSync(f));
}).listen(0); await new Promise(r => srv.on('listening', r)); const URL0 = `http://127.0.0.1:${srv.address().port}`;
const b = await chromium.launch({ executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined, args: ['--no-sandbox'] });
const p = await (await b.newContext({ viewport: { width: 390, height: 780 }, locale: 'en-IN' })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(`${URL0}/h.html`); await p.waitForSelector('.mnav'); await p.waitForTimeout(1200);

/* ---- the pictures and the lines ---- */
const R = await p.evaluate(async () => {
  const { EMO, TAB_EMO, emoteFor } = await import('/app/js/emotes.js'), { motiv, TONES } = await import('/app/js/motiv.js'), { W } = await import('/app/js/lang.js'), { look } = await import('/app/js/palask.js');
  const teams = ['packer', 'putaway', 'ret', 'si'], days = ['2026-12-28', '2026-12-29', '2026-12-30'], out = { emo: [], tones: [], lines: [], words: [], look: {}, tonesSet: TONES };
  for (const [k, v] of Object.entries(EMO)) out.emo.push([k, /^<svg[\s\S]+<\/svg>$/.test(v.trim()) && /<circle cx="16" cy="16" r="15" fill="#fff"\/>/.test(v) && !/undefined|NaN/.test(v)]);
  out.tabs = Object.keys(TAB_EMO).every(k => EMO[TAB_EMO[k]]) && Object.values(TAB_EMO).every(v => EMO[v]); out.emoteFor = ['home', 'today', 'report', 'staff', 'money', 'score', 'pay', 'msgs', 'more', 'compare', 'nope'].map(emoteFor);
  for (const tm of teams) for (const d of days) { const [tone, line] = motiv(tm, 0, d); out.tones.push([tm, d, tone]); if (!line || line.length < 10) out.lines.push([tm, d, tone, line]); }
  for (const tm of teams) for (const tone of TONES) for (let l = 0; l < 4; l++) { const [, line] = motiv(tm, l, '2026-12-30'); }
  for (const tm of teams) for (let l = 0; l < 4; l++) { const L = days.map(d => motiv(tm, l, d)[1]); if (L.some(x => !x || x.length < 10)) out.lines.push([tm, l]); if (new Set(L).size < 3) out.lines.push(['same', tm, l]); }
  for (const k of ['ytop', 'ytopd', 'funny', 'silly', 'serious', 'close', 'askme', 'askh', 'askhi', 'askph', 'asksend', 'ask_score', 'ask_pay', 'ask_shift', 'ask_top', 'ask_warn', 'ask_leave', 'askpay', 'askleavex', 'askhey', 'askthanks', 'askno']) if (!W[k] || W[k].length !== 4 || W[k].some(x => !x || !x.trim())) out.words.push(k);
  for (const [q, want] of [['my score', 'score'], ['kitna points hai', 'score'], ['salary kab', 'pay'], ['meri shift', 'shift'], ['top 3', 'top'], ['warnings', 'warn'], ['chhutti', 'leave'], ['hello', 'hello'], ['thanks', 'thanks'], ['xyzzy', '']]) out.look[q] = [look(q), want];
  return out;
});
ok('every emote is a white disc with a drawing', R.emo.length >= 12 && R.emo.every(x => x[1]), R.emo.filter(x => !x[1]));
ok('every tab of both apps has an emote, and anything else a spark', R.tabs && R.emoteFor.slice(0, 10).every(x => x !== 'spark') && R.emoteFor[10] === 'spark', R.emoteFor);
ok('a line for every team, on every day, in all four languages', !R.lines.length, R.lines);
ok('funny, silly and serious take turns from one day to the next', new Set(R.tones.map(x => x[2])).size === 3 && R.tonesSet.join() === 'funny,silly,serious', R.tones.slice(0, 6));
ok('the new words are in all four languages', !R.words.length, R.words);
ok('a question finds what it asks about', Object.values(R.look).every(([a, w]) => a === w), R.look);

/* ---- yesterday's top three and the line ---- */
const card = await p.evaluate(async () => { const el = document.querySelector('.mpod'), f = window.__feed, { motiv } = await import('/app/js/motiv.js'); if (!el) return null; const h = el.closest('section').querySelector('h2'), m = el.closest('section').querySelector('.mmotiv'), want = motiv(f.team, 0, f.stars.d.on); return { rows: el.querySelectorAll('.mrow').length, names: [...el.querySelectorAll('.mpw b')].map(x => x.textContent), pts: [...el.querySelectorAll('.mpts')].map(x => x.textContent), head: h.textContent, tone: m.querySelector('i').textContent, line: m.textContent.replace(m.querySelector('i').textContent, '').trim(), want: want[1], mine: el.querySelectorAll('.mrow.me').length, top: f.stars.d.top.map(x => x[0]) }; });
ok('home shows the best three of the last counted day', card && card.rows === 3 && card.names.length === 3, card);
ok('with the same names and points as the record, and them marked as You', card && card.mine === 1 && card.names.slice(1).join() === card.top.slice(1).join() && card.pts.every(x => /^\d/.test(x)), card);
ok('the line is the one for that day and team, and says its tone', card && card.line === card.want && ['Funny', 'Silly', 'Serious'].includes(card.tone), card);

/* ---- the morning, before the store has sent yesterday's report ---- */
const late = await p.evaluate(async () => { const M = await import('/app/js/me.js'), d = M.me.feed.stars.d, on = d.on; d.on = '2026-12-27'; M.drawMe(true); const h = document.querySelector('.mpod').closest('section').querySelector('h2').textContent, note = document.querySelector('.mpodlate') ? document.querySelector('.mpodlate').textContent : ''; return { h, note, on }; });
ok('a day that is not yesterday is named by its date, and the card says why', /27 Dec/.test(late.h) && /not in yet/.test(late.note), late);
const wait = await p.evaluate(async () => { const M = await import('/app/js/me.js'), s = M.me.feed.stars, d = s.d; delete s.d; M.drawMe(true); const sec = document.querySelector('.mmotiv') ? null : [...document.querySelectorAll('#me section')].find(x => /top 3/i.test(x.querySelector('h2') ? x.querySelector('h2').textContent : '')); const note = sec ? sec.textContent : ''; s.d = d; M.drawMe(true); return note; });
ok('with no counted day at all, it says the top 3 comes once the report is in', /once yesterday|report is in/i.test(wait), wait);

/* ---- the character says the fixed answers aloud ---- */
const rec = await p.evaluate(async () => { const { recorded } = await import('/app/js/voice.js'); return { intro: await recorded('Ask me about your score, pay, shift or the star list. I answer from your own record, right here on the phone.', 0, 'girl'), lead: await recorded('Here is your score.', 0, 'girl'), num: await recorded('Rank 5 of 7 in Packers, Morning · Average score 100', 0, 'girl') }; });
ok('the fixed answers have a recording to be said aloud, and a line with a number in it does not', [rec.intro, rec.lead, rec.num], [true, true, false]);

/* ---- drawing the same screen again ---- */
const kept = await p.evaluate(async () => { const M = await import('/app/js/me.js'), s = document.querySelector('.mview section'); if (!s) return null; s.mark = 1; M.drawMe(true); const same = document.querySelector('.mview section'); return { same: same === s, mark: !!(same && same.mark === 1) }; });
ok('drawing the same screen again leaves the page as it was', kept && kept.same && kept.mark, kept);

/* ---- the walk along the bottom bar ---- */
const at = () => p.evaluate(() => { const e = document.querySelector('#pal'); if (!e) return null; const r = e.getBoundingClientRect(), n = document.querySelector('.mnav').getBoundingClientRect(), t = document.querySelector('.mnav [aria-current=page]').getBoundingClientRect(); return { left: Math.round(r.left), mid: Math.round(r.left + r.width / 2), bottom: Math.round(r.bottom), navTop: Math.round(n.top), tabMid: Math.round(t.left + t.width / 2), tab: document.querySelector('.mnav [aria-current=page]').dataset.v, emote: e.querySelector('.ple.in') ? e.querySelector('.ple').innerHTML.slice(0, 60) : '', bubble: (e.querySelector('.pls:not([hidden]) span') || {}).textContent || '' }; });
await p.click('.mnav [data-v=score]'); await p.waitForTimeout(600);
let s1 = await at();
ok('on a tab of the bar the character stands on the bar, under the tab', !!s1 && s1.bottom === s1.navTop && Math.abs(s1.mid - s1.tabMid) <= 40, s1);
ok('the emote of the tab pops above its head', !!s1 && s1.emote.length > 20, s1);
await p.waitForTimeout(2600); await p.click('.mnav [data-v=pay]'); await p.waitForTimeout(500);
const s2 = await at();
ok('it walks along the bar to the tab that was picked', s2.left > s1.left && s2.bottom === s2.navTop, [s1.left, s2.left]);
await p.waitForTimeout(1500); const s3 = await at();
ok('and stops under the new tab', Math.abs(s3.mid - s3.tabMid) <= 6 && s3.tab === 'pay', [s3.mid, s3.tabMid]);
ok('the coin of Pay is its emote', !!s2.emote && s2.emote === await p.evaluate(async () => { const { EMO } = await import('/app/js/emotes.js'); return EMO.coin.slice(0, 60); }), s2);

/* ---- the bubble answers ---- */
await p.waitForTimeout(2600); await p.click('#pal .plb'); await p.waitForTimeout(400);
ok('a tap puts "Ask me" in the bubble', await p.locator('#pal [data-p=ask]').count() === 1);
await p.click('#pal [data-p=ask]'); await p.waitForSelector('#askpal[open]', { timeout: 3000 });
ok('the question box opens with the six it knows', await p.locator('#askpal .askchips button').count() === 6);
await p.click('#askpal .askchips button');
await p.waitForTimeout(300);
const a1 = await p.evaluate(() => [...document.querySelectorAll('#askpal .askqa')].map(x => x.innerText));
ok('My score answers from the record, with the rank', a1.some(x => /Rank \d+ of \d+/.test(x)), a1);
await p.fill('#askpal .askinp', 'top 3'); await p.press('#askpal .askinp', 'Enter'); await p.waitForTimeout(250);
const a2 = await p.evaluate(() => [...document.querySelectorAll('#askpal .askqa')].slice(-1)[0].innerText);
ok('the top 3 is answered with the names and points', /1\. /.test(a2) && /points/.test(a2), a2);
await p.fill('#askpal .askinp', 'meri shift'); await p.press('#askpal .askinp', 'Enter'); await p.waitForTimeout(250);
const a3 = await p.evaluate(() => [...document.querySelectorAll('#askpal .askqa')].slice(-1)[0].innerText);
ok('the shift is answered with its hours', /shift/.test(a3) && /\d\d:\d\d/.test(a3), a3);
await p.fill('#askpal .askinp', 'blah blah'); await p.press('#askpal .askinp', 'Enter'); await p.waitForTimeout(250);
ok('what it does not know, it says so', /did not understand/.test(await p.evaluate(() => [...document.querySelectorAll('#askpal .askqa')].slice(-1)[0].innerText)));
ok('nothing is wider than the screen', await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
ok('no errors on the page', errs, errs);
await b.close(); srv.close(); console.log(`${n} checks, ${bad ? `${bad} FAILED` : 'ALL PASS'}`); process.exit(bad ? 1 : 0);
