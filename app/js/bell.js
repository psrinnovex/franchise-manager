// The owner app's alerts: the row on Today and More, the Alerts screen, and opening the right screen after a tap.
// The work is done in alerts.js. In the Claude version, or before the database knows alerts, nothing here shows.
import * as C from './core.js';
import { box, needMonth } from './data.js';
import { V, A, ui, $, esc, ic, go, render, toast, close, plural, empty, paged, oneStore, day, today } from './ui.js';

const bell = () => (box.alerts && box.alerts.ready ? box.alerts : null);
const ICON = { report: ['report', 'v'], late: ['clock', 'o'], rosterin: ['calendar', 'b'], rosterlate: ['calendar', 'o'], help: ['chat', 'p'], issue: ['alert', 'o'], request: ['calendar', 'o'], bank: ['lock', 'p'], licence: ['badge', 'b'], task: ['task', 'g'], payday: ['wallet', 'g'] };
const when = at => { const d = new Date(at), k = C.iso(d), h = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); return `${k === today() ? 'Today' : k === C.addDays(today(), -1) ? 'Yesterday' : day(k)}, ${h}`; };
const NAME = 'Store Owner', WHY = 'Reports, rosters and help desk questions come to this phone, also when the app is closed.', WHY1 = 'Reports, rosters, requests, help desk questions, licences and salary day come to this phone, also when the app is closed.', why = () => (box.admin ? WHY1 : WHY);

/* ---------- on Today and More ---------- */
V.bell = () => {
  const a = bell(); if (!a) return ''; const r = a.fresh && (a.rows || []).find(x => !x.read_at);
  return `${a.offer ? `<div class="note bellask"><b>Turn on alerts</b><p class="mut">${why()}</p><div class="acts"><button class="btn main" data-do="${a.how === 'off' ? 'alon' : 'nav'}" data-v="alerts">Turn on alerts</button><button class="btn line" data-do="allater">Not now</button></div></div>` : ''}${r ? `<button class="tock" data-do="nav" data-v="alerts">${ic('bell')}<span><b>${plural(a.fresh, 'new alert')}</b><br>${esc(a.words(r).title)}</span>${ic('next')}</button>` : ''}`;
};
V.bellrow = () => { const a = bell(); return a ? `<section class="sec" style="padding-bottom:0"><button class="tock${a.fresh ? '' : ' calm'}" data-do="nav" data-v="alerts">${ic('bell')}<span><b>Alerts</b><br>${a.fresh ? `${a.fresh} new` : { on: 'On for this phone', off: 'Off on this phone. Tap to turn them on.', blocked: 'Blocked on this phone. Tap to see how to allow them.' }[a.how] || 'Not on for this phone yet. Tap to see how.'}</span>${ic('next')}</button></section>` : ''; };

