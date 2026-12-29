// Under Salary: the sum that opens and closes, and two pages of their own. One is for the days that nobody reported, the other for who gets no salary because the notice was not served.
// The Salary page only has a small button for each of them, as the owner asked on 29 December 2026.
import * as C from './core.js';
import { box, needFrom, hasMonth } from './data.js';
import { sheetOf } from './files.js';
import { allStores, each, wide } from './storebar.js';
import { V, A, ui, esc, inr, day, ic, stores, oneStore, empty, today, team, payMonthSelect, spanText, spanOf, listSpan, SUP, monthName, plural, hint, paged, search, blanks, slipRows, notHere } from './ui.js';

const people = n => plural(n, 'person').replace('persons', 'people'), days = n => plural(n, 'day'), first = p => p.name.split(' ')[0];
// ‘16 Dec’ and ‘94 days’ are not cut in two at the end of a line.
const glue = t => t.replace(/ /g, '\u00a0'), say = L => C.spans(L).map(([a, b]) => (a === b ? glue(day(a)) : `${glue(day(a))} to ${glue(day(b))}`)).join(', ');
const fixed = p => !!(p.shut && p.shut.rows), half = p => fixed(p) && !!p.shut.open;
// Who has days that nobody reported, the most days first. A closed month has none: its list is fixed, whatever is reported now. Housekeeping and security can still be open in it, because their month ends later.
const gaps = p => { const R = fixed(p) ? p.rows.filter(r => r.live) : p.rows; if (!R.length) return { L: [], n: 0, sum: 0, whole: [], rest: 0 }; const b = blanks(R, ui.sal), L = b.all.filter(x => x.days.length).sort((x, y) => y.days.length - x.days.length || y.sum - x.sum), n = C.sum(L.map(x => x.days.length)); return { L, n, sum: b.sum, whole: b.whole, sup: b.sup, crew: b.crew, rest: Math.max(0, C.sum(R.map(r => (C.openPaid(r) ? 0 : C.num(r.unmarked)))) - n) }; };
const kept = p => p.rows.filter(r => C.num(r.held)).sort((a, b) => b.held - a.held);

/* ---------- the two small buttons on the Salary page ---------- */
const tile = (v, icon, tone, n, name, sum, what) => `<button data-do="nav" data-v="${v}"><span class="ic1 ${tone}">${ic(icon)}<i aria-hidden="true">${n}</i></span><span><b>${name}</b><small>${inr(sum)} ${what}</small></span><span class="vh">, ${people(n)}</span></button>`;
export function gapTiles(p) {
  const g = gaps(p), K = kept(p), T = [g.L.length ? tile('noreport', 'gap', 'y', g.L.length, 'Not reported', g.sum, 'waits') : '', K.length ? tile('nonotice', 'exit', 'r', K.length, 'Notice not served', p.held, 'held') : ''].filter(Boolean);
  return T.length ? `<div class="gtl${T.length < 2 ? ' one' : ''}">${T.join('')}</div>` : '';
}

/* ---------- the sum: from the base salaries to what is paid ----------
   Closed it shows both ends and how much was taken off. Open it shows every line: first what was earned, then what is taken off, and the total. The bars go on where the one before stopped. */
