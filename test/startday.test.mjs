// The day on which a salary starts. Whatever day is picked, the days before it are paid at the old salary and the days from it at the new one, also when only the day is changed. All names are made up.
import * as C from '../app/js/core.js'; import * as Z from '../app/js/zpay.js'; import { presentIn } from './present.mjs';
let n = 0, bad = 0; const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b), ok = (t, a, b = true) => { n++; if (eq(a, b)) return console.log('ok', t); bad++; console.log('FAIL', t, '\n   got ', JSON.stringify(a), '\n   want', JSON.stringify(b)); };
const cfg = C.mergeCfg({ ptOn: false, divisor: 'month' }), M = a => ({ mode: 'monthly', amount: a, att: 1000 }), L = p => C.ratesOf(p).map(r => [r.from, r.amount]);
const D = (pay, x = {}, st = {}, days = []) => ({ stores: [{ id: 's1', name: 'Test Store', active: true, since: '', payFrom: '', shifts: C.DEFAULT_SHIFTS, ...st }], staff: [{ id: 'a', name: 'Asha Rao', team: 'packer', shift: '', storeId: 's1', active: true, joined: '2026-01-01', ...x }], days, pay: { a: pay }, advances: [], closed: {}, wins: {}, rosters: {}, replies: [], final: {}, wages: {}, managers: {}, money: {}, letters: {}, cfg });
const net = (d, m) => C.payrollRow(presentIn(d, m), d.staff[0], m, null, null).net;

/* 1. the day alone is changed */
const up = C.newPay(M(21000), M(22000), '2026-12-21');
ok('a raise from 21 December', L(up), [['', 21000], ['2026-12-21', 22000]]);
ok('only the day is changed, to an earlier one', L(C.newPay(up, M(22000), '2026-11-01')), [['', 21000], ['2026-11-01', 22000]]);
ok('only the day is changed, to a later one', L(C.newPay(up, M(22000), '2027-01-05')), [['', 21000], ['2027-01-05', 22000]]);
ok('and back again: nothing is lost on the way', C.newPay(C.newPay(up, M(22000), '2026-11-01'), M(22000), '2026-12-21'), up);
ok('saved again without a change', [C.newPay(up, M(22000), '2026-12-21'), C.newPay(up, M(22000))], [up, up]);
ok('without a day it holds from the beginning', L(C.newPay(up, M(22000), '')), [['', 22000]]);
ok('no other salary before it: a day changes nothing', L(C.newPay(M(22000), M(22000), '2026-11-01')), [['', 22000]]);
ok('the salary and the day at once', L(C.newPay(up, M(23000), '2026-11-10')), [['', 21000], ['2026-11-10', 23000]]);
ok('back to the old salary from the same day: one salary again, not two', L(C.newPay(up, M(21000), '2026-12-21')), [['', 21000]]);
const three = C.newPay(up, M(24000), '2027-01-21');
ok('of three, the last one moves and the others stay', L(C.newPay(three, M(24000), '2027-02-10')), [['', 21000], ['2026-12-21', 22000], ['2027-01-21', 24000]].map((x, i) => (i === 2 ? ['2027-02-10', 24000] : x)));
ok('of three, the last one moves before the second and takes its place', L(C.newPay(three, M(24000), '2026-12-01')), [['', 21000], ['2026-12-01', 24000]]);
ok('PF, ESI and the other details are kept', (p => [p.pf, p.esi, p.ot])(C.newPay({ ...up, pf: true, esi: false, ot: 90 }, M(22000), '2026-11-01')), [true, false, 90]);

/* 2. everyone's salary changes the salary of today, and a planned one stays */
ok('a planned raise stays', L(C.payNow(three, M(22500), '2026-12-21', '2026-12-28')), [['', 21000], ['2026-12-21', 22500], ['2027-01-21', 24000]]);
ok('and one before it is kept too', L(C.payNow(three, M(22500), '2026-12-25', '2026-12-28')), [['', 21000], ['2026-12-21', 22000], ['2026-12-25', 22500], ['2027-01-21', 24000]]);
ok('from a day after the planned one', L(C.payNow(three, M(25000), '2027-02-01', '2026-12-28')), [['', 21000], ['2026-12-21', 22000], ['2027-01-21', 24000], ['2027-02-01', 25000]]);
ok('nothing planned: the same as newPay', C.payNow(up, M(22500), '2026-12-25', '2026-12-28'), C.newPay(up, M(22500), '2026-12-25'));
ok('what is paid on each day', ['2026-12-20', '2026-12-21', '2027-01-20', '2027-01-21'].map(d => C.rateOn(C.payNow(three, M(22500), '2026-12-21', '2026-12-28'), d).amount), [21000, 22500, 22500, 24000]);

/* 3. the salary of the month: joined on 4 December, the raise was from the 21st and is moved to 1 November */
const x = { joined: '2026-12-04' }, st = { payFrom: '2026-11-21' }, moved = C.newPay(up, M(22000), '2026-11-01');
ok('from the 21st: the December salary is at 21,000, the January one at 22,000', ['2026-12', '2027-01'].map(m => net(D(up, x, st), m)), [Math.round(20000 / 30 * 17) + 1000, 22000]);
ok('from 1 November: both are at 22,000', ['2026-12', '2027-01'].map(m => net(D(moved, x, st), m)), [Math.round(21000 / 30 * 17) + 1000, 22000]);
{ const r = C.payrollRow(presentIn(D(moved, x, st), '2026-12'), D(moved, x, st).staff[0], '2026-12', null, null); ok('the slip has one salary', [r.rate, r.rates, C.sum(C.slipLines(r).map(l => l[1])) === r.net], [22000, undefined, true]); }

