import * as C from '../app/js/core.js';
import { sample } from '../app/js/sample.js';
import assert from 'node:assert/strict';
const near = (a, b, e = 0.51) => assert.ok(Math.abs(a - b) <= e, `${a} vs ${b}`);
const base = () => ({ stores: [{ id: 'x', name: 'X', since: '2026-12-01' }], staff: [], days: [], pay: {}, money: {}, costs: [], payouts: [], advances: [], warnings: [], licences: [], tasks: [], closed: {}, letters: {}, replies: [], cfg: C.mergeCfg({ payEnd: 0, payDay: 7, cuts: true, divisor: 'month', attBonus: 0 }) });

// 1. Packer scores by hand: A 960 items/8h = 120 IPP, 50 orders, 0 wrong. B 720/8 = 90 IPP, 40 orders, 2 wrong (2.78 per 1000)
{ const D = base();
  D.staff = [['a', 'packer'], ['b', 'packer'], ['c', 'si'], ['d', 'putaway']].map(([id, team]) => ({ id, name: id, team, storeId: 'x', shift: 'Morning' }));
  const sh = { done: 1, late: 9, stockCounted: 200, stockWrong: 4, people: { a: { a: 'P', items: 960, orders: 50, defects: 0 }, b: { a: 'P', items: 720, orders: 40, defects: 2 }, c: { a: 'P' }, d: { a: 'P', units: 2000, binErrors: 4, latePct: 5 } } };
  const s = C.scoreShift(D, D.stores[0], 'Morning', sh), t = C.totals(D, D.stores[0], 'Morning', sh);
  near(s.a.total, 100, .01); near(s.b.total, (40 - 5 * 2 / 720 * 1000) + 22.5 + 24, .01);
  assert.equal(t.items, 1680); assert.equal(t.orders, 90); near(t.ipp, 105, .01); near(t.ontime, 90, .01); near(t.per1000, 1.19, .01); near(t.mismatch, 2, .01);
  near(s.c.total, ((25 * (1 - 1.190476 / 8) + 15 + 20 * (0.5 + 0.8) / 2) / 60) * 100, .01);   // the incharge: defects 25, IPP 15, store 20 (on time 90 against 95, stock 2% off)
  near(s.d.total, 30 + 25 + 30, .01); }

// 2. Salary by hand: 18600 a month, 31-day month, 2 absent, 1 half day, 4 h overtime, PF and ESI on
{ const D = base(); D.staff = [{ id: 'a', name: 'A', team: 'other', storeId: 'x', shift: 'Morning' }]; D.pay.a = { mode: 'monthly', amount: 18600, pf: true, esi: true };
  for (let i = 1; i <= 31; i++) D.days.push({ storeId: 'x', date: `2026-12-${String(i).padStart(2, '0')}`, shifts: { Morning: { people: { a: { a: i < 3 ? 'A' : i === 3 ? 'H' : i % 7 === 0 ? 'O' : 'P', ot: i === 10 ? 4 : 0 } } } } });
  D.advances = [{ staffId: 'a', month: '2026-12', amount: 1000 }];
  const r = C.payrollRow(D, D.staff[0], '2026-12', '2026-12-31', 0);
  const b = 18600 - 600 * 2.5, ot = 4 * 18600 / 26 / 8 * 2, g = b + ot;
  assert.equal(r.base, b); assert.equal(r.cut, 1500); assert.equal(r.ot, Math.round(ot)); assert.equal(r.pf, Math.round(b * .12)); assert.equal(r.esi, Math.ceil(g * .0075)); assert.equal(r.unmarked, 0);
  assert.equal(r.net, Math.round(g) - r.pf - r.esi - 1000); assert.equal(r.er, Math.round(b * .13) + Math.ceil(g * .0325 - 1e-9));
  D.pay.a = { mode: 'daily', amount: 700 }; const d = C.payrollRow(D, D.staff[0], '2026-12', '2026-12-31', 0); assert.equal(d.base, 700 * (31 - 2 - 1 - 4 + .5));
  D.staff[0].joined = '2026-12-16'; D.pay.a = { mode: 'monthly', amount: 31000 }; assert.equal(C.payrollRow(D, D.staff[0], '2026-12', '2026-12-31', 0).base, 16000 - 0); }

