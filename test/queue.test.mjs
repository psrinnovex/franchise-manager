// What was done with no internet waits on the phone and goes when it comes back (online/web/queue.js).
// Run: node test/queue.test.mjs
import { makeQueue } from '../online/web/queue.js';
let n = 0, bad = 0; const ok = (w, c, x = '') => { n++; if (!c) bad++; console.log(c ? 'ok  ' : 'FAIL', w, c ? '' : JSON.stringify(x).slice(0, 300)); };
const store = () => { const m = new Map(); return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };

// 1. No internet: nothing goes, both stay in order; then the internet is back and both go, in the order they were done.
{ const storage = store(), sent = []; let up = false;
  const q = makeQueue({ storage, post: async (b) => (up ? (sent.push(b.do), { ok: true }) : null), add: async () => {} });
  q.push({ k: 'call', s: 'join', b: { do: 'day-save', date: '2026-12-29' } }); q.push({ k: 'call', s: 'join', b: { do: 'tick', item: 'chiller' } });
  let r = await q.flush(); ok('with no internet nothing is sent and both wait', r.sent === 0 && r.left === 2, r);
  up = true; r = await q.flush(); ok('when it is back both go, oldest first', r.sent === 2 && r.left === 0 && sent.join() === 'day-save,tick', [r, sent]);
  ok('the list on the phone is empty afterwards', storage.getItem('fm-queue') === null); }

// 2. A message keeps its id: a second try that hits the same id counts as sent, not as a failure.
{ const storage = store(), tried = []; let first = true;
  const q = makeQueue({ storage, post: async () => null, add: async (id) => { tried.push(id); if (first) { first = false; const e = new Error('dup'); e.cause = { code: '23505' }; throw e; } } });
  q.push({ k: 'send', id: 'abc123', d: { staffId: 'pA', kind: 'request', data: { type: 'leave' } } });
  const r = await q.flush(); ok('a message that is already there is not sent twice', r.sent === 1 && r.left === 0 && tried.length === 1, [r, tried]); }

// 3. One that will never be allowed is dropped; one that keeps failing for another reason is dropped after 10 tries.
{ const storage = store(); let calls = 0;
  const q = makeQueue({ storage, post: async () => null, add: async () => { calls++; const e = new Error('no'); e.code = 'permission_denied'; throw e; } });
  q.push({ k: 'send', id: 'x', d: {} }); let r = await q.flush();
  ok('what is not allowed is dropped at once', r.sent === 1 && r.left === 0 && calls === 1, [r, calls]);
  let n2 = 0; const q2 = makeQueue({ storage, post: async () => null, add: async () => { n2++; throw Object.assign(new Error('busy'), { code: 'unavailable' }); } });
  q2.push({ k: 'send', id: 'y', d: {} }); for (let i = 0; i < 12; i++) await q2.flush();
  ok('one that keeps failing is given up after 10 tries', q2.count() === 0 && n2 === 11, [q2.count(), n2]); }

// 4. A call that the service answers with an error is not kept forever: it was answered, so it goes.
{ const storage = store(), seen = [];
  const q = makeQueue({ storage, post: async (b) => (seen.push(b.do), { error: 'shift' }), add: async () => {} });
  q.push({ k: 'call', s: 'join', b: { do: 'day-save' } }); const r = await q.flush();
  ok('an answer from the service clears the call', r.sent === 1 && r.left === 0 && seen.join() === 'day-save', [r, seen]); }

// 5. The count that the banner reads.
{ const storage = store(), counts = [];
  const q = makeQueue({ storage, post: async () => ({ ok: true }), add: async () => {}, onCount: n => counts.push(n) });
  q.push({ k: 'call', s: 'join', b: { do: 'tick' } }); q.push({ k: 'call', s: 'join', b: { do: 'tick' } }); await q.flush();
  ok('the count goes up and down with the list', counts.join() === '1,2,1,0', counts); }

// 6. The yellow bar at the top: one place for both apps, the same words.
{ const { netBar } = await import('../online/web/netbar.js');
  const tr = (i, k, v = {}) => ({ qwait: `${v.n} waiting`, jnet: 'No internet' }[k] || k), el = { hidden: true, textContent: '' }, bar = netBar(el, { lang: 0, tr });
  bar.off(true); ok('offline: the bar says there is no internet', [el.hidden, el.textContent], [false, 'No internet']);
  bar.waiting(2); ok('with things waiting it says how many', [el.hidden, el.textContent], [false, '2 waiting']);
  bar.waiting(0); bar.off(false); ok('when all is sent the bar goes', el.hidden, true);
  const el2 = { hidden: true, textContent: '' }, o = netBar(el2, { owner: true, tr }); o.off(true);
  ok('the owner app says the numbers are the last saved ones', [el2.hidden, el2.textContent], [false, 'No internet. You are looking at the last saved numbers.']);
  o.off(false); ok('and the bar goes there too', el2.hidden, true); }

console.log(`${n} checks, ${bad ? 'FAILED' : 'ALL PASS'}`); process.exit(bad ? 1 : 0);