export function sumCard(LN, { net, er, cur, p, n = p.rows.length }) {
  const base = LN.find(l => l[3]), R = LN.filter(l => !l[3]), up = R.filter(l => l[1] > 0), off = R.filter(l => l[1] < 0), nil = R.filter(l => !l[1]), a = C.sum(up.map(l => l[1])), b = -C.sum(off.map(l => l[1])), w = v => (a > 0 ? Math.max(0, Math.min(100, (v / a) * 100)) : 0), pay = cur ? 'To pay so far' : 'To pay';
  const g = gaps(p), to = l => (/^Kept back/.test(l[0]) && kept(p).length ? 'nonotice' : /^Not reported/.test(l[0]) && g.L.length ? 'noreport' : ''); let i = 0, at = 0;
  const line = (l, c) => { const v = to(l), s = l[1] > 0 ? w(at) : w(at + l[1]), z = w(Math.abs(l[1])); at += l[1]; const tag = v ? 'button' : 'div'; return `<${tag} class="ln ${c}" style="--i:${i++}"${v ? ` data-do="nav" data-v="${v}"` : ''}><span>${esc(l[0])}${l[2] ? `<small>${esc(l[2])}</small>` : ''}</span><b>${inr(l[1])}</b>${v ? ic('next') : ''}${l[1] && a > 0 ? `<u><i style="margin-left:${s.toFixed(2)}%;width:${Math.max(0.8, Math.min(z, 100 - s)).toFixed(2)}%"></i></u>` : ''}</${tag}>`; };
  const head = (t, v, c) => `<div class="hd ${c}" style="--i:${i++}"><span>${t}</span><b>${inr(v)}</b></div>`;
  return `<details class="sumc" data-k="sumc"><summary><span class="ends"><span><small>Base salaries</small><b>${inr(base ? base[1] : 0)}</b><small>for a full month</small></span><span><small>${pay}</small><b>${inr(net)}</b><small>${people(n)}</small></span></span>
    ${a > 0 ? `<span class="split" aria-hidden="true"><i style="width:${w(net).toFixed(2)}%"></i>${b > 0 ? `<i class="off" style="width:${w(b).toFixed(2)}%"></i>` : ''}</span><span class="got"><span>${inr(a)} earned</span>${b > 0 ? `<span class="fix">${inr(b)} taken off</span>` : ''}</span>` : ''}
    <span class="tog"><span class="o">See every line</span><span class="c">Close</span><i>${ic('fold')}</i></span></summary>
    <div class="sumln">${up.length ? head('Earned', a, 'good') + up.map(l => line(l, 'up')).join('') : ''}${off.length ? head('Taken off', -b, 'fix') + off.map(l => line(l, 'off')).join('') : ''}${nil.map(l => line(l, 'nil')).join('')}<div class="tot" style="--i:${i++}"><span>${pay}</span><b>${inr(net)}</b></div>${er ? `<div class="ln nil" style="--i:${i++}"><span class="mut">Your own PF and ESI share, on top</span><b class="mut">${inr(er)}</b></div>` : ''}</div></details>`;
}
// The lines come in one after the other only when someone taps, not when new numbers draw the page again.
document.addEventListener('click', e => { const s = e.target.closest && e.target.closest('.sumc>summary'); if (s) s.parentNode.classList.toggle('play', !s.parentNode.open); });

/* ---------- the two pages ---------- */
const page = (title, tip, body) => `<div class="wrap"><section class="top"><button class="link" data-do="nav" data-v="money">${ic('back')}Money</button><h1>${title}${hint(tip)}</h1><div class="g2" style="margin-top:14px">${wide(payMonthSelect())}</div>${body}</div>`;
const total = (sum, text) => `<p style="margin-top:16px"><span class="big">${inr(sum)}</span></p><p class="lead">${text}</p>`;
const shutNote = p => (fixed(p) ? `<p class="note" style="margin-top:14px"><b>${monthName(ui.sal)} is closed${half(p) ? ', but not for housekeeping and security' : ''}.</b> ${half(p) ? 'The salaries of everyone else are' : 'Its salary list is'} fixed. To change ${half(p) ? 'them' : 'it'}, open the month again on the Salary page.</p>` : '');
// The days of an older month come first, or every day would look as if it was not reported.
const wait1 = (title, tip) => { const got = hasMonth(ui.sal); return got === true ? '' : page(title, tip, `<div class="shs">${notHere(got)}</div></section>`); };
// All stores: a line for each, and a tap opens the store.
const every = (title, tip, f, text) => { const X = new Map(); let sum = 0; const list = each(s => { const x = f(sheetOf(s, ui.sal)); X.set(s.id, x); sum += x.sum; return { say: x.say, v: inr(x.sum), c: x.sum ? '' : 'mut' }; }); return page(title, tip, `${total(sum, text)}</section>${list}`); };

