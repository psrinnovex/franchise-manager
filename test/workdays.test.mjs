// The salary for the working days, as the owner decided on 29 December 2026. All names are made up.
// Everyone: paid days (present + absent + weekly off + paid leave, half for a half day) × the pay of a day. The first 2 days absent only take 500 each from the bonus, and from the 3rd on each one takes one day: 11 absent are 9 days.
// A shift incharge: present + weekly off + half days. Housekeeping and security: only the days they came. Nothing more is cut from either.
// December is 21 November to 20 December, 30 days. For housekeeping and security it is the month of the calendar, 1 to 31 December.
import * as C from '../app/js/core.js';
let n = 0, bad = 0; const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b), ok = (t, a, b = true) => { n++; if (eq(a, b)) return console.log('ok', t); bad++; console.log('FAIL', t, '\n   got ', JSON.stringify(a), '\n   want', JSON.stringify(b)); };
const cfg = C.mergeCfg({ ptOn: false, divisor: 'month' }), F = '2026-11-21', T = '2026-12-20', DEC = '2026-12', st = { id: 's1', name: 'Test Store', active: true, since: F, payFrom: F, shifts: C.DEFAULT_SHIFTS }, days = C.datesIn({ from: F, to: T });
const REP = { P: ['P', 1], H: ['HD', 0.5], A: ['A', 0], O: ['WO', 0], L: ['L', 0] }, SUP = ['house', 'guard'], own = team => (SUP.includes(team) ? C.datesIn(C.monthRange(DEC)) : days);
// `seq` has one letter for each day of the month: P, H, A, O, L, or - for a day that nobody reported.
const D = (team, seq, pay, x = {}, s = {}) => ({ stores: [st], staff: [{ id: 'a', name: 'Asha Rao', team, shift: '', storeId: 's1', active: true, joined: '2026-01-01', ...(team === 'si' ? { roll: '' } : {}), ...s }], days: own(team).map((date, i) => ({ id: `s1_${date}`, storeId: 's1', date, ...(!seq[i] || seq[i] === '-' ? {} : SUP.includes(team) ? { support: { a: { a: seq[i] } } } : { att: { a: { a: seq[i], z: REP[seq[i]][0], p: REP[seq[i]][1] } } }) })), pay: { a: typeof pay === 'number' ? { mode: 'monthly', amount: pay } : pay }, money: {}, costs: [], payouts: [], advances: [], warnings: [], licences: [], tasks: [], closed: {}, letters: {}, replies: [], wages: {}, final: {}, wins: {}, rosters: {}, bills: {}, invoices: {}, biz: {}, ids: {}, notices: [], tickets: [], cfg, ...x });
const of = (d, asOf = null) => C.payrollRow(d, d.staff[0], DEC, asOf, null), row = (...x) => of(D(...x)), adds = r => C.sum(C.slipLines(r).map(l => l[1])) === r.net, see = r => C.slipView(r).map(l => l.slice(0, 2)), seq = (...x) => x.map(([a, k]) => a.repeat(k)).join(''), R = Math.round;

// ---- the owner's own example: 9 days after the second absent day. 21,500 is 20,500 base and 1,000 bonus, and a day is 683.33.
{ const r = row('packer', seq(['P', 12], ['H', 1], ['A', 11], ['O', 3], ['-', 3]), 21500), B = 20500 / 30;
  ok('12 present, a half day, 11 absent, 3 weekly offs: line by line', see(r), [['Base salary', 20500], ['Paid days', '26.5 days'], ['Salary for the working days', R(B * 26.5)], ['Absent 11 days', -6150], ['Not reported 3 days', 0], ['Attendance bonus', 1000], ['Attendance bonus cut', -1000]]);
  ok('each line says why', C.slipView(r).slice(1, 4).map(l => l[2]), ['12 present + 0.5 (1 half day) + 11 absent + 3 weekly offs', 'paid days × the pay of a day: 26.5 × ₹683.33', '₹0 for the first 2, then a day of pay for each: 9 × ₹683.33']);
  ok('26.5 paid days less 9 days', [r.net, r.absN, r.absCut, adds(r)], [R(B * 17.5), 9, 6150, true]); }
