// Shared pieces: state, escaping, dialogs, forms, saving, copying.
import * as C from './core.js';
import { box, askAgain } from './data.js';
import { profit } from './books.js';
import * as nav from './nav.js';
import { dress, enter, hint, picking, pressing, pager, PAGE, clock12, talkOff } from './kit.js';
export { hint, flip, swipe, tabs, cheer, setPlace, clock12 } from './kit.js';

export const V = {}, A = {};                     // views and actions, filled in by the view files
export const hooks = {}, tell = {};              // what owner-friend.js does after a screen was drawn or something was saved, and what a screen knows for it
export const now = () => new Date();
export const today = () => C.iso(now());
export const ui = { view: 'today', store: 'all', month: C.monthOf(today()), staffTab: 'rank', moneyTab: 'profit', kind: 'week', week: C.weekStart(today()), all: false, rep: { storeId: '', date: '' }, checkDate: today(), plan: null };
/* The salary month on the salary screens. Until one is picked it is the one to pay next: the finished one until its pay day, then the running one.
   Attendance opens on the running salary month. */
export const payNext = () => { const { D } = box, t = today(), now1 = C.payMonth(D.cfg, t), last = C.addMonths(now1, -1), sp = C.paySpan(D.cfg, last), S = scope(); if (t > C.payDate(D.cfg, last)) return now1; const cal = C.monthRange(last), got = (s, { from, to }, ...k) => D.days.some(d => d.storeId === s.id && d.date >= from && d.date <= to && k.some(q => d[q]));
  return S.some(s => { const c = C.shutList(D, s.id, last, t); return c ? C.monthPaid(D, s.id, last, c.rows).waiting > 0 : ((s.payFrom || '') <= sp.to && got(s, sp, 'att', 'shifts')) || (C.supportOf(D, s.id).length > 0 && C.payFromOf(D, { ...SUP, storeId: s.id }) <= cal.to && got(s, cal, 'support')); }) ? last : now1; };
Object.defineProperty(ui, 'sal', { get: () => ui.pm || payNext(), set: v => { ui.pm = v; } }); Object.defineProperty(ui, 'attm', { get: () => ui.am || C.payMonth(box.D.cfg, today()), set: v => { ui.am = v; } });
export const $ = (s, r = document) => r.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// What a day lost. Below 0 more stock was found than was missing.
export const lostText = v => (v < 0 ? `${inr(-v)} found` : `${inr(v)} lost`);
export const inr = n => (n < 0 ? '−₹' : '₹') + Math.abs(Math.round(n || 0)).toLocaleString('en-IN');
export const n0 = n => Math.round(n || 0).toLocaleString('en-IN');
export const n1 = n => (Math.round((n || 0) * 10) / 10).toLocaleString('en-IN', { minimumFractionDigits: 1 });
export const short = n => { const a = Math.abs(n), s = n < 0 ? '−₹' : '₹'; return a >= 1e7 ? `${s}${(a / 1e7).toFixed(2)} crore` : a >= 1e5 ? `${s}${(a / 1e5).toFixed(2)} lakh` : s + Math.round(a).toLocaleString('en-IN'); };
export const day = (s, o = { day: 'numeric', month: 'short' }) => C.toDate(s).toLocaleDateString('en-IN', o);
export const dayName = s => (s === today() ? 'Today' : s === C.addDays(today(), -1) ? 'Yesterday' : day(s, { weekday: 'short', day: 'numeric', month: 'short' }));
export const monthName = m => C.toDate(m + '-01').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
// The profit of a store in a month, for every screen. How it is worked out is in books.js.
export const profitOf = (s, m) => profit(box.D, s.id, m, today());
export const plural = (n, w) => `${n0(n)} ${w}${n === 1 ? '' : 's'}`;

