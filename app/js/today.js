// Today: the shelf of the last days, what to fix, the key figures, and one page per store.
import * as C from './core.js';
import { box, handle } from './data.js';
import { alertCard } from './alerts-view.js';
import { V, A, ui, esc, inr, lostText, n0, n1, short, day, dayName, plural, ic, scope, stores, empty, message, go, render, save, toast, now, today, seg, $, team, hint, flip, swipe, paged } from './ui.js';

const list = () => { const t = Date.now(), ids = new Set(scope().map(s => s.id)); return C.signals(box.D, now()).filter(s => (ui.store === 'all' || ids.has(s.storeId)) && !(box.D.handled[s.key] && (!box.D.handled[s.key].until || box.D.handled[s.key].until > t))); };
export const openCount = () => list().filter(s => s.sev === 3).length;
let shown = [], idx = [];
const ICON = { 3: ['alert', 'fix', 'Urgent'], 2: ['clock', 'watch', 'Soon'], 1: ['info', 'mut', 'Good to know'] };
// One thing to do. As a card to swipe, or as a line that opens.
const mark = s => `${ic(ICON[s.sev][0])}${ICON[s.sev][2]}`, btns = (s, i) => `<button class="btn main" data-do="sig" data-i="${i}">${esc(s.act.label)}</button>${s.msg ? `<button class="btn" data-do="sigmsg" data-i="${i}">${ic('send')}Message</button>` : ''}<button class="btn" data-do="sigdone" data-i="${i}">${ic('ok')}Done</button>`;
const todo = (s, i) => `<article class="tdc s${s.sev}"><span class="k ${ICON[s.sev][1]}">${mark(s)}</span><h3>${esc(s.title)}</h3><p>${esc(s.why)}</p><div class="foot2${s.msg ? '' : ' one'}">${btns(s, i)}</div></article>`;
const line = (s, i) => `<details class="tdl"><summary><span class="row"><span class="${ICON[s.sev][1]}">${ic(ICON[s.sev][0])}</span><b>${esc(s.title)}</b></span></summary><p class="mut">${esc(s.why)}</p><div class="acts">${btns(s, i)}</div></details>`;

A.sig = el => { const a = shown[el.dataset.i].act, o = { store: a.storeId || ui.store }; if (a.month) o[a.tab === 'salary' ? 'pm' : 'month'] = a.month; if (a.bill) o.billMonth = a.bill; if (a.go === 'report') return A.edrep({ dataset: { s: a.storeId, d: a.date, p: a.part } }); if (a.go === 'staff') { o.staffTab = a.tab; if (a.kind) { o.kind = a.kind; o.week = a.week; o.store = 'all'; } } if (a.go === 'money') o.moneyTab = a.tab || 'profit'; if (a.go === 'person' || a.go === 'leave') { o.person = a.staffId; delete o.store; } if (a.go === 'ticket') { o.ticket = a.ticket; delete o.store; } if (a.go === 'roster') o.rosWeek = a.week; if (a.go === 'support') { o.supTab = 'day'; o.supDate = a.date || today(); } if (a.go === 'day') { o.day = a.date; o.dayShift = a.shift; } if (a.staffId && a.go === 'staff' && a.tab === 'list') o.person = a.staffId; go(a.go, o); };
A.sigmsg = el => message('Message to send', shown[el.dataset.i].msg);
A.sigdone = el => { const s = shown[el.dataset.i]; save(() => handle(s.key), 'Done. It comes back only if it happens again.'); };
A.all = () => { ui.all = !ui.all; render(true); };
A.store = el => go('store', { store: el.dataset.s });
A.daily = el => { const d = el.dataset.d; message(`Daily report, ${dayName(d).toLowerCase()}`, C.dailyMessage(box.D, d, now())); };

