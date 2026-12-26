// Calculations only. No page code here, so every rule can be tested on its own.
// Data shape: D = {stores, staff, days, pay, money, costs, payouts, advances, warnings, licences, closed, cfg}
//   days[]: {id: storeId_date, storeId, date, shifts: {name: shift}, checks: {itemId: {v, t}}}
//   shifts['*']: the store report, once a day: {done, by, ok, n: {orders, upo, ...}, people: {staffId: {ipp, orders, units}}, rest: [{name, ipp, orders, units}]}, see DAYNUMS and wholeOf
//   shift:  {done, orders, items, late, defects, cancelled, sales, stockCounted, stockWrong, stockLoss, penalty, people: {staffId: mark}}
//   mark:   {a: P|H|A|L|O, hrs, ot, items, orders, defects, units, binErrors, latePct, breach}

export const TEAMS = ['packer', 'putaway', 'si', 'other', 'house', 'guard'];
// Housekeeping and security: no app and no login. Their attendance is marked on its own page, in days[].support.
export const SUPPORT = ['house', 'guard'], isSupport = s => !!s && SUPPORT.includes(s.team);
export const RANKED = ['packer', 'putaway', 'si'];
export const TEAM_NAME = { packer: 'Packers', putaway: 'Putaway', si: 'Shift incharges', other: 'Other staff', house: 'Housekeeping', guard: 'Security guards' };
export const TEAM_ONE = { packer: 'Packer', putaway: 'Putaway', si: 'Shift incharge', other: 'Other', house: 'Housekeeping', guard: 'Security guard' };
export const MARKS = { P: 'Present', H: 'Half day', A: 'Absent', L: 'Paid leave', O: 'Weekly off' };
// U is never chosen by hand: it is what leave becomes when the person has no paid leave left, or when an owner approved it without pay.
export const MARK_SAY = { ...MARKS, U: 'Leave, not paid' };
export const DEFAULT_SHIFTS = [
  { name: 'Morning', start: '06:00', end: '15:00' },
  { name: 'Evening', start: '14:00', end: '23:00' },
  { name: 'Night', start: '22:00', end: '07:00' },
];
export const DEFAULT_TARGETS = { orders: 0, ipp: 100, ontime: 95, defects: 3, def: '', stockLoss: 500, put: 0, chillerMax: 5, freezerMax: -18 };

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
  minUtil: 20,                                                   // the least Shift % for a shift to count for the packer prize, in the weeks before 21 December 2026. 0 turns it off
  goals: {},                                                     // minimum targets for a prize: {packer, putaway, si}, see GOALS below
  proof: true,                                                   // a photo or file is needed with every report from an incharge or manager
  // One day is the base salary ÷ 30, and weekly offs are paid. The salary includes an attendance bonus, not earned in a month with an absence.
  divisor: 30, attBonus: 1000, otTimes: 2, pfCeiling: 25000, pfEmp: 12, pfEr: 13, esiCeiling: 21000, esiEmp: 0.75, esiEr: 3.25,
  // Everyone gets the whole salary. Only an absence takes something off: that day's base pay, and the attendance bonus of the month.
  // `cuts` lets PF, ESI, professional tax, fixed cuts and one-time cuts be taken too. It is off unless an owner turns it on.
  cuts: false, ptOn: true, ptFrom: 25000, ptAmt: 200, ptFeb: 300, payDay: 6, absentDays: 3,
  payEnd: 20,                                                    // the last day of a salary month: 21 October to 20 November is the November salary. 0 is the calendar month
  leaveMonth: 1,                                                 // paid leaves for everyone in each salary month. One that is not used is kept for the months after
  warnLimit: 3, checks: null,
  rules: {
    report: { on: true, v: 3 }, ipp: { on: true, v: 2 }, ontime: { on: true }, defects: { on: true },
    stock: { on: true }, absent: { on: true, v: 2 }, short: { on: true, v: 80 }, drop: { on: true, v: 15 },
    warnings: { on: true }, checklist: { on: true }, temp: { on: true }, licence: { on: true, v: 60 },
    loss: { on: true }, payout: { on: true, v: 1 }, salary: { on: true }, winners: { on: true }, goals: { on: true }, tasks: { on: true },
    requests: { on: true }, letters: { on: true, v: 3 }, rulesok: { on: true, v: 3 }, probation: { on: true, v: 10 }, payday: { on: true }, attrep: { on: true }, docs: { on: true, v: 7 }, awol: { on: true }, sent: { on: true }, nopay: { on: true }, bank: { on: true }, ids: { on: true, v: 7 },
    leaving: { on: true, v: 3 }, finalpay: { on: true }, help: { on: true, v: 3 }, support: { on: true }, roster: { on: true },
    bill: { on: true }, invoice: { on: true }, came: { on: true, v: 15 }, gst: { on: true, v: 5 }, minwage: { on: true, v: 24407 },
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
// A store's salary and attendance count from store.payFrom on. Nothing before that day is paid or shown.
export const payFrom = (D, storeId) => (D.stores.find(s => s.id === storeId) || {}).payFrom || '';
/* The salary that an advance comes off: the next one to be paid. That is the month that has just ended until its pay day, or the running one:
   once the other is closed or paid, or when this person has no salary in it. */
export function nextPay(D, s, today) {
  const now = payMonth(D.cfg, today), m = addMonths(now, -1), { to } = paySpan(D.cfg, m), shut = (D.closed || {})[`${s.storeId}_${m}`];
  return today > payDate(D.cfg, m) || (shut && shut.rows) || finalRow(D, s.id, m) || paidList(D, s.storeId, m, s.id).length || payFrom(D, s.storeId) > to || (s.joined || '') > to ? now : m;
}
export const payDate = (cfg, m) => { const n = addMonths(m, 1); return `${n}-${pad(clamp(num((cfg || {}).payDay) || DEFAULT_CFG.payDay, 1, daysIn(n)))}`; };
export const datesIn = ({ from, to }) => Array.from({ length: diffDays(from, to) + 1 }, (_, i) => addDays(from, i));
// Reports are kept from the start of last month and of the salary month before this one, and from the Monday before, because prizes are counted by the week.
export const daysFrom = (today, cfg) => { const a = `${addMonths(monthOf(today), -1)}-01`, b = paySpan(cfg, addMonths(payMonth(cfg, today), -1)).from; return weekStart(a < b ? a : b); };
export const nice = s => { const d = toDate(s); return `${d.getDate()} ${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[d.getMonth()]}`; };
export const storeOf = (D, id) => D.stores.find(s => s.id === id);
export const staffOf = (D, id) => D.staff.find(s => s.id === id);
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
/* Zepto's packer report gives, for each packer: ipp, util (the Shift column: how much of the shift was used, in %) and defPct (defects in %).
   The putaway report gives units. Those numbers are used as they are. Items and orders are only there when someone typed them. */
export const direct = m => has(m.ipp);
const packHours = (m, st, name) => (direct(m) ? hoursOf(m, st, name) * (Math.max(1, has(m.util) ? num(m.util) : 100) / 100) : hoursOf(m, st, name) * (splitOf(st, name) ?? 1));
// Shift % was only in the packer report of one shift. In the weeks before 21 December 2026 a shift below the least Shift %, or without it, does not count for the prize. Later weeks do not look at it.
export const lowUse = (D, m) => direct(m) && num((D.cfg || {}).minUtil) > 0 && !(has(m.util) && num(m.util) >= num(D.cfg.minUtil));
// Of those, the ones where nobody gave the Shift % yet. They are shown in the ranking with their points and with the reason, and count once it is there.
export const noUse = (D, m) => lowUse(D, m) && !has(m.util);
export const ippOf = (m, st, shiftName) => { if (direct(m)) return num(m.ipp); const h = packHours(m, st, shiftName); return has(m.items) && h > 0 ? num(m.items) / h : null; };

// Totals for a shift. A total typed by hand wins; otherwise the packers' numbers are added up.
export function totals(D, st, name, sh) {
  if (!sh) return null;
  const pk = people(sh).filter(([id, m]) => worked(m) && (staffOf(D, id) || {}).team === 'packer');
  const add = k => { const f = pk.filter(([, m]) => has(m[k])); return f.length ? sum(f.map(([, m]) => m[k])) : null; };
  const pick = k => (has(sh[k]) ? num(sh[k]) : null);
  const items = pick('items') ?? add('items'), orders = pick('orders') ?? add('orders'), defects = pick('defects') ?? add('defects');
  const Z = pk.filter(([, m]) => direct(m)), avg = k => { const f = Z.filter(([, m]) => has(m[k])); return f.length ? sum(f.map(([, m]) => m[k])) / f.length : null; };
  const withItems = pk.filter(([, m]) => has(m.items) || direct(m));
  const hrs = sum((withItems.length ? withItems : pk).map(([, m]) => packHours(m, st, name)));
  const all = people(sh).filter(([, m]) => m.a && m.a !== 'O' && m.a !== 'L');
  const here = sum(all.map(([, m]) => (m.a === 'P' ? 1 : m.a === 'H' ? 0.5 : 0)));
  const late = pick('late');
  const ippItems = withItems.length ? sum(withItems.map(([, m]) => (direct(m) ? num(m.ipp) * packHours(m, st, name) : num(m.items)))) : items;
  const put = people(sh).filter(([, m]) => worked(m) && has(m.units));
  return {
    items, orders, defects, late, hrs,
    util: avg('util'), defPct: avg('defPct'), used: (L => (L.length ? L.filter(([, m]) => !lowUse(D, m)).length / L.length : null))(Z.filter(([, m]) => !noUse(D, m))), packers: Z.length, units: put.length ? sum(put.map(([, m]) => m.units)) : null, putters: put.length,
    ipp: ippItems != null && hrs > 0 ? ippItems / hrs : null,
    ontime: orders > 0 && late != null ? clamp(100 - (late / orders) * 100, 0, 100) : null,
    per1000: items > 0 && defects != null ? (defects / items) * 1000 : null,
    mismatch: has(sh.stockCounted) && num(sh.stockCounted) > 0 && has(sh.stockWrong) ? (num(sh.stockWrong) / num(sh.stockCounted)) * 100 : null,
    cancelled: num(sh.cancelled), sales: num(sh.sales), stockLoss: num(sh.stockLoss), penalty: num(sh.penalty),
    rostered: all.length, here, attendance: all.length ? (here / all.length) * 100 : null,
  };
}

// A report counts as sent once it has the work of the packers or of putaway.
export const reported = t => !!t && (t.orders != null || t.ipp != null || t.units != null);
// Which of Zepto's two reports is still missing for a shift: 'packer', 'putaway'. The putaway report is expected when putaway people came, or when packers move to putaway at night.
export function partsLeft(D, st, name, sh) {
  const L = people(sh).filter(([, m]) => worked(m)).map(([id, m]) => [m, (staffOf(D, id) || {}).team]), of = t => (L.some(x => x[1] === t) || D.staff.some(s => s.team === t && s.active !== false && (!st.id || !s.storeId || s.storeId === st.id) && (s.shift ? s.shift === name : planned(D, s).includes(name))) ? [1] : []);
  return [of('packer').length && !L.some(([m]) => direct(m) || has(m.items) || has(m.orders)) && !has(sh.orders) && !has(sh.items) && 'packer', (of('putaway').length || (bothJobs(st, name) && of('packer').length)) && !L.some(([m]) => has(m.units)) && 'putaway'].filter(Boolean);
}
/* The same photo sent for two shifts: three people or more with the very same numbers as in another shift of that day, the day before or the day after.
   Gives {date, shift, n} or null. */
export function sameAs(D, st, date, name, ppl) {
  for (const k of ['ipp', 'units']) {
    const mine = Object.entries(ppl || {}).filter(([, m]) => m && has(m[k]) && num(m[k]) > 0); if (mine.length < 3) continue;
    for (const x of eachShift(D, st.id, addDays(date, -1), addDays(date, 1))) { if (x.date === date && x.name === name) continue; const n = mine.filter(([id, m]) => { const o = (x.sh.people || {})[id]; return o && has(o[k]) && num(o[k]) === num(m[k]); }).length; if (n >= 3 && n >= mine.length * 0.5) return { date: x.date, shift: x.name, n }; }
  } return null;
}
/* Zepto's lists can hold people of every shift. Someone who is on another shift that day by the roster, or who has numbers in another shift's report
   of that day, is not counted here by itself, so that nobody is counted twice. Gives the name of that shift, or ''. */
export function elsewhere(D, st, s, date, name) {
  const r = shiftOn(D, s, date); if (r.shift && r.shift !== name) return r.shift; if (r.shift === name && r.set) return '';
  const d = D.days.find(x => x.storeId === st.id && x.date === date), o = Object.entries((d && d.shifts) || {}).find(([n, sh]) => { const m = n !== name && sh && sh.people && sh.people[s.id]; return m && worked(m) && (direct(m) || num(m.items) || num(m.units)); }); return o ? o[0] : '';
}

// Numbers that are probably a typing mistake: [kind, values]. The words are chosen by each screen.
export function oddities(D, st, name, sh) {
  const t = totals(D, st, name, sh), out = []; if (!t) return out;
  if (t.orders != null && t.late > t.orders) out.push(['late', t.late, t.orders]);
  if (t.items != null && t.orders != null && t.items < t.orders) out.push(['items', t.items, t.orders]);
  if (t.items && t.defects > t.items * 0.05) out.push(['defects', t.defects]);
  if (has(sh.stockWrong) && num(sh.stockWrong) > num(sh.stockCounted)) out.push(['stock']);
  for (const [id, m] of people(sh)) { const s = staffOf(D, id), v = s && s.team === 'packer' && worked(m) ? ippOf(m, st, name) : 0; if (v > targets(st).ipp * (direct(m) ? 6 : 2.5)) out.push(['ipp', s.name, Math.round(v)]); if (s && num(m.ot) > 6) out.push(['ot', s.name, num(m.ot)]); }
  return out;
}
// A report from before, or typed by hand, with items and orders for each person. Orders of the whole shift beside Zepto's two reports do not make it one.
export const typedShift = sh => { const L = people(sh).map(x => x[1]), z = L.some(m => has(m.ipp) || has(m.util) || has(m.defPct)); return !z && (L.some(m => has(m.items) || has(m.orders)) || has((sh || {}).orders) || has((sh || {}).items)); };
// The boxes that scores and prizes need and that are still empty: ['t', key] for the whole shift, or [person id, key].
// Someone without a single number is not asked for, because they may not have come. See noNumbers.
export function gaps(D, st, name, sh) {
  const out = [], empty = v => v === undefined || v === null || String(v).trim() === '', ppl = people(sh).filter(([, m]) => worked(m)).map(([id, m]) => [id, m, (staffOf(D, id) || {}).team]), pk = ppl.filter(x => x[2] === 'packer');
  // Zepto's two reports: each packer has Shift %, IPP and Defect %, each putaway person a quantity. Someone who is in neither is not asked for, see noNumbers.
  if (!typedShift(sh)) {
    for (const [id, m, team] of ppl) { const some = ['ipp', 'util', 'defPct'].filter(k => !empty(m[k])); if (some.length) out.push(...['util', 'ipp', 'defPct'].filter(k => empty(m[k])).map(k => [id, k])); }
    return out;
  }
  const need = { packer: ['items', 'orders', 'defects'], putaway: ['units', 'binErrors'] };
  for (const [id, m, team] of ppl) { if (!did(m)) continue; const both = team === 'packer' && !empty(m.units) && empty(m.items) && empty(m.orders); for (const k of both ? ['binErrors'] : need[team] || []) if (empty(m[k])) out.push([id, k]); }
  for (const k of ['orders', 'items', 'defects']) if (empty(sh[k]) && !pk.some(x => !empty(x[1][k]))) out.push(['t', k]);
  if (empty(sh.late)) out.push(['t', 'late']);
  return out;
}
// Packers and putaway people of the report without a single number. `left`: teams whose report is not there at all yet (partsLeft), they are not named.
export const noNumbers = (D, sh, left = []) => people(sh).filter(([id, m]) => worked(m) && !did(m) && ['packer', 'putaway'].includes((staffOf(D, id) || {}).team) && !left.includes(staffOf(D, id).team)).map(x => x[0]);
// Reports sent by an incharge or manager that no owner has checked yet, newest first.
export const toCheck = (D, st, today, days = 31) => eachShift(D, st.id, addDays(today, -days), today).filter(x => x.sh.done && x.sh.by && x.sh.by.k !== 'o' && !x.sh.ok).map(x => ({ ...x, odd: [...oddText(oddities(D, st, x.name, x.sh)), ...sameText(sameAs(D, st, x.date, x.name, x.sh.people)), ...ownText(ownBad(D, st, x.date, x.name))], proof: ((D.days.find(d => d.storeId === st.id && d.date === x.date) || {}).proof || {})[x.name] || [] })).concat(D.days.filter(d => d.storeId === st.id && d.date >= addDays(today, -days) && d.date <= today).map(d => ({ st, date: d.date, name: STORE, sh: (d.shifts || {})[STORE] || {}, i: 99, proof: (d.proof || {})[STORE] || [] })).filter(x => x.sh.done && x.sh.by && x.sh.by.k !== 'o' && !x.sh.ok).map(x => ({ ...x, odd: [...sameDayText(sameWhole(D, st, x.date, x.sh.people)), ...oddText(dayOdd(x.sh.n || {})), ...ownText(ownBad(D, st, x.date, STORE))] }))).sort((a, b) => b.date.localeCompare(a.date) || b.i - a.i);
export const sameText = x => (x ? [`${x.n} people have the very same numbers as in the ${x.shift} report of ${nice(x.date)}. It may be the same photo.`] : []);
export const oddText = o => o.map(([k, a, b]) => ({ late: `${fmt(a)} late orders is more than the ${fmt(b)} orders packed.`, items: `${fmt(a)} items is less than ${fmt(b)} orders.`, defects: `${fmt(a)} wrong items is more than 5% of everything packed.`, stock: 'More stock did not match than was counted.', ipp: `${a} shows an IPP of ${b}.`, ot: `${a} has ${b} hours of overtime.`, cancelled: `${fmt(a)} cancelled orders is more than the ${fmt(b)} orders of the day.`, upo: `${a} items in one order looks wrong.`, ontime: `${a}% on time does not fit the late orders, which give ${b}%.`, rto: `${fmt(a)} RTO is more than the ${fmt(b)} orders of the day.`, tdef: `Total Defects is ${a}%, but DH and CAT Defects make ${b}%.`, cfcc: `Complete Manual FCC is ${a}%, but Auto and Manual FCC make ${b}%.` })[k]);
export const repName = n => (isStore(n) ? 'Store report' : `${n} report`);

// 0 to 100 against the store's own targets. Only the parts that were reported count.
export function health(st, t) {
  if (!t) return null;
  const g = targets(st), parts = [];
  if (t.ontime != null) parts.push([30, clamp(1 - (g.ontime - t.ontime) / 10, 0, 1)]);
  if (t.per1000 != null) parts.push([30, t.per1000 <= g.defects ? 1 : clamp(1 - (t.per1000 / Math.max(g.defects, 0.1) - 1), 0, 1)]);
  if (t.per1000 == null && t.defPct != null) parts.push([30, clamp(1 - t.defPct / 8, 0, 1)]);
  if (t.used != null) parts.push([15, t.used]);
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
    const s = staffOf(D, id); if (!s || !by[s.team] || !worked(m)) continue;
    by[s.team].push([id, m, s.team]); if ((both || now) && s.team === 'packer' && num(m.units) > 0) by.putaway.push([id, m, 'packer']);
  }
  const out = {};
  const put = (id, role, parts, defRate, m, more = {}) => { const max = sum(parts.map(p => p.max)), raw = max ? (sum(parts.map(p => p.val)) / max) * 100 : 0; ((out[id] ??= { roles: {}, breach: !!m.breach }).roles)[role] = { total: Math.min(100, raw), raw, parts, defRate, ...more }; };
  const pk = by.packer.filter(([, m]) => (direct(m) ? num(m.ipp) > 0 && (now || !lowUse(D, m) || noUse(D, m)) : has(m.items) && num(m.items) > 0));
  const maxIpp = Math.max(0, ...pk.map(([, m]) => ippOf(m, st, name) || 0)), maxOrd = Math.max(0, ...pk.map(([, m]) => num(m.orders)));
  for (const [id, m] of pk) {
    // From Zepto's report: 5 points less for each 1% of defects. From typed numbers: 5 less for each wrong item in 1,000.
    const r = direct(m) ? (has(m.defPct) ? num(m.defPct) : null) : (num(m.defects) / num(m.items)) * 1000;
    const P = aim.p ? targetParts(aim.p, packNums(m, st, name), part(m, 'packer')) : []; if (P.length) { put(id, 'packer', P, r || 0, m, { over: overOf(P) }); continue; }
    const parts = [...(r === null ? [] : [{ k: 'Low defects', val: clamp(40 - 5 * r, 0, 40), max: 40 }]), { k: 'IPP speed', val: maxIpp ? (ippOf(m, st, name) / maxIpp) * 30 : 0, max: 30 }];
    if (maxOrd > 0 && (has(m.orders) || !direct(m))) parts.push({ k: 'Orders packed', val: (num(m.orders) / maxOrd) * 30, max: 30 });
    put(id, 'packer', parts, r || 0, m);
  }
  // At night packers start putaway only after the store closes, so units are compared per hour of putaway time.
  const pa = by.putaway.filter(([, m]) => has(m.units) && num(m.units) > 0), speed = split != null && pa.some(x => x[2] === 'packer');
  const did = ([, m, team]) => { const h = speed ? hoursOf(m, st, name) * (team === 'packer' ? 1 - split : 1) : 1; return h > 0 ? num(m.units) / h : 0; };
  // Zepto's report has only the quantity. Wrong bins and late putaway count when someone gave them for this shift, never as a free full score.
  const maxU = Math.max(0, ...pa.map(did)), bins = pa.some(([, m]) => has(m.binErrors)), lates = pa.some(([, m]) => has(m.latePct));
  for (const x of pa) {
    const [id, m] = x, r = (num(m.binErrors) / num(m.units)) * 1000, need = num(aim.u) * part(m, x[2] === 'packer' ? 'helper' : 'putaway'); if (need > 0) { const v = (num(m.units) / need) * 100; put(id, 'putaway', [{ k: 'Quantity target', val: v, max: 100 }], 0, m, { over: v }); continue; }
    put(id, 'putaway', [...(bins ? [{ k: 'Right bin', val: clamp(40 - 5 * r, 0, 40), max: 40 }] : []), ...(lates ? [{ k: 'Putaway on time', val: clamp(30 - num(m.latePct), 0, 30), max: 30 }] : []), { k: 'Units put away', val: maxU ? (did(x) / maxU) * 30 : 0, max: 30 }], r, m);
  }
  // Zepto has no report about a shift incharge. From the targets: only the packers and the putaway of their own shift count. See SIP.
  const lead = by.si.length && (aim.p || aim.u) ? leadParts(D, st, name, sh, aim, pk, part) : null;
  if (lead && lead.parts.length) for (const [id, m] of by.si) put(id, 'si', lead.parts, 0, m, lead);
  // Before that, and without any target: the people of the shift, and the store report of that day. See SI.
  else if (by.si.length) {
    const parts = [], g = targets(st), r = t.per1000 ?? t.defPct, day = date ? dayOf(D, st, D.days.find(d => d.storeId === st.id && d.date === date)) : null, w = putPart(D, st, name, sh, date), add = (k, v, max) => { if (v != null) parts.push({ k, val: clamp(v, 0, 1) * max, max }); };
    add('Low shift defects', r == null ? null : 1 - r / 8, SI.def); add('IPP against target', t.ipp != null && num(g.ipp) > 0 ? t.ipp / num(g.ipp) : null, SI.ipp); add('Shift well used', t.used, SI.used); add('Putaway of the shift', w, SI.put);
    if (parts.length) { add('Whole store that day', storePart(st, day, t), SI.store); for (const [id, m] of by.si) put(id, 'si', parts, r ?? 0, m); }
  }
  // One number for the day: both jobs, by the time given to each.
  for (const id in out) { const { packer: a, putaway: b, si } = out[id].roles, w = split ?? 0.5, main = a || b || si; out[id].total = a && b && both ? a.total * w + b.total * (1 - w) : main.total; out[id].parts = main.parts; out[id].defRate = main.defRate; }
  return out;
}

/* ---------- the points from the targets, from the week of 21 December 2026 ----------
   Packers: every shift gives 40 points for reaching the IPP target, 30 for the orders target and 30 for staying within the Defect % limit. The points of the week are the average of the shifts.
   Putaway: its report has only a quantity. The target is 100 points, half of it 50, and the whole target must be reached for a prize.
   Shift incharge: 70 points from the packers of their shift and 30 from its putaway, by how near the team is to the same targets. The store report is not used.
   A part without a target, or without a number in the reports, is left out and the rest counts as the whole. Weeks before that keep the points against the best in the shift. */
