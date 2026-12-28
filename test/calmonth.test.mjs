// Housekeeping and security (Zepto's "FR_Loss Prevention Associate") are paid for the month of the calendar: 1 to 30 November, 1 to 31 December. Everyone else has the 21st to the 20th, as before.
// The owner's rule of 28 December 2026. All names and numbers are made up.
import * as C from '../app/js/core.js'; import * as B from '../app/js/books.js'; import * as Z from '../app/js/zpay.js'; import { readFileSync } from 'node:fs';
let n = 0, bad = 0; const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b), ok = (t, a, b = true) => { n++; if (eq(a, b)) return console.log('ok', t); bad++; console.log('FAIL', t, '\n   got ', JSON.stringify(a), '\n   want', JSON.stringify(b)); };
const cfg = C.mergeCfg({ ptOn: false, divisor: 'month' }), NOV = '2026-11', DEC = '2026-12', JAN = '2027-01', FEB = '2027-02', st = { id: 's1', name: 'Test Store', active: true, since: '2026-11-01', payFrom: '2026-11-21', launch: '2026-10-29', shifts: C.DEFAULT_SHIFTS };
const P = (id, team, x = {}) => ({ id, name: id, team, shift: '', storeId: 's1', active: true, joined: '2026-01-01', ...x }), run = (from, to, a = 'P') => Object.fromEntries(C.datesIn({ from, to }).map(d => [d, a])), SUPS = ['h', 'g'];
const PAY = { a: { mode: 'monthly', amount: 16000 }, h: { mode: 'monthly', amount: 12000 }, g: { mode: 'monthly', amount: 15500 } };
const D = (marks = {}, x = {}, s = {}, who = {}) => { const by = {}; for (const [id, M] of Object.entries(marks)) for (const [d, a] of Object.entries(M)) ((by[d] ||= {})[SUPS.includes(id) ? 'support' : 'att'] ||= {})[id] = SUPS.includes(id) ? { a } : { a, z: a, p: a === 'P' ? 1 : 0 }; return { stores: [{ ...st, ...s }], staff: [P('a', 'packer', who.a), P('h', 'house', who.h), P('g', 'guard', who.g)], days: Object.keys(by).sort().map(d => ({ id: `s1_${d}`, storeId: 's1', date: d, ...by[d] })), pay: PAY, money: {}, costs: [], payouts: [], advances: [], warnings: [], licences: [], tasks: [], closed: {}, letters: {}, replies: [], wages: {}, final: {}, wins: {}, rosters: {}, bills: {}, invoices: {}, biz: {}, ids: {}, managers: {}, tickets: [], cfg, ...x }; };
const all = (to = '2027-02-28', x, s, who) => D({ a: run('2026-11-21', to), h: run('2026-11-01', to), g: run('2026-11-01', to) }, x, s, who), late = '2027-03-01', list = (d, m, t = late) => C.payroll(d, 's1', m, t), ids = p => p.rows.map(r => r.id).sort().join(''), of = (p, id) => p.rows.find(r => r.id === id), span = (d, id, m) => (({ from, to }) => [from, to])(C.paySpan(C.cfgOf(d, C.staffOf(d, id)), m));

// ---- the days of a month
{ const d = all(); ok('guard and housekeeping: the 1st to the last day', ['g', 'h'].map(id => [NOV, DEC, FEB].map(m => span(d, id, m))), ['g', 'h'].map(() => [['2026-11-01', '2026-11-30'], ['2026-12-01', '2026-12-31'], ['2027-02-01', '2027-02-28']]));
  ok('a packer: the 21st to the 20th, as before', [NOV, DEC].map(m => span(d, 'a', m)), [['2026-10-21', '2026-11-20'], ['2026-11-21', '2026-12-20']]);
  ok('the 25th of December is December for a guard and January for a packer', ['g', 'a'].map(id => C.payMonth(C.cfgOf(d, C.staffOf(d, id)), '2026-12-25')), [DEC, JAN]);
  ok('both are paid on the same day', ['g', 'a'].map(id => C.payDate(C.cfgOf(d, C.staffOf(d, id)), DEC)), ['2027-01-06', '2027-01-06']);
  ok('Zepto’s name for a guard is known', /loss prevention/i.test(readFileSync(new URL('../app/js/readpeople.js', import.meta.url), 'utf8'))); }