// The last seven days: two bars for each day, one for each part of the report. A bar opens its part. Green is in, yellow waits for your check, dashed is missing.
const PART = [['1', 'Whole store', ['pack', 'put']], ['m', 'Store metrics', ['nums']]];
function shelf(sts) {
  const t = today(), ds = Array.from({ length: 7 }, (_, i) => C.addDays(t, i - 6)), n = now();
  const dow = `<div class="dow" aria-hidden="true">${ds.map(d => `<span>${d === t ? 'Today' : day(d, { weekday: 'short' })}</span>`).join('')}</div>`;
  const rows = sts.map(st => {
    const last = C.addDays(t, -1), z = daySum([st], last), ask = C.needsPut(box.D, st);
    const cells = ds.map(d => { const r = C.storeRep(box.D, st.id, d), P = C.dayParts(r), left = C.dayLeft(box.D, st, d), wait = r && r.done && !r.ok && r.by && r.by.k !== 'o' ? C.dayHands(r) : null, over = C.dayReady(d, n) && !(st.since && d < st.since);
      return `<div>${PART.map(([p, name, K0]) => { const K = K0.filter(k => k !== 'put' || ask || P.put), miss = K.filter(k => left.includes(k)), here = K.length > miss.length, chk = here && wait && (p === 'm' ? wait.n.length : wait.l.length) > 0;
        const txt = `${st.name}, ${dayName(d)}, ${name}: ${here ? `${miss.length ? `the ${C.PARTS[miss[0]]} is missing` : 'added'}${chk ? ', to check' : ''}` : over ? 'missing' : 'not due yet'}`;
        return `<button class="bin${here ? '' : over ? ' none' : ' wait'}" data-do="edrep" data-s="${esc(st.id)}" data-d="${d}" data-p="${p}" title="${esc(txt)}" aria-label="${esc(txt)}">${here ? `<i class="${chk || miss.length ? 'watch' : 'good'}" style="width:${miss.length ? 50 : 100}%"></i>` : ''}</button>`; }).join('')}</div>`; }).join('');
    const said = z ? (z.orders != null ? `${n0(z.orders)} orders` : [z.ipp != null ? `IPP ${Math.round(z.ipp)}` : '', z.units != null ? `${n0(z.units)} put away` : ''].filter(Boolean).join(', ') || 'Report added') : 'No report';
    return `<div><button class="nm" data-do="store" data-s="${esc(st.id)}">${sts.length > 1 ? esc(st.name) : 'This week'}<span>${said} yesterday</span></button><div class="rack">${cells}</div>${dow}</div>`; }).join('');
  return `<div class="shelf">${rows}</div><div class="key" aria-hidden="true"><span><b class="bin"><i class="good" style="width:100%"></i></b>Added</span><span><b class="bin"><i class="watch" style="width:100%"></i></b>To check</span><span><b class="bin"><i class="watch" style="width:50%"></i></b>Half</span><span><b class="bin none"></b>Missing</span></div>`;
}
/* The numbers of a day, for one store or several together. With `to` it is all the days up to then. Who came is from Attendance and the roster.
   Averages of several days or stores: a day with more orders counts for more. */
