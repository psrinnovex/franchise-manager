// A shift incharge on our payroll keeps the attendance bonus when absent. Nobody else does. All names are made up.
import * as C from '../app/js/core.js'; import { lettersFields, letterHTML, letterDocx } from '../app/js/letter.js'; import { unzipSync, strFromU8 } from '../app/vendor/fflate.js'; import { profit } from '../app/js/books.js'; import { present } from './present.mjs';
let n = 0, bad = 0; const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b), ok = (t, a, b = true) => { n++; if (eq(a, b)) return console.log('ok', t); bad++; console.log('FAIL', t, '\n   got ', JSON.stringify(a), '\n   want', JSON.stringify(b)); };
const cfg = C.mergeCfg({ ptOn: false, divisor: 'month' }), st = { id: 's1', name: 'Test Store', active: true, since: '2026-12-25', payFrom: '2026-11-21', shifts: C.DEFAULT_SHIFTS }, F = '2026-11-21', T = '2026-12-20';
const P = (id, name, team, x = {}) => ({ id, name, team, shift: '', storeId: 's1', active: true, joined: '2026-01-01', ...x });
const D = (marks = {}, x = {}) => { const by = {}; for (const [id, M] of Object.entries(marks)) for (const [d, a] of Object.entries(M)) (by[d] ||= {})[id] = { a, z: a === 'O' ? 'WO' : a, p: a === 'P' ? 1 : a === 'H' ? 0.5 : 0 }; return { stores: [st], staff: [P('i', 'Irfan T', 'si', { roll: '' }), P('a', 'Asha Rao', 'packer'), P('u', 'Uma K', 'putaway'), P('m', 'Mohan R', 'other', { job: 'Store Manager', roll: '' }), P('h', 'Hema S', 'house')], days: Object.entries(by).map(([d, att]) => ({ id: `s1_${d}`, storeId: 's1', date: d, att })), pay: Object.fromEntries('iaumh'.split('').map(k => [k, { amount: 25000 }])), money: {}, costs: [], payouts: [], advances: [], warnings: [], licences: [], tasks: [], closed: {}, letters: {}, replies: [], wages: {}, final: {}, wins: {}, rosters: {}, bills: {}, invoices: {}, biz: {}, ids: {}, notices: [], tickets: [], cfg, ...x }; };
const run = (from, to, a) => Object.fromEntries(C.datesIn({ from, to }).map(d => [d, a])), row = (d, id = 'i', m = '2026-12') => C.payrollRow(d, C.staffOf(d, id), m, null, null), adds = r => C.sum(C.slipLines(r).map(l => l[1])) === r.net, said = r => C.slipLines(r).some(l => /not earned/.test(l[0])), full = (id, x = {}) => ({ [id]: { ...run(F, T, 'P'), ...x } });
const away = { '2026-12-01': 'A' };

ok('present every day: the whole salary', row(D(full('i'))).net, 25000);
{ const r = row(D(full('i', away))); ok('one absence takes one day of base pay, not the bonus', [r.net, r.cut, r.att, r.attLost, said(r), adds(r)], [24200, 800, 1000, 0, false, true]); }
{ const r = row(D(full('i', { ...run('2026-12-01', '2026-12-10', 'A') }))); ok('ten absences: ten days, and the bonus stays', [r.net, r.att, r.attLost, adds(r)], [25000 - 8000, 1000, 0, true]); }
for (const [id, w] of [['a', 'packer'], ['u', 'putaway'], ['m', 'store manager of another team']]) { const r = row(D(full(id, away)), id); ok(`${w}: the bonus is lost, as before`, [r.net, r.attLost, said(r), adds(r)], [23200, 1000, true, true]); }
ok('housekeeping has no such bonus, as before', row(D(full('h', away)), 'h').attLost, 0);
ok('not asked yet who pays: counts as ours, so the bonus stays', (d => { delete d.staff[0].roll; return row(d).net; })(D(full('i', away))), 24200);
{ const d = D(full('i', away), { pay: { i: { amount: 25000, att: 3000 } } }), r = row(d); ok('an own bonus typed for the person stays too', [r.att, r.attLost, r.net, adds(r)], [3000, 0, 25000 - 733, true]); }
{ const d = D(full('i', { '2026-12-01': 'L', '2026-12-02': 'L' })), r = row(d); ok('leave beyond the paid ones takes only the day', [r.at.L, r.at.U, r.attLost, r.net], [1, 1, 0, 24200]); }
{ const r = row(D(full('i', { '2026-12-01': 'H' }))); ok('half a day', [r.attLost, r.net], [0, 24600]); }

