/* Two calendars in one picture.
   Zepto pays for the 1st to the last day of a month, and that money comes by the 5th of the next one.
   Staff are paid for the 21st to the 20th, by the 6th. The list has the name of the month it ends in.
   The final profit of a month, once Zepto's bill is in, as the owner asked on 28 December 2026: the final net payout on the bill, less the salaries that are paid for that month (its whole list, 21 October to 20 November
   for November), less the costs that were added. So it can be checked by hand against the Salary page. The days after the 20th are in the next list, and come off the next bill. Each list is counted once.
   Housekeeping and security are paid for the month of the calendar, like Zepto pays, so all their days are in the list of the same month (`sup`) and nothing of theirs waits for the next one.
   Before the bill it is an estimate of the days so far, so the salary in it is for those same days (`earned`).
   Only numbers here. The screens are in bank.js, and core.js still makes every salary list. */
import * as C from './core.js';

const { num, has, sum, addMonths, daysIn, monthOf, payEnd, paySpan, payDate, payMonth } = C;
// The day of the next month by which Zepto's money comes. The owner can change it with the salary rules.
export const ZEPTO_DAY = 5;
export const comesBy = (cfg, m) => `${addMonths(m, 1)}-${String(Math.min(28, Math.max(1, Math.round(num((cfg || {}).zeptoDay)) || ZEPTO_DAY))).padStart(2, '0')}`;
// The GST of an invoice goes to the government by the 20th of the month after its date.
export const gstBy = v => `${addMonths(monthOf(v.date), 1)}-20`;

// Housekeeping and security in a store whose other staff have the 21st to the 20th: their days, and what is theirs in a salary list.
const isSup = (D, r) => payEnd(D.cfg) > 0 && C.isSupport(r), supOf = (D, m, L, get = r => num(r.cost)) => ({ ...C.monthRange(m), by: payDate(D.cfg, m), sum: sum(L.rows.filter(r => isSup(D, r)).map(get)) });

/* What staff earned from the 21st to the last day of month `m`, or up to `upto`. It is paid with the list of the month after, so this money has to stay in the bank till then. */
export function owed(D, storeId, m, upto, since) {
  const n = addMonths(m, 1), sp = paySpan(D.cfg, n), end = `${m}-${daysIn(m)}`, to = upto && upto < end ? upto : end, out = { from: since && since > sp.from ? since : sp.from, to, by: payDate(D.cfg, n), sum: 0 };
  return out.from > to ? out : { ...out, sum: sum(C.payroll(D, storeId, n, to, since, sp).rows.filter(r => !isSup(D, r)).map(r => r.cost - num(r.bonus) + num(r.fine))) };
}
// The salary list of a month as the Salary page has it: the closed one, or the one that follows the reports.
export const listOf = (D, storeId, m, today) => C.shutList(D, storeId, m, today) || C.payroll(D, storeId, m, today);

/* The salary for the days of one month, in its two parts: `first` is in the list paid on the next 6th, `last` waits for the one after.
   The part of that list which was earned in the month before is not in it. `sup` is for housekeeping and security, all of it in the list of this month. */