/* the days that nobody reported */
// The salary month of one person, Monday first. For housekeeping and security it is the month of the calendar. A day without a report stands out, and a tap says what the day was.
function calendar(s, miss) {
  const sp = spanOf(ui.sal, s), t = today(), got = C.attendance(box.D, s.id, sp.from, sp.to, t).days, no = new Set(miss), lead = (C.toDate(sp.from).getDay() + 6) % 7;
  return `<div class="gcal"><div class="lwd" aria-hidden="true">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(x => `<span>${x}</span>`).join('')}</div><div class="gcd">${'<i></i>'.repeat(lead)}${C.datesIn(sp).map((d, i) => { const k = no.has(d) ? 'NR' : got[d] || '', n = Number(d.slice(8)), text = `<small>${!i || n === 1 ? day(d) : n}</small><b>${k || '·'}</b>`; return k ? `<button data-do="attday" data-id="${esc(s.id)}" data-d="${d}" class="${k}" aria-label="${day(d)}: ${k === 'NR' ? 'not reported' : C.MARK_SAY[k] || k}">${text}</button>` : `<span>${text}</span>`; }).join('')}</div></div>`;
}
const NR = 'A day that is not in Zepto’s report, not in the uploaded roster and not marked by hand. Nothing is paid for it and nothing is cut. As soon as it is reported, the salary follows by itself.';
A.nrfind = el => { ui.nrq = el.value; };
V.noreport = () => {
  if (!box.admin) return V.money(); const T = 'Days not reported', w1 = stores().length ? wait1(T, NR) : ''; if (w1) return w1;
  if (allStores()) return every(T, NR, p => { const g = gaps(p); return { sum: g.sum, say: fixed(p) && !half(p) ? 'Closed, the list is fixed' : g.n ? `${days(g.n)}, ${people(g.L.length)}` : 'Every day is reported' }; }, 'not paid in all stores until these days are reported');
  const s = oneStore(); if (!s) return V.today(); const p = sheetOf(s, ui.sal), g = gaps(p), row = new Map(p.rows.map(r => [r.id, r]));
  if (!g.L.length) return page(T, NR, `${shutNote(p)}</section>${fixed(p) && !half(p) ? '' : `<section class="sec">${empty('Every day is reported', `Nothing waits for a report in ${half(p) ? spanText(ui.sal, SUP) : listSpan(ui.sal, p.rows)}.`)}</section>`}`);
  const q = (ui.nrq || '').trim().toLowerCase(), P = paged('noreport', g.L.filter(x => x.name.toLowerCase().includes(q)), `${s.id}${ui.sal}${q}`);
  return page(T, NR, `${total(g.sum, `not paid until these days are reported. ${glue(days(g.n))}, ${glue(people(g.L.length))}.`)}
  ${shutNote(p)}<div class="acts" style="margin-top:14px">${g.crew ? `<button class="btn main" data-do="nav" data-v="attup">${ic('up')}Upload Zepto’s report</button><button class="btn line all" data-do="salmarks">Open attendance</button>` : ''}${g.sup ? '<button class="btn line all" data-do="supmarks">Open housekeeping and security</button>' : ''}</div>
  ${g.whole.length ? `<p class="note" style="margin-top:14px"><b class="watch">No report for most people on ${days(g.whole.length)}:</b> ${say(g.whole)}. ${g.crew ? 'One upload of Zepto’s report fills them in' : 'Mark them on the page of housekeeping and security'}.</p>` : ''}${g.rest ? `<p class="mut sm" style="margin-top:12px">The salary list has ${days(g.rest)} more. Nothing waits for them: their salary is kept back, settled, not set yet, or paid by Zepto.</p>` : ''}</section>
  <section class="sec"><h2>${people(g.L.length)}${hint('The most days first. Tap a person to see the whole month, then tap a day marked NR to say what it was: full day, half day, absent, leave or weekly off.')}</h2>${g.L.length > 8 ? search('nrfind', 'nrfind', ui.nrq, 'Search a name') : ''}<div class="list people" data-list="noreport">${P.rows.map(x => { const w = C.staffOf(box.D, x.id), r = row.get(x.id); return `<details class="gp" data-k="nr${esc(x.id)}"><summary><span class="gpw"><span class="row"><span><b>${esc(x.name)}</b><small class="mut">${team(r.team)}${C.TEAM_ONE[r.team] || ''}</small><small>${say(x.days)}</small></span><span class="r"><b>${inr(x.sum)}</b><small class="watch b">${days(x.days.length)}</small></span></span></span></summary>${calendar(w, x.days)}<p class="mut sm" style="margin:10px 0 0">Tap a day marked NR to say what it was.${r.day ? ` One day is ₹${C.dayRs(r.day)}.` : ''}${w.joined && w.joined > spanOf(ui.sal, w).from ? ` ${esc(first(w))} joined on ${day(w.joined)}.` : ''}</p><div class="acts"><button class="btn" data-do="person" data-id="${esc(x.id)}">Open ${esc(first(w))}</button></div></details>`; }).join('') || `<div>${empty('Nobody found', 'Try another name.')}</div>`}</div>${P.nav}</section>`);
};