// ---- the salary
{ const d = all(); ok('a whole month is the whole salary, in 30, 31 and 28 days', [NOV, DEC, FEB].map(m => (p => ['g', 'h'].map(id => (r => [r.net, r.at.P, r.unmarked])(of(p, id))))(list(d, m))), [[[15500, 30, 0], [12000, 30, 0]], [[15500, 31, 0], [12000, 31, 0]], [[15500, 28, 0], [12000, 28, 0]]]);
  ok('one day is the salary ÷ the days of the month', [NOV, DEC, FEB].map(m => of(list(d, m), 'g').day), [516.67, 500, 553.57]);
  ok('the packer has the same salary as before', (r => [r.net, r.at.P, r.day])(of(list(d, DEC), 'a')), [16000, 30, 500]); }
{ const d = all(); for (const x of d.days) if (['2026-12-01', '2026-12-31'].includes(x.date)) x.support.g = { a: 'A' }; ok('absent on the 1st and on the 31st: both come off December, nothing off January', [DEC, JAN].map(m => (r => [r.net, r.at.A])(of(list(d, m), 'g'))), [[14500, 2], [15500, 0]]); }
{ const d = all(); for (const x of d.days) if (x.date === '2026-11-30') x.support.g = { a: 'A' }; ok('absent on 30 November is November’s', [NOV, DEC].map(m => of(list(d, m), 'g').at.A), [1, 0]); }
{ const d = all('2027-02-28', {}, {}, { g: { joined: '2026-12-10' }, h: { active: false, left: '2026-12-15' } }); d.days.forEach(x => { if (x.date < '2026-12-10') delete x.support.g; if (x.date > '2026-12-15') delete x.support.h; }); ok('joined on the 10th: 22 of 31 days. Left on the 15th: 15 of 31', [of(list(d, DEC), 'g').net, of(list(d, DEC), 'h').base], [11000, 5806]); }
{ const d = all('2026-12-28'), p = list(d, DEC, '2026-12-28'); ok('the running month: a guard has the 28 days so far, the packer’s list is over', [of(p, 'g').net, of(p, 'g').at.P, of(p, 'a').net], [14000, 28, 16000]);
  ok('on 28 December nobody of them is in January yet, only the packer', ids(list(d, JAN, '2026-12-28')), 'a'); ok('from 1 January they are', ids(list(all('2027-01-01'), JAN, '2027-01-01')), 'agh'); }
{ const d = all('2026-12-26'), r = of(list(d, DEC, '2026-12-28'), 'g'); ok('two days without a mark: not paid and not cut', [r.at.P, r.unmarked, r.net], [26, 2, 13000]); }
{ const x = { pay: { ...PAY, g: C.newPay(PAY.g, { mode: 'monthly', amount: 18600 }, '2026-12-16') } }; ok('a raise on the 16th: 15 days at 500 and 16 at 600', of(list(all('2027-02-28', x), DEC), 'g').net, 17100); }
{ const x = { advances: [{ id: 'v', staffId: 'g', month: DEC, kind: 'advance', amount: 2000, date: '2026-12-24' }] }; ok('an advance comes off the month it is written for', [NOV, DEC, JAN].map(m => of(list(all('2027-02-28', x), m), 'g').net), [15500, 13500, 15500]); }
{ const d = all('2026-12-28'), next = () => ['g', 'a'].map(id => C.nextPay(d, C.staffOf(d, id), '2026-12-28')), a = next(); d.closed[`s1_${DEC}`] = { ...C.closeList(d, 's1', DEC, '2026-12-28'), at: 1 }; ok('an advance today comes off December. Once that is closed for everyone else, theirs goes to January, and the guard still has December', [a, next()], [[DEC, DEC], [DEC, JAN]]); }

// ---- the first month: the store's salaries count from 21 November, which for them is the whole of November
{ const d = all(); ok('from 1 November for them, from 21 November for everyone else', ['g', 'h', 'a'].map(id => C.payFromOf(d, C.staffOf(d, id))), ['2026-11-01', '2026-11-01', '2026-11-21']); ok('so November has only them', [ids(list(d, NOV)), ids(list(d, '2026-10'))], ['gh', '']);
  const m = all('2027-02-28', {}, { payFrom: '2026-12-10' }); ok('a day inside a salary month is the same day for all', ['g', 'a'].map(id => C.payFromOf(m, C.staffOf(m, id))), ['2026-12-10', '2026-12-10']); ok('and the guard has the 10th to the 31st', of(list(m, DEC), 'g').net, 11000);
  ok('no such day: nothing to change', C.payFromOf(all('2027-02-28', {}, { payFrom: '' }), d.staff[2]), ''); }

// ---- a day of leave is no paid day for them, and it is in the month of its day: 15,500 ÷ 30 for November, 500 for December
{ const d = all(); for (const x of d.days) if (['2026-11-28', '2026-12-02', '2026-12-30'].includes(x.date)) x.support.g = { a: 'L' }; ok('each leave is in the month of its day, and is not paid', [NOV, DEC].map(m => (r => [r.at.L, r.at.U, r.net])(of(list(d, m), 'g'))), [[1, 0, 14983], [2, 0, 14500]]); }