export function earned(D, p, today) {
  const { cfg } = D, id = p.st.id, m = p.month, sp = paySpan(cfg, m), open = p.current && !p.bill, part = !p.bill && p.begin > `${m}-01`, upto = open ? p.asOf : p.current ? today : null, since = part ? p.begin : undefined, short = !!upto && upto <= sp.to;
  // A store that starts part way through the month: only the days from then on (`from`), also for someone who left, whose final pay has the days before it too. When it starts after the 20th, nothing of it is in the list of this month.
  const from = span => C.payroll(D, id, m, upto, since, span).rows, L = part ? { rows: [...(since > sp.to ? [] : from(sp).filter(r => !isSup(D, r))), ...from(C.monthRange(m)).filter(r => isSup(D, r))] } : open && short ? C.payroll(D, id, m, upto, since, undefined, true) : listOf(D, id, m, upto || today);
  const q = supOf(D, m, L), sup = { ...q, from: part ? p.begin : q.from, to: upto && upto < q.to ? upto : q.to }, list = (part ? sum(L.rows.map(r => num(r.cost))) : num(L.cost)) - sup.sum;
  const old = part || !payEnd(cfg) ? 0 : Math.min(list, owed(D, id, addMonths(m, -1)).sum), last = owed(D, id, m, upto, since);
  return { list: list + sup.sum, last, sup, first: { from: part ? p.begin : old || !payEnd(cfg) ? `${m}-01` : sp.from, to: short ? upto : sp.to, by: payDate(cfg, m), sum: list - old }, sum: list - old + last.sum + sup.sum };
}
// With Zepto's bill: the whole salary list of the month, or the total that was typed by hand. Nothing of it waits.
function paidFor(D, p, today) {
  const sp = paySpan(D.cfg, p.month), sum = p.salary, by = payDate(D.cfg, p.month), sup = supOf(D, p.month, has(p.bill.hand) ? { rows: [] } : p.pay); return { list: sum, hand: has(p.bill.hand), sup: { ...sup, to: today < sup.to ? today : sup.to }, first: { from: sp.from, to: today < sp.to ? today : sp.to, by, sum }, last: { from: sp.to, to: sp.to, by, sum: 0 }, sum };
}

/* The profit of a store in a month, for every screen. Zepto's bill can be there while the salaries of that month are not in the app: what it pays is then not called profit (`noSal`).
   When only housekeeping and security are in that list, the salaries are not in the app either: theirs start with the 1st, those of everyone else with the 21st.
   `early`: the store opened after the 20th, so no list has the name of this month, and its first days are in the next one.
   An estimate from an older bill counts more days than there are store reports, so "on each order" is one day's profit by one day's orders. */
export function profit(D, storeId, m, today) {
  const p = C.profit(D, storeId, m, today); if (p.bill) { const w = paidFor(D, p, today), none = !w.hand && !(w.sum - w.sup.sum > 0), early = none && (p.st.launch || '') > paySpan(D.cfg, m).to; return none && !early ? { ...p, ready: false, noSal: true, work: w } : { ...p, early, work: w }; }
  const w = earned(D, p, today), more = w.sum - p.salary, get = p.profit - more, grow = p.frac && p.frac < 1, dim = daysIn(m), each = p.perOrderIn - (p.orders ? (p.loss + p.penalty) / p.orders : 0);
  const steady = (p.frac ? w.sum / p.frac : 0) + sum(p.fixed.map(c => c.full)) + sum(p.extra.map(c => c.amount)) - num((D.money[storeId] || {}).fixed);
  return { ...p, salary: w.sum, costs: p.costs + more, profit: get, projected: grow ? get / p.frac : get, breakEven: p.breakEven == null ? null : Math.max(0, Math.ceil(steady / each / dim)), perOrder: p.was && p.frac && p.perDay ? get / (p.frac * dim) / p.perDay : p.orders ? get / p.orders : null, work: w };
}

/* The way of the money of one month, by date: Zepto's money in, the salaries out, the GST to the government and the other costs.
   With Zepto's bill, `keep` is what is left for the owner: the final profit, less any income tax that Zepto cut. Before the bill the money in is an estimate, or not known (null). */