export const POINTS_FROM = '2026-12-21', PT = { ipp: 40, orders: 30, def: 30 }, SIP = { ipp: 28, orders: 21, def: 21, put: 30 };
const HIT = { ipp: 'IPP target', orders: 'Orders target', def: 'Defect % limit' }, r2of = v => Math.round(v * 100) / 100, need4 = (n, share) => Math.ceil(num(n) * share - 1e-9);
export const oneList = (D, date) => !cfgShift(D, date);
const aimsOf = (D, st, name, date) => { const w = weekStart(date), sh = cfgShift(D, date) ? name : 'All shifts', u = goalFor(D, st, sh, 'putaway', w); return { p: goalFor(D, st, sh, 'packer', w), u: u && has(u.units) ? num(u.units) / (u.by === 'shift' ? 1 : WEEK_SHIFTS) : num(targets(st).put) }; };
// The three numbers of a packer in one shift. null: no report has it.
const packNums = (m, st, name) => ({ ipp: Math.round(ippOf(m, st, name) || 0), orders: has(m.orders) ? num(m.orders) : null, def: direct(m) ? (has(m.defPct) ? r2of(num(m.defPct)) : null) : num(m.items) > 0 ? r2of((num(m.defects) / num(m.items)) * 100) : null });
const targetParts = (g, v, share) => Object.keys(PT).filter(k => has(g[k]) && v[k] != null).map(k => { const need = k === 'orders' ? need4(g.orders, share) : num(g[k]); return { k: HIT[k], q: k, v: v[k], need, val: (k === 'def' ? v[k] <= need : v[k] >= need) ? PT[k] : 0, max: PT[k] }; });
// How far above or below the IPP and orders targets, in %. It decides between people with the same points, so there is always a 1st, 2nd and 3rd.
const overOf = P => { const L = P.filter(x => x.q !== 'def' && x.need > 0); return L.length ? (sum(L.map(x => (x.v / x.need) * x.max)) / sum(L.map(x => x.max))) * 100 : 0; };
function leadParts(D, st, name, sh, aim, pk, part) {
  const g = aim.p || {}, L = pk.map(([, m]) => [m, packNums(m, st, name)]), heads = sum(L.map(([m]) => (m.a === 'H' ? 0.5 : 1))), O = L.filter(x => x[1].orders != null), F = L.filter(x => x[1].def != null), both = bothJobs(st, name), parts = [], over = [];
  const ipp = heads ? sum(L.map(([m, v]) => v.ipp * (m.a === 'H' ? 0.5 : 1))) / heads : null, orders = sum(O.map(x => x[1].orders)), work = { units: 0, need: 0, n: 0 };
  // Everything put away in the shift counts. It is asked of the putaway people, and of packers only for the hours after closing.
  for (const [id, m] of people(sh)) { const s = staffOf(D, id); if (!s || !worked(m) || !has(m.units)) continue; work.units += num(m.units); if (s.team === 'putaway' || (s.team === 'packer' && both && num(m.units) > 0)) { const w = part(m, s.team === 'packer' ? 'helper' : 'putaway'); work.n += w; work.need += num(aim.u) * w; } }
  const add = (k, v, max) => { if (v == null) return; parts.push({ k, val: clamp(v, 0, 1) * max, max }); over.push([v, max]); };
  add('IPP of the packers', ipp != null && num(g.ipp) > 0 ? ipp / num(g.ipp) : null, SIP.ipp);
  add('Orders of the packers', O.length && num(g.orders) > 0 ? orders / sum(O.map(([m]) => need4(g.orders, part(m, 'packer')))) : null, SIP.orders);
  add('Packers within the defect limit', F.length && has(g.def) ? F.filter(x => x[1].def <= num(g.def)).length / F.length : null, SIP.def);
  add('Putaway of the shift', work.need > 0 ? work.units / work.need : null, SIP.put);
  const top = sum(over.map(x => x[1])); return { parts, over: top ? (sum(over.map(([v, m]) => v * m)) / top) * 100 : 0, nums: { ipp, orders: O.length ? orders / sum(O.map(([m]) => (m.a === 'H' ? 0.5 : 1))) : null, def: F.length ? sum(F.map(x => x[1].def)) / F.length : null, units: work.n ? work.units / work.n : null } };
}

// The 100 points of a shift incharge before that: the packers of the shift 50, its putaway 30, the whole store that day 20. A part without numbers is left out, and the rest counts as the whole.
export const SI = { def: 25, ipp: 15, used: 10, put: 30, store: 20 };
// Quantity put away for each full shift of putaway. A packer who helps at night counts for the part of the shift after the store closes.
export function putRate(D, st, name, sh) {
  const split = splitOf(st, name) ?? 0.5, both = bothJobs(st, name); let units = 0, work = 0;
  for (const [id, m] of people(sh)) { const s = staffOf(D, id); if (!s || !worked(m) || !has(m.units) || (s.team !== 'putaway' && !num(m.units))) continue; units += num(m.units); work += (m.a === 'H' ? 0.5 : 1) * (s.team === 'packer' && both ? Math.max(0.1, 1 - split) : 1); }
  return work ? units / work : null;
}
// Against the store's target for one person in one shift. Without a target, against the best shift of that day, once two shifts have a putaway report.
function putPart(D, st, name, sh, date) {
  const mine = putRate(D, st, name, sh), aim = num(targets(st).put); if (mine == null) return null; if (aim > 0) return mine / aim; if (!date) return null;
  const all = scoreDays(D, st.id, date, date).filter(x => x.name !== name).map(x => putRate(D, st, x.name, x.sh)).filter(v => v != null); return all.length ? mine / Math.max(mine, ...all) : null;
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
  // From Zepto's two Excel reports (losses.js). Shrinkage is what was missing less what was found again, so on some days it is below 0.
  ['defLoss', 'loss', 'rs', 'DQ loss', 'From the DQ loss report'], ['shrink', 'loss', 'rs', 'Shrinkage', 'Below 0 when more was found than missing'], ['expired', 'loss', 'rs', 'Expired stock', ''], ['damaged', 'loss', 'rs', 'Damaged stock', ''],
  ['late', 'speed', 'n', 'Late orders', ''], ['ontime', 'speed', 'pct', 'Orders on time', ''], ['cancelled', 'speed', 'n', 'Cancelled orders', ''], ['dtime', 'speed', 'min', 'Average delivery time', ''],
  ['pipp', 'dash', 'n', 'Putaway IPP', ''], ['mutil', 'dash', 'pct', 'Manpower utilization', ''], ['adhere', 'dash', 'pct', 'Task adherence', ''], ['pat', 'dash', 'd', 'Avg. PAT', ''],
  ['pend', 'dash', 'n', 'Pending inventory tasks', ''], ['pexp', 'dash', 'n', 'Expiry (ATA) tasks', ''], ['pcc', 'dash', 'n', 'CC (ATA) tasks', ''], ['psbc', 'dash', 'n', 'SBC (ATA) tasks', ''], ['pd2f', 'dash', 'n', 'D2F (ATA) tasks', ''],
];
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
const avgOf = (T, k, by) => { const L = T.filter(t => t[k] != null), w = sum(L.map(t => t[by])); return w ? sum(L.map(t => t[k] * t[by])) / w : null; };
/* The numbers of one day of one store: from the store report, or added up from shift reports where someone typed them. null means that nobody gave the number.
   ipp: Zepto's Outbound IPP of the store, or the average of the packers in the list (pack). def: Total Defects in %. units: what was put away. */
export function dayOf(D, st, d) {
  if (!d) return null; const rep = (d.shifts || {})[STORE], done = !!(rep && rep.done), W = done ? wholeSum(rep) : {}, n = withSold((done && rep.n) || {}, W.orders), v = k => (has(n[k]) ? num(n[k]) : null), S = Object.entries(d.shifts || {}).filter(([k, sh]) => !isStore(k) && sh && sh.done), T = S.map(([k, sh]) => totals(D, st, k, sh));
  const add = k => { const f = T.filter(t => t[k] != null); return f.length ? sum(f.map(t => t[k])) : null; }, raw = k => { const f = S.filter(([, sh]) => has(sh[k])); return f.length ? sum(f.map(([, sh]) => sh[k])) : null; };
  const said = v('orders') ?? W.orders ?? null, orders = said ?? add('orders'), items = v('items') ?? (said == null ? add('items') : null), known = T.filter(t => t.late != null && t.orders), told = sum(known.map(t => t.orders));
  const ontime = v('ontime') ?? (v('late') != null ? (orders > 0 ? clamp(100 - (v('late') / orders) * 100, 0, 100) : null) : told ? clamp(100 - (sum(known.map(t => t.late)) / told) * 100, 0, 100) : null), lost = LOSSES.filter(k => v(k) != null);
  return { date: d.date, done, n, rep: done ? rep : null, orders, items, packed: W.orders ?? null, put: W.units ?? null, packers: W.packers || 0, putters: W.putters || 0, pack: W.ipp ?? null, ipp: v('sipp') ?? W.ipp ?? avgOf(T, 'ipp', 'hrs'), def: v('tdef') ?? avgOf(T, 'defPct', 'packers'), units: W.units ?? add('units'), upo: v('upo') ?? (orders > 0 && items != null ? items / orders : null), rto: v('rto'), sales: v('sales') ?? raw('sales'), late: v('late') ?? (v('ontime') != null && orders != null ? Math.round((orders * (100 - v('ontime'))) / 100) : add('late')), ontime, cancelled: v('cancelled') ?? raw('cancelled'), loss: lost.length ? sum(lost.map(v)) : raw('stockLoss'), penalty: raw('penalty') };
}
/* The two lists of the whole store: the packers with IPP and orders, and putaway with the quantity. Zepto gives them once a day for everyone together, not for one shift.
   They are kept in the store report exactly as they are in the photo. `rest` has the people of the lists who are not in the staff list, so the totals stay those of Zepto.
   Zepto's whole list has no Defect %. It can be in them when a packer report that has it was added too. How the lists count for the prizes: see scoreDays. */
