// Today: the shelf of shifts, what to fix, the key figures, and one page per store.
import * as C from './core.js';
import { box, handle } from './data.js';
import { alertCard } from './alerts-view.js';
import { V, A, ui, esc, inr, n0, n1, short, day, dayName, plural, ic, scope, stores, empty, message, go, render, save, toast, now, today, seg, $, team, hint, flip, swipe, paged } from './ui.js';

const list = () => { const t = Date.now(), ids = new Set(scope().map(s => s.id)); return C.signals(box.D, now()).filter(s => (ui.store === 'all' || ids.has(s.storeId)) && !(box.D.handled[s.key] && (!box.D.handled[s.key].until || box.D.handled[s.key].until > t))); };
export const openCount = () => list().filter(s => s.sev === 3).length;
let shown = [], idx = [];
const ICON = { 3: ['alert', 'fix', 'Urgent'], 2: ['clock', 'watch', 'Soon'], 1: ['info', 'mut', 'Good to know'] };
// One thing to do. As a card to swipe, or as a line that opens.
const mark = s => `${ic(ICON[s.sev][0])}${ICON[s.sev][2]}`, btns = (s, i) => `<button class="btn main" data-do="sig" data-i="${i}">${esc(s.act.label)}</button>${s.msg ? `<button class="btn" data-do="sigmsg" data-i="${i}">${ic('send')}Message</button>` : ''}<button class="btn" data-do="sigdone" data-i="${i}">${ic('ok')}Done</button>`;
const todo = (s, i) => `<article class="tdc s${s.sev}"><span class="k ${ICON[s.sev][1]}">${mark(s)}</span><h3>${esc(s.title)}</h3><p>${esc(s.why)}</p><div class="foot2${s.msg ? '' : ' one'}">${btns(s, i)}</div></article>`;
const line = (s, i) => `<details class="tdl"><summary><span class="row"><span class="${ICON[s.sev][1]}">${ic(ICON[s.sev][0])}</span><b>${esc(s.title)}</b></span></summary><p class="mut">${esc(s.why)}</p><div class="acts">${btns(s, i)}</div></details>`;

A.sig = el => { const a = shown[el.dataset.i].act, o = { store: a.storeId || ui.store }; if (a.month) o[a.tab === 'salary' ? 'pm' : 'month'] = a.month; if (a.bill) o.billMonth = a.bill; if (a.go === 'report') o.rep = { storeId: a.storeId, date: a.date, shift: a.shift }; if (a.go === 'staff') { o.staffTab = a.tab; if (a.kind) { o.kind = a.kind; o.week = a.week; o.store = 'all'; } } if (a.go === 'money') o.moneyTab = a.tab || 'profit'; if (a.go === 'person' || a.go === 'leave') { o.person = a.staffId; delete o.store; } if (a.go === 'ticket') { o.ticket = a.ticket; delete o.store; } if (a.go === 'roster') o.rosWeek = a.week; if (a.go === 'support') { o.supTab = 'day'; o.supDate = a.date || today(); } if (a.go === 'day') { o.day = a.date; o.dayShift = a.shift; } if (a.staffId && a.go === 'staff' && a.tab === 'list') o.person = a.staffId; go(a.go, o); };
A.sigmsg = el => message('Message to send', shown[el.dataset.i].msg);
A.sigdone = el => { const s = shown[el.dataset.i]; save(() => handle(s.key), 'Done. It comes back only if it happens again.'); };
A.all = () => { ui.all = !ui.all; render(true); };
// A shift that has a report opens its details. An empty one opens the form.
A.bin = el => { const d = box.D.days.find(x => x.storeId === el.dataset.s && x.date === el.dataset.d), done = d && d.shifts && d.shifts[el.dataset.n] && d.shifts[el.dataset.n].done; if (done) return A.openday(el); go('report', { rep: { storeId: el.dataset.s, date: el.dataset.d, shift: el.dataset.n } }); };
A.store = el => go('store', { store: el.dataset.s });
A.daily = el => { const d = el.dataset.d; message(`Daily report, ${dayName(d).toLowerCase()}`, C.dailyMessage(box.D, d, now())); };

