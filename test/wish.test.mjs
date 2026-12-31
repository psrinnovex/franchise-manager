// The Happy New Year wish for everyone: the days it shows, the card, and its words in four languages.
// Needs no database and no browser. Run: node test/wish.test.mjs
import assert from 'node:assert/strict';
import { wishAt, wishCard } from '../app/js/wish.js';
import { allWords, fw } from '../app/js/fest-words.js';

let n = 0; const t = (name, f) => { f(); n++; console.log('ok  ', name); };
const at = (d, h = 12) => { const w = wishAt(d, h); return w ? `${w.y}${w.auto ? ' auto' : ''}` : ''; };

t('the wish shows from 6 in the evening of 31 December to the end of 2 January', () => {
  assert.deepEqual(['2026-12-30', '2026-12-31', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'].map((d, i) => at(d, i === 1 ? 17 : i === 2 ? 18 : 12)),
    ['', '', '2027 auto', '2027 auto', '2027', '']);
  assert.equal(wishAt('2027-01-01', 0).auto, true);
  assert.equal(wishAt('2027-01-02', 23).auto, false);
  assert.equal(wishAt('', 12), null);
});
t('the card is there only in those days, and it has no money in it', () => {
  assert.equal(wishCard({ l: 0, date: '2026-12-30', hour: 12 }), '');
  const c = wishCard({ l: 0, date: '2027-01-01', hour: 12, act: 'data-do="wish"' });
  assert.ok(c.includes('wcard') && c.includes('2027') && c.includes('data-do="wish"'), 'the card is not the card');
  assert.equal(/₹/.test(c), false);
  assert.ok(/\p{Script=Kannada}/u.test(wishCard({ l: 2, date: '2027-01-01', hour: 12 })), 'the card is not in the language asked for');
});
t('the wish has its words in four languages, with no gap left open', () => {
  const { F } = allWords, LET = [null, /\p{Script=Devanagari}/u, /\p{Script=Kannada}/u, /\p{Script=Telugu}/u];
  for (const k of ['wishc', 'wishx', 'wishfrom']) {
    assert.equal(F[k].length, 4, k);
    for (let l = 1; l < 4; l++) assert.ok(LET[l].test(F[k][l]) && !LET.filter((r, j) => r && j !== l).some(r => r.test(F[k][l])), `${k} ${l}`);
  }
  for (let l = 0; l < 4; l++) for (const k of ['wishc', 'wishx', 'wishfrom', 'happy']) assert.equal(/[{}]/.test(fw(l, k, { y: 2027 })), false, `${k} ${l}`);
});
console.log(`${n} checks, ALL PASS`);