export const WHOLE = ['ipp', 'orders', 'units', 'defPct'], RATES = ['defPct'], inWhole = m => !!m && WHOLE.some(k => has(m[k]));
const wholeRows = rep => [...people(rep).map(x => x[1]), ...((rep && rep.rest) || [])].filter(inWhole);
export const wholeSum = rep => { const L = wholeRows(rep), k = q => { const f = L.filter(m => has(m[q])); return f.length ? sum(f.map(m => m[q])) : null; }; return { packers: L.filter(m => has(m.ipp) || has(m.orders)).length, orders: k('orders'), putters: L.filter(m => has(m.units)).length, units: k('units'), ipp: (I => (I.length ? sum(I.map(m => m.ipp)) / I.length : null))(L.filter(m => num(m.ipp) > 0)) }; };
// {people: {staffId: numbers}, rest, packers, orders, putters, units} or null. Someone who is added to the staff later gets their numbers by the same name.
export function wholeOf(D, st, date) {
  const r = storeRep(D, st.id, date); if (!r || !r.done || !wholeRows(r).length) return null;
  const P = Object.fromEntries(people(r).filter(([, m]) => inWhole(m)).map(([id, m]) => [id, Object.fromEntries(WHOLE.filter(k => has(m[k])).map(k => [k, num(m[k])]))])), rest = [];
  for (const x of r.rest || []) { if (!inWhole(x)) continue; const s = D.staff.filter(q => q.storeId === st.id && norm(q.name) === norm(x.name)); if (s.length === 1 && !P[s[0].id]) P[s[0].id] = Object.fromEntries(WHOLE.filter(k => has(x[k])).map(k => [k, num(x[k])])); else rest.push(x); }
  return { people: P, rest, ...wholeSum(r) };
}
// Defect % of each packer from the shift reports of a day, as they were sent before: {staffId: {defPct}}. Whoever worked two shifts gets the average.
export function shiftRates(D, st, date) {
  const out = {}; for (const { sh } of eachShift(D, st.id, date, date)) for (const [id, m] of people(sh)) if (worked(m) && direct(m) && (staffOf(D, id) || {}).team === 'packer') for (const k of RATES) if (has(m[k])) ((out[id] ??= {})[k] ??= []).push(num(m[k]));
  return Object.fromEntries(Object.entries(out).map(([id, m]) => [id, Object.fromEntries(Object.entries(m).map(([k, L]) => [k, Math.round((sum(L) / L.length) * 100) / 100]))]));
}
// The same photo for two days: three people or more with the very same numbers as in the lists of a day close by. Gives {date, n} or null.
export function sameWhole(D, st, date, ppl) {
  const K = WHOLE.filter(k => !RATES.includes(k)), L = Object.entries(ppl || {}).filter(([, m]) => m && K.some(k => has(m[k]))), key = m => K.map(k => (has(m[k]) ? num(m[k]) : '')).join('|'); if (L.length < 3) return null;
  for (const i of [-1, 1, -2, 2, -3, 3]) { const o = wholeOf(D, st, addDays(date, i)); if (!o) continue; const n = L.filter(([id, m]) => o.people[id] && key(o.people[id]) === key(m)).length; if (n >= 3 && n >= L.length * 0.5) return { date: addDays(date, i), n }; } return null;
}
export const sameDayText = x => (x ? [`${x.n} people have the very same numbers as on ${nice(x.date)}. It may be the same photo.`] : []);
// Keeps only what may be saved of the two lists: people of this store and true numbers. Every number that is not there is null, so a name that was removed is cleared.
export function cleanWhole(D, st, ppl, rest) {
  const out = {}, R = [], one = m => { const o = {}; for (const k of WHOLE) { const v = m[k]; if (v === null || v === undefined || String(v).trim() === '') { o[k] = null; continue; } const x = typeof v === 'string' ? Number(v.replace(/[,\s]/g, '')) : v; if (typeof x !== 'number' || !Number.isFinite(x) || x < 0 || x > (k === 'ipp' ? 5000 : RATES.includes(k) ? 100 : 1e6)) return null; o[k] = Math.round(x * 100) / 100; } return o; }, L = Object.entries(ppl || {});
  if (L.length > 400 || (rest || []).length > 100) return { error: 'people' };
  for (const [id, m] of L) { if (!inWhole(m) && !Object.values(m || {}).some(v => v !== null && String(v).trim() !== '')) continue; const s = D.staff.find(x => x.id === id && x.storeId === st.id); if (!s) return { error: 'people' }; const o = one(m); if (!o) return { error: 'number', name: s.name }; if (inWhole(o)) out[id] = o; }
  for (const x of rest || []) { const name = String((x && x.name) || '').replace(/[<>"]/g, '').trim().slice(0, 60), o = x && one(x); if (!name || !o) return { error: 'number', name: name || '?' }; if (inWhole(o)) R.push({ name, ...o }); }
  return { people: out, rest: R };
}
// The days of a store on which at least one of these numbers is known, oldest first.
// The losses of several days together. Stock that is found again takes away from the shrinkage of other days, but it is never an income.
export const lossSum = L => { const s = sum(L.map(x => num((x.n || {}).shrink))); return sum(L.map(x => num(x.loss))) - Math.min(0, s); };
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
// What the report of a day still needs: 'pack', 'put', 'nums'. Reports of single shifts, from before, count as the lists they had. A putaway list is asked for only when the store has putaway people.
export const needsPut = (D, st) => D.staff.some(s => s.storeId === st.id && s.active !== false && s.team === 'putaway');
export function dayLeft(D, st, date) {
  const d = D.days.find(x => x.storeId === st.id && x.date === date), P = dayParts(((d && d.shifts) || {})[STORE]), x = dayOf(D, st, d), S = eachShift(D, st.id, date, date).filter(y => y.sh.done), T = S.length ? S.map(y => totals(D, st, y.name, y.sh)) : [];
  return [!P.pack && !T.some(t => t.ipp != null || t.orders != null) && 'pack', !P.put && !T.some(t => t.units != null) && needsPut(D, st) && 'put', !P.nums && !(x && x.orders != null && T.length) && 'nums'].filter(Boolean);
}
/* The report of a day has three parts: the packers' list, the putaway list and the numbers (Store metrics). Which are there: {pack, put, nums}. */
const HALF = { pack: ['ipp', 'orders', 'defPct'], put: ['units'] };
export function dayParts(r) { const L = r && r.done ? wholeRows(r) : [], some = K => L.some(m => K.some(k => has(m[k]))); return { pack: some(HALF.pack), put: some(HALF.put), nums: !!(r && r.done) && Object.values(r.n || {}).some(has) }; }
/* Who may change what. A shift incharge may always add what is not there yet, and change what an incharge sent as long as nobody has checked it.
   What an owner or manager saved, or what is checked, stays as it is: number by number, and list by list.
   rep.open = {n: [numbers], l: ['pack', 'put']} is what came from an incharge and waits for its check. A report from before does not have it: then all of it came from the one who sent it.
   Gives {n, l}: what an incharge may still change, and {lockN, lockL}: what they may only look at. */
export function dayHands(r) {
  const P = dayParts(r), nums = P.nums ? Object.keys(r.n).filter(k => has(r.n[k])) : [], lists = ['pack', 'put'].filter(k => P[k]), o = !r || !r.done || r.ok ? {} : r.open || (r.by && r.by.k === 's' ? { n: nums, l: lists } : {}), free = (L, F) => L.filter(k => (F || []).includes(k));
  const n = free(nums, o.n), l = free(lists, o.l); return { n, l, lockN: nums.filter(k => !n.includes(k)), lockL: lists.filter(k => !l.includes(k)) };
}
// The lists that were sent, with those that are locked left as they were saved. Both: {people, rest}.
export function keepLists(saved, sent, lock) {
  const mix = (a = {}, b = {}) => { const o = {}; for (const p in HALF) for (const k of HALF[p]) { const v = (lock.includes(p) ? a : b)[k]; if (v !== undefined && v !== null && v !== '') o[k] = v; } return o; }, both = (A, B) => [...new Set([...Object.keys(A), ...Object.keys(B)])], by = L => Object.fromEntries((L || []).map(x => [norm(x.name), x])), A = by(saved.rest), B = by(sent.rest);
  return { people: Object.fromEntries(both(saved.people || {}, sent.people || {}).map(id => [id, mix((saved.people || {})[id], (sent.people || {})[id])]).filter(([, m]) => inWhole(m))), rest: both(A, B).map(k => ({ name: (B[k] || A[k]).name, ...mix(A[k], B[k]) })).filter(inWhole) };
}
// What a shift incharge sees of it.
export function daySheet(D, st, date, now) {
  const days = reportDays(iso(now)).filter(d => dayReady(d, now)), rep = x => storeRep(D, st.id, x) || {}, whole = x => { const p = dayParts(rep(x)); return p.nums && (p.pack || p.put); }; if (!days.includes(date)) date = days.find(d => !whole(d)) || days[0]; const r = rep(date), rec = D.days.find(d => d.storeId === st.id && d.date === date), H = dayHands(r);
  return JSON.parse(JSON.stringify({ store: st.name, date, days, sent: days.map(d => [d, rep(d).done || 0, dayParts(rep(d))]), done: !!r.done, lock: { n: H.lockN, l: H.lockL }, by: r.by || null, at: r.done || 0, ok: r.ok || 0, n: r.done ? r.n || {} : {}, people: (w => (w ? w.people : {}))(wholeOf(D, st, date)), rest: (w => (w ? w.rest : []))(wholeOf(D, st, date)), rates: shiftRates(D, st, date), staff: D.staff.filter(s => s.storeId === st.id && !isSupport(s) && (s.active !== false || (r.people || {})[s.id])).map(s => ({ id: s.id, name: s.name, team: s.team })), more: (D.cfg.dayMore || []), sales: wantSales(D, st.id), proof: ((rec && rec.proof) || {})[STORE] || [], needProof: D.cfg.proof !== false, own: ownList(D, st, date, STORE) }));
}
// some: the report has the two lists, so all the other numbers may be empty.
export function cleanNums(cfg, n, some) {
  const out = {}; for (const [k, , kind, name] of dayNums(cfg)) { const x = (n || {})[k]; if (x === null || x === undefined || String(x).trim() === '') { out[k] = null; continue; } if (!has(x) || (num(x) < 0 && !UNDER0.includes(k)) || Math.abs(num(x)) > (kind === 'pct' ? 100 : 1e9)) return { error: 'number', name, kind }; out[k] = Math.round(num(x) * 100) / 100; }
  if (soldOf(out) != null) out.items = null;
  return some || Object.values(out).some(x => x !== null) ? { n: out } : { error: 'empty' };
}
// What an incharge sent, joined to what is saved already. Returns {error}, or {sh: the whole report to save, was: what it was joined to}.
export function cleanDay(D, st, person, b, now) {
  const s = daySheet(D, st, b.date, now); if (s.date !== b.date) return { error: 'shift' }; if (s.needProof && !s.proof.length) return { error: 'proof' };
  const was = storeRep(D, st.id, b.date), r = was && was.done ? was : {}, H = dayHands(r), sent = cleanWhole(D, st, b.people, b.rest); if (sent.error) return { error: sent.error };
  // Items sold never come from a phone, and a number that is locked stays the one that is saved.
  const w = cleanWhole(D, st, ...(q => [q.people, q.rest])(keepLists({ people: s.people, rest: s.rest }, sent, H.lockL))), some = Object.keys(w.people).length + w.rest.length > 0, x = cleanNums(D.cfg, { ...b.n, items: s.n.items, ...Object.fromEntries(H.lockN.map(k => [k, r.n[k]])) }, some); if (x.error) return { error: x.error };
  const n = { ...(r.n || {}), ...x.n }, flat = (N, L) => JSON.stringify([Object.keys(N || {}).filter(k => has(N[k])).sort().map(k => [k, num(N[k])]), Object.keys(L.people).sort().map(id => [id, WHOLE.map(k => (has(L.people[id][k]) ? num(L.people[id][k]) : null))]), L.rest.map(m => [m.name, WHOLE.map(k => (has(m[k]) ? num(m[k]) : null))])]);
  if ((H.lockN.length || H.lockL.length) && flat(n, w) === flat(r.n, { people: s.people, rest: s.rest })) return { error: 'locked' };   // there is nothing in it that may be changed
  const same = !b.sure && !H.lockL.includes('pack') && sameWhole(D, st, b.date, w.people); if (same) return { error: 'same', same };
  const sh = { done: now.getTime(), ok: null, by: { k: 's', id: person.id, name: person.name }, n, orders: n.orders ?? wholeSum(w).orders, ...(some ? w : {}) }, P = dayParts(sh);
  return { was, sh: { ...sh, open: { n: Object.keys(n).filter(k => has(n[k]) && !H.lockN.includes(k)), l: ['pack', 'put'].filter(k => P[k] && !H.lockL.includes(k)) } } };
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

/* For the points and prizes: the shift reports, completed from the whole store's list of the day. Nothing counts twice.
   - Orders are only in the whole list. They go to the shift the packer worked, or are shared by the time in each when there were two.
   - Shift %, IPP and Defect % come from the shift's own report. Whoever is in no packer report that day gets the numbers of the list, in the shift of the roster.
   - The putaway quantity of the list counts when the putaway report of that shift was missed. From the week of 21 December 2026 also for a packer who put away in a day shift.
   - A night shift runs into the next day, and the next day's list has the end of it. For someone who is not on the roster that next day, those numbers are added to the night, not taken for one more shift. */
export function scoreDays(D, storeId, from, to) {
  const late = (st, name) => { const r = spanOf(st, name); return !!r && r[1] > 1440; }, packed = m => has(m.ipp) || has(m.items), real = (date, sh) => !!sh && (date < POINTS_FROM || !!sh.done), out = eachShift(D, storeId, addDays(from, -1), to).filter(x => real(x.date, x.sh)), days = daysFor(D, storeId, addDays(from, -1), addDays(to, 1)).filter(d => d.shifts && d.shifts[STORE]).sort((a, b) => a.date.localeCompare(b.date));
  const at = (st, date, name) => { let e = out.find(x => x.st === st && x.date === date && x.name === name); if (!e) { e = { st, date, name, sh: { people: {} }, i: shiftsOf(st).findIndex(x => x.name === name) }; out.push(e); } return e; };
  const of = (e, id) => (e.sh.people || {})[id], give = (e, id, v) => { const old = of(e, id); e.sh = { ...e.sh, people: { ...e.sh.people, [id]: { ...(old || {}), a: old && worked(old) ? old.a : e.date >= POINTS_FROM && knownMark(D, staffOf(D, id), e.date) === 'H' ? 'H' : 'P', ...v, whole: 1 } } }; };
  for (const d of days) {
    const st = storeOf(D, d.storeId), w = st && wholeOf(D, st, d.date); if (!w) continue; const y = addDays(d.date, -1), was = D.days.find(x => x.storeId === st.id && x.date === y);
    const marks = (x, id, f = () => true) => Object.entries((x && x.shifts) || {}).filter(([n, sh]) => !isStore(n) && real(x.date, sh) && f(n)).map(([n, sh]) => [n, (sh.people || {})[id]]).filter(([, m]) => m && worked(m) && did(m));
    for (const [id, m] of Object.entries(w.people)) {
      const s = staffOf(D, id); if (!s) continue; const own = marks(d, id), night = marks(was, id, n => late(st, n)), on = shiftOn(D, s, d.date), name = own.length ? own[0][0] : shiftsOf(st).some(x => x.name === on.shift) ? on.shift : 'Any shift';
      // A night goes on after midnight. Numbers on a day without a shift of their own belong to the night before. From the 21st Attendance says if the day had one.
      const k = d.date >= POINTS_FROM ? knownMark(D, s, d.date) : '', mine = k ? worked({ a: k }) : d.date >= POINTS_FROM ? !on.off : on.set && !on.off, tail = own.length || mine ? null : out.find(e => e.st === st && e.date === y && late(st, e.name) && of(e, id) && worked(of(e, id)) && did(of(e, id)));
      if (num(m.units) && !own.some(([, x]) => has(x.units)) && !night.some(([, x]) => has(x.units))) {
        if (tail) give(tail, id, { units: num(of(tail, id).units) + num(m.units) }); else if (s.team === 'putaway' || (s.team === 'packer' && (bothJobs(st, name) || d.date >= POINTS_FROM))) give(at(st, d.date, name), id, { units: num(m.units) });
      }
      if (s.team !== 'packer' || !(num(m.ipp) || num(m.orders))) continue; const P = own.filter(([, x]) => packed(x)), typed = [...own, ...(P.length ? [] : night)].some(([, x]) => has(x.orders));
      if (P.length) {
        const h = P.map(([n, x]) => packHours(x, st, n)), all = sum(h) || 1; let left = num(m.orders);
        P.forEach(([n, x], i) => { const v = {}; if (P.length === 1 && direct(x)) for (const k of RATES) if (!has(x[k]) && has(m[k])) v[k] = num(m[k]); if (!typed && has(m.orders)) { v.orders = i === P.length - 1 ? left : Math.round((num(m.orders) * h[i]) / all); left -= v.orders; } if (Object.keys(v).length) give(at(st, d.date, n), id, v); });
      } else if (tail && packed(of(tail, id))) { const o = of(tail, id); if (!typed && has(m.orders) && has(o.orders)) give(tail, id, { orders: num(o.orders) + num(m.orders), ...(o.whole && !has(o.util) && num(o.ipp) && num(o.orders) && num(m.ipp) && num(m.orders) ? { ipp: Math.round((num(o.orders) + num(m.orders)) / (num(o.orders) / num(o.ipp) + num(m.orders) / num(m.ipp))) } : {}) }); }
      else if (num(m.ipp)) give(at(st, d.date, name), id, Object.fromEntries(['ipp', 'orders', ...RATES].filter(k => has(m[k])).map(k => [k, num(m[k])])));
    }
  }
  /* No report has a shift incharge. The roster, or their usual shift, says whose shift it was: they are in it on every day that has its numbers,
     unless they were off, on leave or absent. A day that nobody marked in Attendance counts as worked, as it does for the salary. */
  const lead = D.staff.filter(s => s.team === 'si'); if (lead.length) for (const e of [...out]) {
    if (e.date < POINTS_FROM || e.i < 0 || !people(e.sh).some(([, m]) => worked(m) && did(m))) continue;
    for (const s of lead) {
      if (s.storeId !== e.st.id || (s.active === false && !(s.left && s.left >= e.date)) || (s.joined && s.joined > e.date) || out.some(x => x.st === e.st && x.date === e.date && of(x, s.id))) continue;
      const on = shiftOn(D, s, e.date), k = on.shift === e.name && knownMark(D, s, e.date); if (k === false || (k && !worked({ a: k }))) continue; e.sh = { ...e.sh, people: { ...e.sh.people, [s.id]: { a: k || 'P', whole: 1 } } };
    }
  }
  return out.filter(x => x.date >= from && x.date <= to).sort((a, b) => a.date.localeCompare(b.date) || a.i - b.i);
}
// The points of one shift as the ranking counts them: its own report, with the orders and the missed putaway of the whole store's list.
export function shiftScores(D, st, name, sh, date) {
  if (date < POINTS_FROM) return scoreShift(D, st, name, sh, date);
  const P = ((scoreDays(D, st.id, date, date).find(x => x.name === name) || {}).sh || {}).people || {}, own = (sh && sh.people) || {}, more = (m, x = {}) => Object.fromEntries(['orders', 'units', 'util', 'defPct'].filter(k => !has(m[k]) && has(x[k])).map(k => [k, x[k]]));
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
   Nobody wins a prize below the minimum target, whatever their place. The owner sets the usual numbers for a team (cfg.goals)
   and, if needed, own numbers for one shift of one store (store.goals). Each: {by, items, orders, ..., from, old}.
   `by` says if amounts are for the whole week or for each shift worked. A change starts on a Monday: `old` holds what counted before it.
   [key, kind]: sum is an amount to reach, least is an average to reach, most is a limit to stay within. */
export const GOALS = { packer: [['ipp', 'least'], ['orders', 'sum'], ['def', 'most'], ['items', 'sum'], ['wrong', 'most']], putaway: [['units', 'sum'], ['bin', 'most'], ['late', 'most']], si: [['ipp', 'least'], ['def', 'most'], ['ontime', 'least'], ['wrong', 'most'], ['stock', 'most']] };
// What a target can be set on: the numbers that are in Zepto's reports. The packer report has IPP and defects, the whole store's list has the orders, the putaway report has only the quantity. For an incharge: the IPP and defects of their packers.
export const ASK = { packer: ['ipp', 'orders', 'def'], putaway: ['units'], si: ['ipp', 'def'] };
/* From the week of 21 December 2026 only those count. An older target in wrong items for each 1,000 is the same limit in % : 5 in 1,000 is 0.5%.
   Weeks before that keep what was asked then, but a number that the reports of the week do not have cannot be reached or missed, so it did not count. */
const WEEK_SHIFTS = 6;   // a week with its weekly off
export const ASK_FROM = '2026-12-21', NOT_IN = ['orders', 'items', 'wrong', 'ontime', 'stock', 'bin', 'late'];
const anyGoal = (g, team) => !!g && GOALS[team].some(([k]) => has(g[k]));
export function goalNow(g, team) { if (!g) return g; const o = { ...g }; if (has(o.wrong) && !has(o.def) && ASK[team].includes('def')) o.def = Math.round(num(o.wrong) * 10) / 100; for (const [k] of GOALS[team]) if (!ASK[team].includes(k)) o[k] = null; if (team === 'packer' && o.by !== 'shift') { o.by = 'shift'; if (has(o.orders)) o.orders = Math.ceil(num(o.orders) / WEEK_SHIFTS); } return o; }   // packers get their points for each shift, so a target for the whole week is shared by its shifts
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
export function newGoal(old, next, from) { const keep = goalAt(old, addDays(from, -1)); return { ...next, from, old: keep ? { ...keep, old: null } : null }; }
// What one person did in the week, set against the target: [[key, done, needed, reached, kind]].
// At night packers have two jobs, so an amount is asked only for the part of the shift given to that job.
export function goalRows(D, st, p, week) {
  const g = goalFor(D, st, p.shift, p.role, week); if (!g) return null; const w = p.work, r1 = v => Math.round(v * 10) / 10;
  const L0 = week >= ASK_FROM && p.role === 'packer', known = { orders: L0 || w.orders > 0, items: w.items > 0, wrong: w.items > 0, ontime: w.orders > 0, stock: w.counted > 0, bin: w.binN > 0, late: w.lateN > 0 }, L = GOALS[p.role].filter(([k]) => has(g[k]) && !(w.z && NOT_IN.includes(k) && !known[k])); if (!L.length) return null;
  return L.map(([k, kind]) => {
    if (kind === 'sum') { const need = Math.ceil(num(g[k]) * (w.days ? w.share / w.days : 1) - 1e-9), ord = L0 && k === 'orders', days = ord ? w.ordD : w.days, done = ord && !w.ordD ? null : g.by === 'shift' ? (days ? w[k] / days : 0) : w[k]; return [k, done == null ? null : Math.round(done), need, done != null && done >= need, kind]; }
    const v = k === 'ipp' ? (w.ipD ? w.ipN / w.ipD : null) : k === 'def' ? (w.dn ? w.def / w.dn : w.items ? (w.defects / w.items) * 100 : null) : k === 'wrong' ? (w.items ? (w.defects / w.items) * 1000 : null) : k === 'bin' ? (w.units ? (w.bin / w.units) * 1000 : null) : k === 'late' ? (w.n ? w.late / w.n : null) : k === 'ontime' ? (w.orders ? 100 - (w.late / w.orders) * 100 : null) : w.counted ? (w.stock / w.counted) * 100 : null;
    const need = num(g[k]), x = v == null ? null : k === 'ipp' ? Math.round(v) : k === 'def' ? r2of(v) : r1(v); return [k, x, need, x != null && (kind === 'least' ? x >= need : x <= need), kind];
  });
}
const goalSay = { orders: 'orders', items: 'items', units: 'units', ipp: 'IPP', def: '% defects', wrong: 'wrong items per 1,000', bin: 'wrong bins per 1,000', late: '% late', ontime: '% on time', stock: '% stock not matching' };
export const goalText = (g, team) => (g ? GOALS[team].filter(([k]) => has(g[k])).map(([k, kind]) => `${kind === 'most' ? 'at most ' : ''}${kind === 'sum' ? fmt(num(g[k])) : fmt1(num(g[k]))}${/^%/.test(goalSay[k]) ? goalSay[k] : ' ' + goalSay[k]}${kind === 'sum' ? (g.by === 'shift' ? ' a shift' : ' a week') : ''}`).join(', ') : '');
// How the points of a packer come together, for one shift: "IPP 140 or more: 40 points, 150 orders: 30, at most 0.05% defects: 30".
export const pointsText = g => (g ? Object.keys(PT).filter(k => has(g[k])).map((k, i) => `${k === 'ipp' ? `IPP ${fmt1(num(g.ipp))} or more` : k === 'orders' ? `${fmt(num(g.orders))} orders` : `at most ${fmt1(num(g.def))}% defects`}: ${PT[k]}${i ? '' : ' points'}`).join(', ') : '');
const goalWhy = ([k, done, need, , kind]) => (done == null ? `No ${goalSay[k].replace(/^% /, '')} numbers yet` : kind === 'sum' ? `Needs ${fmt(need - done)} more ${goalSay[k]}` : kind === 'least' ? `Needs ${fmt1(need)}${/^%/.test(goalSay[k]) ? goalSay[k] : ' ' + goalSay[k]}, has ${fmt1(done)}` : `Over ${fmt1(need)}${/^%/.test(goalSay[k]) ? goalSay[k] : ' ' + goalSay[k]}`);
const fmt1 = v => r2of(v).toLocaleString('en-IN');   // a limit such as 0.05% must not be shown as 0.1 or 0
// The numbers of the reports behind one line of the ranking: [[key, value]]. IPP, defects and Shift % are averages, orders and the quantity are added up. null: no report has given it yet.
export function rowNums(w, team) {
  const r1 = v => Math.round(v * 10) / 10, ipp = ['ipp', w.ipD ? Math.round(w.ipN / w.ipD) : null], def = ['def', w.dn ? r2of(w.def / w.dn) : w.items ? r2of((w.defects / w.items) * 100) : null];
  if (w.si) { const v = k => (w.si[k] ? w.si[k][0] / w.si[k][1] : null), r = (k, f) => [k, v(k) == null ? null : f(v(k))]; return [r('ipp', Math.round), r('orders', Math.round), r('def', r2of), r('units', Math.round)]; }   // for each person of their shift
  return team === 'packer' ? [ipp, ['orders', w.ordD ? w.orders : null], def, ...(w.un ? [['util', r1(w.ut / w.un)]] : [])] : team === 'putaway' ? [['units', w.units || null]] : [ipp, def, ['ontime', w.orders ? r1(100 - (w.late / w.orders) * 100) : null]];
}
const idleWhy = n => (n ? `Packed ${fmt(n)} orders, no putaway quantity in the report` : 'No putaway quantity in the report');
// One week's lists. The same points: whoever is further above the targets comes first, then fewer defects, then more shifts. A night packer can be in the packing list and the putaway list, but wins only the bigger prize, and the next person moves up.
export function rank(D, { storeId, from, to, today }) {
  const work0 = () => ({ days: 0, share: 0, n: 0, items: 0, orders: 0, ordD: 0, defects: 0, hrs: 0, ipN: 0, ipD: 0, def: 0, dn: 0, z: 0, units: 0, bin: 0, binN: 0, late: 0, lateN: 0, stock: 0, counted: 0, ut: 0, un: 0 }), pack0 = (w, m, st, name, d) => { w.items += num(m.items); w.orders += num(m.orders); if (has(m.orders)) w.ordD += d; w.defects += num(m.defects); const h = packHours(m, st, name); w.hrs += h; w.ipD += h; w.ipN += (ippOf(m, st, name) || 0) * h; if (has(m.util)) { w.ut += num(m.util); w.un++; } if (direct(m)) { w.z++; if (has(m.defPct)) { w.def += num(m.defPct); w.dn++; } } };
  const cfg = D.cfg, now = from >= POINTS_FROM, byShift = cfgShift(D, from), per = {}, own = {}, homeOf = s => (own[s.id] ??= homeShift(D, s, from, to) || 'Any shift');
  for (const { st, date, name, sh } of scoreDays(D, storeId, from, to)) {
    const sc = scoreShift(D, st, name, sh, date), tt = totals(D, st, name, sh), split = splitOf(st, name), both = bothJobs(st, name);
    for (const id in sc) for (const role in sc[id].roles) {
      const x = sc[id].roles[role], s = staffOf(D, id), shift = !byShift || (role === 'si' && !now) ? 'All shifts' : role !== s.team ? name : homeOf(s);
      const m = sh.people[id], p = (per[`${id}|${role}|${shift}${!now && role === 'packer' && noUse(D, m) ? '|?' : ''}`] ??= { id, s, role, shift, sum: 0, n: 0, def: 0, breach: false, parts: {}, work: work0() }), w = p.work, d = m.a === 'H' ? 0.5 : 1; w.days += d; w.n++; w.share += d * (role === 'packer' ? split ?? 1 : role === 'putaway' && s.team === 'packer' && both ? 1 - (split ?? 0.5) : 1);
      if (role === 'packer') pack0(w, m, st, name, d); else if (role === 'putaway') { w.units += num(m.units); w.bin += num(m.binErrors); w.late += num(m.latePct); if (has(m.binErrors)) w.binN++; if (has(m.latePct)) w.lateN++; if (x.parts.length === 1) { w.z++; p.qty = (p.qty || 0) + 1; } }
      else { if (tt.late != null) { w.orders += tt.orders || 0; w.late += tt.late; } else { const x = dayOf(D, st, D.days.find(d => d.storeId === st.id && d.date === date)), o = (x && x.orders) || 100; if (x && x.ontime != null) { w.orders += o; w.late += (o * (100 - x.ontime)) / 100; } } if (tt.defects != null) { w.items += tt.items || 0; w.defects += tt.defects; } if (tt.mismatch != null) { w.stock += num(sh.stockWrong); w.counted += num(sh.stockCounted); } if (tt.ipp != null) { w.ipN += tt.ipp * tt.hrs; w.ipD += tt.hrs; } if (tt.packers) { w.z++; if (tt.defPct != null) { w.def += tt.defPct; w.dn++; } } }
      if (x.nums) for (const k in x.nums) if (x.nums[k] != null) { const q = ((w.si ??= {})[k] ??= [0, 0]); q[0] += x.nums[k]; q[1]++; }
      p.sum += x.raw; p.over = (p.over || 0) + (x.over || 0); p.n++; p.def += x.defRate; if (sc[id].breach) p.breach = true;
      for (const y of x.parts) { const q = (p.parts[y.k] ??= { val: 0, max: 0, ...(now ? { hit: 0, n: 0 } : {}) }); q.val += y.val; q.max += y.max; if (now) { q.n++; if (y.val >= y.max) q.hit++; } }
    }
    // Before that, a shift below the least Shift % is not scored. The person still shows in the list, with the reason.
    if (!now) for (const [id, m] of people(sh)) { const s = staffOf(D, id); if (!s || s.team !== 'packer' || !worked(m) || !lowUse(D, m) || noUse(D, m)) continue; const shift = byShift ? homeOf(s) : 'All shifts', p = (per[`${id}|packer|${shift}`] ??= { id, s, role: 'packer', shift, sum: 0, n: 0, def: 0, breach: false, parts: {}, work: work0() }); p.low = (p.low || 0) + 1; pack0((p.lw ??= work0()), m, st, name, m.a === 'H' ? 0.5 : 1); if (m.breach) p.breach = true; }
  }
  // Shifts whose Shift % is not there yet do not count for the prize. Someone who has only such shifts still shows, with the points so far.
  for (const k of Object.keys(per).filter(x => x.endsWith('|?'))) { const u = per[k], k0 = k.slice(0, -2), p = per[k0]; delete per[k]; if (p && p.n) p.no = u.n; else per[k0] = { ...u, n: 0, no: u.n, low: p && p.low, lw: p && p.lw, breach: u.breach || !!(p && p.breach) }; }
  for (const d of daysFor(D, storeId, from, to)) for (const id in d.att || {}) if (d.att[id].breach) for (const p of Object.values(per)) if (p.id === id) p.breach = true;
  // While the week is running, amounts are set against the days already finished, so the list shows who is on the way to the target.
  const past = today && today <= to ? clamp(diffDays(from, today), 0, 6) / 7 : 1, gone = clamp(diffDays(from, today && today < to ? today : to) + 1, 0, 7), need = Math.max(1, Math.ceil(num(cfg.weekShifts) * (gone / 7)));
  const groups = {};
  for (const p of Object.values(per)) {
    const g = (groups[`${p.s.storeId}|${p.shift}|${p.role}`] ??= { storeId: p.s.storeId, shift: p.shift, team: p.role, rows: [] }), seen = p.n || p.no || 0, avg = now ? Math.min(100, Math.round((seen ? p.sum / seen : 0) * 10) / 10) : seen ? p.sum / seen : 0, byPoints = now && p.role === 'packer' && Object.keys(p.parts).some(k => Object.values(HIT).includes(k)), s2 = n => `${n} shift${n > 1 ? 's' : ''}`;
    const goal = goalRows(D, storeOf(D, p.s.storeId), p, from), wk = (goalFor(D, storeOf(D, p.s.storeId), p.shift, p.role, from) || {}).by !== 'shift', miss = !byPoints && (goal || []).find(x => !x[3] && !(past < 1 && x[4] === 'sum' && wk && x[1] >= x[2] * past));
    const why = p.breach ? 'Safety breach or false scan' : p.shift === 'Any shift' ? 'No shift in the roster yet' : p.n < need && p.no ? `${p.n + p.no < need ? `Needs ${need - p.n - p.no} more shift${need - p.n - p.no > 1 ? 's' : ''}. ` : ''}Shift % not added for ${s2(p.no)}` : p.n < need ? (p.low ? `Shift % was under ${num(cfg.minUtil)} in ${p.low} shift${p.low > 1 ? 's' : ''}` : `Needs ${need - p.n} more shift${need - p.n > 1 ? 's' : ''}`) : p.role === 'putaway' && noMin(D, storeOf(D, p.s.storeId), p.shift, from) ? 'No minimum quantity set yet' : miss ? goalWhy(miss) : avg < cfg.minScore && !(p.role === 'putaway' && p.qty === p.n) ? `Needs ${cfg.minScore} points` : '';   // a list by quantity alone has its own minimum target, in units
    g.rows.push({ id: p.id, name: p.s.name, own: p.s.team === p.role, avg, shifts: seen, def: seen ? p.def / seen : 0, ...(p.low ? { low: p.low } : {}), ...(p.no ? { no: p.no } : {}), breach: p.breach, work: p.work, nums: rowNums(seen ? p.work : p.lw || p.work, p.role), why, goal, ...(now ? { over: seen ? Math.round((p.over / seen) * 10) / 10 : 0, home: homeShift(D, p.s, from, to) } : {}), ...(byPoints ? { byPoints: 1 } : {}), miss: !p.breach && p.n >= need && !!miss, parts: now ? Object.fromEntries(Object.entries(p.parts).map(([k, x]) => [k, { ...x, val: Math.min(x.val, x.max) }])) : p.parts, amount: 0, wins: false });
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
   days['store_date'].att = {person: {a: how the day counts, p: muster payable, z: muster status, h: hours worked in Thor, w: hours between the punches, fix: a mark set by hand, note, ot: overtime hours, breach: a safety breach or false scan}}
   The payable column decides for everyone: 1 is a full day, 0.5 is half a day. At 0 the status says why: a weekly off is paid, leave follows the paid leaves of the month, anything else is not paid.
   The hours are only shown. A day that was saved before the payable was kept, or a file without that column, follows the status. */
const ZM = [['O', /^(wo|w o|week(ly)? ?off|off|wfo)$/], ['L', /^(l|cl|sl|pl|el|al|(paid |casual |sick |earned )?leave)$/], ['H', /^(hd|h|half( ?day)?|p\/?2)$/], ['P', /^(p|pr|present|full( ?day)?)$/], ['A', /^(a|ab|abs|absent|f|lop|lwp|no ?show)$/], ['', /^(pending|na|n a|not marked|-|)$/]];
export const zeptoMark = z => { const w = String(z ?? '').trim().toLowerCase().replace(/[._]+/g, ' '), m = ZM.find(([, re]) => re.test(w)); return m ? m[0] : null; };
export function dayMark({ z, pay }) {
  const m = zeptoMark(z), n = num(pay); if (!has(pay)) return m || '';
  if (m === 'L' && (n <= 0 || n >= 1)) return 'L'; if (n >= 1) return 'P'; if (m === 'O') return 'O';
  return n > 0 ? 'H' : m === '' ? '' : 'A';   // pending stays open
}
// What the report itself says about a day. '-' is a day between two of their own that is not in the report.
const repMark = x => (x.z === '-' ? 'A' : dayMark({ z: x.z, pay: x.p }) || x.a || '');
/* Why a day should be looked at: the payable is not what the status says, a status nobody knows, leave that is not paid, or a day that was not in the report. A mark set by hand is settled. */
export function attCheck(x) {
  if (!x || x.fix || !x.a) return ''; const m = zeptoMark(x.z), n = { P: 1, H: 0.5, A: 0 }[m];
  if (x.z === '-') return 'gone'; if (x.a === 'L') return ''; if (x.a === 'U') return 'leave'; if (m === null) return x.z ? 'new' : '';
  if (has(x.p) && n !== undefined && num(x.p) !== n) return num(x.p) < n ? 'less' : 'more'; return /^f$/i.test(x.z || '') && x.a === 'A' ? 'fail' : '';
}

/* ---------- paid leave ----------
   Everyone gets cfg.leaveMonth paid leaves in each salary month, from the month the store's salary counts from, or the month they joined. One that is not used is kept for the months after.
   A day of leave is paid while there is one left, the earliest day first. After that it is U, leave without pay.
   An owner can still decide about a day: Paid leave by hand, or a request approved with pay (paid: true) or without (false). 'rule' leaves it to the paid leaves of the month.
   Leave that an owner paid uses them up first, but never those of a later month. A month that is closed counts what was paid in it.
   Only inside this part, V is a day of leave that is not settled yet. */
const said = (D, id, date) => { const q = onLeave(D, id, date); return !q ? '' : q.data.paid === false ? 'U' : q.data.paid === 'rule' ? 'V' : 'L'; };
const rawAtt = (D, d, id) => { const x = d && d.att && d.att[id]; if (!x) return ''; if (x.fix) return x.fix; const a = repMark(x); return a === 'A' || a === 'L' ? said(D, id, d.date) || (a === 'A' ? 'A' : num(x.p) >= 1 ? 'L' : 'V') : a; };
const rawRos = (D, id, date, a) => (a === 'L' || a === 'A' ? said(D, id, date) || (a === 'L' ? 'V' : 'A') : a);
const leaveEach = cfg => Math.max(0, num((cfg || {}).leaveMonth ?? DEFAULT_CFG.leaveMonth));
// A month that was closed, or settled in a final pay: the row that was kept, with the days that were paid. A final pay counts only for the months after it, so it can still be worked out again itself.
const shutRow = (D, id, m, over) => { const f = over && finalRow(D, id, m); if (f && f.at) return f; for (const k in D.closed || {}) if (k.endsWith(`_${m}`)) { const r = ((D.closed[k] || {}).rows || []).find(r => r.id === id); if (r && r.at) return r; } return null; };
/* The paid leaves of one person in one salary month: {had: what was left from before and this month's own, used, left, days: the days of leave that they pay}. */
export function leaveIn(D, s, m) {
  const st = storeOf(D, s.storeId) || {}, base = st.payFrom || st.since || '', begin = base && s.joined > base ? s.joined : base, first = begin ? payMonth(D.cfg, begin) : m, each = leaveEach(D.cfg); let had = 0, used = 0, left = 0, days = new Set();
  for (let k = first < m ? first : m; k <= m; k = addMonths(k, 1)) {
    const shut = shutRow(D, s.id, k, k < m), sp = paySpan(D.cfg, k); had = left + each;
    if (shut && k < m) { used = num(shut.at.L); left = Math.max(0, had - used); continue; }
    const x = rawDays(D, s.id, [sp.from, s.joined || '', st.payFrom || ''].sort()[2], sp.to).days, of = a => Object.keys(x).filter(d => x[d] === a).sort(), own = of('L').length;
    days = new Set(of('V').slice(0, Math.max(0, Math.floor((shut ? num(shut.at.L) : had) - own + 1e-9)))); used = own + days.size; left = Math.max(0, had - used);
  }
  return { had, used, left, days };
}
const settle = (D, id, date, a) => { if (a !== 'V') return a; const s = staffOf(D, id); return s && leaveIn(D, s, payMonth(D.cfg, date)).days.has(date) ? 'L' : 'U'; };
// Unused leave is counted from the first month that is not closed, so the days from here on are needed. Empty when every month before this one is closed.
export function leaveFrom(D, today) {
  const now = payMonth(D.cfg, today); let out = '';
  for (const st of D.stores) { const a = st.payFrom || st.since; if (!a || st.active === false) continue; for (let k = payMonth(D.cfg, a); k < now; k = addMonths(k, 1)) if (!((D.closed || {})[`${st.id}_${k}`] || {}).rows) { const f = paySpan(D.cfg, k).from; if (!out || f < out) out = f; break; } }
  return out;
}
// The mark that counts for one person on one day of the report.
export const attMark = (D, d, id) => (d ? settle(D, id, d.date, rawAtt(D, d, id)) : '');

/* ---------- salary ---------- */
export function attendance(D, staffId, from, to) {
  const { V, ...c } = rawDays(D, staffId, from, to), book = {}, s = V ? staffOf(D, staffId) : null;
  if (V) for (const d in c.days) if (c.days[d] === 'V') { const m = payMonth(D.cfg, d), a = s && (book[m] ??= leaveIn(D, s, m)).days.has(d) ? 'L' : 'U'; c.days[d] = a; c[a]++; }
  c.A += c.U; return c;   // for salary, leave that is not paid is a day away like any other
}
// The days as the report, the roster and the shift reports have them, before leave is settled.
function rawDays(D, staffId, from, to) {
  const c = { P: 0, H: 0, A: 0, L: 0, O: 0, U: 0, V: 0, ot: 0, marked: 0, days: {} }, ros = rosMarks(D, staffId, from, to);
  for (const d of daysFor(D, null, from, to)) {
    const q = d.support && d.support[staffId]; if (q && q.a) { c.days[d.date] = q.a; c.ot += num(q.ot); if (c[q.a] !== undefined) c[q.a]++; c.marked++; continue; }
    const z = rawAtt(D, d, staffId), w = ros[d.date];
    const ot = ((d.att || {})[staffId] || {}).ot, more = has(ot); if (more) c.ot += num(ot);   // typed in Attendance. Before, it was in the report of the shift
    if (z) { c.days[d.date] = z; c[z]++; c.marked++; for (const sh of Object.values(d.shifts || {})) { const m = sh && sh.people && sh.people[staffId]; if (m && m.a && !more) c.ot += num(m.ot); } continue; }
    if (w && rosWins(d, staffId, w)) continue;   // counted below
    for (const sh of Object.values(d.shifts || {})) {
    const m = sh && sh.people && sh.people[staffId];
    if (!m || !m.a) continue; const a = ((m.a === 'A' || m.a === 'L') && said(D, staffId, d.date)) || m.a;
    if (c.days[d.date] === undefined || worked(m)) c.days[d.date] = a;
    if (!more) c.ot += num(m.ot);
    if (c[a] !== undefined) c[a]++;
    c.marked++;
    }
  }
  for (const d in ros) if (c.days[d] === undefined) { const a = rawRos(D, staffId, d, ros[d].a); c.days[d] = a; c[a]++; c.marked++; }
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
export const attOf = (cfg, r) => (r.mode === 'daily' || !num(r.amount) ? 0 : Math.min(num(r.amount), has(r.att) ? num(r.att) : num(cfg.attBonus)));
// Housekeeping and security have no attendance bonus unless one is typed for the person.
export const cfgOf = (D, s) => (isSupport(s) ? { ...D.cfg, attBonus: 0 } : D.cfg);
export const ratesOf = p => [...((p && p.hist) || []), rate(p || {}, (p && p.from) || '')].sort((a, b) => a.from.localeCompare(b.from));
export const rateOn = (p, date) => ratesOf(p).filter(r => r.from <= date).pop() || ratesOf(p)[0];
export function newPay(old, next, from) {
  const p = old || {}, out = { ...p, ...next };
  if (!RATE.some(k => String(rate(p)[k] ?? '') !== String(rate(out)[k] ?? ''))) return { ...out, from: p.from || '', hist: p.hist || [] };
  const hist = num(p.amount) && from ? ratesOf(p).filter(r => r.from < from) : [];
  return { ...out, from: hist.length ? from : '', hist };
}
export function payrollRow(D, s, month, asOf, inc, since, span = paySpan(D.cfg, month)) {
  const incentive = inc ? inc.sum : 0, incPaid = inc ? inc.paid : 0, cfg = cfgOf(D, s), last = span.to, dim = diffDays(span.from, last) + 1, first = [span.from, since || '', payFrom(D, s.storeId)].sort()[2];
  const end = [last, asOf || last, s.left || last].sort()[0], start = s.joined && s.joined > first ? s.joined : first;
  const p = cfg.cuts ? D.pay[s.id] || {} : { ...D.pay[s.id], pf: 0, esi: 0 }, at = attendance(D, s.id, start, end), days = end < start ? 0 : diffDays(start, end) + 1;
  // One part for each rate that applied during the month. Most months have just one.
  const parts = !days ? [] : ratesOf(p).map((r, i, a) => ({ r, from: r.from > start ? r.from : start, to: a[i + 1] && a[i + 1].from <= end ? addDays(a[i + 1].from, -1) : end })).filter(x => x.from <= x.to);
  const now = parts.length ? parts[parts.length - 1].r : rateOn(p, last), amt = num(now.amount), div = cfg.divisor === 'month' ? dim : num(cfg.divisor) || dim;
  // A whole month pays the whole salary, however many days it has. Part of a month pays by the day.
  const share = days >= dim ? 1 : Math.min(1, days / div), missed = at.A > 0;
  let base = 0, cut = 0, ot = 0, extra = 0, less = 0, att = 0, attLost = 0;
  for (const { r, from, to } of parts) {
    const x = parts.length > 1 ? attendance(D, s.id, from, to) : at, f = (share * (diffDays(from, to) + 1)) / days, a = num(r.amount); let hourly;
    if (r.mode === 'daily') { base += a * (x.P + x.H * 0.5 + x.L); hourly = a / 8; }
    else { const bonus = attOf(cfg, r), b = a - bonus, c = Math.min((b / div) * (x.A + x.H * 0.5), b * f); cut += c; base += b * f - c; if (missed) attLost += bonus * f; else att += bonus * f; hourly = a / 26 / 8; }
    ot += x.ot * (num(r.ot) > 0 ? num(r.ot) : hourly * num(cfg.otTimes));
    extra += num(r.extra) * f; less += cfg.cuts ? num(r.less) * f : 0;
  }
  const once = D.advances.filter(a => a.staffId === s.id && a.month === month), of = k => sum(once.filter(a => (a.kind || 'advance') === k).map(a => a.amount));
  const advance = of('advance'), bonus = of('bonus'), fine = of(cfg.cuts ? 'cut' : '-'); extra = Math.round(extra); less = Math.round(less); att = Math.round(att);
  const gross = base + att + ot + incentive + extra + bonus;
  const pfWage = Math.min(base, num(cfg.pfCeiling));
  const pf = p.pf ? Math.round(pfWage * cfg.pfEmp / 100) : 0, pfEr = p.pf ? Math.round(pfWage * cfg.pfEr / 100) : 0;
  const esiOn = p.esi && (now.mode === 'daily' ? amt * 26 : amt) + num(now.extra) <= num(cfg.esiCeiling);
  const esi = esiOn ? Math.ceil(gross * cfg.esiEmp / 100 - 1e-9) : 0, esiEr = esiOn ? Math.ceil(gross * cfg.esiEr / 100 - 1e-9) : 0;
  const pt = cfg.ptOn && cfg.cuts && gross >= num(cfg.ptFrom) ? num(month.endsWith('-02') ? cfg.ptFeb : cfg.ptAmt) : 0;
  return {
    id: s.id, name: s.name, team: s.team, shift: s.shift || '', mode: now.mode || 'monthly', rate: amt, at: { P: at.P, H: at.H, A: at.A, L: at.L, O: at.O, U: at.U, ot: at.ot }, unmarked: Math.max(0, days - Object.keys(at.days).length),
    base: Math.round(base), cut: Math.round(cut), att, attLost: Math.round(attLost), bon: attOf(cfg, now), day: now.mode === 'daily' ? amt : Math.round(((amt - attOf(cfg, now)) / div) * 100) / 100, ot: Math.round(ot), incentive, incPaid, ...(inc && inc.list.length ? { weeks: inc.list } : {}), extra, extraName: now.extraName || '', bonus, less, lessName: now.lessName || '', fine, notes: once.filter(a => a.kind && a.kind !== 'advance' && a.note).map(a => a.note).join(', '), gross: Math.round(gross), pf, esi, pt, advance,
    ...(parts.length > 1 ? { rates: parts.map(x => [x.from, num(x.r.amount), x.r.mode]) } : {}),
    net: Math.round(gross) - pf - esi - pt - advance - less - fine - incPaid, cost: Math.round(gross) + pfEr + esiEr - less - fine, er: pfEr + esiEr, noPay: !amt,
  };
}
// The lines of a payslip: [what, rupees]. Used on screen, in the PDF and in the copied text.
export function slipLines(r) {
  const daily = r.mode === 'daily', bonus = num(r.att) + num(r.attLost), L = [[daily ? `Pay at ₹${fmt(r.rate)} a day` : `Base salary${r.day ? `, ₹${fmt(r.day)} a day` : ''}`, r.base + (r.cut || 0)]], add = (n, v) => { if (num(v)) L.push([n, v]); };
  if (r.rates) L[0][0] = `Pay, changed to ₹${fmt(r.rate)} from ${nice(r.rates[r.rates.length - 1][0])}`;
  add('Attendance bonus', bonus); add('Attendance bonus not earned, absent this month', -r.attLost);
  const gone = num(r.at.A) + num(r.at.H) / 2; add(`${num(r.at.U) ? (num(r.at.U) === gone ? 'Leave, not paid,' : 'Absent or on leave, not paid,') : 'Absent'} ${gone} day${gone === 1 || gone === 0.5 ? '' : 's'}`, -r.cut); add(`Overtime, ${r.at.ot} hours`, r.ot); add(r.weeks && r.weeks.length > 1 ? `Incentive, ${r.weeks.length} weeks` : 'Incentive', r.incentive); add('Incentive already paid', -r.incPaid); add(r.extraName || 'Fixed extra', r.extra); add('Bonus', r.bonus);
  add('PF', -r.pf); add('ESI', -r.esi); add('Professional tax', -r.pt); add('Advance taken back', -r.advance); add(r.lessName || 'Fixed cut', -r.less); add('Other cut', -r.fine);
  add('Already paid', -r.part); add(num(r.notice) < 0 ? `Notice not served, ${r.noticeDays} days` : `Pay for notice not given, ${r.noticeDays} days`, r.notice);
  return L;
}
/* Who is in a salary list at all: nobody before the day the store's salary counts from. And someone who has left without a single mark,
   in a store that has attendance for those days, never worked in them: often the same person added twice. */
export const counts = (D, s, from, to) => payFrom(D, s.storeId) <= to && (s.active !== false || !!s.joined || attendance(D, s.id, from, to).marked > 0 || !D.days.some(d => d.storeId === s.storeId && d.att && d.date >= from && d.date <= to));
// `span` is given only to share costs out over other days than the salary month. Then a final pay that was fixed for the salary month is not used.
export function payroll(D, storeId, month, asOf, since, span) {
  const own = !span, { from, to } = (span ||= paySpan(D.cfg, month)), inc = incentives(D, storeId, month, asOf, span);
  const rows = D.staff.filter(s => s.storeId === storeId && counts(D, s, from, to) && (!s.joined || s.joined <= to) && (!s.left || s.left >= from) && (s.active !== false || s.left))
    .map(s => (own && finalRow(D, s.id, month)) || payrollRow(D, s, month, asOf, inc[s.id], since, span))
    .sort((a, b) => TEAMS.indexOf(a.team) - TEAMS.indexOf(b.team) || a.name.localeCompare(b.name));
  const T = k => sum(rows.map(r => r[k]));
  return { rows, base: T('base'), cut: T('cut'), att: T('att'), attLost: T('attLost'), extra: T('extra'), bonus: T('bonus'), less: T('less'), fine: T('fine'), ot: T('ot'), incentive: T('incentive'), incPaid: T('incPaid'), gross: T('gross'), net: T('net'), cost: T('cost'), pf: T('pf'), esi: T('esi'), pt: T('pt'), er: T('er'), advance: T('advance'), notice: T('notice') };
}

/* ---------- salary that was really paid ----------
   D.wages['store_month'] = {storeId, month, p: {person: [{a: amount, d: date, how, ref, note, at}]}}
   A month can be paid in parts. It counts as paid when the parts reach the amount to pay. */
export const HOW = { bank: 'Bank transfer', upi: 'UPI', cash: 'Cash', cheque: 'Cheque' };
export const paidList = (D, storeId, month, id) => ((((D.wages || {})[`${storeId}_${month}`] || {}).p || {})[id] || []);
export function payState(D, storeId, month, r) {
  const L = paidList(D, storeId, month, r.id), old = (((D.closed || {})[`${storeId}_${month}`] || {}).paid || {})[r.id], given = sum(L.map(x => x.a)), last = L.length ? L.reduce((a, b) => (b.d >= a.d ? b : a)) : null;
  if (old && !r.final) return { list: L, sum: r.net, left: 0, done: true, at: old };
  if (r.final) return { list: L, sum: r.final > 1 ? r.net : 0, left: r.final > 1 ? 0 : r.net, done: r.final > 1, at: r.final > 1 ? r.final : null, final: true };
  if (!L.length) return { list: L, sum: 0, left: Math.max(0, r.net), done: r.net <= 0, at: null };
  const left = r.net - given; return { list: L, sum: given, left: Math.max(0, left), over: Math.max(0, -left), done: left <= 0, at: toDate(last.d).getTime() + 432e5, last };
}
export const monthPaid = (D, storeId, month, rows) => { const S = rows.map(r => payState(D, storeId, month, r)); return { sum: sum(S.map(x => x.sum)), left: sum(S.map(x => x.left)), waiting: S.filter(x => !x.done).length, done: S.filter(x => x.done).length, n: rows.length }; };

/* ---------- leaving: notice period and final pay ----------
   staff.exit = {how, on, need, last, reason, waived} while leaving, plus {served, short, at} once the person has left.
   how: resign (they resigned), store (the store ended the job), gone (stopped coming).
   A notice day counts when the person was not absent. Weekly offs and approved leave count. */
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
export const EXIT_SAY = { notice: 'On notice', over: 'Notice served', full: 'Left, full notice', short: 'Left, notice short', store: 'Store ended the job', gone: 'Stopped coming', left: 'Left' };
// Wages must be paid within 2 working days after the last day.
export const payBy = last => { let d = last, n = 0; while (n < 2) { d = addDays(d, 1); if (toDate(d).getDay() !== 0) n++; } return d; };
/* The final pay: salary up to the last day, last month's salary if it is not paid yet, and the notice days.
   The days worked are always paid. For notice not served, one day's pay is cut for each day, but all cuts together
   never pass half of the month's pay, which is the limit in the Code on Wages. What is left over is shown as owed by the person. */
export function finalPay(D, s, last, { cut = null, before = true, lieu = null } = {}) {
  const m = payMonth(D.cfg, last), pm = addMonths(m, -1), was = paySpan(D.cfg, pm), who = { ...s, left: last }, rows = {};
  for (const mm of [pm, m]) {
    const c = D.closed[`${s.storeId}_${mm}`], r = c && c.rows && c.rows.find(y => y.id === s.id);
    if (mm === pm && (!before || payFrom(D, s.storeId) > was.to)) continue; if (r) { const y = payState(D, s.storeId, mm, r); if (!y.done) rows[mm] = y.sum ? { ...r, part: y.sum, net: r.net - y.sum } : { ...r }; continue; } if (mm === pm && ((c && c.rows) || (s.joined && s.joined > was.to) || !attendance(D, s.id, was.from, was.to).marked)) continue;
    rows[mm] = payrollRow(D, who, mm, mm === m ? last : null, incentives(D, s.storeId, mm, last)[s.id]);
  }
  const x = exitOf(D, { ...s, active: true, exit: { ...(s.exit || {}), last } }, last), row = rows[m], day = row ? num(row.day) : 0, short = x ? x.short : 0, full = Math.round(short * day), ours = !!x && x.how === 'store';
  const other = row ? num(row.pf) + num(row.esi) + num(row.pt) + num(row.advance) + num(row.less) + num(row.fine) : 0, most = row && !ours ? Math.max(0, Math.min(full, Math.floor(num(row.gross) / 2) - other, num(row.net))) : 0;
  const off = ours ? 0 : Math.max(0, Math.min(most, cut == null ? most : num(cut))), plus = ours && lieu !== false ? full : 0, notice = plus - off;
  if (row && notice) rows[m] = { ...row, notice, noticeDays: short, net: row.net + notice, cost: row.cost + notice };
  return { month: m, last, rows, day, short, full, most, off, plus, owed: ours ? 0 : full - off, served: x ? x.served : 0, need: x ? x.need : 0, absent: x ? x.absent : 0, net: sum(Object.values(rows).map(r => r.net)), by: payBy(last) };
}
// A month that was already settled in someone's final pay keeps those numbers.
const finalRow = (D, id, month) => { const f = (D.final || {})[id], r = f && f.rows && f.rows[month]; return r ? { ...r, final: f.paid || 1 } : null; };

/* ---------- housekeeping and security ---------- */
export const supportOf = (D, storeId, all) => D.staff.filter(s => s.storeId === storeId && isSupport(s) && (all || s.active !== false)).sort((a, b) => TEAMS.indexOf(a.team) - TEAMS.indexOf(b.team) || a.name.localeCompare(b.name));
export const supportMark = (D, s, date) => { const d = D.days.find(d => d.storeId === s.storeId && d.date === date), m = d && d.support && d.support[s.id], z = !(m && m.a) && attMark(D, d, s.id); return m && m.a ? m : z ? { a: z === 'U' ? 'A' : z, zepto: 1 } : null; };
export const issuesOf = (D, staffId, from, to) => (D.tickets || []).filter(t => t.staffId === staffId && t.kind === 'issue' && (!from || iso(new Date(t.ts)) >= from) && (!to || iso(new Date(t.ts)) <= to));
export function supportRows(D, storeId, month, today) {
  const { from, to } = paySpan(D.cfg, month), asOf = month === payMonth(D.cfg, today) ? today : null;
  return supportOf(D, storeId, true).filter(s => counts(D, s, from, to) && (!s.joined || s.joined <= to) && (s.active !== false || (s.left && s.left >= from))).map(s => ({ ...(finalRow(D, s.id, month) || payrollRow(D, s, month, asOf, null)), s, issues: issuesOf(D, s.id, from, to) }));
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
export function profit(D, storeId, month, today) {
  const st = storeOf(D, storeId), dim = daysIn(month), { from, to } = monthRange(month);
  const list = eachShift(D, storeId, from, to).filter(x => x.sh.done);
  // Orders, sales and losses come from the store report of each day. The month so far ends on the last day that has them, so income and salary cover the same days.
  const SD = storeDays(D, storeId, from, to), known = SD.filter(x => x.orders != null || x.sales != null);
  const lastDay = known.length ? known[known.length - 1].date : list.length ? list[list.length - 1].date : null;
  const current = month === monthOf(today);
  const asOf = current ? lastDay || today : to;
  // A store that starts part way through a month is counted from its first day here, not from the 1st.
  const begin = st.since && st.since > from && st.since <= to ? st.since : from;
  const frac = current && !lastDay ? 0 : clamp((diffDays(begin, asOf) + 1) / dim, 0, 1);
  let orders = 0, sales = 0, loss = 0, penalty = 0, cancelled = 0;
  for (const x of SD) { orders += num(x.orders); sales += num(x.sales); penalty += num(x.penalty); cancelled += num(x.cancelled); }
  loss = lossSum(SD);
  const m = D.money[storeId] || {};
  const vary = num(m.perOrder) * orders + (num(m.pct) / 100) * sales;
  const plain = vary + num(m.fixed) * frac, floor = num(m.minimum) * frac;
  // Zepto's own bill, once it is uploaded, is the real income. Stock loss and penalties are already taken off in it.
  const bill = billOf(D, storeId, month), // Paid by the order, but there is no store report with the orders yet: without Zepto's bill the income is not known, so no profit or loss is claimed.
    blind = list.length > 0 && !orders && !sales && !num(m.fixed) && !num(m.minimum), terms = !blind && (num(m.perOrder) > 0 || num(m.pct) > 0 || num(m.fixed) > 0 || num(m.minimum) > 0), was = bill || terms ? null : lastBill(D, storeId, month);
  const income = bill ? num(bill.net) : was ? num(was.net) * frac : Math.max(plain, floor), tax = bill ? billGst(D, storeId, bill.net) : null;
  // While the month runs, salaries are counted for the days of this month so far. When it is over, or Zepto's bill is in, it is the salary list of the same month.
  const fixedList = D.closed[`${storeId}_${month}`], open = current && !bill, pay = !open && fixedList && fixedList.rows ? { ...fixedList.totals, rows: fixedList.rows } : open ? payroll(D, storeId, month, asOf, begin, { from, to }) : payroll(D, storeId, month, month >= payMonth(D.cfg, today) ? today : null, begin > from && !bill ? begin : undefined), hand = bill && has(bill.hand) ? num(bill.hand) : null;   // hand: salaries paid outside the app, typed by the owner
  const salary = hand ?? pay.cost;                                       // weekly incentives are added when each week ends
  const fixed = (m.costs || []).filter(c => num(c.amount)).map(c => ({ name: c.name, amount: num(c.amount) * frac, full: num(c.amount) }));
  const extra = D.costs.filter(c => c.storeId === storeId && c.date >= begin && monthOf(c.date) === month).map(c => ({ name: c.name, amount: num(c.amount), date: c.date, id: c.id }));
  const share = has(m.lossShare) ? num(m.lossShare) / 100 : 1;
  const lossPaid = bill || was ? 0 : loss * share; if (bill || was) penalty = 0;
  const costs = salary + sum(fixed.map(c => c.amount)) + sum(extra.map(c => c.amount)) + lossPaid + penalty;
  const result = income - costs, days = known.length || new Set(list.map(x => x.date)).size;
  if (bill && num(bill.orders)) orders = num(bill.orders);
  const perOrderIn = bill || was ? (orders ? income / orders : 0) : orders ? vary / orders : num(m.perOrder), perOrderLoss = orders ? (lossPaid + penalty) / orders : 0;
  const steady = (frac ? salary / frac : 0) + sum(fixed.map(c => c.full)) + sum(extra.map(c => c.amount)) - (bill || was ? 0 : num(m.fixed));
  const each = perOrderIn - perOrderLoss;
  return {
    st, month, current, asOf, frac, days, orders, sales, income, atFloor: floor > plain && floor > 0, salary, pay, fixed, extra, loss: lossPaid, penalty, cancelled, costs, profit: result,
    projected: frac && frac < 1 && !bill ? result / frac : result, begin, ready: terms || !!bill || !!was, bill, was, tax, cash: bill ? cashOf(D, storeId, month, pay, tax, bill, sum(fixed.map(c => c.amount)) + sum(extra.map(c => c.amount))) : null,
    perDay: bill && num(bill.opd) ? num(bill.opd) : days ? orders / days : 0, breakEven: !bill && !was && each > 0 ? Math.ceil(steady / each / dim) : null, perOrder: orders ? result / orders : null, perOrderIn,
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
  const list = scoreDays(D, storeId, from, today).filter(x => x.date >= POINTS_FROM || x.sh.done || people(x.sh).some(([, m]) => m.whole)), SD = storeDays(D, storeId, from, today), days = new Set([...SD, ...list].map(x => x.date)).size, upo = Object.fromEntries(SD.map(x => [x.date, x.upo]));
  if (!days) return { days: 0, rows: [], total: 0 };
  const pk = D.staff.filter(s => s.storeId === storeId && s.team === 'packer' && s.active !== false && num((D.pay[s.id] || {}).amount));
  const hourly = pk.length ? sum(pk.map(s => { const p = D.pay[s.id]; return p.mode === 'daily' ? num(p.amount) / 8 : num(p.amount) / 26 / 8; })) / pk.length : 0;
  const m = D.money[storeId] || {}, share = has(m.lossShare) ? num(m.lossShare) / 100 : 1;
  // Hours that packing took longer than it would at the target speed. The whole store's list has the orders of each packer: with the items in one order of that day, that is the time they packed.
  let extraHrs = 0, loss = 0, pen = 0, cancelled = 0, orders = 0, sales = 0, ot = 0; const byShift = {};
  for (const x of list) {
    const t = totals(D, st, x.name, x.sh);
    const W = people(x.sh).filter(([, q]) => q.whole && !has(q.util) && num(q.ipp) > 0); let e = 0;
    if (W.length) { if (g.ipp > 0 && upo[x.date]) for (const [, q] of W) e += Math.max(0, num(q.orders) * upo[x.date] * (1 / num(q.ipp) - 1 / g.ipp)); } else if (t.ipp != null && g.ipp > 0) e = Math.max(0, t.hrs - (t.ipp * t.hrs) / g.ipp);
    if (e) { extraHrs += e; byShift[x.name] = (byShift[x.name] || 0) + e; }
  }
  for (const s of D.staff) { const p = s.storeId === storeId && !isSupport(s) && D.pay[s.id], h = p && attendance(D, s.id, from, today).ot; if (h) ot += h * (has(p.ot) && num(p.ot) > 0 ? num(p.ot) : (p.mode === 'daily' ? num(p.amount) / 8 : num(p.amount) / 26 / 8) * num(D.cfg.otTimes)); }
  loss = lossSum(SD) * share; for (const x of SD) { pen += num(x.penalty); cancelled += num(x.cancelled); orders += num(x.orders); sales += num(x.sales); }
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
    const recent = scoreDays(D, st.id, addDays(today, -21), today);
    const begun = st.since || (D.days.filter(d => d.storeId === st.id).map(d => d.date).sort()[0]);

    // The report of a day has the lists and the numbers of the whole store. It is asked for from 10 in the morning after, and only for what is not there.
    const SD = storeDays(D, st.id, addDays(today, -21), today), told = SD.filter(x => x.ontime != null).pop(), last = SD[SD.length - 1], near = x => x && diffDays(x.date, today) <= 3, see = (x, part) => ({ label: 'See the day', go: 'report', storeId: st.id, date: x.date, shift: STORE, part });
    if (R.report.on && begun) for (let i = 1; i <= 2; i++) {
      const date = addDays(today, -i), L = dayLeft(D, st, date), sev = i > 1 ? 3 : 2; if (date < begun || (now - toDate(today)) / 36e5 < 10 || !L.length) continue; const lists = L.includes('pack') && (L.includes('put') || !needsPut(D, st)), none = lists && L.includes('nums'), on = (title, why, part, k, ask) => add({ key: `day-${st.id}-${date}${k}`, rule: 'report', sev, storeId: st.id, title, why: `${S}. ${why}`, act: { label: 'Add it', go: 'report', storeId: st.id, date, shift: STORE, part }, msg: `${S}: please send ${ask} for ${nice(date)}. It has not come yet.` });
      if (none) { on(`Report of ${nice(date)} is missing`, 'Both parts: the lists of the whole store, and the store metrics.', '1', '', 'the daily report, with the lists of the whole store and the store metrics'); continue; }
      if (lists) on(`Whole store lists of ${nice(date)} are missing`, 'Nobody gets points for this day until they are there.', '1', '-lists', 'the lists of the whole store');
      else if (L.includes('pack')) on(`Packer list of ${nice(date)} is missing`, 'The putaway list came. No packer gets points for this day until it is there.', '1', '-pack', 'the packer list of the whole store');
      else if (L.includes('put')) on(`Putaway list of ${nice(date)} is missing`, 'The packer list came. Nobody gets points for putaway on this day until it is there.', '1', '-put', 'the putaway list of the whole store');
      if (L.includes('nums')) on(`Store metrics of ${nice(date)} are missing`, `OPD, U2O, RTO, ${wantSales(D, st.id) ? 'sales, ' : ''}losses and on time of the whole day.`, 'm', '-nums', 'the store metrics');
    }
    if (R.ontime.on && near(told) && told.ontime < g.ontime) add({ key: `ontime-${st.id}-day-${told.date}`, rule: 'ontime', sev: told.ontime < g.ontime - 5 ? 3 : 2, storeId: st.id, title: told.late != null ? `${fmt(told.late)} late orders on ${nice(told.date)}` : `Only ${told.ontime.toFixed(1)}% of orders were on time`, why: `${S}, ${nice(told.date)}. ${told.ontime.toFixed(1)}% went out on time, target ${g.ontime}%.`, act: see(told, 'm'), msg: `${S}, ${nice(told.date)}: ${told.ontime.toFixed(1)}% of orders were on time, target ${g.ontime}%. Please tell me the reason and the plan for today.` });
    // Speed: below the store's target several days in a row.
    if (R.ipp.on) {
      const w = SD.filter(x => x.ipp != null), n = Math.max(1, num(R.ipp.v)), tail = w.slice(-n), L = w[w.length - 1];
      if (near(L) && tail.length === n && tail.every(x => x.ipp < g.ipp * 0.98)) {
        let run = 0; for (let i = w.length - 1; i >= 0 && w[i].ipp < g.ipp * 0.98; i--) run++;
        const slow = Object.entries((wholeOf(D, st, L.date) || {}).people || {}).filter(([id, m]) => num(m.ipp) > 0 && (staffOf(D, id) || {}).team === 'packer').map(([id, m]) => [staffOf(D, id).name, num(m.ipp)]).sort((a, b) => a[1] - b[1]).slice(0, 2);
        add({ key: `ipp-${st.id}-day-${L.date}`, rule: 'ipp', sev: L.ipp < g.ipp * 0.85 ? 3 : 2, storeId: st.id, title: 'Packing is slow', why: `${S}, ${nice(L.date)}. IPP ${Math.round(L.ipp)} against a target of ${g.ipp}${run > 1 ? `, ${run} days in a row` : ''}.${slow.length ? ` Slowest: ${slow.map(s => `${s[0]} ${Math.round(s[1])}`).join(', ')}.` : ''}`, act: see(L, slow.length ? '1' : 'm'), msg: `${S}: IPP was ${Math.round(L.ipp)} on ${nice(L.date)}, the target is ${g.ipp}. Please keep fast movers near the packing table and check who needs help today.` });
      }
    }
    // Defects: Total Defects of the store against its limit, and the packers' own Defect % if a list has it.
    if (R.defects.on) {
      const L = SD.filter(x => x.n.tdef != null && has(x.n.tdef)).pop(), v = L && num(L.n.tdef);
      if (near(L) && has(g.def) && v > num(g.def)) add({ key: `defects-${st.id}-day-${L.date}`, rule: 'defects', sev: v > num(g.def) * 1.5 ? 3 : 2, storeId: st.id, title: `Total Defects ${fmt1(v)}% on ${nice(L.date)}`, why: `${S}. Your limit is ${fmt1(num(g.def))}%.`, act: see(L, 'm'), msg: `${S}, ${nice(L.date)}: Total Defects were ${fmt1(v)}%, the limit is ${fmt1(num(g.def))}%. Please scan every item and check each bag before sealing.` });
      const P = near(last) ? Object.entries((wholeOf(D, st, last.date) || {}).people || {}).filter(([, m]) => num(m.defPct) > 0).map(([id, m]) => [(staffOf(D, id) || {}).name || '', num(m.defPct)]).sort((a, b) => b[1] - a[1]) : [], say = P.slice(0, 3).map(([n, x]) => `${n} ${fmt1(x)}%`).join(', ');
      if (P.length) add({ key: `defects-${st.id}-packers-${last.date}`, rule: 'defects', sev: P[0][1] >= 10 ? 3 : 2, storeId: st.id, title: P.length === 1 ? `${P[0][0]} had ${fmt1(P[0][1])}% defects` : `${P.length} packers had defects`, why: `${S}, ${nice(last.date)}.${P.length > 1 ? ` ${say}.` : ''}`, act: see(last, '1'), msg: `${S}, ${nice(last.date)}: defects ${say}. Please scan every item and check each bag before sealing.` });
    }
    // Short of staff: by Attendance and the roster, once most of the shift is marked.
    if (R.short.on) for (const date of [addDays(today, -1), addDays(today, -2)]) { const C0 = cameTo(D, st, date), L = names.map(x => [x.name, C0[x.name]]).filter(([, c]) => c.of >= 2 && c.of >= c.all * 0.7); if (date < begun || !L.length) continue; for (const [n, c] of L) { const p = (c.here / c.of) * 100; if (p < num(R.short.v)) add({ key: `short-${st.id}-${n}-${date}`, rule: 'short', sev: 2, storeId: st.id, title: `${n} was short of staff`, why: `${S}, ${nice(date)}. ${fmt1(c.here)} of ${c.of} came (${Math.round(p)}%).`, act: { label: 'See attendance', go: 'staff', tab: 'attend', storeId: st.id }, msg: `${S}, ${n} shift: only ${fmt1(c.here)} of ${c.of} came on ${nice(date)}. Please confirm who is coming next.` }); } break; }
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
      if (R.drop.on && RANKED.includes(s.team)) {
        const sc = recent.filter(x => x.sh.people && x.sh.people[s.id]).map(x => ({ d: x.date, v: (scoreShift(D, st, x.name, x.sh, x.date)[s.id] || {}).total })).filter(x => x.v != null);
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
      const last = addMonths(payMonth(D.cfg, today), -1), sp = paySpan(D.cfg, last);
      if (today <= addDays(payDate(D.cfg, last), 8) && D.days.some(d => d.storeId === st.id && d.date >= sp.from && d.date <= sp.to) && !D.closed[`${st.id}_${last}`]) add({ key: `salary-${st.id}-${last}`, rule: 'salary', sev: 2, storeId: st.id, title: `The ${longMonth(last)} salary is ready to check`, why: `${S}, ${nice(sp.from)} to ${nice(sp.to)}. Check it, then close the month. Pay by ${nice(payDate(D.cfg, last))}.`, act: { label: 'Open salary', go: 'money', tab: 'salary', storeId: st.id, month: last } });
    }
  }
  for (const st of D.stores.filter(s => s.active !== false)) {
    const ppl = D.staff.filter(s => s.storeId === st.id && s.active !== false), names = L => L.slice(0, 4).map(s => s.name).join(', ') + (L.length > 4 ? ` and ${L.length - 4} more` : '');
    // A salary month that is over, with days nobody was marked on: Zepto's attendance report fills them.
    if (R.attrep.on) { const last = addMonths(payMonth(D.cfg, today), -1), no = today <= addDays(payDate(D.cfg, last), 8) && !D.closed[`${st.id}_${last}`] ? daysMissing(D, st.id, paySpan(D.cfg, last)) : []; if (no.length) add({ key: `attrep-${st.id}-${last}-${no.length}`, rule: 'attrep', sev: 2, storeId: st.id, title: `Attendance is missing for ${no.length} ${no.length === 1 ? 'day' : 'days'}`, why: `${st.name}, ${spans(no).slice(0, 3).map(([a, b]) => (a === b ? nice(a) : `${nice(a)} to ${nice(b)}`)).join(', ')}. Days without a mark are paid in full. Upload Zepto’s attendance report before you pay the ${longMonth(last)} salary.`, act: { label: 'Upload the report', go: 'attup', storeId: st.id } }); }
    if (R.sent.on && !D.noMoney) { const L = toCheck(D, st, today), odd = L.filter(x => x.odd.length || !x.proof.length); if (L.length) add({ key: `sent-${st.id}-${L.map(x => x.sh.done).sort().pop()}`, rule: 'sent', sev: odd.length ? 3 : 2, storeId: st.id, title: `${L.length} shift ${L.length === 1 ? 'report' : 'reports'} to check`, why: `${st.name}. ${odd.length ? `${odd[0].name}, ${nice(odd[0].date)}: ${odd[0].odd[0] || 'no photo or file.'}` : `The latest is ${L[0].name}, ${nice(L[0].date)}, from ${L[0].sh.by.name}.`}`, act: { label: 'Check now', go: 'check', storeId: st.id } }); }
    if (R.nopay.on && !D.noMoney) { const L = ppl.filter(s => !num((D.pay[s.id] || {}).amount)); if (L.length) add({ key: `nopay-${st.id}-${L.map(s => s.id).join('').length}-${L.length}`, rule: 'nopay', sev: 3, storeId: st.id, title: `${L.length} ${L.length === 1 ? 'person has' : 'people have'} no salary set`, why: `${st.name}. ${names(L)}. Their pay shows as zero until you add it.`, act: { label: 'Set salaries', go: 'pays', storeId: st.id } }); }
    if (R.bank.on && !D.noMoney) for (const s of ppl) { const x = (D.ids || {})[s.id]; if (x && x.acct && x.checked === false) add({ key: `bank-${s.id}-${x.at}`, rule: 'bank', sev: 3, storeId: st.id, staffId: s.id, title: `Check ${s.name}’s bank details`, why: `${st.name}. ${x.byName || 'The store manager'} changed them${x.at ? ` on ${nice(iso(new Date(x.at)))}` : ''}. Confirm with ${s.name} before you pay.`, act: { label: 'Open person', go: 'person', staffId: s.id } }); }
    if (R.ids.on) { const L = ppl.filter(s => idsLeft((D.ids || {})[s.id]).length && diffDays(s.joined || iso(new Date(s.ts || now)), today) >= num(R.ids.v)); if (L.length) add({ key: `ids-${st.id}-${L.length}`, rule: 'ids', sev: 1, storeId: st.id, title: `${L.length} ${L.length === 1 ? 'person needs' : 'people need'} PAN or bank details`, why: `${st.name}. ${names(L)}.`, act: { label: 'Add details', go: 'details', storeId: st.id } }); }
  }
  if (R.winners.on && !D.noMoney) for (const st of D.stores.filter(s => s.active !== false)) {
    const from = addDays(weekStart(today), -7), { rows, fixed } = weekWins(D, st.id, from, today);
    if (rows.length && !fixed) add({ key: `win-${st.id}-${from}`, rule: 'winners', sev: 2, storeId: st.id, title: `${rows.length} winners last week, ₹${fmt(sum(rows.map(r => r.amount)))}`, why: `${st.name}. Check the names, then confirm them so everyone is told.`, act: { label: 'See winners', go: 'staff', tab: 'rank', kind: 'week', week: from, storeId: st.id } });
  }
  if (R.goals && R.goals.on && !D.noMoney && D.staff.length && !Object.keys(D.cfg.goals || {}).length && !D.stores.some(s => Object.keys(s.goals || {}).length)) { const st = D.stores.find(s => s.active !== false); if (st) add({ key: 'goals-none', rule: 'goals', sev: 2, storeId: st.id, title: 'Set the minimum targets for prizes', why: 'Until you do, nobody wins the putaway prize, and any packer with enough points and shifts can win. After that, only people who reach the target can.', act: { label: 'Set targets', go: 'goals', storeId: st.id } }); }
  // Zepto's putaway report has only the quantity, so without a minimum someone who put away very little can win when few people came.
  if (R.goals && R.goals.on && !D.noMoney) { const all = [D.cfg.goals || {}, ...D.stores.map(s => s.goals || {})], some = all.some(g => Object.keys(g).length), put = D.staff.some(s => s.active !== false && s.team === 'putaway') && !all.some(g => Object.entries(g).some(([k, v]) => /putaway$/.test(k) && v && !v.off && has(v.units))), G = D.cfg.goals || {}, old = ['packer', 'si'].filter(t => G[t] && !G[t].off && anyGoal(G[t], t) && !anyGoal(goalNow(G[t], t), t)), st = D.stores.find(s => s.active !== false), z = st && scoreDays(D, st.id, addDays(today, -14), today).some(x => people(x.sh).some(([, m]) => direct(m)));
    if (st && z && some && put) add({ key: 'goals-put', rule: 'goals', sev: 3, storeId: st.id, title: 'Set the minimum quantity for putaway', why: 'Nobody wins the putaway prize until you set it. After that, only people who reach it can win.', act: { label: 'Set it', go: 'goals', storeId: st.id } });
    if (st && z && old.length) add({ key: `goals-old-${old.join('')}`, rule: 'goals', sev: 3, storeId: st.id, title: `Change the minimum target of ${old.includes('packer') ? 'packers' : 'the incharges'}`, why: 'It asks for numbers that Zepto’s reports do not have, so it does not stop anyone now. Use IPP, orders and Defect % instead.', act: { label: 'Change it', go: 'goals', storeId: st.id } }); }
  const live = D.staff.filter(s => s.active !== false), sName = s => (storeOf(D, s.storeId) || {}).name || '';
  if (R.requests.on) for (const q of (D.replies || []).filter(q => q.kind === 'request' && !q.status)) { const s = staffOf(D, q.staffId); if (s) add({ key: `req-${q.id}`, rule: 'requests', sev: 3, storeId: s.storeId, staffId: s.id, title: `${s.name} asks for ${REQ[q.data.type] || 'help'}`, why: `${sName(s)}. ${reqLine(q)}`, act: { label: 'Answer', go: 'requests', storeId: s.storeId } }); }
  for (const s of live) {
    const L = (D.letters || {})[s.id], hit = replyFor(D, s.id, 'letter', L && L.id);
    if (R.letters.on && L && L.sentAt && !hit && (now - L.sentAt) / 864e5 >= num(R.letters.v)) add({ key: `letter-${L.id}`, rule: 'letters', sev: 2, storeId: s.storeId, staffId: s.id, title: `${s.name} has not accepted the offer letter`, why: `${sName(s)}. Sent on ${nice(iso(new Date(L.sentAt)))}.`, act: { label: 'Open letter', go: 'person', staffId: s.id }, msg: `Hi ${s.name}, your offer letter is waiting in the staff app. Please open More, then Offer letter, read it and accept it today.` });
    if (R.probation.on && s.joined && !s.confirmed && !isSupport(s) && !s.exit) { const end = addMonthsTo(s.joined, num(s.probation || 3)), d = diffDays(today, end); if (d <= num(R.probation.v) && d > -30) add({ key: `prob-${s.id}-${end}`, rule: 'probation', sev: d < 0 ? 3 : 2, storeId: s.storeId, staffId: s.id, title: d < 0 ? `${s.name}'s probation is over` : `${s.name}'s probation ends in ${d} days`, why: `${sName(s)}. The letter promises a written answer: confirm, or extend by up to 3 months.`, act: { label: 'Decide', go: 'person', staffId: s.id } }); }
    if (R.docs.on && L && s.joined && diffDays(s.joined, today) >= num(R.docs.v)) { const miss = DOCS.filter(d => d.must && !(s.docs || {})[d.id]); if (miss.length) add({ key: `docs-${s.id}-${miss.length}`, rule: 'docs', sev: 1, storeId: s.storeId, staffId: s.id, title: `${s.name} has papers to give`, why: `${sName(s)}. Missing: ${miss.map(d => d.name).join(', ')}.`, act: { label: 'Open papers', go: 'person', staffId: s.id }, msg: `Hi ${s.name}, please bring these to the store: ${miss.map(d => d.name).join(', ')}.` }); }
    if (R.awol.on) { const at = attendance(D, s.id, addDays(today, -14), today).days, ds = Object.keys(at).filter(d => at[d] !== 'O').sort(); let run = 0; for (let i = ds.length - 1; i >= 0 && at[ds[i]] === 'A'; i--) run++; if (run > num(D.cfg.absentDays)) add({ key: `awol-${s.id}-${ds[ds.length - 1]}`, rule: 'awol', sev: 3, storeId: s.storeId, staffId: s.id, title: `${s.name} is over the absence limit`, why: `${sName(s)}. ${run} days without leave. ${isSupport(s) ? 'The limit is' : 'Clause 8 of the letter allows'} ${D.cfg.absentDays}. Call them and hear the reason before you decide.`, act: { label: 'Open person', go: 'person', staffId: s.id } }); }
    if (R.leaving.on && s.exit) { const x = exitOf(D, s, today), first = s.name.split(' ')[0], base = { rule: 'leaving', storeId: s.storeId, staffId: s.id, act: { label: 'Open', go: 'leave', staffId: s.id } };
      if (x && x.last && x.last < today) add({ ...base, key: `exit-${s.id}-past-${x.last}`, sev: 3, title: `Mark ${s.name} as left`, why: `${sName(s)}. Their last day was ${nice(x.last)}. ${x.need ? `Notice served: ${x.served} of ${x.need} days.` : ''}` });
      else if (x && x.state === 'over') add({ ...base, key: `exit-${s.id}-over`, sev: 2, title: `${s.name} has served the full notice`, why: `${sName(s)}. All ${x.need} days are done. Set the last day and mark them as left.` });
      else if (x && x.state === 'notice' && x.togo <= num(R.leaving.v)) add({ ...base, key: `exit-${s.id}-near`, sev: 2, title: x.togo ? `${s.name} leaves in ${x.togo} ${x.togo === 1 ? 'day' : 'days'}` : `Today is ${s.name}’s last day`, why: `${sName(s)}. Take back the phone, keys and shirt, and find someone for ${first}’s place.` }); }
  }
  if (R.rulesok.on && D.policy && D.policy.at && (now - D.policy.at) / 864e5 >= num(R.rulesok.v)) { const no = live.filter(s => !isSupport(s) && (s.joined || '') <= today && !replyFor(D, s.id, 'rules', `v${D.policy.v}`)); if (no.length) add({ key: `rules-${D.policy.v}-${no.length}`, rule: 'rulesok', sev: 1, title: `${no.length} ${no.length === 1 ? 'person has' : 'people have'} not agreed to the store rules`, why: no.slice(0, 4).map(s => s.name).join(', ') + (no.length > 4 ? ` and ${no.length - 4} more.` : '.'), act: { label: 'Open rules', go: 'policy' } }); }
  if (R.finalpay.on && !D.noMoney) for (const s of D.staff.filter(s => s.active === false && s.left && s.exit && s.exit.how && diffDays(s.left, today) <= 120)) { const f = (D.final || {})[s.id]; if (f && f.paid) continue; const by = payBy(s.left), late = by < today; add({ key: `final-${s.id}-${f ? 'made' : 'none'}-${late ? 'late' : 'due'}`, rule: 'finalpay', sev: late ? 3 : 2, storeId: s.storeId, staffId: s.id, title: late ? `${s.name}’s final pay is late` : `Pay ${s.name}’s final salary by ${nice(by)}`, why: `${sName(s)}. The law gives 2 working days after the last day, ${nice(s.left)}.${f ? ` It is ₹${fmt(f.net)}.` : ''}`, act: { label: 'Open', go: 'leave', staffId: s.id } }); }
  if (R.help.on) { const L = (D.tickets || []).filter(t => t.status !== 'done' && storeOf(D, t.storeId)), wait = L.filter(t => t.kind === 'ask' && t.last && t.last.side === 's').sort((a, b) => a.last.ts - b.last.ts), old = L.filter(t => t.kind === 'issue' && (now - t.ts) / 864e5 >= 3);
    for (const t of wait.slice(0, 5)) { const h = (now - t.last.ts) / 36e5; add({ key: `help-${t.id}-${t.last.ts}`, rule: 'help', sev: h >= num(R.help.v) ? 3 : 2, storeId: t.storeId, staffId: t.staffId, title: `${t.name} is waiting for an answer`, why: `${storeOf(D, t.storeId).name}. “${String(t.last.text || 'Photo').slice(0, 90)}”`, act: { label: 'Answer', go: 'ticket', ticket: t.id } }); }
    if (old.length) add({ key: `issues-${old.length}-${old[0].id}`, rule: 'help', sev: 1, storeId: old[0].storeId, title: `${old.length} ${old.length === 1 ? 'issue is' : 'issues are'} open for more than 3 days`, why: old.slice(0, 2).map(t => t.text.slice(0, 60)).join('. ') + '.', act: { label: 'Open help desk', go: 'desk' } }); }
  // From Friday the roster of the next week should be there.
  if (R.roster.on) for (const st of D.stores.filter(s => s.active !== false)) { const w = weekStart(today), nx = addDays(w, 7), any = Object.keys(D.rosters || {}).some(k => k.startsWith(`${st.id}_`)), n = D.staff.filter(s => s.storeId === st.id && s.active !== false && !isSupport(s)).length; if (n < 2) continue; const add1 = (week, sev, title) => add({ key: `roster-${st.id}-${week}`, rule: 'roster', sev, storeId: st.id, title, why: `${st.name}, ${nice(week)} to ${nice(addDays(week, 6))}. ${(k => (k ? `${k} ${k === 1 ? 'person has' : 'people have'} no shift until it is there.` : 'Everyone keeps their usual shift until it is there.'))(D.staff.filter(s => s.storeId === st.id && s.active !== false && !isSupport(s) && !s.shift).length)}`, act: { label: 'Open roster', go: 'roster', storeId: st.id, week }, msg: `${st.name}: please upload the shift roster for ${nice(week)} to ${nice(addDays(week, 6))} in the app today.` });
    if (any && !rosterSet(D, st.id, w)) add1(w, 2, 'This week has no roster'); else if (!any) add1(w, 1, 'No roster yet'); if (any && diffDays(w, today) >= 4 && !rosterSet(D, st.id, nx)) add1(nx, 2, 'Next week has no roster yet'); }
  // The roster says absent, and the report says the same person packed or put away something. The report counts, and someone should ask.
  if (R.roster.on) for (const st of D.stores.filter(s => s.active !== false)) for (const d of daysFor(D, st.id, addDays(today, -7), today)) { const L = D.staff.filter(s => s.storeId === st.id && s.active !== false && (w => w && (w.a === 'A' || w.a === 'L') && !rawAtt(D, d, s.id) && !rosWins(d, s.id, w) && attendance(D, s.id, d.date, d.date).days[d.date] === 'P')(rosMarks(D, s.id, d.date, d.date)[d.date])); if (L.length) add({ key: `clash-${st.id}-${d.date}-${L.length}`, rule: 'roster', sev: 2, storeId: st.id, title: `Roster and shift report differ on ${nice(d.date)}`, why: `${st.name}. The roster says absent or on leave, the report shows work: ${L.slice(0, 4).map(s => s.name).join(', ')}${L.length > 4 ? ` and ${L.length - 4} more` : ''}. They count as present.`, act: { label: 'See the day', go: 'day', storeId: st.id, date: d.date } }); }
  // Once a store uploads attendance with its roster, yesterday should be in it too.
  if (R.roster.on) for (const st of D.stores.filter(s => s.active !== false)) { const y = addDays(today, -1), no = rosterMissing(D, st, y); if (no.length) add({ key: `marks-${st.id}-${y}`, rule: 'roster', sev: 2, storeId: st.id, title: `Attendance of yesterday is missing for ${no.length} ${no.length === 1 ? 'person' : 'people'}`, why: `${st.name}, ${nice(y)}. ${no.slice(0, 4).map(s => s.name).join(', ')}${no.length > 4 ? ` and ${no.length - 4} more` : ''}. Upload the newest roster.`, act: { label: 'Open roster', go: 'roster', storeId: st.id, week: weekStart(y) } }); }
  if (R.support.on) for (const st of D.stores.filter(s => s.active !== false)) { const y = addDays(today, -1), no = supportOf(D, st.id).filter(s => (s.joined || iso(new Date(s.ts || now))) <= y && !attendance(D, s.id, y, y).marked); if (no.length) add({ key: `support-${st.id}-${y}`, rule: 'support', sev: 1, storeId: st.id, title: 'Mark yesterday for housekeeping and security', why: `${st.name}. Not marked: ${no.slice(0, 4).map(s => s.name).join(', ')}${no.length > 4 ? ` and ${no.length - 4} more` : ''}.`, act: { label: 'Mark now', go: 'support', storeId: st.id, date: y } }); }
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
    if (R.minwage.on) { const L = D.staff.filter(s => s.storeId === st.id && s.active !== false && !s.agency).filter(s => { const p = rateOn((D.pay || {})[s.id] || {}, today), a = num(p.amount) * (p.mode === 'daily' ? 26 : 1); return a > 0 && a < num(R.minwage.v); }); if (L.length) add({ key: `minw-${st.id}-${num(R.minwage.v)}-${L.length}`, rule: 'minwage', sev: 2, storeId: st.id, title: `${L.length} ${L.length === 1 ? 'salary is' : 'salaries are'} below the minimum wage`, why: `${st.name}. Karnataka’s order of 22 May 2026 says ₹${fmt(R.minwage.v)} a month for unskilled work in Bengaluru shops. It is being argued in the High Court. Ask your CA what to pay now.`, act: { label: 'See salaries', go: 'pays', storeId: st.id } }); }
  }
  if (R.payday.on) { const last = addMonths(payMonth(D.cfg, today), -1), dd = diffDays(today, payDate(D.cfg, last)); if (dd <= 3 && dd >= -10) for (const st of D.stores.filter(s => s.active !== false)) { const c = D.closed[`${st.id}_${last}`]; if (!c || !c.rows) continue; const Z = monthPaid(D, st.id, last, c.rows), n = Z.waiting; if (n) add({ key: `payday-${st.id}-${last}-${dd < 0 ? 'late' : 'due'}`, rule: 'payday', sev: dd <= 1 ? 3 : 2, storeId: st.id, title: dd < 0 ? `Salary is late for ${n} ${n === 1 ? 'person' : 'people'}` : `Pay ${n} ${n === 1 ? 'person' : 'people'} by the ${ordinal(D.cfg.payDay)}`, why: `${st.name}. ₹${fmt(Z.left)} to pay. The letter promises salary on or before the ${ordinal(D.cfg.payDay)}.`, act: { label: 'Open salary', go: 'money', tab: 'salary', storeId: st.id, month: last } }); } }
  if (R.tasks.on) for (const t of D.tasks.filter(t => !t.done && t.due && t.due <= today)) add({ key: `task-${t.id}`, rule: 'tasks', sev: t.due < today ? 3 : 2, storeId: t.storeId, title: t.title, why: `${t.storeId && storeOf(D, t.storeId) ? storeOf(D, t.storeId).name + '. ' : ''}Task ${t.due < today ? 'was due ' + nice(t.due) : 'due today'}.`, act: { label: 'Open tasks', go: 'tasks' }, taskId: t.id });
  return out.sort((a, b) => b.sev - a.sev);
}

/* ---------- messages ---------- */
export function reportForm(D, st, date, shift) {
  const team = k => D.staff.filter(s => s.storeId === st.id && s.active !== false && s.team === k && (n => !n || n === shift)(shiftOn(D, s, date).shift));
  const L = [`SHIFT REPORT`, `Store: ${st.name}`, `Date: ${date}`, `Shift: ${shift}`];
  const block = (k, head) => { const r = team(k); if (r.length) L.push('', head, ...r.map(s => `${s.name}: `)); };
  block('packer', bothJobs(st, shift) ? 'PACKERS (shift %, IPP, defect %, then quantity put away after closing)' : 'PACKERS (shift %, IPP, defect %)');
  block('putaway', 'PUTAWAY (quantity)');
  const rest = [...team('si'), ...team('other')];
  if (rest.length) L.push('', 'OTHERS (P or A)', ...rest.map(s => `${s.name}: `));
  L.push('', 'Absent: write A. Half day: add H.');
  return L.join('\n');
}
const norm = s => String(s).toLowerCase().replace(/[^a-z0-9\u0900-\u097f\u0c00-\u0c7f ]/g, ' ').replace(/\s+/g, ' ').trim();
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
// Reads the form above when it comes back filled in. Returns what it understood and what it did not.
export function readForm(D, st, text, shift) {
  const out = { fields: {}, people: {}, unknown: [], date: null, shift: null };
  const list = D.staff.filter(s => s.storeId === st.id && s.active !== false && !isSupport(s));
  const F = [[/^late( orders)?$/, 'late'], [/^cancel/, 'cancelled'], [/^stock counted/, 'stockCounted'], [/^stock wrong|^stock not match|^stock mismatch/, 'stockWrong'], [/^stock loss/, 'stockLoss'], [/^penalt/, 'penalty'], [/^sales/, 'sales'], [/^(total )?orders( packed)?$/, 'orders'], [/^(total )?items( packed)?$/, 'items'], [/^(defects|wrong items|wrong)$/, 'defects']];
  // The form says above the names which numbers come, and in what order. An older form asked for items, orders and wrong items.
  let zepto = false;
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/[*_]/g, '').trim();
    if (!line) continue; if (/^packers?\b.*\(/i.test(line)) zepto = /shift ?%|ipp|defect ?%/i.test(line);
    const i = line.search(/[:=\t]/), key = i < 0 ? '' : norm(line.slice(0, i)), val = i < 0 ? '' : line.slice(i + 1).trim();
    if (i < 0) continue;
    if (key === 'date') { const m = val.match(/(\d{4})-(\d{1,2})-(\d{1,2})/) , n = val.match(/(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/); if (m) out.date = `${m[1]}-${pad(m[2])}-${pad(m[3])}`; else if (n) out.date = `${n[3].length === 2 ? '20' + n[3] : n[3]}-${pad(n[2])}-${pad(n[1])}`; continue; }
    if (key === 'shift') { const s = shiftsOf(st).find(s => norm(s.name) === norm(val)); if (s) out.shift = s.name; continue; }
    if (key === 'store') { if (norm(val) !== norm(st.name) && val) out.otherStore = val; continue; }
    const f = F.find(([re]) => re.test(key));
    if (f) { if (has(val)) out.fields[f[1]] = num(val); continue; }
    if (/^absent|^half|^total/.test(key)) continue;
    const s = matchStaff(list, key);
    if (!s) { if (val) out.unknown.push(line.slice(0, i).trim()); continue; }
    if (!val) continue;
    const m = {}, ns = val.replace(/(\d),(?=\d{3}(\D|$))/g, '$1').match(/-?\d+(\.\d+)?/g) || [], v = ` ${val.toUpperCase()} `;
    if (/[^A-Z](A|ABSENT|AB)[^A-Z]/.test(v)) m.a = 'A';
    else if (/[^A-Z](L|LEAVE)[^A-Z]/.test(v)) m.a = 'L';
    else if (/[^A-Z](O|OFF|WO)[^A-Z]/.test(v)) m.a = 'O';
    else m.a = /[^A-Z](H|HD|HALF)[^A-Z]/.test(v) ? 'H' : 'P';
    if (worked(m) && ns.length) {
      const k = s.team === 'packer' ? (zepto ? ['util', 'ipp', 'defPct', ...(bothJobs(st, out.shift || shift) ? ['units'] : [])] : ['items', 'orders', 'defects', ...(bothJobs(st, out.shift || shift) ? ['units', 'binErrors'] : [])]) : s.team === 'putaway' ? ['units', 'binErrors', 'latePct'] : [];
      k.forEach((x, j) => { if (ns[j] !== undefined) m[x] = Math.abs(num(ns[j])); });
    }
    out.people[s.id] = m;
  }
  return out;
}
/* A sheet from Zepto, or the text of a photo, as rows of cells. Finds the heading row, matches the columns and the names,
   and adds up a person who appears more than once. `opt.cols` and `opt.who` are choices a person made on this phone before. */
export const COLS = [['name', 'Name'], ['a', 'Attendance'], ['util', 'Shift %'], ['ipp', 'IPP'], ['defPct', 'Defect %'], ['items', 'Items'], ['orders', 'Orders'], ['defects', 'Wrong items'], ['units', 'Units put away'], ['binErrors', 'Wrong bin'], ['latePct', '% late'], ['hrs', 'Hours'], ['ot', 'Overtime']];
const HEAD = [['units', /transaction ?qty|transaction ?quantity/], ['ot', /over ?time|\bot\b/], ['hrs', /\bhours?\b|\bhrs?\b/], ['a', /attendance|status|present/], ['binErrors', /(wrong|bad|error).*bin|bin.*(error|wrong|mis)/], ['latePct', /late|delay/], ['defects', /wrong|defect|error|missing|damage|mis ?pick/], ['units', /units?|put ?away/], ['items', /items?|qty|quantity|pieces|skus?|lines?/], ['orders', /orders?|opd/], ['name', /name|employee|picker|packer|associate|staff|worker|user/]];
const SHIFT = [[/^late( orders)?$|^orders? late|^delayed orders/, 'late'], [/^cancel/, 'cancelled'], [/^stock counted/, 'stockCounted'], [/^stock (wrong|not match|mismatch)/, 'stockWrong'], [/^stock loss/, 'stockLoss'], [/^penalt/, 'penalty'], [/^sales/, 'sales'], [/^(total )?(orders|opd)( packed| per day| delivered)?$/, 'orders'], [/^(total )?items( packed| picked)?$/, 'items'], [/^(total )?(defects|wrong items|wrong)$/, 'defects']];
const word = v => norm(v).replace(/\d+/g, ' ').replace(/\s+/g, ' ').trim(), isNum = v => typeof v === 'number' || /^[₹\s]*-?[\d,]+(\.\d+)?\s*%?$/.test(String(v).trim());
export const kindOf = v => {
  const w = norm(v); if (!w || /^\d+$/.test(w)) return null; if (/^(avg )?ipp$/.test(w)) return 'ipp'; if (/utili[sz]ation|^shift (used|pct|percent)$/.test(w) || /^\s*shift\s*%\s*$/i.test(String(v))) return 'util'; if (/^defects? ?(pct|percent)$/.test(w) || /^\s*defects?\s*%\s*$/i.test(String(v))) return 'defPct'; const h = (HEAD.find(([, re]) => re.test(w)) || [null])[0];
  if (/\border (id|no|number|code)\b/.test(w)) return 'orderId'; if (h !== 'name' && /\b(id|code|date|time|per|ipp|avg|average|target)\b/.test(w) && h !== 'ot') return null;
  return h === 'latePct' && !/%|percent|pct/i.test(String(v)) ? null : h;
};
export function readTable(list, rows, opt = {}) {
  rows = rows.map(r => r.map(c => (c == null ? '' : c))).filter(r => r.some(c => String(c).trim() !== ''));
  const out = { people: {}, fields: {}, unknown: [], head: [], cols: null, headAt: -1 }, who = opt.who || {};
  let at = rows.slice(0, 25).findIndex(r => { const k = r.map(c => (isNum(c) ? null : kindOf(c))), n = new Set(k.filter(Boolean)); return n.has('name') && n.size >= 2; });
  const find = v => (who[norm(v)] && list.find(s => s.id === who[norm(v)])) || matchStaff(list, v), first = rows.findIndex(r => r.some(c => !isNum(c) && String(c).trim() && find(c)));
  if (at < 0 && first > 0 && rows[first - 1].filter(c => !isNum(c) && String(c).trim()).length >= 2) at = first - 1;
  if (at >= 0) { out.head = rows[at].map(String); out.headAt = at; }
  else if (first >= 0) out.head = rows[first].map((_, i) => `Column ${i + 1}`);
  let cols = opt.cols;
  if (!cols) {
    cols = {}; if (at >= 0) rows[at].forEach((c, i) => { const k = isNum(c) ? null : kindOf(c); if (k && (cols[k] == null || (k === 'name' && /name/i.test(c) && !/name/i.test(rows[at][cols.name])))) cols[k] = i; });
    if (cols.orderId != null) { if (cols.orders == null) cols.each = true; delete cols.orderId; }   // one row for each order: count the rows
    if (cols.name == null && first >= 0) cols.name = rows[first].findIndex(c => !isNum(c) && find(c));
    if (at < 0 && first >= 0) cols.order = true;                          // no headings: numbers come in the usual order
  }
  if (at >= 0 && cols.units != null && /transaction/i.test(String(rows[at][cols.units]))) cols.put = true;   // Zepto's putaway quantity, also for a packer
  out.cols = cols; const body = at >= 0 ? rows.slice(at + 1) : rows, seen = {}, PV = cols.util == null ? [] : body.map(r => r[cols.util]).filter(v => typeof v === 'number'), part = PV.length > 0 && Math.max(...PV) <= 1;   // 36% is 0.36 in Excel
  // With no headings the numbers come in the usual order, by their column, so an empty box does not move the next number.
  const numCols = cols.order ? [...new Set(body.filter(r => find(String(r[cols.name] ?? ''))).flatMap(r => r.map((c, i) => (i !== cols.name && isNum(c) ? i : -1))))].filter(i => i >= 0).sort((a, b) => a - b) : [];
  for (const r of at >= 0 ? rows.slice(0, at) : []) label(r);
  function label(r) { const c = r.filter(x => String(x).trim() !== ''); if (c.length !== 2 || isNum(c[0]) || !isNum(c[1])) return false; const f = SHIFT.find(([re]) => re.test(word(String(c[0]).replace(/[:=]/g, '')))); if (!f) return false; out.fields[f[1]] = Math.abs(num(String(c[1]).replace('%', ''))); return true; }
  for (const r of body) {
    if (label(r)) continue; const nm = String(r[cols.name] ?? '').trim(); if (!nm || isNum(nm) || /^(grand )?total/i.test(nm)) continue;
    const s = find(nm); if (!s) { if (r.some((c, i) => i !== cols.name && isNum(c)) && !out.unknown.includes(nm) && who[norm(nm)] !== '-') out.unknown.push(nm); continue; }
    const m = (out.people[s.id] ??= { a: 'P' }), n = (seen[s.id] = (seen[s.id] || 0) + 1), key = s.team === 'packer' ? (opt.both ? ['items', 'orders', 'defects', 'units', 'binErrors'] : ['items', 'orders', 'defects']) : s.team === 'putaway' ? ['units', 'binErrors', 'latePct'] : [], swap = { items: 'units', units: 'items', defects: 'binErrors', binErrors: 'defects' }, got = {};
    if (cols.order) numCols.forEach((i, n) => { if (key[n] && isNum(r[i] ?? '')) got[key[n]] = r[i]; });
    else for (const [k] of COLS) if (k !== 'name' && cols[k] != null && String(r[cols[k]] ?? '').trim() !== '') got[k] = r[cols[k]];
    if (cols.each && s.team === 'packer') m.orders = n;
    for (const k in got) {
      if (k === 'a') { const v = ` ${String(got.a).toUpperCase()} `; m.a = /[^A-Z](A|AB|ABSENT)[^A-Z]/.test(v) ? 'A' : /HALF|[^A-Z]H[^A-Z]/.test(v) ? 'H' : /LEAVE|[^A-Z]L[^A-Z]/.test(v) ? 'L' : /OFF|[^A-Z]W?O[^A-Z]/.test(v) ? 'O' : 'P'; continue; }
      if (['util', 'ipp', 'defPct'].includes(k) || (k === 'units' && s.team === 'packer' && cols.put)) { if (isNum(got[k])) m[k] = k === 'units' ? num(m.units) + Math.abs(num(got[k])) : Math.abs(num(String(got[k]).replace('%', ''))) * (k !== 'ipp' && part ? 100 : 1); continue; }
      const to = key.includes(k) || ['hrs', 'ot'].includes(k) ? k : key.includes(swap[k]) ? swap[k] : null, v = Math.abs(num(String(got[k]).replace('%', ''))); if (!to || !isNum(got[k])) continue;
      m[to] = to === 'latePct' || (to === 'hrs' && n === 1) ? v : num(m[to]) + v;
    }
  }
  return out;
}
// Words of a photo with their places, as a table. Numbers under one another are one column, so a number that could not be read leaves an empty box and never moves the others.
export function photoRows(lines, text) {
  const hs = lines.flat().map(w => w.y1 - w.y0).sort((a, b) => a - b), H = hs[hs.length >> 1] || 20, L = lines.map(ws => { const o = []; for (const w of [...ws].sort((a, b) => a.x0 - b.x0)) { const t = String(w.t).replace(/^[|_~=[\]{}(“”‘’"'`*:;,.-]+|[|_~=[\]{})“”‘’"'`*:;,.-]+$/g, ''); if (!t) continue; const p = o[o.length - 1], n = isNum(t), wide = (w.x1 - w.x0) / Math.max(1, w.y1 - w.y0);
    // Two digits read as one, such as 11 as 1, take more room than one digit: such a number is left empty.
    if (n && /^\d+$/.test(t) && wide > (t === '1' ? 0.62 : t.length * 0.85 + 0.3)) { o.push({ t: '?', n: false, x0: w.x0, x1: w.x1 }); continue; } if (p && !n && !p.n && w.x0 - p.x1 < H * 1.3 && !(kindOf(p.t) && kindOf(t) && kindOf(p.t) !== kindOf(t))) { p.t += ` ${t}`; p.x1 = w.x1; } else o.push({ t, n, x0: w.x0, x1: w.x1 }); } return o; }).filter(l => l.length);
  const kinds = l => new Set(l.map(c => (c.n ? null : kindOf(c.t))).filter(Boolean)), h = L.slice(0, 25).findIndex(l => { const k = kinds(l); return k.has('name') && k.size >= 2; }), nums = l => l.filter(c => c.n).length, body = L.slice(h + 1).filter(l => !l[0].n || l.length > 2), many = body.filter(l => nums(l) >= 2);
  if (many.length < 2 && (h < 0 || body.filter(l => nums(l)).length < 2)) return textRows(text);
  const nameOf = l => l.findIndex(c => !c.n), use = many.length >= 2 ? many : body.filter(l => nums(l)), col = [];
  for (const c of use.flatMap(l => l.filter((c, i) => i !== nameOf(l))).sort((a, b) => a.x0 - b.x0)) { const p = col[col.length - 1]; if (p && c.x0 <= p.x1) p.x1 = Math.max(p.x1, c.x1); else col.push({ x0: c.x0, x1: c.x1 }); }
  const gap = (c, k) => Math.max(0, Math.max(c.x0, k.x0) - Math.min(c.x1, k.x1)), near = (c, far) => { let b = -1, d = Infinity; col.forEach((k, i) => { const over = Math.min(c.x1, k.x1) - Math.max(c.x0, k.x0), e = over > 0 ? -over : gap(c, k); if (e < d) { d = e; b = i; } }); return d <= far ? b : -1; };
  const row = (l, far) => { const n = nameOf(l), r = [n < 0 ? '' : l[n].t, ...col.map(() => '')]; l.forEach((c, i) => { if (i === n) return; const j = near(c, far); if (j < 0) r.push(c.t); else r[j + 1] = r[j + 1] === '' ? c.t : c.n && !isNum(r[j + 1]) ? c.t : r[j + 1]; }); return r; };
  const out = L.slice(0, Math.max(0, h)).map(l => l.map(c => c.t)); if (h >= 0) { const l = L[h], n = l.findIndex(c => !c.n && kindOf(c.t) === 'name'), r = ['Name', ...col.map(() => '')]; l.forEach((c, i) => { if (i === n) return; const j = near(c, H * 3); if (j >= 0 && (r[j + 1] === '' || (!kindOf(r[j + 1]) && kindOf(c.t)))) r[j + 1] = c.t; }); out.push(r); }
  for (const l of L.slice(h + 1)) out.push(row(l, H * 2)); return out;
}
// When one reading saw a heading that another missed, all readings with the same columns use it.
export function sameHead(tabs) {
  const at = r => r.findIndex(x => x.some(c => kindOf(c) === 'name') && x.length > 2), n = x => x.filter(c => kindOf(c)).length, T = tabs.map(r => ({ r, i: at(r) })).filter(t => t.i >= 0), best = [...T].sort((a, b) => n(b.r[b.i]) - n(a.r[a.i]))[0];
  if (best) for (const t of T) if (t !== best && t.r[t.i].length === best.r[best.i].length && n(t.r[t.i]) < n(best.r[best.i])) t.r[t.i] = [...best.r[best.i]]; return tabs;
}
// The same photo read two or three times: each number is the one most readings gave. `odd` lists those that were not the same every time.
export function vote(reads) {
  const out = { people: {}, fields: {}, odd: [] }, pick = (V, key, put) => { const have = V.filter(v => v !== undefined), n = v => have.filter(x => x === v).length, top = have.reduce((a, v) => (a === undefined || n(v) > n(a) ? v : a), undefined); if (top === undefined) return; put(top); if (reads.length > 1 && (V.length < 2 || n(top) < V.length)) out.odd.push(key); };
  // A reading that did not see a whole column has no say about it.
  const saw = k => reads.map(x => Object.values(x.people).some(p => p[k] !== undefined));
  for (const id of new Set(reads.flatMap(x => Object.keys(x.people)))) { const P = reads.map(x => x.people[id] || {}), m = (out.people[id] = { a: (P.find(p => p.a) || { a: 'P' }).a }); for (const k of new Set(P.flatMap(p => Object.keys(p)))) if (k !== 'a') pick(P.map(p => p[k]).filter((_, i) => saw(k)[i]), `${id}.${k}`, v => { m[k] = v; }); }
  for (const k of new Set(reads.flatMap(x => Object.keys(x.fields)))) pick(reads.map(x => x.fields[k]), `t.${k}`, v => { out.fields[k] = v; });
  return out;
}
// The text of a photo: every line becomes a name and its numbers. A label above or below its number is joined up.
export function textRows(text) {
  const L = String(text).split(/\r?\n/).map(x => x.replace(/[|_~=]+/g, ' ').trim()).filter(Boolean), out = [], split = x => { const i = x.search(/₹?\s*\d/); if (i < 0) return null; const n = x.slice(i).split(/[\s₹%]+/).filter(Boolean); return n.length && n.every(w => /^\d[\d,]*(\.\d+)?$/.test(w)) ? [x.slice(0, i).replace(/[\s:.-]+$/, '').trim(), ...n] : null; };
  for (let i = 0; i < L.length; i++) {
    const s = split(L[i]), k = !s && L[i].split(/\s{2,}|\t/).length > 1 ? L[i].split(/\s{2,}|\t/) : null;
    if (s && s[0]) { out.push(s); continue; }
    const known = x => SHIFT.some(([re]) => re.test(word(x || '')));
    if (!s && known(L[i]) && split(L[i + 1] || '') && !split(L[i + 1])[0]) { out.push([L[i], split(L[++i])[1]]); continue; }
    if (s && !s[0] && s.length === 2 && known(L[i + 1])) { out.push([L[++i], s[1]]); continue; }
    const words = L[i].split(/\s+/), n = words.map(kindOf); if (n.includes('name') && new Set(n.filter(Boolean)).size >= 2) out.push(words); else out.push(k || [L[i]]);
  }
  return out;
}
/* ---------- a shift report from the shift incharge's own phone ----------
   These run on the server, so a phone can never reach another store, another shift or an older day. */
export const reportDays = today => [today, addDays(today, -1), addDays(today, -2)];
export function shiftSheet(D, st, person, date, name, now) {
  const has1 = n => n && shiftsOf(st).some(x => x.name === n), mineOn = [shiftOn(D, person, date).shift, person.shift].filter((n, i, a) => has1(n) && a.indexOf(n) === i), names = mineOn.length ? mineOn : shiftsOf(st).map(x => x.name), shift = names.includes(name) ? name : names[0];
  const day = D.days.find(d => d.storeId === st.id && d.date === date), sh = ((day && day.shifts) || {})[shift], done = !!(sh && sh.done), mine = !done || (sh.by && sh.by.k === 's' && !sh.ok), seen = new Set(people(sh).map(x => x[0])), all = D.staff.filter(s => s.storeId === st.id && s.active !== false && (!isSupport(s) || seen.has(s.id)));
  // el: the shift this person belongs to that day, when it is another one. Their numbers in Zepto's list are then not counted here by themselves.
  const row = s => ({ id: s.id, name: s.name, team: s.team, shift: s.shift || '', ...(s.code ? { code: s.code } : {}), ...(e => (e ? { el: e } : {}))(isSupport(s) ? '' : elsewhere(D, st, s, date, shift)) }), old = Object.fromEntries(people(sh));
  const on = all.filter(s => old[s.id] || (!done && !isSupport(s) && shiftOn(D, s, date).shift === shift)), free = done ? [] : noShift(D, st, date);
  return JSON.parse(JSON.stringify({ store: st.name, shifts: names, shift, date, days: reportDays(iso(now)), begun: shiftBegun(st, shift, date, now), both: bothJobs(st, shift), st: { shifts: shiftsOf(st), closes: st.closes || '', breakHrs: st.breakHrs, targets: { ipp: targets(st).ipp } }, minUtil: num(D.cfg.minUtil), ...(rosterSet(D, st.id, date) ? {} : { noros: 1 }), done, locked: !mine, by: (sh && sh.by) || null, at: (sh && sh.done) || 0, sales: num((D.money[st.id] || {}).pct) > 0, ok: (sh && sh.ok) || 0, proof: ((day && day.proof) || {})[shift] || [], needProof: D.cfg.proof !== false,
    sent: reportDays(iso(now)).map(d => { const x = (((D.days.find(y => y.storeId === st.id && y.date === d) || {}).shifts || {})[shift]) || {}; return [d, x.done || 0, x.ok ? 1 : 0]; }),
    people: on.map(s => ({ ...row(s), m: old[s.id] ? Object.fromEntries(Object.entries(old[s.id]).filter(([k]) => k !== 'breach')) : { a: firstMark(D, s, date) } })), others: all.filter(s => !on.includes(s)).map(s => ({ ...row(s), ...(free.includes(s) ? { free: 1 } : {}) })), totals: Object.fromEntries(FORM.map(k => [k, sh && has(sh[k]) ? sh[k] : null])), own: ownList(D, st, date, shift) }));
}
export function checkSheet(D, st, date) {
  const rec = (D.days.find(d => d.storeId === st.id && d.date === date) || {}).checks || {}, g = targets(st);
  return { date, proof: ((D.days.find(d => d.storeId === st.id && d.date === date) || {}).proof || {}).checks || [], items: (D.cfg.checks || DEFAULT_CHECKS).map(c => ({ id: c.id, name: c.name, ...(c.unit ? { unit: c.unit, max: c.id === 'chiller' ? g.chillerMax : c.id === 'freezer' ? g.freezerMax : null } : {}), v: rec[c.id] && has(rec[c.id].v) ? rec[c.id].v : null, t: (rec[c.id] || {}).t || 0, who: (rec[c.id] || {}).who || '' })) };
}
export function cleanCheck(D, b, today) { const c = (D.cfg.checks || DEFAULT_CHECKS).find(c => c.id === b.item); if (!c || ![today, addDays(today, -1)].includes(b.date)) return { error: 'shift' }; if (c.unit) return b.v === null || (typeof b.v === 'number' && b.v > -60 && b.v < 60) ? { v: b.v } : { error: 'number' }; return { v: b.v === true ? true : null }; }
export const FORM = ['orders', 'items', 'late', 'defects', 'cancelled', 'stockCounted', 'stockWrong', 'stockLoss', 'penalty', 'sales'];
const shiftBegun = (st, name, date, now) => { const x = shiftsOf(st).find(s => s.name === name), d = toDate(date); d.setMinutes(mins(x.start)); return d <= now; };
// Keeps only what an incharge may send. Returns {error} or the shift to save.
export function cleanReport(D, st, person, b, now) {
  const today = iso(now), sheet = reportDays(today).includes(b.date) && shiftSheet(D, st, person, b.date, b.shift, now);
  if (!sheet || sheet.shift !== b.shift) return { error: 'shift' }; if (sheet.locked) return { error: 'locked' }; if (!sheet.begun) return { error: 'early' }; if (sheet.needProof && !sheet.proof.length) return { error: 'proof' };
  const n = (v, max) => { if (v === null || v === undefined || v === '') return null; const x = Number(v); if (!Number.isFinite(x) || x < 0 || x > max) throw 0; return Math.round(x * 100) / 100; };
  const old = (((D.days.find(d => d.storeId === st.id && d.date === b.date) || {}).shifts || {})[b.shift]) || {}, out = {};
  try {
    const list = Object.entries(b.people || {}); if (!list.length || list.length > 300) return { error: 'people' };
    for (const [id, m] of list) {
      const s = D.staff.find(x => x.id === id && x.storeId === st.id && x.active !== false && (!isSupport(x) || (old.people || {})[id])); if (!s || !m || !MARKS[m.a]) return { error: 'people' };
      const on = worked(m), was = (old.people || {})[id] || {};
      out[id] = { a: m.a, hrs: on ? n(m.hrs, 24) : null, ot: on ? n(m.ot, 12) : null, ...Object.fromEntries(['items', 'orders', 'defects', 'units', 'binErrors'].map(k => [k, on ? n(m[k], 1e6) : null])), latePct: on ? n(m.latePct, 100) : null, ...Object.fromEntries([['util', 100], ['ipp', 5000], ['defPct', 100]].map(([k, most]) => [k, on ? n(m[k], most) : null])), breach: !!(on && was.breach) };
    }
    const T = Object.fromEntries(FORM.map(k => [k, n((b.totals || {})[k], 1e8)])); if (!sheet.sales) T.sales = old.sales ?? null;
    const sh = { ...T, people: out, done: now.getTime(), ok: null, by: { k: 's', id: person.id, name: person.name } }; if (!reported(totals(D, st, b.shift, sh))) return { error: 'orders' };
    const same = !b.sure && sameAs(D, st, b.date, b.shift, out); if (same) return { error: 'same', same };
    return { sh };
  } catch { return { error: 'number' }; }
}

/* ---------- a person's own screenshot ----------
   After the shift everyone can send the screen "Shift Details" of Zepto's app. It has no name on it, so it counts for whoever is logged in.
   D.days[].own[person] = {v: {orders, ipp, defects, defPct}, rt: when Zepto's app was refreshed ('16:37' or ''), at, n: how often it was sent, shift, hand: [numbers that were typed],
     f: [photos, newest first], was: [what was sent before]}
   The numbers show at once. When the shift's report or the list of the whole store comes, they are compared with it. Points and prizes only ever come from the reports. */
export const OWN = ['orders', 'ipp', 'defects', 'defPct'];
const OWN_MOST = { orders: 2000, ipp: 1500, defects: 500, defPct: 100 }, clockOK = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
const packed = m => !!m && (has(m.ipp) || has(m.orders) || has(m.items) || has(m.defPct));
// Everything that is needed to compare one person's screenshot: also sent to the phone of the shift incharge, who compares it with a report that is not sent yet.
export function ownFacts(D, st, date, id, w = wholeOf(D, st, date)) {
  const day = D.days.find(d => d.storeId === st.id && d.date === date) || {}, s = staffOf(D, id) || { id, storeId: st.id }, L = Object.entries(day.shifts || {}).filter(([n, sh]) => !isStore(n) && sh && sh.done), names = shiftsOf(st).map(x => x.name);
  const reps = L.map(([n, sh]) => [n, (sh.people || {})[id], sh.ok]).filter(([, m]) => m && worked(m) && packed(m)), o = (day.own || {})[id] || null, on = L.filter(([, sh]) => (sh.people || {})[id] && worked(sh.people[id]))[0], shift = [reps[0] && reps[0][0], on && on[0], o && o.shift, shiftOn(D, s, date).shift].find(n => names.includes(n)) || '', x = shiftsOf(st).find(q => q.name === shift);
  return { date, shift, time: x ? [x.start, x.end] : null, own: o && o.v ? { v: o.v, rt: o.rt || '', at: o.at || 0, n: o.n || 1, ...(o.hand && o.hand.length ? { hand: o.hand } : {}), f: (o.f || []).length } : null, reps: reps.map(([n, m]) => [n, { a: m.a, ...Object.fromEntries([...OWN, 'items'].filter(k => has(m[k])).map(k => [k, num(m[k])])) }]), in: L.filter(([, sh]) => people(sh).some(([, m]) => packed(m))).map(q => q[0]), ...(reps.some(r => r[2]) ? { ok: 1 } : {}), whole: w && w.packers ? w.people[id] || 0 : null };
}
// How far two numbers are apart. Zepto's app rounds, and an order can still be counted after the screen was refreshed.
const ownLevel = (k, a, b) => { const d = Math.abs(a - b), [one, two] = k === 'orders' ? [0, Math.max(2, b * 0.04)] : k === 'ipp' ? [1, Math.max(3, b * 0.04)] : k === 'defPct' ? (Number.isInteger(a) ? [0.5, 1] : [0.06, 0.5]) : [0, 1]; return d <= one + 1e-9 ? 'same' : d <= two + 1e-9 ? 'near' : 'diff'; };
/* {st, why, rows: [[number, own, theirs, 'same' | 'near' | 'diff', the report it is from]]}, or null when nothing was sent.
   st: wait (no report yet), same, part (it differs, but the screen can hold only a part: refreshed before the end, or a night over two days), diff, none (the report is there without this person).
   draft: [shift or '*', this person's numbers in a report that is not sent yet]. */
export function ownResult(F, draft) {
  const o = F && F.own; if (!o) return null; let { reps, whole } = F, ins = F.in;
  if (draft && isStore(draft[0])) whole = inWhole(draft[1]) ? draft[1] : 0; else if (draft) { reps = [...reps.filter(r => r[0] !== draft[0]), ...(draft[1] && worked(draft[1]) && packed(draft[1]) ? [draft] : [])]; ins = [...ins, draft[0]]; }
  const all = k => { const L = reps.filter(r => has(r[1][k])).map(r => [num(r[1][k]), r[0]]); return [...L, ...(L.length > 1 && (k === 'orders' || k === 'defects') ? [[sum(L.map(x => x[0])), L[0][1]]] : []), ...(whole && has(whole[k]) ? [[num(whole[k]), STORE]] : [])]; };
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
   Someone belongs to the shift whose report has them, or to their own shift of that day. */
export function ownList(D, st, date, name) {
  const w = wholeOf(D, st, date), day = D.days.find(d => d.storeId === st.id && d.date === date) || {}, L = [], left = [], abc = (a, b) => a.name.localeCompare(b.name), sh = (day.shifts || {})[name];
  for (const s of D.staff.filter(s => s.storeId === st.id && RANKED.includes(s.team))) {
    const F = ownFacts(D, st, date, s.id, w), here = isStore(name) || F.shift === name || F.reps.some(r => r[0] === name); if (!here) continue;
    if (F.own) { L.push({ id: s.id, name: s.name, team: s.team, F, odd: ownOdd(D, st, date, s.id) }); continue; } if (s.active === false || s.team !== 'packer') continue;
    // Who should have sent one: a packer with numbers in the report, or, before the report, everyone who has this shift today.
    if (F.reps.length || (F.whole && packed(F.whole)) || (!isStore(name) && !(sh && sh.done) && !shiftOn(D, s, date).off && firstMark(D, s, date) === 'P')) left.push({ id: s.id, name: s.name });
  }
  return { L: L.sort(abc), left: left.sort(abc) };
}
// The people whose own screenshot does not fit. pick(id): their numbers in a report that is not sent yet.
export const ownDiffs = (list, name, pick) => ((list && list.L) || []).filter(x => (ownResult(x.F, pick ? [name, pick(x.id)] : undefined) || {}).st === 'diff');
export const ownBad = (D, st, date, name) => ((D.days.find(d => d.storeId === st.id && d.date === date) || {}).own ? ownDiffs(ownList(D, st, date, name)) : []);
export const ownText = L => (L.length ? [`Other numbers in their own screenshot: ${L.slice(0, 4).map(x => x.name).join(', ')}${L.length > 4 ? ` and ${L.length - 4} more` : ''}.`] : []);
// Keeps only what a person may send: their own numbers, for today or the two days before. Returns {error} or the numbers to save.
export function cleanOwn(D, st, person, b, now) {
  const today = iso(now), date = String(b.date || ''); if (!person || person.active === false || person.storeId !== st.id || !RANKED.includes(person.team) || !reportDays(today).includes(date)) return { error: 'shift' };
  const F = ownFacts(D, st, date, person.id); if (F.shift && !shiftBegun(st, F.shift, date, now)) return { error: 'early' }; if (F.own && F.ok) return { error: 'locked' };
  const v = {}; for (const k of OWN) { const x = (b.v || {})[k], y = typeof x === 'string' && /^\d{1,5}(\.\d{1,2})?$/.test(x.trim()) ? Number(x) : x; if (typeof y !== 'number' || !Number.isFinite(y) || y < 0 || y > OWN_MOST[k] || ((k === 'orders' || k === 'defects') && !Number.isInteger(y))) return { error: 'number', name: k }; v[k] = Math.round(y * 100) / 100; }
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
export const idsLeft = x => (x ? [!x.pan && 'PAN', !x.aadhaar && 'Aadhaar', !(x.acct && x.ifsc) && 'Bank'].filter(Boolean) : ['PAN', 'Aadhaar', 'Bank']);
export function cleanIds(v) {
  const t = k => String(v[k] ?? '').trim(), up = k => t(k).toUpperCase().replace(/[\s-]/g, ''), dig = k => t(k).replace(/\D/g, ''), o = { pan: up('pan'), aadhaar: dig('aadhaar').slice(-4), holder: t('holder').replace(/\s+/g, ' ').slice(0, 80), acct: up('acct'), ifsc: up('ifsc'), bank: t('bank').slice(0, 80), upi: t('upi').toLowerCase(), uan: dig('uan'), esi: dig('esi') };
  if (o.pan && !PAN.test(o.pan)) return { error: 'PAN has 5 letters, 4 numbers, then 1 letter. Example: ABCDE1234F.' };
  if (t('aadhaar') && o.aadhaar.length !== 4) return { error: 'Type the last 4 digits of the Aadhaar number.' };
  if (o.acct && !/^\d{6,18}$/.test(o.acct)) return { error: 'The bank account number has only digits, 6 to 18 of them.' };
  if (o.ifsc && !IFSC.test(o.ifsc)) return { error: 'IFSC has 4 letters, a zero, then 6 letters or numbers. Example: SBIN0001234.' };
  if (!!o.acct !== !!o.ifsc) return { error: o.acct ? 'Add the IFSC code too.' : 'Add the account number too.' };
  if (o.acct && o.holder.length < 2) return { error: 'Add the name on the bank account.' };
  if (o.upi && !/^[a-z0-9._-]{2,}@[a-z0-9]{2,}$/.test(o.upi)) return { error: 'A UPI ID looks like name@bank.' };
  if (o.uan && o.uan.length !== 12) return { error: 'A UAN has 12 digits.' };
  if (o.esi && !/^\d{10}(\d{7})?$/.test(o.esi)) return { error: 'An ESI number has 10 or 17 digits.' };
  return { ids: o };
}
export const hide = (v, keep = 4) => (v ? '•'.repeat(Math.max(0, Math.min(8, v.length - keep))) + v.slice(-keep) : '');

export const PARTS = { pack: 'packer list', put: 'putaway list', nums: 'store metrics' };
export function dailyMessage(D, date, now) {
  const L = [`Daily report, ${toDate(date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}`];
  for (const st of D.stores.filter(s => s.active !== false)) {
    const g = targets(st), x = dayOf(D, st, D.days.find(d => d.storeId === st.id && d.date === date)), C = Object.values(cameTo(D, st, date)), of = sum(C.map(c => c.of)), here = sum(C.map(c => c.here)), came = of ? `Staff present: ${fmt1(here)} of ${fmt(of)}` : '';
    L.push('', `*${st.name}*`); const left = dayLeft(D, st, date), any = x && (x.done || x.orders != null || x.ipp != null || x.units != null); if (!any) { L.push('No report yet'); if (came) L.push(came); continue; }
    const o = x.orders, rs = v => `${v < 0 ? '−' : ''}₹${fmt(Math.abs(v))}`;
    if (o) L.push(`Orders: ${fmt(o)}${g.orders ? ` (target ${fmt(g.orders)})` : ''}`);
    if (x.upo != null) L.push(`Items in one order: ${fmt1(x.upo)}${x.items != null ? `, ${fmt(x.items)} items sold` : ''}`);
    if (x.rto != null) L.push(`RTO: ${fmt(x.rto)}`);
    if (x.sales) L.push(`Sales: ${rs(x.sales)}`);
    if (x.ontime != null) L.push(`On time: ${x.ontime.toFixed(1)}%`);
    if (x.cancelled) L.push(`Cancelled: ${fmt(x.cancelled)}`);
    if (x.ipp != null) L.push(`IPP: ${Math.round(x.ipp)} (target ${g.ipp})`);
    if (x.def != null) L.push(`Defects: ${fmt1(x.def)}%${has(g.def) ? ` (limit ${fmt1(num(g.def))}%)` : ''}`);
    if (x.units) L.push(`Put away: ${fmt(x.units)}`);
    if (came) L.push(came);
    if (x.loss) L.push(`${x.loss < 0 ? 'More stock found than lost' : 'Stock loss'}: ${rs(Math.abs(x.loss))}${x.done && LOSSES.some(k => num(x.n[k])) ? ` (${LOSSES.filter(k => num(x.n[k])).map(k => `${DAYNUMS.find(q => q[0] === k)[3].replace(/^[A-Z](?=[a-z])/, a => a.toLowerCase())} ${rs(x.n[k])}`).join(', ')})` : ''}`);
    if (left.length) L.push(`Not added yet: ${left.map(k => PARTS[k]).join(', ')}`);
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
// People with no shift for a day: not in the roster, and no usual shift yet. They are never marked as present by themselves,
// because they would then count in every shift. Whoever is already in a report of that day is not here.
export const noShift = (D, st, date) => { const day = D.days.find(d => d.storeId === st.id && d.date === date), seen = new Set(Object.entries((day && day.shifts) || {}).filter(([n]) => !isStore(n)).flatMap(([, sh]) => people(sh).map(x => x[0]))); return D.staff.filter(s => s.storeId === st.id && s.active !== false && !isSupport(s) && !seen.has(s.id) && !shiftOn(D, s, date).shift); };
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

// The mark a new report starts with, so approved leave, the uploaded roster and weekly offs fill themselves in.
export const firstMark = (D, s, date) => knownMark(D, s, date) || 'P';
/* A shift report has no attendance of its own. What Attendance already says about one person on one day: Zepto's report, an approved leave,
   the uploaded roster, the weekly off. Empty when nobody has marked the day yet. */
export function knownMark(D, s, date) {
  const z = attMark(D, D.days.find(d => d.storeId === s.storeId && d.date === date), s.id), l = onLeave(D, s.id, date), w = rosMarks(D, s.id, date, date)[date], plain = a => (a === 'U' ? 'A' : a); if (z) return plain(z);
  return l ? (l.data.paid === false ? 'A' : 'L') : w ? plain(rosDay(D, s.id, date, w.a)) : shiftOn(D, s, date).off ? 'O' : '';
}
// Someone with a number in the report was at work in that shift.
export const did = m => !!m && (['ipp', 'util', 'defPct', 'items', 'orders', 'defects', 'units', 'binErrors', 'latePct', 'hrs', 'ot'].some(k => m[k] !== undefined && m[k] !== null && String(m[k]).trim() !== '') || !!m.breach);
/* The marks that a report saves: {person: mark}. ppl: {person: {a, ...numbers}}, known: {person: what Attendance says}.
   Someone without a number whom nobody has marked is left out, so the report never says present for a person who may not have come.
   Only when a team has no number of its own at all (the report has totals only) are its people taken as present, because the packing speed needs their hours. */
export function reportMarks(teamOf, ppl, known = {}) {
  const has2 = new Set(Object.keys(ppl).filter(id => did(ppl[id])).map(teamOf)), out = {}, totals1 = !has2.size || Object.values(ppl).some(m => has(m.items) || has(m.orders));   // with Zepto's two reports, a team whose report is still missing is not marked
  for (const id in ppl) { const m = ppl[id], k = known[id] || '', t = teamOf(id); const a = did(m) ? (k === 'H' || m.a === 'H' ? 'H' : 'P') : k || (worked(m) ? '' : m.a) || (t === 'si' || (totals1 && ['packer', 'putaway'].includes(t) && !has2.has(t)) ? m.a : ''); if (a) out[id] = a; }
  return out;
}

/* Who came to each shift of a day, by Attendance and the roster: {shift: {all: planned to work, of: marked, here: came}}. Someone in the whole store's list was at work. */
export function cameTo(D, st, date) {
  const d = D.days.find(x => x.storeId === st.id && x.date === date), w = (wholeOf(D, st, date) || {}).people || {}, out = Object.fromEntries(shiftsOf(st).map(x => [x.name, { all: 0, of: 0, here: 0 }]));
  for (const s of D.staff) {
    if (s.storeId !== st.id || isSupport(s) || (s.active === false && !(s.left && s.left >= date)) || (s.joined && s.joined > date)) continue; const on = shiftOn(D, s, date), c = out[on.shift]; if (!c) continue;
    const m = attMark(D, d, s.id), a = !worked({ a: m }) && w[s.id] ? 'P' : m === 'U' ? 'A' : m; if (!on.off) c.all++; if (!a || a === 'O' || a === 'L') continue; c.of++; c.here += a === 'P' ? 1 : a === 'H' ? 0.5 : 0;
  }
  return out;
}

/* ---------- comparing the shifts ----------
   One short row of numbers for each shift of each day, so a phone can add up any day, week or month by itself. The day's report is for the whole store:
   the roster, or the usual shift, says whose numbers belong to which shift. */
const DAYROW = ['orders', 'items', 'late', 'defects', 'cancelled', 'hrs', 'did', 'here', 'of', 'loss', 'score', 'known', 'packers', 'util', 'defPct', 'units', 'list'];
// The last number is 1 when the row comes from the whole store's list, and not from a report of that shift from before.
export function shiftDays(D, st, from, to) {
  const out = {}, r = v => (v == null ? null : Math.round(v * 10) / 10), came = {};
  for (const { date, name, sh, i } of scoreDays(D, st.id, from, to)) {
    const raw = (x => (x && x.done ? x : null))(((D.days.find(d => d.storeId === st.id && d.date === date) || {}).shifts || {})[name]); if (!raw && i < 0) continue; const c = raw ? null : (came[date] ??= cameTo(D, st, date))[name], R0 = raw ? totals(D, st, name, raw) : { here: c.here, rostered: c.of, attendance: c.of ? (c.here / c.of) * 100 : null }, t = { ...totals(D, st, name, sh), here: R0.here, rostered: R0.rostered, attendance: R0.attendance }, lateKnown = t.late != null; (out[date] ??= {})[name] = [t.orders, t.items, t.late, t.defects, t.cancelled, t.ipp != null ? r(t.hrs) : 0, t.ipp != null ? Math.round(t.ipp * t.hrs) : 0, t.here, t.rostered, t.stockLoss, r(health(st, t)), lateKnown ? t.orders : 0, ...(t.packers || t.units != null ? [t.packers, r(t.util), r(t.defPct), t.units] : []), ...(raw ? [] : [1])].map(v => v ?? null);
  }
  return out;
}
export function addShifts(days, name, from, to) {
  const L = Object.entries(days).filter(([d, x]) => d >= from && d <= to && x[name]).map(([, x]) => Object.fromEntries(DAYROW.map((k, i) => [k, x[name][i]]))), k = n => sum(L.map(x => x[n])), sc = L.filter(x => x.score != null);
  if (!L.length) return null; const it = k('items'), wrong = L.some(x => x.defects != null), any = n => L.some(x => x[n] != null), by = n => { const f = L.filter(x => x[n] != null && x.packers), w = sum(f.map(x => x.packers)); return w ? sum(f.map(x => x[n] * x.packers)) / w : null; };
  return { n: L.length, util: by('util'), defPct: by('defPct'), units: any('units') ? k('units') : null, orders: any('orders') ? k('orders') : null, perDay: any('orders') ? k('orders') / L.length : null, items: it, ipp: k('hrs') ? k('did') / k('hrs') : null, ontime: k('known') ? 100 - (k('late') / k('known')) * 100 : null, per1000: it && wrong ? (k('defects') / it) * 1000 : null, cancelled: k('cancelled'), came: k('of') ? (k('here') / k('of')) * 100 : null, loss: k('loss'), score: sc.length ? sum(sc.map(x => x.score)) / sc.length : null };
}
// What is compared: [name, higher is better]. The best shift is marked only when at least two shifts have the number.
export const COMPARE = [['score', 1], ['ipp', 1], ['defPct', 0], ['units', 1], ['orders', 1], ['perDay', 1], ['ontime', 1], ['per1000', 0], ['cancelled', 0], ['came', 1], ['loss', 0]];
export const period = (kind, date) => (kind === 'day' ? [date, date] : kind === 'week' ? [weekStart(date), addDays(weekStart(date), 6)] : [`${monthOf(date)}-01`, `${monthOf(date)}-${pad(daysIn(monthOf(date)))}`]);
export const before = (kind, date) => (kind === 'day' ? addDays(date, -1) : kind === 'week' ? addDays(weekStart(date), -7) : `${addMonths(monthOf(date), -1)}-01`);
// One person's own numbers for a day: [mark, score, overtime, items, orders, wrong, IPP, units, wrong bin, Shift %, defects %].
const ownDay = (st, name, m, s, sc) => { const v = x => (has(x) && worked(m) ? num(x) : null), ipp = s && s.team === 'packer' && worked(m) ? ippOf(m, st, name) : null, L = [m.a, sc ? Math.round(sc.total * 10) / 10 : null, num(m.ot), v(m.items), v(m.orders), v(m.defects), ipp ? Math.round(ipp) : null, v(m.units), v(m.binErrors), v(m.util), v(m.defPct)]; while (L.length > 3 && L[L.length - 1] == null) L.pop(); return L; };
export function addDaysOf(days, from, to) {
  const L = Object.entries(days).filter(([d]) => d >= from && d <= to).map(x => x[1]), k = i => sum(L.map(x => x[i])), sc = L.filter(x => x[1] != null), sp = L.filter(x => x[6]);
  return { came: L.filter(x => x[0] === 'P').length + L.filter(x => x[0] === 'H').length / 2, absent: L.filter(x => x[0] === 'A').length + L.filter(x => x[0] === 'H').length / 2, score: sc.length ? sum(sc.map(x => x[1])) / sc.length : null, items: k(3), orders: k(4), wrong: k(5), ipp: sp.length ? (z => { const w = x => (x[3] ? x[3] / x[6] : Math.max(1, x[9] ?? 100) / 12); return sum(z.map(x => x[6] * w(x))) / sum(z.map(w)); })(sp) : null, units: k(7), bin: k(8), ...(z => (z.length ? { util: sum(z.map(x => x[9])) / z.length } : {}))(L.filter(x => x[9] != null)), ...(z => (z.length ? { def: sum(z.map(x => x[10])) / z.length } : {}))(L.filter(x => x[10] != null)) };
}

/* ---------- many days at once ----------
   A sheet with a Date column, and a Shift column or people whose usual shift is known. Each day and shift becomes one report. */
export function readDate(v, today) {
  if (typeof v === 'number' && v > 40000 && v < 60000) { const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 864e5); return d.toISOString().slice(0, 10); }
  const t = String(v ?? '').trim(); let m = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/), y, mo, d;
  if (m) [, y, mo, d] = m; else if ((m = t.match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{2,4})/))) [, d, mo, y] = m; else if ((m = t.match(/^(\d{1,2})[- ]([a-z]{3})[a-z]*[-, ]*(\d{2,4})?/i))) { d = m[1]; mo = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ').indexOf(m[2].toLowerCase()) + 1; y = m[3]; if (!y) { const md = `${pad(mo)}-${pad(d)}`, now = Number(today.slice(0, 4)); y = `${now}-${md}` > addDays(today, 7) ? now - 1 : now; } } else return null;
  y = Number(y); if (y < 100) y += 2000; mo = Number(mo); d = Number(d); if (mo < 1 || mo > 12 || d < 1 || d > daysIn(`${y}-${pad(mo)}`)) return null; return `${y}-${pad(mo)}-${pad(d)}`;
}
export function readBulk(D, st, rows, today, opt = {}) {
  rows = rows.map(r => r.map(c => (c == null ? '' : c))).filter(r => r.some(c => String(c).trim() !== ''));
  const at = rows.slice(0, 25).findIndex(r => r.some(c => /^(report |shift )?date$|^day$/.test(norm(c)))); if (at < 0) return { reports: [], error: 'date' };
  const head = rows[at].map(c => norm(c)), dc = head.findIndex(h => /^(report |shift )?date$|^day$/.test(h)), sc = head.findIndex(h => /^shift( name)?$/.test(h)), list = D.staff.filter(s => s.storeId === st.id && s.active !== false && !isSupport(s)), names = shiftsOf(st).map(x => x.name), out = {}, bad = [], unknown = new Set();
  const base = readTable(list, rows.slice(at), opt), nc = base.cols && base.cols.name != null && base.cols.name >= 0 ? base.cols.name : -1, who = opt.who || {}, find = v => (who[norm(v)] && list.find(s => s.id === who[norm(v)])) || matchStaff(list, v);
  const total = head.map(h => (SHIFT.find(([re]) => re.test(h)) || [])[1]);
  let last = null;
  rows.slice(at + 1).forEach((r, i) => {
    const d = readDate(r[dc], today) || (String(r[dc] ?? '').trim() === '' ? last : null), nm = nc >= 0 ? String(r[nc] ?? '').trim() : ''; if (/^(grand )?total/i.test(String(r[dc]) + nm)) return; if (!d || d > today) { bad.push(at + i + 2); return; } last = d;
    const p = nm && find(nm); if (nm && !p) { unknown.add(nm); return; } const w = sc >= 0 ? norm(r[sc]) : '', shift = names.find(n => norm(n) === w) || (w && names.find(n => norm(n).startsWith(w.slice(0, 3)))) || (p && names.includes(p.shift) ? p.shift : names.length === 1 ? names[0] : null); if (!shift) { bad.push(at + i + 2); return; }
    const g = (out[`${d}|${shift}`] ??= { date: d, shift, rows: [], fields: {} }); if (p) g.rows.push(r); else total.forEach((k, j) => { if (k && isNum(r[j])) g.fields[k] = num(g.fields[k]) + Math.abs(num(String(r[j]).replace('%', ''))); });
  });
  const reports = Object.values(out).map(g => { const x = g.rows.length ? readTable(list, [rows[at], ...g.rows], { ...opt, cols: base.cols, both: bothJobs(st, g.shift) }) : { people: {} }; return { date: g.date, shift: g.shift, people: x.people, fields: g.fields }; }).filter(g => Object.keys(g.people).length || Object.keys(g.fields).length).sort((a, b) => a.date.localeCompare(b.date) || names.indexOf(a.shift) - names.indexOf(b.shift));
  return { reports, unknown: [...unknown], bad };
}
// A report made from an upload, joined to what is already saved for that shift.
export function joinReport(D, st, g, by, now) {
  const day = D.days.find(d => d.storeId === st.id && d.date === g.date), old = ((day && day.shifts) || {})[g.shift] || {}, people = { ...(old.people || {}) };
  for (const id in g.people) people[id] = { ...Object.fromEntries(Object.entries(people[id] || {}).filter(([, v]) => v !== null)), ...g.people[id] };
  const sh = { ...old, ...g.fields, people, by, ok: null }; const t = totals(D, st, g.shift, sh), full = reported(t); sh.done = full ? now : old.done || 0; return { sh, had: !!old.done, orders: t.orders, ipp: t.ipp, units: t.units, n: Object.keys(g.people).length, full };
}

/* ---------- what each person sees in the staff app ----------
   One private record per person. The admin app writes it again whenever something changes,
   and it holds nothing about anyone else except the names on the winners board. */
export function buildFeeds(D, today) {
  const out = {}, cfg = D.cfg, m0 = payMonth(cfg, today), months = [m0, addMonths(m0, -1)], w0 = weekStart(today), start = (a => (a < paySpan(cfg, months[1]).from ? a : paySpan(cfg, months[1]).from))(`${addMonths(monthOf(today), -1)}-01`);
  for (const st of D.stores) {
    const W = [w0, addDays(w0, -7)].map(w => [w, rank(D, { storeId: st.id, from: w, to: addDays(w, 6), today }), (D.wins || {})[`${st.id}_${w}`]]);
    const P = months.map((m, i) => { const c = D.closed[`${st.id}_${m}`]; return c && c.rows ? { rows: c.rows, shut: c } : { rows: payroll(D, st.id, m, i ? null : today).rows }; });
    const marks = {};
    for (const { date, name, sh } of scoreDays(D, st.id, start, today)) { const sc = scoreShift(D, st, name, sh, date); for (const [id, m] of people(sh)) if (m.a) (marks[id] ??= {})[date] = ownDay(st, name, m, staffOf(D, id), sc[id]); }
    // Zepto's attendance report decides the mark of a day. The hours behind it are shown to the person.
    const hrs = {}; for (const d of daysFor(D, st.id, start, today)) for (const id in d.att || {}) { const a = attMark(D, d, id), h = d.att[id].h; if (!a) continue; const x = ((marks[id] ??= {})[d.date] ??= [a, null, 0]); x[0] = a; if (has(h)) (hrs[id] ??= {})[d.date] = num(h); }
    // Days that the uploaded roster decides, and leave.
    for (const s of D.staff.filter(s => s.storeId === st.id && s.active !== false && !isSupport(s))) { const at = attendance(D, s.id, start, today).days, R = rosMarks(D, s.id, start, today); for (const d in at) if ((at[d] === 'L' || at[d] === 'U' || (R[d] && at[d] === rosDay(D, s.id, d, R[d].a))) && ((marks[s.id] || {})[d] || [])[0] !== at[d]) (marks[s.id] ??= {})[d] = [at[d], null, 0]; }
    // The whole store's lists: everyone's own numbers of that day, as Zepto gave them. They fill what a shift report does not have, such as the orders.
    const whole = {}; for (const d of daysFor(D, st.id, start, today)) { const w = d.shifts && d.shifts[STORE] && wholeOf(D, st, d.date); if (w) for (const [id, m] of Object.entries(w.people)) { const L = WHOLE.map(k => m[k] ?? null); while (L.length > 3 && L[L.length - 1] === null) L.pop(); (whole[id] ??= {})[d.date] = L; const x = ((marks[id] ??= {})[d.date] ??= ['P', null, 0]); for (const [i, k] of [[4, 'orders'], [6, 'ipp'], [7, 'units'], [9, 'util'], [10, 'defPct']]) if (x[i] == null && has(m[k])) { while (x.length <= i) x.push(null); x[i] = k === 'ipp' ? Math.round(m[k]) : m[k]; } } }
    // Their own screenshots, with what came out of the comparison. The numbers fill what no report has for a day that already has a mark. They are never a mark of attendance and give no points.
    const own = {}; for (const d of daysFor(D, st.id, start, today)) { const O = Object.keys(d.own || {}); if (!O.length) continue; const w = wholeOf(D, st, d.date); for (const id of O) { const r = ownSeen(D, st, d.date, id, w), x = (marks[id] || {})[d.date]; if (!r) continue; (own[id] ??= {})[d.date] = r; if (x && worked({ a: x[0] }) && r.st !== 'diff' && r.st !== 'none') for (const [i, k] of [[4, 'orders'], [5, 'defects'], [6, 'ipp'], [10, 'defPct']]) if (x[i] == null) { while (x.length <= i) x.push(null); x[i] = k === 'ipp' ? Math.round(r.v[k]) : r.v[k]; } } }
    // A shift incharge also gets every shift's numbers to compare, and their own team's scores and attendance. Never anyone's pay.
    const lead = D.staff.some(s => s.storeId === st.id && s.active !== false && s.team === 'si') ? { names: shiftsOf(st).map(x => x.name), days: shiftDays(D, st, weekStart(start), today), sd: storeDays(D, st.id, addDays(today, -8), today).filter(x => x.done).map(x => x.date) } : null;
    const crewOf = name => D.staff.filter(p => p.storeId === st.id && p.active !== false && p.team !== 'si' && !isSupport(p) && (n => !n || n === name)(shiftOn(D, p, today).shift)).sort((a, b) => TEAMS.indexOf(a.team) - TEAMS.indexOf(b.team) || a.name.localeCompare(b.name)).map(p => [p.name, p.team, marks[p.id] || {}]);
    for (const s of D.staff.filter(s => s.storeId === st.id && s.active !== false && !isSupport(s))) {
      const hn = homeShift(D, s, w0, addDays(w0, 6)), shift = shiftsOf(st).find(x => x.name === hn) || (hn ? shiftsOf(st)[0] : { name: '', start: '', end: '' }), day0 = shiftOn(D, s, today), now0 = shiftsOf(st).find(x => x.name === day0.shift) || shift, ros = [w0, addDays(w0, 7)].map(w => [w, rosterOf(D, st.id, w)]).filter(([, r]) => r && r.p && r.p[s.id]).map(([w, r]) => ({ w, at: (r.t || {})[s.id] || r.at, c: Array.from({ length: 7 }, (_, i) => r.p[s.id][addDays(w, i)] || '') })), L = (D.letters || {})[s.id], got = L && replyFor(D, s.id, 'letter', L.id);
      const r1 = x => Math.round(x * 10) / 10;
      const card = (g, r, fixed) => { const wins = g.rows.filter(x => x.wins), full = wins.length >= g.prizes.length, need = full && wins.length ? wins[wins.length - 1].avg : num(cfg.minScore), sure = fixed && fixed.rows.find(x => x.id === s.id);
        return { rank: r.rank, of: g.rows.length, avg: r1(r.avg), shifts: r.shifts, nums: r.nums, wins: r.wins, why: r.why, ...(r.goal ? { goal: r.goal.map(x => [x[0], x[1], x[2], x[3] ? 1 : 0, x[4]]), miss: r.miss ? 1 : 0 } : {}), group: [g.team, g.shift], prizes: g.prizes, amount: fixed ? (sure ? sure.amount : 0) : r.amount, prize: g.prizes[Math.min(wins.length, g.prizes.length - 1)] || 0, gap: r.wins || r.other ? 0 : Math.max(0, r1(need - r.avg)), top: wins.map(x => [x.name, r1(x.avg), x.id === s.id ? 1 : 0, x.amount]), parts: Object.entries(r.parts).map(([k, p]) => [k, r1(p.val / (p.n || r.shifts)), Math.round(p.max / (p.n || r.shifts)), ...(r.byPoints ? [p.hit, p.n] : [])]), ...(r.over != null ? { over: r.over } : {}), ...(r.byPoints ? { pts: 1 } : {}), ...(r.tie ? { tie: 1 } : {}) }; };
      // Their best list first: the one they win, or their own team's. A night packer also sees the other one.
      const mine = (groups, fixed) => { const L = groups.map(g => [g, g.rows.find(r => r.id === s.id && !r.idle)]).filter(x => x[1]).sort((a, b) => b[1].amount - a[1].amount || b[1].own - a[1].own); if (!L.length) return null; const sure = fixed && fixed.rows.find(x => x.id === s.id); return { ...card(...L[0], fixed), ...(L[1] ? { also: card(...L[1], null) } : {}), ...(fixed ? { fixed: fixed.at, paid: sure ? (fixed.paid || {})[s.id] || 0 : 0 } : {}) }; };
      out[s.id] = JSON.parse(JSON.stringify({
        id: s.id, name: s.name, team: s.team, job: s.job || TEAM_ONE[s.team], shift: now0.name, home: s.shift ? shift.name : '', time: [now0.start, now0.end], ...(day0.set ? { offNow: day0.off } : {}), ...(ros.length ? { ros } : {}), hours: Object.fromEntries(shiftsOf(st).map(x => [x.name, [x.start, x.end]])), store: st.name, storeId: st.id, off: has(s.off) && s.off !== '' ? num(s.off) : null, joined: s.joined || '', confirmed: !!s.confirmed,
        ...(s.team === 'si' ? { lead: { ...lead, ros: [w0, addDays(w0, 7)].filter(w => rosterSet(D, st.id, w)), miss: rosterMissing(D, st, addDays(today, -1)).length, crew: crewOf(now0.name), targets: (({ orders, ipp, ontime, defects }) => ({ orders, ipp, ontime, defects }))(targets(st)) } } : {}),
        ipp: targets(st).ipp, pm: m0, days: marks[s.id] || {}, ...(hrs[s.id] ? { hrs: hrs[s.id] } : {}), ...(whole[s.id] ? { whole: whole[s.id] } : {}), ...(own[s.id] ? { own: own[s.id] } : {}), terms: (p => (num(p.amount) ? { ...rateOn(p, today), att: attOf(cfg, rateOn(p, today)), next: ratesOf(p).filter(r => r.from > today).map(r => [r.from, num(r.amount)])[0] || null } : null))(D.pay[s.id] || {}), week: W.map(([w, g, x]) => ({ from: w, ...(mine(g, x) || { none: 1 }) })),
        months: Object.fromEntries(months.map((m, i) => { const p = P[i].rows.find(r => r.id === s.id); return [m, { span: (x => [x.from, x.to])(paySpan(cfg, m)), by: payDate(cfg, m), pay: p ? { base: p.base, cut: p.cut, att: p.att || 0, attLost: p.attLost || 0, bon: p.bon || 0, day: p.day || 0, ot: p.ot, incentive: p.incentive, incPaid: p.incPaid || 0, weeks: p.weeks || [], extra: p.extra || 0, extraName: p.extraName || '', bonus: p.bonus || 0, less: p.less || 0, lessName: p.lessName || '', fine: p.fine || 0, notes: p.notes || '', gross: p.gross, pf: p.pf, esi: p.esi, pt: p.pt || 0, advance: p.advance, net: p.net, rate: p.rate, mode: p.mode, at: p.at, ...(p.rates ? { rates: p.rates } : {}) } : null, final: !!P[i].shut, ...((y, r) => ({ paid: (P[i].shut && p && r.done && r.at) || null, ...(y.length ? { pays: y.map(x => [num(x.a), x.d, x.how, x.ref || '']), left: P[i].shut ? r.left : 0 } : {}) }))(paidList(D, st.id, m, s.id), p ? payState(D, st.id, m, p) : {}) }]; })),
        warnings: D.warnings.filter(w => w.staffId === s.id && !w.cleared).sort((a, b) => a.date.localeCompare(b.date)).map(w => ({ id: w.id, type: w.type, date: w.date, note: w.note || '' })),
        letter: L && L.sentAt ? { id: L.id, sentAt: L.sentAt, fields: L.fields, done: got ? got.ts : null } : null,
        ...(x => (x ? { exit: { how: x.how, on: x.on, need: x.need, served: x.served, absent: x.absent, due: x.due, last: x.last || '' } } : {}))(exitOf(D, s, today)), notice: noticeDays(D, s, today).days,
        docs: s.docs || {}, leave: (x => ({ of: x.had, used: x.used, each: leaveEach(cfg) }))(leaveIn(D, s, m0)),
        ...(e => (e.owner ? { owner: e.owner } : {}))(employer(D, st.id)), emp: employer(D, st.id), ...(s.parent ? { parent: s.parent, parentOf: s.parentOf || 'S' } : {}),
        ...(RANKED.includes(s.team) ? (g => (g ? { target: { by: g.by === 'shift' ? 'shift' : 'week', list: GOALS[s.team].filter(([k]) => has(g[k])).map(([k, kind]) => [k, kind === 'sum' ? Math.ceil(num(g[k]) * (s.team === 'packer' ? splitOf(st, shift.name) ?? 1 : 1) - 1e-9) : num(g[k]), kind, ...(s.team === 'packer' && w0 >= POINTS_FROM && PT[k] ? [PT[k]] : [])]) } } : {}))(goalFor(D, st, cfgShift(D, w0) ? shift.name : 'All shifts', s.team, w0)) : {}),
        rules: { ...(cfgShift(D, w0) ? {} : { all: 1 }), prizes: RANKED.includes(s.team) ? prizesFor(D, st, cfgShift(D, w0) ? hn : 'All shifts', s.team) : [], minScore: num(cfg.minScore), weekShifts: num(cfg.weekShifts), ...(s.team === 'packer' || s.team === 'si' ? { minUtil: num(cfg.minUtil) } : {}), night: s.team === 'packer' && bothJobs(st, shift.name) && (st.closes || '1') || '', warnLimit: num(cfg.warnLimit), payDay: num(cfg.payDay), payEnd: payEnd(cfg) },
      }));
    }
  }
  return out;
}
// Who employs the people of a store, and its address: set once with the store, used in letters, payslips and registers.
export function employer(D, storeId) { const st = storeOf(D, storeId) || {}, b = bizOf(D, storeId) || {}, l = st.letter || {}, one = t => String(t || '').replace(/\s*\n\s*/g, ' ').trim(); return { name: one(b.name), owner: one(b.owner) || ((D.cfg || {}).letter || {}).owner || one(b.name), store: l.branch || st.name || '', address: [one(l.address), one(l.city)].filter(Boolean).join(', ') + (l.pin ? ` – ${l.pin}` : '') }; }
export const noticeFor = (n, f) => { const t = n.to || {}; return (!t.staffId || t.staffId === f.id) && (!t.storeId || t.storeId === f.storeId) && (!t.team || t.team === f.team) && (!t.shift || t.shift === (f.home || f.shift)); };
export const audience = (D, to) => D.staff.filter(s => s.active !== false && !isSupport(s) && noticeFor({ to }, { id: s.id, storeId: s.storeId, team: s.team, shift: s.shift }));