function shelf(sts) {
  const t = today(), ds = Array.from({ length: 7 }, (_, i) => C.addDays(t, i - 6)), n = now();
  const dow = `<div class="dow" aria-hidden="true">${ds.map(d => `<span>${d === t ? 'Today' : day(d, { weekday: 'short' })}</span>`).join('')}</div>`;
  const rows = sts.map(st => {
    const last = C.addDays(t, -1), sum = d => C.sum(C.eachShift(box.D, st.id, d, d).filter(x => x.sh.done).map(x => C.totals(box.D, st, x.name, x.sh).orders));
    const cells = ds.map(d => { const rec = (box.D.days.find(x => x.storeId === st.id && x.date === d) || {}).shifts || {};
      return `<div>${C.shiftsOf(st).map(sh => { const s = rec[sh.name], ready = s && s.done, h = ready ? C.health(st, C.totals(box.D, st, sh.name, s)) : null, over = C.shiftEnds(sh, d) < n && !(st.since && d < st.since);
        const g = C.grade(h), txt = `${st.name}, ${dayName(d)}, ${sh.name}: ${ready ? (h == null ? 'reported' : `score ${Math.round(h)} of 100`) : over ? 'no report' : 'not due yet'}`;
        return `<button class="bin${ready ? '' : over ? ' none' : ' wait'}" data-do="bin" data-s="${esc(st.id)}" data-d="${d}" data-n="${esc(sh.name)}" title="${esc(txt)}" aria-label="${esc(txt)}">${ready ? `<i class="${g === 'none' ? 'good' : g}" style="width:${Math.max(8, h ?? 100)}%"></i>` : ''}</button>`; }).join('')}</div>`; }).join('');
    const o = sum(last);
    return `<div><button class="nm" data-do="store" data-s="${esc(st.id)}">${sts.length > 1 ? esc(st.name) : 'This week'}<span>${o ? `${n0(o)} orders yesterday` : 'No orders entered yesterday'}</span></button><div class="rack">${cells}</div>${dow}</div>`; }).join('');
  return `<div class="shelf">${rows}</div><div class="key" aria-hidden="true"><span><b class="bin"><i class="good" style="width:100%"></i></b>On target</span><span><b class="bin"><i class="watch" style="width:75%"></i></b>Close</span><span><b class="bin"><i class="fix" style="width:45%"></i></b>Fix</span><span><b class="bin none"></b>No report</span></div>`;
}
const daySum = (sts, d) => { const xs = sts.flatMap(st => C.eachShift(box.D, st.id, d, d).filter(x => x.sh.done).map(x => C.totals(box.D, st, x.name, x.sh))), T = k => C.sum(xs.map(t => t[k])), L = xs.filter(t => t.late != null), lo = C.sum(L.map(t => t.orders)), it = T('items'); return xs.length ? { n: xs.length, orders: T('orders'), on: lo ? 100 - (C.sum(L.map(t => t.late)) / lo) * 100 : null, wrong: it ? (T('defects') / it) * 1000 : null, here: T('here'), of: T('rostered') } : null; };
// Four numbers for a day. Turn a card to see the target and the day before.
function figures(sts, d) {
  const a = daySum(sts, d), b = daySum(sts, C.addDays(d, -1)), g = sts.length === 1 ? C.targets(sts[0]) : null, target = C.sum(sts.map(s => C.targets(s).orders)); if (!a) return '';
  const was = v => (v == null ? 'No report before it' : `Day before: ${v}`), card = (k, v, l, back, more, c = '') => flip(`fig-${k}`, `<b class="${c}">${v}</b><span>${l}</span>`, `<b>${back}</b><span>${more}</span>`);
  return `<div class="figs flips">${card('o', n0(a.orders), 'orders', target ? `Target ${n0(target)}` : 'No target set', was(b && n0(b.orders)), target && a.orders < target * 0.9 ? 'watch' : '')}${card('t', a.on == null ? '–' : `${n1(a.on)}%`, 'sent on time', g ? `Target ${g.ontime}%` : 'All stores', was(b && b.on != null ? `${n1(b.on)}%` : null), g && a.on != null && a.on < g.ontime ? 'fix' : '')}${card('w', a.wrong == null ? '–' : n1(a.wrong), 'wrong items per 1,000', g ? `Limit ${g.defects}` : 'All stores', was(b && b.wrong != null ? n1(b.wrong) : null), g && a.wrong > g.defects ? 'fix' : '')}${card('c', `${n0(a.here)} of ${n0(a.of)}`, 'staff came', `${plural(a.n, 'shift')} reported`, was(b && `${n0(b.here)} of ${n0(b.of)}`), a.of && a.here < a.of * 0.8 ? 'fix' : '')}</div>`;
}

