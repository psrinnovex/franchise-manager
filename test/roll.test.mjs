// A shift incharge or a store manager on Zepto's payroll: no salary from us, only the incentives of the incharge. Also when it changes in the middle of a month.
import * as C from '../app/js/core.js'; import { readAtt, planAtt } from '../app/js/readatt.js';
let bad = 0, n = 0; const ok = (name, v, x = '') => { n++; if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name, v ? '' : JSON.stringify(x)?.slice(0, 900)); };
const M = '2026-06', T = '2026-07-20', st = { id: 'x1', name: 'One', active: true, since: '2026-01-01', shifts: [{ name: 'Morning', start: '06:00', end: '15:00' }], targets: {} };
const P = (id, team, x = {}) => ({ id, name: id, team, storeId: 'x1', shift: 'Morning', active: true, joined: '2026-01-05', off: '', ...x });
const days = Array.from({ length: 30 }, (_, i) => `2026-06-${String(i + 1).padStart(2, '0')}`).map(date => ({ id: `x1_${date}`, storeId: 'x1', date, shifts: {}, att: { z: { a: 'P', fix: 'P', ot: 2 }, o: { a: 'P', fix: 'P', ot: 2 }, m: { a: 'P', fix: 'P' }, n: { a: 'P', fix: 'P' } } }));
const pay = a => ({ mode: 'monthly', amount: a, ot: null, pf: true, esi: true, extra: 500 });
const D = (more = {}) => ({ cfg: C.mergeCfg({ payEnd: 0, payDay: 7, cuts: true, ptOn: true, attBonus: 0 }), stores: [st], staff: [P('z', 'si', { roll: 'zepto' }), P('o', 'si'), P('m', 'si', { roll: 'zepto', rollFrom: '2026-06-16' }), P('n', 'si', { rollFrom: '2026-06-16' })], days, pay: { z: pay(30000), o: pay(30000), m: pay(30000), n: pay(30000) }, wins: {}, costs: [], payouts: [], advances: [{ id: 'a1', staffId: 'z', month: M, date: '2026-06-10', amount: 700, kind: 'bonus' }], rosters: {}, letters: {}, ids: {}, managers: {}, warnings: [], replies: [], tickets: [], notices: [], policy: {}, licences: [], tasks: [], money: {}, closed: {}, bills: [], invoices: [], wages: {}, final: {}, handled: {}, biz: {}, papers: [], support: [], ...more });

ok('who pays', C.zeptoPaid({ roll: 'zepto' }) && !C.zeptoPaid({}) && !C.zeptoPaid(null));
const span = (s) => C.ourDays(s, '2026-06-01', '2026-06-30').join();
ok('our days: always ours, never ours', span({}) === '2026-06-01,2026-06-30' && span({ roll: 'zepto' }) === '2026-06-01,2026-05-31');
ok('our days: Zepto from the 16th, ours from the 16th', span({ roll: 'zepto', rollFrom: '2026-06-16' }) === '2026-06-01,2026-06-15' && span({ rollFrom: '2026-06-16' }) === '2026-06-16,2026-06-30');
ok('our days: a switch before or after the month', span({ roll: 'zepto', rollFrom: '2026-05-01' }) === '2026-06-01,2026-05-31' && span({ roll: 'zepto', rollFrom: '2026-08-01' }) === '2026-06-01,2026-06-30' && span({ rollFrom: '2026-05-01' }) === '2026-06-01,2026-06-30');

