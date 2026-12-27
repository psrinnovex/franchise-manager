// Starts the app: header, menu, routing and one listener for every button and field.
import { box, onChange, start, needMonth } from './data.js';
import { V, A, ui, $, esc, ic, opt, stores, render, go, confirm, toast, mayNot, act } from './ui.js';
import { openCount } from './today.js';
import './alerts-view.js';
import * as hist from './nav.js';
import './report.js';
import { unsaved } from './storeday.js';
import './check.js';
import './files.js';
import './bulk.js';
import './staff.js';
import './addmany.js';
import './attup.js';
import './money.js';
import './billing.js';
import './more.js';
import './logs.js';
import './support.js';
import './rosters.js';
import './leave.js';
import './papers.js';
import './look.js';
import { newHelp, watchDesk, chatLive } from './desk.js';
import { waiting, watchTick } from './team.js';

const MENU = [['today', 'Today', 'today'], ['report', 'Report', 'report'], ['staff', 'Staff', 'staff'], ['money', 'Money', 'money'], ['more', 'More', 'more']];
const MANAGER = [MENU[0], MENU[1], ['compare', 'Compare', 'compare'], MENU[2], MENU[4]];
// The other owners, who look and do not change, have their own screens: see look.js.
const LOOK = [['home', 'Home', 'today'], ['nums', 'Store', 'store'], ['people', 'Staff', 'staff'], ['came', 'Attendance', 'calendar'], ['cash', 'Money', 'money']], ABOVE = { one: 'people', roster: 'came', compare: 'nums' };
const UNDER = { day: 'today', check: 'today', files: 'more', prizes: 'more', goals: 'more', logs: 'more', bulkup: 'report', pays: 'staff', details: 'staff', compare: 'more', store: 'today', checks: 'more', licences: 'more', tasks: 'more', plan: 'more', auto: 'more', stores: 'more', rules: 'more', data: 'more', letters: 'more', letter: 'more', notices: 'more', requests: 'more', policy: 'more', apps: 'more', person: 'staff', desk: 'more', ticket: 'more', support: 'staff', exits: 'staff', leave: 'staff', roster: 'staff', alerts: 'more', biz: 'more', paidlist: 'money', many: 'staff', attup: 'staff' };

const OUT = ['loading', 'error', 'locked', 'new'];
V.frame = () => {
  $('#nav').hidden = box.mode === 'new';
  const list = box.view ? LOOK : box.admin ? MENU : MANAGER, cur = list.some(m => m[0] === ui.view) ? ui.view : list.some(m => m[0] === ui.tab) ? ui.tab : box.view ? ABOVE[ui.view] || 'home' : UNDER[ui.view] || ui.view, n = box.view || OUT.includes(box.mode) ? 0 : openCount(), more = box.view || OUT.includes(box.mode) ? 0 : (box.admin ? waiting() : 0) + newHelp();
  const html = list.map(([v, l, i]) => `<button data-do="nav" data-v="${v}"${v === cur ? ' aria-current="page"' : ''}>${ic(i)}<span>${l}</span>${v === 'today' && n ? `<i aria-label="${n} urgent">${n}</i>` : ''}${v === 'more' && more ? `<i aria-label="${more} waiting">${more}</i>` : ''}</button>`).join(''), nav = $('#nav'); if (nav.dataset.was !== html) { nav.innerHTML = html; nav.dataset.was = html; } nav.style.setProperty('--n', list.length); nav.style.setProperty('--i', Math.max(0, list.findIndex(x => x[0] === cur)));
  const L = stores(); if (ui.store !== 'all' && !L.some(s => s.id === ui.store)) ui.store = 'all';
  const one = ['roster', 'support', 'ticket', 'leave', 'store', 'checks', 'plan', 'person', 'letter', 'day', 'compare', 'pays', 'files', 'bulkup', 'prizes', 'goals', 'biz', 'paidlist', 'many', 'attup'].includes(ui.view) || (ui.view === 'staff' && ui.staffTab === 'attend') || (ui.view === 'money' && ['salary', 'payout'].includes(ui.moneyTab));
  V.pick = () => !box.view && L.length > 1 && !OUT.includes(box.mode) && ui.view !== 'report' && !one ? `<select class="in" id="pickstore" aria-label="Store" data-ch="scope">${opt('all', 'All stores', ui.store)}${L.map(s => opt(s.id, s.name, ui.store)).join('')}</select>` : '';
  const note = $('#note'); note.hidden = box.mode !== 'sample' && !box.peek; if (box.peek) note.innerHTML = '<div><span><b>This is what the other owners see.</b> They cannot change anything.</span><button data-do="unpeek">Back to my app</button></div>';
  else if (box.mode === 'sample') note.innerHTML = `<div><span><b>Sample stores.</b> ${box.canSave ? 'Made-up numbers to try. Nothing here is saved.' : 'Made-up numbers. Open this in Claude while signed in to use your own.'}</span>${box.canSave ? '<button data-do="begin">Add my store</button>' : ''}</div>`;
};
V.wait = () => (box.mode === 'new' ? (box.view ? V.home() : V.first()) : box.mode === 'locked' ? '<section class="band"><h1>Only the owners can open this</h1><p class="lead">It holds salaries and staff details. Ask the owner if you need access.</p></section>' : box.mode === 'error' ? '<section class="band"><h1>Your stores did not load</h1><p class="lead">Check your internet, then close this page and open it again. Your data is safe.</p></section>' : `<section class="band"><h1>Opening your stores</h1><p class="lead">${box.sync === 'slow' ? 'This is taking longer than usual. Check your internet. It opens by itself once it connects.' : 'Fetching reports, staff and money.'}</p></section>`);

