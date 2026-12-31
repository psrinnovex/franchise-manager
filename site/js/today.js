// Today: the last seven days, what to fix, the key figures, and one page per store.
import * as C from './core.js';
import { box, handle } from './data.js';
import { alertCard } from './alerts-view.js';
import { festToday } from './festive.js';
import { newHelp } from './desk.js';
import { nextDates } from './bank.js';
import { finalLine } from './profit.js';
import { rowsBox, parts, fold } from './plain.js';
import { heroPlace } from './friend.js';
import { wishCard, openWish, wishAt } from './wish.js';
import { langNow } from './speak.js';
import { palOf } from './fest.js';
import { V, A, tell, ui, esc, inr, n0, n1, day, dayName, plural, ic, scope, stores, empty, message, go, save, render, now, today, $, hint, paged } from './ui.js';

// Everything to do, of all stores. What belongs to no store, such as a task for all of them, shows whichever store is chosen.
const every = () => { const t = Date.now(); return C.signals(box.D, now()).filter(s => !(box.D.handled[s.key] && (!box.D.handled[s.key].until || box.D.handled[s.key].until > t))); };
const list = () => { const ids = new Set(scope().map(s => s.id)); return every().filter(s => ui.store === 'all' || !s.storeId || ids.has(s.storeId)); };
// How many urgent ones each store has. The switch at the top shows it, so nothing in another store is missed.
let urgent = {}; export const urgentIn = () => urgent;
export const openCount = () => { const L = every().filter(s => s.sev === 3), ids = new Set(scope().map(s => s.id)); urgent = {}; for (const s of L) if (s.storeId) urgent[s.storeId] = (urgent[s.storeId] || 0) + 1; return L.filter(s => ui.store === 'all' || !s.storeId || ids.has(s.storeId)).length; };
let shown = [], idx = [];
const ICON = { 3: ['alert', 'fix', 'Urgent'], 2: ['clock', 'watch', 'Soon'], 1: ['info', 'mut', 'Good to know'] };
// One thing to do: a line that opens. The first one is open already, so the button for it is one tap away.
const btns = (s, i) => `<button class="btn main" data-do="sig" data-i="${i}">${esc(s.act.label)}</button>${s.msg ? `<button class="btn half" data-do="sigmsg" data-i="${i}">${ic('send')}Message</button>` : ''}<button class="btn half" data-do="sigdone" data-i="${i}">${ic('ok')}Done</button>`;
const line = (s, i, open) => `<details class="tdl" data-k="td${esc(s.key)}"${open ? ' open' : ''}><summary><span class="row"><span class="${ICON[s.sev][1]}">${ic(ICON[s.sev][0])}</span><b>${esc(s.title)}</b></span></summary><p>${esc(s.why)}</p><div class="acts">${btns(s, i)}</div></details>`;

A.sig = el => { const a = shown[el.dataset.i].act, o = { store: a.storeId || ui.store }; if (a.month) o[a.tab === 'salary' ? 'pm' : 'month'] = a.month; if (a.bill) o.billMonth = a.bill; if (a.go === 'report') o.rep = { storeId: a.storeId, date: a.date }; if (a.go === 'staff') { o.staffTab = a.tab; if (a.kind) { o.kind = a.kind; o.week = a.week; o.store = 'all'; } } if (a.go === 'money') o.moneyTab = a.tab || 'profit'; if (a.go === 'person' || a.go === 'leave') { o.person = a.staffId; delete o.store; } if (a.go === 'ticket') { o.ticket = a.ticket; delete o.store; } if (a.go === 'roster') o.rosWeek = a.week; if (a.go === 'support') { o.supTab = 'day'; o.supDate = a.date || today(); } if (a.go === 'day') { o.day = a.date; o.dayShift = a.shift; } if (a.staffId && a.go === 'staff' && a.tab === 'list') o.person = a.staffId; go(a.go, o); };
A.sigmsg = el => message('Message to send', shown[el.dataset.i].msg);
A.sigdone = el => { const s = shown[el.dataset.i]; save(() => handle(s.key), 'Done. It comes back only if it happens again.'); };
A.all = () => { ui.all = !ui.all; render(true); };
// A day that has its store report opens. An empty one opens the form.
A.bin = el => { const r = C.storeRep(box.D, el.dataset.s, el.dataset.d), old = Object.values((box.D.days.find(x => x.storeId === el.dataset.s && x.date === el.dataset.d) || {}).shifts || {}).some(x => x && x.done); if ((r && r.done) || old) return A.openday(el); go('report', { rep: { storeId: el.dataset.s, date: el.dataset.d } }); };
A.store = el => go('store', { store: el.dataset.s });
A.daily = el => { const d = el.dataset.d; message(`Daily report, ${dayName(d).toLowerCase()}`, C.dailyMessage(box.D, d, now())); };

