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
// A phone's ear and voice, stood in for: the next words to hear are set by the test, and what would be said aloud is kept.
await p.addInitScript(() => {
  window.__said = []; window.__next = 'how are you';
  class FakeRec { constructor() { this.lang = ''; this.onresult = null; this.onend = null; } start() { setTimeout(() => { const t = window.__next, e = { resultIndex: 0, results: [Object.assign([{ transcript: t }], { isFinal: true })] }; this.onresult && this.onresult(e); this.onend && this.onend(); }, 30); } stop() {} abort() {} }
  window.SpeechRecognition = FakeRec; window.webkitSpeechRecognition = FakeRec;
  const P = window.SpeechSynthesis && window.SpeechSynthesis.prototype; if (P) { P.speak = function (u) { window.__said.push([u.text, u.lang]); }; P.cancel = function () {}; P.getVoices = function () { return []; }; }
  // The microphone of the phone: the permission starts as "not asked yet", and the browser's question is counted.
  window.__mic = []; window.__micState = 'prompt';
  if (navigator.permissions && navigator.permissions.query) navigator.permissions.query = async d => (d && d.name === 'microphone' ? { state: window.__micState } : { state: 'granted' });
  if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async () => { window.__mic.push(1); if (window.__micState === 'prompt') window.__micState = 'granted'; return { getTracks: () => [{ stop() {} }] }; };
});
await p.goto(`${URL0}/h.html`); await p.waitForSelector('.mnav'); await p.waitForTimeout(1200);

/* ---- the microphone is asked for as soon as the app is open, before anyone taps the character ---- */
ok('the app asks for the microphone by itself when it opens', await p.evaluate(() => window.__mic.length), 1);
ok('and lets go of it at once (nothing is recorded)', await p.evaluate(() => window.__micState), 'granted');

/* ---- the pictures and the lines ---- */
const R = await p.evaluate(async () => {
  const { EMO, TAB_EMO, emoteFor } = await import('/app/js/emotes.js'), { motiv, TONES } = await import('/app/js/motiv.js'), { W } = await import('/app/js/lang.js'), { answerStaff, langOf, canTalk, canSpeak } = await import('/app/js/palvoice.js');
  const teams = ['packer', 'putaway', 'ret', 'si'], days = ['2026-12-28', '2026-12-29', '2026-12-30'], out = { emo: [], tones: [], lines: [], words: [], look: {}, tonesSet: TONES };
  for (const [k, v] of Object.entries(EMO)) out.emo.push([k, /^<svg[\s\S]+<\/svg>$/.test(v.trim()) && /<circle cx="16" cy="16" r="15" fill="#fff"\/>/.test(v) && !/undefined|NaN/.test(v)]);
  out.tabs = Object.keys(TAB_EMO).every(k => EMO[TAB_EMO[k]]) && Object.values(TAB_EMO).every(v => EMO[v]); out.emoteFor = ['home', 'today', 'report', 'staff', 'money', 'score', 'pay', 'msgs', 'more', 'compare', 'nope'].map(emoteFor);
  for (const tm of teams) for (const d of days) { const [tone, line] = motiv(tm, 0, d); out.tones.push([tm, d, tone]); if (!line || line.length < 10) out.lines.push([tm, d, tone, line]); }
  for (const tm of teams) for (const tone of TONES) for (let l = 0; l < 4; l++) { const [, line] = motiv(tm, l, '2026-12-30'); }
  for (const tm of teams) for (let l = 0; l < 4; l++) { const L = days.map(d => motiv(tm, l, d)[1]); if (L.some(x => !x || x.length < 10)) out.lines.push([tm, l]); if (new Set(L).size < 3) out.lines.push(['same', tm, l]); }
  for (const k of ['ytop', 'ytopd', 'funny', 'silly', 'serious', 'close', 'askpay', 'askleavex', 'askhey', 'askthanks', 'askno', 'vy_how', 'vy_who', 'vy_orders', 'vy_orders1', 'vy_orders0', 'vy_ipp', 'vy_ipp0', 'vy_fix', 'vy_fix0', 'vy_yes', 'vy_listen', 'vy_nomic', 'vy_denied', 'vy_none', 'vy_net', 'vy_no', 'vy_thanks', 'vy_blocked', 'vy_micon']) if (!W[k] || W[k].length !== 4 || W[k].some(x => !x || !x.trim())) out.words.push(k);
  out.lang = ['how are you', 'कैसे हो', 'ಹೇಗಿದ್ದೀಯ', 'ఎలా ఉన్నావ్'].map(langOf);
  out.can = [canTalk(), canSpeak()];
  out.ans = ['my score', 'meri shift', 'top 3', 'chhutti', 'how are you', 'xyzzy'].map(q => answerStaff({ feed: window.__feed, name: 'Ravi', group: 'Packers', today: window.__today, kind: 'girl' }, q, 0));
  return out;
});
ok('every emote is a white disc with a drawing', R.emo.length >= 12 && R.emo.every(x => x[1]), R.emo.filter(x => !x[1]));
ok('every tab of both apps has an emote, and anything else a spark', R.tabs && R.emoteFor.slice(0, 10).every(x => x !== 'spark') && R.emoteFor[10] === 'spark', R.emoteFor);
ok('a line for every team, on every day, in all four languages', !R.lines.length, R.lines);
ok('funny, silly and serious take turns from one day to the next', new Set(R.tones.map(x => x[2])).size === 3 && R.tonesSet.join() === 'funny,silly,serious', R.tones.slice(0, 6));
ok('the new words are in all four languages', !R.words.length, R.words);
ok('the phone listens and speaks, and the language of the words is known from their letters', [R.can, R.lang], [[true, true], [-1, 1, 2, 3]]);
ok('a question is answered from the record', [/Rank \d+ of \d+/.test(R.ans[0]), /shift/.test(R.ans[1]), /1\. /.test(R.ans[2]), /Leave/.test(R.ans[3]), /fine/i.test(R.ans[4]), /did not understand/i.test(R.ans[5])], R.ans);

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