/* 4. every day from October to February as the start, with and without days absent: against a sum made day by day. No month has more than two absent days, so each of them is a paid day and only takes 500 of the bonus */
{ let wrong = [], checked = 0; const away = ['2026-11-10', '2026-12-05', '2026-12-28', '2027-01-15'], days = [...away.map(d => ({ id: `s1_${d}`, storeId: 's1', date: d, shifts: {}, checks: {}, att: { a: { a: 'A', z: 'A', p: 0 } } }))];
  for (const from of C.datesIn({ from: '2026-10-01', to: '2027-02-28' })) for (const [name, p] of [['typed', C.newPay(M(21000), M(23500), from)], ['moved', C.newPay(C.newPay(M(21000), M(23500), '2026-12-21'), M(23500), from)]]) for (const joined of ['2026-01-01', '2026-12-04']) for (const mark of [[], days]) for (const m of ['2026-11', '2026-12', '2027-01', '2027-02']) {
    const sp = C.paySpan(cfg, m), all = C.datesIn(sp), mine = all.filter(d => d >= joined); if (!mine.length) continue;
    const gone = mark.filter(q => q.date >= sp.from && q.date <= sp.to && q.date >= joined).length, off = Math.min(2, gone) * 500; let sum = 0, bonus = 0;
    for (const d of mine) { const a = d < from ? 21000 : 23500; bonus += 1000 / mine.length; sum += (a - 1000) / all.length; } sum += Math.max(0, bonus - off);
    const r = C.payrollRow(presentIn(D(p, { joined }, {}, mark), m), { ...D(p).staff[0], joined }, m, null, null); checked++; if (Math.abs(r.net - sum) > 1 || C.sum(C.slipLines(r).map(l => l[1])) !== r.net) wrong.push([name, from, joined, m, gone, r.net, sum]);
  }
  ok(`each start day, to the rupee, ${checked} salaries`, [wrong.length, wrong[0]], [0, undefined]); }

/* 5. what the form says about a day */
const start = (p, o, xx = {}, s2 = {}, closed = {}) => { const d = { ...D(p, xx, s2), closed }, q = C.payStart(d, d.staff[0], p, o); return [q.first, q.why, q.all, q.shut]; };
ok('joined after the start: every paid day has the new salary', start(moved, up, x, st), ['2026-12-04', 'join', true, []]);
ok('the store counts salaries from a later day', start(moved, up, {}, st), ['2026-11-21', 'store', true, []]);
ok('the raise is inside the paid days', start(up, up, x, st), ['2026-12-04', 'join', false, []]);
ok('a closed month that would change is named, others are not', start(C.newPay(M(21000), M(22000), '2026-12-01'), M(21000), {}, {}, { 's1_2026-11': { rows: [] }, 's1_2026-12': { rows: [] }, 's1_2026-10': { sample: true }, 's2_2026-12': { rows: [] } })[3], ['2026-12']);

/* 6. what Zepto pays: the same */
const R = a => ({ packer: { pay: a, att: 1000 } }), V = m => Z.versions(m).map(v => [v.from, v.r.packer.pay]), z = Z.newRates(Z.newRates(null, R(20500), false, ''), R(21000), false, '2026-12-01');
ok('Zepto’s amounts: only the day is changed', [V(Z.newRates(z, R(21000), false, '2026-11-01')), V(Z.newRates(z, R(21000), false, '2027-01-01'))], [[['', 20500], ['2026-11-01', 21000]], [['', 20500], ['2027-01-01', 21000]]]);
ok('Zepto’s amounts: the same day, or no day at all', [Z.newRates(z, R(21000), false, '2026-12-01'), Z.newRates(z, R(21000), false)], [z, z]);
ok('Zepto’s amounts: without a day from the beginning', V(Z.newRates(z, R(21000), false, '')), [['', 21000]]);

/* 7. a minimum target that has not started can move to another week */
{ const W = '2026-12-28', next = C.addDays(W, 7), later = C.addDays(W, 14), g0 = { by: 'shift', units: 5000, from: '2026-12-07', old: null }, g = C.newGoal(g0, { by: 'shift', units: 6000 }, next, W), d = goal => ({ cfg: { ...cfg, goals: { putaway: goal } }, stores: [] }), at = (goal, w) => (q => q && q.units)(C.goalFor(d(goal), null, 'Morning', 'putaway', w));
  ok('planned for next week', [W, next, later].map(w => at(g, w)), [5000, 6000, 6000]); ok('moved one week on', [W, next, later].map(w => at(C.newGoal(g, { by: 'shift', units: 6000 }, later, W), w)), [5000, 5000, 6000]);
  ok('one that counted before stays for the weeks before', ['2026-12-07', W, next].map(w => at(C.newGoal(g0, { by: 'shift', units: 5000 }, next, W), w)), [5000, 5000, 5000]); }
console.log(`${n - bad} of ${n} right`); if (bad) process.exit(1);
