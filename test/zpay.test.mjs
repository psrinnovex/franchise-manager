// What Zepto pays for each person, next to what the person costs. All names and numbers are made up.
import * as C from '../app/js/core.js'; import * as Z from '../app/js/zpay.js'; import * as K from '../app/js/books.js';
let n = 0, bad = 0; const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b), ok = (t, a, b = true) => { n++; if (eq(a, b)) return console.log('ok', t); bad++; console.log('FAIL', t, '\n   got ', JSON.stringify(a), '\n   want', JSON.stringify(b)); };
const cfg = C.mergeCfg({ ptOn: false, divisor: 'month' }), st = { id: 's1', name: 'Test Store', active: true, since: '2026-11-21', payFrom: '2026-11-21', shifts: C.DEFAULT_SHIFTS }, SP = { from: '2026-11-21', to: '2026-12-20' }, late = '2027-01-25';   // 30 days
const RATES = { packer: { pay: 18000, att: 600 }, putaway: { pay: 18000, att: 600 }, ret: { pay: 18000, att: 600 }, si: { pay: 24000 }, house: { pay: 10500 }, guard: { pay: 16500 } }, man = Z.newRates(null, RATES, false, '');
const P = (id, team, x = {}) => ({ id, name: id, team, shift: '', storeId: 's1', active: true, joined: '2026-01-01', ...x });
const run = (from, to, a) => Object.fromEntries(C.datesIn({ from, to }).map(d => [d, a])), full = run(SP.from, SP.to, 'P'), long = run(SP.from, '2026-12-31', 'P');   // `long` has all of December too, the month of housekeeping and security
const D = (staff, marks, pay, x = {}) => { const by = {}; for (const [id, M] of Object.entries(marks)) for (const [d, a] of Object.entries(M)) (by[d] ||= {})[id] = { a, z: a === 'O' ? 'WO' : a, p: a === 'P' ? 1 : a === 'H' ? 0.5 : 0 }; return { stores: [st], staff, days: Object.keys(by).sort().map(d => ({ id: `s1_${d}`, storeId: 's1', date: d, att: by[d] })), pay, money: { s1: { man } }, costs: [], payouts: [], advances: [], warnings: [], licences: [], tasks: [], closed: {}, letters: {}, replies: [], wages: {}, final: {}, wins: {}, rosters: {}, bills: {}, invoices: {}, biz: {}, ids: {}, managers: {}, tickets: [], cfg, ...x }; };
const save = (d, m = '2026-12', today = late) => Z.saving(d, 's1', m, today, C.payroll(d, 's1', m, m >= C.payMonth(cfg, today) ? today : null)), one = (marks, team = 'packer', amount = 17500, x = {}, dx = {}) => save(D([P('a', team, x)], { a: marks }, { a: { mode: 'monthly', amount } }, dx)).rows[0], num = r => [r.give, r.cost, r.left];

// A full month.
ok('a packer on 17,500, there every day: 18,600 comes, 1,100 is left', num(one(full)), [18600, 17500, 1100]);
for (const [team, pay, want] of [['putaway', 18000, 600], ['ret', 26000, -7400], ['si', 24000, 0], ['house', 13000, -2500], ['guard', 17000, -500]]) ok(`${team}: what is left in a full month`, one(C.SUPPORT.includes(team) ? long : full, team, pay).left, want);
{ const r = one(full, 'other', 15000); ok('no rate for this work: the whole salary is a cost', [r.kind, ...num(r)], ['none', 0, 15000, -15000]); }

// By attendance: 18,000 ÷ 30 = 600 a day from Zepto, and (17,500 − 1,000) ÷ 30 = 550 from us.
{ const r = one({ ...full, '2026-12-01': 'A' }); ok('one absence: 600 for the day and the bonus of 600 are gone, and we do not pay 500 of the 1,000', [r.z.base, r.z.att, r.z.lost, r.give, r.cost], [17400, 0, 600, 17400, 17500 - 500]); }
ok('weekly offs are paid', one({ ...full, '2026-11-29': 'O', '2026-12-06': 'O' }).give, 18600);
{ const r = one({ ...full, '2026-12-01': 'H' }); ok('half a day is half, and keeps the bonus', [r.z.base, r.z.att, r.z.paid], [17700, 600, 29.5]); }
{ const x = { ...full }; delete x['2026-12-01']; const r = one(x); ok('a day that is not reported is paid on neither side. We keep our whole bonus', [r.z.base, r.z.att, r.z.lost, r.cost], [18000 / 30 * 29, 600 / 30 * 29, 0, 550 * 29 + 1000]); }
{ const x = { ...full, '2026-12-01': 'L' }, r = one(x), y = one(x, 'packer', 17500, {}, { money: { s1: { man: Z.newRates(null, RATES, true, '') } } }); ok('paid leave: we pay it, Zepto does not', [r.r.at.L, r.z.off, r.z.away, r.give, r.cost], [1, 1, 1, 17400, 17500]); ok('unless the owner says that Zepto pays it too', [y.give, y.cost, y.z.off], [18600, 17500, 0]); }
{ const r = one(run('2026-12-06', SP.to, 'P'), 'packer', 17500, { joined: '2026-12-06' }); ok('joined on the 6th: half of everything, but we give the whole bonus', num(r), [9300, 8250 + 1000, 50]); }
{ const r = one(run(SP.from, '2026-12-05', 'P'), 'packer', 17500, { active: false, left: '2026-12-05' }); ok('left on the 5th: half of everything', num(r), [9300, 8750, 550]); }
ok('absent the whole month: nothing on both sides', num(one(run(SP.from, SP.to, 'A'))), [0, 0, 0]);

