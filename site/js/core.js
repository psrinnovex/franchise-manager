// Calculations only. No page code here, so every rule can be tested on its own.
// Data shape: D = {stores, staff, days, pay, money, costs, payouts, advances, warnings, licences, closed, cfg}
//   days[]: {id: storeId_date, storeId, date, shifts: {name: shift}, checks: {itemId: {v, t}}}
//   shift:  {done, orders, items, late, defects, cancelled, sales, stockCounted, stockWrong, stockLoss, penalty, people: {staffId: mark}}
//   mark:   {a: P|H|A|L|O, hrs, ot, items, orders, defects, units, binErrors, latePct, breach}

export const TEAMS = ['packer', 'putaway', 'si', 'other'];
export const RANKED = ['packer', 'putaway', 'si'];
export const TEAM_NAME = { packer: 'Packers', putaway: 'Putaway', si: 'Shift incharges', other: 'Other staff' };
export const TEAM_ONE = { packer: 'Packer', putaway: 'Putaway', si: 'Shift incharge', other: 'Other' };
export const MARKS = { P: 'Present', H: 'Half day', A: 'Absent', L: 'Paid leave', O: 'Weekly off' };
export const DEFAULT_SHIFTS = [
  { name: 'Morning', start: '06:00', end: '15:00' },
  { name: 'Evening', start: '14:00', end: '23:00' },
  { name: 'Night', start: '22:00', end: '07:00' },
];
export const DEFAULT_TARGETS = { orders: 0, ipp: 100, ontime: 95, defects: 3, stockLoss: 500, chillerMax: 5, freezerMax: -18 };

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
  incentive: [2500, 2000, 1500], winners: 3, minScore: 70, minShifts: 12, rankBy: 'shift',
  divisor: 'month', otTimes: 2, pfCeiling: 25000, pfEmp: 12, pfEr: 13, esiCeiling: 21000, esiEmp: 0.75, esiEr: 3.25,
  ptOn: true, ptFrom: 25000, ptAmt: 200, ptFeb: 300, payDay: 7, absentDays: 3, casual: 12,
  warnLimit: 3, checks: null,
  rules: {
    report: { on: true, v: 3 }, ipp: { on: true, v: 2 }, ontime: { on: true }, defects: { on: true },
    stock: { on: true }, absent: { on: true, v: 2 }, short: { on: true, v: 80 }, drop: { on: true, v: 15 },
    warnings: { on: true }, checklist: { on: true }, temp: { on: true }, licence: { on: true, v: 60 },
    loss: { on: true }, payout: { on: true, v: 1 }, salary: { on: true }, winners: { on: true }, tasks: { on: true },
    requests: { on: true }, letters: { on: true, v: 3 }, rulesok: { on: true, v: 3 }, probation: { on: true, v: 10 }, payday: { on: true }, docs: { on: true, v: 7 }, awol: { on: true },
  },
};