const d = D(), row = (s, inc) => C.payrollRow(d, d.staff.find(x => x.id === s), M, T, inc), sum = r => Math.round(C.sum(C.slipLines(r).map(l => l[1])));
const inc = { sum: 1200, paid: 0, list: [['2026-06-01', 1200, 0]] }, z = row('z', inc), o = row('o', inc);
ok('ours: a whole salary', o.rate === 30000 && o.net > 25000 && !o.zepto, o);
ok('Zepto: nothing but the incentive and the bonus', z.zepto === 1 && z.rate === 0 && z.gross === z.net && z.pf === 0 && z.esi === 0 && (z.pt || 0) === 0 && !z.noPay && z.net === (z.gross) , z);
ok('Zepto: the days are still shown', z.at.P === 30 && z.unmarked === 0, z.at);
ok('Zepto: the slip adds up and names who pays', sum(z) === z.net && /paid by Zepto/.test(C.slipLines(z)[0][0]), [C.slipLines(z), z.net]);
const m = row('m', null), k = row('n', null);
ok('changed on the 16th: half to us', m.zepto === 2 && m.at.P === 15 && m.base === 15000 && m.extra === 250 && !m.noPay, [m.base, m.extra, m.at]); ok('and the other way round', k.zepto === 2 && k.at.P === 15, k); ok('both slips add up', sum(m) === m.net && sum(k) === k.net, [sum(m), m.net]);
const all = C.payroll(d, 'x1', M, T); ok('the sheet has everyone', all.rows.length === 4 && all.rows.every(r => Number.isFinite(r.net)), all.rows.map(r => r.net)); ok('no salary is not a mistake for Zepto', !all.rows.some(r => r.noPay));
const none = D({ pay: { o: pay(30000), m: pay(30000), n: pay(30000) } }), sig = C.signals ? C.signals(none, new Date(`${T}T10:00:00`)) : []; ok('nobody is asked to set the salary of the Zepto incharge', !sig.some(x => /salary/i.test(x.title || '') && /\bz\b/.test(x.why || '')), sig.map(x => x.title));
ok('without a pay record too', (r => r.zepto === 1 && !r.noPay && r.net === 700)(C.payrollRow(none, none.staff[0], M, T, null)), C.payrollRow(none, none.staff[0], M, T, null));
ok('not asked for the details of an offer letter', C.selfBlank({ roll: 'zepto' }).join() === 'phone,gender,born' && C.selfBlank({}).length === 6);
const f = C.buildFeeds(d, T), F = f.z || (f.find && f.find(x => x.id === 'z')) || {}; ok('their own app: says who pays, no terms, no salary', F.zepto === 1 && !F.terms && Object.values(F.months || {}).every(x => !x.pay || (x.pay.zepto === 1 && !x.pay.rate)), Object.keys(F)); const G = f.o || {}; ok('the other incharge sees the salary', !G.zepto && G.terms, Object.keys(G));

// Zepto's attendance report leaves its own people out, but not an incharge who is in the app.
{ const H = ['primary_store', 'store_name', 'scheduled_date', 'full_name', 'employee_code', 'DOJ', 'employee_role_name', 'user_status', 'muster_status', 'muster_payable', 'packman_work_hours', 'thor_work_hours'], r = (name, code, role) => ['BLR-Test', 'BLR-Test', '2026-06-01', name, code, '2026-01-01', role, 'ACTIVE', 'P', '1.0', 9, 8];
  const e = D({ staff: [P('z', 'si', { name: 'Irfan Khan', roll: 'zepto' }), P('o', 'si', { name: 'Own Lead' })] }), p = planAtt(e, st, readAtt([H, r('Irfan Khan', 'EMP1', 'DH_Shift Incharge'), r('Dina Boss', 'EMP2', 'DH_Store Manager'), r('Flex One', 'EMP3', 'FLEX_Packer'), r('Own Lead', 'EMP4', 'FR_Shift Incharge')], T), { today: T });
  ok('Zepto’s report: the incharge whom Zepto pays gets the days too', p.people.map(x => x.s.id).sort().join() === 'o,z' && !p.extra.length, [p.people.map(x => x.s.id), p.extra]); ok('the rest of Zepto’s own people stay out, and are counted', p.own === 2, p.own); }
