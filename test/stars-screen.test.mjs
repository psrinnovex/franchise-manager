// The star list screen of the staff app: the words it uses, and the podium in the feed that it draws (stars.js, core.js).
// The screen itself is in app/js/me.js: the view 'stars', its tile on Home and the tab it belongs to.
import assert from 'node:assert/strict'; import fs from 'node:fs'; import { W, tr } from '../app/js/lang.js'; import { starPack, starRead, podium } from '../app/js/stars.js';
let n = 0; const t = (name, f) => { f(); n++; console.log('ok  ', name); };
const WORDS = ['stars', 'starsx', 'starday', 'starweek', 'starme', 'starsnone'];

t('the words of the screen are in all four languages, with the same numbers in each', () => {
  for (const k of WORDS) { const w = W[k]; assert.ok(w && w.length === 4, k); assert.ok(w.every(x => typeof x === 'string' && x.trim()), k); }
  for (const k of ['starday', 'starweek', 'starme']) for (const i of [0, 1, 2, 3]) assert.deepEqual((W[k][i].match(/\{\w+\}/g) || []).sort(), k === 'starme' ? ['{n}', '{p}', '{r}'] : ['{d}'], `${k}[${i}]`);
  assert.equal(tr(0, 'starme', { r: 4, n: 18, p: '92.5' }), 'You are 4 of 18 · 92.5 points');
  assert.equal(tr(1, 'starday', { d: 'Yesterday' }), 'Yesterday के सबसे अच्छे');
});

// Three packers of the Morning shift; the best three of the day and of the week come from the one small record of the store.
const who = { a: ['Asha', 'packer'], b: ['Bala', 'packer'], c: ['Chitra', 'packer'] };
const L = ['2026-12-28', '2026-12-29'].flatMap(date => [
  { date, id: 'a', sh: 0, p: [95, 0], u: null, ipp: 95, orders: 320, units: null, items: null },
  { date, id: 'b', sh: 0, p: [80, 0], u: null, ipp: 88, orders: 300, units: null, items: null },
  { date, id: 'c', sh: 0, p: [60, 0], u: null, ipp: 70, orders: 250, units: null, items: null }]);
const S = starPack('x1', 'Test store', ['Morning'], who, L, 3), R = starRead(S);
const P = podium(S, R, { id: 'b', team: 'packer', shift: 'Morning', today: '2026-12-30' });

t('the podium the screen reads: a day and a week, each the best three and where you stand', () => {
  assert.ok(P && P.d && P.w, 'no podium');
  assert.deepEqual([P.d.on, P.d.sh], ['2026-12-29', 'Morning']);
  assert.deepEqual(P.d.top.map(x => x[0]), ['Asha', 'Bala', 'Chitra']);
  assert.ok(P.d.top.every(x => x.length === 6 && typeof x[0] === 'string' && x.slice(1).every(v => v === null || typeof v === 'number')), 'top is not six values');
  assert.deepEqual(P.d.top.map(x => x[5]), [0, 1, 0]);   // only Bala is them
  assert.deepEqual(P.d.me.slice(0, 2), [2, 3]);         // second of three
  assert.equal(P.w.on, '2026-12-28');                   // the Monday of the week the list counts
  assert.ok(P.w.top.length <= 3 && P.w.me.length === 6);
});

t('the screen names the day, the week and the place of the person, from these values only', () => {
  assert.equal(tr(0, 'starweek', { d: '28 Dec 2026' }), 'Best of the week from 28 Dec 2026');
  assert.equal(P.d.me[2], P.d.top[1][1]);                // their points are the ones on the board
});

t('me.js has the screen, its tile on Home and its place in the bottom bar', () => {
  const src = fs.readFileSync(new URL('../app/js/me.js', import.meta.url), 'utf8');
  assert.ok(/^  stars\(\) \{/m.test(src), 'no stars view');
  assert.ok(src.includes("tile('stars', 'trophy', t('stars'), t('starsx'))"), 'no tile on Home');
  assert.ok(src.includes("stars: 'home'"), 'no tab for the view');
  assert.ok(src.includes("me.feed.stars"), 'the view does not read the feed');
});

t('when the record runs out of room the oldest days are left out, and it says so', () => {
  const who2 = {}, L2 = []; for (let i = 0; i < 20; i++) who2['p' + i] = ['Person ' + i, 'packer'];
  const d0 = Date.parse('2026-01-01T00:00:00Z');
  for (let k = 0; k < 400; k++) { const date = new Date(d0 + k * 864e5).toISOString().slice(0, 10); for (let i = 0; i < 20; i++) L2.push({ date, id: 'p' + i, sh: 0, p: [90, 0], u: null, ipp: 90, orders: 300, units: null, items: null }); }
  const B = starPack('x1', 'Test store', ['Morning'], who2, L2, 3), dates = Object.keys(B.d);
  assert.equal(B.cut, 1, 'no cut flag');
  assert.ok(dates.length > 30 && dates.length < 400, 'nothing was cut');
  assert.equal(B.from, dates[0], 'from is not the first day kept');
  assert.equal(dates[dates.length - 1], '2027-02-04', 'the newest day was not kept');
  assert.ok(starRead(B).length > 0, 'the cut record cannot be read');
  const small = starPack('x1', 'Test store', ['Morning'], who2, L2.slice(0, 40), 3);
  assert.equal(small.cut, undefined, 'a record that fits says it was cut');
  assert.equal(small.from, undefined);
  const core = fs.readFileSync(new URL('../app/js/core.js', import.meta.url), 'utf8');
  assert.ok(core.includes('starsOf.cut'), 'the feed does not pass the cut on');
});

console.log(`${n} checks, ALL PASS`);