/* The last seven days of a store: one mark for each day. A tick is a day on which every shift did well, an exclamation mark is a day to look at, a dash has no report. A tap opens the day. */
const MARK = { good: ['ok', 'good'], watch: ['bang', 'watch'], fix: ['bang', 'fix'] };
function shelf(sts) {
  const t = today(), ds = Array.from({ length: 7 }, (_, i) => C.addDays(t, i - 6)), n = now(), last = C.addDays(t, -1);
  const rows = sts.map(st => {
    const S = C.shiftsDone(box.D, st.id, ds[0], t), o = (C.storeDays(box.D, st.id, last, last)[0] || {}).orders || 0, z = o ? null : daySum([st], last);
    const cells = ds.map(d => {
      const rep = C.storeRep(box.D, st.id, d), X = S.filter(e => e.date === d), ready = !!(rep && rep.done) || X.length > 0, over = C.dayReady(d, n) && !(st.since && d < st.since), G = X.map(x => [x.name, C.grade(C.health(st, x.t))]).filter(x => x[1] !== 'none'), low = G.filter(x => x[1] !== 'good').map(x => x[0]), g = !ready ? '' : G.some(x => x[1] === 'fix') ? 'fix' : low.length ? 'watch' : 'good';
      const txt = `${st.name}, ${dayName(d)}: ${!ready ? (over ? 'no store report' : 'the day is not over') : low.length ? `look at ${low.join(' and ')}` : G.length ? 'every shift did well' : 'the report is there'}`;
      return `<button class="wd${g ? ` ${MARK[g][1]}` : over ? ' none' : ' wait'}" data-do="bin" data-s="${esc(st.id)}" data-d="${d}" title="${esc(txt)}" aria-label="${esc(txt)}"><i>${g ? (g === 'good' ? ic('ok') : '!') : over ? '–' : ''}</i><span>${d === t ? 'Today' : day(d, { weekday: 'short' })}</span></button>`; }).join('');
    return `<div><button class="nm" data-do="store" data-s="${esc(st.id)}">${sts.length > 1 ? esc(st.name) : 'This week'}<span>${o ? `${n0(o)} orders yesterday` : z ? `${[z.ipp != null ? `Packing speed ${Math.round(z.ipp)}` : '', z.units != null ? `${n0(z.units)} put away` : ''].filter(Boolean).join(', ') || 'Attendance only'} yesterday` : 'No report yesterday'}</span></button><div class="week7">${cells}</div></div>`; }).join('');
  return `<div class="shelf">${rows}</div>`;
}
const daySum0 = (sts, d, to = d) => { const xs = sts.flatMap(st => C.shiftsDone(box.D, st.id, d, to, true).map(x => x.t)), T = k => C.sum(xs.map(t => t[k])), L = xs.filter(t => t.late != null), lo = C.sum(L.map(t => t.orders)); return xs.length ? { n: xs.length, orders: xs.some(t => t.orders != null) ? T('orders') : null, units: xs.some(t => t.units != null) ? T('units') : null, ...(z => { const w = C.sum(z.map(t => t.hrs)); return { ipp: w ? C.sum(z.map(t => t.ipp * t.hrs)) / w : null }; })(xs.filter(t => t.ipp != null)), on: lo ? 100 - (C.sum(L.map(t => t.late)) / lo) * 100 : null } : null; };
// How many of the people who had a shift came, on all the days together.
const cameSum = (sts, d, to) => { let here = 0, of = 0; for (let x = d; x <= to; x = C.addDays(x, 1)) for (const st of sts) { const c = C.cameDay(box.D, st, x); if (c) { here += c.here; of += c.of; } } return { here, of }; };
// The people of a day together with its store report. Orders, losses and late orders of the store report come first. With `to` it is all the days up to then.
export const daySum = (sts, d, to = d) => {
  const a = daySum0(sts, d, to), W = sts.flatMap(st => C.storeDays(box.D, st.id, d, to)); if (!a && !W.length) return null; const add = k => { const f = W.filter(x => x[k] != null); return f.length ? C.sum(f.map(x => x[k])) : null; }, on = W.filter(x => x.ontime != null), w = C.sum(on.map(x => x.orders || 1)), up = W.filter(x => x.upo != null);
  return { n: 0, units: null, ipp: null, ...a, ...cameSum(sts, d, to), orders: add('orders') ?? (a ? a.orders : null), units: add('put') ?? (a ? a.units : null), loss: add('loss'), sales: add('sales'), on: on.length ? C.sum(on.map(x => x.ontime * (x.orders || 1))) / w : a ? a.on : null, upo: up.length ? C.sum(up.map(x => x.upo * (x.orders || 1))) / C.sum(up.map(x => x.orders || 1)) : null };
};
// What Chinni and Rocky can say about a day: orders and who came.
export const dayTips = (sts, d) => { const a = daySum(sts, d), aim = a && a.orders != null ? C.sum(sts.filter(s => (daySum([s], d) || {}).orders != null).map(s => C.num(C.targets(s).orders))) : 0; return !a ? [] : [aim && (a.orders >= aim ? 'beat' : a.orders < aim * 0.97 && 'below'), a.of && (a.here >= a.of ? 'allcame' : a.here < a.of * 0.9 && 'missing')].filter(Boolean); };
// The numbers of a day: what it is, the number, and if the target was met.
function figures(sts, d) {
  const a = daySum(sts, d), g = sts.length === 1 ? C.targets(sts[0]) : null, aims = (k, t) => { const on = sts.filter(s => (daySum([s], d) || {})[k] != null); return C.sum((on.length ? on : sts).map(s => C.num(C.targets(s)[t]))); }, target = aims('orders', 'orders'), lim = aims('loss', 'stockLoss'); if (!a) return '';
  // ok: true, false, or null when there is nothing to compare with.
  const card = (l, v, ok = null, say = '', bad = 'fix') => `<div class="fg"><span>${l}</span><b>${v}</b>${say ? `<small class="${ok == null ? 'mut' : ok ? 'good' : bad}">${ok ? ic('ok') : ''}${say}</small>` : ''}</div>`, L = [], met = (ok, t, word = 'target') => `${ok ? word[0].toUpperCase() + word.slice(1) : word === 'limit' ? 'Over the limit' : 'Below target'} ${t}`;
  if (a.orders != null) { const ok = a.orders >= target; L.push(target ? card('Orders', n0(a.orders), ok, met(ok, n0(target)), a.orders < target * 0.9 ? 'fix' : 'watch') : card('Orders', n0(a.orders))); }
  if (a.on != null) L.push(g && g.ontime ? card('Sent on time', `${n1(a.on)}%`, a.on >= g.ontime, met(a.on >= g.ontime, `${g.ontime}%`)) : card('Sent on time', `${n1(a.on)}%`));
  if (a.loss != null) { const ok = a.loss <= lim, v = inr(Math.abs(a.loss)), l = a.loss < 0 ? 'Stock found' : 'Stock lost'; L.push(lim ? card(l, v, ok, met(ok, inr(lim), 'limit')) : card(l, v)); }
  if (a.ipp != null) L.push(g && g.ipp ? card('Packing speed (IPP)', Math.round(a.ipp), Math.round(a.ipp) >= g.ipp, met(Math.round(a.ipp) >= g.ipp, g.ipp), a.ipp < g.ipp * 0.9 ? 'fix' : 'watch') : card('Packing speed (IPP)', Math.round(a.ipp)));
  if (a.units != null) L.push(card('Items put away', n0(a.units)));
  if (a.of) { const miss = Math.round(a.of) - Math.round(a.here); L.push(card('Staff who came', `${n0(a.here)} of ${n0(a.of)}`, a.here >= a.of ? true : a.here < a.of * 0.8 ? false : null, a.here >= a.of ? 'Everyone came' : miss > 0 ? `${miss} did not come` : 'One came for half a day')); }
  return `<div class="fgt">${L.join('')}</div>`;
}

