// The muster payable decides every day: 1 full, 0.5 half, 0 by its status. A missed punch-out is not paid, and a day without a line in Zepto's report takes nothing off. All names are made up.
import * as C from '../app/js/core.js'; import { readAtt, planAtt } from '../app/js/readatt.js';
let n = 0, bad = 0; const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b), ok = (t, a, b = true) => { n++; if (eq(a, b)) return console.log('ok', t); bad++; console.log('FAIL', t, '\n   got ', JSON.stringify(a), '\n   want', JSON.stringify(b)); };
const cfg = C.mergeCfg({ ptOn: false, divisor: 'month' }), DEC = '2026-12', F = '2026-11-21', T = '2026-12-20', st = { id: 's1', name: 'Test Store', active: true, since: F, payFrom: F, shifts: C.DEFAULT_SHIFTS };
const P = (id, name, team, x = {}) => ({ id, name, team, shift: '', storeId: 's1', active: true, joined: '2026-01-01', ...x });
// Everyone is there each day with payable 1, but for the days in x: {date: what the report has}.
const D = (x = {}, more = {}, who = ['a', 'i']) => ({ stores: [st], staff: [P('a', 'Asha Rao', 'packer'), P('i', 'Irfan T', 'si', { roll: '' })], days: C.datesIn({ from: F, to: T }).map(date => ({ id: `s1_${date}`, storeId: 's1', date, att: Object.fromEntries(who.map(id => [id, x[date] || { a: 'P', z: 'P', p: 1, h: 7.5, w: 9 }])) })), pay: { a: { amount: 22000 }, i: { amount: 25000, att: 1000 } }, money: {}, costs: [], payouts: [], advances: [], warnings: [], licences: [], replies: [], rosters: {}, closed: {}, wins: {}, final: {}, bills: {}, wages: {}, tickets: [], notices: [], cfg, ...more });
const row = (d, id = 'a') => C.payrollRow(d, C.staffOf(d, id), DEC, null, null), net = (d, id) => row(d, id).net, X = '2026-12-02', one = v => D({ [X]: v }), adds = r => C.sum(C.slipLines(r).map(l => l[1])) === r.net;
const full = { a: 'P', z: 'P', p: 1, h: 7.5, w: 9 }, missed = h => ({ a: 'A', z: 'F', p: 0, h, w: 15 }), gone = (a = '') => ({ a, z: '-', p: null, h: null, w: null });

// ---- one day with each payable, for 22,000 (21,000 ÷ 30 = 700 a day) and for a shift incharge with 25,000 (833.33 a day)
for (const [t, v, a, i] of [
  ['1.0 is a full day', full, 22000, 25000], ['1.0 is a full day also when the status says absent', { a: 'P', z: 'A', p: 1, h: 7.3, w: 9 }, 22000, 25000], ['1.0 on a weekly off is a full day', { a: 'P', z: 'WO', p: 1 }, 22000, 25000],
  ['0.5 is half a day, the bonus stays', { a: 'H', z: 'HD', p: 0.5, h: 4.8, w: 8 }, 21650, 24583], ['0.5 is half a day also when the status says present', { a: 'H', z: 'P', p: 0.5, h: 8, w: 9 }, 21650, 24583],
  ['0.0 on a weekly off is paid', { a: 'O', z: 'WO', p: 0 }, 22000, 25000], ['0.0 on leave is paid, one is left', { a: 'L', z: 'L', p: 0 }, 22000, 25000], ['0.0 absent takes 500 of the bonus. Without a bonus the day is not paid', { a: 'A', z: 'A', p: 0 }, 21500, 24167],
  ['a missed punch-out counts as absent, with little work', missed(0.7), 21500, 24167], ['also with 7 hours of work and more', missed(7.85), 21500, 24167], ['also F with a real but short punch', { a: 'A', z: 'F', p: 0, h: 3, w: 3.3 }, 21500, 24167],
  ['pending is not reported: not paid, not cut', { a: '', z: 'Pending', p: 0 }, Math.round(22000 / 30 * 29), Math.round(25000 / 30 * 29)], ['no line in the report: not paid, not cut', gone(), Math.round(22000 / 30 * 29), Math.round(25000 / 30 * 29)], ['also for a day saved as absent under the old rule', gone('A'), Math.round(22000 / 30 * 29), Math.round(25000 / 30 * 29)],
]) { const d = one(v); ok(t, [net(d), net(d, 'i'), adds(row(d)), adds(row(d, 'i'))], [a, i, true, true]); }

