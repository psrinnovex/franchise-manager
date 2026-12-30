// fest.css is loaded last on every page (app/index.html). A rule of its own that is also a class of the app then
// changes that part of the app: .st took the "Saved" mark out of its line (compare.css) and .fbar broke the filter
// bars of Staff, Money, Logs, Leave, Team and Desk (kit.css). A name of a rule of its own in fest.css must be its own.
import assert from 'node:assert/strict'; import fs from 'node:fs';
let n = 0; const t = (name, f) => { f(); n++; console.log('ok  ', name); };
const read = f => fs.readFileSync(new URL(`../app/css/${f}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const APP = ['app.css', 'kit.css', 'me.css', 'look.css', 'compare.css', 'buddy.css'];
const names = t => new Set([...t.matchAll(/([^{}]+)\{/g)].flatMap(m => [...m[1].matchAll(/\.([A-Za-z_][\w-]*)/g)].map(x => x[1])));
const bare = t => new Set([...t.matchAll(/([^{}]+)\{/g)].flatMap(m => m[1].split(',')).map(s => s.trim()).filter(s => /^\.[A-Za-z_][\w-]*$/.test(s)).map(s => s.slice(1)));
const fest = read('fest.css'), app = APP.map(read).join('\n');
const HB = ['hb'];   // the one name both sheets mean: the hero of the first screen, which fest.css dresses for the season

t('no rule of its own in fest.css has a name of the app', () => {
  const shared = [...bare(fest)].filter(c => names(app).has(c) && !HB.includes(c)).sort();
  assert.deepEqual(shared, []);
});
t('the two that leaked are not in fest.css, and still are where the app uses them', () => {
  const f = names(fest); assert.equal(f.has('st'), false); assert.equal(f.has('fbar'), false);
  assert.ok(names(read('compare.css')).has('st'), 'the Saved mark lost its rule');
  assert.ok(names(read('kit.css')).has('fbar'), 'the filter bar lost its rule');
});
t('the festive pieces still have their rules', () => {
  const f = names(fest); for (const c of ['fst', 'ftop']) assert.ok(f.has(c), c);
  const src = fs.readFileSync(new URL('../app/js/show.js', import.meta.url), 'utf8');
  assert.ok(src.includes('i.className = `fst ${cls}`'), 'show.js does not use fst');
  assert.ok(fs.readFileSync(new URL('../app/js/fest.js', import.meta.url), 'utf8').includes('class="ftop"'), 'fest.js does not use ftop');
});
console.log(`${n} checks, ALL PASS`);
