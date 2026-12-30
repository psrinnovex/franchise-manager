// The words of the staff app: every key has all four languages, none is empty, and every {placeholder} is in each of them.
// The same for the words of the character (fest-words.js). Run: node test/i18n.test.mjs
import { W } from '../app/js/lang.js'; import { allWords } from '../app/js/fest-words.js';
let n = 0, fails = 0; const ok = (name, cond, list = []) => { n++; if (!cond) fails++; console.log(cond ? 'ok  ' : 'FAIL', name, cond ? '' : JSON.stringify(list).slice(0, 700)); };
const holes = s => [...String(s).matchAll(/\{(\w+)\}/g)].map(x => x[1]).sort().join(',');
const missing = [], empty = [], split = [];
for (const [k, v] of Object.entries(W)) {
  if (k.startsWith('d_')) continue;   // the English names of the report's own measures, shown to the owner only
  if (!Array.isArray(v) || v.length !== 4) { missing.push(k); continue; }
  if (v.some(x => typeof x !== 'string' || !x.trim())) { empty.push(k); continue; }
  const h = holes(v[0]); if (v.some(x => holes(x) !== h)) split.push([k, v.map(holes)]);
}
ok(`all ${Object.keys(W).length} words of lang.js have four languages`, !missing.length, missing);
ok('none of them is empty', !empty.length, empty);
ok('every {placeholder} is in each language', !split.length, split);
// fest-words.js holds rows of [the move, English, Hindi, Kannada, Telugu], and plain lists of the four languages.
const bad = [];
const walk = (o, path) => {
  if (Array.isArray(o)) {
    if (o.length && o.every(x => Array.isArray(x))) { o.forEach((x, i) => walk(x, `${path}[${i}]`)); return; }
    if (o.length === 4 && o.every(x => typeof x === 'string')) { if (o.some(x => !x.trim())) bad.push(path); return; }
    if (o.length === 5 && typeof o[0] === 'string' && o.slice(1).every(x => typeof x === 'string')) { if (o.slice(1).some(x => !x.trim())) bad.push(path); return; }
    bad.push(path); return;
  }
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) walk(v, `${path}.${k}`);
};
for (const [name, T] of Object.entries(allWords)) walk(T, name);
ok('the words of the character have four languages too', !bad.length, bad);
console.log(`${n} checks, ${fails ? 'FAILED' : 'ALL PASS'}`); process.exit(fails ? 1 : 0);