// ---- absent days, counted in their own month: they are not paid, and nothing more is cut. For a packer the 3rd one takes a day
{ const gone = (id, D1) => { const d = all(); for (const x of d.days) if (D1.includes(x.date)) (id === 'a' ? (x.att.a = { a: 'A', z: 'A', p: 0 }) : (x.support[id] = { a: 'A' })); return [NOV, DEC, JAN].map(m => { const r = of(list(d, m), id); return r ? [r.at.A, r.absN || 0] : null; }); }, L = ['2026-12-05', '2026-12-18', '2026-12-26'];
  ok('5, 18 and 26 December are 3 absent days in December for a guard, 2 and 1 for a packer', [gone('g', L), gone('a', L)], [[[0, 0], [3, 0], [0, 0]], [null, [2, 0], [1, 0]]]); ok('29 November, 1 and 2 December are 1 and 2 for a guard, 3 for a packer', [gone('g', ['2026-11-29', '2026-12-01', '2026-12-02']), gone('a', ['2026-11-29', '2026-12-01', '2026-12-02'])], [[[1, 0], [2, 0], [0, 0]], [null, [3, 1], [0, 0]]]);
  const d = all(); for (const x of d.days) if (L.includes(x.date)) x.support.g = { a: 'A' }; const r = of(list(d, DEC), 'g'); ok('3 absent of 31 days at 500: 28 days, and nothing more is cut', [r.net, r.absCut], [14000, 0]);
  const part = (from, to) => C.payrollRow(d, C.staffOf(d, 'g'), DEC, to, null, from), sum = [['2026-12-01', '2026-12-20'], ['2026-12-21', '2026-12-31']].map(([x, y]) => (q => q.base - (q.absCut || 0))(part(x, y))); ok('the parts of the month cost the same as the whole', C.sum(sum), 14000); }

// ---- the first paid leave comes a month after joining, for them too
{ const d = all('2027-02-28', {}, {}, { g: { joined: '2026-12-04' } }); ok('joined on 4 December: the first one is there from 4 January, in their January', [DEC, JAN].map(m => (x => [x.had, x.start])(C.leaveIn(d, C.staffOf(d, 'g'), m))), [[0, '2027-01-04'], [1, '2027-01-04']]); }

// ---- leaving
{ const d = all('2026-12-15', {}, {}, { g: { active: false, left: '2026-12-15' } }), f = C.finalPay(d, C.staffOf(d, 'g'), '2026-12-15'); ok('the final pay is for November and the days of December', [Object.keys(f.rows), Object.values(f.rows).map(r => r.net)], [[NOV, DEC], [15500, 7500]]); }

// ---- closing a month, in two steps
{ const d = all('2026-12-28'), t = '2026-12-28', c = C.closeList(d, 's1', DEC, t); ok('on 28 December the list is closed for everyone else', [ids(c), c.open, c.totals.net], ['a', 1, 16000]);
  const paid = { a: 1 }; d.closed[`s1_${DEC}`] = { ...JSON.parse(JSON.stringify(c)), at: 1, paid };
  const p = C.shutList(d, 's1', DEC, t); ok('they stay in the list, to look at, with their days so far', [p.rows.map(r => [r.id, r.live || 0, r.net]).sort(), p.net], [[['a', 0, 16000], ['g', 1, 14000], ['h', 1, 10839]], 40839]);
  ok('closed for the packer, not for the guard', ['a', 'g'].map(id => !!C.shutFor(d, C.staffOf(d, id), DEC)), [true, false]); ok('not before their month is over', C.closeRest(d, 's1', DEC, '2026-12-31'), null);
  const e = all('2026-12-31', { closed: d.closed }), z = C.closeRest(e, 's1', DEC, '2027-01-01'); ok('from 1 January they are closed too, with the whole month, and nobody else changes', [ids(z), z.open, z.paid, z.totals.net, z.rows.find(r => r.id === 'g').net, eq(z.rows.find(r => r.id === 'a'), c.rows[0] && JSON.parse(JSON.stringify(c.rows[0])))], ['agh', undefined, { a: 1 }, 43500, 15500, true]);
  e.closed = { [`s1_${DEC}`]: JSON.parse(JSON.stringify(z)) }; ok('then the list is whole and fixed', [C.shutList(e, 's1', DEC, '2027-01-02').rows.some(r => r.live), C.shutList(e, 's1', DEC, '2027-01-02').net, !!C.shutFor(e, e.staff[2], DEC), C.closeRest(e, 's1', DEC, '2027-01-02')], [false, 43500, true, null]);
  e.days = e.days.map(x => ({ ...x, support: {} })); ok('a mark that changes later does not change it', C.shutList(e, 's1', DEC, '2027-01-02').net, 43500);
  ok('closed on 2 January: everyone at once', (c => [ids(c), c.open])(C.closeList(all('2027-01-01'), 's1', DEC, '2027-01-02')), ['agh', undefined]); }
{ const d = all('2026-12-31'), old = C.payroll(d, 's1', DEC, '2027-01-01'); d.closed[`s1_${DEC}`] = { rows: old.rows, totals: { net: old.net }, at: 1, paid: {} }; ok('a month that was closed before this rule keeps its numbers', [C.shutList(d, 's1', DEC, '2027-01-05').rows.length, !!C.shutFor(d, d.staff[2], DEC)], [3, true]); }

