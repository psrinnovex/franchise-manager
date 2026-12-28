/* What Zepto pays the franchise for each person of the staff, next to what that person costs. Only numbers here, the screens are in saving.js.
   D.money[store].man = {r: {team: {pay: ₹ a month, att: attendance bonus ₹ on top}}, leave: true when Zepto also pays for paid leave, from, hist: [{from, r, leave}]}
   It is in `money`, which only owners can read. No staff, shift incharge or store manager ever gets it, and nothing of it goes into a feed.
   The files of the app are public, so no real amount is ever written in the code, also not as a first value of the form.

   Zepto's side follows the marks of the salary list, so both sides are about the same days:
   - A month is the whole amount. A day is the amount ÷ the days of that month. Days worked and weekly offs count, half a day is half, an absence is nothing. A day that nobody reported counts on neither side: we pay nothing for it, and Zepto's report has nothing to pay for either.
   - The attendance bonus is lost with one absence. Part of a month has its part of it. While a salary month is running, its days to come count for the bonus on both sides, because the salary list has the whole bonus from the first day.
   - Zepto's report has nothing to pay for a day of leave, so leave is a day away for Zepto, also when we pay it. The owner can say that Zepto pays it too.
   - Someone on Zepto's payroll is paid by Zepto directly: nothing comes to us for those days, and their prizes are still our cost.
   Our side is the `cost` of the salary list, to the rupee. */
import * as C from './core.js';
import { earned } from './books.js';
const { num, has, sum, addDays, diffDays, datesIn, monthRange, paySpan, payMonth, addMonths, TEAMS } = C;

/* ---------- the rates of a store ---------- */
const tidy = r => Object.fromEntries(TEAMS.filter(t => num(((r || {})[t] || {}).pay) > 0).map(t => [t, { pay: num(r[t].pay), att: num(r[t].att) }]));
const manOf = (D, storeId) => ((D.money || {})[storeId] || {}).man || null;
export const versions = man => (man && man.r ? [...(man.hist || []), { from: man.from || '', r: man.r, leave: !!man.leave }] : []).sort((a, b) => (a.from || '').localeCompare(b.from || ''));
// The rates of a day. Before the first date there are none, unless they hold from the beginning.
export const ratesAt = (D, storeId, date) => versions(manOf(D, storeId)).filter(v => (v.from || '') <= date).pop() || null;
export const rateFor = (D, storeId, team, date) => (v => (v && v.r[team]) || null)(ratesAt(D, storeId, date));
export const hasRates = (D, storeId) => versions(manOf(D, storeId)).some(v => Object.keys(v.r).length);
// Are two versions the same amounts? The database keeps the parts in its own order, so they are put in one order first.
export const sameRates = (a, b) => JSON.stringify([tidy(a.r), !!a.leave]) === JSON.stringify([tidy(b.r), !!b.leave]);
// New rates from a day on. The days before it keep the old ones. Without a day ('') a mistake is corrected from the beginning.
// The same rates with another day move their start. With no day given at all (undefined) the same rates stay as they are.
export function newRates(old, r, leave, from) {
  const L = versions(old), next = { r: tidy(r), leave: !!leave }, last = L[L.length - 1]; if (!last) return { ...next, from: '', hist: [] };
  const same = sameRates(last, next); if (same && from == null) return { ...next, from: last.from || '', hist: L.slice(0, -1) };
  const hist = from ? (same ? L.slice(0, -1) : L).filter(v => (v.from || '') < from) : []; let start = hist.length ? from : ''; while (hist.length && sameRates(hist[hist.length - 1], next)) start = hist.pop().from || '';
  return { ...next, from: start, hist };
}

/* ---------- one person ---------- */
/* What Zepto gives for one person in these days: base + att = give. `rate` is the newest amount, or null when Zepto has none for this work.
   lost: the bonus that went with an absence. paid, away, off: days that Zepto pays, days away, and those of them that are leave which we pay. */