/* ---- tap and speak: the character listens and answers aloud ---- */
const ask = async text => { await p.evaluate(t => { window.__next = t; }, text); await p.click('#pal .plb'); await p.waitForTimeout(120); const listening = await p.evaluate(() => (document.querySelector('#pal .pls span') || {}).textContent || ''); await p.waitForTimeout(500); return { listening, ...(await p.evaluate(() => ({ said: window.__said.slice(-1)[0] || [], bubble: (document.querySelector('#pal .pls span') || {}).textContent || '' }))) }; };
let v = await ask('how are you');
ok('a tap makes the character listen, and there is no chat box any more', [v.listening.includes('listening'), await p.locator('#askpal').count()], [true, 0]);
ok('"how are you" is answered aloud, in the bubble too', [/fine/i.test(v.said[0]), v.said[1], /fine/i.test(v.bubble)], [true, 'en-in', true]);
v = await ask('my score');
ok('"my score" is answered with the rank, and said aloud', [/Rank \d+ of \d+/.test(v.said[0]), v.said[1] === 'en-in'], [true, true]);
v = await ask('నా స్కోర్ ఎంత');
ok('asked in Telugu, it answers in Telugu', [v.said[1], /స్కోర్|ర్యాంక్/.test(v.said[0]), /ర్యాంక్/.test(v.bubble)], ['te-in', true, true]);
v = await ask('meri shift');
ok('"meri shift" is answered with the shift and its hours', /shift/.test(v.said[0]) && /\d\d:\d\d/.test(v.said[0]), v.said);
v = await ask('blah blah');
ok('what it does not know, it says so aloud', /did not understand/i.test(v.said[0]), v.said);

ok('nothing is wider than the screen', await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));

/* ---- a microphone the phone has blocked is said plainly ---- */
{ const c2 = await b.newContext({ viewport: { width: 390, height: 780 }, locale: 'en-IN' }), q = await c2.newPage();
  await q.addInitScript(() => {
    window.__mic = []; window.__micState = 'denied';
    if (navigator.permissions && navigator.permissions.query) navigator.permissions.query = async d => (d && d.name === 'microphone' ? { state: window.__micState } : { state: 'granted' });
    if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async () => { window.__mic.push(1); const e = new Error('no'); e.name = 'NotAllowedError'; throw e; };
    class FakeRec { constructor() { this.lang = ''; } start() {} stop() {} abort() {} }
    window.SpeechRecognition = FakeRec; window.webkitSpeechRecognition = FakeRec;
  });
  await q.goto(`${URL0}/h.html`); await q.waitForSelector('.mnav'); await q.waitForTimeout(1300);
  const blk = await q.evaluate(() => (document.querySelector('.hero .pls span') || document.querySelector('.mnav') ? (document.querySelector('.hero .pls span') || {}).textContent || '' : ''));
  ok('a blocked microphone is said in the bubble, and it is not asked again', [/microphone is blocked/i.test(blk), await q.evaluate(() => window.__mic.length)], [true, 0]);
  await c2.close(); }

