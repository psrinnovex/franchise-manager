// One person who is in the app twice: asked about when someone is added, and the wrong one can be deleted.
import * as C from './core.js';
import { box, dropPerson } from './data.js';
import { V, A, ui, esc, inr, ic, open, form, close, toast, plural, monthName, day } from './ui.js';
import { likely } from './people.js';

const some = (n, one, many) => (n === 1 ? `1 ${one}` : `${n} ${many}`), DY = { day: 'numeric', month: 'short', year: 'numeric' }, list = L => (L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} and ${L[L.length - 1]}`);
/* Asks once whether this is a new person. Gives what the form shows, or null when nobody looks alike or the question was answered with the second tap.
   p: what the form says. id: the person who is changed. mem: kept by the form, so the same question is not asked again. */
export function askTwice(p, mem, { id = '', ids, ok = 'Add anyway' } = {}) {
  const hit = likely(box.D, p, id, ids); if (!hit) return null; const [s, w] = hit, key = s.id + w; if (mem.sure === key) return null; mem.sure = key;
  const gone = s.active === false, who = `${s.name}, ${C.TEAM_ONE[s.team]},`, more = `<br><button type="button" class="link" data-do="opentwin" data-id="${esc(s.id)}">Open ${esc(s.name)}${ic('next')}</button>`;
  return { ok, more, ask: gone ? `${who} left${s.left ? ` on ${day(s.left, DY)}` : ''} and has ${C.SAME[w] || w}. If they came back, open them and tap Bring back. If this is another person, tap ${ok}.` : `${who} is in the app already, with ${C.SAME[w] || w}. If this is another person, tap ${ok}.` };
}
A.opentwin = el => { close(); A.person(el); };

/* ---------- on the page of a person ---------- */
export function twinNote(s) {
  if (!box.admin || box.view || s.active === false) return ''; const hit = C.twices(box.D, s.storeId).find(x => x[0].id === s.id || x[1].id === s.id); if (!hit) return ''; const [a, b, w] = hit, o = a.id === s.id ? b : a, id = esc(s.id);
  return `<div class="note lack"><b>${w === 'phone' ? `${esc(o.name)} has the same mobile number.` : `${esc(o.name)} looks like the same person: ${C.SAME[w]}.`}</b> ${w === 'phone' ? 'One of the two may be wrong.' : 'If one was added by mistake, delete that one.'}<div class="acts"><button class="btn" data-do="person" data-id="${esc(o.id)}">Open ${esc(o.name)}</button>${w === 'phone' ? `<button class="btn" data-do="phoneform" data-id="${id}">Change the number</button>` : `<button class="btn line" data-do="delperson" data-id="${id}">Delete this one</button>`}</div></div>`;
}
export const dropRow = s => (!box.admin || box.view ? '' : `<section class="sec"><h2>Added by mistake?</h2><div class="list"><div class="row"><span><b>Delete ${esc(s.name)}</b><br><span class="mut sm">For someone who was added twice or by mistake. If they worked here and left, use Leaving</span></span><button class="btn bad" data-do="delperson" data-id="${esc(s.id)}">Delete</button></div></div></section>`);

/* ---------- deleting ---------- */
const WHY = {
  shut: t => [`They are in the closed salary of ${list(t.shut.map(m => monthName(m)))}.`, 'If that is a mistake, open the month again first.'], given: () => ['A salary payment is noted for them.', 'If that is a mistake, take the payment back in Salary first.'],
  prize: () => ['A weekly prize is marked as paid to them.', 'If that is a mistake, take the mark off in Incentives first.'], final: t => [`They have ${plural(t.days, 'day')} of attendance, and their final pay is marked as paid.`, 'If that is a mistake, take the mark off in Leaving and pay first.'],
};
const kept = (p, t) => { const [why, fix] = WHY[C.keepWhy(t)](t), here = p.active !== false; open(`<div class="in2"><h2 id="dlgt">${esc(p.name)} cannot be deleted</h2><p>${esc(why)} Money that was paid stays in your records${here ? ', so mark them as left instead' : ''}.</p><p class="mut" style="margin-top:8px">${esc(fix)}</p><div class="foot"><button class="btn main" data-do="twinleave" data-id="${esc(p.id)}">${here ? 'Leaving' : 'Leaving and pay'}</button><button class="btn line" data-do="close">Close</button></div></div>`); };
A.twinleave = el => { const p = C.staffOf(box.D, el.dataset.id); close(); (p.exit || p.active === false ? A.leave : A.exitform)(el); };
// Photos lie outside the records, so they go one by one, before the person does.
async function dropFiles(id, tickets) {
  const c = box.cloud; if (!c) return true;
  for (const f of ((box.D.papers[id] || {}).list || []).slice()) if (!(await c.proof.del({ area: 'paper', person: id }, f.p))) return false;
  if (tickets) for (const q of (box.D.tickets || []).filter(x => x.staffId === id)) if (!(await c.desk.drop(q.id)).ok) return false;
  return true;
}
A.delperson = async el => {
  const p = C.staffOf(box.D, el.dataset.id); if (!p || el.disabled) return; el.disabled = true; let t;
  try { t = await dropPerson(p.id); } catch (e) { console.warn(e); return toast('What is recorded for them did not load. Check your internet and try again.', true); } finally { el.disabled = false; }
  if (t.error) return toast('This person is not in the app any more.', true); if (C.keepWhy(t)) return kept(p, t);
  const D = box.D, x = D.ids[p.id] || {}, sup = C.isSupport(p), first = p.name.split(' ')[0], move = [t.days && `${plural(t.days, 'day')} of attendance`, t.adv.n && `${some(t.adv.n, 'advance or bonus', 'advances and bonuses')} of ${inr(t.adv.sum)}`, t.warn && plural(t.warn, 'warning')].filter(Boolean);
  const goes = [(t.login || (box.cloud && box.cloud.state && !sup && box.cloud.state(p.id) !== 'none')) && 'the app login', C.num((D.pay[p.id] || {}).amount) && 'the salary amount', (x.pan || x.acct || x.aadhaar) && 'PAN and bank details', t.letter && 'the offer letter', t.papers && some(t.papers, 'photo of papers', 'photos of papers'), t.ros && 'the place in the roster', t.final && !t.final.paid && `the final pay of ${inr(t.final.net)}`, t.tk && plural(t.tk, 'help desk message')].filter(Boolean);
  // One mobile number alone does not make two people one.
  const alike = C.twices(D, p.storeId).filter(h => h[2] !== 'phone').flatMap(h => (h[0].id === p.id ? [h[1].id] : h[1].id === p.id ? [h[0].id] : [])), one = likely(D, p, p.id, x), top = [...alike, ...(one && one[1] !== 'phone' ? [one[0].id] : [])];
  const L = D.staff.filter(s => s.id !== p.id && s.storeId === p.storeId && C.isSupport(s) === sup).sort((a, b) => top.includes(b.id) - top.includes(a.id) || (b.active !== false) - (a.active !== false) || a.name.localeCompare(b.name));
  form({ title: `Delete ${p.name}?`, ok: 'Delete', v: { to: move.length && alike.length ? alike[0] : '' }, intro: `Only for someone who was added twice or by mistake. This cannot be undone.${goes.length ? ` It also deletes ${list(goes)}.` : ' Nothing else is recorded for them.'}`, f: [
    ...(t.final && t.final.paid ? [{ k: 'n1', t: 'note', l: `Their final pay of ${inr(t.final.net)} is marked as paid. It goes too, and is then not in your records any more. Delete only if this money was not given.` }] : []),
    ...(move.length ? [{ k: 'to', l: `${first} also has ${list(move)}`, t: 'select', wide: true, o: [['', 'Choose'], ...L.map(s => [s.id, `Move to ${s.name}${s.active === false ? ', who left' : ''}`]), ['drop', 'Delete that too']], h: 'If one person was added twice, move it to the right one. Where both have something for one day, what is there stays.' }] : [])],
  done: async v => {
    if (move.length && !v.to) return `Choose what happens with the ${move[0]}.`; const to = v.to && v.to !== 'drop' ? v.to : '', no = 'It was not deleted. Check your internet and try again.';
    try { if (!(await dropFiles(p.id, !to))) return no; const r = await dropPerson(p.id, to, true); if (r.error === 'kept') return kept(p, r); if (r.error === 'into') return 'Choose someone who is still in this store.'; } catch (e) { console.warn(e); return e.code === 'permission_denied' ? 'Only an owner with full control can delete someone.' : no; }
    close(); toast(to ? `${p.name} is deleted. The rest went to ${(C.staffOf(box.D, to) || {}).name}` : `${p.name} is deleted`); if (['person', 'leave'].includes(ui.view)) A.goback({ dataset: { v: 'staff' } });
  } });
};