export function fromZepto(D, s, span, asOf, since, whole) {
  const dim = diffDays(span.from, span.to) + 1, L = versions(manOf(D, s.storeId)), first = [span.from, since || '', C.payFromOf(D, s), s.joined || ''].sort()[3], end0 = [span.to, asOf || span.to, s.left || span.to].sort()[0], [from, to] = first <= end0 ? C.ourDays(s, first, end0) : [first, end0];
  const out = { rate: ((L.filter(v => (v.from || '') <= (to < from ? end0 : to)).pop() || {}).r || {})[s.team] || null, base: 0, att: 0, lost: 0, give: 0, paid: 0, away: 0, off: 0, dim, from, to }; if (from > to || !L.length) return out;
  const { days } = C.attendance(D, s.id, from, to); let bonus = 0, i = -1;
  for (const d of datesIn({ from, to })) {
    while (i + 1 < L.length && (L[i + 1].from || '') <= d) i++; const v = L[i], q = v && v.r[s.team], a = days[d]; if (!q || !a) continue;
    const gone = a === 'A' || a === 'U' || (a === 'L' && !v.leave), n = gone ? 0 : a === 'H' ? 0.5 : 1; if (gone) { out.away++; if (a === 'L') out.off++; }
    out.paid += n; out.base += (num(q.pay) / dim) * n; bonus += num(q.att) / dim;
  }
  if (whole && out.paid) { const [, end] = C.ourDays(s, first, [span.to, s.left || span.to].sort()[0]); if (end > to) for (const d of datesIn({ from: addDays(to, 1), to: end })) bonus += num((rateFor(D, s.storeId, s.team, d) || {}).att) / dim; }
  out.base = Math.round(out.base); bonus = Math.round(bonus); if (out.away) out.lost = bonus; else out.att = bonus; out.give = out.base + out.att; return out;
}

/* ---------- a list of people ---------- */
/* One line for each row of a salary list. kind: 'ok', 'none' (Zepto has no amount for this work), 'zepto' (on Zepto's payroll), 'open' (no salary set yet, so Zepto's side is left out: it would look like money saved). */
function lineOf(D, storeId, r, span, asOf, since, whole) {
  const s = C.staffOf(D, r.id) || { id: r.id, storeId, team: r.team }, z = fromZepto(D, { ...s, storeId, team: r.team }, span, asOf, since, whole), kind = r.zepto === 1 ? 'zepto' : r.noPay ? 'open' : z.rate ? 'ok' : 'none';
  const x = kind === 'ok' ? z : { ...z, base: 0, att: 0, lost: 0, give: 0 }, cost = num(r.cost), prize = num(r.incentive), ot = num(r.ot), more = num(r.extra) + num(r.bonus) + Math.max(0, num(r.notice)), er = num(r.er), less = num(r.less) + num(r.fine) + Math.max(0, -num(r.notice));
  return { id: r.id, name: r.name, team: r.team, storeId, kind, half: r.zepto === 2, z: x, give: x.give, cost, left: x.give - cost, sal: cost - prize - ot - more - er + less, prize, ot, more, er, less, r };
}
const T = (L, k) => sum(L.map(x => x[k])), Z = (L, k) => sum(L.map(x => x.z[k]));
export const totals = L => ({ n: L.length, give: T(L, 'give'), base: Z(L, 'base'), att: Z(L, 'att'), lost: Z(L, 'lost'), cost: T(L, 'cost'), left: T(L, 'left'), sal: T(L, 'sal'), prize: T(L, 'prize'), ot: T(L, 'ot'), more: T(L, 'more'), er: T(L, 'er'), less: T(L, 'less'), open: L.filter(x => x.kind === 'open').length, zepto: L.filter(x => x.kind === 'zepto').length, none: L.filter(x => x.kind === 'none').length, off: sum(L.filter(x => x.kind === 'ok').map(x => x.z.off)), short: L.filter(x => x.left < 0).length });
// The same people by the work they do, in the usual order.
export const byTeam = L => TEAMS.map(t => ({ team: t, L: L.filter(x => x.team === t) })).filter(x => x.L.length).map(x => ({ team: x.team, ...totals(x.L) }));