export const daySum = (sts, d, to = d) => {
  const W = sts.flatMap(st => C.storeDays(box.D, st.id, d, to).map(x => ({ ...x, came: Object.values(C.cameTo(box.D, st, x.date)) }))); if (!W.length) return null;
  const has = k => W.filter(x => x[k] != null), add = k => { const L = has(k); return L.length ? C.sum(L.map(x => x[k])) : null; }, avg = k => { const L = has(k), w = C.sum(L.map(x => x.orders || 1)); return L.length ? C.sum(L.map(x => x[k] * (x.orders || 1))) / w : null; }, M = W.flatMap(x => x.came);
  return { n: W.length, orders: add('orders'), units: add('units'), rto: add('rto'), loss: add('loss'), sales: add('sales'), ipp: avg('ipp'), def: avg('def'), on: avg('ontime'), upo: avg('upo'), here: C.sum(M.map(c => c.here)), of: C.sum(M.map(c => c.of)) };
};
// The numbers of a day. Turn a card to see the target and the day before.
function figures(sts, d) {
  const a = daySum(sts, d), b = daySum(sts, C.addDays(d, -1)), g = sts.length === 1 ? C.targets(sts[0]) : null, target = C.sum(sts.map(s => C.targets(s).orders)), lim = C.sum(sts.map(s => C.num(C.targets(s).stockLoss))); if (!a) return '';
  const was = v => (v == null ? 'No report before it' : `Day before: ${v}`), card = (k, v, l, back, more, c = '') => flip(`fig-${k}`, `<b class="${c}">${v}</b><span>${l}</span>`, `<b>${back}</b><span>${more}</span>`), L = [];
  if (a.orders != null) L.push(card('o', n0(a.orders), 'orders', target ? `Target ${n0(target)}` : 'No target set', `${a.upo != null ? `${C.r2(a.upo)} items an order. ` : ''}${was(b && b.orders != null ? n0(b.orders) : null)}`, target && a.orders < target * 0.9 ? 'watch' : ''));
  if (a.ipp != null) L.push(card('i', Math.round(a.ipp), 'IPP', g ? `Target ${g.ipp}` : 'All stores', was(b && b.ipp != null ? Math.round(b.ipp) : null), g && a.ipp < g.ipp * 0.98 ? 'fix' : ''));
  if (a.units != null) L.push(card('u', n0(a.units), 'put away', 'Sum of transactionQty', was(b && b.units != null ? n0(b.units) : null)));
  if (a.def != null) L.push(card('d', `${C.r2(a.def)}%`, 'defects', g && C.has(g.def) ? `Limit ${C.r2(g.def)}%` : 'No limit set', was(b && b.def != null ? `${C.r2(b.def)}%` : null), g && C.has(g.def) && a.def > C.num(g.def) ? 'fix' : ''));
  if (a.on != null) L.push(card('t', `${n1(a.on)}%`, 'sent on time', g ? `Target ${g.ontime}%` : 'All stores', was(b && b.on != null ? `${n1(b.on)}%` : null), g && a.on < g.ontime ? 'fix' : ''));
  if (a.rto != null) L.push(card('r', n0(a.rto), 'RTO', a.orders ? `${C.r2((a.rto / a.orders) * 100)}% of the orders` : 'Orders that came back', was(b && b.rto != null ? n0(b.rto) : null)));
  if (a.loss != null) L.push(card('l', inr(Math.abs(a.loss)), a.loss < 0 ? 'more found' : 'lost', lim ? `Limit ${inr(lim)}` : 'No limit set', was(b && b.loss != null ? lostText(b.loss) : null), lim && a.loss > lim ? 'fix' : ''));
  if (a.of) L.push(card('c', `${n1(a.here)} of ${n0(a.of)}`, 'staff came', 'From Attendance', was(b && b.of ? `${n1(b.here)} of ${n0(b.of)}` : null), a.here < a.of * 0.8 ? 'fix' : ''));
  return `<div class="figs flips">${L.join('')}</div>`;
}

