// The words of the owner view app (look-words.js) and how speak.js puts them together: every line in three languages, the same numbers in each, and names, amounts and codes untouched.
// Needs no database and no browser. Run: node test/speak.test.mjs
let n = 0, bad = 0; const ok = (t, a, b = true) => { n++; if (JSON.stringify(a) === JSON.stringify(b)) return console.log('ok', t); bad++; console.log('FAIL', t, '\n   got ', JSON.stringify(a), '\n   want', JSON.stringify(b)); };
// Just enough of a page for speak.js to load.
const el = () => ({ style: {}, dataset: {}, classList: { add() {}, remove() {}, toggle() {} }, querySelectorAll: () => [], querySelector: () => null, closest: () => null, addEventListener() {}, append() {}, setAttribute() {}, getAttribute: () => null, childNodes: [], nodeType: 1 }), none = class { observe() {} takeRecords() { return []; } disconnect() {} };
Object.assign(globalThis, { document: { ...el(), documentElement: el(), body: el(), createElement: el }, window: globalThis, MutationObserver: none, ResizeObserver: none, IntersectionObserver: none, addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }), localStorage: { getItem: () => null, setItem() {} }, sessionStorage: { getItem: () => null, setItem() {} } });
const { WORDS } = await import('../app/js/look-words.js'), S = await import('../app/js/speak.js'), LANG = ['Hindi', 'Kannada', 'Telugu'], LETTERS = [/\p{Script=Devanagari}/u, /\p{Script=Kannada}/u, /\p{Script=Telugu}/u];

// ---- the list of words
const forms = en => en.split('|'), marks = s => [...s].filter(c => '#@*^~'.includes(c)).length, boxes = s => (s.match(/\[/g) || []).length, bads = (t, f) => ok(t, WORDS.filter(f).map(w => w[0]).slice(0, 5), []);
ok('more than a thousand lines', WORDS.length > 1000); bads('every line has English and three languages', w => w.length !== 4 || w.some(x => typeof x !== 'string' || !x.trim()));
bads('two forms of a line have the same marks, or the words have none', w => new Set(forms(w[0]).map(marks)).size > 1 && w.slice(1).some(marks));
bads('every number, date and name of a line is in all three', w => { const k = marks(forms(w[0])[0]); return w.slice(1).some(x => { const at = [...x.matchAll(/\$(\d)/g)].map(m => Number(m[1])); return at.length ? marks(x) || new Set(at).size !== k || Math.max(...at) !== k : marks(x) !== k; }); });
bads('the bold parts are in all three', w => w.slice(1).some(x => boxes(x) !== boxes(forms(w[0])[0]) || (x.match(/\]/g) || []).length !== boxes(x)));
bads('no letters of a wrong language', w => w.slice(1).some((x, i) => LETTERS.some((r, j) => j !== i && r.test(x)))); bads('no line is only English again, apart from Excel and WhatsApp', w => /[a-z]{4}/.test(w[0].replace(/[~*^#@]|Excel|WhatsApp/g, '')) && w.slice(1).some((x, i) => !LETTERS[i].test(x) && /[a-z]{4}/.test(x)));
{ const had = new Set(), two = []; for (const w of WORDS) for (const e of forms(w[0])) { if (had.has(e)) two.push(e); had.add(e); } ok('no English line twice', two, []); }

// ---- English, until the words are there
S.speak(1, []); ok('English while the words are on their way', [S.haveWords(), S.langNow(), S.say('Salary')], [false, 0, 'Salary']); ok('they come', [await S.words(), S.haveWords()], [true, true]);
const NAMES = new Set(['BLR-TEST', 'Ravi Kumar', 'Ravi', 'K. Ravi', 'Asha', 'Sale Kumar']), all = t => [1, 2, 3].map(l => { S.speak(l, NAMES); return S.say(t); }), each = (t, x, f) => { const r = all(x); ok(t, r.map((y, i) => f(y, i) || y), [true, true, true]); };

// ---- numbers, dates and names
each('an amount stays to the rupee', 'About ₹4,83,678 a month', (y, i) => y.includes('₹4,83,678') && LETTERS[i].test(y)); ok('only an amount or a code', all('₹4,83,678')[0] + all('FR_1203')[1] + all('BLR-TEST')[2], '₹4,83,678FR_1203BLR-TEST');
ok('a date in words', all('6 Feb 2027').map(x => /^6 \S+ 2027$/.test(x) && !/Feb/.test(x)), [true, true, true]); ok('January is not the word for people', [all('6 Jan')[1], all('6 Jan')[2]], ['6 ಜನವರಿ', '6 జనవరి']);
ok('a name in a sentence stays, and the next sentence is its own', all('Asha added K. Ravi. BLR-TEST.').map(x => /Asha/.test(x) && /K\. Ravi/.test(x) && /BLR-TEST[.।]$/.test(x) && !/added/.test(x)), [true, true, true]);
ok('a person called like a word of the app keeps the name', all('Sale Kumar'), ['Sale Kumar', 'Sale Kumar', 'Sale Kumar']); ok('one person, not one people', [all('Sent to 1 person')[0], all('Sent to 1 person')[2]], ['1 व्यक्ति को भेजा', '1 వ్యక్తికి పంపారు']);
ok('days of the week by their letters, nothing in English', [0, 1, 2, 3].map(l => { S.speak(l, NAMES); return S.dayLetter(new Date(2026, 11, 28)).length > 0; }), [false, true, true, true]);

// ---- what is not known stays, and is noted
S.speak(1, NAMES); S.missed.clear(); ok('unknown words stay as they are', S.say('Purple elephant'), 'Purple elephant'); ok('and are noted', [...S.missed.keys()], ['Purple elephant']); S.speak(0, NAMES); ok('back to English', S.say('Salary'), 'Salary');
console.log(`\n${n} checks, ${bad} failed`); process.exit(bad ? 1 : 0);