ok('0 to 11 absent in a full month: the bonus first, then a day each', [0, 1, 2, 3, 4, 11].map(k => row('packer', seq(['P', 26 - k], ['A', k], ['O', 4]), 22000).net), [22000, 21500, 21000, 20300, 19600, 21000 - 9 * 700]);
ok('the same for every team with a bonus', ['packer', 'putaway', 'ret', 'other'].map(t => row(t, seq(['P', 21], ['A', 5], ['O', 4]), 22000).net), Array(4).fill(21000 - 3 * 700));

// ---- a shift incharge: present + weekly off + half days, and no bonus, no cut for an absent day
{ const r = row('si', seq(['P', 20], ['H', 1], ['A', 5], ['O', 4]), { mode: 'monthly', amount: 25000, att: 1000 });
  ok('incharge, 20 present, a half day, 4 weekly offs, 5 absent: 24.5 days', [see(r), r.net, adds(r)], [[['Base salary', 25000], ['Paid days', '24.5 days'], ['Salary for the working days', 20417], ['Absent 5 days', 0]], R(25000 / 30 * 24.5), true]);
  ok('the slip says how', C.slipView(r).slice(1).map(l => l[2]), ['20 present + 0.5 (1 half day) + 4 weekly offs', 'paid days × the pay of a day: 24.5 × ₹833.33', 'not paid']); ok('nobody absent: the whole salary', row('si', seq(['P', 26], ['O', 4]), 25000).net, 25000);
  ok('paid leave is a paid day, more leave than that is not', [1, 2].map(k => (r => [r.net, r.at.L, r.at.U])(row('si', seq(['P', 26 - k], ['L', k], ['O', 4]), 30000))), [[30000, 1, 0], [29000, 1, 1]]); }

// ---- housekeeping and security: only the days they came
for (const team of SUP) { const r = row(team, seq(['P', 21], ['H', 1], ['A', 4], ['O', 4], ['L', 1]), 15500);   // 31 days, 500 a day
  ok(`${team}: 21 present and a half day are 21.5 days, and nothing else is paid`, [see(r), r.net, adds(r)], [[['Base salary', 15500], ['Paid days', '21.5 days'], ['Salary for the working days', 10750], ['Absent 4 days', 0], ['Weekly off, 4 days', 0], ['Leave, 1 day', 0]], 10750, true]);
  ok(`${team}: a usual weekly off is not paid either`, (r => [r.at.O, C.paidDays(r), r.net])(row(team, own(team).map(d => (C.toDate(d).getDay() ? 'P' : '-')).join(''), 15500, {}, { off: '0' })), [4, 27, 13500]);
  ok(`${team}: every day at work is the whole salary, 5 days are 5 days`, [31, 5].map(k => row(team, seq(['P', k]), 15500).net), [15500, 2500]); ok(`${team}: a bonus typed before is no bonus`, (r => [r.att, r.attLost, r.net])(row(team, seq(['P', 30], ['A', 1]), { mode: 'monthly', amount: 15500, att: 1000 })), [0, 0, 15000]);
  ok(`${team}: paid by the day, the same days`, (r => [r.net, C.paidDays(r), adds(r)])(row(team, seq(['P', 21], ['H', 1], ['A', 4], ['O', 4], ['L', 1]), { mode: 'daily', amount: 500 })), [10750, 21.5, true]);
  const d = D(team, seq(['P', 10], ['O', 2], ['A', 2]), 15500); d.days[0].support.a.ot = 8; d.advances = [{ staffId: 'a', month: DEC, amount: 1000 }]; const q = C.supportRows(d, 's1', DEC, '2027-01-02')[0]; ok(`${team}: overtime and an advance as before`, [q.base, q.ot > 0, q.net, adds(q)], [5000, true, 5000 + q.ot - 1000, true]); }

// ---- who did not come on a single day gets nothing, whatever the team
ok('never came: absent and weekly offs are not paid', ['packer', 'si', 'house', 'guard'].map(t => (r => [r.net, C.paidDays(r), r.absCut, adds(r)])(row(t, seq(['A', 5], ['O', 2]), 22000))), Array(4).fill([0, 0, 0, true]));
ok('the slip says why', C.slipView(row('packer', seq(['A', 5], ['O', 2]), 22000)).find(l => l[0].startsWith('Absent')).slice(0, 3), ['Absent 5 days', 0, 'no day at work, so nothing is paid']); ok('with one day at work they count', row('packer', seq(['A', 5], ['O', 2], ['P', 1]), 22000).net, 700 * (8 - 3));