/* A salary month: `list` is the salary list as the Salary page has it, so what we pay is the same there and here. Each person has the days of their own salary month: housekeeping and security the month of the calendar. */
export function saving(D, storeId, m, today, list) {
  const span = paySpan(D.cfg, m), asOf = m >= payMonth(D.cfg, today) ? today : null, rows = list.rows.map(r => lineOf(D, storeId, r, paySpan(C.cfgOf(D, r), m), today, null, true)); return { storeId, m, span, run: !!asOf && asOf <= span.to, on: versions(manOf(D, storeId)).some(v => (v.from || '') <= span.to), rows, ...totals(rows) };
}

/* A whole month in which everyone comes every day, with the people, salaries and rates of today. Worked out by the same salary rules, on a made-up month: at work each day, and off on Sundays.
   Prizes, overtime and one-time bonuses are not in it. */
export function wholeMonth(D, storeId, today) {
  const st = C.storeOf(D, storeId), m = payMonth(D.cfg, today), span = paySpan(D.cfg, m), old = manOf(D, storeId), v = ratesAt(D, storeId, today) || versions(old)[0], team = D.staff.filter(s => s.storeId === storeId && s.active !== false && (!s.joined || s.joined <= today) && (!s.left || s.left >= today));
  const staff = team.map(({ left, joined, ...s }) => (C.zeptoPaid(s) ? (s.rollFrom > today ? { ...s, roll: '', rollFrom: '' } : { ...s, rollFrom: '' }) : s.rollFrom > today && 'roll' in s ? { ...s, roll: 'zepto', rollFrom: '' } : { ...s, rollFrom: '' }));
  const days = datesIn(span).map(date => { const off = C.toDate(date).getDay() === 0; return { id: `${storeId}_${date}`, storeId, date, att: Object.fromEntries(staff.map(s => [s.id, { a: off ? 'O' : 'P', z: off ? 'WO' : 'P', p: off ? 0 : 1 }])) }; });
  const E = { ...D, stores: [{ ...st, payFrom: '', since: '' }], staff, days, pay: Object.fromEntries(staff.map(s => [s.id, { ...((D.pay || {})[s.id] || {}), ...C.rateOn((D.pay || {})[s.id] || {}, today), from: '', hist: [] }])), money: { [storeId]: { man: v ? { r: v.r, leave: v.leave } : null } }, advances: [], replies: [], rosters: {}, final: {}, closed: {}, wins: {} };
  const rows = staff.map(s => lineOf(E, storeId, C.payrollRow(E, s, m, null, null, undefined, span), span, null)).sort((a, b) => TEAMS.indexOf(a.team) - TEAMS.indexOf(b.team) || a.name.localeCompare(b.name)); return { storeId, m, span, on: !!v, rows, ...totals(rows) };
}

/* The same for a month of the calendar, which is what Zepto's bill and the profit are about. `p` is the profit of books.js. With a bill its salary is the whole list of the 21st to the 20th, so the salary for the days of this month is worked out here (`earned`).
   Null when it cannot be said: no rates, a salary list typed by hand, or no salary in the app. `bill`: what Zepto's own bill has for staff, next to what the rates give. */
export function inMonth(D, storeId, m, today, p) {
  if (!p || !p.work || (p.bill && has(p.bill.hand)) || p.noSal) return null; const { from, to: last } = monthRange(m); if (!versions(manOf(D, storeId)).some(v => (v.from || '') <= last)) return null; const cost = p.bill ? earned(D, p, today).sum : p.work.sum; if (!(cost > 0)) return null;
  const upto = p.current ? (p.bill ? today : p.asOf) : null, since = !p.bill && p.begin > from ? p.begin : undefined, L = C.payroll(D, storeId, m, upto, since, { from, to: last }).rows.map(r => lineOf(D, storeId, r, { from, to: last }, upto, since)), t = totals(L); if (!t.give) return null;
  const start = [from, since || '', C.payFrom(D, storeId)].sort()[2], b = p.bill, plus = (b && b.plus) || {}, minus = (b && b.minus) || {}, on = num(plus.man) + num(plus.inc) - num(minus.manr);
  return { from: start, to: upto && upto < last ? upto : last, give: t.give, base: t.base, att: t.att, cost, left: t.give - cost, open: t.open, bill: b && num(plus.man) ? { man: num(plus.man), inc: num(plus.inc), back: num(minus.manr), sum: on, gap: on - t.give, part: start > from } : null };
}