export function mergeCfg(c) {
  const out = { ...DEFAULT_CFG, ...(c || {}) };
  out.rules = {};
  for (const k in DEFAULT_CFG.rules) out.rules[k] = { ...DEFAULT_CFG.rules[k], ...((c && c.rules && c.rules[k]) || {}) };
  if (!Array.isArray(out.incentive)) out.incentive = DEFAULT_CFG.incentive;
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
export const ippOf = (m, st, shiftName) => { const h = hoursOf(m, st, shiftName); return has(m.items) && h > 0 ? num(m.items) / h : null; };

// Totals for a shift. A total typed by hand wins; otherwise the packers' numbers are added up.
export function totals(D, st, name, sh) {
  if (!sh) return null;
  const pk = people(sh).filter(([id, m]) => worked(m) && (staffOf(D, id) || {}).team === 'packer');
  const add = k => { const f = pk.filter(([, m]) => has(m[k])); return f.length ? sum(f.map(([, m]) => m[k])) : null; };
  const pick = k => (has(sh[k]) ? num(sh[k]) : null);
  const items = pick('items') ?? add('items'), orders = pick('orders') ?? add('orders'), defects = pick('defects') ?? add('defects');
  const withItems = pk.filter(([, m]) => has(m.items));
  const hrs = withItems.length ? sum(withItems.map(([, m]) => hoursOf(m, st, name))) : pk.length ? sum(pk.map(([, m]) => hoursOf(m, st, name))) : 0;
  const all = people(sh).filter(([, m]) => m.a && m.a !== 'O' && m.a !== 'L');
  const here = sum(all.map(([, m]) => (m.a === 'P' ? 1 : m.a === 'H' ? 0.5 : 0)));
  const late = pick('late');
  const ippItems = withItems.length ? add('items') : items;
  return {
    items, orders, defects, late, hrs,
    ipp: ippItems != null && hrs > 0 ? ippItems / hrs : null,
    ontime: orders > 0 && late != null ? clamp(100 - (late / orders) * 100, 0, 100) : null,
    per1000: items > 0 && defects != null ? (defects / items) * 1000 : null,
    mismatch: has(sh.stockCounted) && num(sh.stockCounted) > 0 && has(sh.stockWrong) ? (num(sh.stockWrong) / num(sh.stockCounted)) * 100 : null,
    cancelled: num(sh.cancelled), sales: num(sh.sales), stockLoss: num(sh.stockLoss), penalty: num(sh.penalty),
    rostered: all.length, here, attendance: all.length ? (here / all.length) * 100 : null,
  };
}

// 0 to 100 against the store's own targets. Only the parts that were reported count.
export function health(st, t) {
  if (!t) return null;
  const g = targets(st), parts = [];
  if (t.ontime != null) parts.push([30, clamp(1 - (g.ontime - t.ontime) / 10, 0, 1)]);
  if (t.per1000 != null) parts.push([30, t.per1000 <= g.defects ? 1 : clamp(1 - (t.per1000 / Math.max(g.defects, 0.1) - 1), 0, 1)]);
  if (t.ipp != null && g.ipp > 0) parts.push([25, t.ipp >= g.ipp ? 1 : clamp(1 - (1 - t.ipp / g.ipp) * 3, 0, 1)]);
  if (t.attendance != null) parts.push([15, clamp(1 - (100 - t.attendance) / 40, 0, 1)]);
  if (!parts.length) return null;
  const w = sum(parts.map(p => p[0]));
  return (parts.reduce((s, [a, b]) => s + a * b, 0) / w) * 100;
}
export const grade = h => (h == null ? 'none' : h >= 85 ? 'good' : h >= 65 ? 'watch' : 'fix');

/* ---------- scores out of 100 (same scheme as the store posters) ---------- */
export function scoreShift(D, st, name, sh) {
  const t = totals(D, st, name, sh), by = { packer: [], putaway: [], si: [] };
  for (const [id, m] of people(sh)) {
    const s = staffOf(D, id);
    if (s && by[s.team] && worked(m)) by[s.team].push([id, m]);
  }
  const out = {};
  const put = (id, parts, defRate, m) => {
    const max = sum(parts.map(p => p.max));
    out[id] = { total: max ? (sum(parts.map(p => p.val)) / max) * 100 : 0, parts, defRate, breach: !!m.breach };
  };
  const pk = by.packer.filter(([, m]) => has(m.items) && num(m.items) > 0);
  const maxIpp = Math.max(0, ...pk.map(([, m]) => ippOf(m, st, name) || 0)), maxOrd = Math.max(0, ...pk.map(([, m]) => num(m.orders)));
  for (const [id, m] of pk) {
    const r = (num(m.defects) / num(m.items)) * 1000;
    const parts = [{ k: 'Low defects', val: clamp(40 - 5 * r, 0, 40), max: 40 }, { k: 'IPP speed', val: maxIpp ? (ippOf(m, st, name) / maxIpp) * 30 : 0, max: 30 }];
    if (maxOrd > 0) parts.push({ k: 'Orders packed', val: (num(m.orders) / maxOrd) * 30, max: 30 });
    put(id, parts, r, m);
  }
  const pa = by.putaway.filter(([, m]) => has(m.units) && num(m.units) > 0);
  const maxU = Math.max(0, ...pa.map(([, m]) => num(m.units)));
  for (const [id, m] of pa) {
    const r = (num(m.binErrors) / num(m.units)) * 1000;
    put(id, [{ k: 'Right bin', val: clamp(40 - 5 * r, 0, 40), max: 40 }, { k: 'Putaway on time', val: clamp(30 - num(m.latePct), 0, 30), max: 30 }, { k: 'Units put away', val: maxU ? (num(m.units) / maxU) * 30 : 0, max: 30 }], r, m);
  }
  // A shift incharge is scored on the shift itself, so nobody types these numbers twice.
  for (const [id, m] of by.si) {
    const parts = [];
    if (t.per1000 != null) parts.push({ k: 'Low shift defects', val: clamp(40 - 5 * t.per1000, 0, 40), max: 40 });
    if (t.ontime != null) parts.push({ k: 'Orders on time', val: clamp(30 - 3 * (100 - t.ontime), 0, 30), max: 30 });
    if (t.mismatch != null) parts.push({ k: 'Stock match', val: clamp(30 - 3 * t.mismatch, 0, 30), max: 30 });
    if (parts.length) put(id, parts, t.per1000 || 0, m);
  }
  return out;
}

const daysFor = (D, storeId, from, to) => D.days.filter(d => (!storeId || d.storeId === storeId) && d.date >= from && d.date <= to);
export function eachShift(D, storeId, from, to) {
  const out = [];
  for (const d of daysFor(D, storeId, from, to)) {
    const st = storeOf(D, d.storeId);
    if (!st) continue;
    const order = shiftsOf(st).map(s => s.name);
    for (const name of Object.keys(d.shifts || {})) if (d.shifts[name]) out.push({ st, date: d.date, name, sh: d.shifts[name], i: order.indexOf(name) });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.i - b.i);
}

export function rank(D, { storeId, from, to, today, kind = 'month' }) {
  const cfg = D.cfg, per = {};
  for (const { st, date, name, sh } of eachShift(D, storeId, from, to)) {
    const sc = scoreShift(D, st, name, sh);
    for (const id in sc) {
      const p = (per[id] ??= { sum: 0, n: 0, def: 0, breach: false, parts: {} });
      p.sum += sc[id].total; p.n++; p.def += sc[id].defRate; if (sc[id].breach) p.breach = true;
      for (const x of sc[id].parts) { const q = (p.parts[x.k] ??= { val: 0, max: 0 }); q.val += x.val; q.max += x.max; }
      p.last = date;
    }
  }
  const len = diffDays(from, to) + 1, gone = clamp(diffDays(from, today && today < to ? today : to) + 1, 0, len);
  const need = kind === 'week' ? Math.ceil(clamp(3 * (gone / 7), 1, 3)) : Math.max(1, Math.ceil(num(cfg.minShifts) * (gone / len)));
  const groups = {};
  for (const id in per) {
    const s = staffOf(D, id);
    if (!s || !RANKED.includes(s.team)) continue;
    const shift = cfg.rankBy === 'shift' ? s.shift || 'Any shift' : 'All shifts';
    const g = (groups[`${s.storeId}|${shift}|${s.team}`] ??= { storeId: s.storeId, shift, team: s.team, rows: [] });
    const p = per[id], avg = p.sum / p.n;
    const why = p.breach ? 'Safety breach or false scan' : p.n < need ? `Needs ${need - p.n} more shift${need - p.n > 1 ? 's' : ''}` : avg < cfg.minScore ? `Needs ${cfg.minScore} points` : '';
    g.rows.push({ id, name: s.name, avg, shifts: p.n, def: p.def / p.n, breach: p.breach, why, parts: p.parts, amount: 0, wins: false });
  }
  const list = Object.values(groups);
  for (const g of list) {
    g.rows.sort((a, b) => !!a.why - !!b.why || b.avg - a.avg || a.def - b.def || a.name.localeCompare(b.name));
    g.rows.forEach((r, i) => { r.rank = i + 1; if (!r.why && i < cfg.winners) { r.wins = true; r.amount = kind === 'month' ? num(cfg.incentive[i]) : 0; } });
  }
  return list.sort((a, b) => TEAMS.indexOf(a.team) - TEAMS.indexOf(b.team) || a.storeId.localeCompare(b.storeId) || shiftNo(D, a) - shiftNo(D, b) || a.shift.localeCompare(b.shift));
}
export const shiftNo = (D, x) => { const i = shiftsOf(storeOf(D, x.storeId)).findIndex(s => s.name === x.shift); return i < 0 ? 99 : i; };
export const monthRange = (m, today) => ({ from: `${m}-01`, to: `${m}-${pad(daysIn(m))}`, today });

/* ---------- salary ---------- */
export function attendance(D, staffId, from, to) {
  const c = { P: 0, H: 0, A: 0, L: 0, O: 0, ot: 0, marked: 0, days: {} };
  for (const d of daysFor(D, null, from, to)) for (const sh of Object.values(d.shifts || {})) {
    const m = sh && sh.people && sh.people[staffId];
    if (!m || !m.a) continue;
    if (c.days[d.date] === undefined || worked(m)) c.days[d.date] = m.a;
    c.ot += num(m.ot);
    if (c[m.a] !== undefined) c[m.a]++;
    c.marked++;
  }
  return c;
}
export function payrollRow(D, s, month, asOf, incentive, since) {
  const cfg = D.cfg, dim = daysIn(month), first = since && since > `${month}-01` ? since : `${month}-01`, last = `${month}-${pad(dim)}`;
  const end = [last, asOf || last, s.left || last].sort()[0], start = s.joined && s.joined > first ? s.joined : first;
  const p = D.pay[s.id] || {}, at = attendance(D, s.id, start, end), amt = num(p.amount);
  const days = end < start ? 0 : diffDays(start, end) + 1;
  let base = 0, cut = 0, hourly = 0;
  if (p.mode === 'daily') { base = amt * (at.P + at.H * 0.5 + at.L); hourly = amt / 8; }
  else {
    const div = cfg.divisor === 'month' ? dim : num(cfg.divisor) || dim;
    cut = Math.min((amt / div) * (at.A + at.H * 0.5), (amt * days) / dim);
    base = (amt * days) / dim - cut;
    hourly = amt / 26 / 8;
  }
  const ot = at.ot * (has(p.ot) && num(p.ot) > 0 ? num(p.ot) : hourly * num(cfg.otTimes));
  const gross = base + ot + incentive;
  const pfWage = Math.min(base, num(cfg.pfCeiling));
  const pf = p.pf ? Math.round(pfWage * cfg.pfEmp / 100) : 0, pfEr = p.pf ? Math.round(pfWage * cfg.pfEr / 100) : 0;
  const esiOn = p.esi && (p.mode === 'daily' ? amt * 26 : amt) <= num(cfg.esiCeiling);
  const esi = esiOn ? Math.ceil(gross * cfg.esiEmp / 100 - 1e-9) : 0, esiEr = esiOn ? Math.ceil(gross * cfg.esiEr / 100 - 1e-9) : 0;
  const pt = cfg.ptOn && gross >= num(cfg.ptFrom) ? num(month.endsWith('-02') ? cfg.ptFeb : cfg.ptAmt) : 0;
  const advance = sum(D.advances.filter(a => a.staffId === s.id && a.month === month).map(a => a.amount));
  return {
    id: s.id, name: s.name, team: s.team, mode: p.mode || 'monthly', rate: amt, at: { P: at.P, H: at.H, A: at.A, L: at.L, O: at.O, ot: at.ot }, unmarked: Math.max(0, days - Object.keys(at.days).length),
    base: Math.round(base), cut: Math.round(cut), ot: Math.round(ot), incentive, gross: Math.round(gross), pf, esi, pt, advance,
    net: Math.round(gross) - pf - esi - pt - advance, cost: Math.round(gross) + pfEr + esiEr, er: pfEr + esiEr, noPay: !amt,
  };
}
export function payroll(D, storeId, month, asOf, since) {
  const { from, to } = monthRange(month), inc = {};
  for (const g of rank(D, { storeId, from, to, today: asOf })) for (const r of g.rows) if (r.amount) inc[r.id] = r.amount;
  const rows = D.staff.filter(s => s.storeId === storeId && (!s.joined || s.joined <= to) && (!s.left || s.left >= from) && (s.active !== false || s.left))
    .map(s => payrollRow(D, s, month, asOf, inc[s.id] || 0, since))
    .sort((a, b) => TEAMS.indexOf(a.team) - TEAMS.indexOf(b.team) || a.name.localeCompare(b.name));
  const T = k => sum(rows.map(r => r[k]));
  return { rows, base: T('base'), ot: T('ot'), incentive: T('incentive'), gross: T('gross'), net: T('net'), cost: T('cost'), pf: T('pf'), esi: T('esi'), pt: T('pt'), er: T('er'), advance: T('advance') };
}

/* ---------- money ---------- */
export function profit(D, storeId, month, today) {
  const st = storeOf(D, storeId), dim = daysIn(month), { from, to } = monthRange(month);
  const list = eachShift(D, storeId, from, to).filter(x => x.sh.done);
  const lastDay = list.length ? list[list.length - 1].date : null;
  const current = month === monthOf(today);
  const asOf = current ? lastDay || today : to;
  // A store that starts part way through a month is counted from its first day here, not from the 1st.
  const begin = st.since && st.since > from && st.since <= to ? st.since : from;
  const frac = current && !lastDay ? 0 : clamp((diffDays(begin, asOf) + 1) / dim, 0, 1);
  let orders = 0, sales = 0, loss = 0, penalty = 0, cancelled = 0;
  for (const x of list) { const t = totals(D, st, x.name, x.sh); orders += t.orders || 0; sales += t.sales; loss += t.stockLoss; penalty += t.penalty; cancelled += t.cancelled; }
  const m = D.money[storeId] || {};
  const vary = num(m.perOrder) * orders + (num(m.pct) / 100) * sales;
  const plain = vary + num(m.fixed) * frac, floor = num(m.minimum) * frac;
  const income = Math.max(plain, floor);
  const pay = payroll(D, storeId, month, asOf, begin);
  const salary = pay.cost - pay.incentive * (1 - frac);         // incentives build up through the month
  const fixed = (m.costs || []).filter(c => num(c.amount)).map(c => ({ name: c.name, amount: num(c.amount) * frac, full: num(c.amount) }));
  const extra = D.costs.filter(c => c.storeId === storeId && c.date >= begin && monthOf(c.date) === month).map(c => ({ name: c.name, amount: num(c.amount), date: c.date, id: c.id }));
  const share = has(m.lossShare) ? num(m.lossShare) / 100 : 1;
  const lossPaid = loss * share;
  const costs = salary + sum(fixed.map(c => c.amount)) + sum(extra.map(c => c.amount)) + lossPaid + penalty;
  const result = income - costs, days = new Set(list.map(x => x.date)).size;
  const perOrderIn = orders ? vary / orders : num(m.perOrder), perOrderLoss = orders ? (lossPaid + penalty) / orders : 0;
  const steady = (frac ? salary / frac : 0) + sum(fixed.map(c => c.full)) + sum(extra.map(c => c.amount)) - num(m.fixed);
  const each = perOrderIn - perOrderLoss;
  return {
    st, month, current, asOf, frac, days, orders, sales, income, atFloor: floor > plain && floor > 0, salary, pay, fixed, extra, loss: lossPaid, penalty, cancelled, costs, profit: result,
    projected: frac && frac < 1 ? result / frac : result, begin, ready: num(m.perOrder) > 0 || num(m.pct) > 0 || num(m.fixed) > 0 || num(m.minimum) > 0,
    perDay: days ? orders / days : 0, breakEven: each > 0 ? Math.ceil(steady / each / dim) : null, perOrder: orders ? result / orders : null, perOrderIn,
  };
}

// Where money is lost, turned into rupees a month, from the last `n` days with reports.
export function leaks(D, storeId, today, n = 28) {
  const st = storeOf(D, storeId), g = targets(st), from = addDays(today, 1 - n);
  const list = eachShift(D, storeId, from, today).filter(x => x.sh.done), days = new Set(list.map(x => x.date)).size;
  if (!days) return { days: 0, rows: [], total: 0 };
  const pk = D.staff.filter(s => s.storeId === storeId && s.team === 'packer' && s.active !== false && num((D.pay[s.id] || {}).amount));
  const hourly = pk.length ? sum(pk.map(s => { const p = D.pay[s.id]; return p.mode === 'daily' ? num(p.amount) / 8 : num(p.amount) / 26 / 8; })) / pk.length : 0;
  const m = D.money[storeId] || {}, share = has(m.lossShare) ? num(m.lossShare) / 100 : 1;
  let extraHrs = 0, loss = 0, pen = 0, cancelled = 0, orders = 0, sales = 0, ot = 0; const byShift = {};
  for (const x of list) {
    const t = totals(D, st, x.name, x.sh);
    if (t.ipp != null && g.ipp > 0) { const e = Math.max(0, t.hrs - (t.ipp * t.hrs) / g.ipp); extraHrs += e; byShift[x.name] = (byShift[x.name] || 0) + e; }
    loss += t.stockLoss * share; pen += t.penalty; cancelled += t.cancelled; orders += t.orders || 0; sales += t.sales;
    for (const [id, mk] of people(x.sh)) { const s = staffOf(D, id), p = s && D.pay[id]; if (p && num(mk.ot)) ot += num(mk.ot) * (has(p.ot) && num(p.ot) > 0 ? num(p.ot) : (p.mode === 'daily' ? num(p.amount) / 8 : num(p.amount) / 26 / 8) * num(D.cfg.otTimes)); }
  }
  const k = 30 / days, each = orders ? (num(m.perOrder) * orders + (num(m.pct) / 100) * sales) / orders : num(m.perOrder);
  const worst = Object.entries(byShift).sort((a, b) => b[1] - a[1])[0];
  const rows = [
    { id: 'speed', name: 'Packing slower than target', amount: extraHrs * hourly * k, note: worst && worst[1] > 0 ? `${Math.round(extraHrs / days)} extra packer hours a day, most in ${worst[0]}` : '' },
    { id: 'loss', name: 'Lost, expired or damaged stock', amount: loss * k, note: `₹${Math.round(loss / days).toLocaleString('en-IN')} a day` },
    { id: 'penalty', name: 'Penalties from Zepto', amount: pen * k, note: '' },
    { id: 'cancel', name: 'Cancelled orders', amount: cancelled * each * k, note: `${Math.round((cancelled / days) * 10) / 10} orders a day` },
    { id: 'ot', name: 'Overtime', amount: ot * k, note: '' },
  ].filter(r => r.amount >= 50).sort((a, b) => b.amount - a.amount);
  return { days, rows, total: sum(rows.map(r => r.amount)) };
}

export function payoutCheck(D, p) {
  const st = storeOf(D, p.storeId), m = D.money[p.storeId] || {};
  let orders = 0, sales = 0, n = new Set();
  for (const x of eachShift(D, p.storeId, p.from, p.to)) if (x.sh.done) { const t = totals(D, st, x.name, x.sh); orders += t.orders || 0; sales += t.sales; n.add(x.date); }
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

export function signals(D, now) {
  const R = D.cfg.rules, today = iso(now), out = [];
  const add = o => out.push(o);
  for (const st of D.stores.filter(s => s.active !== false)) {
    const g = targets(st), names = shiftsOf(st), S = st.name;
    const recent = eachShift(D, st.id, addDays(today, -21), today);
    const got = new Set(recent.filter(x => x.sh.done).map(x => `${x.date}|${x.name}`));
    const begun = st.since || (D.days.filter(d => d.storeId === st.id).map(d => d.date).sort()[0]);

    if (R.report.on && begun) for (let i = 0; i <= 2; i++) {
      const date = addDays(today, -i);
      if (date < begun) continue;
      for (const sh of names) {
        const late = (now - shiftEnds(sh, date)) / 36e5;
        if (late >= num(R.report.v) && late < 60 && !got.has(`${date}|${sh.name}`)) add({
          key: `report-${st.id}-${date}-${sh.name}`, rule: 'report', sev: late > 20 ? 3 : 2, storeId: st.id, title: `${sh.name} report is missing`, why: `${S}, ${date === today ? 'today' : date === addDays(today, -1) ? 'yesterday' : nice(date)}. The shift ended ${late < 24 ? Math.round(late) + ' hours' : Math.round(late / 24) + ' days'} ago.`,
          act: { label: 'Add report', go: 'report', storeId: st.id, date, shift: sh.name }, msg: `${S}: please send the ${sh.name} shift report for ${nice(date)}. It has not come yet.`,
        });
      }
    }
    // Speed: below target several shifts in a row, looked at shift by shift
    for (const sh of names) {
      const own = recent.filter(x => x.sh.done && x.name === sh.name).map(x => ({ ...x, t: totals(D, st, x.name, x.sh) }));
      const L = own[own.length - 1];
      if (!L || diffDays(L.date, today) > 3) continue;
      if (R.ipp.on) {
        const w = own.filter(x => x.t.ipp != null), n = Math.max(1, num(R.ipp.v)), tail = w.slice(-n);
        if (tail.length === n && tail.every(x => x.t.ipp < g.ipp * 0.98)) {
          let run = 0; for (let i = w.length - 1; i >= 0 && w[i].t.ipp < g.ipp * 0.98; i--) run++;
          const last = tail[n - 1].t.ipp, slow = people(L.sh).filter(([id, m]) => has(m.items) && (staffOf(D, id) || {}).team === 'packer').map(([id, m]) => [staffOf(D, id).name, ippOf(m, st, sh.name)]).sort((a, b) => a[1] - b[1]).slice(0, 2);
          add({ key: `ipp-${st.id}-${sh.name}-${L.date}`, rule: 'ipp', sev: last < g.ipp * 0.85 ? 3 : 2, storeId: st.id, title: `${sh.name} packing is slow`, why: `${S}. IPP ${Math.round(last)} against a target of ${g.ipp}, ${run} shifts in a row.${slow.length ? ` Slowest: ${slow.map(s => `${s[0]} ${Math.round(s[1])}`).join(', ')}.` : ''}`, act: { label: 'See the shift', go: 'report', storeId: st.id, date: L.date, shift: sh.name }, msg: `${S}, ${sh.name} shift: IPP was ${Math.round(last)}, target is ${g.ipp}. Please keep fast movers near the packing table and check who needs help today.` });
        }
      }
      if (R.ontime.on && L.t.ontime != null && L.t.ontime < g.ontime) add({ key: `ontime-${st.id}-${sh.name}-${L.date}`, rule: 'ontime', sev: L.t.ontime < g.ontime - 5 ? 3 : 2, storeId: st.id, title: `${fmt(L.t.late)} late orders in ${sh.name}`, why: `${S}, ${nice(L.date)}. ${L.t.ontime.toFixed(1)}% went out on time, target ${g.ontime}%.`, act: { label: 'See the shift', go: 'report', storeId: st.id, date: L.date, shift: sh.name }, msg: `${S}, ${sh.name} shift, ${nice(L.date)}: ${fmt(L.t.late)} orders went out late (${L.t.ontime.toFixed(1)}% on time, target ${g.ontime}%). Please tell me the reason and the plan for today.` });
      if (R.defects.on && L.t.per1000 != null && L.t.per1000 > g.defects) add({ key: `defects-${st.id}-${sh.name}-${L.date}`, rule: 'defects', sev: L.t.per1000 > g.defects * 1.5 ? 3 : 2, storeId: st.id, title: `Too many wrong items in ${sh.name}`, why: `${S}, ${nice(L.date)}. ${L.t.per1000.toFixed(1)} per 1,000 items, limit ${g.defects}.`, act: { label: 'See the shift', go: 'report', storeId: st.id, date: L.date, shift: sh.name }, msg: `${S}, ${sh.name} shift, ${nice(L.date)}: ${fmt(L.t.defects)} wrong, missing or damaged items (${L.t.per1000.toFixed(1)} per 1,000, limit ${g.defects}). Please scan every item and check each bag before sealing.` });
      if (R.short.on && L.t.attendance != null && L.t.attendance < num(R.short.v)) add({ key: `short-${st.id}-${sh.name}-${L.date}`, rule: 'short', sev: 2, storeId: st.id, title: `${sh.name} was short of staff`, why: `${S}, ${nice(L.date)}. ${L.t.here} of ${L.t.rostered} came (${Math.round(L.t.attendance)}%).`, act: { label: 'See attendance', go: 'staff', tab: 'attend', storeId: st.id }, msg: `${S}, ${sh.name} shift: only ${L.t.here} of ${L.t.rostered} came on ${nice(L.date)}. Please confirm who is coming next shift.` });
    }
    const lastDate = recent.filter(x => x.sh.done).map(x => x.date).pop();
    if (R.stock.on && lastDate) {
      const v = sum(recent.filter(x => x.date === lastDate).map(x => x.sh.stockLoss));
      if (v > g.stockLoss) add({ key: `stock-${st.id}-${lastDate}`, rule: 'stock', sev: v > g.stockLoss * 2 ? 3 : 2, storeId: st.id, title: `₹${fmt(v)} of stock lost in a day`, why: `${S}, ${nice(lastDate)}. Your limit is ₹${fmt(g.stockLoss)}.`, act: { label: 'See the store', go: 'store', storeId: st.id }, msg: `${S}: stock worth ₹${fmt(v)} was lost, expired or damaged on ${nice(lastDate)}. Limit is ₹${fmt(g.stockLoss)}. Please send the item list and check CCTV for the missing items.` });
    }
    // People
    for (const s of D.staff.filter(s => s.storeId === st.id && s.active !== false)) {
      if (R.absent.on) {
        const at = attendance(D, s.id, addDays(today, -10), today).days, ds = Object.keys(at).filter(d => at[d] !== 'O').sort();
        let run = 0; for (let i = ds.length - 1; i >= 0 && at[ds[i]] === 'A'; i--) run++;
        if (run >= num(R.absent.v)) add({ key: `absent-${s.id}-${ds[ds.length - 1]}`, rule: 'absent', sev: run > num(R.absent.v) ? 3 : 2, storeId: st.id, staffId: s.id, title: `${s.name} is absent ${run} days in a row`, why: `${S}, ${s.shift || ''} ${TEAM_ONE[s.team].toLowerCase()}. Arrange cover or call.`, act: { label: 'See attendance', go: 'staff', tab: 'attend', storeId: st.id }, msg: `Hi ${s.name}, you have been absent for ${run} days. Are you well? Please tell us today when you can come back.` });
      }
      if (R.warnings.on) {
        const n = warnCount(D, s.id);
        if (n >= num(D.cfg.warnLimit)) add({ key: `warn-${s.id}-${n}`, rule: 'warnings', sev: 3, storeId: st.id, staffId: s.id, title: `${s.name} has ${n} warnings`, why: `${S}. Your rule says termination after ${D.cfg.warnLimit}. Hear their side and write it down before you decide.`, act: { label: 'See warnings', go: 'staff', tab: 'warn', storeId: st.id } });
      }
      if (R.drop.on && RANKED.includes(s.team)) {
        const sc = recent.filter(x => x.sh.people && x.sh.people[s.id]).map(x => ({ d: x.date, v: (scoreShift(D, st, x.name, x.sh)[s.id] || {}).total })).filter(x => x.v != null);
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
      const last = addMonths(monthOf(today), -1);
      if (toDate(today).getDate() <= 15 && D.days.some(d => d.storeId === st.id && monthOf(d.date) === last) && !D.closed[`${st.id}_${last}`]) add({ key: `salary-${st.id}-${last}`, rule: 'salary', sev: 2, storeId: st.id, title: 'Last month’s salary is ready to check', why: `${S}. Check it, then close the month.`, act: { label: 'Open salary', go: 'money', tab: 'salary', storeId: st.id, month: last } });
    }
  }
  if (R.winners.on && [1, 2].includes(now.getDay())) {
    const from = addDays(weekStart(today), -7), to = addDays(from, 6);
    if (D.days.some(d => d.date >= from && d.date <= to)) add({ key: `win-${from}`, rule: 'winners', sev: 1, title: 'Last week’s winners are ready', why: 'Put the names on the board and share them with each team.', act: { label: 'See winners', go: 'staff', tab: 'rank', kind: 'week', week: from } });
  }
  const live = D.staff.filter(s => s.active !== false), sName = s => (storeOf(D, s.storeId) || {}).name || '';
  if (R.requests.on) for (const q of (D.replies || []).filter(q => q.kind === 'request' && !q.status)) { const s = staffOf(D, q.staffId); if (s) add({ key: `req-${q.id}`, rule: 'requests', sev: 3, storeId: s.storeId, staffId: s.id, title: `${s.name} asks for ${REQ[q.data.type] || 'help'}`, why: `${sName(s)}. ${reqLine(q)}`, act: { label: 'Answer', go: 'requests', storeId: s.storeId } }); }
  for (const s of live) {
    const L = (D.letters || {})[s.id], hit = replyFor(D, s.id, 'letter', L && L.id);
    if (R.letters.on && L && L.sentAt && !hit && (now - L.sentAt) / 864e5 >= num(R.letters.v)) add({ key: `letter-${L.id}`, rule: 'letters', sev: 2, storeId: s.storeId, staffId: s.id, title: `${s.name} has not accepted the offer letter`, why: `${sName(s)}. Sent on ${nice(iso(new Date(L.sentAt)))}.`, act: { label: 'Open letter', go: 'person', staffId: s.id }, msg: `Hi ${s.name}, your offer letter is waiting in the staff app. Please open More, then Offer letter, read it and accept it today.` });
    if (R.probation.on && s.joined && !s.confirmed) { const end = addMonthsTo(s.joined, num(s.probation || 3)), d = diffDays(today, end); if (d <= num(R.probation.v) && d > -30) add({ key: `prob-${s.id}-${end}`, rule: 'probation', sev: d < 0 ? 3 : 2, storeId: s.storeId, staffId: s.id, title: d < 0 ? `${s.name}'s probation is over` : `${s.name}'s probation ends in ${d} days`, why: `${sName(s)}. The letter promises a written answer: confirm, or extend by up to 3 months.`, act: { label: 'Decide', go: 'person', staffId: s.id } }); }
    if (R.docs.on && L && s.joined && diffDays(s.joined, today) >= num(R.docs.v)) { const miss = DOCS.filter(d => d.must && !(s.docs || {})[d.id]); if (miss.length) add({ key: `docs-${s.id}-${miss.length}`, rule: 'docs', sev: 1, storeId: s.storeId, staffId: s.id, title: `${s.name} has papers to give`, why: `${sName(s)}. Missing: ${miss.map(d => d.name).join(', ')}.`, act: { label: 'Open papers', go: 'person', staffId: s.id }, msg: `Hi ${s.name}, please bring these to the store: ${miss.map(d => d.name).join(', ')}.` }); }
    if (R.awol.on) { const at = attendance(D, s.id, addDays(today, -14), today).days, ds = Object.keys(at).filter(d => at[d] !== 'O').sort(); let run = 0; for (let i = ds.length - 1; i >= 0 && at[ds[i]] === 'A'; i--) run++; if (run > num(D.cfg.absentDays)) add({ key: `awol-${s.id}-${ds[ds.length - 1]}`, rule: 'awol', sev: 3, storeId: s.storeId, staffId: s.id, title: `${s.name} is over the absence limit`, why: `${sName(s)}. ${run} days without leave. Clause 8 of the letter allows ${D.cfg.absentDays}. Call them and hear the reason before you decide.`, act: { label: 'Open person', go: 'person', staffId: s.id } }); }
  }
  if (R.rulesok.on && D.policy && D.policy.at && (now - D.policy.at) / 864e5 >= num(R.rulesok.v)) { const no = live.filter(s => (s.joined || '') <= today && !replyFor(D, s.id, 'rules', `v${D.policy.v}`)); if (no.length) add({ key: `rules-${D.policy.v}-${no.length}`, rule: 'rulesok', sev: 1, title: `${no.length} ${no.length === 1 ? 'person has' : 'people have'} not agreed to the store rules`, why: no.slice(0, 4).map(s => s.name).join(', ') + (no.length > 4 ? ` and ${no.length - 4} more.` : '.'), act: { label: 'Open rules', go: 'policy' } }); }
  if (R.payday.on) { const last = addMonths(monthOf(today), -1), dd = num(D.cfg.payDay) - toDate(today).getDate(); if (dd <= 3 && dd >= -10) for (const st of D.stores.filter(s => s.active !== false)) { const c = D.closed[`${st.id}_${last}`]; if (!c || !c.rows) continue; const n = c.rows.filter(r => !(c.paid || {})[r.id]).length; if (n) add({ key: `payday-${st.id}-${last}-${dd < 0 ? 'late' : 'due'}`, rule: 'payday', sev: dd <= 1 ? 3 : 2, storeId: st.id, title: dd < 0 ? `Salary is late for ${n} people` : `Pay ${n} people by the ${ordinal(D.cfg.payDay)}`, why: `${st.name}. The letter promises salary on or before the ${ordinal(D.cfg.payDay)}.`, act: { label: 'Open salary', go: 'money', tab: 'salary', storeId: st.id, month: last } }); } }
  if (R.tasks.on) for (const t of D.tasks.filter(t => !t.done && t.due && t.due <= today)) add({ key: `task-${t.id}`, rule: 'tasks', sev: t.due < today ? 3 : 2, storeId: t.storeId, title: t.title, why: `${t.storeId && storeOf(D, t.storeId) ? storeOf(D, t.storeId).name + '. ' : ''}Task ${t.due < today ? 'was due ' + nice(t.due) : 'due today'}.`, act: { label: 'Open tasks', go: 'tasks' }, taskId: t.id });
  return out.sort((a, b) => b.sev - a.sev);
}

/* ---------- messages ---------- */
export function reportForm(D, st, date, shift) {
  const team = k => D.staff.filter(s => s.storeId === st.id && s.active !== false && s.team === k && (!s.shift || s.shift === shift));
  const L = [`SHIFT REPORT`, `Store: ${st.name}`, `Date: ${date}`, `Shift: ${shift}`, ``, `Late orders: `, `Cancelled: `, `Stock counted: `, `Stock wrong: `, `Stock loss Rs: `, `Penalty Rs: `];
  if (num((D.money[st.id] || {}).pct)) L.push('Sales Rs: ');
  const block = (k, head) => { const r = team(k); if (r.length) L.push('', head, ...r.map(s => `${s.name}: `)); };
  block('packer', 'PACKERS (items, orders, wrong)');
  block('putaway', 'PUTAWAY (units, wrong bin, % late)');
  const rest = [...team('si'), ...team('other')];
  if (rest.length) L.push('', 'OTHERS (P or A)', ...rest.map(s => `${s.name}: `));
  L.push('', 'Absent: write A. Half day: add H.');
  return L.join('\n');
}
const norm = s => String(s).toLowerCase().replace(/[^a-z0-9\u0900-\u097f\u0c00-\u0c7f ]/g, ' ').replace(/\s+/g, ' ').trim();
export function matchStaff(list, name) {
  const n = norm(name);
  if (!n) return null;
  const exact = list.filter(s => norm(s.name) === n);
  if (exact.length === 1) return exact[0];
  const part = list.filter(s => { const a = norm(s.name).split(' '), b = n.split(' '); return b.every(w => a.some(x => x === w || (w.length > 2 && x.startsWith(w)))); });
  return part.length === 1 ? part[0] : null;
}
// Reads the form above when it comes back filled in. Returns what it understood and what it did not.
export function readForm(D, st, text) {
  const out = { fields: {}, people: {}, unknown: [], date: null, shift: null };
  const list = D.staff.filter(s => s.storeId === st.id && s.active !== false);
  const F = [[/^late( orders)?$/, 'late'], [/^cancel/, 'cancelled'], [/^stock counted/, 'stockCounted'], [/^stock wrong|^stock not match|^stock mismatch/, 'stockWrong'], [/^stock loss/, 'stockLoss'], [/^penalt/, 'penalty'], [/^sales/, 'sales'], [/^(total )?orders( packed)?$/, 'orders'], [/^(total )?items( packed)?$/, 'items'], [/^(defects|wrong items|wrong)$/, 'defects']];
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/[*_]/g, '').trim();
    if (!line) continue;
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
      const k = s.team === 'packer' ? ['items', 'orders', 'defects'] : s.team === 'putaway' ? ['units', 'binErrors', 'latePct'] : [];
      k.forEach((x, j) => { if (ns[j] !== undefined) m[x] = Math.abs(num(ns[j])); });
    }
    out.people[s.id] = m;
  }
  return out;
}
export function dailyMessage(D, date, now) {
  const L = [`Daily report, ${toDate(date).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}`];
  for (const st of D.stores.filter(s => s.active !== false)) {
    const xs = eachShift(D, st.id, date, date).filter(x => x.sh.done).map(x => totals(D, st, x.name, x.sh)), g = targets(st);
    L.push('', `*${st.name}*`);
    if (!xs.length) { L.push('No report yet'); continue; }
    const T = k => sum(xs.map(t => t[k])), o = T('orders'), it = T('items'), hrs = T('hrs');
    const lateKnown = xs.some(t => t.late != null);
    L.push(`Orders: ${fmt(o)}${g.orders ? ` (target ${fmt(g.orders)})` : ''}`);
    if (lateKnown && o) L.push(`On time: ${(100 - (T('late') / o) * 100).toFixed(1)}%`);
    if (hrs && it) L.push(`IPP: ${Math.round(it / hrs)} (target ${g.ipp})`);
    if (it) L.push(`Wrong items: ${fmt(T('defects'))} (${((T('defects') / it) * 1000).toFixed(1)} per 1,000)`);
    L.push(`Staff present: ${T('here')} of ${T('rostered')}`);
    if (T('stockLoss')) L.push(`Stock loss: ₹${fmt(T('stockLoss'))}`);
    if (xs.length < shiftsOf(st).length) L.push(`${xs.length} of ${shiftsOf(st).length} shifts reported`);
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
export const REQ = { leave: 'leave', advance: 'an advance', correction: 'an attendance correction', other: 'help' };
export const ordinal = n => { n = num(n); const t = n % 100; return n + (t > 10 && t < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); };
export const addMonthsTo = (d, n) => { const x = toDate(d), day = x.getDate(); x.setDate(1); x.setMonth(x.getMonth() + n); x.setDate(Math.min(day, daysIn(iso(x).slice(0, 7)))); return iso(x); };
export const replyFor = (D, staffId, kind, ref) => (D.replies || []).filter(r => r.staffId === staffId && r.kind === kind && (ref === undefined || r.ref === ref)).sort((a, b) => b.ts - a.ts)[0];
export function reqLine(q) { const d = q.data || {}; return d.type === 'leave' ? `${nice(d.from)}${d.to && d.to !== d.from ? ` to ${nice(d.to)}` : ''}, ${diffDays(d.from, d.to || d.from) + 1} day${d.to && d.to !== d.from ? 's' : ''}. ${d.text || ''}`.trim() : d.type === 'advance' ? `₹${fmt(num(d.amount))}. ${d.text || ''}`.trim() : d.type === 'correction' ? `${nice(d.from)}: ${d.text || ''}` : d.text || ''; }
export const onLeave = (D, staffId, date) => (D.replies || []).find(q => q.staffId === staffId && q.kind === 'request' && q.status === 'yes' && q.data.type === 'leave' && date >= q.data.from && date <= (q.data.to || q.data.from));
export const leaveUsed = (D, staffId, year) => sum((D.replies || []).filter(q => q.staffId === staffId && q.kind === 'request' && q.status === 'yes' && q.data.type === 'leave' && q.data.paid !== false && String(q.data.from).startsWith(year)).map(q => diffDays(q.data.from, q.data.to || q.data.from) + 1));
// The mark a new report starts with, so approved leave and weekly offs fill themselves in.
export const firstMark = (D, s, date) => { const l = onLeave(D, s.id, date); return l ? (l.data.paid === false ? 'A' : 'L') : has(s.off) && s.off !== '' && toDate(date).getDay() === num(s.off) ? 'O' : 'P'; };

/* ---------- what each person sees in the staff app ----------
   One private record per person. The admin app writes it again whenever something changes,
   and it holds nothing about anyone else except the names on the winners board. */
export function buildFeeds(D, today) {
  const out = {}, m0 = monthOf(today), months = [m0, addMonths(m0, -1)], w0 = weekStart(today), cfg = D.cfg;
  for (const st of D.stores) {
    const R = months.map(m => rank(D, { storeId: st.id, ...monthRange(m), today })), W = [w0, addDays(w0, -7)].map(w => [w, rank(D, { storeId: st.id, from: w, to: addDays(w, 6), today, kind: 'week' })]);
    const P = months.map((m, i) => { const c = D.closed[`${st.id}_${m}`]; return c && c.rows ? { rows: c.rows, shut: c } : { rows: payroll(D, st.id, m, i ? null : today).rows }; });
    const marks = {};
    for (const { date, name, sh } of eachShift(D, st.id, `${months[1]}-01`, today)) { const sc = scoreShift(D, st, name, sh); for (const [id, m] of people(sh)) if (m.a) (marks[id] ??= {})[date] = [m.a, sc[id] ? Math.round(sc[id].total * 10) / 10 : null, num(m.ot)]; }
    for (const s of D.staff.filter(s => s.storeId === st.id && s.active !== false)) {
      const shift = shiftsOf(st).find(x => x.name === s.shift) || shiftsOf(st)[0], L = (D.letters || {})[s.id], got = L && replyFor(D, s.id, 'letter', L.id);
      const mine = (groups, money) => { const g = groups.find(g => g.rows.some(r => r.id === s.id)); if (!g) return null; const r = g.rows.find(r => r.id === s.id), wins = g.rows.filter(x => x.wins), cut = wins.length >= cfg.winners ? wins[wins.length - 1].avg : num(cfg.minScore);
        return { rank: r.rank, of: g.rows.length, avg: Math.round(r.avg * 10) / 10, shifts: r.shifts, wins: r.wins, why: r.why, group: [g.team, g.shift], prize: num(cfg.incentive[Math.min(wins.length, cfg.winners - 1)]), gap: r.wins ? 0 : Math.max(0, Math.round((cut - r.avg) * 10) / 10), top: wins.map(x => [x.name, Math.round(x.avg * 10) / 10, x.id === s.id ? 1 : 0]), ...(money ? { amount: r.amount, parts: Object.entries(r.parts).map(([k, p]) => [k, Math.round((p.val / r.shifts) * 10) / 10, Math.round(p.max / r.shifts)]) } : {}) }; };
      out[s.id] = JSON.parse(JSON.stringify({
        id: s.id, name: s.name, team: s.team, job: s.job || TEAM_ONE[s.team], shift: shift.name, time: [shift.start, shift.end], store: st.name, storeId: st.id, off: has(s.off) && s.off !== '' ? num(s.off) : null, joined: s.joined || '', confirmed: !!s.confirmed,
        ipp: targets(st).ipp, days: marks[s.id] || {}, week: W.map(([w, g]) => ({ from: w, ...(mine(g) || { none: 1 }) })),
        months: Object.fromEntries(months.map((m, i) => { const p = P[i].rows.find(r => r.id === s.id); return [m, { score: mine(R[i], true), pay: p ? { base: p.base, cut: p.cut, ot: p.ot, incentive: p.incentive, pf: p.pf, esi: p.esi, pt: p.pt || 0, advance: p.advance, net: p.net, rate: p.rate, mode: p.mode, at: p.at } : null, final: !!P[i].shut, paid: (P[i].shut && (P[i].shut.paid || {})[s.id]) || null }]; })),
        warnings: D.warnings.filter(w => w.staffId === s.id && !w.cleared).sort((a, b) => a.date.localeCompare(b.date)).map(w => ({ id: w.id, type: w.type, date: w.date, note: w.note || '' })),
        letter: L && L.sentAt ? { id: L.id, sentAt: L.sentAt, fields: L.fields, done: got ? got.ts : null } : null,
        docs: s.docs || {}, leave: { of: num(cfg.casual), used: leaveUsed(D, s.id, today.slice(0, 4)) },
        rules: { incentive: cfg.incentive.slice(0, cfg.winners).map(num), minScore: num(cfg.minScore), minShifts: num(cfg.minShifts), warnLimit: num(cfg.warnLimit), payDay: num(cfg.payDay) },
      }));
    }
  }
  return out;
}
export const noticeFor = (n, f) => { const t = n.to || {}; return (!t.staffId || t.staffId === f.id) && (!t.storeId || t.storeId === f.storeId) && (!t.team || t.team === f.team) && (!t.shift || t.shift === f.shift); };
export const audience = (D, to) => D.staff.filter(s => s.active !== false && noticeFor({ to }, { id: s.id, storeId: s.storeId, team: s.team, shift: s.shift }));