export function path(D, storeId, m, today, p = profit(D, storeId, m, today)) {
  const { cfg } = D, x = p.cash, b = p.bill, sp = paySpan(cfg, m), L = listOf(D, storeId, m, today), hand = !!b && has(b.hand), v = C.invoiceFor(D, storeId, m);
  // Everyone but housekeeping and security, and those: each with their own days.
  const part = R => { const Z = C.monthPaid(D, storeId, m, R.filter(r => r.net > 0)), pre = sum(R.map(r => num(r.advance) + num(r.incPaid))); return { sum: sum(R.map(r => num(r.net))) + pre, given: Z.sum + pre, left: Z.left, n: Z.n, done: Z.done, waiting: Z.waiting, cost: sum(R.map(r => num(r.cost))) }; };
  const Z = part(L.rows.filter(r => !isSup(D, r))), S = part(L.rows.filter(r => isSup(D, r))), cal = C.monthRange(m);
  const full = b ? null : p.was ? num(p.was.net) : p.ready && p.frac ? p.income / p.frac : null;
  // Before the bill: the days after the 20th that are worked by now. They are in the next list, and come off the next bill.
  const last = b ? p.work.last : owed(D, storeId, m, m === monthOf(today) ? today : null);
  const pay = hand ? { sum: x.wages, given: x.given, left: x.left } : { sum: Z.sum, given: Z.given, left: Z.left };
  return {
    p, m, days: { from: `${m}-01`, to: `${m}-${daysIn(m)}` },
    zepto: { by: comesBy(cfg, m), sum: x ? x.came : full == null ? null : C.billGst(D, storeId, full).total, sure: !!b, was: p.was, got: x ? x.got : null, tds: x ? x.tds : 0, gap: x ? x.gap : 0 },
    pay: { ...sp, by: payDate(cfg, m), ...pay, n: Z.n, done: Z.done, waiting: hand ? 0 : Z.waiting, hand, none: !hand && !(Z.cost > 0), run: today <= sp.to, shut: !!L.shut },
    sup: hand || !(S.cost > 0) ? null : { from: cal.from, to: cal.to, by: payDate(cfg, m), sum: S.sum, given: S.given, left: S.left, n: S.n, done: S.done, waiting: S.waiting, run: today <= cal.to },
    gst: x ? { sum: x.gst, by: v ? gstBy(v) : null, done: b.gstDone || null } : null, dues: x && !p.noSal ? x.dues : 0, other: x ? x.other : 0,
    last, keep: x && !p.noSal ? x.own : null,
  };
}

/* The next dates for the money of a store, the nearest first: Zepto's payout, the salaries and the GST. What is late stays on the list until it is marked as done. */
export function ahead(D, storeId, today) {
  const now = monthOf(today), out = [], had = m => D.days.some(d => d.storeId === storeId && monthOf(d.date) === m), late = d => d < today;
  for (const m of [addMonths(now, -2), addMonths(now, -1), now]) {
    const p = profit(D, storeId, m, today), w = path(D, storeId, m, today, p); if (p.bill ? !p.bill.got : w.zepto.by >= today && had(m)) out.push({ k: 'zepto', m, by: w.zepto.by, sum: w.zepto.sum, sure: w.zepto.sure, late: late(w.zepto.by) });
    if (w.gst && !w.gst.done && w.gst.by && w.gst.sum) out.push({ k: 'gst', m, by: w.gst.by, sum: w.gst.sum, sure: true, late: late(w.gst.by) });
  }
  // The salaries of everyone, then those of housekeeping and security (`sup`), who have the month of the calendar.
  for (const [sup, at] of [[0, payMonth(D.cfg, today)], ...(payEnd(D.cfg) ? [[1, now]] : [])]) for (const m of [addMonths(at, -1), at]) {
    const R = listOf(D, storeId, m, today).rows.filter(r => isSup(D, r) === !!sup), Z = C.monthPaid(D, storeId, m, R.filter(r => r.net > 0)), by = payDate(D.cfg, m), b = C.billOf(D, storeId, m), sp = sup ? C.monthRange(m) : paySpan(D.cfg, m); if (!(sum(R.map(r => num(r.net))) > 0) || !Z.waiting || (b && has(b.hand))) continue;
    out.push({ k: 'pay', m, by, sum: Z.left, n: Z.waiting, of: Z.n, sure: today > sp.to, late: late(by), from: sp.from, to: sp.to, ...(sup ? { sup } : {}) }); if (!late(by)) break;
  }
  return out.sort((a, b) => a.by.localeCompare(b.by) || (a.k === 'zepto' ? -1 : 1));
}