V.today = () => {
  const sts = scope(); shown = list();
  if (!sts.length) return `<section class="band"><h1>Add your first store</h1></section>`;
  const urgent = shown.filter(s => s.sev === 3).length, P = paged('todo', shown, ui.store), y = C.addDays(today(), -1);
  const m = C.monthOf(today());
  const wait = box.admin ? C.sum(sts.map(x => C.toCheck(box.D, x, today()).length)) : 0;
  const rows = sts.map(st => { const w = C.eachShift(box.D, st.id, C.addDays(today(), -7), y).filter(x => x.sh.done), n = new Set(w.map(x => x.date)).size, avg = n ? C.sum(w.map(x => C.totals(box.D, st, x.name, x.sh).orders)) / n : 0, g = C.targets(st).orders, p = box.admin ? C.profit(box.D, st.id, m, today()) : null;
    return `<button class="row" data-do="store" data-s="${esc(st.id)}"><span><h3>${esc(st.name)}</h3><span class="mut sm">${n0(avg)} orders a day this week${g ? `, target ${n0(g)}` : ''}</span><span class="bar" style="display:block"><i class="${!g || avg >= g ? 'good' : avg >= g * 0.9 ? 'watch' : 'fix'}" style="width:${g ? Math.min(100, (avg / g) * 100) : 100}%"></i></span></span>${p && p.ready ? `<span class="r"><b class="${p.profit < 0 ? 'fix' : 'good'}" style="font-size:21px">${short(p.profit)}</b><br><span class="mut sm">${p.profit < 0 ? 'loss' : 'profit'} so far</span></span>` : ''}${ic('next')}</button>`; }).join('');
  return `<section class="band"><h1>${urgent ? `${plural(urgent, 'thing')} to fix today` : shown.length ? 'Nothing urgent today' : sts.length > 1 ? 'All stores are on track' : `${esc(sts[0].name)} is on track`}${hint('Every small bar is one shift. The fuller it is, the better the shift went. Tap a bar to open its report. An empty dashed bar means no report came.')}</h1>${shelf(sts)}</section>
  <div class="wrap two"><section class="sec">${alertCard()}${wait ? `<button class="tock" data-do="nav" data-v="check">${ic('report')}<span><b>${plural(wait, 'report')} to check</b><br>With photos and files from your incharges and managers</span>${ic('next')}</button>` : ''}<div class="quick"><button data-do="nav" data-v="report"><span class="ic1 v">${ic('report')}</span>Shift report</button><button data-do="tocompare"${sts.length === 1 ? ` data-s="${esc(sts[0].id)}"` : ''}><span class="ic1 b">${ic('compare')}</span>Compare shifts</button><button data-do="daily" data-d="${y}"><span class="ic1 y">${ic('send')}</span>Daily report</button></div>
    <div class="head" style="margin-top:26px"><h2>Do now${shown.length ? ` <span class="mut" style="font-weight:400">${shown.length}</span>` : ''}</h2>${shown.length > 1 ? `<button class="link" data-do="all">${ui.all ? 'Show as cards' : 'Show as a list'}</button>` : ''}</div>
    ${!shown.length ? empty('All clear', 'The app keeps checking every report you add.') : ui.all ? `<div class="list" data-list="todo">${P.rows.map(s => line(s, shown.indexOf(s))).join('')}</div>${P.nav}` : swipe('todo', shown.slice(0, 8).map(todo), 'Things to do')}${!ui.all && shown.length > 8 ? `<button class="link" data-do="all">See all ${shown.length}</button>` : ''}</section>
  <div><section class="sec"><div class="head"><h2>Yesterday${hint('Tap a card to turn it over. The back shows your target and the day before.')}</h2>${sts.length === 1 ? `<button class="link" data-do="openday" data-s="${esc(sts[0].id)}" data-d="${y}">See each shift${ic('next')}</button>` : ''}</div>${figures(sts, y) || empty('No reports for yesterday', 'Add a shift report to see the figures.')}</section>
  <section class="sec"><h2>Stores this month</h2><div class="list">${rows}</div></section></div></div>`;
};

