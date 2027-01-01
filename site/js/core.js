// Calculations only. No page code here, so every rule can be tested on its own.
// Data shape: D = {stores, staff, days, pay, money, costs, payouts, advances, warnings, licences, closed, cfg}
//   days[]: {id: storeId_date, storeId, date, shifts: {name: shift}, checks: {itemId: {v, t}}}
//   shifts['*']: the store report, once a day: {done, by, ok, n: {orders, upo, ...}, people: {staffId: {ipp, orders, units}}, rest: [{name, ipp, orders, units}]}, see DAYNUMS and wholeOf
//   shift:  {done, orders, items, late, defects, cancelled, sales, stockCounted, stockWrong, stockLoss, penalty, people: {staffId: mark}}
//   mark:   {a: P|H|A|L|O, hrs, ot, items, orders, defects, units, binErrors, latePct, breach}
//   rackplan: who keeps which racks clean, clean: what became of them each day, see rackplan.js
import { STAR_TEAMS, starPack, starRead, podium } from './stars.js';

// 'ret': return associates, FR_Return Associate in Zepto's lists. They do whatever is needed: putaway, packing, returns, CC. They have no list of their own. What they pack counts in the packers' list and what they put away in the putaway list, see RET_FROM.
export const TEAMS = ['packer', 'putaway', 'si', 'ret', 'other', 'house', 'guard'];
// Housekeeping and security: no app and no login. Their attendance is marked on its own page, in days[].support.
export const SUPPORT = ['house', 'guard'], isSupport = s => !!s && SUPPORT.includes(s.team);
// RANKED: the teams with a weekly list, prizes and targets of their own. SCORED: everyone who can have points.
export const RANKED = ['packer', 'putaway', 'si'], SCORED = [...RANKED, 'ret'];
/* From this week on the numbers that a return associate has in Zepto's two lists give points and prizes, by the same targets as for the packers and the putaway people of the shift.
   A day of other work (returns, CC) is in neither list: it gives no points and takes none away. It is only a shift less in the week. */
export const RET_FROM = '2026-12-21';
const retIn = (s, date) => !!s && s.team === 'ret' && !!date && date >= RET_FROM;
// Did this person put stock away beside packing? Then only a part of a night shift was for putaway. A return associate who only put away had the whole shift for it.
const helps = (s, m) => s.team === 'packer' || (s.team === 'ret' && num(m.ipp) > 0);
export const TEAM_NAME = { packer: 'Packers', putaway: 'Putaway', si: 'Shift incharges', ret: 'Return associates', other: 'Other staff', house: 'Housekeeping', guard: 'Security guards' };
export const TEAM_ONE = { packer: 'Packer', putaway: 'Putaway', si: 'Shift incharge', ret: 'Return associate', other: 'Other', house: 'Housekeeping', guard: 'Security guard' };
export const MARKS = { P: 'Present', H: 'Half day', A: 'Absent', L: 'Paid leave', O: 'Weekly off' };
// U is never chosen by hand: it is what leave becomes when the person has no paid leave left, or when an owner approved it without pay.
export const MARK_SAY = { ...MARKS, U: 'Leave, not paid' };
export const DEFAULT_SHIFTS = [
  { name: 'Morning', start: '06:00', end: '15:00' },
  { name: 'Evening', start: '14:00', end: '23:00' },
  { name: 'Night', start: '22:00', end: '07:00' },
];
export const DEFAULT_TARGETS = { orders: 0, ipp: 100, ontime: 95, defects: 3, stockLoss: 500, put: 0, chillerMax: 5, freezerMax: -18 };

export const DEFAULT_CHECKS = [
  { id: 'floor', name: 'Floor clean and dry, aisles clear' },
  { id: 'pests', name: 'No pests or droppings seen' },
  { id: 'chiller', name: 'Chiller temperature', unit: '°C' },
  { id: 'freezer', name: 'Freezer temperature', unit: '°C' },
  { id: 'expiry', name: 'Expired and near-expiry stock removed' },
  { id: 'damaged', name: 'Damaged and leaking items kept apart' },
  { id: 'wash', name: 'Hand wash has water and soap' },
  { id: 'dress', name: 'Everyone in proper shirt and pants' },
  { id: 'phones', name: 'Mobiles used for work only' },
  { id: 'exits', name: 'Fire exits open, extinguishers in place' },
  { id: 'cctv', name: 'CCTV recording' },
  { id: 'waste', name: 'Waste taken out' },
];

export const DEFAULT_CFG = {
  // Weekly incentives. `ladder` is 1st, 2nd, 3rd and so on. A shift with packers but no putaway people has more packer winners (`alone`).
  // The best shift incharge of each shift wins `si`. A store can set its own amounts for any shift and team.
  // The night shift has its own number of winners (`night`) for packing and for putaway.
  prize: { ladder: [500, 400, 300, 200, 100], top: 3, alone: 5, night: 2, si: [600] }, minScore: 70, weekShifts: 3, rankBy: 'shift',
  lists: 'shift',                                                // from the week of 21 December 2026: 'shift' is a list of packers, of putaway and of incharges for every shift, 'store' one of each for the whole store. rankBy counts for the weeks before
  goals: {},                                                     // minimum targets for a prize: {packer, putaway, si}, see GOALS below
  proof: true,                                                   // a photo or file is needed with every report from an incharge or manager
  // One day is the base salary ÷ 30, or ÷ the real days of the salary month with 'month'. Weekly offs are paid, also one that only the roster has (offsPlanned). The salary includes an attendance bonus: see ABSENT_CUT for what an absence takes from it.
  divisor: 30, attBonus: 1000, otTimes: 2, pfCeiling: 25000, pfEmp: 12, pfEr: 13, esiCeiling: 21000, esiEmp: 0.75, esiEr: 3.25,
  // Everyone gets the whole salary. A day absent is not paid, and the first 2 of a salary month also take ₹500 each from the attendance bonus. A day that nobody reported is not paid and not cut: it does not count at all, unless it is the person's weekly off.
  // `cuts` lets PF, ESI, professional tax, fixed cuts and one-time cuts be taken too. It is off unless an owner turns it on.
  cuts: false, ptOn: true, ptFrom: 25000, ptAmt: 200, ptFeb: 300, payDay: 6, absentDays: 3,
  payEnd: 20,                                                    // the last day of a salary month: 21 October to 20 November is the November salary. 0 is the calendar month
  leaveMonth: 1,                                                 // paid leaves for everyone in each salary month. One that is not used is kept for the months after
  noNotice: 'none',                                              // someone who leaves without serving the notice: 'none' gets no salary, 'days' loses a day of pay for each day not served. See noticeMissed
  warnLimit: 3, checks: null,
  rules: {
    report: { on: true, v: 10 }, ipp: { on: true, v: 2 }, ontime: { on: true },
    stock: { on: true }, absent: { on: true, v: 2 }, short: { on: true, v: 80 }, drop: { on: true, v: 15 },
    warnings: { on: true }, checklist: { on: true }, temp: { on: true }, licence: { on: true, v: 60 },
    loss: { on: true }, payout: { on: true, v: 1 }, salary: { on: true }, winners: { on: true }, goals: { on: true }, tasks: { on: true },
    requests: { on: true }, letters: { on: true, v: 3 }, rulesok: { on: true, v: 3 }, probation: { on: true, v: 10 }, payday: { on: true }, attrep: { on: true }, docs: { on: true, v: 7 }, awol: { on: true }, sent: { on: true }, nopay: { on: true }, bank: { on: true }, ids: { on: true, v: 7 },
    leaving: { on: true, v: 3 }, finalpay: { on: true }, help: { on: true, v: 3 }, support: { on: true }, roster: { on: true },
    bill: { on: true }, invoice: { on: true }, came: { on: true, v: 15 }, gst: { on: true, v: 5 }, minwage: { on: true, v: 24407 }, twice: { on: true },
  },
};

export function mergeCfg(c) {
  const out = { ...DEFAULT_CFG, ...(c || {}) };
  out.rules = {};
  for (const k in DEFAULT_CFG.rules) out.rules[k] = { ...DEFAULT_CFG.rules[k], ...((c && c.rules && c.rules[k]) || {}) };
  out.prize = { ...DEFAULT_CFG.prize, ...((c && c.prize) || {}) }; out.goals = { ...((c && c.goals) || {}) };
  return out;
}