/* What a store manager has to do, with what is done already. Each line opens the screen where it is done. */
const some = x => Object.values(x || {}).some(v => v !== null && v !== '');
export function duties(D, st, t, cloud) {
  const y = C.addDays(t, -1), r = C.storeRep(D, st.id, y), there = !!r && !!r.done, sum = there ? C.wholeSum(r) : { packers: 0, putters: 0 }, wk = C.weekStart(t), nx = C.addDays(wk, 7), late = C.diffDays(wk, t) >= 3, week = { from: C.addDays(t, -7), to: y }, had = D.days.some(x => x.storeId === st.id && x.date >= week.from && x.date <= y && Object.values(x.att || {}).some(q => q && (q.a || q.fix))) || Object.values(D.rosters || {}).some(x => x.storeId === st.id && Object.keys(x.m || {}).length), at = C.daysMissing(D, st.id, week), checks = D.cfg.checks || C.DEFAULT_CHECKS, d = D.days.find(x => x.storeId === st.id && x.date === t), n = checks.filter(c => d && d.checks && d.checks[c.id] && C.has(d.checks[c.id].v)).length, L = D.staff.filter(s => s.storeId === st.id && s.active !== false), blank = L.filter(s => C.idsLeft(D.ids[s.id], s).length).length, nolog = cloud ? L.filter(s => !C.isSupport(s) && cloud.state(s.id) === 'none').length : 0, help = newHelp(), s = esc(st.id), rep = `edrep" data-s="${s}" data-d="${y}" data-n="*`, nav = v => `nav" data-v="${v}`, ppl = k => plural(k, 'person').replace('persons', 'people');
  return [
    ['Store report', 'Packers and putaway of yesterday', sum.packers + sum.putters > 0, 'report', rep], ['Store metrics', 'The numbers of yesterday', there && some(r.n), 'gauge', `${rep}" data-p="m`],
    ['Zepto’s attendance', !had ? 'Nothing here yet' : at.length ? `${plural(at.length, 'day')} of the last 7 not here yet` : 'All of the last 7 days', had && !at.length, 'staff', nav('attup')],
    ['Roster', !C.rosterSet(D, st.id, wk) ? 'This week is not here yet' : late && !C.rosterSet(D, st.id, nx) ? 'Next week is not here yet' : 'This week is set', C.rosterSet(D, st.id, wk) && (!late || C.rosterSet(D, st.id, nx)), 'calendar', nav('roster')],
    ['Daily checklist', `${n} of ${checks.length} today`, n >= checks.length, 'check', nav('checks')],
    ...(blank ? [['PAN and bank', `Missing for ${ppl(blank)}`, false, 'lock', nav('details')]] : []), ...(nolog ? [['Staff logins', `${ppl(nolog)} without a login`, false, 'phone', nav('apps')]] : []), ...(help ? [['Help desk', plural(help, 'new message'), false, 'chat', nav('desk')]] : []),
  ].map(([name, say, ok, icon, to]) => ({ name, say, ok, icon, to }));
}
const dutyCard = st => { const L = duties(box.D, st, today(), box.cloud), left = L.filter(x => !x.ok).length; return `<section class="duty"><div class="head"><h2>Your work today</h2><span class="${left ? 'mut' : 'good b'}">${left ? `${left} to do` : 'All done'}</span></div><div class="list">${L.map(x => `<button class="${x.ok ? 'ok' : ''}" data-do="${x.to}"><span class="ic1 ${x.ok ? 'g' : 'o'}">${ic(x.ok ? 'ok' : x.icon)}</span><span><b>${x.name}</b><br><span class="mut sm">${x.say}</span></span>${ic('next')}</button>`).join('')}</div></section>`; };
V.today = () => {
  const sts = scope(); shown = list();
  if (!sts.length) return `<section class="band"><h1>Add your first store</h1></section>`;
  const urgent = shown.filter(s => s.sev === 3).length, P = paged('todo', shown, ui.store), y = C.addDays(today(), -1);
  const wait = box.admin ? C.sum(sts.map(x => C.toCheck(box.D, x, today()).length)) : 0;
  // The month of each store in one line: the orders of a day, and for the owner the final profit of the newest month with Zepto's bill. An estimate stands only on the Profit page.
  const rows = rowsBox(sts.map(st => { const w = C.shiftsDone(box.D, st.id, C.addDays(today(), -7), y, true), n = new Set(w.map(x => x.date)).size, sd = C.storeDays(box.D, st.id, C.addDays(today(), -7), y).filter(x => x.orders != null), avg = sd.length ? C.sum(sd.map(x => x.orders)) / sd.length : 0, zu = n ? C.sum(w.map(x => x.t.units)) / n : 0, g = C.targets(st).orders, p = box.admin ? finalLine(st) : null;
    return { l: esc(st.name), s: avg ? `${n0(avg)} orders a day${g ? `, target ${n0(g)}` : ''}` : zu ? `${n0(zu)} items put away a day` : 'No reports this week', ...(p ? { v: p.v, c: p.c, w: p.w } : { v: '' }), act: p ? `data-do="monthof" data-s="${esc(st.id)}" data-m="${p.m}"` : `data-do="store" data-s="${esc(st.id)}"` }; }));
  const quick = `<h2 class="mh2">Reports</h2><div class="quick"><button data-do="edrep" data-s="${esc(sts.length === 1 ? sts[0].id : '')}" data-d="" data-n="*"><span class="ic1 v">${ic('report')}</span>Store report</button><button data-do="edrep" data-s="${esc(sts.length === 1 ? sts[0].id : '')}" data-d="" data-n="*" data-p="m"><span class="ic1 o">${ic('gauge')}</span>Store metrics</button><button data-do="tocompare"${sts.length === 1 ? ` data-s="${esc(sts[0].id)}"` : ''}><span class="ic1 b">${ic('compare')}</span>Compare shifts</button><button data-do="daily" data-d="${y}"><span class="ic1 y">${ic('send')}</span>Daily report</button><button data-do="replog"><span class="ic1 p">${ic('clock')}</span>All reports</button><button data-do="store" data-s="${esc(sts[0].id)}"><span class="ic1 g">${ic('store')}</span>${sts.length === 1 ? 'My store' : esc(sts[0].name)}</button></div>`;
  tell.today = { tips: [urgent ? 'fix' : wait ? 'answer' : 'calm', ...dayTips(sts, y)], sub: urgent ? `${plural(urgent, 'thing')} to fix today` : wait ? `${plural(wait, 'report')} to check` : '' };
  return `<section class="band hb ob"><h1>${urgent ? `${plural(urgent, 'thing')} to fix today` : shown.length ? 'Nothing urgent today' : sts.length > 1 ? 'All stores are on track' : `${esc(sts[0].name)} is on track`}${hint('Under it is one mark for each day. A tick: every shift did well. An exclamation mark: look at that day. A dash: the store report did not come. Tap a day to open it.')}</h1>${shelf(sts)}${heroPlace()}</section>
  <div class="wrap two"><section class="sec tdy">${alertCard()}${wishCard({ l: langNow(), date: today(), act: 'data-do="wish"' })}${festToday()}${wait ? `<button class="tock" data-do="nav" data-v="check">${ic('report')}<span><b>${plural(wait, 'report')} to check</b><br>With photos and files from your incharges and managers</span>${ic('next')}</button>` : ''}${!box.admin && !box.view && sts[0] ? dutyCard(sts[0]) : ''}
    <h2 class="mh2">To do${shown.length ? `<span class="r mut">${shown.length}</span>` : ''}</h2>
    ${!shown.length ? empty('All clear', 'The app keeps checking every report you add.') : `<div class="list" data-list="todo">${(ui.all ? P.rows : shown.slice(0, 4)).map((s, i) => line(s, shown.indexOf(s), !ui.all && !i)).join('')}</div>${ui.all ? P.nav : ''}`}${shown.length > 4 ? `<button class="link" data-do="all">${ui.all ? 'Show less' : `See all ${shown.length}`}</button>` : ''}
    ${quick}</section>
  <div class="tdy"><h2 class="mh2">Yesterday${sts.length === 1 ? `<button class="link" data-do="openday" data-s="${esc(sts[0].id)}" data-d="${y}">See the day${ic('next')}</button>` : ''}</h2>${figures(sts, y) || empty('No report for yesterday', 'Add the store report to see the figures.')}
  <h2 class="mh2">${sts.length > 1 ? 'Stores this month' : 'This month'}</h2>${rows}
  ${(x => (x ? `<h2 class="mh2">Next money dates</h2>${x}` : ''))(box.admin ? nextDates(sts) : '')}</div></div>`;
};
A.monthof = el => go('money', { store: el.dataset.s, moneyTab: 'profit', month: el.dataset.m });
// The Happy New Year wish: the card on Today, and the greeting over the whole screen (wish.js).
const palNow = () => palOf('') || (Math.floor(Date.parse(today()) / 864e5) % 2 ? 'girl' : 'boy');
A.wish = () => { const w = wishAt(today(), new Date().getHours()); if (w) openWish({ y: w.y, l: langNow(), kind: palNow(), onShut: () => render(true) }); };

