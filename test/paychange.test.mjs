// A salary changed while the salary screen shows an earlier month starts on the first day of that month, so that month (and the staff app) changes too.
// December is 21 November to 20 December; housekeeping and security are paid for the month of the calendar. All names are made up.
import * as C from '../app/js/core.js';
let n = 0, bad = 0; const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b), ok = (t, a, b = true) => { n++; if (eq(a, b)) return console.log('ok  ', t); bad++; console.log('FAIL', t, '\n   got ', JSON.stringify(a), '\n   want', JSON.stringify(b)); };
const cfg = C.mergeCfg({}), sup = { ...cfg, payEnd: 0 }, NOW = '2027-01-01';

// The salary screen is on December, the month being paid next: the change starts on 21 November, the first day of December.
ok('on the December screen the change starts on 21 November', C.payChangeFrom(cfg, '2026-12', NOW), '2026-11-21');
ok('on the running month it starts on 21 December', C.payChangeFrom(cfg, '2027-01', NOW), '2026-12-21');
ok('with no month picked it starts on the running month', C.payChangeFrom(cfg, undefined, NOW), '2026-12-21');
ok('housekeeping and security start on the 1st of the calendar month', C.payChangeFrom(sup, '2026-12', NOW), '2026-12-01');
// After the pay day the salary screen opens on the running month, so a raise then starts on 21 December, not in the month already paid.
ok('after the pay day the running month is the screen', C.payChangeFrom(cfg, C.payMonth(cfg, '2027-01-10'), '2027-01-10'), '2026-12-21');

// What that does to December's salary: the same person, one month, one salary, started on the two dates.
const st = { id: 's1', name: 'Test Store', active: true, since: '2026-11-21', payFrom: '2026-11-21', shifts: C.DEFAULT_SHIFTS };
const days = C.datesIn({ from: '2026-11-21', to: '2026-12-20' }).map(date => ({ id: `s1_${date}`, storeId: 's1', date, att: { a: { a: 'P' } } }));
const D = pay => ({ stores: [st], staff: [{ id: 'a', name: 'Asha Rao', team: 'packer', shift: '', storeId: 's1', active: true, joined: '2026-01-01' }], days, pay: { a: pay }, cfg, rosters: {}, warnings: [], closed: {}, advances: [], letters: {}, final: {}, ids: {}, managers: {}, money: {}, wins: {}, papers: {}, bills: {}, invoices: {}, wages: {}, biz: {}, rackplan: {}, costs: [], payouts: [], tasks: [], licences: [], notices: [], replies: [], tickets: [], handled: {} });
const old = { amount: 21000, mode: 'monthly', att: 1000, from: '2026-11-01' }, next = { ...old, amount: 24000 };
const net = from => C.payrollRow(D(C.newPay(old, { ...next, from: undefined }, from)), D({}).staff[0], '2026-12', null, null).net;
const on21Nov = net('2026-11-21'), on21Dec = net('2026-12-21');
ok('started on 21 November, December is paid the new salary', on21Nov > on21Dec);
ok('started on 21 December, December keeps the old salary', on21Dec, C.payrollRow(D(old), D({}).staff[0], '2026-12', null, null).net);
console.log(bad ? `${bad} FAILED` : `${n} checks, ALL PASS`); if (bad) process.exit(1);