const P = {
  today: '<path d="M3 5h7v5H3zM14 5h7v5h-7zM3 14h7v5H3zM14 14h7v5h-7z"/>', report: '<path d="M8 4H5v17h14V4h-3M8 3h8v4H8zM12 11v6M9 14h6"/>',
  staff: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-4 3-6 6.500-6s6 2 6.500 6M16 5a3.500 3.500 0 010 6.500M18 14.500c2 .8 3.200 2.700 3.500 5.500"/>', money: '<path d="M6 4h12M6 9h12M6 4h4.500a4.500 4.500 0 010 9H6l8.500 8"/>',
  more: '<path d="M4 6h16M4 12h16M4 18h16"/>', alert: '<path d="M12 3L1.800 20.500h20.400zM12 10v5M12 17.800v.2"/>', clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5.500l3.500 2"/>', info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500M12 7.500v.2"/>',
  eye: '<path d="M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', eyeoff: '<path d="M4 4l16 16M9.500 5.800A9.800 9.800 0 0112 5.500c6.400 0 10 6.500 10 6.500a17 17 0 01-3 3.700M6.300 7.400A16.500 16.500 0 002 12s3.600 6.500 10 6.500a9.700 9.700 0 004.300-1M10 10a3 3 0 004 4"/>', compare: '<path d="M4 20V10h4v10zM10 20V4h4v16zM16 20v-7h4v7z"/>',
  gauge: '<path d="M3.500 18.500a8.500 8.500 0 1117 0M12 18.500l4-7M3.500 18.500h3M17.500 18.500h3"/>', chat: '<path d="M4 5h16v11H11l-5 4v-4H4z"/>', calendar: '<path d="M4 6h16v14H4zM4 10.500h16M8.500 3v5M15.500 3v5"/>', letter: '<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 12h7M9 16h5"/>', shield: '<path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM8.500 12l2.500 2.500 4.500-5"/>', phone: '<path d="M7 2.500h10v19H7zM11 18.500h2"/>', card: '<path d="M3 5.500h18v13H3zM3 10h18M7 15h4"/>', wallet: '<path d="M4 7h16v12H4zM4 7l11-3.500V7M15.500 13h4.500"/>', trophy: '<path d="M8 4h8v6a4 4 0 01-8 0zM8 6H4.500a3.500 3.500 0 003.700 4.500M16 6h3.500a3.500 3.500 0 01-3.700 4.500M12 14v4M8.500 20.500h7"/>', target: '<circle cx="12" cy="12" r="8.500"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01"/>', check: '<path d="M8 4H5v17h14V4h-3M8 3h8v4H8zM8.500 14l2.500 2.500 4.500-5"/>', down: '<path d="M12 4v11M7 10.500l5 5 5-5M4 20h16"/>', up: '<path d="M12 16V5M7 9.500l5-5 5 5M4 20h16"/>', list: '<path d="M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01"/>', badge: '<circle cx="12" cy="9" r="5.500"/><path d="M8.500 13.500L7 21l5-2.500L17 21l-1.500-7.500"/>', task: '<path d="M4 5h16v15H4zM8 12.500l3 3 5.500-6"/>', bell: '<path d="M6 16V10.500a6 6 0 0112 0V16l1.500 2h-15zM10 21h4"/>', store: '<path d="M4 9.500V20h16V9.500M3 9l2-5h14l2 5a3 3 0 01-6 0 3 3 0 01-6 0 3 3 0 01-6 0zM10 20v-5h4v5"/>', dial: '<path d="M4 7h9M18 7h2M4 17h3M12 17h8"/><circle cx="15.500" cy="7" r="2.500"/><circle cx="9.500" cy="17" r="2.500"/>', lock: '<path d="M5 11h14v10H5zM8 11V8a4 4 0 018 0v3M12 15v2.500"/>', plan: '<path d="M5 20V11M12 20V4M19 20v-6"/>', find: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/>',
  gap: '<path d="M4 6h16v14H4zM4 10.500h16M8.500 3v5M15.500 3v5M9.800 13.200l4.400 4.400M14.200 13.200l-4.400 4.400"/>', exit: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9.500"/>', fold: '<path d="M6 9l6 6 6-6"/>',
  pin: '<path d="M12 21s7-6.200 7-11.500a7 7 0 00-14 0C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>', ok: '<path d="M4 12.500l5.500 5.500L20 6.500"/>', next: '<path d="M9 5l7 7-7 7"/>', back: '<path d="M15 5l-7 7 7 7"/>', plus: '<path d="M12 5v14M5 12h14"/>', photo: '<path d="M4 7h4l1.500-2.500h5L16 7h4v12H4z"/><circle cx="12" cy="13" r="3.500"/>', paste: '<path d="M8 4H5v17h14V4h-3M8 3h8v4H8zM8.500 12h7M8.500 16h5"/>', send: '<path d="M21 3L10 14M21 3l-7 18-4-7-7-4z"/>',
};
export const ic = k => `<svg class="i${k === 'back' ? ' bk' : ''}" viewBox="0 0 24 24" aria-hidden="true">${P[k]}</svg>`;
export const team = t => `<span class="sq ${esc(t)}"></span>`;
// Always in the order they were added. A store must not move, or a screen could open on another one, because it was edited.
export const stores = () => box.D.stores.filter(s => s.active !== false).sort((a, b) => (Number(a.ts) || 0) - (Number(b.ts) || 0) || (a.id < b.id ? -1 : 1));
export const scope = () => (ui.store === 'all' ? stores() : stores().filter(s => s.id === ui.store));
// The store switch at the top of every screen (storebar.js). `at` says which store a screen shows when it keeps one of its own, and `set` changes it there.
export const STORE = { draw() {}, take(v) { ui.store = v; }, at: {}, set: {} };
export const oneStore = () => C.storeOf(box.D, ui.store) || stores()[0];
// Private values stay hidden until someone taps the eye. They hide again when the page changes.
const shown = new Set(); export const openEyes = shown;
export const eye = (id, text, real) => `<span class="idv">${esc(shown.has(id) ? real : text)}</span><button type="button" class="eye" data-do="eye" data-id="${esc(id)}" aria-pressed="${shown.has(id)}" aria-label="${shown.has(id) ? 'Hide' : 'Show'}">${ic(shown.has(id) ? 'eyeoff' : 'eye')}</button>`;
A.eye = (el, e) => { e.preventDefault(); e.stopPropagation(); const k = el.dataset.id; shown.has(k) ? shown.delete(k) : shown.add(k); render(true); };
// A search box over a list. Its action only keeps the words, at once. The list is drawn after a short pause, and never under a finger, so no tap is lost.
export const search = (id, act, value, p) => `<label class="find">${ic('find')}<input type="search" id="${id}" data-find="${act}" value="${esc(value || '')}" placeholder="${esc(p)}" aria-label="${esc(p)}" autocomplete="off"></label>`;
let ft; document.addEventListener('input', e => { const el = e.target, k = el.dataset && el.dataset.find; if (!k) return; A[k](el); clearTimeout(ft); const draw = () => { if (pressing()) ft = setTimeout(draw, 120); else if (el.isConnected) render(true); }; ft = setTimeout(draw, 220); });
export const seg = (act, opts, cur) => `<div class="seg" role="group">${opts.map(([v, l]) => `<button data-do="${act}" data-v="${esc(v)}" aria-pressed="${v === cur}">${esc(l)}</button>`).join('')}</div>`;
const EMPTY = [[/staff|people/i, 'team-other'], [/score|winner/i, 'trophy'], [/warning/i, 'medal'], [/payout|Zepto pay/i, 'crate'], [/task|clear|due/i, 'clipboard'], [/message|request|here/i, 'megaphone'], [/letter|added yet/i, 'letter']];
// A long list, 25 at a time. Gives the rows of the open page and the buttons under them. `f` names the filter in use, so a new filter starts at page 1.
const pg = {};
export function paged(id, L, f = '') { const k = `${id}|${f}`; if (!pg[id] || pg[id].k !== k) pg[id] = { k, n: 0 }; const n = (pg[id].n = Math.max(0, Math.min(pg[id].n, Math.ceil(L.length / PAGE) - 1))); return { rows: L.slice(n * PAGE, (n + 1) * PAGE), nav: pager(L.length, n, i => `data-do="page" data-id="${esc(id)}" data-n="${i}"`) }; }
A.page = el => { pg[el.dataset.id].n = Number(el.dataset.n); const y = $(`[data-list="${el.dataset.id}"]`); render(true); const e = $(`[data-list="${el.dataset.id}"]`); if (e || y) (e || y).scrollIntoView({ block: 'start' }); };
export const empty = (t, s, btn = '') => `<div class="empty">${(a => (a ? `<img src="art/${a[1]}.webp" alt="">` : ''))(EMPTY.find(x => x[0].test(t)))}<b>${esc(t)}</b>${esc(s)}${btn ? `<div class="acts">${btn}</div>` : ''}</div>`;
export const opt = (v, l, cur) => `<option value="${esc(v)}"${v === cur ? ' selected' : ''}>${esc(l)}</option>`;
export const storeSelect = (id, cur, act) => `<label class="f">Store<select class="in" id="${id}" data-ch="${act}">${stores().map(s => opt(s.id, s.name, cur)).join('')}</select></label>`;
// What an absence takes, in words. The rule itself is ABSENT_CUT and ABSENT_FEW in core.js.
export const absentText = `The first ${C.ABSENT_FEW} days absent in a salary month take ₹${C.ABSENT_CUT} each from the attendance bonus and nothing from the salary. From the ${C.ordinal(C.ABSENT_FEW + 1)} on, each one takes one day of salary. Someone who did not come at all gets nothing. Someone who joins during the month has the whole bonus too. A shift incharge has no attendance bonus and is paid for the days present and the weekly offs. Housekeeping and security are paid only for the days they come.`;
// The rule for paid leave, in words.
export const leaveText = () => { const n = C.num(box.D.cfg.leaveMonth); return n > 0 ? `Everyone has ${plural(n, 'paid leave')} in each salary month. Someone new gets the first one after a month of work. One that is not used is kept for the months after. More leave than that is not paid.` : 'Leave is not paid.'; };
/* Housekeeping and security are paid for the month of the calendar, 1 to 30 Nov or 1 to 31 Dec, everyone else for the 21st to the 20th. `p` below is a person, a salary row, or SUP for all of housekeeping and security. Without it the days are those of everyone else. */
export const SUP = { team: C.SUPPORT[0] }, cfgFor = p => (p ? C.cfgOf(box.D, p) : box.D.cfg);
export const spanOf = (m, p) => C.paySpan(cfgFor(p), m), payMonthOn = (d, p) => C.payMonth(cfgFor(p), d);
// A month that has not begun for housekeeping and security is not one to show for them.
export const monthFor = (m, p) => (now1 => (p && C.isSupport(p) && m > now1 ? now1 : m))(payMonthOn(today(), p));
// One day of salary is the base ÷ this: the real number of days from the 21st to the 20th, or a fixed number if an owner chose one.
export const payDays = (m, p) => (box.D.cfg.divisor === 'month' ? C.datesIn(spanOf(m || payMonthOn(today(), p), p)).length : C.num(box.D.cfg.divisor) || 30);
export const payDaysText = m => (box.D.cfg.divisor !== 'month' ? String(box.D.cfg.divisor) : m ? `${payDays(m)}, the days from ${spanText(m)}` : C.payEnd(box.D.cfg) ? `the days of the salary month, ${C.ordinal(C.payEnd(box.D.cfg) + 1)} to ${C.ordinal(C.payEnd(box.D.cfg))}` : 'the days in the month');
// The days that wait for the muster payable, with the way to fill them in. Empty when there are none.
export const noPayText = (id, m, link = true) => { const L = C.noPayable(box.D, id, C.paySpan(box.D.cfg, m)); return L.length ? `<p class="note" style="margin-top:14px"><b class="watch">No muster payable for ${plural(L.length, 'day')}:</b> ${C.spans(L).slice(0, 4).map(([a, b]) => (a === b ? day(a) : `${day(a)} to ${day(b)}`)).join(', ')}. Until you upload Zepto’s report for them again, they follow Zepto’s status: present is a full day, HD is half a day.${link ? ' <button class="link" data-do="nav" data-v="attup">Upload it now</button>' : ''}</p>` : ''; };
// The lines of a payslip on a screen. The base salary that was fixed stands first and is never added, so it is set apart from the days below it.
export const lineRows = (L, red) => L.map(([k, v, note, fixed]) => `<tr${fixed ? ` class="${typeof v === 'string' ? 'dayb' : 'fixb'}"` : ''}><td>${esc(k)}${note ? `<small class="why">${esc(note)}</small>` : ''}</td><td class="n${red && v < 0 ? ' fix' : ''}">${typeof v === 'string' ? esc(v) : inr(v)}</td></tr>`).join('');
export const slipRows = (r, red) => lineRows(C.slipView(r), red);
// '14.5 paid days', for a person in a salary list. For someone whom Zepto pays it is the days they worked.
export const paidDaysText = r => (n => (r.zepto === 1 ? `${n} ${n === 1 ? 'day' : 'days'} worked` : `<b>${n} paid ${n === 1 ? 'day' : 'days'}</b>`))(r.zepto === 1 ? r.at.P + r.at.H / 2 : C.paidDays(r));
export const offText = 'A weekly off is paid like a day at work, also one that only the roster has. Housekeeping and security have no paid weekly off.';
/* Who has days that nobody reported in a salary list, and what waits for a report of them: nothing is paid for these days. Days on which most people have no mark are named once: Zepto's report of those days is not in yet. */
export const blanks = (rows, m) => {
  const t = today(), of = (R, p) => (({ from, to }) => (R.length && from <= t ? C.noMarks(box.D, R, { from, to: to < t ? to : t }) : []))(spanOf(m, p)), L = [...of(rows.filter(r => !C.isSupport(r))), ...of(rows.filter(r => C.isSupport(r)), SUP).map(x => ({ ...x, sup: 1 }))], n = {}; for (const x of L) for (const d of x.days) n[d] = (n[d] || 0) + 1;
  const most = Object.keys(n).filter(d => n[d] > 2 && n[d] * 2 > rows.length).sort(), say = D => C.spans(D).slice(0, 3).map(([a, b]) => (a === b ? day(a) : `${day(a)} to ${day(b)}`)).join(', ') + (C.spans(D).length > 3 ? ' and more' : ''), own = L.map(x => ({ ...x, days: x.days.filter(d => !most.includes(d)) })).filter(x => x.days.length).sort((a, b) => b.days.length - a.days.length);
  return { all: L, whole: most, sum: C.sum(L.map(x => x.sum)), sup: L.some(x => x.sup), crew: L.some(x => !x.sup), most: most.length ? say(most) : '', own, text: own.slice(0, 4).map(x => `${x.name}, ${plural(x.days.length, 'day')}: ${say(x.days)}`).join('. ') + (own.length > 4 ? `. And ${own.length - 4} more` : '') };
};
// '21 Nov to 20 Dec 2026', and '1 to 31 Dec 2026' for housekeeping and security.
const spanSay = ({ from, to }) => (from.slice(0, 7) === to.slice(0, 7) ? `${Number(from.slice(8))} to ${day(to)}` : `${day(from)} to ${day(to)}`);
export const spanText = (m, p) => (sp => `${spanSay(sp)} ${sp.to.slice(0, 4)}`)(spanOf(m, p));
export const spanned = () => C.payEnd(box.D.cfg) > 0;
// The days of a salary list: '21 Nov to 20 Dec 2026, housekeeping and security 1 to 31 Dec 2026'. A list can also be only theirs.
export const listSpan = (m, rows) => { const n = spanned() ? rows.filter(r => C.isSupport(r)).length : 0; return !n ? spanText(m) : n === rows.length ? spanText(m, SUP) : `${spanText(m)}, housekeeping and security ${spanText(m, SUP)}`; };
// `salName` is for headings and files: 'December 2026 (21 Nov to 20 Dec 2026)'. With the rows of a list it has the days of everyone in it.
// The days that all salaries of a month in one store are for, also when nobody is in the list.
export const allSpan = (store, m) => listSpan(m, [{ team: 'packer' }, ...C.supportOf(box.D, store, true)]);
export const salName = (m, p) => (spanned() ? `${monthName(m)} (${Array.isArray(p) ? listSpan(m, p) : spanText(m, p)})` : monthName(m));
// The first month that housekeeping and security of these stores have a salary in. Empty without any.
const supFirst = S => S.flatMap(s => C.supportOf(box.D, s.id, true).map(p => (a => C.monthOf(p.joined > a ? p.joined : a))(C.payFromOf(box.D, p) || s.since || today()))).sort()[0] || '';
export const payMonthSelect = (k = 'pm', val, p) => { const cfg = cfgFor(p), t = payMonthOn(today(), p), cur = val || (k === 'am' ? ui.attm : ui.sal), S = stores(), set = S.length > 0 && S.every(s => s.payFrom), first = S.map(s => C.payMonth(cfg, s.payFrom || s.since || today())).sort()[0] || t, sup = spanned() && (k === 'pm' || box.view) ? supFirst(S) : '', L = []; for (let m = t, i = 0; i < 13 && (m >= first || (sup && m >= sup) || (i < 3 && !set)); i++, m = C.addMonths(m, -1)) L.push(m); if (!L.includes(cur)) L.push(cur); return `<label class="f w"><span class="mut sm">${spanned() ? 'Salary month' : 'Month'}</span><select class="in" id="paymonth" data-ch="paymonth" data-k="${k}">${L.map(m => opt(m, spanned() ? `${monthName(m)} (${spanSay(spanOf(m, set && sup && m < first ? SUP : p))})` : monthName(m), cur)).join('')}</select></label>`; };
// The months with reports, and the months before them that have a bill from Zepto.
export const monthSelect = () => { const t = C.monthOf(today()), L = [], S = stores(), first = [...S.map(s => C.monthOf(C.startsOn(box.D, s) || today())), ...Object.values(box.D.bills || {}).filter(b => b.month && S.some(s => s.id === b.storeId)).map(b => b.month)].sort()[0] || t; for (let m = t, i = 0; i < 13 && m >= first; i++, m = C.addMonths(m, -1)) L.push(m); if (!L.includes(ui.month)) ui.month = t; return `<label class="f"><span class="mut sm">Month</span><select class="in" id="month" data-ch="month">${L.map(m => opt(m, monthName(m), ui.month)).join('')}</select></label>`; };