// On Zepto's payroll, prizes, no salary yet.
ok('Zepto pays the incharge directly: nothing comes to us and nothing is due', (r => [r.kind, ...num(r)])(one(full, 'si', 24000, { roll: 'zepto' })), ['zepto', 0, 0, 0]);
{ const r = one(full, 'si', 24000, { roll: 'zepto', rollFrom: '2026-12-06' }); ok('moved to Zepto on the 6th: only our 15 days, on both sides', [r.kind, r.half, ...num(r)], ['ok', true, 12000, 12000, 0]); }
{ const d = D([P('a', 'packer'), P('b', 'packer')], { a: full, b: full }, { a: { mode: 'monthly', amount: 17500 } }), x = save(d); ok('no salary set: left out on both sides, so it does not look like money saved', [x.open, x.give, x.cost, x.left], [1, 18600, 17500, 1100]); }
{ const d = D([P('a', 'packer')], { a: full }, { a: { mode: 'monthly', amount: 18000 } }, { advances: [{ id: 'x', staffId: 'a', month: '2026-12', kind: 'bonus', amount: 700 }, { id: 'y', staffId: 'a', month: '2026-12', kind: 'advance', amount: 5000 }] }), x = save(d), r = x.rows[0]; ok('a bonus is a cost. An advance is not, it was paid before', [r.sal, r.more, r.cost, r.left], [18000, 700, 18700, -100]); }

// The rates change.
{ const v = Z.newRates(man, { ...RATES, packer: { pay: 21000, att: 700 } }, false, '2026-12-06'), d = m => D([P('a', 'packer')], { a: full }, { a: { mode: 'monthly', amount: 17500 } }, { money: { s1: { man: m } } }); ok('new rates from the 6th: the days before keep the old ones', [v.hist.length, v.from, save(d(v)).rows[0].z.base, save(d(v)).rows[0].z.att], [1, '2026-12-06', 9000 + 10500, 650]);
  ok('the rate of a day', ['2026-12-05', '2026-12-06'].map(x => Z.rateFor(d(v), 's1', 'packer', x).pay), [18000, 21000]);
  ok('saved again without a change: nothing new is kept', Z.newRates(v, { ...RATES, packer: { pay: 21000, att: 700 } }, false, '2026-12-06'), v);
  ok('only the day is changed: the same amounts start on the new day', (w => [w.from, w.hist.length, w.r.packer.pay])(Z.newRates(v, { ...RATES, packer: { pay: 21000, att: 700 } }, false, '2027-01-01')), ['2027-01-01', 1, 21000]);
  ok('a correction without a date holds from the beginning', (w => [w.from, w.hist.length, w.r.packer.pay])(Z.newRates(v, RATES, false, '')), ['', 0, 18000]);
  ok('a second change on the same day replaces the first', (w => [w.from, w.hist.length, w.r.packer.pay])(Z.newRates(v, { ...RATES, packer: { pay: 22000, att: 0 } }, false, '2026-12-06')), ['2026-12-06', 1, 22000]);
  const turned = m => ({ leave: m.leave, r: Object.fromEntries(Object.entries(m.r).reverse().map(([t, x]) => [t, { att: x.att, pay: x.pay }])) });
  ok('the same amounts in another order are the same', [Z.sameRates(man, turned(man)), Z.sameRates(man, { ...turned(man), leave: true }), Z.sameRates(man, v)], [true, false, false]);
  ok('empty and zero rates are not kept', Object.keys(Z.newRates(null, { packer: { pay: 100, att: null }, si: { pay: 0, att: 500 }, guard: {} }, false, '').r), ['packer']); }