// 3. Profit by hand: 10 days, 100 orders a day at 20, rent 62000, stock loss 50 a day half ours, one 700 cost, today the 10th
{ const D = base(); D.staff = [{ id: 'a', name: 'A', team: 'other', storeId: 'x' }]; D.pay.a = { mode: 'monthly', amount: 3100 }; D.money.x = { perOrder: 20, lossShare: 50, costs: [{ name: 'Rent', amount: 62000 }] };
  for (let i = 1; i <= 10; i++) D.days.push({ storeId: 'x', date: `2026-12-${String(i).padStart(2, '0')}`, shifts: { Morning: { done: 1, orders: 100, stockLoss: 50, people: {} } } });
  D.costs = [{ storeId: 'x', name: 'Repair', amount: 700, date: '2026-12-04' }];
  const p = C.profit(D, 'x', '2026-12', '2026-12-10');
  near(p.income, 20000); near(p.salary, 1000); near(p.costs, 1000 + 20000 + 700 + 250); near(p.profit, -1950); near(p.projected, -1950 / 10 * 31);
  assert.equal(p.breakEven, Math.ceil((3100 + 62000 + 700) / (20 - .25) / 31));
  D.money.x.minimum = 93000; near(C.profit(D, 'x', '2026-12', '2026-12-10').income, 30000);
  D.money.x.minimum = 0; const c = C.payoutCheck(D, { storeId: 'x', from: '2026-12-01', to: '2026-12-07', received: 13000, deducted: 400 }); near(c.expected, 14000); near(c.gap, 600); assert.equal(c.missing, 0); }

// 3b. Same store, but it joins the app on the 6th: only 5 days of income and cost count
{ const D = base(); D.stores[0].since = '2026-12-06'; D.staff = [{ id: 'a', name: 'A', team: 'other', storeId: 'x' }]; D.pay.a = { mode: 'monthly', amount: 3100 }; D.money.x = { perOrder: 20, costs: [{ name: 'Rent', amount: 62000 }] };
  for (let i = 6; i <= 10; i++) D.days.push({ storeId: 'x', date: `2026-12-${String(i).padStart(2, '0')}`, shifts: { Morning: { done: 1, orders: 100, people: {} } } });
  const p = C.profit(D, 'x', '2026-12', '2026-12-10'); near(p.income, 10000); near(p.salary, 500); near(p.costs, 500 + 10000); near(p.profit, -500); near(p.projected, -3100); near(C.payroll(D, 'x', '2026-12', '2026-12-31').net, 3100); }

// 4. Rules fire, and stop when switched off
{ const now = new Date(2026, 11, 24, 20, 45), D = sample(now), s = C.signals(D, now), rules = new Set(s.map(x => x.rule));
  console.log('sample:', D.staff.length, 'staff', D.days.length, 'days', (JSON.stringify(D.days).length / 1024).toFixed(0) + ' KB');
  s.forEach(x => console.log(x.sev, x.rule.padEnd(9), x.title, '|', x.why));
  for (const r of ['report', 'ipp', 'absent', 'warnings', 'temp', 'licence', 'payout', 'tasks', 'checklist']) assert.ok(rules.has(r), 'missing ' + r);
  assert.equal(new Set(s.map(x => x.key)).size, s.length);
  for (const k in D.cfg.rules) D.cfg.rules[k].on = false; assert.equal(C.signals(D, now).length, 0); }