// Days without a mark, and a month without work.
{ const r = row(D({ i: { ...run(F, '2026-11-27', 'P'), ...run('2026-12-14', T, 'A') } })); ok('7 worked, 7 absent, 16 not marked: 7 days and the bonus', [r.at.P, r.at.A, r.unmarked, r.un, r.unAtt, r.net, adds(r)], [7, 7, 16, 12800, 0, 6600, true]); }
ok('nothing marked at all: nothing', row(D()).net, 0);
{ const r = row(D({ i: run(F, T, 'A') })); ok('absent the whole month: nothing, and the slip says so', [r.net, r.attLost, adds(r)], [0, 1000, true]); }

// Part of a month, Zepto's payroll, day pay, a raise.
{ const d = D({ i: { ...run('2026-12-06', T, 'P'), '2026-12-10': 'A' } }); d.staff[0].joined = '2026-12-06'; const r = row(d); ok('joined on the 6th: half the bonus, and none of it is cut', [r.att, r.attLost, r.net, adds(r)], [500, 0, 12500 - 800, true]); }
{ const d = D(full('i', away)); d.staff[0].roll = 'zepto'; ok('Zepto pays: no salary and no bonus from us', [row(d).net, row(d).att], [0, 0]); d.staff[0].rollFrom = '2026-12-06'; const r = row(d); ok('moved to Zepto on the 6th: our 15 days, with their part of the bonus', [r.zepto, r.att, r.attLost, r.net, adds(r)], [2, 500, 0, 12500 - 800, true]); }
{ const d = D(full('i', away), { pay: { i: { mode: 'daily', amount: 900 } } }), r = row(d); ok('day pay has no bonus inside', [r.att, r.attLost, r.net], [0, 0, 29 * 900]); }
{ const d = D(full('i', away), { pay: { i: C.newPay({ mode: 'monthly', amount: 25000 }, { mode: 'monthly', amount: 28000 }, '2026-12-06') } }), r = row(d); ok('a raise in the month: the bonus of both parts stays', [r.att, r.attLost, r.net, adds(r)], [1000, 0, 12500 + 14000 - 800, true]); }

// Every place that shows it.
{ const d = D({ ...full('i', away), ...full('a', away) }), p = C.payroll(d, 's1', '2026-12', null), g = k => p.rows.find(r => r.id === k); ok('the list: only the packer lost it', [g('i').net, g('a').net, p.attLost, p.net], [24200, 23200, 1000, 47400]);
  const f = C.buildFeeds(d, '2026-12-20'), x = f.i.months['2026-12'].pay; ok('their own app has the same numbers, and the right rule', [x.net, x.att, x.attLost, f.i.terms.keep, f.a.terms.keep], [24200, 1000, 0, 1, undefined]);
  const old = { ...g('i'), att: 0, attLost: 1000, net: 23200, gross: 23200 }; d.closed['s1_2026-12'] = { rows: [old], totals: {} }; ok('a month closed before keeps its numbers', [C.sum(C.slipLines(old).map(l => l[1])), said(old)], [23200, true]); }
{ const d = D({ i: { ...run('2026-11-21', '2026-12-06', 'P'), '2026-12-02': 'A' } }); d.staff[0].exit = { how: 'store', on: '2026-12-06', need: 0 }; const f = C.finalPay(d, d.staff[0], '2026-12-06'); ok('final pay: 16 days less one, the bonus is not cut', f.net, Math.round(25000 / 30 * 16) - 800); }
{ const bill = { 's1_2026-12': { storeId: 's1', month: '2026-12', net: 200000 } }, a = present(D({}, { bills: bill }), F, '2026-12-31'), b = { ...a, days: a.days.map(x => (x.date === '2026-12-10' ? { ...x, att: { ...x.att, i: { a: 'A', z: 'A', p: 0 } } } : x)) }, k = x => profit(x, 's1', '2026-12', '2027-01-10').profit; ok('the profit follows: one day, no bonus', Math.round(k(b) - k(a)), 800); }

// The offer letter: no condition for an incharge, the condition for the others, and an older letter keeps its words.
{ const d = D(), esc = s => String(s), I = lettersFields(d, d.staff[0], {}, '2026-12-28'), A = lettersFields(d, d.staff[1], {}, '2026-12-28'), h = f => letterHTML(f, esc), C1 = 'not earned in a month with an absence', doc = async f => strFromU8(unzipSync(await letterDocx(f))['word/document.xml']);
  ok('letter on screen', [h(I).includes('<td>Attendance Bonus</td>'), h(I).includes(C1), h(A).includes(C1)], [true, false, true]);
  const { attname, ...before } = I; ok('a letter made before keeps its words', h(before).includes(C1), true);
  const wi = await doc(I), wa = await doc(A), wb = await doc(before); ok('letter in Word', [wi.includes('Attendance Bonus'), wi.includes(C1), wi.includes('{{'), wa.includes(C1), wb.includes(C1)], [true, false, false, true, true]); }
console.log(`${n} checks, ${bad ? bad + ' FAILED' : 'ALL PASS'}`); process.exit(bad ? 1 : 0);