ok('no rates: said so', (x => [x.on, x.give])(save(D([P('a', 'packer')], { a: full }, { a: { amount: 17500 } }, { money: {} }))), [false, 0]);

// The running month: only the days so far.
{ const d = D([P('a', 'packer')], { a: run(SP.from, '2026-12-05', 'P') }, { a: { mode: 'monthly', amount: 18000 } }), x = save(d, '2026-12', '2026-12-05'); ok('the salary month is running: 15 of 30 days and the whole bonus on both sides', [x.run, x.give, x.cost], [true, 9000 + 600, 8500 + 1000]); }

// Many random months: with our own salary as Zepto's rate and paid leave paid by Zepto, both engines must agree to the rupee. The bonus and the absent days differ. An absent day is a paid day with us, and from the third on it is taken off (`absCut`). After a day away Zepto gives none of it, and we pay what is left of it.  Who joined in the month, or has days that nobody reported, has a part of it from Zepto, and the whole of it from us.
{ let seed = 11; const r = k => { seed = (seed * 16807) % 2147483647; return seed % k; }; let same = 0, sums = 0; const N = 400;
  for (let i = 0; i < N; i++) {
    const amount = 12000 + r(20) * 500, att = r(3) * 500, M = {}, x = { joined: r(3) ? '2026-01-01' : C.addDays(SP.from, r(25)) }; if (!r(4)) { x.left = C.addDays(SP.to, -r(20)); x.active = false; } if (x.left && x.left < x.joined) { delete x.left; x.active = true; }
    for (const d of C.datesIn(SP)) { const a = 'PPPPPPPPPPOHAL-'[r(15)]; if (a !== '-') M[d] = a; } const ups = r(3) === 0, day = C.addDays(SP.from, 1 + r(28)), p1 = { mode: 'monthly', amount, att }, p2 = { mode: 'monthly', amount: amount + 1500, att }, rt = (p, a) => ({ packer: { pay: p - a, att: a } });
    const pay = ups ? C.newPay(p1, p2, day) : p1, m1 = Z.newRates(null, rt(amount, att), true, ''), m2 = ups ? Z.newRates(m1, rt(amount + 1500, att), true, day) : m1, d = D([P('a', 'packer', x)], { a: M }, { a: pay }, { money: { s1: { man: m2 } } }), L = save(d); if (!L.rows.length) { same++; sums++; continue; } const q = L.rows[0];
    const long = C.diffDays(q.z.from, q.z.to) + 1, own = ((x.joined > SP.from ? (C.diffDays(x.joined, SP.to) + 1) / 30 : 1) * (long - q.r.unmarked)) / long; if (q.r.unAtt) { same++; sums++; continue; } const ours = (q.r.att + q.r.attLost) * own, some = q.r.offN > 0, gone = q.r.pays ? C.sum(Object.entries(C.attendance(d, 'a', q.z.from, q.z.to).days).filter(v => 'AU'.includes(v[1])).map(([k]) => (amount + (ups && k >= day ? 1500 : 0) - att) / 30)) : 0; if (Math.abs(q.z.base + gone - q.r.base) <= 1 && (some ? q.z.att === 0 && Math.abs(q.z.lost - ours) <= 1 : Math.abs(q.z.att - q.r.att * own) <= 1)) same++; else if (same + 5 > i) console.log('   differs', JSON.stringify({ x, M, amount, att, ups, day, z: q.z, r: q.r }).slice(0, 900)); if (Math.abs(q.left + gone - C.num(q.r.absCut) + q.r.att - (some ? 0 : q.r.att * own)) <= 2 && L.left === L.give - L.cost) sums++;
  } ok(`${N} random months: the same rules as the salary list`, [same, sums], [N, N]); }