/* ---------- feedback ---------- */
let tt;
export function toast(m, bad) { const t = $('#toast'); t.innerHTML = `${ic(bad ? 'alert' : 'ok')}<span></span>`; t.lastChild.textContent = m; t.className = bad ? 'bad' : ''; t.hidden = true; void t.offsetWidth; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => (t.hidden = true), bad ? 5200 : 2800); }
const WHY = { invalid_argument: 'You can look at this but not change it. Ask the owner for Editor access.', quota_exceeded: 'Storage is full. Download your data, then delete old records.', resource_exhausted: 'Too many changes at once. Wait a moment and try again.', revoked: 'Your access has changed. Close the page and open it again.', offline: 'Open this in Claude while signed in to save.', kept: 'Nothing was deleted. The online database keeps sent invoices until its update 011-delete-invoices.sql is run once.' };
export async function save(fn, ok) { try { await fn(); if (ok) { toast(box.mode === 'sample' ? `${ok} (sample only)` : ok); if (hooks.saved) hooks.saved(); } return true; } catch (e) { console.warn(e); toast(WHY[e && e.code] || 'It did not save. Check your internet and try again.', true); return false; } }
export async function copy(text, ok = 'Copied') { try { await navigator.clipboard.writeText(text); toast(ok); } catch { const t = $('#dlg textarea'); if (t) { t.focus(); t.select(); } toast('Press and hold the text to copy it', true); } }
const TYPE = { xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pdf: 'application/pdf', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', json: 'application/json', csv: 'text/csv' };
export const fileOf = (name, data) => new File([data], name, { type: TYPE[name.split('.').pop()] || 'application/octet-stream' });
export const fileName = (...p) => p.filter(Boolean).join(' ').replace(/[^\p{L}\p{M}\p{N}._ -]/gu, ' ').replace(/\s+/g, ' ').trim();
// Saves the file. A PDF can also be sent straight to WhatsApp or mail from the phone.
export function saveBlob(name, data, now) {   // now: straight to Downloads, without asking
  const f = fileOf(name, data), put = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); toast('Saved in Downloads'); };
  if (now || !/pdf$/.test(name) || !navigator.canShare || !matchMedia('(pointer:coarse)').matches || !navigator.canShare({ files: [f] }) || document.body.classList.contains('staff')) return put();
  onSave = null; open(`<div class="in2"><h2 id="dlgt">Your file is ready</h2><p>${esc(name)}</p><div class="foot"><button class="btn main" data-do="filesave">Save</button><button class="btn" data-do="fileshare">${ic('send')}Share</button><button class="btn line" data-do="close">Cancel</button></div></div>`);
  A.filesave = () => { close(); put(); }; A.fileshare = async () => { try { await navigator.share({ files: [f], title: name }); close(); } catch (e) { if (e.name !== 'AbortError') toast('Sharing did not open. Save the file instead.', true); } };
}
export async function download(filename, data, now) {
  if (box.saveFile) return box.saveFile(filename, data, now);
  const d = window.claude && window.claude.use ? await window.claude.use('downloads').catch(() => null) : null;
  if (!d) return copy(data, 'Downloads are not available here, so it was copied');
  try { await d.save({ filename, data }); toast('Saved'); } catch (e) { if (e.code !== 'declined') copy(data, 'The file could not be saved, so it was copied'); }
}
export const csv = rows => '\ufeff' + rows.map(r => r.map(c => { let s = String(c ?? ''); if (/^[=+@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(',')).join('\n');

/* ---------- dialogs ---------- */
const dlg = () => $('#dlg');
export const close = () => dlg().open && dlg().close();
export function open(html) { const d = dlg(); d.innerHTML = html; dress(d); const h = $('#dlgt', d); if (h) { h.tabIndex = -1; h.autofocus = true; } if (!d.open) d.showModal(); d.scrollTop = 0; }
let onSave = null, fields = [], okText = '';
// A shift is a name and two times. Shifts can be added and taken away.
const shiftRow = (x, i) => `<div class="shr" data-shr><input data-sn id="sh-${i}-n" value="${esc(x.name)}" placeholder="Shift name" aria-label="Shift name" autocomplete="off"><button type="button" class="kx" data-do="shiftoff" aria-label="Remove this shift">×</button><label><span class="fl">From</span><input type="time" data-sa id="sh-${i}-a" value="${esc(x.start)}" data-start="09:00"></label><label><span class="fl">To</span><input type="time" data-sb id="sh-${i}-b" value="${esc(x.end)}" data-start="18:00"></label></div>`;
A.shiftoff = el => { const all = el.closest('.shs2'); if (all.querySelectorAll('[data-shr]').length > 1) el.closest('[data-shr]').remove(); else toast('A store needs at least one shift.', true); };
A.shifton = el => { const all = el.closest('.shs2'), n = Date.now().toString(36); el.insertAdjacentHTML('beforebegin', shiftRow({ name: '', start: '', end: '' }, n)); dress(all); $(`#sh-${n}-n`).focus(); };
const readRows = id => [...document.querySelectorAll(`#${id} [data-shr]`)].map(r => ({ name: r.querySelector('[data-sn]').value.replace(/[^\p{L}\p{N} _-]/gu, '').trim(), start: r.querySelector('[data-sa]').value, end: r.querySelector('[data-sb]').value }));
// on: [field, 'a|b'] shows a field only for these choices of another field. off: the same, but it hides it.
const when = f => `${f.on ? ` data-on-k="${f.on[0]}" data-on-v="${esc(f.on[1])}"` : ''}${f.off ? ` data-off-k="${f.off[0]}" data-off-v="${esc(f.off[1])}"` : ''}`;
const field = (f, v) => {
  const id = `f-${f.k}`, w = f.wide || ['textarea', 'toggle', 'note', 'shifts', 'head'].includes(f.t) ? ' w' : '', val = v ?? f.d ?? '', keep = f.req ? '' : ' data-clear', name = `<span class="fl">${esc(f.l)}${hint(f.h)}</span>`;
  if (f.t === 'head') return `<h3 class="fh w">${esc(f.l)}${hint(f.h)}</h3>`;
  if (f.t === 'note') return `<p class="note${w}">${esc(f.l)}</p>`;
  if (f.t === 'shifts') return `<div class="f${w} shs2" id="${id}">${name}${(val || []).map(shiftRow).join('')}<button type="button" class="link" data-do="shifton">${ic('plus')}Add a shift</button></div>`;
  if (f.t === 'toggle') return `<label class="sw${w}"${when(f)}><input type="checkbox" id="${id}"${val ? ' checked' : ''}><span class="fl" style="flex:1">${esc(f.l)}${hint(f.h)}</span></label>`;
  const box = f.t === 'select' ? `<select class="in" id="${id}">${f.o.map(([a, b]) => opt(a, b, String(val))).join('')}</select>` : f.t === 'textarea' ? `<textarea id="${id}" placeholder="${esc(f.p || '')}">${esc(val)}</textarea>`
    : `<input id="${id}" type="${['date', 'time'].includes(f.t) ? f.t : 'text'}"${f.t === 'number' ? ' inputmode="decimal"' : ''}${['date', 'time'].includes(f.t) ? keep : ''}${f.min ? ` min="${f.min}"` : ''}${f.max ? ` max="${f.max}"` : ''}${f.p && f.t === 'time' ? ` data-start="${f.p}"` : ''}${f.none ? ` data-empty="${esc(f.none)}"` : ''} value="${esc(val)}" placeholder="${f.t === 'time' ? '' : esc(f.p || '')}" autocomplete="off">`;
  if (f.say) return `<div class="f${w}"${when(f)}><label class="f">${name}${box}</label><p class="under" id="fs-${f.k}" role="status"></p></div>`;
  return `<label class="f${w}"${when(f)}>${name}${box}</label>`;
};
// The same details, only to read, for an owner who may look and not change. `look`: a line above them.
const readOnly = (title, f, v, look) => {
  const say = x => { const w = v[x.k] ?? x.d ?? '', none = esc(x.empty || x.none || ''); if (x.t === 'shifts') return (w || []).map(s => esc(`${s.name}, ${clock12(s.start)} to ${clock12(s.end)}`.replace(/:00/g, ''))).join('<br>'); if (x.t === 'toggle') return w ? 'Yes' : 'No'; if (x.t === 'select') return esc((x.o.find(o => String(o[0]) === String(w)) || [])[1] || ''); if (w === '' || w == null) return none; return x.t === 'date' ? day(w, { day: 'numeric', month: 'short', year: 'numeric' }) : x.t === 'time' ? clock12(w) : x.t === 'number' && / ₹$/.test(x.l) ? inr(w) : esc(w); };
  const L = f.filter(x => x.t !== 'note' && (!x.on || x.on[1].split('|').includes(String(v[x.on[0]] ?? ''))) && !(x.off && x.off[1].split('|').includes(String(v[x.off[0]] ?? ''))));
  onSave = null; open(`<div class="in2"><h2 id="dlgt">${esc(title)}</h2>${look ? `<p class="mut">${esc(look)}</p>` : ''}<div class="list">${L.map(x => (x.t === 'head' ? `<h3 class="fh" style="margin-top:18px">${esc(x.l)}</h3>` : `<div class="row"><span class="mut">${esc(x.l.replace(/ ₹$/, ''))}</span><b class="r rdo">${say(x) || '<span class="mut" style="font-weight:400">Not filled</span>'}</b></div>`)).join('')}</div><div class="foot"><button class="btn main" data-do="close">Close</button></div></div>`);
};
export function form({ title, intro, tip, f, v = {}, ok = 'Save', del, done, look }) {
  if (peek) return readOnly(title, f, v, look);
  fields = f; onSave = done; okText = ok;
  open(`<div class="in2"><h2 id="dlgt">${esc(title)}${hint(tip)}</h2>${intro ? `<p class="mut">${esc(intro)}</p>` : ''}<div class="g2">${f.map(x => field(x, v[x.k])).join('')}</div><p class="fix b" id="ferr" role="alert" hidden></p>
    <div class="foot"><button class="btn main" data-do="formok">${esc(ok)}</button><button type="button" class="btn line" data-do="close">Cancel</button>${del ? `<button type="button" class="btn bad" data-do="formdel">${esc(del.label || 'Delete')}</button>` : ''}</div></div>`);
  only(); follow();
  A.formdel = del ? () => confirm(del.ask, del.sure || 'Delete', del.run) : null;
}
// What stands in the boxes now. A box that is no number yet is empty here.
const typed = () => Object.fromEntries(fields.filter(f => !['note', 'head', 'shifts'].includes(f.t)).map(f => [f.k, (e => (f.t === 'toggle' ? e.checked : f.t === 'number' ? (C.has(e.value) ? C.num(e.value) : null) : e.value.trim()))($(`#f-${f.k}`))]));
// auto: a value that goes with the other boxes, until the person sets this one. say: a line under a box about what is in it, and in the others.
function follow() {
  const F = fields.filter(f => f.auto || f.say); if (!F.length || !F.every(f => $(`#f-${f.k}`))) return; let v = typed();   // other dialogs have boxes too
  for (const f of F) if (f.auto) { const e = $(`#f-${f.k}`), x = f.auto(v); if (e.dataset.own === undefined && e.value !== x) { e.value = x; v = typed(); dress(dlg()); } }
  for (const f of F) if (f.say) { const e = $(`#fs-${f.k}`), t = f.say(v[f.k], v); if (e.textContent !== t) e.textContent = t; }
}
document.addEventListener('input', e => { if (e.target.closest('#dlg .g2')) follow(); });
// Some fields show only for one choice of another field.
const only = () => {
  document.querySelectorAll('#dlg [data-on-k]').forEach(e => { const x = $(`#f-${e.dataset.onK}`); e.hidden = !!x && !e.dataset.onV.split('|').includes(x.value); });
  // A choice that is itself hidden does not count.
  document.querySelectorAll('#dlg [data-off-k]').forEach(e => { const x = $(`#f-${e.dataset.offK}`); e.hidden = !!x && !x.closest('[data-on-k][hidden]') && e.dataset.offV.split('|').includes(x.value); });
};
document.addEventListener('change', e => { if (!e.target.closest('#dlg .g2')) return; const ok = $('#dlg [data-do=formok]'); if (ok) { $('#ferr').hidden = true; ok.textContent = okText; } only(); follow(); });
// The button saves directly, so a dialog works the same in every viewer. A form can also answer {ask, ok, more}: a question that is answered with a second tap, on a button that then says `ok`.
let saving = false;
A.formok = async () => {
  if (!onSave || saving) return; follow();
  const v = {}, err = $('#ferr');
  for (const f of fields) {
    if (['note', 'head'].includes(f.t)) continue; if (f.t === 'shifts') { v[f.k] = readRows(`f-${f.k}`); continue; }
    const el = $(`#f-${f.k}`); v[f.k] = f.t === 'toggle' ? el.checked : f.t === 'number' ? (C.has(el.value) ? C.num(el.value) : null) : el.value.trim();
    const bad = f.req && (v[f.k] === '' || v[f.k] == null) ? `Fill in "${f.l}".` : f.t === 'number' && el.value.trim() && !C.has(el.value) ? `"${f.l}" must be a number.` : f.t === 'number' && v[f.k] < 0 && !f.neg ? `"${f.l}" cannot be below zero.` : '';
    if (bad) { err.textContent = bad; err.hidden = false; el.focus(); return; }
  }
  const b = $('#dlg .foot .main'); b.disabled = saving = true; err.hidden = true;
  try { const r = await onSave(v), say = r && r.ask ? r.ask : r; if (typeof say === 'string') { err.innerHTML = esc(say) + (r.more || ''); err.hidden = false; if (r.ok) b.textContent = r.ok; err.scrollIntoView({ block: 'nearest' }); } } finally { saving = false; b.disabled = false; }
};
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('#dlg .g2 input:not([type=checkbox])')) { e.preventDefault(); A.formok(); } });
export function confirm(text, yes, run) { onSave = null; open(`<div class="in2"><h2 id="dlgt">Are you sure?</h2><p>${esc(text)}</p><div class="foot"><button class="btn main" data-do="yes">${esc(yes)}</button><button class="btn line" data-do="close">Cancel</button></div></div>`); A.yes = async () => { close(); await run(); }; }
// A mobile number as WhatsApp wants it, or '' when it is not a full number. Ten digits is a number in India.
export const waTo = phone => { const t = String(phone || '').trim(), d = t.replace(/\D/g, '').replace(/^0+(?=\d{10}$)/, ''); return /^[6-9]\d{9}$/.test(d) ? '91' + d : /^91[6-9]\d{9}$/.test(d) || (t.startsWith('+') && d.length > 7 && d.length < 16) ? d : ''; };
export const waLink = (phone, text) => `https://wa.me/${waTo(phone)}?text=${encodeURIComponent(text)}`;
export function message(title, text, hint = 'Change anything you like before sending.', phone = '') {
  onSave = null;
  open(`<div class="in2"><h2 id="dlgt">${esc(title)}</h2><label class="f"><small>${esc(hint)}</small><textarea id="msg" style="min-height:${Math.min(380, 90 + text.split('\n').length * 24)}px">${esc(text)}</textarea></label><div class="foot"><a class="btn main" id="wa" target="_blank" rel="noopener" href="${esc(waLink(phone, text))}">${ic('send')}Open WhatsApp</a><button class="btn" data-do="copymsg">Copy</button><button class="btn line" data-do="close">Close</button></div></div>`);
  $('#msg').oninput = e => { $('#wa').href = waLink(phone, e.target.value); };
}
A.close = close; A.copymsg = () => copy($('#msg').value);

/* ---------- drawing ---------- */
let wait = false;
const typing = () => { if (picking() || pressing()) return true; const a = document.activeElement; return a && $('#view').contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.type !== 'checkbox'; };
// Where the cursor is in a box, or null when the box has no cursor.
const cursor = el => { try { return el && el.selectionStart != null ? [el.selectionStart, el.selectionEnd, el.selectionDirection] : null; } catch { return null; } };
// Shows a screen. A search box someone is typing in stays where it is and the new screen goes in around it. A new box would start
// with the cursor before the first letter, and the phone's keyboard would lose the word it is in the middle of.
let shownHtml = '';
function show(main, html) {
  if (html === shownHtml) return;   // the same screen as the one that is already there: nothing to redraw
  shownHtml = html;
  const el = document.activeElement, act = el && main.contains(el) && el.dataset.find; if (!act) { main.innerHTML = html; return; }
  const next = document.createElement('div'); next.innerHTML = html; const twin = next.querySelector(`[data-find="${act}"]`), path = (e, top) => { const L = []; for (; e !== top; e = e.parentNode) L.unshift(e); return L; };
  const old = path(el, main), to = twin ? path(twin, next) : []; if (old.length !== to.length || old.some((e, i) => e.tagName !== to[i].tagName)) { main.innerHTML = html; return; }
  old.forEach((e, i) => {
    const n = to[i], L = [...n.parentNode.childNodes], j = L.indexOf(n); for (const x of [...e.parentNode.childNodes]) if (x !== e) x.remove(); e.before(...L.slice(0, j)); e.after(...L.slice(j + 1)); if (e === el) return;
    for (const a of [...e.attributes]) if (!n.hasAttribute(a.name)) e.removeAttribute(a.name); for (const a of n.attributes) if (e.getAttribute(a.name) !== a.value) e.setAttribute(a.name, a.value);
  });
  if (el.value.trim() !== twin.value.trim()) el.value = twin.value;   // changed by a button, not by typing
}
export function render(force) {
  if (!force && typing()) { wait = true; return; }
  wait = false; const [at0, with0] = fit(ui.view, ui); if (at0 !== ui.view) { Object.assign(ui, with0); ui.view = at0; if (root(at0)) ui.tab = at0; } V.frame();
  const main = $('#view'), was = document.activeElement, keep = was && was.id, at = cursor(was);
  show(main, ['loading', 'error', 'locked', 'new'].includes(box.mode) ? V.wait() : (V[ui.view] || V.today)()); talkOff();
  STORE.draw();
  // The back button at the top of a page goes to the screen that was open before, and says which one.
  const bk = main.querySelector('button.link[data-do=nav] > svg.bk'); if (bk && nav.deep()) { const b = bk.parentNode; b.dataset.do = 'goback'; if (nav.prevName()) b.lastChild.textContent = nav.prevName(); } else if (bk && box.view) bk.parentNode.lastChild.textContent = sayName[fit(bk.parentNode.dataset.v)[0]];
  if (box.view) lookOnly(main);
  for (const d of main.querySelectorAll('details[data-k]')) if (openK.has(d.dataset.k)) d.open = openK.get(d.dataset.k);
  dress(main); if (V.after[ui.view]) V.after[ui.view](); if (hooks.drawn) hooks.drawn();
  if (keep && !dlg().open) { const k = document.getElementById(keep); if (k && main.contains(k) && k !== document.activeElement) { k.focus({ preventScroll: true }); if (at) try { k.setSelectionRange(...at); } catch {} } }
  snap();
}
V.after = {};
// Cards that were opened stay open when new data arrives. The shift cards keep their own list.
const openK = new Map(); document.addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.k; if (k && !k.includes('|') && $('#view').contains(e.target)) openK.set(k, e.target.open); }, true);
for (const e of ['focusout', 'picked']) document.addEventListener(e, () => setTimeout(() => wait && !typing() && render(), 60));
const DEEP = { today: 0, report: 0, staff: 0, money: 0, more: 0, compare: 1, home: 0, nums: 0, people: 0, came: 0, cash: 0 };
/* The owners who only look have their own screens, in look.js. Whatever opens a screen by the name it has in the main app, such as an alert,
   a link, the address or a place that was saved, lands on theirs. Nobody else gets to those. */