/* ---------- the Alerts screen ---------- */
const TRIP = { going: ['Sent. It comes in a few seconds.', ''], sent: ['Sent. It comes in a few seconds.', ''], came: ['It came. Alerts work on this phone.', 'good'], late: ['It has not come yet. Check the internet, turn off the battery saver, and try again.', 'watch'], many: ['Too many tests. Try again later.', 'watch'], net: ['It did not work. Check the internet and try again.', 'fix'] };
function state(a) {
  const card = (h, p, more = '') => `<div class="card"><h2>${h}</h2><p class="mut" style="margin-top:6px">${p}</p>${more}</div>`, how = a.how, x = TRIP[a.trip], now = (window.FM && window.FM.now) || {};
  if (how === 'on') return card('<span class="good">Alerts are on</span>', why(), `${x ? `<p class="b ${x[1]}" role="status" style="margin-top:12px">${x[0]}</p>` : ''}<div class="acts"><button class="btn main" data-do="altest"${['going', 'sent'].includes(a.trip) || a.busy ? ' disabled' : ''}>Send a test</button><button class="btn line" data-do="aloff"${a.busy ? ' disabled' : ''}>Turn off on this phone</button></div>`);
  if (how === 'off') return card('Alerts are off on this phone', why(), `${a.bad ? `<p class="b fix" role="alert" style="margin-top:12px">${a.bad === 'phone' ? 'This browser cannot get alerts. Open this page in Chrome.' : TRIP.net[0]}</p>` : ''}<div class="acts"><button class="btn main" data-do="alon"${a.busy ? ' disabled' : ''}>${a.busy ? 'One moment' : 'Turn on alerts'}</button></div>`);
  if (how === 'blocked') return card('Alerts are blocked on this phone', { app: `Open the phone’s Settings, Apps, ${NAME}, Notifications, and allow them. Then close this app and open it again.`, ios: `Open Settings, Notifications, ${NAME}, and allow them. Then open this app again.` }[a.place] || 'Tap the sign to the left of the web address, open Permissions, and allow Notifications. Then open this page again.');
  if (how === 'home') return card('Put this app on the Home Screen first', `On an iPhone, alerts come only that way. In Safari, tap Share, then Add to Home Screen. Open ${NAME} from there and turn on alerts.`);
  if (how === 'ios') return card('Update this iPhone first', 'Alerts need iOS 16.4 or newer. Open Settings, General, Software Update.');
  if (how === 'old') return card(`Install the new ${NAME} app`, 'The app on this phone is an older one, without alerts. Install the new one over it, open it, and turn on alerts. You stay logged in.', now.owner >= 30 ? '<div class="acts"><a class="btn main" href="/store-owner.apk" download>Get the new app</a></div>' : '<p class="b" style="margin-top:12px">The new app is not on the site yet.</p>');
  if (how === 'page') return card('Alerts are off on this phone', `${why()} They are turned on in the ${NAME} app.`, `<div class="acts"><a class="btn main" href="/owner">Open ${NAME}</a></div>`);
  return card('This browser cannot get alerts', `Open this page in Chrome, or use the ${NAME} app.`);
}
V.alerts = () => {
  const a = bell(), top = `<section style="padding-top:12px"><button class="link" data-do="nav" data-v="more">${ic('back')}More</button><h1>Alerts</h1></section>`; if (!a) return `<div class="wrap">${top}${empty('Not here yet', 'Alerts work in the online app.')}</div>`;
  const L = a.rows || [], P = paged('alerts', L);
  const about = box.admin ? ['A shift report comes in, is changed, or is missing', 'A roster is saved or is missing', 'Someone writes to the help desk, or an issue is noted', 'Someone asks for leave, an advance or a correction, or wants to leave', 'Bank or PAN details are changed', 'A licence is about to end', 'A task is due', 'Salary day is near and someone is still to be paid'] : ['A shift report comes in, is changed, or is missing', 'A roster is saved or is missing', 'Someone writes to the help desk, or an issue is noted'];
  return `<div class="wrap">${top}<section class="sec" style="padding-top:14px">${state(a)}</section>
  <section class="sec"><div class="head"><h2>${a.fresh ? plural(a.fresh, 'new alert') : 'All alerts'}</h2>${a.fresh ? '<button class="link" data-do="alall">Mark all as read</button>' : ''}</div>${L.length ? `<div class="list people" data-list="alerts">${P.rows.map(r => { const w = a.words(r), [i, c] = ICON[r.kind] || ['bell', 'y']; return `<button class="row bellr${r.read_at ? '' : ' new'}" data-do="alopen" data-id="${r.id}"><span class="ic1 ${c}">${ic(i)}</span><span><b>${esc(w.title)}</b>${r.read_at ? '' : '<i class="dot" aria-label="New"></i>'}<br><span class="mut sm">${esc(w.body)}</span><br><span class="mut sm">${when(r.at)}</span></span>${ic('next')}</button>`; }).join('')}</div>${P.nav}` : empty('No alerts yet', 'New ones show here and on your phone.')}</section>
  <details class="acc" data-k="alwhat"><summary><b>What you get alerts about</b></summary><ul class="belll">${about.map(x => `<li>${x}</li>`).join('')}</ul><p class="mut sm" style="padding:0 0 14px">You are not told about what you did yourself. Salary amounts, PAN and account numbers never show in an alert.${box.admin ? ' Reminders follow the switches in Automatic checks.' : ''}</p></details></div>`;
};
A.alon = async () => { const a = box.alerts; await a.on(); if (a.how === 'on') toast('Alerts are on'); else if (a.how !== 'off') { if (ui.view !== 'alerts') go('alerts'); } else if (a.bad) toast(TRIP.net[0], true); };
A.aloff = () => box.alerts.off(); A.altest = () => box.alerts.test(); A.allater = () => box.alerts.later(); A.alall = () => box.alerts.read();
A.alopen = el => { const r = box.alerts.rows.find(x => String(x.id) === el.dataset.id); if (r) box.alerts.open({ i: r.id, kind: r.kind, go: r.go }); };

/* ---------- a tap on an alert ---------- */
// to: report/<store>/<date>/<shift>, roster/<store>/<week>, ticket/<id>, requests, person/<id>, licences/<store>, tasks, salary/<month>
const DAY = /^\d{4}-\d\d-\d\d$/;
function route(to, kind) {
  const [v, a = '', b = '', ...r] = to.split('/'), n = r.join('/'), st = box.D.stores.some(s => s.id === a); if ($('#dlg').open) close();
  if (v === 'report' && st && DAY.test(b)) return kind === 'late' ? A.bin({ dataset: { s: a, d: b, n } }) : (needMonth(C.monthOf(b)), go('day', { store: a, day: b, dayShift: n || null }));   // a missing report opens its form, or the report if it has come since
  if (v === 'roster' && st && DAY.test(b)) return go('roster', { store: a, rosWeek: b }); if (v === 'ticket') return (box.D.tickets || []).some(t => t.id === a) ? go('ticket', { ticket: a }) : go('desk');
  if (v === 'person') return C.staffOf(box.D, a) ? go('person', { person: a }) : go('staff', { staffTab: 'list' }); if (!box.admin) return go('alerts');
  if (v === 'requests' || v === 'tasks') return go(v, { store: 'all' }); if (v === 'licences') return go('licences', { store: st ? a : 'all' });
  if (v === 'salary' && /^\d{4}-\d\d$/.test(a)) { needMonth(a); return go('money', { moneyTab: 'salary', pm: a }); } go('alerts');
}
// Is the open screen the one this alert is about?
const here = to => { const [v, a = '', b = ''] = to.split('/'), s = (oneStore() || {}).id; return { day: v === 'report' && a === s && b === ui.day, roster: v === 'roster' && a === s && b === ui.rosWeek, ticket: v === 'ticket' && a === ui.ticket, person: v === 'person' && a === ui.person, requests: v === 'requests', tasks: v === 'tasks', licences: v === 'licences' && (ui.store === 'all' || ui.store === a), money: v === 'salary' && ui.moneyTab === 'salary' && a === ui.sal }[ui.view] || false; };
V.always = () => { const a = box.alerts; if (!a || document.body.classList.contains('staff')) return; a.saw(here); if (box.mode === 'live' && box.got('days') && box.got('tickets')) a.start(route, here); };
