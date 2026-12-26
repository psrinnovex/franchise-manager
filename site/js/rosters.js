// The roster page of the Owner app. The store manager and an owner with full control can change it; an owner who may only look sees it.
import * as C from './core.js';
import { box, needMonth } from './data.js';
import { V, A, ui, esc, day, ic, stores, oneStore, empty, opt, render, today, team, hint } from './ui.js';
import { rosterHTML, rosterDirty, setWeek, firstWeek } from './roster.js';
import { tr } from './lang.js';
import { bring } from './addmany.js';

const week = () => (ui.rosWeek ??= (s => firstWeek(today(), w => !s || C.rosterSet(box.D, s.id, w)))(oneStore()));
// Names in the photo that are not staff yet go to the screen that adds people, and the way back leads here again.
const addPeople = L => bring(L.map(p => ({ name: p.name, ...(p.team ? { team: p.team } : {}), ...(p.code ? { code: p.code } : {}) })), 'roster');
V.roster = () => {
  const s = oneStore(); if (!s) return `<div class="wrap">${empty('No store yet', 'Add a store first.')}</div>`; setWeek(week());
  return `<div class="wrap"><section style="padding-top:12px"><button class="link" data-do="nav" data-v="staff">${ic('back')}Staff</button><h1>Roster${hint('Each person’s shift for every day of the week. It says in which shift the work of each person counts, shows in each person’s app, and once the week begins it also becomes the usual shift of everyone who has one shift all week.\nPresent, absent, leave and weekly off come from Zepto’s attendance report as soon as it is uploaded. Until then they come from the uploaded roster.')}</h1>${stores().length > 1 ? `<label class="f" style="margin-top:14px;max-width:420px">Store<select class="in" id="rs-store" data-ch="rosstore">${stores().map(x => opt(x.id, x.name, s.id)).join('')}</select></label>` : ''}</section>
  <section class="sec" style="padding-top:18px">${rosterHTML(C.rosterSheet(box.D, s, week(), today()), { t: (k, v) => tr(0, k, v), dt: (d, o) => (typeof d === 'number' ? new Date(d).toLocaleString('en-IN', o) : day(d, o)), can: !box.view, today: today(), team: t => `${team(t)}${C.TEAM_ONE[t]}`, draw: () => render(true), week: w => { ui.rosWeek = w; for (const m of new Set([w, C.addDays(w, 6)].map(C.monthOf))) needMonth(m); render(true); }, save: (w, part, marks, codes) => (box.cloud ? box.cloud.roster(s.id, w, part, marks, codes) : { ok: false }), add: box.view ? null : addPeople, photos: box.cloud && box.cloud.proof ? { box: box.cloud.proof, where: { area: 'roster', store: s.id }, can: f => !box.view && (box.admin || (box.me && f.who === box.me.id)) } : null })}<div class="acts"><button class="btn" data-do="file" data-k="roster">${ic('down')}Excel</button><button class="btn" data-do="file" data-k="roster" data-h="pdf">PDF</button></div></section></div>`;
};
A.rosstore = el => { if (!rosterDirty() || window.confirm(tr(0, 'rosleave'))) ui.store = el.value; render(true); };
// What is there already, for the stores on the screen: this week, and the next one from Friday on.
const sets = () => { const L = stores(), t = today(), n = w => L.filter(s => C.rosterSet(box.D, s.id, w)).length, miss = L.reduce((a, s) => a + C.rosterMissing(box.D, s, C.addDays(t, -1)).length, 0), now = n(t), next = n(C.addDays(t, 7)), late = C.diffDays(C.weekStart(t), t) >= 4; return { all: L.length, now, next, late, miss }; };
export const rosterNote = () => { const x = sets(), no = x.all - x.now; return no ? (x.all > 1 ? `${no} ${no === 1 ? 'store has' : 'stores have'} none this week` : 'None this week') : 'This week is set'; };
// The way to the roster at the top of Staff.
export const rosterCard = () => { if (!stores().length) return ''; const x = sets(), part = (n, w) => (n === x.all ? `${w}: done` : x.all > 1 ? `${w}: ${n} of ${x.all} stores` : `${w}: not uploaded`), todo = x.now < x.all || (x.late && x.next < x.all) || x.miss > 0; return `<button class="rsgo" data-do="nav" data-v="roster"><span class="ic1 b">${ic('calendar')}</span><span><b>${box.view ? 'Roster' : 'Upload roster'}</b><small class="${todo ? 'watch b' : 'mut'}">${part(x.now, 'This week')}${x.late || x.next ? `<br>${part(x.next, 'Next week')}` : ''}${x.miss ? `<br>Yesterday’s attendance: ${x.miss} missing` : ''}</small></span>${ic('next')}</button>`; };
