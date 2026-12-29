// The money of a month by date, the months under each other, and the next dates. The main owner and the other owners see the same rows. The numbers are made in books.js.
import * as C from './core.js';
import * as K from './books.js';
import { money2 } from './bill.js';
import { box, hasMonth } from './data.js';
import { A, ui, esc, inr, day, ic, go, render, today, profitOf, monthName, plural } from './ui.js';

const people = n => plural(n, 'person').replace('persons', 'people'), short = m => day(`${m}-01`, { month: 'long' });
// '1 to 30 Nov', '21 Nov to 20 Dec' or '5 Dec'.
export const daysSay = (a, b) => (a === b ? day(a) : a.slice(0, 7) === b.slice(0, 7) ? `${Number(a.slice(8))} to ${day(b)}` : `${day(a)} to ${day(b)}`);
// How the two calendars fit, in the words of the store's own settings.
export const howSay = () => { const { cfg } = box.D, e = C.payEnd(cfg), z = C.ordinal(Number(K.comesBy(cfg, '2026-01').slice(8))), p = C.ordinal(Number(C.payDate(cfg, '2026-01').slice(8))); return `Final profit = the final net payout on Zepto’s bill − the salaries of that month − the costs you added.\nZepto pays for the 1st to the last day of a month, and the money comes by the ${z} of the next month. ${e ? `Salaries are for the ${C.ordinal(e + 1)} to the ${C.ordinal(e)}, and are paid by the ${p}. The days after the ${C.ordinal(e)} are in the next salary list, so they come off the next bill. Housekeeping and security are paid for the same days as Zepto pays, the 1st to the last day.` : `Salaries are for the same days, and are paid by the ${p}.`}\nBefore the bill is in, the profit is an estimate of the days so far.`; };

/* ---------- the salary inside the profit ---------- */
// "Salaries, 21 Oct to 20 Nov" with Zepto's bill: the list as the Salary page has it. Before the bill "Salary, 1 to 28 Dec", the days so far, so that nobody takes it for the list.
export const salarySay = p => { const w = p.work, { last, first } = w, to = last.sum || last.to >= last.from ? last.to : first.to, from = first.from <= to ? first.from : last.from, cuts = box.D.cfg.cuts ? ' with PF and ESI share' : ''; return p.bill ? `Salaries${cuts}, ${daysSay(first.from, first.to)}` : `Salary${cuts}, ${daysSay(from, to)}`; };
// Its parts before the bill, each with the day it is paid: [the days, when it is paid, the amount]. Housekeeping and security are a part of their own, because they have the month of the calendar.
export const salaryParts = p => { const { first, last, sup } = p.work, L = [first, last, ...(sup ? [{ ...sup, who: 'Housekeeping and security, ' }] : [])].filter(x => x.sum > 0); return L.map(x => [`${x.who || ''}${daysSay(x.from, x.to)}`, `To pay by ${day(x.by)}`, x.sum]); };
// With the bill: is it paid, and can the number still change.
export const paidSay = p => {
  const x = p.cash, w = p.work; if (p.early) return `The store opened on ${day(p.st.launch)}. The salaries of its first days are in the list of ${short(C.addMonths(p.month, 1))}.`; if (w.hand) return 'The total you typed.';
  return [w.sup && w.sup.sum > 0 && !p.noSal ? `Housekeeping and security, ${daysSay(w.sup.from, w.sup.to)}, are ${inr(w.sup.sum)} of it.` : '', x.waiting && x.left > 0.5 ? (x.given > 0.5 ? `${inr(x.given)} paid, ${inr(x.left)} still to pay by ${day(w.first.by)}.` : `To pay by ${day(w.first.by)}, not marked as paid yet.`) : 'All paid.', p.pay.shut ? (p.pay.shut.open ? 'The list is not closed yet for housekeeping and security, so theirs can still change.' : '') : 'This list is not closed yet, so it can still change.'].filter(Boolean).join(' ');
};

