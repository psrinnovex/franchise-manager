// The Profit page, the same for the main owner and the other owners: what Zepto pays, less the salaries, less the other costs.
// All numbers come from books.js. Only the buttons to change something are the main owner's, and ui.js takes them away for who only looks.
import * as C from './core.js';
import { box } from './data.js';
import { daysSay, howSay, salaryParts, paidSay, pathList, monthList } from './bank.js';
import { savedRow } from './saving.js';
import { each } from './storebar.js';
import { headline, sumBox, parts, fold } from './plain.js';
import { esc, inr, n0, n1, short, day, ic, today, profitOf, monthName, spanText, allSpan, hint } from './ui.js';

const all = (L, f) => C.sum(L.map(f)), rs = Math.round, bare = m => day(`${m}-01`, { month: 'long' });
// What Zepto pays by the terms that the owner typed.
export const terms = m => [C.num(m.perOrder) ? `${inr(m.perOrder)} an order` : '', C.num(m.pct) ? `${m.pct}% of sales` : '', C.num(m.fixed) ? `${inr(m.fixed)} a month` : '', C.num(m.minimum) ? `at least ${inr(m.minimum)} a month` : ''].filter(Boolean).join(', ');
/* The three amounts of a month in whole rupees, so that they add up on the screen. With the bill, what Zepto pays is the amount on it. Before that it is an estimate, and takes the odd rupee. */
export const threeOf = p => { const cost = [...p.fixed.map(c => [esc(c.name), 'every month', rs(c.amount)]), ...p.extra.map(c => [esc(c.name), day(c.date), rs(c.amount)]), ['Stock loss you pay', '', rs(p.loss)], ['Penalties', '', rs(p.penalty)]].filter(c => c[2] > 0), sal = rs(p.salary), rest = all(cost, c => c[2]), got = rs(p.profit); return { cost, sal, rest, got, zepto: p.bill || !p.ready ? rs(p.income) : got + sal + rest }; };

const btn = (act, label, more = '', c = 'line') => `<button class="btn ${c}" data-do="${act}" ${more}>${label}</button>`;
// The days that the numbers of a month are about: the days so far, or the whole month.
const span = p => (p.begin === p.asOf ? day(p.begin) : daysSay(p.begin, p.asOf));
// What stands behind each line.
const zeptoMore = (p, m) => {
  const t = terms(box.D.money[p.st.id] || {}); if (p.bill) return `<p>The final net payout on Zepto’s bill of ${monthName(m)}, before GST. The GST goes to the government.</p><div class="acts">${btn('billopen', 'Open the bill', `data-m="${m}"`)}</div>`;
  return p.was ? `${parts([[`Zepto’s bill of ${monthName(p.was.month)}`, '', rs(p.was.net)], ['Days so far', '', `${rs(p.frac * C.daysIn(m))} of ${C.daysIn(m)}`]])}<p>The bill of ${bare(m)} is not here yet, so the last bill is used for the days so far.</p>` : `<p>${t ? `Zepto pays ${esc(t)}. ` : ''}${p.atFloor ? 'The orders bring less than the minimum, so the minimum guarantee is counted. ' : ''}The bill of ${bare(m)} is not here yet.</p>`;
};
const salMore = (p, m) => {
  const P = p.bill ? [] : salaryParts(p), at = `data-s="${esc(p.st.id)}" data-m="${m}"`;
  return `${parts(P.map(x => [x[0], x[1], rs(x[2])]))}${p.bill ? `<p>${paidSay(p)}</p>` : ''}<div class="acts">${btn('billsal', 'Open the salaries', at)}${p.bill ? btn('handform', 'Type the salaries', at) : ''}</div>`;
};
const costMore = (p, m, T) => `${T.cost.length ? parts(T.cost) : '<p>None added for this month.</p>'}${p.frac < 1 && !p.bill && p.fixed.length ? `<p>A monthly cost is counted for the days so far.</p>` : ''}<div class="acts">${btn('onecost', `${ic('plus')}Add a cost`, `data-s="${esc(p.st.id)}" data-m="${m}"`, '')}</div>`;
const names = L => { const N = L.map(c => c[0]); return N.length > 3 ? `${N.slice(0, 2).join(', ')} and ${N.length - 2} more` : N.join(', '); };

