/* Two calendars in one picture.
   Zepto pays for the 1st to the last day of a month, and that money comes by the 5th of the next one. The profit and the salaries are both in it.
   Staff are paid for the 21st to the 20th, by the 6th. So the November salaries still hold some days of October, and the last ten days of November are paid only in January.
   Here the profit of a month is what Zepto pays for its days, less the salary earned on the same days. Each rupee of a salary list is counted in exactly one month:
   the days after the 20th in the month they were worked, the rest of the list in the month it is named after. Bonuses and the notice of a final pay stay with the list.
   Only numbers here. The screens are in bank.js, and core.js still makes every salary list. */
import * as C from './core.js';

const { num, has, sum, addMonths, daysIn, monthOf, payEnd, paySpan, payDate, payMonth } = C;
// The day of the next month by which Zepto's money comes. The owner can change it with the salary rules.
export const ZEPTO_DAY = 5;
export const comesBy = (cfg, m) => `${addMonths(m, 1)}-${String(Math.min(28, Math.max(1, Math.round(num((cfg || {}).zeptoDay)) || ZEPTO_DAY))).padStart(2, '0')}`;
// The GST of an invoice goes to the government by the 20th of the month after its date.
export const gstBy = v => `${addMonths(monthOf(v.date), 1)}-20`;

/* What staff earned from the 21st to the last day of month `m`, or up to `upto`. It is paid with the list of the month after, so this money has to stay in the bank till then. */
export function owed(D, storeId, m, upto, since) {
  const n = addMonths(m, 1), sp = paySpan(D.cfg, n), end = `${m}-${daysIn(m)}`, to = upto && upto < end ? upto : end, out = { from: since && since > sp.from ? since : sp.from, to, by: payDate(D.cfg, n), sum: 0 };
  return out.from > to ? out : { ...out, sum: sum(C.payroll(D, storeId, n, to, since, sp).rows.map(r => r.cost - num(r.bonus) + num(r.fine))) };
}
// The salary list of a month as the Salary page has it: the closed one, or the one that follows the reports.
export const listOf = (D, storeId, m, today) => { const c = D.closed[`${storeId}_${m}`]; return c && c.rows ? { ...c.totals, rows: c.rows, shut: true } : C.payroll(D, storeId, m, m >= payMonth(D.cfg, today) ? today : null); };

/* The salary for the days of one month, in its two parts: `first` is in the list paid on the next 6th, `last` waits for the one after.
   `before` is the part of that list which was earned in the month before, and is counted there. A list typed by hand is used as it is. */
function salaryOf(D, p, today) {
  const { cfg } = D, id = p.st.id, m = p.month, sp = paySpan(cfg, m), open = p.current && !p.bill, part = !p.bill && p.begin > `${m}-01`, upto = open ? p.asOf : p.current ? today : null, since = part ? p.begin : undefined, short = !!upto && upto <= sp.to;
  const hand = !!p.bill && has(p.bill.hand), L = hand ? null : !part && !(open && short) ? listOf(D, id, m, today) : C.payroll(D, id, m, short ? upto : null, since), list = hand ? num(p.bill.hand) : num(L.cost);
  const old = part || !payEnd(cfg) ? 0 : Math.min(list, owed(D, id, addMonths(m, -1)).sum), last = owed(D, id, m, upto, since);
  return { list, before: old, last, first: { from: part ? p.begin : old || !payEnd(cfg) ? `${m}-01` : sp.from, to: short ? upto : sp.to, by: payDate(cfg, m), sum: list - old }, sum: list - old + last.sum };
}

/* The profit of a store in a month, for every screen. Zepto's bill can be there while the salaries of that month are not in the app: what it pays is then not called profit (`noSal`).
   An estimate from an older bill counts more days than there are store reports, so "on each order" is one day's profit by one day's orders. */
export function profit(D, storeId, m, today) {
  const p = C.profit(D, storeId, m, today), w = salaryOf(D, p, today); if (p.bill && !has(p.bill.hand) && !(w.list > 0) && !(w.last.sum > 0 && (p.st.launch || '') > paySpan(D.cfg, m).to)) return { ...p, ready: false, noSal: true, work: w };
  const more = w.sum - p.salary, get = p.profit - more, grow = p.frac && p.frac < 1 && !p.bill, dim = daysIn(m), each = p.perOrderIn - (p.orders ? (p.loss + p.penalty) / p.orders : 0);
  const steady = (p.frac ? w.sum / p.frac : 0) + sum(p.fixed.map(c => c.full)) + sum(p.extra.map(c => c.amount)) - num((D.money[storeId] || {}).fixed);
  return { ...p, salary: w.sum, costs: p.costs + more, profit: get, projected: grow ? get / p.frac : get, breakEven: p.breakEven == null ? null : Math.max(0, Math.ceil(steady / each / dim)), perOrder: p.was && p.frac && p.perDay ? get / (p.frac * dim) / p.perDay : p.orders ? get / p.orders : null, work: w };
}