/* ---------- one store ---------- */
// The last days of the store report: a line for each day with what matters, and a tap opens the day with every number.
function storeTable(sd, id) {
  const D = sd.filter(x => x.done).slice(-30).reverse(), L = ui.sdall ? D : D.slice(0, 7); if (!D.length) return '';
  return `<h2 class="mh2">Whole store, day by day</h2><div class="list people">${L.map(x => `<button class="row" data-do="openday" data-s="${esc(id)}" data-d="${x.date}" data-n="*"><span><b>${dayName(x.date)}</b><br><span class="mut sm">${[x.ontime != null ? `${n1(x.ontime)}% on time` : '', x.loss != null ? (x.loss < 0 ? `${inr(-x.loss)} found` : `${inr(x.loss)} lost`) : ''].filter(Boolean).join(', ') || 'See the numbers'}</span></span>${x.orders != null ? `<span class="r"><b>${n0(x.orders)}</b><br><span class="mut sm">orders</span></span>` : ''}${ic('next')}</button>`).join('')}</div>${D.length > 7 ? `<button class="link" data-do="sdall">${ui.sdall ? 'Show less' : 'Older days'}</button>` : ''}`;
}
A.sdall = () => { ui.sdall = !ui.sdall; render(true); };
let pts = [], ptw = 'orders';
V.store = () => {
  const st = C.storeOf(box.D, ui.store) || stores()[0]; if (!st) return V.today();
  const t = today(), g = C.targets(st), from = C.addDays(t, -29), xs = C.shiftsDone(box.D, st.id, from, t, true);
  // Without an order count the chart shows the quantity put away.
  const sd = C.storeDays(box.D, st.id, from, t), so = Object.fromEntries(sd.filter(x => x.orders != null).map(x => [x.date, x.orders])), byQty = xs.length > 0 && !Object.keys(so).length, aim = byQty ? 0 : g.orders; ptw = byQty ? 'put away' : 'orders';
  pts = Array.from({ length: 30 }, (_, i) => { const d = C.addDays(from, i); return { d, v: byQty ? C.sum(xs.filter(x => x.date === d).map(x => x.t.units)) : so[d] || 0 }; });
  const max = Math.max(1, aim * 1.1, ...pts.map(p => p.v)), y = C.addDays(t, -1);
  const shifts = C.shiftsOf(st).map(sh => { const w = xs.filter(x => x.name === sh.name).slice(-7).map(x => x.t), hrs = C.sum(w.map(x => x.hrs)), ipp = hrs ? C.sum(w.map(x => (x.ipp || 0) * x.hrs)) / hrs : 0, o = C.sum(w.map(x => x.orders)); return { n: sh.name, ipp, on: o ? 100 - (C.sum(w.map(x => x.late)) / o) * 100 : null, pk: w.length ? C.sum(w.map(x => x.packers)) / w.length : 0 }; });
  const L = box.admin ? C.leaks(box.D, st.id, t) : null;
  const quick = `<div class="quick"><button data-do="openday" data-s="${esc(st.id)}" data-d="${t}"><span class="ic1 v">${ic('report')}</span>Today</button><button data-do="edrep" data-s="${esc(st.id)}" data-d="" data-n="*"><span class="ic1 g">${ic('list')}</span>Store report</button><button data-do="edrep" data-s="${esc(st.id)}" data-d="" data-n="*" data-p="m"><span class="ic1 o">${ic('gauge')}</span>Store metrics</button><button data-do="tocompare" data-s="${esc(st.id)}"><span class="ic1 b">${ic('compare')}</span>Compare shifts</button>${box.admin ? `<button data-do="replog"><span class="ic1 p">${ic('clock')}</span>All reports</button><button data-do="editstore" data-s="${esc(st.id)}"><span class="ic1 y">${ic('store')}</span>Edit store</button>` : ''}</div>`;
  return `<section class="band"><button class="link" style="color:#fff" data-do="home">${ic('back')}All stores</button><h1>${esc(st.name)}</h1>${shelf([st])}</section><div class="wrap two">
  <section class="sec tdy"><h2 class="mh2">Yesterday<button class="link" data-do="openday" data-s="${esc(st.id)}" data-d="${y}">See the day${ic('next')}</button></h2>${figures([st], y) || empty('No report for yesterday', 'Add the store report to see the figures.')}
  ${quick}
  <h2 class="mh2">${byQty ? 'Put away a day' : 'Orders a day'}, last 30 days</h2><div class="card"><p class="mut sm" id="readout">${aim ? `Dashed line is your target of ${n0(aim)}. Tap a bar for its day.` : 'Tap a bar for its day.'}</p><div class="cols" style="margin-top:10px">${pts.map((p, i) => `<button data-do="pt" data-i="${i}" class="${aim && p.d < t && p.v < aim * 0.9 ? 'low' : ''}" aria-label="${dayName(p.d)}: ${n0(p.v)} ${ptw}"><i style="height:${(p.v / max) * 100}%"></i></button>`).join('')}${aim ? `<u style="bottom:${(aim / max) * 100}%"></u>` : ''}</div><div class="row mut sm" style="margin-top:4px"><span>${day(from)}</span><span>Today</span></div></div></section>
  <div class="tdy"><h2 class="mh2"><span>Packing speed by shift${hint(`IPP is how many items a packer packs in an hour. It comes from the packer list of the store report, and the roster says who had which shift. This is the average of the last 7 days with numbers.`)}</span></h2><div class="card sbox">${shifts.map(s => { const ok = s.ipp >= g.ipp * 0.98; return `<div class="sl"><span>${esc(s.n)}<small>${s.ipp ? [s.pk ? `${n1(s.pk)} packers a day` : '', s.on != null ? `${n1(s.on)}% on time` : ''].filter(Boolean).join(', ') : 'No packing numbers yet'}</small></span><span class="sv"><b class="${!s.ipp || !g.ipp ? '' : ok ? 'good' : s.ipp >= g.ipp * 0.9 ? 'watch' : 'fix'}">${s.ipp ? Math.round(s.ipp) : '–'}</b>${s.ipp && g.ipp ? `<small>target ${g.ipp}</small>` : ''}</span></div>`; }).join('')}</div>
  ${storeTable(sd, st.id)}
  ${L ? (L.rows.length ? fold(`lk${st.id}`, 'Where money is lost', `${parts(L.rows.map(r => [esc(r.name), esc(r.note || ''), r.amount]))}<p>From the last ${plural(L.days, 'day')} of reports, counted for a full month.</p>${box.cloud ? '' : `<div class="acts"><button class="btn main" data-do="plan" data-s="${esc(st.id)}">Make a 7-day plan</button></div>`}`, `About ${inr(L.total)} a month`) : '') : ''}</div></div>`;
};
A.home = () => go('today', { store: 'all' });
A.pt = el => { const p = pts[el.dataset.i]; $('#readout').textContent = `${dayName(p.d)}: ${n0(p.v)} ${ptw}`; };
A.plan = el => go('plan', { store: el.dataset.s });