// One store: the sum, and what is behind it.
function oneSum(p, m) {
  const T = threeOf(p), k = `${p.st.id}`, w = p.work, open = !p.bill && p.current, tone = n => (n < 0 ? 'fix' : 'good'), salDays = p.bill ? daysSay(w.first.from, w.first.to) : span(p);
  const zepto = { l: 'Zepto pays', s: p.bill ? 'On the bill, before GST' : p.atFloor ? `Minimum guarantee, ${span(p)}` : `About, for ${span(p)}`, n: T.zepto, k: `pz${k}`, more: zeptoMore(p, m) }, sal = { l: 'Salaries', s: w.hand ? 'The total you typed' : `For ${salDays}`, n: -T.sal, k: `ps${k}`, more: salMore(p, m) }, rest = { l: 'Other costs', s: names(T.cost) || 'None added', n: -T.rest, k: `pc${k}`, more: costMore(p, m, T) };
  if (p.ready) return sumBox([zepto, sal, rest], { l: `${p.bill ? 'Final ' : ''}${p.profit < 0 ? 'loss' : 'profit'}${open ? ' so far' : ''}`.replace(/^./, c => c.toUpperCase()), n: T.got, c: tone(T.got) });
  if (p.noSal) return sumBox([zepto, { l: 'Salaries', s: `For ${salDays}`, v: 'Not in the app', c: 'watch' }, rest]);
  return sumBox([{ l: 'Zepto pays', s: 'No bill yet', v: 'Not known', c: 'mut' }, sal, rest], { l: 'All costs', n: -(T.sal + T.rest) });
}
// What is missing before there is a profit. The other owners cannot add it, so for them it only says so.
const missing = (p, m) => {
  const at = `data-s="${esc(p.st.id)}" data-m="${m}"`; if (p.noSal) return `<p class="note"><b class="watch">The salaries of ${monthName(m)} are not in the app.</b> ${box.view ? 'This is what Zepto pays, not the profit. The profit shows here once the main owner adds the salaries.' : `Write what you paid all staff together for ${allSpan(p.st.id, m)}, and the profit is worked out.`}</p>${box.view ? '' : `<div class="acts">${btn('handform', 'Type the salaries', at, 'main')}</div>`}`;
  return `<p class="note"><b>The profit is not known yet.</b> ${box.view ? 'It shows here once the main owner adds Zepto’s bill, or what Zepto pays.' : 'Add the screenshots of Zepto’s monthly bill, and the profit works itself out.'}</p>${box.view ? '' : `<div class="acts">${btn('moneytab', 'Add the bill', 'data-v="payout"', 'main')}${btn('contract', 'Type payment terms', `data-s="${esc(p.st.id)}"`)}</div>`}`;
};
// Orders and break-even: good to know, not needed to understand the profit.
const perOrder = p => {
  const L = []; if (p.days || p.bill) L.push(['Orders a day', '', n0(p.perDay)]); if (p.ready && p.perOrder != null) L.push([p.perOrder < 0 ? 'Lost on each order' : 'Kept on each order', '', `₹${n1(Math.abs(p.perOrder))}`]);
  if (p.ready && p.breakEven) L.push(['Orders a day without a loss', p.perDay >= p.breakEven ? 'You are above it' : p.atFloor ? 'The minimum guarantee covers the gap' : 'You are below it', n0(p.breakEven)]); return L.length ? parts(L) : '';
};