/* ---------- one store ---------- */
let pts = [];
V.store = () => {
  const st = C.storeOf(box.D, ui.store) || stores()[0]; if (!st) return V.today();
  const t = today(), g = C.targets(st), from = C.addDays(t, -29), xs = C.eachShift(box.D, st.id, from, t).filter(x => x.sh.done).map(x => ({ ...x, t: C.totals(box.D, st, x.name, x.sh) }));
  pts = Array.from({ length: 30 }, (_, i) => { const d = C.addDays(from, i); return { d, v: C.sum(xs.filter(x => x.date === d).map(x => x.t.orders)) }; });
  const max = Math.max(1, g.orders * 1.1, ...pts.map(p => p.v)), y = C.addDays(t, -1);
  const shifts = C.shiftsOf(st).map(sh => { const w = xs.filter(x => x.name === sh.name).slice(-7).map(x => x.t), hrs = C.sum(w.map(x => x.hrs)), ipp = hrs ? C.sum(w.map(x => (x.ipp || 0) * x.hrs)) / hrs : 0, o = C.sum(w.map(x => x.orders)), it = C.sum(w.map(x => x.items)); return { n: sh.name, ipp, on: o ? 100 - (C.sum(w.map(x => x.late)) / o) * 100 : null, de: it ? (C.sum(w.map(x => x.defects)) / it) * 1000 : null }; });
  const L = box.admin ? C.leaks(box.D, st.id, t) : null, top = L && L.rows.length ? L.rows[0].amount : 1;
  const mx = Math.max(g.ipp * 1.15, ...shifts.map(s => s.ipp));
  return `<section class="band"><button class="link" style="color:#fff" data-do="home">${ic('back')}All stores</button><h1>${esc(st.name)}</h1>${shelf([st])}</section><div class="wrap">
  <section class="sec"><div class="quick${box.admin ? '' : ' two2'}" style="margin-bottom:26px"><button data-do="openday" data-s="${esc(st.id)}" data-d="${t}"><span class="ic1 v">${ic('report')}</span>Today’s reports</button><button data-do="tocompare" data-s="${esc(st.id)}"><span class="ic1 b">${ic('compare')}</span>Compare shifts</button>${box.admin ? `<button data-do="editstore" data-s="${esc(st.id)}"><span class="ic1 o">${ic('store')}</span>Edit store</button>` : ''}</div><div class="head"><h2>Yesterday${hint('Tap a card to turn it over. The back shows your target and the day before.')}</h2><button class="link" data-do="openday" data-s="${esc(st.id)}" data-d="${y}">See each shift${ic('next')}</button></div>${figures([st], y) || empty('No reports for yesterday', 'Add a shift report to see the figures.')}</section>
  <div class="half"><section class="sec"><h2>Orders a day, last 30 days</h2><div class="card"><p class="mut sm" id="readout">${g.orders ? `Dashed line is your target of ${n0(g.orders)}. Tap a bar for its day.` : 'Tap a bar for its day.'}</p><div class="cols" style="margin-top:10px">${pts.map((p, i) => `<button data-do="pt" data-i="${i}" class="${g.orders && p.d < t && p.v < g.orders * 0.9 ? 'low' : ''}" aria-label="${dayName(p.d)}: ${n0(p.v)} orders"><i style="height:${(p.v / max) * 100}%"></i></button>`).join('')}${g.orders ? `<u style="bottom:${(g.orders / max) * 100}%"></u>` : ''}</div><div class="row mut sm" style="margin-top:4px"><span>${day(from)}</span><span>Today</span></div></div></section>
  <section class="sec"><h2>Packing speed by shift${hint(`IPP is items packed in an hour by each packer. This is the average of the last 7 shifts. The line marks your target of ${g.ipp}.`)}</h2><div class="list" style="margin-top:10px">${shifts.map(s => `<div><div class="row"><b>${esc(s.n)}</b><b>${s.ipp ? Math.round(s.ipp) : '–'}</b></div><div class="bar"><i class="${s.ipp >= g.ipp * 0.98 ? 'good' : s.ipp >= g.ipp * 0.9 ? 'watch' : 'fix'}" style="width:${(s.ipp / mx) * 100}%"></i><u style="left:${(g.ipp / mx) * 100}%"></u></div><p class="mut sm" style="margin-top:7px">${s.on != null ? `${n1(s.on)}% on time, ` : ''}${s.de != null ? `${n1(s.de)} wrong items per 1,000` : 'No packing numbers yet'}</p></div>`).join('')}</div></section></div>
  ${L ? `<section class="sec"><h2>${L.rows.length ? `About ${short(L.total)} a month is being lost` : 'Where money is lost'}</h2>${L.rows.length ? `<p class="mut">Worked out from the last ${plural(L.days, 'day')} of reports.</p><div class="list" style="margin-top:12px">${L.rows.map(r => `<div><div class="row"><b>${esc(r.name)}</b><b>${inr(r.amount)}</b></div><div class="bar"><i class="fix" style="width:${(r.amount / top) * 100}%"></i></div>${r.note ? `<p class="mut sm" style="margin-top:7px">${esc(r.note)}</p>` : ''}</div>`).join('')}</div><div class="acts" style="margin-top:14px">${box.cloud ? '' : `<button class="btn main" data-do="plan" data-s="${esc(st.id)}">Make a 7-day plan</button>`}</div>` : empty('Nothing found yet', 'This fills in from shift reports, pay and what Zepto pays you.')}</section>` : ''}</div>`;
};
A.home = () => go('today', { store: 'all' });
A.pt = el => { const p = pts[el.dataset.i]; $('#readout').textContent = `${dayName(p.d)}: ${n0(p.v)} orders`; };
A.plan = el => go('plan', { store: el.dataset.s });