/* ---------- the money of one month, by date ---------- */
/* One line for each thing that happens: {on or by: a date, name, say, tone, n: rupees with their sign or null, about, tot}. The screen, Excel and the PDF are made from the same lines. */
export function pathRows(w) {
  const { p, zepto: z, pay, gst, last } = w, t = today(), L = [], add = (name, n, x = {}) => L.push({ name, n, tone: 'mut', ...x }), was = z.was && monthName(z.was.month);
  add(`Zepto ${z.got ? 'paid' : 'pays'} for ${daysSay(w.days.from, w.days.to)}`, z.sum, { on: z.got && z.got.date, by: z.by, about: !z.sure, ...(z.got ? { say: `₹${money2(z.got.amount)} came to the bank`, tone: 'good' } : z.sure ? (t > z.by ? { say: `With ${p.tax.rate}% GST. Not marked as received yet`, tone: 'watch' } : { say: `With ${p.tax.rate}% GST` }) : { say: z.sum == null ? 'The amount is known when the bill comes' : was ? `With GST. An estimate, the same as the ${was} bill` : 'With GST. An estimate from what Zepto pays' }) });
  if (z.tds) add('Income tax cut by Zepto (TDS)', z.tds, { side: true, say: 'Your own tax, paid early. It comes off your tax return' });
  const wages = (what, pay, late = t > pay.by, half = pay.done && pay.waiting) => add(`${what} for ${daysSay(pay.from, pay.to)}`, pay.none ? null : -pay.sum, { by: pay.by, ...(pay.none ? { say: 'Not in the app', tone: 'watch' } : pay.hand ? { say: 'Typed by hand' } : pay.run ? { say: `Earned so far by ${people(pay.n)}. The ${pay === w.sup ? 'month' : 'list'} ends on ${day(pay.to)}` } : !pay.waiting ? { say: pay.n === 1 ? 'Paid' : `All ${people(pay.n)} are paid`, tone: 'good' } : { say: `${late ? 'Late. ' : ''}${half || pay.left < pay.sum - 1 ? `${pay.done} of ${people(pay.n)} paid, ${inr(pay.left)} left` : `${people(pay.n)}, not paid yet`}`, tone: late ? 'fix' : half ? 'watch' : 'mut' }) });
  if (!(pay.none && w.sup && !p.noSal)) wages('Salaries', pay); if (w.sup) wages('Housekeeping and security', w.sup);
  if (gst) add('GST to the government', -gst.sum, { on: gst.done, by: gst.by, ...(gst.done ? { say: 'Paid', tone: 'good' } : { say: gst.by && t > gst.by ? 'Late. Ask your CA' : 'It is in Zepto’s money, but it is not yours', tone: gst.by && t > gst.by ? 'fix' : 'mut' }) });
  if (w.dues) add('PF, ESI and professional tax', -w.dues, { say: 'To deposit for these salaries' });
  if (w.other) add('Other costs of the month', -w.other, { say: 'From the costs you wrote down' });
  if (p.noSal) add('Left before the salaries', p.cash.own, { tot: true });
  if (last.sum) add(`Salaries for ${daysSay(last.from, last.to)}`, -last.sum, { side: true, by: last.by, say: 'Already worked. In the next salary list, so it comes off the next bill' });
  if (w.keep != null) add('What is yours', w.keep, { tot: true, main: true, say: Math.abs(w.keep - p.profit) < 1 ? `The final profit of ${short(w.m)}` : `The final profit is ${inr(p.profit)}. The rest is tax, or money that did not come` });
  return L;
}
const when = r => (r.on ? `<small>on</small><b>${day(r.on)}</b>` : r.by ? `<small>by</small><b>${day(r.by)}</b>` : ''), sumSay = r => (r.n == null ? '–' : `${r.about ? '<small>about</small> ' : ''}${inr(r.n)}`);
const line = r => `<li class="${r.tot ? 'tot' : ''}${r.main ? ' main' : ''}${r.side ? ' side' : ''}"><span class="mw">${when(r)}</span><b class="mttl">${esc(r.name)}</b><span class="mn ${r.main ? (r.n < 0 ? 'fix' : 'good') : r.n == null ? 'mut' : ''}">${sumSay(r)}</span>${r.say ? `<small class="ms ${r.tone}">${r.tone === 'good' ? ic('ok') : ''}${esc(r.say)}</small>` : ''}</li>`;
export const pathList = (s, m, p) => `<ol class="mpath">${pathRows(K.path(box.D, s.id, m, today(), p)).map(line).join('')}</ol>`;