/* The whole page. `sel` is the choice of the month, `end` what only one of the two apps has below. */
export function profitPage(sts, m, sel, end = '') {
  const P = sts.map(s => profitOf(s, m)), ok = P.filter(p => p.ready), T = new Map(P.map(p => [p, threeOf(p)])), fin = ok.length > 0 && ok.every(p => p.bill), cur = m === C.monthOf(today()) && !fin, got = all(ok, p => T.get(p).got), soon = all(ok, p => p.projected), nosal = P.filter(p => p.noSal), many = sts.length > 1;
  const kind = got < 0 ? 'loss' : 'profit', left = P.length - ok.length, tip = hint(howSay());
  const head = ok.length ? headline({ name: `${fin ? `Final ${kind} in ${monthName(m)}` : cur ? `${got < 0 ? 'Loss' : 'Profit'} so far this month` : `${got < 0 ? 'Loss' : 'Profit'} in ${monthName(m)}`}${tip}`, n: got, c: got < 0 ? 'fix' : 'good', say: `${fin ? 'Before income tax.' : cur ? (ok.some(p => p.days >= 3) ? `At this pace, ${bare(m)} ends near <b>${short(soon)}</b>.` : 'An estimate until Zepto’s bill comes.') : 'An estimate. Zepto’s bill is not here yet.'}${left ? ` <b class="watch">${left === 1 ? 'One store is' : `${left} stores are`} not in it yet.</b>` : ''}` })
    : nosal.length ? headline({ name: `Zepto pays for ${monthName(m)}${tip}`, n: all(nosal, p => T.get(p).zepto) }) : headline({ name: `Spent ${cur ? 'so far this month' : `in ${monthName(m)}`}${tip}`, n: all(P, p => T.get(p).sal + T.get(p).rest) });
  if (many) {
    const by = f => parts(ok.map(p => [esc(p.st.name), '', f(T.get(p))]));
    return `${head}${sel}${ok.length ? sumBox([{ l: 'Zepto pays', s: fin ? 'On the bills, before GST' : cur ? 'About, for the days so far' : '', n: all(ok, p => T.get(p).zepto), k: 'pzall', more: by(x => x.zepto) }, { l: 'Salaries', n: -all(ok, p => T.get(p).sal), k: 'psall', more: by(x => -x.sal) }, { l: 'Other costs', n: -all(ok, p => T.get(p).rest), k: 'pcall', more: by(x => -x.rest) }], { l: `${fin ? 'Final ' : ''}${kind}${cur ? ' so far' : ''}`.replace(/^./, c => c.toUpperCase()), n: got, c: got < 0 ? 'fix' : 'good' }) : ''}
    <h2 class="mh2">Each store</h2>${each(s => { const p = P.find(x => x.st.id === s.id); if (!p) return { say: '' }; const x = T.get(p); return p.ready ? { say: p.bill ? 'Final, the bill is in' : cur ? 'So far, an estimate' : 'An estimate', v: inr(x.got), c: x.got < 0 ? 'fix' : 'good', sub: x.got < 0 ? 'loss' : 'profit' } : { say: `<span class="watch b">${p.noSal ? 'The salaries are missing' : 'Zepto’s bill is missing'}</span>` }; })}${savedRow(sts, m)}${monthList(sts)}${end}`;
  }
  const p = P[0], no = p.pay.rows.filter(r => r.noPay).length;
  return `${head}${sel}${p.ready ? '' : missing(p, m)}${oneSum(p, m)}${no && !p.work.hand ? `<p class="note"><b class="fix">${no === 1 ? 'One person has' : `${no} people have`} no salary set,</b> so ${no === 1 ? 'it is' : 'they are'} not counted here.${box.view ? '' : ' <button class="link" data-do="nav" data-v="pays">Set it now</button>'}</p>` : ''}${savedRow(sts, m)}
  <div class="folds">${fold(`pd${p.st.id}`, 'Payment dates', pathList(p.st, m, p), 'When Zepto pays, and when salaries and GST go out')}${fold(`po${p.st.id}`, 'Orders and break-even', perOrder(p))}</div>${monthList(sts)}${end}`;
}