const THEIRS = ['home', 'nums', 'people', 'one', 'came', 'cash', 'account'], SHARED = ['alerts', 'files', 'notices', 'compare', 'roster'], TO = {
  day: o => ['nums', { lk: 'day', ld: o.day || ui.day }], report: o => ['nums', { lk: 'day', ld: (o.rep || {}).date, ...((o.rep || {}).storeId ? { store: o.rep.storeId } : {}) }], store: () => ['nums', {}],
  staff: o => ({ attend: ['came', { ck: 'month' }], rank: ['people', { lt: 'best' }] })[o.staffTab] || ['people', { lt: 'list' }], person: () => ['one', {}], exits: () => ['people', { lt: 'list', lf: 'leaving' }], leave: () => ['people', { lt: 'list', lf: 'leaving' }], support: () => ['came', {}],
  money: o => ['cash', { moneyTab: o.moneyTab || 'profit' }], ...Object.fromEntries(['paidlist', 'noreport', 'nonotice'].map(k => [k, () => ['cash', { moneyTab: 'salary' }]])), more: () => ['account', {}], data: () => ['account', {}],
};
const fit = (v, o = {}) => { if (!box.view) return THEIRS.includes(v) ? ['today', {}] : [v, o]; if (THEIRS.includes(v) || SHARED.includes(v)) return [v, o]; const [w, more] = (TO[v] || (() => ['home', {}]))(o); return [w, { ...o, ...more }]; };
// An owner who may only look: buttons that add, change or delete are taken out, and boxes cannot be changed. The database refuses them too.
const EDITS = new Set('saveday outclear dayok daydel dayadd dayless dayproof addissue addlic addpay addrule addstaff addstore addsupport addtask addwarn advance advgo answer att begin boss bulk bulkform bulksave cameback cfgpay cfgprize cfgproof cfgwarn contract deladv delcost delpay delwarn editchecks editlic editrule editstaff editstore edittask edrep endlogin exitform exitstay finpaid finsave finundo fixcost goalform idsall idsform idsok invite letterform lettersettings makeall makeplan markleft okall onecost paid paperletter payform plantask prizeform probation proofclean publishrules reopen repok rok ruleon savepays savereport sendletter settle shut stopplan supall supmark supot tkdrop tkstate unperson winok ownerlink ownerset storeowners showlogins showlogin addproof phoneform walogin copypass bringin bulkfile checkproof idsfile paper paperfile papersmany paymode payfrom rule rulev tdone tick upload winpaid finbefore fincut finlieu finown billfile billtype billedit billdel billsave gotform gstdone handform invmake invform invsent invvoid invdel bizform oldinv signfile signok signdel payone payall payundo ownerdrop mfile mpaste medit msave atfile atsave atwho atadd atdate rollform rollsay pickboss delperson manform festform festsend festdel festdrop festnew festflex'.split(' '));
// Of these, what has details that no other screen shows can still be opened, only to read. The word is what the button then says. Without a word only a row opens it.
const SEE = { editstaff: 'See all details', payform: 'See all', editstore: 'Store details', edittask: 'See all', editlic: '', contract: '', cfgpay: '', cfgwarn: '', cfgprize: 'Usual prizes', lettersettings: 'Letter details', bizform: 'See all', gotform: 'See the payment' };
let peek = false; export const act = (k, run) => { peek = box.view && k in SEE; try { run(); } finally { peek = false; } };
export const mayNot = k => box.view && EDITS.has(k) && !(k in SEE);
// What stands in for days that are not here yet, or that did not load.
export const notHere = r => `<div class="shc" role="status"><b>${r === null ? 'These days did not load' : 'Getting these days'}</b><br><span class="mut">${r === null ? 'Check your internet and try again.' : 'Older reports take a moment.'}</span>${r === null ? '<div class="acts"><button class="btn main" data-do="askagain">Try again</button></div>' : ''}</div>`;
A.askagain = () => { askAgain(); render(true); };
function lookOnly(m) {
  for (const e of m.querySelectorAll('[data-do],[data-ch]')) { const k = e.dataset.do || e.dataset.ch; if (!EDITS.has(k)) continue; if (k in SEE) { if (!e.matches('.btn,.link') && !e.closest('.quick')) continue; const t = [...e.childNodes].reverse().find(n => n.nodeType === 3 && n.data.trim()); if (e.matches('.main') || !SEE[k] || !t || (k === 'bizform' && !e.dataset.id)) e.remove(); else t.data = SEE[k]; continue; } if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) && e.type !== 'file') { e.disabled = true; continue; } const b = e.type === 'file' ? e.closest('label') || e : e; if (b.matches('.btn,.link,label') || b.closest('.quick,.fb')) b.remove(); else { delete b.dataset.do; b.disabled = true; b.querySelectorAll('svg.i:last-child').forEach(x => x.parentNode === b && x.remove()); } }
  m.querySelectorAll('[data-pay]').forEach(e => { e.disabled = true; }); m.querySelectorAll('.acts,.quick').forEach(e => { if (!e.children.length) e.remove(); });
}
const root = v => DEEP[v] === 0 || (v === 'compare' && !box.admin), sayName = { home: 'Home', nums: 'Store', people: 'Staff', came: 'Attendance', cash: 'Money', account: 'Account', today: 'Today', report: 'Report', staff: 'Staff', money: 'Money', more: 'More', store: 'Store', day: 'The day', check: 'Reports to check', files: 'Downloads', prizes: 'Prizes', goals: 'Minimum targets', logs: 'Activity log', pays: 'Salaries', details: 'PAN and bank', compare: 'Compare', checks: 'Checklist', alerts: 'Alerts', licences: 'Licences', tasks: 'Tasks', plan: 'Plan', auto: 'Automatic checks', stores: 'Stores', rules: 'Pay rules', data: 'Data', letters: 'Offer letters', letter: 'Letter', notices: 'Messages', festive: 'New Year bonus', requests: 'Requests', policy: 'Store rules', apps: 'Staff app', desk: 'Help desk', ticket: 'Conversation', support: 'Housekeeping, security', exits: 'Leaving and left', leave: 'Leaving', roster: 'Roster', biz: 'Business details', paidlist: 'Salary paid', noreport: 'Days not reported', nonotice: 'Notice not served', many: 'Add many', bosses: 'Store managers' };
// how: nothing opens the screen on top of this one, 'tab' is the bottom bar, 'swap' takes the place of this screen.
export function go(view, o = {}, how) {
  [view, o] = fit(view, o);
  const back = (DEEP[view] ?? 1) < (DEEP[ui.view] ?? 1), change = () => { shown.clear(); Object.assign(ui, o); ui.view = view; if (root(view)) ui.tab = view; render(true); scrollTo(0, 0); enter($('#view'), back); }, url = '#' + view;
  if (how === 'tab') nav.tab(change, url, view === (box.view ? 'home' : 'today')); else if (how === 'swap') nav.swap(change, url); else nav.open('owner', change, url);
}
A.goback = el => nav.back(() => go(el.dataset.v || 'today'));
// Saves what this screen shows, and puts it back. A half-typed report or salary stays as it is.
const HEAVY = ['rep', 'pays', 'fin', 'payFrom'];
nav.on('owner', {
  get home() { return box.view ? 'Home' : 'Today'; }, again: () => render(true), name: () => { const p = ['person', 'one'].includes(ui.view) && C.staffOf(box.D, ui.person); return p ? p.name.split(' ')[0] : sayName[ui.view] || ''; },
  snap: () => { const o = {}; for (const k in ui) { if (HEAVY.includes(k) || ui[k] === undefined) continue; const t = JSON.stringify(ui[k]); if (t && t.length < 4000) o[k] = JSON.parse(t); } const { storeId, date, met } = ui.rep; o.rep = { storeId, date, met: !!met }; return o; },
  show: ({ rep, ...o }, y, back) => { for (const k in ui) if (!HEAVY.includes(k) && !(k in o)) delete ui[k]; Object.assign(ui, o); if (rep && !ui.rep.dayDirty && !ui.rep.listDirty && (rep.storeId !== ui.rep.storeId || rep.date !== ui.rep.date)) ui.rep = { ...rep, outb: rep.storeId === ui.rep.storeId ? ui.rep.outb : null }; else if (rep) ui.rep.met = rep.met; shown.clear(); render(true); scrollTo(0, y || 0); enter($('#view'), back); },
});
export function snap() { try { window.claude && window.claude.hot && window.claude.hot.snapshot && window.claude.hot.snapshot(() => JSON.parse(JSON.stringify(ui))); } catch {} }