/* ---------- month by month ---------- */
// The newest months first. Older ones need their days from the server, so they come when they are asked for.
export function monthList(sts) {
  const t = today(), now = C.monthOf(t), ids = sts.map(s => s.id), first = [now, ...sts.map(s => C.monthOf(s.payFrom || s.since || t)), ...Object.values(box.D.bills || {}).filter(b => b.month && ids.includes(b.storeId)).map(b => b.month)].sort()[0], L = []; for (let m = now; m >= first && L.length < 13; m = C.addMonths(m, -1)) L.push(m); if (L.length < 2) return '';
  const one = m => {
    if (hasMonth(m) !== true) return `<div class="row"><span><b>${monthName(m)}</b><br><span class="mut sm">Getting these days</span></span></div>`;
    // Only the result, and what is still open. A tap opens the whole sum of that month.
    const P = sts.map(s => profitOf(s, m)), W = P.map(p => K.path(box.D, p.st.id, m, t, p)), ok = P.filter(p => p.ready), bill = P.filter(p => p.bill).length, got = W.filter(w => w.zepto.got).length, wait = C.sum(W.map(w => w.pay.waiting + (w.sup ? w.sup.waiting : 0))), run = W.some(w => w.pay.run), hand = W.some(w => w.pay.hand), sum = C.sum(ok.map(p => p.profit));
    const say = P.some(p => p.noSal) ? '<b class="watch">The salaries are missing</b>' : !ok.length ? 'No Zepto bill yet' : bill < P.length ? (m === now ? 'So far, an estimate' : 'An estimate, no Zepto bill yet') : got < bill ? '<b class="watch">Zepto’s money is not marked as received</b>' : wait && !hand && !run ? `<b class="watch">${wait === 1 ? '1 salary is' : `${wait} salaries are`} not paid yet</b>` : 'Final';
    return `<button class="row" data-do="onemonth" data-m="${m}"><span><b>${monthName(m)}</b><br><span class="mut sm">${say}</span></span><span class="r">${ok.length ? `<b class="${sum < 0 ? 'fix' : 'good'}">${inr(sum)}</b><br><span class="mut sm">${sum < 0 ? 'loss' : 'profit'}${ok.length === P.length ? '' : `, ${ok.length} of ${P.length} stores`}</span>` : '<span class="mut">–</span>'}</span>${ic('next')}</button>`;
  };
  return `<h2 class="mh2">Month by month</h2><div class="list people mlist">${(ui.mall ? L : L.slice(0, 3)).map(one).join('')}</div>${!ui.mall && L.length > 3 ? `<button class="link" data-do="allmonths">Older months</button>` : ''}`;
}
A.allmonths = () => { ui.mall = true; render(true); }; A.onemonth = el => { ui.month = el.dataset.m; render(true); scrollTo(0, 0); };

/* ---------- the next dates ---------- */
export function nextDates(sts) {
  const L = sts.flatMap(s => K.ahead(box.D, s.id, today()).map(x => ({ ...x, s }))).sort((a, b) => a.by.localeCompare(b.by)).slice(0, 4); if (!L.length) return '';
  const name = x => (x.k === 'zepto' ? `Zepto pays for ${short(x.m)}` : x.k === 'gst' ? `GST of the ${short(x.m)} invoice` : `${x.sup ? 'Housekeeping and security' : 'Salaries'} for ${daysSay(x.from, x.to)}`), say = x => [sts.length > 1 ? x.s.name : '', x.k === 'pay' ? (x.n < x.of ? `${x.n} of ${people(x.of)} left to pay` : people(x.n)) : x.k === 'zepto' && !x.sure && x.sum != null ? 'an estimate, with GST' : x.k === 'zepto' && x.sum == null ? 'the amount is known when the bill comes' : x.k === 'zepto' ? 'with GST' : ''].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase());
  return `<div class="card"><ol class="mpath go">${L.map(x => `<li><button data-do="moneyday" data-k="${x.k}" data-m="${x.m}" data-s="${esc(x.s.id)}"><span class="mw">${when(x)}</span><b class="mttl">${name(x)}</b><span class="mn">${sumSay({ n: x.sum, about: !x.sure && x.k === 'zepto' })}</span><small class="ms ${x.late ? 'fix' : 'mut'}">${esc(say(x))}${x.late ? `${say(x) ? '. ' : ''}Late, or not marked as done` : ''}</small></button></li>`).join('')}</ol></div>`;
}
A.moneyday = el => { const { k, m, s } = el.dataset, has = C.billOf(box.D, s, m); go('money', k === 'pay' ? { store: s, moneyTab: 'salary', pm: m } : box.view && !has ? { store: s, moneyTab: 'profit', month: m } : { store: s, moneyTab: 'payout', billMonth: m, lbm: m }); };