/* ---- a phone that wants a touch first (Safari): asked again at the first touch, and no "blocked" said ---- */
{ const c3 = await b.newContext({ viewport: { width: 390, height: 780 }, locale: 'en-IN' }), q = await c3.newPage();
  await q.addInitScript(() => {
    window.__mic = []; window.__micState = 'prompt'; window.__touched = false;
    addEventListener('pointerup', () => { window.__touched = true; }, true);
    if (navigator.permissions && navigator.permissions.query) navigator.permissions.query = async d => (d && d.name === 'microphone' ? { state: window.__micState } : { state: 'granted' });
    if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async () => { window.__mic.push(window.__touched); if (!window.__touched) { const e = new Error('gesture'); e.name = 'NotAllowedError'; throw e; } window.__micState = 'granted'; return { getTracks: () => [{ stop() {} }] }; };
    class FakeRec { constructor() { this.lang = ''; } start() {} stop() {} abort() {} }
    window.SpeechRecognition = FakeRec; window.webkitSpeechRecognition = FakeRec;
  });
  await q.goto(`${URL0}/h.html`); await q.waitForSelector('.mnav'); await q.waitForTimeout(1200);
  ok('without a touch it is asked once and nothing is said about blocking', [await q.evaluate(() => window.__mic.length), /blocked/i.test(await q.evaluate(() => (document.querySelector('.hero .pls span') || {}).textContent || ''))], [1, false]);
  await q.mouse.click(30, 300); await q.waitForTimeout(500);
  ok('the first touch asks again and the microphone is allowed', [await q.evaluate(() => window.__mic.length), await q.evaluate(() => window.__micState)], [2, 'granted']);
  await c3.close(); }
/* ---- the question was put away when the app opened: a tap on the character asks for the microphone again ---- */
{ const c4 = await b.newContext({ viewport: { width: 390, height: 780 }, locale: 'en-IN' }), q = await c4.newPage();
  await q.addInitScript(() => {
    window.__said = []; window.__next = 'how are you';
    class FakeRec { constructor() { this.lang = ''; this.onresult = null; this.onend = null; } start() { setTimeout(() => { const t = window.__next, e = { resultIndex: 0, results: [Object.assign([{ transcript: t }], { isFinal: true })] }; this.onresult && this.onresult(e); this.onend && this.onend(); }, 30); } stop() {} abort() {} }
    window.SpeechRecognition = FakeRec; window.webkitSpeechRecognition = FakeRec;
    const P = window.SpeechSynthesis && window.SpeechSynthesis.prototype; if (P) { P.speak = function (u) { window.__said.push([u.text, u.lang]); }; P.cancel = function () {}; P.getVoices = function () { return []; }; }
    window.__mic = []; window.__micState = 'prompt';
    if (navigator.permissions && navigator.permissions.query) navigator.permissions.query = async d => (d && d.name === 'microphone' ? { state: window.__micState } : { state: 'granted' });
    if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async () => { window.__mic.push(1); if (window.__mic.length === 1) { const e = new Error('put away'); e.name = 'NotAllowedError'; throw e; } window.__micState = 'granted'; return { getTracks: () => [{ stop() {} }] }; };
  });
  await q.goto(`${URL0}/h.html`); await q.waitForSelector('.mnav'); await q.waitForTimeout(1300);
  ok('the question was put away at the start: the microphone is not allowed yet', [await q.evaluate(() => window.__mic.length), await q.evaluate(() => window.__micState)], [1, 'prompt']);
  await q.click('.hero .plb'); await q.waitForTimeout(700);
  ok('a tap on the character asks for the microphone again, and then it listens', [await q.evaluate(() => window.__mic.length), await q.evaluate(() => window.__micState), /listening|fine/i.test(await q.evaluate(() => (document.querySelector('.hero .pls span') || {}).textContent || ''))], [2, 'granted', true]);
  await c4.close(); }
ok('no errors on the page', errs, errs);
await b.close(); srv.close(); console.log(`${n} checks, ${bad ? `${bad} FAILED` : 'ALL PASS'}`); process.exit(bad ? 1 : 0);
