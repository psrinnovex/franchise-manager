// Alerts in the Owner app: turning them on for this phone, the list of what came, and what to be told about.
import { box } from './data.js';
import * as C from './core.js';
import { V, A, ui, esc, day, ic, go, render, toast, today, empty, hint, paged, stores } from './ui.js';
import { say } from './alert-text.js';
import { readGo } from './alert-go.js';
import { play, sound } from './chime.js';

const al = () => box.cloud && box.cloud.alerts, ART = { ask: ['chat', 'p'], rep: ['report', 'v'], due: ['clock', 'o'], ppl: ['staff', 'g'], ros: ['calendar', 'b'], msg: ['bell', 'y'] };
// An owner who only looks answers no requests and does no tasks, so those two are not for them.
const KINDS = () => [['ask', 'Requests and help desk', 'Leave, advances and questions from staff'], ['rep', 'Store reports', 'A report came, was changed, or is missing'], ['ros', 'Rosters and attendance', 'Uploaded, or missing for next week'], ...(box.admin ? [['ppl', 'Staff changes', 'Bank details, letters accepted, people added or leaving'], ['due', 'Dates', 'Salary day, licences, tasks, and what waits each morning']] : [])].filter(([k]) => !box.view || !['ask', 'due'].includes(k));
const NAME = () => (box.admin ? 'Store Owner' : 'Store Staff');   // the app on this phone
const HOW = () => ({
  off: ['Get alerts on this phone', 'Requests, store reports and due dates come to your phone, even when the app is closed.', '<button class="btn main" data-do="alon">Turn on alerts</button>'],
  update: [`Get the new ${NAME()} app first`, 'The version on this phone cannot show alerts. Install the new one over it. You stay logged in.', null],
  blocked: ['Alerts are blocked on this phone', `Open the phone’s Settings, Apps, ${NAME()}, Notifications, and allow them. Then open this app again.`, '<button class="btn" data-do="alon">Try again</button>'],
  home: ['Add this app to your Home Screen first', 'On an iPhone: in Safari tap Share, then Add to Home Screen. Open the app from there and turn on alerts.', ''],
  none: ['This phone or browser cannot show alerts', 'Update the phone and Chrome, then try again. The list below still fills by itself.', ''],
});
const says = s => (s === 'off' && box.view ? 'New reports, attendance and staff changes come to your phone, even when the app is closed.' : HOW()[s][1]);
const apk = () => ((window.FM || {})[box.admin ? 'ownerapk' : 'apk'] >= 2 ? `<a class="btn main" href="/store-${box.admin ? 'owner' : 'staff'}.apk" download>Get the new app</a>` : '');
export const newAlerts = () => (al() ? al().info.fresh : 0);
// An older Android app than the one on the site. This stays on Today and on the Alerts page until the new one is installed.
const updateCard = () => (box.cloud && box.cloud.update && box.cloud.update.need ? `<div class="alc"><span>${ic('bell')}</span><div><b>Update your ${NAME()} app</b><p>A new version is ready. Install it over this one. You stay logged in.</p><div class="acts"><button class="btn main" data-do="appupdate">Update now</button></div></div></div>` : '');
// Today shows this until alerts are on, or someone says not now. Then it stays away for two weeks.
export function alertCard() {
  const u = updateCard(); if (u) return u;
  const a = al(), s = a && a.state(); if (!s || !['off', 'update', 'home'].includes(s) || (s === 'update' && !apk())) return ''; try { if (Date.now() - Number(localStorage.getItem('fm-al-later') || 0) < 14 * 864e5) return ''; } catch {}
  return `<div class="alc"><span>${ic('bell')}</span><div><b>${HOW()[s][0]}</b><p>${says(s)}</p><div class="acts">${s === 'update' ? apk() : HOW()[s][2]}<button class="btn line" data-do="allater">Not now</button></div></div></div>`;
}
const when = at => { const d = C.iso(new Date(at)), h = new Date(at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }); return d === today() ? h : d === C.addDays(today(), -1) ? `Yesterday, ${h}` : `${day(d)}, ${h}`; };
// How far the last test got, and what this phone has.
const TRY = {
  wait: () => 'Sent. Waiting for it to reach this phone…', came: t => `It reached this phone at ${t}. If you do not see it at the top of the phone, open Settings, Apps, ${NAME()}, Notifications, and allow them.`,
  late: () => 'It has not reached this phone yet. Check the internet. Then open Settings, Apps, Chrome, Battery, choose Unrestricted, and send it again.', bad: (t, w) => `It reached this phone at ${t}, but the phone did not show it: ${esc(w)}`,
};
const tried = a => { const x = a.tried, v = a.about((box.cloud.update || {}).have); return (x ? `<p class="altry" role="status">${TRY[x.s](x.at.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', second: '2-digit' }), x.why)}</p>` : '') + (v ? `<p class="sm mut">${esc(v)}</p>` : ''); };
// The sound of the open app, and how to give the phone the same tone for when the app is closed. An iPhone has its own sound only.
const toneCard = a => `<section class="sec"><h2>Sound</h2><div class="list" style="margin-top:12px"><label class="sw"><input type="checkbox" id="al-tone" data-ch="altone"${sound.on ? ' checked' : ''}><span>Store tone while the app is open<br><span class="mut sm" style="font-weight:400">When the app is closed, your phone rings with its own sound.</span></span></label></div><div class="acts"><button class="btn" data-do="alhear">Hear the tone</button></div>${a.ios ? '' : `<details class="acc" data-k="tone"><summary><span>Use this tone when the app is closed too</span></summary><div class="tone"><ol><li>Save the tone on this phone with the button below.</li><li>Open the phone’s Settings, Apps, ${NAME()}, Notifications, Alerts, Sound.</li><li>Choose store-tone. On some phones you tap + or My sounds first.</li></ol></div><div class="acts"><a class="btn" href="art/store-tone.mp3" download="store-tone.mp3">Save the tone</a></div></details>`}</section>`;
A.altone = el => { sound.set(el.checked); if (el.checked) play('alert', true); toast('Your choice is saved'); };
A.alhear = async () => { if (!(await play('alert', true))) toast('Turn up the volume and try again', true); };
V.alerts = () => {
  const a = al(), back = `<button class="link" data-do="nav" data-v="more">${ic('back')}More</button>`; if (!a) return `<div class="wrap"><section class="top">${back}<h1>Alerts</h1></section>${empty('Not here', 'Alerts work in the online app.')}</div>`;
  const s = a.state(), I = a.info, L = I.rows, P = paged('alerts', L), [h, , b] = HOW()[s] || [], x = HOW()[s] ? says(s) : '';
  return `<div class="wrap"><section class="top">${back}<h1>Alerts</h1></section>
  ${updateCard()}${s === 'update' && updateCard() ? '' : s === 'on' ? `<div class="alc on"><span>${ic('ok')}</span><div><b>Alerts are on for this phone</b><p>${I.phones > 1 ? `They also go to ${I.phones - 1} more of your ${I.phones === 2 ? 'phones or browsers' : 'phones and browsers'}.` : 'They come even when the app is closed.'}</p><div class="acts"><button class="btn" data-do="altest">Send a test</button><button class="btn line" data-do="aloff">Turn off here</button></div>${tried(a)}</div></div>` : `<div class="alc"><span>${ic('bell')}</span><div><b>${h}</b><p>${x}</p><div class="acts">${s === 'update' ? apk() || '<span class="mut sm">Ask the main owner for the new app file.</span>' : b}</div></div></div>`}
  <section class="sec"><div class="head"><h2>What came${I.fresh ? ` <span class="mut" style="font-weight:400">${I.fresh} new</span>` : ''}</h2>${I.fresh ? '<button class="link" data-do="alall">Mark all as read</button>' : ''}</div><div class="list" data-list="alerts" style="margin-top:12px">${P.rows.map(r => { const [t, w] = say(0, r.kind, r.d), [i, c] = ART[r.cat] || ART.msg; return `<button class="alr${r.read ? ' old' : ''}" data-do="alopen" data-id="${r.id}"><span class="ic1 ${c}">${ic(i)}</span><span><b${r.kind === 'note' ? ' translate="no"' : ''}>${esc(t)}</b>${w ? `<span class="mut"${r.kind === 'note' || (r.d || {}).x ? ' translate="no"' : ''}>${esc(w)}</span>` : ''}<small class="${r.hot && !r.read ? 'fix b' : 'mut'}">${when(r.at)}</small></span></button>`; }).join('') || `<div>${empty('Nothing here yet', box.view ? 'New reports, attendance and staff changes show here as they come.' : 'Requests, reports and reminders show here as they come.')}</div>`}</div>${P.nav}</section>
  <section class="sec"><h2>What to tell me${hint('This is for you only. Other owners and managers choose their own.')}</h2><div class="list" style="margin-top:12px">${KINDS().map(([k, l, d]) => `<label class="sw"><input type="checkbox" id="al-${k}" data-ch="alkind" data-k="${k}"${I.off.includes(k) ? '' : ' checked'}><span>${l}<br><span class="mut sm" style="font-weight:400">${d}</span></span></label>`).join('')}<label class="sw"><input type="checkbox" id="al-quiet" data-ch="alquiet"${I.quiet ? ' checked' : ''}><span>No sound from 10 pm to 7 am<br><span class="mut sm" style="font-weight:400">They still come. Urgent ones ring.</span></span></label></div><p class="mut sm" style="margin-top:14px">If alerts come late on an Android phone, open Settings, Apps, Chrome, Battery, and choose Unrestricted.</p></section>${toneCard(a)}</div>`;
};
A.appupdate = () => box.cloud.update.ask();
A.alon = async () => { const r = await al().on(); if (r === 'on') toast('Alerts are on'); else if (r === 'net') toast('It did not work. Check your internet and try again.', true); else if (r) { if (['today', 'home'].includes(ui.view)) go('alerts'); } render(true); };
A.aloff = async () => { await al().off(); toast('Alerts are off on this phone'); render(true); };
A.altest = async () => { const ok = await al().test(); if (!ok) toast('It did not work. Turn alerts off and on again.', true); };
A.allater = () => { try { localStorage.setItem('fm-al-later', String(Date.now())); } catch {} render(true); };
A.alall = () => al().read(null, Math.max(0, ...al().info.rows.map(x => x.id)));
A.alkind = el => { const k = el.dataset.k, o = al().info.off.filter(x => x !== k); al().set(el.checked ? o : [...o, k], al().info.quiet).then(ok => ok ? toast('Your choice is saved') : toast('It did not save. Check your internet and try again.', true)); };
A.alquiet = el => al().set(al().info.off, el.checked).then(ok => ok ? toast('Your choice is saved') : toast('It did not save. Check your internet and try again.', true));
A.alopen = el => { const r = al().info.rows.find(x => String(x.id) === el.dataset.id); if (!r) return; if (!r.read) al().read(r.id); openGo(r.go); };