// ---- any month, by hand from the marks alone, and the costs of its parts together are the whole
{ let seed = 5; const rnd = k => (seed = (seed * 16807) % 2147483647) % k, wrong = [], part = []; let c = 0;
  for (let i = 0; i < 400; i++) for (const team of ['packer', 'si', 'house', 'guard']) {
    const mine = own(team), s = mine.map(() => 'PPPPPPPOHAA-'[rnd(12)]).join(''), amount = 12000 + rnd(30) * 500, d = D(team, s, amount), r = of(d), k = a => [...s].filter(x => x === a).length, came = k('P') + k('H') > 0, bonus = team === 'packer' ? 1000 : 0, one = (amount - bonus) / mine.length, A = k('A');
    const want = !came ? 0 : team === 'packer' ? one * (k('P') + k('H') / 2 + k('O') + A - Math.max(0, A - 2)) + 1000 - 500 * Math.min(2, A) : one * (k('P') + k('H') / 2 + (team === 'si' ? k('O') : 0)); c++;
    if (Math.abs(r.net - want) > 1 || !adds(r) || r.fix !== r.base + r.cut + r.un || r.absCut > r.base || r.unmarked !== k('-')) wrong.push([team, s, amount, r.net, want]);
    const F = mine[0], T = mine[mine.length - 1], at = mine[1 + rnd(28)], cost = (from, to) => (q => q.base - q.absCut)(C.payrollRow(d, d.staff[0], DEC, to, null, from, { from: F, to: T }, true)); if (Math.abs(cost(F, C.addDays(at, -1)) + cost(at, T) - (r.base - r.absCut)) > 1.01) part.push([team, s, at]);
  } ok(`${c} made-up months of four teams, worked out by hand`, wrong.slice(0, 3), []); ok('cut in two on any day, the costs are the same', part.slice(0, 3), []); }

// ---- the staff app and the list have the same, and a month that was closed before keeps its lines
{ const d = D('packer', seq(['P', 12], ['H', 1], ['A', 11], ['O', 3], ['-', 3]), 21500), r = of(d), p = C.buildFeeds(d, '2026-12-28').a.months[DEC].pay, L = C.listLines([r, r]);
  ok('their own app', [p.net, p.base, p.absCut, p.absN, p.pays, C.paidDays(p), C.paidSum(p)], [r.net, r.base, 6150, 9, 'PHAOL', 26.5, '26.5 × ₹683.33']); ok('the list', L.map(l => l.slice(0, 2)), [['Base salaries', 41000], ['Salary for the working days', 2 * r.base], ['Absent, 22 days in all', -12300], ['Not reported, 6 days in all', 0], ['Attendance bonuses', 2000], ['Attendance bonus cut', -2000]]);
  const never = C.buildFeeds(D('packer', seq(['A', 5]), 21500), '2026-12-28').a.months[DEC].pay; ok('who never came: it is in their app too', [never.pays, never.net], ['', 0]);
  const { pays, ...old } = { ...r, base: 10592, came: 8542, absCut: 6150, net: 4442 }; ok('closed under the rule before: its lines and its pay stay', [C.slipLines(old).slice(0, 3), adds(old), C.paidDays(old)], [[['Salary for 12.5 working days', 8542], ['Weekly off, 3 days', 2050], ['Absent 11 days, 9 days of pay cut', -6150]], true, 26.5]); }
// PF and ESI, if an owner turns them on, are for what was earned: not for the absent days that are cut again.
{ const c = { ...cfg, cuts: 1 }, r = of(D('packer', seq(['P', 21], ['A', 5], ['O', 4]), { mode: 'monthly', amount: 13000, pf: true, esi: true }, { cfg: c })), e = 12000 - 3 * 400; ok('PF and ESI for 27 of 30 days', [r.pf, r.esi, adds(r)], [R(e * c.pfEmp / 100), Math.ceil(e * c.esiEmp / 100 - 1e-9), true]); }
console.log(`${n} checks, ${bad ? bad + ' FAILED' : 'ALL PASS'}`); process.exit(bad ? 1 : 0);