/* ---------- small helpers ---------- */
export const num = v => { const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/[,₹\s]/g, '')); return Number.isFinite(n) ? n : 0; };
export const has = v => v === true || (v !== undefined && v !== null && v !== '' && Number.isFinite(typeof v === 'number' ? v : parseFloat(String(v).replace(/[,₹\s]/g, ''))));
// Rupees added up, to the paisa: 0.1 + 0.2 is 0.3. Never minus zero.
const paise = v => Math.round(v * 100) / 100 || 0;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const sum = a => a.reduce((s, x) => s + num(x), 0);
const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toDate = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
export const addDays = (s, n) => { const d = toDate(s); d.setDate(d.getDate() + n); return iso(d); };
export const monthOf = s => String(s || '').slice(0, 7);
export const daysIn = m => { const [y, mo] = m.split('-').map(Number); return new Date(y, mo, 0).getDate(); };
export const addMonths = (m, n) => { const [y, mo] = m.split('-').map(Number); const d = new Date(y, mo - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
export const weekStart = s => { const d = toDate(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };
export const diffDays = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
/* The salary month. With the last day set to 20, '2026-11' runs from 21 October to 20 November and is paid in December.
   Every day is in one salary month only. Zepto's bill, the profit and GST stay on the calendar month. */
export const payEnd = cfg => { const n = Math.round(num((cfg || {}).payEnd ?? DEFAULT_CFG.payEnd)); return n >= 1 && n <= 27 ? n : 0; };
export const monthRange = (m, today) => ({ from: `${m}-01`, to: `${m}-${pad(daysIn(m))}`, today });
export const paySpan = (cfg, m) => { const e = payEnd(cfg); return e ? { from: `${addMonths(m, -1)}-${pad(e + 1)}`, to: `${m}-${pad(e)}` } : monthRange(m); };
export const payMonth = (cfg, date) => { const e = payEnd(cfg); return e && Number(String(date).slice(8, 10)) > e ? addMonths(monthOf(date), 1) : monthOf(date); };
/* The first day a salary changed while looking at `month` starts: the first day of that month when it is an earlier one (the salary month being paid next, or one the owner picked), else the first day of the running salary month. */
export const payChangeFrom = (cfg, month, today) => { const run = payMonth(cfg, today); return paySpan(cfg, month && month < run ? month : run).from; };
// A store's salary and attendance count from store.payFrom on. Nothing before that day is paid or shown.
export const payFrom = (D, storeId) => (D.stores.find(s => s.id === storeId) || {}).payFrom || '';
/* Housekeeping and security are paid for the month of the calendar, from the 1st to the last day, as the owner asked on 28 December 2026: 1 to 30 November, 1 to 31 December. Everyone else keeps the salary month above.
   `cfgOf` has it, so the month of a person is always payMonth(cfgOf(D, s), day) and paySpan(cfgOf(D, s), month), never with D.cfg.
   When the store's salaries start with a salary month, theirs start with the month of the calendar that day is in: 21 November is 1 November for them. Any other day is the same for everyone. */
export const payFromOf = (D, s) => { const d = payFrom(D, s.storeId); return d && isSupport(s) && d === paySpan(D.cfg, payMonth(D.cfg, d)).from ? `${monthOf(d)}-01` : d; };
// The closed list of a month, when this person is in it. The list can be closed while the month of housekeeping and security still runs. Until they are closed too it has `open`.
export const shutFor = (D, s, m) => { const c = (D.closed || {})[`${s.storeId}_${m}`]; return c && c.rows && !(c.open && isSupport(s)) ? c : null; };
/* The salary that an advance comes off: the next one to be paid. That is the month that has just ended until its pay day, or the running one:
   once the other is closed or paid, or when this person has no salary in it. */
export function nextPay(D, s, today) {
  const cfg = cfgOf(D, s), now = payMonth(cfg, today), m = addMonths(now, -1), { to } = paySpan(cfg, m);
  return today > payDate(cfg, m) || shutFor(D, s, m) || finalRow(D, s.id, m) || paidList(D, s.storeId, m, s.id).length || payFromOf(D, s) > to || (s.joined || '') > to ? now : m;
}
export const payDate = (cfg, m) => { const n = addMonths(m, 1); return `${n}-${pad(clamp(num((cfg || {}).payDay) || DEFAULT_CFG.payDay, 1, daysIn(n)))}`; };
export const datesIn = ({ from, to }) => Array.from({ length: diffDays(from, to) + 1 }, (_, i) => addDays(from, i));
// Reports are kept from the start of last month and of the salary month before this one, and from the Monday before, because prizes are counted by the week.
export const daysFrom = (today, cfg) => { const a = `${addMonths(monthOf(today), -1)}-01`, b = paySpan(cfg, addMonths(payMonth(cfg, today), -1)).from; return weekStart(a < b ? a : b); };
export const nice = s => { const d = toDate(s); return `${d.getDate()} ${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[d.getMonth()]}`; };
export const storeOf = (D, id) => D.stores.find(s => s.id === id);
export const staffOf = (D, id) => D.staff.find(s => s.id === id);

/* ---------- one person who is in the app twice, and deleting someone who was added by mistake ---------- */
// What says that two records are one person: 'phone', 'code', 'pan', 'acct' or 'name', or '' when nothing does. x and y are their PAN and bank details.
// Names are compared without spaces, so Asha S V is Asha SV. Two people can have one name: another Zepto ID or another mobile number says that they are two.
export function sameAs(a, b, x, y) {
  const nm = s => norm(s ?? '').replace(/ /g, ''), eq = (p, q) => !!p && p === q, two = (p, q) => !!p && !!q && p !== q, at = a.storeId === b.storeId, pa = phoneOf(a.phone), pb = phoneOf(b.phone), ca = nm(a.code), cb = nm(b.code); x ||= {}; y ||= {};
  if (at && eq(ca, cb)) return 'code'; if (eq(x.pan, y.pan)) return 'pan'; if (eq(x.acct, y.acct)) return 'acct'; const name = eq(nm(a.name), nm(b.name)); if (eq(pa, pb)) return name ? 'name' : 'phone';
  return at && name && !two(ca, cb) && !two(pa, pb) ? 'name' : '';
}
export const SAME = { name: 'the same name', phone: 'the same mobile number', code: 'the same Zepto ID', pan: 'the same PAN', acct: 'the same bank account' };
// Everyone who works in a store and looks like someone else there: [the one who was added first, the one who was added later, why].
export function twices(D, storeId) {
  const L = D.staff.filter(s => s.storeId === storeId && s.active !== false).sort((a, b) => num(a.ts) - num(b.ts)), I = D.ids || {}, out = [];
  L.forEach((a, i) => { for (const b of L.slice(i + 1)) { const w = sameAs(a, b, I[a.id], I[b.id]); if (w) out.push([a, b, w]); } }); return out;
}
// Something is really written there. A mark that was cleared again leaves an empty record behind.
const written = x => x != null && (typeof x !== 'object' || Object.values(x).some(v => v != null));
const dayParts = d => [d.att, d.support, d.own, ...Object.values(d.shifts || {}).map(sh => sh && sh.people)];
/* What is recorded for one person: days: the dates with attendance or report numbers, ros: weeks in a roster, shut: closed salary months, given: payments of salary, prize: paid prizes,
   final, adv: advances and bonuses, warn, letter, papers: photos of papers, tk: help desk tickets, login. The database counts the same in staff_drop, over all months. */
export function tracesOf(D, id) {
  const days = new Set(), adv = (D.advances || []).filter(a => a.staffId === id), f = (D.final || {})[id], L = (D.letters || {})[id], R = Object.values(D.rosters || {});
  for (const d of D.days || []) if (dayParts(d).some(p => p && written(p[id]))) days.add(d.date); for (const r of R) if (r.m && written(r.m[id])) for (const k in r.m[id]) days.add(k);
  return { days: days.size, ros: R.filter(r => (r.p && written(r.p[id])) || (r.m && written(r.m[id]))).length, shut: Object.keys(D.closed || {}).filter(k => (D.closed[k].rows || []).some(r => r.id === id && num(r.net))).map(k => k.slice(-7)).sort(), given: Object.values(D.wages || {}).reduce((n, w) => n + (((w.p || {})[id]) || []).length, 0),
    prize: Object.values(D.wins || {}).filter(w => (w.paid || {})[id]).length, final: f ? { net: num(f.net), paid: !!f.paid } : null, adv: { n: adv.length, sum: sum(adv.map(a => num(a.amount))) }, warn: (D.warnings || []).filter(w => w.staffId === id).length, letter: !!(L && L.sentAt), papers: (((D.papers || {})[id] || {}).list || []).length, tk: (D.tickets || []).filter(t => t.staffId === id).length };
}
// Money that went to someone stays in the books. So they cannot be deleted, only marked as left. '' when they can be.
export const keepWhy = t => (t.shut.length ? 'shut' : t.given ? 'given' : t.prize ? 'prize' : t.final && t.final.paid && t.days ? 'final' : '');
/* Everything that changes when someone is deleted: [[collection, id, the new record, or null when it goes]]. With `to`, the attendance, report numbers, rosters, advances and warnings
   move to that person first. Where both have something for one day, what that person has stays. Their own answers, such as agreeing to the rules, are never changed, so they stay; no screen shows them without the person. The database does the same in staff_drop. */
export function dropPlan(D, id, to = '') {
  const out = [], swap = o => { if (!o || !(id in o)) return o; const { [id]: x, ...r } = o; return to && written(x) && !written(r[to]) ? { ...r, [to]: x } : r; }, put = (c, x, n) => out.push([c, x, n]);
  for (const d of D.days || []) if (dayParts(d).some(p => p && id in p)) put('days', d.id, { ...d, ...Object.fromEntries(['att', 'support', 'own'].filter(k => d[k]).map(k => [k, swap(d[k])])), shifts: Object.fromEntries(Object.entries(d.shifts || {}).map(([k, sh]) => [k, sh && sh.people ? { ...sh, people: swap(sh.people) } : sh])) });
  for (const [k, r] of Object.entries(D.rosters || {})) if (['p', 't', 'm'].some(q => r[q] && id in r[q])) put('rosters', k, { ...r, ...Object.fromEntries(['p', 't', 'm'].filter(q => r[q]).map(q => [q, swap(r[q])])) });
  for (const c of ['advances', 'warnings']) for (const x of (D[c] || []).filter(q => q.staffId === id)) put(c, x.id, to ? { ...x, staffId: to } : null);
  for (const c of ['pay', 'ids', 'managers', 'letters', 'papers', 'final', 'feed']) if ((D[c] || {})[id]) put(c, id, null);
  for (const n of (D.notices || []).filter(q => q.to && q.to.staffId === id)) put('notices', n.id, null);
  put('staff', id, null); return out;
}
export const targets = st => ({ ...DEFAULT_TARGETS, ...((st && st.targets) || {}) });
export const shiftsOf = st => (st && st.shifts && st.shifts.length ? st.shifts : DEFAULT_SHIFTS);
const mins = t => { const [h, m] = String(t || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
export const shiftHours = sh => { let d = mins(sh.end) - mins(sh.start); if (d <= 0) d += 1440; return Math.round(d / 6) / 10; };
export const shiftEnds = (sh, date) => { const d = toDate(date); let e = mins(sh.end); if (e <= mins(sh.start)) e += 1440; d.setMinutes(e); return d; };
export const people = sh => Object.entries((sh && sh.people) || {}).filter(([, m]) => m);
export const worked = m => m.a === 'P' || m.a === 'H';

/* ---------- one shift ---------- */
export function hoursOf(m, st, shiftName) {
  if (has(m.hrs)) return num(m.hrs);
  const sh = shiftsOf(st).find(s => s.name === shiftName);
  const span = sh ? shiftHours(sh) : 9, h = span > 6 ? span - (has(st.breakHrs) ? num(st.breakHrs) : 1) : span;   // the break is not packing time
  return m.a === 'H' ? h / 2 : h;
}
/* When the store closes part way through a shift, packers pack until then and do putaway after it.
   splitOf gives the part of the shift before closing, so packing speed counts only packing time. */
const spanOf = (st, name) => { const sh = shiftsOf(st).find(x => x.name === name); if (!sh) return null; const a = mins(sh.start); let b = mins(sh.end); if (b <= a) b += 1440; return [a, b]; };
export function splitOf(st, name) { const r = spanOf(st, name); if (!r || !st.closes) return null; let c = mins(st.closes); if (c <= r[0]) c += 1440; return c < r[1] ? (c - r[0]) / (r[1] - r[0]) : null; }
export const bothJobs = (st, name) => { const r = spanOf(st, name); return !!r && (splitOf(st, name) != null || r[1] > 1440); };   // the closing shift, or a night shift
// The night shift is the one that starts last, among those that go on after midnight or after the store closes.
export const isNight = (st, name) => { const L = shiftsOf(st).filter(x => bothJobs(st, x.name)).sort((a, b) => mins(b.start) - mins(a.start)); return !!L[0] && L[0].name === name; };
/* Zepto's lists give, for each packer: ipp and orders, and for putaway: units. Those numbers are used as they are. Items are only there when someone typed them, in reports from before.
   Shift % and Defect % of a person, from Zepto's packer report of one shift, are not used: no box, no points, no target, no list has them. */
export const direct = m => has(m.ipp);
const packHours = (m, st, name) => hoursOf(m, st, name) * (direct(m) ? 1 : splitOf(st, name) ?? 1);
export const ippOf = (m, st, shiftName) => { if (direct(m)) return num(m.ipp); const h = packHours(m, st, shiftName); return has(m.items) && h > 0 ? num(m.items) / h : null; };

// Totals for a shift. A total typed by hand wins; otherwise the packers' numbers are added up.
export function totals(D, st, name, sh) {
  if (!sh) return null;
  const pk = people(sh).filter(([id, m]) => worked(m) && (staffOf(D, id) || {}).team === 'packer');
  const add = (k, L = pk) => { const f = L.filter(([, m]) => has(m[k])); return f.length ? sum(f.map(([, m]) => m[k])) : null; };
  const pick = k => (has(sh[k]) ? num(sh[k]) : null), packed2 = people(sh).filter(([id, m]) => worked(m) && ['packer', 'ret'].includes((staffOf(D, id) || {}).team));   // the orders that a return associate packed are orders of the shift too; IPP stays that of the packers
  const items = pick('items') ?? add('items'), orders = pick('orders') ?? add('orders', packed2), defects = pick('defects') ?? add('defects');
  const Z = pk.filter(([, m]) => direct(m));
  const withItems = pk.filter(([, m]) => has(m.items) || direct(m));
  const hrs = sum((withItems.length ? withItems : pk).map(([, m]) => packHours(m, st, name)));
  const all = people(sh).filter(([, m]) => m.a && m.a !== 'O' && m.a !== 'L');
  const here = sum(all.map(([, m]) => (m.a === 'P' ? 1 : m.a === 'H' ? 0.5 : 0)));
  const late = pick('late');
  const ippItems = withItems.length ? sum(withItems.map(([, m]) => (direct(m) ? num(m.ipp) * packHours(m, st, name) : num(m.items)))) : items;
  const put = people(sh).filter(([, m]) => worked(m) && has(m.units));
  return {
    items, orders, defects, late, hrs,
    packers: Z.length, units: put.length ? sum(put.map(([, m]) => m.units)) : null, putters: put.length,
    ipp: ippItems != null && hrs > 0 ? ippItems / hrs : null,
    ontime: orders > 0 && late != null ? clamp(100 - (late / orders) * 100, 0, 100) : null,
    per1000: items > 0 && defects != null ? (defects / items) * 1000 : null,
    mismatch: has(sh.stockCounted) && num(sh.stockCounted) > 0 && has(sh.stockWrong) ? (num(sh.stockWrong) / num(sh.stockCounted)) * 100 : null,
    cancelled: num(sh.cancelled), sales: num(sh.sales), stockLoss: num(sh.stockLoss), penalty: num(sh.penalty),
    rostered: all.length, here, attendance: all.length ? (here / all.length) * 100 : null,
  };
}

// Reports sent by an incharge or manager that no owner has checked yet, newest first.
export const toCheck = (D, st, today, days = 31) => D.days.filter(d => d.storeId === st.id && d.date >= addDays(today, -days) && d.date <= today).map(d => ({ st, date: d.date, name: STORE, sh: (d.shifts || {})[STORE] || {}, i: 99, proof: (d.proof || {})[STORE] || [] })).filter(x => x.sh.done && x.sh.by && x.sh.by.k !== 'o' && !x.sh.ok).map(x => ({ ...x, odd: [...sameDayText(sameWhole(D, st, x.date, x.sh.people)), ...oddText(dayOdd(x.sh.n || {})), ...ownText(ownBad(D, st, x.date, STORE))] })).sort((a, b) => b.date.localeCompare(a.date));
export const oddText = o => o.map(([k, a, b]) => ({ late: `${fmt(a)} late orders is more than the ${fmt(b)} orders of the day.`, items: `${fmt(a)} items is less than ${fmt(b)} orders.`, cancelled: `${fmt(a)} cancelled orders is more than the ${fmt(b)} orders of the day.`, upo: `${a} items in one order looks wrong.`, ontime: `${a}% on time does not fit the late orders, which give ${b}%.`, rto: `${fmt(a)} RTO is more than the ${fmt(b)} orders of the day.`, tdef: `Total Defects is ${a}%, but DH and CAT Defects make ${b}%.`, cfcc: `Complete Manual FCC is ${a}%, but Auto and Manual FCC make ${b}%.` })[k]);
export const repName = n => (isStore(n) ? 'Store report' : `${n} report`);

// 0 to 100 against the store's own targets. Only the parts that were reported count.
export function health(st, t) {
  if (!t) return null;
  const g = targets(st), parts = [];
  if (t.ontime != null) parts.push([30, clamp(1 - (g.ontime - t.ontime) / 10, 0, 1)]);
  if (t.ipp != null && g.ipp > 0) parts.push([25, t.ipp >= g.ipp ? 1 : clamp(1 - (1 - t.ipp / g.ipp) * 3, 0, 1)]);
  if (t.attendance != null) parts.push([15, clamp(1 - (100 - t.attendance) / 40, 0, 1)]);
  if (!parts.length) return null;
  const w = sum(parts.map(p => p[0]));
  return (parts.reduce((s, [a, b]) => s + a * b, 0) / w) * 100;
}
export const grade = h => (h == null ? 'none' : h >= 85 ? 'good' : h >= 65 ? 'watch' : 'fix');

/* ---------- scores out of 100 (same scheme as the store posters) ---------- */
// Each person gets a score for the job they did: {packer}, {putaway} or {si}. A night packer who also put stock away gets both.
export function scoreShift(D, st, name, sh, date) {
  const t = totals(D, st, name, sh), by = { packer: [], putaway: [], si: [] }, both = bothJobs(st, name), split = splitOf(st, name), now = !!date && date >= POINTS_FROM, aim = now ? aimsOf(D, st, name, date) : {}, part = (m, team) => (m.a === 'H' ? 0.5 : 1) * (team === 'packer' ? split ?? 1 : team === 'helper' ? (both ? 1 - (split ?? 0.5) : 1) : 1);
  for (const [id, m] of people(sh)) {
    const s = staffOf(D, id); if (s && worked(m) && retIn(s, date)) { if (num(m.ipp) > 0) by.packer.push([id, m, 'ret']); if (num(m.units) > 0) by.putaway.push([id, m, helps(s, m) ? 'packer' : 'putaway']); continue; }
    if (!s || !by[s.team] || !worked(m)) continue;
    by[s.team].push([id, m, s.team]); if ((both || now) && s.team === 'packer' && num(m.units) > 0) by.putaway.push([id, m, 'packer']);
  }
  const out = {};
  const put = (id, role, parts, defRate, m, more = {}) => { const max = sum(parts.map(p => p.max)), raw = max ? (sum(parts.map(p => p.val)) / max) * 100 : 0; ((out[id] ??= { roles: {}, breach: !!m.breach }).roles)[role] = { total: Math.min(100, raw), raw, parts, defRate, ...more }; };
  const pk = by.packer.filter(([, m]) => (direct(m) ? num(m.ipp) > 0 : has(m.items) && num(m.items) > 0));
  const maxIpp = Math.max(0, ...pk.map(([, m]) => ippOf(m, st, name) || 0)), maxOrd = Math.max(0, ...pk.map(([, m]) => num(m.orders)));
  for (const [id, m] of pk) {
    const P = aim.p ? targetParts(aim.p, packNums(m, st, name), part(m, 'packer')) : []; if (P.length) { put(id, 'packer', P, 0, m, { over: overOf(P) }); continue; }
    const parts = [{ k: 'IPP speed', val: maxIpp ? (ippOf(m, st, name) / maxIpp) * 30 : 0, max: 30 }];
    if (maxOrd > 0 && (has(m.orders) || !direct(m))) parts.push({ k: 'Orders packed', val: (num(m.orders) / maxOrd) * 30, max: 30 });
    put(id, 'packer', parts, 0, m);
  }
  // At night packers start putaway only after the store closes, so units are compared per hour of putaway time.
  const pa = by.putaway.filter(([, m]) => has(m.units) && num(m.units) > 0), speed = split != null && pa.some(x => x[2] === 'packer');
  const did = ([, m, team]) => { const h = speed ? hoursOf(m, st, name) * (team === 'packer' ? 1 - split : 1) : 1; return h > 0 ? num(m.units) / h : 0; };
  // Zepto's report has only the quantity. Wrong bins and late putaway count when someone gave them for this shift, never as a free full score.
  const maxU = Math.max(0, ...pa.map(did)), bins = pa.some(([, m]) => has(m.binErrors)), lates = pa.some(([, m]) => has(m.latePct));
  for (const x of pa) {
    const [id, m] = x, r = (num(m.binErrors) / num(m.units)) * 1000, need = num(aim.u) * part(m, x[2] === 'packer' ? 'helper' : 'putaway'); if (need > 0) { const v = (num(m.units) / need) * 100; put(id, 'putaway', [{ k: HIT_PUT, val: v, max: PUT_PT }], 0, m, { over: v }); continue; }
    put(id, 'putaway', [...(bins ? [{ k: 'Right bin', val: clamp(40 - 5 * r, 0, 40), max: 40 }] : []), ...(lates ? [{ k: 'Putaway on time', val: clamp(30 - num(m.latePct), 0, 30), max: 30 }] : []), { k: 'Units put away', val: maxU ? (did(x) / maxU) * 30 : 0, max: 30 }], r, m);
  }
  // Zepto has no report about a shift incharge. From the targets: only the packers and the putaway of their own shift count. See SIP.
  const lead = by.si.length && (aim.p || aim.u) ? leadParts(D, st, name, sh, aim, pk, part) : null;
  if (lead && lead.parts.length) for (const [id, m] of by.si) put(id, 'si', lead.parts, 0, m, lead);
  // Before that, and without any target: the people of the shift, and the store report of that day. See SI.
  else if (by.si.length) {
    const parts = [], g = targets(st), day = date ? dayOf(D, st, D.days.find(d => d.storeId === st.id && d.date === date)) : null, w = putPart(D, st, name, sh, date), add = (k, v, max) => { if (v != null) parts.push({ k, val: clamp(v, 0, 1) * max, max }); };
    add('IPP against target', t.ipp != null && num(g.ipp) > 0 ? t.ipp / num(g.ipp) : null, SI.ipp); add('Putaway of the shift', w, SI.put);
    if (parts.length) { add('Whole store that day', storePart(st, day, t), SI.store); for (const [id, m] of by.si) put(id, 'si', parts, 0, m); }
  }
  // One number for the day: both jobs, by the time given to each. For a return associate the better one: nobody told them to do both.
  for (const id in out) { const { packer: a, putaway: b, si } = out[id].roles, w = split ?? 0.5, ret = retIn(staffOf(D, id), date), main = ret && a && b && b.total > a.total ? b : a || b || si; out[id].total = a && b && both && !ret ? a.total * w + b.total * (1 - w) : main.total; out[id].parts = main.parts; out[id].defRate = main.defRate; }
  return out;
}

/* ---------- the points from the targets, from the week of 21 December 2026 ----------
   Packers: every shift gives 60 points for reaching the IPP target and 40 for the orders target. The points of the week are the average of the shifts.
   Putaway: its report has only a quantity. The target is 100 points, half of it 50. As for the packers, `minScore` (70) on average can win: the whole target is not needed (the owner's choice, 29 December 2026).
   Shift incharge: 70 points from the packers of their shift and 30 from its putaway, by how near the team is to the same targets. The store report is not used.
   A part without a target, or without a number in the reports, is left out and the rest counts as the whole. Weeks before that keep the points against the best in the shift. */
export const POINTS_FROM = '2026-12-21', PT = { ipp: 60, orders: 40 }, PUT_PT = 100, SIP = { ipp: 42, orders: 28, put: 30 };
const HIT = { ipp: 'IPP target', orders: 'Orders target' }, HIT_PUT = 'Quantity target', r2of = v => Math.round(v * 100) / 100, need4 = (n, share) => Math.ceil(num(n) * share - 1e-9);
export const oneList = (D, date) => !cfgShift(D, date);
const aimsOf = (D, st, name, date) => { const w = weekStart(date), sh = cfgShift(D, date) ? name : 'All shifts', u = goalFor(D, st, sh, 'putaway', w); return { p: goalFor(D, st, sh, 'packer', w), u: u && has(u.units) ? num(u.units) : num(targets(st).put) }; };
// The two numbers of a packer in one shift. null: no report has it.
const packNums = (m, st, name) => ({ ipp: Math.round(ippOf(m, st, name) || 0), orders: has(m.orders) ? num(m.orders) : null });
const targetParts = (g, v, share) => Object.keys(PT).filter(k => has(g[k]) && v[k] != null).map(k => { const need = k === 'orders' ? need4(g.orders, share) : num(g[k]); return { k: HIT[k], q: k, v: v[k], need, val: v[k] >= need ? PT[k] : 0, max: PT[k] }; });
// How far above or below the IPP and orders targets, in %. It decides between people with the same points, so there is always a 1st, 2nd and 3rd.
const overOf = P => { const L = P.filter(x => x.need > 0); return L.length ? (sum(L.map(x => (x.v / x.need) * x.max)) / sum(L.map(x => x.max))) * 100 : 0; };
function leadParts(D, st, name, sh, aim, pk, part) {
  const g = aim.p || {}, L = pk.filter(x => x[2] === 'packer').map(([, m]) => [m, packNums(m, st, name)]), heads = sum(L.map(([m]) => (m.a === 'H' ? 0.5 : 1))), O = L.filter(x => x[1].orders != null), both = bothJobs(st, name), parts = [], over = [];
  const ipp = heads ? sum(L.map(([m, v]) => v.ipp * (m.a === 'H' ? 0.5 : 1))) / heads : null, orders = sum(O.map(x => x[1].orders)), work = { units: 0, need: 0, n: 0 };
  // Everything put away in the shift counts. It is asked of the putaway people, and of packers only for the hours after closing. What a return associate puts away is a help, and their packing is not in the averages of the packers.
  for (const [id, m] of people(sh)) { const s = staffOf(D, id); if (!s || !worked(m) || !has(m.units)) continue; work.units += num(m.units); if (s.team === 'putaway' || (s.team === 'packer' && both && num(m.units) > 0)) { const w = part(m, s.team === 'packer' ? 'helper' : 'putaway'); work.n += w; work.need += num(aim.u) * w; } }
  const add = (k, v, max) => { if (v == null) return; parts.push({ k, val: clamp(v, 0, 1) * max, max }); over.push([v, max]); };
  add('IPP of the packers', ipp != null && num(g.ipp) > 0 ? ipp / num(g.ipp) : null, SIP.ipp);
  add('Orders of the packers', O.length && num(g.orders) > 0 ? orders / sum(O.map(([m]) => need4(g.orders, part(m, 'packer')))) : null, SIP.orders);
  add('Putaway of the shift', work.need > 0 ? work.units / work.need : null, SIP.put);
  const top = sum(over.map(x => x[1])); return { parts, over: top ? (sum(over.map(([v, m]) => v * m)) / top) * 100 : 0, nums: { ipp, orders: O.length ? orders / sum(O.map(([m]) => (m.a === 'H' ? 0.5 : 1))) : null, units: work.n ? work.units / work.n : null } };
}

// The 100 points of a shift incharge before that: the packers of the shift 40, its putaway 30, the whole store that day 20. A part without numbers is left out, and the rest counts as the whole.
export const SI = { ipp: 15, put: 30, store: 20 };
// Quantity put away for each full shift of putaway. A packer who helps at night counts for the part of the shift after the store closes. What a return associate puts away is a help: no time is asked for it.
export function putRate(D, st, name, sh, date) {
  const split = splitOf(st, name) ?? 0.5, both = bothJobs(st, name); let units = 0, work = 0;
  for (const [id, m] of people(sh)) { const s = staffOf(D, id); if (!s || !worked(m) || !has(m.units) || (s.team !== 'putaway' && !num(m.units))) continue; units += num(m.units); work += (m.a === 'H' ? 0.5 : 1) * (retIn(s, date) ? 0 : s.team === 'packer' && both ? Math.max(0.1, 1 - split) : 1); }
  return work ? units / work : null;
}
// Against the store's target for one person in one shift. Without a target, against the best shift of that day, once two shifts have a quantity.
function putPart(D, st, name, sh, date) {
  const mine = putRate(D, st, name, sh, date), aim = num(targets(st).put); if (mine == null) return null; if (aim > 0) return mine / aim; if (!date) return null;
  const all = scoreDays(D, st.id, date, date).filter(x => x.name !== name && x.sh.done).map(x => putRate(D, st, x.name, x.sh, date)).filter(v => v != null); return all.length ? mine / Math.max(mine, ...all) : null;
}
// Orders on time against the target, and what was lost that day against the limit: full points inside the limit, none at twice the limit.
function storePart(st, day, t) {
  const g = targets(st), L = [], on = t.ontime ?? (day ? day.ontime : null), lim = num(g.stockLoss); if (on != null) L.push(clamp(1 - (num(g.ontime) - on) / 10, 0, 1));
  if (day && day.loss != null) L.push(lim > 0 ? clamp(2 - day.loss / lim, 0, 1) : day.loss > 0 ? 0 : 1); if (t.mismatch != null) L.push(clamp(1 - t.mismatch / 10, 0, 1));
  return L.length ? sum(L) / L.length : null;
}

/* ---------- the store report, once a day ----------
   Zepto gives these numbers for the whole store after the day ends, never for one shift. They are kept as shifts['*'] of the day,
   so sending, checking, proof and the activity log work like for any other report. Every number is optional.
   [key, group, kind, name, more]. kind: n a count, d with decimals, rs rupees, pct percent, min minutes. */
export const STORE = '*', isStore = n => n === STORE;
export const DAYNUMS = [
  ['orders', 'sale', 'n', 'OPD', 'Orders delivered in the day'], ['upo', 'sale', 'd', 'U2O', 'Average items in one order'], ['items', 'sale', 'n', 'Items sold', 'OPD × U2O, never typed'], ['rto', 'sale', 'n', 'RTO', 'Orders that came back to the store'], ['sales', 'sale', 'rs', 'Sales', ''],
  // The other lines of Zepto's Outbound screen, in its own order and words. A dash there means 0.
  ['pat80', 'out', 'n', 'PAT (80th Percentile)', ''], ['packt', 'out', 'n', 'Packing Time', ''], ['hand', 'out', 'n', 'Handshake Time', ''], ['sipp', 'out', 'n', 'Outbound IPP', ''],
  ['manual', 'out', 'pct', 'Manual Packed Orders', ''], ['tdef', 'out', 'pct', 'Total Defects', ''], ['dhdef', 'out', 'pct', 'DH Defects', ''], ['missing', 'out', 'pct', 'Missing', ''], ['expiry', 'out', 'pct', 'Expiry', ''], ['crush', 'out', 'pct', 'Crush Damage', ''], ['melted', 'out', 'pct', 'Melted', ''],
  ['cfcc', 'out', 'pct', 'Complete Manual FCC', ''], ['afcc', 'out', 'pct', 'Auto FCC', ''], ['mfcc', 'out', 'pct', 'Manual FCC', ''], ['catdef', 'out', 'pct', 'CAT Defects', ''], ['stale', 'out', 'pct', 'Stale Rotten', ''], ['othdef', 'out', 'pct', 'Others (CAT)', ''],
  ['rets', 'out', 'n', 'Return Orders', ''], ['repl', 'out', 'n', 'Replacement Orders', ''], ['rbsug', 'out', 'pct', 'RB Bag Suggested', ''], ['rbscan', 'out', 'pct', 'RB Bag Scanned', ''],
  // From Zepto's two Excel reports (losses.js). DQ loss, expired and damaged stock are always money lost, so they are shown with a minus. Shrinkage keeps the sign of the report: minus on some days, plus on others.
  ['defLoss', 'loss', 'rs', 'DQ loss', 'From the DQ loss report'], ['shrink', 'loss', 'rs', 'Shrinkage', 'Plus or minus, as in Zepto’s report'], ['expired', 'loss', 'rs', 'Expired stock', ''], ['damaged', 'loss', 'rs', 'Damaged stock', ''],
  ['late', 'speed', 'n', 'Late orders', ''], ['ontime', 'speed', 'pct', 'Orders on time', ''], ['cancelled', 'speed', 'n', 'Cancelled orders', ''], ['dtime', 'speed', 'min', 'Average delivery time', ''],
  ['pipp', 'dash', 'n', 'Putaway IPP', ''], ['mutil', 'dash', 'pct', 'Manpower utilization', ''], ['adhere', 'dash', 'pct', 'Task adherence', ''], ['pat', 'dash', 'd', 'Avg. PAT', ''],
  ['pend', 'dash', 'n', 'Pending inventory tasks', ''], ['pexp', 'dash', 'n', 'Expiry (ATA) tasks', ''], ['pcc', 'dash', 'n', 'CC (ATA) tasks', ''], ['psbc', 'dash', 'n', 'SBC (ATA) tasks', ''], ['pd2f', 'dash', 'n', 'D2F (ATA) tasks', ''],
];
// MINUS: a minus belongs to them. They are kept as the amount without a sign, and it does not matter whether someone types the minus. shown: as people see it.
export const MINUS = ['defLoss', 'expired', 'damaged'], shown = (k, v) => (MINUS.includes(k) ? 0 - Math.abs(num(v)) : num(v)), kept = (k, v) => (MINUS.includes(k) && has(v) ? Math.abs(num(v)) : v);
export const UNDER0 = ['shrink'], LOSSES = ['defLoss', 'shrink', 'expired', 'damaged'], UNITS = { n: '', d: '', rs: '₹', pct: '%', min: 'min' };
// The owner's own numbers come after these: cfg.dayMore = [{id, name, kind}].
export const dayNums = cfg => [...DAYNUMS, ...((cfg || {}).dayMore || []).map(x => [x.id, 'own', x.kind || 'n', x.name, ''])];
/* Items sold are always OPD × U2O, so nobody types them. They are worked out whenever they are shown and never saved, so they cannot be out of step. list: the orders of the packers' list, used while OPD is empty.
   A report from before, with items but no U2O, keeps its own number. */
export const soldOf = (n, list = null) => { const o = has(n.orders) ? num(n.orders) : list; return o != null && has(n.upo) ? Math.round((o * Math.round(num(n.upo) * 100)) / 100) : null; };
export const withSold = (n, list = null) => { const s = soldOf(n, list); return s == null ? n : { ...n, items: s }; };
// Sales are asked for only where Zepto pays a share of them: without them that store has no income.
export const wantSales = (D, storeId) => num(((D.money || {})[storeId] || {}).pct) > 0;
export const storeRep = (D, storeId, date) => ((D.days.find(d => d.storeId === storeId && d.date === date) || {}).shifts || {})[STORE] || null;
/* The numbers of one day of one store: from the store report, or added up from old shift reports where someone typed them. null means that nobody gave the number. */
export function dayOf(D, st, d) {
  if (!d) return null; const rep = (d.shifts || {})[STORE], done = !!(rep && rep.done), W = done ? wholeSum(rep) : {}, n = withSold((done && rep.n) || {}, W.orders), v = k => (has(n[k]) ? num(n[k]) : null), S = Object.entries(d.shifts || {}).filter(([k, sh]) => !isStore(k) && sh && sh.done), T = S.map(([k, sh]) => totals(D, st, k, sh));
  const add = k => { const f = T.filter(t => t[k] != null); return f.length ? sum(f.map(t => t[k])) : null; }, raw = k => { const f = S.filter(([, sh]) => has(sh[k])); return f.length ? sum(f.map(([, sh]) => sh[k])) : null; };
  const said = v('orders') ?? W.orders ?? null, orders = said ?? add('orders'), items = v('items') ?? (said == null ? add('items') : null), known = T.filter(t => t.late != null && t.orders), told = sum(known.map(t => t.orders));
  const ontime = v('ontime') ?? (v('late') != null ? (orders > 0 ? clamp(100 - (v('late') / orders) * 100, 0, 100) : null) : told ? clamp(100 - (sum(known.map(t => t.late)) / told) * 100, 0, 100) : null), lost = LOSSES.filter(k => v(k) != null);
  return { date: d.date, done, n, rep: done ? rep : null, orders, items, packed: W.orders ?? null, put: W.units ?? null, upo: v('upo') ?? (orders > 0 && items != null ? items / orders : null), rto: v('rto'), sales: v('sales') ?? raw('sales'), late: v('late') ?? (v('ontime') != null && orders != null ? Math.round((orders * (100 - v('ontime'))) / 100) : add('late')), ontime, cancelled: v('cancelled') ?? raw('cancelled'), loss: lost.length ? paise(0 - sum(lost.map(k => shown(k, v(k))))) : raw('stockLoss'), penalty: raw('penalty') };
}
/* The two lists of the whole store: the packers with IPP and orders, and putaway with the quantity. Zepto gives them once a day for everyone together, not for one shift.
   They are kept in the store report exactly as they are in the photo. `rest` has the people of the lists who are not in the staff list, so the totals stay those of Zepto. How they count for the prizes of each shift: see scoreDays. */
export const WHOLE = ['ipp', 'orders', 'units'], inWhole = m => !!m && WHOLE.some(k => has(m[k]));
const wholeRows = rep => [...people(rep).map(x => x[1]), ...((rep && rep.rest) || [])].filter(inWhole);
export const wholeSum = rep => { const L = wholeRows(rep), k = q => { const f = L.filter(m => has(m[q])); return f.length ? sum(f.map(m => m[q])) : null; }; return { packers: L.filter(m => has(m.ipp) || has(m.orders)).length, orders: k('orders'), putters: L.filter(m => has(m.units)).length, units: k('units') }; };
// {people: {staffId: numbers}, rest, packers, orders, putters, units} or null. Someone who is added to the staff later gets their numbers by the same name.
export function wholeOf(D, st, date) {
  const r = storeRep(D, st.id, date); if (!r || !r.done || !wholeRows(r).length) return null;
  const P = Object.fromEntries(people(r).filter(([, m]) => inWhole(m)).map(([id, m]) => [id, Object.fromEntries(WHOLE.filter(k => has(m[k])).map(k => [k, num(m[k])]))])), rest = [];
  for (const x of r.rest || []) { if (!inWhole(x)) continue; const s = D.staff.filter(q => q.storeId === st.id && norm(q.name) === norm(x.name)); if (s.length === 1 && !P[s[0].id]) P[s[0].id] = Object.fromEntries(WHOLE.filter(k => has(x[k])).map(k => [k, num(x[k])])); else rest.push(x); }
  return { people: P, rest, ...wholeSum(r) };
}
// The same photo for two days: three people or more with the very same numbers as in the lists of a day close by. Gives {date, n} or null.
export function sameWhole(D, st, date, ppl) {
  const K = WHOLE, L = Object.entries(ppl || {}).filter(([, m]) => m && K.some(k => has(m[k]))), key = m => K.map(k => (has(m[k]) ? num(m[k]) : '')).join('|'); if (L.length < 3) return null;
  for (const i of [-1, 1, -2, 2, -3, 3]) { const o = wholeOf(D, st, addDays(date, i)); if (!o) continue; const n = L.filter(([id, m]) => o.people[id] && key(o.people[id]) === key(m)).length; if (n >= 3 && n >= L.length * 0.5) return { date: addDays(date, i), n }; } return null;
}
export const sameDayText = x => (x ? [`${x.n} people have the very same numbers as on ${nice(x.date)}. It may be the same photo.`] : []);
// Keeps only what may be saved of the two lists: people of this store and true numbers. Every number that is not there is null, so a name that was removed is cleared.
export function cleanWhole(D, st, ppl, rest) {
  const out = {}, R = [], one = m => { const o = {}; for (const k of WHOLE) { const v = m[k]; if (v === null || v === undefined || String(v).trim() === '') { o[k] = null; continue; } const x = typeof v === 'string' ? Number(v.replace(/[,\s]/g, '')) : v; if (typeof x !== 'number' || !Number.isFinite(x) || x < 0 || x > (k === 'ipp' ? 5000 : 1e6)) return null; o[k] = Math.round(x * 100) / 100; } return o; }, L = Object.entries(ppl || {});
  if (L.length > 400 || (rest || []).length > 100) return { error: 'people' };
  for (const [id, m] of L) { if (!inWhole(m) && !Object.values(m || {}).some(v => v !== null && String(v).trim() !== '')) continue; const s = D.staff.find(x => x.id === id && x.storeId === st.id); if (!s) return { error: 'people' }; const o = one(m); if (!o) return { error: 'number', name: s.name }; if (inWhole(o)) out[id] = o; }
  for (const x of rest || []) { const name = String((x && x.name) || '').replace(/[<>"]/g, '').trim().slice(0, 60), o = x && one(x); if (!name || !o) return { error: 'number', name: name || '?' }; if (inWhole(o)) R.push({ name, ...o }); }
  return { people: out, rest: R };
}
// The days of a store on which at least one of these numbers is known, oldest first.
// The losses of several days together. Stock that is found again takes away from the shrinkage of other days, but it is never an income.
export const lossSum = L => paise(sum(L.map(x => num(x.loss))) + Math.max(0, sum(L.map(x => num((x.n || {}).shrink)))));
export const storeDays = (D, storeId, from, to) => { const st = storeOf(D, storeId); return st ? daysFor(D, storeId, from, to).map(d => dayOf(D, st, d)).filter(x => x.done || ['orders', 'sales', 'loss', 'cancelled', 'penalty'].some(k => x[k] != null)).sort((a, b) => a.date.localeCompare(b.date)) : []; };
// Probably a typing mistake in a store report: [kind, values].
export function dayOdd(n) {
  const o = [], v = k => (has(n[k]) ? num(n[k]) : null); if (v('orders') != null && v('late') > v('orders')) o.push(['late', v('late'), v('orders')]); if (v('orders') != null && v('cancelled') > v('orders')) o.push(['cancelled', v('cancelled'), v('orders')]); if (v('orders') != null && v('rto') > v('orders')) o.push(['rto', v('rto'), v('orders')]);
  // On Zepto's screen the total is always DH + CAT, and Complete Manual FCC is Auto + Manual.
  for (const [k, a, b] of [['tdef', 'dhdef', 'catdef'], ['cfcc', 'afcc', 'mfcc']]) if ([k, a, b].every(q => v(q) != null) && Math.abs(v(k) - v(a) - v(b)) > 0.025) o.push([k, v(k), Math.round((v(a) + v(b)) * 100) / 100]);
  if (v('orders') && v('items') != null && v('items') < v('orders')) o.push(['items', v('items'), v('orders')]); if (v('upo') > 60 || (has(n.upo) && v('upo') > 0 && v('upo') < 1)) o.push(['upo', v('upo')]); if (v('late') != null && v('ontime') != null && v('orders') && Math.abs(100 - (v('late') / v('orders')) * 100 - v('ontime')) > 2) o.push(['ontime', v('ontime'), Math.round((100 - (v('late') / v('orders')) * 100) * 10) / 10]); return o;
}
// Which days can have a store report now: days that are over, and today from 8 in the evening.
export const dayReady = (date, now) => date < iso(now) || (date === iso(now) && now.getHours() >= 20);
// What a shift incharge sees of it, and what they may send. A day's report stays open to them until the owner checks it: only a checked one stays as it is.
export function daySheet(D, st, date, now) {
  const days = reportDays(iso(now)).filter(d => dayReady(d, now)), rep = x => storeRep(D, st.id, x) || {}; if (!days.includes(date)) date = days.find(d => !rep(d).done) || days[0]; const r = rep(date), rec = D.days.find(d => d.storeId === st.id && d.date === date);
  return JSON.parse(JSON.stringify({ store: st.name, date, days, sent: days.map(d => [d, rep(d).done || 0]), done: !!r.done, locked: !!r.done && !!r.ok, by: r.by || null, at: r.done || 0, ok: r.ok || 0, n: r.done ? r.n || {} : {}, people: (w => (w ? w.people : {}))(wholeOf(D, st, date)), rest: (w => (w ? w.rest : []))(wholeOf(D, st, date)), staff: D.staff.filter(s => s.storeId === st.id && !isSupport(s) && (s.active !== false || (r.people || {})[s.id])).map(s => ({ id: s.id, name: s.name, team: s.team })), more: (D.cfg.dayMore || []), sales: wantSales(D, st.id), proof: ((rec && rec.proof) || {})[STORE] || [], needProof: D.cfg.proof !== false, own: ownList(D, st, date, STORE, now) }));
}
// some: the report has the two lists, so all the other numbers may be empty.
export function cleanNums(cfg, n, some) {
  const out = {}; for (const [k, , kind, name] of dayNums(cfg)) { const x = kept(k, (n || {})[k]); if (x === null || x === undefined || String(x).trim() === '') { out[k] = null; continue; } if (!has(x) || (num(x) < 0 && !UNDER0.includes(k)) || Math.abs(num(x)) > (kind === 'pct' ? 100 : 1e9)) return { error: 'number', name, kind }; out[k] = Math.round(num(x) * 100) / 100; }
  if (soldOf(out) != null) out.items = null;
  return some || Object.values(out).some(x => x !== null) ? { n: out } : { error: 'empty' };
}
export function cleanDay(D, st, person, b, now) {
  const s = daySheet(D, st, b.date, now); if (s.date !== b.date) return { error: 'shift' }; if (s.locked) return { error: 'locked' }; if (s.needProof && !s.proof.length) return { error: 'proof' };
  const w = cleanWhole(D, st, b.people, b.rest); if (w.error) return { error: w.error }; const some = Object.keys(w.people).length + w.rest.length > 0, x = cleanNums(D.cfg, { ...b.n, items: s.n.items }, some); if (x.error) return { error: x.error };   // items sold never come from a phone
  const same = !b.sure && sameWhole(D, st, b.date, w.people); if (same) return { error: 'same', same };
  return { sh: { done: now.getTime(), ok: null, by: { k: 's', id: person.id, name: person.name }, n: x.n, orders: x.n.orders ?? wholeSum(w).orders, ...(some ? w : {}) } };
}

// People in the whole store's lists who match nobody in the staff list, so nothing can count for them: [{name, orders, units, first}].
export function strangers(D, st, from, to) {
  const out = {}; for (const d of daysFor(D, st.id, from, to).sort((a, b) => a.date.localeCompare(b.date))) { const w = wholeOf(D, st, d.date); for (const x of w ? w.rest : []) { const e = (out[norm(x.name)] ??= { name: x.name, orders: 0, units: 0, first: d.date }); e.orders += num(x.orders); e.units += num(x.units); } }
  return Object.values(out).sort((a, b) => b.units - a.units || b.orders - a.orders);
}
const daysFor = (D, storeId, from, to) => D.days.filter(d => (!storeId || d.storeId === storeId) && d.date >= from && d.date <= to);
export function eachShift(D, storeId, from, to) {
  const out = [];
  for (const d of daysFor(D, storeId, from, to)) {
    const st = storeOf(D, d.storeId);
    if (!st) continue;
    const order = shiftsOf(st).map(s => s.name);
    for (const name of Object.keys(d.shifts || {})) if (d.shifts[name] && !isStore(name)) out.push({ st, date: d.date, name, sh: d.shifts[name], i: order.indexOf(name) });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.i - b.i);
}

/* Every shift of every day, for the points, the prizes and everything that looks at one shift. Zepto's two lists are for the whole store, so each person's numbers go to the shift that the roster gives them that day.
   - The shift incharges are in no list. From the week of 21 December 2026 they are in the shift that the roster gives them, unless Attendance says that they were away.
   - Old shift reports stay as they are, and are completed from the lists of the day. Nothing counts twice: orders are shared by the time in each when someone had two shifts, IPP comes from the shift's own report.
   - From the week of 21 December 2026 the quantity also counts for a packer who put away in a day shift.
   - A return associate can be in either list, or in both, and gets the numbers of both from RET_FROM on.
   - A night shift runs into the next day, and the next day's list has the end of it. For someone who is not on the roster that next day, or was away, those numbers are added to the night, not taken for one more shift. A store without a roster cannot tell, so there each day is a shift.
   sh.done: when the report behind it came. */
export function scoreDays(D, storeId, from, to) {
  const late = (st, name) => { const r = spanOf(st, name); return !!r && r[1] > 1440; }, packed = m => has(m.ipp) || has(m.items), out = eachShift(D, storeId, addDays(from, -1), to), days = daysFor(D, storeId, addDays(from, -1), addDays(to, 1)).filter(d => d.shifts && d.shifts[STORE]).sort((a, b) => a.date.localeCompare(b.date));
  const at = (st, date, name) => { let e = out.find(x => x.st === st && x.date === date && x.name === name); if (!e) { e = { st, date, name, sh: { people: {} }, i: shiftsOf(st).findIndex(x => x.name === name) }; out.push(e); } return e; }, sent = (e, w) => { if (!e.sh.done) e.sh = { ...e.sh, done: w }; };
  const of = (e, id) => (e.sh.people || {})[id], give = (e, id, v) => { const old = of(e, id); e.sh = { ...e.sh, people: { ...e.sh.people, [id]: { ...(old || {}), a: old && worked(old) ? old.a : e.date >= POINTS_FROM && knownMark(D, staffOf(D, id), e.date) === 'H' ? 'H' : 'P', ...v, whole: 1 } } }; };
  for (const d of days) {
    const st = storeOf(D, d.storeId), w = st && wholeOf(D, st, d.date); if (!w) continue; const came = d.shifts[STORE].done, y = addDays(d.date, -1), was = D.days.find(x => x.storeId === st.id && x.date === y);
    const marks = (x, id, f = () => true) => Object.entries((x && x.shifts) || {}).filter(([n, sh]) => !isStore(n) && sh && f(n)).map(([n, sh]) => [n, (sh.people || {})[id]]).filter(([, m]) => m && worked(m) && did(m));
    for (const [id, m] of Object.entries(w.people)) {
      const s = staffOf(D, id); if (!s) continue; const own = marks(d, id), night = marks(was, id, n => late(st, n)), on = shiftOn(D, s, d.date), name = own.length ? own[0][0] : shiftsOf(st).some(x => x.name === on.shift) ? on.shift : 'Any shift';
      const plan = ((rosterOf(D, st.id, d.date) || {}).p || {})[id], away = on.off || !!plan || ['A', 'L', 'O'].includes(knownMark(D, s, d.date)), tail = own.length || (on.set && !on.off) ? null : out.find(e => e.st === st && e.date === y && late(st, e.name) && of(e, id) && worked(of(e, id)) && did(of(e, id)) && (away || !of(e, id).whole));
      if (num(m.units) && !own.some(([, x]) => has(x.units)) && !night.some(([, x]) => has(x.units))) {
        if (tail) give(tail, id, { units: num(of(tail, id).units) + num(m.units) }); else if (s.team === 'putaway' || retIn(s, d.date) || (s.team === 'packer' && (bothJobs(st, name) || d.date >= POINTS_FROM))) { const e = at(st, d.date, name); give(e, id, { units: num(m.units) }); sent(e, came); }
      }
      if (!(s.team === 'packer' || retIn(s, d.date)) || !(num(m.ipp) || num(m.orders))) continue; const P = own.filter(([, x]) => packed(x)), typed = [...own, ...(P.length ? [] : night)].some(([, x]) => has(x.orders));
      if (P.length) {
        const h = P.map(([n, x]) => packHours(x, st, n)), all = sum(h) || 1; let left = num(m.orders);
        P.forEach(([n, x], i) => { const v = {}; if (!typed && has(m.orders)) { v.orders = i === P.length - 1 ? left : Math.round((num(m.orders) * h[i]) / all); left -= v.orders; } if (Object.keys(v).length) give(at(st, d.date, n), id, v); });
      } else if (tail && packed(of(tail, id))) { if (!typed && has(m.orders) && has(of(tail, id).orders)) give(tail, id, { orders: num(of(tail, id).orders) + num(m.orders) }); }
      else if (num(m.ipp)) { const e = tail && s.team === 'ret' ? tail : at(st, d.date, name); give(e, id, Object.fromEntries(['ipp', 'orders'].filter(k => has(m[k])).map(k => [k, num(m[k])]))); sent(e, came); }
    }
    if (d.date >= POINTS_FROM) for (const s of D.staff) {
      if (s.team !== 'si' || s.storeId !== st.id || (s.joined && s.joined > d.date) || (s.active === false && !(s.left && s.left >= d.date))) continue; if (out.some(e => e.st === st && e.date === d.date && of(e, s.id) && worked(of(e, s.id)))) continue;
      const a = knownMark(D, s, d.date) || 'P', e = out.find(x => x.st === st && x.date === d.date && x.i >= 0 && x.name === shiftOn(D, s, d.date).shift); if (e && worked({ a })) give(e, s.id, { a });
    }
  }
  return out.filter(x => x.date >= from && x.date <= to).sort((a, b) => a.date.localeCompare(b.date) || a.i - b.i);
}
/* Who had each shift of a day and who came, as far as Attendance knows it: Zepto's report, approved leave, the uploaded roster. {shift: {here, of}}.
   A shift with a mark for fewer than half of its people says nothing yet, so it is not in it. Leave and weekly offs are not counted. */
export function cameTo(D, st, date) {
  const L = {}, out = {}; for (const s of D.staff) if (s.storeId === st.id && s.active !== false && !isSupport(s) && !(s.joined && s.joined > date)) { const n = shiftOn(D, s, date).shift, a = n && knownMark(D, s, date); if (n && a !== 'O' && a !== 'L') (L[n] ??= []).push(a); }
  for (const n in L) { const K = L[n].filter(Boolean); if (K.length && K.length >= L[n].length / 2) out[n] = { here: sum(K.map(a => (a === 'P' ? 1 : a === 'H' ? 0.5 : 0))), of: K.length }; } return out;
}
// The same for the whole day: {here, of}, or null while Attendance says nothing. A day with old shift reports counts what those say.
export function cameDay(D, st, date) {
  const S = Object.entries((D.days.find(d => d.storeId === st.id && d.date === date) || {}).shifts || {}).filter(([n, sh]) => !isStore(n) && sh && sh.done).map(([n, sh]) => totals(D, st, n, sh)), L = S.some(t => t.rostered) ? S.map(t => ({ here: t.here, of: t.rostered })) : Object.values(cameTo(D, st, date)), of = sum(L.map(x => x.of));
  return of ? { here: sum(L.map(x => x.here)), of } : null;
}
// The shifts of the store that have numbers, each with its totals `t`. Zepto's lists name only people who worked, so who came is from Attendance.
// People who had no shift in the roster are left out, unless `all` asks for them too: they come under the name 'Any shift'.
export function shiftsDone(D, storeId, from, to, all) {
  const by = {}; return scoreDays(D, storeId, from, to).filter(x => x.sh.done && (all || x.i >= 0)).map(x => {
    const t = totals(D, x.st, x.name, x.sh), raw = (((D.days.find(d => d.storeId === x.st.id && d.date === x.date) || {}).shifts || {})[x.name]) || {}; if (raw.done) { const { here, rostered, attendance } = totals(D, x.st, x.name, raw); return { ...x, old: 1, t: { ...t, here, rostered, attendance } }; }
    const c = (by[`${x.st.id}|${x.date}`] ??= cameTo(D, x.st, x.date))[x.name]; return { ...x, t: { ...t, here: c ? c.here : 0, rostered: c ? c.of : 0, attendance: c ? (c.here / c.of) * 100 : null } };
  });
}
// The points of one shift as the ranking counts them: an old report of its own, with what the whole store's list adds to it.
export function shiftScores(D, st, name, sh, date) {
  if (date < POINTS_FROM) return scoreShift(D, st, name, sh, date);
  const P = ((scoreDays(D, st.id, date, date).find(x => x.name === name) || {}).sh || {}).people || {}, own = (sh && sh.people) || {}, more = (m, x = {}) => Object.fromEntries(['orders', 'units'].filter(k => !has(m[k]) && has(x[k])).map(k => [k, x[k]]));
  return scoreShift(D, st, name, { ...sh, people: { ...P, ...Object.fromEntries(Object.entries(own).map(([id, m]) => [id, { ...m, ...(worked(m) ? more(m, P[id]) : {}) }])) } }, date);
}

// Every shift the rosters give someone who has no usual shift yet.
const planned = (D, s) => Object.values(D.rosters || {}).filter(r => r.storeId === s.storeId && r.p && r.p[s.id]).flatMap(r => Object.values(r.p[s.id])).filter(v => v && v !== 'O');
// Where a store keeps its own prizes or targets for one list. The incharges of all shifts together have the short name.
export const listKey = (shift, team) => (team === 'si' && shift === 'All shifts' ? 'si' : `${shift}|${team}`);
// Does anyone do putaway in this shift: its putaway people, by their usual shift or the roster, or the packers after the store closes?
const putPeople = (D, st, shift) => D.staff.some(s => s.storeId === st.id && s.active !== false && s.team === 'putaway' && (s.shift ? s.shift === shift : (R => !R.length || R.includes(shift))(planned(D, s))));
export const hasPut = (D, st, shift) => bothJobs(st, shift) || isNight(st, shift) || putPeople(D, st, shift);
// The prizes for one team in one shift: the store's own amounts if it has any, or the usual ones.
export function prizesFor(D, st, shift, team, old) {
  const z = D.cfg.prize, P = (st && st.prizes) || {}, own = P[listKey(shift, team)], one = shift === 'All shifts';
  if (Array.isArray(own)) return own.map(num).filter(x => x > 0); if (team === 'si') return z.si.map(num);
  // One list for the whole store without amounts of its own: the longest list that the store has set for one of its shifts, or the usual ones.
  if (one && !old) { const L = shiftsOf(st).map(x => P[`${x.name}|${team}`]).filter(Array.isArray).map(x => x.map(num).filter(v => v > 0)).sort((a, b) => b.length - a.length || sum(b) - sum(a))[0]; return L && L.length ? L : z.ladder.slice(0, num(team === 'packer' ? z.alone : z.top)).map(num); }
  // A shift with only packers has more places for them (`alone`) and none for putaway, until it has a putaway person or amounts of its own.
  const alone = team === 'packer' && !one && !putPeople(D, st, shift); if (team === 'putaway' && !one && !old && !hasPut(D, st, shift)) return [];
  const night = !one && isNight(st, shift);              // packing and putaway each have their own winners at night
  return z.ladder.slice(0, night ? num(z.night) : alone ? num(z.alone) : num(z.top)).map(num);
}
const cfgShift = (D, date) => (date < POINTS_FROM ? D.cfg.rankBy === 'shift' : D.cfg.lists !== 'store');   // is there a list for every shift?

/* ---------- minimum targets ----------
   Nobody wins a prize below the minimum target, whatever their place. For packers and putaway the target gives the points, and `minScore` points can win. The owner sets the usual numbers for a team (cfg.goals)
   and, if needed, own numbers for one shift of one store (store.goals). Each: {by, items, orders, ..., from, old}.
   `by` says if amounts are for the whole week or for each shift worked. A change starts on a Monday: `old` holds what counted before it.
   [key, kind]: sum is an amount to reach, least is an average to reach, most is a limit to stay within. */
export const GOALS = { packer: [['ipp', 'least'], ['orders', 'sum'], ['items', 'sum'], ['wrong', 'most']], putaway: [['units', 'sum'], ['bin', 'most'], ['late', 'most']], si: [['ipp', 'least'], ['ontime', 'least'], ['wrong', 'most'], ['stock', 'most']] };
// What a target can be set on: the numbers that are in Zepto's reports. The packers' list has IPP and orders, the putaway list only the quantity. For an incharge: the IPP of their packers.
export const ASK = { packer: ['ipp', 'orders'], putaway: ['units'], si: ['ipp'] };
/* From the week of 21 December 2026 only those count.
   Weeks before that keep what was asked then, but a number that the reports of the week do not have cannot be reached or missed, so it did not count. */
const WEEK_SHIFTS = 6;   // a week with its weekly off
export const ASK_FROM = '2026-12-21', NOT_IN = ['orders', 'items', 'wrong', 'ontime', 'stock', 'bin', 'late'];
const anyGoal = (g, team) => !!g && GOALS[team].some(([k]) => has(g[k]));
export function goalNow(g, team) { if (!g) return g; const o = { ...g }; for (const [k] of GOALS[team]) if (!ASK[team].includes(k)) o[k] = null; if (team !== 'si' && o.by !== 'shift') { o.by = 'shift'; for (const k of ['orders', 'units']) if (has(o[k])) o[k] = Math.ceil(num(o[k]) / WEEK_SHIFTS); } return o; }   // packers and putaway get their points for each shift, so a target for the whole week is shared by its shifts
const goalAt = (g, week) => { while (g && g.from && g.from > week) g = g.old || null; return g && !g.off ? g : null; };
export function goalFor(D, st, shift, team, week) {
  const now = g => (week >= ASK_FROM ? goalNow(g, team) : g); let own = goalAt(((st && st.goals) || {})[listKey(shift, team)], week); if (own && anyGoal(own, team) && !anyGoal(now(own), team)) own = null;   // it asked only for numbers that no report has
  const g = now(own || goalAt((D.cfg.goals || {})[team], week)); return anyGoal(g, team) ? { ...g, own: !!own } : null;
}
/* The putaway report has only a quantity, so a very small one could win. From the week of 21 December 2026 nobody wins a putaway prize until a minimum quantity is set:
   for the team, or for that shift. An owner who chose "No minimum" for one shift keeps that choice. */
export const PUT_MIN_FROM = '2026-12-21';
export function noMin(D, st, shift, week) { if (week < PUT_MIN_FROM) return false; const own = goalAt(((st && st.goals) || {})[`${shift}|putaway`], week), g = goalAt((D.cfg.goals || {}).putaway, week); if (own && (!anyGoal(own, 'putaway') || has(own.units))) return false; return !(g && has(g.units)); }
// Puts a new target in place from a Monday on. Numbers for earlier weeks stay as they were.
// A target that has not counted for a whole week yet (it starts on `mon`, the Monday of this week, or later) and gets only another day moves: until then the one from before counts.
export function newGoal(old, next, from, mon) { const moves = !!old && !!mon && old.from >= mon && ['by', 'off', ...Object.values(GOALS).flat().map(x => x[0])].every(k => String(old[k] ?? '') === String(next[k] ?? '')), keep = goalAt(moves ? old.old : old, addDays(from, -1)); return { ...next, from, old: keep ? { ...keep, old: null } : null }; }
// What one person did in the week, set against the target: [[key, done, needed, reached, kind]].
// At night packers have two jobs, so an amount is asked only for the part of the shift given to that job.
export function goalRows(D, st, p, week) {
  const g = goalFor(D, st, p.shift, p.role, week); if (!g) return null; const w = p.work, r1 = v => Math.round(v * 10) / 10;
  const L0 = week >= ASK_FROM && p.role === 'packer', known = { orders: L0 || w.orders > 0, items: w.items > 0, wrong: w.items > 0, ontime: w.orders > 0, stock: w.counted > 0, bin: w.binN > 0, late: w.lateN > 0 }, L = GOALS[p.role].filter(([k]) => has(g[k]) && !(w.z && NOT_IN.includes(k) && !known[k])); if (!L.length) return null;
  return L.map(([k, kind]) => {
    if (kind === 'sum') { const need = Math.ceil(num(g[k]) * (w.days ? w.share / w.days : 1) - 1e-9), ord = L0 && k === 'orders', days = ord ? w.ordD : w.days, done = ord && !w.ordD ? null : g.by === 'shift' ? (days ? w[k] / days : 0) : w[k]; return [k, done == null ? null : Math.round(done), need, done != null && done >= need, kind]; }
    const v = k === 'ipp' ? (w.ipD ? w.ipN / w.ipD : null) : k === 'wrong' ? (w.items ? (w.defects / w.items) * 1000 : null) : k === 'bin' ? (w.units ? (w.bin / w.units) * 1000 : null) : k === 'late' ? (w.n ? w.late / w.n : null) : k === 'ontime' ? (w.orders ? 100 - (w.late / w.orders) * 100 : null) : w.counted ? (w.stock / w.counted) * 100 : null;
    const need = num(g[k]), x = v == null ? null : k === 'ipp' ? Math.round(v) : r1(v); return [k, x, need, x != null && (kind === 'least' ? x >= need : x <= need), kind];
  });
}
const goalSay = { orders: 'orders', items: 'items', units: 'units', ipp: 'IPP', wrong: 'wrong items per 1,000', bin: 'wrong bins per 1,000', late: '% late', ontime: '% on time', stock: '% stock not matching' };
export const goalText = (g, team) => (g ? GOALS[team].filter(([k]) => has(g[k])).map(([k, kind]) => `${kind === 'most' ? 'at most ' : ''}${kind === 'sum' ? fmt(num(g[k])) : fmt1(num(g[k]))}${/^%/.test(goalSay[k]) ? goalSay[k] : ' ' + goalSay[k]}${kind === 'sum' ? (g.by === 'shift' ? ' a shift' : ' a week') : ''}`).join(', ') : '');
// How the points come together, for one shift: "IPP 140 or more: 60 points, 150 orders: 40", for putaway "1,500 units: 100 points".
export const pointsText = g => (g && has(g.units) ? `${fmt(num(g.units))} units: ${PUT_PT} points` : g ? Object.keys(PT).filter(k => has(g[k])).map((k, i) => `${k === 'ipp' ? `IPP ${fmt1(num(g.ipp))} or more` : `${fmt(num(g.orders))} orders`}: ${PT[k]}${i ? '' : ' points'}`).join(', ') : '');
const goalWhy = ([k, done, need, , kind]) => (done == null ? `No ${goalSay[k].replace(/^% /, '')} numbers yet` : kind === 'sum' ? `Needs ${fmt(need - done)} more ${goalSay[k]}` : kind === 'least' ? `Needs ${fmt1(need)}${/^%/.test(goalSay[k]) ? goalSay[k] : ' ' + goalSay[k]}, has ${fmt1(done)}` : `Over ${fmt1(need)}${/^%/.test(goalSay[k]) ? goalSay[k] : ' ' + goalSay[k]}`);
const fmt1 = v => r2of(v).toLocaleString('en-IN');   // a limit such as 0.05% must not be shown as 0.1 or 0
// The numbers of the reports behind one line of the ranking: [[key, value]]. IPP is an average, orders and the quantity are added up. null: no report has given it yet.
export function rowNums(w, team) {
  const r1 = v => Math.round(v * 10) / 10, ipp = ['ipp', w.ipD ? Math.round(w.ipN / w.ipD) : null];
  if (w.si) { const v = k => (w.si[k] ? w.si[k][0] / w.si[k][1] : null), r = (k, f) => [k, v(k) == null ? null : f(v(k))]; return [r('ipp', Math.round), r('orders', Math.round), r('units', Math.round)]; }   // for each person of their shift
  return team === 'packer' ? [ipp, ['orders', w.ordD ? w.orders : null]] : team === 'putaway' ? [['units', w.units || null]] : [ipp, ['ontime', w.orders ? r1(100 - (w.late / w.orders) * 100) : null]];
}
const idleWhy = n => (n ? `Packed ${fmt(n)} orders, no putaway quantity in the report` : 'No putaway quantity in the report');
// Which of two lists says more about someone who has none of their own: first the one in which they can win, then the one with more shifts.
export const nearer = (a, b) => !!a.why - !!b.why || b.shifts - a.shifts || b.avg - a.avg;
// Warnings of these kinds take the prize of their week.
export const NO_PRIZE = ['False scan', 'Safety'];
// One week's lists. The same points: whoever is further above the targets comes first, then more shifts. A night packer can be in the packing list and the putaway list, but wins only the bigger prize, and the next person moves up.
export function rank(D, { storeId, from, to, today }) {
  const work0 = () => ({ days: 0, share: 0, n: 0, items: 0, orders: 0, ordD: 0, defects: 0, hrs: 0, ipN: 0, ipD: 0, z: 0, units: 0, bin: 0, binN: 0, late: 0, lateN: 0, stock: 0, counted: 0 }), pack0 = (w, m, st, name, d) => { w.items += num(m.items); w.orders += num(m.orders); if (has(m.orders)) w.ordD += d; w.defects += num(m.defects); const h = packHours(m, st, name); w.hrs += h; w.ipD += h; w.ipN += (ippOf(m, st, name) || 0) * h; if (direct(m)) w.z++; };
  const cfg = D.cfg, now = from >= POINTS_FROM, byShift = cfgShift(D, from), per = {}, own = {}, homeOf = s => (own[s.id] ??= homeShift(D, s, from, to) || 'Any shift');
  for (const { st, date, name, sh } of scoreDays(D, storeId, from, to)) {
    const sc = scoreShift(D, st, name, sh, date), tt = totals(D, st, name, sh), split = splitOf(st, name), both = bothJobs(st, name);
    for (const id in sc) for (const role in sc[id].roles) {
      const x = sc[id].roles[role], s = staffOf(D, id), shift = !byShift || (role === 'si' && !now) ? 'All shifts' : role !== s.team && s.team !== 'ret' ? name : homeOf(s);
      const m = sh.people[id], p = (per[`${id}|${role}|${shift}`] ??= { id, s, role, shift, sum: 0, n: 0, def: 0, breach: false, parts: {}, work: work0() }), w = p.work, d = m.a === 'H' ? 0.5 : 1; w.days += d; w.n++; w.share += d * (role === 'packer' ? split ?? 1 : role === 'putaway' && helps(s, m) && both ? 1 - (split ?? 0.5) : 1);
      if (role === 'packer') pack0(w, m, st, name, d); else if (role === 'putaway') { w.units += num(m.units); w.bin += num(m.binErrors); w.late += num(m.latePct); if (has(m.binErrors)) w.binN++; if (has(m.latePct)) w.lateN++; if (x.parts.length === 1) { w.z++; p.qty = (p.qty || 0) + 1; } }
      else { if (tt.late != null) { w.orders += tt.orders || 0; w.late += tt.late; } else { const x = dayOf(D, st, D.days.find(d => d.storeId === st.id && d.date === date)), o = (x && x.orders) || 100; if (x && x.ontime != null) { w.orders += o; w.late += (o * (100 - x.ontime)) / 100; } } if (tt.defects != null) { w.items += tt.items || 0; w.defects += tt.defects; } if (tt.mismatch != null) { w.stock += num(sh.stockWrong); w.counted += num(sh.stockCounted); } if (tt.ipp != null) { w.ipN += tt.ipp * tt.hrs; w.ipD += tt.hrs; } if (tt.packers) w.z++; }
      if (x.nums) for (const k in x.nums) if (x.nums[k] != null) { const q = ((w.si ??= {})[k] ??= [0, 0]); q[0] += x.nums[k]; q[1]++; }
      p.sum += x.raw; p.over = (p.over || 0) + (x.over || 0); p.n++; p.def += x.defRate; if (sc[id].breach) p.breach = true;
      for (const y of x.parts) { const q = (p.parts[y.k] ??= { val: 0, max: 0, ...(now ? { hit: 0, n: 0 } : {}) }); q.val += y.val; q.max += y.max; if (now) { q.n++; if (y.val >= y.max) q.hit++; } }
    }
  }
  // A warning for a false scan or for safety in the week means no prize in that week.
  if (now) for (const w of D.warnings || []) if (!w.cleared && NO_PRIZE.includes(w.type) && w.date >= from && w.date <= to) for (const p of Object.values(per)) if (p.id === w.staffId) p.breach = true;
  // While the week is running, amounts are set against the days already finished, so the list shows who is on the way to the target.
  const past = today && today <= to ? clamp(diffDays(from, today), 0, 6) / 7 : 1, gone = clamp(diffDays(from, today && today < to ? today : to) + 1, 0, 7), need = Math.max(1, Math.ceil(num(cfg.weekShifts) * (gone / 7)));
  const groups = {};
  for (const p of Object.values(per)) {
    const g = (groups[`${p.s.storeId}|${p.shift}|${p.role}`] ??= { storeId: p.s.storeId, shift: p.shift, team: p.role, rows: [] }), seen = p.n, avg = now ? Math.min(100, Math.round((seen ? p.sum / seen : 0) * 10) / 10) : seen ? p.sum / seen : 0, goal = goalRows(D, storeOf(D, p.s.storeId), p, from);
    // From the points of the targets: packers, and putaway when its quantity is set. An owner who chose "No minimum" for a shift asks for nothing there.
    const byPoints = now && (p.role === 'packer' ? Object.values(HIT).some(k => p.parts[k]) : p.role === 'putaway' && !!goal && !!p.parts[HIT_PUT]), wk = (goalFor(D, storeOf(D, p.s.storeId), p.shift, p.role, from) || {}).by !== 'shift', miss = !byPoints && (goal || []).find(x => !x[3] && !(past < 1 && x[4] === 'sum' && wk && x[1] >= x[2] * past));
    const why = p.breach ? 'Safety breach or false scan' : p.shift === 'Any shift' ? 'No shift in the roster yet' : p.n < need ? `Needs ${need - p.n} more shift${need - p.n > 1 ? 's' : ''}` : p.role === 'putaway' && noMin(D, storeOf(D, p.s.storeId), p.shift, from) ? 'No minimum quantity set yet' : miss ? goalWhy(miss) : avg < cfg.minScore && (byPoints || !(p.role === 'putaway' && p.qty === p.n)) ? `Needs ${cfg.minScore} points` : '';   // a list by quantity alone, without a target, asks for no points
    g.rows.push({ id: p.id, name: p.s.name, own: p.s.team === p.role, avg, shifts: seen, def: seen ? p.def / seen : 0, breach: p.breach, work: p.work, nums: rowNums(p.work, p.role), why, goal, ...(now ? { over: seen ? Math.round((p.over / seen) * 10) / 10 : 0, home: homeShift(D, p.s, from, to) } : {}), ...(byPoints ? { byPoints: 1 } : {}), miss: !p.breach && p.n >= need && !!miss, parts: now ? Object.fromEntries(Object.entries(p.parts).map(([k, x]) => [k, { ...x, val: Math.min(x.val, x.max) }])) : p.parts, amount: 0, wins: false });
  }
  // A putaway person who is in the day's list only as a packer has no quantity. The list says so, or they would seem to be missing.
  if (now) for (const d of daysFor(D, storeId, from, to)) { const st = storeOf(D, d.storeId), w = st && wholeOf(D, st, d.date); if (w) for (const [id, m] of Object.entries(w.people)) { const s = staffOf(D, id); if (!s || s.team !== 'putaway' || has(m.units) || !(num(m.orders) || num(m.ipp))) continue; const shift = byShift ? homeOf(s) : 'All shifts', g = (groups[`${st.id}|${shift}|putaway`] ??= { storeId: st.id, shift, team: 'putaway', rows: [] }), r = g.rows.find(x => x.id === id); if (r && !r.idle) continue; if (r) { r.idle += num(m.orders); r.why = idleWhy(r.idle); continue; }
    g.rows.push({ id, name: s.name, own: true, avg: 0, over: 0, shifts: 0, def: 0, breach: false, work: work0(), nums: [['units', null]], idle: num(m.orders), why: idleWhy(num(m.orders)), goal: null, miss: false, home: homeShift(D, s, from, to), parts: {}, amount: 0, wins: false }); } }
  const list = Object.values(groups), skip = new Set();
  for (const g of list) { g.prizes = prizesFor(D, storeOf(D, g.storeId), g.shift, g.team, !now); g.rows.sort((a, b) => !!a.idle - !!b.idle || !!a.why - !!b.why || b.avg - a.avg || (now ? b.over - a.over : 0) || a.def - b.def || b.shifts - a.shifts || a.name.localeCompare(b.name)); g.rows.forEach((r, i, L) => { r.rank = i + 1; if (now && !r.why && [L[i - 1], L[i + 1]].some(x => x && !x.why && x.avg === r.avg)) r.tie = 1; }); }
  for (let again = true; again;) {
    again = false; const won = {};
    for (const g of list) { let i = 0; for (const r of g.rows) { r.wins = false; r.amount = 0; r.other = skip.has(`${g.shift}|${g.team}|${r.id}`); if (!r.why && !r.other && i < g.prizes.length) { r.wins = true; r.place = ++i; r.amount = g.prizes[i - 1]; (won[r.id] ??= []).push([g, r]); } } }
    for (const w of Object.values(won)) if (w.length > 1) { w.sort((a, b) => b[1].amount - a[1].amount || b[1].own - a[1].own); for (const [g, r] of w.slice(1)) skip.add(`${g.shift}|${g.team}|${r.id}`); again = true; break; }
  }
  return list.sort((a, b) => TEAMS.indexOf(a.team) - TEAMS.indexOf(b.team) || a.storeId.localeCompare(b.storeId) || shiftNo(D, a) - shiftNo(D, b) || a.shift.localeCompare(b.shift));
}
// The winners of one week. Once an owner confirms them they are fixed, even if a report changes later.
export function weekWins(D, storeId, week, today) {
  const fixed = (D.wins || {})[`${storeId}_${week}`]; if (fixed && fixed.rows) return { rows: fixed.rows, fixed };
  return { fixed: null, rows: rank(D, { storeId, from: week, to: addDays(week, 6), today }).flatMap(g => g.rows.filter(r => r.wins && r.amount).map(r => ({ id: r.id, name: r.name, team: g.team, shift: g.shift, place: r.place, avg: Math.round(r.avg * 10) / 10, amount: r.amount }))) };
}
// A week belongs to the salary month its Sunday is in.
const weeksIn = ({ from, to }) => { const out = []; for (let w = weekStart(from); addDays(w, 6) <= to; w = addDays(w, 7)) out.push(w); return out; };
export const weeksOf = (cfg, month) => weeksIn(paySpan(cfg, month));
export function incentives(D, storeId, month, asOf, span = paySpan(D.cfg, month)) {
  const out = {};
  for (const w of weeksIn(span)) { if (asOf && addDays(w, 6) >= asOf) continue; const { rows, fixed } = weekWins(D, storeId, w, asOf || addDays(w, 7)); for (const r of rows) { const p = (out[r.id] ??= { sum: 0, paid: 0, list: [] }), paid = !!(fixed && (fixed.paid || {})[r.id]); p.sum += num(r.amount); if (paid) p.paid += num(r.amount); p.list.push([w, num(r.amount), paid ? 1 : 0]); } }
  return out;
}
// The shift someone is listed under for a period. New people have no usual shift until the roster gives them one,
// so it is the shift they are on most in the roster, or have worked most. That way they compete in one list, not in their own.
export function homeShift(D, s, from, to) {
  if (s.shift) return s.shift; const names = shiftsOf(storeOf(D, s.storeId)).map(x => x.name), most = L => names.map(n => [n, L.filter(x => x === n).length]).sort((a, b) => b[1] - a[1]).find(x => x[1]), plan = [], came = [];
  for (let d = from; d <= to; d = addDays(d, 1)) { const x = shiftOn(D, s, d); if (x.set && !x.off) plan.push(x.shift); }
  for (const { name, sh } of eachShift(D, s.storeId, from, to)) { const m = (sh.people || {})[s.id]; if (m && worked(m)) came.push(name); }
  return (most(plan) || most(came) || [''])[0];
}
export const shiftNo = (D, x) => { const i = shiftsOf(storeOf(D, x.storeId)).findIndex(s => s.name === x.shift); return i < 0 ? 99 : i; };
/* ---------- the attendance report from Zepto ----------
   days['store_date'].att = {person: {a: how the day counts, p: muster payable, z: muster status, h: hours worked in Thor, w: hours between the punches, fix: a mark set by hand, note, ot: overtime hours written by hand}}
   The payable column decides for everyone: 1 is a full day, 0.5 is half a day. At 0 the status says why: a weekly off is paid, leave follows the paid leaves of the month, anything else is not paid.
   That is also so for F, a day with a punch-in and no valid punch-out, however many hours were worked (the owner's choice, 28 December 2026).
   The hours are only shown. A day that was saved before the payable was kept, or a file without that column, follows the status. */
const ZM = [['O', /^(wo|w o|week(ly)? ?off|off|wfo)$/], ['L', /^(l|cl|sl|pl|el|al|(paid |casual |sick |earned )?leave)$/], ['H', /^(hd|h|half( ?day)?|p\/?2)$/], ['P', /^(p|pr|present|full( ?day)?)$/], ['A', /^(a|ab|abs|absent|f|lop|lwp|no ?show)$/], ['', /^(pending|na|n a|not marked|-|)$/]];
export const zeptoMark = z => { const w = String(z ?? '').trim().toLowerCase().replace(/[._]+/g, ' '), m = ZM.find(([, re]) => re.test(w)); return m ? m[0] : null; };
export function dayMark({ z, pay }) {
  const m = zeptoMark(z), n = num(pay); if (!has(pay)) return m || '';
  if (m === 'L' && (n <= 0 || n >= 1)) return 'L'; if (n >= 1) return 'P'; if (m === 'O') return 'O';
  return n > 0 ? 'H' : m === '' ? '' : 'A';   // pending stays open
}
// What the report itself says about a day. '-' is a day between two of their own that is not in the report: there is no payable, so nobody reported it: nothing is paid for it and nothing is cut. Days saved before 28 December 2026 have an A there, which no longer counts.
const repMark = x => (x.z === '-' ? '' : dayMark({ z: x.z, pay: x.p }) || x.a || '');
// Someone who punched in and not out: Zepto's file has F, and 15 hours between the punches.
export const noOut = x => !!x && /^f$/i.test(String(x.z || '').trim()) && num(x.w) >= 15;
/* Why a day should be looked at: the payable is not what the status says, a status nobody knows, leave that is not paid, or a day that was not in the report. A mark set by hand is settled. */
export function attCheck(x) {
  if (x && !x.fix && !x.a && x.z === '-') return 'gone'; if (!x || x.fix || !x.a) return ''; const m = zeptoMark(x.z), n = { P: 1, H: 0.5, A: 0 }[m];
  if (x.a === 'L') return ''; if (x.a === 'U') return 'leave'; if (m === null) return x.z ? 'new' : '';
  if (has(x.p) && n !== undefined && num(x.p) !== n) return num(x.p) < n ? 'less' : 'more'; return /^f$/i.test(x.z || '') && x.a === 'A' ? 'fail' : '';
}

/* ---------- paid leave ----------
   Everyone gets cfg.leaveMonth paid leaves in each salary month, from the month the store's salary counts from. One that is not used is kept for the months after, without an end.
   Someone new gets none at once, as the owner decided on 28 December 2026: the first one comes when they have worked for a month (`leaveStart`), and it is for a day from then on. Who joined on 4 December has it from 4 January.
   A day of leave is paid while there is one left, the earliest day first. After that it is U, leave without pay.
   An owner can still decide about a day: Paid leave by hand, or a request approved with pay (paid: true) or without (false). 'rule' leaves it to the paid leaves of the month.
   Leave that an owner paid uses them up first, but never those of a later month. A month that is closed counts what was paid in it.
   Only inside this part, V is a day of leave that is not settled yet. */
const said = (D, id, date) => { const q = onLeave(D, id, date); return !q ? '' : q.data.paid === false ? 'U' : q.data.paid === 'rule' ? 'V' : 'L'; };
const rawAtt = (D, d, id) => { const x = d && d.att && d.att[id]; if (!x) return ''; if (x.fix) return x.fix; if (x.z === '-') return said(D, id, d.date); const a = repMark(x); return a === 'A' || a === 'L' ? said(D, id, d.date) || (a === 'A' ? 'A' : num(x.p) >= 1 ? 'L' : 'V') : a; };
const rawRos = (D, id, date, a) => (a === 'L' || a === 'A' ? said(D, id, date) || (a === 'L' ? 'V' : 'A') : a);
const leaveEach = cfg => Math.max(0, num((cfg || {}).leaveMonth ?? DEFAULT_CFG.leaveMonth));
// A month that was closed, or settled in a final pay: the row that was kept, with the days that were paid. A final pay counts only for the months after it, so it can still be worked out again itself.
const shutRow = (D, id, m, over) => { const f = over && finalRow(D, id, m); if (f && f.at) return f; for (const k in D.closed || {}) if (k.endsWith(`_${m}`)) { const r = ((D.closed[k] || {}).rows || []).find(r => r.id === id); if (r && r.at) return r; } return null; };
// The first day on which a paid leave can be taken: one month after joining. Empty when nobody knows the day of joining, then it is no new person.
export const leaveStart = s => (s && s.joined ? addMonthsTo(s.joined, 1) : '');
/* The paid leaves of one person in one salary month: {had: what was left from before and this month's own, used, left, days: the days of leave that they pay, start: the day of the first paid leave}. */
export function leaveIn(D, s, m) {
  const st = storeOf(D, s.storeId) || {}, cfg = cfgOf(D, s), from = payFromOf(D, s), base = from || st.since || '', begin = base && s.joined > base ? s.joined : base, first = begin ? payMonth(cfg, begin) : m, start = leaveStart(s); let had = 0, used = 0, left = 0, days = new Set();
  for (let k = first < m ? first : m; k <= m; k = addMonths(k, 1)) {
    const shut = shutRow(D, s.id, k, k < m), sp = paySpan(cfg, k); had = left + (sp.to >= start ? leaveEach(cfg) : 0);
    if (shut && k < m) { used = num(shut.at.L); left = Math.max(0, had - used); continue; }
    const x = rawDays(D, s.id, [sp.from, s.joined || '', from].sort()[2], sp.to).days, of = a => Object.keys(x).filter(d => x[d] === a).sort(), own = of('L').length;
    days = new Set(of('V').filter(d => d >= start).slice(0, Math.max(0, Math.floor((shut ? num(shut.at.L) : had) - own + 1e-9)))); used = own + days.size; left = Math.max(0, had - used);
  }
  return { had, used, left, days, start };
}
const settle = (D, id, date, a) => { if (a !== 'V') return a; const s = staffOf(D, id); return s && leaveIn(D, s, payMonth(cfgOf(D, s), date)).days.has(date) ? 'L' : 'U'; };
// Unused leave is counted from the first month that is not closed, so the days from here on are needed. Empty when every month before this one is closed.
// Housekeeping and security have months of their own, so theirs are looked at too, from the first one that someone worked in.
export function leaveFrom(D, today) {
  let out = ''; const look = (cfg, a, shut) => { for (let k = payMonth(cfg, a), now = payMonth(cfg, today); k < now; k = addMonths(k, 1)) if (!shut(k)) { const f = paySpan(cfg, k).from; if (!out || f < out) out = f; break; } };
  for (const st of D.stores) {
    const a = st.payFrom || st.since; if (!a || st.active === false) continue; look(D.cfg, a, k => ((D.closed || {})[`${st.id}_${k}`] || {}).rows);
    for (const s of D.staff || []) if (s.storeId === st.id && isSupport(s) && s.active !== false) { const b = payFromOf(D, s) || a; look(cfgOf(D, s), s.joined > b ? s.joined : b, k => shutFor(D, s, k)); }
  }
  return out;
}
// The mark that counts for one person on one day of the report.
export const attMark = (D, d, id) => (d ? settle(D, id, d.date, rawAtt(D, d, id)) : '');

/* ---------- salary ---------- */
// upto: the last day that a planned weekly off counts for, on a screen that also shows days to come.
export function attendance(D, staffId, from, to, upto = to) {
  const { V, ...c } = rawDays(D, staffId, from, to), book = {}, s = staffOf(D, staffId), cfg = cfgOf(D, s);
  if (V) for (const d in c.days) if (c.days[d] === 'V') { const m = payMonth(cfg, d), a = s && (book[m] ??= leaveIn(D, s, m)).days.has(d) ? 'L' : 'U'; c.days[d] = a; c[a]++; }
  c.A += c.U;   // for salary, leave that is not paid is a day away like any other
  c.plan = offsPlanned(D, s, from, upto < to ? upto : to, c.days); for (const d of c.plan) { c.days[d] = 'O'; c.O++; } return c;
}
/* Weekly offs that no report has, but the roster has them, or it is the person's usual weekly off. They are paid like the ones in Zepto's report, as the owner asked on 28 December 2026: 13 days present, 1 weekly off, 1 half day and 1 absent are 14.5 paid days.
   Any mark of the day comes first. A planned one counts only
   - on the person's own days, from joining to the last day,
   - when they came to work at least once in that salary month, so nobody is paid for the offs of a month they never came in,
   - once: when a report has the weekly off on another day of that week, it was moved there. The usual weekly off gives way to the roster in the same way. */
function offsPlanned(D, s, from, to, days) {
  const out = [], M = {}, cfg = cfgOf(D, s); if (!s || (s.active === false && !s.left)) return out;
  for (let d = s.joined > from ? s.joined : from, end = s.left && s.left < to ? s.left : to; d <= end; d = addDays(d, 1)) {
    if (days[d]) continue; const x = shiftOn(D, s, d); if (!x.off) continue;
    const m = payMonth(cfg, d), all = (M[m] ??= (sp => rawDays(D, s.id, s.joined > sp.from ? s.joined : sp.from, sp.to).days)(paySpan(cfg, m))); if (!Object.values(all).some(a => worked({ a }))) continue;
    const p = (((isSupport(s) ? null : rosterOf(D, s.storeId, d)) || {}).p || {})[s.id] || {}, w = weekStart(d); if (!x.set && Object.values(p).includes('O')) continue;
    if (!Array.from({ length: 7 }, (_, i) => addDays(w, i)).some(y => y !== d && all[y] === 'O' && p[y] !== 'O')) out.push(d);
  }
  return out;
}
// The days as Zepto's report, the roster and old shift reports have them, before leave is settled.
function rawDays(D, staffId, from, to) {
  const c = { P: 0, H: 0, A: 0, L: 0, O: 0, U: 0, V: 0, ot: 0, marked: 0, days: {} }, ros = rosMarks(D, staffId, from, to), over = {};
  for (const d of daysFor(D, null, from, to)) {
    const q = d.support && d.support[staffId]; if (q && q.a) { c.days[d.date] = q.a; c.ot += num(q.ot); if (c[q.a] !== undefined) c[q.a]++; c.marked++; continue; }
    const o = num(((d.att || {})[staffId] || {}).ot); if (o) over[d.date] = o;   // overtime that someone wrote for the day
    const z = rawAtt(D, d, staffId), w = ros[d.date];
    if (z) { c.days[d.date] = z; c[z]++; c.marked++; for (const sh of Object.values(d.shifts || {})) { const m = sh && sh.people && sh.people[staffId]; if (m && m.a) c.ot += num(m.ot); } continue; }
    if (w && rosWins(d, staffId, w)) continue;   // counted below
    for (const sh of Object.values(d.shifts || {})) {
    const m = sh && sh.people && sh.people[staffId];
    if (!m || !m.a) continue; const a = ((m.a === 'A' || m.a === 'L') && said(D, staffId, d.date)) || m.a;
    if (c.days[d.date] === undefined || worked(m)) c.days[d.date] = a;
    c.ot += num(m.ot);
    if (c[a] !== undefined) c[a]++;
    c.marked++;
    }
  }
  for (const d in ros) if (c.days[d] === undefined) { const a = rawRos(D, staffId, d, ros[d].a); c.days[d] = a; c[a]++; c.marked++; }
  for (const d in over) if (['P', 'H', undefined].includes(c.days[d])) c.ot += over[d];   // a day away has no overtime
  return c;
}
// What a mark of the roster means for one person: leave is settled like leave in Zepto's report, and an approved leave stays one when the roster says absent.
export const rosDay = (D, staffId, date, a) => settle(D, staffId, date, rawRos(D, staffId, date, a));
/* Present, absent, leave and weekly off from the uploaded roster: {date: {a: mark, t: when it was read}}. */
export function rosMarks(D, staffId, from, to) { const out = {}, s = staffOf(D, staffId); if (!s) return out; for (let w = weekStart(from); w <= to; w = addDays(w, 7)) { const r = (D.rosters || {})[`${s.storeId}_${w}`], m = r && r.m && r.m[staffId]; for (const d in m || {}) if (d >= from && d <= to && m[d] && MARKS[m[d].a]) out[d] = m[d]; } return out; }
// When a shift report and the uploaded roster say different things, the later one counts. But someone with items, orders or units in the report was at work.
export function rosWins(d, staffId, w) { for (const sh of Object.values(d.shifts || {})) { const m = sh && sh.people && sh.people[staffId]; if (!m || !m.a || (w.a === 'L' && (m.a === 'A' || m.a === 'L'))) continue; if (worked(m) && (num(m.items) || num(m.orders) || num(m.units) || direct(m))) return false; if (num(sh.done) >= num(w.t)) return false; } return true; }
/* Each person has their own pay: {mode, amount, ot, pf, esi, extra, extraName, less, lessName, from, hist}.
   A raise starts on a date. The old pay stays in `hist`, so days before the raise are still paid at the old rate. */
export const RATE = ['mode', 'amount', 'att', 'ot', 'extra', 'extraName', 'less', 'lessName'];
const rate = (p, from) => ({ from: from || '', ...Object.fromEntries(RATE.map(k => [k, p[k] ?? (k === 'mode' ? 'monthly' : k.endsWith('Name') ? '' : null)])) });
// The attendance bonus inside a monthly salary: the person's own amount, or the usual one.
export const attOf = (cfg, r) => (r.mode === 'daily' || !num(r.amount) || cfg.noAtt ? 0 : Math.min(num(r.amount), has(r.att) ? num(r.att) : num(cfg.attBonus)));
// A shift incharge, housekeeping and security have no attendance bonus: the whole salary is base pay, also when a bonus was typed for the person before.
// The salary month of housekeeping and security is the month of the calendar (payEnd 0, see payFromOf).
export const noBonus = s => !!s && (s.team === 'si' || isSupport(s));
// Always read a bonus or a salary month of a person with these settings, never with D.cfg.
export const cfgOf = (D, s) => (noBonus(s) ? { ...D.cfg, attBonus: 0, noAtt: true, ...(isSupport(s) ? { payEnd: 0 } : {}) } : D.cfg);
/* Which marks are paid days, as the owner decided on 29 December 2026. The salary for the working days is the paid days × the pay of one day (a half day H is half):
   - everyone: present, absent, weekly off and paid leave. What the absent days take is a line of its own, see below.
   - a shift incharge: present, weekly off and paid leave. An absent day is just not paid, and nothing more is cut.
   - housekeeping and security: only the days they came. */
export const paysOf = s => (isSupport(s) ? 'PH' : noBonus(s) ? 'PHOL' : 'PHAOL');
/* What an absence takes from everyone else. Leave that is not paid is an absence, half a day of work is not.
   - Each of the first ABSENT_FEW absent days of a salary month takes ABSENT_CUT from the attendance bonus, never more than the bonus, and nothing from the salary.
   - From the next one on, each absent day takes one day of base pay from the salary (`absCut`, for `absN` days): 11 absent are 9 days. So a day is never taken twice, because all 11 are in the paid days.
   - Who did not come on a single day of the salary month gets nothing for it: no pay for the absent days and none for the weekly offs.
   The bonus is a whole one for the salary month, also for who joined in the middle of it: 1,000 with 1 absent leaves 500.
   It is the same in every month, also in the one that is running: the salary list has the whole bonus less the days absent so far. A day that nobody reported takes nothing from it.
   Only for who leaves in the month the bonus and what is cut from it go by the days. The cost of some days (`span`, `byDay`), for the profit so far, has the part of the bonus for those days.
   Someone who did not work a single day of the month has not earned any of the bonus. */
export const ABSENT_CUT = 500, ABSENT_FEW = 2;
// How many of these absent days take ABSENT_CUT, by salary month. A list for other days than the salary month (a month of the calendar) can have days of two salary months: each has its own first days.
const bonusDays = (cfg, days) => { const n = {}; for (const d of days) { const m = payMonth(cfg, d); n[m] = Math.min(ABSENT_FEW, (n[m] || 0) + 1); } return n; };
// The absent days of an attendance, the earliest first.
const goneDays = ({ days }) => Object.keys(days).filter(d => days[d] === 'A' || days[d] === 'U').sort();
// The absent days that take a day of pay: all after the first ABSENT_FEW of their salary month. `n` has the absent days that a month had before these.
const overDays = (cfg, days, n = {}) => days.filter(d => { const m = payMonth(cfg, d); return (n[m] = (n[m] || 0) + 1) > ABSENT_FEW; });
/* Which part of the month's bonus the days from..to give, by salary month. `f` is their part of the salary. In the month of joining the whole bonus belongs to the days from joining on. */
const bonusShare = (cfg, s, from, to, f) => {
  const all = diffDays(from, to) + 1, out = {};
  for (let a = from; a <= to;) { const m = payMonth(cfg, a), q = paySpan(cfg, m), b = q.to < to ? q.to : to, n = diffDays(a, b) + 1; out[m] = s.joined > q.from && s.joined <= q.to ? n / (diffDays(s.joined, q.to) + 1) : (f * n) / all; a = addDays(b, 1); }
  return out;
};
// The pay of one day with its paise: 677.42, or 700.
export const dayRs = n => (Math.round(num(n) * 100) / 100).toLocaleString('en-IN', num(n) % 1 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : {});
export const ratesOf = p => [...((p && p.hist) || []), rate(p || {}, (p && p.from) || '')].sort((a, b) => a.from.localeCompare(b.from));
export const rateOn = (p, date) => ratesOf(p).filter(r => r.from <= date).pop() || ratesOf(p)[0];
export const samePay = (a, b) => !RATE.some(k => String(rate(a || {})[k] ?? '') !== String(rate(b || {})[k] ?? ''));
/* The pay from a day on. The days before it keep what they had, and without a day it holds from the beginning.
   The same pay with another day moves its start, earlier or later: the pay from before it then holds until the new day. With no day given at all (undefined) the same pay stays as it is. */
export function newPay(old, next, from) {
  const p = old || {}, out = { ...p, ...next }, same = samePay(p, out);
  if (same && from == null) return { ...out, from: p.from || '', hist: p.hist || [] };
  const hist = num(p.amount) && from ? (same ? p.hist || [] : ratesOf(p)).filter(r => r.from < from) : [];
  let start = hist.length ? from : ''; while (hist.length && samePay(hist[hist.length - 1], out)) start = hist.pop().from;   // back to the pay of the days before: that is one pay, not two
  return { ...out, from: start, hist };
}
// The same for the pay of today, when a later one is already planned: the planned one stays.
export function payNow(old, next, from, today) {
  const L = ratesOf(old), later = L.filter(r => r.from > today && r.from > from); if (!later.length || later.length === L.length) return newPay(old, next, from);
  const was = L.slice(0, -later.length), x = newPay({ ...old, ...was.pop(), hist: was }, next, from), last = later.pop(); return { ...x, ...last, hist: [...x.hist, rate(x, x.from), ...later] };
}
/* Where the start of a pay falls for this person. L: every pay with its first day. first: the first day that is paid at all, and why: they joined on it ('join') or the store's salaries count from it ('store').
   all: every paid day has the last pay. shut: closed months with days whose pay is another one than in `old`. They keep their numbers. */
export function payStart(D, s, pay, old) {
  const a = s.joined || '', b = payFromOf(D, s), first = a > b ? a : b, L = ratesOf(pay), end = L[L.length - 1];
  const shut = Object.keys(D.closed || {}).filter(k => k.startsWith(`${s.storeId}_`)).map(k => k.slice(s.storeId.length + 1)).filter(m => shutFor(D, s, m) && (({ from, to }) => to >= first && datesIn({ from: from > first ? from : first, to }).some(d => !samePay(rateOn(pay, d), rateOn(old, d))))(paySpan(cfgOf(D, s), m))).sort();
  return { L, first, why: !first ? '' : a > b ? 'join' : 'store', all: end.from <= first, shut };
}
/* ---------- on whose payroll ----------
   Zepto can pay the salary of a shift incharge and of a store manager, never of anyone else.
   staff.roll = 'zepto': Zepto pays the salary. From us an incharge gets the weekly incentives, a manager nothing, and both a bonus if the owner adds one.
   staff.roll = '': on our payroll, with salary and incentives. Not there at all: nobody has said it yet, as for people added before the app asked. Until then it counts as ours, and the owner is asked.
   staff.rollFrom: the day of the last switch. On the days before it, the other one held. Empty: it was always so. */
export const zeptoPaid = s => !!s && s.roll === 'zepto';
export const isManager = (D, s) => !!s && (!!((D || {}).managers || {})[s.id] || /^store manager$/i.test(String(s.job || '').trim()));
// What a person does, in words. Someone who was made a manager later has no work title typed, and is not “Other”.
export const jobOf = (D, s) => s.job || (isManager(D, s) ? 'Store Manager' : TEAM_ONE[s.team]);
export const canRoll = (D, s) => !!s && !isSupport(s) && (s.team === 'si' || isManager(D, s));
// Nobody has said yet who pays the salary of this incharge or manager.
export const rollOpen = (D, s) => canRoll(D, s) && s.active !== false && s.roll == null;
// Zepto pays the salary and the person is in no weekly list, so there is nothing to pay from here, apart from a bonus.
export const nothingDue = s => zeptoPaid(s) && !RANKED.includes(s.team);
// The days from..to on which the salary is ours. An empty span (to before from) when Zepto pays all of them.
export function ourDays(s, from, to) { const d = (s && s.rollFrom) || ''; return zeptoPaid(s) ? [from, d > from ? (d <= to ? addDays(d, -1) : to) : addDays(from, -1)] : [d > from ? d : from, to]; }
export function payrollRow(D, s, month, asOf, inc, since, span0, byDay = !!span0 || !!since) {
  const cfg = cfgOf(D, s), span = span0 || paySpan(cfg, month);
  const incentive = inc ? inc.sum : 0, incPaid = inc ? inc.paid : 0, last = span.to, dim = diffDays(span.from, last) + 1, first = [span.from, since || '', payFromOf(D, s)].sort()[2];
  const end0 = [last, asOf || last, s.left || last].sort()[0], start0 = s.joined && s.joined > first ? s.joined : first, [start, end] = ourDays(s, start0, end0);
  // 1: Zepto pays the salary of all these days, so there are only incentives. 2: of some of them.
  const zepto = start0 > end0 ? (zeptoPaid(s) ? 1 : 0) : end < start ? 1 : start !== start0 || end !== end0 ? 2 : 0;
  const p = cfg.cuts ? D.pay[s.id] || {} : { ...D.pay[s.id], pf: 0, esi: 0 }, at = attendance(D, s.id, start, end), days = end < start ? 0 : diffDays(start, end) + 1;
  // One part for each rate that applied during the month. Most months have just one.
  const partsTo = z => (!days ? [] : ratesOf(p).map((r, i, a) => ({ r, from: r.from > start ? r.from : start, to: a[i + 1] && a[i + 1].from <= z ? addDays(a[i + 1].from, -1) : z })).filter(x => x.from <= x.to)), parts = partsTo(end);
  const now = parts.length ? parts[parts.length - 1].r : zepto === 1 ? rate({}) : rateOn(p, last), amt = num(now.amount), div = cfg.divisor === 'month' ? dim : num(cfg.divisor) || dim;
  // A whole month pays the whole salary, however many days it has. Part of a month pays by the day.
  // A day that nobody reported does not count: nothing is paid for it, no base pay and no share of a fixed extra, and nothing is cut, also not from the bonus. It is no absence and no day of work. `un` is the base of such days, so an owner can see what waits for a report. `unAtt` is the bonus of someone who has no day of work yet.
  // The slip counts only the person's own days: from joining, up to today or the last day. later: own days of the month that have not come yet. They are on no line.
  const mine = zepto === 1 ? [start, end] : ourDays(s, start0, [last, s.left || last].sort()[0]), later = zepto === 1 ? 0 : Math.max(0, (mine[1] < mine[0] ? 0 : diffDays(...mine) + 1) - days);
  const shareOf = n => (n >= dim ? 1 : Math.min(1, n / div)), share = shareOf(days), unmarked = Math.max(0, days - Object.keys(at.days).length);
  // While the month is running, someone who has not come yet still can. offN: how many absent days take ₹500 from the bonus.
  const idle = !(at.P + at.H + at.L), none = idle && at.A > 0 && !later, gone = goneDays(at), offs = idle ? {} : bonusDays(cfg, gone.filter(d => parts.some(x => d >= x.from && d <= x.to && attOf(cfg, x.r) > 0))), offN = sum(Object.values(offs)), part = {};
  const pays = paysOf(s), seenIn = {}, inMonth = d => { const m = payMonth(cfg, d); return (seenIn[m] ??= Object.keys(at.days).some(x => 'PHL'.includes(at.days[x]) && payMonth(cfg, x) === m) || (q => { const a = q[0] <= q[1] ? attendance(D, s.id, ...q) : {}; return num(a.P) + num(a.H) + num(a.L) > 0; })((q => ourDays(s, [q.from, s.joined || '', payFromOf(D, s)].sort()[2], [q.to, s.left || q.to].sort()[0]))(paySpan(cfg, m)))); };
  // The cost of only some days of the month counts the absent days before them too, so the parts of a month cut the same days as the whole list.
  const m0 = byDay && days ? payMonth(cfg, start) : '', own0 = m0 ? ourDays(s, [paySpan(cfg, m0).from, s.joined || '', payFromOf(D, s)].sort()[2], start)[0] : '', over = overDays(cfg, gone, own0 && own0 < start ? { [m0]: goneDays(attendance(D, s.id, own0, addDays(start, -1))).length } : {}).filter(d => pays.includes('A') && inMonth(d));
  // How many days of these marks belong to a salary month in which they never came: those are not paid.
  const never = (x, marks) => Object.keys(x.days).filter(d => marks.includes(x.days[d]) && !inMonth(d)).length;
  let base = 0, cut = 0, absCut = 0, absN = 0, un = 0, unAtt = 0, ot = 0, extra = 0, less = 0, att = 0, attLost = 0;
  for (const { r, from, to } of parts) {
    const x = parts.length > 1 ? attendance(D, s.id, from, to) : at, long = diffDays(from, to) + 1, f = (share * long) / days, a = num(r.amount), gone = (pays.includes('A') ? never(x, 'AU') : x.A) + (pays.includes('O') ? never(x, 'O') : x.O) + (pays.includes('L') ? 0 : x.L) + x.H * 0.5, away = Math.min(gone / div, f), work = x.P + x.H * 0.5 + (pays.includes('L') ? x.L : 0), blank = Math.max(0, long - Object.keys(x.days).length); let hourly;
    // The share of the month that nobody reported. Days that were worked and paid leave are always paid, also when a day is the salary ÷ 26 or ÷ 30.
    const hole = blank ? Math.min(f - away - Math.min(f - away, work / div), Math.max(blank / div, (f * blank) / long)) : 0, open = hole > 1e-9 ? hole : 0;
    if (r.mode === 'daily') { const v = a * work; base += v; hourly = a / 8; }
    else { const bonus = attOf(cfg, r), b = a - bonus, c = Math.min((b / div) * gone, b * f); base += b * (f - open) - c; cut += c; un += b * open; const k = over.filter(d => d >= from && d <= to).length; absN += k; absCut += (b / div) * k; hourly = a / 26 / 8; }
    ot += x.ot * (num(r.ot) > 0 ? num(r.ot) : hourly * num(cfg.otTimes));
    extra += num(r.extra) * (f - open); less += cfg.cuts ? num(r.less) * f : 0;
  }
  // The bonus: of the whole month, up to the last day of who leaves, or only of these days.
  const upTo = byDay || mine[1] < end ? end : mine[1], own = days ? diffDays(start, upTo) + 1 : 0;
  for (const { r, from, to } of partsTo(upTo)) if (r.mode !== 'daily' && attOf(cfg, r)) { const g = bonusShare(cfg, s, from, to, (shareOf(own) * (diffDays(from, to) + 1)) / own); for (const m in g) { part[m] = (part[m] || 0) + g[m]; att += attOf(cfg, r) * g[m]; } }
  if (idle && !none) { unAtt = att; att = 0; }
  attLost = none ? att : Math.min(att, sum(Object.keys(offs).map(m => offs[m] * ABSENT_CUT * (part[m] || 0)))); att -= attLost;
  const bonusNow = attOf(cfg, now), baseNow = now.mode === 'daily' ? 0 : amt - bonusNow;
  const once = D.advances.filter(a => a.staffId === s.id && a.month === month), of = k => sum(once.filter(a => (a.kind || 'advance') === k).map(a => a.amount));
  const advance = of('advance'), bonus = of('bonus'), fine = of(cfg.cuts ? 'cut' : '-'); extra = Math.round(extra); less = Math.round(less);
  // Whole rupees that still add up: fix = base + cut + un and fixAtt = att + attLost + unAtt. Each one is rounded on its own. Only when they would be a rupee off together, the last one takes the rest.
  const split = (paid, lost, open) => { const a = Math.round(paid), b = Math.round(lost), c = Math.round(open), all = paid + lost + open; if (Math.abs(a + b + c - all) < 1 - 1e-6) return [a + b + c, a, b, c]; const t = Math.round(all); return open ? [t, a, b, t - a - b] : [t, a, t - a, 0]; };
  const [fix, base1, cut1, unR] = split(base, cut, un), [fixAtt, att1, lostR, unAttR] = split(att, attLost, unAtt); att = att1;
  // The base pay less what the absent days take is right to the rupee too.
  const cutAbs = Math.min(absCut, base), one = cutAbs > 0 ? Math.round(base - cutAbs) + Math.round(cutAbs) - base1 : 0, cutR = cut1 - one; absCut = Math.round(cutAbs); base = base1 + one;
  ot = Math.round(ot); const gross = base + att + ot + incentive + extra + bonus;   // each line is rounded before they are added, so a slip always adds up
  // PF, ESI and tax are for what was really earned: the absent days that are cut again are not in it.
  const earned = gross - absCut, pfWage = Math.min(base - absCut, num(cfg.pfCeiling));
  const pf = p.pf ? Math.round(pfWage * cfg.pfEmp / 100) : 0, pfEr = p.pf ? Math.round(pfWage * cfg.pfEr / 100) : 0;
  const esiOn = p.esi && zepto !== 1 && (now.mode === 'daily' ? amt * 26 : amt) + num(now.extra) <= num(cfg.esiCeiling);
  const esi = esiOn ? Math.ceil(earned * cfg.esiEmp / 100 - 1e-9) : 0, esiEr = esiOn ? Math.ceil(earned * cfg.esiEr / 100 - 1e-9) : 0;
  const pt = cfg.ptOn && cfg.cuts && zepto !== 1 && earned >= num(cfg.ptFrom) ? num(month.endsWith('-02') ? cfg.ptFeb : cfg.ptAmt) : 0;
  const seen = zepto === 1 ? attendance(D, s.id, start0, end0) : at;
  return {
    id: s.id, name: s.name, team: s.team, shift: s.shift || '', mode: now.mode || 'monthly', rate: amt, ...(zepto ? { zepto } : {}), at: { P: seen.P, H: seen.H, A: seen.A, L: seen.L, O: seen.O, U: seen.U, ot: seen.ot }, unmarked,
    fix, fixAtt, ...(zepto === 1 ? {} : { pays: Object.keys(at.days).length && !Object.keys(at.days).some(inMonth) ? '' : pays }), ...(now.mode === 'daily' || zepto === 1 ? {} : { came: base, offN, absN, absCut }), un: unR, unAtt: unAttR, ...(days && share < 1 && now.mode !== 'daily' && zepto !== 1 ? { ours: [start, end] } : {}), ...(later && amt && now.mode !== 'daily' ? { laterN: later } : {}),
    base, cut: cutR, att, attLost: lostR, bon: bonusNow, day: now.mode === 'daily' ? amt : Math.round((baseNow / div) * 100) / 100, div, ot, incentive, incPaid, ...(inc && inc.list.length ? { weeks: inc.list } : {}), extra, extraName: now.extraName || '', bonus, less, lessName: now.lessName || '', fine, notes: once.filter(a => a.kind && a.kind !== 'advance' && a.note).map(a => a.note).join(', '), gross: Math.round(gross), pf, esi, pt, advance,
    ...(parts.some(({ r }) => num(r.amount) !== amt || r.mode !== now.mode || attOf(cfg, r) !== bonusNow) ? { rates: parts.map(({ r, from }) => [from, num(r.amount), r.mode, num(r.amount) - attOf(cfg, r)]) } : {}),
    net: Math.round(gross) - absCut - pf - esi - pt - advance - less - fine - incPaid, cost: Math.round(gross) - absCut + pfEr + esiEr - less - fine, er: pfEr + esiEr, noPay: !amt && zepto !== 1,
  };
}
const daysOf = n => `${n} day${n === 1 || n === 0.5 ? '' : 's'}`;
// What the days present give. A month that was closed before 28 December 2026 does not have it, so it is worked out from its day.
export const cameOf = r => (r.mode === 'daily' ? r.base : has(r.came) ? r.came : Math.min(r.base, Math.round(num(r.day) * workDays(r))));
// The days at work: half a day of work is half a day present. The other half is no absence and no deduction, it is just not paid.
export const workDays = r => num(r.at.P) + num(r.at.H) / 2;
// The base salary that was fixed for a whole month. With a raise in the month it is the new one.
export const fixOf = r => (r.mode === 'daily' || r.zepto === 1 ? 0 : num(r.rate) - num(r.bon));
// How many days a slip is for, when they are not a whole month.
export const ownDays = r => (r.ours ? diffDays(r.ours[0], r.ours[1]) + 1 : 0);
// The attendance bonus of the reported days, before an absence.
export const bonusOf = r => num(r.att) + num(r.attLost);
/* The paid days as the owner counts them since 28 December 2026: present, absent, weekly off and paid leave are one day each, a half day is half. 14 present, 1 absent and 2 weekly offs are 17. Days that nobody reported are not in it.
   Which of them count is in the row (`pays`, see paysOf). Pay by the day has only the days that are paid.
   A list that was closed when days not reported were paid as well has those days in it too. */
const paidParts = r => { const at = k => num((r.at || {})[k]), D = r.mode === 'daily'; return [['P', at('P'), 1], ['H', at('H'), 0.5], ...(D ? [] : [['A', at('A') - at('U'), 1], ['U', at('U'), 1], ['O', at('O'), 1]]), ['L', at('L'), 1]].filter(x => x[1] && (r.pays == null || r.pays.includes(x[0] === 'U' ? 'A' : x[0]))); };
export const paidDays = r => sum(paidParts(r).map(([, n, v]) => n * v)) + (openPaid(r) ? num(r.unmarked) : 0);
// '13 present + 0.5 (1 half day) + 1 absent + 1 weekly off'. `say` gives the words in another language.
const PAID = { P: () => 'present', H: n => `half day${n === 1 ? '' : 's'}`, A: () => 'absent', U: () => 'leave not paid', O: n => `weekly off${n === 1 ? '' : 's'}`, L: () => 'paid leave', NR: () => 'not reported' };
const partText = say => ([k, n, v]) => (v === 1 ? `${n} ${say(k, n)}` : `${n * v} (${n} ${say(k, n)})`);
export const paidText = (r, say = (k, n) => PAID[k](n)) => [...paidParts(r).map(partText(say)), ...(openPaid(r) ? [`${num(r.unmarked)} ${say('NR', num(r.unmarked))}`] : [])].join(' + ');
// '13 present + 0.5 (1 half day)': what the working days are. Only needed when there is a half day.
export const workText = (r, say = (k, n) => PAID[k](n)) => (num(r.at.H) ? paidParts(r).filter(([k]) => k === 'P' || k === 'H').map(partText(say)).join(' + ') : '');
// Days that nobody reported were paid in a month that was closed before this rule (it has no `un`). Its numbers stay as they are.
export const openPaid = r => !!num(r.unmarked) && !has(r.un);
// '26.5 × ₹683.33': how the salary of the working days is worked out. Empty when it is not just that: a raise in the month, or a day that is the salary ÷ 26.
export const paidSum = r => (n => (n && num(r.day) && !r.rates && Math.abs(n * num(r.day) - num(r.base)) < 1 ? `${n} × ₹${dayRs(r.day)}` : ''))(paidDays(r));
/* The lines of a payslip, in the order the owner asked for on 28 and 29 December 2026. First the base salary that was fixed: it is there to know and is never added (kind 'fixed'). Then the paid days, which are no amount (kind 'days').
   Then the salary for the working days, which is the paid days × the pay of a day, the absent days, the attendance bonus and what is cut from it. They add up to what is paid:
   17 paid days ₹11,617, absent 1 day ₹0, bonus ₹1,000, bonus cut −₹500: to pay ₹12,117.
   An absent day stands there with 0 (kind 'zero'), like a day that nobody reported. From the 3rd one on it is a deduction of a day's pay (`absCut`).
   A row without `pays` was saved before this rule: an absent day was not in its salary, and weekly offs and paid leave have lines of their own. It keeps them.
   Only the person's own days are on it, from joining up to today or the last day. Days before joining, after the last day and still to come have no line, as the owner asked on 28 December 2026.
   One line is [words, rupees, kind, short words, note]. Paper takes the words, a screen the short words with the note in small letters below. */
function slipAll(r) {
  const daily = r.mode === 'daily', zep = r.zepto === 1, L = [], add = (n, v, k, short, note) => { if (num(v)) L.push([n, v, k, short, note]); }, zero = (n, note, words) => L.push([words || `${n}, ${note}`, 0, 'zero', n, note]);
  const at = k => num(r.at[k]), here = workDays(r), came = cameOf(r), leave = num(r.leaveV), day1 = r.day ? `${r.div ? `₹${fmt(num(r.rate) - num(r.bon))} ÷ ${r.div} days = ` : ''}₹${dayRs(r.day)} a day` : '';
  if (zep) L.push(['Salary, paid by Zepto', r.base]); else if (daily) L.push([`Pay at ₹${fmt(r.rate)} a day, ${daysOf(here)}`, r.base]);
  else {
    const say = !r.rates ? day1 : r.rates.every(x => has(x[3]) && x[2] !== 'daily') ? r.rates.map((x, i) => `₹${fmt(x[3])}${i ? ` from ${nice(x[0])}` : ''}`).join(', then ') : `changed to ₹${fmt(r.rate)} from ${nice(r.rates[r.rates.length - 1][0])}`;
    const n = ownDays(r), part = n ? `${n === 1 ? nice(r.ours[0]) : `${nice(r.ours[0])} to ${nice(r.ours[1])}`}, ${daysOf(n)}${r.zepto === 2 ? ' on our payroll' : ''}` : '';
    L.push(['Base salary', fixOf(r), 'fixed', 'Base salary', [say, part].filter(Boolean).join('. ')]);
    if (paidDays(r)) L.push(['Paid days', paidDays(r), 'days', 'Paid days', paidText(r)]);
    const A = at('A'), U = at('U'), off = num(r.absCut), k = num(r.absN), what = `${U ? (U === A ? 'Leave, not paid,' : 'Absent or on leave, not paid,') : 'Absent'} ${daysOf(A)}`;
    if (r.pays != null) {
      const n = paidDays(r), pay = r.pays, idle = !pay && 'no day at work, so nothing is paid'; L.push([`Salary for the working days, ${daysOf(n)}`, r.base, '', 'Salary for the working days', paidSum(r) && `paid days × the pay of a day: ${paidSum(r)}`]);
      if (off) add(`${what}, ${daysOf(k)} of pay cut`, -off, '', what, `₹0 for the first ${ABSENT_FEW}, then a day of pay for each${r.rates ? '' : `: ${k} × ₹${dayRs(r.day)}`}`); else if (A) zero(what, idle || (pay.includes('A') ? 'no salary cut' : 'not paid'));
      if (at('O') && pay && !pay.includes('O')) zero(`Weekly off, ${daysOf(at('O'))}`, 'not paid'); if (at('L') && pay && !pay.includes('L')) zero(`Leave, ${daysOf(at('L'))}`, 'not paid');
    } else {
      L.push([`Salary for ${here} working ${daysOf(here).split(' ')[1]}`, came, '', '', workText(r)]);
      add(openPaid(r) ? 'Weekly offs and days not reported' : `Weekly off, ${daysOf(at('O'))}`, r.base - came - leave); add(`Paid leave, ${daysOf(at('L'))}`, leave);
      if (off) add(`${what}, ${daysOf(k)} of pay cut`, -off, '', what, off < Math.floor(k * num(r.day)) && !r.rates ? 'never more than the salary earned' : `₹0 for the first ${ABSENT_FEW}, then a day of pay for each${r.rates ? '' : `: ${k} × ₹${dayRs(r.day)}`}`); else if (A) zero(what, 'no pay, no salary cut');
    }
  }
  if (!zep && num(r.unmarked) && !openPaid(r)) zero(`Not reported ${daysOf(r.unmarked)}`, 'no pay, no cut');
  // The bonus of the days that count, and what the first absent days take from it. A list that was saved before this rule has no `offN`: then it was half or nothing.
  const bonus = bonusOf(r), some = bonus < num(r.bon) ? `₹${fmt(num(r.bon))} for a full month` : '', half = num(r.att) > 0, A = daysOf(at('A')), lost = num(r.attLost), n = num(r.offN);
  add(`Attendance bonus${some ? `, ${some}` : ''}`, bonus, '', 'Attendance bonus', some); 
  if (n) add(`Attendance bonus cut, absent ${A}`, -lost, '', 'Attendance bonus cut', lost < n * ABSENT_CUT ? (half ? `₹${fmt(n * ABSENT_CUT)} in a full month, for ${A} absent` : `all of it, for ${A} absent`) : n > 1 ? `₹${ABSENT_CUT} for each of ${at('A') > n ? 'the first ' : ''}${n} days absent` : `₹${ABSENT_CUT} for 1 day absent`);
  else add(half ? `Half of the attendance bonus, absent ${A}` : 'Attendance bonus not earned, absent this month', -lost, '', 'Attendance bonus cut', half ? `half of it, for ${A} absent` : at('A') ? `all of it, for ${A} absent` : 'no day worked this month');
  add(`Overtime, ${r.at.ot} hours`, r.ot); add(r.weeks && r.weeks.length > 1 ? `Incentive, ${r.weeks.length} weeks` : 'Incentive', r.incentive); add('Incentive already paid', -r.incPaid); add(r.extraName || 'Fixed extra', r.extra); add('Bonus', r.bonus);
  add('PF', -r.pf); add('ESI', -r.esi); add('Professional tax', -r.pt); add('Advance taken back', -r.advance); add(r.lessName || 'Fixed cut', -r.less); add('Other cut', -r.fine);
  add('Already paid', -r.part); add(num(r.held) ? 'Kept back, left without serving the notice' : num(r.notice) < 0 ? `Notice not served, ${r.noticeDays} days` : `Pay for notice not given, ${r.noticeDays} days`, r.notice);
  return L;
}
// Only the lines that add up to what is paid.
const toKnow = l => l[2] === 'fixed' || l[2] === 'days';
export const slipLines = r => slipAll(r).filter(l => !toKnow(l)).map(([k, v]) => [k, v]);
// The same in two columns for a payslip on paper: what the days give, and what is taken off, absences first.
export const slipCols = r => (L => ({ plus: L.filter(([, v, k]) => v > 0 || k === 'zero'), minus: L.filter(([, v]) => v < 0) }))(slipAll(r).filter(l => !toKnow(l)));
// The fixed salary in words, for paper. Empty when there is none.
export const slipBase = r => (l => (l ? `${l[3]} ₹${fmt(l[1])}${l[4] ? `. ${l[4]}` : ''}` : ''))(slipAll(r).find(l => l[2] === 'fixed'));
// 'Paid days 17: 14 present + 1 absent + 2 weekly offs', for paper. Empty when there are none.
export const slipDays = r => (l => (l ? `Paid days ${l[1]}: ${l[4]}` : ''))(slipAll(r).find(l => l[2] === 'days'));
// The same for a screen: [words, rupees, note, fixed]. The fixed salary and the paid days are marked, because they are never added. The paid days are words, '14.5 days', not rupees.
export const slipView = r => slipAll(r).map(([k, v, kind, short, note]) => [short || k, kind === 'days' ? daysOf(v) : v, note || (kind === 'fixed' ? 'for a full month' : ''), toKnow([k, v, kind])]);
export const payWord = r => (num(r.laterN) && !num(r.held) ? 'To pay so far' : 'To pay');
// The first lines of a salary list, for everyone in it, in the same way and the same order. Without the fixed salaries they add up to the base pay and the attendance bonuses, less what the absent days take.
export function listLines(rows) {
  const T = f => sum(rows.map(r => num(f(r)))), gone = T(r => (r.mode === 'daily' || r.zepto === 1 ? 0 : r.at.A)), n = T(r => (openPaid(r) ? 0 : r.unmarked)), cut = T(r => r.absCut);
  return [['Base salaries', T(fixOf), 'fixed for a full month, for everyone', true], ['Salary for the working days', T(cameOf)], ['Weekly offs and paid leave', T(r => r.base - cameOf(r))], ...(gone ? [[`Absent, ${daysOf(gone)} in all`, -cut, cut ? `₹0 for the first ${ABSENT_FEW} of a person, then a day of pay for each` : 'no salary cut']] : []), ...(n ? [[`Not reported, ${daysOf(n)} in all`, 0, 'no pay, no cut']] : []), ['Attendance bonuses', T(bonusOf)], ['Attendance bonus cut', -T(r => r.attLost), 'for absent days']].filter(x => x[1] || /^(Abs|Not)/.test(x[0])).map(x => [x[0], x[1], x[2] || '', !!x[3]]);
}
/* Who is in a salary list at all: nobody before the day the store's salary counts from. And someone who has left without a single mark,
   in a store that has attendance for those days, never worked in them: often the same person added twice. */
export const counts = (D, s, from, to) => payFromOf(D, s) <= to && (s.active !== false || !!s.joined || attendance(D, s.id, from, to).marked > 0 || !D.days.some(d => d.storeId === s.storeId && d.att && d.date >= from && d.date <= to));
// Who is in the list, each with the days of their own salary month. While it runs, asOf is today: whose month has not begun is not in it yet, and whose month is over has all of it.
const inList = (D, s, { from, to }, asOf) => !(asOf && isSupport(s) && from > asOf) && counts(D, s, from, to) && (!s.joined || s.joined <= to) && (!s.left || s.left >= from) && (s.active !== false || !!s.left);
// `span` is given only to share costs out over other days than the salary month. Then a final pay that was fixed for the salary month is not used.
export function payroll(D, storeId, month, asOf, since, span, byDay) {
  const own = !span, sp = span || paySpan(D.cfg, month), inc = incentives(D, storeId, month, own && asOf > sp.to ? null : asOf, sp);
  const rows = D.staff.filter(s => s.storeId === storeId && inList(D, s, own ? paySpan(cfgOf(D, s), month) : span, asOf))
    .map(s => (own && finalRow(D, s.id, month)) || keepBack(D, s, month, payrollRow(D, s, month, asOf, inc[s.id], since, own ? undefined : span, byDay), own ? null : { span, asOf, since }))
    .sort(byTeam);
  return { rows, ...totalsOf(rows) };
}
const byTeam = (a, b) => TEAMS.indexOf(a.team) - TEAMS.indexOf(b.team) || a.name.localeCompare(b.name);
const totalsOf = rows => {
  const T = k => sum(rows.map(r => r[k]));
  return { base: T('base'), cut: T('cut'), absCut: T('absCut'), un: sum(rows.map(r => num(r.un) + num(r.unAtt))), att: T('att'), attLost: T('attLost'), extra: T('extra'), bonus: T('bonus'), less: T('less'), fine: T('fine'), ot: T('ot'), incentive: T('incentive'), incPaid: T('incPaid'), gross: T('gross'), net: T('net'), cost: T('cost'), pf: T('pf'), esi: T('esi'), pt: T('pt'), er: T('er'), advance: T('advance'), notice: T('notice'), held: T('held') };
};
/* A closed list with what came after it: someone in it who then left without the notice, before the salary was paid, or whose final pay was settled.
   A salary that was paid stays as it was. Null when the month is not closed. Every screen reads a closed list from here, never from D.closed.
   A list that was closed before the month of housekeeping and security was over has `open`. Their rows are then not kept yet: they are worked out up to today and are `live`, to see but not to pay. */
export function shutList(D, storeId, month, today) {
  const c = (D.closed || {})[`${storeId}_${month}`]; if (!c || !c.rows) return null;
  const rows = c.rows.map(r => { const s = !(c.paid || {})[r.id] && staffOf(D, r.id); return s ? finalRow(D, r.id, month) || keepBack(D, s, month, bare(r)) : r; });
  const live = c.open ? supportRows(D, storeId, month, today).filter(r => !c.rows.some(q => q.id === r.id)).map(({ s, issues, ...r }) => ({ ...r, live: 1 })) : [];
  return { ...c.totals, ...(live.length || rows.some((r, i) => r !== c.rows[i]) ? totalsOf([...rows, ...live]) : {}), rows: [...rows, ...live], shut: c };
}
/* Closing a list. Everyone whose salary month is over is kept as they are now. Housekeeping and security in a month that still runs are left out, with `open`, and are added when it is over (`closeRest`).
   Null when there is nobody to add. */
export const spanOver = (D, x, month, today) => paySpan(cfgOf(D, x), month).to < today;
export function closeList(D, storeId, month, today) {
  const p = payroll(D, storeId, month, today), rows = p.rows.filter(r => !isSupport(r) || r.final || spanOver(D, r, month, today)), open = rows.length < p.rows.length;
  return { rows, totals: totalsOf(rows), ...(open ? { open: 1 } : {}) };
}
export function closeRest(D, storeId, month, today) {
  const c = shutList(D, storeId, month, today); if (!c || !c.shut.open || !spanOver(D, { team: SUPPORT[0] }, month, today)) return null;
  const { open, ...was } = c.shut, rows = [...was.rows, ...c.rows.filter(r => r.live).map(({ live, ...r }) => r)].sort(byTeam); return { ...was, rows, totals: totalsOf(rows) };
}

/* ---------- salary that was really paid ----------
   D.wages['store_month'] = {storeId, month, p: {person: [{a: amount, d: date, how, ref, note, at}]}}
   A month can be paid in parts. It counts as paid when the parts reach the amount to pay. */
export const HOW = { bank: 'Bank transfer', upi: 'UPI', cash: 'Cash', cheque: 'Cheque' };
export const paidList = (D, storeId, month, id) => ((((D.wages || {})[`${storeId}_${month}`] || {}).p || {})[id] || []);
export function payState(D, storeId, month, r) {
  const L = paidList(D, storeId, month, r.id), old = (((D.closed || {})[`${storeId}_${month}`] || {}).paid || {})[r.id], given = sum(L.map(x => x.a)), last = L.length ? L.reduce((a, b) => (b.d >= a.d ? b : a)) : null;
  if (old && !r.final) return { list: L, sum: r.net, left: 0, done: true, at: old };
  if (r.final) { const paid = r.final > 1, left = paid || r.nil ? 0 : Math.max(0, r.net - given); return { list: L, sum: paid ? r.net : given, left, done: !left, at: paid ? r.final : null, final: true }; }
  if (!L.length) return { list: L, sum: 0, left: Math.max(0, r.net), done: r.net <= 0, at: null };
  const left = r.net - given; return { list: L, sum: given, left: Math.max(0, left), over: Math.max(0, -left), done: left <= 0, at: toDate(last.d).getTime() + 432e5, last };
}
export const monthPaid = (D, storeId, month, rows) => { const S = rows.map(r => payState(D, storeId, month, r)); return { sum: sum(S.map(x => x.sum)), left: sum(S.map(x => x.left)), waiting: S.filter(x => !x.done).length, done: S.filter(x => x.done).length, n: rows.length }; };

/* ---------- leaving: notice period and final pay ----------
   staff.exit = {how, on, need, last, reason, waived} while leaving, plus {served, short, at} once the person has left.
   how: resign (they resigned), store (the store ended the job), gone (stopped coming).
   A notice day counts when the person was not absent. Weekly offs and approved leave count.
   The rule of the owner, since 28 December 2026 (cfg.noNotice 'none'): who serves the notice gets the salary for the days they worked. Who leaves before it is over, or just stops coming, gets no salary:
   everything that is not paid yet is kept back. cfg.noNotice 'days' is the rule from before: a day of pay is cut for each day not served, at most half of the month.
   An owner can decide otherwise for one person, in the final pay. When the store ends the job, the notice is the store's to give, so the days worked are always paid. */
export const REL = { S: 'S/o', D: 'D/o', W: 'W/o', C: 'C/o' };
export const LEAVE = { resign: 'Resigned', store: 'Store ended the job', gone: 'Stopped coming' };
// The days the person must serve: from their own letter, or the usual ones. Shorter while on probation.
export function noticeDays(D, s, on) {
  const L = (D.letters || {})[s.id], c = { notice1: 7, notice2: 30, ...(D.cfg.letter || {}), ...((L && L.sentAt && L.fields) || {}) }, trial = !s.confirmed && !!s.joined && on < addMonthsTo(s.joined, num(s.probation || 3));
  return { days: num(trial ? c.notice1 : c.notice2), trial };
}
export function exitOf(D, s, today) {
  const x = s && s.exit; if (!x || !x.how) return null;
  const left = s.active === false, need = x.waived ? 0 : num(x.need), on = x.on, last = x.last || null;
  if (left && has(x.served)) return { ...x, need, left, last: s.left || last, served: num(x.served), short: num(x.short), absent: num(x.absent), state: x.how === 'gone' ? 'gone' : x.how === 'store' ? 'store' : num(x.short) ? 'short' : 'full' };
  const end = left && s.left ? s.left : last, upto = end && end < today ? end : today, span = upto < on ? 0 : diffDays(on, upto) + 1, absent = span ? Object.values(attendance(D, s.id, on, upto).days).filter(a => a === 'A' || a === 'U').length : 0;
  const served = x.how === 'gone' ? 0 : Math.max(0, span - absent), short = Math.max(0, need - served), due = need ? addDays(on, need - 1 + absent) : on;
  return { ...x, need, left, last, on, span, absent, served: Math.min(served, need || served), short, due, togo: Math.max(0, diffDays(today, last || due)), state: x.how === 'gone' ? 'gone' : !left ? (short ? 'notice' : 'over') : x.how === 'store' ? 'store' : short ? 'short' : 'full' };
}
// Someone who loses the salary because the notice was not served: {last: the last day worked, need, served, short}. Null for everyone else.
// Not while they are still serving it. Not for someone whose salary Zepto pays: from here they get only incentives.
export const noSalaryRule = D => (D.cfg || {}).noNotice !== 'days';
export function noticeMissed(D, s) {
  const x = s && s.exit, left = !!s && s.active === false; if (!noSalaryRule(D) || !x || !x.how || x.how === 'store' || zeptoPaid(s) || (!left && x.how !== 'gone')) return null;
  const last = left ? s.left : addDays(x.on, -1), e = last && exitOf(D, s, last); return e && e.short > 0 ? { last, need: e.need, served: e.served, short: e.short } : null;
}
// The final pay of this leaving. Someone who came back and left again still has the one from the first time, which is not it.
export const finalOf = (D, s) => { const f = s && (D.final || {})[s.id]; return f && (!f.last || f.last === s.left) ? f : null; };
// Someone who resigned and is still serving the notice, so their salary can go either way: the notice from exitOf. Null for everyone else.
export function serving(D, id, today) { const s = staffOf(D, id); if (!s || s.active === false || !noSalaryRule(D) || zeptoPaid(s) || !s.exit || s.exit.how !== 'resign') return null; const x = exitOf(D, s, today); return x && x.short > 0 ? x : null; }
/* The salary of one month that is kept back: {short, given: what was paid of it before}. It is the month with the last day and the one before it, as far as they are not paid.
   Once the final pay is saved it is what the owner saved there. */
function heldIn(D, s, month) {
  const f = (D.final || {})[s.id], fr = f && f.rows && f.rows[month]; if (fr || finalOf(D, s)) return fr && num(fr.held) ? { short: num(fr.noticeDays), given: num(fr.part) } : null;
  const q = noticeMissed(D, s), c = (D.closed || {})[`${s.storeId}_${month}`]; if (!q || month < addMonths(payMonth(cfgOf(D, s), q.last), -1) || (c && c.paid && c.paid[s.id])) return null;
  return { short: q.short, given: sum(paidList(D, s.storeId, month, s.id).map(x => x.a)) };
}
const held = (r, off, short) => (off > 0 ? { ...r, held: off, notice: -off, noticeDays: short, net: r.net - off, cost: r.cost - off } : r);
// A row of a salary list, without the salary that is kept back. `part` is given when the list is for other days than the salary month: then each salary month in it is looked at.
function keepBack(D, s, month, r, part) {
  if (!s.exit && !(D.final || {})[s.id]) return r;
  if (!part) { const h = heldIn(D, s, month); return h ? held(r, r.net - h.given, h.short) : r; }
  const { span, asOf, since } = part, cfg = cfgOf(D, s), a = payMonth(cfg, span.from), b = payMonth(cfg, span.to), M = []; for (let k = a; k <= b; k = addMonths(k, 1)) M.push([k, heldIn(D, s, k)]); const H = M.filter(x => x[1]); if (!H.length) return r;
  if (H.length === M.length) return held(r, r.net - sum(H.map(x => x[1].given)), H[0][1].short);
  return held(r, sum(H.map(([k, h]) => { const q = paySpan(cfg, k), x = payrollRow(D, s, month, asOf && asOf < q.to ? asOf : q.to, null, since && since > q.from ? since : q.from, span); return Math.max(0, x.base - num(x.absCut) + x.att + x.ot + x.extra - h.given); })), H[0][1].short);
}
// A row as it was before a final pay or the notice touched it. The same row when nothing did.
const bare = r => (num(r.notice) || num(r.held) || num(r.part) || r.final ? (({ final, nil, held, part, notice, noticeDays, ...x }) => ({ ...x, net: r.net - num(notice) + num(part), cost: r.cost - num(notice) }))(r) : r);
export const EXIT_SAY = { notice: 'On notice', over: 'Notice served', full: 'Left, full notice', short: 'Left, notice short', store: 'Store ended the job', gone: 'Stopped coming', left: 'Left' };
// Wages must be paid within 2 working days after the last day.
export const payBy = last => { let d = last, n = 0; while (n < 2) { d = addDays(d, 1); if (toDate(d).getDay() !== 0) n++; } return d; };
/* The final pay: salary up to the last day, last month's salary if it is not paid yet, and the notice days.
   With the notice served, the days worked are paid. Without it, `pay` says what happens: 'none' keeps back everything that is not paid yet (the rule, see above).
   'law' pays the days worked and cuts one day's pay for each day not served, but all cuts together never pass half of the month's pay, which is the limit in the Code on Wages.
   What is left over is shown as owed by the person. `cut` is an amount that the owner typed, 0 for nothing. */
export function finalPay(D, s, last, { cut = null, before = true, lieu = null, pay = cut == null && noSalaryRule(D) ? 'none' : 'law' } = {}) {
  const cfg = cfgOf(D, s), m = payMonth(cfg, last), pm = addMonths(m, -1), was = paySpan(cfg, pm), who = { ...s, left: last }, rows = {}, old = (D.final || {})[s.id], first = old && old.last && old.last !== last ? old : null;   // first: they came back and left again. What the first final pay settled is not given twice
  for (const mm of [pm, m]) {
    const c = D.closed[`${s.storeId}_${mm}`], r0 = c && c.rows && c.rows.find(y => y.id === s.id), r = r0 && bare(r0), o = first && first.rows && first.rows[mm], was1 = o ? num(o.held) + (first.paid ? num(o.net) : 0) : 0, rest = q => { const g = payState(D, s.storeId, mm, q).sum + was1; return g ? { ...q, part: g, net: q.net - g } : { ...q }; };
    if (mm === pm && (!before || payFromOf(D, s) > was.to)) continue; if (r) { if (!payState(D, s.storeId, mm, r).done) rows[mm] = rest(r); continue; } if (mm === pm && (shutFor(D, s, mm) || (s.joined && s.joined > was.to) || !attendance(D, s.id, was.from, was.to).marked)) continue;
    const q = rest(payrollRow(D, who, mm, mm === m ? last : null, incentives(D, s.storeId, mm, last)[s.id])); if (mm === m || !q.part || q.net > 0) rows[mm] = q;
  }
  const x = exitOf(D, s.active === false && s.left === last ? s : { ...s, active: true, exit: { ...(s.exit || {}), last } }, last), row = rows[m], day = row ? num(row.day) : 0, short = x && !zeptoPaid(s) ? x.short : 0, full = Math.round(short * day), ours = !!x && x.how === 'store';
  const other = row ? num(row.pf) + num(row.esi) + num(row.pt) + num(row.advance) + num(row.less) + num(row.fine) : 0, most = row && !ours ? Math.max(0, Math.min(full, Math.floor((num(row.gross) - num(row.absCut)) / 2) - other, num(row.net))) : 0;
  const off = ours ? 0 : Math.max(0, Math.min(most, cut == null ? most : num(cut))), plus = ours && lieu !== false ? full : 0, notice = plus - off;
  // Everything that is not paid yet is kept back. If an advance is more than one month's salary, the other month settles it first.
  if (pay === 'none' && short && !ours) {
    let over = sum(Object.values(rows).map(r => Math.max(0, -r.net))), kept = 0; for (const mm of Object.keys(rows).sort()) { const r = rows[mm], a = Math.max(0, r.net), b = Math.min(a, over); over -= b; kept += a - b; rows[mm] = held(r, a - b, short); }
    return { month: m, last, rows, day, short, full, most, off: kept, plus: 0, owed: 0, held: kept, served: x.served, need: x.need, absent: x.absent, net: sum(Object.values(rows).map(r => r.net)), by: payBy(last) };
  }
  if (row && notice) rows[m] = { ...row, notice, noticeDays: short, net: row.net + notice, cost: row.cost + notice };
  return { month: m, last, rows, day, short, full, most, off, plus, owed: ours ? 0 : full - off, served: x ? x.served : 0, need: x ? x.need : 0, absent: x ? x.absent : 0, net: sum(Object.values(rows).map(r => r.net)), by: payBy(last) };
}
// A final pay with nothing left to do: it is paid, or there is nothing to give.
export const finalDone = f => !!f && (!!f.paid || (has(f.net) && num(f.net) <= 0));
// A month that was already settled in someone's final pay keeps those numbers. A list shows the whole month, also the part that was paid before. `nil`: the final pay has nothing to give.
const finalRow = (D, id, month) => { const f = (D.final || {})[id], r = f && f.rows && f.rows[month]; return r ? { ...r, ...(num(r.part) ? { net: r.net + r.part, part: 0 } : {}), final: f.paid || 1, ...(!f.paid && finalDone(f) ? { nil: 1 } : {}) } : null; };

/* ---------- housekeeping and security ---------- */
export const supportOf = (D, storeId, all) => D.staff.filter(s => s.storeId === storeId && isSupport(s) && (all || s.active !== false)).sort((a, b) => TEAMS.indexOf(a.team) - TEAMS.indexOf(b.team) || a.name.localeCompare(b.name));
export const supportMark = (D, s, date) => { const d = D.days.find(d => d.storeId === s.storeId && d.date === date), m = d && d.support && d.support[s.id], z = !(m && m.a) && attMark(D, d, s.id); return m && m.a ? m : z ? { a: z === 'U' ? 'A' : z, zepto: 1 } : null; };
export const issuesOf = (D, staffId, from, to) => (D.tickets || []).filter(t => t.staffId === staffId && t.kind === 'issue' && (!from || iso(new Date(t.ts)) >= from) && (!to || iso(new Date(t.ts)) <= to));
// Their salary month is the month of the calendar: 1 to 30 November, 1 to 31 December.
export function supportRows(D, storeId, month, today) {
  const { from, to } = paySpan(cfgOf(D, { team: SUPPORT[0] }), month);
  return supportOf(D, storeId, true).filter(s => inList(D, s, { from, to }, today)).map(s => ({ ...(finalRow(D, s.id, month) || keepBack(D, s, month, payrollRow(D, s, month, today, null))), s, issues: issuesOf(D, s.id, from, to) }));
}

/* ---------- money ---------- */
export const r2 = n => Math.round((num(n) + Number.EPSILON) * 100) / 100;
// GST is added on top of the payout: half central and half state inside one state, or one integrated tax between two states.
export function gstOf(net, { rate = 18, from = '', to = '' } = {}) { const t = r2(net), same = !from || !to || String(from).slice(0, 2) === String(to).slice(0, 2), half = r2((t * rate) / 200), gst = same ? r2(half * 2) : r2((t * rate) / 100); return { taxable: t, rate, same, cgst: same ? half : 0, sgst: same ? half : 0, igst: same ? 0 : gst, gst, total: r2(t + gst) }; }
export const billOf = (D, storeId, month) => (D.bills || {})[`${storeId}_${month}`] || null;
export const lastBill = (D, storeId, before) => Object.values(D.bills || {}).filter(b => b.storeId === storeId && b.month < before).sort((a, b) => b.month.localeCompare(a.month))[0] || null;
export const bizOf = (D, storeId) => { const s = storeOf(D, storeId), k = Object.keys(D.biz || {}), id = s && s.biz && (D.biz || {})[s.biz] ? s.biz : k.length === 1 ? k[0] : null; return id ? { ...D.biz[id], id } : null; };
export const billGst = (D, storeId, net) => { const b = bizOf(D, storeId) || {}; return gstOf(net, { rate: num(b.rate) || 18, from: b.gstin, to: (b.buyer || {}).gstin }); };
export const invoiceFor = (D, storeId, month) => Object.entries(D.invoices || {}).map(([id, v]) => ({ ...v, id })).find(v => v.storeId === storeId && v.month === month && !v.void) || null;
// The day from which a store is counted: "Reports start from", or an earlier day that has a store report by now. So the days before it count by themselves once their reports are added later.
export const startsOn = (D, st) => (st.since ? D.days.reduce((a, d) => (d.storeId === st.id && d.date < a && Object.values(d.shifts || {}).some(sh => sh && sh.done) ? d.date : a), st.since) : '');
export function profit(D, storeId, month, today) {
  const st = storeOf(D, storeId), dim = daysIn(month), { from, to } = monthRange(month);
  const list = eachShift(D, storeId, from, to).filter(x => x.sh.done);
  // Orders, sales and losses come from the store report of each day. The month so far ends on the last day that has them, so income and salary cover the same days.
  const SD = storeDays(D, storeId, from, to), known = SD.filter(x => x.orders != null || x.sales != null);
  const lastDay = known.length ? known[known.length - 1].date : list.length ? list[list.length - 1].date : null;
  const current = month === monthOf(today);
  const asOf = current ? lastDay || today : to;
  let orders = 0, sales = 0, loss = 0, penalty = 0, cancelled = 0;
  for (const x of SD) { orders += num(x.orders); sales += num(x.sales); penalty += num(x.penalty); cancelled += num(x.cancelled); }
  loss = lossSum(SD);
  // Zepto's own bill, once it is uploaded, is the real income. It is for the whole month, so every cost of that month comes off it whole, also when the store was added to this app later or the last report is not in yet.
  // Without a bill, a store that starts part way through a month is counted from its first day here, not from the 1st.
  const bill = billOf(D, storeId, month), m = D.money[storeId] || {};
  // Paid by the order, but there is no store report with the orders yet: without Zepto's bill the income is not known, so no profit or loss is claimed. Without payment terms the last bill is the estimate, and a store that has one was open all month.
  const blind = list.length > 0 && !orders && !sales && !num(m.fixed) && !num(m.minimum), terms = !blind && (num(m.perOrder) > 0 || num(m.pct) > 0 || num(m.fixed) > 0 || num(m.minimum) > 0), was = bill || terms ? null : lastBill(D, storeId, month);
  const start = startsOn(D, st), begin = !bill && !was && start > from && start <= to ? start : from;
  const frac = bill ? 1 : current && !lastDay ? 0 : clamp((diffDays(begin, asOf) + 1) / dim, 0, 1);
  const vary = num(m.perOrder) * orders + (num(m.pct) / 100) * sales;
  const plain = vary + num(m.fixed) * frac, floor = num(m.minimum) * frac;
  /* Stock loss and penalties are never a cost of the owner, as the owner asked on 29 December 2026: Zepto takes them off before it pays, so its bill has them off already.
     Only an estimate from payment terms has to take them off by itself, from what Zepto pays (`took`). */
  const share = has(m.lossShare) ? num(m.lossShare) / 100 : 1, est = terms && !bill, lossPaid = est ? loss * share : 0; if (!est) penalty = 0; const took = lossPaid + penalty;
  const income = bill ? num(bill.net) : was ? num(was.net) * frac : Math.max(plain, floor) - took, tax = bill ? billGst(D, storeId, bill.net) : null;
  // While the month runs, salaries are counted here for the days of this month so far, which only the alert of a loss uses. The Profit page takes the salary list in every case, see books.js.
  const fixedList = shutList(D, storeId, month, today), open = current && !bill, pay = !open && fixedList ? fixedList : open ? payroll(D, storeId, month, asOf, begin, { from, to }) : payroll(D, storeId, month, today, begin > from && !bill ? begin : undefined), hand = bill && has(bill.hand) ? num(bill.hand) : null;   // hand: salaries paid outside the app, typed by the owner
  const salary = hand ?? pay.cost;                                       // weekly incentives are added when each week ends
  const fixed = (m.costs || []).filter(c => num(c.amount)).map(c => ({ name: c.name, amount: num(c.amount) * frac, full: num(c.amount) }));
  const extra = D.costs.filter(c => c.storeId === storeId && monthOf(c.date) === month).map(c => ({ name: c.name, amount: num(c.amount), date: c.date, id: c.id }));   // every cost that was added for this month
  const costs = salary + sum(fixed.map(c => c.amount)) + sum(extra.map(c => c.amount));
  const result = income - costs, days = known.length || new Set(list.map(x => x.date)).size;
  if (bill && num(bill.orders)) orders = num(bill.orders);
  const each = bill || was ? (orders ? income / orders : 0) : orders ? (vary - took) / orders : num(m.perOrder);
  const steady = (frac ? salary / frac : 0) + sum(fixed.map(c => c.full)) + sum(extra.map(c => c.amount)) - (bill || was ? 0 : num(m.fixed));
  return {
    st, month, current, asOf, frac, days, orders, sales, income, atFloor: floor > plain && floor > 0, salary, pay, fixed, extra, loss: lossPaid, penalty, cancelled, costs, profit: result,
    projected: frac && frac < 1 && !bill ? result / frac : result, begin, ready: terms || !!bill || !!was, bill, was, tax, cash: bill ? cashOf(D, storeId, month, pay, tax, bill, sum(fixed.map(c => c.amount)) + sum(extra.map(c => c.amount))) : null,
    perDay: bill && num(bill.opd) ? num(bill.opd) : days ? orders / days : 0, breakEven: !bill && !was && each > 0 ? Math.ceil(steady / each / dim) : null, perOrder: orders ? result / orders : null, perOrderIn: each,
  };
}

/* What happens to the money in the bank for one month: Zepto pays the bill with GST, the salaries go out, and the GST goes to the government.
   Income tax that Zepto may cut (TDS) is the owner's own tax paid early, so it is shown but is not a cost. */
function cashOf(D, storeId, month, pay, tax, bill, other) {
  const got = bill.got || null, tds = got ? num(got.tds) : 0, came = got ? num(got.amount) : tax.total, given = monthPaid(D, storeId, month, pay.rows), hand = has(bill.hand), wages = hand ? num(bill.hand) : pay.net + pay.advance + pay.incPaid, dues = hand ? 0 : pay.pf + pay.esi + pay.pt + pay.er, gst = has(bill.gstPaid) ? num(bill.gstPaid) : tax.gst;
  return { total: tax.total, got, tds, came, gap: got ? r2(tax.total - num(got.amount) - tds) : 0, wages, hand, given: hand ? wages : given.sum + pay.advance + pay.incPaid, left: hand ? 0 : given.left, waiting: hand ? 0 : given.waiting, after: r2(came - wages), dues, other, gst, own: r2(came - wages - dues - other - gst) };
}

// Where money is lost, turned into rupees a month, from the last `n` days with reports.
export function leaks(D, storeId, today, n = 28) {
  const st = storeOf(D, storeId), g = targets(st), from = addDays(today, 1 - n);
  const list = shiftsDone(D, storeId, from, today), SD = storeDays(D, storeId, from, today), days = new Set(list.map(x => x.date)).size || SD.length;
  if (!days) return { days: 0, rows: [], total: 0 };
  const pk = D.staff.filter(s => s.storeId === storeId && s.team === 'packer' && s.active !== false && num((D.pay[s.id] || {}).amount));
  const hourly = pk.length ? sum(pk.map(s => { const p = D.pay[s.id]; return p.mode === 'daily' ? num(p.amount) / 8 : num(p.amount) / 26 / 8; })) / pk.length : 0;
  const m = D.money[storeId] || {}, share = has(m.lossShare) ? num(m.lossShare) / 100 : 1;
  let extraHrs = 0, loss = 0, pen = 0, cancelled = 0, orders = 0, sales = 0, ot = 0; const byShift = {};
  for (const x of list) {
    const t = x.t;
    if (t.ipp != null && g.ipp > 0) { const e = Math.max(0, t.hrs - (t.ipp * t.hrs) / g.ipp); extraHrs += e; byShift[x.name] = (byShift[x.name] || 0) + e; }
  }
  loss = lossSum(SD) * share; for (const s of D.staff.filter(s => s.storeId === storeId && !isSupport(s) && !zeptoPaid(s))) { const p = (D.pay || {})[s.id], h = p ? attendance(D, s.id, from, today).ot : 0; if (h) ot += h * (has(p.ot) && num(p.ot) > 0 ? num(p.ot) : (p.mode === 'daily' ? num(p.amount) / 8 : num(p.amount) / 26 / 8) * num(D.cfg.otTimes)); }
  for (const x of SD) { pen += num(x.penalty); cancelled += num(x.cancelled); orders += num(x.orders); sales += num(x.sales); }
  const k = 30 / days, dn = k0 => Math.max(1, SD.filter(x => x[k0] != null).length), each = orders ? (num(m.perOrder) * orders + (num(m.pct) / 100) * sales) / orders : num(m.perOrder);
  const worst = Object.entries(byShift).sort((a, b) => b[1] - a[1])[0];
  const rows = [
    { id: 'speed', name: 'Packing slower than target', amount: extraHrs * hourly * k, note: worst && worst[1] > 0 ? `${Math.round(extraHrs / days)} extra packer hours a day, most in ${worst[0]}` : '' },
    { id: 'loss', name: 'Lost, expired or damaged stock', amount: (loss * 30) / dn('loss'), note: `₹${Math.round(loss / dn('loss')).toLocaleString('en-IN')} a day` },
    { id: 'penalty', name: 'Penalties from Zepto', amount: (pen * 30) / dn('penalty'), note: '' },
    { id: 'cancel', name: 'Cancelled orders', amount: (cancelled * each * 30) / dn('cancelled'), note: `${Math.round((cancelled / dn('cancelled')) * 10) / 10} orders a day` },
    { id: 'ot', name: 'Overtime', amount: ot * k, note: '' },
  ].filter(r => r.amount >= 50).sort((a, b) => b.amount - a.amount);
  return { days, rows, total: sum(rows.map(r => r.amount)) };
}

export function payoutCheck(D, p) {
  const st = storeOf(D, p.storeId), m = D.money[p.storeId] || {};
  let orders = 0, sales = 0, n = new Set();
  for (const x of storeDays(D, p.storeId, p.from, p.to)) if (x.orders != null || x.sales != null) { orders += num(x.orders); sales += num(x.sales); n.add(x.date); }
  const len = diffDays(p.from, p.to) + 1; let fixed = 0, floor = 0;
  for (let i = 0; i < len; i++) { const dm = daysIn(monthOf(addDays(p.from, i))); fixed += num(m.fixed) / dm; floor += num(m.minimum) / dm; }
  const expected = Math.max(num(m.perOrder) * orders + (num(m.pct) / 100) * sales + fixed, floor);
  const accounted = num(p.received) + num(p.deducted);
  return { orders, days: n.size, len, expected, gap: expected - accounted, missing: len - n.size };
}

/* ---------- automatic checks ---------- */
const fmt = n => Math.round(n).toLocaleString('en-IN');
export const warnCount = (D, staffId) => D.warnings.filter(w => w.staffId === staffId && !w.cleared).length;
export const licenceDays = (l, today) => (l.expiry ? diffDays(today, l.expiry) : null);

const longMonth = m => toDate(m + '-01').toLocaleDateString('en-IN', { month: 'long' });
// Days in a row, joined: [[first, last], …].
export const spans = L => L.reduce((o, d) => { const p = o[o.length - 1]; if (p && addDays(p[1], 1) === d) p[1] = d; else o.push([d, d]); return o; }, []);
// Days of a salary month on which nobody at all was marked, from the day the first person joined. Nothing for a store that has no marks yet.
export function daysMissing(D, storeId, { from, to }) {
  const has1 = d => Object.values(d.att || {}).some(x => x.fix || x.a) || Object.values(d.shifts || {}).some(sh => Object.values((sh && sh.people) || {}).some(m => m && m.a)), had = new Set(D.days.filter(d => d.storeId === storeId && has1(d)).map(d => d.date)); for (const r of Object.values(D.rosters || {})) if (r.storeId === storeId) for (const c of Object.values(r.m || {})) for (const d in c) if (c[d].a !== 'O') had.add(d); if (!had.size) return [];
  const L = D.staff.filter(s => s.storeId === storeId && s.active !== false), first = L.length && L.every(s => s.joined) ? L.map(s => s.joined).sort()[0] : from; const start = [first, from, payFrom(D, storeId)].sort()[2]; return start > to ? [] : datesIn({ from: start, to }).filter(d => !had.has(d));
}
/* The people of a salary list who have days that nobody reported: [{id, name, days: [dates], sum: rupees that wait for a report of these days}]. Nothing is paid for them, so an owner should see them before paying: someone may have worked.
   Not for someone whom Zepto pays, whose final pay is fixed, whose salary is kept back, or who has no salary yet. */
export const noMarks = (D, rows, { from, to }) => rows.filter(r => !r.final && !num(r.held) && !r.noPay && r.zepto !== 1 && num(r.unmarked) && !openPaid(r)).map(r => { const s = staffOf(D, r.id), a = [from, payFromOf(D, s), s.joined || ''].sort()[2], [b, e] = ourDays(s, a, s.left && s.left < to ? s.left : to), got = attendance(D, s.id, b, e).days; return { id: r.id, name: r.name, days: datesIn({ from: b, to: e }).filter(d => !got[d]), sum: num(r.un) + num(r.unAtt) }; });
// A day of this person that nobody reported: it is not to come, it is one of the days that we pay, and it has no mark. Attendance shows it as NR.
export const noReport = (D, s, date, today, mark) => !mark && date <= today && date >= payFromOf(D, s) && !(s.joined && date < s.joined) && !(s.left && date > s.left) && (([a, b]) => a <= b)(ourDays(s, date, date));
// Days that rest on the uploaded roster alone, in a store that has Zepto's report for other days. The report replaces them once it is uploaded.
export function rosterOnly(D, storeId, { from, to }) {
  const has2 = new Set(D.days.filter(d => d.storeId === storeId && Object.values(d.att || {}).some(x => x.fix || x.a)).map(d => d.date)), out = new Set(); if (!has2.size) return [];
  for (const r of Object.values(D.rosters || {})) if (r.storeId === storeId) for (const c of Object.values(r.m || {})) for (const d in c) if (d >= from && d <= to && !has2.has(d) && c[d].a !== 'O') out.add(d); return [...out].sort();
}
// Days of Zepto's report without any muster payable: saved before it was kept, or from a file without that column. They follow Zepto's status until the report is uploaded again.
export const noPayable = (D, storeId, { from, to }) => D.days.filter(d => d.storeId === storeId && d.date >= from && d.date <= to && (L => L.length && L.every(x => !has(x.p)))(Object.values(d.att || {}).filter(x => !x.fix && x.a && x.z && x.z !== '-' && zeptoMark(x.z) !== ''))).map(d => d.date).sort();
export function signals(D, now) {
  const R = D.cfg.rules, today = iso(now), out = [];
  const add = o => out.push(o);
  for (const st of D.stores.filter(s => s.active !== false)) {
    const g = targets(st), names = shiftsOf(st), S = st.name;
    const recent = shiftsDone(D, st.id, addDays(today, -21), today);
    const begun = st.since || (D.days.filter(d => d.storeId === st.id).map(d => d.date).sort()[0]);

    // The store report comes once a day, after the day has ended. The rule says how many hours after midnight it is asked for.
    const SD = storeDays(D, st.id, addDays(today, -14), today), told = SD.filter(x => x.done).pop(), asks = `${wantSales(D, st.id) ? 'sales, ' : ''}`;
    if (R.report.on && begun) for (let i = 1; i <= 2; i++) { const date = addDays(today, -i), x = SD.find(y => y.date === date); if (date < begun || (x && (x.done || x.orders != null)) || (now - toDate(addDays(date, 1))) / 36e5 < num(R.report.v)) continue; add({ key: `day-${st.id}-${date}`, rule: 'report', sev: i > 1 ? 3 : 2, storeId: st.id, title: `Store report of ${nice(date)} is missing`, why: `${S}. The packers’ list, the putaway list and the numbers of the day: OPD, U2O, RTO, ${asks}losses and late orders. The points, the prizes and the profit need it.`, act: { label: 'Add it', go: 'report', storeId: st.id, date, shift: STORE }, msg: `${S}: please send the store report for ${nice(date)}: the packers’ list, the putaway list, OPD, U2O, RTO, ${asks}defect loss, shrinkage and late orders.` }); }
    // The report came, but one of the two lists is not in it. Without it nobody gets points for that work.
    if (R.report.on && told && diffDays(told.date, today) <= 2 && (told.packed != null || told.put != null)) { const left = [told.packed == null && 'packers’', told.put == null && D.staff.some(s => s.storeId === st.id && s.active !== false && s.team === 'putaway') && 'putaway'].filter(Boolean)[0]; if (left) add({ key: `half-${st.id}-${told.date}-${left === 'putaway' ? 'putaway' : 'packer'}`, rule: 'report', sev: 2, storeId: st.id, title: `The ${left} list of ${nice(told.date)} is missing`, why: `${S}. The store report came without it, so nobody gets points for ${left === 'putaway' ? 'putaway' : 'packing'} that day.`, act: { label: 'Add it', go: 'report', storeId: st.id, date: told.date, shift: STORE }, msg: `${S}: please add the ${left} list to the store report of ${nice(told.date)}. It came without it.` }); }
    if (R.ontime.on && told && told.ontime != null && told.ontime < g.ontime && diffDays(told.date, today) <= 3) add({ key: `ontime-${st.id}-day-${told.date}`, rule: 'ontime', sev: told.ontime < g.ontime - 5 ? 3 : 2, storeId: st.id, title: told.late != null ? `${fmt(told.late)} late orders on ${nice(told.date)}` : `Only ${told.ontime.toFixed(1)}% of orders were on time`, why: `${S}, ${nice(told.date)}. ${told.ontime.toFixed(1)}% went out on time, target ${g.ontime}%.`, act: { label: 'See the day', go: 'report', storeId: st.id, date: told.date, shift: STORE }, msg: `${S}, ${nice(told.date)}: ${told.ontime.toFixed(1)}% of orders were on time, target ${g.ontime}%. Please tell me the reason and the plan for today.` });
    // Speed: below target several shifts in a row, looked at shift by shift
    for (const sh of names) {
      const own = recent.filter(x => x.name === sh.name);
      const L = own[own.length - 1];
      if (!L || diffDays(L.date, today) > 3) continue;
      if (R.ipp.on) {
        const w = own.filter(x => x.t.ipp != null), n = Math.max(1, num(R.ipp.v)), tail = w.slice(-n);
        if (tail.length === n && tail.every(x => x.t.ipp < g.ipp * 0.98)) {
          let run = 0; for (let i = w.length - 1; i >= 0 && w[i].t.ipp < g.ipp * 0.98; i--) run++;
          const last = tail[n - 1].t.ipp, slow = people(L.sh).filter(([id, m]) => (has(m.items) || direct(m)) && (staffOf(D, id) || {}).team === 'packer').map(([id, m]) => [staffOf(D, id).name, ippOf(m, st, sh.name)]).sort((a, b) => a[1] - b[1]).slice(0, 2);
          add({ key: `ipp-${st.id}-${sh.name}-${L.date}`, rule: 'ipp', sev: last < g.ipp * 0.85 ? 3 : 2, storeId: st.id, title: `${sh.name} packing is slow`, why: `${S}. IPP ${Math.round(last)} against a target of ${g.ipp}, ${run} shifts in a row.${slow.length ? ` Slowest: ${slow.map(s => `${s[0]} ${Math.round(s[1])}`).join(', ')}.` : ''}`, act: { label: 'See the day', go: 'day', storeId: st.id, date: L.date }, msg: `${S}, ${sh.name} shift: IPP was ${Math.round(last)}, target is ${g.ipp}. Please keep fast movers near the packing table and check who needs help today.` });
        }
      }
      if (R.short.on && L.t.attendance != null && L.t.attendance < num(R.short.v)) add({ key: `short-${st.id}-${sh.name}-${L.date}`, rule: 'short', sev: 2, storeId: st.id, title: `${sh.name} was short of staff`, why: `${S}, ${nice(L.date)}. ${L.t.here} of ${L.t.rostered} came (${Math.round(L.t.attendance)}%).`, act: { label: 'See attendance', go: 'staff', tab: 'attend', storeId: st.id }, msg: `${S}, ${sh.name} shift: only ${L.t.here} of ${L.t.rostered} came on ${nice(L.date)}. Please confirm who is coming next shift.` });
    }
    const lastLoss = SD.filter(x => x.loss != null).pop();
    if (R.stock.on && lastLoss && diffDays(lastLoss.date, today) <= 3) {
      const lastDate = lastLoss.date, v = lastLoss.loss;
      if (v > g.stockLoss) add({ key: `stock-${st.id}-${lastDate}`, rule: 'stock', sev: v > g.stockLoss * 2 ? 3 : 2, storeId: st.id, title: `₹${fmt(v)} of stock lost in a day`, why: `${S}, ${nice(lastDate)}. Your limit is ₹${fmt(g.stockLoss)}.`, act: { label: 'See the store', go: 'store', storeId: st.id }, msg: `${S}: stock worth ₹${fmt(v)} was lost, expired or damaged on ${nice(lastDate)}. Limit is ₹${fmt(g.stockLoss)}. Please send the item list and check CCTV for the missing items.` });
    }
    // People
    for (const s of D.staff.filter(s => s.storeId === st.id && s.active !== false)) {
      if (R.absent.on) {
        const at = attendance(D, s.id, addDays(today, -10), today).days, ds = Object.keys(at).filter(d => at[d] !== 'O').sort();
        let run = 0; for (let i = ds.length - 1; i >= 0 && at[ds[i]] === 'A'; i--) run++;
        if (run >= num(R.absent.v)) add({ key: `absent-${s.id}-${ds[ds.length - 1]}`, rule: 'absent', sev: run > num(R.absent.v) ? 3 : 2, storeId: st.id, staffId: s.id, title: `${s.name} is absent ${run} days in a row`, why: `${S}, ${isSupport(s) || !s.shift ? '' : `${s.shift} `}${TEAM_ONE[s.team].toLowerCase()}. Arrange cover or call.`, act: isSupport(s) ? { label: 'See attendance', go: 'support', storeId: st.id } : { label: 'See attendance', go: 'staff', tab: 'attend', storeId: st.id }, msg: `Hi ${s.name}, you have been absent for ${run} days. Are you well? Please tell us today when you can come back.` });
      }
      if (R.warnings.on) {
        const n = warnCount(D, s.id);
        if (n >= num(D.cfg.warnLimit)) add({ key: `warn-${s.id}-${n}`, rule: 'warnings', sev: 3, storeId: st.id, staffId: s.id, title: `${s.name} has ${n} warnings`, why: `${S}. Your rule says termination after ${D.cfg.warnLimit}. Hear their side and write it down before you decide.`, act: { label: 'See warnings', go: 'staff', tab: 'warn', storeId: st.id } });
      }
      if (R.drop.on && RANKED.includes(s.team)) {   // not for return associates: their points change with the work of the day
        const sc = recent.filter(x => x.sh.people[s.id]).map(x => ({ d: x.date, v: (scoreShift(D, st, x.name, x.sh, x.date)[s.id] || {}).total })).filter(x => x.v != null);
        if (sc.length >= 8) {
          const a = sum(sc.slice(-3).map(x => x.v)) / 3, b = sum(sc.slice(0, -3).map(x => x.v)) / (sc.length - 3);
          if (b - a >= num(R.drop.v)) add({ key: `drop-${s.id}-${sc[sc.length - 1].d}`, rule: 'drop', sev: 1, storeId: st.id, staffId: s.id, title: `${s.name}'s score fell by ${Math.round(b - a)} points`, why: `${S}. Last 3 shifts ${Math.round(a)}, usually ${Math.round(b)}. Ask what changed.`, act: { label: 'See scores', go: 'staff', tab: 'rank', storeId: st.id } });
        }
      }
    }
    // Checklist and temperatures
    const yest = addDays(today, -1), checks = D.cfg.checks || DEFAULT_CHECKS;
    if (begun) {
      const y = D.days.find(d => d.storeId === st.id && d.date === yest), done = y ? checks.filter(c => y.checks && y.checks[c.id] && has(y.checks[c.id].v)).length : 0;
      if (R.checklist.on && begun <= yest && done < checks.length) add({ key: `check-${st.id}-${yest}`, rule: 'checklist', sev: done < checks.length / 2 ? 2 : 1, storeId: st.id, title: `Yesterday's checklist is not finished`, why: `${S}. ${done} of ${checks.length} checks done.`, act: { label: 'Open checklist', go: 'checks', storeId: st.id }, msg: `${S}: please finish the daily store checklist today. Yesterday only ${done} of ${checks.length} checks were done.` });
      if (R.temp.on) for (const date of [today, yest]) {
        const c = (D.days.find(d => d.storeId === st.id && d.date === date) || {}).checks || {};
        const bad = [];
        if (c.chiller && has(c.chiller.v) && num(c.chiller.v) > g.chillerMax) bad.push(`Chiller ${num(c.chiller.v)}°C, limit ${g.chillerMax}°C`);
        if (c.freezer && has(c.freezer.v) && num(c.freezer.v) > g.freezerMax) bad.push(`Freezer ${num(c.freezer.v)}°C, limit ${g.freezerMax}°C`);
        if (bad.length) { add({ key: `temp-${st.id}-${date}`, rule: 'temp', sev: 3, storeId: st.id, title: 'Cold storage is too warm', why: `${S}, ${date === today ? 'today' : 'yesterday'}. ${bad.join('. ')}.`, act: { label: 'Open checklist', go: 'checks', storeId: st.id }, msg: `${S}: ${bad.join('. ')}. Please check the door and power, call the technician, and keep the affected food aside until it is checked.` }); break; }
      }
    }
    // Licences
    if (R.licence.on) for (const l of D.licences.filter(l => l.storeId === st.id && l.expiry)) {
      const d = licenceDays(l, today);
      if (d <= num(R.licence.v)) add({ key: `lic-${l.id}-${l.expiry}-${d < 0 ? 'x' : d <= 7 ? 7 : d <= 30 ? 30 : 60}`, rule: 'licence', sev: d <= 7 ? 3 : d <= 30 ? 2 : 1, storeId: st.id, title: d < 0 ? `${l.name} has expired` : `${l.name} is due in ${d} day${d === 1 ? '' : 's'}`, why: `${S}. Due on ${nice(l.expiry)} ${l.expiry.slice(0, 4)}.`, act: { label: 'Open licences', go: 'licences', storeId: st.id } });
    }
    // Money
    if (R.loss.on) {
      const p = profit(D, st.id, monthOf(today), today);
      if (p.ready && p.days >= 5 && p.projected < 0) add({ key: `loss-${st.id}-${monthOf(today)}`, rule: 'loss', sev: 3, storeId: st.id, title: `Heading for a loss of ₹${fmt(-p.projected)}`, why: `${S}, this month. It does ${fmt(p.perDay)} orders a day${p.breakEven ? ` and needs ${fmt(p.breakEven)} to break even` : ''}.`, act: { label: 'See the money', go: 'money', storeId: st.id } });
    }
    if (R.payout.on) for (const p of D.payouts.filter(p => p.storeId === st.id && !p.settled && diffDays(p.to, today) < 90)) {
      const c = payoutCheck(D, p);
      if (!c.missing && c.expected > 0 && c.gap > c.expected * num(R.payout.v) / 100) add({ key: `payout-${p.id}`, rule: 'payout', sev: 3, storeId: st.id, title: `Zepto paid ₹${fmt(c.gap)} less than expected`, why: `${S}, ${nice(p.from)} to ${nice(p.to)}. ${fmt(c.orders)} orders should give ₹${fmt(c.expected)}.`, act: { label: 'Check payout', go: 'money', tab: 'payout', storeId: st.id }, msg: `Payout query for ${S}, ${nice(p.from)} to ${nice(p.to)}: our records show ${fmt(c.orders)} orders and ₹${fmt(c.expected)} due. We received ₹${fmt(num(p.received))} with ₹${fmt(num(p.deducted))} shown as deductions. Please share the order-wise statement for the difference of ₹${fmt(c.gap)}.` });
    }
    if (R.salary.on) {
      const last = addMonths(payMonth(D.cfg, today), -1), sp = paySpan(D.cfg, last), q = addMonths(monthOf(today), -1), own = monthRange(q), c = D.closed[`${st.id}_${q}`], sup = m => payEnd(D.cfg) && supportRows(D, st.id, m, today).some(r => !r.final && (num(r.at.P) + num(r.at.H) || num(r.net))), both = last && sup(last) && monthRange(last);
      if (today <= addDays(payDate(D.cfg, last), 8) && D.days.some(d => d.storeId === st.id && d.date >= sp.from && d.date <= sp.to) && !D.closed[`${st.id}_${last}`]) add({ key: `salary-${st.id}-${last}`, rule: 'salary', sev: 2, storeId: st.id, title: `The ${longMonth(last)} salary is ready to check`, why: `${S}, ${nice(sp.from)} to ${nice(sp.to)}${both ? `, housekeeping and security ${nice(both.from)} to ${nice(both.to)}` : ''}. Check it, then close the month. Pay by ${nice(payDate(D.cfg, last))}.`, act: { label: 'Open salary', go: 'money', tab: 'salary', storeId: st.id, month: last } });
      // The month of housekeeping and security ends later, with the month of the calendar. The list can be closed for everyone else by then.
      if (today <= addDays(payDate(D.cfg, q), 8) && (c && c.rows ? c.open : q !== last) && sup(q)) add({ key: `salary-sup-${st.id}-${q}`, rule: 'salary', sev: 2, storeId: st.id, title: `The ${longMonth(q)} salary of housekeeping and security is ready to check`, why: `${S}, ${nice(own.from)} to ${nice(own.to)}. Check it, then close it for them too. Pay by ${nice(payDate(D.cfg, q))}.`, act: { label: 'Open salary', go: 'money', tab: 'salary', storeId: st.id, month: q } });
    }
  }
  for (const st of D.stores.filter(s => s.active !== false)) {
    const ppl = D.staff.filter(s => s.storeId === st.id && s.active !== false), names = L => L.slice(0, 4).map(s => s.name).join(', ') + (L.length > 4 ? ` and ${L.length - 4} more` : '');
    // A salary month that is over, with days nobody was marked on: Zepto's attendance report fills them.
    if (R.attrep.on) { const last = addMonths(payMonth(D.cfg, today), -1), no = today <= addDays(payDate(D.cfg, last), 8) && !D.closed[`${st.id}_${last}`] ? daysMissing(D, st.id, paySpan(D.cfg, last)) : []; if (no.length) add({ key: `attrep-${st.id}-${last}-${no.length}`, rule: 'attrep', sev: 2, storeId: st.id, title: `Attendance is missing for ${no.length} ${no.length === 1 ? 'day' : 'days'}`, why: `${st.name}, ${spans(no).slice(0, 3).map(([a, b]) => (a === b ? nice(a) : `${nice(a)} to ${nice(b)}`)).join(', ')}. Nobody is paid for work on these days until the report is in. Upload Zepto’s attendance report before you pay the ${longMonth(last)} salary.`, act: { label: 'Upload the report', go: 'attup', storeId: st.id } }); }
    if (R.sent.on && !D.noMoney) { const L = toCheck(D, st, today), odd = L.filter(x => x.odd.length || !x.proof.length); if (L.length) add({ key: `sent-${st.id}-${L.map(x => x.sh.done).sort().pop()}`, rule: 'sent', sev: odd.length ? 3 : 2, storeId: st.id, title: `${L.length} store ${L.length === 1 ? 'report' : 'reports'} to check`, why: `${st.name}. ${odd.length ? `${nice(odd[0].date)}: ${odd[0].odd[0] || 'no photo or file.'}` : `The latest is of ${nice(L[0].date)}, from ${L[0].sh.by.name}.`}`, act: { label: 'Check now', go: 'check', storeId: st.id } }); }
    // Incharges and managers of whom nobody has said if Zepto or the store pays them. This comes before the question of the amount.
    if (R.nopay.on && !D.noMoney) { const L = ppl.filter(s => rollOpen(D, s)); if (L.length) add({ key: `roll-${st.id}-${L.map(s => s.id).sort().join('-')}`, rule: 'nopay', sev: 3, storeId: st.id, title: `Who pays the salary of ${L.length === 1 ? L[0].name : `${L.length} people`}?`, why: `${st.name}. ${L.length === 1 ? '' : `${names(L)}. `}Zepto can pay a shift incharge or a manager. Then no salary goes from you.`, act: { label: 'Choose', go: 'pays', storeId: st.id } }); }
    if (R.nopay.on && !D.noMoney) { const L = ppl.filter(s => !zeptoPaid(s) && !rollOpen(D, s) && !num((D.pay[s.id] || {}).amount)); if (L.length) add({ key: `nopay-${st.id}-${L.map(s => s.id).join('').length}-${L.length}`, rule: 'nopay', sev: 3, storeId: st.id, title: `${L.length} ${L.length === 1 ? 'person has' : 'people have'} no salary set`, why: `${st.name}. ${names(L)}. Their pay shows as zero until you add it.`, act: { label: 'Set salaries', go: 'pays', storeId: st.id } }); }
    // One person who was added twice, or two people with one mobile number. The one who was added later is opened.
    if (R.twice.on && !D.noMoney) for (const [a, b, w] of twices(D, st.id)) add({ key: `twice-${[a.id, b.id].sort().join('-')}-${w}`, rule: 'twice', sev: 2, storeId: st.id, staffId: b.id, title: w === 'name' && norm(a.name) === norm(b.name) ? `${b.name} may be in the app twice` : w === 'phone' ? `${a.name} and ${b.name} have the same mobile number` : `${a.name} and ${b.name} may be one person`, why: `${st.name}. ${w === 'phone' ? 'One of the numbers may be wrong. The login goes to it.' : `They have ${SAME[w]}. If one was added by mistake, open it and delete it.`}`, act: { label: 'Open person', go: 'person', staffId: b.id } });
    if (R.bank.on && !D.noMoney) for (const s of ppl) { const x = (D.ids || {})[s.id]; if (x && x.acct && x.checked === false) add({ key: `bank-${s.id}-${x.at}`, rule: 'bank', sev: 3, storeId: st.id, staffId: s.id, title: `Check ${s.name}’s bank details`, why: `${st.name}. ${x.byName || 'The store manager'} changed them${x.at ? ` on ${nice(iso(new Date(x.at)))}` : ''}. Confirm with ${s.name} before you pay.`, act: { label: 'Open person', go: 'person', staffId: s.id } }); }
    if (R.ids.on) { const L = ppl.filter(s => idsLeft((D.ids || {})[s.id], s).length && diffDays(s.joined || iso(new Date(s.ts || now)), today) >= num(R.ids.v)); if (L.length) add({ key: `ids-${st.id}-${L.length}`, rule: 'ids', sev: 1, storeId: st.id, title: `${L.length} ${L.length === 1 ? 'person needs' : 'people need'} PAN or bank details`, why: `${st.name}. ${names(L)}.`, act: { label: 'Add details', go: 'details', storeId: st.id } }); }
  }
  if (R.winners.on && !D.noMoney) for (const st of D.stores.filter(s => s.active !== false)) {
    const from = addDays(weekStart(today), -7), { rows, fixed } = weekWins(D, st.id, from, today);
    if (rows.length && !fixed) add({ key: `win-${st.id}-${from}`, rule: 'winners', sev: 2, storeId: st.id, title: `${rows.length} winners last week, ₹${fmt(sum(rows.map(r => r.amount)))}`, why: `${st.name}. Check the names, then confirm them so everyone is told.`, act: { label: 'See winners', go: 'staff', tab: 'rank', kind: 'week', week: from, storeId: st.id } });
  }
  if (R.goals && R.goals.on && !D.noMoney && D.staff.length && !Object.keys(D.cfg.goals || {}).length && !D.stores.some(s => Object.keys(s.goals || {}).length)) { const st = D.stores.find(s => s.active !== false); if (st) add({ key: 'goals-none', rule: 'goals', sev: 2, storeId: st.id, title: 'Set the minimum targets for prizes', why: 'Until you do, nobody wins the putaway prize, and any packer with enough points and shifts can win. After that, only people who reach the target can.', act: { label: 'Set targets', go: 'goals', storeId: st.id } }); }
  // Zepto's putaway list has only the quantity, so without a minimum someone who put away very little can win when few people came.
  if (R.goals && R.goals.on && !D.noMoney) { const all = [D.cfg.goals || {}, ...D.stores.map(s => s.goals || {})], some = all.some(g => Object.keys(g).length), put = D.staff.some(s => s.active !== false && s.team === 'putaway') && !all.some(g => Object.entries(g).some(([k, v]) => /putaway$/.test(k) && v && !v.off && has(v.units))), G = D.cfg.goals || {}, old = ['packer'].filter(t => G[t] && !G[t].off && anyGoal(G[t], t) && !anyGoal(goalNow(G[t], t), t)), st = D.stores.find(s => s.active !== false), z = st && scoreDays(D, st.id, addDays(today, -14), today).some(x => people(x.sh).some(([, m]) => direct(m)));
    if (st && z && some && put) add({ key: 'goals-put', rule: 'goals', sev: 3, storeId: st.id, title: 'Set the minimum quantity for putaway', why: `Nobody wins the putaway prize until you set it. After that, it gives the points: the whole quantity is ${PUT_PT}, and ${num(D.cfg.minScore)} or more can win.`, act: { label: 'Set it', go: 'goals', storeId: st.id } });
    if (st && z && old.length) add({ key: `goals-old-${old.join('')}`, rule: 'goals', sev: 3, storeId: st.id, title: 'Change the minimum target of packers', why: 'It asks for numbers that Zepto’s reports do not have, so it does not stop anyone now. Use IPP and orders instead.', act: { label: 'Change it', go: 'goals', storeId: st.id } }); }
  const live = D.staff.filter(s => s.active !== false), sName = s => (storeOf(D, s.storeId) || {}).name || '';
  if (R.requests.on) for (const q of (D.replies || []).filter(q => q.kind === 'request' && !q.status)) { const s = staffOf(D, q.staffId); if (s) add({ key: `req-${q.id}`, rule: 'requests', sev: 3, storeId: s.storeId, staffId: s.id, title: `${s.name} asks for ${REQ[q.data.type] || 'help'}`, why: `${sName(s)}. ${reqLine(q)}`, act: { label: 'Answer', go: 'requests', storeId: s.storeId } }); }
  for (const s of live) {
    const L = (D.letters || {})[s.id], hit = replyFor(D, s.id, 'letter', L && L.id);
    if (R.letters.on && L && L.sentAt && !hit && !zeptoPaid(s) && (now - L.sentAt) / 864e5 >= num(R.letters.v)) add({ key: `letter-${L.id}`, rule: 'letters', sev: 2, storeId: s.storeId, staffId: s.id, title: `${s.name} has not accepted the offer letter`, why: `${sName(s)}. Sent on ${nice(iso(new Date(L.sentAt)))}.`, act: { label: 'Open letter', go: 'person', staffId: s.id }, msg: `Hi ${s.name}, your offer letter is waiting in the staff app. Please open More, then Offer letter, read it and accept it today.` });
    if (R.probation.on && s.joined && !s.confirmed && !isSupport(s) && !zeptoPaid(s) && !s.exit) { const end = addMonthsTo(s.joined, num(s.probation || 3)), d = diffDays(today, end); if (d <= num(R.probation.v) && d > -30) add({ key: `prob-${s.id}-${end}`, rule: 'probation', sev: d < 0 ? 3 : 2, storeId: s.storeId, staffId: s.id, title: d < 0 ? `${s.name}'s probation is over` : `${s.name}'s probation ends in ${d} days`, why: `${sName(s)}. The letter promises a written answer: confirm, or extend by up to 3 months.`, act: { label: 'Decide', go: 'person', staffId: s.id } }); }
    if (R.docs.on && L && s.joined && diffDays(s.joined, today) >= num(R.docs.v)) { const miss = DOCS.filter(d => d.must && !(s.docs || {})[d.id]); if (miss.length) add({ key: `docs-${s.id}-${miss.length}`, rule: 'docs', sev: 1, storeId: s.storeId, staffId: s.id, title: `${s.name} has papers to give`, why: `${sName(s)}. Missing: ${miss.map(d => d.name).join(', ')}.`, act: { label: 'Open papers', go: 'person', staffId: s.id }, msg: `Hi ${s.name}, please bring these to the store: ${miss.map(d => d.name).join(', ')}.` }); }
    if (R.awol.on) { const at = attendance(D, s.id, addDays(today, -14), today).days, ds = Object.keys(at).filter(d => at[d] !== 'O').sort(); let run = 0; for (let i = ds.length - 1; i >= 0 && at[ds[i]] === 'A'; i--) run++; if (run > num(D.cfg.absentDays)) add({ key: `awol-${s.id}-${ds[ds.length - 1]}`, rule: 'awol', sev: 3, storeId: s.storeId, staffId: s.id, title: `${s.name} is over the absence limit`, why: `${sName(s)}. ${run} days without leave. ${isSupport(s) ? 'The limit is' : 'Clause 8 of the letter allows'} ${D.cfg.absentDays}. Call them and hear the reason before you decide.`, act: { label: 'Open person', go: 'person', staffId: s.id } }); }
    if (R.leaving.on && s.exit) { const x = exitOf(D, s, today), first = s.name.split(' ')[0], base = { rule: 'leaving', storeId: s.storeId, staffId: s.id, act: { label: 'Open', go: 'leave', staffId: s.id } };
      if (x && x.last && x.last < today) add({ ...base, key: `exit-${s.id}-past-${x.last}`, sev: 3, title: `Mark ${s.name} as left`, why: `${sName(s)}. Their last day was ${nice(x.last)}. ${x.need ? `Notice served: ${x.served} of ${x.need} days.` : ''}${x.short && x.how !== 'store' && noSalaryRule(D) && !zeptoPaid(s) ? ' Without the rest, no salary is given. Until you mark them as left, their salary still shows in the list.' : ''}` });
      else if (x && x.state === 'over') add({ ...base, key: `exit-${s.id}-over`, sev: 2, title: `${s.name} has served the full notice`, why: `${sName(s)}. All ${x.need} days are done. Set the last day and mark them as left.` });
      else if (x && x.state === 'notice' && x.togo <= num(R.leaving.v)) add({ ...base, key: `exit-${s.id}-near`, sev: 2, title: x.togo ? `${s.name} leaves in ${x.togo} ${x.togo === 1 ? 'day' : 'days'}` : `Today is ${s.name}’s last day`, why: `${sName(s)}. Take back the phone, keys and shirt, and find someone for ${first}’s place.` }); }
  }
  if (R.rulesok.on && D.policy && D.policy.at && (now - D.policy.at) / 864e5 >= num(R.rulesok.v)) { const no = live.filter(s => !isSupport(s) && (s.joined || '') <= today && !replyFor(D, s.id, 'rules', `v${D.policy.v}`)); if (no.length) add({ key: `rules-${D.policy.v}-${no.length}`, rule: 'rulesok', sev: 1, title: `${no.length} ${no.length === 1 ? 'person has' : 'people have'} not agreed to the store rules`, why: no.slice(0, 4).map(s => s.name).join(', ') + (no.length > 4 ? ` and ${no.length - 4} more.` : '.'), act: { label: 'Open rules', go: 'policy' } }); }
  if (R.finalpay.on && !D.noMoney) for (const s of D.staff.filter(s => s.active === false && s.left && s.exit && s.exit.how && diffDays(s.left, today) <= 120)) { const f = finalOf(D, s); if (finalDone(f)) continue; const miss = !f && noticeMissed(D, s);
    if (miss) { const k = num(finalPay(D, s, s.left).held); add({ key: `final-${s.id}-kept`, rule: 'finalpay', sev: 2, storeId: s.storeId, staffId: s.id, title: `${s.name} left without serving the notice`, why: `${sName(s)}. ${miss.served} of ${miss.need} days served, so ${k ? `the salary of ₹${fmt(k)} is kept back` : 'no salary is given'}. Look at it once and save it, or pay it after all.`, act: { label: 'Open', go: 'leave', staffId: s.id } }); continue; }
    const by = payBy(s.left), late = by < today; add({ key: `final-${s.id}-${f ? 'made' : 'none'}-${late ? 'late' : 'due'}`, rule: 'finalpay', sev: late ? 3 : 2, storeId: s.storeId, staffId: s.id, title: late ? `${s.name}’s final pay is late` : `Pay ${s.name}’s final salary by ${nice(by)}`, why: `${sName(s)}. The law gives 2 working days after the last day, ${nice(s.left)}.${f ? ` It is ₹${fmt(f.net)}.` : ''}`, act: { label: 'Open', go: 'leave', staffId: s.id } }); }
  if (R.help.on) { const L = (D.tickets || []).filter(t => t.status !== 'done' && storeOf(D, t.storeId)), wait = L.filter(t => t.kind === 'ask' && t.last && t.last.side === 's').sort((a, b) => a.last.ts - b.last.ts), old = L.filter(t => t.kind === 'issue' && (now - t.ts) / 864e5 >= 3);
    for (const t of wait.slice(0, 5)) { const h = (now - t.last.ts) / 36e5; add({ key: `help-${t.id}-${t.last.ts}`, rule: 'help', sev: h >= num(R.help.v) ? 3 : 2, storeId: t.storeId, staffId: t.staffId, title: `${t.name} is waiting for an answer`, why: `${storeOf(D, t.storeId).name}. “${String(t.last.text || 'Photo').slice(0, 90)}”`, act: { label: 'Answer', go: 'ticket', ticket: t.id } }); }
    if (old.length) add({ key: `issues-${old.length}-${old[0].id}`, rule: 'help', sev: 1, storeId: old[0].storeId, title: `${old.length} ${old.length === 1 ? 'issue is' : 'issues are'} open for more than 3 days`, why: old.slice(0, 2).map(t => t.text.slice(0, 60)).join('. ') + '.', act: { label: 'Open help desk', go: 'desk' } }); }
  // From Friday the roster of the next week should be there.
  if (R.roster.on) for (const st of D.stores.filter(s => s.active !== false)) { const w = weekStart(today), nx = addDays(w, 7), any = Object.keys(D.rosters || {}).some(k => k.startsWith(`${st.id}_`)), n = D.staff.filter(s => s.storeId === st.id && s.active !== false && !isSupport(s)).length; if (n < 2) continue; const add1 = (week, sev, title) => add({ key: `roster-${st.id}-${week}`, rule: 'roster', sev, storeId: st.id, title, why: `${st.name}, ${nice(week)} to ${nice(addDays(week, 6))}. ${(k => (k ? `${k} ${k === 1 ? 'person has' : 'people have'} no shift until it is there.` : 'Everyone keeps their usual shift until it is there.'))(D.staff.filter(s => s.storeId === st.id && s.active !== false && !isSupport(s) && !s.shift).length)}`, act: { label: 'Open roster', go: 'roster', storeId: st.id, week }, msg: `${st.name}: please upload the shift roster for ${nice(week)} to ${nice(addDays(week, 6))} in the app today.` });
    if (any && !rosterSet(D, st.id, w)) add1(w, 2, 'This week has no roster'); else if (!any) add1(w, 1, 'No roster yet'); if (any && diffDays(w, today) >= 4 && !rosterSet(D, st.id, nx)) add1(nx, 2, 'Next week has no roster yet'); }
  // The roster says absent, and the report says the same person packed or put away something. The report counts, and someone should ask.
  if (R.roster.on) for (const st of D.stores.filter(s => s.active !== false)) for (const d of daysFor(D, st.id, addDays(today, -7), today)) { const W = new Set(shiftsDone(D, st.id, d.date, d.date, true).flatMap(x => people(x.sh).filter(([, m]) => m.whole && worked(m) && did(m)).map(([id]) => id))), L = W.size ? D.staff.filter(s => W.has(s.id) && s.active !== false && !rawAtt(D, d, s.id) && ['A', 'L'].includes((rosMarks(D, s.id, d.date, d.date)[d.date] || {}).a) && !worked({ a: attendance(D, s.id, d.date, d.date).days[d.date] })) : []; if (L.length) add({ key: `clash-${st.id}-${d.date}-${L.length}`, rule: 'roster', sev: 2, storeId: st.id, title: `Roster and store report differ on ${nice(d.date)}`, why: `${st.name}. The roster says absent or on leave, but the store report has their work: ${L.slice(0, 4).map(s => s.name).join(', ')}${L.length > 4 ? ` and ${L.length - 4} more` : ''}. They count as away until Zepto’s attendance report comes, or you change the mark.`, act: { label: 'See the day', go: 'day', storeId: st.id, date: d.date } }); }
  // Once a store uploads attendance with its roster, yesterday should be in it too.
  if (R.roster.on) for (const st of D.stores.filter(s => s.active !== false)) { const y = addDays(today, -1), no = rosterMissing(D, st, y); if (no.length) add({ key: `marks-${st.id}-${y}`, rule: 'roster', sev: 2, storeId: st.id, title: `Attendance of yesterday is missing for ${no.length} ${no.length === 1 ? 'person' : 'people'}`, why: `${st.name}, ${nice(y)}. ${no.slice(0, 4).map(s => s.name).join(', ')}${no.length > 4 ? ` and ${no.length - 4} more` : ''}. Upload the newest roster.`, act: { label: 'Open roster', go: 'roster', storeId: st.id, week: weekStart(y) } }); }
  if (R.support.on) for (const st of D.stores.filter(s => s.active !== false)) { const y = addDays(today, -1), no = supportOf(D, st.id).filter(s => (s.joined || iso(new Date(s.ts || now))) <= y && !attendance(D, s.id, y, y).days[y]); if (no.length) add({ key: `support-${st.id}-${y}`, rule: 'support', sev: 1, storeId: st.id, title: 'Mark yesterday for housekeeping and security', why: `${st.name}. Not marked: ${no.slice(0, 4).map(s => s.name).join(', ')}${no.length > 4 ? ` and ${no.length - 4} more` : ''}.`, act: { label: 'Mark now', go: 'support', storeId: st.id, date: y } }); }
  // Zepto's bill, the invoice, the money and the GST of it.
  if (!D.noMoney) for (const st of D.stores.filter(s => s.active !== false)) {
    const last = addMonths(monthOf(today), -1), dd = toDate(today).getDate(), mn = m => toDate(m + '-01').toLocaleDateString('en-IN', { month: 'long' }), B = Object.values(D.bills || {}).filter(b => b.storeId === st.id), act = (m, l) => ({ label: l, go: 'money', tab: 'payout', storeId: st.id, bill: m });
    if (R.bill.on && dd >= 3 && !billOf(D, st.id, last) && (B.length || D.days.some(d => d.storeId === st.id && monthOf(d.date) === last))) add({ key: `bill-${st.id}-${last}`, rule: 'bill', sev: 2, storeId: st.id, title: `Add Zepto’s ${mn(last)} bill`, why: `${st.name}. Add the screenshots, and the profit and the invoice are worked out.`, act: act(last, 'Add the bill') });
    for (const b of B.filter(b => b.month >= addMonths(last, -2))) {
      const v = invoiceFor(D, st.id, b.month), since = diffDays(`${b.month}-${pad(daysIn(b.month))}`, today);
      if (R.invoice.on && !v) add({ key: `inv-${st.id}-${b.month}-${since > 20 ? 'late' : 'due'}`, rule: 'invoice', sev: since > 20 ? 3 : 2, storeId: st.id, title: `Make the ${mn(b.month)} invoice`, why: `${st.name}. GST asks for the invoice within 30 days after the month${since > 30 ? ', and that is over' : ''}.`, act: act(b.month, 'Make the invoice') });
      if (R.came.on && v && !b.got && diffDays(v.date, today) >= num(R.came.v)) add({ key: `came-${st.id}-${b.month}`, rule: 'came', sev: 2, storeId: st.id, title: `Did the money for ${mn(b.month)} come?`, why: `${st.name}. Invoice ${v.no} of ₹${fmt(v.total)} is ${diffDays(v.date, today)} days old.`, act: act(b.month, 'Write it down') });
      if (R.gst.on && v && !b.gstDone) { const due = `${addMonths(monthOf(v.date), 1)}-20`, n = diffDays(today, due); if (n <= num(R.gst.v) && n >= -60) add({ key: `gst-${st.id}-${b.month}-${n < 0 ? 'late' : 'due'}`, rule: 'gst', sev: n <= 2 ? 3 : 2, storeId: st.id, title: n < 0 ? `GST for ${v.no} is late` : `GST of ₹${fmt(v.gst)} is due by ${nice(due)}`, why: `${st.name}. Ask your CA to file and pay it, then tap GST is paid.`, act: act(b.month, 'Open the bill') }); }
    }
    if (R.minwage.on) { const L = D.staff.filter(s => s.storeId === st.id && s.active !== false && !s.agency && !zeptoPaid(s)).filter(s => { const p = rateOn((D.pay || {})[s.id] || {}, today), a = num(p.amount) * (p.mode === 'daily' ? 26 : 1); return a > 0 && a < num(R.minwage.v); }); if (L.length) add({ key: `minw-${st.id}-${num(R.minwage.v)}-${L.length}`, rule: 'minwage', sev: 2, storeId: st.id, title: `${L.length} ${L.length === 1 ? 'salary is' : 'salaries are'} below the minimum wage`, why: `${st.name}. Karnataka’s order of 22 May 2026 says ₹${fmt(R.minwage.v)} a month for unskilled work in Bengaluru shops. It is being argued in the High Court. Ask your CA what to pay now.`, act: { label: 'See salaries', go: 'pays', storeId: st.id } }); }
  }
  if (R.payday.on) { const last = addMonths(payMonth(D.cfg, today), -1), dd = diffDays(today, payDate(D.cfg, last)); if (dd <= 3 && dd >= -10) for (const st of D.stores.filter(s => s.active !== false)) { const c = shutList(D, st.id, last, today); if (!c) continue; const Z = monthPaid(D, st.id, last, c.rows.filter(r => !r.live)), n = Z.waiting; if (n) add({ key: `payday-${st.id}-${last}-${dd < 0 ? 'late' : 'due'}`, rule: 'payday', sev: dd <= 1 ? 3 : 2, storeId: st.id, title: dd < 0 ? `Salary is late for ${n} ${n === 1 ? 'person' : 'people'}` : `Pay ${n} ${n === 1 ? 'person' : 'people'} by the ${ordinal(D.cfg.payDay)}`, why: `${st.name}. ₹${fmt(Z.left)} to pay. The letter promises salary on or before the ${ordinal(D.cfg.payDay)}.`, act: { label: 'Open salary', go: 'money', tab: 'salary', storeId: st.id, month: last } }); } }
  if (R.tasks.on) for (const t of D.tasks.filter(t => !t.done && t.due && t.due <= today)) add({ key: `task-${t.id}`, rule: 'tasks', sev: t.due < today ? 3 : 2, storeId: t.storeId, title: t.title, why: `${t.storeId && storeOf(D, t.storeId) ? storeOf(D, t.storeId).name + '. ' : ''}Task ${t.due < today ? 'was due ' + nice(t.due) : 'due today'}.`, act: { label: 'Open tasks', go: 'tasks' }, taskId: t.id });
  return out.sort((a, b) => b.sev - a.sev);
}

/* ---------- messages ---------- */
export const norm = s => String(s).toLowerCase().replace(/[^a-z0-9\u0900-\u097f\u0c00-\u0c7f ]/g, ' ').replace(/\s+/g, ' ').trim();
export function matchStaff(list, name) {
  const n = norm(name);
  if (!n) return null;
  const id = list.filter(s => s.code && norm(s.code) === n);
  if (id.length === 1) return id[0];
  const exact = list.filter(s => norm(s.name) === n);
  if (exact.length === 1) return exact[0];
  const part = list.filter(s => { const a = norm(s.name).split(' '), b = n.split(' '); return b.every(w => a.some(x => x === w || (w.length > 2 && x.startsWith(w)))); });
  return part.length === 1 ? part[0] : null;
}
/* ---------- what a phone of the staff app sends ----------
   These run on the server, so a phone can never reach another store or an older day. */
export const reportDays = today => [today, addDays(today, -1), addDays(today, -2)];
export function checkSheet(D, st, date) {
  const rec = (D.days.find(d => d.storeId === st.id && d.date === date) || {}).checks || {}, g = targets(st);
  return { date, proof: ((D.days.find(d => d.storeId === st.id && d.date === date) || {}).proof || {}).checks || [], items: (D.cfg.checks || DEFAULT_CHECKS).map(c => ({ id: c.id, name: c.name, ...(c.unit ? { unit: c.unit, max: c.id === 'chiller' ? g.chillerMax : c.id === 'freezer' ? g.freezerMax : null } : {}), v: rec[c.id] && has(rec[c.id].v) ? rec[c.id].v : null, t: (rec[c.id] || {}).t || 0, who: (rec[c.id] || {}).who || '' })) };
}
export function cleanCheck(D, b, today) { const c = (D.cfg.checks || DEFAULT_CHECKS).find(c => c.id === b.item); if (!c || ![today, addDays(today, -1)].includes(b.date)) return { error: 'shift' }; if (c.unit) return b.v === null || (typeof b.v === 'number' && b.v > -60 && b.v < 60) ? { v: b.v } : { error: 'number' }; return { v: b.v === true ? true : null }; }
const shiftBegun = (st, name, date, now) => { const x = shiftsOf(st).find(s => s.name === name), d = toDate(date); d.setMinutes(mins(x.start)); return d <= now; };

/* ---------- a person's own screenshot ----------
   After the shift everyone can send the screen "Shift Details" of Zepto's app. It has no name on it, so it counts for whoever is logged in.
   D.days[].own[person] = {v: {orders, ipp}, rt: when Zepto's app was refreshed ('16:37' or ''), at, n: how often it was sent, shift, hand: [numbers that were typed],
     f: [photos, newest first], was: [what was sent before]}
   The numbers show at once. When the store report comes, they are compared with its lists. Points and prizes only ever come from the store report. */
export const OWN = ['orders', 'ipp'];
const OWN_MOST = { orders: 2000, ipp: 1500 }, clockOK = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const packed = m => !!m && (has(m.ipp) || has(m.orders) || has(m.items));
// Everything that is needed to compare one person's screenshot: also sent to the phone of the shift incharge, who compares it with a report that is not sent yet.
export function ownFacts(D, st, date, id, w = wholeOf(D, st, date)) {
  const day = D.days.find(d => d.storeId === st.id && d.date === date) || {}, s = staffOf(D, id) || { id, storeId: st.id }, L = Object.entries(day.shifts || {}).filter(([n, sh]) => !isStore(n) && sh && sh.done), names = shiftsOf(st).map(x => x.name);
  const reps = L.map(([n, sh]) => [n, (sh.people || {})[id], sh.ok]).filter(([, m]) => m && worked(m) && packed(m)), o = (day.own || {})[id] || null, on = L.filter(([, sh]) => (sh.people || {})[id] && worked(sh.people[id]))[0], shift = [reps[0] && reps[0][0], on && on[0], o && o.shift, shiftOn(D, s, date).shift].find(n => names.includes(n)) || '', x = shiftsOf(st).find(q => q.name === shift);
  return { date, shift, time: x ? [x.start, x.end] : null, own: o && o.v ? { v: o.v, rt: o.rt || '', at: o.at || 0, n: o.n || 1, ...(o.hand && o.hand.length ? { hand: o.hand } : {}), f: (o.f || []).length } : null, reps: reps.map(([n, m]) => [n, { a: m.a, ...Object.fromEntries([...OWN, 'items'].filter(k => has(m[k])).map(k => [k, num(m[k])])) }]), in: L.filter(([, sh]) => people(sh).some(([, m]) => packed(m))).map(q => q[0]), ...(reps.some(r => r[2]) || (w && w.people[id] && day.shifts[STORE].ok) ? { ok: 1 } : {}), whole: w && w.packers ? w.people[id] || 0 : null };
}
// How far two numbers are apart. Zepto's app rounds, and an order can still be counted after the screen was refreshed.
const ownLevel = (k, a, b) => { const d = Math.abs(a - b), [one, two] = k === 'orders' ? [0, Math.max(2, b * 0.04)] : k === 'ipp' ? [1, Math.max(3, b * 0.04)] : [0, 1]; return d <= one + 1e-9 ? 'same' : d <= two + 1e-9 ? 'near' : 'diff'; };
/* {st, why, rows: [[number, own, theirs, 'same' | 'near' | 'diff', the report it is from]]}, or null when nothing was sent.
   st: wait (no report yet), same, part (it differs, but the screen can hold only a part: refreshed before the end, or a night over two days), diff, none (the report is there without this person).
   draft: [shift or '*', this person's numbers in a report that is not sent yet]. */
export function ownResult(F, draft) {
  const o = F && F.own; if (!o) return null; let { reps, whole } = F, ins = F.in;
  if (draft && isStore(draft[0])) whole = inWhole(draft[1]) ? draft[1] : 0; else if (draft) { reps = [...reps.filter(r => r[0] !== draft[0]), ...(draft[1] && worked(draft[1]) && packed(draft[1]) ? [draft] : [])]; ins = [...ins, draft[0]]; }
  const all = k => { const L = reps.filter(r => has(r[1][k])).map(r => [num(r[1][k]), r[0]]); return [...L, ...(L.length > 1 && k === 'orders' ? [[sum(L.map(x => x[0])), L[0][1]]] : []), ...(whole && has(whole[k]) ? [[num(whole[k]), STORE]] : [])]; };
  // More than one report can have the number, for a shift and for the whole day. The nearest one is the one that the screen shows.
  const rows = OWN.map(k => { const best = has(o.v[k]) && all(k).sort((a, b) => Math.abs(a[0] - o.v[k]) - Math.abs(b[0] - o.v[k]))[0]; return best && [k, o.v[k], best[0], ownLevel(k, o.v[k], best[0]), best[1]]; }).filter(Boolean);
  if (!rows.length) return { st: whole !== null || (F.shift && ins.includes(F.shift)) ? 'none' : 'wait', why: '', rows };
  if (!rows.some(r => r[3] === 'diff')) return { st: 'same', why: '', rows };
  const why = ownPart(F), more = rows.find(r => r[0] === 'orders' && r[3] === 'diff' && r[1] > r[2]); return { st: why && !more ? 'part' : 'diff', why: why && !more ? why : '', rows };
}
// A moment of the day, in minutes from the start of the day on which the shift began. After midnight and up to 5 hours after the shift it still belongs to that shift.
const inShift = (t, time) => { const a = mins(time[0]); let e = mins(time[1]); if (e <= a) e += 1440; return [t < a - 60 && t + 1440 <= e + 300 ? t + 1440 : t, e]; };
// Why a screen may show only a part of the shift: 'early' when it was refreshed more than 20 minutes before the end, 'night' when midnight came in between, because Zepto's app shows one day.
export function ownPart(F) { if (!F.time) return ''; const [t, e] = inShift(mins(F.own.rt), F.time); return F.own.rt && t < e - 20 ? 'early' : e > 1440 || (F.own.rt && t >= 1440) ? 'night' : ''; }
// What a person sees of their own screenshot of one day: the numbers, how many photos, and what came out of the comparison. null when nothing was sent.
export const ownSeen = (D, st, date, id, w) => { const F = ownFacts(D, st, date, id, w), r = ownResult(F); return r && { ...F.own, ...r, shift: F.shift }; };
// Signs that a photo is not this person's own, or not of this day: [kind, name or date].
export function ownOdd(D, st, date, id) {
  const at = d => (D.days.find(x => x.storeId === st.id && x.date === d) || {}).own || {}, o = at(date)[id], same = q => !!q && !!q.v && num(o.v.orders) > 0 && OWN.every(k => num(q.v[k]) === num(o.v[k])) && (o.rt && q.rt ? o.rt === q.rt : num(o.v.orders) >= 5); if (!o || !o.v) return [];
  const twin = Object.keys(at(date)).find(x => x !== id && staffOf(D, x) && same(at(date)[x])), day = [-1, -2].map(i => addDays(date, i)).find(d => same(at(d)[id])); return [...(twin ? [['twin', staffOf(D, twin).name]] : []), ...(day ? [['again', day]] : [])];
}
/* The own screenshots of one shift, or of the whole store ('*'). L: [{id, name, team, F, odd}], left: the packers who have not sent one.
   Someone belongs to the shift whose report has them, or to their own shift of that day. now: whose shift is not over yet is not named. */
export function ownList(D, st, date, name, now) {
  const w = wholeOf(D, st, date), day = D.days.find(d => d.storeId === st.id && d.date === date) || {}, L = [], left = [], abc = (a, b) => a.name.localeCompare(b.name), sh = (day.shifts || {})[name];
  for (const s of D.staff.filter(s => s.storeId === st.id && SCORED.includes(s.team))) {
    const F = ownFacts(D, st, date, s.id, w), here = isStore(name) || F.shift === name || F.reps.some(r => r[0] === name); if (!here) continue;
    if (F.own) { L.push({ id: s.id, name: s.name, team: s.team, F, odd: ownOdd(D, st, date, s.id) }); continue; } if (s.active === false || s.team !== 'packer') continue;
    // Who should have sent one: a packer with numbers in the report, or, before the report, everyone who has a shift that day.
    if (F.reps.length || (F.whole && packed(F.whole)) || (!(sh && sh.done) && !(w && w.packers) && F.shift && !shiftOn(D, s, date).off && firstMark(D, s, date) === 'P' && !(now && shiftEnds(shiftsOf(st).find(x => x.name === F.shift), date) > now))) left.push({ id: s.id, name: s.name });
  }
  return { L: L.sort(abc), left: left.sort(abc) };
}
// The people whose own screenshot does not fit. pick(id): their numbers in a report that is not sent yet.
export const ownDiffs = (list, name, pick) => ((list && list.L) || []).filter(x => (ownResult(x.F, pick ? [name, pick(x.id)] : undefined) || {}).st === 'diff');
export const ownBad = (D, st, date, name) => ((D.days.find(d => d.storeId === st.id && d.date === date) || {}).own ? ownDiffs(ownList(D, st, date, name)) : []);
export const ownText = L => (L.length ? [`Other numbers in their own screenshot: ${L.slice(0, 4).map(x => x.name).join(', ')}${L.length > 4 ? ` and ${L.length - 4} more` : ''}.`] : []);
// Keeps only what a person may send: their own numbers, for today or the two days before. Returns {error} or the numbers to save.
export function cleanOwn(D, st, person, b, now) {
  const today = iso(now), date = String(b.date || ''); if (!person || person.active === false || person.storeId !== st.id || !SCORED.includes(person.team) || !reportDays(today).includes(date)) return { error: 'shift' };
  const F = ownFacts(D, st, date, person.id); if (F.shift && !shiftBegun(st, F.shift, date, now)) return { error: 'early' }; if (F.own && F.ok) return { error: 'locked' };
  const v = {}; for (const k of OWN) { const x = (b.v || {})[k], y = typeof x === 'string' && /^\d{1,5}(\.\d{1,2})?$/.test(x.trim()) ? Number(x) : x; if (typeof y !== 'number' || !Number.isFinite(y) || y < 0 || y > OWN_MOST[k] || (k === 'orders' && !Number.isInteger(y))) return { error: 'number', name: k }; v[k] = Math.round(y * 100) / 100; }
  const rt = clockOK(b.rt) ? b.rt : ''; if (rt && date === today && mins(rt) > now.getHours() * 60 + now.getMinutes() + 10) return { error: 'ahead' };   // refreshed later than now: it is of another day
  return { val: { v, rt, shift: F.shift, hand: OWN.filter(k => Array.isArray(b.hand) && b.hand.includes(k)) } };
}
/* The day that a screenshot belongs to. when: the moment it was taken, from the file. time: the person's shift, [start, end]. A night shift counts for the day it began. */
export function ownDate(when, rt, time) {
  const d = new Date(when); let day = iso(d), t = clockOK(rt) ? mins(rt) : d.getHours() * 60 + d.getMinutes(); if (t > d.getHours() * 60 + d.getMinutes() + 10) day = addDays(day, -1);
  return time && time[0] && inShift(t, time)[0] >= 1440 ? addDays(day, -1) : day;
}

/* ---------- PAN, Aadhaar and bank details ----------
   Only the last 4 digits of the Aadhaar number are ever kept. */
export const PAN = /^[A-Z]{5}\d{4}[A-Z]$/, IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const IDS = ['pan', 'aadhaar', 'holder', 'acct', 'ifsc', 'bank', 'upi', 'uan', 'esi'];
// s: the person. PAN, Aadhaar and bank are for paying them, so nobody is asked for those of a manager whom Zepto pays.
export const idsLeft = (x, s) => (nothingDue(s) ? [] : x ? [!x.pan && 'PAN', !x.aadhaar && 'Aadhaar', !(x.acct && x.ifsc) && 'Bank'].filter(Boolean) : ['PAN', 'Aadhaar', 'Bank']);
// What is wrong, by the name of the box. The staff app says it in the person's own language.
const IDBAD = { pan: 'PAN has 5 letters, 4 numbers, then 1 letter. Example: ABCDE1234F.', aadhaar: 'Type the last 4 digits of the Aadhaar number.', acct: 'The bank account number has only digits, 6 to 18 of them.', ifsc: 'IFSC has 4 letters, a zero, then 6 letters or numbers. Example: SBIN0001234.', noifsc: 'Add the IFSC code too.', noacct: 'Add the account number too.', holder: 'Add the name on the bank account.', upi: 'A UPI ID looks like name@bank.', uan: 'A UAN has 12 digits.', esi: 'An ESI number has 10 or 17 digits.' };
// Gives {ids}, or {error: words, name: which box}.
export function cleanIds(v) {
  const t = k => String(v[k] ?? '').trim(), up = k => t(k).toUpperCase().replace(/[\s-]/g, ''), dig = k => t(k).replace(/\D/g, ''), o = { pan: up('pan'), aadhaar: dig('aadhaar').slice(-4), holder: t('holder').replace(/\s+/g, ' ').slice(0, 80), acct: up('acct'), ifsc: up('ifsc'), bank: t('bank').slice(0, 80), upi: t('upi').toLowerCase(), uan: dig('uan'), esi: dig('esi') }, bad = (name, k = name) => ({ error: IDBAD[k], name });
  if (o.pan && !PAN.test(o.pan)) return bad('pan');
  if (t('aadhaar') && o.aadhaar.length !== 4) return bad('aadhaar');
  if (o.acct && !/^\d{6,18}$/.test(o.acct)) return bad('acct');
  if (o.ifsc && !IFSC.test(o.ifsc)) return bad('ifsc');
  if (!!o.acct !== !!o.ifsc) return o.acct ? bad('ifsc', 'noifsc') : bad('acct', 'noacct');
  if (o.acct && o.holder.length < 2) return bad('holder');
  if (o.upi && !/^[a-z0-9._-]{2,}@[a-z0-9]{2,}$/.test(o.upi)) return bad('upi');
  if (o.uan && o.uan.length !== 12) return bad('uan');
  if (o.esi && !/^\d{10}(\d{7})?$/.test(o.esi)) return bad('esi');
  return { ids: o };
}
/* ---------- what a person adds about themselves ----------
   Whatever the owner and the manager left empty, the person can fill in from the staff app. Only what is empty: what is there already, only the store can change.
   SELF: the parts of the staff record. The last one is not needed. IDS: PAN, Aadhaar and bank, of which bank, upi, uan and esi are not needed. */
export const SELF = ['phone', 'gender', 'born', 'parent', 'address', 'edu'];   // the last three are for the offer letter
// The parent, address and education are for the offer letter, so someone whom Zepto employs is not asked for them.
export const selfBlank = s => (zeptoPaid(s) ? SELF.slice(0, 3) : SELF).filter(k => !String((s || {})[k] ?? '').trim());
export const phoneOf = v => { const d = String(v ?? '').replace(/\D/g, ''), n = d.length === 12 && d.startsWith('91') ? d.slice(2) : d.length === 11 && d[0] === '0' ? d.slice(1) : d; return /^[6-9]\d{9}$/.test(n) ? n : ''; };
// What is still needed from the person: [boxes of the staff record, 'pan', 'aadhaar', 'bank'].
export const selfNeed = (blank, x, s) => [...(blank || []).filter(k => k !== 'edu'), ...(nothingDue(s) ? [] : [...(x && x.pan ? [] : ['pan']), ...(x && x.aadhaar ? [] : ['aadhaar']), ...(x && x.acct && x.ifsc ? [] : ['bank'])])];
/* v: what was typed. blank: from selfBlank. x: the PAN, Aadhaar and bank details that are there already.
   sex: what the record says already. Gives {staff, ids} with only the new parts, or {error, name}: which box is not right. It runs on the phone, and again in the service. */
export function cleanSelf(blank, x, v, today, sex = '') {
  const t = k => String((v || {})[k] ?? '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim(), had = k => String((x || {})[k] ?? '').trim(), staff = {}, bad = name => ({ error: 'check', name });
  for (const k of SELF) {
    if (!(blank || []).includes(k) || !t(k)) continue;
    if (k === 'phone') { const n = phoneOf(t(k)); if (!n) return bad(k); staff.phone = `${n.slice(0, 5)} ${n.slice(5)}`; }
    else if (k === 'gender') { if (!['M', 'F', 'O'].includes(t(k))) return bad(k); staff.gender = t(k); }
    else if (k === 'born') { const b = t(k); if (!/^\d{4}-\d\d-\d\d$/.test(b) || iso(toDate(b)) !== b || b < `${Number(today.slice(0, 4)) - 85}${today.slice(4)}` || b > `${Number(today.slice(0, 4)) - 14}${today.slice(4)}`) return bad(k); staff.born = b; }
    else if (k === 'parent') { if (t(k).length > 80 || (t(k).match(/\p{L}/gu) || []).length < 3 || /\d/.test(t(k))) return bad(k); staff.parent = t(k); const g = staff.gender || sex; staff.parentOf = ['S', 'D', 'W', 'C'].includes(t('parentOf')) ? t('parentOf') : g === 'F' ? 'D' : g === 'O' ? 'C' : 'S'; }
    else if (k === 'address') { if (t(k).length < 12 || t(k).length > 260) return bad(k); staff.address = t(k); }
    else staff.edu = t(k).slice(0, 80);
  }
  const add = IDS.filter(k => !had(k) && t(k)), ids = {};
  if (add.length) {
    // Only the last 4 digits of the Aadhaar number leave the phone.
    if (add.includes('aadhaar') && ![4, 12].includes(t('aadhaar').replace(/\D/g, '').length)) return bad('aadhaar');
    const r = cleanIds(Object.fromEntries(IDS.filter(k => add.includes(k) || (['holder', 'acct', 'ifsc'].includes(k) && had(k))).map(k => [k, add.includes(k) ? t(k) : had(k)]))); if (r.error) return bad(r.name); for (const k of add) if (r.ids[k]) ids[k] = r.ids[k];
  }
  return Object.keys(staff).length || Object.keys(ids).length ? { staff, ids } : bad('empty');
}
export const hide = (v, keep = 4) => (v ? '•'.repeat(Math.max(0, Math.min(8, v.length - keep))) + v.slice(-keep) : '');

export function dailyMessage(D, date, now) {
  const L = [`Daily report, ${toDate(date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}`];
  for (const st of D.stores.filter(s => s.active !== false)) {
    const xs = shiftsDone(D, st.id, date, date, true).map(x => x.t), g = targets(st);
    L.push('', `*${st.name}*`);
    const x = dayOf(D, st, D.days.find(d => d.storeId === st.id && d.date === date)); if (!xs.length && !(x && x.done)) { L.push('No report yet'); continue; }
    const T = k => sum(xs.map(t => t[k])), o = x && x.orders, rs = v => `${v < 0 ? '−' : ''}₹${fmt(Math.abs(v))}`;
    const Z = xs.filter(t => t.ipp != null), zh = sum(Z.map(t => t.hrs)), ipp = zh ? sum(Z.map(t => t.ipp * t.hrs)) / zh : null, un = (x && x.put) || T('units'), came = cameDay(D, st, date), wa = (L, k) => sum(L.map(t => t[k] * t.packers)) / Math.max(1, sum(L.map(t => t.packers)));
    if (o) L.push(`Orders: ${fmt(o)}${g.orders ? ` (target ${fmt(g.orders)})` : ''}`);
    if (x && x.done && x.upo != null) L.push(`Items in one order: ${fmt1(x.upo)}${x.items != null ? `, ${fmt(x.items)} items sold` : ''}`);
    if (x && x.rto != null) L.push(`RTO: ${fmt(x.rto)}`);
    if (x && x.sales) L.push(`Sales: ${rs(x.sales)}`);
    if (x && x.ontime != null) L.push(`On time: ${x.ontime.toFixed(1)}%`);
    if (x && x.done && x.cancelled) L.push(`Cancelled: ${fmt(x.cancelled)}`);
    if (ipp != null) L.push(`IPP: ${Math.round(ipp)} (target ${g.ipp})`);
    if (un) L.push(`Put away: ${fmt(un)}`);
    if (came) L.push(`Staff present: ${came.here} of ${came.of}`);
    if (x && x.loss) L.push(`${x.loss < 0 ? 'More stock found than lost' : 'Stock loss'}: ${rs(Math.abs(x.loss))}${x.done && LOSSES.some(k => num(x.n[k])) ? ` (${LOSSES.filter(k => num(x.n[k])).map(k => `${DAYNUMS.find(q => q[0] === k)[3].replace(/^[A-Z](?=[a-z])/, a => a.toLowerCase())} ${rs(shown(k, x.n[k]))}`).join(', ')})` : ''}`);
    if (x && !x.done && x.orders == null) L.push('Store report not added yet');
  }
  const top = signals(D, now).filter(s => s.sev === 3).slice(0, 5);
  if (top.length) L.push('', '*Fix first*', ...top.map(s => `- ${s.title}${s.storeId ? ` (${storeOf(D, s.storeId).name})` : ''}`));
  return L.join('\n');
}

/* ---------- staff: letter, papers, requests ---------- */
export const DOCS = [
  { id: 'aadhaar', name: 'Aadhaar copy', must: true }, { id: 'pan', name: 'PAN copy', must: true }, { id: 'photos', name: '2 passport photos', must: true }, { id: 'bank', name: 'Bank details', must: true },
  { id: 'address', name: 'Address proof' }, { id: 'education', name: 'Education certificates' }, { id: 'relieving', name: 'Last job: relieving letter and payslip' }, { id: 'uan', name: 'UAN and ESI numbers' }, { id: 'police', name: 'Police verification' },
];
export const REQ = { leave: 'leave', advance: 'an advance', correction: 'an attendance correction', other: 'help', resign: 'permission to leave the job' };
export const ordinal = n => { n = num(n); const t = n % 100; return n + (t > 10 && t < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); };
export const addMonthsTo = (d, n) => { const x = toDate(d), day = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + n); x.setDate(Math.min(day, daysIn(iso(x).slice(0, 7)))); return iso(x); };
export const replyFor = (D, staffId, kind, ref) => (D.replies || []).filter(r => r.staffId === staffId && r.kind === kind && (ref === undefined || r.ref === ref)).sort((a, b) => b.ts - a.ts)[0];
export function reqLine(q) { const d = q.data || {}; return d.type === 'leave' ? `${nice(d.from)}${d.to && d.to !== d.from ? ` to ${nice(d.to)}` : ''}, ${diffDays(d.from, d.to || d.from) + 1} day${d.to && d.to !== d.from ? 's' : ''}. ${d.text || ''}`.trim() : d.type === 'advance' ? `₹${fmt(num(d.amount))}. ${d.text || ''}`.trim() : d.type === 'correction' ? `${nice(d.from)}: ${d.text || ''}` : d.type === 'resign' ? `Wants ${nice(d.from)} to be the last day. ${d.text || ''}`.trim() : d.text || ''; }
export const onLeave = (D, staffId, date) => (D.replies || []).find(q => q.staffId === staffId && q.kind === 'request' && q.status === 'yes' && q.data.type === 'leave' && date >= q.data.from && date <= (q.data.to || q.data.from));
/* ---------- rosters ----------
   D.rosters['store_monday'] = {storeId, week, p: {person: {date: shift name, or 'O' for a weekly off}}, t: {person: when it last changed}, by, at, used,
     m: {person: {date: {a: P present, H half day, A absent, L leave or O weekly off, t: when}}}}: what the uploaded roster says about each day
   A day that is not in the roster uses the person's usual shift and weekly off. */
export const rosterOf = (D, storeId, date) => (D.rosters || {})[`${storeId}_${weekStart(date)}`] || null;
// A week counts as set once people have shifts in it. One weekly off that was written in the photo of the week before is not a roster yet.
export const rosterSet = (D, storeId, date) => { const r = rosterOf(D, storeId, date); return !!r && Object.values(r.p || {}).some(p => Object.values(p).some(v => v && v !== 'O')); };
export function shiftOn(D, s, date) {
  const names = shiftsOf(storeOf(D, s.storeId)).map(x => x.name), r = isSupport(s) ? null : rosterOf(D, s.storeId, date), p = r && r.p && r.p[s.id], v = p && p[date];
  if (v === 'O') return { shift: names.includes(s.shift) ? s.shift : Object.values(p).find(x => names.includes(x)) || s.shift || '', off: true, set: true }; if (v && names.includes(v)) return { shift: v, off: false, set: true };
  return { shift: s.shift || '', off: has(s.off) && s.off !== '' && toDate(date).getDay() === num(s.off), set: false };
}
// People who should have worked on a day, or have no mark for it. Only for a store that uploads attendance: it has marks in the two weeks before.
export function rosterMissing(D, st, date) { const has2 = [date, addDays(date, -7)].some(d => { const r = rosterOf(D, st.id, d); return r && Object.keys(r.m || {}).length; }); if (!has2) return []; return D.staff.filter(s => s.storeId === st.id && s.active !== false && !isSupport(s) && (!s.joined || s.joined <= date) && (x => x.set && !x.off)(shiftOn(D, s, date)) && !attendance(D, s.id, date, date).marked); }
/* Keeps only what may be saved: people of this store, days of this week, shifts of this store.
   part: {person: {date: shift, O or null}}. marks: {person: {date: P, H, A, L, O or null}}: P, H and A only for days that have begun. codes: {person: Zepto ID}. */
export function cleanRoster(D, st, b, today) {
  const week = String(b.week || ''), names = shiftsOf(st).map(x => x.name), out = {}, marks = {}, codes = {}; if (!/^\d{4}-\d\d-\d\d$/.test(week) || weekStart(week) !== week || week < addDays(weekStart(today), -7) || week > addDays(weekStart(today), 56)) return { error: 'week' };
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {}), L = Object.entries(obj(b.part)), M = Object.entries(obj(b.marks)), K = Object.entries(obj(b.codes)); if ((!L.length && !M.length) || L.length > 400 || M.length > 400 || K.length > 400) return { error: 'people' };
  const mine = id => D.staff.find(x => x.id === id && x.storeId === st.id && x.active !== false && !isSupport(x)), good = d => /^\d{4}-\d\d-\d\d$/.test(d) && weekStart(d) === week;
  for (const [id, c] of L) { if (!mine(id) || !c || typeof c !== 'object') return { error: 'people' }; out[id] = {}; for (const [d, v] of Object.entries(c)) { if (!good(d) || !(v === null || v === 'O' || names.includes(v))) return { error: 'day' }; out[id][d] = v; } }
  for (const [id, c] of M) { if (!mine(id) || !c || typeof c !== 'object') return { error: 'people' }; marks[id] = {}; for (const [d, v] of Object.entries(c)) { if (!good(d) || !(v === null || (MARKS[v] && (d <= today || v === 'L' || v === 'O')))) return { error: 'day' }; marks[id][d] = v; } }
  // A Zepto ID only fills an empty place, and never one that someone else has.
  for (const [id, c] of K) { const s = mine(id); if (s && !s.code && /^EMP\d{5,9}$/.test(c) && !D.staff.some(x => x.code === c) && !Object.values(codes).includes(c)) codes[id] = c; }
  return { week, part: out, marks, codes };
}
// This week's roster also sets the usual shift and weekly off of everyone who has one shift all week.
export function rosterMoves(D, st, today) {
  const r = rosterOf(D, st.id, today), names = shiftsOf(st).map(x => x.name), out = {}; if (!r || !r.p || r.used === r.at) return null;
  for (const id in r.p) { const s = staffOf(D, id), V = Object.entries(r.p[id]), on = V.filter(x => names.includes(x[1])), off = V.filter(x => x[1] === 'O'), one = new Set(on.map(x => x[1])); if (!s || on.length < 4 || one.size !== 1) continue; const o = { ...(s.shift !== on[0][1] ? { shift: on[0][1] } : {}), ...(off.length === 1 && num(s.off) !== toDate(off[0][0]).getDay() || (off.length === 1 && !has(s.off)) ? { off: String(toDate(off[0][0]).getDay()) } : {}) }; if (Object.keys(o).length) out[id] = o; }
  return { key: `${st.id}_${r.week}`, moves: out };
}
/* What Attendance has for each day of a week from Zepto's report, or set by hand there: {person: {date: P, H, A, L or O}}.
   The roster shows it in place of its own marks, so a report that is uploaded, or uploaded again, is in the roster at once. Leave is just leave here, paid or not. */
export function zeptoMarks(D, st, week) { const w = weekStart(week), out = {}; for (const d of daysFor(D, st.id, w, addDays(w, 6))) for (const id in d.att || {}) { const a = rawAtt(D, d, id); if (a) (out[id] ??= {})[d.date] = a === 'U' || a === 'V' ? 'L' : a; } return out; }
// One day of the roster as it turned out: {shift, off, a: the mark, or ''}. Someone who came on their weekly off has a shift that day, and a weekly off in the report is one.
export function rosterDay(D, s, date, rep) {
  const x = shiftOn(D, s, date), a = ((rep || {})[s.id] || {})[date] || (rosMarks(D, s.id, date, date)[date] || {}).a || '', came = a === 'P' || a === 'H';
  return { shift: x.shift, off: a === 'O' || (x.off && !(came && !!x.shift)), a: a === 'O' ? '' : a };
}
// Everything a phone needs to show or change one week. r: what Zepto's report says, m: the marks of the uploaded roster.
export function rosterSheet(D, st, week, today) {
  const w = weekStart(week || today), r = rosterOf(D, st.id, w) || {}, was = rosterOf(D, st.id, addDays(w, -7)) || {}, nx = rosterOf(D, st.id, addDays(w, 7)) || {}, flat = m => Object.fromEntries(Object.entries(m || {}).map(([id, c]) => [id, Object.fromEntries(Object.entries(c).map(([d, x]) => [d, x.a]))]));
  const mine = D.staff.filter(s => s.storeId === st.id && s.active !== false && !isSupport(s)), rep = zeptoMarks(D, st, w);
  return JSON.parse(JSON.stringify({ week: w, store: st.name, storeId: st.id, shifts: shiftsOf(st), p: r.p || {}, m: flat(r.m), r: Object.fromEntries(mine.filter(s => rep[s.id]).map(s => [s.id, rep[s.id]])), next: { p: nx.p || {}, m: flat(nx.m) }, by: r.by || null, at: r.at || 0, last: was.p || {}, people: mine.map(s => ({ id: s.id, name: s.name, team: s.team, shift: s.shift || '', off: has(s.off) && s.off !== '' ? num(s.off) : null, ...(s.code ? { code: s.code } : {}) })) }));
}

// The mark that a day starts with: approved leave, the uploaded roster and weekly offs fill themselves in.
export const firstMark = (D, s, date) => knownMark(D, s, date) || 'P';
/* What Attendance already says about one person on one day: Zepto's report, an approved leave,
   the uploaded roster, the weekly off. Empty when nobody has marked the day yet. */
export function knownMark(D, s, date) {
  const z = attMark(D, D.days.find(d => d.storeId === s.storeId && d.date === date), s.id), l = onLeave(D, s.id, date), w = rosMarks(D, s.id, date, date)[date], plain = a => (a === 'U' ? 'A' : a); if (z) return plain(z);
  return l ? (l.data.paid === false ? 'A' : 'L') : w ? plain(rosDay(D, s.id, date, w.a)) : shiftOn(D, s, date).off ? 'O' : '';
}
// Someone with a number in an old shift report was at work in that shift.
export const did = m => !!m && (['ipp', 'items', 'orders', 'defects', 'units', 'binErrors', 'latePct', 'hrs', 'ot'].some(k => m[k] !== undefined && m[k] !== null && String(m[k]).trim() !== '') || !!m.breach);

/* ---------- comparing the shifts ----------
   One short row of numbers for each shift of each day, so a phone can add up any day, week or month by itself. */
const DAYROW = ['orders', 'items', 'late', 'defects', 'cancelled', 'hrs', 'did', 'here', 'of', 'loss', 'score', 'known', 'packers', '', '', 'units'];
// The two empty places were Shift % and Defect %, until December 2026. They stay, because phones keep these rows.
export function shiftDays(D, st, from, to) {
  const out = {}, r = v => (v == null ? null : Math.round(v * 10) / 10);
  for (const { date, name, t } of shiftsDone(D, st.id, from, to)) (out[date] ??= {})[name] = [t.orders, t.items, t.late, t.defects, t.cancelled, t.ipp != null ? r(t.hrs) : 0, t.ipp != null ? Math.round(t.ipp * t.hrs) : 0, t.here, t.rostered, t.stockLoss, r(health(st, t)), t.late != null ? t.orders : 0, ...(t.packers || t.units != null ? [t.packers, null, null, t.units] : [])].map(v => v ?? null);
  return out;
}
export function addShifts(days, name, from, to) {
  const L = Object.entries(days).filter(([d, x]) => d >= from && d <= to && x[name]).map(([, x]) => Object.fromEntries(DAYROW.map((k, i) => [k, x[name][i]]))), k = n => sum(L.map(x => x[n])), sc = L.filter(x => x.score != null);
  if (!L.length) return null; const it = k('items'), wrong = L.some(x => x.defects != null), any = n => L.some(x => x[n] != null);
  return { n: L.length, units: any('units') ? k('units') : null, orders: any('orders') ? k('orders') : null, perDay: any('orders') ? k('orders') / L.length : null, items: it, ipp: k('hrs') ? k('did') / k('hrs') : null, ontime: k('known') ? 100 - (k('late') / k('known')) * 100 : null, per1000: it && wrong ? (k('defects') / it) * 1000 : null, cancelled: k('cancelled'), came: k('of') ? (k('here') / k('of')) * 100 : null, loss: k('loss'), score: sc.length ? sum(sc.map(x => x.score)) / sc.length : null };
}
// What is compared: [name, higher is better]. The best shift is marked only when at least two shifts have the number.
export const COMPARE = [['score', 1], ['ipp', 1], ['units', 1], ['orders', 1], ['perDay', 1], ['ontime', 1], ['cancelled', 0], ['came', 1], ['loss', 0]];
export const period = (kind, date) => (kind === 'day' ? [date, date] : kind === 'week' ? [weekStart(date), addDays(weekStart(date), 6)] : [`${monthOf(date)}-01`, `${monthOf(date)}-${pad(daysIn(monthOf(date)))}`]);
export const before = (kind, date) => (kind === 'day' ? addDays(date, -1) : kind === 'week' ? addDays(weekStart(date), -7) : `${addMonths(monthOf(date), -1)}-01`);
// One person's own numbers for a day: [mark, score, overtime, items, orders, nothing (wrong items, until December 2026), IPP, units, wrong bin].
const ownDay = (st, name, m, s, sc) => { const v = x => (has(x) && worked(m) ? num(x) : null), ipp = s && ['packer', 'ret'].includes(s.team) && worked(m) ? ippOf(m, st, name) : null, L = [m.a, sc ? Math.round(sc.total * 10) / 10 : null, num(m.ot), v(m.items), v(m.orders), null, ipp ? Math.round(ipp) : null, v(m.units), v(m.binErrors)]; while (L.length > 3 && L[L.length - 1] == null) L.pop(); return L; };
export function addDaysOf(days, from, to) {
  const L = Object.entries(days).filter(([d]) => d >= from && d <= to).map(x => x[1]), k = i => sum(L.map(x => x[i])), sc = L.filter(x => x[1] != null), sp = L.filter(x => x[6]);
  return { came: L.filter(x => x[0] === 'P').length + L.filter(x => x[0] === 'H').length / 2, absent: L.filter(x => x[0] === 'A').length, score: sc.length ? sum(sc.map(x => x[1])) / sc.length : null, items: k(3), orders: k(4), ipp: sp.length ? (z => { const w = x => (x[3] ? x[3] / x[6] : 1 / 12); return sum(z.map(x => x[6] * w(x))) / sum(z.map(w)); })(sp) : null, units: k(7), bin: k(8) };
}

// A date as people write it in a sheet: 2026-12-25, 25/12/26, 25 Dec, or Excel's own number.
export function readDate(v, today) {
  if (typeof v === 'number' && v > 40000 && v < 60000) { const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 864e5); return d.toISOString().slice(0, 10); }
  const t = String(v ?? '').trim(); let m = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/), y, mo, d;
  if (m) [, y, mo, d] = m; else if ((m = t.match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{2,4})/))) [, d, mo, y] = m; else if ((m = t.match(/^(\d{1,2})[- ]([a-z]{3})[a-z]*[-, ]*(\d{2,4})?/i))) { d = m[1]; mo = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(m[2].toLowerCase()) + 1; y = m[3]; if (!y) { const md = `${pad(mo)}-${pad(d)}`, now = Number(today.slice(0, 4)); y = `${now}-${md}` > addDays(today, 7) ? now - 1 : now; } } else return null;
  y = Number(y); if (y < 100) y += 2000; mo = Number(mo); d = Number(d); if (mo < 1 || mo > 12 || d < 1 || d > daysIn(`${y}-${pad(mo)}`)) return null; return `${y}-${pad(mo)}-${pad(d)}`;
}

/* ---------- what each person sees in the staff app ----------
   One private record per person. The admin app writes it again whenever something changes,
   and it holds nothing about anyone else except the names on the winners board. */
// One shift of one person for the star lists, see stars.js. Null when nothing was counted.
const starDay = (st, name, sh, m, s, sc, date) => { const R = (sc || {}).roles || {}, q = x => (x ? [x.raw, x.over || 0] : null), v = k => (has(m[k]) ? num(m[k]) : null), ipp = s.team === 'putaway' ? null : ippOf(m, st, name), x = { date, id: s.id, sh, p: q(R.packer), u: q(R.putaway), ipp: ipp || null, orders: v('orders'), units: v('units'), items: v('items') }; return x.p || x.u || x.ipp || x.orders || x.units ? x : null; };
// `stores` takes the records that belong to a whole store and not to one person: see allFeeds.
export function buildFeeds(D, today, stores = null) {
  const out = {}, cfg = D.cfg, m0 = payMonth(cfg, today), months = [m0, addMonths(m0, -1)], w0 = weekStart(today), start = (a => (a < paySpan(cfg, months[1]).from ? a : paySpan(cfg, months[1]).from))(`${addMonths(monthOf(today), -1)}-01`);
  for (const st of D.stores) {
    const W = [w0, addDays(w0, -7)].map(w => [w, rank(D, { storeId: st.id, from: w, to: addDays(w, 6), today }), (D.wins || {})[`${st.id}_${w}`]]);
    const P = months.map((m, i) => { const c = shutList(D, st.id, m, today); return c ? { rows: c.rows, shut: c.shut } : { rows: payroll(D, st.id, m, i ? null : today).rows }; });
    const marks = {};
    const seen = [], order = shiftsOf(st).map(x => x.name);
    for (const { date, name, sh } of scoreDays(D, st.id, start, today)) { const sc = scoreShift(D, st, name, sh, date); for (const [id, m] of people(sh)) if (m.a) { const s = staffOf(D, id); (marks[id] ??= {})[date] = ownDay(st, name, m, s, sc[id]); if (s && STAR_TEAMS.includes(s.team) && worked(m)) seen.push(starDay(st, name, order.indexOf(name), m, s, sc[id], date)); } }
    // The star lists of the store. Only people who are here now, and what they did in it.
    const starsOf = starPack(st.id, st.name, order, Object.fromEntries(D.staff.filter(s => s.storeId === st.id && s.active !== false).map(s => [s.id, [s.name, s.team]])), seen.filter(Boolean), num(cfg.weekShifts)), starRows = starRead(starsOf); const podOf = o => { const p = podium(starsOf, starRows, o); return p && starsOf.cut ? { ...p, cut: 1, from: starsOf.from || '' } : p; }; if (stores) stores[`stars:${st.id}`] = starsOf; const plan = ((D.rackplan || {})[st.id] || {}).p || {}, starred = {};
    // Zepto's attendance report decides the mark of a day. The hours behind it are shown to the person.
    const hrs = {}; for (const d of daysFor(D, st.id, start, today)) for (const id in d.att || {}) { const a = attMark(D, d, id), h = d.att[id].h; const y = (marks[id] || {})[d.date], o = ['P', 'H'].includes(a || (y || [])[0]) ? num(d.att[id].ot) : 0; if (!a) { if (o && y) y[2] = num(y[2]) + o; continue; } const x = ((marks[id] ??= {})[d.date] ??= [a, null, 0]); x[0] = a; if (o) x[2] = num(x[2]) + o; if (has(h)) (hrs[id] ??= {})[d.date] = num(h); }
    // Days that the uploaded roster decides, leave, and weekly offs that only the roster has.
    for (const s of D.staff.filter(s => s.storeId === st.id && s.active !== false && !isSupport(s))) { const { days: at, plan } = attendance(D, s.id, start, today), R = rosMarks(D, s.id, start, today); for (const d in at) if ((at[d] === 'L' || at[d] === 'U' || plan.includes(d) || (R[d] && at[d] === rosDay(D, s.id, d, R[d].a))) && ((marks[s.id] || {})[d] || [])[0] !== at[d]) (marks[s.id] ??= {})[d] = [at[d], null, 0]; }
    // The whole store's lists: everyone's own numbers of that day, as Zepto gave them.
    const whole = {}; for (const d of daysFor(D, st.id, start, today)) { const w = d.shifts && d.shifts[STORE] && wholeOf(D, st, d.date); if (w) for (const [id, m] of Object.entries(w.people)) { const L = WHOLE.map(k => m[k] ?? null); while (L.length > 3 && L[L.length - 1] === null) L.pop(); (whole[id] ??= {})[d.date] = L; const x = ((marks[id] ??= {})[d.date] ??= ['P', null, 0]); for (const [i, k] of [[4, 'orders'], [6, 'ipp'], [7, 'units']]) if (x[i] == null && has(m[k])) { while (x.length <= i) x.push(null); x[i] = k === 'ipp' ? Math.round(m[k]) : m[k]; } } }
    // Their own screenshots, with what came out of the comparison. The numbers fill what no report has for a day that already has a mark. They are never a mark of attendance and give no points.
    const own = {}; for (const d of daysFor(D, st.id, start, today)) { const O = Object.keys(d.own || {}); if (!O.length) continue; const w = wholeOf(D, st, d.date); for (const id of O) { const r = ownSeen(D, st, d.date, id, w), x = (marks[id] || {})[d.date]; if (!r) continue; (own[id] ??= {})[d.date] = r; if (x && worked({ a: x[0] }) && r.st !== 'diff' && r.st !== 'none') for (const [i, k] of [[4, 'orders'], [6, 'ipp']]) if (x[i] == null) { while (x.length <= i) x.push(null); x[i] = k === 'ipp' ? Math.round(r.v[k]) : r.v[k]; } } }
    // A shift incharge also gets every shift's numbers to compare, and their own team's scores and attendance. Never anyone's pay.
    const lead = D.staff.some(s => s.storeId === st.id && s.active !== false && s.team === 'si') ? { names: shiftsOf(st).map(x => x.name), days: shiftDays(D, st, weekStart(start), today), sd: storeDays(D, st.id, addDays(today, -8), today).filter(x => x.done).map(x => x.date) } : null;
    const crewOf = name => D.staff.filter(p => p.storeId === st.id && p.active !== false && p.team !== 'si' && !isSupport(p) && (n => !n || n === name)(shiftOn(D, p, today).shift)).sort((a, b) => TEAMS.indexOf(a.team) - TEAMS.indexOf(b.team) || a.name.localeCompare(b.name)).map(p => [p.name, p.team, marks[p.id] || {}]);
    for (const s of D.staff.filter(s => s.storeId === st.id && s.active !== false && !isSupport(s))) {
      const hn = homeShift(D, s, w0, addDays(w0, 6)), shift = shiftsOf(st).find(x => x.name === hn) || (hn ? shiftsOf(st)[0] : { name: '', start: '', end: '' }), day0 = shiftOn(D, s, today), now0 = shiftsOf(st).find(x => x.name === day0.shift) || shift, ros = [w0, addDays(w0, 7)].map(w => [w, rosterOf(D, st.id, w)]).filter(([, r]) => r && r.p && r.p[s.id]).map(([w, r]) => ({ w, at: (r.t || {})[s.id] || r.at, c: Array.from({ length: 7 }, (_, i) => r.p[s.id][addDays(w, i)] || '') })), L = (D.letters || {})[s.id], got = L && replyFor(D, s.id, 'letter', L.id);
      const r1 = x => Math.round(x * 10) / 10;
      const card = (g, r, fixed) => { const wins = g.rows.filter(x => x.wins), full = wins.length >= g.prizes.length, need = full && wins.length ? wins[wins.length - 1].avg : num(cfg.minScore), sure = fixed && fixed.rows.find(x => x.id === s.id);
        return { rank: r.rank, of: g.rows.length, avg: r1(r.avg), shifts: r.shifts, nums: r.nums, wins: r.wins, why: r.why, ...(r.goal ? { goal: r.goal.map(x => [x[0], x[1], x[2], x[3] ? 1 : 0, x[4]]), miss: r.miss ? 1 : 0 } : {}), group: [g.team, g.shift], prizes: g.prizes, amount: fixed ? (sure ? sure.amount : 0) : r.amount, prize: g.prizes[Math.min(wins.length, g.prizes.length - 1)] || 0, gap: r.wins || r.other ? 0 : Math.max(0, r1(need - r.avg)), top: wins.map(x => [x.name, r1(x.avg), x.id === s.id ? 1 : 0, x.amount]), parts: Object.entries(r.parts).map(([k, p]) => [k, r1(p.val / (p.n || r.shifts)), Math.round(p.max / (p.n || r.shifts)), ...(r.byPoints ? [p.hit, p.n] : [])]), ...(r.over != null ? { over: r.over } : {}), ...(r.byPoints ? { pts: 1 } : {}), ...(r.tie ? { tie: 1 } : {}) }; };
      // Their best list first: the one they win, or their own team's. A night packer also sees the other one. A return associate has no list of their own, see nearer.
      const mine = (groups, fixed) => { const L = groups.map(g => [g, g.rows.find(r => r.id === s.id && !r.idle)]).filter(x => x[1]).sort((a, b) => b[1].amount - a[1].amount || b[1].own - a[1].own || (s.team === 'ret' ? nearer(a[1], b[1]) : 0)); if (!L.length) return null; const sure = fixed && fixed.rows.find(x => x.id === s.id); return { ...card(...L[0], fixed), ...(L[1] ? { also: card(...L[1], null) } : {}), ...(fixed ? { fixed: fixed.at, paid: sure ? (fixed.paid || {})[s.id] || 0 : 0 } : {}) }; };
      // What this week asks in one list: {by, list: [[number, needed, kind, points]]}. A return associate gets it for both lists, and the prizes of both.
      const list0 = cfgShift(D, w0), aimOf = team => { const g = goalFor(D, st, list0 ? shift.name : 'All shifts', team, w0); return g && { by: g.by === 'shift' ? 'shift' : 'week', list: GOALS[team].filter(([k]) => has(g[k])).map(([k, kind]) => [k, kind === 'sum' ? Math.ceil(num(g[k]) * (team === 'packer' ? splitOf(st, shift.name) ?? 1 : 1) - 1e-9) : num(g[k]), kind, ...(team !== 'si' && w0 >= POINTS_FROM ? [PT[k] || PUT_PT] : [])]) }; }, winOf = team => prizesFor(D, st, list0 ? hn : 'All shifts', team);
      out[s.id] = JSON.parse(JSON.stringify({
        id: s.id, name: s.name, team: s.team, job: jobOf(D, s), shift: now0.name, home: s.shift ? shift.name : '', time: [now0.start, now0.end], ...(day0.set ? { offNow: day0.off } : {}), ...(ros.length ? { ros } : {}), hours: Object.fromEntries(shiftsOf(st).map(x => [x.name, [x.start, x.end]])), store: st.name, storeId: st.id, off: has(s.off) && s.off !== '' ? num(s.off) : null, joined: s.joined || '', confirmed: !!s.confirmed,
        ...(r => (r && r.length ? { clean: { r, at: plan[s.id].t || 0 } } : {}))((plan[s.id] || {}).r), ...(x => (x ? { stars: x } : {}))(STAR_TEAMS.includes(s.team) ? podOf({ id: s.id, team: s.team, shift: hn || now0.name, today }) : s.team === 'si' ? (starred[now0.name] ??= podOf({ team: 'packer', shift: now0.name, today })) : null),
        ...(s.team === 'si' ? { lead: { ...lead, ros: [w0, addDays(w0, 7)].filter(w => rosterSet(D, st.id, w)), miss: rosterMissing(D, st, addDays(today, -1)).length, ...(n => (n ? { rk: n } : {}))(Object.keys(plan).filter(id => (plan[id].r || []).length && (x => x && x.active !== false && x.storeId === st.id)(staffOf(D, id))).length), crew: crewOf(now0.name), targets: (({ orders, ipp, ontime, defects }) => ({ orders, ipp, ontime, defects }))(targets(st)) } } : {}),
        ipp: targets(st).ipp, pm: m0, days: marks[s.id] || {}, ...(hrs[s.id] ? { hrs: hrs[s.id] } : {}), ...(whole[s.id] ? { whole: whole[s.id] } : {}), ...(own[s.id] ? { own: own[s.id] } : {}), ...(zeptoPaid(s) ? { zepto: 1 } : {}), terms: (p => (num(p.amount) && !zeptoPaid(s) ? { ...rateOn(p, today), att: attOf(cfgOf(D, s), rateOn(p, today)), next: ratesOf(p).filter(r => r.from > today).map(r => [r.from, num(r.amount)])[0] || null } : null))(D.pay[s.id] || {}), week: W.map(([w, g, x]) => ({ from: w, ...(mine(g, x) || { none: 1 }) })),
        months: Object.fromEntries(months.map((m, i) => { const p = P[i].rows.find(r => r.id === s.id); return [m, { ...(({ from, to }) => ({ span: [from, to], mine: [[from, s.joined || '', payFrom(D, st.id)].sort()[2], [to, s.left || to].sort()[0]] }))(paySpan(cfg, m)), by: payDate(cfg, m), pay: p ? { base: p.base, cut: p.cut, ...Object.fromEntries(['fix', 'fixAtt', 'came', 'pays', 'unmarked', 'ours', 'laterN', 'leaveV', 'offN', 'absN', 'absCut', 'un', 'unAtt'].filter(k => p[k] || k === 'pays' && p[k] === '' || (has(p[k]) && ['fix', 'fixAtt', 'came', 'un'].includes(k))).map(k => [k, p[k]])), att: p.att || 0, attLost: p.attLost || 0, bon: p.bon || 0, day: p.day || 0, ot: p.ot, incentive: p.incentive, incPaid: p.incPaid || 0, weeks: p.weeks || [], extra: p.extra || 0, extraName: p.extraName || '', bonus: p.bonus || 0, less: p.less || 0, lessName: p.lessName || '', fine: p.fine || 0, notes: p.notes || '', gross: p.gross, pf: p.pf, esi: p.esi, pt: p.pt || 0, advance: p.advance, net: p.net, rate: p.rate, mode: p.mode, at: p.at, ...(p.zepto ? { zepto: p.zepto } : {}), ...(p.rates ? { rates: p.rates } : {}), ...(num(p.notice) ? { notice: p.notice, noticeDays: p.noticeDays, ...(p.held ? { held: p.held } : {}) } : {}) } : null, final: !!P[i].shut, ...((y, r) => ({ paid: (P[i].shut && p && r.done && r.at) || null, ...(y.length ? { pays: y.map(x => [num(x.a), x.d, x.how, x.ref || '']), left: P[i].shut ? r.left : 0 } : {}) }))(paidList(D, st.id, m, s.id), p ? payState(D, st.id, m, p) : {}) }]; })),
        warnings: D.warnings.filter(w => w.staffId === s.id && !w.cleared).sort((a, b) => a.date.localeCompare(b.date)).map(w => ({ id: w.id, type: w.type, date: w.date, note: w.note || '' })),
        letter: L && L.sentAt && (got || !zeptoPaid(s)) ? { id: L.id, sentAt: L.sentAt, fields: L.fields, done: got ? got.ts : null } : null,
        ...(x => (x ? { exit: { how: x.how, on: x.on, need: x.need, served: x.served, absent: x.absent, due: x.due, last: x.last || '' } } : {}))(exitOf(D, s, today)), notice: noticeDays(D, s, today).days,
        docs: s.docs || {}, ...(b => (b.length ? { blank: b } : {}))(selfBlank(s)), leave: (x => ({ of: x.had, used: x.used, each: leaveEach(cfg), ...(x.start > today ? { from: x.start } : {}) }))(leaveIn(D, s, m0)),
        ...(e => (e.owner ? { owner: e.owner } : {}))(employer(D, st.id)), emp: employer(D, st.id), ...(s.parent ? { parent: s.parent, parentOf: s.parentOf || 'S' } : {}),
        ...(RANKED.includes(s.team) ? (g => (g ? { target: g } : {}))(aimOf(s.team)) : retIn(s, w0) ? { targets: Object.fromEntries(['packer', 'putaway'].map(k => [k, aimOf(k)]).filter(x => x[1])) } : {}),
        rules: { ...(list0 ? {} : { all: 1 }), prizes: RANKED.includes(s.team) ? winOf(s.team) : [], ...(retIn(s, w0) ? { jobs: { packer: winOf('packer'), putaway: winOf('putaway') } } : {}), minScore: num(cfg.minScore), weekShifts: num(cfg.weekShifts), night: s.team === 'packer' && bothJobs(st, shift.name) && (st.closes || '1') || '', warnLimit: num(cfg.warnLimit), payDay: num(cfg.payDay), payEnd: payEnd(cfg), ...(noSalaryRule(D) && !zeptoPaid(s) ? { nosal: 1 } : {}) },
      }));
    }
  }
  return out;
}
// Who employs the people of a store, and its address: set once with the store, used in letters, payslips and registers.
export function employer(D, storeId) { const st = storeOf(D, storeId) || {}, b = bizOf(D, storeId) || {}, l = st.letter || {}, one = t => String(t || '').replace(/\s*\n\s*/g, ' ').trim(); return { name: one(b.name), owner: one(b.owner) || ((D.cfg || {}).letter || {}).owner || one(b.name), store: l.branch || st.name || '', address: [one(l.address), one(l.city)].filter(Boolean).join(', ') + (l.pin ? ` – ${l.pin}` : '') }; }
// Everything that goes to the phones of the staff: one record for each person, and the star lists of each store.
export const allFeeds = (D, today) => { const stores = {}, out = buildFeeds(D, today, stores); return { ...out, ...stores }; };
export const noticeFor = (n, f) => { const t = n.to || {}; return (!t.staffId || t.staffId === f.id) && (!t.storeId || t.storeId === f.storeId) && (!t.team || t.team === f.team) && (!t.shift || t.shift === (f.home || f.shift)); };
export const audience = (D, to) => D.staff.filter(s => s.active !== false && !isSupport(s) && noticeFor({ to }, { id: s.id, storeId: s.storeId, team: s.team, shift: s.shift }));