A.nav = el => { const v = el.dataset.v; if (!el.closest('#nav')) return go(v); if (ui.view === v) return scrollTo({ top: 0, behavior: 'smooth' }); go(v, {}, 'tab'); };
A.scope = el => { ui.store = el.value; ui.all = false; render(true); };
A.paymonth = el => { ui[el.dataset.k] = el.value; needMonth(el.value); render(true); };
A.month = el => { ui.month = el.value; needMonth(ui.month); render(true); };

// A half-typed report is never thrown away silently
const guard = fn => (el, e) => { const r = ui.rep, wait = unsaved(); if (el.dataset.n === '*' && (!el.dataset.s || el.dataset.s === r.storeId) && (el.dataset.d ? wait && r.dayKey === `${el.dataset.s}|${el.dataset.d}` : wait || r.dirty)) { if (r.shift !== '*') { r.back = r.shift; r.shift = '*'; } if (r.dayDirty || r.listDirty) [r.storeId, r.date] = r.dayKey.split('|'); r.met = el.dataset.p === 'm'; return go('report'); } if (!(r.dirty || wait) || (r.storeId === el.dataset.s && r.date === el.dataset.d && r.shift === el.dataset.n)) return fn(el, e); confirm(`You have a ${r.dirty ? 'shift' : 'store'} report that is not saved. Leave it?`, 'Leave it', () => { r.dirty = r.dayDirty = r.listDirty = false; r.outb = null; fn(el, e); }); };
A.bin = guard(A.bin); A.edrep = guard(A.edrep);

document.addEventListener('click', e => { const el = e.target.closest('[data-do]'); if (!el || el.disabled) return; const f = A[el.dataset.do]; if (mayNot(el.dataset.do)) return toast('You can look at everything, but not change it.', true); if (f) act(el.dataset.do, () => f(el, e)); });
document.addEventListener('change', e => { const el = e.target.closest('[data-ch]'); if (el && mayNot(el.dataset.ch)) { toast('You can look at everything, but not change it.', true); return render(true); } if (el && A[el.dataset.ch]) A[el.dataset.ch](el, e); });
$('#dlg').addEventListener('click', e => { if (e.target.id === 'dlg') { const r = e.target.getBoundingClientRect(); if (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right) e.target.close(); } });
const route = () => { const h = location.hash.slice(1); if (V[h] && !['frame', 'wait', 'after'].includes(h)) ui.view = h; };
addEventListener('hashchange', () => { if (history.state && history.state.fm) return; hist.byHand(() => { route(); render(true); }); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });

const boot = d => { if (d && typeof d === 'object' && d.view) Object.assign(ui, d); route(); hist.start('owner', box.uid, () => toast('Press back again to close the app')); onChange(() => { render(); watchTick(); chatLive(); watchDesk(); }); render(true); start(window.STORE_DB); };
const hot = window.claude && window.claude.hot;
if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