V.today = () => {
  const sts = scope(); shown = list();
  if (!sts.length) return `<section class="band"><h1>Add your first store</h1></section>`;
  const urgent = shown.filter(s => s.sev === 3).length, P = paged('todo', shown, ui.store), y = C.addDays(today(), -1);
  const m = C.monthOf(today());
  const wait = box.admin ? C.sum(sts.map(x => C.toCheck(box.D, x, today()).length)) : 0;
  const rows = sts.map(st => { const z = daySum([st], C.addDays(today(), -7), y), sd = C.storeDays(box.D, st.id, C.addDays(today(), -7), y), L = sd.filter(x => x.orders != null), U = sd.filter(x => x.units != null), avg = L.length ? C.sum(L.map(x => x.orders)) / L.length : 0, n = sd.length, zp = z && z.ipp, zu = U.length ? C.sum(U.map(x => x.units)) / U.length : 0, gi = C.targets(st).ipp, g = C.targets(st).orders, p = box.admin ? C.profit(box.D, st.id, m, today()) : null;
    return `<button class="row" data-do="store" data-s="${esc(st.id)}"><span><h3>${esc(st.name)}</h3>${!avg && n ? `<span class="mut sm">${[zp != null ? `IPP ${Math.round(zp)}, target ${gi}` : '', zu ? `${n0(zu)} put away a day` : ''].filter(Boolean).join('. ')}</span><span class="bar" style="display:block"><i class="${zp == null || zp >= gi ? 'good' : zp >= gi * 0.9 ? 'watch' : 'fix'}" style="width:${zp == null || !gi ? 100 : Math.min(100, (zp / gi) * 100)}%"></i></span>` : `<span class="mut sm">${n0(avg)} orders a day this week${g ? `, target ${n0(g)}` : ''}</span><span class="bar" style="display:block"><i class="${!g || avg >= g ? 'good' : avg >= g * 0.9 ? 'watch' : 'fix'}" style="width:${g ? Math.min(100, (avg / g) * 100) : 100}%"></i></span>`}</span>${p && p.ready ? `<span class="r"><b class="${p.profit < 0 ? 'fix' : 'good'}" style="font-size:21px">${short(p.profit)}</b><br><span class="mut sm">${p.profit < 0 ? 'loss' : 'profit'} so far</span></span>` : ''}${ic('next')}</button>`; }).join('');
  return `<section class="band"><h1>${urgent ? `${plural(urgent, 'thing')} to fix today` : shown.length ? 'Nothing urgent today' : sts.length > 1 ? 'All stores are on track' : `${esc(sts[0].name)} is on track`}${hint('Every day has two bars: Whole store with the two lists, and Store metrics. Tap a bar to open it. Yellow waits for your check, half a bar means that one of the two lists is missing, and a dashed bar means that nothing came.')}</h1>${shelf(sts)}</section>
  <div class="wrap two"><section class="sec">${alertCard()}${wait ? `<button class="tock" data-do="nav" data-v="check">${ic('report')}<span><b>${plural(wait, 'report')} to check</b><br>With photos and files from your incharges and managers</span>${ic('next')}</button>` : ''}<div class="quick"><button data-do="edrep" data-s="${esc(sts.length === 1 ? sts[0].id : '')}" data-p="1"><span class="ic1 v">${ic('list')}</span>Whole store</button><button data-do="edrep" data-s="${esc(sts.length === 1 ? sts[0].id : '')}" data-p="m"><span class="ic1 o">${ic('gauge')}</span>Store metrics</button><button data-do="toatt"><span class="ic1 g">${ic('calendar')}</span>Attendance</button><button data-do="tocompare"${sts.length === 1 ? ` data-s="${esc(sts[0].id)}"` : ''}><span class="ic1 b">${ic('compare')}</span>Compare shifts</button><button data-do="daily" data-d="${y}"><span class="ic1 y">${ic('send')}</span>Daily report</button><button data-do="replog"><span class="ic1 p">${ic('clock')}</span>All reports</button></div>
    <div class="head" style="margin-top:26px"><h2>Do now${shown.length ? ` <span class="mut" style="font-weight:400">${shown.length}</span>` : ''}</h2>${shown.length > 1 ? `<button class="link" data-do="all">${ui.all ? 'Show as cards' : 'Show as a list'}</button>` : ''}</div>
    ${!shown.length ? empty('All clear', 'The app keeps checking every report you add.') : ui.all ? `<div class="list" data-list="todo">${P.rows.map(s => line(s, shown.indexOf(s))).join('')}</div>${P.nav}` : swipe('todo', shown.slice(0, 8).map(todo), 'Things to do')}${!ui.all && shown.length > 8 ? `<button class="link" data-do="all">See all ${shown.length}</button>` : ''}</section>
  <div><section class="sec"><div class="head"><h2>Yesterday${hint('Tap a card to turn it over. The back shows your target and the day before.')}</h2>${sts.length === 1 ? `<button class="link" data-do="openday" data-s="${esc(sts[0].id)}" data-d="${y}">See the day${ic('next')}</button>` : ''}</div>${figures(sts, y) || empty('No report for yesterday', 'Add the two lists or the store metrics to see the figures.')}</section>
  <section class="sec"><h2>Stores this month</h2><div class="list">${rows}</div></section></div></div>`;
};