// A store manager on Zepto's payroll: nothing from us, apart from a bonus. And people added before the app asked who pays.
{ const e = D({ staff: [P('z', 'other', { job: 'Store Manager', roll: 'zepto' }), P('o', 'other', { job: 'Store Manager', roll: '' }), P('m', 'si', { roll: 'zepto' }), P('n', 'si'), P('q', 'other'), P('w', 'other')], managers: { q: { at: 1 } } }), at = new Date(`${T}T10:00:00`), S = id => e.staff.find(x => x.id === id), R = (s, i = null, x = e) => C.payrollRow(x, x.staff.find(p => p.id === s), M, T, i);
  const zm = R('z'); ok('a manager whom Zepto pays: only the bonus of the owner', zm.zepto === 1 && zm.rate === 0 && zm.base === 0 && zm.extra === 0 && zm.net === 700 && !zm.noPay && sum(zm) === zm.net, zm);
  const bare = R('z', null, { ...e, advances: [] }); ok('and without a bonus, nothing at all', bare.gross === 0 && bare.net === 0 && bare.cost === 0 && bare.pf + bare.esi + bare.pt === 0, bare);
  ok('a manager on our payroll gets the whole salary', R('o').rate === 30000 && !R('o').zepto, R('o'));
  ok('who can be on Zepto’s payroll: incharges and managers, nobody else', ['z', 'o', 'm', 'n', 'q'].every(i => C.canRoll(e, S(i))) && !C.canRoll(e, S('w')) && !C.canRoll(e, P('g', 'guard')) && !C.canRoll(e, null));
  ok('nobody has said it yet: only where the answer is missing', ['n', 'q'].every(i => C.rollOpen(e, S(i))) && !['z', 'o', 'm', 'w'].some(i => C.rollOpen(e, S(i))) && !C.rollOpen(e, { ...S('n'), active: false }));
  ok('nothing due: the manager, not the incharge with the incentives', C.nothingDue(S('z')) && !C.nothingDue(S('m')) && !C.nothingDue(S('o')) && !C.nothingDue(null));
  ok('until it is said, the salary counts as ours', R('n').rate === 30000 && !R('n').zepto);
  const L = C.signals(e, at).filter(x => x.rule === 'nopay'), who = L.find(x => /^Who pays/.test(x.title)); ok('the owner is asked about both, in one line', !!who && /2 people/.test(who.title) && /\bn\b/.test(who.why) && /\bq\b/.test(who.why) && who.act.go === 'pays', L.map(x => [x.title, x.why]));
  ok('and "no salary set" does not name them too', L.length === 2 && /^1 person has/.test(L.find(x => x !== who).title), L.map(x => x.title));
  const said = { ...e, staff: e.staff.map(s => (C.rollOpen(e, s) ? { ...s, roll: 'zepto' } : s)) }; ok('answered: the question is gone', !C.signals(said, at).some(x => /^Who pays/.test(x.title)));
  ok('no money, no question: a manager is not asked', !C.signals({ ...e, noMoney: true }, at).some(x => x.rule === 'nopay'));
  ok('PAN and bank: not needed from someone who gets nothing from us', !C.idsLeft({}, S('z')).length && C.idsLeft({}, S('m')).length === 3 && C.idsLeft({}, S('o')).length === 3 && C.idsLeft({}).length === 3 && C.selfNeed([], {}, S('z')).length === 0 && C.selfNeed(['phone', 'edu'], {}, S('z')).join() === 'phone' && C.selfNeed([], {}, S('m')).join() === 'pan,aadhaar,bank');
  const F = C.buildFeeds(e, T); ok('their own app: the manager has no salary, no terms, and no weeks', F.z.zepto === 1 && !F.z.terms && F.z.months[M].pay.net === 700 && !F.z.months[M].pay.rate && !F.o.zepto && !!F.o.terms, [F.z.months[M], F.z.terms]);
  const day1 = D({ staff: [P('z', 'other', { job: 'Store Manager', roll: 'zepto', rollFrom: '2026-06-16' })], advances: [] }), half = R('z', null, day1); ok('Zepto pays the manager from the 16th: 15 days of salary from us', half.zepto === 2 && half.base === 15000 && sum(half) === half.net, half); }
{ const e = { managers: { a: { at: 1 } } }, J = x => C.jobOf(e, x); ok('someone made manager later is called Store Manager, not Other', J({ id: 'a', team: 'other' }) === 'Store Manager' && J({ id: 'a', team: 'other', job: 'Assistant Manager' }) === 'Assistant Manager' && J({ id: 'b', team: 'other' }) === 'Other' && J({ id: 'b', team: 'packer' }) === 'Packer' && C.jobOf({}, { team: 'house' }) === 'Housekeeping'); }
{ const { lettersFields } = await import('../app/js/letter.js'), e = { ...D(), managers: { a: { at: 1 } } }, F = id => lettersFields(e, P(id, 'other'), {}, T).designation; ok('and the offer letter says so too', F('a') === 'Store Manager' && F('b') !== 'Store Manager', [F('a'), F('b')]); }
console.log(bad ? `${bad} of ${n} FAILED` : `${n} checks, ALL PASS`); process.exit(bad ? 1 : 0);