/* who gets no salary, because the notice was not served */
const NN = () => `By your rule, someone who leaves before the notice is over, or just stops coming, gets no salary that is not paid yet. Open a person to settle it, or to pay it after all.\nThe law says days that were worked are to be paid. If someone complains, the labour office can ask you to pay.`;
A.nnfind = el => { ui.nnq = el.value; };
V.nonotice = () => {
  if (!box.admin) return V.money(); const T = 'Notice not served', w1 = stores().length ? wait1(T, NN()) : ''; if (w1) return w1;
  if (allStores()) return every(T, NN(), p => { const K = kept(p); return { sum: C.num(p.held), say: K.length ? people(K.length) : 'Nobody' }; }, 'kept back in all stores');
  const s = oneStore(); if (!s) return V.today(); const p = sheetOf(s, ui.sal), K = kept(p);
  if (!K.length) return page(T, NN(), `</section><section class="sec">${empty('No salary is kept back', `Nobody left without serving the notice in ${listSpan(ui.sal, p.rows)}.`)}</section>`);
  const done = r => !!r.final, wait = K.filter(r => !done(r)).length, q = (ui.nnq || '').trim().toLowerCase(), P = paged('nonotice', K.filter(r => r.name.toLowerCase().includes(q)), `${s.id}${ui.sal}${q}`);
  return page(T, NN(), `${total(p.held, `no salary for ${people(K.length)}, because the notice was not served.${wait ? ` <b class="watch">${wait} to settle.</b>` : ' <b class="good">All settled.</b>'}`)}${shutNote(p)}</section>
  <section class="sec"><h2>${people(K.length)}</h2>${K.length > 8 ? search('nnfind', 'nnfind', ui.nnq, 'Search a name') : ''}<div class="list people" data-list="nonotice">${P.rows.map(r => {
    const w = C.staffOf(box.D, r.id) || { name: r.name }, x = w.exit || {}, m = C.noticeMissed(box.D, w) || { need: 0, served: 0, short: C.num(r.noticeDays), last: w.left }, given = C.sum(C.paidList(box.D, s.id, ui.sal, r.id).map(y => y.a)), line = (a, b, c = '') => `<div class="row"><span class="mut">${a}</span><b class="r ${c}">${b}</b></div>`; if (x.on) needFrom(x.on);
    return `<details class="gp" data-k="nn${esc(r.id)}"><summary><span class="gpw"><span class="row"><span><b>${esc(r.name)}</b><small class="mut">${team(r.team)}${C.TEAM_ONE[r.team] || ''}</small><small>${C.LEAVE[x.how] || 'Left'}${m.last ? `, last day ${glue(day(m.last))}` : ''}</small></span><span class="r"><b>${inr(r.held)}</b><small class="${done(r) ? 'good' : 'watch'} b">${done(r) ? 'Settled' : 'To settle'}</small></span></span>${m.need ? `<span class="srv"><span class="bar"><i class="fix" style="width:${Math.max(2, (m.served / m.need) * 100).toFixed(1)}%"></i></span><small>${m.served} of ${days(m.need)} served</small></span>` : ''}</span></summary>
    <div class="list">${x.on ? line(x.how === 'gone' ? 'First day missed' : 'Notice from', day(x.on)) : ''}${m.last ? line('Last day', day(m.last)) : ''}${line('Notice not served', days(m.short), 'fix')}${given ? line('Paid before', inr(given), 'good') : ''}</div><table class="sm"><tbody>${slipRows(r, true)}<tr><td><b>${C.payWord(r)}</b></td><td class="n"><b>${inr(r.net)}</b></td></tr></tbody></table>
    <div class="acts">${w.id ? `<button class="btn main" data-do="leave" data-id="${esc(r.id)}">${done(r) ? 'Open the final pay' : 'Settle it or pay it'}</button><button class="btn" data-do="person" data-id="${esc(r.id)}">Open ${esc(first(r))}</button>` : ''}</div></details>`; }).join('') || `<div>${empty('Nobody found', 'Try another name.')}</div>`}</div>${P.nav}</section>`);
};