/* The way of the money of one month, by date: Zepto's money in, the salaries out, the GST to the government, the other costs, and what has to wait for the next salaries.
   With Zepto's bill, `keep` is what is left for the owner: the profit, less any income tax that Zepto cut. Before the bill the money in is an estimate, or not known (null). */
export function path(D, storeId, m, today, p = profit(D, storeId, m, today)) {
  const { cfg } = D, x = p.cash, b = p.bill, sp = paySpan(cfg, m), L = listOf(D, storeId, m, today), hand = !!b && has(b.hand), rows = L.rows.filter(r => r.net > 0), Z = C.monthPaid(D, storeId, m, rows), v = C.invoiceFor(D, storeId, m);
  const full = b ? null : p.was ? num(p.was.net) : p.ready && p.frac ? p.income / p.frac : null;
  // The days after the 20th that are worked by now, also when the profit of this month is counted from a later day.
  const last = b ? p.work.last : owed(D, storeId, m, m === monthOf(today) ? today : null);
  const pay = x && !p.noSal ? { sum: x.wages, given: x.given, left: x.left } : { sum: num(L.net) + num(L.advance) + num(L.incPaid), given: Z.sum + num(L.advance) + num(L.incPaid), left: Z.left };
  return {
    p, m, days: { from: `${m}-01`, to: `${m}-${daysIn(m)}` },
    zepto: { by: comesBy(cfg, m), sum: x ? x.came : full == null ? null : C.billGst(D, storeId, full).total, sure: !!b, was: p.was, got: x ? x.got : null, tds: x ? x.tds : 0, gap: x ? x.gap : 0 },
    pay: { ...sp, by: payDate(cfg, m), ...pay, n: Z.n, done: Z.done, waiting: hand ? 0 : Z.waiting, hand, none: !hand && !(num(L.cost) > 0), run: today <= sp.to, shut: !!L.shut },
    gst: x ? { sum: x.gst, by: v ? gstBy(v) : null, done: b.gstDone || null } : null, dues: x && !p.noSal ? x.dues : 0, other: x ? x.other : 0,
    before: p.work.before, last, keep: x && !p.noSal ? C.r2(x.own + p.work.before - p.work.last.sum) : null,
  };
}

/* The next dates for the money of a store, the nearest first: Zepto's payout, the salaries and the GST. What is late stays on the list until it is marked as done. */
export function ahead(D, storeId, today) {
  const now = monthOf(today), out = [], had = m => D.days.some(d => d.storeId === storeId && monthOf(d.date) === m), late = d => d < today;
  for (const m of [addMonths(now, -2), addMonths(now, -1), now]) {
    const p = profit(D, storeId, m, today), w = path(D, storeId, m, today, p); if (p.bill ? !p.bill.got : w.zepto.by >= today && had(m)) out.push({ k: 'zepto', m, by: w.zepto.by, sum: w.zepto.sum, sure: w.zepto.sure, late: late(w.zepto.by) });
    if (w.gst && !w.gst.done && w.gst.by && w.gst.sum) out.push({ k: 'gst', m, by: w.gst.by, sum: w.gst.sum, sure: true, late: late(w.gst.by) });
  }
  for (const m of [addMonths(payMonth(D.cfg, today), -1), payMonth(D.cfg, today)]) {
    const L = listOf(D, storeId, m, today), Z = C.monthPaid(D, storeId, m, L.rows.filter(r => r.net > 0)), by = payDate(D.cfg, m), b = C.billOf(D, storeId, m); if (!(L.net > 0) || !Z.waiting || (b && has(b.hand))) continue;
    out.push({ k: 'pay', m, by, sum: Z.left, n: Z.waiting, of: Z.n, sure: today > paySpan(D.cfg, m).to, late: late(by), ...paySpan(D.cfg, m) }); if (!late(by)) break;
  }
  return out.sort((a, b) => a.by.localeCompare(b.by) || (a.k === 'zepto' ? -1 : 1));
}