// Everyone together, by the work they do.
{ const team = [P('a', 'packer'), P('b', 'packer'), P('c', 'ret'), P('d', 'house'), P('e', 'si', { roll: 'zepto' })], marks = Object.fromEntries(team.map(s => [s.id, C.isSupport(s) ? long : full])), pay = { a: { amount: 17000 }, b: { amount: 18600 }, c: { amount: 26000 }, d: { amount: 13000 } }, d = D(team, marks, pay), x = save(d), t = Z.byTeam(x.rows);
  ok('the parts add up', [x.give, x.cost, x.left, x.base + x.att, x.sal + x.prize + x.ot + x.more + x.er - x.less, x.short, x.zepto], [66300, 74600, -8300, 66300, 74600, 2, 1]); ok('by the work they do, in the usual order', t.map(y => [y.team, y.n, y.left]), [['packer', 2, 1600], ['si', 1, 0], ['ret', 1, -7400], ['house', 1, -2500]]);
  ok('what we pay is the salary list, to the rupee', x.cost, C.payroll(d, 's1', '2026-12', null).cost);
  const w = Z.wholeMonth({ ...d, days: [], staff: [...team, P('f', 'packer'), P('g', 'packer', { active: false, left: '2026-12-01' }), P('h', 'packer', { joined: '2027-03-01' })] }, 's1', '2026-12-20'); ok('a whole month, from the people and salaries of today and without any day. Housekeeping has 5 Sundays that are not paid', [w.n, w.open, w.give, w.cost, w.left], [6, 1, 66300, 74600 - 2167, 66300 - 74600 + 2167]);
  const up = Z.wholeMonth({ ...d, pay: { ...pay, a: C.newPay({ mode: 'monthly', amount: 17000 }, { mode: 'monthly', amount: 18000 }, '2026-12-10') } }, 's1', '2026-12-20'); ok('it has the salary of today, not half of the old one', up.rows.find(r => r.id === 'a').cost, 18000);
  ok('someone paid by the day costs the days without the Sundays', Z.wholeMonth(D([P('a', 'packer')], {}, { a: { mode: 'daily', amount: 800 } }), 's1', '2026-12-20').cost, 800 * C.datesIn(SP).filter(x => C.toDate(x).getDay()).length); }

// The calendar month, for the profit.
{ const long = run('2026-11-21', '2027-01-20', 'P'), team = [P('a', 'packer'), P('b', 'packer')], pay = { a: { amount: 17500 }, b: { amount: 17500 } }, all = D(team, { a: long, b: long }, pay), bill = (net, plus = {}, minus = {}) => ({ bills: { 's1_2026-12': { storeId: 's1', month: '2026-12', net, plus, minus } } });
  const D1 = { ...all, ...bill(200000, { man: 34000, inc: 1200 }, { manr: 500 }) }, p = K.profit(D1, 's1', '2026-12', late), x = Z.inMonth(D1, 's1', '2026-12', late, p); const sal = K.earned(D1, p, late).sum; ok('December: a full month of rates, and the salary for the same days', [x.from, x.to, x.give, x.cost === sal, x.left === 37200 - sal], ['2026-12-01', '2026-12-31', 37200, true, true]);
  ok('beside Zepto’s own bill', [x.bill.sum, x.bill.gap, x.bill.part], [34700, -2500, false]); ok('the rates never change the profit', [p.profit, p.income], (q => [q.profit, q.income])(K.profit({ ...D1, money: {} }, 's1', '2026-12', late)));
  const y = K.profit(all, 's1', '2026-12', late), z = Z.inMonth(all, 's1', '2026-12', late, y); ok('without a bill there is no profit, but what the staff leaves is known', [y.ready, z.give, z.bill], [false, 37200, null]);
  const nov = K.profit(all, 's1', '2026-11', late), v = Z.inMonth(all, 's1', '2026-11', late, nov); ok('the first month: only from the day the salaries count', [v.from, v.to, v.give], ['2026-11-21', '2026-11-30', 12400]);
  const now = '2026-12-10', dn = D(team, { a: run('2026-11-21', now, 'P'), b: run('2026-11-21', now, 'P') }, pay), r = Z.inMonth(dn, 's1', '2026-12', now, K.profit(dn, 's1', '2026-12', now)); ok('the running month: ten days', [r.to, r.give], [now, 2 * Math.round(18000 / 31 * 10) + 2 * Math.round(600 / 31 * 10)]);
  ok('a salary list typed by hand: nothing is said', Z.inMonth({ ...all, bills: { 's1_2026-12': { storeId: 's1', month: '2026-12', net: 200000, hand: 90000 } } }, 's1', '2026-12', late, K.profit({ ...all, bills: { 's1_2026-12': { storeId: 's1', month: '2026-12', net: 200000, hand: 90000 } } }, 's1', '2026-12', late)), null); }

// Private: nothing of it reaches the staff app, and a record that only has other things in it stays as it was.
{ const odd = { packer: { pay: 34567, att: 789 }, si: { pay: 45678, att: 891 } }, d = D([P('a', 'packer'), P('i', 'si')], { a: full, i: full }, { a: { amount: 17500 }, i: { amount: 24000 } }, { money: { s1: { man: Z.newRates(null, odd, false, '') } }, policy: null, feed: {}, notices: [], handled: {} }), F = JSON.stringify(C.buildFeeds(d, late)); ok('no rate is in what a phone of the staff gets', [/34567|45678|\b789\b|\b891\b|"man"/.test(F), F.length > 500], [false, true]); }
console.log(`${n - bad} of ${n} checks${bad ? '' : ', ALL PASS'}`); process.exit(bad ? 1 : 0);