// Opens the screen that an alert is about. The stores have to be there first.
let wait; export function openGo(x) {
  const g = readGo(x); if (!g) return; clearTimeout(wait); let n = 0; const run = () => { if (box.mode !== 'live') { if (n++ < 150) wait = setTimeout(run, 200); return; } show(g); }; run();
}
function show(g) {
  const st = g.store && stores().some(s => s.id === g.store) ? { store: g.store } : {}, d = document.getElementById('dlg'); if (d && d.open) d.close();
  if (['person', 'ticket'].includes(g.v)) { const id = g.v === 'person' ? g.person : g.id, there = g.v === 'person' ? C.staffOf(box.D, id) : (box.D.tickets || []).find(t => t.id === id); return there ? go(g.v, { [g.v]: id }) : go(g.v === 'person' ? 'staff' : 'desk'); }
  if (g.v === 'day' || g.v === 'report') { const has = g.date && g.date <= today(); if (g.v === 'report' && !box.view && has && st.store) return go('report', { rep: { storeId: st.store, date: g.date } }); return go('day', { ...st, day: has ? g.date : today(), dayShift: g.shift || null }); }
  if (g.v === 'staff') return go('staff', { ...st, staffTab: ['attend', 'list', 'rank', 'warn'].includes(g.tab) ? g.tab : 'list' }); if (g.v === 'roster') return go('roster', { ...st, ...(g.week ? { rosWeek: g.week } : {}) });
  if (!box.admin) return go(['desk', 'alerts'].includes(g.v) ? g.v : 'today'); if (g.v === 'money') return go('money', { moneyTab: g.tab || 'profit', ...(g.month ? { pm: g.month } : {}) }); if (['requests', 'licences', 'tasks'].includes(g.v)) return go(g.v, st); go('today');
}