/* ---------- one store ---------- */
// The last days of the store report, side by side. Only the columns that have a number.
function storeTable(sd, id) {
  const D = sd.filter(x => x.done).slice(-14).reverse(); if (!D.length) return ''; const cols = [['orders', 'Orders', n0], ['ipp', 'IPP', n0], ['units', 'Put away', n0], ['def', 'Defects', v => `${C.r2(v)}%`], ['upo', 'Items an order', C.r2], ['items', 'Items sold', n0], ['rto', 'RTO', n0], ['sales', 'Sales', inr], ['ontime', 'On time', v => `${n1(v)}%`], ['late', 'Late', n0], ['cancelled', 'Cancelled', n0], ['loss', 'Lost', inr]].filter(([k]) => D.some(x => x[k] != null));
  return `<section class="sec"><h2>Whole store, day by day${hint('From the report of each day. Tap a day to open it.')}</h2><div class="cwrap"><table class="ctab ppl days"><thead><tr><th>Day</th>${cols.map(c => `<th>${c[1]}</th>`).join('')}</tr></thead><tbody>${D.map(x => `<tr><th scope="row"><button class="link nm2" data-do="openday" data-s="${esc(id)}" data-d="${x.date}" data-n="*">${day(x.date, { weekday: 'short', day: 'numeric', month: 'short' })}</button></th>${cols.map(([k, , f]) => `<td>${x[k] == null ? '–' : f(x[k])}</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>`;
}
let pts = [], ptw = 'orders';
V.store = () => {
  const st = C.storeOf(box.D, ui.store) || stores()[0]; if (!st) return V.today();
  const t = today(), g = C.targets(st), from = C.addDays(t, -29), y = C.addDays(t, -1);
  // Without an order count the chart shows the quantity put away.
  const sd = C.storeDays(box.D, st.id, from, t), at = Object.fromEntries(sd.map(x => [x.date, x])), byQty = !sd.some(x => x.orders != null) && sd.some(x => x.units != null), aim = byQty ? 0 : g.orders; ptw = byQty ? 'put away' : 'orders';
  pts = Array.from({ length: 30 }, (_, i) => { const d = C.addDays(from, i); return { d, v: (at[d] || {})[byQty ? 'units' : 'orders'] || 0 }; });
  const max = Math.max(1, aim * 1.1, ...pts.map(p => p.v)), SD = C.shiftDays(box.D, st, C.addDays(t, -7), t);
  const shifts = C.shiftsOf(st).map(sh => { const x = C.addShifts(SD, sh.name, C.addDays(t, -7), t) || {}; return { n: sh.name, ipp: x.ipp || 0, orders: x.perDay, units: x.units ? x.units / x.n : null, came: x.came }; });
  const L = box.admin ? C.leaks(box.D, st.id, t) : null, top = L && L.rows.length ? L.rows[0].amount : 1;
  const mx = Math.max(g.ipp * 1.15, ...shifts.map(s => s.ipp));
  return `<section class="band"><button class="link" style="color:#fff" data-do="home">${ic('back')}All stores</button><h1>${esc(st.name)}</h1>${shelf([st])}</section><div class="wrap">
  <section class="sec"><div class="quick" style="margin-bottom:26px"><button data-do="edrep" data-s="${esc(st.id)}" data-p="1"><span class="ic1 v">${ic('list')}</span>Whole store</button><button data-do="edrep" data-s="${esc(st.id)}" data-p="m"><span class="ic1 o">${ic('gauge')}</span>Store metrics</button><button data-do="openday" data-s="${esc(st.id)}" data-d="${y}"><span class="ic1 g">${ic('report')}</span>Yesterday</button><button data-do="tocompare" data-s="${esc(st.id)}"><span class="ic1 b">${ic('compare')}</span>Compare shifts</button>${box.admin ? `<button data-do="replog"><span class="ic1 p">${ic('clock')}</span>All reports</button><button data-do="editstore" data-s="${esc(st.id)}"><span class="ic1 y">${ic('store')}</span>Edit store</button>` : ''}</div><div class="head"><h2>Yesterday${hint('Tap a card to turn it over. The back shows your target and the day before.')}</h2><button class="link" data-do="openday" data-s="${esc(st.id)}" data-d="${y}">See the day${ic('next')}</button></div>${figures([st], y) || empty('No report for yesterday', 'Add the two lists or the store metrics to see the figures.')}</section>
  <div class="half"><section class="sec"><h2>${byQty ? 'Put away a day' : 'Orders a day'}, last 30 days</h2><div class="card"><p class="mut sm" id="readout">${aim ? `Dashed line is your target of ${n0(aim)}. Tap a bar for its day.` : 'Tap a bar for its day.'}</p><div class="cols" style="margin-top:10px">${pts.map((p, i) => `<button data-do="pt" data-i="${i}" class="${aim && p.d < t && p.v < aim * 0.9 ? 'low' : ''}" aria-label="${dayName(p.d)}: ${n0(p.v)} ${ptw}"><i style="height:${(p.v / max) * 100}%"></i></button>`).join('')}${aim ? `<u style="bottom:${(aim / max) * 100}%"></u>` : ''}</div><div class="row mut sm" style="margin-top:4px"><span>${day(from)}</span><span>Today</span></div></div></section>
  <section class="sec"><h2>Packing speed by shift${hint(`From the packer list of the whole store, last 7 days. The roster says who worked in which shift. The line marks your target of ${g.ipp}.`)}</h2><div class="list" style="margin-top:10px">${shifts.map(s => `<div><div class="row"><b>${esc(s.n)}</b><b>${s.ipp ? Math.round(s.ipp) : '–'}</b></div><div class="bar"><i class="${s.ipp >= g.ipp * 0.98 ? 'good' : s.ipp >= g.ipp * 0.9 ? 'watch' : 'fix'}" style="width:${(s.ipp / mx) * 100}%"></i><u style="left:${(g.ipp / mx) * 100}%"></u></div><p class="mut sm" style="margin-top:7px">${[s.orders != null ? `${n0(s.orders)} orders a day` : '', s.units ? `${n0(s.units)} put away` : '', s.came != null ? `${Math.round(s.came)}% came` : ''].filter(Boolean).join(', ') || 'No packing numbers yet'}</p></div>`).join('')}</div></section></div>
  ${storeTable(sd, st.id)}
  ${L ? `<section class="sec"><h2>${L.rows.length ? `About ${short(L.total)} a month is being lost` : 'Where money is lost'}</h2>${L.rows.length ? `<p class="mut">Worked out from the last ${plural(L.days, 'day')} of reports.</p><div class="list" style="margin-top:12px">${L.rows.map(r => `<div><div class="row"><b>${esc(r.name)}</b><b>${inr(r.amount)}</b></div><div class="bar"><i class="fix" style="width:${(r.amount / top) * 100}%"></i></div>${r.note ? `<p class="mut sm" style="margin-top:7px">${esc(r.note)}</p>` : ''}</div>`).join('')}</div><div class="acts" style="margin-top:14px">${box.cloud ? '' : `<button class="btn main" data-do="plan" data-s="${esc(st.id)}">Make a 7-day plan</button>`}</div>` : empty('Nothing found yet', 'This fills in from the daily reports, pay and what Zepto pays you.')}</section>` : ''}</div>`;
};
A.home = () => go('today', { store: 'all' });
A.pt = el => { const p = pts[el.dataset.i]; $('#readout').textContent = `${dayName(p.d)}: ${n0(p.v)} ${ptw}`; };
A.plan = el => go('plan', { store: el.dataset.s });
