// What the character answers when it is asked by voice: every question of the app finds its answer, in all four languages,
// from the person's own record, and every line of the voice chat is recorded in the character's own voice.
// Needs no database and no browser. Run: node test/talkvoice.test.mjs
import fs from 'node:fs';
import { answerStaff, answerOwner, langOf, knows, clear } from '../app/js/palvoice.js';
import { TALK } from '../app/js/talk-words.js';
import { sayText, numberWords, NUM, NUMW, FRAGS, KEYS, cut } from '../app/js/say-words.js';
import { TIPS } from '../app/js/coach-words.js';
import { mark, parts } from '../app/js/voice.js';
import { tr, W } from '../app/js/lang.js';

let n = 0, bad = 0; const ok = (t, a, b = true) => { n++; const same = JSON.stringify(a) === JSON.stringify(b); if (!same) bad++; console.log(same ? 'ok  ' : 'FAIL', t, ...(same ? [] : ['\n   got ', JSON.stringify(a), '\n   want', JSON.stringify(b)])); };

/* ---- the lines of the voice chat ---- */
const A = []; for (const [k, L] of Object.entries(TALK.both)) L.forEach((x, i) => A.push([`both ${k} ${i}`, x])); for (const kind of ['girl', 'boy']) for (const [k, L] of Object.entries(TALK[kind])) L.forEach((x, i) => A.push([`${kind} ${k} ${i}`, x]));
const LET = [null, /[\u0900-\u097f]/, /[\u0c80-\u0cff]/, /[\u0c00-\u0c7f]/];
ok(`every voice chat line has four languages (${A.length})`, A.filter(([, x]) => x.length !== 5 || x.slice(1).some((w, i) => !w || (LET[i] && !LET[i].test(w)))).map(x => x[0]), []);
ok('none is long', A.filter(([, x]) => x.slice(1).some(w => w.length > 80)).map(x => x[0]), []);
ok('none has a number or an amount', A.filter(([, x]) => x.slice(1).some(w => /₹|%|\d/.test(w))).map(x => x[0]), []);
ok('no line is there twice', A.map(([, x]) => x[1]).filter((w, i, L) => L.indexOf(w) !== i), []);
const miss = [], both = Object.values(TALK.both).flat(); for (const kind of ['girl', 'boy']) for (let l = 0; l < 4; l++) for (const x of [...both, ...Object.values(TALK[kind]).flat()]) for (const p of parts(x[l + 1], l, kind)) if (!fs.existsSync(new URL(`../app/voice/${mark(`${kind}|${l}|${p.text}`)}.mp3`, import.meta.url))) miss.push([kind, l, p.text]);
ok('every line is recorded in both voices, in all four languages', miss, []);
ok('the words of the screens are all recorded too', Object.entries(TIPS).flatMap(([k, L]) => L.flatMap((x, i) => [0, 1, 2, 3].filter(l => !fs.existsSync(new URL(`../app/voice/${mark(`girl|${l}|${x[l + 1]}`)}.mp3`, import.meta.url))).map(l => [k, i, l]))), []);

/* ---- the staff app: a person's record ---- */
const feed = {
  week: [{ rank: 3, of: 12, avg: 71.5, wins: 0, gap: 4.5, prize: 500, group: ['Packers', 'Morning'], parts: [['Right bin', 1, 2]], shifts: 4 }],
  target: { by: 'week', list: [['orders', 120, 'sum'], ['Right bin', 2, 'most']] },
  days: { '2026-12-28': ['P', 80], '2026-12-29': ['A'], '2026-12-30': ['P'] },
  shift: 'Morning', time: ['07:00', '15:00'], ipp: 60, whole: { '2026-12-29': [64, 210, 1200] },
  warnings: [{ id: 'w1', type: 'late', date: '2026-12-10' }],
  stars: { d: { top: [['Asha', 92.4], ['Ravi', 80.1, 1], ['Kiran', 70.0]] } },
  rules: { payDay: 7, minScore: 65, weekShifts: 5 }, store: 'BTM Store', off: 3,
};
const staffAns = (q, l = 0, kind = 'girl') => answerStaff({ feed, name: 'Ravi', group: 'Packers', today: '2026-12-30', kind }, q, l);
const staff = (q, l = 0, kind = 'girl') => staffAns(q, l, kind).t;
const one = (q, l = 0) => staff(q, l);
const has = (q, w) => { const a = one(q); return [q, typeof a === 'string' && a.includes(w), a]; };

