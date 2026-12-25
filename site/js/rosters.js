// The roster page of the Owner app. The store manager and an owner with full control can change it; an owner who may only look sees it.
import * as C from './core.js';
import { box } from './data.js';
import { V, A, ui, esc, day, ic, stores, oneStore, empty, opt, render, today, team, hint } from './ui.js';
import { rosterHTML, rosterDirty, setWeek } from './roster.js';
import { tr } from './lang.js';

const week = () => (ui.rosWeek ??= C.weekStart(today()));
V.roster = () => {
  const s = oneStore(); if (!s) return `<div class="wrap">${empty('No store yet', 'Add a store first.')}</div>`; setWeek(week());
  return `<div class="wrap"><section style="padding-top:12px"><button class="link" data-do="nav" data-v="staff">${ic('back')}Staff</button><h1>Roster${hint('Each person’s shift for every day of the week. It fills the shift reports, shows in each person’s app, and once the week begins it also becomes the usual shift of everyone who has one shift all week.')}</h1>${stores().length > 1 ? `<label class="f" style="margin-top:14px;max-width:420px">Store<select class="in" id="rs-store" data-ch="rosstore">${stores().map(x => opt(x.id, x.name, s.id)).join('')}</select></label>` : ''}<div class="acts"><button class="btn" data-do="file" data-k="roster">${ic('down')}Excel</button><button class="btn" data-do="file" data-k="roster" data-h="pdf">PDF</button></div></section>
  <section class="sec" style="padding-top:18px">${rosterHTML(C.rosterSheet(box.D, s, week(), today()), { t: (k, v) => tr(0, k, v), dt: (d, o) => (typeof d === 'number' ? new Date(d).toLocaleString('en-IN', o) : day(d, o)), can: !box.view, today: today(), team: t => `${team(t)}${C.TEAM_ONE[t]}`, draw: () => render(true), week: w => { ui.rosWeek = w; render(true); }, save: (w, part) => (box.cloud ? box.cloud.roster(s.id, w, part) : { ok: false }) })}</section></div>`;
};
A.rosstore = el => { if (!rosterDirty() || window.confirm(tr(0, 'rosleave'))) ui.store = el.value; render(true); };
export const rosterNote = () => { const L = stores(), t = today(), no = L.filter(s => !C.rosterOf(box.D, s.id, t)).length; return no ? (L.length > 1 ? `${no} ${no === 1 ? 'store has' : 'stores have'} none this week` : 'None this week') : 'This week is set'; };