// ---- the profit: their December is all in December, once
{ const x = { money: { s1: { mode: 'fixed', fixed: 100000 } } }, d = all('2027-02-28', x), only = i => ({ ...d, staff: d.staff.filter(s => i.includes(s.id)) }), cost = (q, m) => B.profit(q, 's1', m, late).salary; ok('a guard and housekeeping cost their salary of the same month', [DEC, JAN].map(m => Math.round(cost(d, m) - cost(only('a'), m))), [27500, 27500]);
  const w = B.path({ ...all('2026-12-28', x) }, 's1', DEC, '2026-12-28'); ok('the money by date has them on a line of their own', [w.pay.from, w.pay.to, w.pay.sum, w.sup.from, w.sup.to, w.sup.sum, w.sup.n, w.sup.run], ['2026-11-21', '2026-12-20', 16000, '2026-12-01', '2026-12-31', 24839, 2, true]);
  ok('nothing of theirs waits for the next list', [Math.round(w.last.sum), w.last.from], [Math.round(16000 / 31 * 8), '2026-12-21']);
  const a = B.ahead(all('2026-12-28', x), 's1', '2026-12-28').filter(q => q.k === 'pay').map(q => [q.sup || 0, q.m, q.from, q.to, Math.round(q.sum)]); ok('the next dates have both', [a.some(q => eq(q, [0, DEC, '2026-11-21', '2026-12-20', 16000])), a.some(q => eq(q, [1, DEC, '2026-12-01', '2026-12-31', 24839]))], [true, true]); }

// ---- what Zepto gives for them is for the same days
{ const man = Z.newRates(null, { guard: { pay: 16500 }, house: { pay: 10500 }, packer: { pay: 18000, att: 600 } }, false, ''), d = all('2027-02-28', { money: { s1: { man } } }), x = Z.saving(d, 's1', DEC, late, list(d, DEC)); ok('a whole December on both sides', ['g', 'h', 'a'].map(id => (r => [r.give, r.cost, r.left])(x.rows.find(r => r.id === id))), [[16500, 15500, 1000], [10500, 12000, -1500], [18600, 16000, 2600]]); }

// ---- reminders
{ const S = (d, at) => C.signals(d, new Date(at)).filter(x => /^salary/.test(x.key || '') || x.rule === 'salary').map(x => x.title), d = all('2026-12-31'); d.closed[`s1_${DEC}`] = { ...JSON.parse(JSON.stringify(C.closeList(all('2026-12-28'), 's1', DEC, '2026-12-28'))), at: 1, paid: { a: 1 } };
  const has = (at, x = d) => S(x, at).filter(t => /housekeeping and security/i.test(t)).length; ok('after the 31st the owner is reminded of them, not before', [has('2026-12-30T11:00:00'), has('2027-01-01T11:00:00')], [0, 1]); d.closed[`s1_${DEC}`] = { ...C.closeRest(d, 's1', DEC, '2027-01-01') }; ok('and not once it is closed', has('2027-01-01T11:00:00'), 0); }

// ---- a store that already uses the calendar month: everyone has the same days, and one closing is enough
{ const d = all('2027-02-28', { cfg: C.mergeCfg({ ptOn: false, divisor: 'month', payEnd: 0 }) }, { payFrom: '2026-11-01' }); ok('nothing special', [['a', 'g'].map(id => span(d, id, DEC)), ids(C.closeList(d, 's1', DEC, '2027-01-01')), B.path(d, 's1', DEC, late).sup], [[['2026-12-01', '2026-12-31'], ['2026-12-01', '2026-12-31']], 'agh', null]); }

console.log(`${n} checks, ${bad ? `${bad} FAILED` : 'ALL PASS'}`); process.exit(bad ? 1 : 0);