// ---- the days are counted right
{ const at = v => { const r = row(one(v)); return [r.at.P, r.at.H, r.at.A, r.at.L, r.at.O, r.unmarked]; }; ok('how each kind of day is counted: present, half, absent, leave, off, not reported', [full, { z: 'HD', p: 0.5 }, missed(7), { z: 'L', p: 0 }, { z: 'WO', p: 0 }, gone('A')].map(at), [[30, 0, 0, 0, 0, 0], [29, 1, 0, 0, 0, 0], [29, 0, 1, 0, 0, 0], [29, 0, 0, 1, 0, 0], [29, 0, 0, 0, 1, 0], [29, 0, 0, 0, 0, 1]]); }
ok('one paid leave a month, the second one counts as absent', net(D({ '2026-12-02': { z: 'L', p: 0 }, '2026-12-09': { z: 'L', p: 0 } })), 21500);
ok('a missed punch-out uses up no leave', [net(D({ '2026-12-02': missed(7), '2026-12-09': { z: 'L', p: 0 } })), C.leaveIn(D({ '2026-12-02': missed(7) }), P('a', 'Asha Rao', 'packer'), DEC).used], [21500, 0]);
ok('three missed punch-outs take the whole bonus and one day', net(D({ '2026-12-02': missed(7), '2026-12-03': missed(7), '2026-12-04': missed(7) })), 22000 - 1000 - 700);

// ---- what else can decide a day
{ const d = one({ ...missed(7.85), fix: 'P', note: 'Was in the store' }); ok('a mark by hand wins over a missed punch-out', net(d), 22000); }
{ const d = one({ ...gone('A'), fix: 'A' }); ok('and marks a day without a line absent', net(d), 21500); }
{ const ros = a => ({ rosters: { 's1_2026-11-30': { storeId: 's1', week: '2026-11-30', p: {}, m: { a: { [X]: { a, t: 1 } } } } } }); ok('without a line in the report the uploaded roster counts', ['P', 'O', 'A'].map(a => net(D({ [X]: gone('A') }, ros(a)))), [22000, 22000, 21500]); ok('with a line it does not', net(D({ [X]: missed(7) }, ros('P'))), 21500); }
{ const q = paid => ({ replies: [{ staffId: 'a', kind: 'request', status: 'yes', data: { type: 'leave', from: X, to: X, paid } }] }), r = p => row(D({ [X]: gone('A') }, q(p))); ok('without a line, an approved leave is one: with pay, without, and from the paid leaves', [true, false, 'rule'].map(p => [r(p).net, r(p).at.L, r(p).at.U]), [[22000, 1, 0], [21500, 0, 1], [22000, 1, 0]]); }

// ---- the days to look at, and the words
ok('named to look at: no line, a missed punch-out', [C.attCheck(gone()), C.attCheck(missed(7)), C.attCheck({ ...gone(), fix: 'A' }), C.attCheck({ ...gone(), a: 'L' }), C.attCheck(full)], ['gone', 'fail', '', '', '']);
ok('a missed punch-out is F with 15 hours between the punches', [missed(7), { z: 'F', w: 3.3 }, { z: 'P', w: 15 }, { z: 'F' }, null].map(C.noOut), [true, false, false, false, false]);
ok('the owner is told who has a day without a line', C.noMarks(one(gone('A')), [row(one(gone('A')))], C.paySpan(cfg, DEC)).map(x => [x.name, x.days, x.sum]), [['Asha Rao', [X], 733]]);

// ---- from the file to the salary
{ const H = ['scheduled_date', 'full_name', 'employee_code', 'muster_status', 'muster_payable', 'packman_work_hours', 'thor_work_hours'], L = [['2026-12-01', 'P', '1.0', 9, 7.5], ['2026-12-02', 'HD', '0.5', 8, 4.5], ['2026-12-03', 'F', '0.0', 15, 7.1], ['2026-12-05', 'WO', '0.0', '', ''], ['2026-12-06', 'L', '0.0', '', ''], ['2026-12-07', 'A', '0.0', '', ''], ['2026-12-08', 'Pending', '0.0', '', ''], ['2026-12-09', 'P', '1.0', 9, 7.5]];
  const d = D({}, {}, []), p = planAtt(d, st, readAtt([H, ...L.map(([a, z, pay, w, h]) => [a, 'Asha Rao', 'EMP1', z, pay, w, h])], '2026-12-25'), { today: '2026-12-25' }), x = p.people[0];
  ok('the file: each day, and the one without a line', [Object.fromEntries(Object.entries(x.days).sort().map(([k, v]) => [k.slice(8), v.a])), x.n, p.gone, p.wait], [{ '01': 'P', '02': 'H', '03': 'A', '04': '', '05': 'O', '06': 'L', '07': 'A', '09': 'P' }, { P: 2, H: 1, A: 2, L: 1, O: 1 }, 1, 1]);
  for (const q of d.days) if (x.days[q.date]) q.att.a = x.days[q.date]; const r = row(d); ok('and the salary: six days and a half of the seven reported, and their bonus is gone for the two absent ones', [r.net, r.att, r.at.A, r.at.H, r.unmarked, adds(r)], [700 * 6.5, 0, 2, 1, 23, true]);
  const f = C.buildFeeds(d, '2026-12-25').a; ok('the staff app has the same pay, and no mark on the day without a line', [f.months[DEC].pay.net, f.days['2026-12-04'], f.days['2026-12-03'][0], f.hrs['2026-12-03']], [r.net, undefined, 'A', 7.1]); }

console.log(`${n - bad} of ${n} right`); if (bad) process.exit(1);