const g = one('hello'), greets = Object.values(TIPS).flat().some(x => x.slice(1).includes(g.replace(/^Hey Ravi! /, '')));
ok('a greeting is a line the character has recorded, with the name of the person in front', [greets, /^Hey Ravi! /.test(g)], [true, true]);
ok('who am i says the name of the person and speaks it with the name recording', [staffAns('who am i').t, staffAns('who am i').s.startsWith('Hey Ravi! ')], ['You are Ravi.', true]);
ok('a name the person says is taken: "my name is Suresh"', [staffAns('my name is Suresh').t, staffAns('my name is Suresh').s.startsWith('Hey Suresh! ')], ['Hello Suresh!', true]);
ok('a word that is not a name is not taken for one', /did not get/i.test(staff('I am fine')), true);
ok('a question of two words is enough for the always-listening mode', ['my pay', 'my ipp', 'my shift', 'mera score', 'attendance'].map(q => clear(q)), [true, true, true, true, true]);
ok('talk near the phone is not a question, a hello is', ['hi', 'ok', 'bye', 'hmm', 'the box', 'hello', 'good morning'].map(q => clear(q)), [false, false, false, false, false, true, true]);
ok('who are you says the name of the character', [/Chinni/.test(staff('who are you', 0, 'girl')), /Rocky/.test(staff('who are you', 0, 'boy'))], [true, true]);
ok('how are you, thanks and a joke', [/fine/i.test(one('how are you')), /Anytime/.test(one('thank you')), TALK.both.joke.map(x => x[1]).includes(one('tell me a joke'))], [true, true, true]);
ok('a joke is not the same one twice in a row', new Set([0, 1, 2, 3, 4, 5, 6].map(() => one('joke'))).size > 1, true);
ok('my score, rank and average', /Rank 3 of 12/.test(one('my score')) && /71\.5/.test(one('my score')), true);
ok('my target this week', has('what is my target', 'orders 120')[1], true);
ok('my shift today', /Morning/.test(one('what is my shift')) && /07:00/.test(one('what is my shift')), true);
ok('attendance this week', /2 present/.test(one('attendance')) && /1 absent/.test(one('attendance')), true);
ok('my packing speed against the target', /64/.test(one('my speed')) && /60/.test(one('my speed')), true);
ok('yesterday orders', /210 orders/.test(one('how many orders yesterday')), true);
ok('pay day', /7/.test(one('when is pay day')), true);
ok('warnings', /1 of 3 warnings/.test(one('any warnings')), true);
ok('the star list', /1\. Asha/.test(one('top 3')) && /2\. Ravi/.test(one('stars')), true);
ok('help says what it can answer', /score/.test(one('what can you tell me')) && /joke/.test(one('help')), true);
ok('what to do today, from the record', [/warnings?/i.test(one('what should i do')), /warnings?/i.test(one('advice'))], [true, true]);
ok('motivation is a line, not a number', one('motivate me').length > 10 && !/\d/.test(one('motivate me')), true);
ok('a question it does not know says what it can answer', /did not get/i.test(one('xyzzy plugh')), true);
ok('the same questions in Hindi, Kannada and Telugu', [/रैंक 3/.test(staff('मेरा स्कोर', 1)), /ರ್ಯಾಂಕ್|ಸ್ಥಾನ/.test(staff('ನನ್ನ ಸ್ಕೋರ್', 2)), /ర్యాంక్/.test(staff('నా స్కోర్', 3))], [true, true, true]);
ok('a word heard one letter wrong still finds its question', ['what is my scor', 'my salery', 'my targat', 'meri shift'].map(q => knows(q)), [true, true, true, true]);
ok('noise is not a question: only a strong match is answered when it listens by itself', ['the weather is very pleasant today', 'nice', 'hello there', 'what is my score', 'tell me a joke'].map(q => clear(q)), [false, false, true, true, true]);
ok('the language of the words is known from their letters', ['how are you', 'कैसे हो', 'ಹೇಗಿದ್ದೀಯ', 'ఎలా ఉన్నావ్'].map(langOf), [-1, 1, 2, 3]);
ok('no answer is empty', ['score', 'target', 'shift', 'attendance', 'speed', 'orders', 'warnings', 'top', 'pay', 'joke', 'advice', 'motivate', 'help', 'xyz'].map(q => one(q)).filter(x => !x || x.length < 5), []);
ok('a week with no counted shift still answers', answerStaff({ feed: { week: [{}] }, today: '2026-12-30', kind: 'girl' }, 'my score', 0).t.length > 5, true);

