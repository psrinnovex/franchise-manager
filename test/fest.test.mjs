// The New Year gift: every line in four languages with the same gaps in it, a movement for every answer, and the sound rules.
// Needs no database and no browser. Run: node test/fest.test.mjs
let n = 0, bad = 0; const ok = (t, a, b = true) => { n++; if (JSON.stringify(a) === JSON.stringify(b)) return console.log('ok', t); bad++; console.log('FAIL', t, '\n   got ', JSON.stringify(a), '\n   want', JSON.stringify(b)); };
import fs from 'node:fs';
const { allWords, fw, answer } = await import('../app/js/fest-words.js'), { MOVES, PALS } = await import('../app/js/buddy.js'), S = await import('../app/js/chime.js'), { isFest, festOn } = await import('../app/js/fest.js');
const LET = [null, /\p{Script=Devanagari}/u, /\p{Script=Kannada}/u, /\p{Script=Telugu}/u], gaps = s => [...s.matchAll(/\{(\w)\}/g)].map(m => m[1]).sort().join(''), { F, T, MORE } = allWords;
const lines = [...Object.entries(F), ...['girl', 'boy'].flatMap(k => [...T[k].map((x, i) => [`${k} tap ${i}`, x.slice(1)]), ...Object.entries(MORE[k]).map(([h, x]) => [`${k} ${h}`, x.slice(1)])])], wrong = f => lines.filter(([, w]) => f(w)).map(x => x[0]);
ok('every line has four languages', wrong(w => w.length !== 4 || w.some(x => typeof x !== 'string' || !x.trim())), []);
ok('the same gaps in each language', wrong(w => new Set(w.map(gaps)).size !== 1), []);
ok('the right letters, and none of another language', wrong(w => w.slice(1).some((x, i) => !LET[i + 1].test(x) || LET.some((r, j) => r && j !== i + 1 && r.test(x)))), []);
ok('no gap is left open', [0, 1, 2, 3].flatMap(l => Object.keys(F).map(k => fw(l, k, { n: 'Asha', y: 2027, p: 'x', d: 2, h: 3, m: 4 }))).filter(x => /[{}]/.test(x)), []);
ok('every answer has a movement', ['girl', 'boy'].flatMap(k => [...T[k], ...Object.values(MORE[k])]).filter(x => !MOVES[x[0]]).map(x => x[0]), []);
ok('seven taps, seven different answers', ['girl', 'boy'].map(k => new Set([...Array(7).keys()].map(i => answer(0, k, 'tap', i, { n: 'A' })[1])).size), [7, 7]);
ok('the two of them say different things', T.girl.filter(x => T.boy.some(y => y[1] === x[1])).length, 0); ok('two characters', Object.keys(PALS), ['girl', 'boy']);
// ---- which message is a gift, and how long it is shown
const N = { id: 'fest-1', fest: { k: 'ny', y: 2027, until: '2027-01-05', rows: [{ w: 'd31', a: 500 }] } };
ok('a gift is a gift', [isFest(N), isFest({ id: 'x' }), isFest({ fest: { k: 'ny' } }), isFest(null)], [true, false, false, false]); ok('shown until its last day', ['2026-12-29', '2027-01-05', '2027-01-06'].map(d => festOn(N, d)), [true, true, false]);
// ---- the bonuses of Zepto: as on its posters
const Z = await import('../app/js/fest-zepto.js'), now = (t, L = [{ w: 'nt' }]) => { const x = Z.nightNow(L, Date.parse(`${t}+05:30`)); return x && fw(0, x[0], x[1]); };
ok('the amounts', Object.fromEntries(Z.KINDS.flatMap(k => Z.ZNY[k].rows.map(r => [r.w, r.a]))), { nt: 200, s3: 300, s5: 700 }); ok('10 cities and 15', Z.KINDS.map(k => new Set(Z.ZNY[k].cities).size), [10, 15]); ok('both in Bengaluru, one in Mumbai, none in Mysuru, and no city counts', ['Bengaluru', 'Bangalore ', 'Mumbai', 'Mysuru', ''].map(c => Z.KINDS.filter(k => Z.inCity(k, c)).length), [2, 2, 1, 0, 2]);
ok('every line of them has words', Z.KINDS.flatMap(k => [k, ...Z.ZNY[k].say, ...Z.ZNY[k].rows.flatMap(r => [r.w, `s${r.w}`])]).filter(k => !F[k]), []); ok('and the numbers of a line are the same in all languages', wrong(w => new Set(w.map(x => (x.match(/\d+/g) || []).sort().join())).size !== 1), []);
ok('the clock', ['2026-12-29T17:30', '2026-12-29T21:00', '2026-12-30T20:30', '2026-12-31T20:00', '2026-12-31T20:01', '2026-12-31T21:00', '2027-01-01T03:59', '2027-01-01T04:00'].map(t => now(t)), ['Starts in 2 days 4 hours', 'Starts in 48 hours', 'Starts in 25 hours', 'Starts in 1 hour', 'Starts in 59 minutes', 'It is on now, until 4 AM!', 'It is on now, until 4 AM!', 'Night bonus: paid from 8 to 12 January']);
ok('no clock for a bonus of the owner alone, nor a pay day of the night for slots alone', [now('2026-12-30T10:00', [{ w: 'd31' }]), now('2027-01-02T10:00', [{ w: 's3' }])], [null, null]);
// ---- a message that somebody made by hand
const M = (rows, y = 2027) => ({ id: 'x', fest: { k: 'ny', y, until: '2027-01-12', rows } });
ok('only known rows and a real year make a gift', [M([{ w: 'nt', a: 200 }]), M([{ w: '', t: '<b>x</b>', a: 5 }]), M([{ w: '<img src=x>', a: 5 }]), M([{ w: 'nt', a: '5' }]), M([null]), M([{ w: 'all', a: 5 }], '<b>'), M('x'), {}, null].map(isFest), [true, true, false, false, false, false, false, false, false]);
// ---- the voice
const { beats, callName } = await import('../app/js/voice.js'), shut = x => beats(x).list.filter(b => b.s[0] === 0).length;
ok('people are called by their own name', ['Putha Sri Hari Reddy', 'S NAVEEN RAO', 'NAVEEN KUMAR R', 'KUNCHALA VARA PRASAD', 'SUSHIL KUMAR SINGH', 'Katika Bibi Fathima', 'Shaik Irfan', 'Ravi Kumar', 'Asha', ' ', undefined].map(callName), ['Sri', 'Naveen', 'Naveen', 'Vara', 'Sushil', 'Fathima', 'Irfan', 'Ravi', 'Asha', '', '']);
ok('the lips close for m, b and p, in every script', ['mama', 'papa', 'मामा', 'మామ', 'ಮಾಮಾ', 'lala', 'लाला'].map(shut), [2, 2, 2, 2, 2, 0, 0]); ok('every line gives the mouth something to do', lines.flatMap(([k, w]) => w.map((x, l) => [k, l, beats(x)])).filter(([, , q]) => q.list.length < 2 || !q.list.some(b => b.s[0] > 0.25) || !q.list.every(b => b.len > 0)).map(x => x.slice(0, 2)), []);
// ---- the recordings
const { parts, mark, curve } = await import('../app/js/voice.js'), { NAMES } = await import('../app/js/names.js'), L2 = (await import('../tools/lines.mjs')).lines(), V = u => new URL(`../app/${u}`, import.meta.url), size = u => { try { return fs.statSync(V(u)).size; } catch { return 0; } };
ok(`every line is recorded, in every language (${L2.length})`, L2.filter(x => size(`voice/${x.id}.mp3`) < 1500).map(x => x.text), []); ok(`and every name, by both (${NAMES.size})`, [...NAMES].filter(x => size(`voice/n/girl-${x}.mp3`) < 1500 || size(`voice/n/boy-${x}.mp3`) < 1500), []); ok('and a hey without a name', [size('voice/hey-girl.mp3') > 1000, size('voice/hey-boy.mp3') > 1000], [true, true]);
ok('nothing is left over', [fs.readdirSync(V('voice')).filter(f => /mp3$/.test(f) && !/^hey-/.test(f) && !L2.some(x => `${x.id}.mp3` === f)), fs.readdirSync(V('voice/n')).filter(f => !NAMES.has(f.replace(/^(girl|boy)-|\.mp3$/g, '')))], [[], []]);
ok('the name is a recording of its own', parts('Hey Sri! This is for you!', 0, 'boy').map(x => [x.text, x.urls]), [['Hey Sri!', ['voice/n/boy-sri.mp3', 'voice/hey-boy.mp3']], ['This is for you!', [`voice/${mark('boy|0|This is for you!')}.mp3`]]]); ok('a name that nobody recorded is not asked for', parts('Hey Xyzzy!', 0, 'girl')[0].urls, ['voice/hey-girl.mp3']);
ok('a line with a name begins with it, in every language', lines.flatMap(([k, w]) => w.map((x, l) => [k, l, x])).filter(([k, , x]) => k !== 'fromm' && /\{n\}/.test(x) && !/^(Hey|अरे|ಹೇ|హేయ్) \{n\}!/.test(x)).map(x => x[2]), []);
{ const r = 8000, d = Float32Array.from({ length: r }, (_, i) => (i < r / 2 ? Math.sin(i) * 0.5 : 0)), c = curve(d, r); ok('the mouth follows how loud it is', [c.open[5] > 0.9, c.open[35], c.heard[19] > 0.95], [true, 0, true]); }
// ---- the sound
const at = (h, m = 0) => S.quietNow(true, new Date(2026, 11, 29, h, m)); ok('quiet from 10 at night to 7', [at(21, 59), at(22), at(3), at(6, 59), at(7)], [false, true, true, true, false]); ok('only for who wants it', S.quietNow(false, new Date(2026, 11, 29, 23)), false);
ok('without a screen nothing rings, so the phone does', [S.canRing(), S.ring('a')], [false, false]);
// ---- the helper in the background
const sw = fs.readFileSync(new URL('../online/web/sw.js', import.meta.url), 'utf8'), W = eval(sw.match(/const FEST = (\[\[.*?\]\]);/)[1]); ok('the alert is in four languages', W.map((w, i) => w.length === 4 && (!i || w.every(x => LET[i].test(x)))), [true, true, true, true]); ok('no amount in the alert', /₹|\d{3}/.test(JSON.stringify(W)), false);
for (const [f, most] of [['fest-push.webp', 6e4], ['gift.webp', 6e4], ['store-tone.mp3', 6e4], ['ny27-night.webp', 12e4], ['ny27-slot.webp', 12e4]]) ok(`${f} is there and small`, fs.statSync(new URL(`../app/art/${f}`, import.meta.url)).size < most);
console.log(bad ? `\n${bad} of ${n} FAILED` : `\n${n} checks, ALL PASS`); process.exit(bad ? 1 : 0);