// 5. The WhatsApp form comes back and is read correctly
{ const now = new Date(2026, 11, 24, 20, 45), D = sample(now), st = D.stores[0]; let f = C.reportForm(D, st, '2026-12-24', 'Morning');
  const pk = D.staff.filter(s => s.storeId === 's1' && s.shift === 'Morning' && s.team === 'packer');
  assert.match(f, /PACKERS \(shift %, IPP, defect %/); const z = C.readForm(D, st, f.replace(`${pk[0].name}: `, `${pk[0].name}: 36%, 268, 0%`).replace(`${pk[1].name}: `, `${pk[1].name}: 58 139 12.5`)); assert.deepEqual(z.people[pk[0].id], { a: 'P', util: 36, ipp: 268, defPct: 0 }); assert.deepEqual(z.people[pk[1].id], { a: 'P', util: 58, ipp: 139, defPct: 12.5 });
  // A form that was sent out before asked for items, orders and wrong items.
  f = f.replace(/PACKERS \(.*\)/, 'Late orders: \nStock loss Rs: \nPACKERS (items, orders, wrong)');
  f = f.replace('Late orders: ', 'Late orders: 12').replace('Stock loss Rs: ', 'Stock loss Rs: 1,250').replace(`${pk[0].name}: `, `${pk[0].name}: 1,020, 85, 2`).replace(`${pk[1].name}: `, `${pk[1].name}: A`).replace(`${pk[2].name}: `, `${pk[2].name}: 480 40 1 H`) + '\nUnknown Person: 5, 5, 5';
  const r = C.readForm(D, st, f);
  assert.deepEqual(r.fields, { late: 12, stockLoss: 1250 }); assert.deepEqual(r.people[pk[0].id], { a: 'P', items: 1020, orders: 85, defects: 2 }); assert.equal(r.people[pk[1].id].a, 'A'); assert.deepEqual(r.people[pk[2].id], { a: 'H', items: 480, orders: 40, defects: 1 }); assert.deepEqual(r.unknown, ['Unknown Person']); assert.equal(r.shift, 'Morning'); assert.equal(r.date, '2026-12-24');
  for (const s of D.stores) { const p = C.profit(D, s.id, '2026-12', '2026-12-24'); console.log(s.name, 'income', Math.round(p.income), 'costs', Math.round(p.costs), 'profit', Math.round(p.profit), 'proj', Math.round(p.projected), 'orders/day', Math.round(p.perDay), 'BE', p.breakEven, C.leaks(D, s.id, '2026-12-24').rows.map(r => `${r.name} ${Math.round(r.amount)}`).join('; ')); }
  const g = C.rank(D, { ...C.monthRange('2026-12', '2026-12-24') }); console.log(g.length, 'groups', g[0].rows.map(r => `${r.rank} ${r.name} ${r.avg.toFixed(1)} ${r.amount} ${r.why}`).join(' / '));
  console.log(C.dailyMessage(D, '2026-12-23', now)); }

// 6. Rules from the offer letter: 9 h shift with a 1 h break is 8 working hours; professional tax from 25,000; paid leave and weekly off fill in
{ const D = base(); D.stores[0].shifts = C.DEFAULT_SHIFTS; assert.equal(C.hoursOf({ a: 'P' }, D.stores[0], 'Morning'), 8); assert.equal(C.hoursOf({ a: 'H' }, D.stores[0], 'Night'), 4);
  D.staff = [{ id: 'a', name: 'A', team: 'si', storeId: 'x', shift: 'Morning', off: 3, joined: '2026-09-24' }, { id: 'b', name: 'B', team: 'packer', storeId: 'x', shift: 'Morning' }]; D.pay.a = { mode: 'monthly', amount: 25000 }; D.pay.b = { mode: 'monthly', amount: 24999 };
  assert.equal(C.payrollRow(D, D.staff[0], '2026-11', '2026-11-30', 0).pt, 200); assert.equal(C.payrollRow(D, D.staff[0], '2027-02', '2027-02-28', 0).pt, 300); assert.equal(C.payrollRow(D, D.staff[1], '2026-11', '2026-11-30', 0).pt, 0);
  D.replies = [{ id: 'q', staffId: 'b', kind: 'request', status: 'yes', ts: 1, data: { type: 'leave', from: '2026-12-24', to: '2026-12-25' } }];
  assert.equal(C.firstMark(D, D.staff[0], '2026-12-23'), 'O'); assert.equal(C.firstMark(D, D.staff[1], '2026-12-24'), 'L'); assert.equal(C.firstMark(D, D.staff[1], '2026-12-26'), 'P'); assert.deepEqual((({ L, U }) => [L, U])(C.attendance(D, 'b', '2026-12-24', '2026-12-25')), [0, 0]);
  assert.equal(C.addMonthsTo('2026-11-30', 3), '2027-02-28'); assert.ok(C.signals({ ...D, tasks: [] }, new Date(2026, 11, 20)).some(x => x.rule === 'probation')); }
// 7. A person's feed holds only their own pay, and other people appear by name only on the winners board
{ const now = new Date(2026, 11, 24, 20, 45), D = sample(now), F = C.buildFeeds(D, '2026-12-24'), ids = Object.keys(F); assert.equal(ids.length, D.staff.length);
  const f = F[ids[0]], txt = JSON.stringify(f), pay = C.payroll(D, 's1', '2026-12', '2026-12-24').rows.find(r => r.id === ids[0]); assert.equal(f.months['2026-12'].pay.net, pay.net);
  for (const o of D.staff.filter(x => x.id !== ids[0])) { assert.ok(!txt.includes(`"${o.id}"`), 'other id in feed'); if (txt.includes(o.name)) assert.ok(f.week.concat(Object.values(f.months).map(m => m.score)).some(w => w && w.top && w.top.some(t => t[0] === o.name))); }
  console.log('feed size', (txt.length / 1024).toFixed(1), 'KB'); }
console.log('ALL PASS');