/* ---- the same answers in the character's own recorded voice ---- */
// Every word the voice chat says aloud must be a recording of the character (both of them, in all four languages):
// the words of the numbers, and the pieces of the sentences.
ok('the number words are 0 to 99 in four languages', [0, 1, 2, 3].map(l => [NUM[l].length, NUM[l][0].length > 1, NUM[l][99].length > 1]), [[100, true, true], [100, true, true], [100, true, true], [100, true, true]]);
ok('a number is said in its words', [numberWords(64, 0), numberWords(210, 0), numberWords(71.5, 0), numberWords(0, 0), numberWords(1240, 0)], [['sixty-four'], ['two', 'hundred', 'ten'], ['seventy-one', 'point', 'five'], ['zero'], ['one', 'thousand', 'two', 'hundred', 'forty']]);
ok('a number too big for the recorded words is left to the phone voice', [numberWords(120000, 0), numberWords(99999, 0) != null], [null, true]);
ok('the pieces of a sentence are cut at its slots', cut('Your rank is {r} out of {n}.'), ['Your rank is', 'out of', '']);
ok('every piece of every answer template is recorded', [0, 1, 2, 3].flatMap(l => FRAGS[l].filter(w => ['girl', 'boy'].some(k => !fs.existsSync(new URL(`../app/voice/${mark(`${k}|${l}|${w}`)}.mp3`, import.meta.url))))), []);
ok('every number word is recorded', [0, 1, 2, 3].flatMap(l => [...NUM[l], ...NUMW[l]].filter(w => ['girl', 'boy'].some(k => !fs.existsSync(new URL(`../app/voice/${mark(`${k}|${l}|${w}`)}.mp3`, import.meta.url))))), []);
ok('the templates the voice chat speaks are the ones it names', KEYS.filter(k => !W[k] || W[k].length !== 4), []);
const asked = ['my score', 'what is my target', 'my shift', 'attendance', 'my speed', 'yesterday orders', 'when is pay day', 'any warnings', 'top 3', 'what should i do', 'xyzzy', 'my weekly off'];
const spoken = [0, 1, 2, 3].flatMap(l => ['girl', 'boy'].flatMap(k => asked.map(q => ({ ...staffAns(q, l, k), l, k }))));
ok('every answer has words to say', spoken.filter(a => !a || !a.t || (a.s !== null && !a.s)).length, 0);
const unheard = spoken.flatMap(a => (a.s ? parts(a.s, a.l, a.k) : []).filter(p => !fs.existsSync(new URL(`../app/voice/${mark(`${a.k}|${a.l}|${p.text}`)}.mp3`, import.meta.url))).map(p => [a.k, a.l, p.text]));
ok('every spoken answer is made only of recordings, in its language and voice', unheard, []);
const pieces = [0, 1, 2, 3].map(l => sayText('tk_speed', l, { n: 64, t: 60 }).split('\u0001').length);
ok('an answer is a few pieces, not a whole phone voice', pieces.every(n => n > 2), true);

/* ---- the owner: the stores and their days ---- */
const D = { stores: [{ id: 's1', name: 'BTM Store' }, { id: 's2', name: 'Jayanagar Store' }], days: [], staff: [{ id: 'p1', name: 'Asha', storeId: 's1', active: true, team: 'packer' }, { id: 'p2', name: 'Ravi', storeId: 's2', active: true, team: 'packer' }], warnings: [{ id: 'w1', staffId: 'p1', cleared: false }] };
const stores = [{ id: 's1', name: 'BTM Store' }, { id: 's2', name: 'Jayanagar Store' }];
const ownerAns = (q, l = 0) => answerOwner({ D, stores, today: '2026-12-30', open: () => 2, kind: 'girl' }, q, l);
const owner = (q, l = 0) => ownerAns(q, l).t;
ok('the owner is greeted and thanked in the same voice', Object.values(TIPS).flat().some(x => x.slice(1).includes(owner('hello'))) && /Anytime/.test(owner('thanks')), true);
ok('how many stores and how many people', [/You have 2 stores/.test(owner('how many stores')), /2 people/.test(owner('how many staff'))], [true, true]);
ok('warnings of the owner stores', /warning is open in your stores/.test(owner('any warnings')), true);
ok('what needs the owner today', /2 things need you/.test(owner('what to fix')), true);
ok('yesterday orders with no report yet says so', /No orders for yesterday/.test(owner('yesterday orders')), true);
ok('the owner help names the questions', /IPP/.test(owner('help')) && /warnings/.test(owner('what can you tell me')), true);
ok('a question the owner voice does not know says what it can answer', /did not get/i.test(owner('xyzzy plugh')), true);

console.log(`\n${n} checks, ${bad ? bad + ' FAILED' : 'ALL PASS'}`); process.exit(bad ? 1 : 0);
